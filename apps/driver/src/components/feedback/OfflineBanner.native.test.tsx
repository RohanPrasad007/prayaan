import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OfflineBanner } from './OfflineBanner';

describe('OfflineBanner', () => {
  it('reports pending work and offers a labelled retry action', async () => {
    const retry = jest.fn();
    await render(<OfflineBanner pendingCount={3} onRetry={retry} />);

    expect(screen.getByText('3 consignment actions pending sync')).toBeTruthy();
    const button = screen.getByRole('button', {
      name: 'Retry syncing pending actions',
    });
    await fireEvent.press(button);
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('blocks repeated retry while syncing', async () => {
    const retry = jest.fn();
    await render(<OfflineBanner pendingCount={1} onRetry={retry} isRetrying />);

    expect(screen.getByText('1 consignment action pending sync')).toBeTruthy();
    const button = screen.getByRole('button', {
      name: 'Syncing pending actions',
    });
    await fireEvent.press(button);
    expect(retry).not.toHaveBeenCalled();
  });
});
