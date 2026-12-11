import type {
  ContributionDay,
  LanguageShare,
  ProfileStats,
  RawProfile,
  RawRepository,
} from '../types';

const LANGUAGE_LIMIT = 6;
const WEEKLY_SERIES = 12;
const LANGUAGE_FALLBACK = '#8b949e';

export interface Streaks {
  current: number;
  best: number;
}

/**
 * Consecutive active days.
 * A trailing zero (today, before any contribution lands) does not break the current streak.
 */
export function computeStreaks(days: Array<Pick<ContributionDay, 'count'>>): Streaks {
  let best = 0;
  let run = 0;
  for (const day of days) {
    if (day.count > 0) {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }

  let index = days.length - 1;
  if (index >= 0 && days[index]?.count === 0) index -= 1;
  let current = 0;
  for (let cursor = index; cursor >= 0; cursor -= 1) {
    if ((days[cursor]?.count ?? 0) <= 0) break;
    current += 1;
  }
  return { current, best };
}

export function flattenDays(weeks: RawProfile['weeks']): ContributionDay[] {
  return weeks.flatMap((week) => week.days);
}

export function highestDay(days: Array<Pick<ContributionDay, 'count'>>): number {
  return days.reduce((max, day) => Math.max(max, day.count), 0);
}

export function weeklyTotals(weeks: RawProfile['weeks'], take = WEEKLY_SERIES): number[] {
  const totals = weeks.map((week) => week.days.reduce((sum, day) => sum + day.count, 0));
  return totals.slice(-take);
}

/** Total commits divided by days that registered any contribution. */
export function averagePerActiveDay(
  totalCommits: number,
  days: Array<Pick<ContributionDay, 'count'>>,
): number {
  const active = days.filter((day) => day.count > 0).length;
  if (active === 0 || totalCommits <= 0) return 0;
  return totalCommits / active;
}

/**
 * Sum language bytes across repositories the user committed to.
 * Forks are left out when the user also has their own repositories, so upstream
 * language mix does not drown the profile. The bar chart keeps the top six.
 */
export function aggregateLanguages(repositories: RawRepository[], limit = LANGUAGE_LIMIT): LanguageShare[] {
  const own = repositories.filter((repository) => !repository.isFork);
  const source = own.length > 0 ? own : repositories;
  const totals = new Map<string, { bytes: number; color: string }>();

  for (const repository of source) {
    for (const language of repository.languages) {
      if (language.bytes <= 0) continue;
      const current = totals.get(language.name) ?? { bytes: 0, color: LANGUAGE_FALLBACK };
      current.bytes += language.bytes;
      if (language.color) current.color = language.color;
      totals.set(language.name, current);
    }
  }

  const ranked = [...totals.entries()]
    .map(([name, info]) => ({ name, bytes: info.bytes, color: info.color }))
    .sort((left, right) => right.bytes - left.bytes || left.name.localeCompare(right.name));
  const totalBytes = ranked.reduce((sum, language) => sum + language.bytes, 0);

  return ranked.slice(0, limit).map((language) => ({
    name: language.name,
    color: language.color,
    bytes: language.bytes,
    percent: totalBytes === 0 ? 0 : (language.bytes / totalBytes) * 100,
  }));
}

function whole(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

export function normalizeProfile(raw: RawProfile): ProfileStats {
  const days = flattenDays(raw.weeks);
  const streaks = computeStreaks(days);
  const commits = whole(raw.commits);
  return {
    username: raw.username,
    activity: {
      commits,
      pullRequestsOpened: whole(raw.pullRequestsOpened),
      pullRequestsReviewed: whole(raw.pullRequestsReviewed),
      issuesOpened: whole(raw.issuesOpened),
      issueComments: whole(raw.issueComments),
      contributedTo: whole(raw.contributedTo),
    },
    languages: aggregateLanguages(raw.repositories),
    streaks: {
      current: streaks.current,
      best: streaks.best,
      weeklyCounts: weeklyTotals(raw.weeks),
    },
    commits: {
      total: commits,
      highestDay: highestDay(days),
      averagePerActiveDay: averagePerActiveDay(commits, days),
    },
    calendar: { weeks: raw.weeks },
  };
}
