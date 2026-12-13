/**
 * Shared primitives and domain helpers for VT fleet models.
 */

export type UUID = string;
export type ISODateString = string;
export type CurrencyCode = 'INR';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  landmark?: string;
  coordinates?: Coordinates;
}

export interface DateRange {
  start: ISODateString;
  end: ISODateString;
}

/**
 * Monetary representation: stored in minor currency units (paise/cents)
 * to avoid floating-point rounding issues, with a helper for display formatting.
 */
export interface Money {
  minor: number;
  currency: CurrencyCode;
  formatted?: string;
}

export function formatINR(minorAmount: number): string {
  const rupees = Math.round(minorAmount / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
}
