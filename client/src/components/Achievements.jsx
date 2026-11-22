import Icon from './ui/Icon.jsx';
import { SCORE_BANDS } from '../utils/scoreBand.js';

// Badges worked out from the student's REAL data (nothing is stored or faked).
// Locked badges are shown faded so students can see what to aim for next.
export function computeAchievements({ subjects = [], assignments = [], progress, attendance }) {
  const onTime = assignments.filter((a) => a.status === 'submitted').length;
  const streak = progress?.streakDays || 0;
  return [
    { id: 'first-task', label: 'First study task done', icon: 'check', tone: 'tone-mint', earned: (progress?.weekDone || 0) > 0 || streak > 0 },
    { id: 'streak-3', label: '3-day study streak', icon: 'flame', tone: 'tone-peach', earned: streak >= 3 },
    { id: 'streak-7', label: '7-day study streak', icon: 'flame', tone: 'tone-peach', earned: streak >= 7 },
    { id: 'on-time', label: '3 assignments on time', icon: 'clipboard', tone: 'tone-lav', earned: onTime >= 3 },
    { id: 'strong', label: 'Strong in a subject', icon: 'trophy', tone: 'tone-sky', earned: subjects.some((s) => (s.overall?.percentage ?? s.average ?? 0) >= SCORE_BANDS.strongMin) },
    { id: 'attendance', label: '90%+ attendance', icon: 'calendar', tone: 'tone-mint', earned: (attendance?.sessions || 0) > 0 && attendance.percentage >= 90 },
  ];
}

export default function Achievements(props) {
  const list = computeAchievements(props);
  const earned = list.filter((a) => a.earned).length;
  return (
    <div style={{ marginTop: '1rem' }}>
      <p className="small" style={{ margin: '0 0 0.5rem' }}><strong>Achievements</strong> <span className="muted">· {earned} of {list.length} earned</span></p>
      <ul className="badges plain-list" style={{ display: 'flex' }}>
        {list.map((a) => (
          <li key={a.id} className={`achv ${a.earned ? '' : 'achv--locked'}`} title={a.earned ? 'Earned' : 'Not earned yet'}>
            <span className={`achv__icon chip ${a.tone}`}><Icon name={a.icon} /></span>
            {a.label}<span className="visually-hidden">{a.earned ? ' (earned)' : ' (not earned yet)'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
