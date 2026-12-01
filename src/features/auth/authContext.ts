import { createContext, useContext } from 'react';
import type { AuthGateway, LoginValues, Session } from './model';

export interface AuthState {
  session: Session | null;
  loading: boolean;
  expired: boolean;
  error: unknown;
  available: boolean;
  login: (values: LoginValues) => Promise<Session>;
  logout: () => Promise<void>;
  changePassword: AuthGateway['changePassword'];
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('AuthProvider talab qilinadi.');
  }
  return value;
}
