import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fetchRawProfile } from './github/client';
import { normalizeProfile } from './stats/normalize';
import { buildSampleStats } from './stats/sample';
import type { ProfileStats } from './types';
import { themes } from './theme/palettes';
import { renderThemePair } from './svg/layout';

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function loadStats(): Promise<{ stats: ProfileStats; source: string }> {
  const sample = process.argv.includes('--sample') || !process.env.GITHUB_TOKEN;
  if (sample) {
    if (!process.argv.includes('--sample') && !process.env.GITHUB_TOKEN) {
      console.log('No GITHUB_TOKEN set; writing sample cards.');
    }
    return { stats: buildSampleStats(), source: 'sample' };
  }
  const username = argument('username')
    || process.env.GITHUB_USERNAME
    || process.env.GITHUB_REPOSITORY_OWNER
    || '';
  if (!username) {
    throw new Error('Pass --username or set GITHUB_USERNAME to fetch live stats.');
  }
  const raw = await fetchRawProfile({ token: process.env.GITHUB_TOKEN ?? '', username });
  return { stats: normalizeProfile(raw), source: username };
}

async function main(): Promise<void> {
  const outDir = argument('out') ?? 'preview';
  const { stats, source } = await loadStats();
  const rendered = renderThemePair(stats, themes);
  await mkdir(outDir, { recursive: true });
  const darkPath = path.join(outDir, 'profile.dark.svg');
  const lightPath = path.join(outDir, 'profile.light.svg');
  await writeFile(darkPath, rendered.dark);
  await writeFile(lightPath, rendered.light);
  console.log(`Wrote ${source} cards to ${darkPath} and ${lightPath}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
