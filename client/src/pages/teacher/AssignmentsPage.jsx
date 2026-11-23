import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import AssignmentStatusBadge from '../../components/ui/AssignmentStatusBadge.jsx';
import ClassSubjectPicker from '../../components/ClassSubjectPicker.jsx';
import AssignmentForm from '../../components/assignments/AssignmentForm.jsx';
import AssignmentDetail from '../../components/assignments/AssignmentDetail.jsx';
import { apiRequest } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime } from '../../utils/format.js';

export default function TeacherAssignmentsPage() {
  const [pair, setPair] = useState(null);
  const [view, setView] = useState({ name: 'list' });
  const list = useApi(pair ? `/assignments?classId=${pair.classId}&subjectId=${pair.subjectId}` : null);

  return (
    <>
      <PageHeader title="Assignments" description="Create, publish and close assignments, and see who has submitted." />
      <Card>
        <ClassSubjectPicker value={pair} onChange={(p) => { setPair(p); setView({ name: 'list' }); }} autoSelectFirst />
      </Card>

      {pair && view.name === 'list' && (
        <Card title={`Assignments · ${pair.className} · ${pair.subjectName}`}>
          <div className="actions"><Button onClick={() => setView({ name: 'new' })}>+ New assignment</Button></div>
          {list.loading && <p role="status">Loading…</p>}
          {list.error && <Alert tone="error">{list.error}</Alert>}
          {list.data && list.data.assignments.length === 0 && <EmptyState message="No assignments yet." />}
          {list.data?.assignments.length > 0 && (
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <thead><tr><th scope="col">Title</th><th scope="col">Status</th><th scope="col">Due</th><th scope="col">Submitted</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
                <tbody>
                  {list.data.assignments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.title}</td>
                      <td><AssignmentStatusBadge status={a.status} /></td>
                      <td>{formatDateTime(a.dueAt)}</td>
                      <td>{a.status === 'draft' ? '—' : `${a.submitted} / ${a.studentCount}${a.late ? ` (${a.late} late)` : ''}`}</td>
                      <td><Button variant="secondary" onClick={() => setView({ name: 'detail', id: a.id })}>Open</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {pair && view.name === 'new' && (
        <Card title={`New assignment · ${pair.className} · ${pair.subjectName}`}>
          <AssignmentForm
            allowPublish
            submitLabel="Create assignment"
            onCancel={() => setView({ name: 'list' })}
            onSubmit={async (values) => {
              const data = await apiRequest('/assignments', { method: 'POST', body: { classId: pair.classId, subjectId: pair.subjectId, ...values } });
              list.reload();
              setView({ name: 'detail', id: data.assignment._id });
            }}
          />
        </Card>
      )}

      {pair && view.name === 'detail' && (
        <Card>
          <AssignmentDetail id={view.id} onChanged={list.reload} onBack={() => setView({ name: 'list' })} />
        </Card>
      )}
    </>
  );
}
