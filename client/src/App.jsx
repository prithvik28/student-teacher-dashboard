import HealthStatus from './components/HealthStatus.jsx';

export default function App() {
  return (
    <main className="container">
      <h1>Student–Teacher Dashboard</h1>
      <p className="muted">Milestone 1: checking that the frontend, backend and database are connected.</p>
      <section aria-labelledby="health-heading" className="card">
        <h2 id="health-heading">System status</h2>
        <HealthStatus />
      </section>
    </main>
  );
}
