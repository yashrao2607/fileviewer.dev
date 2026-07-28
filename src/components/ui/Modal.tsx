import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { cn } from '@/lib/utils';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Tailwind max-width class. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /**
   * Overrides the body wrapper's classes. Dialogs that host their own scroll
   * region — an editor, a diff — need the padding and overflow gone.
   */
  bodyClassName?: string;
  /**
   * Element to focus when the dialog opens. Without this Radix focuses the
   * first tabbable node, which is the close button — technically correct but
   * unhelpful when the dialog exists to collect one value.
   */
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  footer?: ReactNode;
}

const SIZES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  // Wide enough for two editors side by side, and tall enough to be worth it.
  xl: 'max-w-[min(96rem,calc(100vw-3rem))] h-[85vh]',
} as const;

/**
 * Modal shell built on Radix Dialog, which supplies the focus trap, scroll
 * lock, Escape handling and focus restoration.
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  size = 'md',
  bodyClassName,
  initialFocusRef,
  children,
  footer,
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-deepest/70 backdrop-blur-sm" />
        <Dialog.Content
          onOpenAutoFocus={(event) => {
            if (!initialFocusRef?.current) return;
            event.preventDefault();
            initialFocusRef.current.focus();
          }}
          className={cn(
            'fixed top-1/2 left-1/2 z-[60] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2',
            'max-h-[85vh] rounded-xl border border-prominent bg-surface shadow-xl',
            size === 'xl' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto',
            SIZES[size],
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-subtle px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="text-sm font-semibold text-primary">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-xs text-secondary">
                  {description}
                </Dialog.Description>
              ) : (
                // Radix warns when Content has no description; opt out explicitly.
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label="Close"
              className="-mt-1 -mr-1 shrink-0 rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className={cn(bodyClassName ?? 'px-5 py-4', size === 'xl' && 'min-h-0 flex-1')}>
            {children}
          </div>

          {footer && (
            <div className="flex items-center justify-end gap-2 border-t border-subtle px-5 py-3">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
