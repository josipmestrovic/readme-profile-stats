import type { ProfileStats, Theme } from '../../types';
import { iconDefs, iconUse } from '../icons';
import { layoutContributions, renderIsometric } from '../isometric';
import { panel, text } from '../markup';

export function renderContributions(
  stats: ProfileStats,
  theme: Theme,
  x: number,
  y: number,
): { markup: string; height: number } {
  const layout = layoutContributions(stats.calendar.weeks);
  const graph = renderIsometric(layout, theme);
  const markup = panel({
    x,
    y,
    width: 900,
    height: layout.cardHeight,
    theme,
    defs: iconDefs('calendar', ['calendar']),
    body: [
      iconUse('calendar', 'calendar', 20, 24, theme.icon),
      text({ x: 44, y: 36.9, content: 'Contributions', size: 14, weight: 600, fill: theme.text }),
      text({
        x: 880,
        y: 35.85,
        content: 'last 12 months',
        size: 11,
        fill: theme.muted,
        anchor: 'end',
      }),
      `<g transform="translate(20 56)">
${graph}
</g>`,
    ].join('\n'),
  });
  return { markup, height: layout.cardHeight };
}
