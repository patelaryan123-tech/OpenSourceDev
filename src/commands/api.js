/**
 * DevKit API Command
 * Generates CRUD API boilerplate for a named resource.
 */

import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { generateApi } from '../generators/apiGenerator.js';
import { success, warn, log, section } from '../utils/logger.js';

export async function runApi(name, options = {}) {
  const { crud = true, noModel = false, cwd = process.cwd() } = options;

  if (!name) {
    console.error(chalk.red('✗ Resource name is required. Example: devkit api user'));
    process.exit(1);
  }

  const spinner = ora(`Generating API boilerplate for "${chalk.cyan(name)}"...`).start();

  try {
    const result = await generateApi(name, {
      crud,
      noModel,
      cwd,
      confirmOverwrite: async (fileLabel) => {
        spinner.stop();
        const { overwrite } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'overwrite',
            message: `File already exists: ${chalk.yellow(fileLabel)}. Overwrite?`,
            default: false,
          },
        ]);
        spinner.start();
        return overwrite;
      },
    });

    spinner.stop();
    console.log('');

    if (result.created.length > 0) {
      section('FILES CREATED');
      result.created.forEach((f) => log(`${chalk.green('✓')} ${f}`));
    }

    if (result.skipped.length > 0) {
      console.log('');
      result.skipped.forEach((f) => log(`${chalk.yellow('⚠')} Skipped (already exists): ${f}`));
    }

    console.log('');
    log(chalk.green('✓ API boilerplate generated successfully!'));
    console.log('');
    log(chalk.cyan('Register your routes in src/app.js:'));
    log(chalk.gray(`  import ${name}Routes from './routes/${name.toLowerCase()}.routes.js';`));
    log(chalk.gray(`  app.use('/api/${name.toLowerCase()}s', ${name}Routes);`));
    console.log('');
  } catch (err) {
    spinner.fail('Generation failed');
    throw err;
  }
}
