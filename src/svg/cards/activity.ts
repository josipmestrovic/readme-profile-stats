import type { ProfileStats, Theme } from '../../types';
import { formatInteger } from '../../stats/format';
import { iconDefs, iconUse } from '../icons';
import { panel, text } from '../markup';

const ROWS: Array<{
  icon: 'commit' | 'pr' | 'merge' | 'issue' | 'comment' | 'people';
  label: string;
  value: (stats: ProfileStats) => number;
}> = [
  { icon: 'commit', label: 'Commits', value: (stats) => stats.activity.commits },
  { icon: 'pr', label: 'PRs opened', value: (stats) => stats.activity.pullRequestsOpened },
  { icon: 'merge', label: 'PRs reviewed', value: (stats) => stats.activity.pullRequestsReviewed },
  { icon: 'issue', label: 'Issues opened', value: (stats) => stats.activity.issuesOpened },
  { icon: 'comment', label: 'Issue comments', value: (stats) => stats.activity.issueComments },
  { icon: 'people', label: 'Contributed to', value: (stats) => stats.activity.contributedTo },
];

export const ACTIVITY_HEIGHT = 260;

export function renderActivity(stats: ProfileStats, theme: Theme, x: number, y: number): string {
  const rows = ROWS.map((row, index) => {
    const top = 56 + index * 32;
    return `<g transform="translate(20 ${top})">
${iconUse('activity', row.icon, 0, 4, theme.icon)}
${text({ x: 26, y: 16.2, content: row.label, size: 12, fill: theme.text })}
${text({ x: 400, y: 16.2, content: formatInteger(row.value(stats)), size: 12, weight: 600, fill: theme.text, anchor: 'end' })}
</g>`;
  }).join('\n');

  return panel({
    x,
    y,
    width: 440,
    height: ACTIVITY_HEIGHT,
    theme,
    defs: iconDefs('activity', ['flame', 'commit', 'pr', 'merge', 'issue', 'comment', 'people']),
    body: [
      iconUse('activity', 'flame', 20, 24, theme.icon),
      text({ x: 44, y: 36.9, content: 'Activity', size: 14, weight: 600, fill: theme.text }),
      rows,
    ].join('\n'),
  });
}
