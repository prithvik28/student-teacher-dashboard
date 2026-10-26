import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <main className="container">
      <h1>Page not found</h1>
      <p className="muted">The address may be mistyped, or the page has moved.</p>
      <Link to="/login">Go to login</Link>
    </main>
  );
}
