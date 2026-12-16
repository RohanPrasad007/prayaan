import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import { AppHeader } from '@/components/layout/app-header';
import { MobileBottomBar } from '@/components/layout/mobile-bottom-bar';
import { Footer } from '@/components/shared/footer';
import { AuthProvider } from '@/features/auth/auth-context';
import { WorkspaceProvider } from '@/features/workspace/workspace-context';
import { VendorQueryProvider } from '@/features/query/query-provider';
import { WebsiteInitialization } from '@/components/layout/website-initialization';
import { Toaster } from '@vt/ui/components/sonner';

import { BRAND_CONFIG } from '@/config/brand';
import { VendorLanguageProvider } from './language-provider';

export const metadata: Metadata = {
  title: BRAND_CONFIG.fullName,
  description: 'Responsive vendor e-commerce platform for buyers and sellers',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-[#DCFCE7] selection:text-[#165B33]">
        <VendorLanguageProvider>
          <Suspense fallback={null}>
            <AuthProvider>
              <VendorQueryProvider>
                <WorkspaceProvider>
                  <WebsiteInitialization />
                  <AppHeader />
                  <main className="flex-1 pb-16 md:pb-0">{children}</main>
                  <Footer />
                  <MobileBottomBar />
                </WorkspaceProvider>
              </VendorQueryProvider>
            </AuthProvider>
          </Suspense>
          <Toaster position="top-right" closeButton />
        </VendorLanguageProvider>
      </body>
    </html>
  );
}
