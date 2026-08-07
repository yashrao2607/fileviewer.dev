#!/usr/bin/env node
/**
 * Apply migrations and check them, over the connection that actually works.
 *
 * Supabase's direct host (`db.<ref>.supabase.co`) publishes an AAAA record and
 * no A record, so an IPv4-only network cannot reach it at all — no timeout, no
 * refusal, just an unroutable address. The session pooler is the documented way
 * round that, and it is reachable over IPv4.
 *
 * The pooler is regional and the region is not derivable from the project ref,
 * so the first connection probes candidates until one authenticates. TCP
 * reachability proves nothing here: every regional pooler answers on 5432
 * because they are load balancers, and only the credential exchange reveals
 * which one owns this project.
 *
 * The password comes from the environment and is never written anywhere. It is
 * the `postgres` superuser, so it belongs in a shell for the length of one
 * command and nowhere else.
 *
 * Usage:
 *   SUPABASE_DB_PASSWORD=... node scripts/db.mjs migrate
 *   SUPABASE_DB_PASSWORD=... node scripts/db.mjs check
 *   SUPABASE_DB_PASSWORD=... node scripts/db.mjs sql "select 1"
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import pg from 'pg';

const PROJECT_REF = 'uuquvhoaxvzxzgtzszrg';

/** Ordered by likelihood for this project; every one is tried regardless. */
const REGIONS = [
  'ap-south-1',
  'ap-southeast-1',
  'us-east-1',
  'us-west-1',
  'eu-central-1',
  'eu-west-2',
  'eu-west-1',
  'ap-northeast-1',
  'sa-east-1',
  'ca-central-1',
];

const password = process.env.SUPABASE_DB_PASSWORD;
if (!password) {
  console.error('SUPABASE_DB_PASSWORD is not set.');
  process.exit(1);
}

/**
 * Connect through whichever regional pooler owns this project.
 *
 * A wrong region fails authentication rather than hanging, so probing is cheap
 * and unambiguous.
 */
async function connect() {
  for (const region of REGIONS) {
    const client = new pg.Client({
      host: `aws-0-${region}.pooler.supabase.com`,
      port: 5432,
      database: 'postgres',
      // The pooler multiplexes projects, so the username carries the ref.
      user: `postgres.${PROJECT_REF}`,
      password,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 12_000,
    });

    try {
      await client.connect();
      console.log(`connected via ${region}`);
      return client;
    } catch (error) {
      await client.end().catch(() => {});
      const message = String(error?.message ?? error);
      // Anything other than "wrong project for this pooler" is worth seeing:
      // a bad password looks the same on every region and would otherwise be
      // reported as "no region worked".
      if (!/Tenant or user not found|password authentication failed/i.test(message)) {
        console.error(`  ${region}: ${message}`);
      }
    }
  }

  throw new Error(
    'No regional pooler accepted the credentials. Either the password is wrong, or the project is in a region not listed in REGIONS.',
  );
}

const at = (path) => fileURLToPath(new NodeURL(path, new NodeURL('../', import.meta.url)));

const command = process.argv[2] ?? 'check';
const client = await connect();

try {
  if (command === 'migrate') {
    const which = process.argv[3] ?? '0001_sync_state';
    const sql = await readFile(at(`supabase/migrations/${which}.sql`), 'utf8');
    // One transaction: a migration that half-applies leaves a schema nobody
    // has a mental model of, which is worse than one that did not run.
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('commit');
      console.log(`migration ${which} applied`);
    } catch (error) {
      await client.query('rollback');
      throw error;
    }
  } else if (command === 'verify-rls') {
    // Written RLS is not tested RLS. The policies read correctly and would
    // still be worthless if `auth.uid()` resolved to something unexpected, or
    // if a policy were attached to the wrong command — so this creates two
    // users, gives each a row, and tries to read across.
    //
    // The whole thing runs in a transaction that is always rolled back, so it
    // proves the live policies against the live schema and leaves nothing.
    const a = '11111111-1111-4111-8111-111111111111';
    const b = '22222222-2222-4222-8222-222222222222';

    await client.query('begin');
    try {
      for (const id of [a, b]) {
        await client.query(
          `insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
           values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
                   $2, now(), now())`,
          [id, `rls-probe-${id}@example.invalid`],
        );
        await client.query('insert into public.sync_state (user_id, state) values ($1, $2)', [
          id,
          JSON.stringify({ marker: id }),
        ]);
      }

      // Become user A, exactly as PostgREST does for a request bearing A's JWT.
      await client.query('set local role authenticated');
      await client.query(
        `set local request.jwt.claims = '${JSON.stringify({ sub: a, role: 'authenticated' })}'`,
      );

      const visible = await client.query('select user_id from public.sync_state');
      const ids = visible.rows.map((row) => row.user_id);

      const seesOwn = ids.includes(a);
      const seesOther = ids.includes(b);

      // Try to write to B's row while authenticated as A.
      const stolen = await client.query(
        'update public.sync_state set state = \'{"stolen":true}\'::jsonb where user_id = $1 returning user_id',
        [b],
      );

      await client.query('reset role');
      await client.query('rollback');

      console.log(
        JSON.stringify(
          {
            rowsVisibleToA: ids.length,
            seesOwnRow: seesOwn,
            seesOtherUsersRow: seesOther,
            couldWriteToOtherUsersRow: stolen.rowCount > 0,
            verdict:
              seesOwn && !seesOther && stolen.rowCount === 0
                ? 'PASS — a user reaches their own row and nothing else'
                : 'FAIL — the policies do not isolate users',
          },
          null,
          2,
        ),
      );
    } catch (error) {
      await client.query('rollback').catch(() => {});
      throw error;
    }
  } else if (command === 'sql') {
    const result = await client.query(process.argv[3] ?? 'select 1');
    console.log(JSON.stringify(result.rows, null, 2));
  } else {
    const { rows } = await client.query(`
      select
        (select count(*) from pg_tables where schemaname = 'public' and tablename = 'sync_state') as table_present,
        (select relrowsecurity from pg_class where relname = 'sync_state') as rls_enabled,
        (select relforcerowsecurity from pg_class where relname = 'sync_state') as rls_forced,
        (select count(*) from pg_policies where tablename = 'sync_state') as policy_count
    `);
    console.log(JSON.stringify(rows[0], null, 2));
  }
} finally {
  await client.end();
}
