import { describe, expect, it } from 'vitest';
import { contributionLevel } from '../src/stats/levels';
import {
  aggregateLanguages,
  averagePerActiveDay,
  computeStreaks,
  normalizeProfile,
  weeklyTotals,
} from '../src/stats/normalize';
import type { RawProfile } from '../src/types';
import { buildSampleStats } from '../src/stats/sample';

describe('contributionLevel', () => {
  it('splits positive counts against the busiest day', () => {
    expect(contributionLevel(0, 100)).toBe(0);
    expect(contributionLevel(25, 100)).toBe(1);
    expect(contributionLevel(26, 100)).toBe(2);
    expect(contributionLevel(50, 100)).toBe(2);
    expect(contributionLevel(51, 100)).toBe(3);
    expect(contributionLevel(75, 100)).toBe(3);
    expect(contributionLevel(76, 100)).toBe(4);
    expect(contributionLevel(5, 0)).toBe(0);
  });
});

describe('computeStreaks', () => {
  it('keeps the current streak when today is still empty', () => {
    expect(computeStreaks([{ count: 1 }, { count: 1 }, { count: 1 }, { count: 0 }])).toEqual({
      current: 3,
      best: 3,
    });
  });

  it('ends the current streak on an earlier gap', () => {
    expect(computeStreaks([{ count: 1 }, { count: 1 }, { count: 0 }, { count: 1 }])).toEqual({
      current: 1,
      best: 2,
    });
    expect(computeStreaks([{ count: 1 }, { count: 0 }, { count: 0 }])).toEqual({
      current: 0,
      best: 1,
    });
    expect(computeStreaks([{ count: 0 }, { count: 0 }])).toEqual({ current: 0, best: 0 });
    expect(computeStreaks([{ count: 1 }, { count: 1 }, { count: 1 }])).toEqual({
      current: 3,
      best: 3,
    });
  });
});

describe('aggregateLanguages', () => {
  it('drops forks when the user has their own repositories and keeps the top six', () => {
    const shares = aggregateLanguages([
      {
        name: 'mine',
        isFork: false,
        languages: [
          { name: 'TypeScript', color: '#3178c6', bytes: 1400 },
          { name: 'PHP', color: '#4F5D95', bytes: 6600 },
        ],
      },
      {
        name: 'upstream',
        isFork: true,
        languages: [{ name: 'Go', color: '#00ADD8', bytes: 9_000_000 }],
      },
    ]);
    expect(shares.map((language) => language.name)).toEqual(['PHP', 'TypeScript']);
    expect(shares[0]?.percent).toBeCloseTo(82.5, 1);
  });

  it('falls back to forks when every repository is a fork', () => {
    const shares = aggregateLanguages([
      {
        name: 'upstream',
        isFork: true,
        languages: [{ name: 'Python', color: null, bytes: 20 }],
      },
    ]);
    expect(shares).toEqual([
      { name: 'Python', color: '#8b949e', bytes: 20, percent: 100 },
    ]);
  });

  it('computes percents against every language, then shows six', () => {
    const repositories = [
      {
        name: 'poly',
        isFork: false,
        languages: 'abcdefg'.split('').map((name) => ({ name, color: '#112233', bytes: 10 })),
      },
    ];
    const shares = aggregateLanguages(repositories);
    expect(shares).toHaveLength(6);
    expect(shares.map((language) => language.name)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(shares[0]?.percent).toBeCloseTo((10 / 70) * 100, 5);
  });
});

describe('normalizeProfile', () => {
  const raw: RawProfile = {
    username: 'octocat',
    commits: 10,
    pullRequestsOpened: 2,
    pullRequestsReviewed: 1,
    issuesOpened: 3,
    issueComments: 4,
    contributedTo: 1,
    weeks: [
      {
        days: [
          { date: '2026-01-04', count: 0, weekday: 0 },
          { date: '2026-01-05', count: 2, weekday: 1 },
          { date: '2026-01-06', count: 4, weekday: 2 },
        ],
      },
      {
        days: [
          { date: '2026-01-11', count: 1, weekday: 0 },
          { date: '2026-01-12', count: 1, weekday: 1 },
        ],
      },
    ],
    repositories: [
      {
        name: 'app',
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
    ],
  };

  it('turns raw totals into the card model', () => {
    const stats = normalizeProfile(raw);
    expect(stats.activity).toEqual({
      commits: 10,
      pullRequestsOpened: 2,
      pullRequestsReviewed: 1,
      issuesOpened: 3,
      issueComments: 4,
      contributedTo: 1,
    });
    expect(stats.commits.highestDay).toBe(4);
    expect(stats.commits.total).toBe(10);
    expect(stats.commits.averagePerActiveDay).toBe(averagePerActiveDay(10, [
      { count: 0 },
      { count: 2 },
      { count: 4 },
      { count: 1 },
      { count: 1 },
    ]));
    expect(stats.commits.averagePerActiveDay).toBe(2.5);
    expect(stats.streaks.weeklyCounts).toEqual(weeklyTotals(raw.weeks));
    expect(stats.streaks.weeklyCounts).toEqual([6, 2]);
    expect(stats.languages[0]?.name).toBe('PHP');
    expect(stats.languages[0]?.percent).toBeCloseTo(66.28, 1);
    expect(stats.languages.at(-1)?.percent).toBeLessThan(1);
  });
});

describe('sample profile', () => {
  it('is deterministic and keeps the reference language mix', () => {
    const stats = buildSampleStats();
    expect(stats.username).toBe('octocat');
    expect(stats.activity.pullRequestsOpened).toBe(173);
    expect(stats.activity.issueComments).toBe(71);
    expect(stats.activity.contributedTo).toBe(1);
    expect(stats.activity.commits).toBe(stats.commits.total);
    expect(stats.activity.commits).toBeGreaterThan(0);
    expect(stats.languages.map((language) => language.name)).toEqual([
      'PHP',
      'JavaScript',
      'TypeScript',
      'Svelte',
      'Python',
      'SCSS',
    ]);
    expect(stats.languages.map((language) => language.name)).not.toContain('Go');
    expect(stats.calendar.weeks.length).toBeGreaterThan(50);
    expect(stats.streaks.best).toBeGreaterThan(0);
    expect(stats.streaks.weeklyCounts.length).toBeLessThanOrEqual(12);
    expect(buildSampleStats().commits.total).toBe(stats.commits.total);
  });
});
