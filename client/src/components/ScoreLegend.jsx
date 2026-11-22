import { SCORE_BANDS, BAND_INFO, LEVELS, bandRanges } from '../utils/scoreBand.js';

// Small key that explains the four performance levels. Shown wherever coloured marks appear.
export default function ScoreLegend({ bands = SCORE_BANDS }) {
  const ranges = bandRanges({ ...SCORE_BANDS, ...bands });
  return (
    <ul className="legend" aria-label="Performance levels">
      {LEVELS.map((band) => (
        <li key={band}>
          <span className={`score score--${band}`}>{BAND_INFO[band].short}</span>
          <span className="muted small"> {ranges[band]}</span>
        </li>
      ))}
    </ul>
  );
}
