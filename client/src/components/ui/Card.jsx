// A white box with a heading. Used for every dashboard section.
export default function Card({ title, children }) {
  return (
    <section className="card" aria-label={title}>
      {title && <h2 className="card__title">{title}</h2>}
      {children}
    </section>
  );
}
