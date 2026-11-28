# CLAUDE.md

3D measurement-tools training simulator (Bahasa Indonesia UI), static Vite + TypeScript + three.js,
deployed on Vercel. **The full specification is `docs/SPEC.md` — it is the source of truth.**
Read §0 there before working. Track status in `PROGRESS.md`; log decisions in `docs/DECISIONS.md`.

## Commands

| Command             | What it does                                            |
| ------------------- | ------------------------------------------------------- |
| `npm run dev`       | Vite dev server                                         |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`)     |
| `npm run lint`      | ESLint (incl. layer rules) + `prettier --check`         |
| `npm run format`    | Prettier write                                          |
| `npm test`          | Vitest unit tests (`src/**/*.test.ts`, `scripts/*.mjs`) |
| `npm run build`     | Production build to `dist/` (+ Vite manifest)           |
| `npm run size`      | gzip size per file; fails if a SPEC §3.3 budget is hit  |

Node 22 (`.nvmrc`; Vitest 5 needs ≥ 22.12).

## Phase workflow (SPEC §0)

One phase at a time. At the end of each phase: typecheck, lint, test, build, size → update
`PROGRESS.md` → commit `phase-N: <what>` → stop and tell the user what to check in the browser.
Never silently drop or reinterpret a requirement; propose and ask.

## Architecture map

```
src/main.ts      boot: storage → store → hash router → render; loads config
src/app/         router, store, events, config loader, validate, storage + records
src/core/        PURE logic (decimal, sigfig, scales, check, rng, questions, …)
src/scene/       three.js infrastructure; stage.ts composes it and runs the on-demand loop
src/tools/       types.ts = contract (ToolModule: factory, config, strings, rules, generator,
                 learn script); registry.ts lists tools; <id>/index.ts exports `toolModule`
src/modes/       session.ts = lazy 3D runtime of a tool screen; learn / practice / exam
                 controllers, answer input, feedback, highlights
src/learn/       Angka Penting module (lazy chunk): lessons, widgets, quiz generators + runner
src/ui/          DOM screens; build elements with ui/dom.ts `h()`/`fill()` (text only);
                 tool-screen.ts is the shell that lazy-loads modes/session.ts
src/i18n/        id.ts shared strings (`t`, `tk` for runtime keys); id/<tool>.ts per tool,
                 registered with registerStrings() when the tool loads
public/config/   app.json, standards.json, tools/<id>.json (editable without rebuild)
scripts/size.mjs bundle budget check
```

## Layer rules (enforced by ESLint `no-restricted-imports`)

- `core/` imports nothing from `app/ scene/ tools/ modes/ learn/ ui/ i18n/`, no `three`, no DOM
  globals. It returns i18n _keys_, never strings.
- `scene/` must not import `tools/ modes/ learn/ ui/`.
- `tools/` imports `core/` and `scene/`; another tool only through its `index.ts`.
- `ui/ modes/ learn/` may import anything except a tool's internals (use its `index.ts`).

## Conventions

- TypeScript strict, no `any` (use `unknown` + narrowing), named exports, files ≤ ~400 lines.
- Identifiers and comments in English; user text only via `src/i18n/`.
- Measurement math uses the `Dec` type (BigInt); never compare readings as floats.
- 1 world unit = 1 mm. UI numbers use a decimal comma; 3D LCDs use a point.
- Engineering values live in config JSON with a `source` field; flag doubts, never edit silently.
- No real brand names or trade dress anywhere.
- Config is validated key by key against the shipped JSON (`app/validate.ts`); bad keys fall back
  to defaults and are shown to the user.
- localStorage goes through `app/storage.ts` (versioned, try/catch, backup on unknown data).
- Tests sit next to the code (`foo.ts` + `foo.test.ts`). Every diagnosis rule gets a test.
- Diagnosis rules: a tool passes `[...ownRules, ...SHARED_RULES]` to `checkMeasurement`; every
  `messageKey` must exist in `i18n/` (guarded by `src/i18n/id.test.ts`).
- Question generation uses only `core/rng` and exact/basic arithmetic (no `Math.log/sin/cos`).
- No per-frame allocations in hot paths; render on demand (`ctx.requestRender()`; `update()`
  returns true only while animating). Tools add to `ctx.scene`, take materials from
  `ctx.materials`, and free everything in `dispose()` (`scene/dispose.ts`).
- Debug: `?debug=1` shows fps/draw calls/memory and a 20× remount memory test.
- Runtime dependency: only `three`. Ask before adding any dependency.
