/**
 * DevKit API Generator
 * Generates CRUD boilerplate: controller, route, service, model.
 */

import path from 'path';
import { fileExists, writeFile, ensureDir } from '../utils/filesystem.js';
import { loadConfig } from '../utils/config.js';

/**
 * Capitalize the first letter of a string.
 */
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Lowercase the first letter of a string.
 */
function lower(str) {
  return str.charAt(0).toLowerCase() + str.slice(1);
}

// ─── Template Generators ───────────────────────────────────────────────────

function generateController(name) {
  const Name = capitalize(name);
  const name_ = lower(name);

  return `import { ${Name}Service } from '../services/${name_}.service.js';

/**
 * ${Name} Controller
 * Handles HTTP request/response logic for ${Name} resources.
 */

export const getAll${Name}s = async (req, res) => {
  try {
    const items = await ${Name}Service.getAll();
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const get${Name}ById = async (req, res) => {
  try {
    const item = await ${Name}Service.getById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: '${Name} not found' });
    }
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const create${Name} = async (req, res) => {
  try {
    const item = await ${Name}Service.create(req.body);
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const update${Name} = async (req, res) => {
  try {
    const item = await ${Name}Service.update(req.params.id, req.body);
    if (!item) {
      return res.status(404).json({ success: false, message: '${Name} not found' });
    }
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const delete${Name} = async (req, res) => {
  try {
    const deleted = await ${Name}Service.remove(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: '${Name} not found' });
    }
    res.json({ success: true, message: '${Name} deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
`;
}

function generateRoute(name) {
  const Name = capitalize(name);
  const name_ = lower(name);

  return `import { Router } from 'express';
import {
  getAll${Name}s,
  get${Name}ById,
  create${Name},
  update${Name},
  delete${Name},
} from '../controllers/${name_}.controller.js';

const router = Router();

/**
 * ${Name} Routes
 * Base path: /api/${name_}s
 */

router.get('/', getAll${Name}s);
router.get('/:id', get${Name}ById);
router.post('/', create${Name});
router.put('/:id', update${Name});
router.delete('/:id', delete${Name});

export default router;
`;
}

function generateService(name) {
  const Name = capitalize(name);
  const name_ = lower(name);

  return `/**
 * ${Name} Service
 * Business logic layer for ${Name} operations.
 * Replace the in-memory store with your actual database/ORM calls.
 */

// In-memory store (replace with DB calls)
let items = [];
let nextId = 1;

export const ${Name}Service = {
  /**
   * Get all ${name_}s.
   */
  async getAll() {
    return items;
  },

  /**
   * Get a single ${name_} by ID.
   */
  async getById(id) {
    return items.find((item) => item.id === Number(id)) || null;
  },

  /**
   * Create a new ${name_}.
   */
  async create(data) {
    const item = { id: nextId++, ...data, createdAt: new Date().toISOString() };
    items.push(item);
    return item;
  },

  /**
   * Update an existing ${name_} by ID.
   */
  async update(id, data) {
    const index = items.findIndex((item) => item.id === Number(id));
    if (index === -1) return null;
    items[index] = { ...items[index], ...data, updatedAt: new Date().toISOString() };
    return items[index];
  },

  /**
   * Remove a ${name_} by ID.
   */
  async remove(id) {
    const index = items.findIndex((item) => item.id === Number(id));
    if (index === -1) return null;
    const [removed] = items.splice(index, 1);
    return removed;
  },
};
`;
}

function generateModel(name) {
  const Name = capitalize(name);
  const name_ = lower(name);

  return `/**
 * ${Name} Model
 * Data structure definition for ${Name}.
 *
 * Replace this with your actual ORM model (Mongoose, Sequelize, Prisma, etc.)
 */

/**
 * Example Mongoose schema (uncomment and configure if using MongoDB):
 *
 * import mongoose from 'mongoose';
 *
 * const ${name_}Schema = new mongoose.Schema(
 *   {
 *     name: { type: String, required: true, trim: true },
 *     description: { type: String },
 *     createdAt: { type: Date, default: Date.now },
 *   },
 *   { timestamps: true }
 * );
 *
 * export const ${Name} = mongoose.model('${Name}', ${name_}Schema);
 */

/**
 * ${Name} data shape reference:
 * {
 *   id:          number | string
 *   name:        string
 *   description: string
 *   createdAt:   string (ISO 8601)
 *   updatedAt:   string (ISO 8601)
 * }
 */

export const ${Name}Schema = {
  id: 'number',
  name: 'string',
  description: 'string',
  createdAt: 'string',
  updatedAt: 'string',
};
`;
}

// ─── Main Generator ────────────────────────────────────────────────────────

/**
 * Generate API boilerplate files for the given resource name.
 *
 * @param {string} name - Resource name (e.g., "user", "product")
 * @param {object} options
 * @param {boolean} options.crud - Generate full CRUD (default true)
 * @param {boolean} options.noModel - Skip model generation
 * @param {string} options.cwd - Target directory
 * @param {Function} options.confirmOverwrite - Async fn(path) => boolean
 */
export async function generateApi(name, options = {}) {
  const {
    crud = true,
    noModel = false,
    cwd = process.cwd(),
    confirmOverwrite = async () => false,
  } = options;

  const config = await loadConfig(cwd);
  const apiDir = path.join(cwd, config.apiDirectory || 'src');
  const name_ = lower(name);

  const filesToGenerate = [
    {
      path: path.join(apiDir, 'controllers', `${name_}.controller.js`),
      content: generateController(name_),
      label: `controllers/${name_}.controller.js`,
    },
    {
      path: path.join(apiDir, 'routes', `${name_}.routes.js`),
      content: generateRoute(name_),
      label: `routes/${name_}.routes.js`,
    },
    {
      path: path.join(apiDir, 'services', `${name_}.service.js`),
      content: generateService(name_),
      label: `services/${name_}.service.js`,
    },
  ];

  if (!noModel) {
    filesToGenerate.push({
      path: path.join(apiDir, 'models', `${name_}.model.js`),
      content: generateModel(name_),
      label: `models/${name_}.model.js`,
    });
  }

  const created = [];
  const skipped = [];

  for (const file of filesToGenerate) {
    const exists = await fileExists(file.path);
    if (exists) {
      const shouldOverwrite = await confirmOverwrite(file.label);
      if (!shouldOverwrite) {
        skipped.push(file.label);
        continue;
      }
    }
    await writeFile(file.path, file.content);
    created.push(file.label);
  }

  return { created, skipped };
}
