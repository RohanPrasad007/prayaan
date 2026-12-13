import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AdvanceReviewDialog } from './advance-review-dialog';
import { advanceReviewIssue } from '../advance-review';

const summary = {
  orderId: 'order-a',
  orderVersion: 2,
  status: 'PLACED',
  advanceSchedule: 'UPFRONT_20_TOTAL',
  goodsSubtotalMinor: '100000',
  freightTotalMinor: '25000',
  totalMinor: '125000',
  advanceDueMinor: '25000',
} as const;
const consent = () => screen.getByRole('checkbox');
function choose(method: string) {
  fireEvent.change(screen.getByLabelText('Demo payment method'), {
    target: { value: method },
  });
}

it.each(['upi', 'neft', 'rtgs'])(
  'requires explicit %s and approval; opening, selecting and closing never submit',
  async (method) => {
    const submit = vi.fn().mockResolvedValue(undefined),
      close = vi.fn();
    render(
      <AdvanceReviewDialog
        open
        onOpenChange={close}
        scope="buyer:order-a"
        contextLabel="Existing order"
        summary={summary}
        onConfirm={submit}
      />,
    );
    const confirm = screen.getByRole('button', {
      name: /Confirm simulated advance/,
    });
    expect(confirm).toBeDisabled();
    fireEvent.click(consent());
    expect(confirm).toBeDisabled();
    choose(method);
    expect(consent()).not.toBeChecked();
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(consent());
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(submit).toHaveBeenCalledExactlyOnceWith(method));
    await waitFor(() => expect(consent()).not.toBeChecked());
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).toHaveBeenCalledWith(false);
    expect(submit).toHaveBeenCalledOnce();
  },
);

it('invalidates approval for method, freight, version, order, mode and account changes and clears selection after closing', () => {
  const submit = vi.fn(),
    props = {
      open: true,
      onOpenChange: vi.fn(),
      scope: 'a',
      contextLabel: 'Order',
      summary,
      onConfirm: submit,
    };
  const view = render(<AdvanceReviewDialog {...props} />);
  choose('neft');
  fireEvent.click(consent());
  choose('rtgs');
  expect(consent()).not.toBeChecked();
  fireEvent.click(consent());
  view.rerender(
    <AdvanceReviewDialog
      {...props}
      summary={{ ...summary, freightTotalMinor: '24000' }}
    />,
  );
  expect(consent()).not.toBeChecked();
  fireEvent.click(consent());
  view.rerender(
    <AdvanceReviewDialog
      {...props}
      summary={{ ...summary, orderVersion: 3 }}
    />,
  );
  expect(consent()).not.toBeChecked();
  fireEvent.click(consent());
  view.rerender(<AdvanceReviewDialog {...props} scope="b" />);
  expect(consent()).not.toBeChecked();
  expect(screen.getByLabelText('Demo payment method')).toHaveValue('');
  choose('upi');
  fireEvent.click(consent());
  view.rerender(
    <AdvanceReviewDialog
      {...props}
      scope="b"
      summary={{ ...summary, orderId: 'order-b' }}
    />,
  );
  expect(consent()).not.toBeChecked();
  view.rerender(<AdvanceReviewDialog {...props} bankMode />);
  expect(consent()).not.toBeChecked();
  expect(
    screen.queryByLabelText('Demo payment method'),
  ).not.toBeInTheDocument();
  view.rerender(<AdvanceReviewDialog {...props} open={false} />);
  view.rerender(<AdvanceReviewDialog {...props} />);
  expect(consent()).not.toBeChecked();
  expect(screen.getByLabelText('Demo payment method')).toHaveValue('');
  expect(submit).not.toHaveBeenCalled();
});

it('shows a historical scheduled amount without converting it to 20% and preserves exact large paise', () => {
  const historical = {
    ...summary,
    advanceSchedule: 'LEGACY_GOODS_20_FREIGHT_FULL' as const,
    advanceDueMinor: '45000',
  };
  const props = {
    open: true,
    onOpenChange: vi.fn(),
    scope: 'a',
    contextLabel: 'Order',
    onConfirm: vi.fn(),
  };
  const view = render(<AdvanceReviewDialog {...props} summary={historical} />);
  expect(screen.getByText('₹450.00')).toBeVisible();
  expect(screen.getByText('₹800.00')).toBeVisible();
  expect(screen.getByText(/not recalculated as 20%/)).toBeVisible();
  view.rerender(
    <AdvanceReviewDialog
      {...props}
      summary={{
        ...historical,
        goodsSubtotalMinor: '900719925474099301',
        freightTotalMinor: '99',
        totalMinor: '900719925474099400',
        advanceDueMinor: '900719925474099301',
      }}
    />,
  );
  expect(screen.getAllByText('₹0.99')).toHaveLength(2);
  expect(
    screen.getByRole('button', { name: /Confirm simulated/ }),
  ).toHaveTextContent(/\.01/);
});

it.each([undefined, '-1', '1.5', 'NaN'])(
  'blocks malformed authoritative amounts (%s) without a zero fallback',
  (amount) => {
    render(
      <AdvanceReviewDialog
        open
        onOpenChange={vi.fn()}
        scope="a"
        contextLabel="Order"
        summary={{ ...summary, advanceDueMinor: amount }}
        onConfirm={vi.fn()}
      />,
    );
    choose('neft');
    fireEvent.click(consent());
    expect(screen.getByRole('alert')).toHaveTextContent(
      /totals are incomplete/,
    );
    expect(
      screen.getByRole('button', { name: /Confirm simulated/ }),
    ).toBeDisabled();
  },
);

it('rejects inconsistent totals and missing freight', () => {
  expect(advanceReviewIssue({ ...summary, advanceDueMinor: '125001' })).toMatch(
    /inconsistent/,
  );
  expect(advanceReviewIssue({ ...summary, totalMinor: '24999' })).toMatch(
    /inconsistent/,
  );
  expect(
    advanceReviewIssue({
      ...summary,
      missingFreightConsignmentIds: ['missing'],
    }),
  ).toMatch(/freight is unavailable/);
});
