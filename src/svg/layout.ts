import type { ProfileStats, Theme } from '../types';
import { escapeText } from './markup';
import { renderActivity, ACTIVITY_HEIGHT } from './cards/activity';
import { renderCommits, COMMITS_HEIGHT } from './cards/commits';
import { renderContributions } from './cards/contributions';
import { languageCardHeight, renderLanguages } from './cards/languages';
import { renderStreaks, STREAKS_HEIGHT } from './cards/streaks';
import { layoutContributions } from './isometric';
import { formatCoord } from '../stats/format';

export const CANVAS_WIDTH = 900;
export const COLUMN_WIDTH = 440;
export const GAP = 20;

export interface ArrangedCards {
  width: number;
  height: number;
  activity: { x: number; y: number };
  languages: { x: number; y: number; height: number };
  streaks: { x: number; y: number };
  commits: { x: number; y: number };
  contributions: { x: number; y: number; height: number };
}

/** Column positions. The contribution card sits under the taller of the two columns. */
export function arrangeCards(stats: ProfileStats, contributionHeight: number): ArrangedCards {
  const languagesHeight = languageCardHeight(stats.languages.length);
  const commitsY = ACTIVITY_HEIGHT + GAP;
  const streaksY = languagesHeight + GAP;
  const contributionsY = Math.max(commitsY + COMMITS_HEIGHT, streaksY + STREAKS_HEIGHT) + GAP;
  return {
    width: CANVAS_WIDTH,
    height: Math.round((contributionsY + contributionHeight) * 100) / 100,
    activity: { x: 0, y: 0 },
    languages: { x: COLUMN_WIDTH + GAP, y: 0, height: languagesHeight },
    streaks: { x: COLUMN_WIDTH + GAP, y: streaksY },
    commits: { x: 0, y: commitsY },
    contributions: { x: 0, y: contributionsY, height: contributionHeight },
  };
}

export function renderProfile(stats: ProfileStats, theme: Theme): string {
  const contributionHeight = layoutContributions(stats.calendar.weeks).cardHeight;
  const layout = arrangeCards(stats, contributionHeight);
  const contributions = renderContributions(stats, theme, layout.contributions.x, layout.contributions.y);
  const username = stats.username || 'github';
  const body = [
    renderActivity(stats, theme, layout.activity.x, layout.activity.y),
    renderLanguages(stats, theme, layout.languages.x, layout.languages.y),
    renderStreaks(stats, theme, layout.streaks.x, layout.streaks.y),
    renderCommits(stats, theme, layout.commits.x, layout.commits.y),
    contributions.markup,
  ].join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_WIDTH}" height="${formatCoord(layout.height)}" viewBox="0 0 ${CANVAS_WIDTH} ${formatCoord(layout.height)}" role="img" aria-labelledby="title desc">
<title id="title">GitHub profile stats for ${escapeText(username)}</title>
<desc id="desc">Activity, languages, streaks, commits, and a 12-month contribution graph.</desc>
${body}
</svg>
`;
}

export function renderThemePair(stats: ProfileStats, themes: { dark: Theme; light: Theme }): {
  dark: string;
  light: string;
} {
  return {
    dark: renderProfile(stats, themes.dark),
    light: renderProfile(stats, themes.light),
  };
}
