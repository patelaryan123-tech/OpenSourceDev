/**
 * DevKit Filesystem Utility
 * Cross-platform file and directory operations using Node.js APIs only.
 */

import fs from 'fs/promises';
import path from 'path';

/**
 * Ensure a directory exists, creating it (and parents) if needed.
 */
export async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

/**
 * Write content to a file, creating parent directories as needed.
 */
export async function writeFile(filePath, content) {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content, 'utf8');
}

/**
 * Check whether a file or directory exists.
 */
export async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read a file's content as a string.
 */
export async function readFile(filePath) {
  return fs.readFile(filePath, 'utf8');
}

/**
 * Read a JSON file and parse it.
 */
export async function readJson(filePath) {
  const content = await readFile(filePath);
  return JSON.parse(content);
}

/**
 * Write a JSON file with pretty formatting.
 */
export async function writeJson(filePath, data) {
  await writeFile(filePath, JSON.stringify(data, null, 2) + '\n');
}

/**
 * Get file size in bytes, returns 0 if file doesn't exist.
 */
export async function getFileSize(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.size;
  } catch {
    return 0;
  }
}

/**
 * List all files in a directory recursively.
 * Returns absolute paths.
 */
export async function listFilesRecursive(dirPath, options = {}) {
  const { extensions = null, ignore = [] } = options;
  const results = [];

  async function walk(currentPath) {
    let entries;
    try {
      entries = await fs.readdir(currentPath, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry.name);
      const relativeName = entry.name;

      // Check against ignore list
      const shouldIgnore = ignore.some(
        (pattern) => relativeName === pattern || fullPath.includes(`${path.sep}${pattern}${path.sep}`) || fullPath.endsWith(`${path.sep}${pattern}`)
      );
      if (shouldIgnore) continue;

      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        if (extensions) {
          const ext = path.extname(entry.name);
          if (extensions.includes(ext)) {
            results.push(fullPath);
          }
        } else {
          results.push(fullPath);
        }
      }
    }
  }

  await walk(dirPath);
  return results;
}

/**
 * Delete a file safely (no error if missing).
 */
export async function deleteFile(filePath) {
  try {
    await fs.unlink(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get human-readable file size string.
 */
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

/**
 * Normalize path separators to forward slashes (for display).
 */
export function normalizePath(p) {
  return p.replace(/\\/g, '/');
}
