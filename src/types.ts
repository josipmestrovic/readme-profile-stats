/** Normalized profile stats. Card renderers only read this shape. */
export interface ContributionDay {
  /** ISO date `YYYY-MM-DD` in UTC. */
  date: string;
  /** Contributions recorded for the day. */
  count: number;
  /** 0 = Sunday … 6 = Saturday, matching GitHub's contribution calendar. */
  weekday: number;
}

export interface ContributionWeek {
  days: ContributionDay[];
}

export interface LanguageShare {
  name: string;
  /** CSS color from the GitHub language API, or a neutral fallback. */
  color: string;
  bytes: number;
  /** Share of all counted language bytes, from 0 to 100. */
  percent: number;
}

export interface ProfileStats {
  username: string;
  activity: {
    commits: number;
    pullRequestsOpened: number;
    pullRequestsReviewed: number;
    issuesOpened: number;
    issueComments: number;
    contributedTo: number;
  };
  languages: LanguageShare[];
  streaks: {
    current: number;
    best: number;
    /** Contribution totals for the trailing weeks, oldest first. At most 12. */
    weeklyCounts: number[];
  };
  commits: {
    total: number;
    highestDay: number;
    /** Total commits divided by days that have at least one contribution. */
    averagePerActiveDay: number;
  };
  calendar: {
    weeks: ContributionWeek[];
  };
}

/** Raw facts collected from GitHub, before presentation math. */
export interface RawRepository {
  name: string;
  isFork: boolean;
  languages: Array<{
    name: string;
    color: string | null;
    bytes: number;
  }>;
}

export interface RawProfile {
  username: string;
  commits: number;
  pullRequestsOpened: number;
  pullRequestsReviewed: number;
  issuesOpened: number;
  issueComments: number;
  contributedTo: number;
  weeks: ContributionWeek[];
  repositories: RawRepository[];
}

export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export interface Theme {
  name: 'dark' | 'light';
  card: string;
  border: string;
  text: string;
  muted: string;
  icon: string;
  track: string;
  /** Emphasis color for the current streak and the highest-day figure. */
  accent: string;
  /** Sparkline stroke and the closing dot. */
  chart: string;
  /** Sparkline area fill, including alpha. */
  chartFill: string;
  divider: string;
  /** Empty through busiest contribution levels. */
  contributions: readonly [string, string, string, string, string];
}
