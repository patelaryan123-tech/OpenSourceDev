/**
 * DevKit Env Command
 * Validates environment variables by comparing .env with .env.example.
 */

import chalk from 'chalk';
import { scanEnv } from '../scanners/envScanner.js';
import { section, divider, log } from '../utils/logger.js';

const S = {
  ok:   chalk.green('✓'),
  warn: chalk.yellow('⚠'),
  err:  chalk.red('✗'),
  info: chalk.cyan('ℹ'),
};

export async function runEnv(options = {}) {
  const { cwd = process.cwd() } = options;

  const results = await scanEnv(cwd);

  console.log('');
  console.log(chalk.bold.white('ENVIRONMENT CHECK'));
  divider();

  if (results.errors.length > 0) {
    results.errors.forEach((e) => log(`${S.err} ${e}`));
    console.log('');
  }

  if (!results.envExists && !results.exampleExists) {
    log(`${S.info} Neither .env nor .env.example found in this directory.`);
    console.log('');
    return;
  }

  if (!results.envExists) {
    log(`${S.warn} .env file not found`);
    log(`${S.info} Create one based on .env.example`);
    console.log('');
  }

  if (!results.exampleExists) {
    log(`${S.warn} .env.example not found`);
    log(`${S.info} Consider creating one as a template for other developers`);
    console.log('');
  }

  if (results.variables.length > 0) {
    section('VARIABLES');
    console.log('');

    // Group by status for a clear display
    const ok      = results.variables.filter((v) => v.status === 'ok');
    const missing = results.variables.filter((v) => v.status === 'missing');
    const empty   = results.variables.filter((v) => v.status === 'empty');
    const dupes   = results.duplicates;

    ok.forEach((v) =>      log(`${S.ok}   ${v.key}`));
    missing.forEach((v) => log(`${S.err}  ${v.key} ${chalk.red('(missing from .env)')}`));
    empty.forEach((v) =>   log(`${S.warn} ${v.key} ${chalk.yellow('(empty value)')}`));

    if (results.extra.length > 0) {
      console.log('');
      log(chalk.gray(`Extra variables in .env (not in .env.example):`));
      results.extra.forEach((k) => log(`${S.info} ${k} ${chalk.gray('(not in .env.example)')}`));
    }

    if (dupes.length > 0) {
      console.log('');
      dupes.forEach((k) => log(`${S.warn} ${k} ${chalk.yellow('(duplicate key)')}`));
    }
  }

  console.log('');
  divider('-', 40);

  const missingCount = results.missing.length;
  const warnCount = results.empty.length + results.duplicates.length;
  const extraCount = results.extra.length;

  if (missingCount === 0 && warnCount === 0) {
    log(chalk.green(`✓ All environment variables look good!`));
  } else {
    if (missingCount > 0) log(chalk.red(`Missing variables: ${missingCount}`));
    if (warnCount > 0)    log(chalk.yellow(`Warnings: ${warnCount}`));
    if (extraCount > 0)   log(chalk.cyan(`Extra variables: ${extraCount}`));
  }

  divider('-', 40);
  console.log('');
}
