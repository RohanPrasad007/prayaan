/**
 * Prayaan Drivers App — "In-Cab Agri-Green" Design Tokens
 * High-contrast, glare-resistant, and engineered for cab legibility.
 */

export const VT_THEME = {
  colors: {
    // Surfaces
    surface: '#F5F8F6',
    surfaceDim: '#DCE7DF',
    surfaceBright: '#FFFFFF',
    surfaceLowest: '#FFFFFF',
    surfaceLow: '#F0F6F2',
    surfaceSubtle: '#F0F6F2',
    surfaceContainer: '#E8F0EA',
    surfaceHigh: '#DCE7DF',
    surfaceHighest: '#D1DFD5',
    background: '#F5F8F6',

    // Text & Content
    onSurface: '#112218',
    onSurfaceVariant: '#4B6355',
    onBackground: '#112218',

    // Primary (Prayaan Forest Green)
    primary: '#165B33',
    primaryContainer: '#104426',
    primaryFixed: '#E7F5EC',
    onPrimary: '#FFFFFF',
    onPrimaryContainer: '#DCFCE7',

    // Secondary (Fresh Agri-Green)
    secondary: '#16A34A',
    secondaryContainer: '#22C55E',
    secondaryFixed: '#DCFCE7',
    onSecondary: '#FFFFFF',
    onSecondaryContainer: '#14532D',

    // Tertiary (Warm Amber Accent)
    tertiary: '#B45309',
    tertiaryContainer: '#FEF3C7',
    onTertiary: '#FFFFFF',

    // Structural Borders & Outlines
    outline: '#7A9184',
    outlineVariant: '#D7E4DC',

    // Status / Telematics
    status: {
      confirmed: '#15803D',
      confirmedBg: '#EAF7EE',
      pending: '#B45309',
      pendingBg: '#FEF3C7',
      blocked: '#B91C1C',
      blockedBg: '#FEF2F2',
      assigned: '#165B33',
      assignedBg: '#E7F5EC',
    },

    // Emergency / Error
    error: '#B91C1C',
    errorContainer: '#FEE2E2',
    onError: '#FFFFFF',
    onErrorContainer: '#7F1D1D',
  },
  typography: {
    fontFamilies: {
      headline: 'SpaceGrotesk_700Bold',
      headlineMedium: 'SpaceGrotesk_600SemiBold',
      body: 'WorkSans_400Regular',
      bodyMedium: 'WorkSans_500Medium',
      bodyBold: 'WorkSans_600SemiBold',
      mono: 'JetBrainsMono_500Medium',
      monoBold: 'JetBrainsMono_700Bold',
    },
  },
  layout: {
    minTouchTarget: 48,
    primaryActionHeight: 56,
    inputHeight: 52,
    borderRadius: {
      sm: 6,
      base: 10,
      lg: 14,
      xl: 18,
    },
    borders: {
      mechanicalLip: 2,
      standard: 1,
      heavy: 1.5,
    },
  },
} as const;

export type VTTheme = typeof VT_THEME;
