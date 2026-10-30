// Colour bands for marks and percentages, used EVERYWHERE in the app (tables, charts, attendance).
// Same numbers as the server (server/src/config/analytics.js → scoreBands); a test checks they match.
//   Good    (green) >= 75%
//   Average (amber) 40–74.9%
//   Weak    (red)   <  40%
export const SCORE_BANDS = { goodMin: 75, weakBelow: 40 };

// A word for each band. It is shown in the legend and read out by screen readers,
// so the meaning is never colour alone.
export const BAND_INFO = {
  good: { label: 'Good' },
  average: { label: 'Average' },
  weak: { label: 'Weak' },
};

// 'good' | 'average' | 'weak' | null (no data)
export function scoreBand(pct, bands = SCORE_BANDS) {
  if (pct === null || pct === undefined || pct === '' || Number.isNaN(Number(pct))) return null;
  const n = Number(pct);
  if (n >= bands.goodMin) return 'good';
  if (n >= bands.weakBelow) return 'average';
  return 'weak';
}

// Chart colours (also used for bars): dark enough for 3:1+ contrast against white.
export const BAND_COLORS = { good: '#1b7a3d', average: '#b26b00', weak: '#b42318', none: '#8a94a3' };
