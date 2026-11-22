import { useState } from 'react';
import TextField from '../ui/TextField.jsx';
import TextArea from '../ui/TextArea.jsx';
import Button from '../ui/Button.jsx';
import Alert from '../ui/Alert.jsx';
import { toLocalInput } from '../../utils/format.js';

// Used for both "new assignment" and "edit assignment".
// onSubmit receives { title, instructions, dueAt (ISO), publish } and should throw on server errors.
export default function AssignmentForm({ initial, allowPublish, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    instructions: initial?.instructions || '',
    due: initial?.dueAt ? toLocalInput(initial.dueAt) : '',
    publish: false,
    maxMarks: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const found = {};
    if (!form.title.trim()) found.title = 'Enter a title.';
    if (!form.due) found.due = 'Choose a due date and time.';
    else if (form.publish && new Date(form.due) <= new Date()) found.due = 'To publish now, the due date must be in the future.';
    if (form.maxMarks !== '' && !(Number(form.maxMarks) >= 1 && Number(form.maxMarks) <= 1000 && Number.isInteger(Number(form.maxMarks)))) found.maxMarks = 'Use a whole number from 1 to 1000, or leave it empty.';
    if (form.instructions.length > 5000) found.instructions = 'Instructions are too long (5000 characters max).';
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      // new Date("2026-11-05T18:00") is read as LOCAL time (IST on your PC), then sent to the server in UTC.
      await onSubmit({ title: form.title.trim(), instructions: form.instructions.trim(), dueAt: new Date(form.due).toISOString(), publish: form.publish, ...(allowPublish && form.maxMarks !== '' ? { maxMarks: Number(form.maxMarks) } : {}) });
    } catch (err) {
      setServerError(err.message);
      if (err.fields?.dueAt) setErrors({ due: err.fields.dueAt });
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="stack">
      <TextField label="Title" name="title" value={form.title} onChange={set} error={errors.title} maxLength={120} />
      <TextArea label="Instructions" name="instructions" value={form.instructions} onChange={set} error={errors.instructions} maxLength={5000} />
      <TextField label="Due date and time" name="due" type="datetime-local" value={form.due} onChange={set} error={errors.due} />
      {allowPublish && (
        <TextField label="Maximum marks (optional)" name="maxMarks" type="number" value={form.maxMarks} onChange={set} error={errors.maxMarks} />
      )}
      {allowPublish && (
        <label className="checkbox">
          <input type="checkbox" name="publish" checked={form.publish} onChange={set} /> Publish now (students can see it straight away)
        </label>
      )}
      {serverError && <Alert tone="error">{serverError}</Alert>}
      <div className="actions">
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : submitLabel}</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
