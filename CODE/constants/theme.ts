// Native Sound — Design Tokens & Multi-Theme System
// Centralized theme constants and theme definitions supporting Classic, BW,
// and 5 curated dark horror themes with custom bundled TTF typography.

export const Radii = {
  standard: 8,
  large: 12,
} as const;

export type ThemeMode =
  | 'default'
  | 'bw'
  | 'crimson_crypt'
  | 'asylum_tape'
  | 'spectral_fog'
  | 'occult_grimoire'
  | 'abyssal_void';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  primary: string;
  accent: string;
  accentSecondary: string;
  danger: string;
  success: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  iconColor: string;
  onPrimary: string;
  headerIconColor: string;
  cardIconColor: string;
  cardIconLikedColor: string;
  heartOutlineColor: string;
  trashIconColor: string;
  dropdownBorder: string;
  dropdownIconColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  activeRowBg: string;
  activeTint: string;
  iconCircleBg: string;
  cardIconBg: string;
  cardIconLikedBg: string;
  draggedRowBg: string;
}

export interface ThemeTypography {
  family: string | undefined;
  familyBold: string | undefined;
  fontFamily: string | undefined;
  fontFamilyBold: string | undefined;
  headerFontSize: number;
  letterSpacing: number;
  lineHeightMultiplier: number;
  disableSyntheticBold: boolean;
}

export interface Theme {
  name: ThemeMode;
  displayName: string;
  pillLabel: string;
  colors: ThemeColors;
  fonts: ThemeTypography;
  radii: typeof Radii;
}

export const DefaultTheme: Theme = {
  name: 'default',
  displayName: 'Classic',
  pillLabel: 'Classic',
  colors: {
    background: '#121212',
    surface: '#1e1e1e',
    surfaceSubtle: '#161616',
    border: '#2c2c2c',
    primary: '#0d6efd', // Bootstrap Primary Blue
    accent: '#0d6efd',
    accentSecondary: '#dc3545',
    danger: '#dc3545', // Heart red
    success: '#198754', // Bootstrap Success Green
    textPrimary: '#ffffff',
    textSecondary: '#9e9e9e',
    textMuted: '#9e9e9e',
    iconColor: '#ffffff',
    onPrimary: '#ffffff',
    headerIconColor: '#ffffff',
    cardIconColor: '#ffffff',
    cardIconLikedColor: '#ffffff',
    heartOutlineColor: '#9e9e9e',
    trashIconColor: '#9e9e9e',
    dropdownBorder: '#2c2c2c',
    dropdownIconColor: '#ffffff',
    badgeBg: 'rgba(13, 110, 253, 0.15)',
    badgeBorder: 'rgba(13, 110, 253, 0.3)',
    badgeText: '#0d6efd',
    activeRowBg: 'rgba(13, 110, 253, 0.15)',
    activeTint: 'rgba(13, 110, 253, 0.3)',
    iconCircleBg: 'rgba(13, 110, 253, 0.15)',
    cardIconBg: 'rgba(13, 110, 253, 0.15)',
    cardIconLikedBg: 'rgba(220, 53, 69, 0.15)',
    draggedRowBg: '#242d3d',
  },
  fonts: {
    family: 'Inter',
    familyBold: 'Inter-Bold',
    fontFamily: 'Inter',
    fontFamilyBold: 'Inter-Bold',
    headerFontSize: 28,
    letterSpacing: 0,
    lineHeightMultiplier: 1.25,
    disableSyntheticBold: false,
  },
  radii: Radii,
};

export const BWTheme: Theme = {
  name: 'bw',
  displayName: 'BW',
  pillLabel: 'BW',
  colors: {
    background: '#0a0a0a',
    surface: '#161616',
    surfaceSubtle: '#121212',
    border: '#2a2a2a',
    primary: '#ffffff', // Pure monochrome white
    accent: '#ffffff',
    accentSecondary: '#ffffff',
    danger: '#ffffff', // Monochrome white for hearts/accents
    success: '#ffffff',
    textPrimary: '#ffffff',
    textSecondary: '#8a8a8a',
    textMuted: '#8a8a8a',
    iconColor: '#ffffff',
    onPrimary: '#000000',
    headerIconColor: '#ffffff',
    cardIconColor: '#ffffff',
    cardIconLikedColor: '#ffffff',
    heartOutlineColor: '#8a8a8a',
    trashIconColor: '#8a8a8a',
    dropdownBorder: '#2a2a2a',
    dropdownIconColor: '#ffffff',
    badgeBg: 'rgba(255, 255, 255, 0.12)',
    badgeBorder: 'rgba(255, 255, 255, 0.25)',
    badgeText: '#ffffff',
    activeRowBg: 'rgba(255, 255, 255, 0.12)',
    activeTint: 'rgba(255, 255, 255, 0.25)',
    iconCircleBg: 'rgba(255, 255, 255, 0.12)',
    cardIconBg: 'rgba(255, 255, 255, 0.12)',
    cardIconLikedBg: 'rgba(255, 255, 255, 0.12)',
    draggedRowBg: '#242424',
  },
  fonts: {
    family: 'Junge-Regular',
    familyBold: 'Junge-Regular',
    fontFamily: 'Junge-Regular',
    fontFamilyBold: 'Junge-Regular',
    headerFontSize: 29,
    letterSpacing: 0.2,
    lineHeightMultiplier: 1.3,
    disableSyntheticBold: true,
  },
  radii: Radii,
};

export const CrimsonCryptTheme: Theme = {
  name: 'crimson_crypt',
  displayName: 'Crimson Crypt',
  pillLabel: 'Crimson Crypt',
  colors: {
    background: '#0D0A0B',
    surface: '#1A1315',
    surfaceSubtle: '#130E10',
    border: '#4A1C24',
    primary: '#C93B4B',
    accent: '#C93B4B',
    accentSecondary: '#C93B4B',
    danger: '#C93B4B',
    success: '#C93B4B',
    textPrimary: '#EFE6E8',
    textSecondary: '#B39CA0',
    textMuted: '#B39CA0',
    iconColor: '#EFE6E8',
    onPrimary: '#EFE6E8',
    headerIconColor: '#C93B4B',
    cardIconColor: '#EFE6E8',
    cardIconLikedColor: '#EFE6E8',
    heartOutlineColor: '#C93B4B',
    trashIconColor: '#C93B4B',
    dropdownBorder: '#4A1C24',
    dropdownIconColor: '#EFE6E8',
    badgeBg: 'rgba(201, 59, 75, 0.16)',
    badgeBorder: 'rgba(201, 59, 75, 0.4)',
    badgeText: '#C93B4B',
    activeRowBg: 'rgba(201, 59, 75, 0.16)',
    activeTint: 'rgba(201, 59, 75, 0.28)',
    iconCircleBg: '#C93B4B',
    cardIconBg: '#C93B4B',
    cardIconLikedBg: '#C93B4B',
    draggedRowBg: '#29191D',
  },
  fonts: {
    family: 'Cinzel',
    familyBold: 'Cinzel',
    fontFamily: 'Cinzel',
    fontFamilyBold: 'Cinzel',
    headerFontSize: 22,
    letterSpacing: 0.25,
    lineHeightMultiplier: 1.35,
    disableSyntheticBold: true,
  },
  radii: Radii,
};

export const AsylumTapeTheme: Theme = {
  name: 'asylum_tape',
  displayName: 'Asylum Tape',
  pillLabel: 'Asylum Tape',
  colors: {
    background: '#0F1210',
    surface: '#191E1B',
    surfaceSubtle: '#141815',
    border: '#343E37',
    primary: '#C8A24A',
    accent: '#C8A24A',
    accentSecondary: '#A85544',
    danger: '#C8A24A',
    success: '#C8A24A',
    textPrimary: '#E4E8DF',
    textSecondary: '#99A396',
    textMuted: '#99A396',
    iconColor: '#E4E8DF',
    onPrimary: '#0F1210',
    headerIconColor: '#C8A24A',
    cardIconColor: '#C8A24A',
    cardIconLikedColor: '#C8A24A',
    heartOutlineColor: '#C8A24A',
    trashIconColor: '#A85544',
    dropdownBorder: '#343E37',
    dropdownIconColor: '#C8A24A',
    badgeBg: 'rgba(200, 162, 74, 0.15)',
    badgeBorder: 'rgba(200, 162, 74, 0.35)',
    badgeText: '#C8A24A',
    activeRowBg: 'rgba(200, 162, 74, 0.15)',
    activeTint: 'rgba(200, 162, 74, 0.28)',
    iconCircleBg: '#2F251D',
    cardIconBg: '#2F251D',
    cardIconLikedBg: '#2F251D',
    draggedRowBg: '#242B26',
  },
  fonts: {
    family: 'Special Elite',
    familyBold: 'Special Elite',
    fontFamily: 'Special Elite',
    fontFamilyBold: 'Special Elite',
    headerFontSize: 22,
    letterSpacing: 0.1,
    lineHeightMultiplier: 1.32,
    disableSyntheticBold: true,
  },
  radii: Radii,
};

export const SpectralFogTheme: Theme = {
  name: 'spectral_fog',
  displayName: 'Spectral Fog',
  pillLabel: 'Spectral Fog',
  colors: {
    background: '#0B1014',
    surface: '#141E24',
    surfaceSubtle: '#0F171C',
    border: '#2B3E47',
    primary: '#68B5B8',
    accent: '#68B5B8',
    accentSecondary: '#68B5B8',
    danger: '#68B5B8',
    success: '#68B5B8',
    textPrimary: '#E3ECF0',
    textSecondary: '#94A8B2',
    textMuted: '#94A8B2',
    iconColor: '#E3ECF0',
    onPrimary: '#0B1014',
    headerIconColor: '#68B5B8',
    cardIconColor: '#68B5B8',
    cardIconLikedColor: '#68B5B8',
    heartOutlineColor: '#68B5B8',
    trashIconColor: '#68B5B8',
    dropdownBorder: '#2B3E47',
    dropdownIconColor: '#E3ECF0',
    badgeBg: 'rgba(104, 181, 184, 0.15)',
    badgeBorder: 'rgba(104, 181, 184, 0.35)',
    badgeText: '#68B5B8',
    activeRowBg: 'rgba(104, 181, 184, 0.15)',
    activeTint: 'rgba(104, 181, 184, 0.28)',
    iconCircleBg: '#1D2C33',
    cardIconBg: '#1D2C33',
    cardIconLikedBg: '#1D2C33',
    draggedRowBg: '#1E2D35',
  },
  fonts: {
    family: 'IM Fell English',
    familyBold: 'IM Fell English',
    fontFamily: 'IM Fell English',
    fontFamilyBold: 'IM Fell English',
    headerFontSize: 26,
    letterSpacing: 0.15,
    lineHeightMultiplier: 1.32,
    disableSyntheticBold: true,
  },
  radii: Radii,
};

export const OccultGrimoireTheme: Theme = {
  name: 'occult_grimoire',
  displayName: 'Occult Grimoire',
  pillLabel: 'Occult Grimoire',
  colors: {
    background: '#0E0B12',
    surface: '#191421',
    surfaceSubtle: '#130F1A',
    border: '#3B2D4D',
    primary: '#A275D6',
    accent: '#A275D6',
    accentSecondary: '#C25E7A',
    danger: '#C25E7A',
    success: '#A275D6',
    textPrimary: '#ECE7F2',
    textSecondary: '#A499B3',
    textMuted: '#A499B3',
    iconColor: '#ECE7F2',
    onPrimary: '#0E0B12',
    headerIconColor: '#A275D6',
    cardIconColor: '#A275D6',
    cardIconLikedColor: '#C25E7A',
    heartOutlineColor: '#A275D6',
    trashIconColor: '#C25E7A',
    dropdownBorder: '#3B2D4D',
    dropdownIconColor: '#ECE7F2',
    badgeBg: 'rgba(162, 117, 214, 0.16)',
    badgeBorder: 'rgba(162, 117, 214, 0.38)',
    badgeText: '#A275D6',
    activeRowBg: 'rgba(162, 117, 214, 0.16)',
    activeTint: 'rgba(162, 117, 214, 0.28)',
    iconCircleBg: '#2A1F38',
    cardIconBg: '#2A1F38',
    cardIconLikedBg: '#3A212C',
    draggedRowBg: '#251D31',
  },
  fonts: {
    family: 'Pirata One',
    familyBold: 'Pirata One',
    fontFamily: 'Pirata One',
    fontFamilyBold: 'Pirata One',
    headerFontSize: 26,
    letterSpacing: 0.3,
    lineHeightMultiplier: 1.38,
    disableSyntheticBold: true,
  },
  radii: Radii,
};

export const AbyssalVoidTheme: Theme = {
  name: 'abyssal_void',
  displayName: 'Abyssal Void',
  pillLabel: 'Abyssal Void',
  colors: {
    background: '#090D12',
    surface: '#131A24',
    surfaceSubtle: '#0E141C',
    border: '#2A3647',
    primary: '#5EC49E',
    accent: '#5EC49E',
    accentSecondary: '#5EC49E',
    danger: '#5EC49E',
    success: '#5EC49E',
    textPrimary: '#E6ECF5',
    textSecondary: '#92A0B5',
    textMuted: '#92A0B5',
    iconColor: '#E6ECF5',
    onPrimary: '#090D12',
    headerIconColor: '#5EC49E',
    cardIconColor: '#5EC49E',
    cardIconLikedColor: '#5EC49E',
    heartOutlineColor: '#5EC49E',
    trashIconColor: '#5EC49E',
    dropdownBorder: '#5EC49E',
    dropdownIconColor: '#5EC49E',
    badgeBg: 'rgba(94, 196, 158, 0.15)',
    badgeBorder: 'rgba(94, 196, 158, 0.38)',
    badgeText: '#5EC49E',
    activeRowBg: 'rgba(94, 196, 158, 0.15)',
    activeTint: 'rgba(94, 196, 158, 0.28)',
    iconCircleBg: '#1B2634',
    cardIconBg: '#1B2634',
    cardIconLikedBg: '#1B2634',
    draggedRowBg: '#1D2838',
  },
  fonts: {
    family: 'Syne',
    familyBold: 'Syne',
    fontFamily: 'Syne',
    fontFamilyBold: 'Syne',
    headerFontSize: 24,
    letterSpacing: 0.15,
    lineHeightMultiplier: 1.32,
    disableSyntheticBold: true,
  },
  radii: Radii,
};

export interface ThemeOption {
  key: ThemeMode;
  label: string;
  icon: 'color-palette-outline' | 'contrast';
  accent: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { key: 'default', label: 'Classic', icon: 'color-palette-outline', accent: DefaultTheme.colors.primary },
  { key: 'bw', label: 'BW', icon: 'contrast', accent: BWTheme.colors.primary },
  { key: 'crimson_crypt', label: 'Crimson Crypt', icon: 'contrast', accent: CrimsonCryptTheme.colors.primary },
  { key: 'asylum_tape', label: 'Asylum Tape', icon: 'contrast', accent: AsylumTapeTheme.colors.primary },
  { key: 'spectral_fog', label: 'Spectral Fog', icon: 'contrast', accent: SpectralFogTheme.colors.primary },
  { key: 'occult_grimoire', label: 'Occult Grimoire', icon: 'contrast', accent: OccultGrimoireTheme.colors.primary },
  { key: 'abyssal_void', label: 'Abyssal Void', icon: 'contrast', accent: AbyssalVoidTheme.colors.primary },
];

export const Themes: Record<ThemeMode, Theme> = {
  default: DefaultTheme,
  bw: BWTheme,
  crimson_crypt: CrimsonCryptTheme,
  asylum_tape: AsylumTapeTheme,
  spectral_fog: SpectralFogTheme,
  occult_grimoire: OccultGrimoireTheme,
  abyssal_void: AbyssalVoidTheme,
};

export function isValidThemeMode(value: string): value is ThemeMode {
  return Object.prototype.hasOwnProperty.call(Themes, value);
}

// Legacy fallback tokens for components not yet migrated to useTheme()
export const Colors = DefaultTheme.colors;
export const Fonts = DefaultTheme.fonts;

export default {
  Colors,
  Radii,
  Fonts,
  DefaultTheme,
  BWTheme,
  CrimsonCryptTheme,
  AsylumTapeTheme,
  SpectralFogTheme,
  OccultGrimoireTheme,
  AbyssalVoidTheme,
  Themes,
  THEME_OPTIONS,
  isValidThemeMode,
};
