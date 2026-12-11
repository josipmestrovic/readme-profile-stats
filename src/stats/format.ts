/** Grouped integer, `1,347`. */
export function formatInteger(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(
    Math.round(value),
  );
}

/**
 * Compact count used on the commits card.
 * `999` stays `999`, `1347` becomes `1.3k`, `1000` becomes `1k`.
 */
export function formatCompact(value: number): string {
  const sign = value < 0 ? '-' : '';
  let magnitude = Math.abs(value);
  const units = ['', 'k', 'm', 'b', 't'];
  let unit = 0;
  while (magnitude >= 1000 && unit < units.length - 1) {
    magnitude /= 1000;
    unit += 1;
  }
  if (unit === 0) return sign + String(Math.round(magnitude));
  let rounded = Math.round(magnitude * 10) / 10;
  if (rounded >= 1000 && unit < units.length - 1) {
    rounded /= 1000;
    unit += 1;
  }
  const text = rounded.toFixed(1).replace(/\.0$/, '');
  return sign + text + units[unit];
}

/** `66%`, and `<1%` for a positive share under one percent. */
export function formatPercent(percent: number): string {
  if (percent > 0 && percent < 1) return '<1%';
  return `${Math.round(percent)}%`;
}

/** `19 days`, `1 day`. */
export function formatDays(count: number): string {
  const days = Math.max(0, Math.round(count));
  return `${formatInteger(days)} ${days === 1 ? 'day' : 'days'}`;
}

/** `~4.9` — one decimal, always prefixed. */
export function formatAverage(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '~0.0';
  return `~${value.toFixed(1)}`;
}

/** Round to 2 decimals and drop trailing zeros. Stable SVG coordinates. */
export function formatCoord(value: number): string {
  const normalized = Math.abs(value) < 1e-9 ? 0 : value;
  return normalized.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}
