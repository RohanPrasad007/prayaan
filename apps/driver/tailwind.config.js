/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Prayaan In-Cab Agri-Green Color System
        surface: {
          DEFAULT: '#F5F8F6',
          dim: '#DCE7DF',
          bright: '#FFFFFF',
          lowest: '#FFFFFF',
          low: '#F0F6F2',
          subtle: '#F0F6F2',
          container: '#E8F0EA',
          high: '#DCE7DF',
          highest: '#D1DFD5',
          variant: '#E8F0EA',
        },
        'on-surface': {
          DEFAULT: '#112218',
          variant: '#4B6355',
        },
        primary: {
          DEFAULT: '#165B33',
          container: '#104426',
          fixed: '#E7F5EC',
          'fixed-dim': '#BBF7D0',
        },
        'on-primary': {
          DEFAULT: '#FFFFFF',
          container: '#DCFCE7',
          fixed: '#0B2E1A',
          'fixed-variant': '#14532D',
        },
        'inverse-primary': '#86EFAC',
        secondary: {
          DEFAULT: '#16A34A',
          container: '#22C55E',
          fixed: '#DCFCE7',
          'fixed-dim': '#86EFAC',
        },
        'on-secondary': {
          DEFAULT: '#FFFFFF',
          container: '#14532D',
          fixed: '#052E16',
          'fixed-variant': '#15803D',
        },
        tertiary: {
          DEFAULT: '#B45309',
          container: '#FEF3C7',
          fixed: '#FEF3C7',
          'fixed-dim': '#FDE68A',
        },
        'on-tertiary': {
          DEFAULT: '#FFFFFF',
          container: '#78350F',
          fixed: '#451A03',
          'fixed-variant': '#92400E',
        },
        error: {
          DEFAULT: '#B91C1C',
          container: '#FEE2E2',
        },
        'on-error': {
          DEFAULT: '#FFFFFF',
          container: '#7F1D1D',
        },
        outline: {
          DEFAULT: '#7A9184',
          variant: '#D7E4DC',
        },
        background: '#F5F8F6',
        'on-background': '#112218',
        // Semantic field status tokens
        status: {
          confirmed: '#15803D',
          'confirmed-bg': '#EAF7EE',
          pending: '#B45309',
          'pending-bg': '#FEF3C7',
          blocked: '#B91C1C',
          'blocked-bg': '#FEF2F2',
          assigned: '#165B33',
          'assigned-bg': '#E7F5EC',
        },
      },
      fontFamily: {
        space: ['SpaceGrotesk_600SemiBold'],
        'space-bold': ['SpaceGrotesk_700Bold'],
        work: ['WorkSans_400Regular'],
        'work-medium': ['WorkSans_500Medium'],
        'work-bold': ['WorkSans_600SemiBold'],
        mono: ['JetBrainsMono_500Medium'],
        'mono-bold': ['JetBrainsMono_700Bold'],
      },
    },
  },
  plugins: [],
};
