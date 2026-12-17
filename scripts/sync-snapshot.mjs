import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../src/data/championship.json', import.meta.url));
const target = fileURLToPath(new URL('../server/snapshot-data.mjs', import.meta.url));

const snapshot = JSON.parse(readFileSync(source, 'utf8'));
const header = [
  '// Generated from src/data/championship.json by scripts/sync-snapshot.mjs.',
  '// Do not edit by hand.',
  ''
].join('\n');

writeFileSync(target, `${header}export const SNAPSHOT = ${JSON.stringify(snapshot)};\n`);
console.log(`Wrote ${target}`);
