import { describe, it, expect } from 'vitest';
import { generateApi } from '../src/generators/apiGenerator.js';

describe('api generator', () => {
  it('should export generateApi', () => {
    expect(typeof generateApi).toBe('function');
  });
});
