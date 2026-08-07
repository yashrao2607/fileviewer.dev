import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Secrets that must never reach the repository or the bundle.
 *
 * Supabase issues three credentials and they are not interchangeable, which is
 * exactly why they get confused:
 *
 * - The **anon** key is public by design. It ships in the browser, and it is
 *   safe there only because row-level security is enabled — which is asserted
 *   against the live database, not assumed.
 * - The **service_role** key bypasses row-level security completely. In a
 *   frontend bundle it hands every visitor unrestricted read and write over
 *   every table. It is the single worst thing that could ship here.
 * - The **postgres password** is the superuser. It belongs in a shell for the
 *   length of one migration and nowhere else.
 *
 * The dangerous two are indistinguishable from the safe one at a glance — all
 * three are `eyJ...` JWTs of similar length — so this decodes them rather than
 * matching shapes. A reviewer skimming a diff cannot tell them apart; this can.
 */

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'coverage',
  'test-results',
  'playwright-report',
  '.obsidian',
]);

/** Files that legitimately discuss secrets without containing one. */
const ALLOWED = new Set(['secrets.test.ts']);

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const path = join(dir, entry.name);

    if (entry.isDirectory()) {
      await walk(path, out);
    } else if (!ALLOWED.has(entry.name)) {
      const info = await stat(path).catch(() => null);
      // Skip anything large enough to be a binary or a lockfile.
      if (info && info.size < 2_000_000) out.push(path);
    }
  }
  return out;
}

/** The `role` claim inside a Supabase JWT, or null if it is not one. */
function jwtRole(token: string): string | null {
  const payload = token.split('.')[1];
  if (!payload) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: unknown;
      iss?: unknown;
    };
    if (decoded.iss !== 'supabase') return null;
    return typeof decoded.role === 'string' ? decoded.role : null;
  } catch {
    return null;
  }
}

describe('secrets never reach the repository', () => {
  it('contains no service_role key anywhere', async () => {
    const files = await walk(process.cwd());
    const offenders: string[] = [];

    for (const file of files) {
      const contents = await readFile(file, 'utf8').catch(() => '');
      // Every JWT in the file, decoded — a service_role key looks exactly like
      // an anon key until you read the claim inside it.
      for (const token of contents.match(
        /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+/g,
      ) ?? []) {
        const role = jwtRole(token);
        if (role && role !== 'anon') offenders.push(`${file} (role: ${role})`);
      }
    }

    expect(offenders, 'a key that bypasses row-level security is in the repository').toEqual([]);
  });

  /**
   * A database password in the repository is a direct route to every table,
   * past every policy. Matched by connection-string shape rather than by the
   * literal, so this keeps working after the password is rotated.
   */
  it('contains no Postgres connection string with a password in it', async () => {
    const files = await walk(process.cwd());
    const offenders: string[] = [];

    for (const file of files) {
      const contents = await readFile(file, 'utf8').catch(() => '');
      // postgresql://user:something@host — a placeholder in brackets is fine.
      for (const match of contents.match(/postgres(?:ql)?:\/\/[^\s:@]+:([^\s@]+)@/g) ?? []) {
        if (!/:\s*\[|\[YOUR-PASSWORD\]|:password@|:\*+@/i.test(match)) offenders.push(`${file}`);
      }
    }

    expect(offenders, 'a database password is in the repository').toEqual([]);
  });

  it('keeps .env out of version control, since that is where real values go', async () => {
    const gitignore = await readFile(join(process.cwd(), '.gitignore'), 'utf8');

    expect(gitignore).toMatch(/^\.env$/m);
  });

  /**
   * Anything named `VITE_` is inlined into the bundle and served to every
   * visitor. A secret behind that prefix is not a secret, it is a publication.
   */
  it('exposes nothing dangerous through a VITE_ variable', async () => {
    const example = await readFile(join(process.cwd(), '.env.example'), 'utf8');

    const exposed = [...example.matchAll(/^(VITE_\w+)=(.*)$/gm)]
      .filter(([, name]) => /SERVICE_ROLE|SECRET|PASSWORD|PRIVATE/i.test(name ?? ''))
      .map(([, name]) => name);

    expect(exposed, 'a VITE_ variable names something that must stay secret').toEqual([]);
  });
});
