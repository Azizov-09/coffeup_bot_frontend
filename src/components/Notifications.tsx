import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { ToastContext, type ToastTone } from './toastContext';

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

const icons: Record<ToastTone, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: TriangleAlert,
  info: Info,
};

export function Notifications({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const sequence = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
  }, []);

  function notify(message: string, tone: ToastTone = 'success') {
    const id = ++sequence.current;
    setToasts(current => [...current.slice(-3), { id, message, tone }]);
    timers.current.push(
      setTimeout(() => setToasts(current => current.filter(toast => toast.id !== id)), 5000),
    );
  }

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-region" aria-live="polite">
        {toasts.map(toast => {
          const Icon = icons[toast.tone];
          return (
            <div className={`toast toast-${toast.tone}`} key={toast.id}>
              <Icon size={20} />
              <span>{toast.message}</span>
              <button
                type="button"
                className="icon-button"
                aria-label="Bildirishnomani yopish"
                onClick={() => setToasts(current => current.filter(item => item.id !== toast.id))}
              >
                <X size={17} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
