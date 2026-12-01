import { createContext, useContext } from 'react';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export type NotifyFn = (message: string, tone?: ToastTone) => void;

export const ToastContext = createContext<NotifyFn>(() => undefined);

export function useNotify(): NotifyFn {
  return useContext(ToastContext);
}
