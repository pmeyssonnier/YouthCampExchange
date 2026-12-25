import { chromium } from '@playwright/test';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { ROOT, FIX, CDN, launchOpts } from './helpers.mjs';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  let data; try { data = fs.readFileSync(p); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(data);
});
await new Promise(r => srv.listen(8875, r));
const br = await chromium.launch(launchOpts);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const B = 'http://localhost:8875/';
const ctx = await br.newContext();
const pg = await ctx.newPage(); const errs = [];
pg.on('pageerror', e => errs.push(e.message));
pg.on('dialog', d => d.accept());

// SEC-01 : bandeau sur les écrans de signature uniquement
await pg.goto(B + 'yce_form_filler.html?sign=club'); await pg.waitForTimeout(700);
ok(await pg.isVisible('.sign-warn'), 'identity warning shown in club signing mode');
ok(/own e-mail address/.test(await pg.textContent('.sign-warn')), 'warning tells to reply from own address');
await pg.goto(B + 'yce_form_filler.html?sign=district'); await pg.waitForTimeout(700);
ok(await pg.isVisible('.sign-warn'), 'identity warning shown in district signing mode');
await pg.goto(B + 'yce_form_filler.html'); await pg.waitForTimeout(700);
ok(!(await pg.isVisible('.sign-warn')), 'no signing warning for candidates');

// SEC-03 : brouillon horodaté, restauré avec avertissement, effacé après 30 jours
await pg.evaluate(() => localStorage.clear());
await pg.goto(B + 'yce_form_filler.html'); await pg.waitForTimeout(700);
await pg.fill('#f-F16', 'Doe'); await pg.dispatchEvent('#f-F16', 'input'); await pg.waitForTimeout(600);
const key = await pg.evaluate(() => DRAFT_KEY);
const d0 = JSON.parse(await pg.evaluate(k => localStorage.getItem(k), key));
ok(d0 && typeof d0.ts === 'number' && d0.v.F16 === 'Doe', 'draft saved with a timestamp');
await pg.reload(); await pg.waitForTimeout(800);
ok((await pg.inputValue('#f-F16')) === 'Doe', 'fresh draft restored');
ok(/Draft restored.*shared computer/.test(await pg.textContent('#status')), 'restore notice shown: ' + await pg.textContent('#status'));
await pg.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.ts = Date.now() - 31 * 86400000; localStorage.setItem(k, JSON.stringify(d)); }, key);
await pg.reload(); await pg.waitForTimeout(800);
ok((await pg.inputValue('#f-F16')) === '', 'expired draft not restored');
ok(!/Doe/.test(await pg.evaluate(k => localStorage.getItem(k) || '', key)), 'expired draft data erased from the browser');
ok(/older than 30 days/.test(await pg.textContent('#status')), 'expiry notice shown');
await pg.evaluate(k => localStorage.setItem(k, JSON.stringify({ v: { F16: 'Legacy' }, x: {}, t: {}, s: {} })), key);
await pg.reload(); await pg.waitForTimeout(800);
ok((await pg.inputValue('#f-F16')) === 'Legacy', 'legacy draft without timestamp still restored');

// SEC-14 : export CSV neutralisé
await pg.goto(B + 'yce_tracker.html'); await pg.waitForTimeout(500);
const csv = await pg.evaluate(() => ['=HYPERLINK("http://x","y")', '+SUM(A1)', '-2+3+cmd|x', '@SUM(1)', '\t=1', '+32 470 12 34 56', '-12', '2008-05-12', 'Doe', ''].map(csvSafe));
ok(csv[0] === "'=HYPERLINK(\"http://x\",\"y\")" && csv[1] === "'+SUM(A1)" && csv[2] === "'-2+3+cmd|x" && csv[3] === "'@SUM(1)" && csv[4] === "'\t=1", 'formulas neutralised: ' + JSON.stringify(csv.slice(0, 5)));
ok(csv[5] === '+32 470 12 34 56' && csv[6] === '-12' && csv[7] === '2008-05-12' && csv[8] === 'Doe', 'phones, numbers and text untouched');
// variantes : espaces de tête (normaux, insécables, idéographiques, retour à la ligne) et signes pleine chasse
const csv2 = await pg.evaluate(() => [' =HYPERLINK("http://x")', ' =1+1', '\n@SUM(1)', '　+SUM(A1)', '＝HYPERLINK(1)', '＠SUM(1)', ' +32 470 12 34 56', 'Jean-Pierre'].map(csvSafe));
ok(csv2.slice(0, 6).every(s => s[0] === "'"), 'formulas behind leading spaces or full-width signs neutralised: ' + JSON.stringify(csv2.slice(0, 6)));
ok(csv2[6] === ' +32 470 12 34 56' && csv2[7] === 'Jean-Pierre', 'spaced phone and hyphenated name untouched');
// export complet : toutes les colonnes d'une candidature piégée passent par la protection
{
  const evil = '=HYPERLINK("http://evil","x")';
  await pg.evaluate(e => { ROWS['C_evil_x'] = { dist: 'C', fam: e, fir: ' ' + e, sex: '+cmd|x', dob: '@SUM(1)', age: 17, club: '＝1+1', email: '-1+cmd', mobile: '+32 470 12 34 56',
    pref1: e, pref2: '', pref3: '', missing: [e], status: 'Incomplete', notes: '\n' + e, updated: '' }; }, evil);
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => exportCsv())]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  const cells = text.split('\r\n')[1].split(';').map(c => c.replace(/^"|"$/g, '').replace(/""/g, '"'));
  const risky = cells.filter(c => /^\s*[=+\-@＝＋－＠]/.test(c) && !/^[+-]?[\d\s().\/-]+$/.test(c.trim()));
  ok(!risky.length && cells.includes('+32 470 12 34 56'), 'CSV export: no cell can start a formula ' + JSON.stringify(risky));
  await pg.evaluate(() => { delete ROWS['C_evil_x']; });
}

// données des saisons passées effacées du navigateur : tracker (au-delà de la saison précédente), brouillons du formulaire
{
  const Y = +(await pg.evaluate(() => YEAR));
  await pg.evaluate(y => { localStorage.setItem('yce_tracker_' + (y - 3), '{"A_old_x":{"fam":"Old"}}'); localStorage.setItem('yce_tracker_' + (y - 1), '{}');
    localStorage.setItem('yce_form_draft_' + (y - 1), '{"ts":1,"v":{"F16":"Old"}}'); localStorage.setItem('yce_form_draft_' + y + '_x', 'keep'); }, Y);
  await pg.goto(B + 'yce_tracker.html'); await pg.waitForTimeout(400);
  const k1 = await pg.evaluate(() => Object.keys(localStorage));
  ok(!k1.includes('yce_tracker_' + (Y - 3)) && k1.includes('yce_tracker_' + (Y - 1)), 'tracker: rows older than the previous season erased, previous season kept');
  await pg.goto(B + 'yce_form_filler.html'); await pg.waitForTimeout(800);
  const k2 = await pg.evaluate(() => Object.keys(localStorage));
  ok(!k2.includes('yce_form_draft_' + (Y - 1)) && k2.includes('yce_form_draft_' + Y + '_x'), 'form: drafts of other seasons erased');
}

// SEC-10 : dates du site et du gestionnaire de camps
await pg.goto(B + 'index.html'); await pg.waitForTimeout(500);
// carte publique : un point par camp dont les coordonnées sont connues (vue pays)
{
  const dots = await pg.evaluate(async () => {
    const c0 = CAMPS.find(c => c.country === 'Belgium') || CAMPS[0];
    const country = c0.country;
    const withCoords = CAMPS.filter(c => c.country === country);
    c0.detail = Object.assign({}, c0.detail, { lat: 50.93, lon: 5.33 });
    withCoords.forEach(c => { if (c !== c0 && c.detail) { delete c.detail.lat; delete c.detail.lon; } });
    switchTab('map', document.querySelector('.tab-btn[onclick*="map"]')); await new Promise(r => setTimeout(r, 900));
    zoomContinent(c0.continent); await new Promise(r => setTimeout(r, 900));
    zoomCountry(country); await new Promise(r => setTimeout(r, 1700));
    const n1 = document.querySelectorAll('.camp-dot').length;
    goBack(); await new Promise(r => setTimeout(r, 300));
    const n2 = document.querySelectorAll('.camp-dot').length;
    delete c0.detail.lat; delete c0.detail.lon;
    return { n1, n2 };
  });
  ok(dots.n1 === 1, 'country view: one dot for the one camp with coordinates: ' + dots.n1);
  ok(dots.n2 === 0, 'dots removed when leaving the country view: ' + dots.n2);
}
ok(await pg.evaluate(() => parseDate('31-02-2026') === null && parseDate('45-13-2026') === null && parseDate('29-02-2028') !== null && parseDate('28-02-2027') !== null), 'site rejects impossible dates, keeps leap day');
await pg.goto(B + 'yce_admin.html#camps'); await pg.waitForTimeout(700);
const r = await pg.evaluate(() => {
  const res = {};
  const tryIt = (label, f) => { openEdit(0); f(); document.getElementById('log').innerHTML = ''; saveEdit(); res[label] = document.getElementById('log').textContent; };
  const set = (id, v) => { document.getElementById(id).value = v; };
  tryIt('impossible', () => set('e-camp_starts', '31-02-2027'));
  tryIt('inverted', () => { set('e-camp_starts', '20-07-2027'); set('e-camp_ends', '10-07-2027'); });
  tryIt('family inverted', () => { set('e-family_stay_starts', '20-07-2027'); set('e-family_stay_ends', '10-07-2027'); });
  tryIt('ages', () => set('e-age_requirements', '21-17'));
  tryIt('website', () => set('e-website', 'javascript:alert(1)'));
  tryIt('email', () => set('e-contact_email', 'x"><img>'));
  tryIt('valid', () => { set('e-camp_starts', '01-07-2027'); set('e-camp_ends', '10-07-2027'); });
  res.mdy = [mdyToDmy('02-31-2027'), mdyToDmy('07-15-2027'), mdyToDmy('13-01-2027')];
  return res;
});
ok(/Not a valid date/.test(r.impossible), 'camp manager refuses 31-02: ' + r.impossible);
ok(/start date is after/.test(r.inverted), 'camp manager refuses inverted camp dates');
ok(/Family stay: the start date is after/.test(r['family inverted']), 'camp manager refuses inverted family stay');
ok(/minimum is above/.test(r.ages), 'camp manager refuses min age > max age');
ok(/web address/.test(r.website), 'camp manager refuses javascript: website');
ok(/e-mail is not valid/.test(r.email), 'camp manager refuses malformed e-mail');
ok(/Camp updated/.test(r.valid), 'valid edit still accepted: ' + r.valid);
ok(r.mdy[0] === null && r.mdy[1] === '15-07-2027' && r.mdy[2] === null, 'directory import drops impossible dates: ' + JSON.stringify(r.mdy));
// import du répertoire : les camps archivés ne sont ni proposés ni affichés
{
  const rv = await pg.evaluate(() => {
    const keep = ARCH; ARCH = [{ camp_name: 'Fjord Adventure Camp', country: 'Norway' }, { camp_name: 'Desert Stars', country: 'Jordan' }];
    const t = (name, country) => ({ name: name, country: country, cs: '01-07-2027', ce: '10-07-2027', langs: [] });
    buildReview('directory.xlsx', [t('Fjord Adventure Camp', 'Norway'), t('Lions Desert Stars Camp 2027', 'Jordan'), t('Brand New Andes Camp', 'Peru')]);
    const out = { body: document.getElementById('rev-body').textContent, note: document.getElementById('rev-note').textContent, n: document.querySelectorAll('#rev-body input').length };
    ARCH = keep; cancelReview(); return out;
  });
  ok(!/Fjord|Desert/.test(rv.body) && rv.n === 1 && /Brand New Andes Camp/.test(rv.body), 'directory import: archived camps (exact and close names) left out, new camp offered: ' + rv.body);
  ok(/2 archived \(left out/.test(rv.note), 'directory import: note counts the archived camps left out: ' + rv.note);
}
// import du répertoire : un nouveau camp propose d'archiver l'ancien camp équivalent (case non cochée d'avance)
{
  const rp = await pg.evaluate(() => {
    const keepC = CAMPS_W, keepA = ARCH;
    CAMPS_W = [
      { country: 'Peru', camp_name: 'Andes Discovery', camp_starts: '05-07-2026', detail: { location: 'Cusco', contact_email: 'yce@lions-peru.example' } },
      { country: 'Peru', camp_name: 'Pacific Coast Camp', camp_starts: '10-07-2026', detail: { location: 'Lima' } },
      { country: 'Iceland', camp_name: 'Northern Lights', camp_starts: '01-07-2026', detail: {} },
      { country: 'Chile', camp_name: 'Atacama Stars', camp_starts: '01-07-2026', detail: {} },
      { country: 'Chile', camp_name: 'Patagonia Trek', camp_starts: '15-07-2026', detail: {} }];
    ARCH = [];
    const t = (name, country, extra) => Object.assign({ name: name, country: country, cs: '03-07-2027', ce: '15-07-2027', langs: [] }, extra || {});
    buildReview('directory.xlsx', [t('Inca Trail Youth Camp', 'Peru', { cemail: 'YCE@lions-peru.example' }), t('Volcano Camp', 'Iceland'), t('Easter Island Camp', 'Chile')]);
    const rows = [...document.querySelectorAll('#rev-body .rev-row')].map(r => ({ text: r.textContent, rep: !!r.querySelector('.rev-rep'), checked: !!(r.querySelector('.rev-rep input') || {}).checked }));
    document.getElementById('rva-0').checked = true; // l'admin archive l'ancien camp péruvien, pas l'islandais
    applyReview();
    const out = { rows: rows, active: CAMPS_W.map(c => c.camp_name), arch: ARCH.map(c => c.camp_name + '|' + (c.archived_on ? 'dated' : '')) };
    CAMPS_W = keepC; ARCH = keepA; render(); return out;
  });
  ok(rp.rows[0].rep && /may replace Andes Discovery \(2025-2026, same contact\)/.test(rp.rows[0].text), 'new Peru camp may replace the old one with the same contact: ' + rp.rows[0].text);
  ok(rp.rows[1].rep && /Northern Lights.*only earlier camp in Iceland/.test(rp.rows[1].text), 'only earlier camp of the country proposed');
  ok(!rp.rows[2].rep, 'two unrelated earlier camps in Chile: nothing proposed');
  ok(rp.rows.every(r => !r.checked), 'archiving is never pre-ticked');
  ok(rp.arch.join() === 'Andes Discovery|dated' && !rp.active.includes('Andes Discovery') && rp.active.includes('Northern Lights') && rp.active.includes('Inca Trail Youth Camp'),
    'only the ticked old camp is archived, new camps added: ' + JSON.stringify(rp));
}
// import du répertoire : un camp renommé est reconnu par ses dates, son lieu et son contact ; doublons déjà présents repérés
{
  const du = await pg.evaluate(() => {
    const keepC = CAMPS_W, keepA = ARCH;
    const c = (country, name, start, loc, mail) => ({ country: country, camp_name: name, camp_starts: start, detail: { location: loc, contact_email: mail } });
    CAMPS_W = [
      c('Belgium', 'Brussels Lions Youth Camp', '17-07-2027', 'Limburg, Belgium', 'a@x.example'),
      c('Germany', 'Camp North', '06-08-2027', 'Hamburg', 'de@x.example'),
      c('Germany', 'Camp South', '02-08-2027', 'Munich', 'de@x.example'),
      c('Italy', 'Camp Sea', '18-07-2027', 'Bari', 'it@x.example'),
      c('Italy', 'Camp Mountain', '18-07-2027', 'Aosta', 'it@x.example')];
    ARCH = [];
    const t = (name, country, cs, loc, mail) => ({ name: name, country: country, cs: cs, ce: '30-07-2027', location: loc, cemail: mail, langs: [] });
    buildReview('directory.xlsx', [t('Belgium Lions YCE Camp 2027', 'Belgium', '17-07-2027', 'Limburg, Belgium', 'A@x.example'),
      t('Camp Lakes', 'Italy', '18-07-2027', 'Como', 'it@x.example')]);
    const rows = [...document.querySelectorAll('#rev-body .rev-row')].map(r => r.textContent);
    // le nouveau nom est proposé (case cochée) : gardé si on décoche, appliqué sinon ; un camp au même nom à la casse près n'est pas « renommé »
    const offer = document.querySelectorAll('#rev-body [id^="rvn-"]').length, pre = document.getElementById('rvn-0').checked;
    document.getElementById('rv-0').checked = true; document.getElementById('rv-1').checked = false; document.getElementById('rvn-0').checked = false; applyReview();
    const keptName = CAMPS_W[0].camp_name, endSet = CAMPS_W[0].camp_ends;
    buildReview('directory.xlsx', [t('Belgium Lions YCE Camp 2027', 'Belgium', '17-07-2027', 'Limburg, Belgium', 'A@x.example'), Object.assign(t('CAMP NORTH!', 'Germany', '06-08-2027', 'Hamburg', 'de@x.example'), { ce: '20-08-2027' })]);
    const again = [...document.querySelectorAll('#rev-body .rev-row')].map(r => r.textContent), caseOnly = document.querySelectorAll('#rev-body [id^="rvn-"]').length;
    document.getElementById('rv-0').checked = true; applyReview();
    const newName = CAMPS_W[0].camp_name, logTxt = document.getElementById('log').textContent, n = CAMPS_W.length;
    CAMPS_W[0].camp_name = 'Brussels Lions Youth Camp';
    CAMPS_W.push(c('Belgium', 'Belgium Lions YCE Camp 2027', '17-07-2027', 'Limburg, Belgium', 'a@x.example'));
    const d = findDuplicates().map(x => x.a.camp_name + ' ~ ' + x.b.camp_name);
    CAMPS_W = keepC; ARCH = keepA; render();
    return { rows: rows, d: d, offer, pre, keptName, endSet, again, caseOnly, newName, logTxt, n };
  });
  ok(du.rows.length === 2 && /UPDATE\? \d+ % · same dates and place/.test(du.rows[0]) && /Brussels Lions Youth Camp/.test(du.rows[0]), 'renamed camp (same dates, place, contact) recognised, not offered as new: ' + du.rows[0]);
  ok(du.offer === 1 && du.pre && /rename the camp to Belgium Lions YCE Camp 2027/.test(du.rows[0]), 'renamed camp: the new name is offered, ticked: ' + du.rows[0]);
  ok(du.keptName === 'Brussels Lions Youth Camp' && du.endSet === '30-07-2027', 'renamed camp: unticking keeps the current name while the other changes apply');
  ok(du.again.length === 2 && /rename the camp to/.test(du.again[0]) && du.caseOnly === 1 && !/rename/.test(du.again[1]), 'a name that only differs by case or punctuation is not a rename; a rename alone is still listed: ' + du.again.join(' | '));
  ok(du.newName === 'Belgium Lions YCE Camp 2027' && /1 renamed/.test(du.logTxt) && du.n === 5, 'renamed camp: the new name is applied, no camp added: ' + du.newName);
  ok(/NEW/.test(du.rows[1]) && /Camp Lakes/.test(du.rows[1]), 'same country, same date, other place and same shared contact: still a new camp');
  ok(du.d.length === 1 && /Brussels.*Belgium Lions YCE/.test(du.d[0]), 'duplicate scan flags only the real pair: ' + du.d.join(' | '));
}
// gestionnaire de camps : suppression depuis la fiche, tri alphabétique des pays, filtre par continent, Edit dans les doublons
{
  const m = await pg.evaluate(() => {
    const keepC = CAMPS_W, keepA = ARCH, arch0 = ARCH.length;
    const c = (continent, country, name, start, mail) => ({ continent: continent, country: country, camp_name: name, camp_starts: start, detail: { location: 'X', contact_email: mail } });
    CAMPS_W = [c('Europe', 'Zambia-like', 'Z camp', '01-07-2027', 'z@x.example'), c('Africa', 'Austria', 'A camp', '02-07-2027', 'a@x.example'),
      c('Asia', 'Belgium', 'B camp', '03-07-2027', 'b@x.example'), c('Europe', 'Belgium', 'B camp 2027', '03-07-2027', 'b@x.example')];
    SORT_K = 'country'; SORT_D = 1; CONT = ''; render();
    const order = [...document.querySelectorAll('#tbody tr td:first-child')].map(x => x.textContent);
    const sel = document.getElementById('cont'); sel.value = 'Europe'; sel.onchange ? setContinent('Europe') : 0;
    const eu = [...document.querySelectorAll('#tbody tr td:first-child')].map(x => x.textContent);
    setContinent(''); showDuplicates();
    const dupsText = document.getElementById('dups-body').textContent; const hasEdit = document.querySelectorAll('#dups-body button').length, noArchive = !/Archive/.test(document.getElementById('dups-body').textContent);
    const idx = CAMPS_W.findIndex(x => x.camp_name === 'B camp 2027');
    document.querySelector('#dups-body button').click();
    const delShown = document.getElementById('edit-del').style.display !== 'none', title = document.getElementById('edit-title').textContent;
    const orig = window.confirm; window.confirm = () => true;
    openEdit(idx); deleteEditing(); window.confirm = orig;
    const left = CAMPS_W.map(x => x.camp_name), arch = ARCH.length - arch0, dupsLeft = document.getElementById('dups-body').textContent;
    newCamp(); const delNew = document.getElementById('edit-del').style.display; closeEdit();
    CAMPS_W = keepC; ARCH = keepA; render(); document.getElementById('dups').style.display = 'none';
    return { dupsText, order, eu, hasEdit, noArchive, delShown, title, left, arch, dupsLeft, delNew };
  });
  ok(m.order.join() === 'Austria,Belgium,Belgium,Zambia-like', 'countries sorted A-Z whatever the continent: ' + m.order);
  ok(m.eu.join() === 'Belgium,Zambia-like', 'continent filter keeps only that continent: ' + m.eu);
  ok(/\d+ % similar/.test(m.dupsText), 'duplicate pairs show a similarity percentage: ' + m.dupsText);
  ok(m.hasEdit === 2 && m.noArchive, 'duplicate list offers Edit, not Archive');
  ok(m.delShown && /Edit/.test(m.title), 'Edit opens the camp sheet with a Delete button');
  ok(!m.left.includes('B camp 2027') && m.left.length === 3 && m.arch === 0, 'Delete removes the camp for good (not archived): ' + m.left);
  ok(/No duplicate found|pair/.test(m.dupsLeft), 'duplicate list refreshed after Delete');
  ok(m.delNew === 'none', 'no Delete button on a new, unsaved camp');
}
// coordonnées : import GeoJSON (EPSG:3857), rapprochement par pays + nom/lieu, rien d'autre n'est repris
{
  const g = await pg.evaluate(() => {
    const keepC = CAMPS_W, keepA = ARCH;
    const c = (country, name, loc) => ({ continent: 'Europe', country: country, camp_name: name, camp_starts: '01-07-2027', detail: { location: loc } });
    CAMPS_W = [c('Austria', 'Lions Youth Camp Sound of Music', 'Linz'), c('Belgium', 'Brussels Lions Youth Camp', 'Limburg'), c('Spain', 'Totally Other Camp', 'Madrid')];
    ARCH = [];
    const m = (lon, lat) => { const R = 6378137; return [lon * Math.PI / 180 * R, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * R]; };
    const ft = (country, name, loc, lon, lat) => ({ type: 'Feature', properties: { Country: country, 'Official Camp Name': name, 'Camp Location': loc, 'Preferred YCE Email': 'secret@x.example', 'First Name': 'Private' }, geometry: { type: 'Point', coordinates: m(lon, lat) } });
    const gj = { type: 'FeatureCollection', crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::3857' } },
      features: [ft('Austria', 'Lionscamp "Sound of Music"', '4040 Linz', 14.2858, 48.3069), ft('Belgium', 'Brussels Lions Youth Camp', 'Limburg', 5.332, 50.9307), ft('Spain', 'Unrelated Beach', 'Cadiz', -6.3, 36.5), ft('Chile', 'Nowhere', 'X', -70, -33)] };
    buildGeoReview('632.geojson', gj);
    const rows = [...document.querySelectorAll('#rev-body .rev-row')].map(r => ({ t: r.textContent, on: r.querySelector('input').checked }));
    const note = document.getElementById('rev-note').textContent;
    applyReview();
    const out = { rows: rows, note: note, coords: CAMPS_W.map(x => [x.detail.lat, x.detail.lon]), keys: Object.keys(CAMPS_W[0].detail), json: JSON.stringify(CAMPS_W) };
    CAMPS_W = keepC; ARCH = keepA; render(); return out;
  });
  ok(g.rows.length === 2 && g.rows.every(r => r.on), 'geo import: two camps matched and pre-ticked, unrelated ones left out: ' + JSON.stringify(g.rows));
  ok(g.coords[0][0] === 48.3069 && g.coords[0][1] === 14.2858 && g.coords[1][0] === 50.9307 && g.coords[1][1] === 5.332, 'EPSG:3857 converted to latitude / longitude: ' + JSON.stringify(g.coords));
  ok(g.coords[2][0] === undefined, 'camp without a match gets no coordinates');
  ok(!/secret@x|Private/.test(g.json + g.rows.map(r => r.t).join()), 'only coordinates are taken from the file (no e-mail, no name of a person)');
  ok(g.keys.indexOf('lat') > g.keys.indexOf('location'), 'lat / lon stored in the camp detail');
  const e = await pg.evaluate(() => { openEdit(0); document.getElementById('e-lat').value = '95'; document.getElementById('e-lon').value = '4'; document.getElementById('log').innerHTML = ''; saveEdit(); return document.getElementById('log').textContent; });
  ok(/Coordinates: give both/.test(e), 'camp sheet refuses impossible coordinates: ' + e);
}

// numéros de téléphone : espacement par pays + lien WhatsApp (fonction conservée ; le contact n'est plus affiché sur la page publique)
{
  await pg.goto(B + 'index.html'); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => typeof phoneInfo === 'undefined' && typeof PHONE_CC === 'undefined'), 'public page: no phone formatting code left (the contact block is not public)');
  // filtre État : seuls les camps de cet État restent (les autres pays ne restent que s'ils sont cochés)
  const stf = await pg.evaluate(() => {
    resetFilters(); const st = CAMPS.find(c => c.state), other = CAMPS.find(c => !c.state && c.country !== st.country);
    toggleState(st.state); const only = getFiltered();
    toggleCountry(st.country); toggleCountry(other.country); const both = getFiltered();
    const listed = document.getElementById('s-list').textContent.indexOf(st.state) >= 0;
    resetFilters();
    return { only: only.length, onlyOk: only.every(c => c.state === st.state), both: both.every(c => c.state === st.state || c.country === other.country) && both.some(c => c.country === other.country), listed, back: getFiltered().length === CAMPS.length };
  });
  ok(stf.only >= 1 && stf.onlyOk, 'filters: a state alone shows only the camps of that state: ' + JSON.stringify(stf));
  ok(stf.both && stf.listed && stf.back, 'filters: a state plus another ticked country shows both; reset restores everything');
  const html = await pg.evaluate(() => { const i = CAMPS.findIndex(c => /Mexico: History/.test(c.camp_name)); showCampDetail(i); return document.getElementById('md-body').innerHTML; });
  // le contact est réservé au coordinateur Lions de la zone : jamais sur la fiche publique
  ok(!/wa\.me|ms-wa|492 124 3877|mailto:|Contact/.test(html), 'camp sheet: no contact block (name, e-mail, phone) on the public page');
}

// puces du filtre public : les nombres suivent les autres filtres (saison, continent, âge)
{
  await pg.goto(B + 'index.html'); await pg.waitForTimeout(500);
  const f = await pg.evaluate(() => {
    const pills = sel => Object.fromEntries([...document.querySelectorAll(sel)].map(p => [p.dataset.ct || p.dataset.ss, +p.querySelector('span').textContent]));
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const seasons = Object.keys(pills('.pill[data-ss]'));
    const out = { seasons, total: CAMPS.length, contAll: sum(pills('.pill[data-ct]')) };
    toggleSeason(seasons[seasons.length - 1]);
    const inS = CAMPS.filter(c => c.season === seasons[seasons.length - 1]).length;
    out.inSeason = inS; out.contSeason = sum(pills('.pill[data-ct]'));
    out.countrySeason = [...document.querySelectorAll('#c-list .mcount')].reduce((a, e) => a + +e.textContent, 0);
    out.seasonPills = pills('.pill[data-ss]');
    const ct = Object.keys(pills('.pill[data-ct]'))[0]; toggleContinent(ct);
    out.otherSeasonCount = pills('.pill[data-ss]')[seasons[0]];
    out.expectOther = CAMPS.filter(c => c.season === seasons[0] && c.continent === ct).length;
    out.shown = getFiltered().length; out.expectShown = CAMPS.filter(c => c.season === seasons[seasons.length - 1] && c.continent === ct).length;
    const ageEl = document.getElementById('age-in'); ageEl.value = '17'; applyFilters();
    out.contAge = sum(pills('.pill[data-ct]')); out.expectAge = CAMPS.filter(c => c.season === seasons[seasons.length - 1] && 17 >= c.age_min && 17 <= c.age_max).length;
    resetFilters();
    out.afterReset = sum(pills('.pill[data-ct]'));
    return out;
  });
  ok(f.contAll === f.total, 'filter chips: continent counts add up to all camps without a season: ' + f.contAll + '/' + f.total);
  ok(f.contSeason === f.inSeason && f.countrySeason === f.inSeason, 'filter chips: choosing a season recounts continents and countries: ' + JSON.stringify([f.contSeason, f.countrySeason, f.inSeason]));
  ok(f.seasonPills[f.seasons[f.seasons.length - 1]] === f.inSeason, 'filter chips: the chosen season keeps its own total');
  ok(f.otherSeasonCount === f.expectOther, 'filter chips: season counts follow the continent: ' + f.otherSeasonCount + ' vs ' + f.expectOther);
  ok(f.shown === f.expectShown, 'filter chips: list matches season + continent: ' + f.shown + ' vs ' + f.expectShown);
  ok(f.contAge === f.expectAge, 'filter chips: age 17 recounts the continents: ' + f.contAge + ' vs ' + f.expectAge);
  ok(f.afterReset === f.total, 'filter chips: reset restores all counts');
}

// dates de la page publique : en anglais (plus de « juillet », « Sem. », « Qzn »)
{
  await pg.goto(B + 'index.html'); await pg.waitForTimeout(500);
  const d = await pg.evaluate(() => { const i = CAMPS.findIndex(c => c.arrival); showCampDetail(i);
    const sheet = document.getElementById('md-body').innerText; const o = t => { setPeriodType(t); return [...document.getElementById('p-sel').options].map(x => x.text).join(' '); };
    return { sheet, month: o('month'), qzn: o('qzn'), week: o('week'), tab: document.querySelector('.ptab[data-t=qzn]').textContent, row: document.querySelector('#tbody tr').innerText, full: fmtFull(new Date(2027, 6, 12)), short: fmtDate('12-07-2027') }; });
  ok(d.full === 'Mon, 12 July 2027' && d.short === '12 Jul 2027', 'camp sheet dates in English: ' + d.full + ' / ' + d.short);
  ok(!/\b(janvier|février|mars|avril|juin|juillet|août|septembre|octobre|novembre|décembre)\b|\b(janv|févr|avr|juil|sept|oct|nov|déc|lun|mar|mer|jeu|ven|sam|dim)\./i.test(d.sheet.split('\n').filter(l => /20\d\d/.test(l) && l.length < 60).join(' ') + ' ' + d.month + ' ' + d.qzn + ' ' + d.week + ' ' + d.row), 'no French month or weekday left on the camp sheet, the table and the period filter');
  ok(/^Wk /.test(d.week.split(' ')[0] + ' ') && d.tab === 'Half-month', 'period filter labels in English: ' + d.tab + ' / ' + d.week.slice(0, 30));
}

// bandeau d'annonce 2027 + date de mise à jour de la liste des camps
{
  await pg.goto(B + 'index.html'); await pg.waitForTimeout(500);
  const ban = await pg.evaluate(() => document.getElementById('announce').innerText);
  ok(/Registrations for 2027 are open\. Follow us on Facebook for updates\./.test(ban) && !/2026 are closed|info session/.test(ban), 'announcement banner for 2027: ' + ban);
  const upd = await pg.evaluate(() => ({ txt: document.getElementById('list-updated').textContent, shown: document.getElementById('list-updated').offsetHeight > 0, c: UPDATED }));
  ok(/^\d{4}-\d{2}-\d{2}$/.test(upd.c) && upd.shown && /^Camp list updated on \d{1,2} [A-Z][a-z]+ \d{4}$/.test(upd.txt), 'camp list update date shown: ' + upd.txt);
  await pg.goto(B + 'yce_admin.html#camps'); await pg.waitForTimeout(500);
  const st = await pg.evaluate(() => ({
    a: stampUpdated('const YEAR = "2027";\nconst UPDATED = "2026-01-01";\nconst RAW = [];', '2026-12-31'),
    b: stampUpdated('const YEAR = "2027";\nconst RAW = [];', '2026-12-31') }));
  ok(/const UPDATED = "2026-12-31";/.test(st.a) && !/2026-01-01/.test(st.a), 'save replaces the update date');
  ok(/const YEAR = "2027";\nconst UPDATED = "2026-12-31";\nconst RAW/.test(st.b), 'save adds the update date when the file has none');
}

// camp complet : étiquette « Full » (liste, carte, fiche) + interrupteurs de l'administration
{
  await pg.goto(B + 'index.html'); await pg.waitForTimeout(500);
  const pub = await pg.evaluate(() => { const i = CAMPS.findIndex(c => !c.full); const cnt0 = document.querySelectorAll('#tbody .cc-full').length;
    CAMPS[i].full = true; renderTable(); const row = document.querySelectorAll('#tbody .cc-full').length;
    showCampDetail(i); const head = document.getElementById('md-country').innerHTML; const chips = typeChips(CAMPS[i]);
    CAMPS[i].full = false; renderTable(); return { cnt0, row, head, chips, after: document.querySelectorAll('#tbody .cc-full').length }; });
  ok(pub.row === pub.cnt0 + 1 && pub.after === pub.cnt0, 'public list: flagging a camp adds exactly one Full chip, unflagging removes it (' + pub.cnt0 + '/' + pub.row + '/' + pub.after + ')');
  ok(/full-tag/.test(pub.head) && /Camp full/.test(pub.head) && /cc-full/.test(pub.chips), 'camp sheet shows the Camp full tag');
  await pg.goto(B + 'yce_admin.html#camps'); await pg.waitForTimeout(500);
  const ad = await pg.evaluate(() => { const i = CAMPS_W.findIndex(c => c.detail); delete CAMPS_W[i].detail.website;
    const shown0 = (openEdit(i), document.getElementById('e-full').value); closeEdit();
    toggleFull(i); const onFlag = CAMPS_W[i].full, badge = /FULL/.test(document.getElementById('tbody').innerText), btn = /Reopen/.test(document.getElementById('tbody').innerText);
    openEdit(i); const shown1 = document.getElementById('e-full').value; document.getElementById('e-full').value = 'No'; saveEdit(); const off = CAMPS_W[i].full;
    openEdit(i); document.getElementById('e-full').value = 'Yes'; saveEdit(); const on = CAMPS_W[i].full;
    const keys = Object.keys(CAMPS_W[i]); toggleFull(i); const gone = CAMPS_W[i].full;
    return { shown0, onFlag, badge, btn, shown1, off, on, gone, order: keys.indexOf('full') < keys.indexOf('age_requirements') }; });
  ok(ad.shown0 === 'No' && ad.onFlag === true && ad.badge && ad.btn, 'admin list: Mark full sets the flag, shows FULL and offers Reopen');
  ok(ad.shown1 === 'Yes' && ad.off === undefined && ad.on === true && ad.gone === undefined, 'edit card switch and list toggle agree (Yes sets full: true, No removes it)');
}

// témoignages : les messages de Finlande sont en ligne, sans adresse ni e-mail de la personne qui les a reçus
{
  await pg.goto(B + 'index.html'); await pg.waitForTimeout(500);
  const ts = await pg.evaluate(() => ({ n: document.querySelectorAll('#testimonials .testi').length, txt: document.getElementById('testimonials').innerText, html: document.getElementById('testimonials').innerHTML }));
  ok(ts.n >= 10 && /Chloé/.test(ts.txt) && /Oulu/.test(ts.txt) && /Kuopio/.test(ts.txt) && /Helsinki/.test(ts.txt), 'testimonials: the four Finland messages are listed (' + ts.n + ' cards)');
  ok(!/Loix|Cornuchamp|Braives|hotmail|csa-enghien|Duyckaerts|Appert|Jacquerye|Leterme/i.test(ts.html), 'testimonials: only first names, no address, e-mail or surname');
}

// onglet Camps : pastille « unsaved » tant que les camps ne sont pas enregistrés ; l'onglet Site prévient que son bouton ne les enregistre pas
{
  await pg.goto(B + 'yce_admin.html#camps'); await pg.waitForTimeout(500);
  const m = await pg.evaluate(() => { const before = document.getElementById('tab-camps').textContent; toggleFull(CAMPS_W.findIndex(c => c.detail)); const after = document.getElementById('tab-camps').textContent;
    return { before, after, hint: /Camps<\/b> tab with <b>Save to the site/.test(document.getElementById('save').parentNode.parentNode.innerHTML) }; });
  ok(!/unsaved/.test(m.before) && /Camps ● unsaved/.test(m.after), 'Camps tab shows a mark while camp changes are unsaved: ' + m.before + ' -> ' + m.after);
  ok(m.hint, 'Site tab: the save hint says that camps are saved from the Camps tab');
}

// coordonnées des camps (carte publique) : valeurs valides, au moins 70 camps placés, pas de point hors du monde
{
  await pg.goto(B + 'index.html'); await pg.waitForTimeout(500);
  const g = await pg.evaluate(() => { const w = CAMPS.filter(c => c.detail && c.detail.lat != null); return { n: w.length, bad: w.filter(c => !(isFinite(c.detail.lat) && isFinite(c.detail.lon) && Math.abs(c.detail.lat) <= 90 && Math.abs(c.detail.lon) <= 180)).length, strs: w.filter(c => typeof c.detail.lat !== 'number' || typeof c.detail.lon !== 'number').length }; });
  ok(g.n >= 70 && g.bad === 0 && g.strs === 0, 'camp coordinates: ' + g.n + ' camps placed, all numeric and in range');
}

// carte : points proches regroupés (pastille numérotée, éventail au clic), liste des pays masquée sur téléphone
{
  const sw = async (page, f) => { await page.goto(B + 'index.html'); await page.waitForTimeout(600); await page.evaluate(() => { switchTab('map', document.querySelector('.tab-btn[onclick*="map"]')); }); await page.waitForTimeout(1200); await page.evaluate(f); await page.waitForTimeout(1500); };
  await sw(pg, () => { zoomContinent('Europe'); });
  await pg.evaluate(() => zoomCountry('Italy')); await pg.waitForTimeout(2500);
  const m = await pg.evaluate(() => {
    const placed = CAMPS.filter(c => c.country === 'Italy' && c.detail && c.detail.lat != null).length;
    const dots = document.querySelectorAll('#map-svg .camp-dot').length;
    const cl = [...document.querySelectorAll('#map-svg .camp-cluster')].map(g => +g.querySelector('text').textContent);
    return { placed, dots, cl, sum: dots + cl.reduce((a, b) => a + b, 0) };
  });
  ok(m.cl.length >= 1 && m.sum === m.placed, 'map: close camps are grouped (Italy: ' + m.dots + ' points + clusters ' + JSON.stringify(m.cl) + ' = ' + m.placed + ' placed camps)');
  const sp = await pg.evaluate(async () => {
    const g = document.querySelector('#map-svg .camp-cluster'); const n = +g.querySelector('text').textContent;
    g.dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise(r => setTimeout(r, 200));
    const spread = document.querySelectorAll('#map-svg .camp-spider .camp-dot').length, hidden = g.getAttribute('display') === 'none';
    const mid = document.querySelector('#map-svg .camp-spider circle:not(.camp-dot)'); mid.dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise(r => setTimeout(r, 100));
    return { n, spread, hidden, closed: document.querySelectorAll('#map-svg .camp-spider').length === 0 && g.getAttribute('display') !== 'none' };
  });
  ok(sp.spread === sp.n && sp.hidden && sp.closed, 'map: a click spreads the cluster into its ' + sp.n + ' camps, the centre closes it again');
  const pm = await br.newPage({ viewport: { width: 390, height: 800 } });
  await sw(pm, () => { zoomContinent('Europe'); });
  const mi = await pm.evaluate(() => ({ vis: document.getElementById('map-info').classList.contains('vis'), disp: getComputedStyle(document.getElementById('map-info')).display }));
  ok(mi.vis && mi.disp === 'none', 'map on a phone: the country list on the left is hidden (display: ' + mi.disp + ')');
  await pm.close();
}
ok(!errs.length, 'no page errors: ' + errs.join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await br.close(); srv.close(); process.exit(fail ? 1 : 0);
