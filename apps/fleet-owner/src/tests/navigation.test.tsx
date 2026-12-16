import { renderFleetLanguage as render } from './render-fleet-language';
import { BRAND_CONFIG } from '@/config/brand';
import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Sidebar } from '@/components/navigation/Sidebar';
import { Header } from '@/components/navigation/Header';
import { Footer } from '@/components/navigation/Footer';

describe('Navigation Components', () => {
  it('renders Sidebar with fallback VT brand and all numbered items', () => {
    render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>,
    );

    expect(screen.getByText(BRAND_CONFIG.name)).toBeInTheDocument();
    expect(screen.getByText('Fleet Owner Portal')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Transport Requests')).toBeInTheDocument();
    expect(screen.getByText('Assignments')).toBeInTheDocument();
    expect(screen.getByText('Vehicles')).toBeInTheDocument();
    expect(screen.getByText('Drivers')).toBeInTheDocument();
    expect(screen.getByText('Notifications')).toBeInTheDocument();
    expect(screen.getByText('Subscription')).toBeInTheDocument();
    expect(screen.getByText('Profile / Sign out')).toBeInTheDocument();
  });

  it('renders Header with breadcrumb and workspace verification', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Header />
      </MemoryRouter>,
    );

    expect(screen.getByText(/dashboard/i)).toBeInTheDocument();
    expect(screen.getByText('Workspace')).toBeInTheDocument();
    expect(
      await screen.findByText(/Fleet identity unavailable/i),
    ).toBeInTheDocument();
  });

  it('renders Footer with copyright and legal links', () => {
    render(<Footer />);
    expect(
      screen.getByText(`© 2026 ${BRAND_CONFIG.name} · Fleet Owner Portal`),
    ).toBeInTheDocument();
    expect(screen.getByText(/Fleet Owner Portal/i)).toBeInTheDocument();
  });
});
