import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import AssignmentStatusBadge from '../../components/ui/AssignmentStatusBadge.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime, relativeDue } from '../../utils/format.js';

export default function StudentAssignmentsPage() {
  const { data, error, loading } = useApi('/assignments/mine');
  const all = data?.assignments || [];
  const todo = all.filter((a) => a.status === 'pending');
  const done = all.filter((a) => a.status !== 'pending');

  const table = (rows) => (
    <table className="table">
      <thead><tr><th scope="col">Assignment</th><th scope="col">Subject</th><th scope="col">Due</th><th scope="col">Status</th></tr></thead>
      <tbody>
        {rows.map((a) => (
          <tr key={a.id}>
            <td><Link to={`/student/assignments/${a.id}`}>{a.title}</Link></td>
            <td>{a.subjectName}</td>
            <td>{formatDateTime(a.dueAt)} <span className="muted small">({relativeDue(a.dueAt)})</span></td>
            <td><AssignmentStatusBadge status={a.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <>
      <PageHeader title="Assignments" description="Instructions, deadlines and your submission status." />
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && (
        <>
          <Card title="To do">{todo.length ? table(todo) : <EmptyState message="No upcoming assignments." />}</Card>
          <Card title="Submitted and past">{done.length ? table([...done].reverse()) : <EmptyState message="Nothing here yet." />}</Card>
        </>
      )}
    </>
  );
}
