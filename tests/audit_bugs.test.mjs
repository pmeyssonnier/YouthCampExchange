// Défauts signalés par l'audit de la version 1.45.4 : fichiers illisibles, mauvais camp ouvert, saisie perdue, signature du club, etc.
import { chromium } from '@playwright/test';
import { launchOpts, serve, checker } from './helpers.mjs';

const t = checker('audit 1.45.4: functional bugs');
const srv = await serve(8936);
const br = await chromium.launch(launchOpts);
const errs = [];
const open = async p => {
  const pg = await (await br.newContext()).newPage();
  pg.on('pageerror', e => errs.push(p + ': ' + e.message)); pg.on('dialog', d => d.accept());
  await pg.goto('http://localhost:8936/' + p, { waitUntil: 'load' }); await pg.waitForTimeout(700);
  return pg;
};
// every file read fails, as with a file that is locked or removed meanwhile
const breakReads = pg => pg.evaluate(() => {
  for (const m of ['readAsText', 'readAsDataURL', 'readAsArrayBuffer']) FileReader.prototype[m] = function () { setTimeout(() => { if (this.onerror) this.onerror(new Event('error')); }, 0); };
});

// ---------- administration ----------
{
  const pg = await open('yce_admin.html');
  let r = await pg.evaluate(() => {
    const mk = n => ({ continent: 'Europe', country: 'Belgium', camp_name: n, detail: {} });
    ARCH = [mk('Fake one'), mk('Fake two'), mk('Fake three')]; const n = CAMPS_W.length;
    newCamp(); restoreCamp(0); restoreCamp(0); restoreCamp(0);
    openEdit(CAMPS_W.findIndex(c => c.camp_name === 'Fake one'));
    return { opened: EDIT_C.camp_name, index: CAMPS_W[EDIT_I].camp_name, extra: CAMPS_W.length - n };
  });
  t.ok(r.opened === 'Fake one' && r.index === 'Fake one' && r.extra === 3, 'Edit opens the clicked camp after an abandoned new camp ' + JSON.stringify(r));
  r = await pg.evaluate(() => { closeEdit(); newCamp(); openEdit(CAMPS_W.length - 1); return EDIT_C.camp_name === '' && CAMPS_W.includes(EDIT_C); });
  t.ok(r, 'a new camp opened again on itself is kept');
  r = await pg.evaluate(() => {
    closeEdit();
    DIST_EDIT = Object.keys(DIST_W)[0]; distShow(); document.getElementById('de-club').value = 'Typed club';
    TEAM_EDIT = { g: 'national', i: 0 }; teamShow(); document.getElementById('te-role').value = 'Typed role';
    const m = document.getElementById('in-md'); m.value = '113'; mdInput(m);
    return { club: document.getElementById('de-club').value, role: document.getElementById('te-role').value, focusStolen: document.activeElement.closest('.dist-form') !== null, badge: document.querySelector('#dist-body .badge').textContent };
  }).catch(e => ({ err: e.message }));
  t.ok(r.club === 'Typed club' && r.role === 'Typed role' && /^113 /.test(r.badge), 'changing the district number keeps what is typed in open forms ' + JSON.stringify(r));
  r = await pg.evaluate(async () => {
    distCancel(); teamCancel();
    const m = document.getElementById('in-md'); m.value = MD; mdInput(m);
    const cd = await (await fetch('camps_data.js')).text(), dd = await (await fetch('districts_data.js')).text(); let got = null;
    getFile = async p => ({ sha: 'x', content: utf8ToB64(p === 'camps_data.js' ? cd : dd) });
    commitFiles = async c => { got = c; return '0123456789'; };
    document.getElementById('in-season').value = "2026 $& $' \"x\" \\";
    await saveData();
    const f = got && got.find(c => c.path === 'camps_data.js'); return f ? b64ToUtf8(f.b64).match(/^const SEASON = .*$/m)[0] : 'nothing';
  });
  t.ok(r === "const SEASON = \"2026 $& $' 'x' \";", 'a season with $& is written as typed: ' + r);
  r = await pg.evaluate(() => sameJson([{ a: 1, d: { x: 1, y: [1, 2] } }], [{ d: { y: [1, 2], x: 1 }, a: 1 }]) && !sameJson([{ a: 1 }], [{ a: 2 }]) && !sameJson([1, 2], [2, 1])).catch(() => false);
  t.ok(r, 'the archive comparison ignores the order of the keys, not of the camps');

  await breakReads(pg);
  r = await pg.evaluate(async () => {
    const out = {}, wait = () => new Promise(r => setTimeout(r, 60)), logEl = document.getElementById('log');
    const f = n => ({ files: [new File(['x'], n)], value: 'c' });
    for (const [k, go] of Object.entries({ gallery: i => galPick(i), upload: i => uploadPick(i, 'letter'), geo: i => geoPick(i), backup: i => jsonPick(i) })) {
      logEl.textContent = ''; const i = f(k + '.dat'); go(i); await wait(); out[k] = /could not be read/i.test(logEl.textContent) && i.value === '';
    }
    out.noHourglass = !/⏳/.test(document.getElementById('u-letter').textContent + document.getElementById('gal-fname').textContent);
    return out;
  });
  t.ok(Object.values(r).every(Boolean), 'administration: an unreadable file is reported ' + JSON.stringify(r));
}
{
  const pg = await open('yce_admin.html');
  const r = await pg.evaluate(async () => { galPick({ files: [new File(['not an image'], 'x.jpg', { type: 'image/jpeg' })], value: 'c' }); await new Promise(r => setTimeout(r, 400)); return document.getElementById('log').textContent; });
  t.ok(/could not be read/i.test(r), 'gallery: a file that is not an image is reported');
}
// ---------- form ----------
{
  const pg = await open('yce_form_filler.html');
  let r = await pg.evaluate(() => docxReplaceRun('<w:p><w:r><w:t>keep</w:t></w:r><w:r w:rsidR="1"><w:t>[SIG1]</w:t></w:r><w:r><w:t>after</w:t></w:r></w:p>', '[SIG1]', '<X/>'));
  t.ok(r === '<w:p><w:r><w:t>keep</w:t></w:r><X/><w:r><w:t>after</w:t></w:r></w:p>', 'a signature marker in a run with attributes: only that run is replaced');
  r = await pg.evaluate(() => [docxReplaceRun('<w:p>[SIG1]</w:p>', '[SIG1]', '<X/>'), docxReplaceRun('<w:rPr/><w:r><w:rPr/><w:t>[SIG1]</w:t></w:r>', '[SIG1]', '<X/>')]);
  t.ok(r[0] === '<w:p>[SIG1]</w:p>' && r[1] === '<w:rPr/><X/>', 'no run: document left as it is; <w:rPr> is not taken for a run');
  const st = () => pg.evaluate(() => document.getElementById('status').textContent);
  await pg.evaluate(async () => { sigUpload(Object.keys(SIGS)[0], { files: [new File(['no'], 's.png', { type: 'image/png' })], value: '' }); await new Promise(r => setTimeout(r, 400)); });
  t.ok(/signature.*not a readable image/i.test(await st()), 'a signature that is not an image is reported');
  r = await pg.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 1400; c.height = 1000; const x = c.getContext('2d');
    for (let i = 0; i < 6000; i++) { x.fillStyle = 'hsl(' + (i * 37 % 360) + ',80%,50%)'; x.fillRect(i * 71 % 1400, i * 53 % 1000, 30, 30); }
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95));
    readDoc({ files: [new File([b], 'scan.JPG', { type: '' })], value: '' }, IDDOC, idShow, 'ID document', 'id');
    await new Promise(r => setTimeout(r, 1500)); return { ext: IDDOC.ext, st: document.getElementById('status').textContent };
  });
  t.ok(r.ext === 'jpg', 'a photo without a declared type is accepted by its extension ' + JSON.stringify(r));
  await breakReads(pg);
  r = await pg.evaluate(async () => {
    const out = {}, s = document.getElementById('status'), f = n => ({ files: [new File(['x'.repeat(30000)], n, { type: /pdf/.test(n) ? 'application/pdf' : /png/.test(n) ? 'image/png' : '' })], value: 'c' });
    for (const [k, go] of Object.entries({ photo: () => photoPick(f('a.png')), pdf: () => idPick(f('a.pdf')), image: () => payPick(f('a.png')), letter: () => letterPick(f('a.docx')), signature: () => sigUpload(Object.keys(SIGS)[0], f('a.png')), template: () => loadTemplate(f('a.xlsx')), dossier: () => loadDossier(f('a.zip')) })) {
      s.textContent = ''; go(); await new Promise(r => setTimeout(r, 60)); out[k] = /could not be read/i.test(s.textContent);
    }
    return out;
  });
  t.ok(Object.values(r).every(Boolean), 'form: an unreadable file is reported ' + JSON.stringify(r));
}
{ // signature of a draft that cannot be drawn again
  const pg = await open('yce_form_filler.html');
  await pg.evaluate(() => { saveDraft(); clearTimeout(saveTimer); const d = JSON.parse(localStorage.getItem(DRAFT_KEY)); d.s = { [Object.keys(SIGS)[0]]: 'data:image/png;base64,AAAA' }; localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); });
  await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(800);
  t.ok(/signature.*could not be read/i.test(await pg.evaluate(() => document.getElementById('save-warn').textContent)), 'a saved signature that cannot be read back is reported');
  t.ok(await pg.evaluate(() => { SIGS[Object.keys(SIGS)[0]].ink = true; saveDraft(); return document.getElementById('save-warn').hidden; }), 'and the warning goes away once signed again');
}
// ---------- tracker ----------
{
  const pg = await open('yce_tracker.html');
  const r = await pg.evaluate(async () => {
    const out = [];
    for (const [img, slot] of [[1, 0], [1, 1], [0, 1], [0, 0]]) {
      ROWS = { k: { fam: 'TEST', fir: 'Alex', dist: 'C' } };
      findRowByName = () => 'k';
      unzip = async () => [{ name: 'word/document.xml', data: new TextEncoder().encode('<w:p>' + (slot ? 'SIGSLOT_CLUB' : '') + '</w:p>') }].concat(img ? [{ name: 'word/media/rIdSigClub.png', data: new Uint8Array(1) }] : []);
      await matchCommit('Commitment_TEST_Alex.docx', new ArrayBuffer(1)); out.push(ROWS.k.commitClub);
    }
    return out;
  });
  t.ok(JSON.stringify(r) === '[true,false,false,false]', 'club signed only when the signature is there and its slot is no longer open ' + JSON.stringify(r));
}
// ---------- public site ----------
{
  const pg = await open('index.html');
  const r = await pg.evaluate(() => { const m = () => [...document.querySelectorAll('th.asc,th.desc')].map(x => x.dataset.c + ':' + (x.classList.contains('asc') ? 'asc' : 'desc')).join(); sortBy('country'); mobileSort('continent'); const a = m(); mobileSortDir(); return [a, m()]; });
  t.ok(r[0] === 'continent:asc' && r[1] === 'continent:desc', 'the table header follows the phone sort ' + JSON.stringify(r));
}
// ---------- vault ----------
{
  const pg = await open('yce_vault.html');
  const r = await pg.evaluate(async () => {
    const out = []; API = Object.assign({}, API, { upload: async (id, f) => { out.push(f.type); } }); CUR = { id: 'x' }; openDossier = () => {};
    for (const n of ['a.pdf', 'b.JPG', 'c.jpeg', 'd.png']) await uploadIdLater({ files: [new File(['x'], n, { type: '' })], value: '' });
    await uploadIdLater({ files: [new File(['x'], 'e.pdf', { type: 'application/pdf' })], value: '' });
    return out;
  }).catch(e => e.message);
  t.ok(JSON.stringify(r) === '["application/pdf","image/jpeg","image/jpeg","image/png","application/pdf"]', 'a scan without a declared type is not stored as a ZIP ' + JSON.stringify(r));
}
t.ok(!errs.length, 'no page error' + (errs.length ? ': ' + errs[0] : ''));
await br.close(); srv.close();
process.exit(t.done() ? 1 : 0);
