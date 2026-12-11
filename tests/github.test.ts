import { describe, expect, it } from 'vitest';
import { fetchRawProfile, mapProfileResponse } from '../src/github/client';
import { contributionWindow } from '../src/github/window';
import { resolveRepository, resolveToken, resolveUsername } from '../src/env';

const payload = {
  data: {
    user: {
      contributionsCollection: {
        totalCommitContributions: 1347,
        totalIssueContributions: 131,
        totalPullRequestContributions: 173,
        totalPullRequestReviewContributions: 8,
        contributionCalendar: {
          weeks: [
            {
              contributionDays: [
                { contributionCount: 2, date: '2026-12-10T00:00:00.000Z', weekday: 4 },
              ],
            },
          ],
        },
        commitContributionsByRepository: [
          {
            repository: {
              name: 'app',
              isFork: false,
              languages: {
                edges: [{ size: 10, node: { name: 'TypeScript', color: '#3178c6' } }],
              },
            },
          },
        ],
      },
      repositoriesContributedTo: { totalCount: 1 },
    },
    search: { issueCount: 71 },
  },
};

describe('contributionWindow', () => {
  it('covers 365 days and no more', () => {
    const window = contributionWindow(new Date('2026-12-11T00:00:00.000Z'));
    const span = window.to.getTime() - window.from.getTime();
    expect(span).toBe(364 * 24 * 60 * 60 * 1000);
    expect(window.toYmd).toBe('2026-12-11');
  });
});

describe('mapProfileResponse', () => {
  it('maps the contribution collection into raw stats', () => {
    const raw = mapProfileResponse('octocat', payload);
    expect(raw.commits).toBe(1347);
    expect(raw.issueComments).toBe(71);
    expect(raw.contributedTo).toBe(1);
    expect(raw.weeks[0]?.days[0]).toEqual({ date: '2026-12-10', count: 2, weekday: 4 });
    expect(raw.repositories[0]?.languages[0]).toEqual({
      name: 'TypeScript',
      color: '#3178c6',
      bytes: 10,
    });
  });

  it('reports a missing user', () => {
    expect(() => mapProfileResponse('missing', { data: { user: null, search: { issueCount: 0 } } })).toThrow(
      /missing/,
    );
  });
});

describe('fetchRawProfile', () => {
  it('sends the calendar query and reads the response', async () => {
    const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.variables.login).toBe('octocat');
      expect(body.query).toContain('contributionCalendar');
      expect(body.query).toContain('includeUserRepositories: false');
      expect(body.variables.commentQuery).toContain('commenter:octocat');
      return new Response(JSON.stringify(payload), { status: 200 });
    }) as typeof fetch;

    const raw = await fetchRawProfile({
      token: 'token',
      username: 'octocat',
      now: new Date('2026-12-11T00:00:00.000Z'),
      fetchImpl,
    });
    expect(raw.pullRequestsOpened).toBe(173);
  });

  it('surfaces GraphQL errors', async () => {
    const fetchImpl = (async () => new Response(JSON.stringify({
      errors: [{ message: 'API rate limit exceeded' }],
    }), { status: 200 })) as typeof fetch;
    await expect(fetchRawProfile({
      token: 'token',
      username: 'octocat',
      fetchImpl,
    })).rejects.toThrow(/rate limit/);
  });

  it('rejects usernames that could change the search query', async () => {
    await expect(fetchRawProfile({ token: 'token', username: 'a b' })).rejects.toThrow(/Invalid GitHub username/);
  });
});

describe('action env defaults', () => {
  it('replaces unevaluated action expressions with the runner environment', () => {
    const env = {
      GITHUB_TOKEN: 'runner-token',
      GITHUB_REPOSITORY_OWNER: 'josipmestrovic',
      GITHUB_REPOSITORY: 'josipmestrovic/readme-profile-stats',
    } as NodeJS.ProcessEnv;
    expect(resolveToken('${{ github.token }}', env)).toBe('runner-token');
    expect(resolveToken('explicit', env)).toBe('explicit');
    expect(resolveUsername('${{ github.repository_owner }}', env)).toBe('josipmestrovic');
    expect(resolveUsername('', env)).toBe('josipmestrovic');
    expect(resolveRepository(env)).toBe('josipmestrovic/readme-profile-stats');
  });
});
