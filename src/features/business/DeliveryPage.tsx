import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CheckCheck, Truck } from 'lucide-react';
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  SearchInput,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { StatusBadge } from '../../components/StatusBadge';
import { LocationCard } from '../../components/LocationCard';
import { useAuth } from '../auth/authContext';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { ApiError, errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatMoney } from '../../lib/format';
import type { OrderDetail } from './types';

export function DeliveryPage() {
  const gateway = useBusiness();
  const { session } = useAuth();
  const client = useQueryClient();
  const notify = useNotify();

  const [search, setSearch] = useState('');
  const branch = session?.branchId ?? '';

  const query = useQuery({
    queryKey: queryKeys.deliveries(branch, search),
    queryFn: ({ signal }) => gateway.deliveries(branch, search, signal),
    enabled: gateway.available,
    refetchInterval: 15000,
  });

  const actionMutation = useMutation({
    mutationFn: ({ order, action }: { order: OrderDetail; action: 'DISPATCH' | 'COMPLETE' }) =>
      gateway.orderAction(
        order.id,
        action,
        { version: order.version },
        `delivery:${order.id}:${action}:v${order.version}`,
      ),
    onSuccess: async (_, variables) => {
      finishLogicalOperation(
        `delivery:${variables.order.id}:${variables.action}:v${variables.order.version}`,
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ['deliveries'] }),
        client.invalidateQueries({ queryKey: ['orders'] }),
        client.invalidateQueries({ queryKey: ['order', variables.order.id] }),
        client.invalidateQueries({ queryKey: ['payments'] }),
        client.invalidateQueries({ queryKey: ['overview'] }),
        client.invalidateQueries({ queryKey: ['reports'] }),
      ]);
      notify(
        variables.action === 'DISPATCH'
          ? 'Buyurtma yetkazishga chiqarildi.'
          : 'Yetkazib berish yakunlandi.',
      );
    },
    onError: failure => {
      if (failure instanceof ApiError && failure.status === 409) {
        void query.refetch();
      }
      notify(errorMessage(failure), 'error');
    },
  });

  return (
    <>
      <PageHeader
        title="Yetkazib berish"
        description="Tayyor buyurtmalarni kuryerga topshirish, GPS koordinatalar va yetkazish nazorati."
      />

      <section className="panel">
        <div className="filter-toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Buyurtma raqami, mijoz yoki manzil…"
            disabled={!gateway.available}
          />
        </div>

        {!gateway.available ? (
          <Unavailable />
        ) : query.isPending ? (
          <Skeleton rows={4} />
        ) : query.isError ? (
          <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        ) : !query.data.length ? (
          <EmptyState
            title="Yetkazib berish buyurtmalari yo'q"
            description="Tayyor yoki yo'ldagi yetkazib berish buyurtmalari shu yerda ko'rinadi."
            icon={<Truck size={27} />}
          />
        ) : (
          <div className="delivery-grid">
            {query.data.map(order => (
              <article className="delivery-card" key={order.id}>
                <div className="delivery-card-top">
                  <div>
                    <Link
                      className="order-link"
                      to={`/buyurtmalar/${encodeURIComponent(order.id)}`}
                    >
                      #{order.number}
                    </Link>
                    <h3>{order.customerName}</h3>
                  </div>
                  <div className="button-row">
                    <StatusBadge status={order.status} />
                    <strong className="money">{formatMoney(order.total)}</strong>
                  </div>
                </div>

                <LocationCard info={order.geo} />

                <div className="button-row delivery-actions">
                  {order.allowedActions.includes('DISPATCH') && (
                    <Button
                      loading={actionMutation.isPending}
                      onClick={() => actionMutation.mutate({ order, action: 'DISPATCH' })}
                    >
                      <Truck size={16} />
                      Yetkazishga chiqarish
                    </Button>
                  )}
                  {order.allowedActions.includes('COMPLETE') && (
                    <Button
                      loading={actionMutation.isPending}
                      onClick={() => actionMutation.mutate({ order, action: 'COMPLETE' })}
                    >
                      <CheckCheck size={16} />
                      Yakunlash
                    </Button>
                  )}
                  <Link
                    className="button button-secondary"
                    to={`/buyurtmalar/${encodeURIComponent(order.id)}`}
                  >
                    Tafsilotlar
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
