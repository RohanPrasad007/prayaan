import { subjectResources } from './subject-review';
import { documentFormResources } from './document-form';
import { verificationResources } from './verification';
import { reviewResources } from './reviews';
import { recordResources } from './records';
import { accessResources } from './access';
import { caseResources } from './cases';
import { overviewResources } from './overview';
import { shellResources } from './shell';
import { queueResources } from './queues';
export const adminResources = {
  en: {
    ...overviewResources.en,
    ...shellResources.en,
    ...queueResources.en,
    ...caseResources.en,
    ...accessResources.en,
    ...recordResources.en,
    ...reviewResources.en,
    ...verificationResources.en,
    ...documentFormResources.en,
    ...subjectResources.en,
  },
  hi: {
    ...overviewResources.hi,
    ...shellResources.hi,
    ...queueResources.hi,
    ...caseResources.hi,
    ...accessResources.hi,
    ...recordResources.hi,
    ...reviewResources.hi,
    ...verificationResources.hi,
    ...documentFormResources.hi,
    ...subjectResources.hi,
  },
  kn: {
    ...overviewResources.kn,
    ...shellResources.kn,
    ...queueResources.kn,
    ...caseResources.kn,
    ...accessResources.kn,
    ...recordResources.kn,
    ...reviewResources.kn,
    ...verificationResources.kn,
    ...documentFormResources.kn,
    ...subjectResources.kn,
  },
};
