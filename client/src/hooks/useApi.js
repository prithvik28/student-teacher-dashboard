import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

// Loads data from a GET endpoint and tracks loading / error / data.
// Usage: const { data, error, loading, reload } = useApi('/me/classes');
// Pass null as the path to load nothing yet (e.g. until the user picks a class).
export function useApi(path) {
  const [state, setState] = useState({ loading: Boolean(path), error: null, data: null });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!path) {
      setState({ loading: false, error: null, data: null });
      return undefined;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    apiRequest(path)
      .then((data) => !cancelled && setState({ loading: false, error: null, data }))
      .catch((err) => !cancelled && setState({ loading: false, error: err.message, data: null }));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  return { ...state, reload };
}
