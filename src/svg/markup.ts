import type { Theme } from '../types';
import { formatCoord } from '../stats/format';

export const FONT_FAMILY =
  '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';

export function escapeText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function escapeAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;');
}

export function text(options: {
  x: number;
  y: number;
  content: string;
  size: number;
  fill: string;
  weight?: 600 | 700;
  anchor?: 'middle' | 'end';
}): string {
  const weight = options.weight ? ` font-weight="${options.weight}"` : '';
  const anchor = options.anchor ? ` text-anchor="${options.anchor}"` : '';
  return `<text x="${formatCoord(options.x)}" y="${formatCoord(options.y)}" font-size="${options.size}" font-family="${escapeAttr(FONT_FAMILY)}"${weight} fill="${options.fill}"${anchor}>${escapeText(options.content)}</text>`;
}

export function panel(options: {
  x: number;
  y: number;
  width: number;
  height: number;
  theme: Theme;
  defs?: string;
  body: string;
}): string {
  const { x, y, width, height, theme, defs = '', body } = options;
  return [
    `<svg x="${formatCoord(x)}" y="${formatCoord(y)}" width="${formatCoord(width)}" height="${formatCoord(height)}" viewBox="0 0 ${formatCoord(width)} ${formatCoord(height)}">`,
    defs,
    `<rect x="0.5" y="0.5" width="${formatCoord(width - 1)}" height="${formatCoord(height - 1)}" rx="6" fill="${theme.card}" stroke="${theme.border}" stroke-width="1"/>`,
    body,
    '</svg>',
  ]
    .filter((part) => part.length > 0)
    .join('\n');
}

/** Keep language names from running into the bar track. */
export function fitLabel(name: string, max = 16): string {
  if (name.length <= max) return name;
  return `${name.slice(0, max - 1)}…`;
}

/** Language colors come from the API. Only hex values are written into the SVG. */
export function safeColor(color: string, fallback = '#8b949e'): string {
  return /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(color) ? color : fallback;
}
