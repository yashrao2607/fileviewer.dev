import type { Theme } from '@/lib/themes/themeEngine';

/**
 * A miniature of the app, painted with a candidate theme.
 *
 * Colours are applied inline rather than through CSS variables so the preview
 * can show a theme that is *not* the active one — which is the entire point
 * while the user is still deciding.
 */
export function ThemePreview({ theme }: { theme: Theme }) {
  const { colors } = theme;

  return (
    <figure
      className="flex h-full min-h-64 flex-col overflow-hidden rounded-lg border text-xs"
      style={{ background: colors.bgDeepest, borderColor: colors.borderProminent }}
      aria-label={`Preview of ${theme.name}`}
    >
      {/* Chrome */}
      <div
        className="flex items-center gap-2 border-b px-3 py-1.5"
        style={{ background: colors.bgSurface, borderColor: colors.borderSubtle }}
      >
        <span className="font-semibold" style={{ color: colors.textPrimary }}>
          fileview
        </span>
        <span style={{ color: colors.accentPrimary }}>.dev</span>
        <span
          className="ml-auto rounded px-1.5 py-0.5 text-[10px]"
          style={{ background: colors.accentPrimary, color: colors.accentForeground }}
        >
          Convert
        </span>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <div
          className="hidden w-28 shrink-0 border-r p-2 sm:block"
          style={{ background: colors.bgElevated, borderColor: colors.borderSubtle }}
        >
          <p style={{ color: colors.textTertiary }}>Files</p>
          <p
            className="mt-1 truncate rounded px-1 py-0.5"
            style={{ background: colors.bgActive, color: colors.textPrimary }}
          >
            config.json
          </p>
          <p className="mt-0.5 truncate px-1 py-0.5" style={{ color: colors.textSecondary }}>
            data.csv
          </p>
        </div>

        <div className="min-w-0 flex-1" style={{ background: colors.bgSurface }}>
          {/* Syntax */}
          <pre className="overflow-hidden p-3 font-mono leading-5">
            <span style={{ color: colors.textTertiary }}>1 </span>
            <span style={{ color: colors.textSecondary }}>{'{'}</span>
            {'\n'}
            <span style={{ color: colors.textTertiary }}>2 </span>
            {'  '}
            <span style={{ color: colors.syntaxKey }}>"name"</span>
            <span style={{ color: colors.textSecondary }}>: </span>
            <span style={{ color: colors.syntaxString }}>"fileview"</span>
            <span style={{ color: colors.textSecondary }}>,</span>
            {'\n'}
            <span style={{ color: colors.textTertiary }}>3 </span>
            {'  '}
            <span style={{ color: colors.syntaxKey }}>"port"</span>
            <span style={{ color: colors.textSecondary }}>: </span>
            <span style={{ color: colors.syntaxNumber }}>8080</span>
            <span style={{ color: colors.textSecondary }}>,</span>
            {'\n'}
            <span style={{ color: colors.textTertiary }}>4 </span>
            {'  '}
            <span style={{ color: colors.syntaxKey }}>"debug"</span>
            <span style={{ color: colors.textSecondary }}>: </span>
            <span style={{ color: colors.syntaxBoolean }}>true</span>
            <span style={{ color: colors.textSecondary }}>,</span>
            {'\n'}
            <span style={{ color: colors.textTertiary }}>5 </span>
            {'  '}
            <span style={{ color: colors.syntaxKey }}>"proxy"</span>
            <span style={{ color: colors.textSecondary }}>: </span>
            <span style={{ color: colors.syntaxNull }}>null</span>
            {'\n'}
            <span style={{ color: colors.textTertiary }}>6 </span>
            <span style={{ color: colors.textSecondary }}>{'}'}</span>
          </pre>

          {/* Diff rows */}
          <div className="border-t px-3 py-2" style={{ borderColor: colors.borderSubtle }}>
            <div
              className="rounded px-2 py-0.5 font-mono"
              style={{ background: `${colors.success}22`, color: colors.success }}
            >
              + added line
            </div>
            <div
              className="mt-0.5 rounded px-2 py-0.5 font-mono"
              style={{ background: `${colors.error}22`, color: colors.error }}
            >
              − removed line
            </div>
          </div>

          {/* Graph legend */}
          <div
            className="flex flex-wrap items-center gap-3 border-t px-3 py-2"
            style={{ borderColor: colors.borderSubtle, color: colors.textTertiary }}
          >
            {(
              [
                ['Object', colors.syntaxKey],
                ['Array', colors.syntaxAnchor],
                ['String', colors.syntaxString],
                ['Number', colors.syntaxNumber],
              ] as const
            ).map(([label, color]) => (
              <span key={label} className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: color }}
                  aria-hidden="true"
                />
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Status bar */}
      <div
        className="flex items-center gap-3 border-t px-3 py-1"
        style={{ background: colors.bgElevated, borderColor: colors.borderSubtle }}
      >
        <span style={{ color: colors.success }}>Valid</span>
        <span style={{ color: colors.warning }}>2 warnings</span>
        <span style={{ color: colors.error }}>1 error</span>
        <span className="ml-auto" style={{ color: colors.textTertiary }}>
          JSON · UTF-8
        </span>
      </div>
    </figure>
  );
}
