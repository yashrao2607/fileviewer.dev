import { CircleAlert, ShieldCheck } from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';

/**
 * Lossless / lossy indicator for a conversion.
 *
 * The distinction matters more than it looks: "JSON to CSV succeeded" is true
 * and still misleading if nested objects were flattened into JSON strings on
 * the way. The badge is the one place that admits it.
 */
export function LossBadge({ isLossless, notes }: { isLossless: boolean; notes: string }) {
  return (
    <Tooltip content={notes} side="bottom">
      <span
        className={
          isLossless
            ? 'inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success'
            : 'inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning'
        }
      >
        {isLossless ? (
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        ) : (
          <CircleAlert className="h-3 w-3" aria-hidden="true" />
        )}
        {isLossless ? 'Lossless' : 'Lossy'}
      </span>
    </Tooltip>
  );
}
