import { Text, TextInput } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import { View } from 'react-native';
export function WeightMeasurementFields({
  gross,
  tare,
  onGross,
  onTare,
  disabled,
}: {
  gross: string;
  tare: string;
  onGross: (s: string) => void;
  onTare: (s: string) => void;
  disabled?: boolean;
}) {
  useAppLanguage();

  return (
    <View className="gap-2 mb-3">
      <Text className="text-xs text-on-surface-variant">
        {driverCopy(
          "All scale weights are kilograms (up to 3 decimals). Gross/tare are optional together; net must equal gross minus tare. This records the selected consignment's complete load/unload, not a partial stop.",
        )}
      </Text>
      <TextInput
        accessibilityLabel={driverCopy('Gross weight in kilograms')}
        placeholder={driverCopy('Gross kg (optional)')}
        keyboardType="decimal-pad"
        value={gross}
        onChangeText={onGross}
        editable={!disabled}
        className="p-3 border border-outline rounded bg-surface-lowest"
      />
      <TextInput
        accessibilityLabel={driverCopy('Tare weight in kilograms')}
        placeholder={driverCopy('Tare kg (optional)')}
        keyboardType="decimal-pad"
        value={tare}
        onChangeText={onTare}
        editable={!disabled}
        className="p-3 border border-outline rounded bg-surface-lowest"
      />
      <Text className="text-xs text-on-surface-variant">
        {driverCopy(
          'Tolerance is classified by the server against the accepted policy. Above/unconfigured results need review; pending offline writes are not approved measurements.',
        )}
      </Text>
    </View>
  );
}
