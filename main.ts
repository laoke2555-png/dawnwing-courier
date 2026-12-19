// Dawnwing Courier entrypoint.
//
// The playable game lives in game/ as static files: open game/index.html in
// desktop Chrome, or run `node serve.ts` for a local server. This program is
// the hand-in step for the bounty grader. It mirrors the game and its
// screenshots into the output folder, then asks the vendored dossier builder
// to summarise them into dossier.json for the judge.
//
// Locally, point MAKEFUN_OUTPUT_DIR at a scratch folder to preview exactly
// what the grader receives, for example:
//   MAKEFUN_OUTPUT_DIR=/tmp/dawn-out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(destination, { recursive: true });
cpSync(join(repoRoot, 'game'), join(destination, 'game'), { recursive: true });

const shotsSource = join(repoRoot, 'screenshots');
mkdirSync(join(destination, 'screenshots'), { recursive: true });
if (existsSync(shotsSource)) {
  cpSync(shotsSource, join(destination, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierText = buildDossier(destination, caps);
  writeFileSync(join(destination, 'dossier.json'), dossierText);
  console.log(`Dawnwing Courier packed: dossier.json is ${dossierText.length} bytes in ${destination}`);
} catch (problem) {
  if (problem instanceof DossierError) {
    console.error(`Dossier builder refused the entry: ${problem.message}`);
    process.exitCode = 1;
  } else {
    throw problem;
  }
}
