// constants/theme.ts
// Single source of truth for all visual decisions in NAADU

export const Colors = {
  // Backgrounds
  black:   '#06060a',
  ink:     '#0e0e16',
  surface: '#14141f',
  card:    '#1c1c2a',

  // Borders / lines
  line:    'rgba(255,255,255,0.06)',
  lineMid: 'rgba(255,255,255,0.12)',

  // Brand
  gold:    '#f0c040',
  goldDim: 'rgba(240,192,64,0.15)',
  goldFaint:'rgba(240,192,64,0.08)',

  // Accents
  cyan:    '#00e8c8',
  cyanDim: 'rgba(0,232,200,0.12)',
  rose:    '#ff4466',
  roseDim: 'rgba(255,68,102,0.12)',

  // Text
  fg:      '#eeeeff',
  fg2:     '#888899',
  fg3:     '#3a3a50',
} as const;

export const FontFamily = {
  display: 'BebasNeue',       // Big headings, numbers, brand name
  mono:    'SpaceMono',       // Labels, data, small caps
  body:    'Inter',           // Everything else
} as const;

export const FontSize = {
  xs:   10,
  sm:   12,
  base: 14,
  md:   16,
  lg:   20,
  xl:   28,
  '2xl': 32,
  xxl:  36,
  hero: 72,
  full: 999,
} as const;

export const Radius = {
  sm:  8,
  md:  12,
  lg:  16,
  xl:  20,
  pill: 100,
  full:999
} as const;

export const Spacing = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  32,
  xxl: 48,
} as const;

// Zone energy colours (cyan → gold → rose as energy increases)
export const energyColor = (pct: number): string => {
  if (pct >= 90) return Colors.rose;
  if (pct >= 50) return Colors.gold;
  return Colors.cyan;
};

// Rarity tier config
export const Rarity = {
  common:    { label: 'Common',    color: Colors.fg3,  bg: 'rgba(255,255,255,0.04)' },
  rare:      { label: 'Rare',      color: Colors.cyan, bg: 'rgba(0,232,200,0.08)'   },
  legendary: { label: 'Legendary', color: Colors.gold, bg: 'rgba(240,192,64,0.08)'  },
} as const;

export type RarityTier = keyof typeof Rarity;
