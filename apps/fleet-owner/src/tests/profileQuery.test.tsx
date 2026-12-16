import { FleetLanguageProvider } from '@/app/language-provider';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { AuthContext, type AuthContextType } from '@/context/AuthContext';
import { ProfilePage } from '@/app/(portal)/profile/view';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { ownerService, subscriptionService } from '@/services';

const profileElement = (queryClient: QueryClient) => (
  <FleetLanguageProvider>
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider
        value={
          {
            session: { userId: 'user-1' },
            signOut: vi.fn(),
          } as unknown as AuthContextType
        }
      >
        <MemoryRouter>
          <ProfilePage />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  </FleetLanguageProvider>
);

const renderProfile = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = render(profileElement(queryClient));
  return { queryClient, ...result };
};

describe('connected fleet profile Query', () => {
  beforeEach(() => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-1',
    );
    vi.spyOn(ownerService, 'getBusinessWorkspace').mockResolvedValue({
      name: 'Confirmed Fleet',
      publicRef: 'FL-1',
      status: 'ACTIVE',
    } as Awaited<ReturnType<typeof ownerService.getBusinessWorkspace>>);
    vi.spyOn(ownerService, 'getOwnerProfile').mockResolvedValue({
      displayName: 'Confirmed Owner',
      email: 'owner@example.com',
    } as Awaited<ReturnType<typeof ownerService.getOwnerProfile>>);
    vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
      status: 'ACTIVE',
    } as Awaited<
      ReturnType<typeof subscriptionService.getCurrentSubscription>
    >);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a retryable initial error without fabricating a workspace', async () => {
    vi.mocked(ownerService.getBusinessWorkspace).mockRejectedValueOnce(
      new Error('Workspace unavailable'),
    );
    renderProfile();

    expect(
      await screen.findByText('FLEET_PROFILE_UNAVAILABLE'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Workspace unavailable')).not.toBeInTheDocument();
    expect(screen.queryByText('Confirmed Fleet')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry'));
    expect(await screen.findByText('Confirmed Fleet')).toBeInTheDocument();
  });

  it('keeps the confirmed profile visible if a refresh fails', async () => {
    const { queryClient } = renderProfile();
    expect(await screen.findByText('Confirmed Fleet')).toBeInTheDocument();
    vi.mocked(ownerService.getOwnerProfile).mockRejectedValueOnce(
      new Error('Refresh unavailable'),
    );
    await queryClient.refetchQueries({
      queryKey: ['fleet', 'profile', 'user-1', 'business-1'],
    });
    expect(
      await screen.findByText(/Previous details are shown/),
    ).toBeInTheDocument();
    expect(screen.getByText('FLEET_PROFILE_UNAVAILABLE')).toBeInTheDocument();
    expect(screen.queryByText('Refresh unavailable')).not.toBeInTheDocument();
    expect(screen.getByText('Confirmed Fleet')).toBeInTheDocument();
  });

  it('does not show another fleet business while switching workspaces', async () => {
    let businessId = 'business-1';
    vi.mocked(apiOwnerRepository.getActiveBusinessId).mockImplementation(
      () => businessId,
    );
    vi.mocked(ownerService.getBusinessWorkspace).mockImplementation(
      async () =>
        ({
          name: businessId === 'business-1' ? 'First Fleet' : 'Second Fleet',
          publicRef: businessId,
          status: 'ACTIVE',
        }) as Awaited<ReturnType<typeof ownerService.getBusinessWorkspace>>,
    );
    const { queryClient, rerender } = renderProfile();
    expect(await screen.findByText('First Fleet')).toBeInTheDocument();

    businessId = 'business-2';
    rerender(profileElement(queryClient));
    expect(screen.queryByText('First Fleet')).not.toBeInTheDocument();
    expect(await screen.findByText('Second Fleet')).toBeInTheDocument();
  });
});
