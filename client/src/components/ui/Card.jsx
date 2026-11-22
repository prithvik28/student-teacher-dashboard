import Icon from './Icon.jsx';

// A white box with a heading. Used for every dashboard section.
// icon (optional) shows a small line icon before the title; tone tints the card (lav | mint | sky | peach).
export default function Card({ title, icon, tone, action, children, className = '' }) {
  return (
    <section className={`card${tone ? ` card--${tone}` : ''} ${className}`} aria-label={title}>
      {(title || action) && (
        <div className="card__header">
          {title && <h2 className="card__title">{icon && <Icon name={icon} />}{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
