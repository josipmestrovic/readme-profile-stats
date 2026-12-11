import type { ProfileStats, Theme } from '../../types';
import { formatCoord, formatPercent } from '../../stats/format';
import { iconDefs, iconUse } from '../icons';
import { fitLabel, panel, safeColor, text } from '../markup';

export const LANGUAGE_ROW = 20;
export const LANGUAGE_TRACK = 218;
const LANGUAGE_LIMIT = 6;

export function languageCardHeight(languageCount: number): number {
  const rows = Math.min(LANGUAGE_LIMIT, Math.max(1, languageCount));
  return 76 + rows * LANGUAGE_ROW;
}

export function languageBarWidth(bytes: number, maxBytes: number): number {
  if (bytes <= 0 || maxBytes <= 0) return 0;
  return Math.round((bytes / maxBytes) * LANGUAGE_TRACK * 100) / 100;
}

export function renderLanguages(stats: ProfileStats, theme: Theme, x: number, y: number): string {
  const languages = stats.languages.slice(0, LANGUAGE_LIMIT);
  const height = languageCardHeight(languages.length);
  const maxBytes = languages.reduce((max, language) => Math.max(max, language.bytes), 0);
  const rows = languages.length === 0
    ? `<g transform="translate(20 56)">
${text({ x: 0, y: 14.2, content: 'No languages yet', size: 12, fill: theme.muted })}
</g>`
    : `<g transform="translate(20 56)">
${languages.map((language, index) => {
      const labelY = 14.2 + index * LANGUAGE_ROW;
      const barY = 6 + index * LANGUAGE_ROW;
      const percentY = 13.85 + index * LANGUAGE_ROW;
      const width = languageBarWidth(language.bytes, maxBytes);
      return [
        text({ x: 0, y: labelY, content: fitLabel(language.name), size: 12, fill: theme.text }),
        `<rect x="120" y="${formatCoord(barY)}" width="${LANGUAGE_TRACK}" height="8" rx="4" fill="${theme.track}"/>`,
        `<rect x="120" y="${formatCoord(barY)}" width="${formatCoord(width)}" height="8" rx="4" fill="${safeColor(language.color)}"/>`,
        text({
          x: 400,
          y: percentY,
          content: formatPercent(language.percent),
          size: 11,
          fill: theme.muted,
          anchor: 'end',
        }),
      ].join('\n');
    }).join('\n')}
</g>`;

  return panel({
    x,
    y,
    width: 440,
    height,
    theme,
    defs: iconDefs('languages', ['language']),
    body: [
      iconUse('languages', 'language', 20, 24, theme.icon),
      text({ x: 44, y: 36.9, content: 'Languages', size: 14, weight: 600, fill: theme.text }),
      rows,
    ].join('\n'),
  });
}
