# `typescript-nedb-orm` — Repository Analysis & Modernization Path

-   **Repository:** `typescript-nedb-orm` v1.7.0
-   **Last commit:** 2023-10-22 (`746fda1 Update README.md`)
-   **Analysis date:** 2026-11-29
-   **Scope:** static review of source, tests, packaging, CI, and dependencies, plus small runtime/type probes. No source code was changed.

## Baseline

The repository is healthy on the surface:

| Check                         | Result                                                    |
| ----------------------------- | --------------------------------------------------------- |
| `npm test -- --ci --coverage` | 15 tests pass; 100% lines/functions, 89.47% branches      |
| `npm run lint`                | clean                                                     |
| `npx tsc --noEmit`            | clean                                                     |
| `npm audit --omit=dev`        | 0 vulnerabilities                                         |
| `npm audit` (incl. dev)       | 16 vulnerabilities: 1 critical, 9 high, 5 moderate, 1 low |

Installed toolchain: TypeScript 4.9.5, Jest 29.3.1, ESLint 8.50.0, ts-jest 29.0.3, `@seald-io/nedb` 3.1.0 (current upstream: 4.1.2).

The implementation is essentially one 92-line file, `src/orm.ts`, so issues are concentrated in API design, state handling, tests, and release infrastructure rather than code volume.

## Findings

### 1. Single global datastore with a hardcoded path (highest impact)

`src/orm.ts:12` holds one `private static database`, and `getDatabase()` (`src/orm.ts:44-52`) always creates:

```ts
new Datastore({ filename: 'data/datafile.json', autoload: true })
```

Consequences:

-   Every subclass shares one file. Two entity classes with overlapping fields collide. This is exactly the project's own roadmap issue #2.
-   The path is relative to `process.cwd()`, so behavior depends on where the consumer launched Node.
-   There is no way to use `inMemoryOnly`, a custom filename, or isolated stores in tests.
-   `autoload: true` is used without awaiting `autoloadPromise` or supplying `onload`, so load/corruption errors are not reported through `save()`/`find()`. NeDB buffers commands until load finishes, so there is no ordering race, but failures surface as unhandled errors rather than rejected API calls.

### 2. `save()` is not idempotent — verified

`save()` (`src/orm.ts:19-29`) inserts a document when `_id` is absent but never writes the generated `_id` back to `this`.

Probe against the built `lib`:

```text
after first save:  returned id = T4wzSkFiXOP6XRoe | instance id = undefined
after second save: returned id = rIBo5gLPoMtfrhXg | instance id = undefined
count of X = 2
```

Calling `save()` twice on the same instance silently creates duplicates. Related problems:

-   The constructor only copies `_id` (`src/orm.ts:15-17`); any field the subclass forgets to copy is silently dropped on the next save, because `save()` replaces the whole document rather than using `$set`.
-   Static `update()` uses `$set` (`:66-70`) while instance `save()` replaces (`:22`) — inconsistent semantics. The static API also cannot express NeDB operators such as `$inc`/`$push`.
-   `toDocument()` uses `JSON.parse(JSON.stringify(this))` (`:40-42`): `Date` becomes a string, `undefined` is dropped, `NaN`/`Infinity` become `null`, `Map`/`Set` become `{}`, and circular structures throw. It is typed as `T` even though it returns a plain JSON-shaped clone.

### 3. `delete()` leaves the instance in a broken state — verified

`delete()` (`:31-38`) throws for a missing `_id` with a misleading message and does not clear `_id` after a successful delete:

```text
delete without id: Could not delete the document with _id=undefined
save after delete: 0 documents updated instead of one.
```

The `let deleted` variable is left undefined on the no-id path, relying on `undefined !== 1` to throw. Errors generally are generic `Error` strings with no error types or codes.

### 4. The type API is not bound to the model — verified

Static methods declare their own independent generic `T`, so nothing ties them to the ORM subclass:

-   `Person.find<IUnrelated>({ color: 'red' })` and `Person.count<IUnrelated>()` both compile.
-   Projections are typed `Partial<T>`, so valid NeDB syntax `{ email: 1 }` fails with `TS2322: Type 'number' is not assignable to type 'string'`.
-   Queries typed `Partial<T>` cannot express `$gt`, `$in`, `$or`, dot-notation, or regex.
-   The unexported `IORM` interface declares `save(): void` (`:7-9`) while the implementation returns `Promise<T>`. TypeScript accepts this only because `void`-returning signatures accept any return type, so the interface provides no real contract.

### 5. Tests give more confidence than they should

-   `test/orm.test.ts:65-71`: `expect(deletePerson).not.toThrow()` wraps an **async** function without awaiting it. A rejected delete would not fail this assertion.
-   Tests share one datastore and depend on execution order; later tests assume earlier saves/updates happened. `beforeAll` drops the DB but there is no cleanup.
-   `test/orm-edge.test.ts:7,14` permanently replaces `ORM.getDatabase` with `jest.fn()` and never restores it.
-   Coverage is 100% lines/functions but only 89% branches. No tests for double-save, `_id` propagation, delete state, projection syntax, `findOne` misses, `toDocument` fidelity, or datastore configuration.
-   E2E packages depend on `typescript-nedb-orm: "*"` and install from npm, so they test the **published** package rather than the code in the repo.

### 6. CI/release wiring is stale and partly ineffective

-   Node matrix is 14/16/18 — all EOL in 2026. Publish uses Node 16. `actions/checkout@v3`, `actions/setup-node@v3`, `codecov/codecov-action@v3` are outdated.
-   CI calls `npm run build --if-present`, but **there is no `build` script**, so CI silently skips compilation.
-   `e2e-tests.yml` triggers on `workflow_run` of "Node.js Package" (i.e. only after a release), and its `if: github.event.workflow_run.conclusion == 'success'` makes manual `workflow_dispatch` runs skip. It also has a dead `umd` matrix entry that is explicitly skipped.
-   Publishing uses a long-lived `npm_token` secret rather than OIDC trusted publishing/provenance; there are no `permissions:` blocks or pinned actions.
-   `auto-approve.yml` auto-approves self-reviews when a comment contains an emoji — questionable practice for supply-chain hygiene.
-   `e2e/run-e2e-tests.sh` duplicates CI logic but lacks `set -euo pipefail`, uses unquoted paths, and deletes lockfiles.

### 7. Packaging and developer ergonomics

-   No `exports` field; package is CommonJS-only (`main: lib/index.js`) while an E2E suite claims ESM support. No `engines` field.
-   Build relies on deprecated `prepublish`; `prepare: husky install` runs on git installs and can fail when devDependencies are absent. There is no clean-build step, so stale files can linger in `lib/`.
-   `"license": "GPLv3"` is not a valid SPDX identifier (`GPL-3.0-or-later` would be). GPL also has implications for library consumers.
-   `tsconfig.json` has no `skipLibCheck`, `noUncheckedIndexedAccess`, `isolatedModules`, or `verbatimModuleSyntax`; `target: ESNext` + `module: CommonJS` is an odd combination for a library.
-   Full `npm audit` reports 16 dev-only vulnerabilities (1 critical in `@babel/traverse`, 9 high, 5 moderate, 1 low) from the 2023 lockfile. Runtime dependencies are clean.
-   `@seald-io/nedb` 3.1.0 ships typings labelled "2.1.0"; its API types use `any` for queries/projections, which the ORM does not improve on.
-   README has minor typos and an incorrect coverage command (`npx jest -- --coverage`), and does not document the single-database caveat.

> Note: untracked `.husky/post-*` git-lfs hooks in this workspace appear to be environment artifacts, not repository content.

## Modernization path

### Phase 0 — hygiene (low risk, no API change)

-   Add `build: tsc`, `typecheck: tsc --noEmit`, and `clean`; replace `prepublish` with `prepack`/`prepublishOnly`.
-   Move Husky setup out of `prepare`.
-   Refresh the lockfile, apply `npm audit fix`, bump TypeScript/Jest/ESLint/Prettier/NedB, and fix audit findings.
-   Modernize CI: Node 20/22/24, v4 actions, explicit build + typecheck gate.
-   Run E2E on PRs against a locally packed tarball; drop the `umd` entry.
-   Add SPDX license identifier and `engines`.

### Phase 1 — correctness fixes (mostly non-breaking)

-   Write `_id` from `insertAsync` back onto the instance and make `save()` idempotent.
-   Clear `_id` on delete; make delete without `_id` harmless or explicitly documented.
-   Replace the JSON round-trip with an explicit serializer/`structuredClone` plus validation.
-   Add typed error classes.
-   Restore mocks in edge tests; fix the async `not.toThrow` assertion.
-   Add regression tests for each verified bug.

These are small changes with outsized value.

### Phase 2 — v2 API design (breaking, versioned)

-   Decouple persistence from the model: accept a `Datastore` or factory via constructor/options; support per-model files/collections and in-memory stores; await `autoloadPromise` with proper error propagation; expose lifecycle/compaction.
-   Bind statics to the entity type, e.g. a `Repository<T>` returned by a typed factory, or `declare this`-based statics.
-   Model queries and projections on NeDB's real syntax instead of `Partial<T>`.
-   Publish migration notes and keep a compatibility shim if practical.

### Phase 3 — packaging and storage strategy

-   Add `exports` with explicit CJS/ESM entry points, or clearly document CJS-only and drop the misleading ESM E2E test; add `types` under `exports`.
-   Evaluate whether NeDB is still the right engine: it is single-process, file-based, and lacks transactions, schema, and migrations.
-   If requirements grow, put it behind an adapter interface and evaluate SQLite (`node:sqlite`/`better-sqlite3`) or LMDB. Otherwise stay on NeDB 4.x and document the constraints.

### Phase 4 — release and maintenance

-   Adopt npm trusted publishing with OIDC + provenance.
-   Add changesets/semantic-release.
-   Remove or tighten the auto-approve workflow.
-   Add a security policy and dependency-update automation.

## Suggested first PR

Implement Phase 0 + Phase 1 together:

1. Build/typecheck scripts, CI/action/dependency refresh, SPDX license, `engines`.
2. Fix `_id` propagation, `save()` idempotency, and delete state.
3. Fix the async assertion and mock restoration; add regression tests.

Leave the breaking v2 design for a separate discussion.
