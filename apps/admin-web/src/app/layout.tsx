import type { Metadata } from 'next';
import './globals.css';
import { BRAND_NAME } from '@/config/brand';
import { AdminLanguageProvider } from './language-provider';
export const metadata: Metadata = {
  title: `${BRAND_NAME} Operations`,
  description: `Internal ${BRAND_NAME} operations dashboard`,
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AdminLanguageProvider>{children}</AdminLanguageProvider>
      </body>
    </html>
  );
}
