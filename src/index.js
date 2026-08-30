/**
 * DevKit Pro CLI – Main Command Registry
 * Registers all commands with Commander.js and exports the program.
 */

import { Command } from 'commander';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import { setDebugMode, fatal, isDebugMode } from './utils/logger.js';

// Load package.json for version
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = require('../package.json');

const program = new Command();

program
  .name('devkit')
  .description('Developer Productivity CLI — project setup, code generation, and health checks')
  .version(pkg.version, '-v, --version', 'Output the current version')
  .option('--debug', 'Enable verbose debug output')
  .hook('preAction', (thisCommand) => {
    if (thisCommand.opts().debug) {
      setDebugMode(true);
    }
  });

// ─── init ──────────────────────────────────────────────────────────────────

program
  .command('init')
  .description('Create a new project interactively')
  .action(async () => {
    try {
      const { runInit } = await import('./commands/init.js');
      await runInit({ cwd: process.cwd() });
    } catch (err) {
      fatal('Failed to create project', err, 'Check your permissions and try again');
      if (isDebugMode()) throw err;
      process.exit(1);
    }
  });

// ─── check ─────────────────────────────────────────────────────────────────

program
  .command('check')
  .description('Analyze project health — dependencies, security, environment, code quality')
  .action(async () => {
    try {
      const { runCheck } = await import('./commands/check.js');
      await runCheck({ cwd: process.cwd() });
    } catch (err) {
      fatal('Health check failed', err, 'Ensure you are in a project directory');
      if (isDebugMode()) throw err;
      process.exit(1);
    }
  });

// ─── api ───────────────────────────────────────────────────────────────────

program
  .command('api <name>')
  .description('Generate CRUD API boilerplate (controller, route, service, model)')
  .option('--crud', 'Generate full CRUD (default)')
  .option('--no-model', 'Skip model file generation')
  .action(async (name, opts) => {
    try {
      const { runApi } = await import('./commands/api.js');
      await runApi(name, {
        crud: opts.crud !== false,
        noModel: opts.model === false,
        cwd: process.cwd(),
      });
    } catch (err) {
      fatal(`Failed to generate API for "${name}"`, err, 'Check that you are in a project with src/ directory');
      if (isDebugMode()) throw err;
      process.exit(1);
    }
  });

// ─── component ─────────────────────────────────────────────────────────────

program
  .command('component <name>')
  .description('Generate a React component (.jsx or .tsx)')
  .option('--typescript', 'Generate a TypeScript component (.tsx)')
  .action(async (name, opts) => {
    try {
      const { runComponent } = await import('./commands/component.js');
      await runComponent(name, {
        typescript: opts.typescript || false,
        cwd: process.cwd(),
      });
    } catch (err) {
      fatal(`Failed to generate component "${name}"`, err, 'Check that you are in a React project');
      if (isDebugMode()) throw err;
      process.exit(1);
    }
  });

// ─── env ───────────────────────────────────────────────────────────────────

program
  .command('env')
  .description('Validate environment variables by comparing .env with .env.example')
  .action(async () => {
    try {
      const { runEnv } = await import('./commands/env.js');
      await runEnv({ cwd: process.cwd() });
    } catch (err) {
      fatal('Environment check failed', err, 'Ensure .env or .env.example exists in the current directory');
      if (isDebugMode()) throw err;
      process.exit(1);
    }
  });

// ─── clean ─────────────────────────────────────────────────────────────────

program
  .command('clean')
  .description('Identify and remove temporary/junk files (always asks before deleting)')
  .option('--dry-run', 'Show what would be removed without deleting')
  .action(async (opts) => {
    try {
      const { runClean } = await import('./commands/clean.js');
      await runClean({ dryRun: opts.dryRun || false, cwd: process.cwd() });
    } catch (err) {
      fatal('Cleanup failed', err, 'Check file permissions');
      if (isDebugMode()) throw err;
      process.exit(1);
    }
  });

// ─── doctor ────────────────────────────────────────────────────────────────

program
  .command('doctor')
  .description('Check development environment (Node, npm, git, project files)')
  .action(async () => {
    try {
      const { runDoctor } = await import('./commands/doctor.js');
      await runDoctor({ cwd: process.cwd() });
    } catch (err) {
      fatal('Doctor check failed', err);
      if (isDebugMode()) throw err;
      process.exit(1);
    }
  });

// ─── report ────────────────────────────────────────────────────────────────

program
  .command('report')
  .description('Generate a comprehensive project health report')
  .option('--json', 'Output report as JSON')
  .option('--output <file>', 'Save JSON report to a file')
  .action(async (opts) => {
    try {
      const { runReport } = await import('./commands/report.js');
      await runReport({
        json: opts.json || false,
        output: opts.output || null,
        cwd: process.cwd(),
      });
    } catch (err) {
      fatal('Report generation failed', err, 'Ensure you are in a project directory');
      if (isDebugMode()) throw err;
      process.exit(1);
    }
  });

// ─── ai (placeholder for v2) ───────────────────────────────────────────────

program
  .command('ai [subcommand]')
  .description('AI-powered assistance (coming in v2)')
  .action((subcommand) => {
    console.log('');
    console.log('🤖 DevKit AI features are coming in v2!');
    console.log('');
    console.log('Planned commands:');
    console.log('  devkit ai explain   Explain code in plain English');
    console.log('  devkit ai fix       Suggest fixes for errors');
    console.log('  devkit ai review    Code review assistant');
    console.log('');
    console.log('Stay tuned for updates!');
    console.log('');
  });

export { program };
