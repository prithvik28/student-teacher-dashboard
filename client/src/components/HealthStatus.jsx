import { useEffect, useState } from 'react';
import { apiGet } from '../api/client.js';

// Shows whether the backend and database are reachable.
export default function HealthStatus() {
  const [state, setState] = useState({ loading: true, error: null, data: null });

  useEffect(() => {
    let cancelled = false; // avoid updating state after the component disappears
    apiGet('/health')
      .then(({ body }) => {
        if (!cancelled) setState({ loading: false, error: null, data: body.data });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err.message, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, []); // [] = run once, when the component first appears

  if (state.loading) return <p role="status">Checking the server…</p>;
  if (state.error) return <p role="alert" className="status status--bad">Cannot reach the server. {state.error}</p>;

  const dbOk = state.data.database === 'connected';
  return (
    <dl className="status-list">
      <div>
        <dt>Server</dt>
        <dd className="status status--ok">{state.data.server}</dd>
      </div>
      <div>
        <dt>Database</dt>
        <dd className={`status ${dbOk ? 'status--ok' : 'status--bad'}`}>{state.data.database}</dd>
      </div>
    </dl>
  );
}
