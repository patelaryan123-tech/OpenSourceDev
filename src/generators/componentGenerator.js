/**
 * DevKit Component Generator
 * Generates React functional components in .jsx or .tsx format.
 */

import path from 'path';
import { fileExists, writeFile } from '../utils/filesystem.js';
import { loadConfig } from '../utils/config.js';

/**
 * Capitalize the first letter of a string.
 */
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Generate JSX component content.
 */
function generateJsxComponent(name) {
  return `function ${name}() {
  return (
    <div className="${name.toLowerCase()}-container">
      <h1>${name}</h1>
    </div>
  );
}

export default ${name};
`;
}

/**
 * Generate TSX component content with TypeScript types.
 */
function generateTsxComponent(name) {
  return `interface ${name}Props {
  // Add your props here
}

function ${name}({ ...props }: ${name}Props) {
  return (
    <div className="${name.toLowerCase()}-container">
      <h1>${name}</h1>
    </div>
  );
}

export default ${name};
`;
}

/**
 * Generate the component file content.
 */
function generateComponentContent(name, typescript) {
  if (typescript) {
    return generateTsxComponent(capitalize(name));
  }
  return generateJsxComponent(capitalize(name));
}

/**
 * Generate a React component file.
 *
 * @param {string} name - Component name (e.g., "Navbar", "UserCard")
 * @param {object} options
 * @param {boolean} options.typescript - Generate .tsx instead of .jsx
 * @param {string} options.cwd - Target directory
 * @param {string} options.outputDir - Override output directory
 * @param {Function} options.confirmOverwrite - Async fn(path) => boolean
 * @returns {Promise<{created: string[], skipped: string[]}>}
 */
export async function generateComponent(name, options = {}) {
  const {
    typescript = false,
    cwd = process.cwd(),
    outputDir = null,
    confirmOverwrite = async () => false,
  } = options;

  const config = await loadConfig(cwd);
  const componentName = capitalize(name);
  const extension = typescript ? 'tsx' : (config.componentExtension || 'jsx');
  const componentsDir = outputDir || path.join(cwd, config.componentsDirectory || 'src/components');

  const filePath = path.join(componentsDir, `${componentName}.${extension}`);
  const fileLabel = `${componentName}.${extension}`;

  const created = [];
  const skipped = [];

  const exists = await fileExists(filePath);
  if (exists) {
    const shouldOverwrite = await confirmOverwrite(fileLabel);
    if (!shouldOverwrite) {
      skipped.push(fileLabel);
      return { created, skipped, filePath };
    }
  }

  const content = generateComponentContent(componentName, typescript);
  await writeFile(filePath, content);
  created.push(fileLabel);

  return { created, skipped, filePath };
}
