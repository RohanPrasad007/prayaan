import { View } from 'react-native';
import { Text, TextInput } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import type { QuantityRecord } from '@/src/models';
import type {
  ManifestConsignment,
  ItemCounts,
} from '@/src/services/loadManifest';

/** Presentation only: correction eligibility and revision checks stay with the server. */
export function MeasurementCorrectionReview({
  saved,
  manifest,
  counts,
  weight,
  packages,
  reason,
  onReason,
  reasonLabel,
  disabled,
}: {
  saved: QuantityRecord;
  manifest: ManifestConsignment | null;
  counts: ItemCounts;
  weight: string;
  packages: string;
  reason: string;
  onReason: (value: string) => void;
  reasonLabel: string;
  disabled: boolean;
}) {
  useAppLanguage();
  const missing = driverCopy('Not entered');
  const compare = (
    label: string,
    before: string | number | undefined,
    after: string,
  ) =>
    driverCopy('{value0}: {value1} → {value2}', {
      value0: label,
      value1: before ?? missing,
      value2: after.trim() || missing,
    });
  const invalidReason = reason.trim().length < 5 || reason.trim().length > 1000;
  return (
    <View className="gap-3 rounded-xl border border-outline bg-surface-subtle p-4">
      <Text className="text-base font-space-bold">
        {driverCopy('Edit saved measurement')}
      </Text>
      <Text className="text-sm font-work text-on-surface-variant">
        {driverCopy('Previously saved → Your correction')}
      </Text>
      <View accessibilityLiveRegion="polite" className="gap-2">
        {manifest?.items.map((item) => (
          <Text key={item.orderItemId} className="text-sm font-work">
            {compare(
              `${item.label} (${item.unitCode})`,
              saved.items?.find(
                (value) => value.orderItemId === item.orderItemId,
              )?.actualQuantity,
              counts[item.orderItemId] || '',
            )}
          </Text>
        ))}
        <Text className="text-sm font-work">
          {compare(
            driverCopy('Cargo weight (kg)'),
            saved.measuredQuantity,
            weight,
          )}
        </Text>
        <Text className="text-sm font-work">
          {compare(driverCopy('Outer packages'), saved.packageCount, packages)}
        </Text>
      </View>
      <Text className="text-sm font-work text-on-surface-variant">
        {driverCopy(
          'The previous measurement remains in history. Save this correction before continuing.',
        )}
      </Text>
      <Text className="font-space-bold">{reasonLabel} *</Text>
      <TextInput
        accessibilityLabel={reasonLabel}
        accessibilityHint={driverCopy(
          'Enter a correction reason of 5–1,000 characters.',
        )}
        multiline
        maxLength={1000}
        value={reason}
        onChangeText={onReason}
        editable={!disabled}
        placeholder={reasonLabel}
        style={{ minHeight: 96, textAlignVertical: 'top' }}
        className="rounded-xl border border-outline bg-surface-lowest p-3 text-base font-work text-on-surface"
      />
      <Text
        accessibilityLiveRegion="polite"
        className={
          invalidReason
            ? 'text-sm font-work text-status-blocked'
            : 'text-sm font-work text-on-surface-variant'
        }
      >
        {driverCopy('Enter a correction reason of 5–1,000 characters.')} (
        {reason.trim().length}/1000)
      </Text>
    </View>
  );
}
