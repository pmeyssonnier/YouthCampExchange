// Lance les fichiers de tests, plusieurs à la fois ; code de sortie non nul si l'un échoue.
//   npm test                     tous les tests (autant à la fois que de processeurs, 4 au plus)
//   npm test -- form version     seulement les fichiers dont le nom contient « form » ou « version »
//   npm test -- --jobs=1         un seul à la fois (recherche d'une panne)
import { spawn, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import fs from 'fs';
import os from 'os';

const here = fileURLToPath(new URL('.', import.meta.url));
const args = process.argv.slice(2), only = args.filter(a => !a.startsWith('--'));
const bad = args.find(a => a.startsWith('--') && !/^--jobs=[1-9]\d*$/.test(a));
if (bad) { console.error('unknown option ' + bad + ' (expected --jobs=N)'); process.exit(2); }
const opt = args.find(a => a.startsWith('--jobs='));
const jobs = opt ? +opt.slice(7) : Math.min(4, os.availableParallelism());
const TIMEOUT = 600000;

const files = fs.readdirSync(here).filter(f => f.endsWith('.test.mjs') && (!only.length || only.some(o => f.includes(o)))).sort();
if (!files.length) { console.error('no test file matches ' + only.join(', ')); process.exit(2); }

// chaque fichier ouvre son propre serveur : deux fichiers ne peuvent pas partager un port
const ports = {};
for (const f of fs.readdirSync(here).filter(f => f.endsWith('.test.mjs'))) {
  const src = fs.readFileSync(here + f, 'utf8');
  for (const p of new Set([...src.matchAll(/(?:serve\(|listen\(|PORT\s*=\s*)(\d{4,5})/g)].map(m => m[1]))) {
    if (ports[p]) { console.error('port ' + p + ' is used by ' + ports[p] + ' and ' + f + ': give each test file its own'); process.exit(2); }
    ports[p] = f;
  }
}

const fx = spawnSync('python3', ['make_fixtures.py'], { cwd: here, stdio: 'inherit' });
if (fx.status !== 0) process.exit(fx.status || 1);

// les plus longs d'abord, pour ne pas en attendre un seul à la fin
const SLOW = ['atomic_commits', 'vault_ui', 'p0_misc', 'form_draft_safety', 'admin_access', 'smoke'];
const rank = f => { const i = SLOW.indexOf(f.replace('.test.mjs', '')); return i < 0 ? SLOW.length : i; };
const queue = [...files].sort((a, b) => rank(a) - rank(b));

const failed = [], start = Date.now(), secs = t => ((Date.now() - t) / 1000).toFixed(0) + ' s';
// la sortie de chaque fichier est affichée d'un bloc, à la fin de celui-ci
function run(f) {
  return new Promise(resolve => {
    const t = Date.now(), out = [];
    const c = spawn(process.execPath, [f], { cwd: here, stdio: ['ignore', 'pipe', 'pipe'], timeout: TIMEOUT });
    c.stdout.on('data', d => out.push(d)); c.stderr.on('data', d => out.push(d));
    const end = (code, sig) => {
      const ok = code === 0;
      if (!ok) failed.push(f);
      process.stdout.write('\n' + (ok ? '✔ ' : '✖ ') + f + ' (' + secs(t) + ')' + (sig ? ' stopped: ' + sig : '') + '\n' + Buffer.concat(out));
      resolve();
    };
    c.on('error', e => { out.push(Buffer.from(e.message + '\n')); });
    c.on('close', end);
  });
}
await Promise.all(Array.from({ length: Math.min(jobs, files.length) }, async () => { while (queue.length) await run(queue.shift()); }));
console.log('\n' + (failed.length ? '✖ failed: ' + failed.sort().join(', ') : '✔ all ' + files.length + ' test files passed') + ' in ' + secs(start) + ' (' + jobs + ' at a time)');
process.exitCode = failed.length ? 1 : 0;
