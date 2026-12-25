// Documents publics : aucune donnée personnelle dans les propriétés des fichiers Office, et aucun lien e-mail resté sur une autre adresse.
import { chromium } from '@playwright/test';
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { launchOpts, serve, checker, ROOT } from './helpers.mjs';

const t = checker('documents: no personal metadata');
const py = (args, input) => spawnSync('python3', args, { cwd: ROOT, encoding: 'utf8', input });
const chk = py(['tools/clean_documents.py', '--check']);
t.ok(chk.status === 0, 'documents/ is clean' + (chk.status ? ': ' + chk.stdout + chk.stderr : ''));

// fictional files carrying everything the tool must remove, and text it must keep
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yce-docs-'));
try {
  const mk = py(['-c', `
import sys, zipfile
d = sys.argv[1]
core = '<cp:coreProperties><dc:creator>Fake Author</dc:creator><cp:lastModifiedBy>Fake Editor (Fake Employer)</cp:lastModifiedBy><cp:revision>3</cp:revision></cp:coreProperties>'
app = '<Properties><Application>Office</Application><Company>Fake Employer</Company><Manager>Fake Boss</Manager></Properties>'
cust = '<Properties><property name="Label"><vt:lpwstr>Fake Employer</vt:lpwstr></property></Properties>'
def w(p, parts):
    with zipfile.ZipFile(p, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, s in parts: z.writestr(n, s)
w(d + '/a.docx', [('docProps/core.xml', core), ('docProps/app.xml', app), ('docProps/custom.xml', cust),
  ('word/document.xml', '<w:p><w:ins w:author="Fake Author" w:initials="FA"><w:t>Visible: Fake Author, fake@example.org</w:t></w:ins></w:p>')])
w(d + '/b.xlsx', [('docProps/core.xml', core),
  ('xl/workbook.xml', '<workbook><mc:AlternateContent><mc:Choice><keep/></mc:Choice></mc:AlternateContent><mc:AlternateContent><mc:Choice Requires="x15"><x15ac:absPath url="C:\\\\Users\\\\fake\\\\"/></mc:Choice></mc:AlternateContent><sheets/></workbook>'),
  ('xl/worksheets/sheet1.xml', '<worksheet><sheetData/><hyperlinks><hyperlink ref="A1" r:id="rId1" display="fake@example.org"/><hyperlink ref="A2" r:id="rId12"/></hyperlinks></worksheet>'),
  ('xl/worksheets/_rels/sheet1.xml.rels', '<Relationships><Relationship Id="rId1" Target="mailto:fake@example.org" TargetMode="External"/><Relationship Id="rId12" Target="https://example.org" TargetMode="External"/></Relationships>')])
`, dir]);
  t.ok(mk.status === 0, 'fixtures written ' + mk.stderr);
  const before = fs.readFileSync(dir + '/a.docx');
  t.ok(py(['tools/clean_documents.py', '--check', dir]).status === 1, 'a file with metadata is detected');
  t.ok(before.equals(fs.readFileSync(dir + '/a.docx')), '--check changes nothing');
  t.ok(py(['tools/clean_documents.py', dir]).status === 0 && py(['tools/clean_documents.py', '--check', dir]).status === 0, 'it is clean after one pass');
  const rd = JSON.parse(py(['-c', 'import sys,zipfile,json;print(json.dumps({f:{n:zipfile.ZipFile(sys.argv[1]+"/"+f).read(n).decode() for n in zipfile.ZipFile(sys.argv[1]+"/"+f).namelist()} for f in ("a.docx","b.xlsx")}))', dir]).stdout);
  const a = rd['a.docx'], b = rd['b.xlsx'];
  t.ok(!/Fake/.test(a['docProps/core.xml'] + a['docProps/app.xml'] + a['docProps/custom.xml'] + b['docProps/core.xml']) && /revision>3/.test(a['docProps/core.xml']), 'names, employer and labels are gone, the rest of the properties is kept');
  t.ok(/w:author="Author"/.test(a['word/document.xml']) && /Visible: Fake Author, fake@example\.org/.test(a['word/document.xml']), 'the author of a tracked change is hidden, the visible text is untouched');
  t.ok(!/absPath|Users/.test(b['xl/workbook.xml']) && /<keep\/>/.test(b['xl/workbook.xml']) && /<sheets\/>/.test(b['xl/workbook.xml']), 'only the folder path leaves the workbook');
  t.ok(!/mailto|fake@/.test(b['xl/worksheets/sheet1.xml'] + b['xl/worksheets/_rels/sheet1.xml.rels']) && /ref="A2"/.test(b['xl/worksheets/sheet1.xml']) && /example\.org"/.test(b['xl/worksheets/_rels/sheet1.xml.rels']), 'the e-mail link is removed, the other link is kept');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

// the form of each district: its own address, and no link to another one
const srv = await serve(8935);
const br = await chromium.launch(launchOpts);
const pg = await br.newPage();
for (const d of ['', 'A', 'B', 'C', 'D']) {
  await pg.goto('http://localhost:8935/yce_form_filler.html' + (d ? '?district=' + d : ''), { waitUntil: 'load' }); await pg.waitForTimeout(600);
  const r = await pg.evaluate(async d => {
    const e = await unzip(templateBuf), g = n => new TextDecoder().decode(e.find(x => x.name === n).data);
    const x = g('xl/worksheets/sheet1.xml');
    return { ok: !d || getCellValue(x, parseShared(e), 'E79') === DISTRICTS[d].email, link: /mailto:/.test(g('xl/worksheets/_rels/sheet1.xml.rels')) || /<hyperlink /.test(x), path: /absPath|:\\/.test(g('xl/workbook.xml')) };
  }, d);
  t.ok(r.ok && !r.link && !r.path, 'form ' + (d ? 'of district ' + d : 'without district') + ': right address, no leftover link or path ' + JSON.stringify(r));
}
await br.close(); srv.close();
process.exit(t.done() ? 1 : 0);
