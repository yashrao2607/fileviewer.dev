import { Download, TriangleAlert } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTheme } from '@/hooks/useTheme';
import { downloadText } from '@/lib/download';
import { renderMermaid } from '@/lib/markdown/mermaid';
import { cn } from '@/lib/utils';

/**
 * A Mermaid diagram in a Markdown document.
 *
 * Rendered client-side like everything else here — the diagram source never
 * leaves the browser, which is the same promise the rest of the app makes and
 * the reason not to use one of the hosted Mermaid image services.
 */
export function MermaidDiagram({ code }: { code: string }) {
  const { resolvedTheme } = useTheme();
  const reactId = useId();

  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    // Mermaid ids must be valid CSS selectors; React's contain colons.
    const id = `mermaid-${reactId.replace(/[^a-zA-Z0-9]/g, '')}`;

    renderMermaid(id, code, resolvedTheme)
      .then((result) => {
        if (cancelled) return;
        setSvg(result);
      })
      .catch((reason) => {
        if (cancelled) return;
        setSvg(null);
        setError(reason instanceof Error ? reason.message : 'This diagram could not be drawn.');
      });

    return () => {
      cancelled = true;
    };
  }, [code, resolvedTheme, reactId]);

  if (error) {
    return (
      <div className="my-4 rounded-lg border border-warning/30 bg-warning/10 p-3">
        <p className="flex items-center gap-1.5 text-xs font-medium text-warning">
          <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
          This diagram has a syntax error
        </p>
        <p className="mt-1 text-xs text-secondary">{error}</p>
        <pre className="mt-2 overflow-x-auto rounded bg-surface p-2 text-[11px] text-tertiary">
          {code}
        </pre>
      </div>
    );
  }

  if (!svg) {
    return (
      <div
        className="my-4 flex h-32 items-center justify-center rounded-lg border border-subtle bg-elevated/40"
        role="status"
      >
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-subtle border-t-accent" />
      </div>
    );
  }

  return (
    <figure className="group relative my-4">
      <div
        ref={containerRef}
        className={cn(
          'overflow-x-auto rounded-lg border border-subtle bg-elevated/30 p-3',
          '[&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full',
        )}
        // The SVG comes from Mermaid's own serialiser, which is configured with
        // `securityLevel: 'strict'` — it escapes diagram text and strips script
        // and event handlers before this ever runs.
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Mermaid output, sanitised at the source by securityLevel 'strict'
        dangerouslySetInnerHTML={{ __html: svg }}
      />

      <button
        type="button"
        onClick={() => downloadText('diagram.svg', svg, 'image/svg+xml')}
        aria-label="Download diagram as SVG"
        className="absolute top-2 right-2 rounded-md border border-subtle bg-surface p-1.5 text-tertiary opacity-0 transition-opacity hover:text-primary focus-visible:opacity-100 group-hover:opacity-100"
      >
        <Download className="h-3.5 w-3.5" />
      </button>
    </figure>
  );
}
