import { Link } from 'react-router';
import HealthStatus from '../components/HealthStatus.jsx';

export default function StatusPage() {
  return (
    <main className="container">
      <h1>System status</h1>
      <section className="card" aria-labelledby="health-heading">
        <h2 id="health-heading" className="card__title">Server and database</h2>
        <HealthStatus />
      </section>
      <p><Link to="/login">Back to login</Link></p>
    </main>
  );
}
