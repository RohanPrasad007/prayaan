'use client';
import { useOptionalVtLanguage } from '@vt/i18n/react';
import { createReferenceLabel } from './reference';
export function useReferenceLabel() {
  return createReferenceLabel(useOptionalVtLanguage().language);
}
