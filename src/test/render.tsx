import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AuthProvider } from '../features/auth/AuthProvider';
import type { AuthGateway, StaffRole } from '../features/auth/model';
import { BusinessProvider } from '../features/business/BusinessProvider';
import { Notifications } from '../components/Notifications';
import { createQueryClient } from '../lib/query';
import { authFixture } from './fixtures';
export function renderApp(ui: ReactNode, options: { role?: StaffRole | null; path?: string; gateway?: AuthGateway } = {}) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false }, mutations: { retry: false } });
  const result = render(<QueryClientProvider client={client}><AuthProvider gateway={options.gateway ?? authFixture(options.role ?? null)}><BusinessProvider><Notifications><MemoryRouter initialEntries={[options.path ?? '/']}>{ui}</MemoryRouter></Notifications></BusinessProvider></AuthProvider></QueryClientProvider>);
  return { ...result, client };
}
