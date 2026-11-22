import { useEffect } from 'react';
import Alert from './ui/Alert.jsx';
import { useApi } from '../hooks/useApi.js';

// Dropdown of the class + subject pairs THIS teacher teaches (from the server, so it's always scoped).
// value / onChange use the teaching row object ({ classId, subjectId, className, subjectName, topics, ... }).
// emptyLabel: text of the blank option (e.g. "All my sections" when blank means "everything").
export default function ClassSubjectPicker({ value, onChange, emptyLabel = 'Choose…', autoSelectFirst = false }) {
  const { data, error, loading } = useApi('/me/classes');
  // Optionally pick the first class straight away, so the page shows data without an extra click.
  useEffect(() => {
    if (autoSelectFirst && !value && data?.teaching?.length) onChange(data.teaching[0]);
  }, [autoSelectFirst, value, data, onChange]);
  if (loading) return <p role="status">Loading your classes…</p>;
  if (error) return <Alert tone="error">{error}</Alert>;
  const rows = data?.teaching || [];
  if (rows.length === 0) return <p className="muted">No classes are assigned to you yet.</p>;

  const key = (r) => `${r.classId}:${r.subjectId}`;
  return (
    <div className="field">
      <label htmlFor="class-subject">Class and subject</label>
      <select
        id="class-subject"
        value={value ? key(value) : ''}
        onChange={(e) => onChange(rows.find((r) => key(r) === e.target.value) || null)}
      >
        <option value="">{emptyLabel}</option>
        {rows.map((r) => (
          <option key={key(r)} value={key(r)}>
            {r.className} · {r.subjectName}
          </option>
        ))}
      </select>
    </div>
  );
}
