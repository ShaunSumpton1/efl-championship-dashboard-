import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.join(root, 'dist');
const worker = path.join(root, 'worker-dist', 'worker.js');
const out = path.join(root, 'site-dist');

if (!existsSync(dist)) throw new Error('Run npm run build before building the site.');
if (!existsSync(worker)) throw new Error('Run npm run build:worker before building the site.');

rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, 'assets'), { recursive: true });
cpSync(dist, path.join(out, 'assets'), { recursive: true });
cpSync(worker, path.join(out, 'worker.js'));

const manifest = {
  entrypoint: 'worker.js',
  compatibilityDate: '2026-10-01',
  compatibilityFlags: [],
  modules: [{ name: 'worker.js', type: 'esm', path: 'worker.js' }],
  assetsDirectory: 'assets',
  spa: true
};
writeFileSync(path.join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Built Sites deployment in ${out}`);
