import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../auth/AuthContext.jsx';

export default function StudentDashboard() {
  const { user } = useAuth();
  const classes = useApi('/me/classes'); // real data from the server

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} description="Your classes, marks, topics to practise and upcoming work." />
      <div className="grid">
        <Card title="My classes">
          {classes.loading && <p role="status">Loading…</p>}
          {classes.error && <Alert tone="error">{classes.error}</Alert>}
          {classes.data && classes.data.classes.length === 0 && <EmptyState message="You are not enrolled in any class yet." />}
          {classes.data && classes.data.classes.length > 0 && (
            <ul className="plain-list">
              {classes.data.classes.map((c) => (
                <li key={c.id}>{c.name} <span className="muted">· {c.academicYear}</span></li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Overall summary">
          <EmptyState message="No assessment data available yet." />
        </Card>
        <Card title="Upcoming deadlines">
          <EmptyState message="No upcoming assignments." />
        </Card>
        <Card title="Topics to practise">
          <EmptyState message="Not enough topic data yet." hint="Topics are grouped as Strong, Needs improvement or Needs additional support." />
        </Card>
      </div>
    </>
  );
}
