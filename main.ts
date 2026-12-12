// main.ts — DUALITY hand-in program for the make.fun maze bounty.
// Copies game/ and screenshots/ from this repository into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and
// writes dossier.json with the kit's buildDossier, byte for byte the
// dossier the gate rebuilds from the same files.

import { chmodSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader mounts /output and runs this program twice against a
// read-only repository: never remove the output directory itself, only
// its contents, and make the copied trees writable after copying —
// cpSync preserves the repository's read-only modes.
function makeWritableTree(path: string): void {
  try {
    chmodSync(path, 0o755);
  } catch {
    return;
  }
  let entries;
  try {
    entries = readdirSync(path, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) makeWritableTree(join(path, entry.name));
  }
}

function clearOutputContents(): void {
  for (const entry of readdirSync(out)) {
    const path = join(out, entry);
    makeWritableTree(path);
    rmSync(path, { recursive: true, force: true });
  }
}

function handIn(): void {
  mkdirSync(out, { recursive: true });
  clearOutputContents();
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  chmodSync(join(out, 'game'), 0o755);
  chmodSync(join(out, 'screenshots'), 0o755);
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier error: ${err.message}`);
  } else {
    console.error(err instanceof Error ? err.message : String(err));
  }
  process.exitCode = 1;
}
