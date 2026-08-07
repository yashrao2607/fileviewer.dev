# Persistence plan — keeping a returning user's work

## Context

A user who comes back after a long gap finds their settings, themes, saved
schemas and queries gone. The cause is not that the app forgets to save — six
Zustand stores already persist — but *where* they persist.

`persist()` defaults to `localStorage`, and `localStorage` is the least durable
store a browser offers:

- **Safari's ITP deletes it after 7 days without a visit.** This alone explains
  the reported symptom, and no amount of writing more data fixes it.
- Chrome and Firefox evict it under storage pressure, worst-origin-first.
- Any "clear browsing data" removes it.

So Phase 1 fixes durability with no server at all. Phases 2–4 add opt-in
cross-device sync, which genuinely needs one.

### The constraint that shapes everything

The product's one real differentiator is that files never leave the device, and
it is enforced rather than asserted: `e2e/privacy.spec.ts` fails on any
third-party request, `/privacy` invites readers to check their own network
panel, and the app works with the network cut.

**File contents therefore never sync.** Not encrypted, not opt-in, not ever.
What syncs is preferences and saved work — settings, themes, JSON schemas,
JSONPath queries, layout. The headline claim stays literally true, and the
existing privacy test keeps passing unchanged for anyone who never opts in.

### Identity

Anonymous, no sign-in — but via **Supabase anonymous auth**, not a generated ID
in local storage. A homemade device ID is a bearer token with no expiry that
cannot be revoked, and it dies with the storage it lives in, which is the exact
failure being fixed. Anonymous auth gives a real user row, a real JWT that RLS
can key on, and a later path to link an email without changing the identity.

---

## Phase 1 — Local durability (no server)

Ships independently. Nothing here contacts a network, so every privacy claim,
CSP and test is untouched.

### 1.1 Request persistent storage
`navigator.storage.persist()` at first meaningful interaction — not on load, as
some browsers prompt and an unprompted request on arrival gets refused. Being
persisted exempts the origin from Safari's 7-day rule and from eviction.

### 1.2 Move the six stores off localStorage
`premiumStore`, `queryStore`, `schemaStore`, `settingsStore`, `themeStore`,
`viewStore` currently use the `persist()` default. Move to IndexedDB behind a
`StateStorage` adapter: larger quota, async, and not the first thing evicted.
`theme-bootstrap.js` must keep a synchronous localStorage mirror for the theme
alone, or first paint flashes the wrong palette.

### 1.3 Report storage state honestly
A small settings panel entry: whether storage is persisted, roughly how much is
used, and a button to request persistence if it was refused. Users cannot act on
a risk they cannot see.

### 1.4 Workspace export and import
One `.json` file containing everything in 1.2. This is the recovery path that
works with no account, no server and no trust — and the migration path into
Phase 2 later.

### 1.5 Verify under real conditions
Tests for the storage adapter, plus an E2E that writes state, clears
`localStorage` specifically, reloads, and asserts the data survived — which is
the actual scenario, and which fails today.

---

## Phase 2 — The sync boundary

Schema and client, inert until configured. **Blocked on the Supabase MCP server
being connected** (see the note at the end).

### 2.1 The allow-list, as code
One module naming exactly which keys may leave the device. Sync reads from it;
anything not on it cannot be sent, so adding a synced field is a deliberate edit
to one reviewable list rather than a side effect.

### 2.2 Schema and row-level security
One table keyed by user id, holding a JSON document per device. RLS so a row is
readable and writable only by its owner — verified by a test that attempts a
cross-user read and expects it to fail, because RLS that is merely written is
RLS that is untested.

### 2.3 Anonymous identity
`signInAnonymously()` on first opt-in. No email, no password, no friction. Store
nothing but the session, and let Supabase handle refresh.

### 2.4 The sync client, behind a flag
Off unless `VITE_SUPABASE_URL` is set, so this ships before the project exists.
A signed-out user makes no request at all.

### 2.5 The guard that matters
A test asserting file content cannot reach the network: take a document
containing a canary, exercise sync, and fail if the canary appears in any
request body. Same shape as the existing privacy test, because the same claim is
at stake.

---

## Phase 3 — Correct under real conditions

### 3.1 Conflict resolution
Two devices edit the same setting. Last-write-wins per field with a timestamp,
not per document — a whole-document overwrite silently discards the other
device's unrelated changes.

### 3.2 Offline queue
The app works offline by design, so sync must tolerate being offline for days:
queue locally, reconcile on reconnect, never block the UI on a network call.

### 3.3 Transfer and recovery
Anonymous identity needs a way to reach a second device, or it is not sync. A
short one-time code that links a new device to the same user, and optional email
linking for real recovery.

### 3.4 Privacy page and CSP
A new section stating exactly what syncs and what never does, and
`connect-src` extended to the Supabase origin **only** when sync is configured —
the same per-surface approach the advertising layer already uses.

### 3.5 Signed-out users stay untouched
E2E: a user who never opts in contacts no origin but this one. That keeps the
existing claim true for the default case rather than replacing it with a
qualified one.

---

## Phase 4 — Production hardening

### 4.1 Quotas and abuse
A row size cap and a write rate limit. Anonymous auth means anyone can create
users, so unbounded rows are an unbounded bill.

### 4.2 Deletion and export
A user can delete everything server-side and download it first. Required by
GDPR, and the honest counterpart to storing anything at all.

### 4.3 Migrations
Versioned SQL in the repo, applied through the MCP, with a rollback for each.
Schema changes reaching production by hand is how a sync feature loses data.

### 4.4 Monitoring
Sync failure rate and row growth. A sync that silently stops is worse than no
sync, because the user believes their work is safe.

### 4.5 Verification and docs
Full sweep, plus CLAUDE.md entries for the allow-list and the RLS test.

---

## Verification

**Phase 1** — `pnpm test:coverage` and `pnpm test:e2e` green; the new E2E proves
data survives a `localStorage` clear; DevTools → Application shows the origin as
persisted.

**Phase 2–4** — the RLS cross-user read fails; the canary never appears in a
request body; a signed-out session contacts no external origin; `pnpm build`
clean with and without `VITE_SUPABASE_URL`.

## Blocked

The Supabase MCP server is not connected: there is no `.mcp.json` and no
Supabase tools in this session. Phase 1 needs none of it and proceeds now.
Phases 2–4 need you to run, in a real terminal:

```
claude mcp add --scope project --transport http supabase \
  "https://mcp.supabase.com/mcp?project_ref=uuquvhoaxvzxzgtzszrg&features=docs%2Caccount%2Cdatabase%2Cdebugging%2Cdevelopment%2Cfunctions%2Cbranching"
claude /mcp     # select supabase, authenticate
```

MCP servers load at session start, so the tools appear in a **new** session.
