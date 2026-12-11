const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 365;

export interface ContributionWindow {
  from: Date;
  to: Date;
  fromIso: string;
  toIso: string;
  fromYmd: string;
  toYmd: string;
}

function ymd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Trailing 365 days, inclusive of `now`. GitHub rejects a range longer than one year. */
export function contributionWindow(now: Date = new Date()): ContributionWindow {
  const to = new Date(now);
  const from = new Date(to.getTime() - (WINDOW_DAYS - 1) * DAY_MS);
  return {
    from,
    to,
    fromIso: from.toISOString(),
    toIso: to.toISOString(),
    fromYmd: ymd(from),
    toYmd: ymd(to),
  };
}
