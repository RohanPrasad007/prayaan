import React, { forwardRef, type ComponentRef } from 'react';
import {
  Platform,
  Text as NativeText,
  TextInput as NativeInput,
  type TextProps,
  type TextInputProps,
} from 'react-native';
import { useAppLanguage } from './copy';

/** Font/locale only: business text children and input values pass through unchanged. */
export const Text = forwardRef<ComponentRef<typeof NativeText>, TextProps>(
  function DriverText({ style, ...props }, ref) {
    const language = useAppLanguage();
    return (
      <NativeText
        {...props}
        ref={ref}
        accessibilityLanguage={
          { en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN' }[language]
        }
        style={[
          style,
          language !== 'en' && {
            fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif',
          },
        ]}
      />
    );
  },
);
export const TextInput = forwardRef<
  ComponentRef<typeof NativeInput>,
  TextInputProps
>(function DriverInput({ style, ...props }, ref) {
  const language = useAppLanguage();
  return (
    <NativeInput
      {...props}
      ref={ref}
      accessibilityLanguage={
        { en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN' }[language]
      }
      style={[
        style,
        language !== 'en' && {
          fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif',
        },
      ]}
    />
  );
});
