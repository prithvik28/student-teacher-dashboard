import { lazy, Suspense } from 'react';
import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Alert from '../../components/ui/Alert.jsx';
import CategoryBadge from '../../components/ui/CategoryBadge.jsx';
import Score from '../../components/ui/Score.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import ReportCardButton from '../../components/ReportCardButton.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { formatDateTime, relativeDue } from '../../utils/format.js';

// The chart library is big, so the chart loads separately (keeps the first page load fast).
const SubjectAverageChart = lazy(() => import('../../components/charts/SubjectAverageChart.jsx'));

export default function StudentDashboard() {
  const { user } = useAuth();
  const classes = useApi('/me/classes');
  const analytics = useApi('/analytics/me');
  const assignments = useApi('/assignments/mine');
  const averages = useApi('/analytics/me/subject-averages');
  const attendance = useApi('/attendance/me');
  const pending = (assignments.data?.assignments || []).filter((a) => a.status === 'pending').slice(0, 5);
  const missed = (assignments.data?.assignments || []).filter((a) => a.status === 'missed').length;

  const subjects = analytics.data?.subjects || [];
  const practise = subjects.flatMap((s) =>
    s.topics.filter((t) => t.category === 'needs_support' || t.category === 'needs_improvement').map((t) => ({ ...t, subjectName: s.subjectName })),
  ).sort((a, b) => a.percentage - b.percentage);

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} description="Your classes, marks, topics to practise and upcoming work." />
      <div className="grid">
        <Card title="My classes">
          {classes.loading && <p role="status">Loading…</p>}
          {classes.error && <Alert tone="error">{classes.error}</Alert>}
          {classes.data && classes.data.classes.length === 0 && <EmptyState message="You are not enrolled in any class yet." />}
          {classes.data?.classes.length > 0 && (
            <ul className="plain-list">
              {classes.data.classes.map((c) => (
                <li key={c.id}>{c.name} <span className="muted">· {c.academicYear}</span></li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Overall summary">
          {analytics.loading && <p role="status">Loading…</p>}
          {analytics.error && <Alert tone="error">{analytics.error}</Alert>}
          {analytics.data && subjects.length === 0 && <EmptyState message="No assessment data available yet." />}
          {subjects.length > 0 && (
            <>
              <ul className="plain-list">
                {subjects.map((s) => (
                  <li key={s.subjectId}>
                    {s.subjectName}: <Score value={s.overall.percentage} strong />
                    <span className="muted"> · {s.overall.assessmentCount} assessment{s.overall.assessmentCount === 1 ? '' : 's'}</span>
                  </li>
                ))}
              </ul>
              <p><Link to="/student/marks">See all marks</Link></p>
            </>
          )}
        </Card>

        <Card title="Upcoming deadlines">
          {assignments.error && <Alert tone="error">{assignments.error}</Alert>}
          {assignments.data && pending.length === 0 && <EmptyState message="No upcoming assignments." />}
          {pending.length > 0 && (
            <ul className="plain-list">
              {pending.map((a) => (
                <li key={a.id}>
                  <Link to={`/student/assignments/${a.id}`}>{a.title}</Link> · {a.subjectName}
                  <span className="muted"> · due {formatDateTime(a.dueAt)} ({relativeDue(a.dueAt)})</span>
                </li>
              ))}
            </ul>
          )}
          {missed > 0 && <p className="muted small">{missed} past assignment{missed === 1 ? '' : 's'} not submitted.</p>}
          {assignments.data && <p><Link to="/student/assignments">All assignments</Link></p>}
        </Card>

        <Card title="Topics to practise">
          {analytics.data && practise.length === 0 && (
            <EmptyState message="Nothing flagged right now." hint="Topics are labelled only after two or more assessments." />
          )}
          {practise.length > 0 && (
            <ul className="plain-list">
              {practise.map((t) => (
                <li key={`${t.subjectName}-${t.topicId}`}>
                  {t.subjectName}: {t.name} <Score value={t.percentage} /> <CategoryBadge category={t.category} />
                </li>
              ))}
            </ul>
          )}
          {analytics.data && <p><Link to="/student/study-plan">Open my study plan</Link></p>}
        </Card>

        <Card title="Attendance">
          {attendance.error && <Alert tone="error">{attendance.error}</Alert>}
          {attendance.data && attendance.data.overall.sessions === 0 && <EmptyState message="No attendance recorded yet." />}
          {attendance.data && attendance.data.overall.sessions > 0 && (
            <>
              <p className="big-number"><Score value={attendance.data.overall.percentage} strong /></p>
              <p className="muted small">overall, across {attendance.data.overall.sessions} classes</p>
              <p><Link to="/student/attendance">Attendance by subject</Link></p>
            </>
          )}
        </Card>
      </div>

      <section className="card card--wide" aria-labelledby="subject-averages-title">
        <div className="card__header">
          <h2 id="subject-averages-title" className="card__title">Average by subject</h2>
          <ReportCardButton />
        </div>
        {averages.loading && <p role="status">Loading…</p>}
        {averages.error && <Alert tone="error">{averages.error}</Alert>}
        {averages.data && averages.data.subjects.length === 0 && <EmptyState message="No subjects yet." />}
        {averages.data?.subjects.length > 0 && (
          <>
            <Suspense fallback={<p role="status">Loading chart…</p>}>
              <SubjectAverageChart subjects={averages.data.subjects} label="Your average percentage in each subject, with the class average" />
            </Suspense>
            <table className="table">
              <caption className="visually-hidden">Your average and the class average per subject</caption>
              <thead><tr><th scope="col">Subject</th><th scope="col">Your average</th><th scope="col">Class average</th></tr></thead>
              <tbody>
                {averages.data.subjects.map((s) => (
                  <tr key={s.subjectId}><td>{s.subjectName}</td><td><Score value={s.average} /></td><td><Score value={s.classAverage} /></td></tr>
                ))}
              </tbody>
            </table>
            <ScoreLegend />
          </>
        )}
      </section>
    </>
  );
}
