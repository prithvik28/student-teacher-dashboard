// One helper for every call to our backend.
// - credentials: 'include' sends our cookies (the session cookie lives there).
// - For requests that change data, it copies the CSRF cookie into the X-CSRF-Token header.

export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

function readCookie(name) {
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : '';
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-CSRF-Token'] = readCookie('std_csrf');

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?');
  }

  let json = null;
  try {
    json = await res.json();
  } catch {
    throw new ApiError(res.status, 'The server sent an unexpected response.');
  }

  if (!res.ok || json?.success === false) {
    throw new ApiError(res.status, json?.error?.message || 'Something went wrong.', json?.error?.fields);
  }
  return json.data;
}

// Kept for the System status page, which wants to show the 503 body too.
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
