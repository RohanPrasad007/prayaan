import { BRAND_CONFIG } from '@/config/brand';
export const APP_CONFIG = {
  name: `${BRAND_CONFIG.name}`,
  shortName: `${BRAND_CONFIG.name}`,
  fullName: `${BRAND_CONFIG.name} — B2B Wholesale Marketplace & Freight Coordination`,
  tagline: 'Connecting Wholesale Buyers, Suppliers, and Freight Coordination',
  simulatedPaymentDisclaimer: 'DEMO — NO REAL MONEY MOVED',
  priceEditLimitPerDay: 2, // Manual asking-price updates per seller per IST calendar day
  advanceGoodsPercentage: 0.2, // 20% of aggregate goods
  balanceGoodsPercentage: 0.8, // 80% remaining balance
} as const;

export const SUPPORTED_UNITS = [
  'Piece',
  'Unit',
  'Set',
  'Pair',
  'Dozen',
  'Pack',
  'Box',
  'Carton',
  'Bag',
  'Kilogram',
  'Gram',
  'Milligram',
  'Tonne',
  'Litre',
  'Millilitre',
  'Metre',
  'Centimetre',
  'Millimetre',
  'Kilometre',
  'Square Metre',
  'Square Foot',
  'Square Inch',
  'Cubic Metre',
  'Cubic Foot',
  'Roll',
  'Sheet',
  'Ream',
  'Reel',
  'Drum',
  'Bottle',
  'Can',
  'Jar',
  'Sack',
  'Bundle',
  'Bale',
  'Pallet',
  'Gross',
  'Tablet',
  'Capsule',
  'Strip',
  'Vial',
  'Ampoule',
  'Watt',
  'Kilowatt',
  'Kilowatt-hour',
  'Volt',
  'Ampere',
  'Hour',
  'Day',
  'Week',
  'Month',
  'Year',
  'Service',
  'Project',
  'Job',
] as const;

export type SupportedUnit =
  | (typeof SUPPORTED_UNITS)[number]
  | 'MT'
  | 'Quintal'
  | 'KG'
  | 'Bags'
  | 'Boxes'
  | 'Cartons'
  | 'Units'
  | 'Pieces';

export const PAYMENT_METHODS = [
  {
    id: 'upi',
    label: 'UPI (Simulated)',
    description: 'Instant simulated transfer via Virtual Payment Address',
  },
  {
    id: 'neft',
    label: 'NEFT (Simulated)',
    description: 'Simulated National Electronic Funds Transfer',
  },
  {
    id: 'rtgs',
    label: 'RTGS (Simulated)',
    description: 'Simulated Real-Time Gross Settlement',
  },
] as const;

export const NAV_LINKS = [
  { href: '/', label: 'Dashboard', icon: 'LayoutDashboard' },
  { href: '/catalogue', label: 'Catalogue', icon: 'PackageSearch' },
  { href: '/listings', label: 'My Listings', icon: 'Boxes' },
  { href: '/orders', label: 'Orders', icon: 'Truck' },
  { href: '/negotiations', label: 'Trade Chat', icon: 'Handshake' },
  { href: '/subscription', label: 'Subscription', icon: 'CreditCard' },
  { href: '/notifications', label: 'Notifications', icon: 'Bell' },
  { href: '/profile', label: 'Profile', icon: 'User' },
] as const;
