import { screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../app/App';
import { renderApp } from './render';
import { authFixture, sessionFixture } from './fixtures';
import { authGateway } from '../features/auth/model';
import { apiRequest } from '../lib/http';
import { z } from 'zod';
describe('Authentication UI — isolated gateway fixtures', () => {
  it('keeps production login unavailable without an approved adapter', async () => {
    renderApp(<App/>, { path: '/kirish', gateway: authGateway });
    expect(await screen.findByText('Tizim ulanishi kutilmoqda')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tizimga kirish' })).toBeDisabled();
    expect(localStorage.length).toBe(0);
  });
  it('validates both fields without sending a request and toggles password visibility', async () => {
    const gateway = { ...authFixture(null), login: vi.fn() };
    const user = userEvent.setup();
    renderApp(<App/>, { path: '/kirish', gateway });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tizimga kirish' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Tizimga kirish' }));
    expect(await screen.findByText('Parolni kiriting.')).toBeInTheDocument();
    expect(gateway.login).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Parol', { exact: true }), 'test-only-value');
    await user.click(screen.getByRole('button', { name: /Parolni ko.rsatish/ }));
    expect(screen.getByLabelText('Parol', { exact: true })).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Parolni yashirish' }));
    expect(screen.getByLabelText('Parol', { exact: true })).toHaveAttribute('type', 'password');
  });
  it('shows authentication errors and clears the submitted password', async () => {
    const user = userEvent.setup(); renderApp(<App/>, { path: '/kirish' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tizimga kirish' })).toBeEnabled());
    await user.type(screen.getByLabelText('Telefon yoki foydalanuvchi nomi'), 'test-user');
    await user.type(screen.getByLabelText('Parol', { exact: true }), 'test-only-value');
    await user.click(screen.getByRole('button', { name: 'Tizimga kirish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sinov: kirish rad etildi.');
    expect(screen.getByLabelText('Parol', { exact: true })).toHaveValue('');
  });
  it('redirects a successful barista login and prevents a duplicate login', async () => {
    let resolve: ((session: ReturnType<typeof sessionFixture>) => void) | undefined;
    const gateway = { ...authFixture(null), login: vi.fn(() => new Promise<ReturnType<typeof sessionFixture>>(done => { resolve = done; })) };
    const user = userEvent.setup(); renderApp(<App/>, { path: '/kirish', gateway });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tizimga kirish' })).toBeEnabled());
    await user.type(screen.getByLabelText('Telefon yoki foydalanuvchi nomi'), 'test-user');
    await user.type(screen.getByLabelText('Parol', { exact: true }), 'test-only-value');
    await user.dblClick(screen.getByRole('button', { name: 'Tizimga kirish' }));
    expect(gateway.login).toHaveBeenCalledTimes(1);
    await act(async () => { resolve?.(sessionFixture('BARISTA')); });
    expect(await screen.findByRole('heading', { name: 'Tayyorlash oynasi' })).toBeInTheDocument();
  });
  it('clears sensitive cached data after logout', async () => {
    const { client } = renderApp(<App/>, { role: 'ADMIN' });
    await screen.findByRole('heading', { name: 'Bosh sahifa' });
    client.setQueryData(['private-customer-test'], { confidential: true });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Hisobdan chiqish' }));
    expect(await screen.findByRole('heading', { name: 'Xush kelibsiz.' })).toBeInTheDocument();
    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });
  it('expires the session on HTTP 401 and clears private queries', async () => {
    const { client } = renderApp(<App/>, { role: 'OPERATOR' });
    await screen.findByRole('heading', { name: 'Bosh sahifa' });
    client.setQueryData(['private-order-test'], { confidential: true });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })));
    await act(async () => { await expect(apiRequest('/api/v1/test-only', { decode: z.unknown().parse })).rejects.toMatchObject({ status: 401 }); });
    expect(await screen.findByText('Sessiyangiz tugadi. Davom etish uchun qayta kiring.')).toBeInTheDocument();
    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });
  it('protects direct resource URLs when signed out', async () => {
    renderApp(<App/>, { path: '/tolovlar' });
    expect(await screen.findByRole('heading', { name: 'Xush kelibsiz.' })).toBeInTheDocument();
  });
});
