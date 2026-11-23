import { lazy, Suspense } from 'react';
import { Link, useParams } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Score from '../../components/ui/Score.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import ReportCardButton from '../../components/ReportCardButton.jsx';
import { useApi } from '../../hooks/useApi.js';

const SubjectAverageChart = lazy(() => import('../../components/charts/SubjectAverageChart.jsx'));

// Teacher view of one student. The server only allows students in the teacher's classes,
// and only returns the subject(s) this teacher teaches them.
export default function StudentDetailPage() {
  const { id } = useParams();
  const profile = useApi(`/students/${id}`);
  const averages = useApi(`/analytics/students/${id}/subject-averages`);
  const student = profile.data?.student;
  const subjects = averages.data?.subjects || [];

  return (
    <>
      <p><Link to="/teacher/at-risk">← At-risk students</Link></p>
      {profile.loading && <p role="status">Loading…</p>}
      {profile.error && <Alert tone="error">{profile.error}</Alert>}
      {student && (
        <>
          <PageHeader title={student.name} description={`Roll ${student.rollNumber} · ${student.classes.map((c) => c.name).join(', ')}`} />
          <div className="actions"><ReportCardButton studentId={id} /></div>
          <Card title="Subject averages">
            {averages.error && <Alert tone="error">{averages.error}</Alert>}
            {averages.data && subjects.length === 0 && <EmptyState message="No subjects of yours for this student." />}
            {subjects.length > 0 && (
              <>
                <Suspense fallback={<p role="status">Loading chart…</p>}>
                  <SubjectAverageChart subjects={subjects} label={`${student.name}: average percentage per subject, with the class average`} />
                </Suspense>
                <div className="table-scroll" tabIndex={0}>
                  <table className="table">
                    <thead><tr><th scope="col">Subject</th><th scope="col">Average</th><th scope="col">Class average</th><th scope="col">Attendance</th></tr></thead>
                    <tbody>
                      {subjects.map((s) => (
                        <tr key={s.subjectId}><td>{s.subjectName}</td><td><Score value={s.average} /></td><td><Score value={s.classAverage} /></td><td><Score value={s.attendance} /></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ScoreLegend />
                <p className="muted small">{averages.data.scope} The report card PDF follows the same rule.</p>
              </>
            )}
          </Card>
        </>
      )}
    </>
  );
}
