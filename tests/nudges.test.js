import { describe, it, expect } from 'vitest';
import { isFeatureUpdate } from '../src/shared/nudges.js';

describe('isFeatureUpdate', () => {
  it('announces new minor and major versions', () => {
    expect(isFeatureUpdate('2.4.0', '3.0.0')).toBe(true);
    expect(isFeatureUpdate('3.0.2', '3.1.0')).toBe(true);
  });
  it('stays quiet for small fixes, downgrades and junk', () => {
    expect(isFeatureUpdate('3.0.0', '3.0.1')).toBe(false);
    expect(isFeatureUpdate('3.1.0', '3.0.0')).toBe(false);
    expect(isFeatureUpdate(undefined, '3.0.0')).toBe(false);
    expect(isFeatureUpdate('abc', '3.0.0')).toBe(false);
  });
});
