import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Alert from '../../components/ui/Alert.jsx';
import CategoryBadge from '../../components/ui/CategoryBadge.jsx';
import Score from '../../components/ui/Score.jsx';
import RiskBadges from '../../components/ui/RiskBadges.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { formatDate, formatDateTime } from '../../utils/format.js';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const classes = useApi('/me/classes'); // only the classes this teacher is assigned to
  const recent = useApi('/assessments?limit=5');
  const overview = useApi('/analytics/teacher-overview');
  const assignments = useApi('/assignments');
  const atRisk = useApi('/analytics/at-risk');
  const open = (assignments.data?.assignments || []).filter((a) => a.status === 'published').sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));

  const teaching = classes.data?.teaching || [];
  const totalStudents = new Map(teaching.map((t) => [t.classId, t.studentCount]));
  const studentSum = [...totalStudents.values()].reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} description="Your classes, recent assessments and students who may benefit from support." />
      <div className="grid">
        <Card title="At-risk alerts">
          {atRisk.loading && <p role="status">Loading…</p>}
          {atRisk.error && <Alert tone="error">{atRisk.error}</Alert>}
          {atRisk.data && atRisk.data.students.length === 0 && <EmptyState message="No students at risk right now." hint="Checks marks, trend, attendance and missed work." />}
          {atRisk.data?.students.length > 0 && (
            <>
              <p className="stat">{atRisk.data.students.length} student{atRisk.data.students.length === 1 ? '' : 's'} at risk</p>
              <ul className="plain-list risk-list">
                {atRisk.data.students.slice(0, 5).map((s) => (
                  <li key={`${s.studentId}-${s.subjectId}`}>
                    <Link to={`/teacher/students/${s.studentId}`}>{s.name}</Link> <span className="muted small">· {s.className} · {s.subjectName}</span>
                    <RiskBadges reasons={s.reasons} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <p><Link to="/teacher/at-risk">See all at-risk students</Link></p>
        </Card>

        <Card title="My classes">
          {classes.loading && <p role="status">Loading…</p>}
          {classes.error && <Alert tone="error">{classes.error}</Alert>}
          {classes.data && teaching.length === 0 && <EmptyState message="No classes assigned to you yet." />}
          {teaching.length > 0 && (
            <>
              <p className="stat">
                {classes.data.totalClasses} {classes.data.totalClasses === 1 ? 'class' : 'classes'} · {studentSum} students
              </p>
              <table className="table">
                <caption className="visually-hidden">Classes and subjects you teach</caption>
                <thead>
                  <tr><th scope="col">Class</th><th scope="col">Subject</th><th scope="col">Students</th></tr>
                </thead>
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
            </>
          )}
        </Card>

        <Card title="Recent assessments">
          {recent.error && <Alert tone="error">{recent.error}</Alert>}
          {recent.data && recent.data.assessments.length === 0 && <EmptyState message="No assessments recorded yet." />}
          {recent.data?.assessments.length > 0 && (
            <ul className="plain-list">
              {recent.data.assessments.map((a) => (
                <li key={a.id}>
                  <strong>{a.title}</strong> · {a.className} · {a.subjectName}
                  <span className="muted"> · {formatDate(a.date)} · avg </span><Score value={a.classAverage} /><span className="muted"> · {a.resultsEntered}/{a.studentCount} entered</span>
                </li>
              ))}
            </ul>
          )}
          <p><Link to="/teacher/marks">Enter marks</Link></p>
        </Card>

        <Card title="Open assignments">
          {assignments.error && <Alert tone="error">{assignments.error}</Alert>}
          {assignments.data && open.length === 0 && <EmptyState message="No open assignments." />}
          {open.length > 0 && (
            <ul className="plain-list">
              {open.map((a) => (
                <li key={a.id}>
                  <strong>{a.title}</strong> · {a.className} · {a.subjectName}
                  <span className="muted"> · due {formatDateTime(a.dueAt)} · {a.submitted}/{a.studentCount} submitted{a.late ? `, ${a.late} late` : ''}</span>
                </li>
              ))}
            </ul>
          )}
          <p><Link to="/teacher/assignments">Manage assignments</Link></p>
        </Card>

        <Card title="Topics needing attention">
          {overview.error && <Alert tone="error">{overview.error}</Alert>}
          {overview.data && overview.data.topicsNeedingAttention.length === 0 && <EmptyState message="Not enough topic data yet." />}
          {overview.data?.topicsNeedingAttention.length > 0 && (
            <ul className="plain-list">
              {overview.data.topicsNeedingAttention.slice(0, 6).map((t) => (
                <li key={`${t.classId}-${t.subjectId}-${t.topic}`}>
                  {t.topic} · {t.className} ({t.subjectName}): <Score value={t.percentage} /> <CategoryBadge category={t.category} />
                </li>
              ))}
            </ul>
          )}
          <p><Link to="/teacher/analytics">Open class analytics</Link></p>
        </Card>

        <Card title="Students who may benefit from support">
          {overview.data && overview.data.studentsMayBenefit.length === 0 && (
            <EmptyState message="No students flagged right now." hint="Based on recorded marks, never on a single score alone." />
          )}
          {overview.data?.studentsMayBenefit.length > 0 && (
            <ul className="plain-list">
              {overview.data.studentsMayBenefit.map((s) => (
                <li key={`${s.studentId}-${s.subjectId}`}>
                  {s.name} · {s.subjectName}, {s.className}
                  <span className="muted"> · overall </span><Score value={s.overall} /><span className="muted">{s.supportTopics.length ? ` · ${s.supportTopics.join(', ')}` : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
