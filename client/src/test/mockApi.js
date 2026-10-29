import { vi } from 'vitest';

// Replaces fetch with a fake server for tests.
// routes: { 'GET /auth/me': [status, body], ... }
export function mockApi(routes) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
    const method = opts.method || 'GET';
    const path = String(url).replace(/^\/api/, '');
    const route = routes[`${method} ${path}`];
    if (!route) return { ok: false, status: 404, json: async () => ({ success: false, error: { message: 'Route not found' } }) };
    const [status, body] = typeof route === 'function' ? await route(opts) : route;
    return { ok: status < 400, status, json: async () => body };
  });
}

export const studentUser = { _id: 's1', name: 'Aarav Demo', email: 'student1@demo.local', role: 'student', isDemo: true };
export const teacherUser = { _id: 't1', name: 'Asha Rao (demo)', email: 'teacher.maths@demo.local', role: 'teacher', isDemo: true };
export const signedOut = [401, { success: false, error: { message: 'Please sign in.' } }];
export const me = (user) => [200, { success: true, data: { user } }];
