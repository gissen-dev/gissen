# Audit Backlog

Findings from `CODE_AUDIT_PHASE4.md` that are **not** addressed in the current
fix batch (which covered C-1, H-1, H-2, H-3, H-4, M-1, M-4, and the docs-level
parts of M-2/M-3, plus L-9 and L-10). Kept here so they aren't lost.

## LOW

- **L-1 — Stale selection when removing an ancestor of the selected node.**
  `removeComponent` clears selection only on an exact id match, not when the
  selected node is inside the removed subtree. Currently unreachable via the UI
  (only the selected node is deletable) but latent for the store API / future
  per-node delete. _Status: open, latent._
- **L-2 — Internal `id` falls through to user-component DOM.** `CanvasNode`
  passes `id` to the rendered component; a component that doesn't declare an
  `id` prop gets it as a fallthrough DOM attribute. _Status: open; consider
  `data-gissen-*` or documenting that components should declare `id`._
- **L-3 — `validateData` strips unknown envelope keys.** Zod strip mode drops
  extra top-level keys (e.g. `meta`) from the returned object. Harmless today
  (the editor discards the return), but the "returns typed data" contract loses
  caller metadata. _Status: open; use `.passthrough()` or document._
- **L-4 — Delete guard misses shadow-DOM editables.** `useSelection` inspects
  `e.target`; a web component with an internal input reports the host element,
  so Backspace can delete a node mid-typing. `event.composedPath()[0]` closes
  it. _Status: open._
- **L-5 — Negative numbers hard to type on iOS; `Number()` coercions.**
  `inputmode="decimal"` has no minus key on iOS; `Number()` also accepts
  `"0x10"`→16 and `"1e3"`→1000. _Status: open._
- **L-6 — Garbage number drafts persist with no visual signal.** Pasting `abc`
  leaves the input showing `abc` while the model keeps the prior value. Blur now
  normalizes _valid_ numbers (H-2) but invalid drafts still have no invalid
  styling / cue. _Status: partially mitigated (valid values clamp on blur);
  invalid-state styling still open._
- **L-7 — Async-component workaround has runtime cost.** `defineAsyncComponent`
  for `CanvasSlot` ships a separate chunk and makes first slot render async. A
  plain circular import between the two SFCs resolves fine. _Status: open._
- **L-8 — `structuredClone(defaultProps)` throws for non-cloneable defaults.**
  Config validation permits `z.unknown()` defaults, so a function/Component
  default passes validation then throws `DataCloneError` on first insert.
  _Status: open; validate cloneability at config time._

## NIT

- **N-1 — Dead refine on the render schema.** The `null`/`undefined` refine is
  already covered by the union; meanwhile `render: {}` passes as a "component."
  _Status: open._
- **N-2 — Dead optional chain.** `component.props?.id` in `validate-data.ts` is
  unreachable after the preceding props guard. _Status: open._
- **N-3 — Misleading test name.** `tests/placeholder.test.ts` actually tests
  `defineGissenConfig`. _Status: open._
- **N-4 — Wrong empty-state message.** `EditorPanel` shows "no editable
  properties" for unknown-type components too (e.g. after a config swap), which
  is the wrong message for that state. _Status: open._
- **N-5 — Select option key collision.** `SelectInput` keys options by
  `String(opt.value)`, so `1` and `'1'` collide. _Status: open._
- **N-6 — Redundant `update:data` on intermediate drafts.** Typing `1.` after
  `1` re-commits the same value, emitting a no-op `update:data`. Harmless but
  hosts persisting on every emit see no-op saves. _Status: open._
- **N-7 — Lint formatting warnings in the example.** 18
  `vue/singleline-html-element-content-newline` warnings in
  `examples/nuxt-ssr/components/*.vue` (fixable with `pnpm lint:fix`).
  _Status: superseded. Since Phase 8, `examples/**` is excluded from the root
  eslint config entirely (locked decision 2: examples are consumers, each
  with its own scaffolded tooling, not this monorepo's conventions) — these
  warnings no longer surface at all, in either direction._
- **N-8 — Tagline vs. stubs.** `packages/create-gissen-app` is a "not
  implemented" stub while the README leads with "Agent-native." (The other
  half of this item closed in Phase 7: `packages/mcp` is a working MCP
  server, not a stub — see `docs/devlog/phase-7.md`.)
  _Status: open (acceptable for pre-alpha)._
- **N-9 — Reserved-`id` refine does not cover `root.fields`.** The H-3 fix
  rejects a component field named `id`, but the root schema
  (`config-schemas.ts`, `gissenConfigSchema.root.fields`) accepts one. Root has
  no node identity and no panel editing, so nothing corrupts today — asymmetry
  only. _Status: open._
- **N-10 — `root.defaultProps` is not validated at all.** The 2026-09-26
  `defaultProps` fix (see `docs/devlog/phase-7.md`) only extended
  `componentConfigSchema`'s `.superRefine`; `gissenConfigSchema`'s `root` is a
  plain `z.object` with no equivalent check, so `root.defaultProps` accepts an
  out-of-range number, an unknown key, or even `id` — the same class of
  asymmetry as N-9, just for value checking instead of the reserved-key check.
  `validateData` does validate `root.props` against `root.fields` (same
  `validateScalarFieldValue`), so the gap is config-time only. _Status: open._

## MEDIUM (deferred — whole-config / whole-document structural checks)

Both items below need context wider than a single component's own schema for
a *full* fix — either the fully assembled `GissenConfig` (to resolve another
component's `allow` list) or the whole document tree (to compare every
node's `id` against every other) — neither of which fits inside
`componentConfigSchema`'s per-component `.refine`/`.superRefine`, which runs
before the surrounding config or document is fully assembled. (The slot item
also has a shape-only part — e.g. "`defaultProps` must be an array" — that
needs no such context; that part is skipped by choice, not blocked by this
constraint — see that bullet.) Grouped here to be designed and resolved
together, at the v1.0 structural-validation boundary, rather than patched one
at a time.

- **`defaultProps` for slot fields is not validated by `validateConfig`.**
  2026-09-26: fixed non-slot `defaultProps` range/type/option/`id`/`null`
  checking at the source (`validateConfig`, see `docs/devlog/phase-7.md`)
  but deliberately left slot-field `defaultProps` untouched — a
  config can declare `defaultProps: { children: 'not-an-array' }` on a slot
  field, or valid-looking children whose `type` isn't in the slot's `allow`
  list, and `validateConfig` accepts it; `createComponent` then splices it
  into the node as-is (with ids regenerated), and only `validateData` catches
  a malformed result, after the fact. A partial check (e.g. "must be an
  array") was deliberately not added either — it would create a false
  impression that slot defaults are covered when allow-list and recursive
  shape checks still aren't. _Status: open by design._
- **Node `id` uniqueness is not validated.** `validateData` requires every
  node to have a non-empty string `id`, but nothing checks that two nodes in
  the same document don't share one — only `gissen-mcp`'s own
  `DuplicateComponentIdsError` (a document-level, not config-level, check)
  catches that today, and only there. _Status: open by design._

## MEDIUM (deferred by design)

- **M-2 / M-3 — Deep-reactivity requirement & external-`data` re-validation.**
  The fix batch shipped only a dev-mode `console.warn` when the bound `data` is
  not a deeply reactive proxy (`toRaw(x) === x`) — an earlier revision of this
  entry overstated that the docs-level parts existed. They were added by the
  validation-tolerance follow-up: `apps/docs/editor.md` now documents the
  deep-reactivity requirement on `v-model:data` and the external-replacement
  policy (validated once at mount; swapping documents in is on the caller's
  honor). The full fixes (normalizing input, watching external `data`
  replacement for re-validation) remain **deferred to the undo/redo phase by
  design** — they interact with the variant-A immutable-update plan noted in
  `GissenEditor.vue`. _Status: warn + docs done; normalization/re-validation
  intentionally deferred._

## Surfaced during this fix batch (not in the original audit)

- **`defineGissenConfig` result is not assignable to `GissenConfig`.** Passing a
  `defineGissenConfig(...)` result directly to `validateData(data, config)` or
  `createComponent(type, config)` fails to typecheck: the narrowly-inferred
  config type is not assignable to the wide `GissenConfig` parameter because
  `render: Component<SpecificProps>` is not assignable to
  `Component<genericProps>` (variance). The `:config="config"` → `<GissenEditor>`
  binding works (Vue template checking is lenient), so real apps rarely hit it,
  but the docs' Utilities snippet is technically affected. Surfaced by the new
  docs typecheck (Phase 2). _Status: **fixed in Phase 6** — `ComponentConfig.render`
  is deliberately loose (`Component`) at the registry level, and the precise
  per-component check moved to `defineGissenConfig` (`InferRenderProps`).
  Assignability verified empirically; see `docs/devlog/phase-6.md`._
- **Number-input caret / IME behavior is unverified in CI.** The Phase 4 tests
  assert model/draft-string state in jsdom; caret position and IME composition
  are not exercised (no browser-level test harness). _Status: open._

## Surfaced during Phase 6 (production renderer + SSR)

- **A `root.render` component that doesn't render its default slot crashes the
  editor.** The canvas DnD zone lives inside GissenRoot's default slot; if the
  root component never renders the slot (observed with a `template`-string
  component under Nuxt's runtime-only Vue build), `innerEl` stays `null`,
  `useDraggable` hands it to Sortable, and app init dies with the cryptic
  ``Sortable: `el` must be an HTMLElement, not [object Null]``. _Status:
  **fixed in the pre-Phase-7 hardening batch** — `useCanvasZoneDnD` defers
  Sortable init (`immediate: false` + manual start after mount) and skips it
  with a dev-mode error ("does your root.render component render its default
  slot?") when the zone element is absent; the editor degrades to
  editing-without-DnD instead of crashing. Pinned by an unmocked-Sortable
  regression test (`tests/components/canvas-degradation.test.ts`); see
  `docs/devlog/hardening-pre-phase-7.md`._
- **`dist/index.d.ts` still imports `./components/GissenEditor.vue`.** The dts
  bundling never resolved the SFC's types, so the published `index.d.ts` starts
  with an unresolvable `.vue` import and consumers see `GissenEditor` as `any`
  — its props (`config`, `v-model:data`) are not type-checked in consumer code.
  Pre-existing (verified present on `main`); masked every config-typing bug
  until Phase 6's plain-`.ts` `GissenRender` shipped real types. _Status:
  **fixed in the pre-Phase-7 hardening batch** — the plugin's Vue processor was
  never running (auto-detection misses `.vue` files deeper than two directory
  levels); `processor: 'vue'` + `cleanVueFileName: true` in `vite.config.ts`
  produce a self-contained bundled dts. Verified from a consumer install both
  ways (fix present/absent) by the new required-pre-publish probe
  (`pnpm probe:consumer`); see `docs/devlog/hardening-pre-phase-7.md`._

## Fixed by the validation-tolerance follow-up (2026-07-04)

Policy (locked): `validateData` must accept every state reachable through
legitimate editor operations. Structural corruption stays strictly rejected
(unknown types, malformed tree, wrong value types, `allow` violations);
value-level incompleteness is tolerated — absent/`undefined` props are valid,
for components and root alike, since `JSON.stringify` drops `undefined` and
round-tripped documents lack cleared keys.

- **P1 — Clearing a number field produced an invalid document.** Clearing
  stores `undefined` (locked decision, never 0), which the required-prop check
  rejected on the next load. _Fixed: absent/undefined props validate; pinned in
  `tests/store/invariants.test.ts` incl. a JSON round-trip._
- **D-1 — Mid-typing out-of-range numbers reached the model.** `onInput`
  committed values as-typed while the new range checks reject them, so a host
  persisting `update:data` mid-type saved an unloadable document. _Fixed: a
  parsed-but-out-of-range draft is treated like an unparseable intermediate —
  the model keeps its last valid value, no clamping in `onInput`, blur
  normalizes (clamp → step-snap). Pinned in invariants + fields tests._
- **D-2 — Configs with `root.fields` could not mount an empty document.** Every
  configured root field was required while `root.defaultProps` was never
  applied and no root editing UI exists. _Fixed: absent root props validate,
  and `createEmptyData(config)` now applies `root.defaultProps` (cloned,
  mirroring `createComponent`)._
- **Editor-output invariant assumed complete `defaultProps`.** Inserting a
  component whose non-slot field has no default yielded a "required prop
  missing" tree. _Fixed by the same tolerance: absent props validate._

## Surfaced during Phase 8 (documentation)

Found while writing the API reference and guides. Labels: **pre-beta** means
decide before a beta; **breaking** means fixing it changes the public API, so it
has to land before a beta, not after. The docs describe the current behavior
and are updated in the same commits as the fixes, which the coverage test
enforces. Only the server-version entry was fixed in this phase.

- **A render component must declare an `id` prop, or `defineGissenConfig`
  rejects it.** `InferRenderProps` is `Partial<non-slot fields> & { id: string }`,
  so a component with only its field props fails the type check with
  `Property 'id' is missing`. Most components never use the id. Declaring it
  as a prop also stops Vue from falling it through onto the root element as a
  DOM attribute. The Quickstart has to explain this on its first component.
  _Status: open. Options: make `id` optional in `InferRenderProps`, or document
  it as the convention (current state). Labels: pre-beta, breaking._
- **`gissen/render` cannot validate.** It exports `GissenRender` and
  `defineGissenConfig`, not `validateData`. The Rendering guide recommends
  `gissen/render` for render-only apps and also recommends validating
  untrusted data before rendering, so a strict render-only app has to import
  the barrel for one function. _Status: open. Labels: pre-beta._
- **`validateData` accepts duplicate ids; `gissen-mcp` rejects them.** The MCP
  document pipeline runs `assertUniqueIds` on every read ("the one check
  `gissen` itself doesn't make"). A document that `validateData` and the editor
  accept can therefore be refused by the MCP server. _Status: open. Labels:
  pre-beta, breaking._
- **`GissenValidationError.issues` exposes zod's `ZodIssue[]`.** The public
  type depends on a library the consumer did not choose. The docs tell readers
  to use `path` and `message` only. _Status: open. Labels: pre-beta,
  breaking._
- **`createComponent` throws a plain `Error` for an unknown type.** Every other
  failure in the public API is a `GissenValidationError`, so one
  `instanceof` check does not cover all of them. _Status: open. Labels:
  pre-beta._
- **`gissen-mcp` reported its version as `0.0.0`.** `SERVER_VERSION` in
  `packages/mcp/src/server/create-server.ts` was a hand-synced constant and was
  not updated for `0.1.0-alpha.0`, so a client's initialize handshake showed
  `gissen-mcp 0.0.0`. _Fixed: the version is injected from package.json at
  build time (`build-version.ts`, used by tsup and vitest), and two tests
  compare it with package.json: one in-process, one against the built CLI.
  Changeset: patch for `gissen-mcp`._
- **`add_component` takes no `props`.** An agent needs two calls to add a
  filled-in component: `add_component`, then `update_component`. The tool
  descriptions say so. Documented as is. _Status: open, possibly by design.
  Labels: pre-beta._
- **Public and internal CSS variables share one prefix.** Every `--gissen-*`
  variable is declared in the same `:root` block, so nothing says which are
  theme variables and which are layout details. `--gissen-chrome-height` is the
  clear internal case: its comment describes editor layout, and it is expected
  to change with a responsive editor layout. The API reference leaves it out,
  and the coverage test keeps an explicit list of internal variables. Before
  v1.0, split the public theme variables from the internal ones and move the
  internal ones to a separate prefix. A documented variable is a semver
  commitment like an export, so check the six that were first documented in this
  phase, because the coverage test required them: `--gissen-border-strong`,
  `--gissen-text-faint`, `--gissen-node-outline`, `--gissen-danger`,
  `--gissen-danger-light` and `--gissen-radius`. _Status: open. Labels:
  pre-beta._
- **Theme variables set on an ancestor miss the editor's portals.** The select
  field's menu (Reka's `SelectPortal`) renders in `body`, outside the editor,
  so `--gissen-*` variables set on an ancestor do not reach it. Only `:root`
  themes the whole editor. Setting them on an ancestor is a real scenario: two
  editors with different themes on one page, or a dark theme through a class on
  the host's container. Found in Phase 8 when the playground set the accent on
  its wrapper and the select menu stayed indigo; the docs state the limitation
  and the playground sets the variables on `:root`. Rendering the portal inside
  the editor is not the fix: portals go to `body` so the host's
  `overflow: hidden` and `z-index` cannot clip them. The fix is a portal
  container at the editor's root that inherits the theme variables but is not
  clipped. How to do that with Reka's `to` is decided in the hardening brief,
  in the same batch as the split above. _Status: open. Labels: pre-beta._
- **`CONTRIBUTING.md` named the docs package `docs`.** The package is
  `gissen-docs`, so `pnpm --filter docs dev` matched nothing. _Fixed in the
  Phase 8 documentation pass._

## Surfaced during Phase 8, continued (MCP guide and examples)

- **[pre-beta][breaking] Separate schema from render in the config API.**
  `GissenConfig` couples field schema (pure data, needed in any runtime) with
  render components (Vue, browser/SSR only). Every non-browser consumer has
  to work around it: `gissen-mcp` rewrites `.vue` imports to stubs (with a
  documented residual gap), its fixtures use `render: () => null`, and a
  Nitro server route validating with `validateData` cannot import the config
  at all. The `nuxt-ssr` example currently splits schema and render by hand
  as a workaround. Target: a render-free schema usable anywhere, with the
  editor config composed from schema plus a component map; `validateData`
  and `gissen-mcp` consume the schema directly. _Status: open._
- **A slot component's CSS has to know the editor's own wrapper classes.**
  `GissenRender` emits a component's named-slot children directly; the
  editor wraps the same children in its own `.gissen-slot` / `.gissen-node`
  elements first (see the Editor guide). A component whose layout depends on
  direct-child selectors (flex/grid rows, gaps) renders correctly in
  `GissenRender` but breaks in the editor canvas unless it also styles
  `:deep(.gissen-slot)` and `:deep(.gissen-slot > .gissen-node)` to match.
  `examples/layouts-and-slots`'s `Columns.vue` and `Column.vue` need this;
  `examples/nuxt-ssr`'s `Container.vue` already carried it, undocumented,
  since Phase 6. Nothing in the docs said this convention existed until the
  Slots guide and this example made it unavoidable to notice.
  The wrapper CSS only covers layout every child shares. A size one child
  sets for itself (`flex`, `width`, `grid-column`) lands inside its
  `.gissen-node`, not on the flex or grid item, so in the editor children of
  flex and grid containers do not control their own size. Found in the
  Phase 8 review: `layouts-and-slots` had a per-column `width` field that
  worked in `GissenRender` and did nothing in the editor; the field was
  removed and the Slots guide states the limitation. Beta must not ship with
  this limitation. How to fix it is decided in the API hardening brief.
  _Status: open. Labels: pre-beta._

## Surfaced during Phase 8, continued (playground and landing)

- **The editor has no layout for a narrow screen.** `.gissen-editor` is a fixed
  three-column grid: `--gissen-sidebar-width` (260px) + the canvas +
  `--gissen-panel-width` (300px). At 375px the canvas has about 0px left. The
  playground works around it with a frame that scrolls sideways (the editor keeps
  a 960px minimum there) and opens on Preview on small screens. Shrinking the
  panels through the CSS variables was rejected: those variables are about to be
  split into public and internal ones (see the CSS variables entry above). A real
  narrow layout belongs to the editor itself. _Status: open, planned for the
  responsive-layout phase. Labels: pre-beta._
- **A bundler that duplicates the editor's modules breaks the canvas silently.**
  The editor store's injection key is a module-scope `Symbol('gissen-editor-store')`
  in `useEditorStore.ts`, and `CanvasNode` loads `CanvasSlot` lazily
  (`defineAsyncComponent`). VitePress builds two chunks per page (one for the first
  load, one for in-site navigation); with a static `import` of the editor in a page,
  each chunk got its own copy of the editor and the lazy `CanvasSlot` chunk imported
  the other copy. Its `inject` then missed the store, the console showed
  `useEditorStore() was called outside of a <GissenEditor> context`, and every slot
  rendered empty (a `Columns` node showed `<div class="columns"><!----></div>`).
  Only the editor's own `Hero` rendered, so it looked like a data problem. The
  playground avoids it by importing the editor through a dynamic import, which gives
  both page chunks one shared copy. The library side could use
  `Symbol.for('gissen-editor-store')` (a shared key) or a string key, so a duplicated
  module still finds the store. _Status: open. Labels: pre-beta._
- **No package says which Node it needs.** The published `gissen` and
  `gissen-mcp` have no `engines` field; only the private workspace root does
  (`>=20`). Node 20 reached end of life in April 2026. The docs now state the
  real minimums, taken from the tools rather than from memory: the Quickstart
  needs Node 22.12 or newer (Vite 8 and create-vite: `^20.19.0 || >=22.12.0`,
  with the 20 line dropped because it is out of support), and the Nuxt page needs
  22.22.3 or newer, or 24.15 or newer (Nuxt 4.6:
  `^22.22.3 || ^24.15.0 || >=26.0.0`). CI runs the
  workspace on 22 and the consumer checks on 22 and 24. The docs being stricter than
  the metadata is deliberate for now. Add `engines` to the published packages, and
  raise the root's, as a package-metadata change in the hardening batch before the
  beta. `release.yml` still sets up Node 20 and is left alone until then: release
  pipeline changes need their own approval. _Status: open. Labels: pre-beta._

## Surfaced in the Phase 8 review

- **Nuxt 4's `useFetch` hands the editor a shallow document.** Since Nuxt 4,
  `useFetch` and `useAsyncData` return a `shallowRef` unless called with
  `deep: true`. `examples/nuxt-ssr`'s editor page bound that ref straight to
  `v-model:data`, so the panel showed an edit and the canvas did not (checked
  in a browser: the Hero title changed in the panel, the canvas kept the old
  one). The only signal was the dev-mode `console.warn` from M-2, printed in
  the server log, not in the browser. Fixed in the example and called out on
  the Nuxt page. The library side is M-2: the editor depends on deep
  reactivity, and the most common Nuxt data path does not provide it. Decide
  in the hardening batch whether the editor should accept a shallow ref
  (copy into its own deep state, emit replacements) or fail loudly.
  _Status: open. Labels: pre-beta._
- **`validateData` copies and strips the top two levels only.** It returns
  zod's parsed copy: unknown keys are dropped on the document, on `root` and
  on each node in `content`, but slot children live under
  `props.catchall(z.unknown())`, so nested nodes come back as the caller's
  own objects with their extra keys. The editor also ignores the return value
  (`GissenEditor.vue` validates `modelData.value` and keeps the original), so
  a top-level node's extra key survives in the editor and not in a validated
  copy. Documented as it is on the API page. Decide one rule (strip at every
  depth, or reject unknown node keys) in the hardening batch.
  _Status: open. Labels: pre-beta._
