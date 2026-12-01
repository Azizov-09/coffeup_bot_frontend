import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './http';

export const queryKeys = {
  session: ['session'] as const,
  overview: (branch: string, from: string, to: string) => ['overview', branch, from, to] as const,
  branches: (search = '') => ['branches', search] as const,
  orders: (filters: Record<string, string>) => ['orders', filters] as const,
  order: (id: string) => ['order', id] as const,
  kitchen: ['kitchen'] as const,
  deliveries: (branch: string, search: string) => ['deliveries', branch, search] as const,
  payments: (filters: Record<string, string>) => ['payments', filters] as const,
  products: (filters: Record<string, string>) => ['products', filters] as const,
  categories: ['categories'] as const,
  addons: (kind = '') => ['addons', kind] as const,
  employees: (filters: Record<string, string>) => ['employees', filters] as const,
  customers: (search: string, page: number) => ['customers', search, page] as const,
  customer: (id: string) => ['customer', id] as const,
  promos: (search = '') => ['promos', search] as const,
  bonuses: ['bonuses'] as const,
  referrals: ['referrals'] as const,
  campaigns: ['campaigns'] as const,
  support: (status = '') => ['support', status] as const,
  supportThread: (id: string) => ['supportThread', id] as const,
  reports: (branch: string, from: string, to: string) => ['reports', branch, from, to] as const,
  settings: ['settings'] as const,
  paymentSettings: ['paymentSettings'] as const,
  auditLogs: (page: number) => ['auditLogs', page] as const,
} as const;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15000,
        refetchOnWindowFocus: true,
        retry: (count, error) => error instanceof ApiError && error.status >= 500 && count < 1,
      },
      mutations: { retry: false },
    },
  });
}
