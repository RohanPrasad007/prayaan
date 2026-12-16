'use client';
import { localizeSystemNotification } from '@vt/api-contract/notification-localization';
import { useOptionalVtLanguage } from '@vt/i18n/react';
export function useNotificationPresentation() {
  const { language } = useOptionalVtLanguage();
  return (notice: { eventKind?: string; title: string; message: string }) =>
    localizeSystemNotification(
      { kind: notice.eventKind, title: notice.title, body: notice.message },
      language,
    );
}
