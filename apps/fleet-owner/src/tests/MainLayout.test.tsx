import { renderFleetLanguage as render } from './render-fleet-language';
import { BRAND_CONFIG } from '@/config/brand';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { MainLayout } from '@/layouts/MainLayout';

describe('MainLayout Component Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders MainLayout with Sidebar, Header, page content, and Footer without verification banner', async () => {
    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route
                path="/dashboard"
                element={
                  <div data-testid="test-child-page">Dashboard Content</div>
                }
              />
            </Route>
          </Routes>
        </MemoryRouter>,
      );
    });

    // Sidebar & Header are present
    expect(screen.getAllByText(BRAND_CONFIG.name).length).toBeGreaterThan(0);

    // Page content is rendered
    expect(screen.getByTestId('test-child-page')).toBeInTheDocument();

    // Banner is not displayed
    expect(
      screen.queryByTestId('verification-mode-banner'),
    ).not.toBeInTheDocument();
  });
});
