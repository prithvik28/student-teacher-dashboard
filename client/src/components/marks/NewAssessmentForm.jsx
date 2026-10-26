import { useState } from 'react';
import TextField from '../ui/TextField.jsx';
import Button from '../ui/Button.jsx';
import Alert from '../ui/Alert.jsx';
import { apiRequest } from '../../api/client.js';
import { ASSESSMENT_TYPES } from '../../utils/format.js';

const today = () => new Date().toISOString().slice(0, 10);

// Form to create a new assessment for the chosen class + subject.
// The teacher ticks the topics it covered and gives max marks for each.
export default function NewAssessmentForm({ pair, onCreated, onCancel }) {
  const [form, setForm] = useState({ title: '', type: 'unit_test', date: today() });
  const [topicMax, setTopicMax] = useState({}); // topicId -> "10" (only ticked topics are present)
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const toggleTopic = (id) =>
    setTopicMax((m) => {
      const next = { ...m };
      if (id in next) delete next[id];
      else next[id] = '10';
      return next;
    });

  function validate() {
    const found = {};
    if (!form.title.trim()) found.title = 'Enter a title.';
    if (!form.date) found.date = 'Choose a date.';
    const chosen = Object.entries(topicMax);
    if (chosen.length === 0) found.topics = 'Choose at least one topic.';
    for (const [, v] of chosen) {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 1000) found.topics = 'Max marks must be a whole number from 1 to 1000.';
    }
    return found;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const data = await apiRequest('/assessments', {
        method: 'POST',
        body: {
          classId: pair.classId,
          subjectId: pair.subjectId,
          title: form.title.trim(),
          type: form.type,
          date: form.date,
          // keep the subject's topic order
          topics: pair.topics.filter((t) => t.id in topicMax).map((t) => ({ topicId: t.id, maxMarks: Number(topicMax[t.id]) })),
        },
      });
      onCreated(data.assessment._id);
    } catch (err) {
      setServerError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="stack">
      <h2>New assessment · {pair.className} · {pair.subjectName}</h2>
      <TextField label="Title" name="title" value={form.title} onChange={set} error={errors.title} placeholder="e.g. Unit Test 3" />
      <div className="field">
        <label htmlFor="assessment-type">Type</label>
        <select id="assessment-type" name="type" value={form.type} onChange={set}>
          {ASSESSMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      <TextField label="Date" name="date" type="date" value={form.date} onChange={set} error={errors.date} />

      <fieldset className="field">
        <legend>Topics covered and max marks</legend>
        {pair.topics.map((t) => (
          <div key={t.id} className="topic-row">
            <label>
              <input type="checkbox" checked={t.id in topicMax} onChange={() => toggleTopic(t.id)} /> {t.name}
            </label>
            {t.id in topicMax && (
              <input
                type="number" min="1" max="1000" step="1" className="input-small"
                aria-label={`Max marks for ${t.name}`}
                value={topicMax[t.id]}
                onChange={(e) => setTopicMax((m) => ({ ...m, [t.id]: e.target.value }))}
              />
            )}
          </div>
        ))}
        {errors.topics && <p className="field__error">{errors.topics}</p>}
      </fieldset>

      {serverError && <Alert tone="error">{serverError}</Alert>}
      <div className="actions">
        <Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create and enter marks'}</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
