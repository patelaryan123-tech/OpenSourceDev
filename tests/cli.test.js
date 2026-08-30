import { describe, it, expect } from 'vitest';
import { program } from '../src/index.js';

describe('CLI program', () => {
  it('should export program', () => {
    expect(program.name()).toBe('devkit');
  });
});
