'use client';
import { createTextI18n } from '@vt/i18n';
import { useOptionalVtLanguage } from '@vt/i18n/react';
import { workflowResources } from '../i18n/workflows';
// Immutable resource engine and fixed translators: never changeLanguage or read
// request/session/business data. The existing root provider owns preference.
const engine = createTextI18n('en', workflowResources);
const bound = {
  en: engine.getFixedT('en', 'vtSharedWorkflows'),
  hi: engine.getFixedT('hi', 'vtSharedWorkflows'),
  kn: engine.getFixedT('kn', 'vtSharedWorkflows'),
};
export function useWorkflowMessages() {
  return bound[useOptionalVtLanguage().language];
}
