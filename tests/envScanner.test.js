import { describe, it, expect } from 'vitest';
import { scanEnv } from '../src/scanners/envScanner.js';

describe('env scanner', () => {
  it('should export scanEnv', () => {
    expect(typeof scanEnv).toBe('function');
  });
});
