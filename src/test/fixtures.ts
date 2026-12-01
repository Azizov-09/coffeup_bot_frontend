import type { AuthGateway, Session, StaffRole } from '../features/auth/model';
import { IntegrationUnavailable } from '../features/auth/model';
// Test/dev-only identity, never imported by the production entry or returned by a production adapter.
export function sessionFixture(role: StaffRole): Session { return { id: 'test-only-staff', displayName: 'Sinov xodimi', username: 'test-only-user', branchId: 'test-only-branch', role, branchName: 'Sinov filiali' }; }
export function authFixture(role: StaffRole | null): AuthGateway { return {
  available: true,
  restore: async () => role ? sessionFixture(role) : null,
  login: async () => { throw new Error('Sinov: kirish rad etildi.'); },
  logout: async () => undefined,
  changePassword: async () => { throw new IntegrationUnavailable(); },
}; }
