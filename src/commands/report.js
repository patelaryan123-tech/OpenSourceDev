/**
 * DevKit Report Command
 * Generates a comprehensive project health report.
 * Supports --json and --output flags.
 */

import chalk from 'chalk';
import ora from 'ora';
import { writeFile } from '../utils/filesystem.js';
import { runProjectScan } from '../scanners/projectScanner.js';
import { section, divider, log } from '../utils/logger.js';

const S = {
  ok:   chalk.green('✓'),
  warn: chalk.yellow('⚠'),
  err:  chalk.red('✗'),
  info: chalk.cyan('ℹ'),
};

function scoreColor(score) {
  if (score >= 80) return chalk.green;
  if (score >= 60) return chalk.yellow;
  return chalk.red;
}

/**
 * Build the JSON-friendly report object.
 */
function buildReportObject(results) {
  return {
    generatedAt: results.timestamp,
    score: results.score,
    project: {
      packageJson: {
        exists: results.packageJson?.exists || false,
        valid: results.packageJson?.valid || false,
        issues: results.packageJson?.issues || [],
      },
      gitignore: {
        exists: results.gitignore?.exists || false,
        envIgnored: results.gitignore?.envIgnored || false,
      },
      nodeVersion: results.nodeVersion?.message || process.version,
      packageManager: results.packageManager?.manager || 'unknown',
    },
    git: {
      isRepo: results.git?.isRepo || false,
      uncommittedChanges: results.git?.uncommittedChanges || 0,
    },
    dependencies: {
      installed: results.dependencies?.nodeModulesInstalled || false,
      declared: results.dependencies?.declared?.length || 0,
      unused: results.dependencies?.unused || [],
      missing: results.dependencies?.missing || [],
      warnings: (results.dependencies?.unused?.length || 0) + (results.dependencies?.missing?.length || 0),
    },
    security: {
      issues: results.secrets?.findings?.length || 0,
      scannedFiles: results.secrets?.scannedFiles || 0,
      findings: (results.secrets?.findings || []).map((f) => ({
        type: f.type,
        severity: f.severity,
        line: f.line,
        // Never include file content or actual values
        file: f.file.replace(results.cwd, '').replace(/^[\\/]/, '').replace(/\\/g, '/'),
      })),
    },
    environment: {
      envExists: results.env?.envExists || false,
      exampleExists: results.env?.exampleExists || false,
      missing: results.env?.missing || [],
      empty: results.env?.empty || [],
      duplicates: results.env?.duplicates || [],
    },
    codeQuality: {
      consoleLogs: results.console?.consoleLogs?.length || 0,
      todos: results.console?.todos?.length || 0,
      largeFiles: results.largeFiles?.length || 0,
      duplicateGroups: results.duplicates?.length || 0,
    },
  };
}

export async function runReport(options = {}) {
  const { json = false, output = null, cwd = process.cwd() } = options;

  const spinner = ora('Generating project report...').start();
  let results;
  try {
    results = await runProjectScan(cwd);
    spinner.stop();
  } catch (err) {
    spinner.fail('Report generation failed');
    throw err;
  }

  const report = buildReportObject(results);

  // ─── JSON output ──────────────────────────────────────────────────────
  if (json || output) {
    const jsonStr = JSON.stringify(report, null, 2);

    if (output) {
      await writeFile(output, jsonStr + '\n');
      console.log('');
      log(chalk.green(`✓ Report saved to: ${chalk.cyan(output)}`));
      console.log('');
    } else {
      console.log(jsonStr);
    }
    return;
  }

  // ─── Human-readable output ────────────────────────────────────────────
  console.log('');
  console.log(chalk.bold.white('DEVKIT PROJECT REPORT'));
  divider('═', 50);

  // Project
  section('PROJECT');
  log(`Package: ${chalk.cyan(results.packageJson?.data?.name || 'unknown')}`);
  log(`Version: ${chalk.cyan(results.packageJson?.data?.version || 'unknown')}`);
  log(`Package Manager: ${chalk.cyan(results.packageManager?.manager || 'unknown')}`);
  log(`Node.js: ${chalk.cyan(process.version)}`);

  // Dependencies
  section('DEPENDENCIES');
  const deps = report.dependencies;
  log(`Declared packages: ${deps.declared}`);
  if (deps.unused.length > 0) {
    log(`${S.warn} Potentially unused: ${deps.unused.join(', ')}`);
  }
  if (deps.missing.length > 0) {
    log(`${S.warn} Undeclared imports: ${deps.missing.join(', ')}`);
  }
  if (deps.unused.length === 0 && deps.missing.length === 0) {
    log(`${S.ok} Dependencies look clean`);
  }

  // Security
  section('SECURITY');
  const sec = report.security;
  if (sec.issues > 0) {
    log(`${S.err} ${sec.issues} possible secret(s) found`);
    sec.findings.forEach((f) => log(`     ${chalk.gray('→')} ${f.type} in ${chalk.yellow(f.file)}:${f.line}`));
  } else {
    log(`${S.ok} No obvious secrets found (${sec.scannedFiles} files scanned)`);
  }

  // Environment
  section('ENVIRONMENT');
  const env = report.environment;
  log(`${env.envExists ? S.ok : S.warn} .env: ${env.envExists ? 'present' : 'missing'}`);
  log(`${env.exampleExists ? S.ok : S.warn} .env.example: ${env.exampleExists ? 'present' : 'missing'}`);
  if (env.missing.length > 0) log(`${S.err} Missing: ${env.missing.join(', ')}`);
  if (env.empty.length > 0)   log(`${S.warn} Empty: ${env.empty.join(', ')}`);

  // Code Quality
  section('CODE QUALITY');
  const cq = report.codeQuality;
  log(`${cq.consoleLogs > 0 ? S.warn : S.ok} console.log: ${cq.consoleLogs}`);
  log(`${cq.todos > 0 ? S.warn : S.ok} TODO/FIXME: ${cq.todos}`);
  log(`${cq.largeFiles > 0 ? S.warn : S.ok} Large files (>500KB): ${cq.largeFiles}`);
  log(`${cq.duplicateGroups > 0 ? S.info : S.ok} Duplicate groups: ${cq.duplicateGroups}`);

  // Git
  section('GIT');
  const g = report.git;
  log(`${g.isRepo ? S.ok : S.warn} Repository: ${g.isRepo ? 'initialized' : 'not a git repo'}`);
  if (g.isRepo) log(`${g.uncommittedChanges > 0 ? S.warn : S.ok} Uncommitted changes: ${g.uncommittedChanges}`);
  log(`${results.gitignore?.exists ? S.ok : S.warn} .gitignore: ${results.gitignore?.exists ? 'present' : 'missing'}`);

  // Score
  console.log('');
  divider('─', 50);
  const col = scoreColor(report.score);
  console.log(col.bold(`Health Score: ${report.score}/100`));

  let grade;
  if (report.score >= 90) grade = chalk.green('Excellent ★★★★★');
  else if (report.score >= 80) grade = chalk.green('Very Good ★★★★');
  else if (report.score >= 70) grade = chalk.yellow('Good ★★★');
  else if (report.score >= 60) grade = chalk.yellow('Fair ★★');
  else grade = chalk.red('Needs Attention ★');

  log(`Grade: ${grade}`);
  divider('─', 50);
  console.log('');
  log(chalk.gray('Run with --json for machine-readable output'));
  log(chalk.gray('Run with --output report.json to save to file'));
  console.log('');
}
