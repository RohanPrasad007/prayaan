import { Text, TextInput } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import { View } from 'react-native';
import type {
  ManifestConsignment,
  ItemCounts,
} from '@/src/services/loadManifest';
import type { QuantityStage } from '@/src/models/evidence';
export function LoadItemFields({
  manifest,
  counts,
  onChange,
  note,
  onNote,
  stage,
  disabled,
  correctionAvailable = false,
}: {
  manifest: ManifestConsignment | null;
  counts: ItemCounts;
  onChange: (counts: ItemCounts) => void;
  note: string;
  onNote: (note: string) => void;
  stage: QuantityStage;
  disabled: boolean;
  correctionAvailable?: boolean;
}) {
  useAppLanguage();

  if (!manifest) return null;
  return (
    <View className="gap-3 mb-3">
      <Text className="font-space-bold">
        {driverCopy('Item counts · {value0}', {
          value0: manifest.consignmentRef,
        })}
      </Text>
      <Text>
        {driverCopy(
          'Enter each actual quantity in its displayed unit, including zero. Up to 4 decimal places. Planned and loaded counts are reference values, not entered measurements.',
        )}
      </Text>
      {manifest.items.map((item) => (
        <View key={item.orderItemId} className="gap-1">
          <Text>
            {item.label} · {item.unitCode}
          </Text>
          <Text>
            {stage === 'pickup' ? driverCopy('Ordered') : driverCopy('Loaded')}:{' '}
            {stage === 'pickup' ? item.orderedQuantity : item.loadedQuantity}{' '}
            {item.unitCode}
          </Text>
          <TextInput
            accessibilityLabel={driverCopy('Actual {value0} ({value1})', {
              value0: item.label,
              value1: item.unitCode,
            })}
            keyboardType="decimal-pad"
            value={counts[item.orderItemId] || ''}
            onChangeText={(value) =>
              onChange({ ...counts, [item.orderItemId]: value })
            }
            editable={!disabled}
            placeholder={driverCopy('Enter actual quantity')}
            className="border border-outline rounded p-3"
          />
        </View>
      ))}
      <Text>{driverCopy('Discrepancy explanation (optional)')}</Text>
      <TextInput
        accessibilityLabel={driverCopy('Discrepancy explanation')}
        value={note}
        onChangeText={onNote}
        editable={!disabled}
        multiline
        maxLength={1000}
        placeholder={driverCopy('Explain any count or weight discrepancy')}
        className="border border-outline rounded p-3"
      />
      <Text>
        {disabled
          ? correctionAvailable
            ? driverCopy(
                'Saved counts are locked. Use Correct saved delivery measurements above to fix a typing mistake.',
              )
            : driverCopy(
                'Recorded counts and explanations cannot be edited here. Contact Fleet for a correction.',
              )
          : driverCopy(
              'An explanation is saved with the measurement only after server confirmation.',
            )}
      </Text>
    </View>
  );
}
