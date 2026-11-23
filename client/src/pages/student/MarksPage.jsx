import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import CategoryBadge from '../../components/ui/CategoryBadge.jsx';
import StatTile from '../../components/ui/StatTile.jsx';
import TrendChart from '../../components/charts/TrendChart.jsx';
import TopicBarChart from '../../components/charts/TopicBarChart.jsx';
import ThresholdNote from '../../components/ThresholdNote.jsx';
import Score from '../../components/ui/Score.jsx';
import ReportCardButton from '../../components/ReportCardButton.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatDate, ASSESSMENT_TYPES } from '../../utils/format.js';
import { gradeFor } from '../../utils/grades.js';
import { LEVELS, BAND_INFO } from '../../utils/scoreBand.js';

// Trend: compares the latest assessment with the one before it.
function trendWord(points) {
  if (!points || points.length < 2) return null;
  const [prev, last] = points.slice(-2).map((p) => p.percentage);
  if (prev === null || last === null || prev === undefined || last === undefined) return null;
  const diff = Math.round((last - prev) * 10) / 10;
  if (Math.abs(diff) < 2) return { text: 'Steady', tone: 'tone-sky' };
  return diff > 0 ? { text: `Improving (+${diff})`, tone: 'tone-mint' } : { text: `Dropping (${diff})`, tone: 'tone-peach' };
}

export default function MarksPage() {
  const { data, error, loading } = useApi('/analytics/me');
  const [subjectId, setSubjectId] = useState('');
  const [type, setType] = useState('');
  const [level, setLevel] = useState('');

  const all = data?.subjects || [];
  const shown = all.filter((s) => !subjectId || String(s.subjectId) === subjectId);
  const withMarks = all.filter((s) => s.overall.percentage !== null);
  const overallAvg = withMarks.length ? Math.round((withMarks.reduce((t, s) => t + s.overall.percentage, 0) / withMarks.length) * 10) / 10 : null;
  const topicsAll = all.flatMap((s) => s.topics);
  const strongCount = topicsAll.filter((t) => t.category === 'strong').length;
  const weakCount = topicsAll.filter((t) => t.category === 'remedial').length;

  return (
    <>
      <PageHeader eyebrow="Marks & performance" title="My marks" description="Subject-wise and topic-wise results, grades and trends. Only you and your teachers can see these."
        actions={all.length > 0 && <ReportCardButton />} />
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && all.length === 0 && <EmptyState message="No assessment data available yet." />}

      {all.length > 0 && (
        <>
          <div className="stats">
            <StatTile icon="chart" tone="sky" label="Overall average" value={<Score value={overallAvg} strong />} hint={overallAvg !== null ? `Grade ${gradeFor(overallAvg).grade}` : undefined} />
            <StatTile icon="book" tone="lav" label="Subjects" value={all.length} />
            <StatTile icon="trophy" tone="mint" label="Strong topics" value={strongCount} />
            <StatTile icon="lifebuoy" tone="peach" label="Topics for remedial practice" value={weakCount} />
          </div>

          <div className="filters" role="search" aria-label="Filter marks">
            <div className="field">
              <label htmlFor="mk-subject">Subject</label>
              <select id="mk-subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">All subjects</option>
                {all.map((s) => <option key={s.subjectId} value={String(s.subjectId)}>{s.subjectName}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="mk-type">Examination</label>
              <select id="mk-type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All types</option>
                {ASSESSMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="mk-level">Topic level</label>
              <select id="mk-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="">All levels</option>
                {LEVELS.map((l) => <option key={l} value={l}>{BAND_INFO[l].label}</option>)}
              </select>
            </div>
          </div>
          <ThresholdNote thresholds={data.thresholds} />
        </>
      )}

      {shown.map((s) => {
        const topics = s.topics.filter((t) => !level || t.category === level);
        const results = s.results.filter((r) => !type || r.type === type);
        const g = gradeFor(s.overall.percentage);
        const tw = trendWord(s.trend);
        return (
          <section key={s.subjectId} className="subject-section" aria-labelledby={`subj-${s.subjectId}`}>
            <h2 id={`subj-${s.subjectId}`}>
              {s.subjectName} <span className="muted">({s.subjectCode})</span>
            </h2>
            <div className="grid">
              <Card title="Overall" tone="lav">
                <p className="big-number"><Score value={s.overall.percentage} strong /></p>
                <p className="muted" style={{ marginBottom: '0.5rem' }}>across {s.overall.assessmentCount} assessment{s.overall.assessmentCount === 1 ? '' : 's'}</p>
                {s.overall.percentage !== null && <p style={{ margin: 0 }}><span className="chip tone-lav">Grade {g.grade}</span> {tw && <span className={`chip ${tw.tone}`}>{tw.text}</span>}</p>}
                {s.overall.percentage !== null && <p className="muted small">{g.remark}</p>}
              </Card>
              <Card title="Trend" tone="sky">
                <TrendChart points={s.trend} label={`${s.subjectName} percentage over time`} />
              </Card>
            </div>

            <Card title="Topics">
              {s.topics.length > 0 && <TopicBarChart topics={s.topics.filter((t) => t.percentage !== null)} thresholds={data.thresholds} label={`${s.subjectName} topic percentages`} />}
              {topics.length === 0 ? (
                <EmptyState message={level ? 'No topics at this level.' : 'No topic data yet.'} />
              ) : (
                <div className="table-scroll" tabIndex={0}>
                  <table className="table">
                    <thead><tr><th scope="col">Topic</th><th scope="col">Marks</th><th scope="col">Score</th><th scope="col">Level</th></tr></thead>
                    <tbody>
                      {topics.map((t) => (
                        <tr key={t.topicId}>
                          <td>{t.name}</td>
                          <td>{t.obtained} / {t.max}</td>
                          <td><Score value={t.percentage} /></td>
                          <td><CategoryBadge category={t.category} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card title="Assessment history">
              {results.length === 0 ? <EmptyState message="No assessments of this type." /> : (
                <div className="table-scroll" tabIndex={0}>
                  <table className="table">
                    <thead><tr><th scope="col">Assessment</th><th scope="col">Type</th><th scope="col">Date</th><th scope="col">Marks</th><th scope="col">Score</th></tr></thead>
                    <tbody>
                      {results.map((r) => (
                        <tr key={r.assessmentId}>
                          <td>{r.title}</td>
                          <td className="small">{ASSESSMENT_TYPES.find((t) => t.value === r.type)?.label || '—'}</td>
                          <td>{formatDate(r.date)}</td>
                          <td>{r.absent ? 'Absent' : `${r.total} / ${r.totalMax}`}</td>
                          <td>{r.absent ? '—' : <Score value={r.percentage} />}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </section>
        );
      })}
    </>
  );
}
