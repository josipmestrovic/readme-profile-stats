import { describe, expect, it } from 'vitest';
import { barHeight, cubeFaces, layoutContributions } from '../src/svg/isometric';
import { languageBarWidth, languageCardHeight } from '../src/svg/cards/languages';
import { flankingDivider, sparklinePaths } from '../src/svg/cards/streaks';
import { arrangeCards, renderProfile } from '../src/svg/layout';
import { darkTheme, lightTheme } from '../src/theme/palettes';
import { buildSampleStats } from '../src/stats/sample';
import type { ProfileStats } from '../src/types';

function assertWellFormed(svg: string): void {
  const tags = svg.match(/<\/?[^>]+>/g) ?? [];
  const stack: string[] = [];
  for (const tag of tags) {
    if (tag.startsWith('<?') || tag.startsWith('<!')) continue;
    const name = tag.match(/<\/?([a-zA-Z0-9:-]+)/)?.[1];
    if (!name) throw new Error(`Unreadable tag ${tag}`);
    if (tag.endsWith('/>')) continue;
    if (tag.startsWith('</')) {
      const open = stack.pop();
      if (open !== name) throw new Error(`Expected </${open}>, found </${name}>`);
    } else {
      stack.push(name);
    }
  }
  if (stack.length > 0) throw new Error(`Unclosed tags: ${stack.join(', ')}`);
}

function referenceWeeks(): ProfileStats['calendar']['weeks'] {
  return Array.from({ length: 52 }, (_, week) => {
    const last = week === 51;
    const days = last ? 5 : 7;
    return {
      days: Array.from({ length: days }, (_, weekday) => ({
        date: `2026-01-01`,
        weekday,
        count: week === 0 && weekday === 0 ? 100 : 0,
      })),
    };
  });
}

function fixture(overrides: Partial<ProfileStats> = {}): ProfileStats {
  return {
    username: 'octocat',
    activity: {
      commits: 1347,
      pullRequestsOpened: 173,
      pullRequestsReviewed: 8,
      issuesOpened: 131,
      issueComments: 71,
      contributedTo: 1,
    },
    languages: [
      { name: 'PHP', color: '#4F5D95', bytes: 6600, percent: 66 },
      { name: 'JavaScript', color: '#f1e05a', bytes: 1500, percent: 15 },
      { name: 'TypeScript', color: '#3178c6', bytes: 1400, percent: 14 },
      { name: 'Svelte', color: '#ff3e00', bytes: 400, percent: 4 },
      { name: 'Python', color: '#3572A5', bytes: 50, percent: 0.5 },
      { name: 'SCSS', color: '#c6538c', bytes: 8, percent: 0.08 },
    ],
    streaks: { current: 19, best: 19, weeklyCounts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 341] },
    commits: { total: 1347, highestDay: 118, averagePerActiveDay: 4.9 },
    calendar: { weeks: referenceWeeks() },
    ...overrides,
  };
}

describe('isometric geometry', () => {
  it('uses the reference bar heights', () => {
    expect(barHeight(0)).toBe(3);
    expect(barHeight(1)).toBe(12.25);
    expect(barHeight(2)).toBe(21.5);
    expect(barHeight(3)).toBe(30.75);
    expect(barHeight(4)).toBe(40);
  });

  it('draws an empty cube with the reference faces', () => {
    const faces = cubeFaces(272.5, 47, 3);
    expect(faces.left).toBe('M265.5,40.5 L272.5,44 L272.5,47 L265.5,43.5 Z');
    expect(faces.right).toBe('M272.5,44 L279.5,40.5 L279.5,43.5 L272.5,47 Z');
    expect(faces.top).toBe('M272.5,37 L279.5,40.5 L272.5,44 L265.5,40.5 Z');
  });

  it('centers a 52-week calendar the way the reference card does', () => {
    const layout = layoutContributions(referenceWeeks());
    const origin = layout.cells.find((cell) => cell.week === 0 && cell.weekday === 0);
    expect(origin).toMatchObject({ baseX: 272.5, baseY: 47, level: 4 });
    expect(layout.cardHeight).toBe(324.5);
    expect(layout.cells).toHaveLength(51 * 7 + 5);
    const saturday = layoutContributions([
      { days: [{ date: '2026-01-10', count: 1, weekday: 6 }] },
    ]);
    expect(saturday.cells[0]?.weekday).toBe(6);
    expect(saturday.cells[0]?.baseY).toBeGreaterThan(47);
  });
});

describe('sparkline and languages', () => {
  it('spaces twelve weekly points from x=2 to x=350', () => {
    const chart = sparklinePaths([0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 341]);
    expect(chart.line.startsWith('M2,38 L33.64,')).toBe(true);
    expect(chart.line.endsWith('L350,3')).toBe(true);
    expect(chart.lastValue).toBe(341);
    expect(chart.area.startsWith('M2,38 L2,38')).toBe(true);
  });

  it('draws the commits-per-week divider at the reference widths', () => {
    const divider = flankingDivider('commits / week', darkTheme);
    expect(divider).toContain('width="146.75"');
    expect(divider).toContain('x="253.25"');
    expect(divider).toContain('>commits / week<');
  });

  it('fills the language track for the largest share', () => {
    expect(languageBarWidth(6600, 6600)).toBe(218);
    expect(languageBarWidth(1500, 6600)).toBe(49.55);
    expect(languageCardHeight(6)).toBe(196);
    expect(languageCardHeight(1)).toBe(96);
    expect(languageCardHeight(0)).toBe(96);
  });
});

describe('profile svg', () => {
  const stats = fixture();

  it('matches the reference canvas for six languages and a 52-week graph', () => {
    const dark = renderProfile(stats, darkTheme);
    const arranged = arrangeCards(stats, 324.5);
    expect(arranged).toMatchObject({
      height: 756.5,
      languages: { x: 460, y: 0, height: 196 },
      streaks: { x: 460, y: 216 },
      commits: { x: 0, y: 280 },
      contributions: { x: 0, y: 432, height: 324.5 },
    });
    expect(dark).toContain('width="900" height="756.5"');
    expect(dark).toContain('<svg x="460" y="216" width="440" height="196"');
    expect(dark).toContain('<svg x="0" y="280" width="440" height="124"');
    expect(dark).toContain('<svg x="0" y="432" width="900" height="324.5"');
  });

  it('renders every panel in both themes with valid svg', () => {
    for (const theme of [darkTheme, lightTheme]) {
      const svg = renderProfile(stats, theme);
      assertWellFormed(svg);
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(svg.endsWith('\n')).toBe(true);
      for (const title of ['Activity', 'Languages', 'Streaks', 'Commits', 'Contributions']) {
        expect(svg).toContain(`>${title}<`);
      }
      expect(svg).toContain('>1,347<');
      expect(svg).toContain('>1.3k<');
      expect(svg).toContain('>118<');
      expect(svg).toContain('>~4.9<');
      expect(svg).toContain('>19 days<');
      expect(svg).toContain('>contributions / week<');
      expect(svg).not.toContain('>commits / week<');
      expect(svg).toContain('>341<');
      expect(svg).toContain('>&lt;1%<');
      expect(svg).toContain('id="activity-icon-flame"');
      expect(svg.match(/<svg\b/g)).toHaveLength(6);
      const graph = svg.slice(svg.indexOf('>Contributions<'));
      expect(graph.match(/<path /g)).toHaveLength((51 * 7 + 5) * 3);
      expect(svg).toContain('fill="#56d364"'.replace('#56d364', theme.contributions[4]));
      expect(svg).toContain(`fill="${theme.card}"`);
      expect(svg).toContain(`fill="${theme.accent}"`);
    }
  });

  it('does not leak the other theme background', () => {
    expect(renderProfile(stats, darkTheme)).not.toContain('#ffffff');
    expect(renderProfile(stats, lightTheme)).not.toContain('#151b23');
    expect(renderProfile(stats, darkTheme)).toContain('#3fb950');
    expect(renderProfile(stats, lightTheme)).toContain('#1a7f37');
    expect(renderProfile(stats, lightTheme)).toContain('#2da44e');
  });

  it('escapes text and rejects unsafe language colors', () => {
    const svg = renderProfile(fixture({
      username: 'a<b>&c',
      languages: [{ name: 'A&B<C>', color: '"><script>', bytes: 10, percent: 100 }],
    }), darkTheme);
    assertWellFormed(svg);
    expect(svg).toContain('GitHub profile stats for a&lt;b&gt;&amp;c');
    expect(svg).toContain('>A&amp;B&lt;C&gt;<');
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('fill="#8b949e"');
  });

  it('renders an empty calendar and an empty language list', () => {
    const svg = renderProfile(fixture({
      languages: [],
      calendar: { weeks: [] },
      streaks: { current: 0, best: 0, weeklyCounts: [] },
    }), lightTheme);
    assertWellFormed(svg);
    expect(svg).toContain('>No languages yet<');
    expect(svg).toContain('height="120"');
    const arranged = arrangeCards(fixture({ languages: [] }), 120);
    expect(arranged.streaks.y).toBe(116);
    expect(arranged.contributions.y).toBe(424);
  });

  it('renders the pinned sample for both themes', () => {
    const sample = buildSampleStats();
    const dark = renderProfile(sample, darkTheme);
    const light = renderProfile(sample, lightTheme);
    assertWellFormed(dark);
    assertWellFormed(light);
    expect(dark).toContain('>PHP<');
    expect(light).toContain('>last 12 months<');
    expect(dark).not.toEqual(light);
  });
});
