import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import RequireAuth from '../components/RequireAuth';
import { AuthContext } from '../context/AuthContext';

const renderAt = (user, admin = false) =>
  render(
    <AuthContext.Provider value={{ user, ready: true }}>
      <MemoryRouter initialEntries={['/secret']}>
        <Routes>
          <Route path="/secret" element={<RequireAuth admin={admin}><p>secret page</p></RequireAuth>} />
          <Route path="/login" element={<p>login page</p>} />
          <Route path="/" element={<p>home page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

describe('<RequireAuth />', () => {
  it('sends guests to the login page', () => {
    renderAt(null);
    expect(screen.getByText('login page')).toBeInTheDocument();
  });
  it('lets signed-in users through', () => {
    renderAt({ name: 'A', role: 'user' });
    expect(screen.getByText('secret page')).toBeInTheDocument();
  });
  it('keeps customers out of admin pages', () => {
    renderAt({ name: 'A', role: 'user' }, true);
    expect(screen.getByText('home page')).toBeInTheDocument();
  });
  it('lets admins into admin pages', () => {
    renderAt({ name: 'A', role: 'admin' }, true);
    expect(screen.getByText('secret page')).toBeInTheDocument();
  });
});
