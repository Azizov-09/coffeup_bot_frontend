import { z } from 'zod';
import { ApiError, apiRequest } from '../../lib/http';
import { clearCsrfToken, ensureCsrfToken, refreshCsrfToken } from '../../lib/csrf';
import type { AuthGateway, LoginValues, Session } from './model';
import type { components } from '../../types/api.generated';

type UserOut = components['schemas']['UserOut'] & {
  telegram_linked?: boolean | undefined;
  telegram_username?: string | null | undefined;
};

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
  telegram_linked: z.boolean().optional(),
  telegram_username: z.string().nullable().optional(),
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
        decode: raw => userOutSchema.parse(raw),
      });
      const csrfToken = await refreshCsrfToken(signal);
      return toStaffSession(user, csrfToken);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        clearCsrfToken();
        return null;
      }
      throw failure;
    }
  },

  async login(values: LoginValues): Promise<Session> {
    const preCsrf = await ensureCsrfToken();
    const user = await apiRequest('/api/v1/auth/login', {
      method: 'POST',
      csrfToken: preCsrf,
      logicalOperation: 'auth:login',
      body: {
        login: values.identifier.trim(),
        password: values.password,
      },
      decode: raw => userOutSchema.parse(raw),
    });
    const sessionCsrf = await refreshCsrfToken();
    return toStaffSession(user, sessionCsrf);
  },

  async logout(): Promise<void> {
    const csrfToken = await ensureCsrfToken();
    try {
      await apiRequest('/api/v1/auth/logout', {
        method: 'POST',
        csrfToken,
        logicalOperation: 'auth:logout',
        decode: raw => raw,
      });
    } finally {
      clearCsrfToken();
    }
  },

  async changePassword(values: { currentPassword: string; newPassword: string }): Promise<void> {
    const csrfToken = await ensureCsrfToken();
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
  },
};
