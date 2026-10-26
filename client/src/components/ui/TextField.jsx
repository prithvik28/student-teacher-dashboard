import { useId } from 'react';

// A labelled input with an optional error message.
// useId() gives a unique id so the <label> and error text are linked to the input
// (screen readers then read the label and the error aloud).
export default function TextField({ label, error, type = 'text', ...rest }) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? errorId : undefined}
        {...rest}
      />
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}
