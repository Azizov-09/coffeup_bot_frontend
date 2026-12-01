import { describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../../test/renderApp';
import { TEST_SESSIONS } from '../../test/fixtureGateway';
import { canAccess, navigationFor } from '../../app/navigation';

describe('authentication, role navigation, and security boundaries', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('shows unavailable notice and disables submit when backend contract is not connected', async () => {
    renderApp({ initialRoute: '/kirish', available: false });
    expect(await screen.findByText(/Tizim ulanishi kutilmoqda/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tizimga kirish/i })).toBeDisabled();
  });

  it('validates login fields, toggles password visibility, shows auth errors, and redirects by role without localStorage tokens', async () => {
    const user = userEvent.setup();
    renderApp({ initialRoute: '/kirish', available: true });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Tizimga kirish/i })).toBeEnabled(),
    );

    // Empty validation
    await user.click(screen.getByRole('button', { name: /Tizimga kirish/i }));
    expect(await screen.findByText(/Telefon yoki foydalanuvchi nomini kiriting/i)).toBeInTheDocument();

    // Password toggle
    const pwdInput = screen.getByLabelText('Parol') as HTMLInputElement;
    expect(pwdInput.type).toBe('password');
    await user.click(screen.getByRole('button', { name: /Parolni ko'rsatish/i }));
    expect(pwdInput.type).toBe('text');

    // Wrong credentials error
    await user.type(screen.getByLabelText(/Telefon yoki foydalanuvchi nomi/i), 'barista');
    await user.type(pwdInput, 'wrong');
    await user.click(screen.getByRole('button', { name: /Tizimga kirish/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/noto‘g‘ri/i);

    // Barista login redirects to /oshxona
    await user.type(pwdInput, 'Barista123!');
    await user.click(screen.getByRole('button', { name: /Tizimga kirish/i }));
    expect(await screen.findByRole('heading', { name: 'Tayyorlash oynasi' })).toBeInTheDocument();

    // Never stores tokens in localStorage
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('blocks unauthorized roles from restricted routes and enforces logout cache clearing', async () => {
    const user = userEvent.setup();
    const { queryClient } = renderApp({
      initialRoute: '/sozlamalar',
      session: TEST_SESSIONS.barista,
    });

    expect(await screen.findByText(/Bu sahifaga ruxsat yo'q/i)).toBeInTheDocument();

    // Verify navigation and permission guard boundaries
    expect(navigationFor('ADMIN')).toHaveLength(17); // 16 admin items + profile
    expect(navigationFor('OPERATOR')).toHaveLength(8); // 7 operator items + profile
    expect(navigationFor('BARISTA').map(i => i.path)).toEqual(['/oshxona', '/profil']);

    expect(canAccess('BARISTA', '/tolovlar')).toBe(false);
    expect(canAccess('BARISTA', '/hisobotlar')).toBe(false);
    expect(canAccess('BARISTA', '/xodimlar')).toBe(false);
    expect(canAccess('OPERATOR', '/sozlamalar')).toBe(false);
    expect(canAccess('OPERATOR', '/tolovlar')).toBe(true);

    // Navigate home -> /oshxona and logout
    await user.click(screen.getByRole('link', { name: /Bosh sahifaga qaytish/i }));
    expect(await screen.findByRole('heading', { name: 'Tayyorlash oynasi' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Hisobdan chiqish/i }));
    expect(await screen.findByRole('heading', { name: /Xush kelibsiz/i })).toBeInTheDocument();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
