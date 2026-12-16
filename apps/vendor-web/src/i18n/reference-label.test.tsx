import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { VtLanguageProvider } from '@vt/i18n/react';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { SearchableSelect } from '@/features/listings/components/searchable-taxonomy-select';
import { sourceTaxonomy } from '@/test/fixtures/full-taxonomy';
import { SUPPORTED_UNITS } from '@/lib/constants';
import { createReferenceLabel, referenceResources } from './reference';

it('covers the full physical reference catalogue and units while leaving unknown source records unchanged', () => {
  const expected = [
    ...new Set([
      ...sourceTaxonomy
        .filter((row) => row.category !== 'Business services (non-physical)')
        .flatMap((row) => [row.category, row.subcategory, row.name]),
      ...SUPPORTED_UNITS,
      'Other',
    ]),
  ].sort();
  for (const language of ['en', 'hi', 'kn'] as const) {
    const labels: Readonly<Record<string, string>> =
      referenceResources[language];
    expect(Object.keys(labels).sort()).toEqual(expected);
    for (const label of Object.values(labels))
      expect(label.trim()).not.toBe('');
    expect(createReferenceLabel(language)('Original customer [name].')).toBe(
      'Original customer [name].',
    );
  }
});

it('searches regional labels and keeps submitted values, typed searches and selection callbacks original across language switches', () => {
  const changed = vi.fn();
  function Form() {
    const [value, setValue] = useState('');
    return (
      <>
        <LanguageSelector />
        <SearchableSelect
          options={['Charging products', 'Other']}
          value={value}
          placeholder="Choose reference"
          translateOptions
          onChange={(next) => {
            setValue(next);
            changed(next);
          }}
        />
        <output data-testid="original-value">{value}</output>
      </>
    );
  }
  render(
    <VtLanguageProvider
      storage={{ getItem: async () => null, setItem: async () => {} }}
    >
      <Form />
    </VtLanguageProvider>,
  );
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'hi' },
  });
  const input = screen.getByRole('combobox', { name: 'Choose reference' });
  fireEvent.focus(input);
  const hindi = createReferenceLabel('hi')('Charging products');
  fireEvent.change(input, { target: { value: hindi } });
  fireEvent.click(screen.getByRole('option', { name: hindi }));
  expect(changed).toHaveBeenCalledExactlyOnceWith('Charging products');
  expect(screen.getByTestId('original-value')).toHaveTextContent(
    'Charging products',
  );
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: hindi } });
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'kn' },
  });
  expect(input).toHaveValue(hindi);
  expect(changed).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(input).toHaveValue(createReferenceLabel('kn')('Charging products'));
  expect(screen.getByTestId('original-value')).toHaveTextContent(
    'Charging products',
  );
});
