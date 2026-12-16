import type { InAppNotification } from '@/src/models/notification';
import { localizeSystemNotification } from '@vt/api-contract/notification-localization';
import { useDriverLanguage } from './driverLanguage';
/** Exact known system fields only; custom business statements stay original. */
export function notificationPresentation(notice: InAppNotification) {
  return localizeSystemNotification(
    { kind: notice.eventKind, title: notice.title, body: notice.body },
    useDriverLanguage.getState().language,
  );
}
