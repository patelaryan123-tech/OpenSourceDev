/**
 * DevKit Configuration Loader
 * Loads .devkitrc.json from the project root with sensible defaults.
 */

import path from 'path';
import { fileExists, readJson } from './filesystem.js';

const CONFIG_FILENAME = '.devkitrc.json';

/**
 * Default configuration values.
 */
const DEFAULTS = {
  language: 'javascript',
  componentExtension: 'jsx',
  apiDirectory: 'src',
  componentsDirectory: 'src/components',
  templateEngine: 'none',
  generateTests: false,
};

/**
 * Load DevKit configuration from .devkitrc.json.
 * Returns merged config with defaults applied.
 *
 * @param {string} cwd - Directory to look in (defaults to process.cwd())
 * @returns {Promise<object>}
 */
export async function loadConfig(cwd = process.cwd()) {
  const configPath = path.join(cwd, CONFIG_FILENAME);
  const configExists = await fileExists(configPath);

  if (!configExists) {
    return { ...DEFAULTS, _loaded: false };
  }

  try {
    const userConfig = await readJson(configPath);
    return { ...DEFAULTS, ...userConfig, _loaded: true };
  } catch {
    // If config is malformed, use defaults
    return { ...DEFAULTS, _loaded: false, _error: 'Could not parse .devkitrc.json' };
  }
}

/**
 * Return the default configuration object.
 */
export function getDefaults() {
  return { ...DEFAULTS };
}

export { CONFIG_FILENAME };
