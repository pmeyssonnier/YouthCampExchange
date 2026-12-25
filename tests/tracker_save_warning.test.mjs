// Tableau de suivi : un enregistrement refusé par le navigateur est signalé, et « Clear all » efface réellement.
import { chromium } from '@playwright/test';
import { launchOpts, serve, checker } from './helpers.mjs';

const t = checker('tracker: storage failures are shown');
const srv = await serve(8933);
const br = await chromium.launch(launchOpts);
const pg = await (await br.newContext({ viewport: { width: 390, height: 800 } })).newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
pg.on('dialog', d => d.accept());
const open = async () => { await pg.goto('http://localhost:8933/yce_tracker.html', { waitUntil: 'load' }); await pg.waitForTimeout(400); };
const warn = () => pg.evaluate(() => { const w = document.getElementById('save-warn'); return w && !w.hidden ? w.textContent : ''; });
const breakSave = () => pg.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; });
await open();
// fictional candidate
await pg.evaluate(() => {
  ROWS = { k1: { fam: 'TEST', fir: 'Alex', dist: 'C', sex: 'X', dob: '01/01/2010', age: 17, club: 'Fake', email: 'a@example.org', mobile: '', pref1: '', pref2: '', pref3: '', pct: 50, missing: [], status: 'Received', notes: '' } };
  save(); render();
});
t.ok(!(await warn()), 'no warning while saving works');
await breakSave();
await pg.fill('.notes-in', 'call back'); await pg.locator('.notes-in').blur();
t.ok(/not being saved/i.test(await warn()), 'a note that cannot be saved is reported: ' + (await warn()).slice(0, 60));
t.ok(await pg.evaluate(() => { scrollTo(0, document.body.scrollHeight); const r = document.getElementById('save-warn').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }), 'the warning is on screen at 390 px, page scrolled down');
await pg.evaluate(() => { Storage.prototype.setItem = window.__set; });
await pg.selectOption('#tbody .status-sel', 'Under review');
t.ok(!(await warn()), 'the warning goes away once saving works');
await open();
const r = await pg.evaluate(() => ROWS.k1);
t.ok(r && r.notes === 'call back' && r.status === 'Under review', 'and the earlier note was saved with it');
await breakSave();
await pg.evaluate(() => clearAll());
t.ok(!(await warn()) && await pg.evaluate(() => localStorage.getItem(KEY)) === null, 'Clear all erases the rows even when the storage is full');
await open();
await pg.evaluate(() => localStorage.setItem(KEY, '{broken'));
await open();
t.ok(/could not be read/i.test(await warn()), 'rows that cannot be read back are reported at opening');
t.ok(!errs.length, 'no page error' + (errs.length ? ': ' + errs[0] : ''));
await br.close(); srv.close();
process.exit(t.done() ? 1 : 0);
