import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Score from '../../components/ui/Score.jsx';
import ScoreLegend from '../../components/ScoreLegend.jsx';
import { useApi } from '../../hooks/useApi.js';
import { apiRequest } from '../../api/client.js';

export default function StudyPlanPage() {
  const { data, error, loading } = useApi('/study-plan/me');
  const [ai, setAi] = useState({ loading: false, answer: '', error: '' });
  const subjects = data?.subjects || [];

  async function personalise() {
    setAi({ loading: true, answer: '', error: '' });
    try {
      const result = await apiRequest('/study-plan/me/personalise', { method: 'POST', body: {} });
      setAi({ loading: false, answer: result.answer, error: '' });
    } catch (err) {
      setAi({ loading: false, answer: '', error: err.message });
    }
  }

  return (
    <>
      <PageHeader title="My study plan" description="Your weakest topics in each subject, with three practice ideas for each." />
      {loading && <p role="status">Loading…</p>}
      {error && <Alert tone="error">{error}</Alert>}
      {data && subjects.length === 0 && <EmptyState message="No marks yet, so there is no plan yet." hint="Your plan appears after your first assessment." />}
      {subjects.length > 0 && (
        <>
          <ScoreLegend />
          <div className="grid">
            {subjects.map((s) => (
              <Card key={s.subjectId} title={s.subjectName}>
                <p className="muted small">Subject average: <Score value={s.average} /></p>
                {s.topics.map((t) => (
                  <div key={t.topicId} className="plan-topic">
                    <h3 className="plan-topic__title">{t.name} <Score value={t.percentage} /></h3>
                    <p className="small">{t.focus}</p>
                    <ol className="plan-topic__list">
                      {t.suggestions.map((tip) => <li key={tip}>{tip}</li>)}
                    </ol>
                  </div>
                ))}
              </Card>
            ))}
          </div>
          {data.aiAvailable ? (
            <Card title="Personalise with AI">
              <p className="muted small">Sends only your subject and topic names (never your marks or name) to the AI. AI can be wrong; check with your teacher.</p>
              <Button onClick={personalise} disabled={ai.loading}>{ai.loading ? 'Personalising…' : 'Personalise with AI'}</Button>
              {ai.error && <Alert tone="error">{ai.error}</Alert>}
              {ai.answer && <div className="ai-answer preserve-lines" aria-live="polite">{ai.answer}</div>}
            </Card>
          ) : (
            <p className="muted small">This plan is built from the course topics, with no AI needed.</p>
          )}
        </>
      )}
    </>
  );
}
