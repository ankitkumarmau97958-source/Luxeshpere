import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Login from '../pages/Login';
import { AuthContext } from '../context/AuthContext';

const renderLogin = (login) =>
  render(
    <AuthContext.Provider value={{ user: null, ready: true, login }}>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<p>home page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

describe('<Login />', () => {
  it('validates empty fields without calling the API', async () => {
    const login = vi.fn();
    renderLogin(login);
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter your email and password/i);
    expect(login).not.toHaveBeenCalled();
  });

  it('logs in and redirects home', async () => {
    const login = vi.fn().mockResolvedValue({ role: 'user' });
    renderLogin(login);
    await userEvent.type(screen.getByLabelText(/email/i), 'a@b.com');
    await userEvent.type(screen.getByLabelText(/^password/i), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(login).toHaveBeenCalledWith('a@b.com', 'secret123');
    expect(await screen.findByText('home page')).toBeInTheDocument();
  });

  it('shows the server error message', async () => {
    const login = vi.fn().mockRejectedValue({ response: { data: { message: 'Invalid email or password' } } });
    renderLogin(login);
    await userEvent.type(screen.getByLabelText(/email/i), 'a@b.com');
    await userEvent.type(screen.getByLabelText(/^password/i), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('can reveal the password', async () => {
    renderLogin(vi.fn());
    const pw = screen.getByLabelText(/^password/i);
    expect(pw).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(pw).toHaveAttribute('type', 'text');
  });
});
