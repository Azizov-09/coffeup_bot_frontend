import type { StaffRole } from '../../lib/labels';

export type { StaffRole };

export interface Session {
  readonly id: string;
  readonly displayName: string;
  readonly username: string;
  readonly role: StaffRole;
  readonly branchId: string | null;
  readonly branchName: string | null;
  readonly csrfToken?: string;
  readonly telegramLinked?: boolean | undefined;
  readonly telegramUsername?: string | null | undefined;
}

export interface LoginValues {
  identifier: string;
  password: string;
}

export interface AuthGateway {
  readonly available: boolean;
  restore(signal: AbortSignal): Promise<Session | null>;
  login(values: LoginValues): Promise<Session>;
  logout(): Promise<void>;
  changePassword(values: { currentPassword: string; newPassword: string }): Promise<void>;
}

export class IntegrationUnavailable extends Error {
  constructor() {
    super("Xizmat hozircha ulanmagan. Tizim administratori bilan bog'laning.");
    this.name = 'IntegrationUnavailable';
  }
}

// View models describe UI needs, not a backend DTO. Bind only after reviewing the approved local OpenAPI copy.
export const authGateway: AuthGateway = {
  available: false,
  restore: () => Promise.reject(new IntegrationUnavailable()),
  login: () => Promise.reject(new IntegrationUnavailable()),
  logout: () => Promise.reject(new IntegrationUnavailable()),
  changePassword: () => Promise.reject(new IntegrationUnavailable()),
};

export const homeForRole = (role: StaffRole): string =>
  role === 'BARISTA'
    ? '/oshxona'
    : role === 'WAITER'
      ? '/yangi-buyurtmalar'
      : '/';
