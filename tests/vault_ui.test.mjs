// Coffre (yce_vault.html) de bout en bout : l'interface tourne dans Chromium et la couche d'accès
// (js/vault-api.js) est remplacée par une version qui exécute les mêmes opérations en SQL sur
// PostgreSQL (PGlite) avec le vrai schéma — droits, double authentification (aal) comprises.
import { chromium } from '@playwright/test';
import fs from 'fs';
import { ROOT, FIX, launchOpts, serve, checker } from './helpers.mjs';
import { makeVaultDb, setSession } from './vault_db.mjs';

const t = checker('vault UI');
const ok = t.ok;

// ---------- base ----------
const db = await makeVaultDb();
await db.exec(`insert into staff (email, role, district, full_name) values
  ('admin@x.be','admin',null,'Admin'), ('nat@x.be','national',null,'National'),
  ('coorda@x.be','district','A','Coord A'), ('coordb@x.be','district','B','Coord B')`);
const BLOBS = {};   // contenu des fichiers déposés (stockage simulé)

let chain = Promise.resolve();
function runAs(email, aal, sql, params) {
  const job = chain.then(async () => {
    try {
      await setSession(db, email || null, aal);
      return { rows: (await db.query(sql, params)).rows };
    } catch (e) { return { error: e.message }; }
    finally { await db.exec('reset role'); }
  });
  chain = job.catch(() => {});
  return job;
}

// ---------- fausse couche d'accès : même interface que js/vault-api.js ----------
const FAKE_API = `
function makeVaultApi(){
  const me=()=>localStorage.getItem('fake-me')||'';
  const aal=()=>localStorage.getItem('fake-aal-'+me())||'aal1';
  const run=(sql,p)=>window.__sql(me(),aal(),sql,p||[]).then(function(r){if(r.error)throw new Error(r.error);return r.rows;});
  return {
    session: async()=> me()?{user:{email:me()}}:null,
    onAuth(cb){queueMicrotask(()=>{if(me())cb({user:{email:me()}});});}, // comme Supabase : annonce la session au démarrage
    sendLink: async(e,r)=>{window.__LINK={e:e,r:r};},
    signOut: async()=>{localStorage.removeItem('fake-me');},
    myRoles: ()=>run('select * from my_roles()'),
    listDossiers: ()=>run('select * from dossiers order by updated_at desc'),
    getDossier: async id=>(await run('select * from dossiers where id=$1',[id]))[0]||null,
    createDossier: async d=>{const k=Object.keys(d);return (await run('insert into dossiers ('+k.join(',')+') values ('+k.map((_,i)=>'$'+(i+1)).join(',')+') returning *',k.map(x=>d[x])))[0];},
    updateDossier: async(id,p)=>{const k=Object.keys(p);return (await run('update dossiers set '+k.map((x,i)=>x+'=$'+(i+2)).join(',')+' where id=$1 returning *',[id].concat(k.map(x=>p[x]))))[0];},
    deleteDossier: async(id,paths)=>{for(const p of paths||[])await run('delete from storage.objects where name=$1',[p]);await run('delete from dossiers where id=$1',[id]);},
    files: id=>run('select * from dossier_files where dossier_id=$1 order by uploaded_at desc',[id]),
    upload: async(id,file,sha,contents,kind,src)=>{kind=kind||'zip';const p=id+'/'+(kind==='zip'?'full':kind)+'/'+Date.now()+Math.random().toString(36).slice(2,6)+'_'+file.name;
      await run("insert into storage.objects (bucket_id,name) values ('dossiers',$1)",[p]);
      const b=new Uint8Array(await file.arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
      await window.__blob(p,btoa(s));
      return (await run("insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes,contents,source_sha) values ($1,$2,$3,$4,$5,$6,$7,$8) returning *",[id,kind,p,file.name,sha,file.size,contents,src||null]))[0];},
    downloadUrl: async f=>{const r=await run('select id from storage.objects where name=$1',[f.path]);if(!r.length)throw new Error('not allowed');
      await run('select dossier_log($1,$2,$3)',[f.dossier_id,'download',JSON.stringify({file:f.file_name})]);window.__DL=f.path;return '#dl';},
    fileBytes: async f=>{const r=await run('select id from storage.objects where name=$1',[f.path]);if(!r.length)throw new Error('not allowed');
      const b=await window.__getblob(f.path);return Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer;},
    transition: (id,t,n,s,k)=>run('select dossier_transition($1,$2,$3,$4,$5)',[id,t,n,s,k||null]),
    clubRequests: ()=>run('select * from club_requests()'),
    clubInk: async id=>(await run('select png, doc_sha256, signed_at from club_inks where dossier_id=$1 order by signed_at desc limit 1',[id]))[0]||null,
    logDownload: (id,n)=>run('select dossier_log($1,$2,$3)',[id,'download',JSON.stringify({file:n})]),
    comments: id=>run('select * from comments where dossier_id=$1 order by created_at',[id]),
    addComment: (id,b)=>run('insert into comments (dossier_id,body) values ($1,$2)',[id,b]),
    events: id=>run('select * from events where dossier_id=$1 order by at',[id]),
    signatures: id=>run('select * from signatures where dossier_id=$1 order by signed_at',[id]),
    mfaStatus: async()=>({current:aal(),verified:localStorage.getItem('fake-mfa-'+me())?[{id:'f-'+me()}]:[],pending:[]}),
    mfaEnroll: async()=>{window.__ENROLLED=(window.__ENROLLED||0)+1;return {factorId:'f-'+me(),qr:'data:image/svg+xml;utf-8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',secret:'JBSWY3DPEHPK3PXP'};},
    mfaVerify: async(f,code)=>{if(code!=='123456')throw new Error('Invalid TOTP code entered');localStorage.setItem('fake-mfa-'+me(),'1');localStorage.setItem('fake-aal-'+me(),'aal2');},
    staffList: ()=>run('select * from staff order by role, district'),
    staffLog: ()=>run('select * from staff_log order by at desc limit 50').catch(()=>[]),
    staffAdd: r=>run('insert into staff (email,role,district,full_name) values ($1,$2,$3,$4)',[r.email,r.role,r.district,r.full_name]),
    staffDelete: id=>run('delete from staff where id=$1',[id]),
    purgeCandidates: ()=>run('select * from purge_candidates()'),
    purge: async c=>{for(const p of c.paths||[])await run('delete from storage.objects where name=$1',[p]);await run('select dossier_purge($1)',[c.id]);}
  };
}`;

const dist = fs.readFileSync(ROOT + '/districts_data.js', 'utf8')
  .replace(/const SUPABASE_URL = "[^"]*";/, 'const SUPABASE_URL = "https://test.supabase.co";')
  .replace(/const SUPABASE_ANON_KEY = "[^"]*";/, 'const SUPABASE_ANON_KEY = "test-key";')
  .replace(/const VAULT_OPEN = \w+;/, 'const VAULT_OPEN = true;');
const srv = await serve(8870, { '/js/vault-api.js': FAKE_API, '/districts_data.js': dist });
const BASE = 'http://localhost:8870/yce_vault.html';
const br = await chromium.launch(launchOpts);
const ctx = await br.newContext({ viewport: { width: 1100, height: 900 } });
await ctx.exposeFunction('__sql', (e, a, sql, p) => runAs(e, a, sql, p));
await ctx.exposeFunction('__blob', (p, b64) => { BLOBS[p] = Buffer.from(b64, 'base64'); });
await ctx.exposeFunction('__getblob', p => (BLOBS[p] || Buffer.alloc(0)).toString('base64'));
await ctx.route('**/@supabase/supabase-js@*/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.supabase={createClient:function(){return {};}};' }));

const pg = await ctx.newPage();
pg.on('pageerror', e => ok(false, 'PAGEERROR ' + e.message));
let promptAnswer = '';
pg.on('dialog', d => d.accept(promptAnswer));
const settle = () => pg.waitForTimeout(400);
const msgText = () => pg.textContent('#msg');
async function login(email, q = '') {
  await pg.goto(BASE + q);
  await pg.evaluate(e => { if (e) localStorage.setItem('fake-me', e); else localStorage.removeItem('fake-me'); }, email);
  await pg.goto(BASE + q); await pg.waitForTimeout(600);
}
// dossiers d'essai : formulaire et Commitment produits par le vrai formulaire en ligne (données fictives, dont des données
// sensibles qui ne doivent jamais arriver chez le président), réunis avec des pièces factices
const SECRET = { X22: 'PASS123456', J31: 'SecretReligion', X45: 'Asthma', E18: 'Hidden Street 9', M57: 'Mum Hidden' };
const ZIPS = await (async () => {
  const f = await ctx.newPage();
  await f.goto('http://localhost:8870/yce_form_filler.html?district=A'); await f.waitForTimeout(900);
  const out = await f.evaluate(async secret => {
    const set = (k, v) => { const e = document.getElementById('f-' + k); if (e) e.value = v; };
    const all = Object.assign({ F16: 'Doe', S16: 'Jane', N10: 'Finland', AC10: 'Camp <b>One</b>', N11: 'Italy', AC11: 'Camp Two', F67: 'LC Test & Co', H68: 'Pat President' }, secret);
    const missing = Object.keys(all).filter(k => !document.getElementById('f-' + k)); Object.keys(all).forEach(k => set(k, all[k]));
    ['applicant', 'parent'].forEach(k => { SIGS[k].ctx.fillRect(20, 20, 200, 30); SIGS[k].ink = true; });
    COMMIT.agreed = true; COMMIT.date = '01-12-2026';
    const book = await unzip(templateBuf || b64ToBuf(TEMPLATE_B64)), sh = book.find(e => e.name === 'xl/worksheets/sheet1.xml');
    let xml = new TextDecoder().decode(sh.data); collectValues().forEach(c => { xml = setCell(xml, c.ref, c.value, c.numeric); });
    Object.keys(secret).forEach(k => { xml = setCell(xml, k, secret[k]); });
    sh.data = new TextEncoder().encode(xml); addSignatures(book);
    const af = new Uint8Array(await (await buildZip(book)).arrayBuffer()), cm = new Uint8Array(await (await buildCommitmentDoc('Doe', 'Jane')).arrayBuffer());
    const t = x => new TextEncoder().encode(x), n = '_2027_112A_Doe_Jane';
    const v1 = [['Application_form' + n + '.xlsx', af], ['Commitment_to_Reciprocity' + n + '.docx', cm], ['Pass_photo' + n + '.jpg', t('jpg')], ['Payment_proof' + n + '.pdf', t('%PDF-1.4')]];
    const letter = ['Letter_to_Host_Family' + n + '.pdf', t('%PDF-1.4 letter')];
    const sets = { v1, v2: v1.concat([['ID_document' + n + '.pdf', t('%PDF-1.4 passport')], letter]), late: v1.concat([['ID_document_TO_FOLLOW' + n + '.txt', t('Passport being renewed')], letter]) };
    const res = { missing };
    for (const k in sets) { const b = new Uint8Array(await (await buildZip(sets[k].map(x => ({ name: x[0], data: x[1] })), 'application/zip')).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); res[k] = btoa(s); }
    return res;
  }, SECRET);
  await f.close();
  const file = (k, name) => ({ name, mimeType: 'application/zip', buffer: Buffer.from(out[k], 'base64') });
  return { v1: file('v1', 'Dossier_v1.zip'), v2: file('v2', 'Dossier_v2.zip'), late: file('late', 'Dossier_late.zip') };
})();
const minorBirth = new Date(Date.now() - 16 * 365.25 * 864e5).toISOString().slice(0, 10);

// ===== candidat mineur =====
await login(null);
ok(await pg.isVisible('#login'), 'login form when signed out');
await login('kid@x.be');
ok(await pg.isVisible('#create'), 'candidate sees "Start my application"');
await pg.fill('#n-name', 'Jane Doe'); await pg.selectOption('#n-district', 'A');
await pg.fill('#n-president', 'pres@x.be'); await pg.check('#n-consent');
await pg.click('#create .btn'); await settle();
ok(/date of birth/.test(await msgText()), 'birth date required');
await pg.fill('#n-birth', minorBirth);
await pg.click('#create .btn'); await settle();
ok(/under 18/.test(await msgText()), 'minor must give a parent e-mail');
await pg.fill('#n-parent', 'mum@x.be');
ok(/Transfer abroad/.test(await pg.textContent('#create .notice')) && /Health data/.test(await pg.textContent('#create .notice')), 'notice covers health data and transfers abroad');
await pg.click('#create .btn'); await settle();
ok(await pg.isVisible('#dossier'), 'file created and opened');
const DID = await pg.evaluate(() => CUR.id);
ok(/under 18/.test(await pg.textContent('#d-info')) === false, 'own draft is editable (no info block)');

// v1 incomplet : la base refuse l'envoi en listant les pièces manquantes
await pg.setInputFiles('#d-upload input[type=file]', ZIPS.v1); await pg.waitForTimeout(1500);
ok(/signing sheet for the club president/.test(await msgText()), 'upload also creates the signing sheet: ' + await msgText());
ok((await pg.$$eval('#d-files li', l => l.map(x => x.textContent))).some(x => /signing sheet/.test(x)), 'signing sheet listed');
ok(/parent \/ guardian for approval/.test(await pg.textContent('#d-actions')), 'minor sends to the parent first');
await pg.click('#d-actions .btn'); await settle();
const m1 = await msgText();
ok(/Missing documents/.test(m1) && /Passport \/ ID scan/.test(m1) && /Letter/.test(m1), 'database refuses an incomplete file: ' + m1);
await pg.setInputFiles('#d-upload input[type=file]', ZIPS.v2); await pg.waitForTimeout(1500);
ok((await pg.$$eval('#d-check li.yes', l => l.length)) === 6, 'checklist complete (6 documents incl. ID scan)');
await pg.click('#d-actions .btn'); await settle();
ok(/Awaiting parent/.test(await pg.textContent('#d-status')), 'file sent to the parent');
ok(/mailto:mum%40x\.be/.test(await pg.innerHTML('#notify')), 'notify e-mail goes to the parent');
ok(/Waiting for the parent \/ guardian.*mum@x\.be.*approve/.test(await pg.textContent('#d-next')), 'candidate sees who the file waits for: ' + await pg.textContent('#d-next'));
ok(/Now let your parent \/ guardian know.*does not send/.test(await pg.textContent('#notify')), 'candidate told to notify the parent themself');

// ===== fiche de signature : contenu vérifié =====
const sheetPath = (await runAs('kid@x.be', 'aal1', "select path from dossier_files where dossier_id=$1 and kind='club' order by uploaded_at desc limit 1", [DID])).rows[0].path;
const sheetText = BLOBS[sheetPath].toString('utf8'), sheet = JSON.parse(sheetText);
ok(Object.keys(sheet).join() === 'v,name,club,representative,district,year,camps,declaration,commitment', 'signing sheet: nothing but the agreed fields: ' + Object.keys(sheet).join());
ok(sheet.name === 'Jane Doe' && sheet.club === 'LC Test & Co' && sheet.camps.length === 2 && /Finland/.test(sheet.camps[0]) && /I certify that applicant is qualified/.test(sheet.declaration)
  && sheet.commitment.some(p => /undertake to host/.test(p)), 'signing sheet: name, club, camps, declaration and commitment read from the real documents');
ok(!Object.values(SECRET).some(v => sheetText.includes(v)) && !/@/.test(sheetText), 'signing sheet: no ID, religion, health, address, parent or e-mail');
// le dossier d'essai contient bien ces données (sinon le contrôle précédent ne prouverait rien)
ok(await pg.evaluate(async b64 => { const e = await unzip(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); const x = await unzip(u8buf(e.find(y => /\.xlsx$/.test(y.name)).data)); const t = partText(x, 'xl/worksheets/sheet1.xml'); return ['PASS123456', 'SecretReligion', 'Asthma', 'Hidden Street 9', 'Mum Hidden'].every(v => t.includes(v)); }, ZIPS.v2.buffer.toString('base64')), 'the test file really holds the sensitive values');

// ===== le président ne voit rien avant l'approbation parentale =====
await login('pres@x.be', '?d=' + DID);
ok(/not open to you \(yet\).*parent has approved.*pres@x\.be/.test(await msgText()), 'president cannot open a file awaiting the parent, and is told why');
ok(await pg.isVisible('#welcome') && /No file is waiting for you yet/.test(await pg.textContent('#welcome')), 'president with no file: told that nothing is waiting yet');

// ===== parent =====
await login('mum@x.be', '?d=' + DID);
ok(await pg.isVisible('#dossier'), 'parent opens the file from the e-mail link');
ok(!(await pg.isVisible('#create')), 'parent does not see "Start my application"');
ok(/Approve as parent/.test(await pg.textContent('#d-actions')), 'parent can approve');
ok(/Your turn/.test(await pg.textContent('#d-next')), 'parent sees it is their turn');
await pg.click('#d-actions .btn'); await settle();
ok(/review the current version/.test(await msgText()), 'parent must tick "reviewed"');
await pg.check('#a-reviewed'); await pg.click('#d-actions .btn'); await settle();
ok(/Awaiting club president/.test(await pg.textContent('#d-status')), 'parent approved → club president');
ok(/Parent \/ guardian/.test(await pg.textContent('#d-sigs')), 'parent approval listed as a signature');

// ===== président : il lit la fiche et signe à l'écran, rien d'autre =====
await login('pres@x.be', '?d=' + DID);
ok(await pg.isVisible('#req-sign') && !(await pg.isVisible('#dossier')) && !(await pg.isVisible('#files')) && !(await pg.isVisible('#create')), 'president: only the signing page');
const seen = await pg.evaluate(() => document.getElementById('app').innerText);
ok(/Jane Doe asks for the support of your club/.test(seen) && /LC Test & Co/.test(seen) && /Finland/.test(seen) && /I certify that applicant/.test(seen) && /undertake to host/.test(seen), 'president reads the candidate, club, camps, declaration and commitment');
ok(!/kid@x\.be|mum@x\.be/.test(await pg.content()) && !Object.values(SECRET).some(v => seen.includes(v)), 'no address, parent or sensitive data anywhere in the page');
ok(/Camp <b>One<\/b>/.test(await pg.textContent('#rq-facts')) && !(await pg.$('#rq-facts dd b')), 'text typed by the candidate is shown as text, never as HTML');
ok(await pg.isDisabled('#rq-sign'), 'nothing to press before signing');
await pg.check('#rq-agree'); ok(await pg.isDisabled('#rq-sign'), 'the box alone is not enough');
const draw = async (steps = 30) => { await pg.locator('#rq-pad').scrollIntoViewIfNeeded(); const b = await pg.locator('#rq-pad').boundingBox();
  await pg.mouse.move(b.x + b.width * .2, b.y + b.height * .5); await pg.mouse.down();
  for (let i = 1; i <= steps; i++) await pg.mouse.move(b.x + b.width * (.2 + .5 * i / 30), b.y + b.height * (.5 + .3 * Math.sin(i))); await pg.mouse.up(); };
await draw(0); ok(await pg.isDisabled('#rq-sign'), 'a dot is not a signature');
await draw(); ok(!(await pg.isDisabled('#rq-sign')), 'drawn and confirmed: ready to sign');
await pg.click('#req-sign button:has-text("Clear")'); ok(await pg.isDisabled('#rq-sign'), 'cleared: not ready any more');
// fiche altérée dans le stockage : rien à signer
{ const orig = BLOBS[sheetPath]; BLOBS[sheetPath] = Buffer.from(sheetText.replace('Finland', 'Norway')); await login('pres@x.be', '?d=' + DID);
  ok(!(await pg.isVisible('#req-sign')) && /does not match its recorded fingerprint/.test(await msgText()), 'tampered signing sheet: not shown, not signable'); BLOBS[sheetPath] = orig; }
await login('pres@x.be');
ok(await pg.isVisible('#req-sign'), 'a single request opens by itself');
await pg.setViewportSize({ width: 390, height: 800 });
ok(!(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'signing page fits a 390 px screen');
await draw(); await pg.check('#rq-agree'); await pg.screenshot({ path: FIX + '/vault_president.png', fullPage: true });
await pg.click('#rq-sign'); await pg.waitForTimeout(700);
await pg.setViewportSize({ width: 1100, height: 900 });
ok(/both documents are signed/.test(await pg.textContent('#req-done')) && !(await pg.isVisible('#req-sign')), 'president signed: ' + await msgText());
ok(/the district coordinator/.test(await pg.textContent('#rq-notify')) && /mailto:/.test(await pg.innerHTML('#rq-notify')), 'president can let the district coordinator know');
ok(/signed on/.test(await pg.textContent('#req-list')) && !(await pg.$('#req-list button')), 'the request is closed in the list');
await login('kid@x.be', '?d=' + DID);
ok(/Awaiting district coordinator/.test(await pg.textContent('#d-status')) && !(await pg.isVisible('#d-signed')) && (await pg.evaluate(() => CUR_INK)) === null, 'candidate sees the progress, not the drawn signature');

// ===== coordinateur : double authentification =====
await login('coorda@x.be', '?d=' + DID);
ok(await pg.isVisible('#mfa'), 'coordinator asked for two-step verification');
ok(!(await pg.isVisible('#work')), 'work hidden until verified');
ok(await pg.isVisible('#mfa-setup') && /^data:image\/svg/.test(await pg.getAttribute('#mfa-qr', 'src')), 'first time: QR code to enrol');
ok((await pg.evaluate(() => window.__ENROLLED)) === 1, 'session started once: a single enrolment (no "Factor not found")');
await pg.fill('#mfa-code', '000000'); await pg.click('#mfa .btn'); await settle();
ok(/Wrong or expired code/.test(await msgText()) && !(await pg.isVisible('#work')), 'wrong code refused');
await pg.fill('#mfa-code', '123456'); await pg.click('#mfa .btn'); await pg.waitForTimeout(900);
ok(await pg.isVisible('#work') && !(await pg.isVisible('#mfa')), 'verified: work shown');
ok(await pg.isVisible('#dossier'), 'deep link opens after verification');
ok((await pg.$$eval('#d-files li', l => l.length)) >= 4, 'coordinator sees the full files and the signing sheets');
// ===== dossier avec la signature du club, assemblé dans le navigateur du coordinateur =====
{
  const full = Object.keys(BLOBS).filter(p => /\/full\//.test(p) && p.startsWith(DID)).sort((a, b) => a.split('/').pop() < b.split('/').pop() ? 1 : -1)[0], stored = BLOBS[full];
  ok(await pg.isVisible('#d-signed') && /Signature of the club president received/.test(await pg.textContent('#d-check')), 'coordinator told that the club signature is there');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#d-signed-btn')]);
  const got = fs.readFileSync(await dl.path());
  ok(dl.suggestedFilename() === 'Dossier_v2_club-signed.zip', 'name: ' + dl.suggestedFilename());
  const cmp = await pg.evaluate(async ([a, b]) => {
    const u = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, z1 = await unzip(u(a)), z2 = await unzip(u(b));
    const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]), changed = z1.filter((e, i) => e.name !== z2[i].name || !same(e.data, z2[i].data)).map(e => e.name.split('_')[0]);
    const bk = await unzip(u8buf(findAf(z2).data)), bk1 = await unzip(u8buf(findAf(z1).data)), dc = await unzip(u8buf(findCommitment(z2).data));
    const dx = partText(bk, 'xl/drawings/drawing1.xml'), cell = getCellValue(partText(bk, 'xl/worksheets/sheet1.xml'), parseShared(bk), 'AB130');
    const inkX = bk.find(e => e.name === 'xl/media/imageSig_club.png').data, inkW = dc.find(e => e.name === 'word/media/rIdSigClub.png').data, ref = dataUrlToBytes(CUR_INK.png);
    return { n: [z1.length, z2.length], changed, before: /rIdSig_club/.test(partText(bk1, 'xl/drawings/drawing1.xml')), sigs: ['applicant', 'parent', 'club'].map(k => dx.split('r:embed="rIdSig_' + k + '"').length - 1), cell,
      doc: clubSlot(partText(dc, 'word/document.xml')), ink: same(inkX, ref) && same(inkW, ref), left: Object.keys(SIGS).length };
  }, [stored.toString('base64'), got.toString('base64')]);
  ok(cmp.n[0] === cmp.n[1] && cmp.changed.join() === 'Application,Commitment', 'only the application form and the Commitment change ' + JSON.stringify(cmp.changed));
  ok(!cmp.before && cmp.sigs.join() === '1,1,1' && /^\d\d-\d\d-\d{4}$/.test(cmp.cell), 'application form: applicant, parent and club signatures, dated ' + cmp.cell);
  ok(cmp.doc === 'signed' && cmp.ink, 'Commitment signed; both carry exactly the drawing of the president');
  ok(BLOBS[full] === stored && cmp.left === 0, 'the file kept in the vault is unchanged');
  await login('coorda@x.be', '?d=' + DID); await settle();
  ok(/Downloaded Dossier_v2_club-signed\.zip/.test(await pg.textContent('#d-history')), 'download written in the history');
  // une autre fiche que celle que le président a signée : la signature n'est pas insérée
  const refused = await pg.evaluate(async () => { const keep = CUR_INK.doc_sha256; CUR_INK.doc_sha256 = 'f'.repeat(64); let dl = false; const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { dl = true; }; await downloadSigned(); HTMLAnchorElement.prototype.click = c; CUR_INK.doc_sha256 = keep; return { dl, m: document.getElementById('msg').textContent }; });
  ok(!refused.dl && /does not contain what the club president signed/.test(refused.m), 'file changed after the signature: club signature not placed');
}
await pg.waitForTimeout(600);
ok(/Application form \(club\)/.test(await pg.textContent('#d-info')), 'coordinator sees the club section of the application form, read from the stored file');
// lecture de la section V : valeurs du formulaire, et alerte quand l'e-mail diffère du président qui signe
{
  const r = await pg.evaluate(async () => {
    const tpl = await (await fetch('documents/Application_form_2026_MD112.xlsx')).arrayBuffer();
    const entries = await unzip(tpl);
    const sh = entries.find(e => e.name === 'xl/worksheets/sheet1.xml');
    let xml = new TextDecoder().decode(sh.data);
    [['F67', 'LC Test Club'], ['H68', 'Pat President'], ['AE68', '+32 470 11 22 33'], ['E69', 'Other@Example.org']].forEach(c => { xml = setCell(xml, c[0], c[1]); });
    sh.data = new TextEncoder().encode(xml);
    const af = new Uint8Array(await (await buildZip(entries)).arrayBuffer());
    const outer = await (await buildZip([{ name: 'Application_form_2027_112A_Doe_Jane.xlsx', data: af }], 'application/zip')).arrayBuffer();
    return await readAfClub(outer);
  });
  ok(r && r.club === 'LC Test Club' && r.chair === 'Pat President' && r.mobile === '+32 470 11 22 33' && r.email === 'Other@Example.org', 'club section read from the application form: ' + JSON.stringify(r));
  const shown = await pg.evaluate(async () => {
    const real = API.fileBytes; const tpl = await (await fetch('documents/Application_form_2026_MD112.xlsx')).arrayBuffer();
    const entries = await unzip(tpl); const sh = entries.find(e => e.name === 'xl/worksheets/sheet1.xml');
    sh.data = new TextEncoder().encode(setCell(new TextDecoder().decode(sh.data), 'E69', 'someone.else@example.org'));
    const af = new Uint8Array(await (await buildZip(entries)).arrayBuffer());
    const outer = await (await buildZip([{ name: 'AF.xlsx', data: af }], 'application/zip')).arrayBuffer();
    API.fileBytes = async () => outer;
    await showAfClub(CUR); API.fileBytes = real;
    return document.getElementById('d-afclub').textContent;
  });
  ok(/e-mail differs from the club president who signs here/.test(shown), 'a different e-mail in the application form is flagged, nothing blocked');
}
// fichier altéré dans le stockage après le dépôt : l'empreinte recalculée ne correspond plus, signature refusée
{
  const fullPath = Object.keys(BLOBS).filter(p => /\/full\//.test(p)).sort((a, b) => a.split('/').pop() < b.split('/').pop() ? 1 : -1)[0];
  const orig = BLOBS[fullPath]; BLOBS[fullPath] = Buffer.concat([orig, Buffer.from('tampered')]);
  await pg.check('#a-reviewed'); await pg.click('#d-actions .btn'); await settle();
  ok(/does not match its recorded fingerprint/.test(await msgText()) && /Awaiting district coordinator/.test(await pg.textContent('#d-status')), 'tampered file: fingerprint mismatch, signature refused');
  BLOBS[fullPath] = orig;
}
await pg.check('#a-reviewed'); await pg.click('#d-actions .btn'); await settle();
ok(/Awaiting national/.test(await pg.textContent('#d-status')), 'district validated');
// session suivante : code seulement, pas de nouveau QR
await pg.evaluate(() => localStorage.setItem('fake-aal-coorda@x.be', 'aal1'));
const enrolledBefore = await pg.evaluate(() => window.__ENROLLED || 0);
await login('coorda@x.be');
ok(await pg.isVisible('#mfa') && !(await pg.isVisible('#mfa-setup')), 'next sign-in: only the code is asked');

// ===== national =====
await login('nat@x.be', '?d=' + DID);
await pg.fill('#mfa-code', '123456'); await pg.click('#mfa .btn'); await pg.waitForTimeout(900);
await pg.check('#a-reviewed'); await pg.click('#d-actions .btn'); await settle();
await pg.click('#d-actions .btn'); await settle();
await pg.click('#d-actions button:has-text("Accepted")'); await settle();
ok(/Accepted/.test(await pg.textContent('#d-status')), 'accepted by the host country');
const roles = await pg.$$eval('#d-sigs li', l => l.map(x => x.textContent.split('—')[0].replace('✍', '').trim()));
const ids = await pg.$$eval('#d-sigs li', l => l.map(x => x.textContent));
ok(/identity: e-mail link$/.test(ids[0]) && /identity: e-mail link \+ two-step code$/.test(ids[2]), 'signatures show how the signer proved their identity');
ok(roles.join('|') === 'Parent / guardian|Club president|District coordinator|National YCE team', 'full signature chain: ' + roles.join(' | '));

// ===== administrateur =====
await login('admin@x.be');
ok(await pg.isVisible('#mfa'), 'administrator also needs two-step verification');
await pg.fill('#mfa-code', '123456'); await pg.click('#mfa .btn'); await pg.waitForTimeout(900);
ok(await pg.isVisible('#admin') && (await pg.$$eval('#staff-list tr', r => r.length)) === 4, 'admin sees the team after verification');

// ===== Commitment sans emplacement pour le club (document officiel rempli à la main) : refusé au dépôt, avec la marche à suivre =====
await login('kid2@x.be');
const noslot = await pg.evaluate(async () => {
  const get = async u => new Uint8Array(await (await fetch(u)).arrayBuffer());
  const z = await buildZip([{ name: 'Application_form_x.xlsx', data: await get('documents/Application_form_2026_MD112.xlsx') }, { name: 'Commitment_x.docx', data: await get('documents/Commitment%20to%20Reciprocity.docx') }], 'application/zip');
  try { await buildClubSheet(await z.arrayBuffer()); return ''; } catch (e) { return e.message; }
});
ok(/no place for the club signature.*online form/.test(noslot), 'a Commitment without a club signature slot is refused at upload: ' + noslot);

// ===== passeport en renouvellement : le scan suit plus tard =====
await pg.evaluate(() => { localStorage.setItem('fake-aal-nat@x.be', 'aal1'); });
await login('late@x.be');
await pg.fill('#n-name', 'Late Passport'); await pg.fill('#n-birth', '2000-01-01'); await pg.selectOption('#n-district', 'A');
await pg.fill('#n-president', 'pres@x.be'); await pg.check('#n-consent'); await pg.click('#create .btn'); await settle();
const LID = await pg.evaluate(() => CUR.id);
await pg.setInputFiles('#d-upload input[type=file]', ZIPS.late); await pg.waitForTimeout(1500);
ok(/to follow/.test(await pg.textContent('#d-check')), 'checklist shows the passport as to follow');
await pg.click('#d-actions .btn'); await settle();
ok(/Awaiting club president/.test(await pg.textContent('#d-status')), 'file sent with the passport to follow');
ok(await pg.isVisible('#d-idupload'), 'candidate offered to upload the passport later');
// le circuit avance jusqu'au national (directement en base)
const cs = (await runAs('pres@x.be', 'aal1', 'select sheet_sha256 from club_requests() where id=$1', [LID])).rows[0].sheet_sha256;
const fs2 = (await runAs('coorda@x.be', 'aal2', "select sha256 from dossier_files where dossier_id=$1 and kind='zip' order by uploaded_at desc limit 1", [LID])).rows[0].sha256;
await runAs('pres@x.be', 'aal1', "select dossier_transition($1,'club_signed',null,$2,$3)", [LID, cs, 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(200)]);
await runAs('coorda@x.be', 'aal2', "select dossier_transition($1,'district_validated',null,$2)", [LID, fs2]);
await runAs('nat@x.be', 'aal2', "select dossier_transition($1,'national_validated',null,$2)", [LID, fs2]);
await login('nat@x.be', '?d=' + LID);
await pg.fill('#mfa-code', '123456'); await pg.click('#mfa .btn'); await pg.waitForTimeout(900);
ok(/still to follow/.test(await pg.textContent('#d-actions')) && !/Mark as sent/.test(await pg.textContent('#d-actions')), 'national cannot send to the host country yet');
await login('late@x.be', '?d=' + LID);
await pg.setInputFiles('#d-idupload input[type=file]', { name: 'new-passport.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 new passport') }); await pg.waitForTimeout(1000);
ok(/Passport scan uploaded/.test(await msgText()), 'candidate uploads the passport scan later');
ok(!(await pg.isVisible('#d-idupload')) && /✔ Passport/.test(await pg.textContent('#d-check')), 'checklist now complete');
await login('pres@x.be', '?d=' + LID);
ok(!(await pg.isVisible('#dossier')) && !/passport scan|ID_document/i.test(await pg.evaluate(() => document.getElementById('app').innerText)), 'president never sees the passport scan');
ok((await pg.$$('#req-list li')).length === 2, 'a president with two candidates sees both requests');
await login('nat@x.be', '?d=' + LID);
ok((await pg.$$eval('#d-files li', l => l.map(x => x.textContent))).some(x => /passport \/ ID scan sent later/.test(x)), 'national sees the scan sent later');
await pg.click('#d-actions .btn'); await settle();
ok(/Sent to host country/.test(await pg.textContent('#d-status')), 'file sent to the host country once the scan is there');

// ===== le président renvoie la demande, avec une explication =====
await login('late2@x.be');
await pg.fill('#n-name', 'Back Again'); await pg.fill('#n-birth', '2000-01-01'); await pg.selectOption('#n-district', 'A');
await pg.fill('#n-president', 'pres3@x.be'); await pg.check('#n-consent'); await pg.click('#create .btn'); await settle();
await pg.setInputFiles('#d-upload input[type=file]', ZIPS.v2); await pg.waitForTimeout(1500);
await pg.click('#d-actions .btn'); await settle();
ok(/read%20the%20commitment%20and%20sign/.test(await pg.innerHTML('#notify')) && !/kid@/.test(await pg.innerHTML('#notify')), 'the prepared e-mail explains the president what to do');
await login('pres3@x.be');
await pg.click('#req-sign button:has-text("I cannot sign")'); await pg.click('#rq-back .btn2'); await settle();
ok(/Write what must be corrected/.test(await msgText()), 'an explanation is required');
await pg.fill('#rq-why', 'Please correct the club name'); await pg.click('#rq-back .btn2'); await pg.waitForTimeout(600);
ok(/Sent back to the candidate/.test(await pg.textContent('#req-done')) && !(await pg.isVisible('#requests')), 'sent back: the request leaves the list');
await login('late2@x.be'); await pg.click('#list tr'); await settle();
ok(/Draft/.test(await pg.textContent('#d-status')) && /Please correct the club name/.test(await pg.textContent('#d-history')), 'candidate reads the explanation and can correct the file');

// ===== e-mails automatiques (fonction vault-notify installée) =====
await pg.evaluate(() => { const at = new Date().toISOString(); renderDossier([], [{ at: at, actor_email: 'vault (automatic e-mail)', action: 'email', detail: { step: 'sent_host', to: 'candidate' } }], []); });
ok(/Automatic e-mail sent to the candidate/.test(await pg.textContent('#d-history')), 'history shows the automatic e-mail');
await pg.route('**/districts_data.js*', async r => r.fulfill({ contentType: 'text/javascript', body: dist.replace('const VAULT_AUTO_EMAIL = false;', 'const VAULT_AUTO_EMAIL = true;') }));
await login('kid@x.be', '?d=' + DID);
await pg.evaluate(() => offerNotify('submitted'));
ok(/club president will receive an e-mail from the vault/.test(await pg.textContent('#notify')) && !/Write the e-mail/.test(await pg.textContent('#notify')), 'auto e-mail on: page says the vault sends it, no draft to write');
await pg.unroute('**/districts_data.js*');

// ===== mobile =====
await pg.setViewportSize({ width: 390, height: 844 });
await login('mum@x.be', '?d=' + DID);
ok(!(await pg.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)), 'no horizontal scroll on mobile');
await pg.screenshot({ path: FIX + '/vault_mobile.png' });

await br.close(); srv.close();
process.exit(t.done() ? 1 : 0);
