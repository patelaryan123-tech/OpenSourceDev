/**
 * DevKit Console Scanner
 * Finds console.log statements and TODO/FIXME comments in source files.
 */

import path from 'path';
import { readFile, getFileSize } from '../utils/filesystem.js';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const SKIP_DIRS = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.cache'];
const SCAN_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx'];

const CONSOLE_PATTERN = /\bconsole\.(log|warn|error|info|debug|trace)\s*\(/g;
const TODO_PATTERN = /\/\/\s*(TODO|FIXME|HACK|XXX|BUG|NOTE)[\s:](.+)/gi;

/**
 * Scan a single file for console statements and TODO comments.
 */
async function scanFile(filePath) {
  const size = await getFileSize(filePath);
  if (size > MAX_FILE_SIZE) return { consoleLogs: [], todos: [] };

  let content;
  try {
    content = await readFile(filePath);
  } catch {
    return { consoleLogs: [], todos: [] };
  }

  const lines = content.split('\n');
  const consoleLogs = [];
  const todos = [];

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    const trimmed = line.trim();

    // Skip commented-out lines for console detection
    if (!trimmed.startsWith('//') && !trimmed.startsWith('*')) {
      if (CONSOLE_PATTERN.test(line)) {
        consoleLogs.push({
          file: filePath,
          line: lineNum,
          snippet: trimmed.length > 80 ? trimmed.substring(0, 80) + '...' : trimmed,
        });
      }
      CONSOLE_PATTERN.lastIndex = 0;
    }

    // TODO/FIXME detection
    const todoMatch = TODO_PATTERN.exec(line);
    if (todoMatch) {
      todos.push({
        file: filePath,
        line: lineNum,
        type: todoMatch[1].toUpperCase(),
        message: todoMatch[2].trim(),
      });
    }
    TODO_PATTERN.lastIndex = 0;
  });

  return { consoleLogs, todos };
}

/**
 * Scan all source files in the given directory.
 *
 * @param {string} cwd
 * @returns {Promise<{consoleLogs: Array, todos: Array, scannedFiles: number}>}
 */
export async function scanConsole(cwd = process.cwd()) {
  const { listFilesRecursive } = await import('../utils/filesystem.js');

  const allFiles = await listFilesRecursive(cwd, { ignore: SKIP_DIRS });
  const filesToScan = allFiles.filter((f) => {
    const ext = path.extname(f).toLowerCase();
    return SCAN_EXTENSIONS.includes(ext);
  });

  let allConsoleLogs = [];
  let allTodos = [];

  for (const file of filesToScan) {
    const { consoleLogs, todos } = await scanFile(file);
    allConsoleLogs.push(...consoleLogs);
    allTodos.push(...todos);
  }

  return {
    consoleLogs: allConsoleLogs,
    todos: allTodos,
    scannedFiles: filesToScan.length,
  };
}
