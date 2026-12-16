import { roadMapHtml } from '@/src/services/roadMapHtml';
import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react-native';
import { View, StyleSheet } from 'react-native';
import { Text } from './NativeText';
import {
  driverCopy,
  driverLabel,
  driverError,
  useAppLanguage,
  driverLocale,
} from './copy';
import { translateDriverCopy } from './translate';
import { hindiCopy } from './catalog';
import { kannadaCopy } from './kannada';
import { useDriverLanguage } from './driverLanguage';
import { LanguageSelector } from '@/src/components/LanguageSelector';
import { notificationPresentation } from './notificationPresentation';

beforeEach(() =>
  useDriverLanguage.setState({
    language: 'en',
    hydrated: true,
    saveError: false,
  }),
);

it('supports an explicit search language without mutating the saved app language', () => {
  expect(driverLabel('In-Cab Dashboard', 'hi')).toBe(
    hindiCopy['In-Cab Dashboard'],
  );
  expect(driverLabel('In-Cab Dashboard', 'en')).toBe('In-Cab Dashboard');
  expect(useDriverLanguage.getState().language).toBe('en');
});
afterEach(() =>
  useDriverLanguage.setState({
    language: 'en',
    hydrated: true,
    saveError: false,
  }),
);

it('has a nonempty Hindi translation with exactly the same parameter names for every English message', () => {
  for (const [english, hindi] of Object.entries(hindiCopy)) {
    expect(hindi.trim().length).toBeGreaterThan(0);
    const names = (text: string) =>
      [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
    expect({ message: english, names: names(hindi) }).toEqual({
      message: english,
      names: names(english),
    });
  }
});
it('covers the exact full Driver catalogue in Kannada without losing or duplicating interpolation values', () => {
  expect(Object.keys(kannadaCopy).sort()).toEqual(
    Object.keys(hindiCopy).sort(),
  );
  const names = (text: string) =>
    [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const [key, translated] of Object.entries(kannadaCopy)) {
    expect(translated.trim()).not.toBe('');
    expect(names(translated)).toEqual(names(key));
  }
  expect(
    translateDriverCopy('kn', 'Stop {value0} of {value1}', {
      value0: 2,
      value1: 5,
    }),
  ).toBe('ನಿಲುಗಡೆ 2 / 5');
});
it('interpolates and reorders real values without translating business data or changing units', () => {
  expect(
    translateDriverCopy('hi', 'Stop {value0} of {value1}', {
      value0: 2,
      value1: 5,
    }),
  ).toBe('कुल 5 में से पड़ाव 2');
  expect(
    translateDriverCopy('hi', 'Actual {value0} ({value1})', {
      value0: 'Save Organic Rice',
      value1: 'KG',
    }),
  ).toBe('वास्तविक Save Organic Rice (KG)');
});
it('only matches complete known metadata templates and reverses a transient message without modifying unrelated errors', async () => {
  expect(driverLabel('Network unavailable')).toBe('Network unavailable');
  expect(driverError('Network unavailable')).toBe('Network unavailable');
  expect(driverLabel('Pre-In-Cab DashboardMY-PLATE')).toBe(
    'Pre-In-Cab DashboardMY-PLATE',
  );
  await act(() => useDriverLanguage.getState().setLanguage('hi'));
  const rendered = driverLabel('In-Cab Dashboard • MH12-TEST');
  expect(rendered).toBe('ड्राइवर डैशबोर्ड • MH12-TEST');
  await act(() => useDriverLanguage.getState().setLanguage('en'));
  expect(driverLabel(rendered)).toBe('In-Cab Dashboard • MH12-TEST');
});
it('does not create an error for an unset optional validation field and localizes unknown backend failures with their code', async () => {
  expect(driverError(undefined)).toBe('');
  expect(driverError(null)).toBe('');
  expect(driverError('')).toBe('');
  await act(() => useDriverLanguage.getState().setLanguage('hi'));
  const message = driverError({
    message: 'Unrecognized backend detail',
    code: 'CONTROLLED_FAILURE',
  });
  expect(message).toContain('कार्रवाई पूरी नहीं हुई');
  expect(message).toContain('CONTROLLED_FAILURE');
  expect(message).not.toContain('Unrecognized backend detail');
});
function CopyScreen() {
  useAppLanguage();
  return (
    <View>
      <LanguageSelector />
      <Text>{driverCopy('Registered Email Address')}</Text>
      <Text testID="business">Save Organic Rice · Mumbai Gate · MH12-TEST</Text>
      <Text testID="label">{driverCopy('SEND SUPPORT REQUEST')}</Text>
    </View>
  );
}
it('switches the rendered app copy and font immediately and reversibly while business text remains verbatim', async () => {
  await render(<CopyScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: 'हिन्दी' }));
  expect(screen.getByText('पंजीकृत ईमेल पता')).toBeTruthy();
  expect(screen.getByText('सहायता अनुरोध भेजें')).toBeTruthy();
  expect(screen.getByTestId('business').props.children).toBe(
    'Save Organic Rice · Mumbai Gate · MH12-TEST',
  );
  expect(['sans-serif', 'System']).toContain(
    StyleSheet.flatten(screen.getByTestId('label').props.style).fontFamily,
  );
  expect(driverLocale()).toBe('hi-IN');
  await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
  expect(screen.getByText('Registered Email Address')).toBeTruthy();
  expect(screen.getByText('SEND SUPPORT REQUEST')).toBeTruthy();
  expect(driverLocale()).toBe('en-IN');
});
it('switches Kannada controls and native accessibility locale without changing original records or source error codes', async () => {
  await render(<CopyScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: 'ಕನ್ನಡ' }));
  expect(driverLocale()).toBe('kn-IN');
  expect(screen.getByTestId('label').props.children).toBe(
    kannadaCopy['SEND SUPPORT REQUEST'],
  );
  expect(screen.getByTestId('business').props.children).toBe(
    'Save Organic Rice · Mumbai Gate · MH12-TEST',
  );
  expect(screen.getByTestId('label').props.accessibilityLanguage).toBe('kn-IN');
  expect(['sans-serif', 'System']).toContain(
    StyleSheet.flatten(screen.getByTestId('label').props.style).fontFamily,
  );
  const error = driverError({
    code: 'CONTROLLED_FAILURE',
    message: 'Private server account detail',
  });
  expect(error).toContain('CONTROLLED_FAILURE');
  expect(error).not.toContain('Private server account detail');
  expect(error).toMatch(/[\u0C80-\u0CFF]/);
  await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
  expect(driverLocale()).toBe('en-IN');
});
it('localizes stable notification templates without rewriting a custom original notice', async () => {
  await act(() => useDriverLanguage.getState().setLanguage('hi'));
  const notice = {
    eventKind: 'CONSIGNMENT_READY_FOR_PICKUP',
    title: 'Cargo ready for pickup',
    body: 'The seller confirmed cargo packaging at the loading bay.',
  } as any;
  expect(notificationPresentation(notice)).toEqual({
    title: 'माल पिकअप के लिए तैयार',
    body: 'विक्रेता ने लोडिंग जगह पर माल की पैकिंग पुष्ट की।',
    original: false,
  });
  const custom = { ...notice, body: 'Gate B contact: Save Rice Traders' };
  expect(notificationPresentation(custom).body).toBe(custom.body);
  expect(notificationPresentation(custom).original).toBe(true);
  expect(notice.body).toBe(
    'The seller confirmed cargo packaging at the loading bay.',
  );
});

it('localizes embedded map failure/GPS copy while retaining and escaping the original booked stop labels', () => {
  const html = roadMapHtml(
    { name: 'Save Rice Gate', latitude: 20, longitude: 78 } as any,
    { name: 'Receiver </script> gate', latitude: 21, longitude: 79 } as any,
    [],
    undefined,
    { failure: 'नक्शा उपलब्ध नहीं', lastFix: 'पिछला GPS स्थान:', language: 'hi' },
  );
  expect(html).toContain('lang="hi"');
  expect(html).toContain('नक्शा उपलब्ध नहीं');
  expect(html).toContain('पिछला GPS स्थान:');
  expect(html).toContain('Save Rice Gate');
  expect(html).not.toContain('Receiver </script> gate');
  expect(html).toContain('Receiver \\u003c/script\\u003e gate');
});

it('localizes generic system event headings while keeping the machine event reference', async () => {
  await act(() =>
    useDriverLanguage.setState({ language: 'hi', hydrated: true }),
  );
  const notice = {
    eventKind: 'ASSIGNMENT_CREATED',
    title: 'ASSIGNMENT CREATED',
    body: 'System alert for event assignment_created',
  } as any;
  expect(notificationPresentation(notice)).toEqual({
    title: 'यात्रा सौंपी गई',
    body: 'दर्ज घटना: ASSIGNMENT_CREATED',
    original: false,
  });
  expect(
    notificationPresentation({
      ...notice,
      eventKind: 'FUTURE_EVENT',
      title: 'FUTURE EVENT',
      body: 'System alert for event future_event',
    }),
  ).toEqual({
    title: 'संचालन सूचना',
    body: 'दर्ज घटना: FUTURE_EVENT',
    original: false,
  });
  expect(notice.eventKind).toBe('ASSIGNMENT_CREATED');
});
