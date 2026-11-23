import { useState } from 'react';
import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import StatTile from '../../components/ui/StatTile.jsx';
import AssignmentStatusBadge from '../../components/ui/AssignmentStatusBadge.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime, relativeDue } from '../../utils/format.js';

const TABS = [
  ['pending', 'Pending', (a) => a.status === 'pending'],
  ['submitted', 'Submitted', (a) => (a.status === 'submitted' || a.status === 'submitted_late') && !a.evaluated],
  ['evaluated', 'Evaluated', (a) => a.evaluated],
  ['missed', 'Missed', (a) => a.status === 'missed'],
  ['all', 'All', () => true],
];

export default function StudentAssignmentsPage() {
  const { data, error, loading } = useApi('/assignments/mine');
  const [tab, setTab] = useState('pending');
  const [subject, setSubject] = useState('');
  const all = data?.assignments || [];
  const subjects = [...new Set(all.map((a) => a.subjectName))].sort();
  const count = (key) => all.filter(TABS.find((t) => t[0] === key)[2]).length;
  const rows = all.filter(TABS.find((t) => t[0] === tab)[2]).filter((a) => !subject || a.subjectName === subject);
  const ordered = tab === 'pending' ? rows : [...rows].reverse();

  return (
    <>
      <PageHeader eyebrow="Assignments" title="My assignments" description="Instructions, deadlines, your submissions and teacher feedback." />
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && (
        <>
          <div className="stats">
            <StatTile icon="clock" tone="peach" label="Pending" value={count('pending')} />
            <StatTile icon="send" tone="sky" label="Submitted" value={count('submitted')} />
            <StatTile icon="check" tone="mint" label="Evaluated" value={count('evaluated')} />
            <StatTile icon="alert" tone="rose" label="Missed" value={count('missed')} />
          </div>
          <div className="filters">
            <div className="role-tabs" role="group" aria-label="Show" style={{ display: 'flex', flexWrap: 'wrap', marginBottom: 0 }}>
              {TABS.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label} ({count(key)})</button>
              ))}
            </div>
            <div className="field">
              <label htmlFor="as-subject">Subject</label>
              <select id="as-subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">All subjects</option>
                {subjects.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <Card>
            {ordered.length === 0 ? (
              <EmptyState message={tab === 'pending' ? 'No upcoming assignments.' : 'Nothing here yet.'} />
            ) : (
              <div className="table-scroll" tabIndex={0}>
                <table className="table">
                  <thead><tr><th scope="col">Assignment</th><th scope="col">Subject</th><th scope="col">Due</th><th scope="col">Status</th><th scope="col">Marks</th></tr></thead>
                  <tbody>
                    {ordered.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <Link to={`/student/assignments/${a.id}`}>{a.title}</Link>
                          {a.kind === 'remedial' && <> <span className="chip tone-peach">Remedial · {a.topicName}</span></>}
                        </td>
                        <td>{a.subjectName}</td>
                        <td>{formatDateTime(a.dueAt)} <span className="muted small">({relativeDue(a.dueAt)})</span></td>
                        <td><AssignmentStatusBadge status={a.status} />{a.evaluated && <> <span className="chip tone-mint">Feedback</span></>}</td>
                        <td>{a.marks !== null && a.marks !== undefined ? `${a.marks}${a.maxMarks ? ` / ${a.maxMarks}` : ''}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}
