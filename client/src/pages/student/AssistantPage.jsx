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
import Icon from '../../components/ui/Icon.jsx';

// Two tutor modes. "personal" lets the server add a short, name-free summary of MY topic levels to the question.
const MODES = {
  general: {
    title: 'General tutor', icon: 'book', text: 'Explain concepts, answer doubts, give examples and practice questions.',
    prompts: ['Explain this concept simply: ', 'Give me a worked example of ', 'Make 5 practice questions on ', 'Help me revise the key points of '],
  },
  personal: {
    title: 'Personal tutor', icon: 'target', text: 'Uses your own topic levels to suggest what to study next and explain your trends.',
    prompts: ['What should I study next, and why?', 'Explain my performance trend and how to improve.', 'Make a 3-day revision plan for my weakest topic.', 'Which of my topics should I practise first?'],
  },
};

const MAX = 1000;

export default function AssistantPage() {
  const options = useApi('/assistant/options');
  const history = useApi('/assistant/history');
  const [question, setQuestion] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const [latest, setLatest] = useState(null);
  const [mode, setMode] = useState('general');

  async function handleAsk(e) {
    e.preventDefault();
    setError('');
    if (question.trim().length < 5) return setError('Please type a longer question (at least 5 characters).');
    setAsking(true);
    try {
      const data = await apiRequest('/assistant/ask', { method: 'POST', body: { question: question.trim(), tutorMode: mode, ...(subjectId ? { subjectId } : {}) } });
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
      <PageHeader eyebrow="AI tutor" title="Your AI study tutor" description="Ask a study question and get a step-by-step explanation, or let the tutor use your own progress to guide you." />

      <div className="mode-switch" role="group" aria-label="Tutor mode">
        {Object.entries(MODES).map(([key, m]) => (
          <button key={key} type="button" className="mode-card" aria-pressed={mode === key} onClick={() => setMode(key)}>
            <span className={`stat-tile__icon chip ${key === 'general' ? 'tone-sky' : 'tone-lav'}`}><Icon name={m.icon} /></span>
            <span><strong>{m.title}</strong><span className="muted">{m.text}</span></span>
          </button>
        ))}
      </div>

      <Alert tone="info">
        Answers are AI-generated and can be wrong. Check them with your textbook or teacher. Don't type personal details
        (phone numbers and emails are removed automatically). Your questions are kept for 90 days, and only you can see them.
      </Alert>
      {demo && <Alert tone="info"><strong>Demo mode:</strong> no AI key is set up, so you'll get sample answers.</Alert>}

      <Card title={mode === 'general' ? 'Ask a question' : 'Ask your personal tutor'} icon="sparkles">
        {mode === 'personal' && <p className="muted small">Only your subject and topic names with their levels are shared with the AI, never your name or email.</p>}
        <div className="actions" aria-label="Quick prompts">
          {MODES[mode].prompts.map((p) => (
            <button key={p} type="button" className="btn btn--secondary btn--small" onClick={() => setQuestion(p)}>{p.replace(/[: ]+$/, '').replace(/ of$| on$/, '…')}</button>
          ))}
        </div>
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
            <Button type="submit" disabled={asking}><Icon name="send" /> {asking ? 'Thinking…' : 'Ask'}</Button>
          </div>
        </form>
      </Card>

      {latest && (
        <Card title="Answer" icon="sparkles" tone="lav">
          {latest.mode === 'demo' && <p className="small"><span className="badge">Sample answer – AI not connected</span></p>}
          {latest.redacted && <p className="muted small">Some personal details were removed from your question before sending.</p>}
          <p className="muted small">You asked: {latest.question}</p>
          {/* Shown as plain text: React escapes it, so AI output can never run as code on the page. */}
          <div className="ai-answer preserve-lines" aria-live="polite">{latest.answer}</div>
          <p className="muted small">AI-generated: please double-check.</p>
        </Card>
      )}

      <Card title="Your recent questions" icon="clock">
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
