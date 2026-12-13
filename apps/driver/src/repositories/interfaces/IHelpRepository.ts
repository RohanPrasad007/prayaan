import type { Result } from '@/src/models/common';
import type {
  HelpTopic,
  HelpTopicCategory,
  SupportContact,
  LocalSupportRequest,
  SupportRequest,
} from '@/src/models/help';

export interface IHelpRepository {
  getHelpTopics(category?: HelpTopicCategory): Promise<Result<HelpTopic[]>>;
  getHelpTopicById(id: string): Promise<Result<HelpTopic>>;
  getSupportContacts(): Promise<Result<SupportContact[]>>;
  submitSupportRequest(
    req: Omit<
      LocalSupportRequest,
      'requestId' | 'createdAt' | 'syncStatus' | 'driverId'
    > & {
      driverId?: string;
    },
  ): Promise<Result<SupportRequest>>;
  getSupportRequests(): Promise<Result<SupportRequest[]>>;
}
