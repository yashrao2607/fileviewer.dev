import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/toastStore';
import type { Toast } from '@/types/palette';

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
} as const;

const ACCENTS: Record<Toast['type'], string> = {
  success: 'text-success',
  error: 'text-error',
  warning: 'text-warning',
  info: 'text-info',
};

function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const Icon = ICONS[toast.type];
  const reduced = useReducedMotion();

  return (
    <motion.li
      layout={!reduced}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.96 }}
      transition={reduced ? { duration: 0.01 } : { type: 'spring', damping: 26, stiffness: 340 }}
      className={cn(
        'pointer-events-auto flex w-[min(24rem,calc(100vw-2rem))] items-start gap-3',
        'rounded-lg border border-prominent bg-elevated p-3 shadow-xl',
      )}
    >
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', ACCENTS[toast.type])} aria-hidden="true" />

      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug font-medium text-primary">{toast.message}</p>
        {toast.description && (
          <p className="mt-0.5 text-xs leading-snug text-secondary">{toast.description}</p>
        )}
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              onDismiss(toast.id);
            }}
            className="mt-2 text-xs font-medium text-link hover:underline"
          >
            {toast.action.label}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={`Dismiss: ${toast.message}`}
        className="-mr-1 -mt-1 rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </motion.li>
  );
}

/**
 * Toast stack.
 *
 * `aria-live="polite"` announces new toasts without interrupting the user; the
 * container itself is non-interactive so it never blocks clicks behind it.
 */
export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts);
  const dismissToast = useToastStore((state) => state.dismissToast);

  return (
    <section
      className="pointer-events-none fixed right-4 bottom-4 z-[70] flex flex-col items-end"
      aria-label="Notifications"
    >
      <ul aria-live="polite" aria-atomic="false" className="flex list-none flex-col gap-2 p-0">
        <AnimatePresence initial={false} mode="popLayout">
          {toasts.map((toast) => (
            <ToastCard key={toast.id} toast={toast} onDismiss={dismissToast} />
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
