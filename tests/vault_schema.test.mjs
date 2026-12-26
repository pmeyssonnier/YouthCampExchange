// Règles d'accès et circuit du coffre (supabase/vault_schema.sql) sur PostgreSQL 16 (PGlite),
// avec les rôles et fonctions de Supabase reproduits : anon/authenticated, auth.jwt() (dont « aal »), storage.
import { makeVaultDb, setSession } from './vault_db.mjs';
import { checker } from './helpers.mjs';

const t = checker('vault schema');
const ok = t.ok;
const db = await makeVaultDb();

// session : email + niveau d'authentification (aal2 = double authentification vérifiée)
const as = (email, aal = 'aal1') => setSession(db, email, aal);
const asStaff = e => as(e, 'aal2');
const q = async (sql, p) => (await db.query(sql, p)).rows;
const err = async (sql, p) => { try { await db.query(sql, p); return null; } catch (e) { return e.message; } };
const root = async () => db.exec('reset role');

await root();
await db.exec(`insert into staff (email, role, district) values
  ('admin@x.be','admin',null), ('nat@x.be','national',null),
  ('coorda@x.be','district','A'), ('coordb@x.be','district','B')`);

const FULL = ['Application_form_2027_112A_Doe_Jane.xlsx', 'Commitment_to_Reciprocity_2027_112A_Doe_Jane.docx', 'Pass_photo_2027.jpg',
  'Payment_proof_2027.pdf', 'ID_document_2027.pdf', 'Letter_to_Host_Family_2027.pdf'];
const h = c => c.repeat(64);
const INK = 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(200); // signature dessinée fictive (en-tête PNG)
let n = 0;
async function upFull(did, sha, contents = FULL) {
  const p = `${did}/full/${++n}.zip`;
  await q(`insert into storage.objects (bucket_id,name) values ('dossiers',$1)`, [p]);
  await q(`insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes,contents) values ($1,'zip',$2,'d.zip',$3,10,$4)`, [did, p, sha, contents]);
}
async function upClub(did, sha, source) {
  const p = `${did}/club/${++n}.zip`;
  await q(`insert into storage.objects (bucket_id,name) values ('dossiers',$1)`, [p]);
  await q(`insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes,source_sha) values ($1,'club',$2,'club.zip',$3,5,$4)`, [did, p, sha, source]);
}
const adultBirth = '2000-05-01';
const minorBirth = new Date(Date.now() - 15 * 365.25 * 864e5).toISOString().slice(0, 10);

// ================= candidat majeur =================
await as('cand@x.be');
ok(/candidate_birth_date/.test(await err(`insert into dossiers (season,candidate_name,district,consent_at,consent_version) values ('2026-2027','Jane Doe','A',now(),'v2')`) || ''), 'birth date required');
ok((await err(`insert into dossiers (season,candidate_name,candidate_birth_date,district,parent_email,consent_at,consent_version) values ('2026-2027','Jane Doe',$1,'A','cand@x.be',now(),'v2')`, [adultBirth])) !== null, 'candidate cannot be their own parent');
ok((await err(`insert into dossiers (season,candidate_name,candidate_birth_date,district,president_email,consent_at,consent_version) values ('2026-2027','Jane Doe',$1,'A','cand@x.be',now(),'v2')`, [adultBirth])) !== null, 'candidate cannot be their own president');
const [d] = await q(`insert into dossiers (season,candidate_name,candidate_birth_date,president_email,district,consent_at,consent_version)
  values ('2026-2027','Jane Doe',$1,'pres@x.be','A',now(),'v2') returning *`, [adultBirth]);
const DID = d.id;
ok(d.purge_after.toISOString().startsWith('2029-08-3'), 'retention: 2 years after the season');
ok((await err(`update dossiers set status='accepted' where id=$1`, [DID])) !== null, 'status cannot be changed directly');
ok(/ZIP/.test(await err(`select dossier_transition($1,'submitted')`, [DID]) || ''), 'submit needs a ZIP');

// fichiers : chemins full/ et club/ obligatoires
ok((await err(`insert into storage.objects (bucket_id,name) values ('dossiers',$1)`, [DID + '/x.zip'])) !== null, 'storage path must be full/ or club/');
ok((await err(`insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes) values ($1,'zip',$2,'x',$3,1)`, [DID, DID + '/club/x.zip', h('a')])) !== null, 'file kind must match its folder');
ok((await err(`insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes) values ($1,'club',$2,'x',$3,1)`, [DID, DID + '/club/x.zip', h('a')])) !== null, 'signing sheet must name its source');
ok((await err(`insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes) values ($1,'zip',$2,'x',$3,1)`, [DID, 'not-a-uuid/full/x.zip', h('a')])) !== null, 'malformed dossier id in path refused');
ok((await err(`insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes) values ($1,'zip',$2,'x',$3,1)`, [DID, DID + '/other/x.zip', h('a')])) !== null, 'unknown folder in path refused');
ok((await err(`insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes) values ($1,'zip',$2,'x',$3,1)`, [DID, DID + '/full/x.zip', 'nothex'])) !== null, 'invalid fingerprint refused');

await upFull(DID, h('a'), FULL.filter(f => !/ID_document|Letter/.test(f)));
let m = await err(`select dossier_transition($1,'submitted')`, [DID]) || '';
ok(/Passport \/ ID scan/.test(m) && /Letter to the host family/.test(m) && /Signing sheet/.test(m), 'submit lists missing documents: ' + m);
await upFull(DID, h('b'));
m = await err(`select dossier_transition($1,'submitted')`, [DID]) || '';
ok(/Signing sheet/.test(m) && !/Passport/.test(m), 'complete file still needs its signing sheet: ' + m);
await upClub(DID, h('c'), h('a'));
ok(/Signing sheet/.test(await err(`select dossier_transition($1,'submitted')`, [DID]) || ''), 'signing sheet of an older version is refused');
await upClub(DID, h('d'), h('b'));
ok(/only needed for a candidate under 18/.test(await err(`select dossier_transition($1,'parent_review')`, [DID]) || ''), 'adult does not go through the parent');
ok((await q(`select dossier_transition($1,'submitted') s`, [DID]))[0].s === 'submitted', 'adult candidate submits');

// président : sa demande de signature et la fiche actuelle, rien d'autre
await as('pres@x.be');
const reqs = await q(`select * from club_requests()`);
ok(reqs.length === 1 && reqs[0].waiting === true && reqs[0].sheet_sha256 === h('d'), 'president gets one request, with the current signing sheet');
ok(Object.keys(reqs[0]).sort().join() === 'candidate_name,club,district,id,season,sheet_path,sheet_sha256,signed_at,waiting', 'the request holds nothing else: ' + Object.keys(reqs[0]).join());
for (const tb of ['dossiers', 'dossier_files', 'signatures', 'comments', 'events', 'club_inks', 'staff', 'purge_log'])
  ok((await q(`select * from ${tb}`)).length === 0, 'president reads nothing in table ' + tb);
const po = await q(`select name from storage.objects`);
ok(po.length === 1 && po[0].name === reqs[0].sheet_path, 'president can open only the current signing sheet in storage');
ok((await err(`insert into storage.objects (bucket_id,name) values ('dossiers',$1)`, [DID + '/full/p.zip'])) !== null, 'president cannot upload');
ok((await err(`select dossier_log($1,'download')`, [DID])) !== null && (await err(`insert into comments (dossier_id, body) values ($1,'x')`, [DID])) !== null, 'president cannot write in the history or the comments directly');
ok(/latest signing sheet/.test(await err(`select dossier_transition($1,'club_signed',null,$2,$3)`, [DID, h('b'), INK]) || ''), 'president signs the signing sheet, not the full file');
ok(/latest signing sheet/.test(await err(`select dossier_transition($1,'club_signed',null,$2,$3)`, [DID, h('c'), INK]) || ''), 'an older signing sheet cannot be signed');
for (const [bad, why] of [[null, 'no drawing'], ['data:image/png;base64,iVBORw0KGgo', 'an empty drawing'], ['data:image/svg+xml;base64,' + 'A'.repeat(200), 'another image type'],
  ['data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(200) + '"><script>', 'text after the image'], ['data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(400000), 'an oversized drawing']])
  ok(/Draw your signature/.test(await err(`select dossier_transition($1,'club_signed',null,$2,$3)`, [DID, h('d'), bad]) || ''), 'signature refused: ' + why);
ok((await q(`select dossier_transition($1,'club_signed',null,$2,$3) s`, [DID, h('d'), INK]))[0].s === 'club_signed', 'president signs the current signing sheet');
{
  const after = (await q(`select * from club_requests()`))[0];
  ok(after.waiting === false && after.signed_at, 'after signing: the request is closed, with its date');
  ok((await err(`select dossier_transition($1,'draft','x')`, [DID])) !== null, 'after signing: the president can no longer change the file');
  ok((await err(`insert into club_inks (signature_id,dossier_id,doc_sha256,png) values (gen_random_uuid(),$1,$2,$3)`, [DID, h('d'), INK])) !== null, 'nobody writes a drawn signature directly');
  const inks = async (e, aal) => { await as(e, aal); return (await q(`select png from club_inks where dossier_id=$1`, [DID])).length; };
  ok(await inks('cand@x.be') === 0 && await inks('coorda@x.be', 'aal1') === 0 && await inks('coordb@x.be', 'aal2') === 0 && await inks('admin@x.be', 'aal2') === 0 && await inks('pres@x.be') === 0,
    'drawn signature hidden from the candidate, the president account, other districts, the administrator, and without two-step verification');
  ok(await inks('coorda@x.be', 'aal2') === 1 && await inks('nat@x.be', 'aal2') === 1, 'drawn signature readable by the district and the national team');
}

// double authentification
await as('coorda@x.be', 'aal1');
ok((await q(`select id from dossiers`)).length === 0, 'coordinator without MFA sees nothing');
ok((await err(`select dossier_transition($1,'district_validated',null,$2)`, [DID, h('b')])) !== null, 'coordinator without MFA cannot validate');
ok((await q(`select * from my_roles()`)).length === 1, 'my_roles() still tells the UI to ask for MFA');
await asStaff('coorda@x.be');
ok((await q(`select kind from dossier_files where dossier_id=$1`, [DID])).length === 4, 'coordinator with MFA sees the full file');
ok((await q(`select dossier_transition($1,'district_validated',null,$2) s`, [DID, h('b')]))[0].s === 'district_validated', 'coordinator with MFA validates the full file');
await asStaff('coordb@x.be');
ok((await q(`select id from dossiers`)).length === 0, 'other district sees nothing');
await asStaff('nat@x.be');
await q(`select dossier_transition($1,'national_validated',null,$2)`, [DID, h('b')]);
await q(`select dossier_transition($1,'sent_host')`, [DID]);
await q(`select dossier_transition($1,'accepted')`, [DID]);
ok((await q(`select signer_role from signatures where dossier_id=$1 order by signed_at`, [DID])).map(r => r.signer_role).join() === 'president,district,national', 'signature chain recorded');
// preuves d'identité relevées par la base : niveau d'authentification, méthodes de connexion, session, texte approuvé
{
  const sg = await q(`select signer_role, signer_email, aal, auth_methods, session_id, statement, doc_sha256 from signatures where dossier_id=$1 order by signed_at`, [DID]);
  const pres = sg[0], dist = sg[1];
  ok(pres.aal === 'aal1' && pres.auth_methods.some(m => m.method === 'otp') && /^sess-/.test(pres.session_id || ''), 'president signature: e-mail sign-in and session recorded');
  ok(dist.aal === 'aal2' && dist.auth_methods.some(m => m.method === 'totp'), 'coordinator signature: two-step verification recorded');
  ok(pres.statement.includes('pres@x.be') && pres.statement.includes('Jane Doe') && pres.statement.includes('signing sheet') && pres.statement.includes(pres.doc_sha256)
    && dist.statement.includes('full file') && dist.statement.includes(dist.doc_sha256), 'each signature stores the exact statement approved: ' + pres.statement);
}
ok((await q(`select count(*)::int n from events where dossier_id=$1 and action='status'`, [DID]))[0].n === 6, 'every step in the audit log');
await as('admin@x.be', 'aal1');
ok((await err(`insert into staff (email,role,district) values ('x@x.be','district','C')`)) !== null, 'admin without MFA cannot change the team');
await asStaff('admin@x.be');
await q(`insert into staff (email,role,district) values ('coordc@x.be','district','C')`);
ok((await q(`select * from staff`)).length === 5, 'admin with MFA manages the team');
ok((await q(`select id from dossiers`)).length === 0, 'admin does not see application content');
await as(null);
ok((await err(`select id from dossiers`)) !== null || (await q(`select id from dossiers`)).length === 0, 'anonymous sees nothing');

// ================= candidat mineur : approbation parentale =================
await as('kid@x.be');
const [k] = await q(`insert into dossiers (season,candidate_name,candidate_birth_date,president_email,district,consent_at,consent_version)
  values ('2026-2027','Kid Roe',$1,'pres@x.be','B',now(),'v2') returning id`, [minorBirth]);
const KID = k.id;
await upFull(KID, h('1')); await upClub(KID, h('2'), h('1'));
ok(/under 18/.test(await err(`select dossier_transition($1,'submitted')`, [KID]) || ''), 'minor cannot skip the parent');
ok(/parent or guardian e-mail is required/.test(await err(`select dossier_transition($1,'parent_review')`, [KID]) || ''), 'minor needs a parent e-mail');
await q(`update dossiers set parent_email='mum@x.be' where id=$1`, [KID]);
await q(`select dossier_transition($1,'parent_review')`, [KID]);
await as('pres@x.be');
ok(!(await q(`select id from club_requests()`)).some(r => r.id === KID) && !(await q(`select id from storage.objects where name like $1`, [KID + '/%'])).length, 'president does not see a file awaiting the parent');
await as('mum@x.be');
ok((await q(`select kind from dossier_files where dossier_id=$1`, [KID])).length === 2, 'parent sees the full file');
ok(/comment is required/.test(await err(`select dossier_transition($1,'draft')`, [KID]) || ''), 'parent must explain a send-back');
await q(`select dossier_transition($1,'draft','Please fix the phone number')`, [KID]);
await as('kid@x.be');
ok((await q(`select status from dossiers where id=$1`, [KID]))[0].status === 'draft', 'parent sent the file back');
await upFull(KID, h('3')); await upClub(KID, h('4'), h('3'));
await q(`select dossier_transition($1,'parent_review')`, [KID]);
await as('mum@x.be');
ok(/latest ZIP/.test(await err(`select dossier_transition($1,'submitted',null,$2)`, [KID, h('1')]) || ''), 'parent must approve the current version');
await q(`select dossier_transition($1,'submitted',null,$2)`, [KID, h('3')]);
ok((await q(`select signer_role,doc_sha256 from signatures where dossier_id=$1`, [KID]))[0].signer_role === 'parent', 'parent approval recorded as a signature');
await as('pres@x.be');
ok((await q(`select id from club_requests()`)).some(r => r.id === KID), 'president sees it after parental approval');

// refus → 90 jours ; purge
await asStaff('nat@x.be');
await as('pres@x.be'); await q(`select dossier_transition($1,'club_signed',null,$2,$3)`, [KID, h('4'), INK]);
await asStaff('coordb@x.be'); await q(`select dossier_transition($1,'district_validated',null,$2)`, [KID, h('3')]);
await asStaff('nat@x.be');
await q(`select dossier_transition($1,'national_validated',null,$2)`, [KID, h('3')]);
await q(`select dossier_transition($1,'sent_host')`, [KID]);
await q(`select dossier_transition($1,'refused','No place left')`, [KID]);
const days = Math.round(((await q(`select purge_after from dossiers where id=$1`, [KID]))[0].purge_after - new Date(new Date().toDateString())) / 864e5);
ok(days >= 89 && days <= 91, 'refused → purge in 90 days (' + days + ')');
await root(); await db.query(`update dossiers set purge_after=current_date-1 where id=$1`, [DID]);
await asStaff('coorda@x.be'); ok((await err(`select dossier_purge($1)`, [DID])) !== null, 'coordinator cannot purge');
await as('nat@x.be', 'aal1'); ok((await q(`select * from purge_candidates()`)).length === 0, 'national without MFA cannot purge');
await asStaff('nat@x.be');
const pc = await q(`select * from purge_candidates()`);
ok(pc.length === 1 && pc[0].paths.length === 4, 'expired file listed with its full and club copies');
await q(`delete from storage.objects where name like $1`, [DID + '/%']);
await q(`select dossier_purge($1)`, [DID]);
await root();
ok((await q(`select count(*)::int n from dossiers where id=$1`, [DID]))[0].n === 0, 'purged');
ok((await q(`select count(*)::int n from purge_log where dossier_id=$1`, [DID]))[0].n === 1, 'purge traced without personal data');

// ================= passeport en renouvellement : le scan suit plus tard =================
await as('late@x.be');
const [L] = await q(`insert into dossiers (season,candidate_name,candidate_birth_date,president_email,district,consent_at,consent_version)
  values ('2026-2027','Late Passport',$1,'pres@x.be','A',now(),'v2') returning id`, [adultBirth]);
const LATE = FULL.map(f => f.startsWith('ID_document') ? 'ID_document_TO_FOLLOW_2027_112A_Late_Passport.txt' : f);
await upFull(L.id, h('5'), LATE); await upClub(L.id, h('6'), h('5'));
await root(); ok((await q(`select id_pending($1) p`, [L.id]))[0].p === true, 'note "to follow" detected'); await as('late@x.be');
await q(`select dossier_transition($1,'submitted')`, [L.id]);
ok((await q(`select status from dossiers where id=$1`, [L.id]))[0].status === 'submitted', 'file can be sent with the passport to follow');
await as('pres@x.be'); await q(`select dossier_transition($1,'club_signed',null,$2,$3)`, [L.id, h('6'), INK]);
await asStaff('coorda@x.be'); await q(`select dossier_transition($1,'district_validated',null,$2)`, [L.id, h('5')]);
await asStaff('nat@x.be'); await q(`select dossier_transition($1,'national_validated',null,$2)`, [L.id, h('5')]);
ok(/passport scan is still to follow/.test(await err(`select dossier_transition($1,'sent_host')`, [L.id]) || ''), 'cannot go to the host country without the scan');
await as('pres@x.be');
ok((await err(`insert into storage.objects (bucket_id,name) values ('dossiers',$1)`, [L.id + '/id/x.pdf'])) !== null, 'president cannot upload the scan');
await as('late@x.be');
ok((await err(`insert into storage.objects (bucket_id,name) values ('dossiers',$1)`, [L.id + '/full/x.zip'])) !== null, 'candidate cannot replace the file after sending');
await q(`insert into storage.objects (bucket_id,name) values ('dossiers',$1)`, [L.id + '/id/passport.pdf']);
await q(`insert into dossier_files (dossier_id,kind,path,file_name,sha256,size_bytes,contents) values ($1,'id',$2,'ID_document_passport.pdf',$3,9,'{ID_document_passport.pdf}')`, [L.id, L.id + '/id/passport.pdf', h('7')]);
await root(); ok((await q(`select id_pending($1) p`, [L.id]))[0].p === false, 'scan received later: no longer pending'); await as('late@x.be');
await as('pres@x.be');
ok((await q(`select kind from dossier_files where dossier_id=$1`, [L.id])).length === 0, 'president never sees the passport scan');
ok((await q(`select name from storage.objects where name like $1`, [L.id + '/id/%'])).length === 0, 'president cannot read the scan in storage');
await asStaff('nat@x.be');
ok((await q(`select kind from dossier_files where dossier_id=$1 and kind='id'`, [L.id])).length === 1, 'national sees the scan');
await q(`select dossier_transition($1,'sent_host')`, [L.id]);
ok((await q(`select status from dossiers where id=$1`, [L.id]))[0].status === 'sent_host', 'sent to the host country once the scan is there');
await as('late@x.be');
ok((await err(`insert into storage.objects (bucket_id,name) values ('dossiers',$1)`, [L.id + '/id/again.pdf'])) !== null, 'no more upload once sent to the host country');

// le président renvoie la demande : son message arrive au candidat, et il n'y a plus accès
await as('back@x.be');
const [B] = await q(`insert into dossiers (season,candidate_name,candidate_birth_date,president_email,district,consent_at,consent_version)
  values ('2026-2027','Back Test',$1,'pres2@x.be','A',now(),'v3') returning id`, [adultBirth]);
await upFull(B.id, h('a')); await upClub(B.id, h('b'), h('a')); await q(`select dossier_transition($1,'submitted')`, [B.id]);
await as('pres2@x.be');
ok((await q(`select id from club_requests()`)).map(r => r.id).join() === B.id, 'each president gets only the requests addressed to them');
ok(/comment is required/.test(await err(`select dossier_transition($1,'draft')`, [B.id]) || ''), 'the president must explain a send-back');
await q(`select dossier_transition($1,'draft','Wrong club name')`, [B.id]);
ok((await q(`select id from club_requests()`)).length === 0 && (await q(`select id from storage.objects`)).length === 0, 'sent back: the president no longer opens the signing sheet');
await as('back@x.be');
ok((await q(`select body from comments where dossier_id=$1`, [B.id]))[0].body === 'Wrong club name' && (await q(`select id from signatures where dossier_id=$1`, [B.id])).length === 0, 'the candidate reads the reason; nothing was signed');

// brouillon jamais envoyé : le candidat peut le supprimer
await as('cand3@x.be');
const [d3] = await q(`insert into dossiers (season,candidate_name,candidate_birth_date,district,consent_at,consent_version) values ('2026-2027','Ann Lee',$1,'C',now(),'v2') returning id`, [adultBirth]);
await q(`delete from dossiers where id=$1`, [d3.id]);
ok((await q(`select id from dossiers where id=$1`, [d3.id])).length === 0, 'candidate can withdraw an unsent draft');

// ================= une version signée ne s'efface plus =================
await as('sig@x.be');
const [S] = await q(`insert into dossiers (season,candidate_name,candidate_birth_date,president_email,district,consent_at,consent_version)
  values ('2026-2027','Sig Test',$1,'pres@x.be','A',now(),'v2') returning id`, [adultBirth]);
await upFull(S.id, h('8')); await upClub(S.id, h('9'), h('8'));
const counts = async () => { await root(); const r = (await q(`select (select count(*)::int from storage.objects where name like $1) o, (select count(*)::int from dossier_files where dossier_id=$2) f`, [S.id + '/%', S.id]))[0]; return r.o + '/' + r.f; };
// brouillon jamais envoyé et non signé : le candidat peut encore retirer un dépôt
await as('sig@x.be');
await upFull(S.id, h('e'));
const wrong = (await q(`select path from dossier_files where dossier_id=$1 and sha256=$2`, [S.id, h('e')]))[0].path;
await q(`delete from storage.objects where name=$1`, [wrong]); await q(`delete from dossier_files where path=$1`, [wrong]);
ok(await counts() === '2/2', 'unsent, unsigned draft: the candidate can remove a wrong upload');
await as('sig@x.be'); await q(`select dossier_transition($1,'submitted')`, [S.id]);
// dernière connexion vieille de plus de 24 h : il faut se reconnecter avant de signer
await setSession(db, 'pres@x.be', 'aal1', false, 25 * 3600);
ok(/sign in again/.test(await err(`select dossier_transition($1,'club_signed',null,$2,$3)`, [S.id, h('9'), INK]) || ''), 'signing from a sign-in older than 24 hours is refused');
await as('pres@x.be'); await q(`select dossier_transition($1,'club_signed',null,$2,$3)`, [S.id, h('9'), INK]);
// au district : ni le coordinateur ni le candidat ne peuvent effacer la version signée
await asStaff('coorda@x.be');
await q(`delete from storage.objects where name like $1`, [S.id + '/%']); await q(`delete from dossier_files where dossier_id=$1`, [S.id]);
await as('sig@x.be');
await q(`delete from storage.objects where name like $1`, [S.id + '/%']); await q(`delete from dossier_files where dossier_id=$1`, [S.id]);
ok(await counts() === '2/2', 'signed version: coordinator and candidate cannot delete it (storage and record)');
// renvoyé au candidat après la signature du président : la version signée reste, une nouvelle version s'ajoute
await asStaff('coorda@x.be'); await q(`select dossier_transition($1,'draft','Fix the camp choice')`, [S.id]);
await as('sig@x.be');
await q(`delete from storage.objects where name like $1`, [S.id + '/%']); await q(`delete from dossier_files where dossier_id=$1`, [S.id]);
ok(await counts() === '2/2', 'sent back after a signature: the signed version cannot be deleted');
await as('sig@x.be'); await upFull(S.id, h('f'));
ok(await counts() === '3/3', 'sent back after a signature: a corrected version can be added');
await as('sig@x.be');
ok((await err(`delete from dossiers where id=$1`, [S.id])) !== null || (await counts()) === '3/3', 'a file sent once cannot be withdrawn');

process.exit(t.done() ? 1 : 0);
