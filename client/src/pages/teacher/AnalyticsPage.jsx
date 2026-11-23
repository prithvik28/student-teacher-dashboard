import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import CategoryBadge from '../../components/ui/CategoryBadge.jsx';
import ClassSubjectPicker from '../../components/ClassSubjectPicker.jsx';
import TopicBarChart from '../../components/charts/TopicBarChart.jsx';
import ThresholdNote from '../../components/ThresholdNote.jsx';
import Score from '../../components/ui/Score.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import { Link } from 'react-router';
import { useApi } from '../../hooks/useApi.js';
import { formatDate } from '../../utils/format.js';

export default function AnalyticsPage() {
  const [pair, setPair] = useState(null);
  const { data, error, loading } = useApi(pair ? `/analytics/classes/${pair.classId}/subjects/${pair.subjectId}` : null);

  return (
    <>
      <PageHeader title="Class analytics" description="Topic patterns for one class and subject, based on recorded marks." />
      <Card>
        <ClassSubjectPicker value={pair} onChange={setPair} autoSelectFirst />
      </Card>

      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && data.assessments.length === 0 && <EmptyState message="No assessments recorded yet for this class and subject." />}

      {data && data.assessments.length > 0 && (
        <>
          <Card title="Class average by topic">
            <TopicBarChart topics={data.topics} thresholds={data.thresholds} label={`Class average by topic for ${pair.className}, ${pair.subjectName}`} />
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <thead><tr><th scope="col">Topic</th><th scope="col">Class average</th><th scope="col">Assessments</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {data.topics.map((t) => (
                    <tr key={t.topicId}>
                      <td>{t.name}</td><td><Score value={t.percentage} /></td><td>{t.assessmentCount}</td><td><CategoryBadge category={t.category} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ThresholdNote thresholds={data.thresholds} />
            <ScoreLegend />
          </Card>

          <Card title="Assessments">
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <thead><tr><th scope="col">Assessment</th><th scope="col">Date</th><th scope="col">Entered</th><th scope="col">Absent</th><th scope="col">Average</th></tr></thead>
                <tbody>
                  {data.assessments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.title}</td><td>{formatDate(a.date)}</td><td>{a.entered}</td><td>{a.absent}</td><td><Score value={a.average} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Students">
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <thead><tr><th scope="col">Roll</th><th scope="col">Student</th><th scope="col">Overall</th><th scope="col">Topics needing support</th><th scope="col">Note</th></tr></thead>
                <tbody>
                  {data.students.map((s) => (
                    <tr key={s.id}>
                      <td>{s.rollNumber}</td>
                      <td><Link to={`/teacher/students/${s.id}`}>{s.name}</Link></td>
                      <td><Score value={s.overall} /></td>
                      <td>{s.supportTopics.length ? s.supportTopics.join(', ') : '—'}</td>
                      <td>{s.mayBenefitFromSupport ? <span className="category category--remedial">May benefit from support</span> : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted small">Flags are based on recorded marks across two or more assessments, never on a single score. They are a prompt for a conversation, not a judgement.</p>
          </Card>
        </>
      )}
    </>
  );
}
