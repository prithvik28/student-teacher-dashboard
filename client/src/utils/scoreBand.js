// FOUR performance levels, used EVERYWHERE in the app (tables, charts, attendance, study plan, remedial).
// Same numbers as the server (server/src/config/analytics.js → scoreBands); a test checks they match.
//   Strong performance   (mint green)  >= 80%
//   Satisfactory         (sky blue)    60–79.9%
//   Needs improvement    (soft peach)  40–59.9%
//   Remedial recommended (soft rose)   <  40%
export const SCORE_BANDS = { strongMin: 80, satisfactoryMin: 60, remedialBelow: 40 };

export const LEVELS = ['strong', 'satisfactory', 'needs_improvement', 'remedial'];

// A word for each level. It is shown in legends and read out by screen readers,
// so the meaning is never colour alone.
export const BAND_INFO = {
  strong: { label: 'Strong performance', short: 'Strong' },
  satisfactory: { label: 'Satisfactory', short: 'Satisfactory' },
  needs_improvement: { label: 'Needs improvement', short: 'Needs improvement' },
  remedial: { label: 'Remedial learning recommended', short: 'Remedial' },
};

// 'strong' | 'satisfactory' | 'needs_improvement' | 'remedial' | null (no data)
export function scoreBand(pct, bands = SCORE_BANDS) {
  if (pct === null || pct === undefined || pct === '' || Number.isNaN(Number(pct))) return null;
  const n = Number(pct);
  if (n >= bands.strongMin) return 'strong';
  if (n >= bands.satisfactoryMin) return 'satisfactory';
  if (n >= bands.remedialBelow) return 'needs_improvement';
  return 'remedial';
}

// Chart colours: dark enough for 3:1+ contrast against white.
export const BAND_COLORS = { strong: '#2f9e72', satisfactory: '#3d82c4', needs_improvement: '#d98b4a', remedial: '#d0546a', none: '#a8a3bd' };

// Text ranges for legends, e.g. "60–79%".
export function bandRanges(b = SCORE_BANDS) {
  return {
    strong: `${b.strongMin}% and above`,
    satisfactory: `${b.satisfactoryMin}–${b.strongMin - 1}%`,
    needs_improvement: `${b.remedialBelow}–${b.satisfactoryMin - 1}%`,
    remedial: `below ${b.remedialBelow}%`,
  };
}
