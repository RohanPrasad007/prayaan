import { describe, expect, it } from 'vitest';
import { createTextI18n } from '@vt/i18n';
import { workflowResources, workflowSourceKeys } from './workflows';

describe('integrated workflow presentation', () => {
  it('renders JSX-derived headings as human copy rather than encoded HTML', () => {
    const engine = createTextI18n('en', workflowResources);
    // Runtime source lookup deliberately spans keys with different interpolation contracts.
    const t = engine.getFixedT('en', 'vtVendorWorkflows') as unknown as (
      key: string,
    ) => string;
    for (const source of [
      'Prepare & hand over cargo',
      '2. Goods & freight',
      'Consignment Milestones & Dispatch Timeline',
      'Filter & sort ·',
    ]) {
      expect(t(workflowSourceKeys[source])).toBe(source);
    }
  });

  it('retains original counterpart values in localized guidance', () => {
    const key = workflowSourceKeys['Waiting for {{v0}}'];
    const engine = createTextI18n('en', workflowResources);
    for (const language of ['en', 'hi', 'kn'] as const) {
      const t = engine.getFixedT(language, 'vtVendorWorkflows') as unknown as (
        key: string,
        values: Record<string, string>,
      ) => string;
      const translated = t(key, { v0: 'Original & <counterpart> 007' });
      expect(translated).toContain('Original & <counterpart> 007');
      if (language !== 'en')
        expect(translated).not.toBe('Waiting for Original & <counterpart> 007');
    }
  });
});
