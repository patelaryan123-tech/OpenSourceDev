/**
 * DevKit Environment Scanner
 * Compares .env and .env.example to find missing, extra, empty, or duplicate variables.
 * NEVER prints actual secret values.
 */

import path from 'path';
import { fileExists, readFile } from '../utils/filesystem.js';

/**
 * Parse an env file into a Map of key -> value.
 * Handles comments, empty lines, and quoted values.
 */
function parseEnvFile(content) {
  const variables = new Map();
  const duplicates = [];

  const lines = content.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Skip comments and empty lines
    if (!line || line.startsWith('#')) continue;

    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;

    const key = line.substring(0, eqIndex).trim();
    let value = line.substring(eqIndex + 1).trim();

    // Strip surrounding quotes
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    if (!key) continue;

    if (variables.has(key)) {
      duplicates.push(key);
    }
    variables.set(key, value);
  }

  return { variables, duplicates };
}

/**
 * Scan .env and .env.example in the given directory.
 *
 * @param {string} cwd
 * @returns {Promise<object>} scan results
 */
export async function scanEnv(cwd = process.cwd()) {
  const envPath = path.join(cwd, '.env');
  const examplePath = path.join(cwd, '.env.example');

  const envExists = await fileExists(envPath);
  const exampleExists = await fileExists(examplePath);

  const result = {
    envExists,
    exampleExists,
    variables: [],       // all keys from .env with status
    missing: [],         // keys in .env.example but not in .env
    extra: [],           // keys in .env but not in .env.example
    empty: [],           // keys in .env with empty values
    duplicates: [],      // duplicate keys
    errors: [],
  };

  if (!envExists) {
    result.errors.push('.env file not found');
  }
  if (!exampleExists) {
    result.errors.push('.env.example file not found');
  }

  let envVars = new Map();
  let exampleVars = new Map();

  if (envExists) {
    try {
      const content = await readFile(envPath);
      const parsed = parseEnvFile(content);
      envVars = parsed.variables;
      result.duplicates = parsed.duplicates;
    } catch (err) {
      result.errors.push(`Could not read .env: ${err.message}`);
    }
  }

  if (exampleExists) {
    try {
      const content = await readFile(examplePath);
      const parsed = parseEnvFile(content);
      exampleVars = parsed.variables;
    } catch (err) {
      result.errors.push(`Could not read .env.example: ${err.message}`);
    }
  }

  // Determine missing variables (in .env.example but not in .env)
  for (const [key] of exampleVars) {
    if (!envVars.has(key)) {
      result.missing.push(key);
    }
  }

  // Determine extra variables (in .env but not in .env.example)
  if (exampleExists) {
    for (const [key] of envVars) {
      if (!exampleVars.has(key)) {
        result.extra.push(key);
      }
    }
  }

  // Determine empty variables
  for (const [key, value] of envVars) {
    if (value === '') {
      result.empty.push(key);
    }
  }

  // Build variables list (keys only — never expose values)
  for (const [key, value] of envVars) {
    let status = 'ok';
    if (result.missing.includes(key)) status = 'missing';
    else if (result.empty.includes(key)) status = 'empty';
    else if (result.duplicates.includes(key)) status = 'duplicate';

    result.variables.push({
      key,
      status,
      hasValue: value !== '',
      // Never include the actual value
    });
  }

  // Add missing (from example) to variables list
  for (const key of result.missing) {
    result.variables.push({ key, status: 'missing', hasValue: false });
  }

  return result;
}
