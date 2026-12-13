import { expect, it } from 'vitest';
import { mapTransactionFromDb } from './subscription.mapper';

const row = {
  id: '12345678-1234-4234-8234-123456789abc',
  subscription_id: '87654321-1234-4234-8234-123456789abc',
  method: 'UPI_SIMULATED',
  amount_minor: 89900,
  status: 'SUCCEEDED_DEMO',
  created_at: '2026-12-04T06:00:00.000Z',
};

it('maps the recorded backend transaction without inventing payment fields', () => {
  const transaction = mapTransactionFromDb(row);
  expect(transaction.status).toBe('CONFIRMED');
  expect(transaction.amountMinor).toBe(89900);
  expect(transaction.subscriptionId).toBe(row.subscription_id);
  expect(transaction.publicRef).toBe('SW-PAY-9abc');
});

it.each(['status', 'amount_minor', 'subscription_id', 'method', 'created_at'])(
  'rejects a backend transaction missing %s',
  (field) => {
    expect(() => mapTransactionFromDb({ ...row, [field]: undefined })).toThrow(
      /Invalid subscription transaction/,
    );
  },
);

it('accepts a recorded zero amount without substituting the plan price', () => {
  const transaction = mapTransactionFromDb({ ...row, amount_minor: 0 });
  expect(transaction.amountMinor).toBe(0);
});
