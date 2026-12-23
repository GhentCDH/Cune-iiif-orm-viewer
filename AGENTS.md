# AGENTS.md

Guidance for AI coding agents working in this repository. Read this before making changes.

## What this is

`@ghentcdh/cune-iiif-orm-viewer` is a **Vue 3 component library** (not an app) that renders
IIIF Presentation 3 manifests of cuneiform tablets from the Cune-iiif-orm project. It shows
image layers (OpenSeadragon + Annotorious), ATF transliterations, translations, data links
and metadata side by side, with hover sync between image annotations and transliteration
signs. It is published to npm and consumed by host apps. `demo/` is a small standalone app
used for development.

Stack: Vue 3.5 (`<script setup>`, Composition API) · TypeScript 6 · Pinia · PrimeVue 4 ·
Tailwind 4 (`tailwindcss-primeui`) · SCSS (Dart Sass 1.x) · Vite 8 (Rolldown, library mode) ·
`@iiif/helpers` Vault · OpenSeadragon 5 · Annotorious 3.5 · splitpanes · DOMPurify.

## Commands

Use **pnpm** (pinned in `packageManager`). `pnpm-lock.yaml` is what CI uses
(`--frozen-lockfile`). Do not use npm: it would create a `package-lock.json`, which is gitignored.
Node 22 is the target (CI and `@tsconfig/node22`). The minimum is Node 22.12: `@iiif/helpers` 4,
`@iiif/parser` 4 and `@vueuse/core` 15 need `>=22`, and Vite 8 needs `>=22.12` on the 22 line.

| Command | Status | Notes |
|---|---|---|
| `pnpm install` | works | |
| `pnpm dev` | works | Demo app (`demo/vite.config.ts`), Vite on :5173. Load a manifest with `?iiif-content=<manifest-url>`; example URLs come from `config.json`, which the dev server answers with `demo/config.dev.json` (all examples, plus IIIF cookbook recipes). |
| `pnpm build-only` | works | Library build to `dist/` (`cune-iiif-orm-viewer.js` + `style.css` + `.d.ts`). CI runs this after `pnpm test`. |
| `pnpm build-demo` | works | Demo build to `demo/dist/`; `pnpm preview` serves it. |
| `pnpm type-check` | runs, fails | `vue-tsc --build`. Fails on known errors only (see baseline below). |
| `pnpm build` | fails | `type-check` + `build-only` in parallel, so it fails with `type-check`. |
| `pnpm lint` / `pnpm lint:fix` | runs, fails | ESLint 10 flat config (`eslint.config.ts`). About 68 existing violations; `lint` only checks, `lint:fix` rewrites. |
| `pnpm test` / `pnpm test:watch` | works | Vitest 5 (`vitest.config.ts`, jsdom). `test` runs once, `test:watch` reruns on changes. CI runs `test` before the build. |
| `pnpm format` | works, but don't | `prettier --write src/` reformats ~37 files that don't follow the config yet, so the diff becomes noise. |

### Tests

Vitest with jsdom and `@vue/test-utils`; config scaffolded with `create-vue` (`vitest.config.ts`
merges `vite.config.ts`, `tsconfig.vitest.json` type-checks the tests).

- Tests live next to the code in `__tests__/` folders, named `*.spec.ts`
  (`src/lib/__tests__/`, `src/components/**/__tests__/`).
- Keep the jsdom environment. happy-dom makes DOMPurify keep nested disallowed tags, so sanitizer
  tests would pass on wrong output. Without a DOM, `expandTarget` can't parse SvgSelector shapes
  (it warns and leaves `points` unparsed).
- IIIF tests never touch the network: `createTestVault()` (`src/__tests__/createTestVault.ts`) is
  a fresh `Vault` whose `customFetcher` serves fixtures from `src/__tests__/fixtures/` and rejects
  unknown URLs. To add a fixture, save the JSON there and add its URL to `FIXTURES`.
- Specs that use the store mock `@/lib/useVault.ts` with `useStoreVault` from
  `src/__tests__/storeVault.ts` and call its `useTestVault()` per test (see `viewerState.spec.ts`).
- Fixtures are the Cune-iiif-orm manifest O.3859 (+ its 4 annotation pages) and IIIF cookbook
  recipes. **Never use O.0219, O.0220, O.0221 or BTT13 as test data.** O.3859 is
  also a demo example; that's fine, because the tests use a saved copy.
- The tests in `src/lib/__tests__/` pin down current behaviour, including odd behaviour marked
  `// todo:`. If your change alters such behaviour on purpose, update the test in the same commit.

### How to verify a change

1. `pnpm build-only` must succeed.
2. `pnpm test` must stay green. Add tests for new pure logic (`src/lib`, store helpers).
3. `pnpm type-check`: **your change must not add errors.** Known baseline:
   - ~20 errors in `cune-iiif-orm-atf-utils` (we import its raw sources): dependency noise, fix
     them in that repo, not here;
   - `src/components/ImageViewer/ImageViewer.vue` (`:annotationStyle` styler type) and
     `src/components/VueOpenSeadragon/VueOpenSeadragon.vue` (`adapter: W3CImageFormat('')`): both
     are Annotorious typing mismatches.
4. `pnpm lint`: don't add new violations in files you touch.
5. For UI or behaviour changes, run `pnpm dev`, load one of the example manifests and check the
   affected panel in a browser. Check the console as well. Expected, pre-existing console noise:
   "Discarded 5 invalid annotations", the OpenSeadragon WebGL "tainted data" warning, and a 404
   for `/favicon.ico`.

Do not fix the existing type or lint errors as a side effect of another task. Propose that as a
separate change.

## Repository map

```
src/
  index.ts                       Public API: the only exports consumers can rely on
  components/
    ManifestViewer/              Top-level component, panel registry, sidebar, splitpanes
      ManifestViewer.vue         `viewerPanels` array = panel registry (id, label, icon, component, visible)
      types.ts                   ManifestViewerProps, ViewerPanel, Layer, LayerPreset, ImageControlsScope, ManifestViewerSlots
      panels/<name>/             One folder per panel: image, layers, transliteration, translation, datasets, info
      ui/ViewerPanel.vue         Shared panel chrome (header, close/options buttons); exports ViewerPanelProps
      ui/ViewerSlot.ts           Renders ManifestViewer slots deep in the tree (provide/inject)
    ImageViewer/                 IIIF-agnostic image + annotation viewer (styles, hover/active, controls slot)
    VueOpenSeadragon/            Low-level OpenSeadragon + Annotorious wrapper (lifecycle, events, tile sources)
    helpers/ToggleIcon.vue
  stores/
    viewerState.ts               Main Pinia store factory (all viewer state)
    namedEntityStore.ts          Fetches ./data/named_entities.json from the host page (optional)
  lib/
    useVault.ts                  Singleton IIIF Vault (markRaw)
    useCanvasHelper.ts           Images and Choice (layer) extraction from canvases
    useAnnotationHelper.ts       Loads a canvas's or manifest's annotation pages (embedded used as is), filters by target
    useImageHelper.ts            Image resource / ImageService lookup, IIIF Image API thumbnails
    useManifestHelper.ts         Localized metadata
    LocalizationHelper.ts        IIIF language-map helpers: always use these for labels
    HtmlUtility.ts               IIIF HTML detection + DOMPurify sanitizing
    SignSelector.ts              Matches sign positions (side/line/word/char) to annotations
    ArrayHelper.ts               ensureArray
  assets/                        tailwind.css, style.scss, scss/*, icons/*.svg
  __tests__/                     createTestVault.ts + fixtures/ (O.3859, IIIF cookbook); specs sit in `__tests__/` next to the code
demo/                            Dev/standalone app (App.vue, app.ts installs Pinia + PrimeVue Aura)
  public/config.json              Example manifests of a demo build (editable after deploy)
  config.dev.json                 Example manifests in dev: vite.config.ts serves it as /config.json
vite.config.ts                   Library build + rollup externals
vitest.config.ts                 Test config (merges vite.config.ts, jsdom)
```

`docs/` and `public/` are gitignored. A local `docs/` folder, if present, holds the maintainers'
design notes (async data in stores, lifecycle flags, performance, reactive vs events). Read them
when touching the store.

## Architecture and conventions

### Component layering

`ManifestViewer` → panel components → (`ImagePanel` →) `ImageViewer` → `VueOpenSeadragon`.
Keep the lower two layers IIIF-agnostic: they take tile sources, annotations, styles and viewport
values as props and report changes as events. IIIF and Cune-iiif-orm knowledge belongs in panels,
the store and `src/lib`.

### State: `useViewerState(storeId?, panelDefaults?)`

- This is a **factory**: it calls `defineStore(storeId ?? 'viewer-state', …)()` and returns the
  store instance. Multiple viewers on one page are isolated by `viewerStateId`.
- **Every component must pass the id:** `useViewerState(props.viewerStateId)`. Without it you
  silently get the default store, which breaks multi-instance use.
- The return type is `any`, so the compiler won't catch typos in store members. Check names
  against the `return { … }` block at the bottom of `viewerState.ts`.
- Mutate through the store's actions (`setLayerPreset`, `updateLayerOpacity`, `setZoom`, …). When
  you add state, export it from the store's return object.
- Large IIIF objects stay **non-deep-reactive**: `manifest`, `canvasAnnotations` and
  `manifestAnnotations` are `shallowRef`, and the Vault is `markRaw`. Don't switch these to
  `ref`/`reactive`.
- **Async data:** never use `computed(async …)`. Use `watch` + `shallowRef` + a loading flag
  (see how `canvasAnnotations` / `manifestAnnotations` are loaded), and drop a result whose canvas
  or manifest is no longer current.
- **Annotations** come from the current canvas's pages (`canvasAnnotations`, reloaded per canvas)
  and the manifest's own pages (`manifestAnnotations`, loaded once per manifest). `annotations`
  is a computed of both, restricted to the current canvas: panels read that.
  `annotationPageIds` lists the external pages behind it. Embedded pages are never fetched, and a
  failing page only logs a `console.warn`.
- Prefer watching the semantic lifecycle flags `isReady`, `hasImages`, `hasLayers` and
  `hasAnnotations` over raw arrays. State changes propagate through reactive watchers, not an
  event bus. Keep it that way.
- The Vault is a module-level singleton shared by all viewers. Read IIIF objects with
  `vault.getObject(id)` and load them with `vault.loadManifestObject` / `vault.loadObject`.

### Viewport sync (fragile)

Zoom, pan and rotation flow both ways: OSD events → `ImageViewer` emits → store setters →
props → `watchEffect` in `VueOpenSeadragon` → OSD. Equality guards on both sides
(`setZoom`/`setRotation`/`setCenter` and the `watchEffect`s) prevent infinite recursion. Recent
fixes (commits `c1ced24`, `32cb765`, `d234b5a`) were exactly this bug. When touching viewport
code, keep the guards and test pan, zoom and rotate in the demo.

OSD handlers are registered via `addOsdHandler` so they can be removed. Always destroy OSD and
Annotorious on unmount.

### Panels

Every panel component:
- takes `ViewerPanelProps` (`panelId`, `title`, `viewerStateId`, `scrollable?`) and wraps its
  content in `<ViewerPanel v-bind="props" scrollable>`, with an optional `#options` slot;
- derives its data via `computed` from `viewerState.annotations` / `manifest` / `images`;
- does not call `enablePanel`/`disablePanel` itself: those are the host's switch.

To add a panel: create `src/components/ManifestViewer/panels/<name>/<Name>Panel.vue`, then add
an entry to `viewerPanels` in `ManifestViewer.vue` (id, label, icon, component, visible,
weights). Panel state defaults are derived from that array automatically.

A panel whose content depends on the canvas (Layers, Transliteration, Translation) defines its
content filter and an `isAvailable` check in a `content.ts` next to it, and its `viewerPanels`
entry sets `isAvailable`. `usePanelAvailability` runs those checks once the canvas's data has
loaded and stores the result as the panel's generic `available` flag (`setPanelAvailable`). The
store doesn't know what a panel needs. `panelIsEnabled` is `enabled` (host) and `available`
(content). The sidebar button is disabled when it's false (`aria-disabled`, so it stays
focusable and its title gives the reason). An open panel that loses its content, or that the host
disables, is closed. It stays closed when the content comes back or the host enables it again.

### Cune-iiif-orm annotation conventions

These come from the data model the manifests use. Match them exactly. `motivation` must be an
**array**; a plain string is skipped.

| Feature | Motivation | Body |
|---|---|---|
| Transliteration | `describing` | `TextualBody`, `purpose: 'transliterating'`, `format: 'text/x-atf'` |
| Translation | `describing` | `TextualBody`, `purpose: 'translating'`, `format: 'text/plain'` |
| Layer preset | `supplementing` | `type: 'LayerPreset'`, `label` (IIIF language map), `preset: [{ id, opacity }]` |
| Sign (image region) | (any) | a body with `purpose: 'transliterating'` (sign text) + a body `type: 'SignPosition'` with `side`, `lineIndex`, `wordIndex`, `charIndex` |

- **Layers** are the items of a canvas painting annotation `Choice` (`single-choice`); a layer id
  is the image resource id. Each layer needs an `ImageService2`/`ImageService3` to render.
- **Hover sync**: `viewerState.hoveredAnnotationIds` is the single bridge. The image side sets it
  from Annotorious events. The transliteration side maps ATF items to annotations through
  `SignSelector`, and maps annotations back to ATF through `ATFSignSelector` (from atf-utils).

### Public API and slots

- Exports live in `src/index.ts` only. When you add or rename a public component, store or type,
  update `index.ts` **and** `README.md`. (Note: the README lists `ManifestViewerSlots` and
  `ImageControlsScope` as exported, but `index.ts` currently does not export them.)
- Host slots: `ManifestViewer` calls `provide('manifestViewerSlots', useSlots())`, and
  `<ViewerSlot name="…" :slot-props="…">` renders them wherever needed. To add a slot, update
  the `ManifestViewerSlots` type, place a `ViewerSlot`, and document it in the README.

### Dependencies and build

- Runtime libraries are **peerDependencies**, mirrored in devDependencies **and** listed in
  `build.rollupOptions.external` in `vite.config.ts`. When you add a runtime library, update all
  three, or it gets bundled.
- The only real `dependency` is `cune-iiif-orm-atf-utils`, a GitHub-hosted package imported from
  its **raw source** (`cune-iiif-orm-atf-utils/src/components/ATFTokenizer.vue`, `/src/lib/…`).
  Its TS errors in the build output are expected. Don't try to fix them here; that package lives
  in its own repo.
- `build.lib.cssFileName: 'style'` keeps the CSS at `dist/style.css` (Vite 6+ would otherwise name
  it after the package), which the `./style.css` export in `package.json` depends on.
- The library does **not** install PrimeVue or Pinia. The host app must `app.use(createPinia())`,
  install PrimeVue with a theme, and import `@ghentcdh/cune-iiif-orm-viewer/style.css` and
  `primeicons/primeicons.css` (see `demo/app.ts`).

### Styling

- Tailwind 4 utilities in templates. Tailwind only scans `src/components/**/*.vue`
  (`@source` in `src/assets/tailwind.css`), so classes built in `.ts` files are not generated.
- In a component `<style>` that uses `@apply`, add `@reference "tailwindcss";` first.
- CSS layer order is `theme, base, primevue, utilities`. Use PrimeVue components and design
  tokens (`var(--p-surface-0)` etc.) rather than hand-rolled widgets.
- Icons: PrimeIcons (`pi pi-*`) or the custom `ci ci-<name>` set. To add a custom icon, put the SVG
  in `src/assets/icons/` and add a `&.ci-<name>:before` rule in `src/assets/scss/icons.scss`.
  Size modifiers: `ci-md`, `ci-lg`.

### Security and i18n

- IIIF property values may contain HTML. Never `v-html` them raw: use `detectHtml` + `sanitizeHtml`
  / `sanitizeRichHtml` from `src/lib/HtmlUtility.ts` (see `ui/Values.vue`).
- IIIF labels are language maps. Read them with `getLocalizedValue(value, viewerState.language,
  fallback)` from `LocalizationHelper.ts`, never as `label.en[0]`.

### Code style

- Prettier config: no semicolons, single quotes, 2 spaces, 100 cols, no trailing commas.
  Older files don't all comply (some use double quotes or 4-space indentation). **Match the
  surrounding code and keep diffs minimal.** Run `npx prettier --write <file>` on new files only.
- `<script setup lang="ts">`, `defineProps<T>()` with `withDefaults`, `defineModel`, `toRefs`
  for reactive prop access. Use the `@/` alias for `src/` (`.ts` extensions in imports are allowed
  and common).
- Debug logging uses the guarded pattern `verbose.value && console.log(...)`.
- Attributes prefixed with `_` in templates (`_v-show`, `:_size`, `:_entities`) are bindings that
  were deliberately disabled. Leave them as they are unless the task is to re-enable them.
- `// todo:` comments mark known open questions. Don't "resolve" them silently in unrelated work.

## Known issues (don't fix incidentally; mention them if relevant)

- `pnpm type-check`, `pnpm build` and `pnpm lint` run but fail on existing errors (see Commands).
- The `verbose` prop of `ManifestViewer` is never passed to the store (`setVerbose` is not called)
  and the store defaults `verbose` to `true`, so store logging is always on.
- `useViewerState` returns `any`.
- `namedEntityStore` is wired in but its data is not used (`:_entities` is disabled).

## Git and releases

- Conventional-commit messages: `feat:`, `fix:`, `refactor:`, `chore:`. Work goes on branches
  named `<type>/<topic>` (e.g. `fix/viewport_events`) and is merged via PR into `main`.
- Releases: `pnpm version <patch|minor>` creates the version commit (message is the bare
  version, e.g. `0.9.5`) and a `v*` tag. Pushing the tag triggers `.github/workflows/publish.yml`,
  which runs the tests, builds and publishes to npm (a failing test stops the release). **Agents
  must not bump versions, push tags, publish or deploy the demo** unless explicitly asked.
