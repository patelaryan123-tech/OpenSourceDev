/**
 * DevKit Doctor Command
 * Checks the developer environment for required tools and project health.
 */

import chalk from 'chalk';
import ora from 'ora';
import { execSync } from 'child_process';
import path from 'path';
import { fileExists } from '../utils/filesystem.js';
import { detectPackageManager } from '../utils/packageManager.js';
import { section, divider, log } from '../utils/logger.js';

const S = {
  ok:   chalk.green('✓'),
  warn: chalk.yellow('⚠'),
  err:  chalk.red('✗'),
  info: chalk.cyan('ℹ'),
};

/**
 * Run a shell command and return its trimmed stdout.
 * Returns null on failure.
 */
function runCmd(cmd) {
  try {
    return execSync(cmd, { stdio: 'pipe' }).toString().trim();
  } catch {
    return null;
  }
}

/**
 * Check if a CLI tool is available and return its version.
 */
function checkTool(cmd, versionFlag = '--version') {
  const output = runCmd(`${cmd} ${versionFlag}`);
  if (!output) return { available: false, version: null };
  // Extract the first version-looking string
  const match = output.match(/(\d+\.\d+[\.\d]*)/);
  return { available: true, version: match ? match[1] : output.split('\n')[0] };
}

export async function runDoctor(options = {}) {
  const { cwd = process.cwd() } = options;

  const spinner = ora('Running environment checks...').start();
  const checks = [];

  // ─── Node.js ──────────────────────────────────────────────────────────
  const node = checkTool('node', '--version');
  if (node.available) {
    checks.push({ status: 'ok', label: `Node.js ${node.version}` });
  } else {
    checks.push({ status: 'err', label: 'Node.js not found' });
  }

  // ─── npm ──────────────────────────────────────────────────────────────
  const npm = checkTool('npm', '--version');
  if (npm.available) {
    checks.push({ status: 'ok', label: `npm ${npm.version}` });
  } else {
    checks.push({ status: 'warn', label: 'npm not found' });
  }

  // ─── Git ──────────────────────────────────────────────────────────────
  const git = checkTool('git', '--version');
  if (git.available) {
    checks.push({ status: 'ok', label: `Git ${git.version}` });
  } else {
    checks.push({ status: 'warn', label: 'Git not found — install from https://git-scm.com' });
  }

  // ─── Package manager ──────────────────────────────────────────────────
  const pkgMgr = await detectPackageManager(cwd);
  checks.push({
    status: 'info',
    label: `Package manager: ${pkgMgr.manager}${pkgMgr.lockfile ? ` (${pkgMgr.lockfile})` : ' (default)'}`,
  });

  // ─── package.json ────────────────────────────────────────────────────
  const pkgJsonExists = await fileExists(path.join(cwd, 'package.json'));
  checks.push({
    status: pkgJsonExists ? 'ok' : 'warn',
    label: pkgJsonExists ? 'package.json found' : 'package.json not found',
  });

  // ─── node_modules ─────────────────────────────────────────────────────
  const nodeModulesExists = await fileExists(path.join(cwd, 'node_modules'));
  checks.push({
    status: nodeModulesExists ? 'ok' : 'warn',
    label: nodeModulesExists ? 'node_modules installed' : `node_modules missing — run: ${pkgMgr.install}`,
  });

  // ─── .env ─────────────────────────────────────────────────────────────
  const envExists = await fileExists(path.join(cwd, '.env'));
  checks.push({
    status: envExists ? 'ok' : 'info',
    label: envExists ? '.env file present' : '.env file not found',
  });

  // ─── .env.example ─────────────────────────────────────────────────────
  const envExampleExists = await fileExists(path.join(cwd, '.env.example'));
  checks.push({
    status: envExampleExists ? 'ok' : 'warn',
    label: envExampleExists ? '.env.example present' : '.env.example missing',
  });

  // ─── .gitignore ───────────────────────────────────────────────────────
  const gitignoreExists = await fileExists(path.join(cwd, '.gitignore'));
  checks.push({
    status: gitignoreExists ? 'ok' : 'warn',
    label: gitignoreExists ? '.gitignore found' : '.gitignore missing',
  });

  // ─── Git repo ─────────────────────────────────────────────────────────
  const isGitRepo = runCmd('git rev-parse --git-dir') !== null;
  checks.push({
    status: isGitRepo ? 'ok' : 'warn',
    label: isGitRepo ? 'Git repository initialized' : 'Not a Git repository — run: git init',
  });

  spinner.stop();

  // Display results
  console.log('');
  console.log(chalk.bold.white('DEVKIT DOCTOR'));
  divider();
  console.log('');

  const symbolMap = { ok: S.ok, warn: S.warn, err: S.err, info: S.info };

  checks.forEach((c) => {
    log(`${symbolMap[c.status] || S.info} ${c.label}`);
  });

  console.log('');
  divider('-', 40);

  const passed   = checks.filter((c) => c.status === 'ok').length;
  const warnings = checks.filter((c) => c.status === 'warn').length;
  const errors   = checks.filter((c) => c.status === 'err').length;
  const infos    = checks.filter((c) => c.status === 'info').length;

  let summaryColor = chalk.green;
  if (errors > 0) summaryColor = chalk.red;
  else if (warnings > 0) summaryColor = chalk.yellow;

  let summary = `${passed} passed`;
  if (warnings > 0) summary += `, ${warnings} warning(s)`;
  if (errors > 0) summary += `, ${errors} error(s)`;
  if (infos > 0) summary += `, ${infos} info`;

  log(summaryColor(`Result: ${summary}`));
  divider('-', 40);
  console.log('');
}
