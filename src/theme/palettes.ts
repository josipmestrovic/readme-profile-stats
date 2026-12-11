import type { Theme } from '../types';

/**
 * Dark palette taken from the rendered profile card:
 * GitHub dark canvas, muted icons, green accent, and the five-step contribution ramp.
 */
export const darkTheme: Theme = {
  name: 'dark',
  card: '#151b23',
  border: '#2f3742',
  text: '#e6edf3',
  muted: '#9198a1',
  icon: '#9198a1',
  track: '#232b35',
  accent: '#3fb950',
  chart: '#3fb950',
  chartFill: '#3fb95029',
  divider: '#2f3742',
  contributions: ['#232b35', '#113a24', '#1a7f37', '#2ea043', '#56d364'],
};

/**
 * Light palette taken from the rendered profile card.
 * Accent text is a deeper green than the sparkline so the figures stay readable on white.
 */
export const lightTheme: Theme = {
  name: 'light',
  card: '#ffffff',
  border: '#d1d9e0',
  text: '#1f2328',
  muted: '#59636e',
  icon: '#59636e',
  track: '#eff2f5',
  accent: '#1a7f37',
  chart: '#2da44e',
  chartFill: '#2da44e29',
  divider: '#d1d9e0',
  contributions: ['#eff2f5', '#aceebb', '#4ac26b', '#2da44e', '#116329'],
};

export const themes = {
  dark: darkTheme,
  light: lightTheme,
} as const;
