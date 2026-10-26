import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';

// Layout only. Each section shows its real "no data" state until Milestones 4–6 fill it.
export default function StudentDashboard() {
  return (
    <>
      <PageHeader title="My dashboard" description="Your marks, topics to practise and upcoming work." />
      <div className="grid">
        <Card title="Overall summary">
          <EmptyState message="No assessment data available yet." />
        </Card>
        <Card title="Upcoming deadlines">
          <EmptyState message="No upcoming assignments." />
        </Card>
        <Card title="Subject performance">
          <EmptyState message="No assessment data available yet." hint="Charts appear after your teacher records marks." />
        </Card>
        <Card title="Topics to practise">
          <EmptyState message="Not enough topic data yet." hint="Topics are grouped as Strong, Needs improvement or Needs additional support." />
        </Card>
      </div>
    </>
  );
}
