/**
 * DevKit Clean Command
 * Safely identifies and optionally removes temporary/junk files.
 * NEVER deletes without user confirmation.
 */

import path from 'path';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { listFilesRecursive, fileExists, deleteFile, normalizePath } from '../utils/filesystem.js';
import { section, divider, log, success, warn } from '../utils/logger.js';

// Patterns of files considered safe to remove
const CLEANUP_PATTERNS = [
  { pattern: /\.DS_Store$/,           category: 'OS file',      safe: true },
  { pattern: /Thumbs\.db$/i,          category: 'OS file',      safe: true },
  { pattern: /desktop\.ini$/i,        category: 'OS file',      safe: true },
  { pattern: /\.log$/,                category: 'Log file',     safe: true },
  { pattern: /npm-debug\.log/,        category: 'npm log',      safe: true },
  { pattern: /yarn-debug\.log/,       category: 'yarn log',     safe: true },
  { pattern: /yarn-error\.log/,       category: 'yarn log',     safe: true },
  { pattern: /\.tmp$/i,               category: 'Temp file',    safe: true },
  { pattern: /\.temp$/i,              category: 'Temp file',    safe: true },
  { pattern: /~$/,                    category: 'Backup file',  safe: true },
  { pattern: /\.bak$/i,              category: 'Backup file',  safe: true },
  { pattern: /\.orig$/i,             category: 'Merge file',   safe: true },
  { pattern: /debug\.log$/i,         category: 'Debug log',    safe: true },
  { pattern: /error\.log$/i,         category: 'Error log',    safe: true },
];

const SKIP_DIRS = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.cache'];

/**
 * Find files matching cleanup patterns.
 */
async function findCleanupTargets(cwd) {
  const allFiles = await listFilesRecursive(cwd, { ignore: SKIP_DIRS });
  const targets = [];

  for (const filePath of allFiles) {
    const filename = path.basename(filePath);
    for (const { pattern, category, safe } of CLEANUP_PATTERNS) {
      if (pattern.test(filename)) {
        targets.push({ filePath, filename, category, safe });
        break;
      }
    }
  }

  return targets;
}

export async function runClean(options = {}) {
  const { dryRun = false, cwd = process.cwd() } = options;

  const spinner = ora('Scanning for cleanup targets...').start();
  let targets;
  try {
    targets = await findCleanupTargets(cwd);
    spinner.stop();
  } catch (err) {
    spinner.fail('Scan failed');
    throw err;
  }

  console.log('');

  if (targets.length === 0) {
    log(chalk.green('✓ Nothing to clean up — project looks tidy!'));
    console.log('');
    return;
  }

  console.log(chalk.bold.white('POTENTIAL CLEANUP'));
  divider();
  console.log('');

  targets.forEach((t, i) => {
    const rel = normalizePath(t.filePath.replace(cwd, '').replace(/^[\\/]/, ''));
    log(`  ${chalk.gray(`${i + 1}.`)} ${rel} ${chalk.gray(`(${t.category})`)}`);
  });

  console.log('');
  log(chalk.cyan(`Found ${targets.length} file(s) that can be cleaned up.`));
  console.log('');

  if (dryRun) {
    log(chalk.yellow('⚠ Dry run mode — no files were deleted.'));
    console.log('');
    return;
  }

  // Ask for confirmation — NEVER delete without explicit yes
  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: `Delete these ${targets.length} file(s)?`,
      default: false,
    },
  ]);

  if (!confirm) {
    log(chalk.yellow('⚠ Cleanup cancelled. No files were deleted.'));
    console.log('');
    return;
  }

  console.log('');
  section('CLEANING UP');
  let deleted = 0;
  let failed = 0;

  for (const t of targets) {
    const rel = normalizePath(t.filePath.replace(cwd, '').replace(/^[\\/]/, ''));
    const ok = await deleteFile(t.filePath);
    if (ok) {
      log(`${chalk.green('✓')} Deleted: ${rel}`);
      deleted++;
    } else {
      log(`${chalk.red('✗')} Failed: ${rel}`);
      failed++;
    }
  }

  console.log('');
  divider('-', 40);
  log(chalk.green(`✓ Deleted: ${deleted} file(s)`));
  if (failed > 0) log(chalk.red(`✗ Failed: ${failed} file(s)`));
  divider('-', 40);
  console.log('');
}
