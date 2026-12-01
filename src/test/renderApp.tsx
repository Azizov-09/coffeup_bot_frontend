import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../features/auth/AuthProvider';
import { BusinessProvider } from '../features/business/BusinessProvider';
import { Notifications } from '../components/Notifications';
import { App } from '../app/App';
import { createFixtureGateways, createInitialFixtureState } from './fixtureGateway';
import type { Session } from '../features/auth/model';

export function renderApp(options: {
  initialRoute?: string;
  session?: Session | null;
  available?: boolean;
} = {}) {
  const { initialRoute = '/', session = null, available = true } = options;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const state = createInitialFixtureState(session);
  const gateways = createFixtureGateways(state);

  const authGateway = available ? gateways.authGateway : undefined;
  const businessGateway = available ? gateways.businessGateway : undefined;

  const result = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider {...(authGateway ? { gateway: authGateway } : {})}>
        <BusinessProvider {...(businessGateway ? { gateway: businessGateway } : {})}>
          <Notifications>
            <MemoryRouter initialEntries={[initialRoute]}>
              <App />
            </MemoryRouter>
          </Notifications>
        </BusinessProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );

  return { ...result, queryClient, state, gateways };
}
