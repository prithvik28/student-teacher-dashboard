// What we show when there is no data yet, instead of fake numbers.
export default function EmptyState({ message, hint }) {
  return (
    <div className="empty">
      <p className="empty__message">{message}</p>
      {hint && <p className="empty__hint">{hint}</p>}
    </div>
  );
}
