import React, { useState } from 'react';
import { Outlet } from '@/lib/navigation';
import { Sidebar } from '@/components/navigation/Sidebar';
import { Header } from '@/components/navigation/Header';
import { Footer } from '@/components/navigation/Footer';

export const MainLayout: React.FC<{ children?: React.ReactNode }> = ({
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-sand-canvas text-ink">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />

      {/* Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="mx-auto w-full max-w-[1360px] flex-1 overflow-y-auto px-4 py-6 lg:px-8">
          {children ?? <Outlet />}
        </main>
        <Footer />
      </div>
    </div>
  );
};
