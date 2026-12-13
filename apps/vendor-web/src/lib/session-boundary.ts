let generation = 0;
let businessScope: { userId: string; businessId: string } | null = null;

export const vendorSessionGeneration = () => generation;
export function notifyVendorSessionLost(expected: number): void {
  assertVendorSession(expected);
  if (typeof window !== 'undefined')
    window.dispatchEvent(
      new CustomEvent('vt:vendor:session-lost', { detail: expected }),
    );
}
export function retireVendorRequests(): void {
  generation++;
  businessScope = null;
}
export const validatedVendorScope = () => businessScope;
export function bindValidatedVendorScope(
  userId: string,
  businessId: string,
): void {
  businessScope = { userId, businessId };
}
export function assertVendorSession(expected: number): void {
  if (expected !== generation) {
    throw Object.assign(
      new Error(
        'Vendor session changed. Resolve the current account before retrying; check the previous action outcome.',
      ),
      {
        code: 'VENDOR_SESSION_CHANGED',
        status: 0,
      },
    );
  }
}
