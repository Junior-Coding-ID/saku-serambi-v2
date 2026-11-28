// Saku Serambi — entrypoint. Hands the site in: copies app/ and screenshots/
// from beside this file to /output and writes /output/dossier.json with the
// vendored make.fun library. Node standard library only; no network, no
// arguments, no environment secrets. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (see the kit's RULES.txt): only text_max_bytes shapes
// the bytes; the other caps refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB, more than 993 files and directories
// in app/, or more than 16 MiB of app files.
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Saku Serambi dossier written: ${dossier.length} bytes to ${join(out, 'dossier.json')}`);
