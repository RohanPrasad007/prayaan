import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import FeedbackScreen from '../../app/(app)/feedback';
const mockState = { driver: { driverId: 'driver-a' } };
const mockGet = jest.fn(),
  mockPost = jest.fn();
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: (select: (s: unknown) => unknown) => select(mockState),
}));
jest.mock('@/src/i18n/copy', () => ({ useAppLanguage: () => 'en' }));
jest.mock('@/src/i18n/NativeText', () => ({
  Text: require('react-native').Text,
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('expo-crypto', () => ({
  randomUUID: () => '00000000-0000-4000-8000-000000000001',
}));
jest.mock('@/src/services/api/apiClient', () => ({
  mobileApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
jest.mock('@/src/components', () => {
  const { View, Text, Pressable, TextInput } = require('react-native');
  return {
    ScreenWrapper: ({ children, header }: any) => (
      <View>
        {header}
        {children}
      </View>
    ),
    Header: ({ title }: any) => <Text>{title}</Text>,
    Card: ({ title, children }: any) => (
      <View>
        <Text>{title}</Text>
        {children}
      </View>
    ),
    Button: ({ title, onPress, disabled }: any) => (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
      >
        <Text>{title}</Text>
      </Pressable>
    ),
    TextInput,
  };
});
const record = {
  id: 'f1',
  subject: 'Missing gate',
  description: 'My saved entrance disappeared',
  status: 'RESOLVED',
  version: 2,
  reference: '',
  source: 'driver',
};
beforeEach(() => {
  mockState.driver = { driverId: 'driver-a' };
  mockGet.mockReset().mockImplementation(async (path: string) =>
    path.includes('?')
      ? { items: [record], nextOffset: null }
      : {
          record,
          events: [
            {
              id: 'r1',
              body: 'Please try again',
              author_kind: 'ADMIN',
              status: 'RESOLVED',
            },
          ],
        },
  );
  mockPost.mockReset();
});
it('retains an offline draft and retries the identical submission key', async () => {
  mockPost
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce({ record, events: [] });
  await render(<FeedbackScreen />);
  await screen.findByText('Missing gate · Resolved');
  await fireEvent.changeText(screen.getByLabelText('Subject'), 'Missing gate');
  await fireEvent.changeText(
    screen.getByLabelText('Description'),
    'My saved entrance disappeared',
  );
  await fireEvent.press(screen.getByText('Submit feedback'));
  await screen.findByText(/Could not complete/);
  expect(screen.getByLabelText('Subject').props.value).toBe('Missing gate');
  await fireEvent.press(screen.getByText('Submit feedback'));
  await screen.findByText('Saved. Admin can now review your feedback.');
  expect(mockPost).toHaveBeenCalledTimes(2);
  expect(mockPost.mock.calls[0][1]).toEqual(mockPost.mock.calls[1][1]);
  expect(mockPost.mock.calls[0][2]).toEqual({ expectedDriverId: 'driver-a' });
});
it('shows the public Admin reply and sends a versioned user reply to reopen a resolved thread', async () => {
  mockPost.mockResolvedValue({
    record: { ...record, status: 'IN_PROGRESS', version: 3 },
    events: [],
  });
  await render(<FeedbackScreen />);
  await fireEvent.press(await screen.findByText('Missing gate · Resolved'));
  await screen.findByText('Please try again');
  await fireEvent.changeText(
    screen.getByLabelText('Your reply'),
    'This still happens',
  );
  await fireEvent.press(screen.getByText('Send reply'));
  await waitFor(() => expect(mockPost).toHaveBeenCalled());
  expect(mockPost.mock.calls[0][1]).toMatchObject({
    expectedVersion: 2,
    body: 'This still happens',
  });
  expect(mockPost.mock.calls[0][1]).not.toHaveProperty('status');
});
it('retires old Driver drafts and late reads after account changes', async () => {
  let finish!: (v: unknown) => void;
  mockGet.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = await render(<FeedbackScreen />);
  await fireEvent.changeText(
    screen.getByLabelText('Subject'),
    'Private old draft',
  );
  mockState.driver = { driverId: 'driver-b' };
  await view.rerender(<FeedbackScreen />);
  await act(async () => {
    finish({
      items: [{ ...record, subject: 'Old driver feedback' }],
      nextOffset: null,
    });
  });
  expect(screen.getByLabelText('Subject').props.value).toBe('');
  expect(screen.queryByText('Old driver feedback · Resolved')).toBeNull();
});
