import { z } from 'zod';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly requestId: string | null = null,
    public readonly code: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const messages: Readonly<Record<number, string>> = {
  400: "So'rov ma'lumotlarini tekshiring.",
  401: 'Sessiya tugadi. Qayta kiring.',
  403: "Bu amal uchun ruxsat yo'q.",
  404: "Ma'lumot topilmadi.",
  409: "Ma'lumot o'zgargan. Sahifani yangilang.",
  422: "Kiritilgan ma'lumotlarni tekshiring.",
  429: "So'rovlar soni oshib ketdi. Biroz kuting.",
};

const errorSchema = z
  .object({
    code: z.string().optional(),
    detail: z
      .union([
        z.string(),
        z.array(z.object({ msg: z.string().optional() }).passthrough()),
      ])
      .optional(),
    message: z.string().optional(),
  })
  .passthrough();

const logicalKeys = new Map<string, string>();
const pending = new Set<string>();
let expireSession: (() => void) | undefined;
let clearInvalidCsrf: (() => void) | undefined;

export function setSessionExpiryHandler(handler: (() => void) | undefined) {
  expireSession = handler;
}

export function setCsrfInvalidHandler(handler: (() => void) | undefined) {
  clearInvalidCsrf = handler;
}

export function clearRequestState() {
  logicalKeys.clear();
  pending.clear();
}

export function idempotencyKey(logicalOperation: string): string {
  const previous = logicalKeys.get(logicalOperation);
  if (previous) return previous;
  const key = crypto.randomUUID();
  logicalKeys.set(logicalOperation, key);
  return key;
}

export function finishLogicalOperation(logicalOperation: string) {
  logicalKeys.delete(logicalOperation);
}

export function validateApiPath(path: string): string {
  const decoded = decodeURIComponent(path);
  if (
    !/^\/api\/v1(?:\/|$)/.test(path) ||
    /[\\#\r\n]/.test(decoded) ||
    decoded.split(/[/?]/).includes('..') ||
    new URL(path, window.location.origin).origin !== window.location.origin
  ) {
    throw new ApiError(0, 'Xavfsiz API manzili talab qilinadi.');
  }
  return path;
}

interface RequestOptions<T> {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  csrfToken?: string;
  logicalOperation?: string;
  signal?: AbortSignal;
  suppressSessionExpiry?: boolean;
  decode: (value: unknown) => T;
}

export async function apiRequest<T>(path: string, options: RequestOptions<T>): Promise<T> {
  validateApiPath(path);
  const method = options.method ?? 'GET';
  const mutation = method !== 'GET';
  if (mutation && !options.csrfToken) {
    throw new ApiError(0, 'Xavfsizlik tokeni mavjud emas. Qayta kiring.');
  }
  if (mutation && !options.logicalOperation) {
    throw new ApiError(0, 'Amal identifikatori talab qilinadi.');
  }
  const operation = options.logicalOperation;
  if (operation && pending.has(operation)) {
    throw new ApiError(409, 'Bu amal allaqachon bajarilmoqda.');
  }
  const headers = new Headers({ Accept: 'application/json' });
  if (mutation && options.csrfToken && operation) {
    headers.set('X-CSRF-Token', options.csrfToken);
    headers.set('Idempotency-Key', idempotencyKey(operation));
  }
  let requestBody: BodyInit | undefined;
  if (options.formData !== undefined) {
    requestBody = options.formData;
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    requestBody = JSON.stringify(options.body);
  }
  if (operation) pending.add(operation);
  try {
    let response: Response;
    try {
      response = await fetch(path, {
        method,
        headers,
        credentials: 'include',
        cache: 'no-store',
        redirect: 'error',
        ...(requestBody !== undefined ? { body: requestBody } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      throw new ApiError(0, "Server bilan aloqa yo'q. Ulanishni tekshiring.");
    }
    if (!response.ok) {
      const parsed = errorSchema.safeParse(await response.json().catch(() => null));
      const errorCode = parsed.success ? parsed.data.code ?? null : null;
      const fallback =
        response.status >= 500
          ? "Serverda xatolik. Keyinroq qayta urinib ko'ring."
          : messages[response.status] ?? "So'rov bajarilmadi.";
      const detailMessage = parsed.success
        ? typeof parsed.data.detail === 'string'
          ? parsed.data.detail
          : Array.isArray(parsed.data.detail)
            ? parsed.data.detail
                .map(item => item.msg)
                .filter((msg): msg is string => typeof msg === 'string' && msg.length > 0)
                .join('; ')
            : undefined
        : undefined;
      const message =
        (parsed.success ? parsed.data.message : undefined) ||
        detailMessage ||
        fallback;
      if (response.status === 401 && !options.suppressSessionExpiry) {
        clearInvalidCsrf?.();
        expireSession?.();
      } else if (
        response.status === 403 &&
        (errorCode === 'CSRF_INVALID' || /xavfsizlik tokeni|csrf/i.test(message))
      ) {
        clearInvalidCsrf?.();
      }
      throw new ApiError(
        response.status,
        message.slice(0, 500),
        response.headers.get('X-Request-ID'),
        errorCode,
      );
    }
    const raw: unknown = response.status === 204 ? null : await response.json();
    try {
      return options.decode(raw);
    } catch {
      throw new ApiError(0, 'API javobi tasdiqlangan shartnomaga mos kelmadi.');
    }
  } finally {
    if (operation) pending.delete(operation);
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Kutilmagan xatolik yuz berdi.';
}
