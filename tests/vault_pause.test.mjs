// Coffre en pause (VAULT_OPEN) : ni le site, ni le formulaire, ni la page du coffre n'y envoient les candidats ; ouvert, tout revient.
import { chromium } from '@playwright/test';
import fs from 'fs';
import { launchOpts, serve, checker, ROOT } from './helpers.mjs';

const t = checker('vault paused / open');
const src = fs.readFileSync(ROOT + '/districts_data.js', 'utf8');
t.ok(/^const VAULT_OPEN = (true|false);$/m.test(src), 'districts_data.js declares VAULT_OPEN');
const br = await chromium.launch(launchOpts);
const errs = [];
const data = open => ({ '/districts_data.js': src.replace(/const VAULT_OPEN = \w+;/, 'const VAULT_OPEN = ' + open + ';')
  .replace(/const SUPABASE_URL = "[^"]*";/, 'const SUPABASE_URL = "https://test.supabase.co";') });
const SERVERS = { closed: () => serve(8937, data(false)), open: () => serve(8938, data(true)) };
for (const open of [false, true]) {
  const srv = await SERVERS[open ? 'open' : 'closed'](), port = open ? 8938 : 8937;
  const ctx = await br.newContext({ viewport: { width: 390, height: 800 } }), pg = await ctx.newPage();
  const calls = []; await ctx.route('https://test.supabase.co/**', r => { calls.push(r.request().url()); return r.abort(); });
  pg.on('pageerror', e => errs.push(e.message));
  const go = async p => { await pg.goto('http://localhost:' + port + '/' + p, { waitUntil: 'load' }); await pg.waitForTimeout(600); };
  const n = open ? 'open: ' : 'paused: ';

  await go('index.html');
  const apply = await pg.evaluate(() => { const e = document.getElementById('apply'); return { text: e.innerText, links: [...e.querySelectorAll('a[href*="yce_vault"]')].filter(a => a.offsetParent).length, wide: document.documentElement.scrollWidth > innerWidth }; });
  t.ok(open ? apply.links === 2 && /upload the ZIP/.test(apply.text) && !/not open yet/i.test(apply.text)
    : apply.links === 0 && /not open yet/i.test(apply.text) && /Do not send it by e-mail/.test(apply.text) && /nothing to sign for now/i.test(apply.text) && !/upload the ZIP/.test(apply.text), n + 'home page texts ' + JSON.stringify(apply.links));
  t.ok(!apply.wide, n + 'home page fits a 390 px screen');

  await go('yce_form_filler.html?district=C');
  await pg.fill('#f-F16', 'Test'); await pg.fill('#f-S16', 'Alex');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#btn-gen')]);
  await pg.waitForTimeout(300);
  const st = await pg.textContent('#status');
  t.ok(/^Dossier_YCE_/.test(dl.suggestedFilename()) && await pg.isVisible('#vault-btn') === open, n + 'the ZIP is generated, vault button ' + (open ? 'shown' : 'hidden'));
  t.ok(open ? /upload this ZIP/.test(st) : /Keep this ZIP/.test(st) && /do not send it by e-mail/.test(st) && !/upload/.test(st), n + 'message after generating: ' + st.slice(-90));

  await go('yce_vault.html?d=1');
  t.ok(await pg.isVisible('#login') === open && await pg.isVisible('#vault-closed') === !open, n + 'vault page ' + (open ? 'offers the sign-in' : 'says it is not open'));
  if (!open) {
    t.ok(!calls.length, 'paused: no call to the database ' + calls.length);
    await go('yce_vault.html?preview');
    t.ok(await pg.isVisible('#login') && /fictional files only/.test(await pg.textContent('#msg')), 'paused: ?preview gives the team a test access, with a warning');
  }
  await ctx.close(); srv.close();
}
t.ok(!errs.length, 'no page error' + (errs.length ? ': ' + errs[0] : ''));
await br.close();
process.exit(t.done() ? 1 : 0);
