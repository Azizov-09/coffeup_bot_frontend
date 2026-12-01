import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MessagesSquare, Phone, Send } from 'lucide-react';
import {
  Button,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Tabs,
  Unavailable,
} from '../../components/ui';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate, sanitizePhoneHref } from '../../lib/format';

export function SupportPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [statusFilter, setStatusFilter] = useState<'OPEN' | 'CLOSED' | ''>('OPEN');
  const [selectedId, setSelectedId] = useState<string>('');
  const [replyText, setReplyText] = useState('');
  const [closeOpen, setCloseOpen] = useState(false);

  const listQuery = useQuery({
    queryKey: queryKeys.support(statusFilter),
    queryFn: ({ signal }) => gateway.supportThreads(statusFilter, signal),
    enabled: gateway.available,
    refetchInterval: 15000,
  });

  const activeId = selectedId || listQuery.data?.[0]?.id || '';

  const threadQuery = useQuery({
    queryKey: queryKeys.supportThread(activeId),
    queryFn: ({ signal }) => gateway.supportThread(activeId, signal),
    enabled: gateway.available && !!activeId,
    refetchInterval: 10000,
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      gateway.replySupport(activeId, replyText.trim(), `support:reply:${activeId}`),
    onSuccess: async updated => {
      finishLogicalOperation(`support:reply:${activeId}`);
      client.setQueryData(queryKeys.supportThread(activeId), updated);
      await client.invalidateQueries({ queryKey: ['support'] });
      setReplyText('');
      notify('Javob yuborildi.');
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  const closeMutation = useMutation({
    mutationFn: () => {
      if (!threadQuery.data) throw new Error('Murojaat topilmadi.');
      return gateway.closeSupport(
        activeId,
        threadQuery.data.version,
        `support:close:${activeId}:v${threadQuery.data.version}`,
      );
    },
    onSuccess: async updated => {
      finishLogicalOperation(`support:close:${activeId}:v${updated.version - 1}`);
      client.setQueryData(queryKeys.supportThread(activeId), updated);
      await client.invalidateQueries({ queryKey: ['support'] });
      notify('Murojaat yopildi.');
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  const thread = threadQuery.data;
  const phoneHref = sanitizePhoneHref(thread?.customerPhone);

  return (
    <>
      <PageHeader
        title="Murojaatlar"
        description="Mijozlar savollariga javob berish va suhbatlarni yopish."
      />

      {!gateway.available ? (
        <section className="panel resource-panel">
          <Unavailable />
        </section>
      ) : (
        <div className="support-layout">
          <section className="panel support-list-panel">
            <div className="panel-toolbar">
              <Tabs
                value={statusFilter}
                onChange={value => {
                  setStatusFilter(value);
                  setSelectedId('');
                }}
                items={[
                  { key: 'OPEN', label: 'Ochiq' },
                  { key: 'CLOSED', label: 'Yopilgan' },
                  { key: '', label: 'Barchasi' },
                ]}
              />
            </div>

            {listQuery.isPending ? (
              <Skeleton rows={4} />
            ) : listQuery.isError ? (
              <ErrorState
                message={errorMessage(listQuery.error)}
                onRetry={() => void listQuery.refetch()}
              />
            ) : !listQuery.data.length ? (
              <EmptyState
                title="Murojaatlar yo'q"
                description="Tanlangan holat bo'yicha murojaatlar topilmadi."
                icon={<MessagesSquare size={26} />}
              />
            ) : (
              <ul className="support-thread-list">
                {listQuery.data.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`support-thread-item ${item.id === activeId ? 'active' : ''}`}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <div className="card-row">
                        <strong>{item.customerName}</strong>
                        {item.unreadCount > 0 && (
                          <span className="count-badge">{item.unreadCount}</span>
                        )}
                      </div>
                      <div className="support-subject">{item.subject}</div>
                      <p className="text-muted">{item.lastMessagePreview}</p>
                      <small className="text-muted">{formatDate(item.lastMessageAt)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel support-chat-panel">
            {!activeId ? (
              <EmptyState
                title="Suhbatni tanlang"
                description="Mijoz xabarlarini ko'rish uchun chap ro'yxatdan tanlang."
                icon={<MessagesSquare size={26} />}
              />
            ) : threadQuery.isPending ? (
              <Skeleton rows={4} />
            ) : threadQuery.isError ? (
              <ErrorState
                message={errorMessage(threadQuery.error)}
                onRetry={() => void threadQuery.refetch()}
              />
            ) : (
              thread && (
                <>
                  <div className="panel-heading">
                    <div>
                      <h2>{thread.subject}</h2>
                      <p>
                        {thread.customerName}
                        {thread.customerPhone ? ` · ${thread.customerPhone}` : ''}
                      </p>
                    </div>
                    <div className="button-row">
                      {phoneHref && (
                        <a className="button button-secondary" href={phoneHref}>
                          <Phone size={15} />
                          Qo'ng'iroq
                        </a>
                      )}
                      {thread.status === 'OPEN' && (
                        <Button variant="secondary" onClick={() => setCloseOpen(true)}>
                          <CheckCircle2 size={15} />
                          Suhbatni yopish
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="support-messages">
                    {thread.messages.map(msg => (
                      <article
                        key={msg.id}
                        className={`support-bubble ${
                          msg.senderType === 'STAFF' ? 'from-staff' : 'from-customer'
                        }`}
                      >
                        <div className="bubble-meta">
                          <strong>{msg.senderName}</strong>
                          <span>{formatDate(msg.createdAt)}</span>
                        </div>
                        <p>{msg.body}</p>
                      </article>
                    ))}
                  </div>

                  {thread.status === 'OPEN' ? (
                    <form
                      className="support-reply-form"
                      onSubmit={event => {
                        event.preventDefault();
                        if (!replyText.trim()) return;
                        replyMutation.mutate();
                      }}
                    >
                      <textarea
                        aria-label="Operator javobi"
                        placeholder="Mijozga javob yozing…"
                        value={replyText}
                        onChange={event => setReplyText(event.target.value)}
                        rows={3}
                      />
                      <Button
                        type="submit"
                        loading={replyMutation.isPending}
                        disabled={!replyText.trim()}
                      >
                        <Send size={15} />
                        Yuborish
                      </Button>
                    </form>
                  ) : (
                    <div className="notice">Suhbat yopilgan.</div>
                  )}
                </>
              )
            )}
          </section>
        </div>
      )}

      <ConfirmationDialog
        open={closeOpen}
        title="Murojaatni yopish"
        description="Ushbu murojaat hal qilingan deb belgilansinmi?"
        confirmLabel="Yopish"
        onClose={() => setCloseOpen(false)}
        onConfirm={async () => {
          await closeMutation.mutateAsync();
        }}
      />
    </>
  );
}
