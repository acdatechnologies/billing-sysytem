import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  type?: ToastType;
  title?: string;
  duration?: number;
}

interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration: number;
  isExiting: boolean;
}

interface ToastContextValue {
  showToast: (message: string, options?: ToastOptions) => string;
  success: (message: string, title?: string, duration?: number) => string;
  error: (message: string, title?: string, duration?: number) => string;
  warning: (message: string, title?: string, duration?: number) => string;
  info: (message: string, title?: string, duration?: number) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_STYLES: Record<
  ToastType,
  {
    container: string;
    accent: string;
    iconBg: string;
    title: string;
    progress: string;
    defaultTitle: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  error: {
    container: 'bg-white border-red-200 text-slate-800 shadow-lg shadow-red-950/10',
    accent: 'bg-red-600',
    iconBg: 'bg-red-50 text-red-600 border-red-100',
    title: 'text-red-700',
    progress: 'bg-red-500',
    defaultTitle: 'Error',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-white border-amber-200 text-slate-800 shadow-lg shadow-amber-950/10',
    accent: 'bg-amber-500',
    iconBg: 'bg-amber-50 text-amber-600 border-amber-100',
    title: 'text-amber-700',
    progress: 'bg-amber-500',
    defaultTitle: 'Warning',
    Icon: AlertTriangle,
  },
  success: {
    container: 'bg-white border-emerald-200 text-slate-800 shadow-lg shadow-emerald-950/10',
    accent: 'bg-emerald-600',
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    title: 'text-emerald-700',
    progress: 'bg-emerald-500',
    defaultTitle: 'Success',
    Icon: CheckCircle2,
  },
  info: {
    container: 'bg-white border-slate-200 text-slate-800 shadow-lg shadow-slate-900/10',
    accent: 'bg-slate-700',
    iconBg: 'bg-slate-100 text-slate-700 border-slate-200',
    title: 'text-slate-800',
    progress: 'bg-slate-600',
    defaultTitle: 'Notice',
    Icon: Info,
  },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const removeTimersRef = useRef<Map<string, number>>(new Map());

  const clearTimer = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    const removeTimer = removeTimersRef.current.get(id);
    if (removeTimer) {
      window.clearTimeout(removeTimer);
      removeTimersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearTimer(id);
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, isExiting: true } : t))
      );
      const removeTimer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        removeTimersRef.current.delete(id);
      }, 220);
      removeTimersRef.current.set(id, removeTimer);
    },
    [clearTimer]
  );

  const scheduleDismiss = useCallback(
    (id: string, duration: number) => {
      if (duration <= 0) return;
      const existing = timersRef.current.get(id);
      if (existing) window.clearTimeout(existing);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, duration);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const showToast = useCallback(
    (message: string, options?: ToastOptions) => {
      const trimmed = (message || '').trim();
      if (!trimmed) return '';

      const type: ToastType = options?.type ?? 'info';
      const duration = options?.duration ?? 4500;
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      setToasts((prev) => {
        const filtered = prev.filter(
          (t) => !(t.message === trimmed && t.type === type && !t.isExiting)
        );
        const next = [
          ...filtered,
          { id, type, title: options?.title, message: trimmed, duration, isExiting: false },
        ];
        return next.slice(-5);
      });

      scheduleDismiss(id, duration);
      return id;
    },
    [scheduleDismiss]
  );

  const success = useCallback(
    (message: string, title?: string, duration?: number) =>
      showToast(message, { type: 'success', title, duration }),
    [showToast]
  );

  const error = useCallback(
    (message: string, title?: string, duration?: number) => {
      const isWarning = /^warning:/i.test((message || '').trim());
      return showToast(message, {
        type: isWarning ? 'warning' : 'error',
        title,
        duration,
      });
    },
    [showToast]
  );

  const warning = useCallback(
    (message: string, title?: string, duration?: number) =>
      showToast(message, { type: 'warning', title, duration }),
    [showToast]
  );

  const info = useCallback(
    (message: string, title?: string, duration?: number) =>
      showToast(message, { type: 'info', title, duration }),
    [showToast]
  );

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      removeTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, success, error, warning, info, dismissToast }),
    [showToast, success, error, warning, info, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Right-Side Toast Stack */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-5 right-5 z-[120] flex flex-col gap-2.5 w-[calc(100vw-2.5rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type];
          const Icon = style.Icon;
          return (
            <div
              key={toast.id}
              role="alert"
              onMouseEnter={() => {
                const timer = timersRef.current.get(toast.id);
                if (timer) {
                  window.clearTimeout(timer);
                  timersRef.current.delete(toast.id);
                }
              }}
              onMouseLeave={() => {
                if (!toast.isExiting) {
                  scheduleDismiss(toast.id, 2500);
                }
              }}
              className={`pointer-events-auto relative overflow-hidden rounded-xl border ${style.container} ${
                toast.isExiting ? 'animate-toast-out' : 'animate-toast-in'
              }`}
            >
              {/* Left color bar */}
              <div className={`absolute left-0 top-0 bottom-0 w-1 ${style.accent}`} />

              <div className="flex items-start gap-3 p-3.5 pl-4">
                <div
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${style.iconBg}`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0">
                  <p className={`text-[11px] font-bold uppercase tracking-wider ${style.title}`}>
                    {toast.title || style.defaultTitle}
                  </p>
                  <p className="text-xs font-medium text-slate-700 mt-0.5 leading-relaxed break-words">
                    {toast.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Close notification"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
