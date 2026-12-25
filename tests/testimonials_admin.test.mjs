// Témoignages : affichés depuis TESTIMONIALS (districts_data.js) et modifiables depuis l'administration (onglet Site & season).
import { chromium } from '@playwright/test';
import { launchOpts, serve, checker } from './helpers.mjs';

const t = checker('testimonials admin');
const srv = await serve(8883);
const br = await chromium.launch(launchOpts);
const B = 'http://localhost:8883/';

// --- site public : rendu depuis la constante, texte échappé, section masquée si vide
const pg = await br.newPage(); const errs = [];
pg.on('pageerror', e => errs.push(e.message));
await pg.route('**/districts_data.js*', async r => {
  const src = await (await r.fetch()).text();
  await r.fulfill({ contentType: 'text/javascript', body: src.replace(/const TESTIMONIALS = [^\n]*;/, 'const TESTIMONIALS = ' + JSON.stringify({ note: 'N <b>x</b>', items: [{ name: '<img src=x onerror=window.__x=1>', place: 'P', text: 'Hello <script>window.__y=1</script> world' }] }) + ';') });
});
await pg.goto(B + 'index.html'); await pg.waitForTimeout(600);
const r1 = await pg.evaluate(() => ({ n: document.querySelectorAll('#testimonials .testi').length, html: document.getElementById('testimonials').innerHTML, x: window.__x, y: window.__y, note: document.getElementById('testi-note').textContent }));
t.ok(r1.n === 1 && !r1.x && !r1.y && !/<img|<script/i.test(r1.html), 'testimonial texts are escaped (no markup injected)');
t.ok(r1.note === 'N <b>x</b>', 'the note is shown as plain text');
const pe = await br.newPage();
await pe.route('**/districts_data.js*', async r => {
  const src = await (await r.fetch()).text();
  await r.fulfill({ contentType: 'text/javascript', body: src.replace(/const TESTIMONIALS = [^\n]*;/, 'const TESTIMONIALS = {"note":"","items":[]};') });
});
await pe.goto(B + 'index.html'); await pe.waitForTimeout(500);
t.ok(await pe.evaluate(() => document.getElementById('testimonials').style.display === 'none' && [...document.querySelectorAll('a[href="#testimonials"]')].every(a => a.style.display === 'none')), 'no testimonial: the section and its menu links are hidden');

// --- administration : ajouter, modifier, déplacer, retirer ; valeurs enregistrées nettoyées
const pa = await br.newPage({ viewport: { width: 1280, height: 900 } }); const ae = [];
pa.on('pageerror', e => ae.push(e.message));
pa.on('dialog', d => d.accept());
await pa.goto(B + 'yce_admin.html#site'); await pa.waitForTimeout(600);
const a1 = await pa.evaluate(() => {
  const n0 = TESTI_W.items.length;
  testiEdit(-1); document.getElementById('ti-name').value = '  Lola '; document.getElementById('ti-place').value = 'Oulu,  Finland'; document.getElementById('ti-text').value = 'Great\n\n   week!';
  testiApply(); const added = TESTI_W.items[n0];
  testiEdit(n0); document.getElementById('ti-text').value = 'Great week, thanks!'; testiApply();
  testiMove(n0, -1); const moved = TESTI_W.items[n0 - 1].name === 'Lola';
  const val = testiValues();
  testiEdit(n0 - 1); testiRemove();
  return { n0, added, edited: val.items[n0 - 1].text, moved, valLen: val.items.length, after: TESTI_W.items.length, listed: document.getElementById('testi-body').innerText.includes('Add a testimonial') };
});
t.ok(a1.added.name === 'Lola' && a1.added.place === 'Oulu, Finland' && a1.added.text === 'Great week!', 'added: spaces cleaned: ' + JSON.stringify(a1.added));
t.ok(a1.edited === 'Great week, thanks!' && a1.moved && a1.valLen === a1.n0 + 1, 'edited, moved up, saved values include it');
t.ok(a1.after === a1.n0 && a1.listed, 'removed again; the list offers “Add a testimonial”');
// refus : e-mail, numéro, nom vide
const a2 = await pa.evaluate(() => {
  const tryIt = (name, text) => { testiEdit(-1); document.getElementById('ti-name').value = name; document.getElementById('ti-place').value = ''; document.getElementById('ti-text').value = text; const n = TESTI_W.items.length; testiApply(); const ok = TESTI_W.items.length === n; TESTI_EDIT = null; testiShow(); return ok; };
  return { mail: tryIt('Ann', 'write to ann@x.be'), phone: tryIt('Ann', 'call +32 470 12 34 56'), link: tryIt('Ann', 'see https://x.be'), empty: tryIt('', 'text'), noText: tryIt('Ann', '') };
});
t.ok(a2.mail && a2.phone && a2.link && a2.empty && a2.noText, 'refused: e-mail, phone number, link, empty name, empty message: ' + JSON.stringify(a2));
// enregistrement : la constante est réécrite dans districts_data.js
const a3 = await pa.evaluate(() => { const v = testiValues(); const src = 'const A = 1;\n\n// Galerie photos animée\nconst GALLERY = [];\n';
  const out = upsertConst(src, 'TESTIMONIALS', v, 'c'); return { out, ok: /^const TESTIMONIALS = \{"note":/m.test(out) && out.indexOf('TESTIMONIALS') < out.indexOf('Galerie photos'), twice: (upsertConst(out, 'TESTIMONIALS', v, 'c').match(/const TESTIMONIALS/g) || []).length }; });
t.ok(a3.ok && a3.twice === 1, 'the constant is written once, before the gallery');
t.ok(!errs.length && !ae.length, 'no page error ' + errs.concat(ae).join(' | '));
await br.close(); srv.close();
process.exit(t.done() ? 1 : 0);
