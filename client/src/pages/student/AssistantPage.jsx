import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import TextArea from '../../components/ui/TextArea.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { apiRequest } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime } from '../../utils/format.js';

const MAX = 1000;

export default function AssistantPage() {
  const options = useApi('/assistant/options');
  const history = useApi('/assistant/history');
  const [question, setQuestion] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const [latest, setLatest] = useState(null);

  async function handleAsk(e) {
    e.preventDefault();
    setError('');
    if (question.trim().length < 5) return setError('Please type a longer question (at least 5 characters).');
    setAsking(true);
    try {
      const data = await apiRequest('/assistant/ask', { method: 'POST', body: { question: question.trim(), ...(subjectId ? { subjectId } : {}) } });
      setLatest(data);
      setQuestion('');
      history.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setAsking(false);
    }
  }

  async function clearHistory() {
    if (!window.confirm('Delete all your saved questions and answers? This cannot be undone.')) return;
    try {
      await apiRequest('/assistant/history', { method: 'DELETE' });
      setLatest(null);
      history.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  const demo = options.data?.mode === 'demo';

  return (
    <>
      <PageHeader title="AI doubt assistant" description="Ask a study question and get a step-by-step explanation." />

      <Alert tone="info">
        Answers are AI-generated and can be wrong. Check them with your textbook or teacher. Don't type personal details
        (phone numbers and emails are removed automatically). Your questions are kept for 90 days, and only you can see them.
      </Alert>
      {demo && <Alert tone="info"><strong>Demo mode:</strong> no AI key is set up, so you'll get sample answers.</Alert>}

      <Card title="Ask a question">
        <form onSubmit={handleAsk} noValidate className="stack">
          <div className="field">
            <label htmlFor="ai-subject">Subject (optional)</label>
            <select id="ai-subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Any subject</option>
              {options.data?.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <TextArea
            label="Your question"
            hint={`${question.length} / ${MAX} characters`}
            value={question}
            maxLength={MAX}
            placeholder="e.g. Why is the derivative of x² equal to 2x?"
            onChange={(e) => setQuestion(e.target.value)}
          />
          {error && <Alert tone="error">{error}</Alert>}
          <div className="actions">
            <Button type="submit" disabled={asking}>{asking ? 'Thinking…' : 'Ask'}</Button>
          </div>
        </form>
      </Card>

      {latest && (
        <Card title="Answer">
          {latest.redacted && <p className="muted small">Some personal details were removed from your question before sending.</p>}
          <p className="muted small">You asked: {latest.question}</p>
          {/* Shown as plain text: React escapes it, so AI output can never run as code on the page. */}
          <div className="ai-answer preserve-lines" aria-live="polite">{latest.answer}</div>
          <p className="muted small">AI-generated: please double-check.</p>
        </Card>
      )}

      <Card title="Your recent questions">
        {history.error && <Alert tone="error">{history.error}</Alert>}
        {history.data && history.data.items.length === 0 && <EmptyState message="No questions yet." />}
        {history.data?.items.length > 0 && (
          <>
            <ul className="plain-list">
              {history.data.items.map((q) => (
                <li key={q.id}>
                  <details>
                    <summary>{q.question} <span className="muted small">· {q.subjectName || 'Any subject'} · {formatDateTime(q.createdAt)}{q.mode === 'demo' ? ' · demo' : ''}</span></summary>
                    <div className="ai-answer preserve-lines">{q.answer}</div>
                  </details>
                </li>
              ))}
            </ul>
            <Button variant="secondary" onClick={clearHistory}>Clear my history</Button>
          </>
        )}
      </Card>
    </>
  );
}
