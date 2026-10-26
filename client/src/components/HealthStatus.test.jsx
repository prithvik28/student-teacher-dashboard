import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import HealthStatus from './HealthStatus.jsx';

afterEach(() => vi.restoreAllMocks());

describe('HealthStatus', () => {
  it('shows server and database status from the API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { server: 'running', database: 'connected' } }),
    });
    render(<HealthStatus />);
    expect(screen.getByRole('status')).toHaveTextContent('Checking the server');
    expect(await screen.findByText('connected')).toBeInTheDocument();
  });

  it('shows an error when the server cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));
    render(<HealthStatus />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });
});
