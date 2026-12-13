import { beforeEach, describe, expect, it, vi } from 'vitest';
import { completeConnectedOnboarding } from './connected-onboarding';

const mocks = vi.hoisted(() => ({
  getMe: vi.fn(),
  vtFetch: vi.fn(),
}));
vi.mock('@/services/api/auth-api.service', () => ({
  authApiService: { getMe: mocks.getMe },
}));
vi.mock('@/lib/api-client', () => ({ vtFetch: mocks.vtFetch }));

const businessId = '00000000-0000-4000-8000-000000000001';
const input = {
  phone: '9876543210',
  contactPerson: '  Asha Patel  ',
  businessName: '  Asha Traders  ',
};
const before = {
  userId: 'user-one',
  email: 'asha@example.com',
  phoneNumber: null,
  profile: null,
  businesses: [],
  vendorContext: {
    app: 'vendor',
    userId: 'user-one',
    displayName: null,
    state: 'ONBOARDING_REQUIRED',
    context: null,
    choices: [],
  },
};
const createdBusiness = {
  id: businessId,
  public_ref: 'BUS-1',
  name: 'Asha Traders',
  kind: 'VENDOR',
  status: 'ACTIVE',
  role: 'OWNER',
  capabilities: ['BUYER', 'SELLER'],
};
const after = {
  ...before,
  businesses: [createdBusiness],
  vendorContext: {
    ...before.vendorContext,
    state: 'READY',
    context: {
      businessId,
      businessName: 'Asha Traders',
      capabilities: ['BUYER', 'SELLER'],
    },
  },
};

it('saves explicit operational phones as two private defaults and resumes partial completion without another business create', async () => {
  mocks.getMe.mockResolvedValue(after);
  const contacts = new Map<string, object>();
  let failDelivery = true;
  mocks.vtFetch.mockImplementation(
    async (path: string, options?: { method?: string; body?: string }) => {
      if (!path.includes('/operation-contacts/'))
        throw Error('Unexpected identity/business mutation');
      const kind = path.split('/').at(-1)!;
      if (options?.method === 'PUT') {
        if (kind === 'DELIVERY' && failDelivery) {
          failDelivery = false;
          throw Error('Delivery contact temporarily unavailable');
        }
        const body = JSON.parse(options.body!);
        const record = {
          contact_name: body.contactName,
          phone_e164: body.contactPhone,
          phone_verification: 'UNVERIFIED',
          updated_at: `2026-12-11T00:00:0${contacts.size}.000000Z`,
        };
        contacts.set(kind, record);
      }
      return {
        data: { businessId, kind, contact: contacts.get(kind) ?? null },
      };
    },
  );
  await expect(
    completeConnectedOnboarding({ ...input, phone: '98765 43210' }),
  ).rejects.toThrow('temporarily unavailable');
  expect(contacts.size).toBe(1);
  await expect(
    completeConnectedOnboarding({ ...input, phone: '98765 43210' }),
  ).resolves.toMatchObject({ businessId });
  expect(contacts.size).toBe(2);
  expect(
    mocks.vtFetch.mock.calls.filter(
      ([path, opts]) => path.endsWith('/PICKUP') && opts?.method === 'PUT',
    ),
  ).toHaveLength(1);
  expect(
    mocks.vtFetch.mock.calls.some(
      ([path]) =>
        path === '/api/v1/businesses' || path === '/api/v1/me/profile',
    ),
  ).toBe(false);
});

beforeEach(() => {
  mocks.getMe.mockReset();
  mocks.vtFetch.mockReset();
  mocks.vtFetch.mockImplementation(async (path: string) => {
    if (!path.includes('/operation-contacts/'))
      throw Error('Unexpected identity mutation');
    return {
      data: {
        businessId,
        kind: path.split('/').at(-1),
        contact: {
          contact_name: 'Asha Patel',
          phone_e164: '+919876543210',
          phone_verification: 'UNVERIFIED',
          updated_at: '2026-12-12T00:00:00.000000Z',
        },
      },
    };
  });
});

describe('connected vendor onboarding', () => {
  it('uses only an authenticated, active server membership after creation', async () => {
    mocks.getMe.mockResolvedValueOnce(before).mockResolvedValueOnce(after);
    mocks.vtFetch
      .mockResolvedValueOnce({ data: { display_name: 'Asha Patel' } })
      .mockResolvedValueOnce({ data: { id: businessId } });

    await expect(completeConnectedOnboarding(input)).resolves.toEqual({
      businessId,
      me: after,
    });
    expect(mocks.vtFetch).toHaveBeenNthCalledWith(1, '/api/v1/me/profile', {
      method: 'PATCH',
      body: JSON.stringify({ displayName: 'Asha Patel' }),
    });
    expect(mocks.vtFetch).toHaveBeenNthCalledWith(2, '/api/v1/businesses', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Asha Traders',
        kind: 'VENDOR',
        capabilities: ['BUYER', 'SELLER'],
      }),
    });
  });

  it('rejects a failed create without inventing a business', async () => {
    mocks.getMe.mockResolvedValueOnce(before).mockResolvedValueOnce(before);
    mocks.vtFetch
      .mockResolvedValueOnce({ data: { display_name: 'Asha Patel' } })
      .mockRejectedValueOnce(new Error('Create unavailable'));

    await expect(completeConnectedOnboarding(input)).rejects.toThrow(
      'Create unavailable',
    );
  });

  it('does not create a business when the contact name was not saved', async () => {
    mocks.getMe.mockResolvedValueOnce(before);
    mocks.vtFetch.mockResolvedValueOnce({ data: null });

    await expect(completeConnectedOnboarding(input)).rejects.toThrow(
      'contact name was not saved',
    );
    expect(mocks.vtFetch).toHaveBeenCalledTimes(1);
  });

  it('recovers a committed create when its response was lost', async () => {
    mocks.getMe
      .mockResolvedValueOnce(before)
      .mockResolvedValueOnce(after)
      .mockResolvedValueOnce(after);
    mocks.vtFetch
      .mockResolvedValueOnce({ data: { display_name: 'Asha Patel' } })
      .mockRejectedValueOnce(new Error('Network interrupted'));

    await expect(completeConnectedOnboarding(input)).resolves.toEqual({
      businessId,
      me: after,
    });
  });

  it('requires membership refresh after a successful create', async () => {
    mocks.getMe
      .mockResolvedValueOnce(before)
      .mockRejectedValueOnce(new Error('Session unavailable'));
    mocks.vtFetch
      .mockResolvedValueOnce({ data: { display_name: 'Asha Patel' } })
      .mockResolvedValueOnce({ data: { id: businessId } });

    await expect(completeConnectedOnboarding(input)).rejects.toThrow(
      'Reload to continue',
    );
  });

  it('reuses an existing active vendor membership without creating another', async () => {
    mocks.getMe.mockResolvedValue(after);
    await expect(completeConnectedOnboarding(input)).resolves.toEqual({
      businessId,
      me: after,
    });
    expect(
      mocks.vtFetch.mock.calls.every(([path]) =>
        path.includes('/operation-contacts/'),
      ),
    ).toBe(true);
  });
});

it('does not create a duplicate when Vendor access is denied or unresolved', async () => {
  for (const state of ['ACCESS_DENIED', 'AMBIGUOUS']) {
    mocks.getMe.mockResolvedValue({
      ...before,
      vendorContext: { ...before.vendorContext, state },
    });
    await expect(completeConnectedOnboarding(input)).rejects.toThrow(
      /do not create a duplicate/,
    );
    expect(mocks.vtFetch).not.toHaveBeenCalled();
  }
});
it('reuses an explicitly resolved Buyer-only Vendor without requiring both modes', async () => {
  const buyer = {
    ...after,
    businesses: [{ ...createdBusiness, capabilities: ['BUYER'] }],
    vendorContext: {
      ...after.vendorContext,
      context: { ...after.vendorContext.context, capabilities: ['BUYER'] },
    },
  };
  mocks.getMe.mockResolvedValue(buyer);
  await expect(completeConnectedOnboarding(input)).resolves.toEqual({
    businessId,
    me: buyer,
  });
  expect(mocks.vtFetch).toHaveBeenCalledTimes(1);
  expect(mocks.vtFetch.mock.calls[0][0]).toContain(
    '/operation-contacts/DELIVERY',
  );
});

it.each(['', '1234', '+44 20 7946 0958', '+911234567890', '9876543210ext'])(
  'rejects invalid onboarding phone %s before any read or write',
  async (phone) => {
    await expect(
      completeConnectedOnboarding({ ...input, phone }),
    ).rejects.toThrow('valid 10-digit Indian mobile');
    expect(mocks.getMe).not.toHaveBeenCalled();
    expect(mocks.vtFetch).not.toHaveBeenCalled();
  },
);
it.each([
  ['BUYER', 'DELIVERY'],
  ['SELLER', 'PICKUP'],
])(
  'resumes %s-only contact setup using only its authorized default',
  async (capability, kind) => {
    mocks.getMe.mockResolvedValue({
      ...after,
      businesses: [{ ...createdBusiness, capabilities: [capability] }],
    });
    let saved: object | null = null;
    mocks.vtFetch.mockImplementation(
      async (path: string, options?: { method?: string; body?: string }) => {
        expect(path).toBe(
          `/api/v1/businesses/${businessId}/operation-contacts/${kind}`,
        );
        if (options?.method === 'PUT') {
          expect(JSON.parse(options.body!)).toEqual({
            contactName: 'Asha Patel',
            contactPhone: '+919876543210',
            expectedUpdatedAt: null,
          });
          saved = {
            contact_name: 'Asha Patel',
            phone_e164: '+919876543210',
            phone_verification: 'UNVERIFIED',
            updated_at: '2026-12-12T00:00:00.123456Z',
          };
        }
        return { data: { businessId, kind, contact: saved } };
      },
    );
    await expect(
      completeConnectedOnboarding({ ...input, phone: '+91 98765 43210' }),
    ).resolves.toMatchObject({ businessId });
    expect(mocks.vtFetch).toHaveBeenCalledTimes(3);
  },
);
it('creates one business then confirms both normalized defaults without writing the login phone', async () => {
  mocks.getMe.mockResolvedValueOnce(before).mockResolvedValue(after);
  const saved = new Map<string, object>();
  const writes: string[] = [];
  mocks.vtFetch.mockImplementation(
    async (path: string, options?: { method?: string; body?: string }) => {
      if (path === '/api/v1/me/profile') {
        expect(JSON.parse(options!.body!)).toEqual({
          displayName: 'Asha Patel',
        });
        return { data: { display_name: 'Asha Patel' } };
      }
      if (path === '/api/v1/businesses') return { data: { id: businessId } };
      const kind = path.split('/').at(-1)!;
      if (options?.method === 'PUT') {
        writes.push(kind);
        const body = JSON.parse(options.body!);
        expect(body.expectedUpdatedAt).toBeNull();
        expect(body.contactPhone).toBe('+919876543210');
        saved.set(kind, {
          contact_name: body.contactName,
          phone_e164: body.contactPhone,
          phone_verification: 'UNVERIFIED',
          updated_at: '2026-12-12T00:00:00.123456Z',
        });
      }
      return { data: { businessId, kind, contact: saved.get(kind) ?? null } };
    },
  );
  await completeConnectedOnboarding(input);
  expect(writes).toEqual(['PICKUP', 'DELIVERY']);
  expect(
    mocks.vtFetch.mock.calls.filter(([path]) => path === '/api/v1/businesses'),
  ).toHaveLength(1);
});
it('recovers a committed default after its reply was lost and never overwrites a different default', async () => {
  mocks.getMe.mockResolvedValue(after);
  const contacts = new Map<string, object>();
  let lose = true;
  mocks.vtFetch.mockImplementation(
    async (path: string, options?: { method?: string; body?: string }) => {
      const kind = path.split('/').at(-1)!;
      if (options?.method === 'PUT') {
        contacts.set(kind, {
          contact_name: 'Asha Patel',
          phone_e164: '+919876543210',
          phone_verification: 'UNVERIFIED',
          updated_at: '2026-12-12T00:00:00.123456Z',
        });
        if (lose) {
          lose = false;
          throw Error('Lost contact response');
        }
      }
      return {
        data: { businessId, kind, contact: contacts.get(kind) ?? null },
      };
    },
  );
  await expect(completeConnectedOnboarding(input)).rejects.toThrow(
    'Lost contact response',
  );
  await completeConnectedOnboarding(input);
  expect(
    mocks.vtFetch.mock.calls.filter(
      ([path, options]) =>
        path.endsWith('/PICKUP') && options?.method === 'PUT',
    ),
  ).toHaveLength(1);
  await expect(
    completeConnectedOnboarding({ ...input, phone: '9876543211' }),
  ).rejects.toThrow('different saved operational contact');
  expect(contacts.size).toBe(2);
});
