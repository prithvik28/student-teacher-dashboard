import { lazy, Suspense } from 'react';
import { Link } from 'react-router';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Alert from '../../components/ui/Alert.jsx';
import CategoryBadge from '../../components/ui/CategoryBadge.jsx';
import Score from '../../components/ui/Score.jsx';
import StatTile from '../../components/ui/StatTile.jsx';
import ProgressBar from '../../components/ui/ProgressBar.jsx';
import Icon from '../../components/ui/Icon.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import ReportCardButton from '../../components/ReportCardButton.jsx';
import Achievements from '../../components/Achievements.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { formatDateTime, relativeDue, formatPct } from '../../utils/format.js';
import { BAND_COLORS, scoreBand } from '../../utils/scoreBand.js';

// The chart library is big, so the chart loads separately (keeps the first page load fast).
const SubjectAverageChart = lazy(() => import('../../components/charts/SubjectAverageChart.jsx'));

const NOTE_ICON = { assignment: ['clipboard', 'tone-lav'], deadline: ['clock', 'tone-peach'], marks: ['chart', 'tone-sky'], feedback: ['check', 'tone-mint'], announcement: ['megaphone', 'tone-lav'], remedial: ['lifebuoy', 'tone-peach'], system: ['bell', 'tone-sky'] };

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const classes = useApi('/me/classes');
  const analytics = useApi('/analytics/me');
  const assignments = useApi('/assignments/mine');
  const averages = useApi('/analytics/me/subject-averages');
  const attendance = useApi('/attendance/me');
  const planner = useApi('/study-tasks');
  const notes = useApi('/notifications?limit=4');
  const remedial = useApi('/remedial/me');

  const all = assignments.data?.assignments || [];
  const pending = all.filter((a) => a.status === 'pending').slice(0, 5);
  const missed = all.filter((a) => a.status === 'missed').length;
  const feedback = all.filter((a) => a.evaluated).length;

  const subjects = analytics.data?.subjects || [];
  const practise = subjects.flatMap((s) =>
    s.topics.filter((t) => t.category === 'remedial' || t.category === 'needs_improvement').map((t) => ({ ...t, subjectName: s.subjectName })),
  ).sort((a, b) => a.percentage - b.percentage);
  const withMarks = (averages.data?.subjects || []).filter((s) => s.average !== null);
  const overall = withMarks.length ? Math.round((withMarks.reduce((s, x) => s + x.average, 0) / withMarks.length) * 10) / 10 : null;
  const today = (planner.data?.tasks || []).filter((t) => t.day === planner.data.today);
  const progress = planner.data?.progress;

  return (
    <>
      <section className="hero" aria-label="Welcome">
        <div>
          <h1>{greeting()}, {user.name.split(' ')[0]}</h1>
          <p>
            {classes.data?.classes?.[0] ? `${classes.data.classes[0].name} · ${classes.data.classes[0].academicYear}. ` : ''}
            Here is your progress, what is due next and what to practise today.
          </p>
        </div>
        <div className="hero__actions">
          <Link to="/student/study-plan" className="btn btn--primary"><Icon name="target" /> Today&apos;s plan</Link>
          <Link to="/student/assistant" className="btn btn--secondary"><Icon name="sparkles" /> Ask the AI tutor</Link>
        </div>
      </section>

      <div className="stats">
        <StatTile icon="chart" tone="sky" label="Overall average" value={overall === null ? '—' : <Score value={overall} strong />} to="/student/marks" />
        <StatTile icon="clipboard" tone="peach" label="Pending assignments" value={assignments.data ? pending.length : '…'} hint={missed ? `${missed} missed` : undefined} to="/student/assignments" />
        <StatTile icon="lifebuoy" tone="lav" label="Topics to practise" value={analytics.data ? practise.length : '…'} to="/student/remedial" />
        <StatTile icon="flame" tone="mint" label="Study streak" value={progress ? `${progress.streakDays} day${progress.streakDays === 1 ? '' : 's'}` : '…'} to="/student/study-plan" />
      </div>

      <div className="grid grid--2">
        <Card title="Upcoming deadlines" icon="clock">
          {assignments.error && <Alert tone="error">{assignments.error}</Alert>}
          {assignments.data && pending.length === 0 && <EmptyState message="No upcoming assignments." hint="Nice, you are all caught up." />}
          {pending.length > 0 && (
            <ul className="item-list">
              {pending.map((a) => (
                <li key={a.id}>
                  <span className={`item-list__icon ${a.kind === 'remedial' ? 'tone-peach' : 'tone-lav'} chip`}><Icon name={a.kind === 'remedial' ? 'lifebuoy' : 'clipboard'} /></span>
                  <span className="item-list__body">
                    <p className="item-list__title"><Link to={`/student/assignments/${a.id}`}>{a.title}</Link></p>
                    <p className="item-list__meta">{a.subjectName} · due {formatDateTime(a.dueAt)} ({relativeDue(a.dueAt)})</p>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {missed > 0 && <p className="muted small">{missed} past assignment{missed === 1 ? '' : 's'} not submitted.</p>}
          {assignments.data && <p className="small"><Link to="/student/assignments">All assignments</Link>{feedback > 0 ? ` · ${feedback} with teacher feedback` : ''}</p>}
        </Card>

        <Card title="Today's study goals" icon="target" tone="mint">
          {planner.error && <Alert tone="error">{planner.error}</Alert>}
          {progress && (
            <div className="progress-row">
              <span className="small"><strong>{progress.todayMinutesDone}</strong> of {progress.dailyGoalMinutes} minutes</span>
              <span className="small muted">{progress.todayDone}/{progress.todayTotal} tasks</span>
              <ProgressBar value={(progress.todayMinutesDone / progress.dailyGoalMinutes) * 100} label="Today's study minutes" />
            </div>
          )}
          {planner.data && today.length === 0 && <EmptyState message="No tasks for today yet." hint="Open the planner to make a week of tasks from your weak topics." />}
          {today.length > 0 && (
            <ul className="plain-list">
              {today.slice(0, 4).map((t) => (
                <li key={t.id} className={`task ${t.done ? 'task--done' : ''}`}>
                  <Icon name={t.done ? 'check' : 'book'} /><span className="task__title">{t.title}</span><span className="muted small">{t.minutes} min</span>
                </li>
              ))}
            </ul>
          )}
          <p className="small"><Link to="/student/study-plan">Open study planner</Link></p>
        </Card>

        <Card title="Topics to practise" icon="lifebuoy" tone="peach">
          {analytics.data && practise.length === 0 && (
            <EmptyState message="Nothing flagged right now." hint="Topics are labelled only after two or more assessments." />
          )}
          {practise.length > 0 && (
            <ul className="plain-list">
              {practise.slice(0, 5).map((t) => (
                <li key={`${t.subjectName}-${t.topicId}`} className="topic-line">
                  <span><strong>{t.name}</strong> <span className="muted small">· {t.subjectName}</span></span>
                  <span className="topic-line__badges"><Score value={t.percentage} /> <CategoryBadge category={t.category} /></span>
                </li>
              ))}
            </ul>
          )}
          {remedial.data?.assignments?.length > 0 && (
            <p className="small">{remedial.data.assignments.filter((a) => a.status === 'pending').length} remedial practice task(s) from your teachers.</p>
          )}
          {analytics.data && <p className="small"><Link to="/student/remedial">See recommendations</Link> · <Link to="/student/study-plan">Open my study plan</Link></p>}
        </Card>

        <Card title="Recent notifications" icon="bell" tone="sky">
          {notes.error && <Alert tone="error">{notes.error}</Alert>}
          {notes.data && notes.data.items.length === 0 && <EmptyState message="No notifications yet." />}
          {notes.data?.items.length > 0 && (
            <ul className="item-list">
              {notes.data.items.map((n) => {
                const [icon, tone] = NOTE_ICON[n.type] || NOTE_ICON.system;
                return (
                  <li key={n.id} className={n.read ? '' : 'is-unread'}>
                    <span className={`item-list__icon chip ${tone}`}><Icon name={icon} /></span>
                    <span className="item-list__body">
                      <p className="item-list__title">{n.link ? <Link to={n.link}>{n.title}</Link> : n.title}</p>
                      <p className="item-list__meta">{formatDateTime(n.createdAt)}</p>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="small"><Link to="/student/notifications">All notifications</Link></p>
        </Card>

        <Card title="Subject progress" icon="trend">
          {analytics.error && <Alert tone="error">{analytics.error}</Alert>}
          {analytics.data && subjects.length === 0 && <EmptyState message="No assessment data available yet." />}
          {subjects.map((s) => (
            <div key={s.subjectId} className="progress-row">
              <span><strong>{s.subjectName}</strong> <span className="muted small">· {s.overall.assessmentCount} assessment{s.overall.assessmentCount === 1 ? '' : 's'}</span></span>
              <Score value={s.overall.percentage} strong />
              <div className="progress" aria-hidden="true">
                <div className="progress__bar" style={{ width: `${s.overall.percentage ?? 0}%`, background: BAND_COLORS[scoreBand(s.overall.percentage) || 'none'] }} />
              </div>
            </div>
          ))}
          {subjects.length > 0 && <p className="small"><Link to="/student/marks">See all marks</Link></p>}
        </Card>

        <Card title="Attendance & achievements" icon="trophy" tone="lav">
          {attendance.error && <Alert tone="error">{attendance.error}</Alert>}
          {attendance.data && attendance.data.overall.sessions === 0 && <EmptyState message="No attendance recorded yet." />}
          {attendance.data && attendance.data.overall.sessions > 0 && (
            <div className="actions" style={{ gap: '1rem' }}>
              <div className="ring" style={{ '--p': attendance.data.overall.percentage, '--c': BAND_COLORS[scoreBand(attendance.data.overall.percentage) || 'none'] }} aria-hidden="true">
                <div className="ring__inner">{formatPct(attendance.data.overall.percentage)}</div>
              </div>
              <div>
                <p className="big-number" style={{ fontSize: '1.3rem' }}><Score value={attendance.data.overall.percentage} strong /></p>
                <p className="muted small" style={{ margin: 0 }}>overall, across {attendance.data.overall.sessions} classes</p>
                <p className="small" style={{ margin: '0.25rem 0 0' }}><Link to="/student/attendance">Attendance by subject</Link></p>
              </div>
            </div>
          )}
          <Achievements subjects={subjects} assignments={all} progress={progress} attendance={attendance.data?.overall} />
        </Card>
      </div>

      <section className="card card--wide" aria-labelledby="subject-averages-title">
        <div className="card__header">
          <h2 id="subject-averages-title" className="card__title"><Icon name="chart" />Average by subject</h2>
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
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <caption className="visually-hidden">Your average and the class average per subject</caption>
                <thead><tr><th scope="col">Subject</th><th scope="col">Your average</th><th scope="col">Class average</th></tr></thead>
                <tbody>
                  {averages.data.subjects.map((s) => (
                    <tr key={s.subjectId}><td>{s.subjectName}</td><td><Score value={s.average} /></td><td><Score value={s.classAverage} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ScoreLegend />
          </>
        )}
      </section>
    </>
  );
}
