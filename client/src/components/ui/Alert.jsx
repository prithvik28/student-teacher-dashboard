// A message box. tone = 'info' | 'success' | 'error'.
// role="alert" makes screen readers announce errors immediately; "status" is polite.
export default function Alert({ tone = 'info', children }) {
  return (
    <div className={`alert alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
