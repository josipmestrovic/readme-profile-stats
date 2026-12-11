import { createHash } from 'node:crypto';

export interface PublishFile {
  path: string;
  content: string;
}

export interface PublishResult {
  committed: boolean;
  commitSha: string | null;
}

interface ContentFile {
  type?: string;
  sha?: string;
}

/** SHA-1 of a git blob, matching `git hash-object`. */
export function gitBlobSha(content: string): string {
  const body = Buffer.from(content);
  const header = Buffer.from(`blob ${body.byteLength}\0`);
  return createHash('sha1').update(Buffer.concat([header, body])).digest('hex');
}

export function assertOutputBranch(branch: string): void {
  if (branch === 'main' || branch === 'master') {
    throw new Error('Refusing to publish onto main or master. Choose a dedicated branch such as metrics.');
  }
  if (
    !/^[A-Za-z0-9._/-]+$/.test(branch)
    || branch.startsWith('/')
    || branch.endsWith('/')
    || branch.includes('..')
    || branch.includes('//')
  ) {
    throw new Error(`Invalid branch name "${branch}".`);
  }
}

export function assertSafePath(path: string): void {
  if (!path || path.startsWith('/') || path.split('/').includes('..') || path.includes('\\')) {
    throw new Error(`Unsafe output path "${path}".`);
  }
}

function refSegments(branch: string): string {
  return branch.split('/').map((segment) => encodeURIComponent(segment)).join('/');
}

function splitRepository(repository: string): { owner: string; name: string } {
  const match = /^([^/\s]+)\/([^/\s]+)$/.exec(repository.trim());
  const owner = match?.[1];
  const name = match?.[2];
  if (!owner || !name) {
    throw new Error(`Invalid repository "${repository}". Expected owner/name.`);
  }
  return { owner, name };
}

interface GithubError {
  message?: string;
}

async function githubRequest<T>(
  doFetch: typeof fetch,
  token: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; data: T }> {
  const response = await doFetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'readme-profile-stats',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const data = (text ? JSON.parse(text) : {}) as T & GithubError;
  if (response.status === 404) return { status: 404, data };
  if (!response.ok) {
    throw new Error(`GitHub API ${method} ${path} failed (${response.status}): ${data.message ?? response.statusText}`);
  }
  return { status: response.status, data };
}

function contentPath(filePath: string): string {
  return filePath.split('/').map((segment) => encodeURIComponent(segment)).join('/');
}

/**
 * Write SVG files to a dedicated branch.
 * The first publish creates an orphan commit (no parents). Later publishes add a
 * child commit, and only when at least one file blob changed.
 */
export async function publishToBranch(options: {
  token: string;
  repository: string;
  branch: string;
  message: string;
  files: PublishFile[];
  fetchImpl?: typeof fetch;
}): Promise<PublishResult> {
  assertOutputBranch(options.branch);
  if (options.files.length === 0) {
    throw new Error('Nothing to publish.');
  }
  for (const file of options.files) assertSafePath(file.path);
  const { owner, name } = splitRepository(options.repository);
  const doFetch = options.fetchImpl ?? fetch;
  const repoPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const branchRef = refSegments(options.branch);

  const existing = await githubRequest<{ object?: { sha: string } }>(
    doFetch,
    options.token,
    'GET',
    `${repoPath}/git/ref/heads/${branchRef}`,
  );

  let parentSha: string | null = null;
  const remoteShas = new Map<string, string>();

  if (existing.status !== 404 && existing.data.object?.sha) {
    parentSha = existing.data.object.sha;
    // One contents lookup per output file. A recursive tree is truncated on large
    // branches and drops both root files and nested ones, which would republish them.
    const ref = encodeURIComponent(options.branch);
    for (const file of options.files) {
      const found = await githubRequest<ContentFile | ContentFile[]>(
        doFetch,
        options.token,
        'GET',
        `${repoPath}/contents/${contentPath(file.path)}?ref=${ref}`,
      );
      if (found.status === 404) continue;
      if (Array.isArray(found.data) || found.data.type !== 'file' || !found.data.sha) {
        throw new Error(`Output path "${file.path}" is not a file on ${options.branch}.`);
      }
      remoteShas.set(file.path, found.data.sha);
    }
  }

  const local = options.files.map((file) => ({
    ...file,
    sha: gitBlobSha(file.content),
  }));
  const changed = local.some((file) => remoteShas.get(file.path) !== file.sha);
  if (parentSha && !changed) {
    return { committed: false, commitSha: null };
  }

  let baseTree: string | null = null;
  if (parentSha) {
    const commit = await githubRequest<{ tree: { sha: string } }>(
      doFetch,
      options.token,
      'GET',
      `${repoPath}/git/commits/${parentSha}`,
    );
    baseTree = commit.data.tree.sha;
  }

  const treeEntries = [];
  for (const file of local) {
    const remoteSha = remoteShas.get(file.path);
    let sha = remoteSha;
    if (sha !== file.sha) {
      const blob = await githubRequest<{ sha: string }>(
        doFetch,
        options.token,
        'POST',
        `${repoPath}/git/blobs`,
        { content: file.content, encoding: 'utf-8' },
      );
      sha = blob.data.sha;
    }
    if (!sha) throw new Error(`Missing blob sha for ${file.path}.`);
    treeEntries.push({ path: file.path, mode: '100644', type: 'blob', sha });
  }

  const tree = await githubRequest<{ sha: string }>(
    doFetch,
    options.token,
    'POST',
    `${repoPath}/git/trees`,
    baseTree ? { base_tree: baseTree, tree: treeEntries } : { tree: treeEntries },
  );
  const commit = await githubRequest<{ sha: string }>(
    doFetch,
    options.token,
    'POST',
    `${repoPath}/git/commits`,
    {
      message: options.message,
      tree: tree.data.sha,
      parents: parentSha ? [parentSha] : [],
    },
  );

  if (parentSha) {
    await githubRequest(
      doFetch,
      options.token,
      'PATCH',
      `${repoPath}/git/refs/heads/${branchRef}`,
      { sha: commit.data.sha },
    );
  } else {
    await githubRequest(
      doFetch,
      options.token,
      'POST',
      `${repoPath}/git/refs`,
      { ref: `refs/heads/${options.branch}`, sha: commit.data.sha },
    );
  }

  return { committed: true, commitSha: commit.data.sha };
}
