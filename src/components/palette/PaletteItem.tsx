import { useEffect, useRef } from 'react';
import { highlightSegments } from '@/lib/fuzzySearch';
import { cn } from '@/lib/utils';
import type { PaletteResult } from '@/types/palette';
import { Kbd } from '../ui/Kbd';

interface PaletteItemProps {
  item: PaletteResult;
  isSelected: boolean;
  onSelect: () => void;
  onHover: () => void;
}

export function PaletteItem({ item, isSelected, onSelect, onHover }: PaletteItemProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const Icon = item.icon;

  // Keyboard navigation moves the selection, so the list must follow it.
  useEffect(() => {
    if (isSelected) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [isSelected]);

  const segments = highlightSegments(item.label, item.matchedIndices ?? []);

  return (
    <button
      ref={ref}
      type="button"
      role="option"
      id={`palette-item-${item.id}`}
      aria-selected={isSelected}
      onClick={onSelect}
      onMouseMove={onHover}
      className={cn(
        'flex w-full items-center gap-2.5 px-3 py-2 text-left',
        'transition-colors duration-75',
        isSelected ? 'bg-accent-muted' : 'hover:bg-hover',
      )}
    >
      {Icon && (
        <Icon
          className={cn('h-4 w-4 shrink-0', isSelected ? 'text-accent' : 'text-tertiary')}
          aria-hidden="true"
        />
      )}

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-primary">
          {segments.map((segment) =>
            segment.matched ? (
              <mark key={segment.start} className="bg-transparent font-semibold text-accent">
                {segment.text}
              </mark>
            ) : (
              <span key={segment.start}>{segment.text}</span>
            ),
          )}
        </span>
        {item.description && (
          <span className="block truncate text-xs text-tertiary">{item.description}</span>
        )}
      </span>

      {item.shortcut && <Kbd shortcut={item.shortcut} className="shrink-0" />}
    </button>
  );
}
