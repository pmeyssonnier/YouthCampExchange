# Season update — annual checklist

How to switch the whole platform (site, form filler, tracker) to a new YCE season.
Everything derives from a handful of source files; the generated files are rebuilt by scripts.

> **Shortcut:** everything below can be done from the browser in `yce_admin.html`.
> The **Camps** tab maintains the camp list (import the official LCI directory, review
> the proposed updates and new camps, archive last season's camps, save — one commit).
> Steps 2, 3.1–3.3 and 4 are in the **Site & season** tab (season/year fields, coordinator
> editor) and the **Documents** tab (document uploads) — each save is a git commit and the rebuild Action replaces
> step 5 automatically. The manual procedure below remains the reference.

## 1. Collect the new camp list

1. Run `tools/scraper/Lions Camp Scraper.ipynb` — it collects the season's camps from the LCI camp
   directory and writes `lions_camps.json` (raw list: continent, country, name, ages,
   fee, dates).
2. Run `python3 tools/scraper/enriched_lions_camps.py` — it visits each camp's page on
   `lions-yce-belgium.be/destinations/…` and writes `lions_camps_enriched.json`
   (adds `detail`: location, description, host-family activities, languages,
   contacts, links). Camps whose page is not found keep their raw record —
   check the script's console summary and fix slugs manually if needed.

## 2. Update the data source

`camps_data.js` is the **single source of truth** for camp data.

1. Replace the `SEASON` constant (e.g. `"2026–2027"`).
2. Replace the `RAW = [...]` array with the enriched list. `RAW` is standard JSON —
   each record: `continent, country, camp_name, age_requirements, fee, camp_starts,
   camp_ends, family_stay_starts, family_stay_ends, detail{…}` (dates `dd-mm-yyyy`).

Everything that displays camp data updates itself from this file: the site's hero
stats, explorer table, map bubble counts, the filler's camp suggestions, and the
season labels (`.season-lbl`). **Exception**: if a camp appears in a country never
mapped before, add its coordinates in `js/site-map.js` (`COUNTRY_COORDS` +
`COUNTRY_ZOOM` — many extra countries are already pre-mapped there).

## 3. Update the official documents

1. Produce the new **single reference form** `documents/Application_form_20XX_MD<md>.xlsx`
   from the season's official form: every candidate cell empty (verify it
   contains no personal data) and the identity cells neutral — `V1` (country),
   `AB1` (MD), `AF1` (district), `AE67`, `AH78`, `AH85`, `F104` and
   `I78`/`E79`/`E80` all empty. The filler stamps them at load from
   `districts_data.js` (`MD`, `MD_COUNTRY`, `DISTRICTS`). It is embedded in
   the filler and downloadable from the site — there are no per-district or
   per-country files.
2. Update the `DISTRICTS` constant in `districts_data.js` if a district YCE
   coordinator changed (name, club, e-mail, mobile) — it drives both the
   five district cells stamped by `?district=X` **and** the contact cards
   on the public site. One place, nothing else to touch.
3. Update `documents/Commitment to Reciprocity.docx`, `documents/commit_template.docx`
   (keep the `§CAND§ / §DATE§ / [BODY] / [SIG1-3]` markers) and
   `documents/Letter_to_Host_Family.docx` if their official text changed.
4. The metadata of these files (author names, employer, folder paths, e-mail links left in
   the form) is removed by `tools/build_assets.py`, on your computer or by the robot after an
   upload from the administration. Check with `python3 tools/clean_documents.py --check`.
   The visible text is not touched: read it yourself.

## 4. Update the season year

The camp year lives in a **single constant**, next to `SEASON` in `camps_data.js`:

```js
const YEAR = "2026";
```

Changing it updates everywhere at once: generated file names
(`Dossier_YCE_20XX_…`), e-mail subjects and signatures, the on-screen labels
and page titles, the tracker's age-reference date (July 1st of the camp year)
and the browser storage keys. New storage keys are deliberate: every browser
gets a clean start for the new season instead of resurrecting last year's
drafts and tracker rows.

Two things stay manual because they are real file names or editorial text:
the download links and announcement banner in `index.html` (checked in step 3),
and nothing else in the file names (`documents/Letter_to_Host_Family.docx` has no year, so it is kept as is). A final
`grep -rn "20XX-1"` (previous year) across the repo catches anything left.

If a field's cell reference changed in the new official form (rare), fix it in
`js/sections.js` (form definition), `js/form.js` (`REQUIRED_FIELDS`) and
`js/tracker-parser.js` (`REQUIRED`) — the three lists must stay aligned.

## 5. Rebuild the generated files

```bash
python3 tools/build_assets.py     # embeds the new blank form + Commitment template,
                                  # bumps the build version, re-exports camps.json
python3 tools/build_codemap.py    # refreshes the interactive code map data
```

Never edit `js/assets.js`, `camps.json` or `docs/codemap-data.js` by hand.

## 6. Verify and publish

1. Open `index.html` — hero stats, explorer, map and the Belgium card must show
   the new season; open `yce_form_filler.html?district=C` — camp suggestions,
   labels and the generated file names must carry the new year.
2. Run through the full circuit once: fill a test application → generate the ZIP →
   counter-sign it via `?sign=club` → `?sign=district` → drop it in the tracker.
3. Commit and push to `main` (GitHub Pages serves from `main`). The build version
   in the filler header (`vYYYY.MM.DD-commit`) confirms browsers pick up the update.
