'use client';
import { useMemo } from 'react';
import { indianLocales } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';
import { isRecordField, isRecordType, isBankRecordState } from './records';
import { isQueueState } from './queues';
export function useRecordPresentation() {
  const { t, language } = useVtNamespace('vtAdminRecords');
  const { t: queueText } = useVtNamespace('vtAdminQueues');
  const dates = useMemo(
    () =>
      new Intl.DateTimeFormat(indianLocales[language], {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }),
    [language],
  );
  const numbers = useMemo(
    () => new Intl.NumberFormat(indianLocales[language]),
    [language],
  );
  const original = (value: unknown) => (value == null ? '—' : String(value));
  const date = (value: unknown) =>
    typeof value === 'string' && Number.isFinite(Date.parse(value))
      ? dates.format(new Date(value))
      : original(value);
  const number = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value)
      ? numbers.format(value)
      : original(value);
  const status = (value: unknown) =>
    typeof value === 'string' && isQueueState(value)
      ? queueText(`states.${value}`)
      : value == null
        ? '—'
        : queueText('unknownStatus', { code: String(value) });
  return {
    t,
    language,
    date,
    number,
    original,
    status,
    bankStatus: (value: unknown) =>
      typeof value === 'string' && isBankRecordState(value)
        ? t(`bankStates.${value}`)
        : status(value),
    field: (key: string) =>
      isRecordField(key) ? t(`fields.${key}`) : t('technical', { code: key }),
    type: (value: string) =>
      isRecordType(value)
        ? t(`types.${value}`)
        : t('unknownType', { code: value }),
    value: (key: string, value: unknown) =>
      key.endsWith('_at')
        ? date(value)
        : key === 'kind' && (value === 'VENDOR' || value === 'FLEET_OWNER')
          ? t(`businessKinds.${value}`)
          : key === 'status'
            ? status(value)
            : original(value),
  };
}
