import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  FeedbackPanel,
  type FeedbackRequest,
} from '@vt/ui/components/feedback-panel';
import type { FeedbackDetail } from '@vt/api-contract';
const record = {
  id: 'f1',
  source: 'vendor',
  reporter_name: 'Test buyer',
  business_name: 'Buyer warehouse',
  business_id: 'buyer-a',
  category: 'BUG',
  subject: 'Missing gate',
  description: 'Saved entrance is missing',
  context_path: '/checkout',
  reference: '',
  status: 'NEW',
  assigned_to: null,
  version: 1,
  created_at: '2026-12-15T10:00:00.000Z',
  updated_at: '2026-12-15T10:00:00.000Z',
} as const;
const detail: FeedbackDetail = { record, events: [] };
function client() {
  return vi.fn(async (path: string, _body?: object): Promise<unknown> =>
    path.includes('assignees')
      ? [{ user_id: 'admin-1', display_name: 'Support Admin' }]
      : path.includes('?')
        ? { items: [record], nextOffset: null }
        : detail,
  );
}
const cast = (request: ReturnType<typeof client>) => request as FeedbackRequest;
function fill() {
  fireEvent.change(screen.getByLabelText('Subject'), {
    target: { value: 'Missing gate' },
  });
  fireEvent.change(screen.getByLabelText('Description'), {
    target: { value: 'Saved entrance is missing' },
  });
}
it('retains the submission and reuses its request ID after an ambiguous network failure', async () => {
  const request = client();
  let fails = true;
  request.mockImplementation(async (path, body) => {
    if (body) {
      if (fails) {
        fails = false;
        throw Error('timeout');
      }
      return detail;
    }
    return path.includes('?') ? { items: [], nextOffset: null } : detail;
  });
  render(
    <FeedbackPanel
      request={cast(request)}
      businessId="buyer-a"
      contextPath="/checkout"
    />,
  );
  await screen.findByText('No feedback found.');
  fill();
  fireEvent.click(screen.getByRole('button', { name: 'Submit feedback' }));
  await screen.findByRole('alert');
  expect(screen.getByLabelText('Subject')).toHaveValue('Missing gate');
  fireEvent.click(screen.getByRole('button', { name: 'Submit feedback' }));
  await screen.findByText('Saved. Admin can now review your feedback.');
  const writes = request.mock.calls.filter(([, body]) => body);
  expect(writes).toHaveLength(2);
  expect(writes[0]?.[1]).toEqual(writes[1]?.[1]);
  expect(writes[0]?.[1]).toMatchObject({
    businessId: 'buyer-a',
    contextPath: '/checkout',
    category: 'BUG',
  });
});
it('shows the Admin reply and retains a user reply draft when a conflict requires refresh', async () => {
  const request = client();
  request.mockImplementation(async (path, body) => {
    if (body)
      throw Object.assign(Error('Changed'), { code: 'FEEDBACK_CHANGED' });
    return path.includes('?')
      ? { items: [record], nextOffset: null }
      : {
          ...detail,
          events: [
            {
              id: 'reply1',
              body: 'Please retry now',
              author_kind: 'ADMIN',
              internal: false,
              status: 'AWAITING_RESPONSE',
              created_at: record.created_at,
            },
          ],
        };
  });
  render(<FeedbackPanel request={cast(request)} businessId="buyer-a" />);
  fireEvent.click(await screen.findByRole('button', { name: /Missing gate/ }));
  await screen.findByText('Please retry now');
  fireEvent.change(screen.getByLabelText('Your reply'), {
    target: { value: 'Still missing after refresh' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
  await screen.findByRole('alert');
  expect(screen.getByRole('alert')).toHaveTextContent('This feedback changed');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() =>
    expect(screen.getByLabelText('Your reply')).toHaveValue(
      'Still missing after refresh',
    ),
  );
  const body = request.mock.calls.find(([, body]) => body)?.[1];
  expect(body).toMatchObject({
    expectedVersion: 1,
    body: 'Still missing after refresh',
  });
  expect(body).not.toHaveProperty('internal');
  expect(body).not.toHaveProperty('status');
});
it('clearly distinguishes private Admin notes, assignment and user-visible replies', async () => {
  const request = client();
  render(<FeedbackPanel request={cast(request)} admin />);
  fireEvent.click(await screen.findByRole('button', { name: /Missing gate/ }));
  await screen.findByText(
    'This reply will be visible to the person who submitted this feedback.',
  );
  fireEvent.click(screen.getByLabelText('Private Admin note'));
  expect(
    screen.getByText('Only Admin can see private notes.'),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Your reply'), {
    target: { value: 'Internal investigation' },
  });
  fireEvent.change(screen.getByLabelText('Assigned Admin'), {
    target: { value: 'admin-1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save update' }));
  await waitFor(() =>
    expect(request.mock.calls.some(([, body]) => !!body)).toBe(true),
  );
  expect(request.mock.calls.find(([, body]) => body)?.[1]).toMatchObject({
    internal: true,
    assignedTo: 'admin-1',
    expectedVersion: 1,
    body: 'Internal investigation',
  });
});
it('passes Admin filters to the server rather than hiding an incomplete local page', async () => {
  const request = client();
  render(<FeedbackPanel request={cast(request)} admin />);
  await screen.findByRole('button', { name: /Missing gate/ });
  fireEvent.change(screen.getByLabelText('App'), {
    target: { value: 'driver' },
  });
  fireEvent.change(screen.getByLabelText('Category'), {
    target: { value: 'SUGGESTION' },
  });
  fireEvent.change(screen.getByLabelText('Status'), {
    target: { value: 'RESOLVED' },
  });
  await waitFor(() =>
    expect(
      request.mock.calls.some(
        ([path]) =>
          path.includes('source=driver') &&
          path.includes('category=SUGGESTION') &&
          path.includes('status=RESOLVED'),
      ),
    ).toBe(true),
  );
});
it('discards old-account drafts and ignores delayed responses after a scoped remount', async () => {
  let finish!: (v: unknown) => void;
  const first = vi.fn(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const second = client();
  second.mockResolvedValue({ items: [], nextOffset: null });
  const view = render(
    <FeedbackPanel
      key="account-a"
      request={first as FeedbackRequest}
      businessId="a"
    />,
  );
  await waitFor(() => expect(first).toHaveBeenCalled());
  fill();
  view.rerender(
    <FeedbackPanel key="account-b" request={cast(second)} businessId="b" />,
  );
  await act(async () => {
    finish({ items: [record], nextOffset: null });
  });
  expect(screen.getByLabelText('Subject')).toHaveValue('');
  expect(
    screen.queryByRole('button', { name: /Missing gate/ }),
  ).not.toBeInTheDocument();
});
