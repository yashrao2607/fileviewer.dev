import { describe, expect, it } from 'vitest';
import { hydrateBuildEnv } from './buildEnv';

/**
 * These assert the asymmetry that caused the bug, not just the happy path.
 *
 * A local build read `.env` into `import.meta.env` and nothing else, while
 * Vercel supplied the same names as real process variables — so the tag was
 * present in production and absent in `dist/`, and the only place anyone could
 * have caught it was the place that could not show it.
 */
describe('hydrateBuildEnv', () => {
  it('copies a loaded variable into an environment that lacks it', () => {
    const target: Record<string, string | undefined> = {};

    expect(hydrateBuildEnv({ VITE_GOOGLE_VERIFICATION: 'token' }, target)).toEqual([
      'VITE_GOOGLE_VERIFICATION',
    ]);
    expect(target.VITE_GOOGLE_VERIFICATION).toBe('token');
  });

  /**
   * A variable set on the platform is a deliberate override of whatever the
   * checked-in file says. Reversing this would let a stale `.env` committed by
   * accident silently replace the real production token.
   */
  it('never overwrites a value the environment already has', () => {
    const target: Record<string, string | undefined> = { VITE_SUPABASE_URL: 'https://real' };

    expect(hydrateBuildEnv({ VITE_SUPABASE_URL: 'https://stale' }, target)).toEqual([]);
    expect(target.VITE_SUPABASE_URL).toBe('https://real');
  });

  /**
   * Blank means "not configured". An empty token that reaches the head renders
   * `<meta content="">`, which a search console reads as a wrong answer rather
   * than a missing one.
   */
  it('treats blank and whitespace-only values as absent in both directions', () => {
    const target: Record<string, string | undefined> = { VITE_BING_VERIFICATION: '   ' };

    expect(
      hydrateBuildEnv(
        { VITE_BING_VERIFICATION: 'b-token', VITE_YANDEX_VERIFICATION: '  ' },
        target,
      ),
    ).toEqual(['VITE_BING_VERIFICATION']);

    expect(target.VITE_BING_VERIFICATION).toBe('b-token');
    expect(target.VITE_YANDEX_VERIFICATION).toBeUndefined();
  });

  /** Names only. Build logs are not a safe place for values. */
  it('reports names without leaking values', () => {
    const copied = hydrateBuildEnv({ VITE_SUPABASE_ANON_KEY: 'secret-looking-value' }, {});

    expect(copied).toEqual(['VITE_SUPABASE_ANON_KEY']);
    expect(copied.join(' ')).not.toContain('secret-looking-value');
  });
});
