import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { config } from './config.js';
import { ApiError } from './errors.js';

function key(hex = config.BANK_DETAILS_ENCRYPTION_KEY): Buffer {
  if (!hex)
    throw new ApiError(
      503,
      'BANK_DETAILS_UNAVAILABLE',
      'Bank instruction encryption is not configured',
    );
  return Buffer.from(hex, 'hex');
}

export function encryptBankAccount(
  account: string,
  businessId: string,
  keyHex?: string,
): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(keyHex), iv);
  cipher.setAAD(Buffer.from(businessId));
  const encrypted = Buffer.concat([
    cipher.update(account, 'utf8'),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted]
    .map((part) => part.toString('base64url'))
    .join('.');
}

export function decryptBankAccount(
  value: string,
  businessId: string,
  keyHex?: string,
): string {
  const [iv, tag, encrypted] = value.split('.');
  if (!iv || !tag || !encrypted)
    throw new ApiError(
      500,
      'BANK_DETAILS_CORRUPT',
      'Bank details could not be read',
    );
  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key(keyHex),
      Buffer.from(iv, 'base64url'),
    );
    decipher.setAAD(Buffer.from(businessId));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(encrypted, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new ApiError(
      503,
      'BANK_DETAILS_UNAVAILABLE',
      'Bank details could not be read',
    );
  }
}
