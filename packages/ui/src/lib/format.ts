type IndianLocale = 'en-IN' | 'hi-IN' | 'kn-IN';
// Catalogue quantities use scale 4; currency has its own precision.
const numberOptions: Intl.NumberFormatOptions = {
  maximumFractionDigits: 4,
};
const rupeeOptions: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
};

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
const formats = Object.fromEntries(
  (['en-IN', 'hi-IN', 'kn-IN'] as const).map((locale) => [
    locale,
    {
      number: new Intl.NumberFormat(locale, numberOptions),
      rupees: new Intl.NumberFormat(locale, rupeeOptions),
      date: new Intl.DateTimeFormat(locale, dateOptions),
      time: new Intl.DateTimeFormat(locale, timeOptions),
      dateTime: new Intl.DateTimeFormat(locale, {
        ...dateOptions,
        ...timeOptions,
      }),
    },
  ]),
) as Record<
  IndianLocale,
  {
    number: Intl.NumberFormat;
    rupees: Intl.NumberFormat;
    date: Intl.DateTimeFormat;
    time: Intl.DateTimeFormat;
    dateTime: Intl.DateTimeFormat;
  }
>;

function validInstant(value: Date | string | number): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function formatQuantity(
  value: number,
  locale: IndianLocale = 'en-IN',
): string {
  return Number.isFinite(value) ? formats[locale].number.format(value) : '—';
}

/** Accepts rupees, not paise. Use the domain's minor-unit conversion first. */
export function formatInr(
  value: number,
  locale: IndianLocale = 'en-IN',
): string {
  return Number.isFinite(value) ? formats[locale].rupees.format(value) : '—';
}

/** Formats an instant in India Standard Time regardless of the viewer's device zone. */
export function formatIndiaDateTime(
  value: Date | string | number,
  locale: IndianLocale = 'en-IN',
): string {
  const date = validInstant(value);
  return date ? formats[locale].dateTime.format(date) : '—';
}

export function formatIndiaDate(
  value: Date | string | number,
  locale: IndianLocale = 'en-IN',
): string {
  const date = validInstant(value);
  return date ? formats[locale].date.format(date) : '—';
}

export function formatIndiaTime(
  value: Date | string | number,
  locale: IndianLocale = 'en-IN',
): string {
  const date = validInstant(value);
  return date ? formats[locale].time.format(date) : '—';
}
