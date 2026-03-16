'use client';

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { cn, generateId } from '@/lib/utils';
import { X, CheckCircle2, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import type { ToastMessage } from '@/types';

// ============================================
// Toast Context
// ============================================

interface ToastContextValue {
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => string;
  removeToast: (id: string) => void;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  warning: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

// ============================================
// Toast Provider
// ============================================

interface ToastProviderProps {
  children: ReactNode;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
  maxToasts?: number;
}

export const ToastProvider = ({
  children,
  position = 'top-right',
  maxToasts = 5,
}: ToastProviderProps) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>): string => {
      const id = generateId();
      const newToast: ToastMessage = {
        ...toast,
        id,
        duration: toast.duration ?? 5000,
      };

      setToasts((prev) => {
        const updated = [newToast, ...prev];
        return updated.slice(0, maxToasts);
      });

      // Auto-remove after duration
      if (newToast.duration && newToast.duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, newToast.duration);
      }

      return id;
    },
    [maxToasts]
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const success = useCallback(
    (title: string, description?: string) => addToast({ type: 'success', title, description }),
    [addToast]
  );

  const error = useCallback(
    (title: string, description?: string) => addToast({ type: 'error', title, description }),
    [addToast]
  );

  const warning = useCallback(
    (title: string, description?: string) => addToast({ type: 'warning', title, description }),
    [addToast]
  );

  const info = useCallback(
    (title: string, description?: string) => addToast({ type: 'info', title, description }),
    [addToast]
  );

  const positionStyles = {
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4',
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'top-center': 'top-4 left-1/2 -translate-x-1/2',
    'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2',
  };

  return (
    <ToastContext.Provider
      value={{ toasts, addToast, removeToast, success, error, warning, info }}
    >
      {children}
      
      {/* Toast Container */}
      <div
        className={cn(
          'fixed z-[100] flex flex-col gap-2 pointer-events-none',
          positionStyles[position]
        )}
        aria-live="polite"
        aria-label="Notifications"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={() => removeToast(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

// ============================================
// Toast Component
// ============================================

interface ToastProps {
  toast: ToastMessage;
  onDismiss: () => void;
}

const iconMap = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const colorMap = {
  success: {
    bg: 'bg-success-50 dark:bg-success-500/10',
    border: 'border-success-200 dark:border-success-500/30',
    icon: 'text-success-600 dark:text-success-400',
    title: 'text-success-900 dark:text-success-100',
  },
  error: {
    bg: 'bg-error-50 dark:bg-error-500/10',
    border: 'border-error-200 dark:border-error-500/30',
    icon: 'text-error-600 dark:text-error-400',
    title: 'text-error-900 dark:text-error-100',
  },
  warning: {
    bg: 'bg-warning-50 dark:bg-warning-500/10',
    border: 'border-warning-200 dark:border-warning-500/30',
    icon: 'text-warning-600 dark:text-warning-400',
    title: 'text-warning-900 dark:text-warning-100',
  },
  info: {
    bg: 'bg-info-50 dark:bg-info-500/10',
    border: 'border-info-200 dark:border-info-500/30',
    icon: 'text-info-600 dark:text-info-400',
    title: 'text-info-900 dark:text-info-100',
  },
};

const Toast = ({ toast, onDismiss }: ToastProps) => {
  const Icon = iconMap[toast.type];
  const colors = colorMap[toast.type];

  return (
    <div
      role="alert"
      className={cn(
        'pointer-events-auto w-80 sm:w-96',
        'rounded-xl border shadow-lg',
        'p-4 flex items-start gap-3',
        'animate-slide-in-right',
        colors.bg,
        colors.border
      )}
    >
      <Icon className={cn('h-5 w-5 flex-shrink-0 mt-0.5', colors.icon)} aria-hidden="true" />
      
      <div className="flex-1 min-w-0">
        <p className={cn('text-sm font-medium', colors.title)}>{toast.title}</p>
        {toast.description && (
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
            {toast.description}
          </p>
        )}
      </div>
      
      <button
        type="button"
        onClick={onDismiss}
        className={cn(
          'flex-shrink-0 p-1 rounded-lg transition-colors',
          'text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200',
          'hover:bg-neutral-200/50 dark:hover:bg-neutral-700/50'
        )}
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export { Toast };

