import type { ProfileStats, Theme } from '../../types';
import { formatCoord, formatDays, formatInteger } from '../../stats/format';
import { iconDefs, iconUse } from '../icons';
import { panel, text } from '../markup';

export const STREAKS_HEIGHT = 196;

/** Horizontal rules flanking a centered caption. Tuned so "commits / week" matches the reference gaps. */
export function flankingDivider(label: string, theme: Theme): string {
  const total = 400;
  const slot = Math.round((label.length * 6.75 + 12) * 100) / 100;
  const side = Math.round(((total - slot) / 2) * 100) / 100;
  return [
    `<rect x="0" y="7.5" width="${formatCoord(side)}" height="1" fill="${theme.divider}"/>`,
    text({ x: total / 2, y: 11.85, content: label, size: 11, fill: theme.muted, anchor: 'middle' }),
    `<rect x="${formatCoord(side + slot)}" y="7.5" width="${formatCoord(side)}" height="1" fill="${theme.divider}"/>`,
  ].join('\n');
}

export function sparklinePaths(values: number[]): {
  area: string;
  line: string;
  lastX: number;
  lastY: number;
  lastValue: number;
} {
  const x0 = 2;
  const x1 = 350;
  const yTop = 3;
  const yBase = 38;
  const series = values.length > 0 ? values : [0];
  const max = Math.max(...series, 0);
  const yAt = (value: number): number => {
    if (max <= 0) return yBase;
    return yBase - (value / max) * (yBase - yTop);
  };
  const xAt = (index: number): number => {
    if (series.length === 1) return (x0 + x1) / 2;
    return x0 + (index * (x1 - x0)) / (series.length - 1);
  };
  const coords = series.map((value, index) => ({ x: xAt(index), y: yAt(value) }));
  const first = coords[0] ?? { x: x0, y: yBase };
  const last = coords[coords.length - 1] ?? first;
  const line = coords
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${formatCoord(point.x)},${formatCoord(point.y)}`)
    .join(' ');
  const area = `M${formatCoord(first.x)},${yBase} ${coords
    .map((point) => `L${formatCoord(point.x)},${formatCoord(point.y)}`)
    .join(' ')} L${formatCoord(last.x)},${yBase} Z`;
  return {
    area,
    line,
    lastX: last.x,
    lastY: last.y,
    lastValue: series[series.length - 1] ?? 0,
  };
}

export function renderStreaks(stats: ProfileStats, theme: Theme, x: number, y: number): string {
  const chart = sparklinePaths(stats.streaks.weeklyCounts);
  return panel({
    x,
    y,
    width: 440,
    height: STREAKS_HEIGHT,
    theme,
    defs: iconDefs('streaks', ['zap']),
    body: [
      iconUse('streaks', 'zap', 20, 24, theme.icon),
      text({ x: 44, y: 36.9, content: 'Streaks', size: 14, weight: 600, fill: theme.text }),
      `<g transform="translate(20 56)">
${text({ x: 97, y: 22.4, content: formatDays(stats.streaks.current), size: 24, weight: 700, fill: theme.accent, anchor: 'middle' })}
${text({ x: 97, y: 43.35, content: 'current streak', size: 11, fill: theme.muted, anchor: 'middle' })}
${text({ x: 303, y: 22.4, content: formatDays(stats.streaks.best), size: 24, weight: 700, fill: theme.text, anchor: 'middle' })}
${text({ x: 303, y: 43.35, content: 'best streak', size: 11, fill: theme.muted, anchor: 'middle' })}
</g>`,
      `<g transform="translate(20 112)">
${flankingDivider('contributions / week', theme)}
</g>`,
      `<g transform="translate(20 136)">
<path d="${chart.area}" fill="${theme.chartFill}"/>
<path d="${chart.line}" fill="none" stroke="${theme.chart}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="${formatCoord(chart.lastX)}" cy="${formatCoord(chart.lastY)}" r="2.5" fill="${theme.chart}"/>
${text({
  x: chart.lastX + 8,
  y: chart.lastY + 4,
  content: formatInteger(chart.lastValue),
  size: 11,
  weight: 600,
  fill: theme.text,
})}
</g>`,
    ].join('\n'),
  });
}
