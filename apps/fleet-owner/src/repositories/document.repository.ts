import { createRepositoryProxy } from './base.repository';
import { apiDocumentRepository } from '@/api/repositories/apiDocument.repository';

export type DocumentRepository = typeof apiDocumentRepository;
export const documentRepository = createRepositoryProxy(
  () => apiDocumentRepository,
);
