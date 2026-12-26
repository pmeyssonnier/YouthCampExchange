# Changelog

Every pull request raises the version in `js/version.js` and adds its entry at the top of this file.
Numbering is `MAJOR.MINOR.PATCH`: PATCH for a fix, MINOR for a new feature,
MAJOR for a change that requires users or coordinators to redo something.
The version is shown on every page (site footer, tool headers).

## 1.47.0 — 2026-12-26

- **Vault: the president of the sponsoring club signs on screen, from a link.** They read a short page (candidate, club, district, season, camp choices, declaration of the club, text of the Commitment), sign once with a finger or the mouse, and have nothing to download or send back. They can also send the request back with an explanation.
- **They no longer see the application file, not even a reduced copy.** The database gives them no table: only their requests and the signing sheet. Addresses, birth date, parents, comments, history and documents never reach them.
- **The signature is placed on the application form and on the Commitment** when the district coordinator or the national team downloads the file (*Download with the club signature*). It is placed only if the file still contains what the president read and signed. The drawn signature is readable by the district and the national team only.
- A Commitment without a place for the club signature (filled in by hand) is refused at upload, with the explanation.
- Database: `vault_schema.sql` changes; `vault_reset.sql` removes an old installation that was never used, and stops if it holds a single file. It replaces `vault_hardening_2026_11.sql`. The vault stays paused (`VAULT_OPEN = false`) until it is installed and checked.

## 1.46.0 — 2026-12-26

- **Application vault paused until it is installed and checked.** The home page and the form sent candidates to a vault that is not ready. They are now told to keep their ZIP, to tell their district coordinator that it is ready and not to send it by e-mail; club presidents are told that there is nothing to sign yet. The vault page says that it is not open and offers no sign-in. The upload button of the form is hidden.
- New `VAULT_OPEN` setting in `districts_data.js`: `true` opens the vault again and the texts change by themselves. During the installation, the team can test with `yce_vault.html?preview` and fictional files.

## 1.45.10 — 2026-12-25

- **Bursa: Instagram link corrected.** The account is `lionsyecampbursa`; the name taken from the camp list had one "c" too many.

## 1.45.9 — 2026-12-25

- **Form: browser that has no file storage, or refuses it.** The candidate is told at opening that the ID scan and the letter could not be read back; before, nothing was said. When the browser refused the access, the form also started only partly and *Clear form* did not restart it: both work now, and *Clear form* says when a scan or letter may remain.

## 1.45.8 — 2026-12-25

- **Iceland, Stykkishólmur 2027: camp dates confirmed** (5 to 16 July 2027); the "dates to be confirmed" sentence is removed from the camp sheet.

## 1.45.7 — 2026-12-25

- **Camp data confirmed.** Namaste India: contact phone corrected to an Indian number (it read as a Sri Lankan one). Bursa: working link to the Instagram page. Application deadlines confirmed, "to verify" note removed: Netherlands camps 1 and 2 (15 March 2027), Iceland, Elim and Banyuwangi (31 March 2027). The family stays of Bursa, René Cornillon and Charlie Shaw, which take place during the camp, are confirmed as they are.

## 1.45.6 — 2026-12-25

- **Unreadable files are always reported.** A photo, scan, letter, signature, dossier, template, gallery photo, document, coordinates file or backup that cannot be read now gives a message; some of them failed without a word or left the hourglass on. A signature of the draft that cannot be read back is reported too.
- **Administration.** *Edit* opens the right camp when a new camp was started and others were restored or imported meanwhile. Changing the multiple district number no longer erases what is being typed in an open district or team form. A season label with `$&` is saved as typed. The camp archive is no longer saved again when only the order of its fields differs.
- **Tracker: a Commitment whose club slot is still open is no longer counted as signed by the club.**
- **Commitment template: a template saved again with Word works.** Text placed before a signature marker could disappear from the generated document.
- Scans without a declared file type (some phones) are accepted in the form, and stored under their real type in the vault. The arrow in the camp table header follows the sort chosen on a phone.

## 1.45.5 — 2026-12-25

- **Application form: the e-mail of the district coordinator no longer opens a message to someone else.** The cell showed the right address, but a link left in the Excel template still pointed to another one, in every district.
- **Public documents: personal metadata removed.** The Excel form and the Word documents of `documents/` carried author names, an employer and a folder path of a private computer in their properties. The new `tools/clean_documents.py` removes them; the robot also runs it after each upload from the administration. The visible text is unchanged.

## 1.45.4 — 2026-12-25

- **Tests run in parallel** (no change on the site): the test files run up to four at a time, according to the number of processors, instead of one after the other. The output of each file stays in one block. `npm test -- --jobs=1` runs them one at a time. Each file now has its own port, and the runner refuses to start if two share one.

## 1.45.3 — 2026-12-25

- **Form: reading problems are shown too.** When the answers, the ID scan or the letter kept in the browser cannot be read back at opening, a warning says so; before, they were simply missing. The scan and the letter are no longer erased by the next automatic save in that case, so they can come back after a reload. An expired scan that the browser refuses to erase is reported as well.
- Changelog: the dates of 1.30.0, 1.41.2 to 1.43.0 and 1.45.0 are corrected to the day of their release; a test now checks that the dates are in order.

## 1.45.2 — 2026-12-25

- **Tracker: saving problems are shown.** When the browser cannot save the table (storage full or blocked), a warning stays on screen until saving works again and advises to export the CSV; before, the latest statuses and notes were lost without a word. Rows that cannot be read back at opening are reported too, and *Clear all* erases the saved rows even when the storage is full.

## 1.45.1 — 2026-12-25

- **Form: "Clear form" really clears.** An automatic save still pending when the button was pressed could write the personal data back just after the erase. Saving now stops as soon as the form is cleared, and the page says so if the browser refuses to erase something.
- **Form: a replaced scan or letter is always the one kept.** A new file with the same name and the same size as the previous one was not saved, so the old document came back after a refresh. If a new file cannot be saved, the old one is no longer left in its place.
- **Form: saving problems are shown.** A warning stays above the buttons while the answers, the ID scan, the letter or the payment proof cannot be kept in the browser (storage full or blocked, payment proof too big).
- **Form: a scan or letter older than 30 days is erased from the browser** when the form is opened, not only left out, and the candidate is asked to add it again.
- The form and the README said that the ID scan is not kept in the browser; they now say that it is, for 30 days at most.

## 1.45.0 — 2026-12-25

- **Map: close camps are grouped.** In the country view, camps whose points would overlap (less than about 17 px apart) become one numbered gold disc; hovering it lists the camps, a click spreads them out around it so each one is a clickable point again (the camp sheet opens), and a click on the small central dot closes the fan.
- **Phone: the country list on the left of the map is hidden** (screens up to 900 px wide). It covered half of the map; the bubbles, the breadcrumb and the camp list on the right are enough to navigate.

## 1.44.0 — 2026-12-25

- **Camps placed on the map.** 76 of the 85 camps now have their coordinates (latitude, longitude), so the country view of the world map shows one point per camp instead of nothing. 72 come from the 2027 QGIS camp map (matched by country, name or place and start date; only the coordinates were taken), 4 from the place written in the camp sheet (Edge Hill University for England, Novi Sad, Hannover, Sydney for the travelling camp Elim). **9 camps have no point yet** because their sheet gives no precise place: Germany (Two Seas, North Sea, Rhine Main, Lions Connect, South Bavaria, Youth Forum), Netherlands Camp 1, Japan MD334, Italy Strade della Storia. A point can be added or corrected in the camp edit card (Latitude / Longitude).
- **Country view of the map made readable**: the land is lighter, with visible borders, the country bubbles are hidden and the old background land (which did not follow the zoom) is hidden, so the points sit on the right places; clicking a point opens the camp sheet.

## 1.43.0 — 2026-12-25

- **Testimonials are managed from the administration.** New *Testimonials* section in the *Site & season* tab: add, edit, reorder (▲ ▼) and remove testimonials (first name, place, message) and set an optional note under the list; they are published with *Save the data*, like the team or the gallery. The administration refuses e-mail addresses, links and phone numbers in a testimonial, warns when the name looks like a first and a last name, and a reminder asks for the agreement of the young person (and of a parent if under 18). The home page reads them from the new `TESTIMONIALS` constant of `districts_data.js` (texts escaped; no testimonial = the section and its menu link are hidden). The ten current testimonials, including the four from Finland, are moved there.

## 1.42.2 — 2026-12-25

- **Administration: camp changes and the other save button.** The *Save the data* button of the *Site & season* tab does not save the camps (list, ⛔ Full tags…): they are saved from the *Camps* tab with *Save to the site*. Pressing the wrong one only answered « Nothing changed ». Now the *Camps* tab shows « ● unsaved » while camp changes are not saved, the *Site & season* save warns when camp changes are pending (and says so in its « Nothing changed » answer), and its help text names the right button.

## 1.42.1 — 2026-12-25

- **Four new testimonials from Finland (summer 2026)** in the *Testimonials* section: Chloé (back from Finland), Camille (Helsinki), Amaé (Kuopio) and Camille (Oulu & Kalajoki). Only first names and the place are shown; the French messages are translated, which a short note says. Addresses and names of the people who received the messages are not reproduced.

## 1.42.0 — 2026-12-25

- **« How to apply » on the public site now tells the real process.** The five steps were still the old e-mail process (Excel form, page 4 printed as PDF, file sent to the district responsable). They are now: 1 choose your camps (⛔ Full tag, deadlines) and find a sponsor club · 2 contact the district responsable · 3 pay the fee (the proof is attached to the form) · 4 fill in the form online (🔎 Check missing fields, sign on screen, validate the Commitment, one ZIP) · 5 upload the ZIP to the application vault with the e-mail addresses of the club president and a parent, and warn them. The list of documents no longer asks for page 4 as a PDF; the club chairman's note points to the vault first. The README journey section matches.

## 1.41.2 — 2026-12-25

- README: new section **How to apply — the candidate's journey** (ten steps, who does what, where: camp choice, sponsoring club and district coordinator, administration fee, online form with *Check missing fields*, ZIP, vault, approvals), with the points that are easy to miss (automatic e-mails of the vault are off, English only, deadlines to verify, retention). Also updated: camp explorer (⛔ Full, update date, contacts reserved for coordinators, English dates), form filler (missing-fields list, e-mail and phone checks), administration (Camp full switch, update date), and file names without a fixed year.

## 1.41.1 — 2026-12-25

- The introduction of the camp explorer no longer promises "contacts" on the camp sheets (they have been reserved for the coordinators since 1.26.0): « Click any camp for full details, dates and fees. »

## 1.41.0 — 2026-12-25

- **"Camp full" switch.** In the Camps tab of the administration, each active camp has a **⛔ Mark full / ↩ Reopen** button, and the camp edit card has a *Camp full* Yes/No field. A full camp is tagged **⛔ Full** (red) in the camp directory, the cards, the map panel and on its sheet (« ⛔ Camp full »); the camp stays visible. The tag is saved with *Save to the site* (field `full` of the camp).

## 1.40.0 — 2026-12-25

- **Announcement banner:** « 📢 Registrations for 2027 are open. Follow us on Facebook for updates. » (the text was still the 2026 closing notice).
- **"Camp list updated on …" on the public site**, under the title of the camp explorer. The date is the `UPDATED` constant of `camps_data.js`; the administration rewrites it each time a *Save to the site* changes the list of camps (a save without any change leaves the date alone).
- `.gitignore`: the files left by `npx skills add` (`.agents/`, `.claude/skills/`, `skills-lock.json`) are no longer proposed for commit.

## 1.39.2 — 2026-12-25

- **New camp: Lions Banyuwangi Youth Camp – The Dawn of Tomorrow's Leaders** (Indonesia, Asia): host families in Jakarta from 10 July, camp at Banyuwangi (East Java) with the flight on 16 July and departure on 23 July (optional 5-day Bali tour, 23–28 July); 17–22 years; 800 EURO; 24 participants; English. The flyer gives no year and a deadline of 31 March 2026, so the dates and the deadline are shown as 2027 and the deadline is marked *to be verified*. The contact (name, e-mail, phone) is stored with the camp and, as for every camp, is not shown on the public camp sheet.

## 1.39.1 — 2026-12-02

- **New camp: Lions International Youth Exchange Camp Elim** (Australia, Oceania): travelling adventure camp around Sydney, the Blue Mountains and Newcastle; camp 20–28 June, family stay 28 June – 18 July; boys 16–17, girls 18; 1100 AUD; English; supportive of type 1 diabetic applicants; campers are video-interviewed before acceptance. The flyer is dated 2026, so the dates and the deadline (31 March) are shown as 2027 and the deadline is marked *to be verified*, as for the Iceland camp. The contact (name, e-mail, phone) is stored with the camp and, as for every camp, is not shown on the public camp sheet.
- Sorting by price: Australian dollars are now converted like the other currencies (indicative, only for the order), so *1100 AUD* is not ranked as 1100 euros.

## 1.39.0 — 2026-11-15

Security review: vault access rules, administration token, escaping of received data.
**One action for an installed vault:** run `supabase/vault_hardening_2026_11.sql` once in Supabase (SQL Editor), then `supabase/security_check.sql` — see `docs/VAULT_SETUP.md`.

- **Tracker: a candidate's file could run code in the coordinator's browser.** A family name written to break out of the « Remove » button (for example `')){};…//`) was executed when the coordinator clicked ✕ on that row. Row buttons now carry only the row key; the name is never written into the code of a button. Found by the review, proven by a test, fixed.
- **Vault, roles.** An administrator could give the « national » role to their own address, read every file (identity documents included), then remove the role without leaving a trace. An administrator can no longer give a role to their own address, and every addition or removal of a role is recorded with its author in a journal that cannot be edited, shown in the Team section.
- **Vault, retention.** A file could be opened for a far-away season (« 2098-2099 »), which pushed its retention deadline out of reach of the purge. The season must now be a real one, around the current year.
- **Vault, other hardening.** Signing is refused when the session carries no sign-in time (it was only refused when that time was older than 24 hours); the download journal keeps the file name only, cut at 200 characters; comments are limited to 5000 characters; signed-in accounts lose the unused right to empty a table.
- **Checked and confirmed sound:** a candidate cannot see or change another candidate's file by any route (tables, stored files, functions); a club president only ever gets the club copy, never the full file or the identity document; coordinators only see their district and only with two-step verification. `supabase/security_check.sql` gains 9 checks (31 in total), among them the president and the identity document in storage.
- **Administration token.** The unlocked token kept in the browser tab now expires after 30 minutes without activity (1 hour before) and 8 hours after unlocking at the latest. Connecting with a « classic » GitHub token (access to every repository of the account) shows a warning asking for a fine-grained token limited to this repository.
- **Escaping.** `esc()` of the tool pages now also escapes the apostrophe, and text placed in a button's code goes through `jsArg()` (administration, tracker, vault). New test `tool_xss`: hostile values in every field of the tracker, the camp manager, the directory and coordinates imports, the coordinators, the national team, the gallery and the vault; everything is displayed and every control is clicked; nothing may execute.

## 1.38.0 — 2026-11-15

Directory import (administration, Camps tab): all-or-nothing application and a report.

- **Report when the file is read.** The review opens with the counts: lines read, lines to review (updates, new camps), lines ignored (unchanged, already archived) and lines rejected — read = to review + ignored + rejected. Each rejected line gives its Excel row number, its country, its camp and the reason.
- **More reasons for rejection, none silent.** Besides a missing or unreadable camp start date: empty camp name, empty country, camp end before camp start, family stay end before its start, and a line repeating an earlier one (same country, name and start date). An unreadable *optional* date (camp end, family stay, deadline) does not reject the camp: the value is not imported and the line is listed as « accepted with a remark ».
- **All-or-nothing application.** « Apply selected » applies every ticked line together. If an anomaly appears on the way (a date that is not a real date, a new camp without continent…), nothing is applied: the camp list and the archive are put back exactly as they were, the review stays open and the journal gives the reason.
- **Final report.** After the application, a « Directory import — report » panel stays on screen: read, applied (updated, renamed, created), ignored (unchanged, already archived, not ticked) and rejected, with the reason of each rejection and the earlier camps moved to the archive.
- Row numbers in the report are the real Excel rows, even when the sheet has empty lines.

## 1.37.3 — 2026-11-14

Directory import (administration, Camps tab): four weaknesses corrected.

- **A sheet listed in the workbook but missing from the file** stopped the import with an obscure script error. The message now names the sheet and says what to do (open the file in Excel and save it again). A damaged sheet and a file that is not a workbook also get an explicit message.
- **New camp of a country the site does not know: no more « Europe » by default.** The continent comes from a camp of the same country already on the site (active or archived), otherwise from a table of about 150 countries. If the country is still unknown, the review line asks for the continent, and « Apply selected » applies nothing until it is chosen.
- **Lines without a valid camp start date are no longer dropped silently.** The review opens with the list of the lines left out — row number, country, camp and reason (no date, text instead of a date, day/month inverted) — and the journal repeats it, so no camp goes missing unnoticed.
- **The workbook is read with the browser's XML parser** instead of regular expressions: attributes in any order, namespace prefixes, entities, CDATA sections and phonetic guides are handled correctly.
- Tests: new `directory_import` test file, with fictional workbooks built for each case.

## 1.37.2 — 2026-11-14

Interactive code map (`docs/code_map.html`) only.

- **Details of a line.** Tapping a function or a piece of data now opens its details: what it does, the comment written above it in the code, what it uses, where it is used (file · function), and the code itself with its line numbers. A second tap closes it.
- **Readable on phones.** The gold bars were squeezed unevenly on a narrow screen (a short function could show a longer bar than a long one) and the descriptions were cut. Bars now keep their proportion, the description goes under the name, modules are in one column and the header no longer stays stuck over a quarter of the screen.
- A legend above the modules explains the colours (blue = function, purple = data kept in memory), the `L12` line number, the bar and `loc`.

## 1.37.1 — 2026-11-14

No change for users: code organisation and its documentation.

- **Camp manager split into four files.** `js/camps-manager.js` (669 lines) did everything for the Camps tab of the administration. It now keeps the list, the camp sheet, the archive, the JSON backup and the save to the site; the rest moved, unchanged, to `js/camps-match.js` (same camp? similarity, duplicates), `js/camps-import.js` (official directory import: read, review, apply) and `js/camps-geo.js` (map coordinates from GeoJSON).
- **Vault interface split into four files.** `js/vault.js` (590 lines) keeps the constants, the helpers, the start-up, the sign-in and the two-step verification; the rest moved, unchanged, to `js/vault-dashboard.js` (list of files, whose turn, new file), `js/vault-dossier.js` (one file: display, upload, sign-off, comments) and `js/vault-staff.js` (staff and retention purge).
- **Administration Site tab split into three files.** `js/admin.js` (417 lines) keeps the form, the fees and bank details, the save, the official documents and the start-up; the coordinators, the multiple district number and the national team moved, unchanged, to `js/admin-people.js`, and the photo gallery to `js/admin-gallery.js`.
- **Code map extended.** `docs/CODE_MAP.md` and the interactive `docs/code_map.html` now describe the administration and the public site module by module (functions with their role, who uses what), and the interactive map has Vault and Administration tabs. Until now only the form filler and the tracker were detailed.

## 1.37.0 — 2026-11-14

- **Directory import: renamed camps get their new name.** When the import recognises a camp under another name (same dates and place, or same contact — « Brussels Lions Youth Camp » becoming « Belgium Lions YCE Camp 2027 »), the review line now offers « rename the camp to … », ticked by default. Untick it to keep the current name while the other changes apply. Until now the camp kept its old name and had to be renamed by hand. A name that only differs by capitals or punctuation is not treated as a rename. A camp whose only change is its name now appears in the review instead of being counted as unchanged. On phones, the review lines put their text under the tick box and the label, so it is readable.

## 1.36.1 — 2026-11-14

Fixes found by a code review of the points listed for verification.

- **Camp manager: a camp could be overwritten.** With a camp sheet open, archiving or deleting *another* camp (or applying an import) shifted the list, and « Apply » then wrote the sheet over the next camp: one camp lost, one duplicated. The open sheet now follows its camp, not its position; if the camp was archived meanwhile, the save is refused with a message. A pending import review follows the camps the same way. A « New camp » abandoned by opening another sheet no longer leaves an empty line.
- **Camp manager: saving is robust to the text of a camp.** A description containing `];` could cut the camp list in `camps_data.js` at the wrong place when saving. The list is now located by reading its brackets and strings. The « current season » colour in the list follows `SEASON` instead of a fixed « 2026-2027 ».
- **Form, phone numbers: no real number refused.** The number of digits per country was checked against the national numbering plans: Luxembourg, Ireland, Austria, Germany, Italy, Finland, China and Mexico (old « +52 1 » mobile format) were too strict and could block the generation of the file. The leading 0 is now kept where it is part of the number (Ivory Coast, Benin, Gabon, Congo-Brazzaville, San Marino): it was silently removed, which wrote a wrong number in the Excel file.
- **Public site, State filter.** Ticking a state (e.g. Ontario) left every camp of the other countries in the list (80 of 83). It now shows the camps of that state only, plus the countries ticked explicitly. A ticked country or state stays in its list (with 0) when another filter excludes it, so it can be unticked there.
- **Phones: filter drawer and form.** In the public filter drawer, the age, country search, period and sort fields are 16 px (iOS no longer zooms when typing) and the chips, Close and Reset buttons are large enough for a finger. In the form, « Clear form », « Check missing fields » and the Yes/No choices are taller on phones.
- Removed the phone formatting code of the public page, unused since the contact block left the public camp sheet.
- Tests: the Commitment to Reciprocity text of the form is compared with the official Word document, and the template markers are checked.

## 1.36.0 — 2026-11-14

- **Public site: dates in English.** The dates of the camp sheet (timeline, camp period, deadline), of the explorer table and of the period filter were written in French (« lun. 12 juillet 2027 », « Sem. », « Qzn »). They are now in English (« Mon 12 July 2027 », « Wk », « Half-month »), like the rest of the site.

## 1.35.0 — 2026-11-14

- **Phone numbers: the number of digits is checked against the country code.** A Belgian number must have 8 or 9 digits after +32, a French one 9 after +33, and so on for the main countries (Netherlands, Spain, Portugal, Switzerland, Poland, Czechia, United Kingdom, Italy, Germany, Austria, Nordic countries, Greece, Türkiye, USA/Canada, India…). The message in *Check missing fields* and when generating says what is expected and how many digits were typed. Other countries are still checked on 8 to 15 digits in total.
- **All international codes are recognised**, not only the 20 European ones: `+1 650 296 2870`, `+971 50 123 4567` and `+7 912 345 67 89` kept their code instead of being cut at two digits (`+16`, `+97`, `+79`).
- **Italian landlines keep their 0** (`+39 02 1234567`): the 0 was removed, which changed the number.
- A last single digit is joined to the previous group (`650 296 2870`, not `650 296 287 0`).

## 1.34.0 — 2026-11-13

- **"Check missing fields" also checks e-mail addresses and phone numbers.** A "Wrong format" block at the top of the list names each e-mail (no @, spaces, incomplete domain) and each phone number (not valid in the international format) with a short explanation; tapping it goes to the field. Local numbers (e.g. 0470 12 34 56) are accepted, as at generation, because the country code is added automatically. **Invalid e-mail addresses now also block the generation** of the Excel file (as invalid phone numbers already did), with a message naming the field; not in the club-chairman / district signing modes, where the received dossier is taken as it is.

## 1.33.0 — 2026-11-13

- **Application form: "🔎 Check missing fields" button**, next to "Clear form". It opens a list of what is still missing — key fields, attachments (pass photo, payment proof, ID scan, host-family letter), signatures and the reciprocity commitment — grouped by section. Tapping an item closes the list and takes you to the field, which flashes. The other empty fields (optional or conditional) are folded below. The list and the "fields completed" counter now come from the same function, so they always agree.

## 1.32.0 — 2026-11-13

- **New Commitment to Reciprocity.** The contract now asks to host **one** young person for **one week** (two young people, one week each, only if the candidate goes outside Europe and there are not enough host families; up to three weeks for a young person from Japan). The rule that moved a week to the next year is removed. Grammar corrected throughout (hyphens, numbers in words, "members of our family", "responsible and respectful manner", "free of charge", "both parties", "Application Form (AF)"…), title and signature labels fixed ("Commitment to Reciprocity", "Signature of parent(s)/guardian and candidate(s)", "Chairman of the Lions Club"). The Word file in `documents/`, the signed-contract template and the text shown in the application form are updated together. Contracts already signed with the old text stay valid; new applications use the new text.

## 1.31.1 — 2026-11-09

- Admin: the "Attachment limits" section is now a compact table (one line per attachment type, four values per line) instead of ten stacked fields, so it fits a phone screen.

## 1.31.0 — 2026-11-09

- Form filler: attachments are now checked when added. A photo, ID / passport scan or PDF that is **too small or too light** is refused with a clear message (photo: shorter side under 400 px or under 20 KB; scan: longer side under 1000 px or under 60 KB; PDF under 20 KB). Images that are **too heavy are reduced automatically** (size, then JPEG quality) to 1 MB for the photo and 1.5 MB for scans and the payment proof, and the candidate is told ("reduced from 6.2 MB to 0.9 MB"). A PDF cannot be reduced in the browser, so it is refused above 5 MB.
- Admin, "Site & season" tab: new "Attachment limits" section to change all these thresholds (saved as `UPLOAD_LIMITS` in `districts_data.js` with "Save the data").
- Generated application files (ZIP, Excel): the files inside now carry the date and time they were generated, instead of a fixed "1 January 2024".

## 1.30.0 — 2026-11-09

- Form filler: the passport / ID card scan and the host-family letter now stay attached after a page refresh. They are kept in this browser only (IndexedDB), for 30 days like the rest of the draft, and are erased by "Clear form" or when the draft expires. Previously the scan was deliberately never kept.
- The "Letter to Host Family" Word template no longer depends on the year: it is now `documents/Letter_to_Host_Family.docx` (renamed from `…_2026.docx`), used by the form filler, the home page and the admin Documents tab. Nothing to upload at each new season, and the download link no longer breaks (it was a dead link for 2027).
- Generated application files (ZIP, Excel): the files inside now carry the date and time they were generated, instead of a fixed "1 January 2024".

## 1.29.0 — 2026-11-09

- **Form filler: the same frame around every question.** The choice questions (Lion? Yes/No, Knowledge of English Good/Fair/None, T-shirt size S–XXL, "Previously participated", sport, swim, smoke, vegetarian, vegan, LEO, the medical questions, "country of Europe") now look like the text fields: the label above, then a frame identical to the text fields (same background, border and corners) that holds the buttons. The old cards (label on the left, buttons on the right) were cut off on a phone. *Lion?* is now full width on a phone.
- **Reference date of the age = 1 July of the season's year (2027 for 2026-2027).** The embedded form template is the 2026 one (reference date 01/07/2026, label "Age on 01/07/2026", year 2026, proposed dates 01-07-2026 → 31-08-2026): the form filler now moves its year, the reference date of the computed age, its label and the proposed dates to the season's year (`YEAR` in `camps_data.js`), so the age is computed on 01/07/2027. A template of the season's own year is left as it is. (This change was prepared with 1.28.0 but was not part of that release.)

## 1.28.0 — 2026-11-08

- **Application form (form filler): no more "Age on 01/07/…" field.** That field wrote into a helper cell of the family-data section; the age is computed by the form itself (cell next to the date of birth: `=IF(X17>0,(D61-X17)/365,0)`), so there is nothing to type.
- **The date of birth is written as a real date in the Excel file** (a date number plus a dd/mm/yyyy format; the form's cell was formatted as text). Without it, the computed age could not work. The tracker reads both the new date cells and the older text dates.

## 1.27.1 — 2026-11-08

- **No more false "Tests failed" e-mails after a save from the administration.** A save made in the administration (camps, home page) reaches `main` before the page fingerprints (`?v=…`) are refreshed by the rebuild robot, whose commit is `[skip ci]`; the *Tests* workflow, started at the same moment, then saw outdated fingerprints and failed although the site was fine. On a push, the *Tests* workflow now refreshes the fingerprints first (like the robot does); pull requests stay strict.

## 1.27.0 — 2026-11-08

- **Edit / Preview switch for the announcement banner.** In the administration (*Home page* section), two buttons *✏ Edit* and *👁 Preview* switch the banner field between the text you type and the banner as the public site will show it (the same cleaning of the HTML is applied: only bold, italic, links, lists… are kept). The text is not changed by switching, and *Save the data* saves what is in the field. An empty banner shows a note that the site keeps its default text. The HTML cleaning code now lives in `js/clean-html.js`, shared by the site and the administration.

## 1.26.1 — 2026-11-08

- **The "YCE Page" address is removed everywhere.** The "lions-yce-belgium.be ↗" line is gone from the camp sheet (the *Website* line stays), and the `yce_url` field is deleted from the data (active camps and archive), from the camp edit card and from the camp data structure. Importing an old backup file ignores that field.

## 1.26.0 — 2026-11-08

- **Contact details are no longer shown on the public camp sheet.** The *Contact* block (name, e-mail, phone) is removed from the camp sheet seen by candidates; it is reserved for the Lions coordinator of the area. The application deadline stays visible (in an *Application* block). The contact data is still stored with the camps and editable in the administration.
- **New camp for 2027: Lions Camp Beitostølen 2027 – Knights of the Light** (Norway): adapted winter sports camp for young people with a physical or visual disability, 7–14 March 2027 (RidderWeek, with Foreningen Ridderrennet), 18–25 years. Flagged ♿ Inclusion and ❄ Winter. Fee, application deadline and contact are not filled in yet.
- **Period blocks in date order on the camp sheet.** The *Camp Period*, *Family Stay* and *Second Family Stay* blocks are now listed by start date, as in the lists (usually the family stay first, then the camp). When there are three blocks, the third one spans the full width.

## 1.25.0 — 2026-11-08

- **Sort by continent** on the phone list (first choice of the sort selector; left out when all the camps shown are on the same continent, like *Country* for a single country).
- **Camp cards: periods in date order.** The family stay, the second family stay and the camp are listed by start date (usually the family stay first, then the camp), on the phone cards and in the map's country panel.
- **Season chip only when needed.** The "📅 2026-2027" chip on the cards, and the *Season* filter, now appear only when camps of more than one season are in the list (i.e. while camps of the previous season are still active).
- **Price sort uses the price in euros.** "370 Euro Or 420 USD" now counts as 370 (before, the two numbers were glued into 370420 and the camp came first when sorting downwards). Free camps (0 or "No camp fee") sort as 0. Camps priced only in another currency (USD, CAD, CHF) are converted at an indicative rate, for the order only; camps without a price are always last, in either direction (as are camps without a date when sorting by date).

## 1.24.0 — 2026-11-08

- **Sort the camp list on the phone.** On the right of the *Filters* button, a sort selector (Country, Name, Date, Price) with an ascending/descending button. It is hidden when the list has one camp or none, and the *Country* choice is left out when all the camps shown are from the same country (e.g. after filtering by a country). Camps without a camp date come last when sorting by date. Price sorts by the number, whatever the currency.
- **♿ Inclusion and ❄ Winter chips in the summary lists.** The camp cards of the phone list and of the map's country panel, and the camp name in the table, now show a "♿ Inclusion" and/or "❄ Winter" chip for the camps concerned.
- **Country flag and second family stay in the lists.** The camp table and the phone cards show the country's flag in front of its name (two flags for *Czech rep. and Slovakia*). When a camp has a second host-family period, the table and the cards (and the map's country panel) show a second line for it; camps with a single family stay are unchanged.

## 1.23.0 — 2026-11-08

- **Winter camps are identified.** New "❄ Winter camp" flag: the camp sheet shows a "❄ Winter camp" tag next to the country, the public list has a *Winter camps* pill in the new *Camp type* filter section (count that follows the other filters, chip in the active-filter bar, cleared by *Reset all filters*), and the edit card has a *❄ Winter camp* Yes/No field. Five camps are flagged: Lions Escapade Northeast, Namaste India (Central), Heritage Horizons – Northern India, Lions Youth Camp Italia Winter and the Sri Lanka camp (listed under Wintercamps on lionscamp.at).

## 1.22.1 — 2026-11-08

- **Durations are counted in nights.** On the camp sheet, the *Camp Period*, *Family Stay* and *Second Family Stay* durations and the *Total stay in country* are now numbers of nights (end date minus start date). When the family stay ends the day the camp starts, that day was counted twice in the sum of the days (e.g. 8 + 15 days for a 22-day total); in nights the total is the sum of the periods (7 + 15 = 22 nights).
- **New camp for 2027: Iceland – Stykkishólmur 2027** (Snæfellsnes, west coast; camp 5–16 July 2027, dates still to be confirmed; no host family stay; 18-21 years; 200 EURO). Contact: PCC Björg Bára Halldórsdóttir, YCE Chairperson MD109. The application deadline printed on the flyer (31 March 2026) is shown as 31 March 2027 and marked to be verified.

## 1.22.0 — 2026-11-08

- **Duration of the family stay.** The *Family Stay* block of the camp sheet (and the *Second Family Stay* block when there is one) now shows its duration in days under the dates, like the *Camp Period* block (start and end days included).

## 1.21.0 — 2026-11-08

- **♿ Inclusion tag on the camp sheet.** Camps flagged as inclusion / special camps show a "♿ Inclusion" tag next to the country in their sheet. The flag now covers camps for young people with disabilities *and* other special-needs camps: the Hannover 2027 camp for young people with Type 1 diabetes is flagged. The filter is renamed *Inclusion camps*, and in the administration the edit card field is *♿ Inclusion / special camp (disability, special needs)* (Yes/No).
- **Second family stay.** A camp can have a second host-family period (two new optional fields in the edit card). The camp sheet shows a *Second Family Stay* section **only** for those camps, arrival/departure take it into account. Filled in for Poland, Serbia, Netherlands (Camp 2), Mexico (Verano del 27), Sri Lanka and Wisconsin; the earlier notes about a second stay are removed from their *Host family activities*.
- **Camp sheet: the *Complete Timeline* section is removed.** It repeated the dates already shown in the Camp Period, Family Stay and Total Presence blocks right below it.

## 1.20.0 — 2026-11-08

- **Filter for camps for people with disabilities.** The public camp list has a new *Inclusion* filter: one tap on "♿ Camps for people with disabilities" keeps only those camps (with a count that follows the other filters, a chip in the active-filters bar, and it is cleared by *Reset all filters*). Three camps are flagged for now: Freewheeling Sicilia, Campo Toscana Giovani con disabilità and Campo Emilia Knights of light (a camp for visually impaired young people). Coordinators set it in the camp edit card (new field *Camp for people with disabilities*, Yes/No).
- **Several contact e-mails on a camp.** The *Contact e-mail* field of the edit card accepts several addresses separated by a semicolon (each one is checked); the public camp sheet shows each as its own link. Freewheeling Sicilia now lists both its addresses.

## 1.19.0 — 2026-11-08

- **Camp flyer link.** Each camp sheet can now carry a link to the camp's flyer: a *Flyer* line ("View the camp flyer ↗") in the **Links** block opens the original image on lionscamp.at in a new tab. Coordinators set it in the camp edit card (new field *Camp flyer (link to the image)*; it must be an https address). The 78 camps that have a flyer on the lionscamp.at camp list are filled in; Hauts-de-France, Netherlands Camp 1 and Lake Steinhude have none yet. The images are not copied into the repository: only the link is stored.

## 1.18.2 — 2026-11-08

- **New camp for 2027: Lions Youth Camp Sweden 2027 – Forest, Water & Adventure** (Vetlanda and surroundings; family stay 17–24 July, camp 24 July – 7 August 2027; 17–21 years; 150 EURO; 25 participants). The 2026 Swedish camp (Sollefteå) is a different edition and stays in the list until it is archived.

## 1.18.1 — 2026-11-07

- **Filter counts follow the other filters.** On the public site, the number on each chip now counts the camps that pass all the *other* filters: choosing a season recounts the continents, the countries and the states; choosing a continent or an age recounts the seasons; and so on. Before, the continent counts always showed every season together (e.g. Asia 16 while the 2026-2027 season had fewer). Chips that would give no camp are dimmed, not removed.

## 1.18.0 — 2026-11-06

- **Phone numbers on the camp sheet:** numbers with a country code are spaced by country (`+524921243877` → `+52 492 124 3877`) and are underlined links that open a WhatsApp chat. Numbers written without a country code stay as typed, without a link.

## 1.17.0 — 2026-11-06

- **Mobile: same look on Android and iOS.** Buttons and fields of the tool pages (administration, form filler, tracker, vault) are now at least 44 px high, text fields use 16 px so iOS no longer zooms in when you tap them, drop-downs show the same arrow everywhere, and the safe areas of notched phones are respected.
- **Administration on a phone:** the camp edit card shows Apply / Cancel / Delete as three equal buttons under the title, the Camps toolbar is a two-column grid with *Save to the site* on the full width, and the three tabs fit the screen without sideways scrolling.

## 1.16.1 — 2026-11-05

- **Two new Norwegian camps for 2027** added to the camp list: *Lions Camp Imagine Peace* (family stay 07–12 July, camp 12–25 July, 18–22 years, 200 EURO) and *Lions Camp Hardangervidda* (12–24 July, 18–23 years, no camp fee, no Internet). No Norwegian camp existed in 2026 or in the archive, so nothing is duplicated.

## 1.16.0 — 2026-11-01

- **Map: one dot per camp.** In a country view, every camp that has coordinates gets a dot on the public map; a click opens the camp's details. Camps without coordinates stay in the list as before.
- Camps tab: new **📍 Import coordinates (GeoJSON)** button for the Lions camps layer published on NextGIS (`lionscamps.nextgis.com`). The file is read in the browser; only latitude and longitude are kept (names and e-mails in the file are ignored). Camps are matched by country and name or place, shown with a percentage, and ticked in advance only when the match is above 90 % and unique. Works with EPSG:3857 (NextGIS) and plain longitude/latitude.
- Camps tab: the camp sheet has **Latitude** and **Longitude** fields (checked: both or none, within -90..90 and -180..180).

## 1.15.1 — 2026-10-31

- Camps tab: each pair in **Check duplicates** shows a **similarity percentage** (name 30 %, place 30 %, start date 25 %, contact e-mail 15 %), highest first. The directory import shows the same percentage on its `UPDATE?` matches.

## 1.15.0 — 2026-10-31

- Camps tab: the camp sheet has a **✕ Delete** button to remove a camp for good (a duplicate or a mistake, after confirmation). Archiving stays for camps of past seasons.
- Camps tab: the list is now sorted by **country name, A to Z**, no longer grouped by continent first.
- Camps tab: new **continent filter** next to the search box.
- Camps tab, Check duplicates: each camp of a pair has an **✏ Edit** button that opens its sheet (to compare, correct or delete it); the list refreshes when the sheet is closed. The Archive button there is gone.

## 1.14.1 — 2026-10-31

- Camps tab, directory import: a camp that has been **renamed** is now recognised instead of being added a second time. Besides the name, the import compares the country, the camp start date, the place and the contact e-mail ("same dates and place", "same dates and contact"). Example: "Brussels Lions Youth Camp" and "Belgium Lions YCE Camp 2027" (same dates, same place in Limburg, same contact). Such matches are shown as `UPDATE?` and are never pre-ticked.
- Camps tab: new **🔎 Check duplicates** button lists the pairs of active camps that look like the same camp, with an Archive button on each, to clean up duplicates already created by an earlier import.

## 1.14.0 — 2026-10-27

- Camps tab, directory import: a **new** camp for a later season can suggest the earlier camp it may replace, in the same country, with the same contact, a close location or a close name, or because it is the country's only earlier camp. For example: "may replace Vision (2025-2026, only earlier camp in Bangladesh) — archive the old camp". The box is never pre-ticked. When ticked, the old camp is archived along with the import and leaves the public site at the next save. Old camps without an announced successor stay active, as before.

## 1.13.1 — 2026-10-26

- Public site: camps archived or edited from the administration page show up at once. Before, phones could keep showing the old camp list from their cache (for example 116 camps after the list was cut to 101), because `camps_data.js` kept the same address when only the data changed. Every page now loads its scripts and data as `file.js?v=VERSION.fingerprint`, where the fingerprint is the first 8 hex digits of the file's SHA-256. The rebuild robot re-stamps the pages after every push, administration saves included, and the `version` test checks the fingerprints.
- Camps tab, directory import: archived camps are no longer offered as "NEW" (pre-ticked) or listed in the review. They are recognised by the same name, or a close name in the same country, and only counted in the summary ("N archived (left out)"). To bring one back, use "Restore" in the Archived tab.

## 1.13.0 — 2026-10-25

- Vault e-mails go through the MD's Gmail account instead of Brevo. The setup guide covers the Google app password, the Supabase SMTP settings for sign-in links (`smtp.gmail.com`, port 465) and the `vault-notify` secrets (`SMTP_USER`, `SMTP_PASS`). The function speaks SMTP itself over an encrypted connection on port 465, because Supabase blocks port 587 in its functions. It still needs no library.

## 1.12.0 — 2026-10-25

- Vault, automatic e-mails (to be installed, see `docs/VAULT_SETUP.md` § 4 bis): a Supabase function, `supabase/functions/vault-notify`, e-mails the person who must act at each step. That is the parent, the club president, the district coordinators, the national team, or the candidate when a file is sent back or answered. The e-mail holds the candidate's name, the step and a link, never the file. It is sent through Brevo and recorded in the file history. The webhook secret protects the function from outside calls.
- `VAULT_AUTO_EMAIL` in `districts_data.js` (false until the function is installed): when true, the page says the vault sends the e-mail instead of offering a draft to write.

## 1.11.0 — 2026-10-25

- Vault, clearer steps: every file shows who it is waiting for and what they must do ("Waiting for the parent / guardian (address): sign in to the vault with this address and approve the file"), or "Your turn" when it is the reader's step. The list says who each file waits for.
- A club president or parent who signs in before a file reaches them is told that nothing is waiting yet and why (under 18, the parent approves first), instead of only seeing "Start my application". Opening a file link too early explains the same.
- The "let the next person know" box stands out and says the vault does not send that e-mail itself.

## 1.10.0 — 2026-10-25

- Form filler: after generating the ZIP, the candidate gets a single **"Upload to the application vault"** button instead of the two prefilled e-mails (club president, district coordinator). Files now circulate only through the vault: parent, club president (redacted copy), district coordinator, national team. Passport scans and health data no longer travel as e-mail attachments. The handwritten signing screens (`?sign=club`, `?sign=district`) remain available.

## 1.9.1 — 2026-10-25

- Vault: fixed "Could not start two-step verification: Factor not found" at a coordinator's first sign-in. Coming back from the sign-in link, the page opened the session twice, and the two two-step enrolments removed each other. The session now opens once, and an enrolment already removed elsewhere is ignored.

## 1.9.0 — 2026-10-25

- Vault activated: the site is linked to the MD 112 Supabase project (EU, Frankfurt). `yce_vault.html` now shows the sign-in form instead of "Vault not configured yet". The project's 22 isolation checks (`supabase/security_check.sql`) all pass. Before candidates use it: custom SMTP for sign-in e-mails, and a real end-to-end test with fictitious data.

## 1.8.1 — 2026-10-25

- Vault security check (`supabase/security_check.sql`): runs on a real Supabase project. The "unconfirmed account" profiles no longer create a second account with an address that already exists, which Supabase refuses ("users_email_partial_key"). The test database now enforces the same one-address-one-account rule.

## 1.8.0 — 2026-10-25

- Vault (not activated yet): the file view shows the district coordinator and the national team the club section of the application form — club, president, mobile, e-mail — read from the file actually uploaded, next to the club president who signs in the vault. When the two e-mails differ, it is flagged "to check"; nothing is blocked, the circuit stays based on trust between candidate, parent, club president and coordinator.

## 1.7.7 — 2026-10-25

- Vault (not activated yet), access between districts and identity of signers, checked on a real PostgreSQL:
  - **leak fixed**: three internal functions could be called by anyone through the Supabase API, even without signing in, and one of them returned the stored path, file name and list of documents of any application file whose identifier was known (identifiers travel in e-mail links). They can no longer be called from outside.
  - **identity**: a user's identity is now their account's *confirmed* e-mail address, read from Supabase's user table. Before, it was the address written in the session token, so if sign-up without confirmation had been switched on by mistake, an account created with a president's or coordinator's address could have read, commented, uploaded and sent back their files.
  - **signatures**: each one now records, as observed by the database, how the signer proved their identity (e-mail link, two-step code for coordinators and the national team), the session, and the exact statement approved (who, as what, which file, which version). Signing requires a sign-in less than 24 hours old. The file view shows how each signer was identified.
  - **`supabase/security_check.sql`**: a check to run in the Supabase SQL editor on the real project. It plays every profile (other district's candidate, president and coordinator, coordinator without two-step verification, administrator, anonymous visitor, unconfirmed accounts using someone else's address) against a district C file, through tables, storage and API functions, inside a transaction that is rolled back. All rows must be `true`; with the previous schema, 11 of its 22 checks failed.

## 1.7.6 — 2026-10-25

- Personal data of past seasons no longer stays in the browser forever:
  - form filler: drafts of other seasons (full application, photo, passport scan, signatures) are erased. They were never read again once the season changed, so the 30-day expiry never applied to them.
  - tracker: rows of seasons older than the previous one (candidates' names, dates of birth, e-mails, notes) are erased; the previous season is kept.

## 1.7.5 — 2026-10-25

- The administration, vault, tracker and form filler pages no longer display inside a frame of another site (protection against "clickjacking", where a booby-trapped page lays invisible buttons over them to make someone sign, validate or save without knowing). GitHub Pages cannot send the usual header for this, so the page stays hidden until it has checked that it is not framed, and tries to open itself full-window otherwise.

## 1.7.4 — 2026-10-25

- No more code or fonts loaded from other sites:
  - the world map libraries (D3, TopoJSON) and its map data, and the vault's Supabase client, are now served by the site itself from `vendor/` (same pinned versions, licences in `vendor/licenses/`). Before, they came from three CDNs (cdnjs, unpkg, jsDelivr) without any integrity check: a compromised CDN could have run code on the home page — or in the vault, where it could read application files and sessions. The map data was even fetched as "latest 2.x".
  - the home-page fonts are served from `vendor/fonts/` instead of Google Fonts, which received every visitor's IP address (a GDPR concern in the EU).
  - the content security policy of the home page and the vault no longer allows any of these sites.

## 1.7.3 — 2026-10-24

- Stricter limits when reading ZIP archives (application files, Excel and Word documents, camp directory):
  - archives larger than 100 MB are refused before being loaded (50 MB for the vault, its storage limit);
  - "non-recursive" ZIP bombs — hundreds of entries pointing at the same compressed bytes — are refused without unpacking anything;
  - two files with the same name, encrypted entries, and names with control characters or right-to-left override characters (which can disguise an extension, e.g. `photo‮gpj.exe`) are refused;
  - a file whose compression ratio is suspicious is stopped as soon as the limit is crossed, instead of after unpacking up to 60 MB;
  - one unpacking budget per dropped file, shared with the Excel / Word files it contains: a ZIP full of small Office files can no longer make the browser unpack tens of GB.

## 1.7.2 — 2026-10-24

- Vault signatures (not activated yet), stronger link between a signature and the file signed:
  - before signing, the signer's browser downloads the stored file and recomputes its SHA-256 fingerprint; the signature is refused if it does not match the fingerprint recorded at upload (file altered, or declared with a false fingerprint). The fingerprint sent with the signature is the one computed from the real file.
  - a signed version can no longer be deleted — neither the stored file nor its record — by the candidate, the coordinator or the national team, until the end of the retention period. Only a draft that was never sent and never signed can lose a wrong upload. Before, the candidate (file sent back for correction) or the coordinator / national team at their step could delete the stored copy of a version already signed.

## 1.7.1 — 2026-10-24

- Tracker CSV export: the protection against spreadsheet formulas (a cell starting with `=`, `+`, `-` or `@` is prefixed with an apostrophe) now also catches formulas hidden behind leading spaces, non-breaking spaces or line breaks, and the full-width signs `＝ ＋ － ＠`. Phone numbers and plain numbers stay unchanged.

## 1.7.0 — 2026-10-24

- Administration, Site & season tab: the national team section is titled **Multi District 112** and starts with an editable **multiple district number** (`MD` in `districts_data.js`, published with "Save the data"). The number is used in the district badges ("112 A"), the team titles, the application form and the generated file names.
- The team lists are titled **National Commission MD 112** and **Outgoing Secretaries MD 112**, in the administration and on the home page.
- National team list in the administration: role, club, e-mail and phone each on their own line.

## 1.6.0 — 2026-10-24

- District codes can now have several characters: a letter, then letters or digits, up to 4 (`A`, `CC`, `A1`), for multiple districts whose districts are not single letters. The administration accepts them when adding a district, and the form filler (`?district=CC`), the tracker, the generated file names and the vault follow.
- Tracker: each district filter shows its YCE coordinator (from the administration's district list) when hovered.
- Administration: in the district and national team lists, the phone number is on its own line.
- The Commitment file name used a fixed "2026_112"; it now follows the season year and the multiple district.

## 1.5.1 — 2026-10-24

- After an update, pages no longer mix the new page with old scripts kept by the browser (which could show, for example, empty "National team" lists in the administration with the header still at the previous version). Every page now loads its scripts and stylesheets with the version number in their address (`js/admin.js?v=1.5.1`), so a new version is picked up at once.
- `tools/stamp_version.py` writes these numbers; the `version` test checks them.

## 1.5.0 — 2026-10-24

- Administration, Site & season tab: the **National Commission** and the **Outgoing Secretaries** shown in "The Team" are managed like the districts — list with an Edit button per member, add, remove, ▲ ▼ to change the display order.
- New **Administration fee & bank details** section: fee, IBAN (check digits verified before saving), BIC, beneficiary, communication. The home page shows these values in "How to Apply" (fee amount everywhere it appears).
- Both are stored in `districts_data.js` (`TEAM`, `PAYMENT`) and published with "Save the data".

## 1.4.2 — 2026-10-24

- Form filler (admin mode): the bottom bar no longer repeats the tool menu — the "Applications tracker", "Camps", "Site admin" buttons are gone (use the menu under the header). "Other template" and "Country" are grouped behind an **⚙ Admin options** button. The code map link moved to the administration page's **?** help.
- Smaller bottom bar on phones.

## 1.4.1 — 2026-10-24

- Compact header on phones for the tool pages (form filler, tracker, vault, administration): smaller logo and title on a single line, subtitle hidden, buttons kept on the same line. The version number now sits next to the page title.

## 1.4.0 — 2026-10-24

- Administration, Site & season tab: districts are shown as a list (district, coordinator, club, e-mail, mobile) with an **Edit** button on each row, an **Add a district** button (one letter A–Z) and a **Remove district** button in the edit panel. Changes are published with "Save the data", in one commit.
- The pages follow the list of districts instead of assuming A–D: tracker filters, form filler header and district stamping (`?district=E`), application forms read back by the tracker and the form. The site's contact cards already did.
- In the vault (once activated), the coordinator of a new district is added in its Team panel.

## 1.3.0 — 2026-10-24

- Administration: once unlocked, the passphrase is no longer asked again after a refresh, or when a phone reloads the page after switching apps or browser tabs. The unlocked token is kept in the browser tab's session only: it disappears when the tab is closed, after 1 hour without activity, or with "Forget on this device".

## 1.2.2 — 2026-10-24

- Administration page: the "How it works" explanation no longer takes the top of the page; it opens in a window from the **?** button of the header (or the "Which token?" link on first connection).

## 1.2.1 — 2026-10-24

- Shared look of the tool pages (form filler, tracker, vault, administration) moved to `css/tools.css`: theme colours, header, tool menu, sections, labels. Each page keeps only its own styles.
- Small harmonisation: same header size and section spacing on every tool; secondary text slightly more readable (the higher-contrast grey of the vault is now used everywhere); the orange warning colour was missing in the form filler's dark theme.
- The form filler's "Camps" admin button opens the Camps tab of the administration page directly.

## 1.2.0 — 2026-10-24

- One administration page with three tabs — Site & season, Camps, Documents — sharing a single GitHub token: the passphrase is typed once per visit instead of once per page.
- The camp manager is now the Camps tab (`yce_admin.html#camps`); the old `yce_camps.html` address redirects there. The duplicate "replace the camp list (JSON)" upload of the old admin page is gone: use "Import JSON backup" in the Camps tab.
- Tool menu under the header of the form filler (admin mode), tracker, vault and administration pages; candidates and club presidents only see the link back to the site.
- "Staff tools" link in the site footer.

## 1.1.0 — 2026-10-24

- Official documents (reference application form, Commitment to Reciprocity, host-family letter, Commitment generation template) moved to the `documents/` folder; the site's download links, the form filler and the admin uploads follow.
- Camp scraper (notebook + enrichment script) moved to `tools/scraper/`.
- Old direct links to the documents at the root of the site no longer work: use the links on the home page.

## 1.0.1 — 2026-10-24

- README brought up to date: application vault, passport / ID card rule, camp explorer filters and mobile drawer, version number, contribution rules (one pull request per change), current repository layout.

## 1.0.0 — 2026-10-24

First numbered version, covering the platform as it stands:

- Public site: camp explorer with filters (season, continent, country, state, period, age), world map following the filters, mobile filter drawer, photo gallery, district contacts.
- Application form filler: Excel application form, Commitment to Reciprocity, signatures, photo, payment proof, passport / ID card scan (passport outside Europe, scan may follow during renewal), ZIP for the club and district.
- District tracker: received ZIPs, completeness check, CSV export.
- Administration and camp manager: season, coordinators, home page, gallery, camp directory, saved as atomic commits to GitHub.
- Application vault (Supabase, not yet activated): central storage, parent approval, club / district / national sign-off, redacted club copy, two-factor sign-in for staff, 2-year retention.
- Security: escaped output and content security policy on every page, bounded ZIP reading, admin passphrase, automated tests on every pull request.
