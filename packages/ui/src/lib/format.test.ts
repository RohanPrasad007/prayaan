import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatIndiaDate,
  formatIndiaDateTime,
  formatIndiaTime,
  formatInr,
  formatQuantity,
} from './format.ts';

test('Indian grouping and rupees are consistent', () => {
  assert.equal(formatQuantity(1234567.5), '12,34,567.5');
  assert.equal(formatQuantity(1234567.1234), '12,34,567.1234');
  assert.equal(formatQuantity(0.001), '0.001');
  assert.equal(formatInr(1234567.5), '₹12,34,567.5');
  assert.equal(formatInr(0), '₹0');
});

test('invalid quantities and instants show a safe placeholder', () => {
  assert.equal(formatQuantity(Number.NaN), '—');
  assert.equal(formatInr(Number.POSITIVE_INFINITY), '—');
  assert.equal(formatIndiaDateTime('not a date'), '—');
  assert.equal(formatIndiaTime(new Date(Number.NaN)), '—');
});

test('instants display in Asia/Kolkata even when they cross a UTC date', () => {
  const instant = '2026-01-01T22:00:00.000Z';
  assert.match(formatIndiaDate(instant), /02 Jan 2026/);
  assert.match(formatIndiaTime(instant), /03:30/);
  assert.match(formatIndiaDateTime(instant), /02 Jan 2026.*03:30/);
});

test('Hindi and Kannada presentation keeps Indian currency precision and the India date boundary', () => {
  const instant = '2026-01-01T22:00:00.000Z';
  for (const locale of ['hi-IN', 'kn-IN'] as const) {
    assert.equal(
      formatQuantity(1234567.1234, locale),
      new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(
        1234567.1234,
      ),
    );
    assert.equal(
      formatInr(1234567.5, locale),
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(1234567.5),
    );
    assert.equal(
      formatIndiaDate(instant, locale),
      new Intl.DateTimeFormat(locale, {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date(instant)),
    );
    assert.match(formatIndiaTime(instant, locale), /03:30/);
    assert.notEqual(formatIndiaDate(instant, locale), formatIndiaDate(instant));
    assert.equal(formatIndiaDate('invalid', locale), '—');
  }
});
