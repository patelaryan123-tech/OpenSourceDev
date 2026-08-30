import { describe, it, expect, vi } from 'vitest';
import { runInit } from '../src/commands/init.js';
import inquirer from 'inquirer';

vi.mock('inquirer');
vi.mock('ora', () => ({
  default: () => ({ start: () => ({ succeed: vi.fn(), fail: vi.fn(), stop: vi.fn() }) }),
}));

describe('init command', () => {
  it('should export runInit', () => {
    expect(typeof runInit).toBe('function');
  });
});
