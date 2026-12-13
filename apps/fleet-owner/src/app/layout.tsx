import { BRAND_CONFIG } from '@/config/brand';
import type { Metadata } from 'next';
import '../assets/index.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: `${BRAND_CONFIG.name}`,
  description: 'Fleet owner portal',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
