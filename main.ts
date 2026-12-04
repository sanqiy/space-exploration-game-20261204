// main.ts — the hand-in program for Starlight Cartographer.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with buildDossier from the kit's
// vendor/makefun-game.ts. Node 22 standard library only; no install, no
// network, no build step. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output; inside it, /output is used when the variable is absent.
// The program is deterministic: two runs write byte-identical output.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is the directory holding this file.
const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));

// Where the entry goes: the grader's /output, or MAKEFUN_OUTPUT_DIR outside it.
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The gate's caps, exactly as the bounty states them.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

/** Copy one directory tree, files only, in sorted order. */
function copyTree(sourceDir: string, targetDir: string): number {
  let copied = 0;
  const walk = (from: string, to: string): void => {
    mkdirSync(to, { recursive: true });
    // The grader copies this program read-only, so cpSync would hand the
    // copies the sources' 0444 mode; normalize to world-readable modes.
    chmodSync(to, 0o755);
    for (const entry of readdirSync(from, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    )) {
      const fromPath = join(from, entry.name);
      const toPath = join(to, entry.name);
      if (entry.isDirectory()) {
        walk(fromPath, toPath);
      } else if (entry.isFile()) {
        cpSync(fromPath, toPath);
        chmodSync(toPath, 0o644);
        copied++;
      }
    }
  };
  walk(sourceDir, targetDir);
  return copied;
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/: no such directory in this repository');
  if (!existsSync(shotsDir)) throw new Error('screenshots/: no such directory in this repository');

  // Start from a clean output directory so a stale file can never leak in.
  // Clear only the entries inside it: the directory itself is the grader's
  // mount point (/output, root-owned, mode 0777) and must never be removed,
  // recreated or chmodded — this program runs as uid 65534, who cannot.
  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
  } else {
    for (const entry of readdirSync(OUTPUT_DIR)) {
      rmSync(join(OUTPUT_DIR, entry.name), { recursive: true, force: true });
    }
  }

  const gameFiles = copyTree(gameDir, join(OUTPUT_DIR, 'game'));
  const shotFiles = copyTree(shotsDir, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  chmodSync(join(OUTPUT_DIR, 'dossier.json'), 0o644);

  const dossierBytes = statSync(join(OUTPUT_DIR, 'dossier.json')).size;
  console.log(`Starlight Cartographer handed in to ${OUTPUT_DIR}`);
  console.log(`  game files: ${gameFiles}`);
  console.log(`  screenshots: ${shotFiles}`);
  console.log(`  dossier.json: ${dossierBytes} bytes`);
}

main();
