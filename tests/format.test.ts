import { describe, expect, it } from 'vitest';
import {
  formatAverage,
  formatCompact,
  formatCoord,
  formatDays,
  formatInteger,
  formatPercent,
} from '../src/stats/format';

describe('formatInteger', () => {
  it('groups thousands', () => {
    expect(formatInteger(1347)).toBe('1,347');
    expect(formatInteger(8)).toBe('8');
    expect(formatInteger(0)).toBe('0');
  });
});

describe('formatCompact', () => {
  it('keeps small counts and compacts thousands', () => {
    expect(formatCompact(999)).toBe('999');
    expect(formatCompact(1000)).toBe('1k');
    expect(formatCompact(1347)).toBe('1.3k');
    expect(formatCompact(1500)).toBe('1.5k');
    expect(formatCompact(1_000_000)).toBe('1m');
  });

  it('rolls 999.95k up to the next unit', () => {
    expect(formatCompact(999_950)).toBe('1m');
  });
});

describe('formatPercent', () => {
  it('rounds shares and marks anything under one percent', () => {
    expect(formatPercent(66)).toBe('66%');
    expect(formatPercent(14.3)).toBe('14%');
    expect(formatPercent(3.73)).toBe('4%');
    expect(formatPercent(0.52)).toBe('<1%');
    expect(formatPercent(0)).toBe('0%');
  });
});

describe('formatDays', () => {
  it('pluralizes a single day', () => {
    expect(formatDays(1)).toBe('1 day');
    expect(formatDays(19)).toBe('19 days');
    expect(formatDays(0)).toBe('0 days');
  });
});

describe('formatAverage', () => {
  it('prefixes one decimal place', () => {
    expect(formatAverage(4.898)).toBe('~4.9');
    expect(formatAverage(0)).toBe('~0.0');
  });
});

describe('formatCoord', () => {
  it('drops trailing zeros and keeps halves', () => {
    expect(formatCoord(440)).toBe('440');
    expect(formatCoord(324.5)).toBe('324.5');
    expect(formatCoord(146.75)).toBe('146.75');
    expect(formatCoord(12.1)).toBe('12.1');
    expect(formatCoord(0)).toBe('0');
  });
});
