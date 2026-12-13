import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ConsignmentDocuments } from './consignment-documents';
import { packetPath, type DocumentPacket, type PacketEntry } from './service';
const m = vi.hoisted(() => ({
  viewer: 'user',
  status: 'authenticated',
  read: vi.fn(),
  file: vi.fn(),
}));
vi.mock('./service', async (original) => ({
  ...(await original<typeof import('./service')>()),
  documentsService: m,
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: m.viewer }, status: m.status }),
}));
const tripId = '550e8400-e29b-41d4-a716-446655440001',
  consignmentId = '550e8400-e29b-41d4-a716-446655440002',
  orderId = '550e8400-e29b-41d4-a716-446655440003',
  docId = '550e8400-e29b-41d4-a716-446655440004';
const props = {
  tripId,
  consignmentId,
  orderId,
  businessId: 'buyer',
  buyerBusinessId: 'buyer',
  sellerBusinessId: 'seller',
};
function entry(
  kind: PacketEntry['kind'],
  extra: Partial<PacketEntry> = {},
): PacketEntry {
  return {
    kind,
    status: 'MISSING',
    source: 'NONE',
    official: false,
    issuerBusinessId: null,
    version: null,
    documentId: null,
    expiresAt: null,
    downloadUrl: null,
    notice: `${kind} not issued`,
    ...extra,
  };
}
function snapshot(): DocumentPacket {
  return {
    tripId,
    revision: 'rev1',
    generatedAt: 'today',
    consignments: [
      {
        consignmentId,
        consignmentRef: 'VT-नमस्ते-ü',
        documents: [
          entry('INVOICE_DRAFT'),
          entry('LR_BILTY'),
          entry('E_WAY_BILL', {
            status: 'SIMULATED',
            source: 'SIMULATION',
            notice: 'Simulation only, invalid for inspection',
          }),
          entry('E_POD', {
            status: 'PENDING_HANDOFF',
            notice: 'Buyer sign-off is required',
          }),
        ],
      },
    ],
  };
}
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <ConsignmentDocuments {...props} />
      </QueryClientProvider>,
    ),
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  m.status = 'authenticated';
  m.viewer = 'user';
  m.read.mockResolvedValue(snapshot());
  m.file.mockResolvedValue(
    new Blob(['%PDF-test'], { type: 'application/pdf' }),
  );
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn().mockReturnValue('blob:private-pdf'),
      revokeObjectURL: vi.fn(),
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('shows missing/simulated/pending status truthfully and prints only a consignment-scoped packet', async () => {
  mount();
  expect(await screen.findByText(/VT-नमस्ते-ü/)).toBeInTheDocument();
  expect(screen.getByText('Buyer sign-off is required')).toBeInTheDocument();
  expect(screen.getByText(/Simulation only/)).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Prepare Consignment packet download / print',
    }),
  );
  expect(
    await screen.findByRole('link', { name: 'Download Consignment packet' }),
  ).toHaveAttribute('href', 'blob:private-pdf');
  expect(
    screen.getByRole('link', { name: 'Open Consignment packet to print' }),
  ).toHaveAttribute('rel', 'noopener noreferrer');
  expect(m.file).toHaveBeenCalledWith(
    expect.objectContaining({ tripId, consignmentId }),
    `${packetPath(props)}/pdf`,
    false,
  );
  expect(
    screen.queryByRole('button', { name: /Prepare LR/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /Prepare E-way/ }),
  ).not.toBeInTheDocument();
});
it('refreshes delayed e-POD generation and prepares its exact authenticated version', async () => {
  const data = snapshot();
  m.read.mockResolvedValue(data);
  mount();
  await screen.findByText('Buyer sign-off is required');
  m.read.mockResolvedValue({
    ...data,
    revision: 'rev2',
    consignments: [
      {
        ...data.consignments[0],
        documents: data.consignments[0].documents.map((e) =>
          e.kind === 'E_POD'
            ? entry('E_POD', {
                status: 'AVAILABLE',
                source: 'CONFIRMED_HANDOFF',
                documentId: docId,
                version: 2,
                downloadUrl: `/api/v1/trips/${tripId}/consignments/${consignmentId}/epod/${docId}/pdf`,
                notice: 'VT proof of buyer-confirmed delivery',
              })
            : e,
        ),
      },
    ],
  });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh documents' }));
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Prepare VT e-POD download / print',
    }),
  );
  expect(
    await screen.findByRole('link', { name: 'Download VT e-POD' }),
  ).toBeInTheDocument();
  expect(m.file).toHaveBeenLastCalledWith(
    expect.anything(),
    `/api/v1/trips/${tripId}/consignments/${consignmentId}/epod/${docId}/pdf`,
    false,
  );
});
it('shows superseded versions distinctly and refuses injected or other-cargo download links', async () => {
  const data = snapshot();
  data.consignments[0].documents[0] = entry('INVOICE_DRAFT', {
    status: 'AVAILABLE_DRAFT',
    source: 'SELLER_DRAFT',
    version: 3,
    documentId: docId,
    downloadUrl: 'https://evil.test/private',
    history: [
      {
        documentId: docId,
        version: 2,
        status: 'SUPERSEDED_DRAFT',
        downloadUrl: `/api/v1/orders/${orderId}/invoice-drafts/${docId}/pdf`,
      },
    ],
  });
  m.read.mockResolvedValue(data);
  mount();
  const invoice = await screen.findByRole('article', { name: 'Invoice draft' });
  expect(
    within(invoice).queryByRole('button', {
      name: 'Prepare Invoice draft download / print',
    }),
  ).not.toBeInTheDocument();
  expect(
    within(invoice).getByText(/Historical record, not the current/),
  ).toBeInTheDocument();
  expect(
    within(invoice).getByRole('button', {
      name: 'Prepare Invoice draft historical v2 download / print',
    }),
  ).toBeInTheDocument();
});
it('revokes a prepared private object URL and scopes Query on business switch', async () => {
  const { client, rerender } = mount();
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Prepare Consignment packet download / print',
    }),
  );
  await screen.findByRole('link', { name: 'Download Consignment packet' });
  rerender(
    <QueryClientProvider client={client}>
      <ConsignmentDocuments {...props} businessId="seller" />
    </QueryClientProvider>,
  );
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-pdf');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  await screen.findByText(/VT-नमस्ते-ü/);
  expect(
    client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey),
  ).toEqual(
    expect.arrayContaining([
      ['consignment-documents', 'user', 'seller', tripId, consignmentId],
    ]),
  );
});
it('does not fetch for expired sessions, unrelated selected business or an unassigned trip', async () => {
  m.status = 'unauthenticated';
  const { client, rerender } = mount();
  expect(m.read).not.toHaveBeenCalled();
  m.status = 'authenticated';
  rerender(
    <QueryClientProvider client={client}>
      <ConsignmentDocuments {...props} businessId="unrelated" />
    </QueryClientProvider>,
  );
  expect(m.read).not.toHaveBeenCalled();
  rerender(
    <QueryClientProvider client={client}>
      <ConsignmentDocuments {...props} tripId="" />
    </QueryClientProvider>,
  );
  expect(screen.getByText(/confirmed trip is required/)).toBeInTheDocument();
  expect(m.read).not.toHaveBeenCalled();
});
it('shows read and download authorization failures without a stale successful download', async () => {
  m.read.mockRejectedValue(Error('Packet access denied'));
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Packet access denied',
  );
  m.read.mockResolvedValue(snapshot());
  fireEvent.click(screen.getByRole('button', { name: 'Refresh documents' }));
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Prepare Consignment packet download / print',
    }),
  );
  await screen.findByRole('link', { name: 'Download Consignment packet' });
  m.file.mockRejectedValue(Error('Document could not be opened (403)'));
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Prepare Consignment packet download / print',
    }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('403');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(URL.revokeObjectURL).toHaveBeenCalled();
});
it('does not prepare a stale file after the business scope unmounts while a download is pending', async () => {
  let finish!: (blob: Blob) => void;
  m.file.mockImplementation(
    () =>
      new Promise<Blob>((resolve) => {
        finish = resolve;
      }),
  );
  const { unmount } = mount();
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Prepare Consignment packet download / print',
    }),
  );
  await waitFor(() => expect(m.file).toHaveBeenCalled());
  unmount();
  finish(new Blob(['%PDF'], { type: 'application/pdf' }));
  await Promise.resolve();
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});
