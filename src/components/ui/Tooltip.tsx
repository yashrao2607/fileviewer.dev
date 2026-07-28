import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Kbd } from './Kbd';

export const TooltipProvider = TooltipPrimitive.Provider;

export interface TooltipProps {
  content: ReactNode;
  /** Optional shortcut rendered to the right of the label. */
  shortcut?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  children: ReactNode;
}

/**
 * Radix tooltip with the app's surface styling.
 *
 * Radix handles the accessibility contract: the trigger is described by the
 * content, the tooltip opens on focus as well as hover, and Escape dismisses it.
 */
export function Tooltip({
  content,
  shortcut,
  side = 'bottom',
  align = 'center',
  children,
}: TooltipProps) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={6}
          className={cn(
            'z-[80] flex items-center gap-2',
            'rounded-md border border-prominent bg-elevated px-2 py-1',
            'text-xs text-primary shadow-lg',
            'select-none',
            'data-[state=delayed-open]:animate-in data-[state=closed]:animate-out',
          )}
        >
          <span>{content}</span>
          {shortcut && <Kbd shortcut={shortcut} />}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
