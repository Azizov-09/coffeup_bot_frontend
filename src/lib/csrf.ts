import { z } from 'zod';
import { apiRequest } from './http';

const csrfSchema = z.object({ csrf_token: z.string().min(1) });

let currentCsrfToken: string | undefined;

export function getCsrfToken(): string | undefined {
  return currentCsrfToken;
}

export function setCsrfToken(token: string | undefined) {
  currentCsrfToken = token;
}

export function clearCsrfToken() {
  currentCsrfToken = undefined;
}

export async function refreshCsrfToken(signal?: AbortSignal): Promise<string> {
  const data = await apiRequest('/api/v1/auth/csrf', {
    method: 'GET',
    ...(signal ? { signal } : {}),
    decode: raw => csrfSchema.parse(raw),
  });
  currentCsrfToken = data.csrf_token;
  return data.csrf_token;
}

export async function ensureCsrfToken(signal?: AbortSignal): Promise<string> {
  if (currentCsrfToken) return currentCsrfToken;
  return refreshCsrfToken(signal);
}
