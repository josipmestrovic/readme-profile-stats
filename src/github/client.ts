import type { RawProfile } from '../types';
import { contributionWindow } from './window';

const GRAPHQL_URL = 'https://api.github.com/graphql';

const PROFILE_QUERY = `
query ProfileStats($login: String!, $from: DateTime!, $to: DateTime!, $commentQuery: String!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      contributionCalendar {
        weeks {
          contributionDays {
            contributionCount
            date
            weekday
          }
        }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        repository {
          name
          isFork
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
    repositoriesContributedTo(
      first: 1
      includeUserRepositories: false
      contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, PULL_REQUEST_REVIEW]
    ) {
      totalCount
    }
  }
  search(query: $commentQuery, type: ISSUE, first: 1) {
    issueCount
  }
}
`;

interface GraphqlResponse {
  data?: {
    user: {
      contributionsCollection: {
        totalCommitContributions: number;
        totalIssueContributions: number;
        totalPullRequestContributions: number;
        totalPullRequestReviewContributions: number;
        contributionCalendar: {
          weeks: Array<{
            contributionDays: Array<{
              contributionCount: number;
              date: string;
              weekday: number;
            }>;
          }>;
        };
        commitContributionsByRepository: Array<{
          repository: {
            name: string;
            isFork: boolean;
            languages: {
              edges: Array<{
                size: number;
                node: { name: string; color: string | null };
              }> | null;
            } | null;
          };
        }>;
      };
      repositoriesContributedTo: { totalCount: number };
    } | null;
    search: { issueCount: number };
  };
  errors?: Array<{ message: string }>;
}

export function mapProfileResponse(username: string, payload: GraphqlResponse): RawProfile {
  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" was not found.`);
  }
  const collection = user.contributionsCollection;
  return {
    username,
    commits: collection.totalCommitContributions,
    pullRequestsOpened: collection.totalPullRequestContributions,
    pullRequestsReviewed: collection.totalPullRequestReviewContributions,
    issuesOpened: collection.totalIssueContributions,
    issueComments: payload.data?.search.issueCount ?? 0,
    contributedTo: user.repositoriesContributedTo.totalCount,
    weeks: collection.contributionCalendar.weeks.map((week) => ({
      days: week.contributionDays.map((day) => ({
        date: day.date.slice(0, 10),
        count: day.contributionCount,
        weekday: day.weekday,
      })),
    })),
    repositories: collection.commitContributionsByRepository.map((entry) => ({
      name: entry.repository.name,
      isFork: entry.repository.isFork,
      languages: (entry.repository.languages?.edges ?? []).map((edge) => ({
        name: edge.node.name,
        color: edge.node.color,
        bytes: edge.size,
      })),
    })),
  };
}

export function assertUsername(username: string): string {
  const trimmed = username.trim();
  if (!/^[A-Za-z0-9-]+$/.test(trimmed)) {
    throw new Error(`Invalid GitHub username "${username}".`);
  }
  return trimmed;
}

export async function fetchRawProfile(options: {
  token: string;
  username: string;
  now?: Date;
  fetchImpl?: typeof fetch;
}): Promise<RawProfile> {
  const username = assertUsername(options.username);
  if (!options.token.trim()) {
    throw new Error('A GitHub token is required to read contribution data.');
  }
  const window = contributionWindow(options.now);
  const doFetch = options.fetchImpl ?? fetch;
  const response = await doFetch(GRAPHQL_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${options.token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'readme-profile-stats',
    },
    body: JSON.stringify({
      query: PROFILE_QUERY,
      variables: {
        login: username,
        from: window.fromIso,
        to: window.toIso,
        commentQuery: `commenter:${username} updated:${window.fromYmd}..${window.toYmd}`,
      },
    }),
  });
  const payload = (await response.json()) as GraphqlResponse;
  if (!response.ok) {
    const message = payload.errors?.map((error) => error.message).join('; ');
    throw new Error(`GitHub GraphQL request failed (${response.status})${message ? `: ${message}` : '.'}`);
  }
  if (payload.errors?.length) {
    throw new Error(payload.errors.map((error) => error.message).join('; '));
  }
  return mapProfileResponse(username, payload);
}
