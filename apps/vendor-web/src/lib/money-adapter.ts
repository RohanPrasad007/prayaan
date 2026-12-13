/**
 * Safe conversion between whole Rupees (UI) and INR Paise Minor Units (API)
 * Uses BigInt to prevent IEEE-754 floating point precision errors.
 */

export function rupeesToMinor(rupees: string | number): number {
  const text = String(rupees).trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error("Enter rupees with at most two decimal places");
  
  const paise = BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  if (paise > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Amount is too large for safe integer boundary");
  }
  return Number(paise);
}

export function minorToRupees(minor: string | number | null | undefined): number {
  if (minor === null || minor === undefined) return 0;
  const str = String(minor).trim();
  if (!/^\d+$/.test(str)) return 0;
  
  const value = BigInt(str);
  const rupeesWhole = value / 100n;
  const paiseRemainder = value % 100n;
  return Number(`${rupeesWhole}.${String(paiseRemainder).padStart(2, "0")}`);
}

export function formatINR(minorOrRupees: number | string, isMinor = false): string {
  const val = isMinor ? minorToRupees(minorOrRupees) : Number(minorOrRupees);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(val);
}

