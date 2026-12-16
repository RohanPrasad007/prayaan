'use client';
import { useVtMessages } from '@vt/i18n/react';

export function WorkspaceLoading() {
  const { t } = useVtMessages();
  return <p role="status">{t('common.loading')}</p>;
}
