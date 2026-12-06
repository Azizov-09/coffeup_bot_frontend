import { z } from 'zod';
import { ApiError, apiRequest, finishLogicalOperation } from '../../lib/http';
import { clearCsrfToken, ensureCsrfToken, refreshCsrfToken } from '../../lib/csrf';
import type { AuthGateway, LoginValues, Session } from './model';
import type { components } from '../../types/api.generated';

type UserOut = components['schemas']['UserOut'];

const userOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  login: z.string().nullable(),
  role: z.enum(['CUSTOMER', 'ADMIN', 'OPERATOR', 'BARISTA', 'WAITER']),
  active: z.boolean(),
  marketing_consent: z.boolean().optional().default(false),
  bonus_balance: z.number().int().optional().default(0),
  telegram_linked: z.boolean().optional().default(false),
  telegram_username: z.string().nullable().optional().default(null),
});

function toStaffSession(user: UserOut, csrfToken?: string): Session {
  if (user.role === 'CUSTOMER') {
    throw new ApiError(403, 'Bu panel faqat xodimlar (Administrator, Operator, Barista, Ofitsiant) uchun.');
  }
  return {
    id: user.id,
    displayName: user.name,
    username: user.login ?? user.phone ?? user.id,
    role: user.role,
    branchId: null,
    branchName: null,
    ...(csrfToken ? { csrfToken } : {}),
    ...(user.telegram_linked !== undefined ? { telegramLinked: user.telegram_linked } : {}),
    ...(user.telegram_username !== undefined ? { telegramUsername: user.telegram_username } : {}),
  };
}

export const liveAuthGateway: AuthGateway = {
  available: true,

  async restore(signal: AbortSignal): Promise<Session | null> {
    try {
      const user = await apiRequest('/api/v1/auth/me', {
        method: 'GET',
        signal,
        suppressSessionExpiry: true,
        decode: raw => userOutSchema.parse(raw),
      });
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const preview = toStaffSession(user);
      const csrfToken = await refreshCsrfToken(signal, 'authenticated');
      return { ...preview, csrfToken };
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        clearCsrfToken();
        return null;
      }
      if (failure instanceof Error && failure.message.includes('faqat xodimlar')) {
        clearCsrfToken();
      }
      throw failure;
    }
  },

  async login(values: LoginValues): Promise<Session> {
    const preCsrf = await refreshCsrfToken(undefined, 'anonymous');
    let user;
    try {
      user = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        csrfToken: preCsrf,
        logicalOperation: 'auth:login',
        suppressSessionExpiry: true,
        body: {
          login: values.identifier.trim(),
          password: values.password,
        },
        decode: raw => userOutSchema.parse(raw),
      });
    } finally {
      clearCsrfToken();
      finishLogicalOperation('auth:login');
    }
    const preview = toStaffSession(user);
    const sessionCsrf = await refreshCsrfToken(undefined, 'authenticated');
    return { ...preview, csrfToken: sessionCsrf };
  },

  async logout(): Promise<void> {
    try {
      const csrfToken = await ensureCsrfToken(undefined, 'authenticated');
      await apiRequest('/api/v1/auth/logout', {
        method: 'POST',
        csrfToken,
        logicalOperation: 'auth:logout',
        suppressSessionExpiry: true,
        decode: raw => raw,
      });
    } finally {
      clearCsrfToken();
      finishLogicalOperation('auth:logout');
    }
  },

  async changePassword(values: { currentPassword: string; newPassword: string }): Promise<void> {
    const csrfToken = await ensureCsrfToken(undefined, 'authenticated');
    try {
      await apiRequest('/api/v1/auth/change-password', {
        method: 'POST',
        csrfToken,
        logicalOperation: 'auth:change-password',
        body: {
          current_password: values.currentPassword,
          new_password: values.newPassword,
        },
        decode: raw => raw,
      });
    } finally {
      clearCsrfToken();
      finishLogicalOperation('auth:change-password');
    }
  },
};
