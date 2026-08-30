/**
 * DevKit Project Scanner
 * Orchestrates all individual scanners and computes an overall project health score.
 */

import path from 'path';
import { fileExists, readJson, getFileSize, formatBytes, listFilesRecursive } from '../utils/filesystem.js';
import { scanDependencies } from './dependencyScanner.js';
import { scanSecrets } from './secretScanner.js';
import { scanConsole } from './consoleScanner.js';
import { scanEnv } from './envScanner.js';
import { detectPackageManager } from '../utils/packageManager.js';
import { execSync } from 'child_process';

const LARGE_FILE_THRESHOLD = 500 * 1024; // 500 KB
const SKIP_DIRS = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.cache'];

/**
 * Check Node.js version requirements.
 */
function checkNodeVersion(pkg) {
  const required = pkg?.engines?.node;
  const current = process.version;
  if (!required) return { status: 'info', message: `Node.js ${current} (no version requirement specified)` };

  // Simple semver check
  const requiredMatch = required.match(/(\\d+)/);
  const currentMatch = current.match(/v(\\d+)/);
  const requiredMajor = requiredMatch ? parseInt(requiredMatch[1]) : 0;
  const currentMajor = currentMatch ? parseInt(currentMatch[1]) : 0;
  if (currentMajor >= requiredMajor) {
    return { status: 'success', message: `Node.js ${current} (required: ${required})` };
  }
  return { status: 'warn', message: `Node.js ${current} may not meet required ${required}` };
}

/**
 * Check Git repository status.
 */
function checkGitStatus(cwd) {
  try {
    execSync('git rev-parse --git-dir', { cwd, stdio: 'pipe' });
    try {
      const status = execSync('git status --porcelain', { cwd, stdio: 'pipe' }).toString().trim();
      const uncommitted = status.split('\n').filter(Boolean).length;
      return {
        isRepo: true,
        uncommittedChanges: uncommitted,
        status: uncommitted > 0 ? 'warn' : 'success',
        message: uncommitted > 0
          ? `Git repo with ${uncommitted} uncommitted change(s)`
          : 'Git repo (clean)',
      };
    } catch {
      return { isRepo: true, uncommittedChanges: 0, status: 'success', message: 'Git repo detected' };
    }
  } catch {
    return { isRepo: false, uncommittedChanges: 0, status: 'warn', message: 'Not a Git repository' };
  }
}

/**
 * Check whether .env is listed in .gitignore.
 */
async function checkEnvInGitignore(cwd) {
  const gitignorePath = path.join(cwd, '.gitignore');
  if (!(await fileExists(gitignorePath))) return false;
  try {
    const { readFile } = await import('../utils/filesystem.js');
    const content = await readFile(gitignorePath);
    return content.split('\n').some((line) => {
      const trimmed = line.trim();
      return trimmed === '.env' || trimmed === '.env.*' || trimmed === '*.env';
    });
  } catch {
    return false;
  }
}

/**
 * Find large files in the project directory.
 */
async function findLargeFiles(cwd) {
  const allFiles = await listFilesRecursive(cwd, { ignore: SKIP_DIRS });
  const large = [];

  for (const file of allFiles) {
    const size = await getFileSize(file);
    if (size >= LARGE_FILE_THRESHOLD) {
      large.push({ file, size, formatted: formatBytes(size) });
    }
  }

  return large;
}

/**
 * Find potential duplicate files by comparing file sizes.
 * Very simple heuristic: files with identical size and name (in different dirs).
 */
async function findDuplicates(cwd) {
  const allFiles = await listFilesRecursive(cwd, { ignore: SKIP_DIRS });
  const sizeMap = new Map();

  for (const file of allFiles) {
    const size = await getFileSize(file);
    if (size === 0) continue;
    const key = `${path.basename(file)}:${size}`;
    if (!sizeMap.has(key)) {
      sizeMap.set(key, []);
    }
    sizeMap.get(key).push(file);
  }

  return [...sizeMap.values()].filter((group) => group.length > 1);
}

/**
 * Validate package.json fields.
 */
function validatePackageJson(pkg) {
  const issues = [];
  if (!pkg.name) issues.push('Missing "name" field');
  if (!pkg.version) issues.push('Missing "version" field');
  if (!pkg.description) issues.push('Missing "description" field');
  if (!pkg.license) issues.push('Missing "license" field');
  if (!pkg.scripts) issues.push('No scripts defined');
  return issues;
}

/**
 * Run the full project health scan.
 *
 * @param {string} cwd
 * @returns {Promise<object>} comprehensive scan results
 */
export async function runProjectScan(cwd = process.cwd()) {
  const results = {
    cwd,
    timestamp: new Date().toISOString(),
    packageJson: null,
    gitignore: null,
    nodeVersion: null,
    git: null,
    dependencies: null,
    env: null,
    secrets: null,
    console: null,
    largeFiles: [],
    duplicates: [],
    packageManager: null,
    score: 0,
    issues: { errors: 0, warnings: 0, successes: 0 },
  };

  // --- Package JSON ---
  const pkgPath = path.join(cwd, 'package.json');
  if (await fileExists(pkgPath)) {
    try {
      const pkg = await readJson(pkgPath);
      const pkgIssues = validatePackageJson(pkg);
      results.packageJson = {
        exists: true,
        valid: pkgIssues.length === 0,
        issues: pkgIssues,
        data: pkg,
      };
      results.nodeVersion = checkNodeVersion(pkg);
    } catch {
      results.packageJson = { exists: true, valid: false, issues: ['Could not parse package.json'], data: null };
    }
  } else {
    results.packageJson = { exists: false, valid: false, issues: ['package.json not found'], data: null };
  }

  // --- .gitignore ---
  const gitignoreExists = await fileExists(path.join(cwd, '.gitignore'));
  results.gitignore = { exists: gitignoreExists };

  // --- Git status ---
  results.git = checkGitStatus(cwd);

  // --- Env in .gitignore ---
  results.gitignore.envIgnored = await checkEnvInGitignore(cwd);

  // --- Package manager ---
  results.packageManager = await detectPackageManager(cwd);

  // --- Dependencies ---
  results.dependencies = await scanDependencies(cwd);

  // --- Env scan ---
  results.env = await scanEnv(cwd);

  // --- Secrets ---
  results.secrets = await scanSecrets(cwd);

  // --- Console logs ---
  results.console = await scanConsole(cwd);

  // --- Large files ---
  results.largeFiles = await findLargeFiles(cwd);

  // --- Duplicates ---
  results.duplicates = await findDuplicates(cwd);

  // --- Compute health score ---
  results.score = computeHealthScore(results);

  return results;
}

/**
 * Compute a 0-100 health score from scan results.
 */
function computeHealthScore(results) {
  let score = 100;

  // Package JSON (10 pts)
  if (!results.packageJson?.exists) score -= 15;
  else if (!results.packageJson?.valid) score -= 5;

  // Gitignore (5 pts)
  if (!results.gitignore?.exists) score -= 5;

  // Git (5 pts)
  if (!results.git?.isRepo) score -= 3;

  // Dependencies (20 pts)
  const unusedDeps = results.dependencies?.unused?.length || 0;
  const missingDeps = results.dependencies?.missing?.length || 0;
  score -= Math.min(unusedDeps * 2, 10);
  score -= Math.min(missingDeps * 3, 10);

  // Security (30 pts)
  const secrets = results.secrets?.findings?.length || 0;
  score -= Math.min(secrets * 10, 30);

  // .env not in gitignore (5 pts)
  const envExists = results.env?.envExists;
  if (envExists && !results.gitignore?.envIgnored) score -= 5;

  // Missing env vars (5 pts)
  const missingEnv = results.env?.missing?.length || 0;
  score -= Math.min(missingEnv * 2, 5);

  // Console logs (10 pts)
  const consoleCount = results.console?.consoleLogs?.length || 0;
  score -= Math.min(consoleCount * 1, 10);

  // Large files (5 pts)
  const largeCount = results.largeFiles?.length || 0;
  score -= Math.min(largeCount * 2, 5);

  return Math.max(0, Math.min(100, score));
}
