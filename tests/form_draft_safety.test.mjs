// Formulaire : effacement réel du brouillon, remplacement d'une pièce jointe, pièces expirées, échecs d'enregistrement signalés.
import { chromium } from '@playwright/test';
import { launchOpts, serve, checker } from './helpers.mjs';

const t = checker('form draft: deletion, replaced files, storage failures');
const PORT = 8931;
const srv = await serve(PORT);
const br = await chromium.launch(launchOpts);
const url = `http://localhost:${PORT}/yce_form_filler.html`;
const errs = [];
async function fresh() {
  const ctx = await br.newContext({ viewport: { width: 390, height: 800 } });
  const pg = await ctx.newPage();
  await pg.route('**fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  pg.on('pageerror', e => errs.push(e.message));
  pg.on('dialog', d => d.accept());
  const open = async () => { await pg.goto(url, { waitUntil: 'load' }); await pg.waitForTimeout(800); };
  await open();
  return { ctx, pg, open };
}
// fictional files only
const setId = (pg, data, name = 'scan.pdf') => pg.evaluate(([d, n]) => {
  IDDOC.dataUrl = 'data:application/pdf;base64,' + d; IDDOC.name = n; IDDOC.ext = 'pdf'; idShow(); upd();
}, [data, name]);
const stored = pg => pg.evaluate(async () => {
  const r = await filesOp('readonly', st => { const q = st.get(FILE_KEYS.id); return { get result() { return q; } }; });
  return r.result ? r.result.d : null;
});
const warn = pg => pg.evaluate(() => { const w = document.getElementById('save-warn'); return w && !w.hidden ? w.textContent : ''; });

// 1. Clear form with an autosave pending, and a slow file erase: nothing may be written again before the reload
{
  const { ctx, pg, open } = await fresh();
  const after = await pg.evaluate(async () => {
    const real = filesOp;
    let release; const gate = new Promise(r => { release = r; });
    filesOp = (m, f) => gate.then(() => real(m, f)); // erase held back: the 300 ms autosave has time to fire
    document.getElementById('f-' + SECTIONS.flatMap(s => s.fields).find(f => f.type === 'email').ref).value = 'fake@example.org';
    IDDOC.dataUrl = 'data:application/pdf;base64,AAAA'; IDDOC.name = 'scan.pdf'; IDDOC.ext = 'pdf';
    upd();
    clearForm();
    await new Promise(r => setTimeout(r, 600));
    upd(); // a late event (image loaded, signature…) must not save either
    await new Promise(r => setTimeout(r, 600));
    const d = localStorage.getItem(DRAFT_KEY);
    release();
    return d;
  });
  t.ok(after === null, 'Clear form: no autosave rewrites the draft');
  await pg.waitForTimeout(1500);
  await open();
  t.ok(!(await pg.evaluate(() => document.body.innerHTML.includes('fake@example.org') || [...document.querySelectorAll('input')].some(i => i.value === 'fake@example.org'))), 'the typed data does not come back');
  t.ok(!(await pg.evaluate(() => IDDOC.dataUrl)) && !(await stored(pg)), 'nor does the scan');
  await ctx.close();
}
// 2. replacement with the same name and the same length
{
  const { ctx, pg, open } = await fresh();
  await setId(pg, 'AAAA'); await pg.waitForTimeout(700);
  await setId(pg, 'BBBB'); await pg.waitForTimeout(700);
  await open();
  t.ok(/BBBB$/.test(await pg.evaluate(() => IDDOC.dataUrl) || ''), 'a replaced scan (same name, same size) is the one restored');
  await setId(pg, 'CCCC'); await pg.waitForTimeout(700);
  await open();
  t.ok(/CCCC$/.test(await pg.evaluate(() => IDDOC.dataUrl) || ''), 'also when it replaces a restored scan');

  // 3. failed replacement: warned, and the previous scan is not kept in its place
  await pg.evaluate(() => { const put = IDBObjectStore.prototype.put; window.__put = put; IDBObjectStore.prototype.put = function () { throw new DOMException('full', 'QuotaExceededError'); }; });
  await setId(pg, 'DDDD'); await pg.waitForTimeout(800);
  t.ok(/scan/i.test(await warn(pg)), 'a scan that cannot be saved is reported: ' + (await warn(pg)).slice(0, 70));
  t.ok((await stored(pg)) === null, 'the previous scan is not left in its place');
  t.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the warning fits a 390 px screen');
  await pg.evaluate(() => { IDBObjectStore.prototype.put = window.__put; upd(); }); await pg.waitForTimeout(800);
  t.ok(!(await warn(pg)) && /DDDD$/.test(await stored(pg) || ''), 'saved at the next change, and the warning goes away');

  // 4. expired scan in a draft still in use
  await pg.evaluate(() => filesOp('readwrite', st => { st.put({ ts: Date.now() - 31 * 86400000, d: IDDOC.dataUrl, n: IDDOC.name, e: 'pdf' }, FILE_KEYS.id); }));
  // autosaves blocked: only the restore step may erase it
  await pg.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => f && f.name === 'saveDraft' ? 0 : st(f, ms, ...a); });
  await open();
  t.ok(!(await pg.evaluate(() => IDDOC.dataUrl)) && (await stored(pg)) === null, 'an expired scan is erased from the browser, not only hidden');
  t.ok(/scan/i.test(await warn(pg)), 'and the candidate is told to add it again');
  await ctx.close();
}
// 5. localStorage full
{
  const { ctx, pg } = await fresh();
  await pg.evaluate(() => { const s = Storage.prototype.setItem; window.__set = s; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; upd(); });
  await pg.waitForTimeout(600);
  t.ok(/not being saved/i.test(await warn(pg)), 'answers that cannot be saved are reported');
  await pg.evaluate(() => { Storage.prototype.setItem = window.__set; upd(); }); await pg.waitForTimeout(600);
  t.ok(!(await warn(pg)), 'the warning goes away once saving works');
  await pg.evaluate(() => { PAY.dataUrl = 'data:application/pdf;base64,' + 'A'.repeat(2600000); PAY.name = 'proof.pdf'; PAY.ext = 'pdf'; payShow(); upd(); });
  await pg.waitForTimeout(800);
  t.ok(/payment proof/i.test(await warn(pg)), 'a payment proof too big to be kept is reported');
  await ctx.close();
}
// 5 bis. attachments or draft that cannot be read back
{
  const { ctx, pg, open } = await fresh();
  await setId(pg, 'EEEE'); await pg.waitForTimeout(700);
  const errBefore = errs.length;
  // first opening only: the read fails, everything else works
  await pg.addInitScript(() => { if (sessionStorage.getItem('broken')) { const g = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function () { IDBObjectStore.prototype.get = g; throw new DOMException('unreadable', 'UnknownError'); }; } });
  await pg.evaluate(() => sessionStorage.setItem('broken', '1'));
  await open();
  t.ok(/could not be read/i.test(await warn(pg)), 'attachments that cannot be read back are reported: ' + (await warn(pg)).slice(0, 70));
  t.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'that warning fits a 390 px screen');
  await pg.evaluate(() => { upd(); }); await pg.waitForTimeout(700);
  t.ok(/EEEE$/.test(await stored(pg) || ''), 'and the stored scan is not erased by the next autosave');
  await pg.evaluate(() => sessionStorage.removeItem('broken'));
  await open();
  t.ok(/EEEE$/.test(await pg.evaluate(() => IDDOC.dataUrl) || '') && !(await warn(pg)), 'it is back at the next opening, without a warning');
  t.ok(errs.length === errBefore, 'no page error meanwhile');

  // an expired draft whose attachments cannot be erased: not presented as erased
  await pg.evaluate(() => { clearTimeout(saveTimer); const d = JSON.parse(localStorage.getItem(DRAFT_KEY)); d.ts = Date.now() - 31 * 86400000; localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); sessionStorage.setItem('broken', '1'); });
  await open();
  t.ok(/could not be erased/i.test(await warn(pg)), 'an expired scan that cannot be erased is reported');

  // unreadable answers
  await pg.evaluate(() => { sessionStorage.removeItem('broken'); }); await open();
  await setId(pg, 'FFFF'); await pg.waitForTimeout(700);
  await pg.evaluate(() => { clearTimeout(saveTimer); localStorage.setItem(DRAFT_KEY, '{broken'); });
  await open();
  t.ok(/answers.*could not be read/i.test(await warn(pg)), 'answers that cannot be read back are reported');
  t.ok(/FFFF$/.test(await pg.evaluate(() => IDDOC.dataUrl) || ''), 'and the scan, still readable, is kept');
  await ctx.close();
}
// 5 ter. IndexedDB missing altogether, or access refused by the browser
for (const [name, script] of [
  ['missing', "Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })"],
  ['refused', "Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('denied', 'SecurityError'); }, configurable: true })"]]) {
  const { ctx, pg, open } = await fresh();
  const said = []; pg.on('dialog', d => said.push(d.message()));
  await setId(pg, 'GGGG'); await pg.waitForTimeout(700);
  await pg.addInitScript(script);
  await open();
  t.ok(/could not be read/i.test(await warn(pg)), 'IndexedDB ' + name + ': reported at opening');
  t.ok(await pg.evaluate(() => FILES_READY && /Draft restored/.test(document.getElementById('status').textContent)), 'IndexedDB ' + name + ': the form still starts completely');
  await setId(pg, 'HHHH'); await pg.waitForTimeout(700);
  t.ok(/could not be saved/i.test(await warn(pg)), 'IndexedDB ' + name + ': a new scan is reported as not kept');
  await Promise.all([pg.waitForEvent('load', { timeout: 4000 }).catch(() => said.push('NO RELOAD')), pg.evaluate(() => { setTimeout(clearForm, 0); })]);
  await pg.waitForTimeout(500);
  t.ok(said.some(m => /could not be erased/i.test(m)) && !said.includes('NO RELOAD') && !(await pg.evaluate(() => IDDOC.dataUrl)), 'IndexedDB ' + name + ': Clear form says the scan may remain, then restarts');
  await ctx.close();
}
// 6. Clear form that fails says so
{
  const { ctx, pg } = await fresh();
  let said = '';
  pg.on('dialog', d => { if (d.type() === 'alert') said = d.message(); });
  await pg.evaluate(() => { filesOp = () => Promise.reject(new Error('blocked')); setTimeout(clearForm, 0); });
  await pg.waitForTimeout(1000);
  t.ok(/could not/i.test(said), 'an erase that fails is not presented as done');
  await ctx.close();
}
// 7. the page tells the truth about the scan
{
  const { ctx, pg } = await fresh();
  t.ok(!/not kept in this browser/.test(await pg.evaluate(() => document.body.innerHTML)), 'the page does not claim that the scan is not kept');
  await ctx.close();
}
t.ok(!errs.length, 'no page error' + (errs.length ? ': ' + errs[0] : ''));
await br.close(); srv.close();
process.exit(t.done() ? 1 : 0);
