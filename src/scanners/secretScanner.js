/**
 * DevKit Secret Scanner
 * Searches source files for suspicious hardcoded secrets using local regex patterns.
 * NEVER logs actual secret values. NEVER sends data externally.
 */

import path from 'path';
import { readFile, getFileSize } from '../utils/filesystem.js';

// Maximum file size to scan (5MB)
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Supported source file extensions
const SCANNABLE_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.json', '.css', '.html', '.md', '.env.example', '.yaml', '.yml'];

// Directories to skip
const SKIP_DIRS = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.cache'];

/**
 * Secret detection patterns.
 * Each pattern has a name, regex, and severity.
 * We match on assignment patterns (key = "value"), NOT just standalone strings.
 */
const SECRET_PATTERNS = [
  // Generic assignment patterns
  { name: 'API Key', pattern: /(?:api[_-]?key|apikey)\s*[=:]\s*["']([^"']{8,})["']/gi, severity: 'error' },
  { name: 'Secret', pattern: /(?:secret|SECRET)\s*[=:]\s*["']([^"']{8,})["']/gi, severity: 'error' },
  { name: 'Password', pattern: /(?:password|passwd|pwd)\s*[=:]\s*["']([^"']{4,})["']/gi, severity: 'error' },
  { name: 'Token', pattern: /(?:token|auth[_-]?token|access[_-]?token)\s*[=:]\s*["']([^"']{8,})["']/gi, severity: 'error' },
  { name: 'Private Key', pattern: /(?:private[_-]?key|privatekey)\s*[=:]\s*["']([^"']{8,})["']/gi, severity: 'error' },
  { name: 'AWS Access Key', pattern: /(?:aws[_-]?access[_-]?key[_-]?id|aws[_-]?secret)\s*[=:]\s*["']([^"']{8,})["']/gi, severity: 'error' },
  { name: 'Database URL', pattern: /(?:database[_-]?url|db[_-]?url|connection[_-]?string)\s*[=:]\s*["']([^"']{8,})["']/gi, severity: 'warn' },

  // Known token format detectors (by prefix)
  { name: 'Google API Key', pattern: /["']AIza[0-9A-Za-z_-]{35}["']/g, severity: 'error' },
  { name: 'OpenAI API Key', pattern: /["']sk-[A-Za-z0-9]{32,}["']/g, severity: 'error' },
  { name: 'GitHub Token', pattern: /["']ghp_[A-Za-z0-9]{36,}["']/g, severity: 'error' },
  { name: 'GitHub OAuth', pattern: /["']gho_[A-Za-z0-9]{36,}["']/g, severity: 'error' },
  { name: 'AWS Access Key ID', pattern: /\bAKIA[0-9A-Z]{16}\b/g, severity: 'error' },
  { name: 'Stripe Secret Key', pattern: /["']sk_live_[A-Za-z0-9]{24,}["']/g, severity: 'error' },
  { name: 'Stripe Publishable Key', pattern: /["']pk_live_[A-Za-z0-9]{24,}["']/g, severity: 'warn' },
  { name: 'Slack Token', pattern: /["']xox[baprs]-[0-9A-Za-z-]+["']/g, severity: 'error' },
  { name: 'Private Key Block', pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g, severity: 'error' },
];

/**
 * Check if a file should be scanned based on extension.
 */
function isScannableFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const basename = path.basename(filePath).toLowerCase();
  // Also allow .env.example, config files etc.
  if (basename === '.env.example') return true;
  return SCANNABLE_EXTENSIONS.includes(ext);
}

/**
 * Check if a path component is in the skip list.
 */
function shouldSkipPath(filePath) {
  const parts = filePath.replace(/\\/g, '/').split('/');
  return parts.some((part) => SKIP_DIRS.includes(part));
}

/**
 * Mask a secret value for safe display.
 */
function maskValue(value) {
  if (!value || value.length <= 4) return '****';
  return value.substring(0, 4) + '*'.repeat(Math.min(value.length - 4, 8));
}

/**
 * Scan a single file for secrets.
 * Returns an array of findings.
 */
async function scanFile(filePath) {
  const findings = [];

  // Skip files that are too large
  const size = await getFileSize(filePath);
  if (size > MAX_FILE_SIZE) return findings;

  let content;
  try {
    content = await readFile(filePath);
  } catch {
    return findings;
  }

  const lines = content.split('\n');

  for (const { name, pattern, severity } of SECRET_PATTERNS) {
    // Reset regex state
    const regex = new RegExp(pattern.source, pattern.flags);
    let match;

    while ((match = regex.exec(content)) !== null) {
      // Find line number
      const upToMatch = content.substring(0, match.index);
      const lineNumber = upToMatch.split('\n').length;
      const lineContent = lines[lineNumber - 1]?.trim() || '';

      // Don't report if it looks like a placeholder
      const fullMatch = match[0];
      const isPlaceholder = /(?:your[_-]?|example|placeholder|xxx|yyy|zzz|\<|\>|changeme|replace)/i.test(fullMatch);
      if (isPlaceholder) continue;

      findings.push({
        type: name,
        severity,
        file: filePath,
        line: lineNumber,
        // Show only masked snippet, never actual value
        snippet: lineContent.length > 80 ? lineContent.substring(0, 80) + '...' : lineContent,
      });

      // Avoid infinite loops on zero-length matches
      if (match.index === regex.lastIndex) regex.lastIndex++;
    }
  }

  return findings;
}

/**
 * Scan all source files in a directory for secrets.
 *
 * @param {string} cwd - Root directory to scan
 * @returns {Promise<{findings: Array, scannedFiles: number}>}
 */
export async function scanSecrets(cwd = process.cwd()) {
  const { listFilesRecursive } = await import('../utils/filesystem.js');

  const allFiles = await listFilesRecursive(cwd, {
    ignore: SKIP_DIRS,
  });

  const filesToScan = allFiles.filter(
    (f) => isScannableFile(f) && !shouldSkipPath(f)
  );

  const allFindings = [];
  for (const file of filesToScan) {
    const findings = await scanFile(file);
    allFindings.push(...findings);
  }

  return {
    findings: allFindings,
    scannedFiles: filesToScan.length,
  };
}

export { SECRET_PATTERNS, SKIP_DIRS };
