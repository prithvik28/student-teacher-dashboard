import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import CategoryBadge from '../../components/ui/CategoryBadge.jsx';
import TrendChart from '../../components/charts/TrendChart.jsx';
import ThresholdNote from '../../components/ThresholdNote.jsx';
import Score from '../../components/ui/Score.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import ReportCardButton from '../../components/ReportCardButton.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatDate } from '../../utils/format.js';

export default function MarksPage() {
  const { data, error, loading } = useApi('/analytics/me');

  return (
    <>
      <PageHeader title="My marks" description="Your marks by subject and topic. Only you and your teachers can see these." />
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data?.subjects.length > 0 && (
        <div className="actions"><ReportCardButton /></div>
      )}
      {data?.subjects.length > 0 && <ScoreLegend />}
      {data && data.subjects.length === 0 && <EmptyState message="No assessment data available yet." />}
      {data?.subjects.map((s) => (
        <section key={s.subjectId} className="subject-section" aria-labelledby={`subj-${s.subjectId}`}>
          <h2 id={`subj-${s.subjectId}`}>
            {s.subjectName} <span className="muted">({s.subjectCode})</span>
          </h2>
          <div className="grid">
            <Card title="Overall">
              <p className="big-number"><Score value={s.overall.percentage} strong /></p>
              <p className="muted">across {s.overall.assessmentCount} assessment{s.overall.assessmentCount === 1 ? '' : 's'}</p>
            </Card>
            <Card title="Trend">
              <TrendChart points={s.trend} label={`${s.subjectName} percentage over time`} />
            </Card>
          </div>

          <Card title="Topics">
            {s.topics.length === 0 ? (
              <EmptyState message="No topic data yet." />
            ) : (
              <table className="table">
                <thead><tr><th scope="col">Topic</th><th scope="col">Marks</th><th scope="col">Score</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {s.topics.map((t) => (
                    <tr key={t.topicId}>
                      <td>{t.name}</td>
                      <td>{t.obtained} / {t.max}</td>
                      <td><Score value={t.percentage} /></td>
                      <td><CategoryBadge category={t.category} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <ThresholdNote thresholds={data.thresholds} />
          </Card>

          <Card title="Assessments">
            <table className="table">
              <thead><tr><th scope="col">Assessment</th><th scope="col">Date</th><th scope="col">Marks</th><th scope="col">Score</th></tr></thead>
              <tbody>
                {s.results.map((r) => (
                  <tr key={r.assessmentId}>
                    <td>{r.title}</td>
                    <td>{formatDate(r.date)}</td>
                    <td>{r.absent ? 'Absent' : `${r.total} / ${r.totalMax}`}</td>
                    <td>{r.absent ? '—' : <Score value={r.percentage} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      ))}
    </>
  );
}
