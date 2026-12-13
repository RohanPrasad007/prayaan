---
name: Highway Earth & Ochre
colors:
  surface: '#fff8f5'
  surface-dim: '#e0d8d5'
  surface-bright: '#fff8f5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#faf2ee'
  surface-container: '#f4ece8'
  surface-container-high: '#eee7e3'
  surface-container-highest: '#e9e1dd'
  on-surface: '#1e1b19'
  on-surface-variant: '#57423c'
  inverse-surface: '#33302d'
  inverse-on-surface: '#f7efeb'
  outline: '#8b716a'
  outline-variant: '#dec0b7'
  surface-tint: '#a53c19'
  primary: '#781f00'
  on-primary: '#ffffff'
  primary-container: '#9a3412'
  on-primary-container: '#ffbda9'
  inverse-primary: '#ffb59f'
  secondary: '#904d00'
  on-secondary: '#ffffff'
  secondary-container: '#fe932c'
  on-secondary-container: '#663500'
  tertiary: '#662f1f'
  on-tertiary: '#ffffff'
  tertiary-container: '#834534'
  on-tertiary-container: '#ffbcaa'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdbd1'
  primary-fixed-dim: '#ffb59f'
  on-primary-fixed: '#3a0a00'
  on-primary-fixed-variant: '#842503'
  secondary-fixed: '#ffdcc3'
  secondary-fixed-dim: '#ffb77d'
  on-secondary-fixed: '#2f1500'
  on-secondary-fixed-variant: '#6e3900'
  tertiary-fixed: '#ffdbd1'
  tertiary-fixed-dim: '#ffb5a1'
  on-tertiary-fixed: '#380c02'
  on-tertiary-fixed-variant: '#703626'
  background: '#fff8f5'
  on-background: '#1e1b19'
  surface-variant: '#e9e1dd'
typography:
  display-lg:
    fontFamily: Space Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Work Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Work Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Work Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-lg:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.04em
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.06em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.08em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-tablet: 1.25rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-tablet: 1.5rem
  margin-desktop: 2.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Brand & Style

This design system draws direct inspiration from the storied Indian freight corridors—Grand Trunk Road, NH44, and the dry plateau passes. It channels the visceral, hard-wearing spirit of desi highway transport: weathered iron chassis, baked red earth, roadside dhaba timber, and brass vehicular charms. 

The aesthetic is functional, rugged, and high-visibility, bridging traditional industrial grit with modern logistics precision. Rather than cold warehouse gray, the interface lives in deep burnt clay, sun-bleached sandstone, and dark roasted espresso.

Key attributes:
- **Atmospheric & Tangible**: Resembles stamped tin badges, warm dust-resistant surfaces, and high-durability highway signboards.
- **Extreme Sunlight Readability**: Polarized, high-contrast dark espresso against warm parchment to defeat midday cabin glare on windshield mounts.
- **Durable Simplicity**: Tactile components with decisive borders, generous touch targets, and clear physical hierarchies designed for one-handed operation on rough transit corridors.

## Colors

The color palette captures the heat, dust, and heavy-gauge steel of cross-country trucking. 

- **Primary (`#9A3412` - Terracotta Rust)**: The foundational operational color. Represents baked earth, weathered primer, and chassis enamel. Used for key interactive drivers, primary actions, critical transit milestones, and brand anchors.
- **Secondary (`#D97706` - Warm Brass / Amber)**: Evokes brass horn talismans, reflector studs, and amber highway indicator lamps. Used for active tracking states, cautions, priority badges, and secondary highlights.
- **Tertiary (`#431407` - Smoked Leather / Roasted Cacao)**: Grounding tone for borders, high-emphasis frame containers, and structural dividers.
- **Neutral (`#1C1917` - Deep Espresso)**: Pure stark black is rejected in favor of an ultra-deep, warm petroleum espresso for high-contrast reading without optic fatigue under direct sun.
- **Surfaces**: Canvas defaults to parchment `#FDFBF7` with intermediate containers stepping down to raw sandstone `#F7F3EB` and washed ochre `#EFE9DC` to eliminate sterile digital blues.

## Typography

The typographic hierarchy balances mechanical industrial rigor with swift roadside legibility.

- **Headlines (`Space Grotesk`)**: Geometric, slightly idiosyncratic letterforms that recall retrofitted mechanical signage, mile markers, and bold highway transport lettering. Delivers authority and presence.
- **Body (`Work Sans`)**: Pragmatic, legible, and unpretentious grotesk. Engineered for high readability across dense trip itineraries, waybill details, and inventory manifests.
- **Labels & Numbers (`JetBrains Mono`)**: Strict monospaced treatment for truck registration numbers, diesel tank capacities, axle weight metrics, GPS coordinates, and timestamp logs, preventing number shifting during live updates.

## Layout & Spacing

The layout is built upon an 8pt rhythmic grid adapted for industrial telematics and rugged mobile field usage:

- **Grid Architecture**: 
  - Mobile (< 768px): 4-column fluid layout with `1rem` outer margins and gutters. Minimum tap targets are strictly enforced at 48px to support one-touch driver logging in bumpy conditions.
  - Tablet (768px – 1024px): 8-column layout with `1.5rem` margins for dashboard consoles and field supervisor tablets.
  - Desktop (> 1024px): 12-column layout capped at 1440px maximum content width with split command panels for fleet monitoring and routing.
- **Rhythm & Safe Insets**: Dense data modules (e.g., manifest line items) utilize `space-sm` and `space-md`, while route status overviews and emergency actions expand to `space-lg` and `space-xl` to prevent input errors.

## Elevation & Depth

To avoid optical wash under intense sun glare, this design system does not use faint, cool drop shadows. Depth is established through **Tonal Sandstone Layering** combined with **Warm Ochre-Tinted Hard Accents**:

- **Ground Level (Canvas)**: Warmest base tint `#FDFBF7`.
- **Level 1 (Surface Containers & Cards)**: `#F7F3EB` bordered with a 1px solid outline of `#E7DFD3` or tertiary rust stroke `#78350F` at 20% opacity.
- **Level 2 (Active Cards & Overlays)**: `#FFFFFF` floating over a dry-earth contact shadow: `0 4px 12px -2px rgba(67, 20, 7, 0.12), 0 2px 4px -1px rgba(67, 20, 7, 0.08)`.
- **Level 3 (Modals & Emergency Drawers)**: High-contrast parchment sheet elevated with an ambient amber-rust aura: `0 12px 32px -4px rgba(67, 20, 7, 0.22)`.
- **Physical Chamfers**: Critical transport buttons and summary callouts feature a subtle 2px bottom offset border in deep roasted espresso (`#1C1917` or `#78350F`) giving them a stamped mechanical switchboard appearance.

## Shapes

The interface embraces a **Soft/Industrial (`roundedness: 1`)** silhouette. Sharp enough to feel engineered, robust, and vehicular, but softened just enough (`0.25rem` standard, `0.5rem` for large panels) to remain modern and touch-friendly.

- Standard buttons, text fields, and metric tokens use `rounded` (4px).
- Fleet vehicle cards, route summary cards, and modal dialogs use `rounded-lg` (8px).
- Status tags and registration plates retain tight, industrial geometric cuts, eschewing bubbly or fully pill-shaped roundings to stay faithful to vehicular signage.

## Components

### Buttons
- **Primary**: Rich Terracotta Rust (`#9A3412`) solid fill with white text (`#FFFFFF`) and a subtle bottom lip border (`#78350F`). Active state applies a downward 1px transform to create a physical push feel.
- **Secondary**: Sandstone (`#EFE9DC`) surface with dark espresso text (`#1C1917`) and a 1.5px border in Terracotta Rust (`#9A3412`).
- **Emergency / Toll Alert**: Warm Amber (`#D97706`) background with deep espresso typography for maximum urgent legibility.

### Chips & Status Badges
- Constructed with monospaced lettering (`JetBrains Mono`, `label-md`).
- Designed like metallic chassis stamps: solid 1px border with a soft ochre background.
  - *In Transit*: Ochre wash `#FEF3C7` with `#92400E` text and border.
  - *Checkpoint Cleared*: Muted earthy moss `#ECFDF5` with `#065F46` text.
  - *Delayed / Maintenance*: Deep terracotta `#FEE2E2` with `#9A3412` text.

### Vehicle & Consignment Cards
- Heavy parchment base (`#F7F3EB`) bounded by a 1px border (`#E5DECE`).
- Clear visual dividing line separating the vehicle identity (truck type, plate number) from operational data (axle load, destination ETA).
- Key numbers rendered in `Space Grotesk` display weights for quick distance scanning.

### Input Fields
- Grounded with an off-white background (`#FFFFFF`), an espresso label, and a sturdy 1.5px sandstone border (`#D6CEBE`).
- Focus state switches to a crisp 2px Terracotta Rust border (`#9A3412`) with a subtle `#9A341215` halo glow. Includes high-contrast placeholder styling in deep muted clay (`#78716C`).

### Checkboxes & Radios
- Square forms with slight 2px edge rounding. 
- Inactive state uses a bold 2px frame in `#78716C`. Checked state fills with `#9A3412` and displays a crisp parchment checkmark or center pip.

### Highway Telematics Gauge (System Extension)
- High-contrast diesel and battery bars built using segmented horizontal blocks reminiscent of mechanical dashboard readouts rather than smooth circular rings, ensuring immediate readability under rattling road conditions.