function unresolved(value: string | undefined): boolean {
  const trimmed = value?.trim() ?? '';
  return trimmed.length === 0 || trimmed.includes('${{');
}

/** Action defaults such as `${{ github.token }}` are literal strings. Fall back to the runner env. */
export function resolveToken(input: string | undefined, env: NodeJS.ProcessEnv = process.env): string {
  if (!unresolved(input)) return input?.trim() ?? '';
  return env.GITHUB_TOKEN?.trim() ?? '';
}

export function resolveUsername(input: string | undefined, env: NodeJS.ProcessEnv = process.env): string {
  if (!unresolved(input)) return input?.trim() ?? '';
  return env.GITHUB_REPOSITORY_OWNER?.trim() || env.GITHUB_ACTOR?.trim() || '';
}

export function resolveRepository(env: NodeJS.ProcessEnv = process.env): string {
  const repository = env.GITHUB_REPOSITORY?.trim() ?? '';
  if (!/^[^/\s]+\/[^/\s]+$/.test(repository)) {
    throw new Error('GITHUB_REPOSITORY must be set to owner/name.');
  }
  return repository;
}
