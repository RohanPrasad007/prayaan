import type { ReactNode } from 'react';
import { useVehicleMessages } from '@/i18n/vehicles';
export function VehicleFormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 space-y-4 rounded-card border border-line bg-white p-4 shadow-sm sm:p-6">
      <legend className="px-2 font-archivo text-lg font-bold text-ink">
        {title}
      </legend>
      {description && (
        <p className="text-sm leading-6 text-ink-muted">{description}</p>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {children}
      </div>
    </fieldset>
  );
}
export function PayloadConversion({ value }: { value: string }) {
  const { t, locale } = useVehicleMessages();
  const tonnes = Number(value),
    kg = tonnes * 1000;
  if (!value.trim() || !Number.isFinite(kg) || tonnes <= 0) return null;
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });
  return (
    <p className="mt-1 text-sm text-ink-muted">
      {t('tonnesKg', { tonnes: format.format(tonnes), kg: format.format(kg) })}
    </p>
  );
}
