import { useState } from 'react';
import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Score from '../../components/ui/Score.jsx';
import RiskBadges, { RiskLevel } from '../../components/ui/RiskBadges.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import ClassSubjectPicker from '../../components/ClassSubjectPicker.jsx';
import { useApi } from '../../hooks/useApi.js';

export function RulesNote({ rules }) {
  if (!rules) return null;
  return (
    <p className="muted small">
      A student is listed if ANY of these is true in your subject: overall marks below {rules.lowScoreBelow}% (after 2+ assessments);
      latest assessment {rules.fallingDrop}+ points below their earlier average; attendance below {rules.attendanceBelow}%
      (after {rules.minAttendanceSessions}+ classes); {rules.missedAssignments}+ missed assignments. It is a prompt for a conversation, not a judgement.
    </p>
  );
}

export default function AtRiskPage() {
  const [pair, setPair] = useState(null);
  const { data, error, loading } = useApi(pair ? `/analytics/at-risk?classId=${pair.classId}&subjectId=${pair.subjectId}` : '/analytics/at-risk');
  const students = data?.students || [];

  return (
    <>
      <PageHeader title="At-risk students" description="Students in your own sections who may need support, most serious first." />
      <Card>
        <ClassSubjectPicker value={pair} onChange={setPair} emptyLabel="All my sections" />
      </Card>
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && students.length === 0 && <EmptyState message="No students are at risk right now." hint="Based on marks, attendance and assignments." />}
      {students.length > 0 && (
        <Card title={`${students.length} student${students.length === 1 ? '' : 's'} to check on`}>
          <div className="table-scroll" tabIndex={0}>
            <table className="table">
              <thead>
                <tr><th scope="col">Student</th><th scope="col">Section · Subject</th><th scope="col">Overall</th><th scope="col">Latest</th><th scope="col">Attendance</th><th scope="col">Reasons</th><th scope="col">Priority</th></tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={`${s.studentId}-${s.subjectId}`}>
                    <td><Link to={`/teacher/students/${s.studentId}`}>{s.name}</Link> <span className="muted small">({s.rollNumber})</span></td>
                    <td>{s.className} · {s.subjectName}</td>
                    <td><Score value={s.overall} /></td>
                    <td><Score value={s.latest} /></td>
                    <td><Score value={s.attendance} /></td>
                    <td><RiskBadges reasons={s.reasons} /></td>
                    <td><RiskLevel level={s.level} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ScoreLegend />
        </Card>
      )}
      <RulesNote rules={data?.rules} />
    </>
  );
}
