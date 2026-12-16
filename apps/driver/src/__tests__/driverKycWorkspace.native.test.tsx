import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import KYC from '../../app/(app)/kyc';
import { useAuthStore } from '@/src/stores/useAuthStore';
import * as ImagePicker from 'expo-image-picker';
import { useDriverLanguage } from '@/src/i18n/driverLanguage';
import { hindiCopy } from '@/src/i18n/catalog';
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: require('zustand').create(() => ({})),
}));
jest.mock('@/src/components', () => {
  const { View, Text, Pressable } = require('react-native');
  const Frame = ({ children, header, title, label, message }: any) => (
    <View>
      {header}
      {[title, label, message].filter(Boolean).map((v, i) => (
        <Text key={i}>{v}</Text>
      ))}
      {children}
    </View>
  );
  return {
    ScreenWrapper: Frame,
    Header: Frame,
    Card: Frame,
    Badge: Frame,
    LoadingIndicator: Frame,
    ErrorState: Frame,
    Button: ({ title, onPress, disabled, accessibilityLabel }: any) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
      >
        <Text>{title}</Text>
      </Pressable>
    ),
  };
});
const store = useAuthStore as any;
const driver = {
  driverId: 'driver-a',
  fullName: 'Rohan Driver',
  fleetOwnerName: 'Western Fleet',
  kycStatus: 'pending',
};
const kyc = {
  driverId: 'driver-a',
  caseId: 'case-a',
  status: 'pending',
  reviewDocuments: [],
  documentAssetIds: {},
  aadhaarFrontCaptured: false,
  drivingLicenseCaptured: false,
};
const resolve = jest.fn(),
  upload = jest.fn(),
  submit = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  useDriverLanguage.setState({ language: 'en', hydrated: true });
  resolve.mockResolvedValue({ status: 'authenticated_kyc_pending' });
  upload.mockResolvedValue(false);
  submit.mockResolvedValue(true);
  store.setState(
    {
      driver: { ...driver },
      kycCase: { ...kyc },
      resolveSession: resolve,
      uploadKYCDocument: upload,
      submitKYC: submit,
      signOut: jest.fn(),
      error: null,
    },
    true,
  );
  (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
  });
  (
    ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock
  ).mockResolvedValue({ granted: true });
  (ImagePicker.launchCameraAsync as jest.Mock).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///qa-front.jpg' }],
  });
  (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///qa-front.jpg' }],
  });
});
const review = (decision: string, reason = 'Read the licence expiry date') => ({
  id: 'doc-a',
  documentType: 'DRIVING_LICENSE',
  status: 'READY',
  reviewState: {
    isLatestSubmission: true,
    manualReview: { decision, reason, expired: false },
    entityApproval: { documentsCurrent: true, ready: false },
  },
});
async function open() {
  await render(<KYC />);
  await screen.findByText('Review & upload documents');
}
it('counts only confirmed required assets, keeps optional back separate and submits the exact saved asset IDs', async () => {
  store.setState({
    kycCase: {
      ...kyc,
      aadhaarFrontCaptured: true,
      drivingLicenseCaptured: true,
      documentAssetIds: { front: 'front-id' },
    },
  });
  await open();
  expect(screen.getByText('Required uploads: 1 of 2')).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Submit documents' }),
  ).toBeDisabled();
  await act(() =>
    store.setState({
      kycCase: {
        ...kyc,
        aadhaarFrontCaptured: true,
        drivingLicenseCaptured: true,
        documentAssetIds: { front: 'front-id', drivingLicense: 'licence-id' },
      },
    }),
  );
  expect(screen.getByText('Required uploads: 2 of 2')).toBeTruthy();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Submit documents' }),
  );
  expect(submit).toHaveBeenCalledWith('v1.0', ['front-id', 'licence-id']);
});
it('shows rejection next to its document and does not fabricate a blurry-image reason', async () => {
  store.setState({
    driver: { ...driver, kycStatus: 'rejected' },
    kycCase: {
      ...kyc,
      status: 'rejected',
      reviewDocuments: [review('REJECTED')],
    },
  });
  await open();
  expect(screen.getByText('Read the licence expiry date')).toBeTruthy();
  expect(
    screen.getByText(
      'Document review reason unavailable. Refresh or contact Fleet.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText(/image was blurred/)).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Resubmit documents' }),
  ).toBeDisabled();
});
it('keeps submitted review closed except for rejected/expired documents, and unknown state has no upload action', async () => {
  store.setState({
    driver: { ...driver, kycStatus: 'submitted' },
    kycCase: {
      ...kyc,
      status: 'submitted',
      reviewDocuments: [review('REJECTED')],
    },
  });
  const view = await render(<KYC />);
  await screen.findByText('Review & upload documents');
  expect(
    screen.queryByRole('button', { name: 'Camera · Aadhaar front' }),
  ).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Camera · Driving licence' }),
  ).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Submit documents' })).toBeNull();
  await act(() =>
    store.setState({ driver: { ...driver, kycStatus: 'unknown' } }),
  );
  expect(screen.queryAllByRole('button', { name: /Camera ·/ })).toHaveLength(0);
  await view.unmount();
});
it('reports permission denial inline without uploading', async () => {
  (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: false,
  });
  await open();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Camera · Aadhaar front' }),
  );
  await screen.findByText(/Please allow camera access/);
  expect(upload).not.toHaveBeenCalled();
});
it('retains the selected image after a failed upload and requires refreshed state before an explicit retry', async () => {
  await open();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Gallery · Aadhaar front' }),
  );
  await screen.findByText(
    'The upload outcome is unconfirmed. Refresh document status before retrying.',
  );
  expect(screen.getByText('Selected image is not saved yet')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Retry upload' })).toBeDisabled();
  expect(screen.getByText('Required uploads: 0 of 2')).toBeTruthy();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Refresh document status' }),
  );
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Retry upload' })).toBeEnabled(),
  );
  upload.mockImplementation(async () => {
    store.setState({
      kycCase: {
        ...kyc,
        aadhaarFrontCaptured: true,
        documentAssetIds: { front: 'new-front' },
      },
    });
    return true;
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Retry upload' }));
  await screen.findByText('Required uploads: 1 of 2');
  expect(upload).toHaveBeenCalledTimes(2);
  expect(upload).toHaveBeenLastCalledWith('front', 'file:///qa-front.jpg');
});
it('does not upload a pending picker result into a different Driver account', async () => {
  let finish!: (r: any) => void;
  (ImagePicker.launchImageLibraryAsync as jest.Mock).mockImplementation(
    () =>
      new Promise((r) => {
        finish = r;
      }),
  );
  await open();
  await act(async () => {
    void fireEvent.press(
      screen.getByRole('button', { name: 'Gallery · Aadhaar front' }),
    );
  });
  await waitFor(() =>
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalled(),
  );
  await act(() =>
    store.setState({
      driver: { ...driver, driverId: 'driver-b' },
      kycCase: { ...kyc, driverId: 'driver-b', caseId: 'case-b' },
    }),
  );
  await act(async () =>
    finish({ canceled: false, assets: [{ uri: 'file:///old-driver.jpg' }] }),
  );
  expect(upload).not.toHaveBeenCalled();
});
it('translates new guidance and preserves human Driver/Fleet names', async () => {
  useDriverLanguage.setState({ language: 'hi', hydrated: true });
  await render(<KYC />);
  await screen.findByText(hindiCopy['Review & upload documents']);
  expect(screen.getByText('Rohan Driver')).toBeTruthy();
  expect(screen.getByText('फ़्लीट: Western Fleet')).toBeTruthy();
  expect(screen.getByText('ज़रूरी अपलोड: 2 में से 0')).toBeTruthy();
});
it('uses server approval to leave KYC rather than treating uploads as approval', async () => {
  store.setState({ driver: { ...driver, kycStatus: 'approved' } });
  await render(<KYC />);
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith('/(app)/(tabs)'),
  );
});

it('requires refreshed server state after an unconfirmed submission instead of posting again', async () => {
  store.setState({
    kycCase: {
      ...kyc,
      aadhaarFrontCaptured: true,
      drivingLicenseCaptured: true,
      documentAssetIds: { front: 'front-id', drivingLicense: 'licence-id' },
    },
  });
  submit.mockResolvedValue(false);
  await open();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Submit documents' }),
  );
  await screen.findByText(
    'The submission outcome is unconfirmed. Refresh document status before retrying.',
  );
  expect(
    screen.getByRole('button', { name: 'Submit documents' }),
  ).toBeDisabled();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Submit documents' }),
  );
  expect(submit).toHaveBeenCalledTimes(1);
  await fireEvent.press(
    screen.getByRole('button', { name: 'Refresh document status' }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Submit documents' }),
    ).toBeEnabled(),
  );
});
it('restores confirmed server upload counts after reopening without inventing a preview or reupload', async () => {
  store.setState({
    driver: { ...driver, kycStatus: 'submitted' },
    kycCase: {
      ...kyc,
      status: 'submitted',
      aadhaarFrontCaptured: true,
      drivingLicenseCaptured: true,
      documentAssetIds: { front: 'front-id', drivingLicense: 'licence-id' },
    },
  });
  const view = await render(<KYC />);
  await screen.findByText('Required uploads: 2 of 2');
  await view.unmount();
  await open();
  expect(screen.getByText('Required uploads: 2 of 2')).toBeTruthy();
  expect(
    screen.getAllByText(
      'No preview on this device. The uploaded server record is retained.',
    ),
  ).toHaveLength(2);
  expect(upload).not.toHaveBeenCalled();
});
it('does not expose another Driver case or permit editing from it', async () => {
  store.setState({
    kycCase: {
      ...kyc,
      driverId: 'another-driver',
      reviewDocuments: [review('REJECTED', 'Private other Driver reason')],
    },
  });
  await open();
  expect(screen.queryByText('Private other Driver reason')).toBeNull();
  expect(screen.queryAllByRole('button', { name: /Camera ·/ })).toHaveLength(0);
  expect(
    screen.getByRole('button', { name: 'Submit documents' }),
  ).toBeDisabled();
});

it('requires a rejected required image to be replaced before resubmitting an otherwise complete saved set', async () => {
  store.setState({
    driver: { ...driver, kycStatus: 'rejected' },
    kycCase: {
      ...kyc,
      status: 'rejected',
      aadhaarFrontCaptured: true,
      drivingLicenseCaptured: true,
      documentAssetIds: { front: 'front-id', drivingLicense: 'licence-old' },
      reviewDocuments: [review('REJECTED')],
    },
  });
  await open();
  expect(
    screen.getByRole('button', { name: 'Resubmit documents' }),
  ).toBeDisabled();
  await act(() =>
    store.setState({
      kycCase: {
        ...store.getState().kycCase,
        documentAssetIds: { front: 'front-id', drivingLicense: 'licence-new' },
        reviewDocuments: [],
      },
    }),
  );
  expect(
    screen.getByRole('button', { name: 'Resubmit documents' }),
  ).toBeEnabled();
});
