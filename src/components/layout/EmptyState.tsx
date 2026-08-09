import { Clipboard, FolderOpen, Globe, ShieldCheck, Upload } from 'lucide-react';
import { motion } from 'motion/react';
import { useFileLoader } from '@/hooks/useFileLoader';
import { useReducedMotion } from '@/hooks/useTheme';
import { CONTENT_LINKS, FORMATS } from '@/lib/constants';
import { SAMPLE_FILES } from '@/lib/samples';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/uiStore';
import { FileIcon } from '../file/FormatBadge';
import { Kbd } from '../ui/Kbd';

interface EmptyStateProps {
  onBrowse: () => void;
}

/**
 * First-run surface.
 *
 * The whole card is the drop target visually, but the *interactive* element is
 * the Browse button — an entire div with a click handler is a keyboard and
 * screen-reader dead end, so the affordance is a real button.
 */
export function EmptyState({ onBrowse }: EmptyStateProps) {
  const reduced = useReducedMotion();
  const { loadSample } = useFileLoader();
  const setDialog = useUiStore((state) => state.setDialog);

  return (
    <div className="flex h-full flex-col items-center justify-center overflow-y-auto p-6">
      <div
        className={cn(
          'flex flex-col items-center gap-6 rounded-2xl border-2 border-dashed border-subtle',
          'px-10 py-12 transition-colors duration-300',
          'hover:border-accent/60 hover:bg-accent-muted/20',
        )}
      >
        <motion.div
          animate={reduced ? undefined : { y: [0, -8, 0] }}
          transition={{ duration: 3, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
          className="accelerated"
        >
          <Upload className="h-14 w-14 text-tertiary" aria-hidden="true" />
        </motion.div>

        <div className="text-center">
          {/* Names the formats rather than saying "a file": it is the page's
              only H1, so a crawler that runs scripts reads this as the topic —
              and someone who has just arrived learns what is accepted without
              having to try. */}
          <h1 className="text-lg font-semibold text-primary">
            Drop a JSON, YAML, XML, CSV or Markdown file to get started
          </h1>
          <p className="mt-1 text-sm text-secondary">
            or press <Kbd shortcut="mod+k" /> for everything else
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onBrowse}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-4 py-2',
              'bg-accent text-sm font-medium text-accent-foreground shadow-sm',
              'transition-colors hover:bg-accent-hover',
            )}
          >
            <FolderOpen className="h-4 w-4" aria-hidden="true" />
            Browse files
          </button>

          <button
            type="button"
            onClick={() => setDialog('paste')}
            className="inline-flex items-center gap-2 rounded-lg border border-subtle px-4 py-2 text-sm text-secondary transition-colors hover:border-prominent hover:bg-hover hover:text-primary"
          >
            <Clipboard className="h-4 w-4" aria-hidden="true" />
            Paste
          </button>

          <button
            type="button"
            onClick={() => setDialog('open-url')}
            className="inline-flex items-center gap-2 rounded-lg border border-subtle px-4 py-2 text-sm text-secondary transition-colors hover:border-prominent hover:bg-hover hover:text-primary"
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            From URL
          </button>
        </div>

        <ul className="flex list-none flex-wrap justify-center gap-1.5 p-0">
          {Object.values(FORMATS).map((format) => (
            <li key={format.id}>
              <span className="inline-flex items-center gap-1 rounded-full border border-subtle bg-elevated px-2 py-0.5 text-[0.6875rem] text-secondary">
                <FileIcon format={format.id} className="h-2.5 w-2.5" />.{format.extensions[0]}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 text-center">
        <p className="text-[0.6875rem] text-tertiary">Or try a sample</p>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {SAMPLE_FILES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => loadSample(sample.id)}
              title={sample.description}
              className="inline-flex items-center gap-1.5 rounded-md border border-subtle px-2 py-1 text-[0.6875rem] text-secondary transition-colors hover:border-prominent hover:bg-hover hover:text-primary"
            >
              <FileIcon format={sample.format} className="h-2.5 w-2.5" />
              {sample.name}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-8 flex items-center gap-1.5 text-[0.6875rem] text-tertiary">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Your files never leave your device — everything runs in this browser tab.
      </p>

      {/* Real anchors, not router pushes: these are separate static documents,
          and they are the only path from the app into the written material. */}
      <nav aria-label="Guides and reference" className="mt-3">
        <ul className="flex list-none flex-wrap justify-center gap-x-3 gap-y-1 p-0">
          {CONTENT_LINKS.map((link) => (
            <li key={link.path}>
              <a
                href={link.path}
                className="text-[0.6875rem] text-tertiary underline-offset-2 transition-colors hover:text-secondary hover:underline"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
