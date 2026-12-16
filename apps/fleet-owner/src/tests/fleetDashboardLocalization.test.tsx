import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { renderFleetLanguage as render } from './render-fleet-language';
import { DashboardPage } from '@/app/(portal)/dashboard/view';
import { AuthContext } from '@/context/AuthContext';
import { readyFleetFixture } from './fixtures/fleet-identity';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import {
  ownerService,
  subscriptionService,
  transportRequestService,
  assignmentService,
  vehicleService,
  documentService,
} from '@/services';
import { dashboardStatusKey, fleetDashboardResources } from '@/i18n/dashboard';

const id = '11111111-1111-4111-8111-111111111111';
const client = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
    },
  });
function page(cache = client()) {
  render(
    <AuthContext.Provider
      value={
        {
          session: {
            userId: 'actor',
            user: { userId: 'actor' },
            fleetContext: readyFleetFixture('actor', id),
          },
        } as any
      }
    >
      <QueryClientProvider client={cache}>
        <MemoryRouter>
          <LanguageSelector />
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );
  return cache;
}
async function locale(value: string) {
  await act(async () => {
    fireEvent.change(screen.getByTestId('vt-language-selector'), {
      target: { value },
    });
  });
}
beforeEach(() => {
  vi.spyOn(assignmentService, 'listAssignments').mockResolvedValue([]);
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(id);
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
    endsAt: '2026-12-30T23:00:00Z',
    validUntilDisplay: 'Original legacy date',
  } as any);
  vi.spyOn(ownerService, 'getBusinessWorkspace').mockResolvedValue({
    name: 'Original Transport Services',
  } as any);
  vi.spyOn(transportRequestService, 'listRequests').mockResolvedValue([
    {
      id: 'original-request',
      displayRef: 'Original_ref_123',
      routeSummary: 'Original address A → Original address B',
      status: 'NEW',
      cargo: { weightTonnes: 1.125, volumeM3: 2.5 },
      formattedEstimate: '₹1,23,456.78',
    },
  ] as any);
  vi.spyOn(transportRequestService, 'getRequestSummary').mockResolvedValue({
    total: 1,
    newCount: 1,
    reviewingCount: 0,
  } as any);
  vi.spyOn(assignmentService, 'getAssignmentSummary').mockResolvedValue({
    total: 1,
    active: 1,
    awaitingAck: 0,
    exceptions: 0,
  } as any);
  vi.spyOn(
    assignmentService,
    'getAcknowledgementAttentionSummary',
  ).mockResolvedValue({ overdueAssignments: [] } as any);
  vi.spyOn(vehicleService, 'getLiveAvailabilitySummary').mockResolvedValue({
    available: 1,
    total: 1,
    onAssignment: 0,
    unavailable: 0,
    vehicles: [
      {
        id: 'v',
        registrationNumber: 'OriginalPlate_123',
        effectiveStatus: 'AVAILABLE',
        hasConflict: false,
      },
    ],
  } as any);
  vi.spyOn(documentService, 'getAttentionSummary').mockResolvedValue({
    attentionDocuments: [
      {
        id: 'doc',
        fileName: 'Original_file_123.pdf',
        verificationStatus: 'REJECTED',
      },
    ],
  } as any);
});
afterEach(() => vi.restoreAllMocks());

it('preserves original names, money, precision and query scope through all locales while rendering rejected attention honestly', async () => {
  page();
  await screen.findByRole('heading', {
    name: 'Welcome, Original Transport Services',
  });
  expect(screen.getByText('1 document needs attention')).toBeInTheDocument();
  expect(screen.getByTestId('alert-doc-attention')).toHaveTextContent(
    'Rejected',
  );
  expect(screen.getByTestId('kpi-subscription')).toHaveTextContent(
    '31 Dec 2026',
  );
  await locale('hi');
  expect(
    screen.getByRole('heading', {
      name: 'स्वागत है, Original Transport Services',
    }),
  ).toBeInTheDocument();
  expect(screen.getByTestId('alert-doc-attention')).toHaveTextContent('अस्वीकृत');
  await locale('kn');
  expect(screen.getByTestId('dashboard-page')).toHaveAttribute('lang', 'kn-IN');
  expect(
    screen.getByRole('heading', { name: 'ಸ್ವಾಗತ, Original Transport Services' }),
  ).toBeInTheDocument();
  expect(screen.getByTestId('alert-doc-attention')).toHaveTextContent('ತಿರಸ್ಕೃತ');
  for (const text of [
    'Original_ref_123',
    'Original address A → Original address B',
    'OriginalPlate_123',
    'Original_file_123.pdf',
    '₹1,23,456.78',
  ])
    expect(screen.getByText(text, { exact: false })).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Original_ref_123' }),
  ).toHaveAttribute('href', '/transport-requests/original-request');
  expect(screen.getByText(/1.125 t/)).toBeInTheDocument();
  expect(
    screen.queryByText(
      /Awaiting Review|All Systems Normal|all vehicle documents are up to date/,
    ),
  ).not.toBeInTheDocument();
  expect(subscriptionService.getCurrentSubscription).toHaveBeenCalledOnce();
  expect(ownerService.getBusinessWorkspace).toHaveBeenCalledOnce();
  expect(transportRequestService.listRequests).toHaveBeenCalledOnce();
  expect(documentService.getAttentionSummary).toHaveBeenCalledOnce();
});

it('keeps an unknown server failure private and only an explicit retry reloads the same scope', async () => {
  let finish!: (value: any) => void;
  vi.mocked(ownerService.getBusinessWorkspace).mockRejectedValueOnce(
    new Error('private server account detail'),
  );
  page();
  await screen.findByRole('alert');
  await locale('kn');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'FLEET_DASHBOARD_UNAVAILABLE',
  );
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'private server account detail',
  );
  expect(ownerService.getBusinessWorkspace).toHaveBeenCalledOnce();
  vi.mocked(ownerService.getBusinessWorkspace).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ' }));
  await waitFor(() =>
    expect(ownerService.getBusinessWorkspace).toHaveBeenCalledTimes(2),
  );
  expect(
    screen.getByRole('status', { name: 'ಕಾರ್ಯಸ್ಥಳದ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಲೋಡ್ ಆಗುತ್ತಿದೆ...' }),
  ).toHaveAttribute('aria-busy', 'true');
  await locale('hi');
  expect(ownerService.getBusinessWorkspace).toHaveBeenCalledTimes(2);
  await act(async () => {
    finish({ name: 'Original recovered name' });
  });
  await screen.findByRole('heading', {
    name: 'स्वागत है, Original recovered name',
  });
});

it('does not certify documents when the attention summary is empty', async () => {
  vi.mocked(documentService.getAttentionSummary).mockResolvedValue({
    attentionDocuments: [],
  } as any);
  page();
  await screen.findByTestId('empty-alerts-state');
  expect(screen.getByTestId('empty-alerts-state')).toHaveTextContent(
    'This is not a certification of all vehicle documents',
  );
  await locale('hi');
  expect(screen.getByTestId('empty-alerts-state')).toHaveTextContent(
    'इससे सभी वाहन दस्तावेज़ प्रमाणित नहीं होते',
  );
  expect(documentService.getAttentionSummary).toHaveBeenCalledOnce();
});

it('retains the last dashboard with explicit stale recovery after a refresh failure; locale cannot retry', async () => {
  const cache = page();
  await screen.findByRole('heading', {
    name: 'Welcome, Original Transport Services',
  });
  vi.mocked(ownerService.getBusinessWorkspace).mockRejectedValueOnce(
    Object.assign(new Error('private upstream account detail'), {
      backendCode: 'UPSTREAM_DOWN',
    }),
  );
  await act(async () => {
    await cache.invalidateQueries({
      queryKey: ['fleet', 'dashboard', 'actor', id],
    });
  });
  await screen.findByRole('alert');
  expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Previous results are shown',
  );
  expect(screen.getByRole('alert')).toHaveTextContent('UPSTREAM_DOWN');
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'private upstream account detail',
  );
  await locale('kn');
  expect(ownerService.getBusinessWorkspace).toHaveBeenCalledTimes(2);
  expect(
    screen.getByRole('heading', { name: 'ಸ್ವಾಗತ, Original Transport Services' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ' }));
  await waitFor(() =>
    expect(ownerService.getBusinessWorkspace).toHaveBeenCalledTimes(3),
  );
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
  );
});

it('translates the shared retry button while a failed subscription refresh is explicitly retried', async () => {
  const cache = page();
  await screen.findByRole('heading', {
    name: 'Welcome, Original Transport Services',
  });
  vi.mocked(subscriptionService.getCurrentSubscription).mockRejectedValueOnce(
    new Error('private subscription failure'),
  );
  await act(async () => {
    await cache.invalidateQueries({
      queryKey: ['fleet', 'dashboard-subscription', 'actor', id],
    });
  });
  await screen.findByRole('alert');
  await locale('kn');
  let finish!: (value: any) => void;
  vi.mocked(subscriptionService.getCurrentSubscription).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ' }));
  await waitFor(() =>
    expect(subscriptionService.getCurrentSubscription).toHaveBeenCalledTimes(3),
  );
  expect(
    await screen.findByRole('button', {
      name: 'ಕಾರ್ಯಸ್ಥಳದ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    }),
  ).toBeDisabled();
  await act(async () => {
    finish({ status: 'ACTIVE' });
  });
  await screen.findByRole('heading', {
    name: 'ಸ್ವಾಗತ, Original Transport Services',
  });
});

it('localizes catalogue statuses without changing protocol identities', () => {
  for (const language of ['en', 'hi', 'kn'] as const) {
    const catalog = fleetDashboardResources[language]
      .vtFleetDashboard as Record<string, unknown>;
    expect(Object.keys(catalog).sort()).toEqual(
      Object.keys(fleetDashboardResources.en.vtFleetDashboard).sort(),
    );
    expect(Object.keys(catalog.statuses as object).sort()).toEqual(
      Object.keys(
        (fleetDashboardResources.en.vtFleetDashboard as any).statuses,
      ).sort(),
    );
  }
  expect(dashboardStatusKey('REJECTED')).toBe('REJECTED');
  expect(dashboardStatusKey('toString')).toBeUndefined();
  expect(dashboardStatusKey('PRIVATE_UNKNOWN_VALUE')).toBeUndefined();
});

it('keeps healthy panels during a first-read request failure without claiming zero or replaying actions', async () => {
  vi.mocked(transportRequestService.listRequests).mockRejectedValueOnce(
    Object.assign(new Error('private request body'), {
      backendCode: 'REQUEST_READ_FAILED',
    }),
  );
  page();
  await screen.findByTestId('dashboard-partial-error');
  expect(screen.getByTestId('kpi-pending-requests-count')).toHaveTextContent(
    '—',
  );
  expect(screen.getByTestId('kpi-fleet-available-count')).toHaveTextContent(
    '1',
  );
  expect(screen.queryByTestId('empty-requests-state')).not.toBeInTheDocument();
  expect(screen.getByTestId('dashboard-partial-error')).not.toHaveTextContent(
    'private request body',
  );
  await locale('kn');
  expect(transportRequestService.listRequests).toHaveBeenCalledOnce();
  expect(assignmentService.listAssignments).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ' }));
  await waitFor(() =>
    expect(
      screen.queryByTestId('dashboard-partial-error'),
    ).not.toBeInTheDocument(),
  );
  expect(screen.getByTestId('kpi-pending-requests-count')).toHaveTextContent(
    '1',
  );
});
it('retains scoped request records after refresh failure and never certifies missing document checks', async () => {
  const cache = page();
  await screen.findByRole('heading', {
    name: 'Welcome, Original Transport Services',
  });
  vi.mocked(transportRequestService.listRequests).mockRejectedValueOnce(
    new Error('unavailable'),
  );
  vi.mocked(documentService.getAttentionSummary).mockRejectedValueOnce(
    new Error('unavailable'),
  );
  await act(async () => {
    await cache.invalidateQueries({
      queryKey: ['fleet', 'dashboard', 'actor', id],
    });
  });
  await screen.findByTestId('dashboard-partial-error');
  expect(
    screen.getByRole('link', { name: 'Original_ref_123' }),
  ).toBeInTheDocument();
  expect(screen.getByTestId('kpi-alerts-count')).toHaveTextContent('—');
  expect(screen.queryByTestId('empty-alerts-state')).not.toBeInTheDocument();
});
it('provides honest empty setup and explicit offline recovery without dispatch mutations', async () => {
  vi.mocked(vehicleService.getLiveAvailabilitySummary).mockResolvedValue({
    available: 0,
    total: 0,
    onAssignment: 0,
    unavailable: 0,
    conflictingCount: 0,
    vehicles: [],
  });
  page();
  expect(await screen.findByTestId('dashboard-setup')).toHaveTextContent(
    'Set up your first dispatch',
  );
  expect(
    screen.getByRole('link', { name: 'Add your first vehicle' }),
  ).toHaveAttribute('href', '/vehicles/add');
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  fireEvent(window, new Event('offline'));
  expect(screen.getByRole('status')).toHaveTextContent('You are offline');
  expect(assignmentService.listAssignments).toHaveBeenCalledOnce();
  online.mockRestore();
  fireEvent(window, new Event('online'));
});

it('a late business-A refresh cannot populate business B after an explicit scope change', async () => {
  const cache = page();
  await screen.findByRole('heading', {
    name: 'Welcome, Original Transport Services',
  });
  let finish!: (value: any) => void;
  vi.mocked(ownerService.getBusinessWorkspace).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  let pending!: Promise<void>;
  await act(async () => {
    pending = cache.invalidateQueries({
      queryKey: ['fleet', 'dashboard', 'actor', id],
    });
  });
  await waitFor(() =>
    expect(ownerService.getBusinessWorkspace).toHaveBeenCalledTimes(2),
  );
  vi.mocked(apiOwnerRepository.getActiveBusinessId).mockReturnValue(
    '22222222-2222-4222-8222-222222222222',
  );
  vi.mocked(ownerService.getBusinessWorkspace).mockResolvedValue({
    name: 'Second Fleet Business',
  } as any);
  vi.mocked(transportRequestService.listRequests).mockResolvedValue([]);
  vi.mocked(transportRequestService.getRequestSummary).mockResolvedValue({
    total: 0,
    newCount: 0,
    reviewingCount: 0,
    acceptedCount: 0,
    rejectedCount: 0,
  });
  await locale('hi');
  await screen.findByRole('heading', {
    name: 'स्वागत है, Second Fleet Business',
  });
  expect(
    screen.queryByRole('link', { name: 'Original_ref_123' }),
  ).not.toBeInTheDocument();
  await act(async () => {
    finish({ name: 'Late Business A' });
    await pending;
  });
  expect(
    screen.getByRole('heading', { name: 'स्वागत है, Second Fleet Business' }),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Late Business A/)).not.toBeInTheDocument();
});
