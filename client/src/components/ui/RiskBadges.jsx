// At-risk reasons as badges (words + colour), heaviest reason first.
const TONE = { low_score: 'needs_support', low_attendance: 'needs_support', falling_trend: 'needs_improvement', missed_assignments: 'needs_improvement' };
const LEVEL = { high: ['High priority', 'needs_support'], medium: ['Medium priority', 'needs_improvement'], low: ['Low priority', 'not_enough_data'] };

export function RiskLevel({ level }) {
  const [label, tone] = LEVEL[level] || [level, 'not_enough_data'];
  return <span className={`category category--${tone}`}>{label}</span>;
}

export default function RiskBadges({ reasons }) {
  return (
    <ul className="badge-list" aria-label="Reasons">
      {reasons.map((r) => (
        <li key={r.code}><span className={`category category--${TONE[r.code] || 'not_enough_data'}`} title={r.detail}>{r.label}</span><span className="visually-hidden">: {r.detail}</span></li>
      ))}
    </ul>
  );
}
