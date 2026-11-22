import { Link } from 'react-router';
import Icon from './Icon.jsx';

// A small coloured summary tile: icon + label + big value. tone = lav | mint | sky | peach | rose.
export default function StatTile({ icon, label, value, tone = 'lav', to, hint }) {
  const body = (
    <>
      <span className="stat-tile__icon"><Icon name={icon} /></span>
      <span>
        <p className="stat-tile__label">{label}</p>
        <p className="stat-tile__value">{value}</p>
        {hint && <p className="muted small" style={{ margin: 0 }}>{hint}</p>}
      </span>
    </>
  );
  return to ? <Link to={to} className={`stat-tile tone-${tone}`}>{body}</Link> : <div className={`stat-tile tone-${tone}`}>{body}</div>;
}
