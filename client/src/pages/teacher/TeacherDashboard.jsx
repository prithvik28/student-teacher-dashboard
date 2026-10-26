import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';

export default function TeacherDashboard() {
  return (
    <>
      <PageHeader title="Teacher dashboard" description="Your classes, recent assessments and students who may benefit from support." />
      <div className="grid">
        <Card title="My classes">
          <EmptyState message="No classes assigned to you yet." />
        </Card>
        <Card title="Recent assessments">
          <EmptyState message="No assessments recorded yet." />
        </Card>
        <Card title="Topics needing attention">
          <EmptyState message="Not enough topic data yet." />
        </Card>
        <Card title="Students who may benefit from support">
          <EmptyState message="Not enough assessment data yet." hint="Based on recorded marks, never on a single score alone." />
        </Card>
      </div>
    </>
  );
}
