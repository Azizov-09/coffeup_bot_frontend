import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, ChefHat, Clock3, Maximize } from 'lucide-react';
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { ApiError, errorMessage, finishLogicalOperation } from '../../lib/http';
import { waitingTime } from '../../lib/format';
import { orderLabels } from '../../lib/labels';
import { queryKeys } from '../../lib/query';
import type { KitchenOrder } from './types';

export function KitchenPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();
  const [sound, setSound] = useState(false);
  const [now, setNow] = useState(Date.now);
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef<Set<string> | null>(null);

  const query = useQuery({
    queryKey: queryKeys.kitchen,
    queryFn: ({ signal }) => gateway.kitchen(signal),
    enabled: gateway.available,
    refetchInterval: 10000,
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => () => {
    void audio.current?.close();
  }, []);

  useEffect(() => {
    if (!query.data) return;
    const fresh = seen.current !== null && query.data.some(order => !seen.current?.has(order.id));
    if (seen.current === null) seen.current = new Set();
    query.data.forEach(order => seen.current?.add(order.id));
    if (fresh && sound && audio.current?.state === 'running') {
      const oscillator = audio.current.createOscillator();
      const gain = audio.current.createGain();
      oscillator.connect(gain);
      gain.connect(audio.current.destination);
      gain.gain.setValueAtTime(0.06, audio.current.currentTime);
      oscillator.frequency.value = 660;
      oscillator.start();
      oscillator.stop(audio.current.currentTime + 0.18);
    }
  }, [query.data, sound]);

  const mutation = useMutation({
    mutationFn: ({
      id,
      action,
      version,
    }: {
      id: string;
      action: 'START' | 'READY';
      version: number;
    }) => gateway.kitchenAction(id, action, version, `kitchen:${id}:${action}:v${version}`),
    onSuccess: async (_, variables) => {
      finishLogicalOperation(`kitchen:${variables.id}:${variables.action}:v${variables.version}`);
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.kitchen }),
        client.invalidateQueries({ queryKey: ['orders'] }),
        client.invalidateQueries({ queryKey: ['order', variables.id] }),
        client.invalidateQueries({ queryKey: ['deliveries'] }),
        client.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      notify('Buyurtma holati yangilandi.');
    },
    onError: failure => {
      notify(errorMessage(failure), 'error');
      if (failure instanceof ApiError && failure.status === 409) {
        void client.invalidateQueries({ queryKey: queryKeys.kitchen });
      } else if (failure instanceof Error) {
        void client.invalidateQueries({ queryKey: queryKeys.kitchen });
      }
    },
  });

  async function toggleSound() {
    try {
      if (!sound) {
        audio.current ??= new AudioContext();
        await audio.current.resume();
      }
      setSound(!sound);
    } catch {
      notify('Brauzer ovozni yoqishga ruxsat bermadi.', 'warning');
    }
  }

  async function fullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      notify("To'liq ekran rejimi mavjud emas.", 'warning');
    }
  }

  const columns: KitchenOrder['status'][] = ['ACCEPTED', 'PREPARING', 'READY'];

  return (
    <>
      <PageHeader
        title="Tayyorlash oynasi"
        description="Har bir buyurtma — aniq, o'z vaqtida va mehr bilan."
        action={
          <div className="button-row">
            <Button variant="secondary" onClick={() => void toggleSound()} aria-pressed={sound}>
              {sound ? <Bell size={18} /> : <BellOff size={18} />}
              Ovoz {sound ? 'yoqilgan' : "o'chirilgan"}
            </Button>
            {document.fullscreenEnabled && (
              <Button variant="secondary" onClick={() => void fullscreen()}>
                <Maximize size={18} />
                To'liq ekran
              </Button>
            )}
          </div>
        }
      />

      {query.isError && (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      )}

      <div className="kitchen-grid">
        {columns.map(status => {
          const orders = query.data?.filter(order => order.status === status) ?? [];
          return (
            <section className={`kitchen-column kitchen-${status.toLowerCase()}`} key={status}>
              <div className="kitchen-column-heading">
                <h2>{status === 'ACCEPTED' ? 'Qabul qilingan' : orderLabels[status]}</h2>
                <span>{gateway.available && query.data ? orders.length : '—'}</span>
              </div>

              {!gateway.available ? (
                <Unavailable />
              ) : query.isPending ? (
                <Skeleton rows={3} />
              ) : !orders.length ? (
                <EmptyState
                  title="Buyurtmalar yo'q"
                  description="Yangi buyurtmalar shu yerda ko'rinadi."
                  icon={<ChefHat size={25} />}
                />
              ) : (
                orders.map(order => (
                  <article className="kitchen-card" key={order.id}>
                    <div className="kitchen-order-heading">
                      <h3>#{order.number}</h3>
                      <span>
                        <Clock3 size={15} />
                        {waitingTime(order.createdAt, now)}
                      </span>
                    </div>

                    <ul className="kitchen-lines">
                      {order.lines.map((line, index) => (
                        <li key={index}>
                          <span className="quantity">{line.quantity}×</span>
                          <div>
                            <strong>{line.name}</strong>
                            <p>
                              {[line.size, line.flavor, line.temperature, line.sugar]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                            {!!line.additions.length && <p>{line.additions.join(', ')}</p>}
                            {line.instructions && <p className="instruction">{line.instructions}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>

                    {order.instructions && <div className="order-note">{order.instructions}</div>}

                    {order.allowedActions.includes('START') && status === 'ACCEPTED' && (
                      <Button
                        className="full-width"
                        disabled={mutation.isPending}
                        onClick={() =>
                          mutation.mutate({ id: order.id, action: 'START', version: order.version })
                        }
                      >
                        Tayyorlashni boshlash
                      </Button>
                    )}
                    {order.allowedActions.includes('READY') && status === 'PREPARING' && (
                      <Button
                        className="full-width"
                        disabled={mutation.isPending}
                        onClick={() =>
                          mutation.mutate({ id: order.id, action: 'READY', version: order.version })
                        }
                      >
                        Tayyor
                      </Button>
                    )}
                  </article>
                ))
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
