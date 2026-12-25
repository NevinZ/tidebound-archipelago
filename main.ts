// Tidebound Archipelago — make.fun entry point (Node 22, standard library
// only). The game is the game/ folder beside this file: a fully offline
// open-world sailing adventure (six islands, five lighthouses, star shells,
// a storm ring, a day/night cycle) in plain static files with no library
// and no network request. This program hands it in: it copies game/ and
// screenshots/ to the output directory and writes dossier.json there with
// the vendored make.fun library, so the judge reads the same chart the
// player sails.
//
// Play locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Resolve the repository root from this file's own location first, then
// fall back to the working directory and the grader's /bot mount. Never
// trust process.cwd() alone: the grader may launch us from anywhere, and
// the repository may be a read-only copy.
function findRepoRoot(): string {
  const besideThisFile = fileURLToPath(new URL('.', import.meta.url));
  const candidates = [besideThisFile, process.cwd(), '/bot'];
  for (const candidate of candidates) {
    const root = resolve(candidate);
    if (
      existsSync(join(root, 'game', 'index.html')) &&
      existsSync(join(root, 'vendor', 'makefun-game.ts'))
    ) {
      return root;
    }
  }
  return resolve(besideThisFile);
}

const here = findRepoRoot();
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most four screenshots of at
// most 256 KiB each, and generous bounds on the game tree itself.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  console.log(
    `Tidebound Archipelago: dossier.json written (${Buffer.byteLength(dossier)} bytes, ` +
    `${shots.length} screenshots: ${shots.sort().join(', ')})`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // Name the likely culprits with their measured sizes so a local run is
  // enough to fix the entry before submitting.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  const shotsDir = join(out, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      if (name.startsWith('.')) continue;
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) {
        console.error(`  screenshots/${name} is ${bytes} bytes (max 262144)`);
      }
    }
  }
  process.exitCode = 1;
}
