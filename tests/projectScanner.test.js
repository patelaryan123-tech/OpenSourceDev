import { describe, it, expect } from 'vitest';
import { runProjectScan } from '../src/scanners/projectScanner.js';

describe('project scanner', () => {
  it('should export runProjectScan', () => {
    expect(typeof runProjectScan).toBe('function');
  });
});
