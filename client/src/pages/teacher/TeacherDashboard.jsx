import { Link } from 'react-router';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Alert from '../../components/ui/Alert.jsx';
import CategoryBadge from '../../components/ui/CategoryBadge.jsx';
import Score from '../../components/ui/Score.jsx';
import RiskBadges from '../../components/ui/RiskBadges.jsx';
import StatTile from '../../components/ui/StatTile.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { formatDate, formatDateTime, relativeDue } from '../../utils/format.js';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const classes = useApi('/me/classes'); // only the classes this teacher is assigned to
  const recent = useApi('/assessments?limit=5');
  const overview = useApi('/analytics/teacher-overview');
  const assignments = useApi('/assignments');
  const atRisk = useApi('/analytics/at-risk');
  const notes = useApi('/notifications?limit=5');
  const list = assignments.data?.assignments || [];
  const open = list.filter((a) => a.status === 'published').sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
  const toEvaluate = list.reduce((s, a) => s + Math.max(0, (a.submitted || 0) - (a.evaluated || 0)), 0);
  const dueThisWeek = open.filter((a) => new Date(a.dueAt) - Date.now() < 7 * 86400000).length;

  const teaching = classes.data?.teaching || [];
  const totalStudents = new Map(teaching.map((t) => [t.classId, t.studentCount]));
  const studentSum = [...totalStudents.values()].reduce((a, b) => a + b, 0);

  return (
    <>
      <section className="hero" aria-label="Welcome">
        <div>
          <h1>Hello, {user.name.split(' ')[0]}</h1>
          <p>Your classes at a glance: work to evaluate, upcoming deadlines and students who may benefit from support.</p>
        </div>
        <div className="hero__actions">
          <Link to="/teacher/marks" className="btn btn--primary"><Icon name="edit" /> Enter marks</Link>
          <Link to="/teacher/assignments" className="btn btn--secondary"><Icon name="plus" /> New assignment</Link>
          <Link to="/teacher/announcements" className="btn btn--secondary"><Icon name="megaphone" /> Announce</Link>
        </div>
      </section>

      <div className="stats">
        <StatTile icon="users" tone="lav" label="Students" value={classes.data ? studentSum : '…'} hint={classes.data ? `${classes.data.totalClasses} ${classes.data.totalClasses === 1 ? 'class' : 'classes'} · ${teaching.length} subject groups` : undefined} />
        <StatTile icon="clipboard" tone="sky" label="Submissions to evaluate" value={assignments.data ? toEvaluate : '…'} to="/teacher/assignments" />
        <StatTile icon="clock" tone="peach" label="Deadlines this week" value={assignments.data ? dueThisWeek : '…'} to="/teacher/assignments" />
        <StatTile icon="lifebuoy" tone="rose" label="Students needing attention" value={atRisk.data ? atRisk.data.students.length : '…'} to="/teacher/at-risk" />
      </div>

      <div className="grid grid--2">
        <Card title="Students needing attention" icon="alert" tone="peach">
          {atRisk.loading && <p role="status">Loading…</p>}
          {atRisk.error && <Alert tone="error">{atRisk.error}</Alert>}
          {atRisk.data && atRisk.data.students.length === 0 && <EmptyState message="No students at risk right now." hint="Checks marks, trend, attendance and missed work." />}
          {atRisk.data?.students.length > 0 && (
            <ul className="plain-list risk-list">
              {atRisk.data.students.slice(0, 5).map((s) => (
                <li key={`${s.studentId}-${s.subjectId}`}>
                  <Link to={`/teacher/students/${s.studentId}`}>{s.name}</Link> <span className="muted small">· {s.className} · {s.subjectName}</span>
                  <RiskBadges reasons={s.reasons} />
                </li>
              ))}
            </ul>
          )}
          <p className="small"><Link to="/teacher/at-risk">See all at-risk students</Link> · <Link to="/teacher/remedial">Remedial learning</Link></p>
        </Card>

        <Card title="Open assignments" icon="clipboard" tone="sky">
          {assignments.error && <Alert tone="error">{assignments.error}</Alert>}
          {assignments.data && open.length === 0 && <EmptyState message="No open assignments." />}
          {open.length > 0 && (
            <ul className="item-list">
              {open.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <span className={`item-list__icon chip ${a.kind === 'remedial' ? 'tone-peach' : 'tone-sky'}`}><Icon name={a.kind === 'remedial' ? 'lifebuoy' : 'clipboard'} /></span>
                  <span className="item-list__body">
                    <p className="item-list__title">{a.title}</p>
                    <p className="item-list__meta">{a.className} · {a.subjectName} · due {formatDateTime(a.dueAt)} ({relativeDue(a.dueAt)})</p>
                    <p className="item-list__meta">{a.submitted}/{a.studentCount} submitted{a.late ? `, ${a.late} late` : ''} · {a.evaluated || 0} evaluated</p>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="small"><Link to="/teacher/assignments">Manage assignments</Link></p>
        </Card>

        <Card title="Topics needing attention" icon="target">
          {overview.error && <Alert tone="error">{overview.error}</Alert>}
          {overview.data && overview.data.topicsNeedingAttention.length === 0 && <EmptyState message="No class topics below 60% right now." />}
          {overview.data?.topicsNeedingAttention.length > 0 && (
            <ul className="plain-list">
              {overview.data.topicsNeedingAttention.slice(0, 6).map((t) => (
                <li key={`${t.classId}-${t.subjectId}-${t.topic}`} className="topic-line">
                  <span><strong>{t.topic}</strong> <span className="muted small">· {t.className} ({t.subjectName})</span></span>
                  <span className="topic-line__badges"><Score value={t.percentage} /> <CategoryBadge category={t.category} /></span>
                </li>
              ))}
            </ul>
          )}
          <p className="small"><Link to="/teacher/analytics">Open class analytics</Link></p>
        </Card>

        <Card title="Recent assessments" icon="chart" tone="lav">
          {recent.error && <Alert tone="error">{recent.error}</Alert>}
          {recent.data && recent.data.assessments.length === 0 && <EmptyState message="No assessments recorded yet." />}
          {recent.data?.assessments.length > 0 && (
            <ul className="plain-list">
              {recent.data.assessments.map((a) => (
                <li key={a.id}>
                  <strong>{a.title}</strong> · {a.className} · {a.subjectName}
                  <span className="muted small"> · {formatDate(a.date)} · avg </span><Score value={a.classAverage} /><span className="muted small"> · {a.resultsEntered}/{a.studentCount} entered</span>
                </li>
              ))}
            </ul>
          )}
          <p className="small"><Link to="/teacher/marks">Enter marks</Link></p>
        </Card>

        <Card title="My classes" icon="users">
          {classes.loading && <p role="status">Loading…</p>}
          {classes.error && <Alert tone="error">{classes.error}</Alert>}
          {classes.data && teaching.length === 0 && <EmptyState message="No classes assigned to you yet." />}
          {teaching.length > 0 && (
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <caption className="visually-hidden">Classes and subjects you teach</caption>
                <thead><tr><th scope="col">Class</th><th scope="col">Subject</th><th scope="col">Students</th></tr></thead>
                <tbody>
                  {teaching.map((t) => (
                    <tr key={`${t.classId}-${t.subjectId}`}>
                      <td>{t.className}</td>
                      <td>{t.subjectName} <span className="muted">({t.subjectCode})</span></td>
                      <td>{t.studentCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Recent activity" icon="bell" tone="mint">
          {notes.error && <Alert tone="error">{notes.error}</Alert>}
          {notes.data && notes.data.items.length === 0 && <EmptyState message="No recent activity." hint="New submissions from students appear here." />}
          {notes.data?.items.length > 0 && (
            <ul className="plain-list">
              {notes.data.items.map((n) => (
                <li key={n.id} className="small"><strong>{n.title}</strong><br /><span className="muted">{n.body} · {formatDateTime(n.createdAt)}</span></li>
              ))}
            </ul>
          )}
          <p className="small"><Link to="/teacher/notifications">All notifications</Link></p>
        </Card>

        <Card title="Students who may benefit from support" icon="lifebuoy" className="card--wide">
          {overview.data && overview.data.studentsMayBenefit.length === 0 && (
            <EmptyState message="No students flagged right now." hint="Based on recorded marks, never on a single score alone." />
          )}
          {overview.data?.studentsMayBenefit.length > 0 && (
            <ul className="plain-list">
              {overview.data.studentsMayBenefit.slice(0, 8).map((s) => (
                <li key={`${s.studentId}-${s.subjectId}`}>
                  <Link to={`/teacher/students/${s.studentId}`}>{s.name}</Link> · {s.subjectName}, {s.className}
                  <span className="muted"> · overall </span><Score value={s.overall} /><span className="muted small">{s.supportTopics.length ? ` · ${s.supportTopics.join(', ')}` : ''}</span>
                </li>
              ))}
            </ul>
          )}
          {overview.data?.studentsMayBenefit.length > 8 && <p className="small muted">And {overview.data.studentsMayBenefit.length - 8} more.</p>}
          <p className="small"><Link to="/teacher/remedial">Assign remedial practice</Link></p>
        </Card>
      </div>
    </>
  );
}
