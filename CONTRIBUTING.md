# Contributing to fileviewer.dev

Thanks for taking the time. This document covers the conventions the project follows and
the checks a change has to pass.

## Getting set up

```bash
pnpm install
pnpm dev
```

Requires Node 20.19+ and pnpm 10+.

## Before you open a pull request

```bash
pnpm lint          # Biome — lint and formatting
pnpm type-check    # tsc --noEmit, strict mode
pnpm test:run      # Vitest
pnpm build         # must succeed
```

CI runs all of the above plus the Playwright suite and a dependency audit.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/):

```
feat(palette): add fuzzy match highlighting
fix(csv): keep quoted delimiters out of the column count
refactor(stores): move cross-store rules into coordination.ts
chore(deps): bump vite to 8.1.5
docs(readme): document the URL allow-list
perf(editor): code-split Monaco out of the initial chunk
test(formats): cover BOM-less UTF-16 detection
```

Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`, `ci`, `style`.

Branches: `feat/short-description`, `fix/issue-number`, `chore/task`.

## Code conventions

**TypeScript is strict, and `any` is a lint error.** If a type is genuinely unknown, use
`unknown` and narrow it.

**Comments explain *why*, not *what*.** A comment that restates the code is noise; a
comment that records a non-obvious constraint ("dragleave fires per nested element, so
this needs a counter") is worth its space. Keep them accurate — a stale comment is worse
than none.

**Stores do not import stores.** Cross-store behaviour belongs in
`src/stores/coordination.ts` as a subscription. This keeps the dependency graph acyclic
and puts every cross-cutting rule in one place.

**Actions live in `src/lib/actions/`.** Anything invocable from more than one surface —
the toolbar, the palette, a keyboard shortcut — is defined once there, so the three can
never drift apart.

**Never log, persist or transmit file content.** This is the product's core promise. Error
reports are scrubbed; keep it that way when adding context to a report.

## Accessibility requirements

A change that adds UI is not complete until:

- Every control is reachable and operable by keyboard
- Interactive elements are real `<button>`/`<a>`/inputs, not click-handled `<div>`s
- Icon-only controls have an `aria-label`
- Focus is visible, and modals trap and restore it
- Colour is never the only carrier of meaning
- It has been checked in both dark and light themes

## Testing

| Layer | Location | What belongs there |
| --- | --- | --- |
| Unit | `src/lib/**/*.test.ts` | Pure functions: detection, parsing, formatting, search |
| Store | `src/stores/*.test.ts` | State transitions and cross-store coordination |
| Component | `src/components/**/*.test.tsx` | Rendering, ARIA contracts, user interaction |
| E2E | `e2e/*.spec.ts` | Full user journeys against the production build |

Coverage thresholds (80% statements/lines, 75% branches) are enforced in CI over
`src/lib` and `src/stores`. Component and view coverage widens as Phases 2–3 land.

Write tests that would fail if the behaviour regressed — asserting that a function was
called is rarely one of those.

## Project phases

`plan.md` is the roadmap. Phase 1 (foundation, shell, file loading, editor, palette) is
complete. If a change belongs to a later phase, say so in the PR description so it can be
sequenced rather than merged early.

## Code of Conduct

This project follows the [Contributor Covenant](https://www.contributor-covenant.org/)
v2.1. Be decent to each other.
