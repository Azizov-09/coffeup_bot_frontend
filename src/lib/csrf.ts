import { z } from 'zod';
import { apiRequest, setCsrfInvalidHandler } from './http';

const csrfSchema = z.object({ csrf_token: z.string().min(1) });

export type CsrfScope = 'anonymous' | 'authenticated';

let currentCsrfToken: string | undefined;
let currentCsrfScope: CsrfScope | null = null;
let csrfGeneration = 0;
let inflightRefresh: {
  generation: number;
  scope: CsrfScope;
  promise: Promise<string>;
} | null = null;

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      value => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      reason => {
        signal.removeEventListener('abort', onAbort);
        reject(reason);
      },
    );
  });
}

export function getCsrfToken(): string | undefined {
  return currentCsrfToken;
}

export function getCsrfScope(): CsrfScope | null {
  return currentCsrfScope;
}

export function setCsrfToken(token: string | undefined, scope: CsrfScope = 'authenticated') {
  csrfGeneration += 1;
  inflightRefresh = null;
  currentCsrfToken = token;
  currentCsrfScope = token ? scope : null;
}

export function clearCsrfToken() {
  csrfGeneration += 1;
  inflightRefresh = null;
  currentCsrfToken = undefined;
  currentCsrfScope = null;
}

setCsrfInvalidHandler(clearCsrfToken);

export async function refreshCsrfToken(
  signal?: AbortSignal,
  scope: CsrfScope = 'authenticated',
): Promise<string> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (inflightRefresh && inflightRefresh.scope === scope && inflightRefresh.generation === csrfGeneration) {
    return raceWithAbort(inflightRefresh.promise, signal);
  }
  const generation = ++csrfGeneration;
  currentCsrfToken = undefined;
  currentCsrfScope = null;
  const promise = apiRequest('/api/v1/auth/csrf', {
    method: 'GET',
    suppressSessionExpiry: true,
    decode: raw => csrfSchema.parse(raw),
  }).then(
    data => {
      if (csrfGeneration === generation) {
        currentCsrfToken = data.csrf_token;
        currentCsrfScope = scope;
      }
      if (inflightRefresh?.generation === generation) {
        inflightRefresh = null;
      }
      return data.csrf_token;
    },
    error => {
      if (csrfGeneration === generation) {
        currentCsrfToken = undefined;
        currentCsrfScope = null;
      }
      if (inflightRefresh?.generation === generation) {
        inflightRefresh = null;
      }
      throw error;
    },
  );
  inflightRefresh = { generation, scope, promise };
  return raceWithAbort(promise, signal);
}

export async function acquireLoginCsrfToken(signal?: AbortSignal): Promise<string> {
  return refreshCsrfToken(signal, 'anonymous');
}

export async function ensureCsrfToken(
  signal?: AbortSignal,
  scope: CsrfScope = 'authenticated',
): Promise<string> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (currentCsrfToken && currentCsrfScope === scope) {
    return currentCsrfToken;
  }
  return refreshCsrfToken(signal, scope);
}
