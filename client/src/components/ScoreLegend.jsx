import { SCORE_BANDS, BAND_INFO } from '../utils/scoreBand.js';

// Small key that explains the score colours. Shown wherever coloured marks appear.
export default function ScoreLegend({ bands = SCORE_BANDS }) {
  const items = [
    ['good', `${bands.goodMin}% and above`],
    ['average', `${bands.weakBelow}–${bands.goodMin - 1}%`],
    ['weak', `below ${bands.weakBelow}%`],
  ];
  return (
    <ul className="legend" aria-label="Score colours">
      {items.map(([band, range]) => (
        <li key={band}>
          <span className={`score score--${band}`}>{BAND_INFO[band].label}</span>
          <span className="muted small"> {range}</span>
        </li>
      ))}
    </ul>
  );
}
