import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { CarrierQuoteForm, type CarrierQuoteInput } from './quote-form';

afterEach(cleanup);

function futureLocalDateTime() {
  const date = new Date(Date.now() + 60 * 60_000);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fillRequiredFields(amount: string, expiry = futureLocalDateTime()) {
  fireEvent.change(screen.getByLabelText('Price in rupees'), {
    target: { value: amount },
  });
  fireEvent.change(screen.getByLabelText('Expires at'), {
    target: { value: expiry },
  });
  fireEvent.change(screen.getByLabelText('Included services and terms'), {
    target: { value: '  Road transport and unloading  ' },
  });
}

describe('CarrierQuoteForm', () => {
  it('blocks amounts the API cannot accept and a missing expiry', async () => {
    const onSubmit = vi.fn<(input: CarrierQuoteInput) => Promise<void>>();
    render(
      <CarrierQuoteForm
        invitationId="one"
        revisingAccepted={false}
        onSubmit={onSubmit}
      />,
    );

    fillRequiredFields('12.345', '');
    fireEvent.click(
      screen.getByRole('button', { name: 'Submit carrier quote' }),
    );

    expect(
      await screen.findByText(
        'Enter a positive amount with at most two decimal places.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Set an expiry more than five minutes from now.'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Price in rupees'),
    ).toHaveAccessibleDescription(
      'Enter a positive amount with at most two decimal places.',
    );
    expect(screen.getByLabelText('Expires at')).toHaveAccessibleDescription(
      'Set an expiry more than five minutes from now.',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('requires a reason when revising an accepted quote', async () => {
    const onSubmit = vi.fn<(input: CarrierQuoteInput) => Promise<void>>();
    render(
      <CarrierQuoteForm
        invitationId="two"
        revisingAccepted
        onSubmit={onSubmit}
      />,
    );

    fillRequiredFields('500.00');
    fireEvent.click(
      screen.getByRole('button', { name: 'Submit carrier quote' }),
    );

    expect(
      await screen.findByText(
        'Explain why an accepted quote is being revised.',
      ),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects amounts above the API minor-unit limit', async () => {
    const onSubmit = vi.fn<(input: CarrierQuoteInput) => Promise<void>>();
    render(
      <CarrierQuoteForm
        invitationId="limit"
        revisingAccepted={false}
        onSubmit={onSubmit}
      />,
    );

    fillRequiredFields('10000000000');
    fireEvent.click(
      screen.getByRole('button', { name: 'Submit carrier quote' }),
    );

    expect(
      await screen.findByText(
        'Enter a positive amount with at most two decimal places.',
      ),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits exact minor units and normalized fields once', async () => {
    const onSubmit = vi.fn(async (_input: CarrierQuoteInput) => {});
    render(
      <CarrierQuoteForm
        invitationId="three"
        revisingAccepted
        onSubmit={onSubmit}
      />,
    );

    const expiry = futureLocalDateTime();
    fillRequiredFields('9999999999.99', expiry);
    fireEvent.change(screen.getByLabelText('Revision reason'), {
      target: { value: '  Updated route  ' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Submit carrier quote' }),
    );

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      amountMinor: '999999999999',
      expiresAt: new Date(expiry).toISOString(),
      terms: 'Road transport and unloading',
      reason: 'Updated route',
    });
  });
  it('uses shared controls, keeps native form submission and exposes pending state', async () => {
    let finish!: () => void;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <CarrierQuoteForm
        invitationId="pending"
        revisingAccepted
        onSubmit={onSubmit}
      />,
    );
    fillRequiredFields('1250.50');
    fireEvent.change(screen.getByLabelText('Revision reason'), {
      target: { value: 'Route changed' },
    });
    for (const label of ['Price in rupees', 'Expires at', 'Revision reason']) {
      expect(screen.getByLabelText(label)).toHaveAttribute(
        'data-slot',
        'input',
      );
    }
    expect(
      screen.getByLabelText('Included services and terms'),
    ).toHaveAttribute('data-slot', 'textarea');
    const button = screen.getByRole('button', { name: 'Submit carrier quote' });
    expect(button).toHaveAttribute('data-slot', 'button');
    expect(button).toHaveAttribute('type', 'submit');
    expect(screen.getByLabelText('Price in rupees')).not.toHaveAttribute(
      'aria-describedby',
    );
    // Exercise the native submit path used by keyboard submission as well as clicks.
    fireEvent.submit(button.closest('form')!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(
      screen.getByRole('button', { name: 'Sending quote…' }),
    ).toBeDisabled();
    finish();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Submit carrier quote' }),
      ).toBeEnabled(),
    );
  });
});
