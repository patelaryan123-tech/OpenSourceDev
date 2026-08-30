/**
 * DevKit Package Manager Detector
 * Detects the package manager in use based on lockfile presence.
 */

import path from 'path';
import { fileExists } from './filesystem.js';

const LOCKFILES = [
  { file: 'bun.lockb', manager: 'bun', install: 'bun install', run: 'bun run' },
  { file: 'pnpm-lock.yaml', manager: 'pnpm', install: 'pnpm install', run: 'pnpm run' },
  { file: 'yarn.lock', manager: 'yarn', install: 'yarn', run: 'yarn' },
  { file: 'package-lock.json', manager: 'npm', install: 'npm install', run: 'npm run' },
];

/**
 * Detect the package manager used in the given directory.
 * Falls back to npm if none detected.
 *
 * @param {string} cwd - Directory to check (defaults to process.cwd())
 * @returns {Promise<{manager: string, install: string, run: string}>}
 */
export async function detectPackageManager(cwd = process.cwd()) {
  for (const entry of LOCKFILES) {
    const lockfilePath = path.join(cwd, entry.file);
    if (await fileExists(lockfilePath)) {
      return {
        manager: entry.manager,
        install: entry.install,
        run: entry.run,
        lockfile: entry.file,
      };
    }
  }

  // Default fallback
  return {
    manager: 'npm',
    install: 'npm install',
    run: 'npm run',
    lockfile: null,
  };
}
