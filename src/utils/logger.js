/**
 * DevKit Logger Utility
 * Provides consistent colored terminal output throughout the CLI.
 */

import chalk from 'chalk';

// Symbol definitions
export const symbols = {
  success: '✓',
  warning: '⚠',
  error: '✗',
  info: 'ℹ',
  arrow: '→',
};

let debugMode = false;

/**
 * Enable debug mode for verbose output
 */
export function setDebugMode(enabled) {
  debugMode = enabled;
}

/**
 * Check if debug mode is enabled
 */
export function isDebugMode() {
  return debugMode;
}

/**
 * Log a success message
 */
export function success(message) {
  console.log(chalk.green(`${symbols.success} ${message}`));
}

/**
 * Log a warning message
 */
export function warn(message) {
  console.log(chalk.yellow(`${symbols.warning} ${message}`));
}

/**
 * Log an error message
 */
export function error(message) {
  console.error(chalk.red(`${symbols.error} ${message}`));
}

/**
 * Log an info message
 */
export function info(message) {
  console.log(chalk.cyan(`${symbols.info} ${message}`));
}

/**
 * Log a plain message
 */
export function log(message) {
  console.log(message);
}

/**
 * Log a section header
 */
export function section(title) {
  console.log('');
  console.log(chalk.bold.white(title));
}

/**
 * Log a divider line
 */
export function divider(char = '-', length = 40) {
  console.log(chalk.gray(char.repeat(length)));
}

/**
 * Log a debug message (only in debug mode)
 */
export function debug(message) {
  if (debugMode) {
    console.log(chalk.magenta(`[DEBUG] ${message}`));
  }
}

/**
 * Display a fatal error with user-friendly formatting
 * Shows stack trace only in debug mode
 */
export function fatal(message, err, suggestion) {
  console.error('');
  console.error(chalk.red.bold(`${symbols.error} Something went wrong.`));
  console.error('');
  if (message) {
    console.error(chalk.red('Reason:'));
    console.error(chalk.red(`  ${message}`));
  }
  if (suggestion) {
    console.error('');
    console.error(chalk.cyan('Try:'));
    console.error(chalk.cyan(`  ${suggestion}`));
  }
  if (debugMode && err && err.stack) {
    console.error('');
    console.error(chalk.magenta('[DEBUG] Stack trace:'));
    console.error(chalk.magenta(err.stack));
  }
  console.error('');
}

/**
 * Format a status line with colored symbol
 */
export function statusLine(status, message) {
  const statusMap = {
    success: chalk.green(symbols.success),
    warn: chalk.yellow(symbols.warning),
    error: chalk.red(symbols.error),
    info: chalk.cyan(symbols.info),
  };
  const symbol = statusMap[status] || symbols.info;
  console.log(`${symbol} ${message}`);
}
