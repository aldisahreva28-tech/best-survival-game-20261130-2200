// Ember Isle — make.fun entry program (Node 22, standard library only).
//
// The game is plain static files in game/ (game/index.html opens in a desktop
// browser and plays offline) and the screenshots are in screenshots/. This
// program hands the entry in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json with buildDossier from
// the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output. The program
// must write identical bytes on every run, so it copies in a fixed order and
// never stamps a time or a random value into anything it writes.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (competition.yaml / gate.json): only text_max_bytes
// shapes the dossier's bytes; the other caps refuse an entry the scorer
// would refuse, so main.ts checks them up front and fails loudly instead of
// handing in something the gate would reject.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function countGameEntries(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += 1;
    if (entry.isDirectory()) total += countGameEntries(join(dir, entry.name));
  }
  return total;
}

function gameTotalBytes(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) total += gameTotalBytes(path);
    else if (entry.isFile()) total += statSync(path).size;
  }
  return total;
}

function checkInputs(): void {
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
  if (statSync(join(gameDir, 'index.html')).size > 1048576) fail('game/index.html is over the 1 MiB cap');
  if (countGameEntries(gameDir) > 993) fail('game/ holds more than 993 files and directories');
  if (gameTotalBytes(gameDir) > 50331648) fail('game/ holds more than 48 MiB of files');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing');
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) fail(`screenshots/ holds ${shots.length} images, need 3 or 4`);
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > 262144) fail(`screenshots/${name} is ${size} bytes, over the 256 KiB cap`);
  }
}

checkInputs();

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused the entry: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

console.log(
  `main.ts: wrote ${outDir}/game (${countGameEntries(join(outDir, 'game'))} entries, ${gameTotalBytes(join(outDir, 'game'))} bytes), ` +
  `${readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).length} screenshots and ${outDir}/dossier.json`,
);
