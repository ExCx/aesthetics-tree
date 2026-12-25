# AGENTS.md

## Architecture & Boundaries

This repository has two distinct parts:

1. **Frontend (`src/`, root config)**: A React 19 + TypeScript + Vite 8 + Tailwind CSS v4 interactive chronological graph explorer.
   - `src/AestheticsTree.tsx` is a **thin orchestrator** (~400 lines): low-frequency React UI state, memoized graph/lineage/layout, hook wiring, and JSX composition. It must not accumulate rendering, layout or pointer-handling logic.
   - `src/App.tsx` simply renders `<AestheticsTree />`.
   - `src/App.css` and `src/assets/` are unused Vite template leftovers; styling uses Tailwind v4 (`@import "tailwindcss";` in `src/index.css`).
2. **Scraper (`aesthetics-scraper/`)**: A standalone Python 3.12 script (`fetch_aesthetics.py`) that queries the Aesthetics Wiki MediaWiki API (`aesthetics.fandom.com/api.php`), parses `Template:Aesthetic` infoboxes, extracts each article's lead paragraph, resolves redirects/image CDN URLs, computes NetworkX PageRank centrality tiers (1–4), and outputs `aesthetics_data_tiered.json` plus `aesthetics_summaries.json`.

## Folder Layout

```text
/
├── public/
│   ├── aesthetics_data_tiered.json   # Auto-loaded scraper output on mount
│   └── aesthetics_summaries.json     # Lead paragraphs, fetched after the graph is live
├── src/
│   ├── AestheticsTree.tsx            # Thin orchestrator: UI state + hook wiring + layout shell
│   ├── App.tsx                       # Root wrapper
│   ├── index.css                     # Tailwind v4 entrypoint
│   ├── main.tsx                      # React DOM entry
│   │
│   ├── data/
│   │   └── normalizeGraph.ts         # normalizeGraphDataset: dual JSON formats, edge classification, fallback tiers
│   │
│   ├── graph/
│   │   ├── types.ts                  # LEAF: all shared Raw/Normalized/Layout/Camera/Scene types
│   │   ├── constants.ts              # Layout grids, camera/touch/sheet limits, fonts, canvas palette
│   │   ├── eras.ts                   # ERA_BUCKETS, ERA_COLOR_MAP, getEraBucketId
│   │   ├── tiering.ts                # getNodeTierAlpha + LOD thresholds + label release rules
│   │   ├── colours.ts                # NAMED_COLORS + parseColourSwatches (inspector only)
│   │   ├── lineage.ts                # computeLineage (ancestors / descendants / peers)
│   │   ├── fuzzy.ts                  # Text folding + typo-tolerant word distance (search only)
│   │   ├── images.ts                 # Sized Wikia picture addresses (thumbnail / inspector)
│   │   ├── sheet.ts                  # Bottom-sheet heights and snap rules (pure)
│   │   ├── search.ts                 # searchGraph (fuzzy label/motifs/platform/origin)
│   │   └── layout.ts                 # Barycenter layout, subrows, text truncation, Path2D, spatial grid
│   │
│   ├── canvas/
│   │   ├── primitives.ts             # drawRoundedRect + setAlpha
│   │   ├── camera.ts                 # Pure camera math: insets/fit/focus/reveal/zoom/glide/clamp
│   │   ├── hitTest.ts                # O(1) spatial-hash pointer hit-testing
│   │   ├── imageCache.ts             # Lazy Wikia thumbnail loader (referrerPolicy only)
│   │   ├── drawEdges.ts              # Active lineage/hover/search Path2D batches
│   │   ├── drawNodes.ts              # Dot mode + pill-card mode + thumbnails
│   │   ├── drawLabels.ts             # Inverse-zoom dot titles + sticky decade badges (full or compact)
│   │   ├── renderScene.ts            # One frame: clear, lanes, edges, nodes, labels, badges
│   │   ├── useCanvasEngine.ts        # ResizeObserver + DPR + dirty-flagged RAF loop (mounted once)
│   │   ├── useCanvasInteractions.ts  # Wheel/drag/click + imperative tooltip; mounts the touch layer
│   │   ├── useTouchGestures.ts       # Pan + glide, pinch, tap, double-tap
│   │   └── useMapFraming.ts          # The app's own camera moves: fit, go to node, reveal, rotate
│   │
│   ├── hooks/
│   │   ├── useDatasetSource.ts       # public/ autoload (graph, then lead summaries)
│   │   ├── useMediaQuery.ts          # matchMedia as React state
│   │   ├── usePanels.ts              # Inspector + filters: open state, sheet or side panel
│   │   ├── useSheetDrag.ts           # Imperative sheet dragging
│   │   └── useBackToClose.ts         # Browser Back closes the open sheet
│   │
│   └── components/
│       ├── TopBar.tsx                # Header, search field + results dropdown, node counter
│       ├── BottomSheet.tsx           # Draggable panel used by both shells below on upright phones
│       ├── FilterPanel.tsx           # Filter shells: floating panel or sheet
│       ├── FilterControls.tsx        # The filter form itself, shared by both shells
│       ├── LineageLegend.tsx         # Colour key: top bar from 1024px, among the filters below that
│       ├── MapControls.tsx           # Zoom in/out + zoom readout + fit view
│       ├── InspectorDrawer.tsx       # Inspector shells: right drawer or sheet
│       ├── InspectorContent.tsx      # Inspector parts shared by both shells
│       └── Overlays.tsx              # HoverTooltip + Toast
│
└── aesthetics-scraper/
    ├── Dockerfile                    # Python 3.12 container
    ├── requirements.txt              # requests, mwparserfromhell, networkx
    └── fetch_aesthetics.py           # MediaWiki API scraper + lead summaries + PageRank tiering
```

### Where new code goes

| If you are adding… | Put it in… |
|---|---|
| A new visual layer, halo, badge or canvas effect | `canvas/draw*.ts` (called from `renderScene.ts`) |
| A new per-frame layout coordinate or collision rule | `graph/layout.ts` |
| A new dataset field or edge type | `graph/types.ts` + `data/normalizeGraph.ts` |
| A new searchable field | `graph/search.ts` |
| A new zoom/LOD threshold | `graph/tiering.ts` (never inline in a draw call) |
| A new camera movement | `canvas/camera.ts` (pure), then call it from a hook (`useMapFraming` if the app starts it) |
| A new touch gesture | `canvas/useTouchGestures.ts` |
| A new inspector section or filter | `components/InspectorContent.tsx` / `FilterControls.tsx`, so both shells get it |
| A new panel/button/drawer section | `components/` |
| Prose/annotation loaded beside the data | new artifact + `useDatasetSource.ts`, consumed as a lookup (never merged into `NormalizedGraph`) |
| New UI state | `AestheticsTree.tsx` — and only if it is low-frequency |

### Data flow

```text
rawDataset ──normalizeGraphDataset──▶ NormalizedGraph
                                        │
                    computeLineage ◀────┼────▶ searchGraph
                                        ▼
                              filteredNodes ──computeChronologicalLayout──▶ LayoutResult
                                                                              │
sceneRef {layout, selection, lineage, search, toggles} ──▶ useCanvasEngine ──▶ renderScene
                                                                              │
                                                              hitTest (same tier rules)

aesthetics_summaries.json ──▶ Record<id, paragraph> ──▶ InspectorDrawer (lookup only;
                                                            never part of the graph)
```

## `aesthetics_data_tiered.json` Schema

```json
{
  "stats": { "nodes": 2150, "edges": 8420 },
  "nodes": [
    {
      "id": "Cyberpunk",
      "label": "Cyberpunk",
      "origin_raw": "Early 1980s",
      "year": 1982,
      "motifs": "Neon megacities, cybernetics, rain...",
      "colours": "Cyan, magenta, black, electric blue",
      "platform": "Sci-Fi Literature, Cinema, Anime",
      "location": "Global",
      "image": "https://static.wikia.nocookie.net/aesthetics/images/...",
      "url": "https://aesthetics.fandom.com/wiki/Cyberpunk",
      "pagerank": 0.008412,
      "tier": 1
    }
  ],
  "edges": [
    {
      "source": "Punk",
      "target": "Cyberpunk",
      "type": "related"
    }
  ]
}
```

- **PageRank Tiers (`tier`)**:
  - `1`: Top 2% (Macro-aesthetics / major root hubs like Cyberpunk, Gothic)
  - `2`: Next 13% (Major genres)
  - `3`: Next 35% (Established niches)
  - `4`: Bottom 50% (Micro-labels, rare aesthetics)
- **Dual JSON format support**: `normalizeGraphDataset` (`src/data/normalizeGraph.ts`) accepts either `{ nodes: [...], edges: [...] }` or a flat array of node objects `[...]` with inline `subgenres`, `related`, and `overlaps` arrays. If an untiered dataset is loaded, it automatically computes fallback `tier` (1–4) and `pagerank` values from node degree percentiles.
- **Data Safety (`"year": null`)**: Many wiki articles lack an origin year (`"year": null`, bucketed into `"Undated"`). All layout and canvas math explicitly guards against `NaN` coordinates.

## `aesthetics_summaries.json` Schema

A flat `{ "<node id>": "<lead paragraph>" }` map, written by the same scraper run as the tiered dataset (so both stay in step on the daily update). It is fetched **after** the graph is on screen and merged as a lookup only — it never touches `NormalizedGraph`, layout or the canvas.

- **Provenance**: text is the article lead (CC BY-SA), so the inspector renders a `Summary from Aesthetics Wiki · CC BY-SA` attribution under it. Keep that link whenever prose is displayed.
- **Extraction rule** (`extract_summary` in `fetch_aesthetics.py`): templates/tables are stripped textually first (a malformed tag inside an infobox otherwise hides the template from `Wikicode.remove`), the lead is cut at the first heading, hatnotes and `#REDIRECT` pages are skipped, and **a first paragraph shorter than `SUMMARY_SHORT_PARAGRAPH_CHARS` (220) is joined with the next one** — this is the fix for articles that open with a one-line stub. Output is capped at 650 chars on a sentence boundary.
- **Coverage**: roughly 99% of nodes have a summary; redirects, deleted pages and prose-less stubs are simply absent, and the inspector hides the paragraph when the key is missing. Never error on a missing key.

## Commands

### Frontend (Root)
- **Dev server**: `npm run dev`
- **Build**: `npm run build` (runs `tsc -b && vite build`)
- **Typecheck only**: `npx tsc -b` (or `npx tsc --noEmit`)
- **Lint**: `npm run lint` (ESLint 10 flat config with `eslint-plugin-react-hooks` v7 strict rules, including `react-hooks/refs`)
- **Tests**: No test runner or test suite is configured.

### Deployment (Cloudflare Workers Static Assets)
- `wrangler.jsonc` is the source of truth: `assets.directory` is `./dist`, with SPA not-found handling. There is no `main` script; every request is a free static-asset request.
- Workers Builds: production branch `master`, build command `npm run build`, deploy command `npx wrangler deploy`, build variable `NODE_VERSION=22`.
- Every other branch is built as a preview with `npx wrangler preview`, which fails unless `wrangler.jsonc` has a `previews` block. It stays empty: assets are read from the top level. Preview builds do not get the production build variables, so they use Cloudflare's default Node version.
- `public/_headers` sets immutable caching for `/assets/*`, 5-minute revalidation for the root JSON artifacts, and baseline security headers.
- Do not add `@cloudflare/vite-plugin`: it relocates the client build to `dist/client` and generates its own Wrangler config.

### Scraper (`aesthetics-scraper/`)
Writes two tracked files into `OUTPUT_DIR`: `aesthetics_data_tiered.json` (graph) and `aesthetics_summaries.json` (lead paragraphs) — always from the same run. Both live in `public/`, which is committed (not gitignored) so a deploy has data without running the scraper.
- **Default output**: `OUTPUT_DIR` is unset → the script writes to the repo's `public/` directory, resolved from the script location (so it works from any cwd in CI). An explicit `OUTPUT_DIR` still wins.
- **Local Python**:
  ```bash
  pip install -r aesthetics-scraper/requirements.txt
  python aesthetics-scraper/fetch_aesthetics.py
  ```
- **Docker** (the image sets `OUTPUT_DIR=/output`):
  ```bash
  docker build -t aesthetics-scraper ./aesthetics-scraper
  docker run --rm -v "$(pwd)/public:/output" aesthetics-scraper
  ```
- **Overshoot guard**: before writing anything, `validate_scrape` exits with code `1` when the new node count is below the stricter of `MIN_NODES` (default `500`) and `MIN_RETENTION_RATIO` (default `0.5`, i.e. 50% of the dataset already in `OUTPUT_DIR`). A Fandom outage or API change therefore fails CI instead of overwriting the live data. Both files are written via a temp file + `os.replace`, so a crash cannot truncate them either.
- **CI**: `.github/workflows/refresh-aesthetics-data.yml` runs the script daily (and on `workflow_dispatch`), then commits the two JSON files if they changed. Keep those paths tracked and out of `.gitignore`.

## Non-Negotiable Invariants

These are load-bearing. Do not "clean up" or refactor them away.

### 1. Zero React re-renders on interaction
Pan, zoom, pinch, hover and thumbnail loading must stay purely imperative:
- `cameraRef`, `dirtyRef`, `hoveredIdRef`, `dragStateRef` and the image cache are mutable refs.
- `useCanvasEngine` mounts exactly once (`[]`-style stable deps) and owns the `requestAnimationFrame` loop.
- `useCanvasInteractions` mutates refs and sets `dirtyRef.current = true`; never call `setState` from a move/zoom handler.
- Never move camera coordinates, hover state or frame ticks into `useState`.
- Never read `.current` during render (`react-hooks/refs` fails lint); do it in effects/handlers.

### 2. Synchronized culling & hit-testing
`canvas/drawNodes.ts` and `canvas/hitTest.ts` must agree at every zoom level:
- Both import `getNodeTierAlpha` and `DOT_MODE_MAX_ZOOM` from `graph/tiering.ts`.
- Both use the same "important" bypass set: selected + lineage family + search matches. (The renderer additionally bypasses the hovered node and its direct neighbours, because hover cannot depend on a hit-test result.)
- The dot/card geometry switch is `k < 0.80`. Mouse: card hit boxes are `node.width/2 + 3` by `node.height/2 + 3`, dot hit radius is `max(12 / k, dotRadius + 4)`. Touch: 9 and 22 instead of 3 and 12.
- The nearest node wins, searched across **every** grid cell within reach: far out, a dot's reach exceeds the area it was inserted with.
- Touch also accepts the dot titles. `renderScene` returns the boxes it drew and the engine keeps them in `labelBoxesRef`, so what is tappable is exactly what is visible. Never recompute label positions for hit-testing.
- Never add a tier threshold, opacity ramp or visibility rule inline in only one of the two modules.

### 3. Precomputed render artifacts
Everything expensive is computed in `graph/layout.ts`, never per frame:
- `x`/`y`, swimlane bands, `dotRadius`, degree badge widths, pre-truncated labels (`truncatedLabel`, `truncatedLabelThumb`, `labelWidth`) and `Path2D` edge curves.
- `measureText` lives only in `graph/layout.ts` (via `getMeasureContext`).
- `renderScene` and the `draw*` modules must stay free of `measureText` and `shadowBlur`.
- The layout wraps each decade by a `LayoutGrid`: `LANDSCAPE_GRID` (34 columns) or, in sheet mode, `PORTRAIT_GRID` (14 columns, so the whole map fits an upright phone). Only the wrapping may differ: same decades, order and data.
- Dot-mode label pills are sized from `labelWidth` (the **full** label, measured once in `layout.ts`) and are never truncated or width-capped. Card labels still use `truncatedLabel` / `truncatedLabelThumb`.

### 4. Null-safe year handling
`"year": null` is normal. Preserve every `Number.isFinite` guard in:
- `getEraBucketId` (→ `"Undated"`),
- `computeChronologicalLayout` (era sort keys use `9999`, coordinates fall back to band center, intra-era offset is guarded),
- `camera.ts` / `hitTest.ts` / `renderScene.ts` (camera `scale`/`x`/`y` fallbacks).
A `NaN` must never reach a transform, a `Path2D`, or the spatial grid.

### 5. Wikia CDN image rules
Any lazy loader for Fandom/Wikia thumbnails must:
- set `img.referrerPolicy = 'no-referrer'`,
- **omit `crossOrigin` entirely** (setting it triggers CORS failures on the Wikia CDN; canvas pixel readback is not used),
- cap concurrent in-flight loads (currently 8) and return `null` while loading / on error,
- request a sized version through `sizedImageUrl` (`graph/images.ts`), never the original first, and fall back to the original when that fails.
This applies to `canvas/imageCache.ts` and to the inspector `<img>` (`referrerPolicy="no-referrer"`).

### 6. Tailwind v4 & existing UX
Preserve all styling and interaction behaviour:
- Tailwind v4 utility classes in `components/`; no CSS-in-JS, no new stylesheet.
- Keyboard shortcuts (`/` focus search, `Escape` clears/handles search then selection).
- Fuzzy search dropdown + search lineage spotlighting. The dropdown is capped at 12 rows, but `searchMatchSet` holds **every** match (one- and two-letter queries highlight only the listed rows); `Enter` selects the first row. Typo matching is a fallback: it only runs on titles when no title contains the query, and on the other fields when nothing else matched.
- Lineage depth slider (default **1** = direct roots/successors only; stops 2, 3, 4 and **All** = unlimited). `computeLineage` owns the BFS cap; never re-implement depth filtering in a draw call.
- The lineage legend lives in the top bar, immediately left of the node counter; below 1024px, where it does not fit, it is shown among the filters. The colour key must be reachable at every size. The collapsible filter body is height-bounded to `bottom-[5.5rem]` (clear of the zoom cluster) and scrolls internally. Keep `pointer-events-none` on the panel's full-height column so the empty area beside the toggle never blocks canvas panning.
- Dataset is loaded from `public/` only: there is no built-in sample, no upload button, no drag & drop and no reset-to-sample. Do not re-introduce them.
- The inspector shows the article's lead paragraph immediately above **Key Colours**, with the CC BY-SA attribution directly under it. The paragraph comes from `aesthetics_summaries.json`, which is fetched only after the graph loads: it must never gate first paint, never trigger a relayout, and must be silently omitted when the key or the file is missing.
- Right-hand inspector drawer slide-over (map offset `380px`; 45% of the width on viewports up to 500px high, i.e. phones held sideways) and the `ViewportInsets` that account for it in every camera function.
- Active-lineage-only edges: **do not** re-introduce ambient background edges at any zoom level.
- Dot→card LOD at `k >= 0.80`, thumbnails at `k >= 0.95`, inverse-zoom titles above dots with collision priority Selected/Hovered → Lineage/Search → Tier 1 → Tier 2 → PageRank.

### 7. Phones
- **Sheet mode** (`SHEET_MEDIA_QUERY`, mirrored by the `sheet:` variant in `index.css`) is decided by screen size, never by user agent. The `short:` variant is a phone held sideways, which keeps the side drawer and the wide grid. Change a query in both places.
- Phones in both positions get `compactDecades`: slim decade labels that skip instead of overlapping, and titles kept whole at the screen edges.
- The inspector sheet rests at peek, half (default) or full; the filter sheet at half or full. The map stays live above a sheet and is never covered by default. Picking another aesthetic keeps a peeking sheet at peek and brings a full one down to half (`snapAfterSelect`).
- Dragging a sheet writes `transform` through a ref; React state changes only when it settles.
- `useBackToClose` keeps one history entry per open sheet, so Back closes sheets before leaving the site.
- The map moves for a sheet only when that would cover the selected node.
- Touch targets are at least 44px high in the sheets and top bar, through `pointer-coarse:` or `sheet:`. The search text is 16px on touch, because iOS zooms the page into smaller inputs.
- Touch events call `preventDefault` on `touchend`: otherwise the browser replays taps as mouse events, which select twice and leave a tooltip behind.
- `CameraState.gliding` marks a coasting map. Every other camera move must clear it (all helpers in `camera.ts` do).
- No `backdrop-blur` in sheet or short mode: blurring a canvas that repaints every frame is too slow on phones.

### 8. Bounded camera
The map must never be pannable into a blank void:
- `canvas/camera.ts` owns `computePanLimits` / `clampCameraToBounds`; `PAN_MIN_VISIBLE_FRACTION` (0.5) is the minimum viewport overlap with `layout.bounds`.
- Call `clampCameraToBounds` after **every** user-driven camera mutation: wheel zoom, button zoom, mouse drag, single-finger pan, glide, double-tap, pinch, `fitToScreen` and `frameNode`.
- The zoom-out limit is `computeMinScale`: `MIN_SCALE`, or less where the whole map needs less to be visible.
- Limits use the same `availableViewport` as fit/focus, so a fitted graph stays exactly centred instead of being nudged.
- `clampValue` maps non-finite input to a limit: a `NaN`/`Infinity` camera can never persist.
- Drag handlers re-anchor `origCamX`/`origCamY` after clamping to avoid a dead zone when reversing direction at a bound.

## Engineering Rules

- `tsconfig.app.json` enables `verbatimModuleSyntax`, `noUnusedLocals`, `noUnusedParameters` and `erasableSyntaxOnly`.
  - Use `import type { … }` for type-only imports.
  - No `enum`, no parameter properties, no namespaces.
- `src/graph/types.ts` is a leaf module: it must not import from `data/`, `canvas/`, `hooks/` or `components/`. Keep the dependency direction `types → graph → data/canvas → hooks → components → AestheticsTree`.
- `.tsx` files in `components/` should export components only (react-refresh rule). Types and helpers belong in `.ts` modules.
- Keep modules small and single-purpose (~150–400 lines). `graph/layout.ts` (~390) is the whole precompute pass and is the only intentional outlier.
- Canvas modules must not import React state hooks (`useState`) or each other's render functions circularly; `renderScene` is the only orchestrator of draw calls.
- Any change to `graph/tiering.ts`, `graph/constants.ts` or `graph/layout.ts` requires `npx tsc -b`, `npm run lint`, and `npm run build`, plus a manual check of pan/zoom/hover/search/inspector.
