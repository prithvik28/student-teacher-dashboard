import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Score from '../../components/ui/Score.jsx';
import Icon from '../../components/ui/Icon.jsx';
import AssignmentStatusBadge from '../../components/ui/AssignmentStatusBadge.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime } from '../../utils/format.js';

// A private, encouraging page: topics below 40% with clear next steps, extra practice from teachers,
// and how much each topic has improved since that practice was given.
export default function RemedialPage() {
  const { data, error, loading } = useApi('/remedial/me');
  return (
    <>
      <PageHeader eyebrow="Remedial learning" title="Extra practice, made for you"
        description="Every learner has topics that need a bit more time. Here are yours, with simple next steps. Only you and your teachers can see this." />
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && (
        <>
          <Card title="Practice from your teachers" icon="lifebuoy" tone="peach">
            {data.assignments.length === 0 && <EmptyState message="No remedial practice assigned right now." hint="If your teacher shares extra practice, it will appear here and in Assignments." />}
            {data.assignments.length > 0 && (
              <div className="table-scroll" tabIndex={0}>
                <table className="table">
                  <thead><tr><th scope="col">Practice</th><th scope="col">Topic</th><th scope="col">Due</th><th scope="col">Status</th><th scope="col">Before</th><th scope="col">Now</th></tr></thead>
                  <tbody>
                    {data.assignments.map((a) => (
                      <tr key={a.id}>
                        <td><Link to={`/student/assignments/${a.id}`}>{a.title}</Link><br /><span className="muted small">{a.subjectName}</span></td>
                        <td>{a.topicName}</td>
                        <td className="small">{formatDateTime(a.dueAt)}</td>
                        <td><AssignmentStatusBadge status={a.status} /></td>
                        <td><Score value={a.before} /></td>
                        <td><Score value={a.now} />{a.change > 0 && <span className="chip tone-mint" style={{ marginLeft: 6 }}>+{a.change}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <h2 style={{ marginTop: '2rem' }}>Topics to strengthen</h2>
          <ScoreLegend />
          {data.weakTopics.length === 0 && (
            <EmptyState message="No topics below 40% right now. Great work!" hint="Keep revising regularly to stay on track." />
          )}
          <div className="grid">
            {data.weakTopics.map((t) => (
              <Card key={`${t.subjectId}-${t.topicId}`} title={t.name} icon="target">
                <p className="small" style={{ marginTop: 0 }}>{t.subjectName} · current level <Score value={t.percentage} /></p>
                <p className="small"><strong>Next steps</strong> (about 20–30 minutes a day this week):</p>
                <ol className="plan-topic__list small">{t.suggestions.map((s) => <li key={s}>{s}</li>)}</ol>
                <div className="actions">
                  <Link to="/student/study-plan" className="btn btn--secondary btn--small"><Icon name="calendar" /> Add to my planner</Link>
                  <Link to="/student/assistant" className="btn btn--secondary btn--small"><Icon name="sparkles" /> Ask the AI tutor</Link>
                </div>
              </Card>
            ))}
          </div>

          {data.improveTopics.length > 0 && (
            <Card title="Almost there (40–59%)" icon="trend" tone="sky" className="card--wide">
              <ul className="plain-list">
                {data.improveTopics.map((t) => <li key={`${t.subjectName}-${t.name}`}>{t.name} <span className="muted small">· {t.subjectName}</span> <Score value={t.percentage} /></li>)}
              </ul>
            </Card>
          )}
        </>
      )}
    </>
  );
}
