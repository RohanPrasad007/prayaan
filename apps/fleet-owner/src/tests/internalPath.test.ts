import { describe, expect, it } from 'vitest';
import { getInternalPath } from '@/lib/internalPath';

describe('internal navigation targets', () => {
  it('preserves local paths and query strings', () => {
    expect(getInternalPath('/vehicles/123?tab=documents')).toBe('/vehicles/123?tab=documents');
  });

  it.each([
    'javascript:alert(1)',
    'https://example.com/vehicles',
    '//example.com/vehicles',
    '/\\example.com/vehicles',
    '/vehicles\njavascript:alert(1)',
  ])('rejects an unsafe target: %s', (target) => {
    expect(getInternalPath(target)).toBeNull();
  });
});
