import type { ContributionLevel, ContributionWeek, Theme } from '../types';
import { formatCoord } from '../stats/format';
import { contributionLevel } from '../stats/levels';

/**
 * Isometric cell geometry from the reference contribution graph.
 * Each cube is a top diamond (14×7) plus side faces whose height grows with the level.
 */
export const ISO = {
  halfWidth: 7,
  halfDepth: 3.5,
  baseHeight: 3,
  levelStep: 9.25,
  maxLevel: 4,
  cardWidth: 900,
  padX: 20,
  header: 56,
  bottomPad: 25.5,
  emptyCardHeight: 120,
} as const;

export function barHeight(level: ContributionLevel): number {
  return ISO.baseHeight + level * ISO.levelStep;
}

interface Point {
  x: number;
  y: number;
}

function polygon(points: Point[]): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${formatCoord(point.x)},${formatCoord(point.y)}`)
    .join(' ') + ' Z';
}

export function cubeFaces(baseX: number, baseY: number, height: number): {
  left: string;
  right: string;
  top: string;
} {
  const topY = baseY - height - ISO.halfDepth * 2;
  const top: Point = { x: baseX, y: topY };
  const right: Point = { x: baseX + ISO.halfWidth, y: topY + ISO.halfDepth };
  const bottom: Point = { x: baseX, y: topY + ISO.halfDepth * 2 };
  const left: Point = { x: baseX - ISO.halfWidth, y: topY + ISO.halfDepth };
  const foot: Point = { x: baseX, y: bottom.y + height };
  const footLeft: Point = { x: left.x, y: left.y + height };
  const footRight: Point = { x: right.x, y: right.y + height };
  return {
    left: polygon([left, bottom, foot, footLeft]),
    right: polygon([bottom, right, footRight, foot]),
    top: polygon([top, right, bottom, left]),
  };
}

export interface PlacedCell {
  week: number;
  weekday: number;
  count: number;
  level: ContributionLevel;
  baseX: number;
  baseY: number;
}

export interface ContributionLayout {
  cells: PlacedCell[];
  cardHeight: number;
}

/**
 * Place each contribution day on the isometric grid.
 * `weekday` is the row (0 Sunday … 6 Saturday) so partial weeks stay aligned.
 * Cells are ordered back-to-front: small (week + weekday) first, then earlier weeks.
 */
export function layoutContributions(weeks: ContributionWeek[]): ContributionLayout {
  const draft: Array<{ week: number; weekday: number; count: number; relX: number; relY: number }> = [];
  weeks.forEach((week, weekIndex) => {
    week.days.forEach((day) => {
      const weekday = Math.min(6, Math.max(0, Math.round(day.weekday)));
      draft.push({
        week: weekIndex,
        weekday,
        count: Math.max(0, day.count),
        relX: (weekIndex - weekday) * ISO.halfWidth,
        relY: (weekIndex + weekday) * ISO.halfDepth,
      });
    });
  });

  if (draft.length === 0) {
    return { cells: [], cardHeight: ISO.emptyCardHeight };
  }

  const maxCount = draft.reduce((max, cell) => Math.max(max, cell.count), 0);
  let minX = Infinity;
  let maxX = -Infinity;
  for (const cell of draft) {
    minX = Math.min(minX, cell.relX);
    maxX = Math.max(maxX, cell.relX);
  }
  const visualMin = minX - ISO.halfWidth;
  const visualMax = maxX + ISO.halfWidth;
  const contentWidth = ISO.cardWidth - ISO.padX * 2;
  const offsetX = (contentWidth - (visualMax - visualMin)) / 2 - visualMin;
  const offsetY = barHeight(ISO.maxLevel) + ISO.halfDepth * 2;

  const cells: PlacedCell[] = draft.map((cell) => ({
    week: cell.week,
    weekday: cell.weekday,
    count: cell.count,
    level: contributionLevel(cell.count, maxCount),
    baseX: offsetX + cell.relX,
    baseY: offsetY + cell.relY,
  }));
  cells.sort((left, right) => {
    const depth = left.week + left.weekday - (right.week + right.weekday);
    if (depth !== 0) return depth;
    return left.week - right.week;
  });

  const maxBaseY = cells.reduce((max, cell) => Math.max(max, cell.baseY), offsetY);
  return {
    cells,
    cardHeight: Math.round((ISO.header + maxBaseY + ISO.bottomPad) * 100) / 100,
  };
}

export function renderIsometric(layout: ContributionLayout, theme: Theme): string {
  return layout.cells
    .map((cell) => {
      const color = theme.contributions[cell.level];
      const faces = cubeFaces(cell.baseX, cell.baseY, barHeight(cell.level));
      return [
        `<path d="${faces.left}" fill="${color}" fill-opacity="0.5"/>`,
        `<path d="${faces.right}" fill="${color}" fill-opacity="0.72"/>`,
        `<path d="${faces.top}" fill="${color}"/>`,
      ].join('\n');
    })
    .join('\n');
}
