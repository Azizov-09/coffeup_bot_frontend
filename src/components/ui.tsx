import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Inbox,
  LoaderCircle,
  MapPin,
  Search,
  X,
} from 'lucide-react';

export function Button({
  children,
  loading = false,
  variant = 'primary',
  className = '',
  disabled,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
}) {
  return (
    <button
      {...props}
      type={type}
      className={`button button-${variant} ${className}`.trim()}
      disabled={disabled || loading}
      aria-busy={loading}
    >
      {loading && <LoaderCircle size={17} className="spin" />}
      {children}
    </button>
  );
}

export function Input({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={className} />;
}

export function Select({
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={className}>
      {children}
    </select>
  );
}

export function Textarea({
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={className} />;
}

export function Checkbox({
  label,
  checked,
  onChange,
  disabled = false,
  id,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <label className="checkbox-field" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={event => onChange(event.target.checked)}
        disabled={disabled}
      />
      <span>{label}</span>
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow text-muted">COFFEEUP BOSHQARUV</div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title = "Hozircha ma'lumot yo'q",
  description = "Yangi ma'lumotlar shu yerda ko'rinadi.",
  icon = <Inbox size={27} />,
  action,
}: {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function Unavailable({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`unavailable-state ${compact ? 'compact' : ''}`} role="status">
      <AlertCircle size={22} />
      <div>
        <h3>Ma'lumotlar hozircha mavjud emas</h3>
        <p>
          Xizmatga ulanish kutilmoqda. Ulanish tiklangach, haqiqiy ma'lumotlar shu yerda
          ko'rinadi.
        </p>
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <EmptyState
      title="Ma'lumotlarni yuklab bo'lmadi"
      description={message}
      icon={<AlertCircle size={27} />}
      action={
        <Button variant="secondary" onClick={onRetry}>
          Qayta urinish
        </Button>
      }
    />
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skeleton-stack" role="status" aria-label="Yuklanmoqda">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="skeleton" />
      ))}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Qidirish…',
  label = 'Qidirish',
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <label className="search-input">
      <Search size={18} />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        disabled={disabled}
      />
    </label>
  );
}

export function DateRangeFilter({
  from,
  to,
  onFromChange,
  onToChange,
  disabled = false,
}: {
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="date-range">
      <CalendarDays size={17} />
      <label>
        <span className="sr-only">Boshlanish sanasi</span>
        <input
          type="date"
          value={from}
          onChange={event => onFromChange(event.target.value)}
          disabled={disabled}
        />
      </label>
      <span>—</span>
      <label>
        <span className="sr-only">Tugash sanasi</span>
        <input
          type="date"
          value={to}
          onChange={event => onToChange(event.target.value)}
          disabled={disabled}
        />
      </label>
    </div>
  );
}

export interface BranchOption {
  id: string;
  name: string;
}

export function BranchFilter({
  value,
  branches,
  onChange,
  disabled = false,
  allLabel = 'Barcha filiallar',
}: {
  value: string;
  branches: readonly BranchOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  allLabel?: string;
}) {
  return (
    <label className="branch-filter">
      <MapPin size={16} />
      <span className="sr-only">Filial bo'yicha saralash</span>
      <select
        value={value}
        onChange={event => onChange(event.target.value)}
        disabled={disabled}
      >
        <option value="">{allLabel}</option>
        {branches.map(branch => (
          <option key={branch.id} value={branch.id}>
            {branch.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Pagination({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (value: number) => void;
}) {
  if (pages < 2) return null;
  return (
    <nav className="pagination" aria-label="Sahifalar">
      <span>
        {page} / {pages}
      </span>
      <Button
        variant="secondary"
        aria-label="Oldingi sahifa"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={17} />
      </Button>
      <Button
        variant="secondary"
        aria-label="Keyingi sahifa"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight size={17} />
      </Button>
    </nav>
  );
}

export function Dialog({
  open,
  title,
  children,
  onClose,
  wide = false,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`dialog ${wide ? 'dialog-wide' : ''}`}
      aria-label={title}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-header">
        <h2>{title}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Yopish">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  financial = false,
  financialLabel = "Haqiqiy mablag'ni tekshirdim va ushbu amalni tasdiqlayman.",
  requireReason = false,
  reasonLabel = 'Sabab',
  confirmLabel = 'Tasdiqlash',
  danger = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  financial?: boolean;
  financialLabel?: string;
  requireReason?: boolean;
  reasonLabel?: string;
  confirmLabel?: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  return (
    <Dialog open={open} title={title} onClose={onClose}>
      {open && (
        <ConfirmationBody
          description={description}
          financial={financial}
          financialLabel={financialLabel}
          requireReason={requireReason}
          reasonLabel={reasonLabel}
          confirmLabel={confirmLabel}
          danger={danger}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      )}
    </Dialog>
  );
}

function ConfirmationBody({
  description,
  financial,
  financialLabel,
  requireReason,
  reasonLabel,
  confirmLabel,
  danger,
  onClose,
  onConfirm,
}: {
  description: string;
  financial: boolean;
  financialLabel: string;
  requireReason: boolean;
  reasonLabel: string;
  confirmLabel: string;
  danger: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [checked, setChecked] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  async function confirm() {
    if (lock.current || (financial && !checked) || (requireReason && !reason.trim())) return;
    lock.current = true;
    setPending(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Amal bajarilmadi.');
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <p className="dialog-description">{description}</p>
      {requireReason && (
        <Field label={reasonLabel} htmlFor="confirmation-reason">
          <textarea
            id="confirmation-reason"
            value={reason}
            maxLength={1000}
            onChange={event => setReason(event.target.value)}
            disabled={pending}
            required
          />
        </Field>
      )}
      {financial && (
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={checked}
            onChange={event => setChecked(event.target.checked)}
            disabled={pending}
          />
          <span>{financialLabel}</span>
        </label>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Bekor qilish
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={() => void confirm()}
          loading={pending}
          disabled={(financial && !checked) || (requireReason && !reason.trim())}
        >
          {confirmLabel}
        </Button>
      </div>
    </>
  );
}

export interface Column<T> {
  key: string;
  title: string;
  render: (row: T) => ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  mobileCard,
  emptyTitle,
  emptyDescription,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  mobileCard: (row: T) => ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (!rows.length) {
    return (
      <EmptyState
        {...(emptyTitle ? { title: emptyTitle } : {})}
        {...(emptyDescription ? { description: emptyDescription } : {})}
      />
    );
  }
  return (
    <>
      <div className="table-desktop">
        <table>
          <thead>
            <tr>
              {columns.map(column => (
                <th scope="col" key={column.key}>
                  {column.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={rowKey(row)}>
                {columns.map(column => (
                  <td key={column.key}>{column.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-mobile">
        {rows.map(row => (
          <article className="mobile-data-card" key={rowKey(row)}>
            {mobileCard(row)}
          </article>
        ))}
      </div>
    </>
  );
}

export function Tabs<T extends string>({
  value,
  items,
  onChange,
}: {
  value: T;
  items: readonly { key: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {items.map(item => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          className={`tab-button ${value === item.key ? 'active' : ''}`}
          onClick={() => onChange(item.key)}
        >
          <span>{item.label}</span>
          {typeof item.count === 'number' && <span className="tab-count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}
