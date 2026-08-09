/**
 * Bridge Vite's `.env` files into the build's own environment.
 *
 * Vite exposes `.env` to the client as `import.meta.env` and never copies it
 * into `process.env`. Anything that runs *during* the build — the SEO page
 * plugin, `verificationTokens()`, the content policy assembly — therefore reads
 * `undefined` from `process.env` even though the variable is plainly set in
 * `.env`, and the symptom is a build that silently omits a tag rather than one
 * that fails.
 *
 * On Vercel the same variables arrive as real process environment variables, so
 * production has always worked and only local builds were wrong. That asymmetry
 * is worse than a consistent failure: it means the one place you would check the
 * output before deploying is the one place that cannot show it.
 *
 * Kept separate from `vite.config.ts` so it can be tested. The config file
 * itself is awkward to import from a test, which is how this class of bug goes
 * unnoticed twice.
 */

/**
 * Copy loaded variables into a target environment without overwriting it.
 *
 * A value already present wins, because a variable set by the deployment
 * platform or on the command line is a deliberate override of whatever a
 * checked-in `.env` happens to say. Blank and whitespace-only values are treated
 * as absent — an empty string in `.env` means "not configured", not "configured
 * as nothing", and a meta tag with an empty `content` is worse than no tag.
 *
 * Returns the names it copied, so a caller can log them. Never returns values:
 * this runs in build output that ends up in CI logs.
 */
export function hydrateBuildEnv(
  loaded: Readonly<Record<string, string>>,
  target: Record<string, string | undefined> = process.env,
): string[] {
  const copied: string[] = [];

  for (const [name, value] of Object.entries(loaded)) {
    if (typeof value !== 'string' || value.trim().length === 0) continue;
    if ((target[name] ?? '').trim().length > 0) continue;

    target[name] = value;
    copied.push(name);
  }

  return copied.sort();
}
