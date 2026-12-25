#!/usr/bin/env python3
"""Remove personal metadata from the Office files of documents/ (they are public).

  python3 tools/clean_documents.py            clean the files in place
  python3 tools/clean_documents.py --check    change nothing; exit 1 if a file needs cleaning

Removed: author / last editor / company / manager, custom properties (sensitivity labels…),
names on Word comments and tracked changes, the folder path Excel stores in the workbook, and
Excel "mailto:" links (the district address is written in the cell afterwards: a link left in
the template would still point to someone else). The visible text is never changed.
Called by tools/build_assets.py, so a file uploaded from the administration is cleaned too.
"""
import glob, io, os, re, sys, zipfile

EMPTY = [r"dc:creator", r"cp:lastModifiedBy", r"Company", r"Manager", r"HyperlinkBase"]

def clean_part(name, xml, drop):
    if name in ("docProps/core.xml", "docProps/app.xml"):
        for tag in EMPTY:
            xml = re.sub(r"(<%s(?:\s[^>]*)?>)[^<]+(</%s>)" % (tag, tag), r"\1\2", xml)
    elif name == "docProps/custom.xml":
        xml = re.sub(r"<property\b.*</property>", "", xml, flags=re.S)
    elif name == "xl/workbook.xml":
        # one AlternateContent block at a time: never run past its own closing tag
        xml = re.sub(r"<mc:AlternateContent\b(?:(?!</mc:AlternateContent>).)*?<x15ac:absPath\b.*?</mc:AlternateContent>", "", xml, flags=re.S)
    elif name.startswith("xl/worksheets/_rels/"):
        xml = re.sub(r"<Relationship\b[^>]*>", lambda m: "" if 'Target="mailto:' in m.group() else m.group(), xml)
    elif name.startswith("xl/worksheets/"):
        for rid in drop.get(name, ()):
            xml = re.sub(r'<hyperlink\b[^>]*\br:id="%s"[^>]*?(?:/>|>\s*</hyperlink>)' % re.escape(rid), "", xml)
        xml = re.sub(r"<hyperlinks>\s*</hyperlinks>", "", xml)
    elif name.startswith("word/"):
        xml = re.sub(r'(\sw:author=)"[^"]*"', r'\1"Author"', xml)
        xml = re.sub(r'(\sw:initials=)"[^"]*"', r'\1"A"', xml)
    return xml

def clean(data):
    """bytes of an Office file -> cleaned bytes (the same object if there was nothing to remove)"""
    src = zipfile.ZipFile(io.BytesIO(data))
    drop = {}  # sheet -> ids of its mailto links
    for n in src.namelist():
        m = re.fullmatch(r"xl/worksheets/_rels/(.+)\.rels", n)
        if m:
            rels = re.findall(r"<Relationship\b[^>]*>", src.read(n).decode("utf-8"))
            drop["xl/worksheets/" + m.group(1)] = [re.search(r'\bId="([^"]*)"', r).group(1) for r in rels if 'Target="mailto:' in r]
    parts, changed = [], False
    for info in src.infolist():
        body = src.read(info)
        if info.filename.endswith((".xml", ".rels")):
            try:
                old = body.decode("utf-8")
            except UnicodeDecodeError:  # not UTF-8: left as it is
                parts.append((info, body))
                continue
            new = clean_part(info.filename, old, drop)
            if new != old:
                body, changed = new.encode("utf-8"), True
        parts.append((info, body))
    if not changed:
        return data
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        for info, body in parts:
            z.writestr(info, body, compress_type=info.compress_type)
    return out.getvalue()

def clean_folder(folder="documents", check=False):
    """returns the files that needed cleaning"""
    dirty = []
    for path in sorted(glob.glob(os.path.join(folder, "*.docx")) + glob.glob(os.path.join(folder, "*.xlsx"))):
        with open(path, "rb") as f:
            data = f.read()
        new = clean(data)
        if new is data:
            continue
        dirty.append(path)
        if not check:
            with open(path, "wb") as f:
                f.write(new)
    return dirty

if __name__ == "__main__":
    args = sys.argv[1:]
    check = "--check" in args
    folders = [a for a in args if a != "--check"] or ["documents"]
    dirty = [p for d in folders for p in clean_folder(d, check)]
    for p in dirty:
        print(("needs cleaning: " if check else "cleaned: ") + p)
    if not dirty:
        print("documents: no personal metadata")
    sys.exit(1 if check and dirty else 0)
