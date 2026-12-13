import { describe, expect, it } from 'vitest';
import { decryptBankAccount, encryptBankAccount } from './bank-crypto.js';

const key = '3f'.repeat(32);
describe('bank account encryption', () => {
  it('decrypts for the same business and uses a fresh nonce each time', () => {
    const one = encryptBankAccount('123456789012', 'business-a', key);
    const two = encryptBankAccount('123456789012', 'business-a', key);
    expect(one).not.toBe(two);
    expect(one).not.toContain('123456789012');
    expect(decryptBankAccount(one, 'business-a', key)).toBe('123456789012');
  });
  it('rejects a different business and modified ciphertext', () => {
    const value = encryptBankAccount('123456789012', 'business-a', key);
    expect(() => decryptBankAccount(value, 'business-b', key)).toThrow();
    expect(() =>
      decryptBankAccount(`${value.slice(0, -1)}A`, 'business-a', key),
    ).toThrow();
  });
});
