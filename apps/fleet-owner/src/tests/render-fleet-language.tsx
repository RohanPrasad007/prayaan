import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { FleetLanguageProvider } from '@/app/language-provider';

export function renderFleetLanguage(ui: ReactElement, options?: RenderOptions) {
  return render(ui, { wrapper: FleetLanguageProvider, ...options });
}
