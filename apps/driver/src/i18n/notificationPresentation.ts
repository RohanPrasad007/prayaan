import type { InAppNotification } from '@/src/models/notification';
import {
  notificationCopy,
  poolRouteNotificationVariants,
} from './notificationCopy';
import { driverCopy } from './copy';

export function notificationPresentation(notice: InAppNotification) {
  const code = notice.eventKind?.toUpperCase();
  const kind = code as keyof typeof notificationCopy | undefined;
  const variant =
    code === 'POOL_ROUTE_UPDATED'
      ? Object.values(poolRouteNotificationVariants).find(
          (v) => v.title === notice.title && v.body === notice.body,
        )
      : undefined;
  const content = variant ?? (kind ? notificationCopy[kind] : undefined);
  // Only known system templates are localized. Custom business messages remain records.
  const titleKnown = content && notice.title === content.title;
  const bodyKnown = content && notice.body === content.body;
  const generic = notice.body.startsWith('System alert for event ');
  const derivedTitle = code && notice.title === code.replace(/_/g, ' ');
  return {
    title: titleKnown
      ? driverCopy(content.title)
      : derivedTitle
        ? content
          ? driverCopy(content.title)
          : driverCopy('Operational notification')
        : notice.title,
    body: bodyKnown
      ? driverCopy(content.body)
      : generic
        ? driverCopy('Recorded event: {value0}', {
            value0: notice.eventKind ?? notice.type,
          })
        : notice.body,
    original: (!titleKnown && !derivedTitle) || (!bodyKnown && !generic),
  };
}
