import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../auth/AuthContext.jsx';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const classes = useApi('/me/classes'); // only the classes this teacher is assigned to

  const teaching = classes.data?.teaching || [];
  const totalStudents = new Map(teaching.map((t) => [t.classId, t.studentCount]));
  const studentSum = [...totalStudents.values()].reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} description="Your classes, recent assessments and students who may benefit from support." />
      <div className="grid">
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
          <EmptyState message="No assessments recorded yet." />
        </Card>
        <Card title="Topics needing attention">
          <EmptyState message="Not enough topic data yet." />
        </Card>
        <Card title="Students who may benefit from support">
          <EmptyState message="Not enough assessment data yet." hint="Based on recorded marks, never on a single score alone." />
        </Card>
      </div>
    </>
  );
}
