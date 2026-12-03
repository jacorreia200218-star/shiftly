import { useColorScheme } from 'react-native';

import { useApp } from '@/state';

export interface Theme {
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  separator: string;
  accent: string;
  accentSoft: string;
  danger: string;
  warning: string;
  warningSoft: string;
  success: string;
  todayRing: string;
  unknownDay: string;
}

const light: Theme = {
  dark: false,
  bg: '#F7F7F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F3F3F6',
  text: '#18181B',
  textSecondary: '#71717A',
  textTertiary: '#A8A8B0',
  separator: '#EDEDF0',
  accent: '#5B5BD6',
  accentSoft: '#EFEFFC',
  danger: '#E5484D',
  warning: '#C27C0E',
  warningSoft: '#FFF6E5',
  success: '#2F9E62',
  todayRing: '#5E5CE6',
  unknownDay: '#FFFFFF',
};

const dark: Theme = {
  dark: true,
  bg: '#000000',
  surface: '#1C1C1E',
  surfaceAlt: '#2C2C2E',
  text: '#F2F2F7',
  textSecondary: '#A1A1A6',
  textTertiary: '#6B6B70',
  separator: '#38383A',
  accent: '#7D7AFF',
  accentSoft: '#2A2A4A',
  danger: '#FF6369',
  warning: '#F5B83D',
  warningSoft: '#3A2E14',
  success: '#4CC38A',
  todayRing: '#7D7AFF',
  unknownDay: '#1C1C1E',
};

export function useTheme(): Theme {
  const pref = useApp((s) => s.settings.appearance.theme);
  const system = useColorScheme();
  const isDark = pref === 'dark' || (pref === 'system' && system === 'dark');
  return isDark ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 20, xl: 28, xxl: 40 };
export const radius = { sm: 8, md: 12, lg: 18, xl: 22, pill: 999 };

export const type = {
  largeTitle: { fontSize: 32, fontWeight: '700' as const, letterSpacing: -0.6 },
  title: { fontSize: 20, fontWeight: '600' as const, letterSpacing: -0.3 },
  headline: { fontSize: 16, fontWeight: '600' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, fontWeight: '400' as const, letterSpacing: -0.1 },
  callout: { fontSize: 15, fontWeight: '400' as const },
  subhead: { fontSize: 14, fontWeight: '400' as const },
  footnote: { fontSize: 13, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '500' as const },
  money: { fontSize: 44, fontWeight: '600' as const, letterSpacing: -1.2, fontVariant: ['tabular-nums' as const] },
};

/** Cor de fundo suave a partir da cor do turno (mistura com branco/preto). */
export function tint(hex: string, amount: number, dark = false): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const target = dark ? 28 : 255;
  const mix = (c: number) => Math.round(c * amount + target * (1 - amount));
  return `#${[mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Texto legível sobre a cor indicada. */
export function onColor(hex: string): string {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return l > 0.62 ? '#1C1C1E' : '#FFFFFF';
}

/** Cor de texto para a sigla sobre o fundo suave. */
export function shiftTextColor(hex: string, dark: boolean): string {
  if (dark) return tint(hex, 0.55, false);
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // escurecer cores claras (ex.: amarelo) para contraste
  const f = l > 0.6 ? 0.45 : l > 0.45 ? 0.7 : 1;
  return `#${[r, g, b].map((c) => Math.round(c * f).toString(16).padStart(2, '0')).join('')}`;
}
