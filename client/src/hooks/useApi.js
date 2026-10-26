import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

// Loads data from a GET endpoint and tracks loading / error / data.
// Usage: const { data, error, loading } = useApi('/me/classes');
export function useApi(path) {
  const [state, setState] = useState({ loading: true, error: null, data: null });

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, error: null, data: null });
    apiRequest(path)
      .then((data) => !cancelled && setState({ loading: false, error: null, data }))
      .catch((err) => !cancelled && setState({ loading: false, error: err.message, data: null }));
    return () => {
      cancelled = true;
    };
  }, [path]);

  return state;
}
