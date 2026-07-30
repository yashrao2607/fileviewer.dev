interface BrandMarkProps {
  className?: string;
}

/**
 * The brand glyph, for use inside the application.
 *
 * Deliberately not `public/logo.svg`. That file is the app-icon form — a
 * gradient tile with a document inside it — which is drawn for launcher sizes.
 * At the 18px a toolbar gives it, the tile fills the box and the document
 * inside collapses into a coloured smudge.
 *
 * So this is the same idea drawn for small sizes: no tile, one weight of stroke,
 * and the two rules kept short enough to stay separate at 16px. It follows the
 * Lucide geometry the rest of the header uses (24px box, 2px stroke, round
 * joins) so it reads as part of the same set rather than a pasted-in asset, and
 * it takes `currentColor` so it tracks the accent of whichever of the themes is
 * active — something an `<img>` cannot do.
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      {/* Shorter than the first, which is what carries the "nested structure"
          idea from the full logo into a mark this small. */}
      <path d="M8.5 13.5h7" />
      <path d="M8.5 17.5h4" />
    </svg>
  );
}
