import { useState } from 'react';
import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Score from '../../components/ui/Score.jsx';
import Icon from '../../components/ui/Icon.jsx';
import StatTile from '../../components/ui/StatTile.jsx';
import AssignmentStatusBadge from '../../components/ui/AssignmentStatusBadge.jsx';
import ClassSubjectPicker from '../../components/ClassSubjectPicker.jsx';
import { useApi } from '../../hooks/useApi.js';
import { apiRequest } from '../../api/client.js';
import { formatDateTime, toLocalInput } from '../../utils/format.js';

// One weak-topic group: review the suggested work, choose students, edit, approve.
function TopicGroup({ group, pair, onAssigned }) {
  const eligible = group.students.filter((s) => !s.alreadyAssigned);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(() => new Set(eligible.map((s) => s.id)));
  const [form, setForm] = useState({ title: group.recommendation.title, instructions: group.recommendation.instructions, dueAt: toLocalInput(Date.now() + 7 * 86400000) });
  const [msg, setMsg] = useState({ tone: '', text: '' });
  const [saving, setSaving] = useState(false);

  const toggle = (id) => setChosen((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  async function approve(e) {
    e.preventDefault();
    if (!chosen.size) return setMsg({ tone: 'error', text: 'Choose at least one student.' });
    setSaving(true);
    setMsg({ tone: '', text: '' });
    try {
      const r = await apiRequest('/remedial/assign', { method: 'POST', body: {
        classId: pair.classId, subjectId: pair.subjectId, topicId: group.topicId, studentIds: [...chosen],
        title: form.title.trim(), instructions: form.instructions.trim(), dueAt: new Date(form.dueAt).toISOString(),
      } });
      setMsg({ tone: 'success', text: `Assigned to ${r.assigned} student${r.assigned === 1 ? '' : 's'}${r.skipped ? ` (${r.skipped} already had this work)` : ''}. They have been notified.` });
      setOpen(false);
      onAssigned();
    } catch (err) {
      setMsg({ tone: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title={group.topicName} icon="lifebuoy" tone="peach"
      action={<span className="chip tone-rose">{group.students.length} student{group.students.length === 1 ? '' : 's'} below 40%</span>}>
      <div className="table-scroll" tabIndex={0}>
        <table className="table">
          <thead><tr><th scope="col">Assign</th><th scope="col">Student</th><th scope="col">Topic level</th><th scope="col">Note</th></tr></thead>
          <tbody>
            {group.students.map((s) => (
              <tr key={s.id}>
                <td><input type="checkbox" aria-label={`Assign to ${s.name}`} checked={chosen.has(s.id)} disabled={s.alreadyAssigned} onChange={() => toggle(s.id)} /></td>
                <td><Link to={`/teacher/students/${s.id}`}>{s.name}</Link> <span className="muted small">· {s.rollNumber}</span></td>
                <td><Score value={s.percentage} /> <span className="muted small">({s.assessmentCount} assessments)</span></td>
                <td className="small">{s.alreadyAssigned ? 'Already has open remedial work' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!open && eligible.length > 0 && (
        <div className="actions"><Button onClick={() => setOpen(true)}><Icon name="edit" /> Review suggested practice</Button></div>
      )}
      {open && (
        <form onSubmit={approve} noValidate style={{ marginTop: '1rem' }}>
          <div className="field">
            <label htmlFor={`t-${group.topicId}`}>Title</label>
            <input id={`t-${group.topicId}`} type="text" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor={`i-${group.topicId}`}>Instructions (edit as you like)</label>
            <textarea id={`i-${group.topicId}`} rows={8} maxLength={5000} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </div>
          <div className="field" style={{ maxWidth: 280 }}>
            <label htmlFor={`d-${group.topicId}`}>Due</label>
            <input id={`d-${group.topicId}`} type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} />
          </div>
          <div className="actions">
            <Button type="submit" variant="success" disabled={saving}><Icon name="check" /> {saving ? 'Assigning…' : `Approve and assign to ${chosen.size}`}</Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}
      {msg.text && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </Card>
  );
}

export default function TeacherRemedialPage() {
  const [pair, setPair] = useState(null);
  const q = pair ? `classId=${pair.classId}&subjectId=${pair.subjectId}` : null;
  const overview = useApi(q ? `/remedial/overview?${q}` : null);
  const progress = useApi(q ? `/remedial/progress?${q}` : null);
  const groups = overview.data?.groups || [];
  const items = progress.data?.items || [];
  const flagged = new Set(groups.flatMap((g) => g.students.map((s) => s.id))).size;
  const reloadAll = () => { overview.reload(); progress.reload(); };

  return (
    <>
      <PageHeader eyebrow="Remedial learning" title="Remedial learning"
        description="Topics where students scored below 40%, grouped so you can give the right practice to the right students. You review and approve everything before students see it." />
      <div className="filters"><ClassSubjectPicker value={pair} onChange={setPair} autoSelectFirst /></div>
      {!pair && <EmptyState message="Choose a class and subject to see weak topics." />}
      {pair && (
        <>
          <div className="stats">
            <StatTile icon="target" tone="peach" label="Weak topics" value={overview.data ? groups.length : '…'} />
            <StatTile icon="users" tone="lav" label="Students needing support" value={overview.data ? flagged : '…'} />
            <StatTile icon="clipboard" tone="sky" label="Remedial assignments" value={progress.data ? items.length : '…'} />
            <StatTile icon="check" tone="mint" label="Completed" value={progress.data ? `${items.reduce((s, i) => s + i.completed, 0)} / ${items.reduce((s, i) => s + i.assigned, 0)}` : '…'} />
          </div>
          {overview.error && <Alert tone="error">{overview.error}</Alert>}
          {overview.loading && !overview.data && <p role="status">Loading…</p>}
          {overview.data && groups.length === 0 && <EmptyState message="No topics below 40% in this class." hint="A topic is only checked after two or more assessments." />}
          <div className="stack">
            {groups.map((g) => <TopicGroup key={`${g.topicId}-${g.students.filter((s) => !s.alreadyAssigned).length}`} group={g} pair={pair} onAssigned={reloadAll} />)}
          </div>

          <Card title="Progress and improvement" icon="trend" tone="mint" className="card--wide">
            {progress.error && <Alert tone="error">{progress.error}</Alert>}
            {progress.data && items.length === 0 && <EmptyState message="No remedial work assigned yet in this class." />}
            {items.map((a) => (
              <details key={a.id} className="plan-topic">
                <summary>
                  {a.title} <span className="muted small">· {a.topicName} · due {formatDateTime(a.dueAt)} · {a.completed}/{a.assigned} done</span>
                  {a.averageChange !== null && <span className={`chip ${a.averageChange >= 0 ? 'tone-mint' : 'tone-rose'}`} style={{ marginLeft: 6 }}>{a.averageChange >= 0 ? '+' : ''}{a.averageChange} pts avg</span>}
                </summary>
                <div className="table-scroll" tabIndex={0}>
                  <table className="table">
                    <thead><tr><th scope="col">Student</th><th scope="col">Status</th><th scope="col">Before</th><th scope="col">Now</th><th scope="col">Change</th></tr></thead>
                    <tbody>
                      {a.students.map((s) => (
                        <tr key={s.id}>
                          <td>{s.name} <span className="muted small">· {s.rollNumber}</span></td>
                          <td><AssignmentStatusBadge status={s.status} /></td>
                          <td><Score value={s.before} /></td>
                          <td><Score value={s.now} /></td>
                          <td>{s.change === null ? '—' : `${s.change > 0 ? '+' : ''}${s.change}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="muted small">"Now" updates as you enter new marks for this topic, so you can see whether the practice helped.</p>
              </details>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
