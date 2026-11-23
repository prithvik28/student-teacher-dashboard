import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Score from '../../components/ui/Score.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import AttendanceHistory from '../../components/attendance/AttendanceHistory.jsx';
import { useApi } from '../../hooks/useApi.js';

export default function StudentAttendancePage() {
  const { data, error, loading } = useApi('/attendance/me');
  const subjects = data?.subjects || [];
  return (
    <>
      <PageHeader title="My attendance" description="Your attendance % per subject. Late arrivals count as attended." />
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && data.overall.sessions === 0 && <EmptyState message="No attendance recorded yet." />}
      {data && data.overall.sessions > 0 && (
        <div className="stack">
          <Card title="Overall">
            <p className="big-number"><Score value={data.overall.percentage} strong /></p>
            <p className="muted">{data.overall.present + data.overall.late} of {data.overall.sessions} classes attended</p>
            {data.overall.percentage < data.thresholds.attendanceBelow && (
              <Alert tone="error">Your attendance is below {data.thresholds.attendanceBelow}%. Talk to your teachers if something is making it hard to attend.</Alert>
            )}
          </Card>
          <Card title="By subject">
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <thead><tr><th scope="col">Subject</th><th scope="col">Attendance</th><th scope="col">Present</th><th scope="col">Late</th><th scope="col">Absent</th><th scope="col">Classes</th></tr></thead>
                <tbody>
                  {subjects.map((s) => (
                    <tr key={s.subjectId}>
                      <td>{s.subjectName}</td><td><Score value={s.percentage} /></td><td>{s.present}</td><td>{s.late}</td><td>{s.absent}</td><td>{s.sessions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ScoreLegend />
          </Card>
          <AttendanceHistory />
        </div>
      )}
    </>
  );
}
