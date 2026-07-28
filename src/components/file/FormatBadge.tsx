import type { LucideIcon } from 'lucide-react';
import { Braces, FileText, ListTree, Sheet, Type } from 'lucide-react';
import { FORMATS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { FileFormat } from '@/types/file';

/**
 * Icons are chosen to be distinguishable by *shape*, not only colour, so the
 * format is still legible to colourblind users and in forced-colours mode.
 */
const FORMAT_ICONS: Record<FileFormat, LucideIcon> = {
  json: Braces,
  yaml: ListTree,
  xml: Type,
  csv: Sheet,
  markdown: FileText,
};

const FORMAT_TEXT: Record<FileFormat, string> = {
  json: 'text-format-json',
  yaml: 'text-format-yaml',
  xml: 'text-format-xml',
  csv: 'text-format-csv',
  markdown: 'text-format-markdown',
};

export function FileIcon({ format, className }: { format: FileFormat; className?: string }) {
  const Icon = FORMAT_ICONS[format];
  return (
    <Icon
      className={cn('h-3.5 w-3.5 shrink-0', FORMAT_TEXT[format], className)}
      aria-hidden="true"
    />
  );
}

export function FormatBadge({
  format,
  showIcon = true,
  className,
}: {
  format: FileFormat;
  showIcon?: boolean;
  className?: string;
}) {
  const descriptor = FORMATS[format];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
        'bg-elevated text-[0.6875rem] font-medium tracking-wide uppercase',
        FORMAT_TEXT[format],
        className,
      )}
    >
      {showIcon && <FileIcon format={format} className="h-3 w-3" />}
      {descriptor.label}
    </span>
  );
}
