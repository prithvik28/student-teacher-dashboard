import { vi } from 'vitest';

// Replaces fetch with a fake server for tests.
// routes: { 'GET /auth/me': [status, body], ... }
// Empty answers for the newer widgets (notification bell, planner, remedial) so older tests don't need them.
const emptyNotes = [200, { success: true, data: { items: [], total: 0, unreadCount: 0, page: 1, pages: 1 } }];
export const DEFAULT_ROUTES = {
  'GET /notifications?limit=1': emptyNotes,
  'GET /notifications?limit=4': emptyNotes,
  'GET /notifications?limit=5': emptyNotes,
  'GET /study-tasks': [200, { success: true, data: { today: '2026-11-22', from: '2026-11-16', to: '2026-11-22', tasks: [], progress: { weekTotal: 0, weekDone: 0, weekPercent: 0, minutesDone: 0, todayTotal: 0, todayDone: 0, dailyGoalMinutes: 60, todayMinutesDone: 0, streakDays: 0 } } }],
  'GET /remedial/me': [200, { success: true, data: { weakTopics: [], improveTopics: [], assignments: [], thresholds: { strongMin: 80, satisfactoryMin: 60, remedialBelow: 40 } } }],
};

export function mockApi(routes) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
    const method = opts.method || 'GET';
    const path = String(url).replace(/^\/api/, '');
    const route = routes[`${method} ${path}`] || DEFAULT_ROUTES[`${method} ${path}`];
    if (!route) return { ok: false, status: 404, json: async () => ({ success: false, error: { message: 'Route not found' } }) };
    const [status, body] = typeof route === 'function' ? await route(opts) : route;
    return { ok: status < 400, status, json: async () => body };
  });
}

export const studentUser = { _id: 's1', name: 'Aarav Demo', email: 'student1@demo.local', role: 'student', isDemo: true };
export const teacherUser = { _id: 't1', name: 'Asha Rao (demo)', email: 'teacher.maths@demo.local', role: 'teacher', isDemo: true };
export const signedOut = [401, { success: false, error: { message: 'Please sign in.' } }];
export const me = (user) => [200, { success: true, data: { user } }];
