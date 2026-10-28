import { useId } from 'react';

export default function TextArea({ label, error, hint, ...rest }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="muted small" id={`${id}-hint`}>{hint}</p>}
      <textarea id={id} rows={5} aria-invalid={error ? 'true' : 'false'} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} {...rest} />
      {error && <p id={`${id}-error`} className="field__error">{error}</p>}
    </div>
  );
}
