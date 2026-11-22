import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { mockApi, studentUser, me } from './test/mockApi.js';

afterEach(() => vi.restoreAllMocks());
const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><AuthProvider><App /></AuthProvider></MemoryRouter>);

const base = (mode = 'demo', items = []) => ({
  'GET /auth/me': me(studentUser),
  'GET /assistant/options': [200, { success: true, data: { mode, subjects: [{ id: 'm1', name: 'Mathematics', code: 'MATH201' }] } }],
  'GET /assistant/history': [200, { success: true, data: { items } }],
});

describe('AI doubt assistant page', () => {
  it('shows the safety notice and demo mode', async () => {
    mockApi(base('demo'));
    renderAt('/student/assistant');
    expect(await screen.findByText(/Answers are AI-generated and can be wrong/)).toBeInTheDocument();
    expect(await screen.findByText('Demo mode:')).toBeInTheDocument();
  });

  it('asks with a subject and shows the answer as plain text', async () => {
    let sent;
    mockApi({
      ...base('openai'),
      'POST /assistant/ask': (opts) => {
        sent = JSON.parse(opts.body);
        return [200, { success: true, data: { question: sent.question, answer: '<img src=x onerror=alert(1)> Step 1: power rule.', mode: 'openai', redacted: false } }];
      },
    });
    const { container } = renderAt('/student/assistant');
    expect(await screen.findByRole('option', { name: 'Mathematics' })).toBeInTheDocument();
    expect(screen.queryByText('Demo mode:')).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('Subject (optional)'), 'm1');
    await userEvent.type(screen.getByLabelText('Your question'), 'Why is d/dx of x^2 equal to 2x?');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText(/Step 1: power rule/)).toBeInTheDocument();
    expect(sent).toEqual({ question: 'Why is d/dx of x^2 equal to 2x?', subjectId: 'm1', tutorMode: 'general' });
    expect(container.querySelector('img')).toBeNull(); // AI text is never turned into HTML
  });

  it('blocks very short questions before sending', async () => {
    const spy = mockApi(base());
    renderAt('/student/assistant');
    await userEvent.type(await screen.findByLabelText('Your question'), 'hi');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(screen.getByText(/at least 5 characters/)).toBeInTheDocument();
    expect(spy.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(false);
  });

  it('shows server messages such as the hourly limit', async () => {
    mockApi({ ...base(), 'POST /assistant/ask': [429, { success: false, error: { message: 'You have reached the limit of AI questions for this hour.' } }] });
    renderAt('/student/assistant');
    await userEvent.type(await screen.findByLabelText('Your question'), 'What is momentum?');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText(/limit of AI questions/)).toBeInTheDocument();
  });

  it('lists history and can clear it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    let cleared = false;
    mockApi({
      ...base('demo'),
      'GET /assistant/history': () => [200, { success: true, data: { items: cleared ? [] : [{ id: 'q1', question: 'What is a limit?', answer: 'A limit is…', mode: 'demo', subjectName: 'Mathematics', createdAt: new Date().toISOString() }] } }],
      'DELETE /assistant/history': () => { cleared = true; return [200, { success: true, data: { deleted: 1 } }]; },
    });
    renderAt('/student/assistant');
    expect(await screen.findByText('What is a limit?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear my history' }));
    expect(await screen.findByText('No questions yet.')).toBeInTheDocument();
  });
});
