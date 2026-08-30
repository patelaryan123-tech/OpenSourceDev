import { describe, it, expect } from 'vitest';
import { scanSecrets } from '../src/scanners/secretScanner.js';

describe('secret scanner', () => {
  it('should export scanSecrets', () => {
    expect(typeof scanSecrets).toBe('function');
  });
});
