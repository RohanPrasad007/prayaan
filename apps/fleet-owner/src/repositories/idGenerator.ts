/**
 * Centralized Identifier & Public Reference Generator
 * Generates uniform, collision-resistant IDs and user-facing references.
 */

export class IdGenerator {
  /**
   * Generates a consistent record identifier with optional entity prefix.
   * Example: `generateId('tr')` -> `tr-1730419200000-8472`
   */
  static generateId(prefix: string = 'rec'): string {
    const timestamp = Date.now();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${timestamp}-${randomSuffix}`;
  }

  /**
   * Generates a formatted public reference.
   * Example: `generatePublicRef('TR', 145)` -> `TR-2026-0145`
   */
  static generatePublicRef(entityPrefix: string, sequenceNumber?: number): string {
    const year = new Date().getFullYear();
    const seq = sequenceNumber ?? Math.floor(100 + Math.random() * 900);
    const padded = String(seq).padStart(4, '0');
    return `${entityPrefix.toUpperCase()}-${year}-${padded}`;
  }

  /**
   * Generates a payment reference.
   * Example: `generatePaymentRef()` -> `SW-PAY-4891`
   */
  static generatePaymentRef(): string {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `SW-PAY-${rand}`;
  }
}

