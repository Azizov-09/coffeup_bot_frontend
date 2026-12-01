import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../lib/query';
import { AuthProvider } from '../features/auth/AuthProvider';
import { BusinessProvider } from '../features/business/BusinessProvider';
import { Notifications } from '../components/Notifications';
import { App } from '../app/App';
import { createFixtureGateways, createInitialFixtureState } from './fixtureGateway';
import '../styles/app.css';

// Isolated E2E test harness only; never bundled into production dist/.
const state = createInitialFixtureState(null);
const gateways = createFixtureGateways(state);

const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <AuthProvider gateway={gateways.authGateway}>
        <BusinessProvider gateway={gateways.businessGateway}>
          <Notifications>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </Notifications>
        </BusinessProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
