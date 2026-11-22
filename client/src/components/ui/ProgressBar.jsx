// A horizontal progress bar with an accessible value. tone = mint (default) | sky | lav.
export default function ProgressBar({ value, label, tone = 'mint' }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={`progress progress--${tone}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)} aria-label={label}>
      <div className="progress__bar" style={{ width: `${v}%` }} />
    </div>
  );
}
