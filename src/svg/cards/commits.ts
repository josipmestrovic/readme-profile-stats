import type { ProfileStats, Theme } from '../../types';
import { formatAverage, formatCompact, formatInteger } from '../../stats/format';
import { iconDefs, iconUse } from '../icons';
import { panel, text } from '../markup';

export const COMMITS_HEIGHT = 124;

const COLUMNS = [62.67, 200, 337.33] as const;

export function renderCommits(stats: ProfileStats, theme: Theme, x: number, y: number): string {
  const figures = [
    { value: formatCompact(stats.commits.total), label: 'total commits', fill: theme.text },
    { value: formatInteger(stats.commits.highestDay), label: 'highest day', fill: theme.accent },
    { value: formatAverage(stats.commits.averagePerActiveDay), label: 'avg / day', fill: theme.text },
  ];
  const columns = figures.map((figure, index) => {
    const center = COLUMNS[index] ?? 200;
    return [
      text({ x: center, y: 22.4, content: figure.value, size: 24, weight: 700, fill: figure.fill, anchor: 'middle' }),
      text({ x: center, y: 43.35, content: figure.label, size: 11, fill: theme.muted, anchor: 'middle' }),
    ].join('\n');
  }).join('\n');

  return panel({
    x,
    y,
    width: 440,
    height: COMMITS_HEIGHT,
    theme,
    defs: iconDefs('commits', ['commit']),
    body: [
      iconUse('commits', 'commit', 20, 24, theme.icon),
      text({ x: 44, y: 36.9, content: 'Commits', size: 14, weight: 600, fill: theme.text }),
      `<g transform="translate(20 56)">
${columns}
</g>`,
    ].join('\n'),
  });
}
