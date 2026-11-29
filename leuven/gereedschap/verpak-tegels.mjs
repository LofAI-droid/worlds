// Maakt van tegels/ een versie met één .json per tegel (glb als base64 erin), voor hosts die
// geen .glb serveren:  node verpak-tegels.mjs <uitmap>
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const IN = join(dirname(fileURLToPath(import.meta.url)), '..', 'tegels');
const UIT = process.argv[2];
if (!UIT) throw new Error('gebruik: node verpak-tegels.mjs <uitmap>');
mkdirSync(UIT, { recursive: true });
const index = JSON.parse(readFileSync(join(IN, 'index.json'), 'utf8'));
let totaal = 0;
for (const t of index.tegels) {
  const data = JSON.parse(readFileSync(join(IN, t.naam + '.json'), 'utf8'));
  data.glb = readFileSync(join(IN, t.naam + '.glb')).toString('base64');
  const s = JSON.stringify(data);
  writeFileSync(join(UIT, t.naam + '.json'), s);
  totaal += s.length;
}
index.verpakt = true;
writeFileSync(join(UIT, 'index.json'), JSON.stringify(index));
console.log(`${index.tegels.length} tegels verpakt, ${(totaal / 1048576).toFixed(2)} MB`);
