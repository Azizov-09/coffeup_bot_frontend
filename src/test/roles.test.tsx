import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../app/App';
import { navigationFor, canAccess } from '../app/navigation';
import { renderApp } from './render';
import { DeliveryLocation } from '../components/DeliveryLocation';
import { useAuth } from '../features/auth/authContext';
function LocationFixture() { const { loading } = useAuth(); return loading ? null : <DeliveryLocation address="Test-only address" latitude={41.3} longitude={69.2} phone="+998 90 123 45 67"/>; }
describe('Role permissions — test identities only', () => {
  it('keeps barista navigation free of private and financial routes', () => {
    expect(navigationFor('BARISTA').map(item => item.path)).toEqual(['/oshxona', '/profil']);
    expect(canAccess('BARISTA', '/tolovlar')).toBe(false);
    expect(canAccess('OPERATOR', '/sozlamalar')).toBe(false);
    expect(canAccess('OPERATOR', '/buyurtmalar/order-id')).toBe(true);
    expect(navigationFor('WAITER').map(item => item.path)).toEqual([
      '/yangi-buyurtmalar',
      '/faol-buyurtmalar',
      '/mijozlar',
      '/yetkazib-berish',
      '/profil',
    ]);
    expect(canAccess('WAITER', '/buyurtmalar/order-id')).toBe(true);
    expect(canAccess('WAITER', '/tolovlar')).toBe(false);
    expect(canAccess('WAITER', '/hisobotlar')).toBe(false);
  });
  it.each(['/tolovlar', '/xodimlar', '/mijozlar', '/hisobotlar', '/sozlamalar'])('blocks a direct barista route: %s', async path => {
    renderApp(<App/>, { role: 'BARISTA', path });
    expect(await screen.findByRole('heading', { name: /Bu sahifaga ruxsat yo.q/ })).toBeInTheDocument();
  });
  it.each(['/tolovlar', '/xodimlar', '/hisobotlar', '/sozlamalar'])('blocks a direct waiter route: %s', async path => {
    renderApp(<App/>, { role: 'WAITER', path });
    expect(await screen.findByRole('heading', { name: /Bu sahifaga ruxsat yo.q/ })).toBeInTheDocument();
  });
  it.each(navigationFor('ADMIN').map(item => [item.path, item.label]))('renders each administrator route: %s', async (path, label) => {
    renderApp(<App/>, { role: 'ADMIN', path });
    expect(await screen.findByRole('heading', { name: label })).toBeInTheDocument();
  });
  it('shows real unavailable states without production KPIs or fake orders', async () => {
    renderApp(<App/>, { role: 'ADMIN' });
    expect(await screen.findByText('Ulanish kutilmoqda')).toBeInTheDocument();
    expect(screen.queryByText(/test-only-order/)).not.toBeInTheDocument();
    expect(screen.queryByText('0 UZS')).not.toBeInTheDocument();
  });
  it('renders safe map links for an operator', async () => {
    renderApp(<LocationFixture/>, { role: 'OPERATOR' });
    expect(await screen.findByRole('link', { name: 'Google Maps' })).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=41.3%2C69.2');
    expect(screen.getByRole('link', { name: 'Yandex Maps' })).toHaveAttribute('rel', 'noopener noreferrer');
  });
  it('never renders a location component for a barista', async () => {
    renderApp(<><LocationFixture/><App/></>, { role: 'BARISTA' });
    await screen.findByRole('heading', { name: 'Tayyorlash oynasi' });
    expect(screen.queryByText('Test-only address')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Google Maps' })).not.toBeInTheDocument();
  });
});
