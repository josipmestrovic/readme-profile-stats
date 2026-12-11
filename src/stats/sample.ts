import type { ContributionWeek, RawProfile } from '../types';
import { normalizeProfile } from './normalize';
import type { ProfileStats } from '../types';

/** Pinned so local previews and the committed examples do not drift with the clock. */
export const SAMPLE_END = new Date(Date.UTC(2026, 11, 11));

function sampleCount(date: Date, weekday: number): number {
  const dayIndex = Math.floor(date.getTime() / 86_400_000);
  if (weekday === 0 || weekday === 6) return dayIndex % 4 === 0 ? 2 : 0;
  return 3 + Math.round(5 * (1 + Math.sin(dayIndex / 6))) + (date.getUTCMonth() % 3);
}

function sampleWeeks(end: Date): ContributionWeek[] {
  const start = new Date(end.getTime() - 364 * 86_400_000);
  const weeks: ContributionWeek[] = [];
  let current: ContributionWeek | null = null;
  for (let cursor = new Date(start); cursor.getTime() <= end.getTime(); cursor = new Date(cursor.getTime() + 86_400_000)) {
    const weekday = cursor.getUTCDay();
    if (!current || weekday === 0) {
      current = { days: [] };
      weeks.push(current);
    }
    current.days.push({
      date: cursor.toISOString().slice(0, 10),
      weekday,
      count: sampleCount(cursor, weekday),
    });
  }
  return weeks;
}

/** Preview profile with the reference language mix and a full year of contributions. */
export function buildSampleRaw(end: Date = SAMPLE_END): RawProfile {
  const weeks = sampleWeeks(end);
  const commits = weeks.reduce(
    (sum, week) => sum + week.days.reduce((daySum, day) => daySum + day.count, 0),
    0,
  );
  return {
    username: 'octocat',
    commits,
    pullRequestsOpened: 173,
    pullRequestsReviewed: 8,
    issuesOpened: 131,
    issueComments: 71,
    contributedTo: 1,
    weeks,
    repositories: [
      {
        name: 'profile',
        isFork: false,
        languages: [
          { name: 'PHP', color: '#4F5D95', bytes: 6600 },
          { name: 'JavaScript', color: '#f1e05a', bytes: 1500 },
          { name: 'TypeScript', color: '#3178c6', bytes: 1400 },
          { name: 'Svelte', color: '#ff3e00', bytes: 400 },
          { name: 'Python', color: '#3572A5', bytes: 50 },
          { name: 'SCSS', color: '#c6538c', bytes: 8 },
        ],
      },
      {
        name: 'upstream',
        isFork: true,
        languages: [{ name: 'Go', color: '#00ADD8', bytes: 9_000_000 }],
      },
    ],
  };
}

export function buildSampleStats(end: Date = SAMPLE_END): ProfileStats {
  return normalizeProfile(buildSampleRaw(end));
}
