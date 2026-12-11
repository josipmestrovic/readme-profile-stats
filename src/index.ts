import * as core from '@actions/core';
import { resolveRepository, resolveToken, resolveUsername } from './env';
import { run } from './run';

async function main(): Promise<void> {
  try {
    const branch = core.getInput('branch') || 'metrics';
    const result = await run({
      token: resolveToken(core.getInput('token')),
      username: resolveUsername(core.getInput('username')),
      repository: resolveRepository(),
      branch,
      darkOutput: core.getInput('dark_output') || 'profile.dark.svg',
      lightOutput: core.getInput('light_output') || 'profile.light.svg',
      commitMessage: core.getInput('commit_message') || 'Update profile stats',
    });
    core.setOutput('committed', String(result.committed));
    core.setOutput('commit_sha', result.commitSha ?? '');
    const summary = `${result.stats.activity.commits} commits, ${result.stats.activity.pullRequestsOpened} pull requests`;
    core.info(
      result.committed
        ? `Pushed profile stats for @${result.stats.username} to ${result.branch} (${result.commitSha}). ${summary}.`
        : `Profile stats for @${result.stats.username} on ${result.branch} are already up to date. ${summary}.`,
    );
  } catch (error) {
    core.setFailed(error instanceof Error ? error.message : String(error));
  }
}

void main();
