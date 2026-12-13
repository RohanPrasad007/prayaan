import type { IHelpRepository } from '@/src/repositories/interfaces/IHelpRepository';

export async function loadHelpContent(repository: IHelpRepository) {
  const [topics, contacts, requests] = await Promise.all([
    repository.getHelpTopics(),
    repository.getSupportContacts(),
    repository.getSupportRequests(),
  ]);

  if (!topics.success) throw new Error(topics.error.message);
  if (!contacts.success) throw new Error(contacts.error.message);
  return {
    topics: topics.data,
    contacts: contacts.data,
    requests: requests.success ? requests.data : [],
    requestError: requests.success ? null : requests.error.message,
  };
}
