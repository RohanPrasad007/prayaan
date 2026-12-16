'use client';
import { useEffect } from 'react';
/** Wait for async order content; initial router hash scrolling can run on the loading skeleton. */
export function useOrderAnchor(
  orderId: string | undefined,
  prefix: 'cargo-' | 'consignment-' | 'pickup-',
) {
  useEffect(() => {
    if (!orderId) return;
    let anchor: string;
    try {
      anchor = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    if (!anchor.startsWith(prefix)) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(anchor);
      if (target) {
        target.style.scrollMarginTop = '96px';
        target.scrollIntoView?.({ block: 'start' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [orderId, prefix]);
}
