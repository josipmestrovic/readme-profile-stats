import { fetchRawProfile } from './github/client';
import { publishToBranch } from './publish/github';
import { normalizeProfile } from './stats/normalize';
import type { ProfileStats } from './types';
import { themes } from './theme/palettes';
import { renderThemePair } from './svg/layout';

export interface RunOptions {
  token: string;
  username: string;
  repository: string;
  branch: string;
  darkOutput: string;
  lightOutput: string;
  commitMessage: string;
  now?: Date;
  fetchImpl?: typeof fetch;
}

export interface RunResult {
  stats: ProfileStats;
  darkSvg: string;
  lightSvg: string;
  branch: string;
  committed: boolean;
  commitSha: string | null;
}

export async function loadProfileStats(options: {
  token: string;
  username: string;
  now?: Date;
  fetchImpl?: typeof fetch;
}): Promise<ProfileStats> {
  const raw = await fetchRawProfile(options);
  return normalizeProfile(raw);
}

export async function run(options: RunOptions): Promise<RunResult> {
  if (!options.token.trim()) {
    throw new Error('A GitHub token is required. Pass the token input or set GITHUB_TOKEN.');
  }
  if (!options.username.trim()) {
    throw new Error('A GitHub username is required. Pass the username input or set GITHUB_REPOSITORY_OWNER.');
  }
  const stats = await loadProfileStats({
    token: options.token,
    username: options.username,
    now: options.now,
    fetchImpl: options.fetchImpl,
  });
  const rendered = renderThemePair(stats, themes);
  const published = await publishToBranch({
    token: options.token,
    repository: options.repository,
    branch: options.branch,
    message: options.commitMessage,
    files: [
      { path: options.darkOutput, content: rendered.dark },
      { path: options.lightOutput, content: rendered.light },
    ],
    fetchImpl: options.fetchImpl,
  });
  return {
    stats,
    darkSvg: rendered.dark,
    lightSvg: rendered.light,
    branch: options.branch,
    committed: published.committed,
    commitSha: published.commitSha,
  };
}
