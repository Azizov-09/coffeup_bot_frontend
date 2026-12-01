import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from './lib/query';
import { AuthProvider } from './features/auth/AuthProvider';
import { BusinessProvider } from './features/business/BusinessProvider';
import { authGateway } from './features/auth/model';
import { liveAuthGateway } from './features/auth/liveAuthGateway';
import { businessGateway } from './features/business/model';
import { liveBusinessGateway } from './features/business/liveBusinessGateway';
import { Notifications } from './components/Notifications';
import { App } from './app/App';
import './styles/app.css';

const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing');

const activeAuthGateway = __CONTRACT__.available ? liveAuthGateway : authGateway;
const activeBusinessGateway = __CONTRACT__.available ? liveBusinessGateway : businessGateway;

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <AuthProvider gateway={activeAuthGateway}>
        <BusinessProvider gateway={activeBusinessGateway}>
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
