// Catalogue quantities use scale 4; currency has its own precision.
const indianNumber = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 4,
});
const indianRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateOptions: Intl.DateTimeFormatOptions = {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
};

const timeOptions: Intl.DateTimeFormatOptions = {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
};
const indiaDate = new Intl.DateTimeFormat('en-IN', dateOptions);
const indiaTime = new Intl.DateTimeFormat('en-IN', timeOptions);
const indiaDateTime = new Intl.DateTimeFormat('en-IN', {
  ...dateOptions,
  ...timeOptions,
});

function validInstant(value: Date | string | number): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function formatQuantity(value: number): string {
  return Number.isFinite(value) ? indianNumber.format(value) : '—';
}

/** Accepts rupees, not paise. Use the domain's minor-unit conversion first. */
export function formatInr(value: number): string {
  return Number.isFinite(value) ? indianRupees.format(value) : '—';
}

/** Formats an instant in India Standard Time regardless of the viewer's device zone. */
export function formatIndiaDateTime(value: Date | string | number): string {
  const date = validInstant(value);
  return date ? indiaDateTime.format(date) : '—';
}

export function formatIndiaDate(value: Date | string | number): string {
  const date = validInstant(value);
  return date ? indiaDate.format(date) : '—';
}

export function formatIndiaTime(value: Date | string | number): string {
  const date = validInstant(value);
  return date ? indiaTime.format(date) : '—';
}
