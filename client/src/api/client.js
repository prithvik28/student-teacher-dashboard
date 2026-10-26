// One small helper for every call to our backend.
// credentials: 'include' sends cookies (we'll need that for login in M3).
export async function apiGet(path) {
  const res = await fetch(`/api${path}`, { credentials: 'include' });
  let body = null;
  try {
    body = await res.json();
  } catch {
    throw new Error('The server did not return JSON. Is the backend running?');
  }
  return { ok: res.ok, status: res.status, body };
}
