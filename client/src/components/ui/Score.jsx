import { scoreBand, BAND_INFO } from '../../utils/scoreBand.js';
import { formatPct } from '../../utils/format.js';

// A percentage with its colour band: "✓ 82%" in green, "– 55%" in amber, "! 32%" in red.
// The symbol and a hidden word ("Good") mean it is never colour alone (screen readers hear "82%, Good").
// children: optional text to show instead of the percentage (e.g. "17 / 20").
export default function Score({ value, children, strong = false }) {
  const band = scoreBand(value);
  if (!band) return <span className="score score--none">{children ?? formatPct(value)}</span>;
  const info = BAND_INFO[band];
  return (
    <span className={`score score--${band}${strong ? ' score--strong' : ''}`} title={info.label}>
      <span aria-hidden="true" className="score__icon">{info.icon}</span>
      <span className="score__value">{children ?? formatPct(value)}</span>
      <span className="visually-hidden">, {info.label}</span>
    </span>
  );
}
