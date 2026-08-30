/**
 * DevKit Dependency Scanner
 * Detects unused and missing dependencies by comparing package.json with actual imports.
 * This is a heuristic scanner — results are approximate.
 */

import path from 'path';
import { fileExists, readJson, readFile, getFileSize } from '../utils/filesystem.js';

const SKIP_DIRS = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.cache'];
const SCAN_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'];
const MAX_FILE_SIZE = 2 * 1024 * 1024;

// Packages that are commonly used implicitly (not directly imported)
const ALWAYS_IGNORE = new Set([
  'dotenv',      // loaded via --require
  'typescript',  // dev tool
  'nodemon',     // dev tool
  'ts-node',     // dev tool
  'eslint',      // dev tool
  'prettier',    // dev tool
  'jest',        // test runner
  'vitest',      // test runner
  'mocha',       // test runner
  '@types',      // type definitions
]);

/**
 * Extract all import/require statements from file content.
 */
function extractImports(content) {
  const imports = new Set();

  // ES module imports: import ... from 'pkg'
  const esImport = /import\s+(?:[\w*{}\s,]+from\s+)?["']([^"'./][^"']*)["']/g;
  let match;
  while ((match = esImport.exec(content)) !== null) {
    const pkg = match[1].split('/')[0]; // get root package name
    if (pkg && !pkg.startsWith('@')) {
      imports.add(pkg);
    } else if (pkg && pkg.startsWith('@')) {
      // Scoped package: @scope/name
      const parts = match[1].split('/');
      if (parts.length >= 2) imports.add(`${parts[0]}/${parts[1]}`);
    }
  }

  // CommonJS require: require('pkg')
  const cjsRequire = /require\s*\(\s*["']([^"'./][^"']*)["']\s*\)/g;
  while ((match = cjsRequire.exec(content)) !== null) {
    const pkg = match[1].split('/')[0];
    if (pkg && !pkg.startsWith('@')) {
      imports.add(pkg);
    } else if (pkg && pkg.startsWith('@')) {
      const parts = match[1].split('/');
      if (parts.length >= 2) imports.add(`${parts[0]}/${parts[1]}`);
    }
  }

  return imports;
}

/**
 * Scan all source files to collect all imported package names.
 */
async function collectAllImports(cwd) {
  const { listFilesRecursive } = await import('../utils/filesystem.js');

  const allFiles = await listFilesRecursive(cwd, { ignore: SKIP_DIRS });
  const filesToScan = allFiles.filter((f) => {
    const ext = path.extname(f).toLowerCase();
    return SCAN_EXTENSIONS.includes(ext);
  });

  const allImports = new Set();
  for (const file of filesToScan) {
    const size = await getFileSize(file);
    if (size > MAX_FILE_SIZE) continue;
    try {
      const content = await readFile(file);
      const imports = extractImports(content);
      imports.forEach((i) => allImports.add(i));
    } catch {
      // Skip unreadable files
    }
  }

  return allImports;
}

/**
 * Scan dependencies in the given project directory.
 *
 * @param {string} cwd
 * @returns {Promise<object>}
 */
export async function scanDependencies(cwd = process.cwd()) {
  const pkgPath = path.join(cwd, 'package.json');
  const nodeModulesPath = path.join(cwd, 'node_modules');

  const result = {
    packageJsonExists: false,
    nodeModulesInstalled: false,
    declared: [],
    used: [],
    unused: [],        // declared but not imported (heuristic)
    missing: [],       // imported but not declared
    errors: [],
  };

  if (!(await fileExists(pkgPath))) {
    result.errors.push('package.json not found');
    return result;
  }
  result.packageJsonExists = true;

  if (await fileExists(nodeModulesPath)) {
    result.nodeModulesInstalled = true;
  }

  let pkg;
  try {
    pkg = await readJson(pkgPath);
  } catch (err) {
    result.errors.push(`Could not parse package.json: ${err.message}`);
    return result;
  }

  const declared = new Set([
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.peerDependencies || {}),
  ]);

  result.declared = [...declared];

  // Collect all imports from source
  const usedImports = await collectAllImports(cwd);
  result.used = [...usedImports];

  // Find potentially unused (declared but never imported in source)
  for (const dep of declared) {
    if (!usedImports.has(dep) && !ALWAYS_IGNORE.has(dep)) {
      result.unused.push(dep);
    }
  }

  // Find potentially missing (imported but not declared or in devDeps)
  const allDeclared = new Set([
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
    ...Object.keys(pkg.peerDependencies || {}),
  ]);

  for (const imported of usedImports) {
    if (!allDeclared.has(imported) && !ALWAYS_IGNORE.has(imported)) {
      // Could be a built-in Node module
      const builtins = new Set(['fs', 'path', 'os', 'child_process', 'crypto', 'url', 'util', 'events', 'stream', 'http', 'https', 'net', 'buffer', 'process', 'readline', 'assert', 'module', 'perf_hooks', 'worker_threads', 'v8', 'vm', 'timers', 'tty', 'zlib', 'string_decoder', 'querystring', 'punycode', 'domain']);
      if (!builtins.has(imported)) {
        result.missing.push(imported);
      }
    }
  }

  return result;
}
