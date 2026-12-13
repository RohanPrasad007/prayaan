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
