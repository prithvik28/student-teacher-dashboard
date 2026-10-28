import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Alert from '../../components/ui/Alert.jsx';
import CategoryBadge from '../../components/ui/CategoryBadge.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { formatPct, formatDateTime, relativeDue } from '../../utils/format.js';

export default function StudentDashboard() {
  const { user } = useAuth();
  const classes = useApi('/me/classes');
  const analytics = useApi('/analytics/me');
  const assignments = useApi('/assignments/mine');
  const pending = (assignments.data?.assignments || []).filter((a) => a.status === 'pending').slice(0, 5);
  const missed = (assignments.data?.assignments || []).filter((a) => a.status === 'missed').length;

  const subjects = analytics.data?.subjects || [];
  const practise = subjects.flatMap((s) =>
    s.topics.filter((t) => t.category === 'needs_support' || t.category === 'needs_improvement').map((t) => ({ ...t, subjectName: s.subjectName })),
  ).sort((a, b) => a.percentage - b.percentage);

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} description="Your classes, marks, topics to practise and upcoming work." />
      <div className="grid">
        <Card title="My classes">
          {classes.loading && <p role="status">Loading…</p>}
          {classes.error && <Alert tone="error">{classes.error}</Alert>}
          {classes.data && classes.data.classes.length === 0 && <EmptyState message="You are not enrolled in any class yet." />}
          {classes.data?.classes.length > 0 && (
            <ul className="plain-list">
              {classes.data.classes.map((c) => (
                <li key={c.id}>{c.name} <span className="muted">· {c.academicYear}</span></li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Overall summary">
          {analytics.loading && <p role="status">Loading…</p>}
          {analytics.error && <Alert tone="error">{analytics.error}</Alert>}
          {analytics.data && subjects.length === 0 && <EmptyState message="No assessment data available yet." />}
          {subjects.length > 0 && (
            <>
              <ul className="plain-list">
                {subjects.map((s) => (
                  <li key={s.subjectId}>
                    {s.subjectName}: <strong>{formatPct(s.overall.percentage)}</strong>
                    <span className="muted"> · {s.overall.assessmentCount} assessment{s.overall.assessmentCount === 1 ? '' : 's'}</span>
                  </li>
                ))}
              </ul>
              <p><Link to="/student/marks">See all marks</Link></p>
            </>
          )}
        </Card>

        <Card title="Upcoming deadlines">
          {assignments.error && <Alert tone="error">{assignments.error}</Alert>}
          {assignments.data && pending.length === 0 && <EmptyState message="No upcoming assignments." />}
          {pending.length > 0 && (
            <ul className="plain-list">
              {pending.map((a) => (
                <li key={a.id}>
                  <Link to={`/student/assignments/${a.id}`}>{a.title}</Link> · {a.subjectName}
                  <span className="muted"> · due {formatDateTime(a.dueAt)} ({relativeDue(a.dueAt)})</span>
                </li>
              ))}
            </ul>
          )}
          {missed > 0 && <p className="muted small">{missed} past assignment{missed === 1 ? '' : 's'} not submitted.</p>}
          {assignments.data && <p><Link to="/student/assignments">All assignments</Link></p>}
        </Card>

        <Card title="Topics to practise">
          {analytics.data && practise.length === 0 && (
            <EmptyState message="Nothing flagged right now." hint="Topics are labelled only after two or more assessments." />
          )}
          {practise.length > 0 && (
            <ul className="plain-list">
              {practise.map((t) => (
                <li key={`${t.subjectName}-${t.topicId}`}>
                  {t.subjectName}: {t.name} ({formatPct(t.percentage)}) <CategoryBadge category={t.category} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
