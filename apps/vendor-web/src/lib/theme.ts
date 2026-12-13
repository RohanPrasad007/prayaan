/**
 * Prayaan Design System Tokens & Styling Contracts
 * "Prayaan Modern Agri-Green" — Clean Agricultural Trade & Logistics Theme
 * - Primary: Deep Forest Green (#165B33 / #104426)
 * - Secondary: Agri-Green (#16A34A)
 * - Surfaces: Soft Sage Canvas (#F6F9F7) & Crisp White (#FFFFFF / #F0F6F2)
 * - Typography: Space Grotesk (Headlines) + Work Sans (Body) + JetBrains Mono (Tabular Metrics/IDs)
 */

export const THEME_TOKENS = {
  colors: {
    brand: {
      primary: '#165b33',
      primaryHover: '#104426',
      primaryActive: '#0d381f',
      primaryLight: '#e7f5ec',
      primaryBorder: '#bbf7d0',
    },
    surfaces: {
      background: '#f6f9f7',
      surface: '#ffffff',
      surfaceMuted: '#e8f0ea',
      surfaceSubtle: '#f0f6f2',
      surfaceHigh: '#dde8e0',
      border: '#d7e4dc',
      borderStrong: '#7a9184',
    },
    text: {
      primary: '#112218',
      secondary: '#4b6355',
      muted: '#7a9184',
      subtle: '#d7e4dc',
      inverse: '#ffffff',
    },
    status: {
      success: {
        bg: '#eaf7ee',
        border: '#bbf7d0',
        text: '#15803d',
        badge: 'bg-[#EAF7EE] text-[#15803D] border-[#BBF7D0]',
      },
      warning: {
        bg: '#fef3c7',
        border: '#fde68a',
        text: '#b45309',
        badge: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
      },
      error: {
        bg: '#fef2f2',
        border: '#fecaca',
        text: '#b91c1c',
        badge: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
      },
      info: {
        bg: '#e7f5ec',
        border: '#bbf7d0',
        text: '#14532d',
        badge: 'bg-[#E7F5EC] text-[#14532D] border-[#BBF7D0]',
      },
      demo: {
        bg: '#fef3c7',
        border: '#fde68a',
        text: '#b45309',
        badge:
          'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] font-semibold tracking-wide font-mono',
      },
    },
  },
  typography: {
    fontHeadline: "'Space Grotesk', system-ui, sans-serif",
    fontBody: "'Work Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', ui-monospace, monospace",
  },
  radii: {
    sm: '0.375rem', // 6px
    md: '0.5rem', // 8px
    lg: '0.75rem', // 12px
    xl: '1rem', // 16px
    full: '9999px',
  },
} as const;

export const ORDER_STATUS_CONFIG = {
  placed: {
    label: 'Order Placed',
    variant: 'info' as const,
    description: 'Order registered on platform awaiting dispatch',
  },
  confirmed: {
    label: 'Confirmed',
    variant: 'info' as const,
    description: 'Order confirmed with seller',
  },
  assigned: {
    label: 'Assigned Dock',
    variant: 'info' as const,
    description: 'Order assigned to vendor for review',
  },
  ready_for_dispatch: {
    label: 'Ready for Dispatch',
    variant: 'warning' as const,
    description: 'Dispatch point instructions ready',
  },
  in_transit: {
    label: 'In Transit',
    variant: 'default' as const,
    description: 'Consignment is moving on assigned route',
  },
  delivered: {
    label: 'Confirmed / Loaded',
    variant: 'success' as const,
    description: 'Fulfilment verified and confirmed',
  },
  issue_raised: {
    label: 'Failed / Blocked',
    variant: 'destructive' as const,
    description: 'Order exception or dispute in review',
  },
  cancelled: {
    label: 'Cancelled',
    variant: 'outline' as const,
    description: 'Order cancelled before dispatch',
  },
} as const;

export type OrderStatusKey = keyof typeof ORDER_STATUS_CONFIG;

export const PAYMENT_STATUS_CONFIG = {
  simulated_success: {
    label: 'Simulated Success',
    variant: 'success' as const,
    isPaid: true,
  },
  simulated_pending: {
    label: 'Simulated Pending',
    variant: 'warning' as const,
    isPaid: false,
  },
  simulated_failed: {
    label: 'Simulated Failed',
    variant: 'destructive' as const,
    isPaid: false,
  },
} as const;

export type PaymentStatusKey = keyof typeof PAYMENT_STATUS_CONFIG;
