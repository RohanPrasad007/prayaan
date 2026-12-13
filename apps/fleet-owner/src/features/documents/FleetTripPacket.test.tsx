import { Blob as NativeBlob } from 'node:buffer';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  FleetTripPacket,
  fetchPacketPdf,
  fetchPacketFile,
} from './FleetTripPacket';
import { httpClient } from '@/api/client/httpClient';
const scope = vi.hoisted(() => ({
  user: 'user-a',
  business: '00000000-0000-4000-8000-000000000001',
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.user } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
const tripId = '00000000-0000-4000-8000-000000000003';
const doc = {
  kind: 'E_POD',
  status: 'AVAILABLE',
  source: 'CONFIRMED_HANDOFF',
  official: false,
  issuerBusinessId: null,
  version: 2,
  documentId: 'proof-1',
  expiresAt: null,
  downloadUrl: `/api/v1/trips/${tripId}/consignments/cargo/epod/proof-1/pdf`,
  notice: 'Buyer-confirmed delivery proof.',
};
const packet = {
  tripId,
  revision: 'rev-1',
  generatedAt: '2026-12-07T12:00:00Z',
  consignments: [
    {
      consignmentId: 'cargo',
      consignmentRef: 'CON-1',
      documents: [
        doc,
        {
          ...doc,
          kind: 'LR_BILTY',
          status: 'MISSING',
          documentId: null,
          downloadUrl: null,
          notice: 'Carrier has not issued a bilty.',
        },
        {
          ...doc,
          kind: 'E_WAY_BILL',
          status: 'EXPIRED_SIMULATION',
          documentId: 'eway',
          downloadUrl: null,
          notice: 'Simulation only; invalid for inspection.',
        },
      ],
    },
  ],
};
const pdf = new NativeBlob(['%PDF-1.7\nfixture\n%%EOF'], {
  type: 'application/pdf',
});
function mockAPI() {
  return vi
    .spyOn(httpClient, 'get')
    .mockImplementation(async (path, options) =>
      options?.responseType === 'blob'
        ? (pdf as never)
        : path.endsWith('/document-packet')
          ? (packet as never)
          : ({ id: tripId, owner_business_id: scope.business } as never),
    );
}
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrap = () => (
    <QueryClientProvider client={client}>
      <FleetTripPacket tripId={tripId} />
    </QueryClientProvider>
  );
  return { ...render(wrap()), wrap, client };
}
beforeEach(() => {
  scope.user = 'user-a';
  scope.business = '00000000-0000-4000-8000-000000000001';
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:private-packet');
      static revokeObjectURL = vi.fn();
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('shows partial/simulated packets truthfully and prepares real download/print links', async () => {
  const get = mockAPI();
  const view = mount();
  expect(await screen.findByText('CON-1')).toBeInTheDocument();
  expect(
    screen.getByText('Carrier has not issued a bilty.'),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Simulation only; invalid for inspection.'),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Prepare LR BILTY PDF' }),
  ).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Prepare packet PDF' }));
  expect(
    await screen.findByRole('link', { name: 'Download PDF' }),
  ).toHaveAttribute('href', 'blob:private-packet');
  expect(
    screen.getByRole('link', { name: 'Open PDF to print' }),
  ).toHaveAttribute('rel', 'noopener noreferrer');
  expect(get).toHaveBeenCalledWith(
    `/api/v1/trips/${tripId}/document-packet/pdf`,
    { responseType: 'blob', redirect: 'error' },
  );
  view.unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-packet');
});
it('removes stale document actions when refresh finds a superseded revision', async () => {
  const get = mockAPI();
  mount();
  const button = await screen.findByRole('button', {
    name: 'Prepare E POD PDF',
  });
  get.mockImplementation(async (path) =>
    path.endsWith('/document-packet')
      ? ({
          ...packet,
          revision: 'rev-2',
          consignments: [
            {
              ...packet.consignments[0],
              documents: [
                {
                  ...doc,
                  status: 'MISSING',
                  documentId: null,
                  downloadUrl: null,
                },
              ],
            },
          ],
        } as never)
      : ({ id: tripId, owner_business_id: scope.business } as never),
  );
  fireEvent.click(button);
  expect(
    await screen.findByText(/missing, expired, restricted or superseded/),
  ).toBeInTheDocument();
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  expect(screen.queryByRole('link', { name: 'Download PDF' })).toBeNull();
});
it('keeps provider failures visible and never exposes an invalid or external PDF', async () => {
  const get = mockAPI();
  mount();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Prepare E POD PDF' }),
  );
  // A server download rejection is surfaced rather than replaced with an invented file.
  await screen.findByRole('link', { name: 'Download PDF' });
  get.mockImplementation(async (path, options) => {
    if (options?.responseType === 'blob')
      throw new Error('Provider unavailable');
    return path.endsWith('/document-packet')
      ? (packet as never)
      : ({ id: tripId, owner_business_id: scope.business } as never);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Prepare packet PDF' }));
  expect(await screen.findByText('Provider unavailable')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Download PDF' })).toBeNull();
  await expect(
    fetchPacketPdf('https://other.test/private.pdf'),
  ).rejects.toThrow('Invalid document link');
  get.mockResolvedValue(new NativeBlob(['HTML'], { type: 'text/html' }));
  await expect(
    fetchPacketPdf(`/api/v1/trips/${tripId}/document-packet/pdf`),
  ).rejects.toThrow('Invalid');
});
it('ignores a late PDF response after an account/business switch', async () => {
  const get = mockAPI();
  let finish!: (value: unknown) => void;
  get.mockImplementation(async (path, options) =>
    options?.responseType === 'blob'
      ? ((await new Promise<unknown>((resolve) => {
          finish = resolve;
        })) as never)
      : path.endsWith('/document-packet')
        ? (packet as never)
        : ({ id: tripId, owner_business_id: scope.business } as never),
  );
  const view = mount();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Prepare E POD PDF' }),
  );
  await waitFor(() => expect(finish).toBeTypeOf('function'));
  scope.business = '00000000-0000-4000-8000-000000000002';
  scope.user = 'user-b';
  view.rerender(view.wrap());
  await screen.findByText('CON-1');
  finish(pdf);
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: 'Download PDF' })).toBeNull(),
  );
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

it('rejects a truncated PDF even if its header and MIME type look valid', async () => {
  vi.spyOn(httpClient, 'get').mockResolvedValue(
    new NativeBlob(['%PDF-1.7\ntruncated'], { type: 'application/pdf' }),
  );
  await expect(
    fetchPacketPdf(`/api/v1/trips/${tripId}/document-packet/pdf`),
  ).rejects.toThrow('incomplete');
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

it('prepares a party-supplied PNG with its actual extension and retains the non-official notice', async () => {
  const cargo = '11111111-1111-4111-8111-111111111111',
    bill = '22222222-2222-4222-8222-222222222222';
  const entry = {
    ...doc,
    kind: 'E_WAY_BILL',
    status: 'PARTY_SUPPLIED',
    source: 'PARTY_SUPPLIED',
    documentId: bill,
    downloadUrl: `/api/v1/consignments/${cargo}/eway/${bill}/download`,
    expiresAt: '2030-01-01T00:00:00Z',
    notice:
      'Party-supplied portal record. Manual review is not government verification.',
  };
  const png = new NativeBlob(
    [
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5V0AAAAASUVORK5CYII=',
        'base64',
      ),
    ],
    { type: 'image/png' },
  );
  const get = vi
    .spyOn(httpClient, 'get')
    .mockImplementation(async (path, options) =>
      options?.responseType === 'blob'
        ? (png as never)
        : path.endsWith('/document-packet')
          ? ({
              ...packet,
              consignments: [
                {
                  consignmentId: cargo,
                  consignmentRef: 'CON-1',
                  documents: [entry],
                },
              ],
            } as never)
          : ({ id: tripId, owner_business_id: scope.business } as never),
    );
  mount();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Prepare E WAY BILL file' }),
  );
  expect(
    await screen.findByRole('link', { name: 'Download PNG' }),
  ).toHaveAttribute('download', expect.stringContaining('.png'));
  expect(screen.getByText(entry.notice)).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith(entry.downloadUrl + '?format=file', {
    responseType: 'blob',
    redirect: 'error',
  });
  await expect(
    fetchPacketFile(entry.downloadUrl + '?format=file&other=1'),
  ).rejects.toThrow(/Invalid document link/);
});

it('blocks an already-rendered prepared link when its lease expires before the next render', async () => {
  mockAPI();
  mount();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Prepare E POD PDF' }),
  );
  const link = await screen.findByRole('link', { name: 'Download PDF' });
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 6 * 60 * 1000);
  fireEvent.click(link);
  expect(
    screen.queryByRole('link', { name: 'Download PDF' }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/Prepared file expired/)).toBeInTheDocument();
});
