import { describe, it, expect } from 'vitest';
import { generateComponent } from '../src/generators/componentGenerator.js';

describe('component generator', () => {
  it('should export generateComponent', () => {
    expect(typeof generateComponent).toBe('function');
  });
});
