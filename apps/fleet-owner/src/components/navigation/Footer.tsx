import React from 'react';
import { BRAND_CONFIG } from '@/config/brand';

export const Footer: React.FC = () => {
  return (
    <footer className="flex flex-col items-center justify-between gap-2 border-t border-line/80 bg-white px-4 py-3.5 font-archivo text-xs text-ink-muted sm:flex-row lg:px-8 lg:pr-16">
      <div>© 2026 {BRAND_CONFIG.name} · Fleet Owner Portal</div>
      <div className="flex items-center gap-3">
        <span>Help Centre</span>
        <span aria-hidden="true">·</span>
        <span>Terms</span>
        <span aria-hidden="true">·</span>
        <span>Privacy</span>
      </div>
    </footer>
  );
};
