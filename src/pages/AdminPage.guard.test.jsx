import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AdminPage from './AdminPage';

const auth = vi.hoisted(() => ({ user: null }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('@/services/adminService', () => ({
  default: new Proxy({}, { get: () => vi.fn(() => new Promise(() => {})) }),
}));

function show() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/dashboard" element={<p>dashboard</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('the admin page guard', () => {
  it('waits for the signed-in user on a reload instead of leaving', () => {
    auth.user = null;
    show();
    expect(screen.queryByText('dashboard')).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('sends someone who is not an admin to the dashboard', () => {
    auth.user = { id: 'u1', system_role: 'user' };
    show();
    expect(screen.getByText('dashboard')).toBeTruthy();
  });
});
