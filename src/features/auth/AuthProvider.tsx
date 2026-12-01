import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, clearRequestState, setSessionExpiryHandler } from '../../lib/http';
import { clearCsrfToken } from '../../lib/csrf';
import { authGateway, type AuthGateway, type LoginValues, type Session } from './model';
import { AuthContext } from './authContext';

export function AuthProvider({
  children,
  gateway = authGateway,
}: {
  children: ReactNode;
  gateway?: AuthGateway;
}) {
  const client = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const hasSessionRef = useRef(false);

  useEffect(() => {
    if (!session) {
      client.clear();
    }
  }, [client, session]);

  useEffect(() => {
    const controller = new AbortController();
    setSessionExpiryHandler(() => {
      if (hasSessionRef.current) {
        setExpired(true);
      }
      hasSessionRef.current = false;
      setSession(null);
      client.clear();
      clearRequestState();
      clearCsrfToken();
    });

    gateway
      .restore(controller.signal)
      .then(value => {
        if (!controller.signal.aborted) {
          hasSessionRef.current = value !== null;
          setSession(value);
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted && !(failure instanceof ApiError && failure.status === 401)) {
          setError(failure);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
      setSessionExpiryHandler(undefined);
    };
  }, [client, gateway]);

  async function login(values: LoginValues): Promise<Session> {
    const next = await gateway.login(values);
    client.clear();
    clearRequestState();
    hasSessionRef.current = true;
    setSession(next);
    setExpired(false);
    setError(null);
    return next;
  }

  async function logout(): Promise<void> {
    try {
      await gateway.logout();
    } finally {
      hasSessionRef.current = false;
      setSession(null);
      client.clear();
      clearRequestState();
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        expired,
        error,
        available: gateway.available,
        login,
        logout,
        changePassword: values => gateway.changePassword(values),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
