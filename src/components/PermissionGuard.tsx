import type { ReactNode } from 'react';
import { useAuth } from '../features/auth/authContext';
import type { StaffRole } from '../lib/labels';

export function PermissionGuard({
  roles,
  children,
  fallback = null,
}: {
  roles: readonly StaffRole[];
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { session } = useAuth();
  return session && roles.includes(session.role) ? <>{children}</> : <>{fallback}</>;
}
