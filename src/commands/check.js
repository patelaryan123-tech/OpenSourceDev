/**
 * DevKit Check Command
 * Runs the full project health scan and displays a beautiful report.
 */

import chalk from 'chalk';
import ora from 'ora';
import boxen from 'boxen';
import { runProjectScan } from '../scanners/projectScanner.js';
import { normalizePath } from '../utils/filesystem.js';
import { section, divider, log } from '../utils/logger.js';

const S = {
  ok:   chalk.green('✓'),
  warn: chalk.yellow('⚠'),
  err:  chalk.red('✗'),
  info: chalk.cyan('ℹ'),
};

function statusSymbol(status) {
  return { success: S.ok, warn: S.warn, error: S.err, info: S.info }[status] || S.info;
}

function scoreColor(score) {
  if (score >= 80) return chalk.green;
  if (score >= 60) return chalk.yellow;
  return chalk.red;
}

export async function runCheck(options = {}) {
  const { cwd = process.cwd() } = options;

  const spinner = ora('Scanning project health...').start();
  let results;
  try {
    results = await runProjectScan(cwd);
    spinner.stop();
  } catch (err) {
    spinner.fail('Scan failed');
    throw err;
  }

  console.log('');
  console.log(chalk.bold.white('DEVKIT PROJECT HEALTH'));
  divider();

  // ─── Project Files ────────────────────────────────────────────────────
  section('PROJECT');
  if (results.packageJson?.exists) {
    if (results.packageJson.valid) {
      log(`${S.ok} package.json`);
    } else {
      log(`${S.warn} package.json (${results.packageJson.issues.join(', ')})`);
    }
  } else {
    log(`${S.err} package.json not found`);
  }

  if (results.gitignore?.exists) {
    log(`${S.ok} .gitignore`);
  } else {
    log(`${S.warn} .gitignore not found`);
  }

  if (results.nodeVersion) {
    log(`${statusSymbol(results.nodeVersion.status)} ${results.nodeVersion.message}`);
  }

  // ─── Git ──────────────────────────────────────────────────────────────
  section('GIT');
  if (results.git?.isRepo) {
    if (results.git.uncommittedChanges > 0) {
      log(`${S.warn} ${results.git.message}`);
    } else {
      log(`${S.ok} ${results.git.message}`);
    }
  } else {
    log(`${S.warn} Not a Git repository`);
  }

  // ─── Package Manager ──────────────────────────────────────────────────
  section('PACKAGE MANAGER');
  if (results.packageManager) {
    log(`${S.info} Detected: ${chalk.cyan(results.packageManager.manager)}${results.packageManager.lockfile ? ` (${results.packageManager.lockfile})` : ''}`);
  }

  // ─── Dependencies ─────────────────────────────────────────────────────
  section('DEPENDENCIES');
  const deps = results.dependencies;
  if (deps?.nodeModulesInstalled) {
    log(`${S.ok} Dependencies installed`);
  } else {
    log(`${S.warn} node_modules not found — run: npm install`);
  }

  if (deps?.unused?.length > 0) {
    log(`${S.warn} ${deps.unused.length} potentially unused ${deps.unused.length === 1 ? 'dependency' : 'dependencies'} (heuristic)`);
    deps.unused.forEach((d) => log(`     ${chalk.gray('→')} ${d}`));
  } else if (deps?.declared?.length > 0) {
    log(`${S.ok} No obviously unused dependencies detected`);
  }

  if (deps?.missing?.length > 0) {
    log(`${S.warn} ${deps.missing.length} imported but undeclared ${deps.missing.length === 1 ? 'package' : 'packages'}`);
    deps.missing.forEach((d) => log(`     ${chalk.gray('→')} ${d}`));
  }

  if (deps?.errors?.length > 0) {
    deps.errors.forEach((e) => log(`${S.err} ${e}`));
  }

  // ─── Security ─────────────────────────────────────────────────────────
  section('SECURITY');
  const secrets = results.secrets;
  if (secrets?.findings?.length > 0) {
    log(`${S.err} ${secrets.findings.length} possible secret(s) detected`);
    // Show at most 5 findings to avoid wall of text
    const shown = secrets.findings.slice(0, 5);
    shown.forEach((f) => {
      const rel = normalizePath(f.file.replace(cwd, '').replace(/^[\\/]/, ''));
      log(`     ${chalk.gray('→')} ${chalk.red(f.type)} in ${chalk.yellow(rel)}:${f.line}`);
    });
    if (secrets.findings.length > 5) {
      log(`     ${chalk.gray(`... and ${secrets.findings.length - 5} more`)}`);
    }
  } else {
    log(`${S.ok} No obvious secrets found in source files`);
  }

  // ─── Environment ──────────────────────────────────────────────────────
  section('ENVIRONMENT');
  const env = results.env;
  if (env?.envExists) {
    if (!results.gitignore?.envIgnored) {
      log(`${S.warn} .env exists but may not be ignored by Git`);
    } else {
      log(`${S.ok} .env is properly ignored by Git`);
    }
    if (env.missing?.length > 0) {
      log(`${S.err} ${env.missing.length} variable(s) missing from .env (vs .env.example)`);
      env.missing.forEach((k) => log(`     ${chalk.gray('→')} ${k}`));
    }
    if (env.empty?.length > 0) {
      log(`${S.warn} ${env.empty.length} empty variable(s) in .env`);
      env.empty.forEach((k) => log(`     ${chalk.gray('→')} ${k} (empty)`));
    }
  } else {
    log(`${S.info} No .env file found`);
  }

  if (!env?.exampleExists) {
    log(`${S.warn} .env.example not found`);
  } else {
    log(`${S.ok} .env.example present`);
  }

  // ─── Code Quality ─────────────────────────────────────────────────────
  section('CODE QUALITY');
  const cons = results.console;
  if (cons?.consoleLogs?.length > 0) {
    log(`${S.warn} ${cons.consoleLogs.length} console.log statement(s) found`);
  } else {
    log(`${S.ok} No console.log statements found`);
  }

  if (cons?.todos?.length > 0) {
    const types = [...new Set(cons.todos.map((t) => t.type))].join(', ');
    log(`${S.warn} ${cons.todos.length} TODO/FIXME comment(s) found (${types})`);
  } else {
    log(`${S.ok} No TODO/FIXME comments found`);
  }

  if (results.largeFiles?.length > 0) {
    log(`${S.warn} ${results.largeFiles.length} large file(s) found (> 500KB)`);
    results.largeFiles.slice(0, 3).forEach((f) => {
      const rel = normalizePath(f.file.replace(cwd, '').replace(/^[\\/]/, ''));
      log(`     ${chalk.gray('→')} ${rel} (${f.formatted})`);
    });
  }

  if (results.duplicates?.length > 0) {
    log(`${S.info} ${results.duplicates.length} possible duplicate file group(s) found (by name+size)`);
  }

  // ─── Score ────────────────────────────────────────────────────────────
  console.log('');
  divider('-', 40);
  const score = results.score;
  const col = scoreColor(score);
  console.log(col(`Health Score: ${score}/100`));
  divider('-', 40);
  console.log('');

  // Show boxen tip for low scores
  if (score < 60) {
    console.log(
      boxen(chalk.yellow('Run: devkit doctor   for environment checks\n') + chalk.yellow('Run: devkit env     for environment variable details'), {
        padding: 1,
        borderColor: 'yellow',
        title: 'Tips',
      })
    );
  }
}
