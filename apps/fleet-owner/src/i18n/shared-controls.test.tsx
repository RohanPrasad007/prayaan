import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { VtLanguageProvider } from '@vt/i18n/react';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import {
  AddressChangeReview,
  type AddressChangeRequest,
} from '@vt/ui/components/address-change-review';
import { Calendar } from '@vt/ui/components/calendar';
import { createTextI18n, validateCatalog } from '@vt/i18n';
import {
  workflowResources,
  workflowSourceKeys,
} from '../../../../packages/ui/src/i18n/workflows';

it('keeps shared approval drafts and canonical decision payloads intact across all languages', async () => {
  const original = 'Original ಅಂಗಡಿ रमेश <Gate> 001234';
  const request: AddressChangeRequest = {
    id: 'request-A',
    consignment_id: 'original-consignment',
    buyer_business_id: 'business-A',
    trip_id: null,
    initiator_business_id: 'business-A',
    location_side: 'DESTINATION',
    version: 7,
    status: 'PENDING',
    previous_location: { address: original },
    proposed_location: { address: original },
    reason: original,
    created_at: '2026-12-14T00:00:00Z',
    participant_business_ids: ['business-A'],
    participants: [{ id: 'business-A', name: original }],
    decisions: [],
  };
  const onDecision = vi.fn();
  const text = (source: string, language: 'en' | 'hi' | 'kn') =>
    createTextI18n(language, workflowResources).getFixedT(
      language,
      'vtSharedWorkflows',
    )(workflowSourceKeys[source]);
  render(
    <VtLanguageProvider
      storage={{ getItem: async () => null, setItem: async () => {} }}
    >
      <LanguageSelector />
      <AddressChangeReview
        request={request}
        businessId="business-A"
        busy={false}
        onDecision={onDecision}
      />
    </VtLanguageProvider>,
  );
  await waitFor(() =>
    expect(screen.getByTestId('vt-language-selector')).toBeEnabled(),
  );
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: original },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  for (const language of ['hi', 'kn', 'en'] as const) {
    fireEvent.change(screen.getByTestId('vt-language-selector'), {
      target: { value: language },
    });
    await screen.findByRole('button', {
      name: text('Approve for selected business', language),
    });
    expect(screen.getByRole('textbox')).toHaveValue(original);
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getAllByText(original).length).toBeGreaterThan(0);
    expect(onDecision).not.toHaveBeenCalled();
  }
  fireEvent.click(
    screen.getByRole('button', { name: 'Approve for selected business' }),
  );
  expect(onDecision).toHaveBeenCalledExactlyOnceWith('request-A', {
    businessId: 'business-A',
    expectedVersion: 7,
    decision: 'APPROVE',
    note: original,
    acknowledgeInvalidation: true,
  });
  expect(request.status).toBe('PENDING');
});

it('changes calendar labels without changing the selected day or firing selection', async () => {
  const onSelect = vi.fn(),
    selected = new Date(2026, 11, 14);
  render(
    <VtLanguageProvider
      storage={{ getItem: async () => null, setItem: async () => {} }}
    >
      <LanguageSelector />
      <Calendar
        mode="single"
        selected={selected}
        defaultMonth={selected}
        onSelect={onSelect}
      />
    </VtLanguageProvider>,
  );
  await screen.findByRole('button', { name: 'Go to next month' });
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'hi' },
  });
  await screen.findByRole('button', { name: 'अगला महीना देखें' });
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value: 'kn' },
  });
  await screen.findByRole('button', { name: 'ಮುಂದಿನ ತಿಂಗಳಿಗೆ ಹೋಗಿ' });
  expect(onSelect).not.toHaveBeenCalled();
  expect(
    document.querySelectorAll('[data-selected-single="true"]'),
  ).toHaveLength(1);
  expect(selected.getDate()).toBe(14);
});

it('keeps every shared control key and interpolation available in all languages', () => {
  const source = workflowResources.en.vtSharedWorkflows;
  for (const language of ['hi', 'kn'] as const)
    expect(
      validateCatalog(source, workflowResources[language].vtSharedWorkflows),
    ).toEqual([]);
});
