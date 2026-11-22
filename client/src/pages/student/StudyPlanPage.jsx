import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Score from '../../components/ui/Score.jsx';
import StatTile from '../../components/ui/StatTile.jsx';
import ProgressBar from '../../components/ui/ProgressBar.jsx';
import Icon from '../../components/ui/Icon.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import { useApi } from '../../hooks/useApi.js';
import { apiRequest } from '../../api/client.js';

const KINDS = { study: 'Study', revision: 'Revision', practice: 'Practice', exam_prep: 'Exam prep' };

function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dayLabel = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function StudyPlanPage() {
  const { data, error, loading } = useApi('/study-plan/me');
  const [weekFrom, setWeekFrom] = useState(null); // null = this week (the server decides)
  const tasks = useApi(`/study-tasks${weekFrom ? `?from=${weekFrom}&to=${addDays(weekFrom, 6)}` : ''}`);
  const [ai, setAi] = useState({ loading: false, answer: '', error: '' });
  const [form, setForm] = useState({ title: '', day: '', minutes: 30, kind: 'study' });
  const [msg, setMsg] = useState({ tone: '', text: '' });
  const [busy, setBusy] = useState(false);
  const subjects = data?.subjects || [];
  const t = tasks.data;
  const days = t ? Array.from({ length: 7 }, (_, i) => addDays(t.from, i)) : [];

  async function run(fn, okText) {
    setBusy(true);
    setMsg({ tone: '', text: '' });
    try {
      const result = await fn();
      if (okText) setMsg({ tone: 'success', text: typeof okText === 'function' ? okText(result) : okText });
      tasks.reload();
    } catch (err) {
      setMsg({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const addTask = (e) => {
    e.preventDefault();
    if (form.title.trim().length < 2) return setMsg({ tone: 'error', text: 'Write what you will study (at least 2 characters).' });
    return run(() => apiRequest('/study-tasks', { method: 'POST', body: { ...form, title: form.title.trim(), day: form.day || t.today, minutes: Number(form.minutes) } }), 'Task added.')
      .then(() => setForm((f) => ({ ...f, title: '' })));
  };
  const toggle = (task) => run(() => apiRequest(`/study-tasks/${task.id}`, { method: 'PATCH', body: { done: !task.done } }));
  const remove = (task) => run(() => apiRequest(`/study-tasks/${task.id}`, { method: 'DELETE' }));
  const generate = () => run(() => apiRequest('/study-tasks/generate', { method: 'POST', body: {} }),
    (r) => (r.created ? `Added ${r.created} tasks for the next 7 days from your weakest topics.` : 'Your next 7 days already have tasks, so nothing was added.'));

  async function personalise() {
    setAi({ loading: true, answer: '', error: '' });
    try {
      const result = await apiRequest('/study-plan/me/personalise', { method: 'POST', body: {} });
      setAi({ loading: false, answer: result.answer, error: '' });
    } catch (err) {
      setAi({ loading: false, answer: '', error: err.message });
    }
  }

  const p = t?.progress;
  return (
    <>
      <PageHeader eyebrow="Study planner" title="My study plan" description="Daily goals, revision for your weakest topics, and progress you can see."
        actions={<Button onClick={generate} disabled={busy || !t}><Icon name="sparkles" /> Plan my next 7 days</Button>} />

      {p && (
        <div className="stats">
          <StatTile icon="target" tone="mint" label="Today" value={`${p.todayMinutesDone} / ${p.dailyGoalMinutes} min`} hint={`${p.todayDone} of ${p.todayTotal} tasks done`} />
          <StatTile icon="check" tone="sky" label="This week" value={`${p.weekPercent}%`} hint={`${p.weekDone} of ${p.weekTotal} tasks · ${p.minutesDone} min`} />
          <StatTile icon="flame" tone="peach" label="Study streak" value={`${p.streakDays} day${p.streakDays === 1 ? '' : 's'}`} />
        </div>
      )}
      {msg.text && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <Card title="This week" icon="calendar" action={t && (
        <div className="actions" style={{ margin: 0 }}>
          <button type="button" className="btn btn--secondary btn--small" onClick={() => setWeekFrom(addDays(t.from, -7))}>Previous week</button>
          <button type="button" className="btn btn--secondary btn--small" onClick={() => setWeekFrom(null)}>This week</button>
          <button type="button" className="btn btn--secondary btn--small" onClick={() => setWeekFrom(addDays(t.from, 7))}>Next week</button>
        </div>
      )}>
        {tasks.loading && !t && <p role="status">Loading…</p>}
        {tasks.error && <Alert tone="error">{tasks.error}</Alert>}
        {p && <div style={{ marginBottom: '1rem' }}><ProgressBar value={p.weekPercent} label="Tasks completed this week" /></div>}
        {t && (
          <div className="week">
            {days.map((day) => {
              const list = t.tasks.filter((x) => x.day === day);
              return (
                <section key={day} className={`day-col ${day === t.today ? 'day-col--today' : ''}`} aria-label={dayLabel(day)}>
                  <div className="day-col__head"><span>{dayLabel(day)}</span>{day === t.today && <span className="chip tone-lav">Today</span>}</div>
                  {list.length === 0 && <p className="muted small" style={{ margin: 0 }}>Free day</p>}
                  {list.map((task) => (
                    <div key={task.id} className={`task ${task.done ? 'task--done' : ''}`}>
                      <input type="checkbox" checked={task.done} onChange={() => toggle(task)} disabled={busy} aria-label={`Mark "${task.title}" as ${task.done ? 'not done' : 'done'}`} />
                      <span className="task__title">{task.title}<br /><span className="muted">{KINDS[task.kind]} · {task.minutes} min</span></span>
                      <button type="button" className="task__remove" onClick={() => remove(task)} disabled={busy} aria-label={`Remove "${task.title}"`}>×</button>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        )}
        {t && (
          <form onSubmit={addTask} className="filters" style={{ marginTop: '1rem', marginBottom: 0 }} noValidate>
            <div className="field" style={{ flex: '2 1 240px' }}>
              <label htmlFor="task-title">Add a task</label>
              <input id="task-title" type="text" value={form.title} maxLength={140} placeholder="e.g. Revise integrals – 10 questions" onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="task-day">Day</label>
              <input id="task-day" type="date" value={form.day || t.today} onChange={(e) => setForm({ ...form, day: e.target.value })} />
            </div>
            <div className="field" style={{ minWidth: 110 }}>
              <label htmlFor="task-min">Minutes</label>
              <input id="task-min" type="number" min={5} max={600} step={5} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="task-kind">Type</label>
              <select id="task-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <Button type="submit" disabled={busy}><Icon name="plus" /> Add</Button>
          </form>
        )}
      </Card>

      <h2 style={{ marginTop: '2rem' }}>Revision recommendations</h2>
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && subjects.length === 0 && <EmptyState message="No marks yet, so there is no plan yet." hint="Your plan appears after your first assessment." />}
      {subjects.length > 0 && (
        <>
          <ScoreLegend />
          <div className="grid">
            {subjects.map((s) => (
              <Card key={s.subjectId} title={s.subjectName} icon="book">
                <p className="muted small">Subject average: <Score value={s.average} /></p>
                {s.topics.map((topic) => (
                  <div key={topic.topicId} className="plan-topic">
                    <h3 className="plan-topic__title">{topic.name} <Score value={topic.percentage} /></h3>
                    <p className="small">{topic.focus}</p>
                    <ol className="plan-topic__list">
                      {topic.suggestions.map((tip) => <li key={tip}>{tip}</li>)}
                    </ol>
                  </div>
                ))}
              </Card>
            ))}
          </div>
          {data.aiAvailable ? (
            <Card title="Personalise with AI" icon="sparkles" className="card--wide">
              <p className="muted small">Sends only your subject and topic names (never your marks or name) to the AI. AI can be wrong; check with your teacher.</p>
              <Button onClick={personalise} disabled={ai.loading}>{ai.loading ? 'Personalising…' : 'Personalise with AI'}</Button>
              {ai.error && <Alert tone="error">{ai.error}</Alert>}
              {ai.answer && <div className="ai-answer preserve-lines" aria-live="polite">{ai.answer}</div>}
            </Card>
          ) : (
            <p className="muted small">This plan is built from the course topics, with no AI needed.</p>
          )}
        </>
      )}
    </>
  );
}
