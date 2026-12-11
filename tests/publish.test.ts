import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
  assertOutputBranch,
  assertSafePath,
  gitBlobSha,
  publishToBranch,
} from '../src/publish/github';

describe('gitBlobSha', () => {
  it('matches git hash-object', () => {
    const content = '<svg>profile</svg>\n';
    const expected = execFileSync('git', ['hash-object', '--stdin'], { input: content }).toString().trim();
    expect(gitBlobSha(content)).toBe(expected);
  });
});

describe('publish guards', () => {
  it('refuses the default branch and unsafe paths', () => {
    expect(() => assertOutputBranch('main')).toThrow(/metrics/);
    expect(() => assertOutputBranch('master')).toThrow(/metrics/);
    expect(() => assertOutputBranch('../main')).toThrow(/Invalid branch/);
    expect(() => assertSafePath('../profile.svg')).toThrow(/Unsafe/);
    expect(() => assertSafePath('/etc/passwd')).toThrow(/Unsafe/);
    expect(() => assertOutputBranch('metrics')).not.toThrow();
    expect(() => assertSafePath('profile.dark.svg')).not.toThrow();
  });
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('publishToBranch', () => {
  const files = [
    { path: 'profile.dark.svg', content: '<svg id="dark"></svg>\n' },
    { path: 'profile.light.svg', content: '<svg id="light"></svg>\n' },
  ];

  it('creates an orphan branch when the ref is missing', async () => {
    const calls: Array<{ method: string; url: string; body: unknown }> = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ method, url: String(url), body });
      if (method === 'GET' && String(url).endsWith('/git/ref/heads/metrics')) return json({ message: 'Not Found' }, 404);
      if (method === 'POST' && String(url).endsWith('/git/blobs')) return json({ sha: `blob-${calls.length}` });
      if (method === 'POST' && String(url).endsWith('/git/trees')) return json({ sha: 'tree1' });
      if (method === 'POST' && String(url).endsWith('/git/commits')) return json({ sha: 'commit1' });
      if (method === 'POST' && String(url).endsWith('/git/refs')) return json({ ref: 'refs/heads/metrics' });
      return json({ message: 'unexpected' }, 500);
    }) as typeof fetch;

    const result = await publishToBranch({
      token: 'token',
      repository: 'josipmestrovic/readme-profile-stats',
      branch: 'metrics',
      message: 'Update profile stats',
      files,
      fetchImpl,
    });

    expect(result).toEqual({ committed: true, commitSha: 'commit1' });
    const commit = calls.find((call) => call.url.endsWith('/git/commits'));
    expect(commit?.body).toMatchObject({ parents: [], tree: 'tree1', message: 'Update profile stats' });
    const ref = calls.find((call) => call.method === 'POST' && call.url.endsWith('/git/refs'));
    expect(ref?.body).toEqual({ ref: 'refs/heads/metrics', sha: 'commit1' });
    expect(calls.filter((call) => call.url.endsWith('/git/blobs'))).toHaveLength(2);
  });

  function contentsUrl(path: string): string {
    return `/contents/${path}?ref=metrics`;
  }

  it('skips the commit when both blobs already match', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const target = String(url);
      calls.push(`${method} ${target}`);
      if (target.endsWith('/git/ref/heads/metrics')) return json({ object: { sha: 'commit0' } });
      const file = files.find((item) => target.includes(contentsUrl(item.path)));
      if (file) return json({ type: 'file', sha: gitBlobSha(file.content) });
      return json({ message: 'unexpected' }, 500);
    }) as typeof fetch;

    const result = await publishToBranch({
      token: 'token',
      repository: 'octocat/octocat',
      branch: 'metrics',
      message: 'Update profile stats',
      files,
      fetchImpl,
    });
    expect(result).toEqual({ committed: false, commitSha: null });
    expect(calls.some((call) => call.startsWith('POST'))).toBe(false);
    expect(calls.some((call) => call.includes('/git/trees/'))).toBe(false);
  });

  it('updates only the changed file and keeps the existing parent', async () => {
    const changed = files[0];
    const same = files[1];
    if (!changed || !same) throw new Error('fixture');
    const calls: Array<{ method: string; url: string; body: { content?: string; parents?: string[]; base_tree?: string; sha?: string } }> = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const target = String(url);
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      calls.push({ method, url: target, body });
      if (method === 'GET' && target.endsWith('/git/ref/heads/metrics')) return json({ object: { sha: 'commit0' } });
      if (target.includes(contentsUrl(changed.path))) return json({ type: 'file', sha: 'stale' });
      if (target.includes(contentsUrl(same.path))) return json({ type: 'file', sha: gitBlobSha(same.content) });
      if (target.endsWith('/git/commits/commit0')) return json({ tree: { sha: 'tree0' } });
      if (method === 'POST' && target.endsWith('/git/blobs')) return json({ sha: 'blob-new' });
      if (method === 'POST' && target.endsWith('/git/trees')) return json({ sha: 'tree1' });
      if (method === 'POST' && target.endsWith('/git/commits')) return json({ sha: 'commit1' });
      if (method === 'PATCH') return json({ ref: 'refs/heads/metrics' });
      return json({ message: 'unexpected' }, 500);
    }) as typeof fetch;

    const result = await publishToBranch({
      token: 'token',
      repository: 'octocat/octocat',
      branch: 'metrics',
      message: 'Update profile stats',
      files,
      fetchImpl,
    });
    expect(result.committed).toBe(true);
    const blobs = calls.filter((call) => call.url.endsWith('/git/blobs'));
    expect(blobs).toHaveLength(1);
    expect(blobs[0]?.body.content).toBe(changed.content);
    const tree = calls.find((call) => call.url.endsWith('/git/trees') && call.method === 'POST');
    expect(tree?.body.base_tree).toBe('tree0');
    const commit = calls.find((call) => call.url.endsWith('/git/commits'));
    expect(commit?.body.parents).toEqual(['commit0']);
    expect(calls.some((call) => call.method === 'PATCH' && call.url.endsWith('/git/refs/heads/metrics'))).toBe(true);
  });

  it('skips nested files when their blob shas already match', async () => {
    const nested = [
      { path: 'cards/profile.dark.svg', content: '<svg id="dark"></svg>\n' },
      { path: 'cards/profile.light.svg', content: '<svg id="light"></svg>\n' },
    ];
    const calls: string[] = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const target = String(url);
      calls.push(`${method} ${target}`);
      if (target.endsWith('/git/ref/heads/metrics')) return json({ object: { sha: 'commit0' } });
      const file = nested.find((item) => target.includes(contentsUrl(item.path)));
      if (file) return json({ type: 'file', sha: gitBlobSha(file.content) });
      return json({ message: 'unexpected' }, 500);
    }) as typeof fetch;

    const result = await publishToBranch({
      token: 'token',
      repository: 'octocat/octocat',
      branch: 'metrics',
      message: 'Update profile stats',
      files: nested,
      fetchImpl,
    });
    expect(result).toEqual({ committed: false, commitSha: null });
    expect(calls.some((call) => call.startsWith('POST'))).toBe(false);
    expect(calls.filter((call) => call.includes('/contents/cards/'))).toHaveLength(2);
  });

  it('rejects an output path that points at a directory', async () => {
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const target = String(url);
      if (target.endsWith('/git/ref/heads/metrics')) return json({ object: { sha: 'commit0' } });
      if (target.includes('/contents/')) return json([{ type: 'file', sha: 'child' }]);
      return json({ message: 'unexpected' }, 500);
    }) as typeof fetch;

    await expect(publishToBranch({
      token: 'token',
      repository: 'octocat/octocat',
      branch: 'metrics',
      message: 'Update profile stats',
      files,
      fetchImpl,
    })).rejects.toThrow(/not a file/);
  });
});
