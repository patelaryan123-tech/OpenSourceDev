/**
 * DevKit Component Command
 * Generates a React functional component in JSX or TSX.
 */

import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { generateComponent } from '../generators/componentGenerator.js';
import { success, log, section } from '../utils/logger.js';

export async function runComponent(name, options = {}) {
  const { typescript = false, cwd = process.cwd() } = options;

  if (!name) {
    console.error(chalk.red('✗ Component name is required. Example: devkit component Navbar'));
    process.exit(1);
  }

  const spinner = ora(`Generating React component "${chalk.cyan(name)}"...`).start();

  try {
    const result = await generateComponent(name, {
      typescript,
      cwd,
      confirmOverwrite: async (fileLabel) => {
        spinner.stop();
        const { overwrite } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'overwrite',
            message: `Component already exists: ${chalk.yellow(fileLabel)}. Overwrite?`,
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
      console.log('');
      log(chalk.green('✓ Component generated successfully!'));
      console.log('');
      log(chalk.cyan('Import it in your app:'));
      const ext = typescript ? 'tsx' : 'jsx';
      const componentName = name.charAt(0).toUpperCase() + name.slice(1);
      log(chalk.gray(`  import ${componentName} from './components/${componentName}';`));
    }

    if (result.skipped.length > 0) {
      result.skipped.forEach((f) => log(`${chalk.yellow('⚠')} Skipped (already exists): ${f}`));
    }

    console.log('');
  } catch (err) {
    spinner.fail('Component generation failed');
    throw err;
  }
}
