# readme-profile-stats

GitHub Action that draws a dark and a light SVG profile card — activity, languages, streaks, commits, and an isometric contribution graph — then commits both files to a `metrics` branch.

Drop it into a profile repository (`<username>/<username>`) or any other repository. The workflow needs no build step.

Sample cards (`npm run generate`):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="examples/profile.dark.svg" />
  <img alt="Sample GitHub profile stats" src="examples/profile.light.svg" />
</picture>

## Quick start

```yaml
name: Profile stats
on:
  schedule:
    - cron: '15 6 * * *'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  render:
    runs-on: ubuntu-latest
    steps:
      - uses: josipmestrovic/readme-profile-stats@v1
```

`contents: write` lets the default token create the `metrics` branch. Inputs fall back to the repository that is running the workflow, so the block above is enough.

Generated files:

- `profile.dark.svg`
- `profile.light.svg`

The first run creates `metrics` as an orphan branch (its history is only the stat cards). Later runs push a new commit only when the SVG contents change.

## Show the cards on your profile

```html
<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset="https://raw.githubusercontent.com/USERNAME/USERNAME/metrics/profile.dark.svg"
  />
  <img
    alt="GitHub profile stats"
    src="https://raw.githubusercontent.com/USERNAME/USERNAME/metrics/profile.light.svg"
  />
</picture>
```

Replace `USERNAME` with your GitHub login. Raw URLs work for public profile repositories.

## Inputs

| Input | Default | Purpose |
| --- | --- | --- |
| `token` | `${{ github.token }}` | Reads contributions and writes the output branch. |
| `username` | `${{ github.repository_owner }}` | Account the cards describe. |
| `branch` | `metrics` | Branch that stores the SVGs. Never `main` or `master`. |
| `dark_output` | `profile.dark.svg` | Dark card path on that branch. |
| `light_output` | `profile.light.svg` | Light card path on that branch. |
| `commit_message` | `Update profile stats` | Message used when a card changes. |

Override any of them under `with:`.

```yaml
- uses: josipmestrovic/readme-profile-stats@v1
  with:
    username: octocat
    branch: metrics
```

Outputs: `committed` (`true` or `false`) and `commit_sha` (empty when nothing changed).

## What the cards count

Figures cover the trailing 365 days.

- **Activity** comes from GitHub's contribution collection: commits, pull requests opened, pull request reviews, and issues opened. "Issue comments" is the number of issues and pull requests the account commented on in that window (the public search API exposes that count). "Contributed to" is other people's repositories, not repositories the account owns.
- **Languages** sum the language bytes of non-fork repositories the account committed to during the window. The bars show the top six. A fork is used only when the account has no other repositories in that set.
- **Streaks** count consecutive days with at least one contribution. The sparkline is labeled `contributions / week` and plots the contribution total for each of the last twelve weeks. The public calendar does not split that series into commits alone.
- **Commits** shows the commit total, the busiest day on the contribution calendar, and the average commit count across days that had any contribution.
- **Contributions** is an isometric year graph. Bar height and color follow how that day compares with the busiest day: empty, then four steps at 25%, 50%, and 75% of the peak.

## Local preview

```bash
npm install
npm run generate
```

`npm run generate` writes sample cards to `preview/profile.dark.svg` and `preview/profile.light.svg`. No token and no git push.

`npm run dev` does the same, and fetches a real account when `GITHUB_TOKEN` is set:

```bash
GITHUB_TOKEN=github_pat_... npm run dev -- --username octocat --out preview
```

## Develop

```bash
npm run typecheck
npm test
npm run build
```

`npm run build` bundles the Action to `dist/index.js` with esbuild. Commit that file; people who use the Action do not install or compile this repository.

The layout is split so a later redesign can change one piece at a time:

| Path | Role |
| --- | --- |
| `src/github/client.ts` | GraphQL query and response mapping |
| `src/stats/normalize.ts` | Streaks, language shares, averages |
| `src/theme/palettes.ts` | Dark and light colors |
| `src/svg/cards/` | One renderer per panel |
| `src/svg/isometric.ts` | Contribution cubes |
| `src/svg/layout.ts` | Places the panels on the 900px canvas |
| `src/publish/github.ts` | Orphan branch create, then content-aware updates |

## License

[MIT](LICENSE) © 2026 Josip Meštrović
