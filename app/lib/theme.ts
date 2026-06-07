/**
 * Match My Meal – Design Tokens
 * Übersetzt aus dem Styleguide v1.0 (Mai 2025).
 *
 * Single source of truth für Farben, Typografie und Layout.
 * Nicht hier definierte Werte (Farben, Sizes, Spacing) NICHT hardcoden,
 * sondern hier ergänzen – damit bleibt die App konsistent zur CI.
 */

import { TextStyle } from 'react-native';

export const colors = {
  ink: '#16170F',        // Text, Flächen, Logo
  matcha: '#6F9D2E',     // Einziger Akzent – NUR als Fläche oder für große/fette Schrift
  matchaDeep: '#4A6B1E', // Akzent-Text – für KLEINEN Text auf hell (WCAG-Kontrast)
  paper: '#F6F6F1',      // App-Hintergrund
  surface: '#FFFFFF',    // Karten
  mist: '#DEE0D4',       // Trenner / Hairline, inaktive Zustände
  sub: '#7C7D71',        // Sekundärtext
} as const;

/**
 * Font-Family-Namen wie sie @expo-google-fonts exportiert.
 * Pakete: @expo-google-fonts/cormorant-garamond, @expo-google-fonts/instrument-sans
 * Bei eigenem Fontwert IMMER die gewichtsspezifische Variante setzen
 * und KEIN separates fontWeight verwenden.
 */
export const fonts = {
  display: 'CormorantGaramond_600SemiBold', // Headlines
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
  label: 'InstrumentSans_700Bold',
} as const;

/**
 * Typografische Skala aus dem Styleguide (Notation "Size / Weight").
 * Zeilenhöhen sind im Guide nicht angegeben – hier konservativ ~1.15–1.4 gesetzt.
 */
export const typography = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: colors.ink },
  h1:      { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.ink },
  h2:      { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.ink },
  body:    { fontFamily: fonts.body,    fontSize: 15, lineHeight: 22, color: colors.ink },
  label:   {
    fontFamily: fonts.label,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
    color: colors.sub,
  },
} as const satisfies Record<string, TextStyle>;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

/**
 * "Scharfe Radien, hairline Konturen" – Werte interpretiert,
 * da der Guide keine exakten px nennt.
 */
export const radius = {
  chip: 8,
  button: 10,
  card: 12,
} as const;

export const border = {
  hairline: { borderWidth: 1, borderColor: colors.mist },
} as const;

/**
 * Ikonografie-Regeln:
 * - 24×24 px Raster, optisch zentriert
 * - Strichstärke 1.7 px, runde Enden & Ecken
 * - Outline, nie gefüllt; Akzentfarbe nur für aktiven Zustand
 */
export const icon = {
  size: 24,
  strokeWidth: 1.7,
} as const;

export const theme = {
  colors,
  fonts,
  typography,
  spacing,
  radius,
  border,
  icon,
} as const;

export type Theme = typeof theme;
