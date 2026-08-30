#!/usr/bin/env node

/**
 * DevKit Pro CLI – Entry Point
 * Shows the ASCII banner when run with no arguments,
 * then delegates to Commander for command routing.
 */

import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import chalk from 'chalk';
import boxen from 'boxen';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = require('../package.json');

// ─── ASCII Banner ──────────────────────────────────────────────────────────

function showBanner() {
  const banner = `
██████╗ ███████╗██╗   ██╗██╗  ██╗██╗████████╗
██╔══██╗██╔════╝██║   ██║██║ ██╔╝██║╚══██╔══╝
██║  ██║█████╗  ██║   ██║█████╔╝ ██║   ██║   
██║  ██║██╔══╝  ╚██╗ ██╔╝██╔═██╗ ██║   ██║   
██████╔╝███████╗ ╚████╔╝ ██║  ██╗██║   ██║   
╚═════╝ ╚══════╝  ╚═══╝  ╚═╝  ╚═╝╚═╝   ╚═╝  `.trimStart();

  console.log(chalk.cyan(banner));
  console.log('');
  console.log(chalk.white('  Developer Productivity CLI'));
  console.log(chalk.gray(`  Version: ${pkg.version}`));
  console.log('');
}

function showQuickHelp() {
  const commands = [
    ['init',       'Create a new project'],
    ['check',      'Analyze project health'],
    ['api',        'Generate API boilerplate'],
    ['component',  'Generate React components'],
    ['env',        'Validate environment variables'],
    ['clean',      'Clean unnecessary files'],
    ['doctor',     'Check development environment'],
    ['report',     'Generate project health report'],
  ];

  console.log(chalk.bold('  Commands:'));
  console.log('');
  commands.forEach(([cmd, desc]) => {
    console.log(`    ${chalk.cyan(cmd.padEnd(14))} ${chalk.gray(desc)}`);
  });
  console.log('');
  console.log(chalk.gray('  Run: devkit <command> --help  for command-specific options'));
  console.log(chalk.gray('  Run: devkit --help            for full usage information'));
  console.log('');
}

// ─── Main ──────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);

  // Show banner + quick help when run with no arguments
  if (args.length === 0) {
    showBanner();
    showQuickHelp();
    process.exit(0);
  }

  // Show banner for --help and --version
  if (args.includes('--help') || args.includes('-h')) {
    showBanner();
  }

  // Import and parse with Commander
  const { program } = await import('../src/index.js');

  // Catch unhandled errors and format them nicely
  process.on('uncaughtException', (err) => {
    if (process.argv.includes('--debug')) {
      console.error(chalk.red('✗ Uncaught error:'), err);
    } else {
      console.error('');
      console.error(chalk.red('✗ An unexpected error occurred.'));
      console.error(chalk.red(`  ${err.message}`));
      console.error(chalk.gray('  Run with --debug for more details.'));
      console.error('');
    }
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    if (process.argv.includes('--debug')) {
      console.error(chalk.red('✗ Unhandled rejection:'), reason);
    } else {
      console.error('');
      console.error(chalk.red('✗ An unexpected error occurred.'));
      const msg = reason instanceof Error ? reason.message : String(reason);
      console.error(chalk.red(`  ${msg}`));
      console.error(chalk.gray('  Run with --debug for more details.'));
      console.error('');
    }
    process.exit(1);
  });

  program.parse(process.argv);
}

main().catch((err) => {
  console.error(chalk.red('✗ Fatal startup error:'), err.message);
  process.exit(1);
});
