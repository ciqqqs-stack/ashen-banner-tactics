// Ashen Banner hand-in program (Node 22, no dependencies).
// Copies the playable tactics game and its screenshots into the output
// directory, then asks the vendored make.fun library to summarise them
// into dossier.json for the judge. Locally, point MAKEFUN_OUTPUT_DIR at
// a scratch folder:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(folderName: string): void {
  const from = join(repoRoot, folderName);
  const to = join(destination, folderName);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(destination, { recursive: true });
copyTree('game');
copyTree('screenshots');

const dossierBytes = buildDossier(destination, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(destination, 'dossier.json'), dossierBytes);
console.log(`Ashen Banner: dossier.json written (${dossierBytes.length} bytes)`);
