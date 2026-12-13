import { createError, createSuccess } from '@/src/models/common';
import type { IHelpRepository } from '@/src/repositories/interfaces/IHelpRepository';
import { loadHelpContent } from './loadHelpContent';

const repository = {
  getHelpTopics: jest.fn(),
  getSupportContacts: jest.fn(),
  getSupportRequests: jest.fn(),
} as unknown as IHelpRepository & {
  getHelpTopics: jest.Mock;
  getSupportContacts: jest.Mock;
  getSupportRequests: jest.Mock;
};

beforeEach(() => {
  jest.resetAllMocks();
  repository.getHelpTopics.mockResolvedValue(createSuccess([]));
  repository.getSupportContacts.mockResolvedValue(createSuccess([]));
  repository.getSupportRequests.mockResolvedValue(createSuccess([]));
});

it('returns all three help collections after successful reads', async () => {
  expect(await loadHelpContent(repository)).toEqual({
    topics: [],
    contacts: [],
    requests: [],
    requestError: null,
  });
});

it.each(['getHelpTopics', 'getSupportContacts'] as const)(
  'surfaces a %s failure instead of presenting an empty help center',
  async (method) => {
    repository[method].mockResolvedValue(
      createError('OFFLINE', `${method} unavailable`),
    );
    await expect(loadHelpContent(repository)).rejects.toThrow(
      `${method} unavailable`,
    );
  },
);

it('keeps local guidance available when connected request history is offline', async () => {
  repository.getSupportRequests.mockResolvedValue(
    createError('OFFLINE', 'History unavailable'),
  );
  expect(await loadHelpContent(repository)).toEqual({
    topics: [],
    contacts: [],
    requests: [],
    requestError: 'History unavailable',
  });
});
