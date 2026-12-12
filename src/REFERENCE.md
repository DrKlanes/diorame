# Diorame — Project Reference Document

**Version**: see `src/constants/version.ts` (single source; the Super Riso chapter, §14, is audited up to v3.28.6; the changelog, Appendix C, up to v3.29.13)
**Last Updated**: Diciembre 2026
**Audience**: Designers, developers, and human collaborators.
**Purpose**: Product and UX reference for Diorame. Covers feature design, tool behavior, visual philosophy, and architecture rationale.
For AI collaboration instructions (architecture rules, coding conventions, workflow), see **CLAUDE.md** in the repo root.

---

## 1. Project Overview

**Diorame** is a web-based Risograph-style art tool that bridges 2D drawing with 3D spatial depth. It allows artists to create layered illustrations where each layer occupies a distinct Z-depth, enabling parallax effects and cinematic camera movements.

### What Diorame Is
- A stress-free 2D drawing tool with automatic 3D transformation
- A Risograph-inspired creative environment with fixed palettes and texture overlays
- A cinematic preview system for exploring depth and parallax
- A performance-focused canvas renderer optimized for smooth interaction

### What Diorame Is NOT
- A professional vector editor (not Illustrator, not Figma)
- A photo manipulation tool
- A general-purpose 3D modeling application
- A complex animation suite

### Core Problem It Solves
Traditional drawing tools are flat. Diorame lets you sketch freely in 2D, then instantly experience your work in a 3D parallax environment — no manual positioning, no rigging, just draw and view.

---

## 2. Core Principles (Non-Negotiable)

These principles are the foundation of every decision:

1. **Simplicity Over Features**
   Every feature must justify its existence. Complexity is rejected by default.

2. **Performance Is Sacred**
   The canvas must remain fluid and responsive. Stuttering, lag, or frame drops are deal-breakers.

3. **Predictable Behavior**
   Tools should behave the same way every time. No hidden states, no confusing interactions.

4. **Artistic Expressivity**
   Riso-inspired aesthetics, texture-first rendering, and organic line quality are central to the identity.

5. **Stability Over Innovation**
   A stable baseline is more valuable than experimental features. New functionality must not break existing workflows.

6. **Incremental Evolution**
   Changes must be small, testable, and reversible. Big rewrites are forbidden.

7. **Transparency in UX**
   Users should always know what mode/tool/layer they're in. No guesswork.

---

## 3. Visual & UX Philosophy

### Aesthetic Identity
- **Risograph Print Style**: Flat colors, grain texture, ink imperfection
- **Minimalist UI**: Clean, uncluttered, single-column palettes
- **Texture-First Rendering**: Paper texture, riso halftone, grunge overlays
- **Organic Line Quality**: Tapered strokes, fluid curves, hand-drawn feel

### UX Approach
- **Zero Onboarding Friction**: The welcome modal is dismissible immediately; an onboarding overlay appears on the empty canvas and auto-dismisses once drawing begins
- **Keyboard-First Shortcuts**: Power users should never need to reach for the mouse
- **Instant Feedback**: Every action reflects immediately on canvas
- **No Hidden Modes**: Active tool, layer, and modifiers are always visible in the top-right indicator
- **One element per kind of wait (communication rule, v3.26.116):** what you are looking at is not ready yet (> 1 s) → the **canvas wait** (`DiInkLoader` on `CanvasWaitHost`'s veil, centred over the canvas, panels usable; one line: `useCanvasWait(active, { title, hint, actions })`, or `startCanvasWait()` outside React — `utils/canvasWait.ts`); an event or result that does not block what you look at → **toast** top right (new version, saved, exported, errors with an action, «Abriendo Super Riso…», which waits in another tab); a long task with measurable progress and Cancel → **progress modal** (like the timelapse's); a decision → **modal**. Canvas wait timing: never before 1 s (a start from the shader cache answers in 0.2–0.4 s), at least 600 ms once shown, the hint at 6 s, out with a 0.35 s fade (none with «reduce motion»); a user cancellation removes it at once; several at once → the most recent, never two.

### Color & Typography
- **Fixed Palettes**: 24 colors per palette (Primary, Alternative). No custom colors.
- **Palette Consistency**: Switching palettes re-maps shapes by index, preserving composition
- **UI Theme**: Light and dark (`isDarkMode`, `TOGGLE_DARK_MODE`, Shift+D, saved in the `.dior`). Soft grays, minimal shadows, clean typography (Manrope font family)

---

## 4. Tooling & Modes

### Drawing Tools
1. **Blob** (Internal: `blob`)
   - Pressure-sensitive blob tool
   - Creates filled shapes from stroke paths
   - Supports symmetry, draw-inside, draw-behind modes

2. **Brush** (Internal: `brush`)
   - Stroke-based drawing with three modes:
     - **Tapered**: Variable width, natural taper at ends (sine-arch profile)
     - **Uniform**: Consistent width, smooth curves (densified + multi-pass smoothing)
     - **Ink**: Organic, hand-drawn feel with deterministic noise-based wobble, width variation, rough ink-bleed edges, and round end caps
       - Chain (`generateInkStroke`, `utils/strokeGenerators.ts`), in this order: **curved densify** → **`_inkSmoothPass` ×3, weight 0.3 (PROTECTED)** → **wobble** → **outline** (width noise + edge bumps along the arc length, round caps). The noise seed comes from the ORIGINAL points (`_spineSeed`). Width never depends on speed or pressure.
       - **Curved densify (v3.26.4):** spans longer than `segLen = max(thickness/5, 1.5)` get `ceil(d/segLen) − 1` in-between points on the centripetal Catmull-Rom through the original points (`_crCentripetal`), not on the chord. Same segLen and same count per span, so the wobble indices stay put; spans ≤ segLen get nothing, so a slow stroke is byte-identical to before. Before, a fast stroke's sparse samples were joined by straight runs that the light smoothing could not round: facets on commit while the live preview (a round-capped `stroke()` of the raw points through `drawSmoothLine`, no Ink) looked curved.
       - **`_inkSmoothPass` is part of Ink's style, not a fix lever:** its algorithm, pass count and weight do not change without Moisés's decision. Geometric curvature goes into the densify, before it. A spline AFTER the outline does nothing: by then the facets are runs of collinear points.
       - The outline is baked into `shape.points` (and the `.dior`): strokes made before v3.26.4 keep their facets until regenerated (thickness/mode change of their layer). Render, HQ, PNG/SVG export and picking all read `shape.points`, so they agree by construction.
   - Adjustable thickness: the slider goes from 1 to 70 (v3.17.40); a stroke can hold any value (see below)
   - Per-layer brush settings: thickness and mode are saved per layer and restored when switching layers
   - **Thickness model (v3.26.22, decisions D3 and D4 of `docs/audit-2026-11.md`):**
     - Every brush stroke stores its thickness (`Shape.brushThickness`), and **that number is what is on the canvas**. A layer's pair (thickness, mode) is the one its strokes carry (`resolveLayerBrush`, `utils/layerBrush.ts`); the slider shows the active layer's.
     - **Whatever scales the geometry scales the number**: a resize (`TRANSFORM_LAYER`) multiplies `brushThickness` by the scale, in the three modes, as a merge already did. Until v3.26.21 a resize left the number behind: the slider kept saying 20 for a stroke drawn at 40, and its first step snapped the stroke back to 21. A Uniform stroke is painted with that number, so it now thickens when resized (it used to get longer and stay as thin).
     - Per-axis stretch has no single width (a horizontal stroke keeps it, a vertical one doubles): the number takes the geometric mean, `√(|sx · sy|)`.
     - **Stored exact, rounded only for display.** 20 resized ×1.37 is stored as 27.400000000000002 and shown as 27; a merge stores 30 as 30.449999999999996 (×1.015 per plane) and shows 30. The display rounds to the nearest whole number because the slider moves in whole steps and because a merge's 1.5 % would otherwise make every merged layer look like one of several thicknesses; under 1 it shows one decimal, so that it never reads 0. A value can be outside the slider's 1–70: the number is shown as it is and the handle rests at the end of the track.
     - **«Mixto» (v3.26.23).** A layer may hold brush strokes of several thicknesses: after merging layers of different thickness, or in a file that brings them. Drawing alone never produces one, because the slider re-styles the whole layer. A layer is mixed when its regenerable brush strokes show more than one thickness **after rounding for display** (`layerThicknessRange`, `utils/layerBrush.ts`): 30 and 30.45 are the same thickness, 10 and 30 are not; blobs, erasers and text do not count.
       - **What the panel shows** (`ToolOptionsPanel.tsx`): «Mixto» / «Mixed» in place of the number; the layer's range, from its thinnest to its thickest stroke, as a band on the slider's track (`T.purpleLight`, 3 px wider than the range on each side); and a dimmed handle (`T.purpleLight` instead of `T.purple`), resting on the layer's pair in force — where a new stroke would start, not a thickness of the whole layer. To a screen reader the slider is «Tamaño», value «Mixto, de 10 a 30» (`aria-valuetext`; on a normal layer, the number).
       - **The lock (v3.26.25).** Next to the value, only while the layer is mixed, a padlock (`lock` / `unlock` of the icon set, `DiActionButton` 30×30 like the rest of the pill) chooses what the slider does: **closed = scale proportionally** (the default), **open = unify**. Tooltip and `aria-label` name the current mode: «Escalar proporcionalmente» / «Unificar grosor» (EN «Scale proportionally» / «Unify thickness»). It is a preference of the UI (`AppState.brushScaleProportional`): it lasts the session (in memory; opening a project does not change it, a reload brings back the default), it is not in the `.dior`, the autosave or the history, and it never marks `isDirty`.
       - **Scale proportionally** (lock closed; `SCALE_LAYER_THICKNESS_PREVIEW`, `scaleLayerThicknessPreview` in `state/brush.ts`): the slider is a multiplier k on the thickness each regenerable brush stroke of the layer had **when the gesture began** (the shapes kept in `brushThicknessBeforePreview`), never on the last tick's, so the ratios between strokes stand exactly. The handle still travels the thickness track: k = the handle's thickness / the layer's pair at the start, in steps of 0.1. While dragging the value reads «×k» (one decimal, the locale's separator) and the band follows the new range live. Each stroke keeps its mode, Ink seed and `inkMirrored`; only `brushThickness` changes and the outline is regenerated (`restyle`). The layer's pair is scaled by the same k, so a new stroke after the scale comes out at the pair × k (10 × 2 = 20). On release (`COMMIT_BRUSH_THICKNESS`, the same commit as the unifying drag): one gesture = one undo step, and undo gives each stroke its exact thickness back; k = 1 at the end leaves no step (G6). The layer stays «Mixto» with its new range, and the value goes back to «Mixto». A gesture already open stays proportional to its end even if the layer stops reading as mixed halfway (`AppState.brushScaleGesture`, transient).
         - **Bounds** (`layerScaleBounds`, `utils/layerBrush.ts`): k stays where no stroke ends under the slider's minimum (1) or over its maximum (70), measured on the stored thicknesses and rounded inward to 0.1: kMin = ⌈10 · 1 / thinnest⌉ / 10, kMax = ⌊10 · 70 / thickest⌋ / 10. 10 and 30: 0.1 to 2.3 (30 → 69). After a real merge of 10 and 30 the upper stroke is 30.45, so kMax is 2.2 (→ 67). A layer already past a limit (a file with strokes over 70) cannot be pushed further but can go the other way: a bound never crosses 1. The reducer bounds k and the handle follows the bounded value, so it cannot be dragged past.
         - **Keyboard and screen reader:** the arrows move k by 0.1 while held (one gesture; releasing the key closes it, so separate presses compound: ×1.1, ×1.1…); Home / End / Page keys move the handle and scale from it. `aria-valuetext`: «Mixto, de X a Y, escala ×k» (×1,0 at rest).
         - **Width:** the value cell holds «Mixto» and «×k» in the same grid cell, sized for the wider of «Mixto» and «×10,0», so the pill does not change width when a drag starts or ends. Becoming mixed does widen it, by the lock and that cell: 230 → 276 px measured (desktop, ES). A k of three digits (only on a layer of very thin strokes) would widen the cell during the drag.
       - **Unify** (lock open) — **touching the slider unifies**, as since v3.26.23: every brush stroke of the layer is redrawn at the chosen value. One gesture, one undo step; undoing gives each stroke its thickness back, and the slider returns to the pair that was in force (`restoreLayerBrushSettings` asks the snapshot's own pair before settling for the last stroke's). The mode button does not unify: each stroke keeps its thickness when the mode changes (v3.26.22).
       - **A new stroke on a mixed layer** is drawn with the layer's pair in force, and the layer stays mixed. That pair is `resolveLayerBrush`'s: the one the layer already had while one of its strokes still carries it — after a merge, the lower layer's — and the most recent stroke's otherwise.
       - Resizing a mixed layer scales its whole range; saving and loading keep it.
     - A new layer starts with the active layer's pair, also when it is created in the middle of the stack (v3.26.22; it used to take the pair of the layer that was at that position). A slider drag that ends where it started leaves no undo step.
     - **Ink keeps its pattern (v3.26.22):** each Ink stroke carries the seed of its noise (`Shape.inkSeed`, stamped when the stroke is added) and whether it has been flipped (`Shape.inkMirrored`: the noise is laid along the line's normal, which a mirror turns over). Moving, rotating, flipping or resizing a stroke and then re-styling it redraws the same pattern; before, the seed was a hash of the stroke's coordinates and any move dealt it a new one (up to ~13 px of difference at thickness 20). A stroke from an older file has no seed: it gets one, from its coordinates as they are, the first time it is moved, flipped, resized, merged or re-styled. Loading migrates nothing.
     - **Ink and resize, measured:** the noise is laid in units of the thickness, which now scales with the stroke, so a resized stroke regenerates as the scaled copy of itself (0 px of difference: 20 → 40, 20 → 10, 40 → 60) **while both thicknesses are at least 7.5 px**. Under that, two floors in absolute px do not scale — 1.5 px between spine points and 35 px of bump wavelength — and the regenerated outline departs from the resized one (1.4 px at width 5, 2.1 px at width 4, 4.0 px from 5 to 10). Frequency, amplitude and `_inkSmoothPass` are untouched.
     - **Files saved before v3.26.22 with resized strokes** carry the old number (a stroke drawn at 20 and resized ×2 says 20 and measures 40). They are not migrated: the stroke looks as it did, the slider shows 20, and the first re-style redraws it at the chosen value, as it always did. From then on the number is true.
   - Supports organic/fluid mode for more randomness

3. **Eraser**
   - Removes strokes from the current layer
   - Clipping-based rendering (not destructive)

4. **Text**
   - 5 custom fonts: Noir, Mansion, Pharma, Comic, Dungeons
   - Alignment: Left, Center, Right
   - Click to place, type, commit with Enter or click away

5. **Move**
   - Transform entire layers (translate, rotate, scale)
   - Bounding box with corner handles
   - Flip buttons overlay (horizontal / vertical) appear near the bounding box
   - Text deforms with the layer (v3.17.56): side handles stretch/squash it and flip mirrors it for real — a drawInside shape inside a text keeps fitting. Stored as `textMatrix` (see `utils/textTransform.ts`)
   - Disables all drawing modifiers when active

### Drawing Modes & Modifiers
- **Symmetry**: Horizontal mirroring across canvas center
- **Draw Inside**: Alpha-lock mode (draw only where existing shapes exist)
- **Draw Behind**: Draw behind existing shapes on the same layer
- **Organic/Fluid**: Adds subtle randomness to blob strokes
- **Formas al mantener / QuickShape** (v3.26.110, Brush and Blob, on by default; switch in the modifier zone, remembered by the browser — `localStorage`, never in the `.dior` nor the history): hold the end of a stroke still (500 ms within 6 px) and it becomes a straight line, a rectangle or an ellipse (Blob: closed shapes only, and since v3.26.113 its fill closes the stroke end → start, so three sides of a rectangle held still — a «U» — are a rectangle when that closing chord is a believable fourth side; an ellipse needs the chord to be ≤ 25 % of the closed outline); nothing recognized → the stroke stays as drawn. Straightened when near (lines 0/45/90° ±4°, rectangles and ellipses 0/90° ±7°), square / circle when the sides / axes are within 6 % / 8 %. **While still held** the shape is adjusted: a line keeps its start and its end follows the pen; a closed shape turns and scales uniformly around its fixed centre; angle and size are free, with no magnet — the straightening happens at the snap only, and the adjustment starts from it without a jump (the magnet of v3.26.110–111 was removed in v3.26.112). Release commits it; **one undo gives the hand-drawn stroke back**, a second removes it. Works with symmetry. **Perfect form (v3.26.111):** while snapped, **Shift** held — or the **«Forma perfecta»** switch next to it (tablets; `localStorage`, dimmed while «Formas al mantener» is off) — gives a square, a circle or a line on a multiple of 15° (centre, rotation and size kept; a line keeps its start and length), also while adjusting; releasing Shift gives the free shape back. **Esc** while snapped gives the stroke back as drawn, and it carries on as a hand stroke (no second snap in that stroke); Esc before a snap does what it did. **Tap after the release (v3.26.117, tablets):** a one-finger tap on the canvas within 1.5 s of releasing a snapped shape that did not come out perfect makes it perfect — one more undo step (undo → the free shape → the hand); once per release; any other committed stroke in between cancels it. A finger during the Pencil stroke cannot do it: on iPad, WebKit (Safari and Chrome) delivers no touch at all while the Pencil is on the screen — measured on 30 nov 2026 with an on-screen event log; the first try, «a finger held during the stroke», never received its finger and was dropped before publishing. **During any stroke (isDrawing) no shortcut acts** — undo / redo, tools, modifiers: ignored, not queued (`canvas/strokeKeyHandler.ts`). Knobs: `constants/quickShape.ts`; design: `docs/quickshape-investigacion.md`
- The four are toggles in the drawing UI; none has a keyboard shortcut (the real ones are in Appendix B)

### Operational Modes
1. **DRAW Mode** (`mode: 'drawing'`; switched from the UI, no key)
   - 2D view with shallow parallax (~1.5 % per layer, see §7)
   - Camera locked to active layer
   - Zoom and pan controls for precision
   - All drawing tools available

2. **CINEMA Mode** (`mode: 'cinematic'`; the name «VIEW» in older notes means this; switched from the UI, no key)
   - 3D perspective with parallax
   - Orbital camera controls (click-drag to orbit)
   - Post-processing effects enabled
   - Drawing tools disabled
   - UI can be hidden (the «show UI» button brings it back; no key)

---

## 5. Color System

### Palette Structure
- **2 Fixed Palettes**: Primary (default), Alternative — switchable via `SET_ACTIVE_PALETTE` action
- **24 Colors Each**: Organized in 3 rows of 8 colors
- **No Custom Colors**: Artists must work within constraints (part of the Riso philosophy)

### Palette Behavior
- **Hex Colors, Index Remap**: `Shape.color` is a hex string. Changing palettes remaps each shape through `oldPalette.indexOf(color)` (`state/palette.ts`), so the composition keeps its slots
- **Palette Switching**: Changing palettes re-colors all shapes by that index
- **Gradient Mode**: Optional per-layer gradient overlay with configurable parameters:
  - **Gradient Type**: Solid-to-solid or Solid-to-transparent (fade)
  - **Gradient Angle**: Configurable direction in degrees (default 90 - vertical)
  - **Gradient Intensity**: Adjustable strength (0-1)
  - Per-layer gradient params are stored independently via `layerGradParams`

### Color Philosophy
Constraints breed creativity. Fixed palettes force intentional color choices and maintain the Riso print aesthetic.

---

## 6. Layers & Depth

### Layer System
- **Maximum 10 Layers** (`MAX_LAYERS = 10`)
- **Depth Step**: 150 units per layer (`BASE_DEPTH_STEP`)
- **Layer 0 (Back)** -> **Layer 9 (Front)**: painted in ascending index (`renderZs`, descending z); the top row of the panel is the highest index
- Layers are created on-demand (next layer created when you navigate forward from the last layer)

### Layer Operations
- **Reorder**: Move layers up/down in the stack (swaps all shapes between layers)
- **Duplicate**: Clone all shapes from a layer into a new adjacent layer (respects `MAX_LAYERS` limit)
- **Delete**: Remove a layer and all its shapes (re-maps remaining layers to close gaps)
- **Merge down** (v3.24.0): the active layer onto the one below it in the panel, looking the same. See «Merge Down» below
- **Flip**: Mirror all shapes on a layer horizontally or vertically around the layer's bounding box center
- **Per-Layer Settings**: Each layer stores its own render mode (flat/grad), gradient params, and brush settings (thickness + line mode)

### Layer Creation Semantics (v2.9.3+)

Two distinct actions create layers — they are **not** interchangeable:

| Action | Trigger | Behavior |
|---|---|---|
| `ADD_LAYER` | "+" button in Layers Panel | Always creates a new layer **above the active layer**, shifting indices. Does not navigate. |
| `NEXT_LAYER` | `]` key | Navigates to the next layer. Creates a new layer only when already on the last layer. |

### Merge Down (v3.24.0)

`MERGE_LAYER_DOWN` (`utils/mergeLayers.ts`), button after Duplicate in the rail and in the open panel, Shift+M. Merges the active layer A (index i) onto B (index i−1). One undo step with the final state. Since v3.25.24 the merge first stamps the shapes with no `t` (files from before v3.25.16) with a negative one that keeps their array order: the merge moves A to the end of the array, and without it the timelapse (ranked by `t`) showed the upper layer last whatever the drawing order. Already-merged old files cannot be recovered. `__timelapseCheck` has the 3-layer case (untimed shapes, merge 1→0, layer 2 untouched + one new timed shape → `c1 b1 a1 c2 b2 a2 new`; its self-check, stamping restricted to the merged layers, must give another order).

**Plane change on merge (v3.25.28).** A and the layers above move one plane down, rescaled around the world origin by `planeScale` so they keep their look from **A's camera** (the one the user drew with): `kA = (F + z_B − z_A) / F`, ~1.015 with F = 10000 (~1.03 with F = 5000, until v3.25.28). What was drawn touching B — or the format frame, which lives on layer 0's plane — keeps touching it: merging into layer 0 is exact (0 px against layer-0 ink and against the frame). A cascade (3→2→1→0) leaves a second-order residual (~0.1 % of the distance to the origin): a plane change keeps the look from one camera only. Until v3.25.27 the scale came from B's camera (`F / (F − 150)`), and with the frame on the active plane every merge put the merged ink ~3 % off the frame (×1.03ⁿ in a cascade, 23–190 px measured). Harness: `tools/draw-stress/harness/mergedrift.js`.

- **Guards** (`canMergeDown`, same for button, shortcut and reducer): i > 0; A not empty (`isLayerEmpty`); A and B visible; no open text session (it blocks: the text is never committed for the user); no stroke in progress; no animation playback.
- **Isolation:** eraser, drawInside and drawBehind act on all that is painted on a layer's canvas. If A contains any (nested groups included), all its shapes get `group = [newId, ...(s.group ?? [])]` and keep acting on A alone. If not, they join B with no group. A's shapes go after all of B's, in order. Whatever is drawn later has no group and acts on the whole layer.
- **Plane change [VERIFICADO]:** DRAW projects each layer at `F / (F + z − camera.z)` (F = `DRAW_FOCAL_LENGTH` = 10000; 5000 until v3.25.28) around the world origin, ~1.5 % per layer (~3 % with F = 5000), so moving shapes to another `zIndex` displaces them. A and the layers above it are rescaled around the origin (points, `originalPoints`, `eraserPolygon`, `brushThickness`, text matrix) so they stay put **with the camera on the merged layer**. B and the layers below are not touched.
- **What the merge shows:** the camera moves from A to B, so the whole view shifts as it does with `[`. Compared with B active before the merge, the live canvas differs by Δ1/255 in ~110 px of 1.4 M, the same as two renders of the same state. A plane cannot reproduce two planes from every camera: with the camera elsewhere (Lab, thumbnail, other active layer) A slides against B by ~0.1 % at low layers and up to ~1 % at layers 8–9. CINEMA loses A's own depth: that is the point of a merge.
- **Resulting layer:** B's render mode, gradient, brush settings and pin. Toast only if that repaints A's ink (render modes differ, or both in gradient with different parameters). Layers above move down one index in `hiddenLayers`, `locked3DLayers`, `layerRenderModes`, `layerGradParams`, `layerBrushSettings`, `paletteApplyToAllSnapshot` and `focusTargetLayer`.
- **Undo:** hidden/pinned/DoF indices follow their content (v3.24.1, §11). A's pin is dropped by the merge and does not come back on undo.

### Imported images (v3.30.0)

A PNG, JPG or WebP comes in as part of a layer (stop-motion wiggle: each picture on its own since v3.30.2), to compose scenes with drawings made elsewhere (mainly for CINEMA). Entry points: dropping the file on the window (`App.tsx`: a picture goes to `useImageImport`, anything else still opens as a project; the drop overlay says both) and the image button of the layers panel (`layers/ImportImageButton.tsx`, collapsed pill after «+», expanded panel first in the bottom row).
- **Where it lands:** the active layer if it is empty; otherwise a new layer on TOP of the stack (not above the active one: a picture buried under opaque layers looked like a failed import), in the same undo step (`ADD_IMAGE`, `state/images.ts`). The Move tool is picked so it can be placed at once. Refused with a toast when there is no free layer or the drawing already holds `MAX_IMAGES` (6) pictures.
- **Model:** a shape of `type: 'image'` whose `points` are its 4 corners (TL, TR, BR, BL, world units) and whose `image = { id, inks }` points at `AppState.images[id] = { src, w, h }` (a PNG data URL). The pixels live once in that map, outside `HistorySnapshot`: an undo step never copies them. Because the picture is corners, every existing layer operation works on it unchanged: Move (translate, scale, rotate, stretch), flip, reorder, duplicate, merge down (rescaled with its plane), delete, undo. Its `color` is its main colour (only the gizmo box and older apps read it).
- **Size:** brought down to 2048 px on the long side on import (`IMAGE_MAX_SIDE`: a decoded picture costs w × h × 4 bytes, 16 MB at most), stored as PNG (alpha, lossless). Placed centred in the view, its long side at most 60 % of the window's shorter side, never enlarged.
- **Painting** (`canvas/renderImageShape.ts`): one `drawImage` under the affine matrix fitted to the 4 projected corners (their mean edges: exact for the parallelogram an affine projection gives). It paints in shape order on the layer canvas, so what acts on the layer acts on it: eraser, Draw Inside / Behind, blob and brush over it (decided by Moisés, 12 dic 2026), the ink texture, fog, glow, DoF, pixel art, Super Riso, and every raster export (PNG, PNG sequence, GIF, video, layers ZIP, timelapse: there it appears whole at its creation time). A picture paints nothing until decoded (`utils/imageAssets.ts`: decode cache by id; each decode fires `diorame:image-decoded`, which wakes DRAW's idle-skip). **Lens distortion** (CINEMA, Plana) bends strokes point by point, and since v3.30.1 the picture with them: when the projected edge midpoints or centre land more than 0.25 px off the straight (affine) prediction, it is drawn as a grid of triangles (one cell per 80 px of on-screen diagonal, 4–16 a side) whose vertices go through the layer's own `transformPoint`; each triangle is clipped with its edges pushed out 0.6 px (scaled about its incentre), so no seam shows. v3.30.2 (far camera, picture shrunk ×10: the grid showed): cells grow with the bend too (a chord misses a bow of b px by ~b / n², kept under 0.3 px; up to 24 a side), each cell's source margin is measured in screen pixels, and a picture drawn under half size samples halved copies (mipmaps). Cost only while the lens bends it: measured in headless Chrome without GPU (software raster, pessimistic), an 800 × 600 picture at ~770 px diagonal added ~10 ms per frame; on iPad [POR CONFIRMAR]. Where a triangle overlap meets semi-transparent pixels the alpha adds up along a hairline.
- **Super Riso:** its inks come from shape colours (`sceneInks.ts`), so each picture carries the colours measured on import (`image.inks`: up to 6, each with its share of the picture's opaque pixels; `utils/imagePixels.ts measureInks`: 4-bit bins → 64 seeds → closest pair merged, the heavier surviving unchanged), weighted by the picture's area × share. `paletteOf` (§8) counts each picture's silhouette and splits it among those colours.
- **Remove background (no AI):** a picture with no transparency (under 0.5 % of pixels below alpha 250) gets a toast with «Quitar fondo» (`REPLACE_IMAGE`: the shape points at a new picture, one undo step; the old one stays in the map, so undo brings it back). `imagePixels.removeBackground`: background = median colour of the edge; refused («no hay un fondo que quitar») unless 60 % of the edge is within 0.12 of it; flood fill from the edge with a tolerance from the edge's own spread (0.06–0.25 RGB distance); between half and all of it alpha ramps down and the colour is un-mixed from the background (no halo). The same colour enclosed by the drawing (the white of an eye) stays: by design, the eraser cleans what is left. v3.30.2: the toast opens the background panel (`modals/ImageAdjustPanel.tsx`; also the wand button of the layers panel when the active layer holds a picture): tolerance (0.02–0.4, starts at the automatic one), enclosed gaps (also floods from every pixel within half the tolerance: the inside of an earring, and the white of an eye, so it starts off), clean specks (8-connected groups of pixels over alpha 24 smaller than up to 0.2 % of the picture, plus the almost clear pixels touching no kept shape: a JPEG's ringing) and trim to the drawing (the picture shrinks to its visible box and the shape's corners move in the same `REPLACE_IMAGE`, so the drawing stays put). Within a session a cut picture remembers its source, its part of it and its settings: reopening starts from the original pixels (undo a trim, bring back what was cleared); after a reload it works on the cut picture. Not built: the «ink on paper» variant (alpha from luminance against the paper).
- **Gizmo box / ink scan** (`transformUtils.ts`): a decoded picture paints its real pixels (its transparent margins do not count); before decoding, its quad stands in.
- **SVG:** pictures are left out (vector only), with a warning toast naming how many. Draw Inside strokes over a picture are clipped to the layer's vector geometry there.

### 3D Depth & Parallax
- **DRAW Mode**: Shallow parallax, `DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + z − camera.z)` = `10000 / (10000 + z − camera.z)` (~1.5 % per layer; ~3 % with the 5000 of v3.25.28 and before), camera at active layer Z. Not orthographic
- **CINEMA Mode**: Perspective projection, full parallax based on layer depth
- **Layer Spacing Factor**: Adjustable multiplier (0.00-2.00) to compress/expand depth; value of 0 produces a flat 2D visualization

### 3D Lock (Per-Layer)
- Layers can be "locked" in 3D space
- Locked layers maintain their world position during camera movements
- Useful for foreground/background elements that should stay fixed

### Layer Visibility
- Layers can be hidden individually
- Hidden layers are not rendered or exported
- Useful for composition planning and final output control

---

## 7. Views & Navigation

### DRAW Mode (2D)
- **Purpose**: Focused drawing experience
- **Camera**: Locked to the active layer's Z; the other layers show shallow parallax (~1.5 % per layer, §6), so DRAW is not orthographic
- **Controls**:
  - Scroll Wheel: Zoom in/out
  - Middle Mouse + Drag: Pan
  - Pinch/Spread (Touch): Zoom
  - Two-Finger Drag (Touch): Pan
- **Tools**: All drawing tools available
- **Layer Navigation**: `[` and `]` keys to switch layers
- **FX**: none today (`fxEnabled` is CINEMA-only). Bringing them to DRAW is a paused project with its decisions and plan in `docs/fx-in-draw.md`

### CINEMA Mode (3D)
- **Purpose**: Cinematic preview and composition evaluation
- **Camera**: Free orbit, full parallax
- **Controls**:
  - Click + Drag: Pan camera
  - Shift + Drag: Orbit camera
  - Scroll Wheel / MMB: Zoom in/out
  - Double-Click: Set Point of Interest (camera focus target)
- **Touch Controls**: 1-finger pan, 2-finger orbit, pinch zoom
- **Cinematic Moves**: 12 camera presets: **Flat** («Plana», v3.26.77: the scene head-on as in DRAW, pixel for pixel, with the FX — lens distortion since v3.26.80, CINEMA's formula with a monotonic limit; DRAW's pan and zoom; static) and 11 animations (Forward, Spiral, Yoyo, Pulse, Twist, Arc, Crane, Truck, Orbit, Zoom, Storytelling)
- **Speed Control**: Adjustable cinematic speed (0.1-1.0)
- **Handheld Shake**: Optional camera shake (Low, Medium, High)

### Depth of Field (DoF) System
- **Two Focus Modes**:
  1. **FREE Mode** (Default): Manual focus distance slider
  2. **LOCK TO LAYER Mode**: Focus dynamically tracks a specific layer during camera movement
- **Layer Picker Behavior**:
  - In FREE mode: Acts as "one-shot focus" (sets focus to layer Z, no tracking)
  - In LOCK mode: Enables dynamic tracking (focus follows layer as camera moves)
- **Focus Distance**: Adjustable manually in FREE mode
- **DoF Intensity**: Adjustable blur amount (0-1)

---

## 8. Project Persistence

### Save / Load (.dior format v2, «guardado inteligente», v3.21.0)
- **Format**: still plain JSON with the `.dior` extension (`.dior.png` was ruled out). The save Blob is `application/octet-stream` (`DIOR_MIME`), never `application/json`: Safari/iPadOS appended `.json` to a download of that type. The open dialogs accept `.dior`, `.dior.json` and `.json` (`DIOR_ACCEPT`), so the files saved that way open as before.
- **`meta` block** (first key of the file; `utils/projectMeta.ts`, type `DiorFileMeta`):

  ```jsonc
  "meta": {
    "formatVersion": 2,
    "projectId": "uuid",          // fixed from the moment the canvas is created; groups the versions of one drawing
    "version": 14,                // saves so far; +1 on every save (0 = never saved)
    "createdAt": "ISO 8601",
    "updatedAt": "ISO 8601",      // time of this save
    "derivedFrom": null,          // projectId of the drawing it was duplicated from («Duplicar como nuevo dibujo»)
    "shapeCount": 3620,
    "thumbnail": "data:image/webp;base64,…"  // image/jpeg where the browser cannot encode WebP (Safari); null if it failed
  }
  ```
  - **Thumbnail** (`canvas/projectThumbnail.ts`): the DRAW view re-rendered from the shapes through `renderDrawSnapshot` (paper background), at the framing a project opens with (zoom 1, no pan, camera at rest) — independent of where the user was looking or of being in CINEMA. 256 px long side, halved step by step, quality 0.8 (~8–12 KB on the example scene). **For Diorame's own use only** (future gallery; the Super Riso Lab reads `meta.thumbnail`): a web app cannot give the OS thumbnails (Windows Explorer / iPad Files need a native handler).
  - **In the state**: `AppState.projectMeta` (`ProjectMeta` = the five identity fields; not undo state). New in `initialState` and `CLEAR_CANVAS`; `LOAD_PROJECT` reads `payload.meta` field by field (`readProjectMeta`: a valid `projectId` is enough) or creates a fresh one — a v1 file gets its meta in memory and writes it at its next save. `PROJECT_SAVED` stores the bumped meta and marks clean; `DUPLICATE_PROJECT` = new `projectId`, `derivedFrom` = the old one, new name, dirty. The **autosave** carries `meta` (without thumbnail/shapeCount), so a recovered project keeps its identity.
- **Save flow** (`hooks/useSaveLoad.ts`, questions in `modals/SaveDialogsV2.tsx`, shared state `hooks/useSavePrompt.ts`): empty canvas (`shapes.length === 0`) → asks first; untitled project (sentinel) → asks for a name (never `project-<timestamp>` again); then writes.
  - **Overwrite (Chromium desktop only, File System Access API — `utils/projectFile.ts`)**: «Guardar» opens `showSaveFilePicker` the first time and keeps the `FileSystemFileHandle`, tied to the `projectId`: later saves write over the same file. «Guardar como…» always opens the dialog (the new file becomes the linked one). «Abrir archivo…» (inside the gallery panel since v3.27.0; before, the Open button itself) uses `showOpenFilePicker`: an opened real `.dior` stays linked (Chromium asks for write permission at the first save); a `.dior.json` does not (its first save makes a clean `.dior`). A new canvas, a duplicate or any other load never inherit a link. The dialog runs first, inside the user's gesture; thumbnail and payload come after. Suggested name in the dialog: `<name>.dior` (no date: the file will be overwritten).
  - **Elsewhere (iPad, Safari, Firefox)**: every save is a new download through `downloadBlob`, named `<name> (YYYY-MM-DD HH-mm).dior` (`projectFileStem`: strips `\ / : * ? " < > |` and control characters, keeps accents and spaces). The UI does not promise overwriting there: the save tooltip says «Guardar (descarga una copia)» and «Guardar como…» is hidden. `projectId` + `version` are what groups those downloads.
  - **New name = new file (v3.22.1)**: the link stores the `projectName` it was made with (`ProjectFileLink.name`, not the file's name: that may carry a date or be someone else's). «Guardar» with `state.projectName` ≠ that name behaves as «Guardar como…»: `showSaveFilePicker` with `suggestedName = <name>.dior` (`projectFileStem`, no date) and `startIn` = the linked handle (same folder); on confirm the new handle is linked and later saves overwrite it. The original is never touched (no `move()`, no deletes). Cancelling the picker saves nothing and keeps the name in the field. Without File System Access the download always uses the field's name. Tooltip of Save by state: «Guardar en "X.dior"» / «Guardar como "Y.dior" (el original no se toca)» / «Guardar (descarga una copia)».
  - **Split button + menu** (`DocumentPill`): Save and the chevron are one control (one container, thin separator). Menu: Guardar (Ctrl+S) · Guardar como… (Ctrl+Shift+S, Chromium only; the shortcut is a no-op elsewhere) · Duplicar como nuevo dibujo. Previously: chevron next to Save: «Guardar como…» (Chromium only) and «Duplicar como nuevo dibujo» (asks the copy's name, default «<name> (copia)»; it does not save — the next save creates its file).
- **Open from the OS (desktop PWA)**: `manifest.webmanifest` declares `file_handlers` for `.dior` (`application/x-diorame`, with the app icon at 48/96/192/256/512 as the file icon since v3.22.0 — Chromium on Windows may still show the app's icon instead; that is the browser's, nothing to fix here); `App.tsx` subscribes to `launchHub` (`utils/launchConsumer.ts`): the file loads and stays linked for overwriting; the welcome modal closes without deleting the pending autosave. **One window (v3.27.1):** `launch_handler: { client_mode: ["focus-existing", "auto"] }` sends every launch to the window already open, without navigating it (`navigate-existing` would reload and lose the state); the app's icon focuses that window too (a launch without files does nothing). The `launchQueue` consumer is set once; with nobody subscribed (mobile gate) the last launch waits; the last launch wins, also over an earlier file still being read. **Several files in one launch:** none opens; the gallery shows them in «Abiertos» (on Chromium desktop a third tab that appears after such a launch), with their handles, so the one opened from there is linked for «Guardar». **No stacked dialogs:** with «Cambios sin guardar» open the newer file takes the older one's place; with «Save first» under way it is the one opened after the save; several files forget whatever waited to open. Only in the PWA installed from Chromium on desktop (the PWA must be reinstalled/updated to register the handler). [POR CONFIRMAR: not tested with an installed PWA]
- **Load off the main thread (v3.27.4)** (`utils/diorLoader.ts`, `utils/diorLoadCore.ts`, `workers/diorLoad.worker.ts`): `handleLoadProject` starts ONE load for the whole app (`startDiorLoad(file)`), whatever opened the file. A worker reads the file, runs `JSON.parse`, validates and counts the readable shapes; the project then crosses in pieces of ~8 000 points (head without shapes → pieces → done), **one piece per request**: a single message with the whole project is deserialised in one task (64 ms for 21 MB, as long as parsing it there), and pieces posted all at once queue ahead of the page's timers and frames. While the load is in flight the **canvas wait** «Abriendo el dibujo…» is up (it shows after 1 s) and from that same second `isDiorLoadSlow()` is true and `App.tsx` hides the welcome; a quick load changes nothing on screen. **Starting another load drops the one in flight** (worker terminated, result `aborted`: no question, no toast, nothing opened), and the newer load inherits the wait. No worker → the same core on the main thread. An unreadable file now says so (`toast.load.errorTitle`; it failed in silence before). Measured (desktop, dev server, 21 MB / 1 715 shapes / 399 188 points, `tools/load-timing/dioropen.mjs`): longest main-thread task 410–441 ms → none over 50 ms; blocked 529–610 ms → 0; name on screen 93–98 → 208–267 ms. NOT moved: `LOAD_PROJECT` + first paint (≈40 ms there), the example scene and the autosave restore (objects already in memory).
- **Load**: Reads the file (v3.27.4: in a worker, see above; `FileReader` on the main thread until then), validates structure (`shapes` array; if not, localized toast «not a Diorame project» and the project is untouched), asks about unsaved changes when `isDirty` (v3.25.3: Save first / Open anyway / Cancel), and dispatches `LOAD_PROJECT`. On iPad/iPhone the open inputs carry no `accept` (v3.25.1); `file_handlers` is unsupported on iOS/iPadOS, so «Open with Diorame» from Files is impossible there
  - File size guard: rejects files larger than 50 MB
  - Triggers fit-to-view on successful load
  - Damaged content (v3.26.20): a shape that cannot be drawn — not an object, without at least one point, with a point whose `x` / `y` is not a finite number, or without a finite `zIndex` — is left out and the rest of the drawing opens (`readableShapes`, `state/loadProject.ts`). A damaged `originalPoints` or `eraserPolygon` is dropped and the shape stays with its outline. `hiddenLayers` / `locked3DLayers` keep only positions of layers that exist, each once; `layerRenderModes` only `'flat'` / `'grad'` under a layer position. The «N shapes» toast counts what was loaded; a second toast says on screen how many were left out (v3.26.22: «Parte del archivo no se pudo leer», 8 s), and the console logs it too. Until then everything went into the state as it came: a `null` in `shapes` threw inside `LOAD_PROJECT`, and a shape without points on the first move, transform or flip of its layer. Not validated yet: the values inside `layerGradParams`
  - **The project name is the file's name (v3.27.0):** a load from a file (gallery, «Abrir archivo…», drop, OS launch, welcome) takes `projectName` from the file name, not from the one saved inside — `diorNameFromFile`: no `.dior` / `.dior.json` / `.json`, no « (YYYY-MM-DD HH-mm)» of a download, 100 characters at most; the name inside is used only when the file name gives nothing. Decided in `useSaveLoad.applyProject` (the reducer still reads `payload.projectName`), and the file link takes that same name, so the next «Guardar» overwrites the file and writes its name inside. Why: a file renamed in the gallery or in the Explorer opened under its old name (Moisés, 30 nov 2026). The autosave and the example scene keep their saved name (no file). Pinned by `tests/diorName.test.ts`
  - Gaps take the defaults, never the previous project's values: since v3.26.8 also `isDarkMode` and `projectName` (a file without them used to open with the theme and the name of the project that was open)
  - `tool` by generation of the file (v3.26.8): until v2.3.0 the saved values were `'brush'` (the blob) and `'line'` (the brush); that release renamed them and, in the same commit, the keys saved next to them (`lineMode` / `currentLineThickness` → `brushMode` / `currentBrushThickness`). A file with the new keys (every save since v2.3.0, v1 or v2 format, and the autosave) is read as is; only an older one is translated. Before, every `'brush'` was translated, so a project saved with the brush active reopened with the blob
- **Saved data** (besides `meta`): shapes (each with its creation time `t` since v3.25.16 — when the timelapse shows it, never its paint order), palette, layer count (`totalLayers`), dark mode, post-processing settings (v3.20.5: also the FX master switch `fxMasterEnabled` and the OFF-snapshot `postProcessingSnapshot`: with the master off every flag is false and the look that was on is the snapshot, which `LOAD_PROJECT` restores only with the master off and sanitised to one boolean per known FX), hidden/locked layers, project name, per-layer render modes, gradient params, brush settings (the global pair `currentBrushThickness` / `brushMode`, plus `layerBrushSettings` since v3.26.22), active tool (`tool`), active palette ID, the «apply to all layers» switch and its snapshot (`paletteApplyToAllActive`, `paletteApplyToAllSnapshot`), `postProcessingEnabled`, CINEMA view (`focalLength`, `viewZoomOffset`, `layerSpacingFactor`, `cinematicType`), `cinematicSpeed`, handheld (`isHandheldEnabled`, `handheldIntensity`), point of interest, DRAW format guide (`format`). The list lives in `utils/diorPayload.ts` (`buildDiorFields`), shared by the `.dior` and the autosave
- **Additive fields (v3.26.22)** — optional, ignored by older apps, and a file without them opens as before: `layerBrushSettings` (thickness and mode of each layer; a layer with strokes still answers with theirs, so this is what lets an EMPTY layer keep the pair chosen for it; entries for layers that do not exist, with a thickness that is not positive or an unknown mode are dropped on load), and per Ink stroke `inkSeed` (the seed of its noise) and `inkMirrored` (flipped an odd number of times). The `.dior` has 30 top-level keys with `layerBrushSettings`. `dior-render.js` opens files with and without them: it goes through the same `LOAD_PROJECT`.
- **Additive field (v3.30.0)** — `images`: the imported pictures some shape uses (`referencedImages`, `state/images.ts`; `{ id: { src: 'data:image/png;base64,…', w, h } }`), 31 top-level keys. On load (`readImages`) a picture shape without 4 corners, valid `inks` or a readable picture (a `data:image/png|jpeg|webp;base64,` URL and positive size) is left out; the map keeps only what shapes use. Older apps ignore the key and draw each picture as a filled quad of its colour. `renderDior` and `paletteOf` decode the pictures before drawing (`decodeImages`). The autosave carries the same field (IndexedDB clones the strings: a few MB per picture).
- **Project Name**: Editable via the UI; asked for at the first save of an untitled project

### Gallery «Abrir» (v3.27.0)
- **What opens it:** the Open button (`DocumentPill`) and **Ctrl/Cmd+O** (`useKeyboardShortcuts`, DRAW and CINEMA, handled BEFORE the focus guard so it also works from a text field — the project name, the gallery's search; `preventDefault` keeps the browser's own Open away; a text session or an export keeps the key but the browser dialog is still blocked) open a **panel** over the canvas (`gallery/GalleryPanel.tsx`, mounted once in `ControlsV2`, open state `hooks/useGalleryOpen.ts`); the drawing stays visible behind the veil. They no longer open the file picker: the picker is the panel's «Abrir archivo…» (`triggerFileSelect`, unchanged; it now takes an optional `onPicked` so the panel closes when a file was chosen). **A drop and an OS launch (`launchQueue`) still open straight away**, no panel; with the gallery open it closes first and the file opens as if chosen on a card (`openFromOutside`, `hooks/useGalleryOpen.ts`; the drop gate `utils/fileDropGate.ts` lets a drop through with the gallery — or the welcome — as the only dialog, never during an export or under any other dialog). The welcome's «Cargar archivo» opens the gallery too. **Welcome and gallery are never stacked** (`App.tsx`: the welcome is hidden while the gallery is open, like under the tour — Esc would close both, and closing the welcome drops the pending autosave); closing the gallery without loading brings the welcome back, and a load from the gallery (card, «Abrir archivo…») closes it with `TOGGLE_WELCOME_MODAL`, like a drop: the autosave is not deleted. Before this, a first load after a clean reload left the welcome open over the drawing, offering «Volver al dibujo».
- **Panel:** `DiModal` (`width` now also takes a CSS length: `min(1120px, 92vw)`), inner height `min(820px, 88vh)`, same radius / shadow / veil / entrance as every modal. Esc or the veil close it, except while a name is being typed (the rename input stops its keys). Header «Abrir» + × (+ «Seleccionar» on coarse pointers); toolbar: `DiSegmentControl` «Recientes | Carpeta» («Recientes | Abiertos» where `showDirectoryPicker` does not exist), search (name and subfolder, accent-insensitive), order (native `<select>`: newest, oldest, by name), «Abrir archivo…» on the right. First tab on each opening: Recientes if there is any, else Carpeta / Abiertos.
- **Cards** (`gallery/GalleryCard.tsx`): grid `repeat(auto-fill, minmax(200px, 1fr))` (180 px on a coarse pointer in portrait); 4:3 thumbnail on `T.loader.paper`, `object-fit: contain`; name without extension, «relative date · size» (`Intl.RelativeTimeFormat` / `Intl.NumberFormat` units in the active language), subfolder when not the root. Loading: the paper with a faint STATIC dot screen (no animation: 40 animated cards would be noise). Failure: «No se pudo leer» / «Demasiado grande» (> 50 MB, never parsed). Badge «Abierto»: the file the drawing is linked to (`isSameEntry` against `getProjectFileLink`), or, without a handle, the same `projectId`. Click / tap / Enter = open it (no preview step). ⋯ menu: Carpeta with write access → «Renombrar» (inline, Enter / Esc) and «Mover a descartados», both disabled on the «Abierto» card; Recientes → «Renombrar» (only a recent with a handle, where a folder can be chosen; disabled on «Abierto») and «Quitar de recientes». Renaming a recent renames the FILE, and only one inside the chosen folder: the menu click asks the folder's write permission (the gesture), finds the file in it (`dir.resolve(handle)` → `entryInFolder`, which gives the parent needed to refuse a taken name) and opens the inline field; no folder chosen → toast «elige antes la carpeta»; outside it → toast «solo dentro de “X”». A rename or a discard (from either tab) also fixes the recents that are that file (`recentIdsFor` before the move: a move leaves every other handle to the old name stale): renamed → new name and handle (`renameRecents`); discarded → out of the recents. The ⋯ shows on hover (mouse) and always where there is no hover. Multiple selection: a checkbox on mouse hover (`pointerType === 'mouse'`), «Seleccionar» on touch; with ≥ 1 selected a floating pill «N seleccionados · Mover a descartados (Quitar de recientes) · Cancelar».
- **Recientes** (`utils/galleryRecents.ts`): up to 24 in IndexedDB (`diorame-gallery` / `kv`, key `recents`): `{ id, name, size, lastModified, lastOpened, thumb: Blob, handle?, projectId? }`. Fed by `useSaveLoad` on every successful load (`applyProject` — gallery, picker, drop, OS launch, welcome) and every save / save as. Same entry = same file on disk (`isSameEntry`); without handles, the same `projectId` (the dated downloads of one drawing are one entry). A file without an embedded thumbnail (saved before v3.21.0) gets one rendered on the main thread with the app's renderer — ~0.45 s for a 21 MB drawing, so since v3.27.4 it no longer runs half a second after the load (under the first stroke) but when nobody is drawing: the recents come on screen (gallery, welcome), the tab goes to the background, or 5 s pass with no pointer, key or wheel (`renderPendingRecentThumbs`). The cost itself is unchanged. Opening a recent with a handle: read permission in the gesture → `getFile()` → the single loader; a missing file → toast «No se encuentra X» with the action «Quitar de recientes». A recent without a handle (iPad, downloads): toast «Vuelve a elegir X» and the picker opens.
- **Carpeta** (Chromium desktop, `utils/galleryFolder.ts` + `gallery/useGalleryFolder.ts`): `showDirectoryPicker({ id: 'diorame-galeria', mode: 'readwrite' })`, handle kept in IndexedDB (`kv`, key `folder`). On a later visit `queryPermission` → `'prompt'` shows a big «Volver a abrir “X”» card (the click asks, `requestPermission` needs the gesture). The walk takes `.dior` and `.dior.json` from every subfolder except `_descartados` / `_discarded` (both languages); while it runs, `DiInkLoader` at ½ scale in the middle of the grid (after 300 ms). A picker failure other than a cancel → toast and the read-only fallback (`<input webkitdirectory>`: open only, no rename / discard, not remembered). **Rename** never overwrites (`move(newName)`, else copy + `removeEntry`; `\ / : * ? " < > |` and empty refused; the extension is kept). **Discard** never deletes: it moves into `<folder>/_descartados` (the current language's name; `(2)`, `(3)`… when taken). Results and errors are toasts.
- **Abiertos** (no `showDirectoryPicker`: iPad, Safari, Firefox): «Elegir varios .dior» (`input multiple`, no `accept`); the files stay in the tab for the session only. No rename, no discard.
- **Thumbnails** (`utils/galleryThumbs.ts`): (1) IndexedDB cache `diorame-gallery-thumbs` / `thumbs`, key `path|size|lastModified` — reopening a folder is instant; (2) the **worker** `workers/diorThumb.worker.ts` (`new Worker(new URL(…), { type: 'module' })`, 3 files in flight since the pre-publish round; 2 before) runs `utils/diorThumbCore.ts`: `file.text()` → `JSON.parse` → `meta.thumbnail` (the field the save writes, 256 px) → Blob; only a thumbnail larger than 400 px is brought down (`OffscreenCanvas`, WebP else JPEG 0.85) — none is upscaled; (3) a `.dior` without one (pre-v3.21.0): `renderDior` from the app's own `canvas/diorRender.ts` (never the public `dior-render.js`), on the main thread, ONE at a time, in `requestIdleCallback` (fallback `setTimeout`), 400 px long side. Asked for ahead of the scroll: two IntersectionObservers per card on the scroller — near (`rootMargin` 400 px above, **1200 px below**) queues it as preload, on screen marks it urgent, and an urgent read goes before every preload still waiting (FIFO within each). Each cache entry is `{ blob, used }` (a bare Blob = written before; it gets its date at its next read; the date is rewritten at most once a day); **pruning** on every opening of the panel (at most once a minute), in idle time: unused for more than 90 days, then the least recently used down to 2000 (`utils/thumbCachePrune.ts`, `tests/thumbCachePrune.test.ts`). Never the recents (another store). No worker (it failed to start) → the same core on the main thread. Measured (v3.27.0, desktop, dev server, cold): 40 cards of 5.7 MB → first screen 0.64 s, all 40 in 1.15 s, **no long task** on the main thread, largest main-thread gap 7 ms. With 3 in flight and the 1200 px preload: first screen 0.93 s with 21 cards ready, all 40 in 1.34 s, **no long task**, largest gap 10 ms; with the list scrolled to the middle at once, the 20 cards on screen were the first 20 sent to the worker.
- **Choosing a card** closes the panel and hands the file to the single loader (`handleLoadProject`): same validation, same «Cambios sin guardar» question, same toasts. The load itself is still synchronous (see `docs/ux-debt.md`, «Abrir un `.dior` grande bloquea el hilo principal»): no canvas wait is wired to it yet.

### Export Formats
- **PNG**: Rasterized canvas export
- **WebM / MP4**: Video capture of cinematic camera moves
- **SVG**: Vector export of all visible layers (Cmd/Ctrl + E)
- **SVGZ**: Compressed SVG export (Cmd/Ctrl + Shift + E)
- **Timelapse MP4** (DRAW, v3.25.19): Captura › Salida › «Timelapse (vídeo)» — the drawing rebuilt stroke by stroke (H.264 + Mediabunny, offline, `canvas/timelapse.ts`, per-layer cache since v3.25.20): 15/30/60 s + 2.5 s hold, 15 or 30 fps (default 15), Formato / Vista / Dibujo completo, long side 1080 / 1920, paper or plain. `<project> timelapse.mp4`. Replaced by a note where `VideoEncoder` cannot encode H.264
- **Complexity Warning**: SVG/SVGZ exports with more than 800 shapes trigger a confirmation dialog
- **Export Progress**: Visual progress indicator overlay during video exports
- **Download sink (all formats)**: every export downloads through `utils/downloadBlob.ts` — blob URL + hidden anchor appended to the DOM + deferred revoke. Required for iPadOS WebKit, which silently drops `data:` URL downloads, detached-anchor clicks, and synchronously-revoked object URLs (v3.11.1). New export formats MUST use this helper.

### `dior-render.js` — `.dior` for the Super Riso Lab (v3.22.0)
Public ES module at `https://diorame.dumaker.com/dior-render.js` (`src/dior-render.ts` → `canvas/diorRender.ts`; its own self-contained build since v3.26.91, `vite.dior-render.config.ts`; regenerated on every deploy). The Lab (`https://super-riso.dumaker.com`, GitHub Pages) imports it cross-origin; GitHub Pages serves every file with `Access-Control-Allow-Origin: *` and JS as `application/javascript`. It does not mount the app, register a service worker or set globals; it adds the drawing fonts to `document.fonts` (canvas text needs them). Contract — **do not change without the Lab**:
- `parseDior(ArrayBuffer) → Promise<project>`: `.dior` v1, v2 and `.dior.json` (all JSON); throws on anything without a `shapes` array. Loads the fonts the project's text uses, so `frameOf` measures with them.
- `frameOf(project) → {width, height, x0, y0}` (x0/y0 since v3.23.0): the frame in px of the DRAW PNG at 1×. The `.dior` keeps no DRAW view (infinite canvas, window size per device), so the frame is the **ink of the visible layers** (`getLayerBoundingBox` per layer × the DRAW parallax `F/(F+z)`, F = `DRAW_FOCAL_LENGTH` = 10000 since v3.25.29, zoom 1) plus a margin of 4 % of the long side, minimum 32 px, each side; integer and the same on every device (Moisés's decision). Empty project or no visible layers → `Error('vacío')`.
  `x0, y0` = where the frame's corner falls in DRAW coordinates (zoom 1, camera 0, offset from the world origin): the origin `renderDior` adds to `view`, exposed so an app can express a DRAW view in frame coordinates.
- `renderDior(project, {width, view, seed?}) → Promise<HTMLCanvasElement>`: `view = {x,y,w,h}` in `frameOf` coordinates or `null` (all). **`seed` (v3.27.6, optional, additive; Lab L-7):** a number makes the ink texture (`createNoise`, `Math.random`) come from a seeded generator (mulberry32, the `seeded` of `layersZip.ts`), swapped in only around the synchronous draw and restored in a `finally`: the same project and the same `seed` draw the same source every time. Without it, `Math.random` as before (two calls differ in ~22 % of the channels). The Lab passes `seed: 1` since v23.36 and still lends its own seeded `Math.random` for older copies of the module; both give the same image. **v3.28.5:** the ink texture no longer reads `Math.random`: it has its own fixed seed (1, mulberry32, `canvasUtils.createInkTexture`), the same with or without `seed`, at any size, and the same as Diorame's live view and exports — so a `.dior` gives the same pixels in the Lab and in Diorame. `seed` still seeds `Math.random` around the draw (nothing in the DRAW snapshot reads it today). The Lab's `renderDior` output changes once with this version (before, the texture under `seed: 1` came after the grain's draws, which depend on the size). Output `width × round(width·h/w)`, through `renderDrawSnapshot` (paper background, no FX, no Super Riso) with `renderScale = width / view.w`: the vector re-drawn at that resolution (up to 8192). Above 4096² px it probes the largest canvas the device draws and shrinks keeping the aspect. The state comes from the real `LOAD_PROJECT` (`appReducer`), in DRAW at zoom 1 with every FX flag off.
- **`paletteOf(project, {view}?) → Promise<[{hex, area, role, layers, gradient?}]>` (v3.26.109, optional, additive; `canvas/diorPalette.ts`).** The distinct colours of the visible shapes with the share of `view` (`frameOf` coordinates; null / absent = the whole frame) each is **seen** to cover, sorted by area (ties by hex), the paper among them. **Why:** the Lab guessed the colours from `renderDior`'s pixels (k-means): ~4 ΔE00 darker (antialias against the black line), an invented grey from the ink texture, and another answer on every opening (the texture is `Math.random`) — `lab\renders\colores-investigacion\informe.md`, proposal B. **How:** the visible layers (what `renderDior` paints: not in `hiddenLayers`; in animation mode only the current frame and the pinned layers) are painted by the app's own painters (`renderPathShape`, `renderTextShape`, `paintShapeRun`) in the DRAW projection, each distinct colour as an opaque ID colour, flat, with no ink texture, into a buffer of 1024 px on the long side, layers stacked `source-over` in z order. A pixel counts for the colour whose ID it holds exactly (alpha 255); alpha 0 is paper; the rest (antialiased edges, two IDs mixed) is left out, and `area` is over the counted pixels (entries add up to 1). No `Math.random`: same list on every call and opening. ~90–430 ms per call (desktop; Puwax, Demo_base, example scene). Rules:
  - **`hex`** = `'#rrggbb'`, the shape's `color` as stored and drawn, through the canvas colour parser; its alpha is dropped (Diorame's colours are opaque palette hexes; `globalAlpha` is 1 in DRAW at camera 0).
  - **Primary / Alternative palette:** nothing to resolve. Changing palette rewrites the shapes' `color` (remap), so the stored hex is the colour seen with the project's active palette.
  - **Gradient layers** (`layerRenderModes[i] === 'grad'`): the colour is reported once, as its base `hex` (the ink the user chose, the middle stop), with the shape's whole area; **not sampled** (a gradient is one ink with a tone ramp, not several inks). `gradient` tells the extremes the first such layer draws: `{type:'solid', light, dark}` (`getVibrantVariant`, as the painters) or `{type:'fade', endAlpha}` (towards transparent).
  - **Erasers, draw inside / draw behind, isolated groups:** painted with the same composite ops by the same painters, so they shape the area exactly as on screen; an eraser is never a colour. A colour hidden under others or erased everywhere has 0 counted px and is omitted (also a shape smaller than ~1 px of the buffer: the example's 3.7-unit `#f2bdc1` dot).
  - **Layer transfer:** in light mode DRAW multiplies the layers onto the paper; `hex` is the ink, not the ink × paper. Layers occlude each other in z order (the upper layer's opaque ink wins), as on the offscreen buffer.
  - **Line black:** an ink like any other (it is a shape colour), never merged with other darks; telling tóner from colour is the Lab's call (it already splits darks by OKLab L).
  - **Paper:** one entry, `role: 'paper'`, `layers: []`: the mean colour of what `renderDior` paints under the ink (`drawBackground`: base colour + paper texture, dark mode included; `#eeeeee` light, `#1c1c1c` dark), `area` = uncovered share. Absent when ink covers the whole view. Every other entry is `role: 'ink'`, `layers` = indices of the visible layers holding that colour.
  - `Error('vacío')` like `frameOf`; `Error('encuadre no válido')` for a view without area.
  - **Compatibility:** `parseDior`, `frameOf` and `renderDior` unchanged (same SHA-256, `__diorRenderHash`). A Lab detects it with `typeof M.paletteOf === 'function'` and falls back to its k-means without it; an older Lab ignores the extra export. `check-build.mjs`'s contract is now the four names.
  - **Verified (v3.26.109):** Puwax (10 shape colours), Demo_base (14) and the example (22): every ink in the list is a real shape colour, every real colour is in it except the example's sub-pixel dot; area within ~1 point of the pixel share of `renderDior` at 1024 px (nearest ink × paper; Demo_base 19.0 / 18.9 % for `#8569cd`), with erasers, draw inside and behind present; 5 calls (re-parsed each time) give the identical list; a hidden layer drops its colours; gradient and dark mode on a modified copy.
- **One self-contained file (v3.26.91; ~115 kB, 36 kB gzip).** `npm run build` runs a second Vite build (`vite.dior-render.config.ts`, `inlineDynamicImports`, no `publicDir`) after the app build; the app build no longer has it as an entry. Its only external files are the paper texture and the five text fonts, `assets/` names with content hashes (the same files the app emits) resolved against `import.meta.url`. **Why:** up to v3.26.90 it was the app build's second entry with `preserveEntrySignatures: 'strict'` and only re-exported hashed chunks (`diorRender-<hash>.js`, the shared chunk); every deploy renamed them (the version string is in the shared code) and `peaceiris/actions-gh-pages` deletes the old ones, so a `dior-render.js` served from a browser or CDN cache (GitHub Pages: `max-age=600`) after a deploy imported files that no longer existed → the Lab's «No se pudo cargar el motor de Diorame» (reproduced 2026-11-25, `tools/load-timing/`). **Super Riso is stubbed out** of this build (`superRiso/flag.ts`'s lazy `import('./applySuperRiso')` resolves to a no-op): `renderDior` draws with every FX off and never asks for it, and inlined its module body would load `/textures/superRiso/*.png` from the Lab's origin at import. **Guard:** `tools/build-guards/check-build.mjs` (run by `npm run build`, so by the CI) fails the build if the file imports anything (static or dynamic), if its exports are not exactly `frameOf`, `parseDior`, `renderDior` (and `paletteOf` since v3.26.109), if it carries the Super Riso engine or if an `assets/` file it names is missing; `tests/buildGuards.test.ts` shows it failing on the v3.26.87 file. Same SHA-256 as v3.26.87 (`__diorRenderHash`, 1200 px and 800 px views; seeded `renderDior` of the example scene in a page of another origin), no style, font face, node or request added at import. The Lab (v23.11) also retries a failed import once with `?v=<now>`.
- **No React in its graph since v3.26.39** (refactor phase 3B): `diorRender.ts` takes `appReducer` from `state/appReducer.ts`, `initialState` and `BASE_DEPTH_STEP` from `constants/`, and the render modules it reaches import their constants from `constants/` too, never from `StrataContext.tsx`. Static graph 3 files, 127 539 → 120 829 bytes; `soundManager` stays in it (the sounds live inside the reducer, decision D8; silent until enabled). Same exports, file name and pixels: the example `.dior` and `text-legacy-v3.17.55.dior` render with the same SHA-256 before and after (CPU raster, seeded `Math.random`). A module of this graph must not import from `StrataContext.tsx`.
- Verified (v3.22.0, local build + Lab v22 with `?diorame=`): v2 file 1846×944 frame, full view and a ×4 sub-view align (ink centroid within 0.01 px), 8192 → 8192×4189; v1 example; text with the five fonts; empty / all hidden → `vacío`; Lab: 1:1 → Encuadrar → Listo → export = 3508×3508 PNG. No style, service worker or global added to the Lab page.
- **Optional fields added since the contract (v3.25.5, v3.25.16): `format` (DRAW format guide frame) and, per shape, `t` (creation time).** Both are optional, a file without them loads as before, and `dior-render.js` ignores them: `renderDior` goes through `renderDrawSnapshot` (the frame is never drawn in an export, `isExporting`), `frameOf` measures ink only and no step reads `t` (only the timelapse does). `LOAD_PROJECT` sanitises both on the way in. No signature, frame rule or file name changed: the Lab needs no update.


### Bridge Diorame → Lab (v3.23.0, Lab v22.9)
«Export › Super Riso ↗» (DRAW only; `hooks/useSuperRisoExport.ts`, `utils/superRisoBridge.ts`) hands the open drawing to the Lab with one click and no file. Protocol, `postMessage` always with the Lab's exact origin (never `'*'`; the Lab accepts `diorame.dumaker.com`, `diorame.com` and `localhost`):
1. Diorame, inside the click: if it holds a live reference to the Lab window (`!w.closed`) it uses it; otherwise `window.open('', 'superriso')` (**no URL**: it returns the existing Lab window untouched, or a blank one). **Never `window.open(labUrl, 'superriso')` on a live Lab: it reloads the tab and the user loses the style and framing prepared there (v3.25.26).** Then `w.postMessage({type:'superriso:ping'}, labOrigin)` + `w.focus()`.
2. Lab → Diorame `{type:'superriso:ready', lab}` on every load **and as the answer to the ping, with no reload** (Lab ≥ v23.5; the Lab answers `e.source` from an allowed origin only). If nothing answers in 1 s (blank window, no Lab, Lab < v23.5) Diorame navigates that window to `<lab>/?from=diorame`, and its first load `ready` continues the flow.
3. Diorame → Lab `{type:'superriso:image', data: Blob(.dior), mime:'application/octet-stream', name:'<project>.dior', drawView:{x,y,w,h}}`. The `.dior` is `buildDiorData` (`utils/diorPayload.ts`, shared with «Save»): format v2 + `meta` + thumbnail, no file written, `meta.version` not bumped, linked file untouched.
4. Lab → Diorame `{type:'superriso:received'}` → toast «Abierto en Super Riso». **Waits (v3.26.88):** from the click, a loading toast «Abriendo Super Riso…» (it becomes the result toast). Lab v23.11+ sends `{type:'superriso:loading'}` at once and every 2 s until `ready`; Diorame waits for `ready` while that heartbeat keeps coming (`STALL_MS` = 20 s of silence ends it), 60 s (`READY_MS`) for a Lab that says nothing (older Lab, page still downloading), and stops at once if the Lab window is closed; after sending, 8 s (`ANSWER_MS`) for `received`. No answer → toast with «Descargar .dior» (the same file, `downloadBlob`). Since v3.26.93 the loading toast reads «Abriendo en Super Riso Lab…» / «Tu escena se abre en otra pestaña», and Lab v23.12 shows its own full-screen loading state (§14, Lab table) instead of its sample image while the scene arrives and is drawn. **Why:** up to v3.26.87 it gave up 8 s after the click, and a Lab whose shaders were not in the browser's cache took 6–10 s to say `ready` (first opening after a Lab deploy that changes shaders, private window, new device): the intermittent «No se pudo abrir Super Riso» of 2026-11-24, the day of three such Lab deploys. Measured with real clicks, `tools/load-timing/bridge.mjs`. Nothing to send (no shapes, all layers hidden) → toast, and the tab opened is closed.
- `drawView` = the format frame's rect when there is one (v3.25.7), otherwise the world rectangle DRAW shows, **in `frameOf` coordinates**: `{x: (-W/2 - pan.x)/zoom, y: (-H/2 - pan.y)/zoom, w: W/zoom, h: H/zoom}` with W×H the canvas container in CSS px (`visibleDrawView`; inverse of the `renderDior` pan and of `transformPoint` in DRAW). `frameOf` puts the camera at 0 (layer 0's plane), so since v3.25.28 both are taken there: the rectangle seen from the active layer ÷ `layer0Scale(camera.z)`. For the frame that is `format.rect` itself; before, with an upper layer active, the view and the frame reached the Lab ~3 % per layer off. The Lab converts `view = {x: drawView.x - fr.x0, y: drawView.y - fr.y0, w, h}` using `frameOf(...).x0/y0`, hence the new fields. Without `drawView` or `x0/y0` it opens with the whole drawing.
- `name` ending in `.dior` → the Lab opens it as a project; `?from=diorame` (or a bridge message) shows «‹ Diorame».
- **«‹ Diorame» (Lab v23.13).** Opened from Diorame: it closes the Lab tab (`window.close`); if the tab is still there (~400 ms: 250 + 150) it focuses Diorame through `opener`, or, when that does not bring Diorame forward (no live `opener`, or the Lab keeps the focus), navigates to `https://diorame.dumaker.com/` in the same tab. Opened by URL (no `opener`, not from Diorame): it navigates to Diorame in the same tab. Ctrl/Cmd+click (also Shift, Alt, middle click) is left to the link: Diorame in a new tab. With changes not exported since the scene or image arrived, the Lab asks first (its own dialog, `#leave`). **Why:** v23.5–v23.12 only called `window.opener.focus()`, which browsers ignore between tabs: the click did nothing.
- **What closing the Lab loses:** the framing kept per project (`sessionStorage` of that tab, key `srl-encuadre:<name>`). The style is kept (`localStorage`, `srl-ultimo`; the per-zone colour overrides `x.over` are not saved). On the next «Super Riso ↗», Diorame sends its own framing again (`drawView`) with the scene.
- Development: `VITE_SUPER_RISO_LAB_URL` (e.g. `http://localhost:8080/?diorame=http://localhost:4173/dior-render.js`, build-time) points the menu at a local Lab; its query is kept.
- **Verified (v3.23.0, Chrome desktop, build preview + Lab served from localhost):** DRAW with zoom and pan → Export › Super Riso ↗ → `ready` → `image` → `received`; the Lab opens the same framing («Vista», same aspect as the 3384×1309 canvas, features land at the same relative position as in DRAW) → «Sin efecto» → A4 300 ppp = 3508×1356 PNG; «‹ Diorame» closes the Lab tab; the drawing stays intact. Blocked popup (simulated `window.open → null`): toast «No se pudo abrir Super Riso» + «Descargar .dior» → `Paisaje.dior`, format 2, `meta.version` 0, 2369 shapes. **[POR CONFIRMAR]** iPad PWA (no `opener`: expected to land in the download fallback).
- **Test trap:** the Browser pane of the desktop app navigates the same tab on `window.open` (no `opener`): the bridge needs real Chrome. And a Chrome profile that visited `localhost:4173` keeps an old service worker: unregister it and clear caches before judging a new build.

### PWA and service worker (state at v3.26.91)
`vite-plugin-pwa` (generateSW), `registerType: 'prompt'`, registered by `components/PwaUpdatePrompt.tsx` (`useRegisterSW`). Kill-switch for a poisoned SW: `assets-source/kill-switch-sw.js` + `PWA-ROLLBACK-README.md` (unchanged; the build guard reports a `sw.js` without a Workbox precache instead of failing).
- **Precache = app shell only: 41 files, 2.82 MB** (v3.26.89; 4.30 MB before, the 1992 px logo among them). `globPatterns` `js, css, html, svg, png, webmanifest, woff2` + `tour/*.webp`. **Guard:** `tools/build-guards/check-build.mjs` fails the build over 3.5 MB in all, a file over 1 MB, an image over 300 KB, or any video/audio. A heavy medium goes to a runtime cache or the network, never to the precache.
- **Runtime caches:** `diorame-textures` (paper 7.1 MB + grunge 12.8 MB, hashed, `CacheFirst`), `diorame-superriso-textures`, `diorame-welcome-posters` (v3.26.89, `CacheFirst`); welcome videos `NetworkOnly` (Range requests pass through untouched). A `CacheFirst` entry is stored only once the response has fully arrived: a load closed before the 20 MB of textures finish downloads them again next time.
- **First visit is not controlled** (no `clientsClaim`): the SW installs, the page keeps loading from the network; from the second load it serves the shell from the precache and the textures from their cache.
- **Updates.** Each version renames almost every chunk (the version string lives in the shared code and hashes cascade): a new SW downloads ~1.5 MB of JS (measured v3.26.91: 1.54 MB; 3.7–4.5 MB while the logo was precached). The browser asks for `sw.js` only on navigation, so **since v3.26.90** `registration.update()` also runs when the app comes back to the foreground (`visibilitychange`, `online`; at most once a minute) and every 30 min while visible: a tab or installed PWA left open across a deploy shows «Nueva versión · Recargar» 0.3 s after returning to it (before: never, until a reload). The toast still waits for the user (`updateServiceWorker(true)` = skipWaiting + reload).
- **iPad / private tab:** a private tab has no SW and no cache: every load is a first load (24 MB with the textures). That is where the welcome media were slowest; the poster and the 99 KB logo (v3.26.89) make the panel show at once there too.
---

## 9. Performance Guidelines

Performance is a first-class concern. Any change that degrades performance is rejected.

### Optimization Rules
1. **No Redundant Re-Renders**
   - Use `useRef` for animation loop state
   - Minimize state updates during drawing
   - Throttle draw events to ~120 fps max

2. **Reuse Canvas Buffers**
   - Offscreen canvases are reused, not recreated
   - Avoid GC thrashing with persistent refs

3. **Batch Shape Operations**
   - Shapes are cached by Z-index
   - Sorted Z-indices are pre-computed
   - Avoid per-frame sorting

4. **Limit History Size**
   - Maximum 50 undo/redo steps (`MAX_HISTORY_STEPS`)
   - Older history is trimmed automatically

5. **Throttle Expensive Effects**
   - Post-processing is skipped during drawing
   - Texture loading is deferred until needed

6. **Mobile Optimization**
   - Mobile devices are blocked by design (tablet+ only)
   - Touch events use native listeners for palm rejection
   - Pinch-to-zoom is hardware-accelerated

7. **Canvas Recovery** (implemented v3.10.10)
   - `useCanvasRecovery(onRecover)` hook listens to `visibilitychange` + `pageshow`
   - Calls `onRecover` ONLY when the document returns to `visible` — never on the way to hidden (a live gesture on return is necessarily orphaned; resetting on hidden would kill legitimate strokes)
   - In StrataCanvas, `onRecover` is `resetGestureState`: clears `gestureRef.isPinching`/`isOrbitTouch`, `isPanningRef`, `isDrawingRef` (+ `SET_DRAWING_ACTIVE` dispatch), `currentPointsRef`, `drawingPointerTypeRef`, and releases any orphaned pointer capture (try/catch)
   - The canvas `onPointerCancel` is bound directly to `resetGestureState` as a same-frame safety net (discards the interrupted stroke rather than committing it)

### Performance Metrics to Preserve
- **Draw Latency**: < 10ms from pointer down to first render
- **Frame Rate**: Consistent 60 fps in DRAW mode, 30+ fps in CINEMA mode
- **Memory Usage**: No memory leaks, stable heap over time

---

## 10. Architecture & File Structure

The codebase has been modularized through a multi-phase refactoring (phases 1–5 in v1.11.0; Plan C render pipeline in v3.0.0). Code is organized into four layers: UI components, canvas pipeline modules, shared utilities, and the type system.

### Main Canvas (`src/components/strata/`)

| File | Lines | Purpose |
|---|---|---|
| `StrataCanvas.tsx` | ~880 | Thin React shell: render loop, event handlers, gesture input. Since v3.26.61 it builds one `handlerEnv` per render (`canvas/handlerEnv.ts`) where the handlers were written, and the touch handlers come from `createTouchHandlers(handlerEnv)` (`canvas/touchHandlers.ts`) `handlePointerDown` from `createPointerDownHandler(handlerEnv)` (`canvas/pointerDownHandler.ts`, v3.26.62) and `handlePointerMove` / `handlePointerUp` from `createPointerMoveUpHandlers(handlerEnv)` (`canvas/pointerMoveUpHandlers.ts`, v3.26.64); `resetGestureState` (a `useCallback`), the refs, the effects and the RAF stay here: same closures, same canvas props, no effect or listener added. The native-listener effect registers only the cancelled `touchstart` (`{ capture: true, passive: false }`, protected — see CLAUDE.md); the native `pointerdown` re-dispatch for the Pencil, a no-op since the baseline, was removed in v3.26.69 (H12). The shape a finished gesture commits is built by `canvas/commitStroke.ts` (v3.26.48); the maths and thresholds of the touch gestures live in `canvas/touchGestures.ts` (v3.26.55) the CINEMA double click in `canvas/cinemaFraming.ts` (v3.26.57) and the maths of the single-pointer gestures in `canvas/pointerMath.ts` (v3.26.59); wheel zoom lives in `hooks/useCanvasWheelZoom.ts` (v3.26.49) and the Space bar in `hooks/useSpacePan.ts` (v3.26.50). **Not frozen** (that rule described the pre-v3.0.0 file): normal discipline in the handlers, explicit GO only for the core — RAF loop, `buildRenderContext`, refs↔render sync, live-stroke timing. See CLAUDE.md § "Tocar StrataCanvas.tsx". Gesture/pointer types live in `types/strataTypes.ts` (`GestureState`, `CanvasPointerInput`); the move-tool transform type in `canvas/renderPipeline.ts` (`TransformRefState`). The main `<canvas>` carries `data-drawing-canvas` (v3.17.34) — a stable selector so `LayersDiscoveryTooltip`'s click-outside listener can tell "the user is drawing" from "the user touched other UI" without a ref threaded across sibling component trees. v3.25.10: the rAF loop asks `idleGuard.shouldRender(rc)` before `renderFrame` (idle-skip in DRAW; the loop itself keeps ticking); the guard is created/disposed with the loop and `contextrestored` marks it dirty. Flat front view (v3.26.77): the canvas cursor is `cursor-grab` (or the pan override) instead of `cursor-default`. v3.29.10 (GO): in CINEMA's 3D presets with a Formato frame the container gets the gate style from `useFormatGate` (left / top / width / height of the format's proportion inside its parent) and a `T.stage` backdrop sits behind it; without a frame the container is untouched. v3.29.17 (GO): the gate sits on the frame (`formatGate.ts`), and behind it a `<canvas>` (`backdropRef`) drawn by `canvas/gateBackdrop.ts` right after each live `renderFrame` (`before` copies the camera refs, `after` renders the same frame without FX at ½) under a `T.stage` veil at `GATE_VEIL` (0.8 since v3.29.21, from `gateBackdrop.ts` since v3.29.18). |
| `StrataContext.tsx` | ~65 | React Context: `StrataProvider` (`useReducer(appReducer, initialState)`) and `useStrata`, plus re-exports of everything that used to live here, so its importers did not change: all types; the layer constants → `constants/layers.ts`, the `Action` union → `types/strataActions.ts`, `initialState` → `constants/initialState.ts`, the two palette hex lists → `constants/palette.ts` (refactor phase 2, v3.26.12–3.26.14); and `appReducer` → `state/appReducer.ts` (phase 3B, v3.26.38), whose actions live by subject in `src/state/` (phases 3A and 3B, v3.26.15–3.26.37; see «Reducer modules»). A module without React imports from those files, not from here. Tabs since v3.26.11. `appReducer` is re-exported for the code that still takes it from here (`tests/`, `tools/draw-stress/harness/mergedrift.js`); `canvas/diorRender.ts` and `tools/text-check` import it from `state/appReducer.ts` since v3.26.39. Super Riso (v3.17.74): `SET_SUPER_RISO` (partial, sanitised), `APPLY_SUPER_RISO_STYLE`, `TOGGLE_FX 'superRiso'` exclusive with Riso, sanitised merge in `LOAD_PROJECT`. v3.20.5–3.20.7: `LOAD_PROJECT` restores `fxMasterEnabled` + `postProcessingSnapshot` (only with the master off, one boolean per FX) and no longer inherits the previous project's snapshot; `TOGGLE_DARK_MODE`, the CINEMA view params (preset, speed, handheld, focal, zoom, spacing), the POI, `TOGGLE_LAYER_VISIBILITY` and `SET_PROJECT_NAME` mark `isDirty` (never the animation: the CINEMA tick writes `cameraRef`, it does not dispatch); `INIT_CINEMA_VIEW` does not mark it and applies only to a new project (`cinemaViewInitialized` false: transient, not serialized; `CLEAR_CANVAS` clears it). **`LOAD_PROJECT` fills every camera field the file lacks with `CINEMA_VIEW_DEFAULTS` / `initialState` (v3.20.11) — never with the previous project's value — and sets `cinemaViewInitialized`**; the save payload (`.dior` and autosave) writes the defaults while a project has no view of its own (`cinemaViewForSave`) |
| `ControlsV2.tsx` | ~160 | Thin root compositor for both modes. Mounts all UI atoms; enforces `isUIHidden`; hosts 5 global side-effects (unsaved-changes warning `useBeforeUnload`, animation-playback interval, keyboard shortcuts, mode-change camera reset; the first CINEMA entry of a NEW project dispatches `INIT_CINEMA_VIEW` with `CINEMA_VIEW_DEFAULTS`; an opened project already has its view from `LOAD_PROJECT`, v3.20.11). |
| `KofiPill.tsx` | ~35 | (v3.28.8) The small Ko-fi pill with the official cup (`Ico name="kofi"`), a plain link to `KOFI_URL` (`constants/kofi.ts`): welcome modal (`modal.welcome.kofi`) and gallery, bottom right (`gallery.kofi`, `floating`: opaque with a shadow over the scrolling grid; hidden while selecting). Never a primary action, never brand-coloured |

**Drawing mode atoms (`topbar/`, `bottombar/`, `layers/`, `colorpalette/`, `drawing/`, `viewport/`, `text/`):**

| File | Purpose |
|---|---|
| `topbar/TopBar.tsx` | Three-column grid (auto/1fr/auto): DocumentPill left · ModeSwitchPill + AnimationPlayerUI center · ExportPill + ThemeTogglePill right. `useIsStandalone` paddingTop for iOS standalone safe-area |
| `topbar/DocumentPill.tsx` | Transversal (both modes): new / open (since v3.27.0 the gallery panel, Ctrl/Cmd+O; no file input of its own any more) / save .dior + save menu (chevron: «Guardar como…» on Chromium, «Duplicar como nuevo dibujo», v3.21.0) + project name + undo/redo (DRAW only) + info |
| `topbar/ExportPill.tsx` | Context-sensitive export popover: SVG/SVGZ + PNG capture (DRAW, v3.17.66) · PNG/MP4/GIF/PNG-seq with sub-options (CINEMA); in the flat front view the PNG «Captura» is `FlatCaptureSection` (v3.26.75). The DRAW capture row expands to a `DiSegmentControl` for the background (Paper / Plain / Transparent) plus the two qualities (screen / HQ ×2); the chosen background is remembered in `localStorage` (`diorame-png-background`, try/catch) and handed to the export through `setNextPNGBackground` right before `REQUEST_EXPORT` v3.25.7: with a format frame, the DRAW capture shows «Encuadre: Formato / Vista» (Formato each time the menu opens) and, with Formato, the format's presets with their real px (`utils/formatExport.ts`); presets over the device's area cap are disabled («demasiado grande para este dispositivo»). Vista = device / HQ as before. v3.25.9: «Encuadre» is always shown in DRAW: Formato (only with a frame) · Vista · Dibujo completo; default Formato with a frame, else Vista. Dibujo completo lists 2048 · 3000 · 4096 px by long side with the real px of the current box (area cap and note as Formato); nothing visible → a disabled «Nada visible que exportar». The box is measured only while that mode is on screen (`useMemo`). v3.25.11: «Salida: PNG / Capas (ZIP)» above the background; with Capas the background segment is hidden (always transparent) and a hint says one PNG per visible layer, numbered bottom to top; framing and presets are the same. v3.25.12 (refactor, ~285 lines): the popover pieces moved to `topbar/exportMenuParts.tsx` and the DRAW «Captura» block to `topbar/DrawCaptureSection.tsx`; the choices (salida, fondo, encuadre) stay in ExportPill's state so they survive folding the block, as before. **v3.29.0: DRAW shows the «MOVIMIENTO» group always, with the «Timelapse (vídeo)» row (`TimelapseSection`, encuadre shared with «Captura»); Vídeo / GIF / Secuencia PNG follow it with animation on.** **v3.29.9: CINEMA «Movimiento» always shows the «Vídeo» row, which expands `CinemaVideoSection` (the old direct recording, `handleVideoDirect`, is gone); GIF and PNG sequence stay animation-only.** |
| `topbar/FlatCaptureSection.tsx` | ~115 · (v3.26.75) «Captura» of the flat front view (CINEMA «Plana»): Encuadre Formato (preset sizes, when there is a frame) / Vista (×1 / HQ), always on the paper with the FX (helper line, no background choice); sizes remembered under DRAW's key as `flat:<framing>`. «Dibujo completo» and «Capas (ZIP)» stay in DRAW |
| `topbar/DrawCaptureSection.tsx` | ~235 · DRAW «Captura» block of the export popover (v3.25.12, out of ExportPill): Salida (PNG / Capas ZIP), Fondo, Encuadre (Formato / Vista / Dibujo completo) and their sizes; the Formato and Dibujo completo handlers, the `drawingBounds` memo, and the remembered background (`readPngBackground` / `savePngBackground`, `localStorage` `diorame-png-background`). Controlled: ExportPill owns the choices and passes its Vista handler (shared with CINEMA) v3.25.19: Salida gets «Timelapse (vídeo)» (`DrawOutput` `'timelapse'`): the section then renders only the output control and `TimelapseSection` (early return); the «Dibujo completo» box is not measured for it (TimelapseSection measures its own). | **v3.25.21: Tamaño is a selectable control (DiSegmentControl up to 3 options, a radio list beyond; remembered per output/format in `localStorage` `diorame-png-size-prefs`) and one primary button «Exportar PNG» / «Exportar capas (ZIP)» with a summary line; the size rows no longer trigger the export.** **v3.29.0: the timelapse is no longer a Salida here (`DrawOutput` = `png | layers`): it moved to its own row under «Movimiento» in ExportPill. A «custom» frame lists sizes by long side (`framePresets`).**
| `topbar/TimelapseSection.tsx` | ~145 · «Timelapse (vídeo)» options (v3.25.19): helper line, Duración 15/30/60 s, Fondo Papel/Liso (both remembered in `localStorage` `diorame-timelapse-prefs`, try/catch), Encuadre (shared with the PNG), one row per long side (1080 / 1920) with its real size from `timelapseRect` + `timelapseSize`, each probed with `timelapseCodec` («comprobando el códec…» meanwhile; a size the browser cannot encode is disabled; none encodable or no `VideoEncoder` → a one-line note instead of the options). A row calls `setNextTimelapse` + `REQUEST_EXPORT 'timelapse'` v3.25.20: segments Duración, Ritmo (15 · 30 fps, default 15), Tamaño (1080 · 1920; default 1080 on touch devices, 1920 elsewhere), Fondo, Encuadre, and one «Exportar timelapse» row with the real size, rate and length; sizes probed at the chosen rate; all choices remembered. | **v3.25.21: the export row became the primary button «Exportar vídeo» (`ExportPrimary`) with the summary under it.** **v3.29.0: rendered by ExportPill under «Movimiento» (row «Timelapse (vídeo)»), no longer inside «Captura».**
| `topbar/CinemaVideoSection.tsx` | ~160 | CINEMA «Vídeo» options (v3.29.9): helper line, Duración 5 / 15 / 30 s (Bucles 1 / 3 / 6 with drawing animation), Desde (El inicio / Ahora), Ritmo 30 / 60 fps, Tamaño by long side (1280 / 1920 / 3840; up to 1920 on touch), each probed with `timelapseCodec`; v3.29.24: the largest that will not encode becomes «Máx.» (`largestVideoLong`: the largest size this browser encodes with that aspect), any other that will not encode is disabled with its reason; choices in `localStorage` `diorame-video-prefs` (try/catch). Primary «Exportar vídeo» → `setNextCinemaVideo` + `REQUEST_EXPORT 'video'`. v3.29.16: in the flat view with a frame, «Encuadre: Formato / Vista» (Formato on each open; sizes take the frame's aspect), passed as `framing`. No encodable size → a note and the real-time recording («Grabar vídeo», length through `setNextRecordingSeconds`, `REQUEST_EXPORT 'mp4'`). |
| `topbar/exportMenuParts.tsx` | ~95 · `ExportGroupHeader`, `ExportGroupRow` (expands inline, does not close the popover), `ExportSeparator` (v3.25.12, out of ExportPill) |
| `topbar/exportConfigParts.tsx` | ~110 · (v3.25.21) `ExportHelper` (helper line, the DiSelectorOption description tokens), `ExportPrimary` (full-width `DiButton variant="brand"` + summary line under it, `role="option"` for the popover's arrow navigation, Enter/Space do not reach the global shortcuts), `ExportSizeList` (radio-like list for > 3 sizes: dot + purple wash on the selected row, disabled rows keep the «too large» note). |
| `topbar/ProjectNameButton.tsx` | Inline-editable project name; fixed-width pill to prevent layout shift on edit |
| `topbar/InfoButton.tsx` | Opens welcome modal (`TOGGLE_WELCOME_MODAL`); shortcut Shift+? |
| `topbar/AnimationPlayerUI.tsx` | (Flat front view, v3.26.76: the CINEMA depth toggle is disabled — the flat view's animation is always flat.) Collapsible animation pill: bounce toggle + play/pause + frame nav + X/N counter + FPS (4/6/8/12) + «new frame» (DRAW, v3.29.26) + loop/ping-pong + onion skin (DRAW) + zero-Z depth toggle (CINEMA) |
| `topbar/ModeSwitchPill.tsx` | DRAW / Cinema mode toggle and the Hide UI button |
| `topbar/ThemeTogglePill.tsx` | Light/dark paper toggle |
| `bottombar/BottomBar.tsx` | Slot router: DrawingToolbar (draw) / CameraBar (view) |
| `bottombar/DrawingToolbar.tsx` | 5-tool selector + modifiers + LineModeButton (line tool). Since v3.26.110 Brush and Blob also show the «Formas al mantener» switch (`TOGGLE_QUICKSHAPE`), and since v3.26.111 «Forma perfecta» (`TOGGLE_QUICKSHAPE_PERFECT`, dimmed while «Formas al mantener» is off); the modifier zone is 222 px wide (7 buttons, Blob), so the pill keeps one width for every tool |
| `bottombar/CameraBar.tsx` | Camera presets + speed + sliders + the `POIPill` framing hint (moved here from `BottomBar` in v3.20.2); responsive desktop/tablet layout: one row above 1100 px, two below (`useIsCameraBarCompact`), with the hint beside the sliders so no row is wider than the presets pill (709 px — next to the presets the bar was 873 px and lost its first button at 820 px wide) **Flat front view «Plana» (v3.26.77):** first preset (`CameraPresetsZone`, icon `cam-flat`, provisional); speed + handheld (`CameraSpeedZone`) and the three sliders (`CameraSlidersZone`) dimmed, opacity 0.35 + `pointer-events: none` (decisions D5, D7); the `POIPill` becomes the framing pill — hint «Arrastra · pellizca para zoom» + `FormatPill` + `ResetViewPill` (DRAW's ViewPills at bottom-left overlapped the bar: 2 px at 1366, over it at 1180 and 820). **v3.29.10: `POIPill` carries `FormatPill` in every preset (40 px high, always opaque; storytelling dims only its hint).** |
| `layers/ImportImageButton.tsx` | (v3.30.0) The layers panel's image button + hidden file input → `useImageImport`; v3.30.2: with a picture on the active layer, a wand button beside it opens the background panel (`openImageAdjust`) |
| `layers/LayersPanel.tsx` | Layer management (collapsed pill + expanded panel) with dnd-kit drag-reorder. The expanded row list is `role="listbox"` (v3.17.30): ArrowUp/Down move focus between rows, clamped at the ends — selection does NOT follow focus, only Enter/Space (handled per-row) selects. Owns the `anchorRef` for `LayersDiscoveryTooltip` (v3.17.32), attached to whichever of the two root divs (collapsed pill / expanded panel) is currently rendered |
| `layers/LayerRow.tsx` | Per-layer row: Empty/Flat/Grad/Fade chip, visibility, 3D lock. Keyboard-navigable `role="option"` (v3.17.30) — `tabIndex`/`role` set explicitly AFTER `{...attributes}` in JSX so they win over dnd-kit's own defaults (`role="button"`, silently reapplied every render otherwise); Enter/Space select via a local handler that stops propagation, same pattern as `DiSelectorOption`. Focus ring is `.di-layer-row:focus-visible` in `globals.css`, not JS state — native `:focus-visible` already tells a Tab/arrow move from a mouse click apart. The row itself does NOT get the `DiActionButton`-style `onMouseDown` `preventDefault` (v3.17.21) — it is a focus-retaining control, not an immediate action; the inner eye/lock buttons still do |
| `layers/LayerDotsRail.tsx` | Dot indicator rail, inline or fixed |
| `layers/LayersDiscoveryTooltip.tsx` | First-session layers-discovery tooltip UI (v3.17.32): reuses `usePopoverPosition` + `createPortal` directly (not the full `DiSelectorPopover`, which is listbox-shaped) with `placement="top"` hardcoded — `'auto'` resolved `'bottom'` against the viewport edge and overlapped the bottom-right `ColorPalette` pill, since the positioning hook has no notion of other fixed panels. Solid `T.purple` background + white text (v3.17.33) — a surface matching the panel theme read as "another panel," not a message; same brand token as `DiButton variant="brand"` / `DiModalActions` primary buttons. Close button forced `dark={true}` regardless of app theme, since it always sits on this solid-purple surface. Click-outside excludes the drawing canvas (v3.17.34, `target.closest('[data-drawing-canvas]')`) — resting a pen/finger on the canvas to draw is a `pointerdown` outside the tooltip too, and was dismissing it before the user could read it; `CompositionGuideOverlay`'s canvas sits on top but is `pointer-events:none` so it never becomes the event target |
| `colorpalette/ColorPalette.tsx` | Palette panel: header + gradient controls + swatch grid |
| `drawing/ToolOptionsPanel.tsx` | Brush options above the toolbar (brush tool, DRAW): mode button, thickness slider and its number. Shows the thickness rounded for display (`shownThickness`) and, on a layer of several thicknesses, the «Mixto» state — label, range band on the track, dimmed handle, `aria-valuetext` (v3.26.23; REFERENCE §4). Since v3.26.25 also the lock of a mixed layer (scale proportionally / unify) and the proportional drag: «×k» while dragging, arrows by 0.1, a fixed-width value cell |
| `viewport/ResetViewPill.tsx` | Reset drawingZoom/Pan to defaults (draw mode); with a format frame (v3.25.5) `RESET_DRAWING_VIEW` fits the frame instead, and the tooltip says «Centrar en el formato» |
| `viewport/FormatPill.tsx` | ~125 · DRAW format guide (v3.25.5): `format-frame` button in the bottom-left ViewPills (between grid and reset) + `DiSelectorPopover` (placement top): Libre · A · 16:9 · 4:3 · 4:5 · 1:1, orientation (A, 16:9 and 4:3), «Ajustar a la vista» (re-places the frame at ~88 % of the view), «Quitar». A new frame fits the current view; another type/orientation keeps the centre and is sized for the current view (v3.25.7). v3.25.28: the view is taken to the frame's plane (`toFramePlane`), so a frame made from an upper layer also fills ~88 % of what is on screen. The popover is keyed by its row layout: it measures its height only when it opens, so it remounts when rows appear In the flat front view (v3.26.77) it lives in the CINEMA framing pill (`POIPill`) and takes the frame plane through `flatViewCamera`. **v3.29.0: «Ajustar con tiradores» next to «Ajustar a la vista» (opens `FormatFrameEditor`); a «Personalizado» segment while the frame is `custom` (no orientation); «Ajustar a la vista» keeps the frame's own aspect (`fitFormat`).** **v3.29.10: in every CINEMA preset (in `POIPill`); in the 3D presets only proportion, orientation and «Quitar» (the frame is the canvas gate), and in CINEMA the frame plane comes from `flatViewCamera`.** **v3.29.17: the whole menu in the 3D presets too; «Ajustar a la vista» measures the stage (`gateStage`), not the canvas (the gate).** |
| `viewport/FormatFrameEditor.tsx` | ~200 · «Ajustar con tiradores» (v3.29.0): portal of DOM handles over the frame (4 corners, 4 sides, centre disc to move; 44 px hit, `touch-action: none`, `Z_INDEX.formatHandles`; knobs `T.white` / `T.stage` and `SHADOW.knob`, bar `Z_INDEX.formatBar` since v3.29.7: tokens, not literals) and a small bar above the Formato button (ratio lock, from-the-centre toggle since v3.29.2, «Listo»; v3.29.25: from a button on the right half of the screen it grows to the left). Screen position = the projection of `drawFormatFrame` (canvas rect centre + `frameInView` · zoom + pan). Drag → `SET_FORMAT` per move → one `COMMIT_FORMAT_EDIT`; the lock is the only ratio control; Shift or Alt held = from the centre (v3.29.1; in v3.29.0 Shift inverted the lock), or the opposite while the centre toggle is on (v3.29.2, for touch); arrows nudge 1 / 10 px (Alt: from the centre) (one step per burst, 600 ms); Enter / Esc end. Only the handles take events: the canvas and its handlers are untouched. v3.29.17: in the 3D presets the canvas is the gate, so the frame is placed from the stage's centre (`gateStage`), and in CINEMA the frame plane comes from `flatViewCamera`. |
| `viewport/PerfHud.tsx` | ~100 · `?perf=1` only (v3.25.4, `tools/draw-stress`): DOM box with avg fps + p95 frame interval over 5 s, gaps > 50 ms since Reset, shape count, and the autosave's synchronous clone (timed by wrapping `IDBObjectStore.put` for `AUTOSAVE_KEY`, also logged as `[perf] autosave clone`). Its own `requestAnimationFrame`, never the StrataCanvas loop. Mounted by `ControlsV2` outside the hidden-UI block v3.25.10: «renders/s» (renderFrame calls per second from `idleGuard.renderStats`) and «idle-skip on/OFF». |
| `viewport/CanvasWaitHost.tsx` | ~85 · (v3.26.116) The ONE host of canvas waits (`utils/canvasWait.ts`), mounted once in `ControlsV2`: a fixed veil in the stage colour of the theme (`T.stageLight` / `T.stage`), `Z_INDEX.canvasWait` = 20 (over the canvas and the playback blocker at 1, under every panel ≥ 50), `touch-action: none` — canvas gestures land on it, panels, top bar and keyboard shortcuts stay usable. Centred: `DiInkLoader` + title (13 px, 600) + hint (11 px, 55 %) + optional actions; `role="status"`, `aria-live="polite"`. Timing in §3 «UX Approach»: 1 s, 600 ms, hint at 6 s, 0.35 s fade (`useReducedMotion`: none), the most recent wait, `end({ atOnce })` → at once |
| `gallery/GalleryPanel.tsx` | ~300 | (v3.27.0) The «Abrir» panel (§8 «Gallery»): `DiModal` shell, header, tabs, the grid of cards, the Ko-fi pill bottom right (v3.28.8, hidden while selecting), the floating selection pill and the hidden inputs (the classic picker of `useSaveLoad`, «Abiertos» `multiple`, the read-only `webkitdirectory`). Mounted once in `ControlsV2`; open state in `hooks/useGalleryOpen.ts` |
| `gallery/GalleryCard.tsx` | ~260 | (v3.27.0) One card: thumbnail on paper (two IntersectionObservers on the grid's scroller: near = preload, 1200 px below; on screen = urgent), name, «date · size», subfolder, badge «Abierto», mouse-hover checkbox, ⋯ menu (its own small menu inside the card: `DiSelectorPopover` sits under the modal's z-index), inline rename field |
| `gallery/GalleryToolbar.tsx` | ~75 | (v3.27.0) Tabs (`DiSegmentControl`), search pill, order `<select>`, «Abrir archivo…» |
| `gallery/GalleryStates.tsx` | ~115 | (v3.27.0) Empty tabs, «Elegir carpeta», «Volver a abrir “X”», the folder walk's `DiInkLoader`, the folder bar (name, count, «Cambiar») |
| `gallery/galleryItems.ts` | ~65 | (v3.27.0) `GalleryItem` (one card from any tab: `fromRecent` / `fromEntry` / `fromFile`), `filterAndSort`, `relativeDate`, `fileSize` |
| `gallery/useGalleryFolder.ts` | ~90 | (v3.27.0) The «Carpeta» tab's state, kept for the session: remembered folder → permission → walk; `choose` (picker, read-only fallback), `reopen` (`requestPermission`), `refresh` |
| `gallery/useGalleryActions.ts` | ~110 | (v3.27.0) Open a card (read permission in the gesture → `getFile` → `handleLoadProject`), rename, discard, forget recents; errors as readable toasts. v3.27.10: a recent with no handle opens the file already chosen this session (`rememberedFor` over the «Abiertos» list) or calls `pickAgain(name)` — no toast |
| `gallery/recentPick.ts` | ~40 | (v3.27.10) Pure logic of a recent with no handle (iPad): `opensFromFiles(item)` (no handle and no `showOpenFilePicker`: the card carries the Files icon and the hint), `rememberedFor(opened, item)` (same name AND size: a drawing saved again is asked for again), `planPick(files, wantedName)` (the file named like the card opens, else the first; what is kept: every `.dior` / `.json` plus the one that opens) |
| `gallery/useRecentPicker.ts` | ~45 | (v3.27.10) The picker behind those cards: `pickRecent(name)` (Chromium desktop → its own single dialog `pickSingle`, unchanged; elsewhere a hidden `<input type=file multiple>` with `inputProps`, which the Welcome and the gallery each render), and its `onChange` (`planPick` → `rememberOpenedFiles` → `onPicked` → `load(target, null)`, the single loader) |
| `text/TextSessionPanel.tsx` | Text input overlay: fonts, textarea, align, confirm/cancel |
| `fx/FXPanel.tsx` | FX panel (CINEMA mode): 12 effects in 3 groups + the Super Riso group (v3.18.0, fourth, `SuperRisoBlock`); toggling Super Riso on without WebGL2 shows a toast and does nothing, master toggle FXMasterBtn, snapshot/restore. The expanded panel sits in a wrapper that spans the band between the TopBar and the camera bar (`utils/panelLayout.ts`, v3.20.3; before: `maxHeight: vh − 80`, which at 1180×820 covered the export pill and the camera bar). All effects work on every browser since 3.12.0 (no capability gate). The collapsed pill duplicates the catalog by hand — a new FX must be added in both places Flat front view: distortion dimmed in v3.26.77, active since v3.26.80 (CINEMA's formula with a monotonic limit, `transformPoint.ts`). |
| `fx/FXRow.tsx` | Per-effect row: toggle + slider/discrete/composite control |
| `fx/SuperRisoBlock.tsx` | Super Riso group (v3.18.0; v3.19.0 adds the **Technique** segment Riso / Fotocopia above the styles: the style grid shows the technique's styles and, with Fotocopia, `XeroxControls` replaces the Riso controls; v3.19.2: Reprint, the collapsible «Print settings» block (same five controls, same order, same components) and the `fullQuality` notice are shared by both techniques — only the values they hold differ; v3.20.0: third technique **Stencil** — `StencilControls`, its 8 styles, and in the print settings Support (7 swatches) · Surface texture (in the slot of Screen) · Droplet size · Sloppiness · Resolution): header toggle; visible block = 2×2 style chips (`DiChip`; lit only while the controls still match the style) · Inks (Drawing / CMYK / Riso, full name in tooltip) · number of inks 1–8 · Reprint (Off/4/6/8/12); collapsible «Print settings» (closed by default) = paper swatches · screen · screen size · imperfection · resolution; `fullQuality` chip + notice only when `isSuperRisoPreviewDevice()` (`useSyncExternalStore`). Same master-OFF snapshot contract as `FXRow` (muted, click wakes). v3.28.0 (Lab v23.40): Fotocopia's Screen segment is Line · Screen · Grain (`photo` is labelled «Trama» / «Screen»), and a sixth control, «Escaneado» (`xerox.scan`), sits after Dirt |
| `fx/XeroxControls.tsx` | Fotocopia controls (v3.19.0; the colour block reworked in v3.19.1, see §14 «Colour model»), the lab's macro panel, the visible part: **Copiadora** (Darkness · Toner black · Generations 1–6; Mode and Dirt moved to the shared print settings in v3.19.2) · **Color a mano** (none / marker / watercolour; with colour: What it colours = Colour patches / White gaps; patches: Colours own/kit («Rotuladores» or «Acuarelas» by medium), «Zones coloured N of M» above the rows since v3.29.23 (Lab v23.21: adding a colour does not move it), one row per ZONE `[zone swatch] → [colour] name ↺`; gaps: «Otro reparto», gaps coloured, the box with add/remove; Sloppiness; header count «N colores» / «N en la caja» / «blanco y negro»; rows read from `xeroxPalette.ts`, inline picker of the gamut of the mode in its rows (v3.26.116, Lab v23.29: markers 6 fluorescent · 6 fibre · 4 pastel, watercolours 7 · 7; `xeroxGamut`)) No fine-tuning sliders. Paper, Screen, Screen size, Dirt and Resolution live in the shared print settings |
| `fx/SuperRisoHealth.tsx` | (v3.27.4) Renders nothing: subscribes to `superRiso/failure.ts`; when the engine fails with Super Riso on it takes the failure (`switchOffSuperRisoForSession`), switches Super Riso off **for the session** (v3.27.6: `setSuperRisoSessionOff(true)`, not `TOGGLE_FX`: panel, canvas, exports and the veil read it off, while the project keeps its setting — nothing turns «unsaved», nothing clicks, saving keeps it on; «Reactivar» clears it) and shows the toast «Super Riso se ha desactivado» with the reason by kind (shader / context / load), «La exportación se ha cancelado…» when it happened in an export frame, and the action «Reactivar». A failure with Super Riso off is taken in silence. Mounted once in `ControlsV2` |
| `fx/SuperRisoPreparing.tsx` | (v3.26.116) Renders nothing: subscribes to `superRiso/preparing.ts` and raises the **canvas wait** (`useCanvasWait`) while a technique compiles cold with Super Riso on, FX on and CINEMA — «Preparando las tintas…» / «Calentando la fotocopiadora…» / «Cortando las plantillas…», hint at 6 s «Solo la primera vez en este navegador.»; `endAtOnce` while still preparing, so turning Super Riso off or leaving CINEMA removes the veil at once. A toast in the first candidate: it flashed for 0.2–0.4 s on a warm cache (seen by Moisés). No failure state: the engine's compile error is thrown at first use and only disables Super Riso for the session (`applySuperRiso.disable`); see the changelog of 3.26.116 for what showing it would need. Mounted in `ControlsV2` next to `viewport/CanvasWaitHost` |
| `fx/superRisoFields.tsx` | `Field`, `segmentWrap`, `pct`, `labelStyle`, `Divider`: shared by `SuperRisoBlock`, `XeroxControls` and `StencilControls` |
| `fx/StencilControls.tsx` | Stencil controls (v3.20.0), the visible part, same anatomy as `XeroxControls`: **Plantillas** (Tones / Drawing colours · number of layers 1–4, «Colours (+ black)» 1–3 · Darkness · Simplify the cut (shows the mm) · Bridges No/Yes) · **Spray** (Paint load · Lifted stencil · Overspray · Drips · Splatter) · **Colours** (Sprays / From the drawing · one row per layer + «Cloud» when it is coloured, read from `xeroxPalette.ts` (`getStencilPalette`); a click opens the 27 sprays in five families (Lab v23.30, v3.26.116) and only that row changes · Colour accent No/Yes, tones only · Background cloud none/white/colour). Support, its texture, droplet size, sloppiness and resolution live in the shared print settings |

**Modals (`modals/`):** MobileBlockScreenV2 (v3.26.0: gate <768 px con CTAs «Envíame el enlace» (Web Share, si no portapapeles + toast), vídeo de presentación y enlace a la landing; eventos `mobile_*`), TimelapseProgressV2 (v3.25.19: «Creando el timelapse…», %, frames done / total, time left, Cancelar; v3.25.20: % and time left from the engine's work model; `alert` variant: neither backdrop nor Esc closes it; App.tsx shows it for `exportRequest === 'timelapse'`, ExportProgressV2 for every other export; v3.29.9: also for `'video'` while it encodes (title «Creando el vídeo…»; the Super Riso wait stays in ExportProgressV2); v3.27.4: while `superRiso/exportWait.ts` waits it reads «Preparando Super Riso…», pulses its bar with no figure, adds a hint line and a «Cancelar» button), ClearCanvasAlertV2, SaveDialogsV2 (v3.21.0: empty-canvas and name questions of the save flow, mounted once in `ControlsV2`; v3.25.3: «unsaved changes» question of Open), ComplexSceneModalV2, WelcomeModalV2, TourModalV2 (v3.25.0: first-run video facade), FileDropOverlay (v3.25.2: «drop to open» hint, pointer-events none), OnboardingOverlayV2, ExportProgressV2, MobileBlockScreenV2 + shared DiModal primitives

**Popovers (`popovers/`):** DiSelectorPopover + DiSelectorOption

### Canvas Pipeline (`src/components/strata/canvas/`)

| File | Lines | Purpose |
|---|---|---|
| `blurCompat.ts` | ~135 | `applyBlurCompat`: Gaussian-approx blur via iterative downscale/upscale `drawImage` — the ctx.filter-free path used by Glow/DoF on WebKit/iPadOS |
| `cinematicCamera.ts` | ~290 | `computeCinematicTick`: all 12 camera modes (Flat, Forward, Spiral, Yoyo, Pulse, Twist, Arc, Orbit, Crane, Truck, Zoom, Storytelling) + handheld shake, returns new camera state. *Flat* (v3.26.71) is static and skips the handheld: the render projects it through DRAW's camera (`utils/flatView.ts`), not this one |
| `composeLayer.ts` | ~110 | Layer compositing to offscreen buffer (pixel art + fog/glow/DoF). v3.29.11: with `opts.dofPrint` (DoF over Super Riso; default with Super Riso since v3.29.13, `?dofprint=0` off) the layer is composed sharp and its radius goes to `addDofLayer` |
| `dofOverPrint.ts` | ~85 | DoF over Super Riso (v3.29.11 behind `?dofprint=1`; **the default with Super Riso since v3.29.13**, `?dofprint=0` turns it off; `docs/dof-over-super-riso-proposal.md` option A): `beginDofOverPrint(w, h, rmax)` per frame (only with Super Riso and DoF on), `addDofLayer` (each layer's silhouette into the mask of its level — 3 levels of the per-layer radius, painter's order, masks at ½ res), `applyDofOverPrint` after the print (each level: the printed frame blurred, through its softened mask). Scratch canvases pooled by size (live and export sizes interleave). Off: nothing runs |
| `drawBackground.ts` | ~50 | Canvas background rendering (paper texture, dark mode). `backgroundBaseColor(isDark, isPixelArt)`: the solid colour under the texture (also Super Riso's flatten base and srcPaper) |
| `drawGizmo.ts` | ~255 | Move tool gizmo handles + flip overlay buttons (incl. side-bar handles for squash & stretch — on every layer, pure-text ones included since v3.17.58: text stretches with the layer). Return contract since v3.17.7: `null` only when the gate fails (not drawing / not move / no `layerBB`); when the layer is **deselected** (`isLayerSelected === false`) it still COMPUTES and returns the handles but draws nothing and hides the flip buttons — so a non-null `transformHandlesRef` no longer implies the gizmo is visible, and callers must gate handle hit-tests on selection separately. While `isExporting` `renderPipeline.ts` calls it with `isLayerSelected=false` (v3.17.63) — its own compute-don't-draw path — so the MP4 of a DRAW animation does not record the gizmo and hit-testing keeps its handles |
| `drawPoiMarker.ts` | ~100 | `drawPoiMarker`: the CINEMA framing point drawn as a small ring + four ticks, fading out ~3s after it is set. An INSTRUMENT first — without it there is no way to tell a mis-computed POI from a correct one the camera is orbiting. Projected fresh every frame by `renderPipeline` through the same forward projection the artwork uses, so it drifts with the camera's breathing (that drift is signal, not noise). Flat geometry only: a light halo stroked under a dark core, never `ctx.filter` (no-op on WebKit) |
| `drawSymmetryAxis.ts` | ~30 | Symmetry axis line rendering. Not drawn while `isExporting` (v3.17.63): `renderPipeline.ts` gates it, because the MP4 recorder captures the live canvas |
| `drawFormatFrame.ts` | ~50 | DRAW format guide overlay (v3.25.5): ONE evenodd fill (canvas minus frame) washed with the paper base colour at 50 % + a 1 px line snapped to the pixel grid. Called after the composition guide in phase 4, gated by `mode === 'drawing' && format && !isUIHidden && !isExporting`; never in an export (`skipCinematicOverlays`). v3.25.28: takes the rect already in the active plane (`frameInView(format, currentCamera.z, isAnimationMode)` at the call site) |
| `drawCompositionGuide.ts` | ~95 | Composition guide: world-space dot grid (every 50 units) + origin marker, painted INTO the live canvas as the last overlay of phase 4 with canvas `exclusion` (white 40 % / 60 %). Replaced the DOM `CompositionGuideOverlay` in v3.17.62 — CSS `mix-blend-mode` on a separate canvas stopped showing on iPadOS WebKit over light canvas. One path + one fill for all dots (per-dot fills cost 13 ms/frame at zoom 0.5). Gated in `renderPipeline.ts` by `mode === 'drawing' && gridEnabled && !isUIHidden && !isExporting`: the MP4 recorder captures this live canvas, so it must be off from REQUEST_EXPORT to FINISH_EXPORT. Needs the live canvas opaque everywhere (`alpha:false` + `drawBackground` full fill) |
| `drawSnapshot.ts` | ~200 | `renderSnapshot` (one render through `renderFrame` on dedicated canvases at `renderScale`, never the live RAF's) and `renderDrawSnapshot` (DRAW PNG with its three backgrounds), extracted unchanged from `exportHandlers.ts` in v3.22.0 so `diorRender.ts` can import them without `sonner` (CSS injected on import). Used by `exportHandlers`, `projectThumbnail`, `diorRender` v3.25.17: built on sessions — `createSnapshotSession(options, scale)` keeps the canvases and refs (texture, noise, temp) between renders and `render(scene?)` paints any `{shapesByZ, sortedZs}`; `createDrawSnapshotSession(options, scale, background)` adds the three backgrounds (one reused `solid` canvas); `release()` frees the bitmaps. `renderSnapshot` / `renderDrawSnapshot` = one render of a fresh session (pixcheck + pixcheck2: 14 cases 0 px, same SHA-256). Until v3.25.17 a fractional `w·S` (renderRectSnapshot's half pixel) made `renderFrame`'s resize branch fire on EVERY render of a session and re-create the ink texture; fixed in v3.25.18 (the branch compares with the truncated size) |
| `formatSnapshot.ts` | ~50 | `renderFormatSnapshot(options, format, W, H, background)` (v3.25.7): exactly `format.rect` at W×H with the LIVE projection (active layer's camera, other layers keep their parallax): canvas at zoom 1 with the pan that puts the frame's corner at 0, `renderScale = W / rect.w`, logical size + 0.5 px so the raster is exactly W×H (the `renderDior` recipe) v3.25.9: the body is `renderRectSnapshot(options, rect, W, H, background)` (any rect of the active layer's plane); `renderFormatSnapshot` passes `format.rect` — since v3.25.28 `frameInView(format, options.camera.z, …)`, so the frame crops the same region of layer 0 from any active layer (0 px of alpha between the PNG from layer 2 and from layer 0, `mergedrift.js`; the ink grain differs a few levels because its cell is `renderScale` px). v3.25.17: `createRectSession(options, rect, W, H, background)` — the same recipe as a reusable `DrawSnapshotSession`; `renderRectSnapshot` = one render of it. |
| `drawingBounds.ts` | ~45 | «Dibujo completo» (v3.25.9): `drawingBounds(state)` → the box of the visible ink in the LIVE DRAW projection, in the active layer's plane (the format frame's coordinates), + 4 % of the long side (min 32) each side; null when nothing visible. Mirrors the DRAW branch of `transformPoint.ts` (scale `FL / (FL + z − camera.z)`, RAW z: DRAW ignores the CINEMA layer spacing and does not flatten in animation — pinned layers keep their parallax; animation shows only the current frame + pinned layers; until v3.25.27 the box used `z·spacing` and k = 1 in animation, and drifted from the render), not `frameOf` (the Lab's contract, camera at 0). Uses `getLayerBoundingBox` (painted ink, erasers included): ~0.5 s on the 2 369-shape example on desktop |
| `layersZip.ts` | ~90 | «Capas (ZIP)» (v3.25.11): `exportLayersZip(options, render, stem, zipName)` — the DRAW transparent PNG once per layer, through the very `render` function the single PNG uses (framing, size, live projection shared by construction), every other layer hidden (`renderLayerAlone`), one layer at a time with its canvas released before the next. `exportedLayers`: visible layers with shapes (DRAW + animation: current frame + pinned). Names `<stem>_01.png`… bottom to top (layer 0 is painted first = back). **One seed per export:** `renderFrame` regenerates the ink texture pattern (`shapePattern`, applied per layer in `composeLayer`) with `Math.random` on every snapshot; each layer renders under the same seeded generator, so the stack composited with source-over equals a transparent PNG rendered with that seed (verified 0 px). Since v3.28.5 the texture has a fixed seed of its own and the shared seed no longer matters for it (kept: harmless). `seeded` = `utils/seededRandom.ts`. ZIP via `fflate` `zipSync` with `level: 0` (PNG is already deflated) |
| `timelapse.ts` | ~195 | DRAW timelapse engine (v3.25.17; its UI since v3.25.19): `renderTimelapse(options, {rect, width, height, background, duration, fps?, holdSeconds?, signal?, onProgress?, seed?, inspect?})` → `{blob, codec, frames, repaints, …}`. Frame i = the first k(i) shapes in appearance order, painted by ONE `createRectSession` (PNG recipe, live projection); a frame whose k did not change is encoded again without repainting; 2.5 s hold. One seed for the export (the first render makes the ink texture; since v3.25.18 later renders reuse it): each frame = the PNG export of its scene with that seed, verified 0 px. The encoder reads a 1:1 copy (`feed`), never the session canvas: once a canvas has been through `VideoFrame`, Chrome rasters its later renders of the scaled paper ≤ 3 levels differently. Yields with `MessageChannel` (timers are throttled in background tabs); `AbortSignal` → `AbortError`, encoder cancelled, canvases released. `timelapseRect(state, framing, viewport)` (Formato = the frame in the active plane, `frameInView` since v3.25.28, Vista = `visibleWorldRect`, Dibujo completo = `drawingBounds`), `timelapseSize(rect, long)` (long side 1080/1920, aspect kept, even sides, no bars), `TIMELAPSE_DURATIONS` 15/30/60 v3.25.20: frames come from a `FrameSource` (timelapseSources.ts): the per-layer cache by default, `layerCache: false` = the full re-render. `fps` (`TIMELAPSE_RATES` 15 / 30, default 15). Progress by work: `onProgress({done, total, fraction, etaMs})`, each repaint's time fitted online (least squares) as a·shapes + b·layer renders + c, plus the measured copy + encode per frame, projected over the planned frames. |
| `timelapseSchedule.ts` | ~110 | Timelapse order (v3.25.17) and pacing (v3.25.25). WHEN: `appearanceRanks(shapes, paints)` — shapes without `t` first (array order), then by `t`, ties by index; shapes on layers not painted (`paintsLayer(state)`: hidden; animation = current frame + pinned) get −1 and no frames. HOW: `sceneAt(shapes, rank, k)` keeps each layer's shapes with rank < k **in array order** (never sorted by `t`). `shapesAtFrame(i, count, drawFrames)`: frame 0 = blank paper, last drawing frame = everything, uniform in between. `frameShapeCounts(shapes, rank, count, drawFrames, total)` (v3.25.25) = shapes shown by every frame of the video: the untimed head (no `t`, or synthetic `t ≤ 0` from Acoplar abajo) keeps the uniform pacing at full rate up to frame B; the timed tail fills frames B…last by compressed drawing time (gap between consecutive shapes capped at `TIMELAPSE_IDLE_GAP_MS` = 1000 ms); no timed shapes, or a tail with no compressed span → exactly `shapesAtFrame` |
| `timelapseExport.ts` | ~85 | «Timelapse (vídeo)» export (v3.25.19): `setNextTimelapse({framing, duration, long, background})` (set by the menu before `REQUEST_EXPORT 'timelapse'`), `exportAsTimelapse(options, projectName, onFinish, t)` — rect + size from the live state, `renderTimelapse` with an `AbortController` registered in `timelapseProgress`, screen Wake Lock while it runs (absent or refused → goes on), `downloadBlob` `<project> timelapse.mp4` (`projectFileStem`), toasts (success / «Timelapse cancelado» / error), analytics `timelapse`. Lock released, progress closed and `onFinish` in `finally`, whatever the outcome v3.25.20: the request carries `fps`; progress forwarded as the engine's `TimelapseProgressInfo`. |
| `timelapseProgress.ts` | ~45 | External store of the running timelapse (v3.25.19): `{done, total, startedAt, canceling}` for `TimelapseProgressV2` (`useSyncExternalStore`), ≤ 10 updates/s; `cancel()` aborts the export's controller v3.25.20: holds the engine's `fraction` and `etaMs` (work-based) instead of computing from frames. v3.29.9: `kind` (`'timelapse' | 'video'`, set by `start(controller, kind)`) picks the modal's title. |
| `gateBackdrop.ts` | ~110 | Outside the 3D Formato gate (v3.29.17): `createGateBackdrop()` → `before(rc)` (copies of the camera, shake, clocks and orbit refs before the live render; null without a gate), `after(rc, snap, canvas, w, h)` (the same frame through `renderFrame` without FX and without frame, at `renderScale` ½, on its own canvases; frees the bitmap when the gate goes), `release()`. Called by StrataCanvas' RAF loop. Never exported. v3.29.22: in Plana, adds the gate's offset to the camera pan. v3.29.18: URL knobs `?gatebg=0`, `?gatescale`, `?gateveil`, `?gateevery=N` (`before` returns `'keep'` on skipped frames); exports `GATE_VEIL`. |
| `cinemaVideo.ts` | ~230 | CINEMA video renderer (v3.29.9): `renderCinemaVideo` renders every frame through `renderFrame` on its own canvases at `renderScale` = long side / view width, with persistent refs and `exportFrame { index, count, fps }`; a virtual clock patches `Date.now` during each synchronous render (camera tick `dt = 1/fps`), frame-0 pose from `computeCinematicTick(0, …)`; «Desde ahora» starts from the live accumulated time and orbit. Flipbook frame from the virtual time (ping-pong cycle). Feeds `createMp4Writer` with `videoBitrate` (0.3 bits/px/frame, 4–80 Mbps). Also `videoSize`, `videoFrameCount`, option lists, `largestVideoLong` (v3.29.24, binary search for «Máx.»). v3.29.16: optional `rect` (flat view, «Encuadre: Formato»): each frame through the PNG Formato's recipe (frame plane at zoom 1, pan to its corner, `renderScale` = width / rect.w). |
| `cinemaVideoExport.ts` | ~80 | Wraps `renderCinemaVideo` for the app (v3.29.9): `setNextCinemaVideo(request)`, `exportAsCinemaVideo` (progress kind `video`, Wake Lock, no file if Super Riso failed, `downloadBlob` `<project>.mp4`, toasts `toast.export.video.*`, analytics `video` / `video_animation`, AbortError → canceled toast). Called from StrataCanvas's export effect through `whenSuperRisoExportReady`. v3.29.16: `framing` in the request; with Formato in the flat view, the video size and `rect` come from `frameInView` with the flat camera. |
| `timelapseSources.ts` | ~140 | Timelapse frame sources (v3.25.20). `createFullSource` = the whole scene re-rendered through one rect session. `createLayeredSource` = a cache per layer: each layer rendered alone through one transparent session (no paper; only its layer buffer is read), only when its own set of visible shapes changed (`countBelow` on its sorted ranks); the frame stacks the caches back to front with source-over and transfers the stack onto a background drawn once (the same session recipe with no shapes) with renderFrame's operation (multiply light / source-over dark); frame canvas opaque for paper as the pipeline's main canvas. Every render under the export's seed. `planWork(ks)` → per frame `{shapes, renders}` for the progress model. Verified 0 px against the full re-render and the PNG on sampled frames |
| `timelapseEncode.ts` | ~75 | Timelapse video (v3.25.17): `timelapseCodec(W, H, fps)` → the first H.264 codec string `VideoEncoder.isConfigSupported` accepts (High then Main, lowest level ≥ 4.0 that holds the size and rate: 4.0 / 4.2 / 5.0 / 5.1 / 5.2 (5.2 since v3.29.24: 4K at 60 fps, taller frames at 30)), null = no timelapse (no VP9/WebM fallback); odd sizes refused. `createMp4Writer(canvas, codec, fps, bitrate?)` (bitrate since v3.29.9: variable-rate `Quality`, else `QUALITY_HIGH`): Mediabunny `Output` + `Mp4OutputFormat({fastStart: 'in-memory'})` + `BufferTarget` + `CanvasSource` (`QUALITY_HIGH`, `latencyMode: 'quality'`); `add(i)` awaits the encoder's backpressure. Mediabunny destructured right on `import('mediabunny')` so Rollup tree-shakes the chunk (279 KB, 65 KB gzip, measured in an isolated build) v3.25.20: `TIMELAPSE_FPS` = 15 (default rate). The H.264 level the file declares is the encoder's (Chrome: `avc1.64001f` at 1080×810 / 15 fps): ≥ 4.0 only gates what is requested. |
| `idleGuard.ts` | ~105 | **Idle-skip in DRAW (v3.25.10).** `createIdleGuard()` → `shouldRender(rc)`: a DRAW tick repaints only if something changed in the last 500 ms, or if a change is newer than the last painted tick (so a frame slower than 500 ms never skips a change). Changes = the state object, mode, canvas size / DPR, async assets by identity (paper, grunge, riso grain — assigned in `onload`, already drawable), an imported picture decoded (`diorame:image-decoded`, v3.30.0), the live stroke (points, drawing flag), input on `window` (pointer, touch, wheel, key — capture, passive; no handler touched), `visibilitychange` / `pageshow` / `resize`, `document.fonts` `loadingdone`, and `markDirty()` (context restored). Always paints in CINEMA, while exporting (`exportRequest` / `isExporting`: the DRAW MP4 records the live canvas) and while the flipbook plays. Nothing in the DRAW render depends on time (wiggle, particles, handheld, POI marker, camera tick are CINEMA-only). **Kill switch:** `?idle=0` turns it off and persists it (`localStorage` `diorame_idle_off`, console warning), `?idle=1` back on. `renderStats {count, reason}` feeds the HUD. Exports never go through it (they call `renderFrame` on their own canvases) v3.25.19 (GO Moisés): an export repaints every tick EXCEPT the timelapse (`exportRequest === 'timelapse'`): it renders off the loop, so the live canvas stays idle while it encodes (measured: 1 repaint in 2.5 s of encoding). |
| `diorRender.ts` | ~175 | `.dior` renderer of `dior-render.js` (v3.22.0, §8): `parseDior`, `frameOf` (ink box of the visible layers in the DRAW projection + 4 % margin, min 32 px, with its corner `x0, y0` since v3.23.0; `Error('vacío')`), `renderDior` (`renderDrawSnapshot` at `renderScale = width / view.w`, paper background, FX off, state from `appReducer` + `LOAD_PROJECT`; since v3.26.39 `appReducer` comes from `state/appReducer.ts` and the constants from `constants/`, so no React in its graph; optional `seed` since v3.27.6: seeded `Math.random` around the draw; since v3.28.5 the ink texture has its own fixed seed 1, with or without it). Paper and fonts resolved against `import.meta.url`; canvas size probed above 4096² |
| `diorPalette.ts` | ~210 | (v3.26.109) `paletteOf` of `dior-render.js` (§8): the visible shapes' colours with their seen area in a view, painted as ID colours by the real painters (no ink texture, deterministic), plus the paper's mean colour. An imported picture (v3.30.0): its silhouette under an ID of its own, split among its colours by share. Takes `stateOf`, `frame`, `byZ` and `loadPaper` from `diorRender.ts`, exported for it |
| `exportHandlers.ts` | ~355 | `exportAsPNG`, `exportAsMP4` (v3.27.8: optional `watchSuperRiso` — if Super Riso fails while the live canvas is being recorded, the recorder stops there and no file is written; v3.29.9: static recording length from `setNextRecordingSeconds`, default 6 s, and 16 Mbps `videoBitsPerSecond`). CINEMA PNG: device upscale or HQ re-render (`renderSnapshotAtScale`, unchanged). Flat front view (v3.26.75): DRAW's Vista (re-render ×1 / HQ: the live canvas carries the Formato overlay) and Formato framings, through `flatViewCamera`, background always paper. DRAW PNG (v3.17.66): always a re-render (`renderDrawSnapshot`, in `drawSnapshot.ts` since v3.22.0) of the exact view framing — screen = scale 1, HQ = ×2 — with onion skin forced off, hidden layers skipped by the pipeline, and no gizmo/grid/guide (the export builds its own RenderContext with `skipLiveStroke`/`skipCinematicOverlays`). Background (`setNextPNGBackground`): `paper` = the pipeline canvas as is; `solid` = the layer buffer composed over `#ffffff` (multiply) / `#000000` (source-over); `transparent` = the layer buffer alone (in DRAW the buffer is already transparent: only `drawBackground` paints beneath it). Known: the ink grain pattern is regenerated with a new random instance in any re-render (±15 levels inside ink, identical outside it); since v3.20.8 its cell size is `renderScale` px, so HQ has the same grain as the screen v3.25.7: `setNextPNGFormatSize({width,height})` (reset after each export) → DRAW PNG of the format frame through `renderFormatSnapshot`, after `canvasFits` (a canvas the device refuses comes back blank: error toast instead of an empty PNG); analytics `png_format`. v3.25.9: `setNextPNGDrawingLongSide(long)` → «Dibujo completo»: `drawingBounds` measured again at export time, `sizeForLongSide`, `canvasFits`, `renderRectSnapshot`; nothing visible → error toast; analytics `png_drawing`. v3.25.11: the DRAW framing (view ×1/HQ, Formato, Dibujo completo) is resolved once into a `LayerRender` function; the single PNG calls it once, `setNextPNGLayersZip(true)` → `exportLayersZip` calls it per layer (always transparent); ZIP `<project> capas.zip` (`projectFileStem`), analytics `png_layers_zip`. |
| `exportSuccessToast.ts` | ~30 | (v3.28.8) `exportSuccessToast(t, title, description, duration)`: the success toast of every export (PNG / capture, Capas ZIP, MP4, GIF, PNG sequence, SVG / SVGZ, timelapse), so the export counter lives in one place. It counts the export (`utils/exportMilestone.ts`); at the 5th and the 25th the same toast adds a small panel with the active layer's tint and corner (`.di-kofi-note` in `styles/globals.css`: `T.purple10` light, `T.purple20` dark, read from Sonner's `data-sonner-theme`) holding one line (`toast.kofi.milestone5` / `25`) and a purple «Ko-fi» link with the cup (tap works: no hover), and stays 10 s. Every other export: the toast of always |
| `svgExport.ts` | ~200 | `exportAsSVG` (+ SVGZ): `svgBounds` (exported — `tools/svg-diff` frames with it; text counts by its whole block since v3.17.52, not its anchor), one `<g id="layer-N">` per layer (back to front, same order as `renderFrame`), live `<text>` only for words that could not become outlines (placed with `transform="matrix(…)"` = the text's matrix, v3.17.57), download, and warning toasts: characters left as live text, imported pictures left out (v3.30.0), and geometry fallbacks (masked pieces or shapes that failed; before v3.17.59 only `console.warn`). Geometry comes from `svgGeometry.ts` — **no masks** (Illustrator's Ctrl+Y and Pathfinder only see paths). Yields every ~30 ms through `MessageChannel`. Fidelity measured by `tools/svg-diff` |
| `svgGeometry.ts` | ~375 | Real-geometry layers with **paper.js** (lazy `import()` → own chunk, precached by the SW, works offline). An isolated group (`Shape.group`, v3.24.0) is resolved apart and its pieces enter the parent run as ordinary pieces. Per layer in draw order: eraser = subtract from earlier pieces, drawInside = intersect with the layer's ink (per crossing piece), drawBehind = piece at the bottom. `nesting()` settles non-crossing pairs with one point per contour (holes included) — no running union (that cost 100 s on the onboarding scene). Self-crossing outlines are flattened before resolving (paper.js loses area on curves that cross themselves many times). Tapered tap = disc; uniform brush = ribbons + discs along the drawSmoothLine curve. Eraser crumbs < 4 units² dropped. Text arrives as glyph outlines from `svgText.ts` and follows the same rules (split into one solid piece per glyph when an eraser/drawInside reaches it). Fallbacks (live-text words an eraser reaches; failed boolean op; an eraser subtract that comes back empty while leaving ink — retried once rotated first) keep a mask/clip for that one piece and are counted (shown in a toast since v3.17.59). **Invariantes: ver bloque bajo esta tabla** |
| `svgText.ts` | ~270 | Text → outlines for the SVG export (v3.17.52). Layout from `utils/textLayout.ts` (same as the Canvas renderer) and placement from the text's matrix (`utils/textTransform.ts`: rotation, stretch, mirror — glyph outlines, live-text runs and `runBounds` all use it since v3.17.57); glyphs from the SAME woff2 the app renders with (`?url` imports, no duplicate assets), read by **fontkit** (lazy chunk, precached). Words shaped like Chrome (per word, no kerning across spaces, no ligatures when letter-spacing ≠ 0), placed with Canvas `measureText`. **Every word is checked against Canvas at export**; a mismatch or a missing glyph → live `<text>` + counted. Composite glyphs re-composed per the TrueType spec (fontkit transposes the matrix). `textCorners(shape)` (frame: the block measured by `utils/textMetrics.ts` + slack, mapped by the text's matrix; no layout or width estimate of its own since v3.17.55) and `runBounds` (deliberately generous 1-em-per-char box, only to decide whether an eraser reaches a live-text run) for framing and eraser reach. Invariants below |
| `PixelArtProcessor.ts` | ~175 | Pixel art post-processing: downscale, palette quantization, Bayer dithering |
| `postProcessing.ts` | ~430 | 8 effects: `applyFog`, `applyGlow`, `applyDoFBlur`, `applyRisoV2` (4-pass; the ghost offsets are `·scale` since v3.20.4), `applyChromaticAberration`, `applyVignette`, `applyGrain`, `applyGrunge`. v3.28.5: `applyGrain(…, random)` takes the generator of its jitter (exports: `seededRandom(GRAIN_FRAME_SEED + frame)`; live: `Math.random`) and `applyGrunge(…, step)` its ~3 fps step (exports: from `exportFrame`, 0 for a still; live: `Date.now() / 350`). Glow/DoF pick native `ctx.filter` or `blurCompat` per browser |
| `quantizePixelArtCamera.ts` | ~100 | Snaps camera to pixel grid for pixel art mode |
| `renderShapeRun.ts` | ~60 | `paintShapeRun(ctx, shapes, paint)` (v3.24.0): walks a layer's shapes in paint order; consecutive shapes sharing `group[depth]` are painted on a pooled clean canvas (one context per depth at module level, resized to the parent canvas) and landed as one source-over image. No group = straight to `paint`, one property read per shape. Used by `renderLayerBody.ts` and `transformUtils.ts` |
| `renderEraserShape.ts` | ~30 | Eraser shape rendering (destination-out compositing) |
| `renderLayerBody.ts` | ~320 | Per-layer renderer: `renderLayer(z, rc, offCtx, pfc)`. **Flat front view (v3.26.73):** with `isFlatView(state)` the layer projects as in DRAW (`projCinematic = isCinematic && !isFlat` drives `transformPoint`, `isLocked3D`, the animation flatten, `shapeZ`, `camZ` = DRAW's camera z, `activeFL`, clip and fade); only `layerAvgZ` (fog, DoF) keeps CINEMA's dz from the same camera (`camera.z + viewZoomOffset`), decision D5; in animation (v3.26.76) every frame takes the flat-Z depth (`camera.z − effectiveCameraZ`) and `renderFrame` neutralises the DoF, so playback does not flicker. Outside the flat view, byte-identical. Outline projection without an object per point (v3.25.6): `createProjectInto` + a module-level point pool; `projectedPoints` holds references into it (painters read it synchronously, one shape at a time). Uniform lines skip the outline projection (they paint their spine; only length and the layer's opacity were read). The shapes loop goes through `paintShapeRun` (isolated groups, v3.24.0). Live Move preview mirrors `TRANSFORM_LAYER`: points get the per-axis bake, text shapes get `bakeTextTransform` (text included in squash & stretch since v3.17.56) v3.25.13 (refactor, no logic change): the per-shape work moved to pure modules — `shapeWiggle`, `moveTransformPreview`, `renderPathShape` (outline projection with the point pool, pixel-art snap, painter dispatch); the shapes loop only orchestrates them and hoists the per-layer invariants (move-preview gate, wiggle gate, painter params). v3.25.15: each layer starts the shared aux canvas from `globalAlpha = 1` and `source-over` (right after its `clearRect`), so no painter's leftover state can cross layers or frames. |
| `renderPathShape.ts` | ~170 | (v3.25.13, out of renderLayerBody verbatim) `renderPathShape(layerCtx, shape, points, projectInto, transformPoint, wiggleX, wiggleY, params)` → paints one non-text shape and returns whether it counts as layer content: outline projection without an object per point (scratch projection + point pool, moved here), pixel-art snap (the block's own `pSize` shadows the layer's one, as before), brush-tap skip (decided before touching the context since v3.25.15: it used to return after setting `globalAlpha`, which leaked), tapered dot, and dispatch to `renderUniformLineShape` / `renderEraserShape` / `renderRegularFillShape` |
| `shapeWiggle.ts` | ~40 | (v3.25.13) stop-motion wiggle offset of a shape, written into a reused object; amplitude ·S, pixel-art snap. Seed: the id's first two characters; v3.30.2: a picture (`image-…`) hashes its whole id, so pictures wobble apart |
| `moveTransformPreview.ts` | ~40 | (v3.25.13) live Move preview of an active-layer shape: the TRANSFORM_LAYER per-axis bake (points) and `bakeTextTransform` (text) |
| `renderLiveStroke.ts` | ~150 | In-progress live stroke rendering |
| `renderParticles.ts` | ~130 | Floating cinematic particles rendering. v3.28.5: `createParticles(count)` (moved from StrataCanvas's init effect, same algorithm) under the fixed `PARTICLES_SEED`; GIF / PNG-sequence exports start from a fresh field, so frame i is always the same, and the PNG renders a copy of the live field (the render moves particles) |
| `renderPipeline.ts` | ~765 | Frame orchestrator: `renderFrame(ctx, rc: RenderContext)` — accepted oversize (see §12). Flat front view (v3.26.73): `currentCamera = flatViewCamera(state)` (DRAW's, from the state, never `cameraRef`), no pixel-art camera quantization, `drawingZoom/drawingPan` as the view, Formato overlay on and POI marker off; the FX gate is untouched. Super Riso touches it in two places only: the lazy `getSuperRiso()` + `beginSuperRisoFrame()` call BEFORE phase 1, and `applySuperRiso()` in the phase-3 `applyRisoV2` slot (see §14) v3.25.18: the resize branch and `ensureCanvas` compare with the size a canvas can hold (`Math.floor`), so a canvas rendered repeatedly with a fractional `w·S` keeps its buffers and ink texture (it used to reset every render); the grain noise is created only when `applyGrain` will run (`grainUsed`), otherwise `consumeNoiseRandoms` keeps the random stream identical |
| `renderRegularFillShape.ts` | ~95 | Regular fill shapes (blob / tapered brush) |
| `renderImageShape.ts` | ~165 | (v3.30.0) An imported picture: one `drawImage` under the affine fitted to its 4 projected corners, with the shape's composite op (normal / inside / behind); v3.30.1: under a bending lens (`mesh` given and `bend` over 0.25 px), a triangle grid through the same projection (`drawMesh`, `tri`); v3.30.2: cells by size and by bend (4–24), source margin in screen px, halved copies (`mipFor`) when drawn small. `images` = the state's map (starts the decode) or null (only an already decoded picture: gizmo box, ink scan). Used by `renderLayerBody`, `transformUtils`, `diorPalette` |
| `renderTextShape.ts` | ~155 | Text shape rendering: affine projection of the text block, optional gradient, `fillText` per line. Font/weight/spacing/line positions come from `utils/textLayout.ts` (shared with the SVG export). The text's axes come from `textMatrix(shape)` (`utils/textTransform.ts`: rotation, stretch, mirror); a live Move preview arrives already baked into the shape by `renderLayerBody` (same bake as the reducer, so preview = result) |
| `renderUniformLineShape.ts` | ~160 | Uniform-mode brush stroke rendering |
| `transformPoint.ts` | ~145 | `createTransformPoint` factory for 3D projection; `createProjectInto` (v3.25.6) = the same arithmetic written into a caller's object (`createTransformPoint` wraps it), for the per-point hot loop **Flat front view (v3.26.80):** an optional `flatDistort` (centre, half-size, k) in `FrameProjectionParams`; when present, the DRAW branch applies CINEMA's lens distortion `f = 1 + k·r²` to the projected point about that centre, **with a monotonic limit for barrel**: for k < 0, r² ≤ 1/(3|k|), where `r·(1 + k·r²)` stops growing. Without it CINEMA's formula folds on DRAW-scale geometry (far vertices cross the centre and land inside the frame, on screen and in the PNG; `docs/flat-view-proposal.md` §13.6, option A). Inside that radius it is CINEMA's function exactly; pincushion (k > 0) is unlimited. Absent everywhere else: DRAW's arithmetic is untouched. |
| `pickLayerAtPoint.ts` | ~140 | `pickLayerAtPoint`: which layer holds content under a screen point. An eraser inside an isolated group only cancels its own group (v3.24.0). Ray casting on `shape.points` — which IS the filled contour, not the spine, so the test is exact with nothing precomputed (measured cheaper AND more accurate than per-shape bounding boxes). Text gets its own box since its `points` is a lone anchor: the measured INK from `utils/textMetrics.ts` (same layout the renderer paints with; was a 0.55-em-per-char estimate until v3.17.54), tested in the text's own frame (inverse of its `textMatrix`; a degenerate matrix — squashed to nothing — never hits). Erasers SUBTRACT, decided in paint order, so a rubbed-out hole behaves like a hole. Caller passes candidates already ordered front-to-back by real dz and already stripped of empty and hidden layers |
| `unprojectPoint.ts` | ~260 | `unprojectCinematicPoint`, `referencePlaneZ`: screen → world for CINEMA, the algebraic inverse of `transformPoint.ts`'s cinematic branch (viewport, **lens distortion**, camera rotation, perspective scale, camera translation). MIRROR THE TWO FILES — if the forward projection changes this breaks silently, and the round-trip test is what catches it (but see "CINEMA Framing Invariants" below for why that test alone is not sufficient). Distortion is inverted by Newton on the cubic `D = r(1+Kr)²`, 6 iterations, with an analytic existence test for the barrel fold (returns null where no well-behaved pre-image exists). The arc/orbit pivot is inverted by the CALLER (`StrataCanvas`, one subtraction using the pivot POI in `drawnFrameRef`) before calling this function — earlier docs here called that a circular dependency; it is not, see point 6 below. `referencePlaneZ` picks the mid-plane of the layers holding content, never the active layer |
| `transformUtils.ts` | ~180 | (v3.27.9: `layerHasVisibleInk`, the reduced ink scan behind Draw Inside / Behind; the per-shape painting is `paintBoundsShape`, shared with `getLayerBoundingBox`) `getLayerBoundingBox`: pixel-accurate bounding box for Move tool gizmo. Scans the alpha of the layer painted into a temp canvas (erasers and drawInside shrink it; isolated groups via `paintShapeRun`, v3.24.0). A text shape's `points` is a lone anchor, so its rotated INK box (from `utils/textMetrics.ts`) joins the rough bounds that size that canvas — without it the text was clipped to anchor ±100 px (v3.17.53). Text is drawn with `layoutText` + its `textMatrix` around the anchor (rotation, stretch, mirror). The box is axis-aligned: rotated text gets the rectangle around its tilted ink |
| `moveGizmoInteraction.ts` | ~295 | Since v3.26.59 also `decideMoveSelection` (the selection table of the Move pointerdown: selected / deselected × inside / outside the box → `'drag'` / `'deselect-on-release'` / `'select-and-drag'` / `'ignore'`; handles only count while the gizmo is visible; it decides, the handler keeps the consequences), `transformLayerPayload` and `isSignificantMove` (0.1 world units). `hitTestGizmo`, `isPointInsideGizmoBox`, `computeMoveTransform`, `isDragEngaged`: Move tool hit-testing + transform math (translate/rotate/scale uniform + scaleX/scaleY non-uniform for squash & stretch), the screen-space drag dead-zone (3px from pointerdown, hysteresis once crossed) that gates whether a gesture writes `currentTransform` at all, and the box-containment test (convex same-sign cross products over the 4 projected corners; must be asked AFTER `hitTestGizmo` because handles live outside the box). Pure module extracted from StrataCanvas. `hitTestGizmo` returns the NEAREST handle within the 40 px radius (v3.17.60; it was first-in-check-order, corners before sides, which made side handles unreachable in boxes under ~80 px tall) |
| `touchGestures.ts` | ~145 | Pure maths and thresholds of the canvas touch gestures, moved out of `handleTouchStart` / `Move` / `End` in v3.26.55 (handlers sprint): `twoTouchMetrics`, `threeTouchCenter`, `hasTapMoved` (the CENTRE of the fingers moved more than 10 px), `canStartPinch` (fingers landed at least 5 px apart), `tapGestureAction` (two fingers under 300 ms = `UNDO`, three under 250 ms = `REDO`), `pinchZoom` (0.5 – 3, `null` if the ratio is not finite) and `pinchPan` (the world point under the fingers stays under them; world-space clamp), and for CINEMA orbit `orbitTouchPan`, `orbitTouchRotation` (elevation ±1.5 rad) and `orbitPinchZoomOffset` (−5000 … 2000). No refs, no DOM: the handlers read their refs, pass values in and write the results back in the same order as before — they keep WHEN (which event, `preventDefault`, the `getBoundingClientRect` call, the dispatch). Because `hasTapMoved` looks at the centre, a pinch around a still centre is read as a two-finger tap: current behaviour, pinned by `tests/handlers.characterization.test.ts` |
| `cinemaFraming.ts` | ~155 | The CINEMA double click, moved out of `handlePointerDown` in v3.26.57 (handlers sprint). `isDoubleClick(now, lastClickTime, pointerX, pointerY, lastClickPos)`: within `DOUBLE_CLICK_DELAY` (300 ms) AND `DOUBLE_CLICK_MAX_DISTANCE` (40 px) of the click that armed the pair. `frameCinemaPoint({ state, optics, pointerX, pointerY, cx, cy })` → `{ framed, framedZ }`: the block that was inline, with its comments — optics of the frame on screen (`drawnFrameRef`, falling back to `AppState` before the first frame), `distortionK` mirrored from `renderPipeline`, the arc / orbit pivot undone before inverting, candidates front to back by real distance (hidden and empty layers dropped), `pickLayerAtPoint`, and the mid-plane of the layers with content as fallback (`framed` null at or behind the near clip). Pure: the handler passes `drawnFrameRef.current` in and keeps the click refs, the disarm and the `SET_POINT_OF_INTEREST` dispatch v3.29.17: the un-projection carries the 3D Formato gate's shift (`formatGateShift`) as `viewPan`. |
| `pointerMath.ts` | ~135 | Pure maths of the single-pointer gestures, moved out of `handlePointerDown` / `Move` / `Up` in v3.26.59 (handlers sprint): `clientToWorld` (client px → centred, un-panned, un-zoomed, divided by the active layer's projected scale `FL / (FL + activeZ − camZ)`; the handlers pass `state.focalLength` and `state.camera.z`, as before), `organicWiggle` (three harmonics of a phase that advances 0.25 per world px, amplitude 8; returns the new phase), `dragPan` (middle button / Space, world-space clamp), `orbitDragZoomOffset` (10 units per px, −5000 … 2000), `orbitPointerDrag` (Shift = orbit, Alt = elevation, plain = pan; returns only the fields it changes) and `isTouchMicroStroke` (a finger with `MIN_TOUCH_STROKE_POINTS` samples or fewer). No refs, no DOM |
| `handlerEnv.ts` | ~60 | `CanvasHandlerEnv` (v3.26.61, handlers sprint): the type of what the pointer / touch handlers close over — the state of the render, `dispatch`, the component's refs (the objects; `.current` is still read at event time), `setIsDrawing`, the two cursor setters, `getActiveZ`, `MAX_PAN`, since v3.26.110 `quickShapeRef` and since v3.26.114 `t` (the toast of a hidden layer). A type only. `StrataCanvas` builds one per render; the refs stay declared in the component because the render loop, `useSpacePan` and `resetGestureState` read the same ones |
| `touchHandlers.ts` | ~235 | `createTouchHandlers(env)` → `handleTouchStart` / `Move` / `End` / `Cancel` (v3.26.61). The flat front view (v3.26.74) takes the DRAW branch whole (pinch, two-finger pan, two/three-finger taps = undo/redo); its only line of its own ends the one-finger plain-drag pan when a 2nd or 3rd finger lands: the four handlers that were written inside `StrataCanvas`, moved character for character (204 lines, byte-identical to v3.26.59). Two-finger tap = undo, three-finger tap = redo and pinch in DRAW (a second finger abandons a stroke, a gizmo drag and a pending deselect; the pen is protected from palm touches); pan / rotate / pinch in CINEMA orbit. Called once per render where the handlers were defined; registers nothing. Maths and thresholds in `touchGestures.ts` | Since v3.26.110 the 2- and 3-finger branches also clear the QuickShape state |
| `pointerDownHandler.ts` | ~275 | `createPointerDownHandler(env)` → `handlePointerDown` (v3.26.62). Flat front view (v3.26.74): Space + drag as in DRAW, and a branch of its own after the Space one — a plain drag (mouse, finger, Pencil) pans by the middle-button path (decision D3), a pointer landing mid-pan does not re-seed it, no POI: the handler that was written inside `StrataCanvas`, moved character for character (228 lines, byte-identical to v3.26.61). Which pointers may start a gesture (pen priority over a pinch, primary only, 150 ms cooldown for a finger after a pinch), middle-button pan / orbit zoom, Space pan, the CINEMA double click, and in DRAW: hidden-layer toast, text session, the Move selection table and gizmo grab (or the plain `moveRef` move of an empty layer), the first sample of a stroke and the onboarding dismissal. Called once per render where the handler was defined; the canvas prop and the native pen listener bind the same function | Since v3.26.110 a stroke's pointerdown also clears the QuickShape state (`clearQuickShape`) |
| `pointerMoveUpHandlers.ts` | ~275 | `createPointerMoveUpHandlers(env)` → `handlePointerMove`, `handlePointerUp` (v3.26.64): the two handlers that were written inside `StrataCanvas`, moved character for character (226 lines, byte-identical to v3.26.62). Move: middle-button / Space pan (Space engages past the 3 px dead zone), the live gizmo transform (only with a gesture in flight, behind its dead zone), the gizmo hover cursor, the samples of a stroke (more than 3 world px apart, organic wiggle for blob / eraser; since v3.26.110 each move first goes through `trackQuickShape`, which re-arms the stillness timer or, once the stroke has snapped to a shape, adjusts it and adds no sample) and the mouse controls of CINEMA orbit. Up (also `onPointerLeave`): release the capture, confirm a pending deselect, end a pan, commit `TRANSFORM_LAYER` / `MOVE_LAYER`, the finger micro-stroke filter, `buildStrokeShapes` → `ADD_SHAPE` / `ADD_SHAPES` (a snapped QuickShape → `ADD_QUICKSHAPE` with the hand-drawn stroke and the shape; the QuickShape state is cleared at the top, on every path), and the cleanup AFTER the points are processed. Does not touch the live stroke's timing: the render loop reads the same refs on its own schedule Since v3.26.117 `handlePointerUp` keeps a released QuickShape's perfect form (`perfectAfter`, cleared by any other committed stroke) and its finger micro-stroke branch calls `tapQuickShapePerfect` |
| `commitStroke.ts` | ~115 | `buildStrokeShapes(points, state, newZ)`: from the pointer samples of a finished brush / blob / eraser gesture to the shape(s) it commits — blob/eraser smoothing (decimate + Chaikin), the 1-sample padding of the brush and the small-shape padding of blob/eraser (scaled by `drawingZoom`), `generateStrokeForMode`, the tapered `eraserPolygon`, the symmetry mirror, and the stamp of `brushThickness` / `brushMode` / `originalPoints`. Pure; returns `{ shapeOriginal, shapeMirrored? }` and `handlePointerUp` keeps WHEN (after the touch micro-stroke filter) and the `ADD_SHAPE` / `ADD_SHAPES` dispatch. Moved verbatim from `StrataCanvas.tsx` in v3.26.48 (refactor phase 6); characterized by `tests/commitStroke.test.ts`. A mirrored eraser's `eraserPolygon` goes through the same mirror as its points (H11, fixed in v3.26.52; before, it kept the original's) |
| `quickShapeGesture.ts` | ~200 | (v3.26.110) QuickShape on the canvas: `QuickShapeGesture` (the stillness timer, its anchor in client px, the pointer in world units and, once snapped, the hand samples, the shape and where the pointer grabbed it), `createQuickShapeGesture` / `clearQuickShape` (pointerdown, pointerup, `resetGestureState`, the 2/3-finger branch), `trackQuickShape` (called by `handlePointerMove`: re-arm, or adjust the snapped shape via `adjustQuickShape`) and `quickShapeStroke` (the live stroke of a shape: densified at 0.95 × Ink's `segLen`, Ink / Uniform seam mid-side, Tapered seam where the hand started, one segment of overlap for all — a Tapered spine whose ends meet is painted as a tap; Blob spaced like the hand, the organic tremor replayed from the snap's phase). The timer callback is the one writer of `currentPointsRef` outside a pointer event (GO of Moisés, 29 nov 2026); the render loop is untouched. Since v3.26.111 the shape shown is the snap, adjusted once the pointer moved, and `perfectQuickShape` on top while Shift (`shift`: key events and every pointermove's `shiftKey`) or `quickShapePerfect` says so; `setQuickShapeShift` and `cancelQuickShape` (Esc: back to the hand samples, `cancelled` until the next stroke) rewrite `currentPointsRef` from a key event (same GO pattern) Since v3.26.117, **tap after the release**: `quickShapePerfectStroke` (called by `handlePointerUp` before the state dies: the perfect form's points, or null when not snapped or already perfect by Shift / the switch) and `perfectAfter` (when, those points, the state and plane, the committed ids; outlives the stroke); `tapQuickShapePerfect` (called where a finger micro-stroke is discarded) builds the perfect shapes then — not at the release, so a release with no tap takes no id from `crypto.randomUUID` — and dispatches `PERFECT_QUICKSHAPE` within `QUICKSHAPE_TAP_PERFECT_MS`, once |
| `strokeKeyHandler.ts` | ~30 | (v3.26.111) `createStrokeKeyHandler(env)`: the keyboard of a stroke in flight, built per render in the handler region and bound by `hooks/useStrokeKeys.ts` on the document, bubbling (before the window listeners of the shortcuts, after modals and popovers). Shift down / up → `setQuickShapeShift` (drawing or not: a key state); Esc while snapped → `cancelQuickShape`, any other Esc passes on (the gizmo drag's cancel); every other keydown while `isDrawingRef` → `stopPropagation` (and `preventDefault` with Ctrl / Cmd): no shortcut acts mid-stroke. Measured before (v3.26.110): B mid-stroke committed the brush stroke as a blob, M dropped it, E after a snap committed it as an eraser, Ctrl+Z undid the previous stroke and the stroke in flight then wiped its redo |
| `gizmoCursor.ts` | ~115 | `cursorClassForGizmoMode`: maps a gizmo hit-test mode to the CSS cursor that announces the drag before the press. Rotation-aware throughout (the handles arrive already projected). Corners → always a diagonal cursor (`nwse`/`nesw`), picked from the box diagonal's own screen angle, so no aspect ratio can put an axis cursor on a proportional handle; mid-sides → `handle − center` rounded to one of the 8 native directional cursors; rotation handle → `cursor-rotate` (custom data-URI rule in `styles/globals.css`). Pure module |
| `projectThumbnail.ts` | ~65 | `.dior` thumbnail (v3.21.0): `registerThumbnailSource` (StrataCanvas registers a reader of the same snapshot inputs the PNG export takes) + `renderProjectThumbnail()` → data: URL (WebP, JPEG fallback), 256 px, DRAW at zoom 1 / no pan, through `renderDrawSnapshot`. Never throws: `null` on failure |
| `animationExportRender.ts` | ~205 | `renderAnimationFrames`: shared frame-by-frame render infrastructure; builds fake `RenderContext` with dedicated canvases per frame, async yield between frames. Sets `exportFrame { index, count, fps }` (Super Riso reprint seed) and, since v3.17.74, `wiggleFrame = floor(i · 4 / fps)` (the live 4 Hz wiggle; it was frozen at 0) |
| `pngSequenceHandler.ts` | ~100 | `exportAsPNGSequence`: `ImageData[]` → PNG bytes → ZIP via `fflate`; files `{project}_frame_01.png`, ZIP `{project}_frames.zip`. Takes the app `mode` only to tag the analytics event (v3.17.66; same for `gifHandler`, `svgExport`, `exportAsMP4`) |
| `gifHandler.ts` | ~140 | `exportAsGIF`: `ImageData[]` → animated GIF via `gifenc`; per-frame palette quantization, scale presets 1/0.5/0.25, infinite native loop |
| `superRiso/flag.ts` | ~40 | Lazy loader (v3.18.0). Only Super Riso file `renderPipeline` imports statically (plus the type-only `SuperRisoInput`). `getSuperRiso()` starts the dynamic import (chunk + textures + WebGL context) the FIRST time the pipeline asks, and the pipeline only asks when `postProcessingEnabled.superRiso` is true in any mode: after the user switches it on, or after a `.dior` / autosave that has it on loads. Until the chunk arrives it returns null and frames go out unchanged. `isWebGL2Available()`: throwaway probe, run only when the user tries to switch it on **v3.27.4:** a chunk that fails to load is reported (`failure.ts`, kind `load`) and can be asked for again after 5 s; nothing is started while a failure is pending. |
| `superRiso/applySuperRiso.ts` | ~388 (limit 400; v3.27.4 moved the context listeners to `health.ts`; v3.20.14 moved the texture loading to `textures.ts` and `pathLabel` to `frame.ts`) | Live integration (v3.17.74). Phase 3 (`applySuperRiso(offCtx, w, h, input)`, `applyRisoV2` slot), only when `postProcessingEnabled.superRiso`: flatten → upload → engine → opaque result into offCtx; the transfer then uses `source-over`. Each live frame runs in a `Mode` (`frame.ts`) from the automatic level (`quality.ts`): **detect** (first frames at a size: full level, measured), **full** (desktop), **preview** («modo ligero» since v3.20.14: res .5 + preview and light shaders, pipelined: `beginSuperRisoFrame`, called BEFORE phase 1, uploads the previous frame's flatten and runs the engine; shown one frame late — and held: a new print only on a new 12 fps tick and only if something changed since the held result, otherwise no flatten nor engine) with **refine** (image still ≥300 ms: one frame at full level and res 1, held until something moves) and **fullQuality** (full level held between reprint ticks, 12 fps without reprint). Seed = reprint tick (`frame.seedTickFor`). Exports delegate to `exportEngine.ts`. Live frames wait for the technique's programs without blocking (`preparing.techReady`, v3.26.116): not ready → the frame without Super Riso; `beginSuperRisoFrame` does not run the engine either. Under `srdebug` with manual knobs, the C1–C2a paths (`srpipe=1\|2`, `srhold`, bitmap/offscreen bridges). Overlay, "Medir", per-frame stats and `window.__superRiso` only with `?srdebug=1`. Everything in try/catch; context loss/restore handled inside **v3.27.4 (C):** `superRisoExportReady(settings)` for the export wait (~388 lines). |
| `superRiso/engine.ts` | ~390 | WebGL2 engine ported from the lab (`createEngine`, DOM canvas or `OffscreenCanvas`). `compile()` only issues compile + link (Lab v23.11, v3.26.95): status and uniforms are read at the program's first use (`Program.u` is a getter, read by `run()`, which throws the compile / link error there), so each batch — one technique's, at its first `ready()` or render (v3.28.1; Riso's went out at creation until v3.28.0) — compiles in parallel (`KHR_parallel_shader_compile`); §14 trap 11. **`ready(tech, ...modes)` (v3.26.116, Lab v23.31 `whenReady` as a poll):** issues the technique's programs if they were never issued (and, for Riso, the C2a variants the given render options will use: `risoVariants`, the same function `render` uses) and says WITHOUT blocking whether all finished: nothing is asked while a `fenceSync` of the batch is unsignalled (each status query is a synchronous round trip queued behind the GPU process's shader translation) nor while the cache-warmer worker (`shaderCache.ts`) compiles the same sources; then `COMPLETION_STATUS_KHR`. Without the extension, or without Worker + OffscreenCanvas, always true (the blocking first use of v3.26.115). **v3.27.7:** with the extension and the warmer, `compile()` only NOTES the program (`held`) and `ready()` issues each batch when `warmShaderCache` resolves for its sources, so the page's link comes out of the GPU process's memory instead of compiling `FS_XCOLOR` at the same time as the worker; a first use that comes before (`Program.u`: a render nobody asked `ready()` for, an export that gave up waiting) issues every noted program on the spot. **v3.28.1 (Lab v23.41, compile per technique):** `ready(tech, hand, ...modes)`. Nothing is compiled at creation: `PR` is a proxy that compiles a program the first time it is asked for; Riso asks for its ten at once (`riso()`, in `ready('riso')` and at the top of every Riso render), Fotocopia and Stencil only for `prep` / `blur` / `scan`, and Fotocopia hands `xeroxEngine.programs(hand)` its medium (0 = B/W, 1 = marker, 2 = watercolour: `preparing.handOf`). So the warmer gets one technique — and one medium — at a time, and changing the medium can be a wait of its own the first time. `render(params)` dispatches on `params.tech` like the lab's `prepare()` (`'stencil'` → `stencilEngine.ts`, v3.20.0; `RunApi.iv` = `uniform1iv` for its int arrays): `'xerox'` → `xeroxEngine.ts` (size aligned to 4, its own tail; `lastVariants = 'xerox'`, `+ ' light'` with the light bit, which both receive as `light`). Riso: 13 passes + LUT 33³ only when inks/paper change. `render(params, { lossless, preview, toTexture })` picks lab or `shadersFast.ts` variants per pass and reports them in `lastVariants` (preview bit 16 = light: `FS_SCREEN_LT`); `toTexture` + `present()` serve `srpipe=2`. `finish()` (1×1 readback: quality detection without GPU timer), `destroy()` (export instances). Fiber / inclusion canvases generated once per session and shared by every instance. Every pass is named for the per-pass profiler; `setSource` times `texImage2D` and `generateMipmap` apart; GPU timer query when available. `trim()` (v3.26.116): frees the frame-size targets (and Fotocopia's / Stencil's), keeps programs, LUT and fixed textures — the persistent export engine between exports |
| `superRiso/shadersCommon.ts` · `shadersSeparation.ts` · `shadersPrint.ts` | ~60 · ~110 · ~115 | GLSL copied byte for byte from the lab (generated, verified identical). `HEADX` (`HEAD` + the lab's tile coordinates `uOff`/`uImg`/`gpx()`) lives in `shadersCommon` since v3.20.0, shared by Fotocopia and Stencil. v3.19.0: `fmDots` bounds its seed offset (`mod(vec2(s*131.,s*57.),1024.)`, as the lab: float32 lost the subsamples with high seeds); `shadersFast.ts` patches follow it. v3.20.12 (lab v18): `FS_FILL` (overprint/trap) in `shadersSeparation`, single-ink preference in `FS_SEP0`, continuous close to solid in `FS_SCREEN` / `FS_SPREAD`. v3.20.13 (lab v21): `FS_LUT` solves coverages in optical density (Beer, tone-aware L2, Murray-Davies) and `FS_SEP0` only reads it trilinearly; `FILL` only under solid darker ink; `OKLAB` no longer imported by `shadersSeparation` v3.28.2 (Lab v23.42, L-4): `FS_SCREEN` closes to solid from `clamp(uSolidLv,.93,.985)` (was `max(uSolidLv,.93)`; same output with Diorame's fixed `solidLv`). |
| `superRiso/shadersXerox.ts` | ~230 | Fotocopia GLSL (v3.19.0; Lab v22 marker stroke ends in v3.22.0; Lab v23.8 marker edge at full resolution, `FS_XEDGE`, in v3.26.83; Lab v23.18 in v3.26.104; **Lab v23.32 in v3.26.116**: `FS_XLUM` with the photo-screen angle `uAngOn` / `uScrAxis` — at 45° the v23.19 text —, `FS_XGEN` without fog particles at fog 0), copied byte for byte from the lab's `shaders.xerox.js` by script: `FS_XLUM`, `FS_XGEN`, `FS_XID`, `FS_XEDGE`, `FS_XDIRT`, `FS_XCOMP`; re-exports `FS_XCOLOR` from `shadersXeroxColor.ts`. `HEADX` = `HEAD` + `uOff`/`uImg`/`gpx()` (the lab's tile coordinates; Diorame passes `uOff = 0`, `uImg` = target size) |
| `superRiso/shadersXeroxColor.ts` | ~265 | **v3.28.1 (Lab v23.41):** the hand colour is ONE PROGRAM PER MEDIUM — the template `XCOLOR` (the v23.32 text without the `uMed` uniform) and `FS_XCOLOR_M` / `FS_XCOLOR_W` = `HEADX` + `const int uMed=1;` / `=2;` + `XCOLOR`: the compiler drops the other medium's branch (cold on Direct3D: marker ~5.7 s, watercolour ~0.5 s, both in one ~9–10 s). Byte for byte the Lab's (`portsync`). (v3.26.116) `FS_XCOLOR`, the hand colour (marker and watercolour), split out of `shadersXerox.ts` when the Lab v23.31 port took it past 400 lines; byte for byte the Lab's v23.32 body. v23.31: the marker's gaps per pass in scale with Sloppiness (`uGapP` / `uGapL`, «Muy fuerte»: dry tip, falls short, pass not given, uncoloured zones from 65 %), each gap a stroke end with exact mm distances; the soft 40 mm «unpainted zones» mask stays for the watercolour only **v3.28.6 (Lab v23.43, acuarela-borde):** `uFull`, `mkW` and `waterF` — the wash reading a mix of the ¼ mask and the full-resolution field (`mkF`, XEDGE), with a 1 px ramp from read differences (no derivatives); `water()` untouched and used whenever `uFull` = 0. Byte for byte with the tag. **v3.29.8 (Lab v23.45):** `waterF` computes `cov` first and returns 0 when it is 0 (that pixel was multiplied by `cov` anyway): the 18 rim reads are skipped, same pixels, XCOLOR −23 % of GPU. |
| `superRiso/xeroxEngine.ts` | ~140 | Fotocopia pass chain (lab `prepareXerox` + `renderXerox`; v3.20.1: marker mask blur floored at 1.5 texels of ¼; v3.26.83: marker only, XEDGE + staged full-resolution blur on three lazily created full-size MRT targets, see §14): prep → XLUM → (blur + XGEN) × generations → XDIRT → solids ¼ → [colour: blur ¼ → XID → mask blur → XCOLOR] → XCOMP → SCAN (`light`: 1 generation). Reuses the Riso `prep`/`qtmp`/`comp`/`out` targets and PREP/BLUR/SCAN programs; its programs and own targets (`xa`, `xb`, `xc`, `xq1`, `xq2`, `xs`) are created on the first Fotocopia render — since v3.28.1 (Lab v23.41 `need()`) only the programs of the medium in use: `programs(med)` = XLUM, XGEN, XDIRT, XCOMP + nothing (B/W) / XID, XEDGE, `FS_XCOLOR_M` (marker) / XID, `FS_XCOLOR_W` (watercolour); the render picks the colour program by `P.hand` and no longer sets `uMed`. Uploads the CPU maps only when their canvas changes. v3.26.104 (Lab v23.18): `uTDry` (XGEN, XCOMP ← `tonerDry`) and `uOriRows` (XCOLOR ← the map's `__srOriRows`, 0 with the blank map) set on every render v3.28.6 (Lab v23.43): the watercolour also runs XEDGE when `wFull` > 0 (blurred by its `sloppy` mm instead of the marker's .8) and compiles it (`MED[2]`); `uFull` is set on every XCOLOR render. |
| `superRiso/xeroxParams.ts` | ~95 | `XDEFAULTS`, `XeroxEngineParams` and `xeroxParams(x, frameW, resolution)` = `panel.resolutionParams` (the SAME function Riso's `fromPanel` uses: `pxmm`, `crisp`, `scanBlur`, `scanNoise`) + lab `xBase()` + `state.fine` on top (lab `xparams()`). `tonerDry` = 1 with hand colour (Lab v23.17, v3.26.104). v3.26.116 (Lab v23.29–v23.30): Dirt's hidden minimums gone — `gd()`: at 0 % hairs, specks, fog, bands and hollow solids are 0, from 0 to 10 % a straight line to their 10 % value; the photo screen comes from `xeroxLpi` (`constants/superRisoXerox.ts`); `photoAng` (always 45°: no Angle control yet) and optional `gapP` / `gapL`. v3.28.0 (Lab v23.40): Grain mode — `tone` 4.5 / `body` .5 / `soft` 1 and `gfine`, with the Lab's slider remap only in Grain (`xGrainG` / `xFineG`: below 30 % the grain goes .015 → .035 mm and the fine grain fades out); «Escaneado» (`xScanBlur`: .06 mm up to 30 %, then to .20 mm; `xScanNoise`: 0 at 0 %, the Resolution value at 30 %, .75 at 100 %) v3.28.2 (Lab v23.42, L-4): `sd()` — below 10 % of «Descuido» the colour's `offset` goes down in a straight line to 0 (from 10 % up, unchanged); `sloppy` and `wobMm` keep their floor. v3.28.6 (Lab v23.43): `xWFull` — watercolour only, `wFull` = 1 − «Descuido» / .35 (0 from 35 % up) and `wobMm` × (1 − `wFull`). |
| `superRiso/xeroxMarkers.ts` | ~75 | Which colours paint the copy (lab `xPool` / `updateMarkers` / `xOverBind`). Pool = the scene's colours (`sceneInks` own/8, as Riso does — the lab k-means the image), filtered L > .36 and away from paper, sorted by chroma, ≤ 6. Returns `rows` (zone → colour, or the box; `over` = the key of the row's own pick), `paint`, `keys` (zone colours; null in white gaps), effective `what`, `zones`. `xOverBind(over, zones)` (v3.26.104, Lab v23.18): picks bound one to one to zone colours (okd < .012, nearest pairs first). Cached per scene + settings v3.29.14 (Lab v23.46): with `xerox.rv` 2, `keys` = every zone of the pool (up to 6), not only the ones switched on. |
| `superRiso/xeroxMaps.ts` | ~115 | CPU zone maps (lab `regionMaps`, 1:1): `ori` (stroke orientation per colour patch; since v3.26.104 / Lab v23.18 one row per marker of 3 columns at half resolution — the nearest patch of ITS colour, the next one, the distance to the seam ×60 — with `__srOriRows` = rows, type `OriMap`) and `ids` (white-gaps zones, 1024 px). Policy: exports compute them synchronously every frame; live computes at once when what they depend on changes, otherwise reuses the last result and refreshes it at most every 300 ms in an idle callback from a copy of the frame, and only if `motion`/`scene` changed. `xeroxMapsVersion()` goes into the frame key **v3.29.4:** the live refreshes (in motion, ≤ every 300 ms) are computed in `workers/xeroxMaps.worker.ts` (65–117 ms each on desktop, 3.3/s, used to block the main thread: Fotocopia stuttered with the camera moving); the arithmetic lives in `xeroxMapsCore.ts`, byte-identical; exports and the first live map stay synchronous; `mapsStats` feeds the srdebug overlay; `srdebug=1&srmapsync=1` forces the old main-thread refresh. **v3.29.5:** the worker also reads the copy (an `ImageBitmap` of the stage, drawn over white on its `OffscreenCanvas`): main thread 0–1 ms per refresh on desktop (the iPad paid 33–39 ms in v3.29.4); without `OffscreenCanvas` 2D in the worker it falls back to reading on the main thread. |
| `superRiso/xeroxMapsCore.ts` | ~150 | (v3.29.4) The zone maps' arithmetic (lab `regionMaps` 1:1, moved unchanged): `regionCore(rgba, w, h, opts)` → RGBA arrays `ids` (fill mode) and `ori` (+ `oriW`, `oriH`, `rows`), and `mapSize`. No DOM: the same code runs on the main thread and in the worker v3.29.14 (Lab v23.46): `stable` / `boxHex` = the stable white-gaps deal (rendezvous per position, neighbours differ, cover drops small gaps first); absent = the random deal of always. |
| `superRiso/xeroxPalette.ts` | ~50 | Tiny stores (no WebGL, static-importable): the rows (`zone`, `over`, `box`) the engine is painting with, for `XeroxControls`, and (v3.20.0) the Stencil templates (`getStencilPalette`, for `StencilControls`) (`useSyncExternalStore`). Published by `frame.prepare` on live frames, only when it changes |
| `superRiso/failure.ts` | ~90 | (v3.27.4) **Failures said out loud** (no WebGL, static-importable, pure): `reportSuperRisoFailure(kind, why, e?, inExport?)` from the engine side (`applySuperRiso`, `exportEngine`, `flag`) — the first stands and blocks the engine until the UI takes it (`takeSuperRisoFailure()`, which clears it); `failureEpoch()` tells the engine to start afresh (new canvas, context and engine) the next time it is asked; `failureKind(e, contextLost)` with `SuperRisoShaderError` (thrown by a program at its first use, `engine.ts`) and `SuperRisoLoadError`; `watchSuperRisoExport()` → did an export frame go out without the effect since?; `superRisoContextLost()` / `superRisoContextRestored()`: a lost context is a failure only after `CONTEXT_GRACE_MS` = 4 s lost with the page on screen (a restore in time stays silent, as before). A failure also ends «preparing» |
| `superRiso/exportWait.ts` | ~110 | (v3.27.4) **Exports wait for the technique without blocking** (no WebGL, static-importable). `whenSuperRisoExportReady(state, go, onCancel)`: runs `go` inside the call when the export does not carry Super Riso (`exportUsesSuperRiso`: CINEMA, FX on, Super Riso on) or its engine is ready — nothing changes for those; otherwise asks every `POLL_MS` = 100 ms (`getSuperRiso()?.superRisoExportReady`, which also covers the engine chunk and the textures still loading) and runs it then. `cancelSuperRisoExportWait()` (the modal's «Cancelar») and a Super Riso failure while waiting → `onCancel`, nothing exported; `GIVE_UP_MS` = 90 s → goes ahead with the blocking first use (it must never hang). Returns «forget this wait» (the export effect's cleanup). `isSuperRisoExportWaiting` / `subscribeSuperRisoExportWait` for `ExportProgressV2`. Used by the export effect of `StrataCanvas.tsx` for PNG, PNG sequence, GIF and, since v3.27.8, the video (MP4), which records the live canvas: launched while the technique compiled, its first seconds went out without the effect. **`watchSuperRisoRecording(state, onFail)` (v3.27.8):** while that recording lasts, a Super Riso failure (or one the UI had not taken yet) calls `onFail` once and is marked `inExport`, so `SuperRisoHealth` says the export was cancelled; returns «stop watching». **`fxAtClick(live, atClick)` (v3.28.4):** the state an export renders with — the live one with `fxMasterEnabled`, `postProcessingEnabled` and `postProcessing` of the click on «Exportar» (the live object itself when none changed); the export effect of `StrataCanvas.tsx` uses it for PNG, PNG sequence and GIF, so a panel change during the wait no longer enters the file. Not the MP4: it records the live canvas |
| `superRiso/health.ts` | ~25 | (v3.27.4) `watchContext(canvas, current, onChange)`: the live engine's `webglcontextlost` / `webglcontextrestored` listeners, out of `applySuperRiso.ts` (size limit); tells `failure.ts` |
| `superRiso/preparing.ts` | ~35 | (v3.26.116) «Preparing the technique» store (no WebGL, static-importable): `handOf(settings)` (v3.28.1: Fotocopia's medium as the engine numbers it, 0 / 1 / 2; also used by `applySuperRiso` and `exportEngine`) and `techReady(eng, settings, ...modes)` is called by `applySuperRiso` on every live frame; while `Engine.ready()` is false the frame goes out WITHOUT Super Riso (never blocking) and `fx/SuperRisoPreparing.tsx` raises the canvas wait. Exports never take this path **v3.27.4:** `resetSuperRisoPreparing()` (a failure ends the wait). |
| `superRiso/shaderCache.ts` | ~65 | (v3.26.116; v3.27.5) Cache warmer: a Blob worker with an `OffscreenCanvas` WebGL2 context links the same sources (same VS, `bindAttribLocation(0, 'p')`) so that they reach Chrome's shader disk cache (§14 trap 11). v3.27.5: it links BEFORE enabling `KHR_parallel_shader_compile` (no completion query, so the browser does not resolve the link by itself, which kept the binary out of the disk cache), then polls `COMPLETION_STATUS_KHR` every 50 ms and asks `LINK_STATUS` once a program is complete — nobody blocks, so the page keeps its frames while a technique compiles; until v3.27.4 it waited with a blocking `LINK_STATUS`, which held the GPU process (no frames for ~10 s). Order and the `LINK_STATUS` are load-bearing. `shaderCacheWarmable()` false → `Engine.ready()` falls back to the blocking first use. v3.27.7: `warmShaderCache()` resolves when EVERY source of the list is done, also the ones another engine sent earlier and that are still compiling (a `Map` source → job): the engines issue their own programs when it resolves, and the export engine waits for the same job as the live view. **v3.28.1:** it warms one technique at a time (and, in Fotocopia, one medium): nothing changed here — the engine hands over only the sources of what is in use (`engine.ts`). Nothing is warmed ahead for a technique that is not in use (trap 11: issued by the page ahead of time they did not reach the disk cache) — **except v3.29.3:** `prewarmMarker.ts` hands it the marker's sources ahead of time, and through this worker they DO reach the disk cache (measured) |
| `superRiso/shadersStencil.ts` | ~100 | Stencil GLSL (v3.20.0), copied byte for byte from the lab's `shaders.stencil.js` by script: `FS_SCUT` (templates, MRT, up to 5 layers) and `FS_SPRAY` (support, cloud, layers with lift / overspray / load / drips, colour). Header lists the GPU traps (every uniform set; no derivatives nor `break` inside loops; int arrays via `uniform1iv`) |
| `superRiso/stencilEngine.ts` | ~80 | Stencil pass chain (lab `prepareStencil` + `renderStencil`): prep (paper → white) → blur ×2 (σ = cut·½·pxmm) → SCUT → blur ¼ (σ = liftMm·pxmm/4) → blur ¼ (×2) → SPRAY → SCAN (paper = support; `light`: no lift / wide blurs, SPRAY reads a black texture there). Reuses the Riso `prep`/`qtmp`/`comp`/`out` targets and PREP/BLUR/SCAN programs; its own targets (`b1`, `b2`, `sm`, `sq`, `sw`), programs and the spray texture (REPEAT + mipmaps) are created on the first Stencil render. `uAA` and `uTp` computed in JS. Uploads the CPU maps only when their object changes |
| `superRiso/stencilParams.ts` | ~45 | `SDEFAULTS`, `StencilEngineParams` and `stencilParams(s, frameW, resolution)` = `panel.resolutionParams` (as Riso and Fotocopia) + lab `sBase()` + `drop = lerp(.4, 3, dropSize)` + `supTex = lerp(0, 1.5, supTex)` |
| `superRiso/stencilCpu.ts` | ~225 | Stencil CPU, 1:1 from the lab: `sprayField` (2048² droplet arrival times, equalised; generated ONCE per session, ~150 ms), `boxBlur`, `vn2`, `stencilTones` (exact multilevel Otsu, 64 levels, over the «ink» of the frame at 256 px; v3.20.1: pixels of the scene's background colour left out, whole histogram if < 5 % remain) and `stencilMaps` (drips + splats and bridges at 3072 px, channel = layer slot; cloud at ¼ of 1024) |
| `superRiso/stencilScene.ts` | ~130 | The templates of a frame (lab `sLayers`, `sPaper`, `nearestSpray`, `opFor`) and the policy of its CPU work: thresholds computed at once the first time, refreshed only with the camera at rest (reused while it moves); maps in an idle callback from a copy of the frame (≤ every 300 ms), at rest — or while moving when there are none yet or their inputs changed —; while the camera moves drips, splats and bridges are off and the cloud keeps its last map; exports compute the maps for every exported frame. «Rest» = camera only (motion indices 0–6 and 9) still for 200 ms. `stencilMapsVersion()` goes into the frame key Rest = the user's camera (`SuperRisoInput.motion`); animations never block it (v3.20.15) |
| `superRiso/inks.ts` | ~100 | Ink lists (riso-colors, MIT; `DIORAME_RISO`, `CMYK_RISO`), colour maths (`oklab`, `dP`, `nearestFrom`) and the lab's `pickInks` (CPU k-means over a frame — no longer used live: the inks come from `sceneInks.ts`) |
| `superRiso/panel.ts` | ~80 | Engine defaults (v3.20.12: `fill: 1`, `single: .035` — unused since v3.20.13, kept as the lab keeps it), `PAPERS`, `STYLES`, `resolutionParams` (Resolution control → `pxmm`, `crisp`, scanner softness and noise; shared with Fotocopia), `fromPanel` (8 panel controls → engine parameters; v3.20.12: the lab v18 Imperfection curve) |
| `superRiso/perfOverlay.ts` | ~125 | Instrumentation, only with `?srdebug=1`: rolling timings (2400 samples) + DOM overlay (fps, ms p50/p95, Super Riso breakdown, level · mode · path) with the "Medir" button (≥44 px, touch), the status line and the result block (selectable textarea + "Copiar"). DOM, never inside the canvas **v3.29.4:** two more lines — level (and «efecto ≤ 12/s» in the light level), path, frames over 50 ms of the last 240; Fotocopia's maps: where they run, ms on the main thread and in the worker, refreshes per second. |
| `superRiso/runtimeConfig.ts` | ~115 | Runtime knobs (`cfg`), `DEBUG` (`?srdebug=1`), `DEFAULT_CFG` (production: automatic levels, lossless), facts about the last live frame and hooks to the engine. **Without `srdebug` every URL knob is ignored.** Knobs: `srpdb`, `srres`, `srmip`, `srbypass`, `srdarkpaper`, `srsim`, `sroff`, `srbitmap`, `srpipe=1\|2`, `srhold`, `srlossless=0`, `srpreview` / `srprevmask`, `srlevel=preview\|full` (forces the automatic level). Any of `srres`/`srpipe`/`srhold`/`srpreview`/`srprevmask` switches the automatic levels off |
| `superRiso/measure.ts` | ~175 | Automatic measurement (`srdebug` only; automatic levels off while it runs). Sequence (sim-upload in all but A): A bypass · B .75 pipe1 · C .75 pipe2 · D .75 best pipe + lossless · E .75 best pipe + preview · F 1.0 best pipe + preview · G .75 best pipe + hold · P per-pass profile. Plain-text report with device facts, CPU per stage, "unexplained" ms, frames per path and where the wait lands |
| `superRiso/passProfiler.ts` | ~85 | Per-pass GPU profiling (v3.17.73): `'sync'` (1×1 readPixels after every pass — ranks passes, inflates the total) or `'timer'` (one `EXT_disjoint_timer_query_webgl2` query per pass, desktop). Zero cost when off |
| `superRiso/shadersFast.ts` | ~65 | Shader variants built by EXACT text patches of the lab shaders (each must match once, or the module throws). Lossless — the full level since v3.17.74, verified identical on a frozen frame: `FS_SPREAD_LL` (skips inks with no density, coverage or local density: exactly 0). `FS_BLUR1` and `FS_SEP0_LL` retired in v3.20.13 with the old SEP0 (lab v21: SEP0 is one LUT read and no longer needs the blurred PREP). Preview (live only), bitmask: 1 SEP0 (no variant since v3.20.13; the bit does nothing) · 2 SPREAD 3×3 · 4 SCAN 3×3 · 8 SCREEN 2×2 subsamples · 16 LIGHT (v3.20.14, the slow tier in motion: `FS_SCREEN_LT` 1 subsample; Fotocopia 1 generation; Stencil no lift / wide). `FS_COPY` for `present()` |
| `superRiso/bridge.ts` | ~150 | The 2D ↔ WebGL bridge: `flatten` into an explicit target (`liveFlat` — also the pipelined hand-off — or `exportFlat`), `takeBitmap` (createImageBitmap with one frame of latency; `srbitmap` only), `drawBack`/`drawFrom` (one `copy` draw; via `transferToImageBitmap` on an `OffscreenCanvas`; `imageSmoothingQuality 'high'` when the simulation is larger than the canvas — Fotocopia at screen px, v3.26.105), the held result (hold, refine; 2D copy: the GL buffer does not survive the frame), and the OffscreenCanvas+WebGL2 probe |
| `superRiso/frame.ts` | ~145 | `SuperRisoInput` (what `renderFrame` hands over: settings, theme, shapes, hidden layers, `isLive`, `exportFrame`, and in phase 3 `motion` + `scene`), `Mode` / `fullMode` / `liveMode` (level → res, preview, pipe, hold), `prepare` (engine parameters via `panel.fromPanel`, srcPaper from `drawBackground.backgroundBaseColor` — white in dark mode —, inks, and the key that invalidates pending results — `hk`, the same without the CPU maps version, for held ones (v3.20.14); Fotocopia: `xeroxParams` at the screen's device px (`xeroxScale`, v3.26.105: canvas / renderScale × DPR, cap 4096 / 2048 on tablets; exports — `isLive` false — a fixed DPR 2 since v3.26.106; on desktop the live view never below ×1.5, v3.26.107; the factor is in the key), `xeroxMarkers`, `JSON` of the settings + maps version in the key), `engineParams` (called right after the flatten: Fotocopia adds markers, keys and the CPU maps read from `liveFlat` / `exportFlat`; Stencil adds its layers, maps and source paper via `stencilScene.stencilFrame`), `pathLabel` (srdebug header), `seedTickFor` (reprint: live pure tick of `reprintFps`, 0 = fixed; GIF / PNG-sequence `floor(i · reprintFps / fpsExport)`; PNG HQ the live tick) |
| `superRiso/quality.ts` | ~90 | Automatic quality level per canvas size: 5 warm-up + 30 measured frames at full level; cost = engine GPU timer + upload/submit CPU where the timer exists (desktop), else the wait from upload to a 1×1 readback (Safari/iPad); median > 12 ms → preview («modo ligero» in motion). Re-measured only when the size changes. `stillFor(motion, scene)`: ms without user changes (refine); `animKey` + `ANIM_MS`: animations re-refine at ≤ 8/s (v3.20.15) |
| `superRiso/deviceLevel.ts` | ~20 | `isSuperRisoPreviewDevice()` / `subscribeSuperRisoPreviewDevice()` (for `useSyncExternalStore`): true once the device was measured as preview. No WebGL: safe to import statically from the UI (L2 notice) |
| `superRiso/sceneInks.ts` | ~100 | Inks from the scene's shape fill colours (no frame k-means; an imported picture adds the colours it carries, v3.30.0): `own` = colours weighted by bbox area, merged closest-pair (the heavier survives) down to `maxInks` — v3.20.12: for Riso's own inks, near-twins by the lab v18 rule are merged first (`tooClose`, the heavier survives; Fotocopia's and Stencil's pools call without it); `dpal` = nearest Diorame riso ink per group; `cmyk` fixed. Colours within OKLab .06 of srcPaper are paper; in dark mode the background enters as the heaviest ink. Hidden layers skipped by `zIndex` (= layer · −150). Cached by identity of shapes / hidden layers + settings |
| `superRiso/exportEngine.ts` | ~95 | Exports (PNG HQ, GIF, PNG-sequence): their own engine instance, always synchronous and at the full level, on their own flatten canvas. **v3.28.3: a NEW engine (its own WebGL context) per export**, created at the export's first frame and destroyed after its last; the engine kept for the session never renders — it only issues the programs and answers `exportReady()` (§14, «The persistent export engine drifts»; `tests/superRisoExportEngine.test.ts`). **v3.26.116: ONE export engine kept for the session** — created and its programs issued in the background by `prewarmExport(tech)` once the live view has the technique ready (issued at the same time as the live view's they were not done any earlier: the GPU process ran about two heavy batches at once), trimmed between exports (`Engine.trim`: frame-size targets freed, programs and fixed textures kept), dropped on context loss or an exception. An export that starts before its programs are done waits for them (blocking first use): never without the effect. Up to v3.26.115 a context per export, destroyed at its last frame, whose compile hit the cache the live view's blocking first use had filled **v3.27.4:** `renderExportFrame` never throws: a pending failure, missing textures, a lost export context or an exception are reported with `inExport` (the caller then does not write the file) and the kept engine is dropped. **v3.27.4 (C):** `exportReady(tech, assets)` — never waits: issues the export programs the first time and answers whether a frame could render now (`Engine.ready`); asked by `exportWait.ts` through `applySuperRiso.superRisoExportReady` (false while the live view is still preparing, so the two compiles do not compete). **v3.28.1:** `prewarmExport(settings, assets)` and `exportReady(settings, assets)` take the settings, not the technique: once per technique and, in Fotocopia, per medium (`handOf`). **v3.29.3:** `prewarmExport` also calls `prewarmMarker(settings, gl)` (Fotocopia's marker warmed ahead, once per page). |
| `superRiso/prewarmMarker.ts` | ~50 | (v3.29.3) Fotocopia's marker compiled ahead: hands the marker's sources (`FS_XCOLOR_M`, ~5.5 s cold on D3D, plus the other six of the medium and prep / blur / scan) to `warmShaderCache` before the user picks Fotocopia, so `Engine.ready()` finds them sent and links from the GPU process's memory. Once per page, from `prewarmExport` (technique ready in the live view; skipped if it is already Fotocopia-marker) or `prewarmMarkerAtIdle()` (`hooks/useMarkerPrewarm.ts`, throwaway WebGL2 context to ask for the extension). Desktop only (`maxTouchPoints === 0` and not iPad/iPhone/Android) and only with `KHR_parallel_shader_compile` (without it the worker's `LINK_STATUS` holds the page's frames). Same sources: no pixel changes |
| `superRiso/textures.ts` | ~15 | The engine's textures (`public/textures/superRiso`: green noise, ink exemplars, ink LUT), loaded once with the lazy chunk (`loadAssets`; extracted from `applySuperRiso.ts` in v3.20.14) |

#### `svgGeometry.ts` / `svgText.ts` — invariantes (no simplificar)

Cada uno vino de un fallo medido con `tools/svg-diff`. Leer antes de "optimizar"; tras cualquier cambio, pasar la tabla y cargar un `.dior` real (la auditoría del brush corre sola).

- **Disco de remate con radio `r + 0.01`.** Un borde de cinta exactamente tangente a su disco hace que paper.js descarte el remate entero; sin el +0,01 la auditoría marca 22 trazos rotos (peor 10 487 px) en la escena de ejemplo.
- **`nesting()` con un punto por contorno, NO `interiorPoint`.** El `interiorPoint` de un disco puede ser su centro y caer en el agujero de la goma: el atajo creía la pieza "entera dentro" y borraba discos completos (≈200 000 px en la tabla).
- **Sin unión acumulada de la tinta de la capa.** drawInside se interseca solo con las piezas cuyo contorno cruza el suyo; la unión acumulada costaba >100 s en la escena de ejemplo (hoy ~1,5 s).
- **Aplanado a polígono solo en formas que se cruzan a sí mismas** (`getCrossings`). paper.js pierde área con curvas muy autocruzadas (goma frotada: −41 %); aplanar todo haría perder las curvas editables a todas las formas.
- **Brush uniform = cintas poligonales + pocos discos, nunca unir cientos de discos.** Resolver el compuesto de discos solapados perdía remates; unirlos de a pares tardaba 1–2 s por trazo.
- **Migas < 4 u² se descartan SOLO de piezas que una goma o un recorte de drawInside cortaron** (`cut`). Invisibles en pantalla, pero cada una es un fragmento basura al Dividir en Illustrator. Aplicarlo a todas las piezas (v3.17.48) borraba contenido legítimo: un toque de grosor 1 (`BRUSH_THICKNESS_MIN`) o el punto de una «i» pequeña (caso T8c, 132 px a ×4; v3.17.51).
- **Una resta vacía solo vale si la goma cubre la pieza** (`eraseFrom`, v3.17.59). paper.js puede devolver vacío sin lanzar error cuando la goma solo cruza la pieza: la E de T23 desaparecía entera (1 629 px) sin contarse. Medido: 2 de ~490 restas aleatorias de glifos, 0 de ~8 200 de trazos; la comprobación cubre ambos porque la causa es paper.js. Vacío + algún vértice fuera de la goma = fallo → un reintento con ambos girados 0,05° (desplazar NO sirve: el fallo sigue a la geometría, no a la posición) → si sigue vacío, la pieza lleva máscara y se cuenta en el toast. NO validar por identidad de áreas: paper.js cuenta doble los contornos solapados de un glifo (E de Cinzel: 2 025 u² frente a 1 913 rasterizados) y daría falsas alarmas.
- **paper.js por `import()` dinámico.** Chunk propio fuera del bundle principal (solo lo paga quien exporta SVG) y dentro del precache del SW → el export funciona sin conexión. Si se importa estático, entra en el bundle de arranque.
- **(En `svgExport.ts`) ceder con `MessageChannel`, NO `setTimeout`.** En una pestaña oculta `setTimeout` tarda ≥1 s por tick: el export se arrastraba minutos si el usuario cambiaba de pestaña.
- **Texto (`svgText.ts`): cada palabra se comprueba contra Canvas al exportar.** Si el contorno no coincide o falta el glifo, la palabra sale como `<text>` y se cuenta en el aviso. Es la regla general que sustituye a listas de glifos «malos»: en Inknut, `ª` y `º` caen por aquí (fontkit no los compone como el navegador). Quitar la comprobación reintroduce contornos erróneos: con la matriz traspuesta del `%` y la comprobación desactivada, la auditoría marca `% ª º` como MALOS.
- **Glifos compuestos con la matriz de la especificación** (`transform(scaleX, scale01, scale10, scaleY, dx, dy)`): fontkit la aplica traspuesta y el `%` de Inknut sale con la barra girada al revés.
- **Dos lienzos en el motor de texto: `ctx` para medir y `checkCtx` para comprobar.** Redimensionar un canvas reinicia su estado (fuente, letterSpacing): con uno solo, las palabras medidas tras una comprobación salían desplazadas (T11, T14).
- **Texto intacto conserva sus curvas; tocado por goma o drawInside se parte en un trozo sólido por glifo.** Muchas fuentes dibujan B y D con contornos solapados que paper.js resuelve mal (contraformas rellenas, T14), y una booleana contra el bloque entero de texto arrastró la contraforma de una D lejana (T15). Unirlos en un solo trazado reintroduce ambos fallos.
- **Palabra a palabra, como Chrome:** sin kerning a través de los espacios y sin ligaduras con letterSpacing ≠ 0; la posición de cada palabra sale de `measureText` de Canvas. Con otro criterio los anchos divergen (3,7 px en una línea de Inter).
- **Guion blando (U+00AD) fuera antes de componer:** Canvas no lo pinta.

### Reducer modules (`src/state/`)

The logic of the reducer, by subject (refactor phase 3, v3.26.15–3.26.38). The `switch` of `appReducer` lives in `appReducer.ts` (since v3.26.38; `StrataContext.tsx` re-exports it) and each `case` is one line that delegates to a function here (the pattern `MERGE_LAYER_DOWN` → `utils/mergeLayers.ts` already used). A function that reads `action.payload` takes the narrowed action (`Extract<Action, { type: '…' }>`). No React; covered by `tests/` through `appReducer`.

| File | Lines | Purpose |
|---|---|---|
| `images.ts` | ~90 | (v3.30.0) Imported pictures: `addImage` (`ADD_IMAGE`: active layer if empty, else a new top layer, one step), `replaceImage` (`REPLACE_IMAGE`: background removal, one step), `canAddImage`, `referencedImages` (what the `.dior` / autosave write; memoised by identity), `readImages` (`LOAD_PROJECT`'s reader) |
| `history.ts` | ~160 | The undo history: `pushHistory` (cap of `MAX_HISTORY_STEPS`), `createSnapshot` (pass the POST-change state; materialises the active layer's brush pair), `patchCurrentSnapshot` (last-writer-wins for pure selections), and `undo` / `redo` (`UNDO`, `REDO`). Every action that pushes a step or stamps the current snapshot imports the three helpers from here v3.29.0: UNDO / REDO crossing a step with `formatChange` (only `COMMIT_FORMAT_EDIT` makes one) set `format` to its `before` / `after`. |
| `loadProject.ts` | ~225 | `loadProject` (`LOAD_PROJECT`): the reader of a `.dior`, the autosave and the example scene — merges and sanitises field by field, migrates what older files call differently (`lineMode` / `lineThickness`, `tool` by generation of the file, `grungeOverlay`, «Untitled Project»), fills the gaps with the defaults (never with the project that was open) and resets history, layer, view and `isDirty`. Since v3.26.20 it leaves out what cannot be drawn: `readableShapes(raw)` (exported; also the count of the «N shapes» toast in `useSaveLoad`), damaged spines / eraser polygons, layer positions that do not exist, render modes that are not `'flat'` / `'grad'`. Its writer is `utils/diorPayload.ts`. Rules in §8 Since v3.26.22 it reads `layerBrushSettings` (sanitised) and opens layer 0 with its own pair — its strokes', else the saved one — taken as it is, also outside the slider's range; only the file's loose tool value is clamped |
| `brush.ts` | ~155 | Thickness and mode of a layer's brush: `setBrushThickness` (`SET_BRUSH_THICKNESS`), `setBrushThicknessPreview` (the drag: re-styles live, keeps the pre-drag shapes), `commitBrushThickness` (one undo step if strokes were re-styled, else a stamp on the current snapshot) and `setBrushMode`. Re-styling regenerates the outline of every regenerable stroke of the layer from its spine (`generateStrokeForMode`). Where «Mixto» (D3, D4) will land Since v3.26.22: one `restyle(stroke, mode, thickness)` for the three actions (an Ink stroke redrawn with its own seed and mirror flag; one without a seed gets it here); `setBrushMode` keeps each stroke's own thickness; a drag that comes back to where it started restores the shapes of before and pushes no step. Since v3.26.25: `scaleLayerThicknessPreview` (`SCALE_LAYER_THICKNESS_PREVIEW`: multiplies each stroke's thickness at the start of the gesture by a bounded k, and the layer's pair by the same k; closed by `commitBrushThickness`, which also clears `brushScaleGesture`) and `setBrushScaleProportional` (the lock: a UI preference, no history, never dirty) |
| `layerTransform.ts` | ~165 | `moveLayer` (`MOVE_LAYER`), `transformLayer` (`TRANSFORM_LAYER`: rotation, uniform and per-axis scale, translation; text through `bakeTextTransform`) and `flipLayer` (`FLIP_LAYER`; text through `flipTextProps`). Each bakes the transform into the layer's shapes (`points` and `originalPoints`) and pushes one undo step; an empty layer gets none. `brushThickness` is not scaled today (D3 changes that in phase 4). `tools/text-check` runs these through `appReducer` Since v3.26.22: `transformLayer` multiplies `brushThickness` by the scale (geometric mean for a per-axis stretch), updates the layer's pair and, on the active layer, the slider; `moveLayer` and `flipLayer` carry the eraser polygon too; the three stamp the seed of a seedless Ink stroke before moving its coordinates, and `flipLayer` toggles `inkMirrored` |
| `layerNav.ts` | ~325 | The layer stack (phase 3B, v3.26.26): `nextLayer` / `prevLayer` / `setCurrentLayer` (`NEXT_LAYER`, `PREV_LAYER`, `SET_CURRENT_LAYER`: the camera goes to the layer, the slider takes its pair through `resolveLayerBrush`; `NEXT_LAYER` on the last layer creates one), `addLayer` (`ADD_LAYER`: above the active one, shifting shapes and every per-layer record, with the active layer's pair), `deleteCurrentLayer` (`DELETE_CURRENT_LAYER`), and the layer panel's switches `setLayerSelected`, `toggleLayerVisibility`, `toggle3dLock`. Creating and deleting push one undo step; navigating does not, and does not dirty |
| `layerReorder.ts` | ~285 | The order of the layers (phase 3B, v3.26.27): `reorderLayers` (`REORDER_LAYERS`: swaps two), `moveLayerTo` (`MOVE_LAYER_TO`: one layer to a position, the ones in between shift by one; the focus layer follows its layer) and `duplicateLayer` (`DUPLICATE_LAYER`: a copy right above, shapes with new ids and `t` = now, its records copied). The shapes and every per-layer record move together; the active layer follows its content. One undo step each |
| `palette.ts` | ~215 | The palette of the document (phase 3B, v3.26.28): `setPaletteMode` (`SET_PALETTE_MODE`, flat / gradient for the active layer or all of them), the gradient drag `setPaletteGradientAngle` / `setPaletteGradientIntensity` (live, outside the history, flag `gradParamsPendingCommit`) closed by `commitPaletteGradient` (one step on release), `setPaletteGradientType` (always a stamp on the current snapshot: it arrives right behind the mode), `setActivePalette` (`SET_ACTIVE_PALETTE`: remaps the shapes by index into the other ink set), `togglePaletteApplyToAll` and `setColorIndex`. Hybrid contract: with shapes to repaint one undo step, without them a stamp (`patchCurrentSnapshot`) |
| `fx.ts` | ~95 | The FX panel (phase 3B, v3.26.29): `setFxIntensity` (`SET_FX_INTENSITY`), `setParticleType`, `toggleFx` (`TOGGLE_FX`: Riso and Super Riso are independent since v3.28.7; switching any effect clears the master snapshot), `toggleFxMaster` (off keeps the look in `postProcessingSnapshot`, on restores it), `setSuperRiso` (`SET_SUPER_RISO`, partial and sanitised through `patchSuperRiso`) and `setSuperRisoStyle` (`APPLY_SUPER_RISO_STYLE`, through `applySuperRisoStyle` of `constants/superRiso.ts`). No undo step; all dirty the project |
| `animation.ts` | ~120 | Animation mode (phase 3B, v3.26.30): `toggleAnimationMode` (leaving restores the layer that was active on entering, if it still exists), playback, framerate, export loops, GIF scale, onion skin, flat Z, `toggleAnimationPlaybackMode` (loop / ping-pong, direction reset), `advanceAnimationFrame` (the playback tick: forward with wrap, or ping-pong without replaying the ends) and `stepAnimationFrame` (the pill buttons: circular over the real frames, `getAnimationFrames`, never creating layers; the camera and the slider follow the layer). No undo step, never dirty |
| `textSession.ts` | ~75 | The text being typed before it becomes a shape (phase 3B, v3.26.31): `startTextSession`, `updateTextSession`, `cancelTextSession` (no trace in the history) and `commitTextSession` (`COMMIT_TEXT_SESSION`: adds the text shape on the active layer with the chosen colour, font and alignment, one undo step, dirty; an empty text just closes the session) |
| `shapes.ts` | ~85 | Adding to the drawing (phase 3B, v3.26.32): `addShape` (`ADD_SHAPE`) and `addShapes` (`ADD_SHAPES`, several in one step); `addQuickShape` (`ADD_QUICKSHAPE {hand, shape}`, v3.26.110): TWO undo steps in one dispatch, the stroke as drawn then the shape, one `t` for both, one sound, dirty once. Each stamps the creation time `t` (the timelapse clock) and, on an Ink stroke, its seed (`withInkSeed`), pushes one undo step whose snapshot materialises the active layer brush pair (copied into the state too, so a later stamp does not drop it), and dirties Since v3.26.117 `perfectQuickShapeShapes` (`PERFECT_QUICKSHAPE`): the shapes just committed by `ADD_QUICKSHAPE` take the points / `originalPoints` of their perfect form, keeping id, colour, `t` and Ink seed; one more undo step (undo → the free shape → the hand); no id found → no step |
| `cinema.ts` | ~75 | The camera and the CINEMA view (phase 3B, v3.26.33): `setMode` (`SET_MODE`, DRAW / CINEMA), `updateCamera`, the preset and its speed, focal length, zoom offset, layer spacing, handheld and its intensity, point of interest. The saved view settings dirty the project (the setters only when the value changes); `initCinemaView` (`INIT_CINEMA_VIEW`) applies the app defaults to a new project only and never dirties |
| `drawView.ts` | ~85 | The DRAW view (phase 3B, v3.26.34): `setDrawingZoom` (zoom and pan), `resetDrawingView` («Centrar vista»: fits the Formato frame as seen from the active layer, `frameInView` — in the flat view through `flatViewCamera`, v3.26.73; without a frame, zoom 1 at the origin), `setFormat` (saved, dirties), `setViewportSize`, `completeFitToView` and `toggleGrid` (a preference in `localStorage`, not in the project) v3.29.0: `commitFormatEdit` (`COMMIT_FORMAT_EDIT`: one undo step with `formatChange`, nothing if the frame did not change). v3.29.17: `resetDrawingView` does nothing in a 3D preset with a frame (`viewportSize` is the gate). v3.29.22: `setFlatFrameView` (`SET_FLAT_FRAME_VIEW`), `leaveFlatFrame` (called by `setMode` / `setCinematicType`: DRAW gets its view back, Plana's camera kept in `flatCamera`); in Plana with a frame «Centrar vista» puts the camera back on the frame (`flatGateCamera`). |
| `tool.ts` | ~100 | (v3.27.9: `clearDrawModes`, `CLEAR_DRAW_MODES`) The drawing tool and its switches (phase 3B, v3.26.35): `setTool` (`SET_TOOL`; Move arrives with the layer selected and the drawing switches off, the eraser turns off behind / inside, the brush turns off organic mode), `setDrawingActive`, `toggleSymmetry`, `toggleDrawBehind` / `toggleDrawInside` (exclusive; ignored with the eraser), `toggleOrganicMode` / `toggleBlobSmoothing` (exclusive), `toggleQuickShape` (v3.26.110: «Formas al mantener», written to `localStorage` like the grid), `toggleQuickShapePerfect` (v3.26.111: «Forma perfecta», same kind). No undo step, never dirty |
| `ui.ts` | ~40 | The app around the drawing (phase 3B, v3.26.36): `toggleWelcomeModal`, `dismissOnboarding`, `setSoundsEnabled` (`SET_SOUNDS_ENABLED`: switches `soundManager` and persists the preference), `toggleUi`, `toggleDarkMode` (saved with the project: dirties), `requestExport` / `finishExport` (the request the canvas answers). No undo step |
| `project.ts` | ~75 | The project as a document (phase 3B, v3.26.37): `markClean`, `projectSaved` (`PROJECT_SAVED`: new `projectMeta`, clean), `setProjectName`, `duplicateProject` (new identity, the old one kept as its origin; dirty) and `clearCanvas` (`CLEAR_CANVAS`: a new drawing — new identity, empty history, every view, FX and palette setting back to `initialState`, clean). Opening a file is `loadProject.ts` |
| `appReducer.ts` | ~120 | `appReducer` (phase 3B, v3.26.38): the `switch` over every action, each `case` one line that delegates to the function of its subject in this folder (`MERGE_LAYER_DOWN` → `utils/mergeLayers.ts`). Out of `StrataContext.tsx`, which re-exports it. Pure: no React. `canvas/diorRender.ts` (the Lab contract) imports it from here, so `dior-render.js` carries no React; `tools/` and `tests/` run it outside the app. The sounds stay inside the action functions (decision D8: `soundManager` is in its graph) |

### Type System (`src/types/`)

| File | Lines | Purpose |
|---|---|---|
| `strataTypes.ts` | ~355 | All TypeScript interfaces and types: `Point`, `Shape` (optional `group`: isolated group chain of a merged layer, outermost first, v3.24.0; text: optional `textMatrix` since v3.17.56, `rotation` then only a hint for older app versions), `TextMatrix`, `AppState`, `AppMode`, `ExportBackground` (DRAW PNG background: `'paper' | 'solid' | 'transparent'`, v3.17.66), `ToolType`, `HistorySnapshot`, post-processing types, plus the canvas-input types extracted from `StrataCanvas.tsx` in v3.16.5 (`GestureState`, `CanvasPointerInput`). Re-exported from `StrataContext.tsx` for backwards compatibility. Every `GestureState` field is required since v3.17.11 — see the note on the type itself. |
| `strataActions.ts` | ~125 | `Action`: the union of the reducer's 89 actions with their payloads, plus `LegacyShape` / `LegacyProjectPayload` (what `LOAD_PROJECT` reads from files that predate the `brush*` renames). Out of `StrataContext.tsx` in v3.26.13 (refactor phase 2c). Types only: nothing here exists at runtime. A new action also needs its entry in `tests/helpers/actions.ts` (the smoke test fails without it) |
| `gifenc.d.ts` | ~70 | Ambient module declaration for `gifenc` (no shipped typings, no `@types` on npm). Deliberately partial: declares only `GIFEncoder` / `quantize` / `applyPalette` and the three encoder methods `gifHandler.ts` calls, with signatures read off the package source. Return types are `Uint8Array<ArrayBuffer>` (not the bare `Uint8Array`, which means `ArrayBufferLike` and is not a valid `BlobPart` since TS 5.7). Required by `noImplicitAny`, enabled in v3.17.13. |
| `fontkit.d.ts` | ~40 | Ambient module declaration for `fontkit` (no shipped typings; `@types/fontkit` tracks v1). Declared from the pinned 2.0.4 source, ONLY what `svgText.ts` uses — including the internal `_decode()` needed to re-compose composite glyphs (hence the exact pin) |

### Utilities (`src/utils/`)

| File | Lines | Purpose |
|---|---|---|
| `colorUtils.ts` | ~35 | `hexToHSL`, `hslToHex`, `getVibrantVariant`, `hexToRgba` |
| `canvasUtils.ts` | ~80 | `createNoise` (optional `cell` = physical px per noise pixel, nearest-neighbour upscale; the grain canvas passes `renderScale`, so HQ grain keeps its on-screen size, v3.20.4; optional `random`, default `Math.random`), `drawSmoothLine`, `drawStraightLine`. **v3.28.5:** `createInkTexture(cell)` (the 256² ink pattern, seed `INK_TEXTURE_SEED` = 1, the Lab's; **v3.29.6:** organic periodic value noise in two octaves evaluated at every physical px of the 256·cell tile — no longer binary pixel noise upscaled nearest, the «checkerboard» — cached for the last `cell`) and `createGrainNoise(w, h, cell)` (seed `GRAIN_NOISE_SEED`): the only two callers of `createNoise` in the render, the same live and in every export. `consumeNoiseRandoms` (v3.25.18) is gone: with seeds of their own, nothing has to keep `Math.random`'s position |
| `strokeGenerators.ts` | ~320 | `generateTaperedStroke`, `generateUniformStroke`, `generateInkStroke` (curved densify via `_crCentripetal` since v3.26.4 → protected `_inkSmoothPass` → wobble → outline; §4), `generateStrokeForMode` Since v3.26.22: `inkSeedFor(points)` (the seed a stroke gets when it carries none) and two optional arguments of `generateInkStroke` / `generateStrokeForMode`, `inkSeed` and `mirrored`. Without them the output is the same as before, to the bit (goldens untouched) |
| `quickShape.ts` | ~395 | (v3.26.110) QuickShape recognizer, pure: `recognizeQuickShape(points, {pxPerWorld, closedOnly})` → line / rectangle / ellipse or `null` (resample; closed or open — an overshoot past the start is cut —; line: arc ≤ 1.1 × chord and deviation ≤ 6 % / RMS 3 %; closed: one loop (loop area ≥ 0.8 × hull), hull / min-area-rect fill ≥ 0.88 + side distance + a real corner at each of the four → rectangle, fill 0.70–0.86 + radial residual → ellipse with PCA axes; since v3.26.113, with `closedOnly` (Blob) a stroke whose ends stay apart is closed by the chord end → start: a rectangle only if that chord is a believable fourth side (`closesAsFourthSide`: parallel to the opposite side, about as long, square to the two next to it), an ellipse only if the chord is a small part of the closed outline); straightening and square / circle by tolerance. `quickShapeOutline` (the clean geometry, densified, seam and overlap), `adjustQuickShape` (adjust while held: line end follows, closed shapes turn and scale about the centre; no magnet since v3.26.112) and `perfectQuickShape` (v3.26.111: square / circle with the mean side / radius, line on a multiple of 15° keeping start and length; never stored). Tests: `tests/quickShape.test.ts` |
| `textLayout.ts` | ~60 | `layoutText(shape, fontSize)` + `TEXT_FONTS`: font stack, weight, letter spacing, line breaks and per-line `middle`-baseline positions. **Single source** for the Canvas text renderer and the SVG export (v3.17.50) — change text layout here, never in only one of them. Bangers is weight 400 (v3.17.49) |
| `textMetrics.ts` | ~55 | `measureTextBlock(shape)`: measures a text shape with Canvas over the SAME `layoutText` the renderer paints with → `block` (widest advance × total height) and `ink` (union of every line's `actualBoundingBox*`, no leading or side bearings), anchor-local, before the text's matrix. `boxCorners(box, anchor, matrix)`. Shared measuring context. Needs the fonts loaded, like painting. Used by the Move gizmo (`transformUtils.ts`) CINEMA picking (`pickLayerAtPoint.ts`) and the SVG frame (`svgText.ts` `textCorners`) |
| `textTransform.ts` | ~65 | A text's geometry beyond its layout: `textMatrix(shape)` (2×2, canvas order, local frame → world around the anchor; falls back to `R(rotation)` for every text without one — all files before v3.17.56 — so they render byte-identical). **Single reader**: render, gizmo, picking and SVG export never read `rotation`. `bakeTextTransform` (TRANSFORM_LAYER + live preview: a uniform transform of a matrix-less text keeps the legacy fontSize × scale / rotation + delta bake; a stretch composes S·R·M — a stretch of rotated text is a shear, which only a full 2×2 holds), `flipTextProps` (true reflection F·M, alignment untouched; old flipped texts are just data and open unchanged). Writes `rotation = atan2(b, a)` next to the matrix as a hint for a cached older app, never read |
| `animationFrames.ts` | ~80 | `getAnimationFrames`, `isLayerEmpty`, `getOnionGhostZs` — animation frame logic shared by the render pipeline, playback, onion skin, and exports |
| `tourFirstRun.ts` | ~45 | v3.25.0: `claimTourFirstRun(hasAutosave)` (flag `diorame-tour-seen`, marked on open; previous-visit signs read once at module load), `setTourOpen` / `useTourOpen` (open state outside the reducer, so `OnboardingOverlayConnected` waits for the tour) |
| `exportMilestone.ts` | ~30 | (v3.28.8) `countExport(storage?)`: +1 to `diorame_export_count` in `localStorage` per export that ended well, and returns 5 or 25 only when the count reaches them (`KOFI_MILESTONES`); blocked or throwing storage → never a milestone. Device preference: not in the `.dior`, the autosave or `isDirty` |
| `remapViewLayers.ts` | ~55 | v3.24.1: `remapLayerIndices` (UNDO/REDO: hidden/pinned layers follow their content by shape id), `remapFocusLayer`, `shiftFocusLayer` (ADD/DUPLICATE/DELETE shift the pinned DoF layer like they shift hidden/locked) |
| `layerInk.ts` | ~30 | (v3.27.9) `layerHasInk(state, layerIndex, scan?)`: «the layer has visible ink», the availability of Draw Inside / Behind. No non-eraser shape → false; no eraser → true (free); else `layerHasVisibleInk` (reduced alpha scan, `canvas/transformUtils.ts`) cached per layer by the identity of its shapes. `clearLayerInkCache` for tests |
| `mergeLayers.ts` | ~135 | `MERGE_LAYER_DOWN` as a pure function (v3.24.0, §6): `mergeLayerDown(state, pushStep)`, `canMergeDown` (guards shared by button, shortcut and reducer), `mergeChangesGradient` (toast condition). `planeScale` from A's camera (`viewZ`, v3.25.28; §6 «Plane change on merge») Since v3.26.22 a seedless Ink stroke gets its seed before the change of plane |
| `cinematic.ts` | ~10 | `flToMm`, `mmToFl` — focal-length conversion helpers (FL raw ↔ mm); extracted from legacy ControlsCinematic |
| `keyboardShortcuts.ts` | ~105 | `ShortcutItem`/`ShortcutGroup` types, `formatShortcut`, `localizeShortcut` (v3.26.114: «Shift» / «Space» as the app's language prints them), `isMac`, `hasFinePointer`, `historyShortcut` (v3.27.3: Ctrl/Cmd+Z / +Shift+Z / +Y) — shared keyboard shortcut formatting and platform detection. Also `shouldIgnoreGlobalKey`: the focus / text-session / animation guards for global KEYDOWNs, shared by `useKeyboardShortcuts` and the Space pan in `StrataCanvas` so the two window listeners cannot drift apart. Never applied to a keyup — releasing state is unconditional |
| `browserCapabilities.ts` | ~55 | `supportsCanvasFilter()` — cached functional detection for `ctx.filter` support (Safari/WebKit silently ignores filter). Consumed by `postProcessing.ts` to route Glow/DoF to `blurCompat` |
| `panelLayout.ts` | ~25 | `rightPanelInsets(bottomBarHeight, isStandalone)` → `{ top, bottom }` CSS for a wrapper that spans the free band on the right edge (below the TopBar pills, above the bottom bar, safe-area included); `CAMERA_BAR_HEIGHT` (40 wide · 88 compact). The panel is centred in the band and never taller than it (`maxHeight: 100%`, inner scroll). First user: `FXPanel` (v3.20.3); the DRAW inspector will reuse it |
| `canvasWait.ts` | ~60 | (v3.26.116) The store of canvas waits (`useSyncExternalStore` pattern, no React): `startCanvasWait({ title, hint, actions, failed })` → `{ update, end({ atOnce }) }`, `getCanvasWait()` = the most recent, `subscribeCanvasWait`, `lastEndedCanvasWait`. Texts are i18n keys (the host translates). Shown by `viewport/CanvasWaitHost.tsx` |
| `galleryRecents.ts` | ~160 | (v3.27.0) Gallery «Recientes»: up to 24 entries in IndexedDB (`diorame-gallery` / `kv`, key `recents`), mutations in series; `recordRecent` (dedupe by `isSameEntry`, else `projectId`, else name; a missing thumbnail is queued and rendered by `renderPendingRecentThumbs` — recents on screen, tab hidden, or `QUIET_MS` = 5 s without input, v3.27.4), `removeRecent`, `listRecents`, `subscribeRecents`, `sameFile`; `recentIdsFor` / `renameRecents` (a rename or a discard keeps the recents of that file right) |
| `galleryFolder.ts` | ~175 | (v3.27.0) Gallery «Carpeta»: `showDirectoryPicker` (readwrite) and its handle in IndexedDB (`kv`, key `folder`), `folderPermission`, the walk (skips `_descartados` / `_discarded`), the read-only `webkitdirectory` fallback, `renameEntry` (never overwrites) and `discardEntry` (never deletes), ported from the local viewer v3; `entryInFolder` (a recent's handle as an entry of the folder, via `resolve`: what renaming it from Recientes needs) |
| `galleryThumbs.ts` | ~185 | (v3.27.0) Gallery thumbnails: IndexedDB cache (`diorame-gallery-thumbs`, `{ blob, used }`, `pruneThumbCacheWhenIdle`), the worker queue (3 in flight; urgent = on screen, before every preload), the main-thread `renderDior` of a `.dior` without a thumbnail (one at a time, idle time), a session memo |
| `diorLoadCore.ts` | ~55 | (v3.27.4) Reading a `.dior` off the main thread, pure: `diorLoadMessages(text)` (generator: `invalid`, or `head` without shapes + `total` / `readable` → `shapes` pieces of `CHUNK_POINTS` = 8 000 points, a shape never cut → `done`) and `createDiorAssembler()` (puts them back: `{ kind: 'ok', json, total, readable }`). Runs in the worker, in the tests and as the no-worker fallback |
| `diorLoader.ts` | ~110 | (v3.27.4) The ONE load in flight: `startDiorLoad(file)` → `{ result, done({ atOnce }) }`. One worker per load, a piece asked for when the one before has landed; a new load aborts the previous (`aborted`) and inherits its canvas wait («Abriendo el dibujo…») and its `isDiorLoadSlow()` / `subscribeDiorLoadSlow` flag (true from `SLOW_MS` = 1 s: the welcome steps aside); worker missing or failing → the core on the main thread. `setDiorLoadSpawn` for tests |
| `imageAdjust.ts` | ~10 | (v3.30.2) `openImageAdjust(shapeId)`: a window event the panel's host listens for (toast, layers panel) |
| `imageAssets.ts` | ~55 | (v3.30.0) Decode cache of imported pictures by id: `decodedImage` (starts it), `readyImage`, `decodeImages` (await all: dior-render, paletteOf), `pruneDecodedImages`; fires `diorame:image-decoded` |
| `imagePixels.ts` | ~210 | (v3.30.0) Pure, Node-testable: `measureInks` (a picture's ≤ 6 colours with their share), `isOpaque`, `removeBackground` (defaults). v3.30.2: `findBackground` (edge colour + automatic tolerance), `cutBackground` (flood fill + alpha ramp + un-mix; options: tolerance, enclosed gaps, specks under N px), `visibleBox`, `cropCorners` (world corners of a part of the source: affine, also outside the current part) |
| `imageImport.ts` | ~130 | (v3.30.0) Loaded on demand (keeps the pixel code out of the main chunk): `readPictureFile` (decode, down to 2048 px, PNG data URL, inks, opaque). v3.30.2: the background panel's work: `cutSourceOf` (original pixels of a picture cut this session, its part and last settings; full + small copy), `previewCut`, `finishCut` (full-size cut, trim, new corners); session map cut → source |
| `readableShapes.ts` | ~15 | `readableShapes` / `isPointList`: which shapes of a file can be drawn (v3.26.20). Pure, no imports; in `state/loadProject.ts` until v3.27.4 (still re-exported there), moved so the load worker counts with the same rule |
| `diorThumbCore.ts` | ~60 | (v3.27.0) What a card needs from a `.dior`, without the app: `meta.thumbnail` as a Blob (brought down to 400 px only when larger), shape count, `projectId`; `big` over 50 MB, `read` when not a project. Runs in the worker |
| `thumbCachePrune.ts` | ~25 | (v3.27.0) `thumbKeysToPrune(entries, now)`: unused > 90 days, then the least recently used down to 2000. Pure (tested with fake dates) |
| `fileDropGate.ts` | ~15 | (v3.27.0) `dropAllowed({ exporting, openModals, welcomeOpen, galleryOpen })`: a drop opens with the welcome or the gallery as the only dialog, never during an export |
| `dataUrl.ts` | ~15 | (v3.27.0) `dataUrlToBlob`: a base64 `data:` URL as a Blob without `fetch` (the worker uses it too) |
| `downloadBlob.ts` | ~25 | `downloadBlob(blob, filename)` — Blob download via hidden appended anchor + deferred cleanup/revoke (iPadOS WebKit drops detached-anchor clicks and sync-revoked URLs); shared by PNG/SVG/MP4/GIF/ZIP export sinks and, since v3.21.0, the `.dior` download |
| `appleTouch.ts` | ~15 | v3.25.1: `isAppleTouchWebKit()`, `diorAccept()` (`accept` of the open inputs; `undefined` on iPad/iPhone, where `.dior` has no UTI and greys out) |
| `projectMeta.ts` | ~50 | `.dior` format v2 (v3.21.0): `DIOR_FORMAT_VERSION`, `DIOR_MIME` (`application/octet-stream`), `DIOR_ACCEPT`, `DiorFileMeta`, `createProjectMeta(derivedFrom?)`, `readProjectMeta(raw)` (field by field, null without a valid `projectId`), `projectFileStem(name, date?)` (sanitized name + ` (YYYY-MM-DD HH-mm)`), `diorNameFromFile(filename)` (inverse: strips `.dior`, since v3.27.0 also `.dior.json` / `.json`, and the date suffix; also the name a file opens with) |
| `formatFrame.ts` | ~110 | DRAW format guide maths (v3.25.5): `formatAspect`, `orientationFor` (4:5 and 1:1 store portrait), `visibleWorldRect`, `newFormat` (88 % of the view), `reshapeFormat` (same centre, sized at 88 % of the current view — v3.25.7), `fitViewToRect` (6 % margin, zoom 0.5–3, centre clamped to ±1500 world), `sanitizeFormat` (whitelist, finite, sides 16–20 000, |x|,|y| ≤ 20 000, h re-derived from w). **`format.rect` is in LAYER 0's plane (v3.25.28; before, the active layer's):** the frame is drawn like layer-0 ink, so it shrinks with the parallax while an upper layer is active (at F = 10000, v3.25.29: −1.5 % on layer 1, −4.3 % on layer 3; −2.9 % / −8.3 % at 5000) and merge down keeps ink registered to it. `layer0Scale(cameraZ)` = F / (F − cameraZ); `framePlaneScale(cameraZ, isAnimationMode)` = that, or 1 in DRAW animation (each flipbook frame is its own layer: the frame stays on the active plane); `frameInView(format, cameraZ, anim)` → the frame in the active plane (DRAW scale 1: world = (screen − size/2 − pan) / zoom), used by the overlay, the Formato PNG, the timelapse and «Centrar vista»; `toFramePlane(rect, …)` → back (FormatPill's view); `scaleRect` **v3.29.0: `FormatType` = `PresetFormatType | 'custom'`; `aspectOf(format)` (a custom frame's own w/h), `fitFormat` («Ajustar a la vista» keeping it), `sanitizeFormat` keeps a custom `h`; bounds `MIN_SIDE` / `MAX_SIDE` / `MAX_COORD` exported.** |
| `formatGate.ts` | ~110 | Formato in CINEMA's 3D presets (v3.29.10; v3.29.17 the frame where DRAW draws it): `formatGateApplies` (CINEMA, a frame, not the flat view), `frameOnStage(state)` (the frame on screen from the stage centre: `frameInView` with the flat camera, × `drawingZoom` + `drawingPan`), `formatGateShift(state)` (what `renderFrame` adds to `viewPan` so the scene stays registered to the full view; also `cinemaFraming`), `formatGateOf(state, stage)` (the gate, whole px, may reach outside the stage), `gateStage()` (the stage element's rect, for the pill and the handles), `formatDistortOrigin(state, viewZoom)` (v3.29.20: the lens centre on the frame, for `transformPoint` and `unprojectPoint`), `frameViewOf` / `flatGateCamera` / `stageFitView` / `flatExportState` (v3.29.22, Plana with its own camera inside the fixed frame: the view that places the frame, the camera that starts on it, the fit, and the state every Plana export reads), `gateStageFit(state, stage)` (v3.29.19: the DRAW fit that brings a frame not whole on the stage inside it, or null). Tests: `tests/formatGate.test.ts`. |
| `formatResize.ts` | ~75 | Formato handles geometry (v3.29.0), pure, in the frame plane: `resizeRect(start, handle, dx, dy, lock, aspect)` (corners keep the opposite corner, sides the opposite side; locked: corner scale = the axis that changed most, growing or shrinking (v3.29.1; before, the larger factor, so an inward one-axis drag did nothing), side → other dimension centred; `fromCenter` (v3.29.1) keeps the centre and doubles the change; never flips, bounds kept without breaking the ratio), `resizeFormat` (locked keeps the type, free → `custom`), `handleAnchor`, `FRAME_HANDLES`, `sameFormat`. Tests: `tests/formatHandles.test.ts`. |
| `formatExport.ts` | ~90 | (v3.25.7) `formatPresets(type, orientation)`: A → A4 150/300 ppp, A3 200/300 ppp (mm → px); 16:9 → Full HD, 4K; 4:3 (v3.25.8) → 1600×1200, 2732×2048 (iPad native), 4096×3072 (over the touch cap: desktop only); 4:5 → 1080×1350, 2160×2700; 1:1 → 1080, 2048, 4096; landscape swaps sides. `maxExportArea()`: 18 MP desktop (A3 300 = 17,4 MP), 9 MP on touch devices (`maxTouchPoints > 0`: iPad gets A4 300 / A3 200) — the re-render keeps ~4 canvases of the output size alive. `presetFits`, `canvasFits(w,h)` (probe: a too-big canvas draws nothing) v3.25.9: `DRAWING_LONG_SIDES` (2048 · 3000 · 4096) and `sizeForLongSide(rect, long)` for «Dibujo completo»; `presetFits` takes any `{width, height}`. v3.29.0: `framePresets(format)` = the type's presets, or 2048 · 3000 · 4096 by long side for a `custom` frame. |
| `inputModality.ts` | ~15 | (v3.25.23) Last input device, tracked once on `document` (capture `keydown` / `pointerdown`). `isKeyboardFocus(el)` = last input was a key AND `el.matches(':focus-visible')`. `:focus-visible` alone is not enough: Chrome counts the popover's scripted first focus after a click as keyboard focus. Used by `DiSelectorOption`, `ExportSizeList` rows and `DiSegmentControl`. |
| `diorPayload.ts` | ~45 | What a project saves. `buildDiorFields(state, name)` (v3.26.19): the ONE list of saved fields, shared by the file and the autosave (the autosave kept its own copy by hand until then) — a new saved field goes here and into `LOAD_PROJECT`. `buildDiorData(state, name, fileMeta)` (v3.23.0): those fields plus the file's `meta`, the JSON a `.dior` holds, out of `useSaveLoad` so «Save» and «Super Riso ↗» write the same file. `buildAutosaveData(state)`: those fields plus the project's identity as `meta` (no format version, shape count or thumbnail) `layerBrushSettings` is in the list since v3.26.22 |
| `superRisoBridge.ts` | ~95 | «Super Riso ↗» (v3.23.0, §8): `launchSuperRiso(prepare)` (window opened inside the gesture, `ping`/`ready`/`image`/`received` with the Lab's exact origin, 1 s ping then navigate, 8 s answer timer), `visibleDrawView(state, w, h)`, `closeSuperRisoWindow`; Lab URL from `VITE_SUPER_RISO_LAB_URL` or `https://super-riso.dumaker.com` |
| `projectFile.ts` | ~85 | File System Access API (v3.21.0, Chromium desktop): `canOverwriteFiles`, the linked file per `projectId` + the project name it was linked with (`get/setProjectFileLink`), `pickSaveFile(name, startIn?)` / `pickOpenFile`, `hasWritePermission`, `writeProjectFile`, `isDiorFile`, `isAbortError` |
| `launchConsumer.ts` | ~80 | (v3.27.1) `launchHub`: the one `launchQueue` consumer of the app's life; `subscribe({ one, many })`, last launch wins (`isCurrent`), the last launch waits while nobody is subscribed. `createLaunchHub(getQueue)` is what the tests use |
| `seededRandom.ts` | ~20 | (v3.28.5) `seededRandom(seed)` — mulberry32, the one copy (it was in `layersZip.ts`, `diorRender.ts` and `timelapseSources.ts`); the render's fixed seeds `INK_TEXTURE_SEED` = 1, `GRAIN_NOISE_SEED`, `PARTICLES_SEED`, `GRAIN_FRAME_SEED` (+ exported frame index) |
| `soundManager.ts` | ~140 | UI sound playback manager: click, success, brush stroke (pool of 6), mode switch via HTMLAudioElement |
| `flatView.ts` | ~15 | (v3.26.71) The flat front view, CINEMA preset `flat` (`docs/flat-view-proposal.md`): `isFlatView(state)` (CINEMA + `flat`) and `flatViewCamera(state)` = DRAW's camera `{0, 0, activeZ, 0}`, read from the state every frame (never `cameraRef`). Single source for the render, `RESET_DRAWING_VIEW` and the exports v3.26.80: `flatDistortionApplies(isFlat, k, isPinned)` and `flatDistortFrame(format, cameraZ, anim, viewZoom, viewPan, cx, cy)` — the distortion is centred on and normalised by the Formato frame on screen (so the PNG Formato, whose canvas IS the frame, equals the screen and pan/zoom do not make it swim), or the viewport without one (CINEMA's normalisation). Since v3.29.22 Plana with a frame uses the Formato gate (`formatGate.ts`) with its own camera; the gate's canvas is the frame. |
| `cinemaView.ts` | ~20 | `cinemaViewForSave(state)` (v3.20.11): the four CINEMA view fields as written to a `.dior` and the autosave — the defaults while `cinemaViewInitialized` is false (the state then holds placeholders, not a framing anyone chose), the state's values otherwise |
| `brushThicknessCurve.ts` | ~30 | `sliderPositionToThickness`/`thicknessToSliderPosition` (v3.17.41) — exponent-1.5 curve converting the thickness slider's 0-100 physical position to/from real world-px thickness, and back. Confined to `ToolOptionsPanel.tsx`: only the slider's `value`/dispatch cross this boundary, nothing downstream (reducer, shapes, .dior) ever sees a position |
| `layerBrush.ts` | ~115 | Per-layer brush pair (v3.26.3): `resolveLayerBrush(shapes, i, entry)` — a layer's regenerable strokes are the truth, the `layerBrushSettings` entry only stands while it agrees with one of them (layer navigation, merge, load); `restoreLayerBrushSettings(current, snapshot)` for UNDO/REDO — a layer's pair only moves when the crossed step restyled its strokes (live entry kept otherwise, snapshot entry as base only when layer count or shape membership changed) `withInkSeed(shape)` (v3.26.22): an Ink stroke with the seed of its noise on it; called when a stroke is added and before anything moves its coordinates · `shownThickness(t)` and `layerThicknessRange(shapes, i)` (v3.26.23): a thickness as the panel shows it, and the min / max / `mixed` of a layer's brush strokes — the «Mixto» state · `layerScaleBounds(shapes, i)` (v3.26.25): the kMin / kMax of a proportional scale, in steps of 0.1, so no stroke leaves the slider's 1–70. Since v3.26.23 `restoreLayerBrushSettings` asks the snapshot's own pair when the live one agrees with none of the target's strokes, before settling for the last stroke's |

### Design system (`src/design-system/`)

Primitives are documented in CLAUDE.md («Design System»); only the ones with non-obvious contracts are listed here.

| File | Lines | Purpose |
|---|---|---|
| `DiChip.tsx` | ~76 | Selectable chip (v3.18.0): optional label, optional colour `swatch` dot (label-less swatch chips = Super Riso paper picker), optional `tooltip` (`EnhancedTooltip`, suppressed on touch), `aria-pressed`. `onMouseDown` `preventDefault` like `DiActionButton` (no focus retention). Used by `fx/SuperRisoBlock.tsx` (styles, papers, `fullQuality`) |
| `DiInkLoader.tsx` | ~50 | (v3.26.116) The drawing of every canvas wait: the Super Riso Lab's misregistration sheet (`#dioLoad`) — a 124 × 156 sheet (`T.loader.paper`, radius 2, `T.loader.shadow` / `shadowDark`, a radial sheen at 30 % / 20 %) with three 64 px inks multiplied, screened as 5 px dots (pink 15° offset (−5, −3) at 20 / 34, blue 75° (4, −5) at 42 / 34 delayed −0.85 s, yellow 45° (2, 5) at 31 / 56 delayed −1.7 s), each drifting to registered and back (`@keyframes di-ink-reg` in `styles/globals.css`, 2.6 s ease-in-out infinite alternate). `failed`: still, misregistered, at 55 %; reduced motion: still, registered; `scale` multiplies every size; `aria-hidden` |
| `DiSegmentControl.tsx` | ~115 | Segmented control. Options are `T` or `{ value, label, tooltip? }` — `tooltip` (v3.18.0) wraps that segment in `EnhancedTooltip` (Super Riso inks: short label, full name on hover) |

### Constants (`src/constants/`)

| File | Lines | Purpose |
|---|---|---|
| `imageImport.ts` | ~10 | (v3.30.0) `IMAGE_MAX_SIDE` (2048), `MAX_IMAGES` (6), `IMAGE_ACCEPT`, `isPictureFile` (type or extension: iOS may give no type) |
| `renderConstants.ts` | ~40 | `PARTICLE_COUNT`, `MIN_TOUCH_STROKE_POINTS`, `FOG_DENSITY_FACTOR`, `HANDHELD_SWAY_FREQ`, `HANDHELD_TREMOR_FREQ`, `DOUBLE_CLICK_DELAY`, `DOUBLE_CLICK_MAX_DISTANCE`, `RENDER_THROTTLE_MS`, `DRAW_FOCAL_LENGTH`, `NEAR_CLIP` |
| `palette.ts` | ~90 | `PALETTE_PRIMARY`, `PALETTE_ALTERNATIVE` (24 colors each, `{hex, nameKey, isDark}`), `GRADIENT_DEFAULTS`, `DARK_COLORS` — canonical color system, immutable by design. Since v3.26.14 also `FIXED_PALETTE` / `ALTERNATIVE_PALETTE` (the two hex lists, `.map(c => c.hex)`; what the state holds as `palette`), moved from `StrataContext.tsx`, which re-exports them |
| `quickShape.ts` | ~50 | (v3.26.110) QuickShape knobs to calibrate by eye (pause 500 ms, stillness radius 6 px, smallest shape 40 px of screen — the larger side of its box —, straightening and perfect tolerances) and the `localStorage` switches (`readQuickShapeEnabled` / `writeQuickShapeEnabled`; since v3.26.111 `QUICKSHAPE_PERFECT_LINE_STEP_DEG` = 15 and `readQuickShapePerfect` / `writeQuickShapePerfect`, off by default; never throw; since v3.26.113 the Blob closing-chord knobs: fourth side parallel ±10°, length ±20 %, square ±15°, ellipse chord ≤ 25 % of the closed outline) Since v3.26.117 `QUICKSHAPE_TAP_PERFECT_MS` = 1500 (release → the tap's lift) |
| `initialState.ts` | ~135 | `initialState`: the `AppState` a session starts from (since v3.26.110 `quickShapeEnabled`, and since v3.26.111 `quickShapePerfect`, come from `localStorage`, like the grid). Out of `StrataContext.tsx` in v3.26.14 (refactor phase 2d), which re-exports it. Evaluated once at module load, as before: a fresh project identity (`createProjectMeta`) and the grid preference read from `localStorage` |
| `superRiso.ts` | ~70 | Super Riso panel data: `SUPER_RISO_PANEL_DEFAULTS`, `SUPER_RISO_STYLES` (Taller limpio · Fanzine · Lo-fi · Cuatricromía), `SUPER_RISO_DEFAULTS` (technique `'riso'` + `XEROX_DEFAULTS` + `STENCIL_DEFAULTS`), `sanitizeSuperRiso` (clamp + enums, for `.dior`; also `technique` and `xerox` via `sanitizeXerox`), `patchSuperRiso` (`SET_SUPER_RISO`: `xerox` merged field by field), `applySuperRisoStyle` (routes by technique: the style ids overlap), `SUPER_RISO_PAPERS`, `SUPER_RISO_REPRINT_FPS` |
| `superRisoXerox.ts` | ~185 | Fotocopia panel data (v3.19.0), from the lab: `XEROX_PAPERS` (7 copy papers), `XEROX_MARKERS` (16 markers, names in i18n), `XEROX_FILL_DEFAULT`, `XEROX_STYLES` (9 XSTYLES since v3.28.0 — «Foto fotocopiada», `grain` — with their `fine` overrides), `XEROX_SCAN_DEFAULT` (.3, v3.28.0: «Escaneado» at «the copy of always»; a style resets it and `xeroxStyleMatches` checks it), `XEROX_FINE_RANGES` (lab XFINE: the only valid `fine` values), `XEROX_DEFAULTS` (lab `st.x`), `sanitizeXerox`, `applyXeroxStyle` (lab `applyXStyle`: fine cleared + toner .75, then the style), `xeroxStyleMatches` (chip lit while controls and fine still match) |
| `superRisoStencil.ts` | ~100 | Stencil panel data (v3.20.0), from the lab: `STENCIL_SPRAYS` (18 cans, names in i18n), `STENCIL_TONES`, `STENCIL_SUPPORTS` (7: colour, generator type, default texture), `STENCIL_STYLES` (8 SSTYLES), `STENCIL_DEFAULTS` (lab `st.s` + `supTex`, `dropSize`), `supTexSlider`, `sanitizeStencil`, `applyStencilStyle` (lab `applySStyle`: manual cleared, sprays; the support fixes colour, type and texture), `stencilStyleMatches` |
| `videos.ts` | ~35 | `INTERFACE_TOUR_SRC/CAPTIONS/COVER` (self-hosted since v3.26.108, `public/tour/video/`, shown by `TourModalV2`, which the Welcome link also opens) and `PRESENTATION_ID/URL` (outgoing YouTube link of the mobile block screen), keyed by language (`es`/`en`) |
| `kofi.ts` | ~5 | (v3.28.8) `KOFI_URL`, the one support link (welcome, gallery, export toasts at the 5th and 25th export) |
| `version.ts` | ~5 | `APP_VERSION` — single source of truth for the current release version |
| `layers.ts` | ~10 | `BASE_DEPTH_STEP` (150), `MAX_LAYERS` (10), `MAX_HISTORY_STEPS` (50). Out of `StrataContext.tsx` in v3.26.12 (refactor phase 2b), which re-exports them. No imports on purpose: modules that only need the number take it from here without pulling the reducer — the eight that kept a local copy of `BASE_DEPTH_STEP` for that reason (`layerBrush`, `mergeLayers`, `remapViewLayers`, `animationFrames`, `drawingBounds`, `layersZip`, `timelapseSchedule`, `superRiso/sceneInks`) now import it |
| `project.ts` | ~30 | `UNTITLED_PROJECT_SENTINEL` (`'__UNTITLED__'`) + `getFilenameBase()` — NFD-normalized filename sanitizer for exports (the `.dior` uses `projectFileStem`, `utils/projectMeta.ts`, since v3.21.0) |
| `cinemaView.ts` | ~15 | `CINEMA_VIEW_DEFAULTS` (v3.20.11): the first-view CINEMA framing (focal 3840, zoom −2500, spacing 1.0, preset *forward*). Single source for `INIT_CINEMA_VIEW` (`ControlsV2`), the gaps `LOAD_PROJECT` fills and the save payload |
| `brush.ts` | ~40 | `BRUSH_THICKNESS_MIN/MAX/STEP` (1/70/1, v3.17.40) — world-space pixel range for the brush/eraser thickness slider; values dispatched downstream are never abstract slider positions |
| `layersDiscoveryTooltip.ts` | ~12 | `TOOLTIP_TRIGGER_SHAPES`/`TOOLTIP_TRIGGER_SECONDS` thresholds, `TOOLTIP_VISIBLE_SECONDS` auto-fade delay (v3.17.33), + the two localStorage key names for the layers-discovery tooltip (v3.17.32) |

### Hooks (`src/hooks/`)

| File | Purpose |
|---|---|
| `useAnimationPlayback.ts` | Drives animation playback: `setInterval` at `1000/animationFramerate` ms dispatching `ADVANCE_ANIMATION_FRAME`; invoked in `ControlsV2` |
| `useAutoSave.ts` | Auto-save of the project to IndexedDB (`diorame-autosave-v1`) while `isDirty`: 30 s interval, **1.5 s after the last change** (debounce), and at once on `visibilitychange` → hidden and `pagehide` (v3.20.5: the iPad kills the PWA in the background without notice). Never on «visible». Skips a write when the state object is the one last written. **Scheduled writes (interval and debounce) never run during a gesture** (v3.20.6): a pointer down (stroke, pan, Move transform), a touch down (pinch, Pencil — tracked apart because the canvas cancels `touchstart`; that `preventDefault` blocks compatibility mouse events and native gestures, not pointer events (v3.26.69, H12): the effect in `StrataCanvas` is protected), `state.isDrawing`, or a wheel within 300 ms; capture listeners on `window`, the canvas core is not involved. It asks again every 400 ms and writes in `requestIdleCallback` (timeout 1 s; Safari has none: next frame, then task). A pointer with no `pointerup` stops counting after 30 s or on `blur`. The flush on hidden/pagehide ignores all this Same payload as the `.dior` save, `fxMasterEnabled` and `postProcessingSnapshot` included, and since v3.21.0 the `meta` identity (no thumbnail) |
| `useBeforeUnload.ts` | Warns before closing if there are unsaved changes |
| `useMarkerPrewarm.ts` | (v3.29.3) From `App.tsx`: 8 s after mount, in an idle slot (`requestIdleCallback`, 4 s timeout), imports `superRiso/prewarmMarker` (its own chunk: the shader sources) and calls `prewarmMarkerAtIdle()` — the first switch to Fotocopia does not wait for the marker's compile. Desktop only (decided in the module) |
| `useCanvasRecovery.ts` | Calls `onRecover` on `visibilitychange → visible` + `pageshow` to clean up orphaned gesture state after backgrounding; never fires on hidden (see §9.7) |
| `useCanvasWheelZoom.ts` | Wheel zoom of the main canvas (moved verbatim from `StrataCanvas.tsx`, v3.26.49): in DRAW and the flat front view (v3.26.74), zoom ×1.1 / ×0.9 about the cursor, clamped to 0.5–3, with the world-space pan clamp (±`MAX_PAN` × zoom); in CINEMA, only the `orbit` type, ±100 on `viewZoomOffset` (−5000…2000). Native non-passive listener so it can `preventDefault` the page scroll; no-op (and no `preventDefault`) in other CINEMA types. Called by `StrataCanvas` at the same point the inline effect sat, so effect order is unchanged |
| `useExportFlow.ts` | SVG/SVGZ complexity gate: checks visible shape count against 800-shape threshold before dispatching `REQUEST_EXPORT`; shows `ComplexSceneModalV2` on overflow |
| `useIsMobile.ts` | Mobile device detection via `matchMedia` |
| `useIsCameraBarCompact.ts` | `(max-width: 1300px)` via `matchMedia`: true when the CINEMA camera bar stacks in two rows. Read by `CameraBar` and by the panels that size themselves above it **1300 px since v3.26.77** (was 1100): with the 12th preset the one-row bar is 1034 px + the framing pill (≤ 240) = 1284 px; at 1100 it overflowed both edges at 1180×820 with any preset. 1180×820 is now two rows. |
| `useSuperRisoSessionOff.ts` | (v3.27.6) `useSyncExternalStore` over `isSuperRisoSessionOff()` of `canvas/superRiso/failure.ts`: Super Riso switched off for the session after an engine failure (not part of `AppState` or the `.dior`). Read by `FXPanel` and `fx/SuperRisoPreparing.tsx`; `renderPipeline` and `exportUsesSuperRiso` ask the store directly |
| `useIsStandalone.ts` | Reactive PWA standalone detection: combines `matchMedia('(display-mode: standalone)')` + legacy `navigator.standalone`; used by `TopBar` for iOS safe-area paddingTop |
| `useKeyboardShortcuts.ts` | All global and drawing-mode keyboard shortcuts, except Space — that moved to `StrataCanvas` in v3.17.15 (hold to pan / tap to reset needs the pan refs and a keyup). Since v3.27.0 Ctrl/Cmd+O opens the gallery panel |
| `useLayersDiscoveryTooltip.ts` | First-session-only contextual tooltip pointing at the layers panel (v3.17.32): fires once a user who drew a first real stroke (module-level flag, immune to `LayersPanel` remounts on `isUIHidden` toggle — see note in the file) crosses `TOOLTIP_TRIGGER_SHAPES`/`_SECONDS` with a single layer, no modal open, and no `.dior`/autosave load this session. Auto-fades after `TOOLTIP_VISIBLE_SECONDS` (v3.17.33) — drawing while it's visible no longer dismisses it (the original stroke-based auto-close killed it before the user could read it, since it opens mid-drawing); closes immediately if `totalLayers` increases while open (`layer_added` — the tooltip already did its job). Returns `{ isOpen, dismiss }` to `LayersPanel` |
| `useLoadExampleScene.ts` | Fetches, parses, and dispatches the example `.dior` scene |
| `useLayerInk.ts` | (v3.27.9) `useLayerInk()` → does the active layer have visible ink (only asked with Blob / Brush). With Draw Inside / Behind on and no ink, its effect dispatches `CLEAR_DRAW_MODES`. Used by `DrawingToolbar` |
| `useMergeLayerDown.ts` | `{ canMerge, mergeDown }` for the layers panel button and Shift+M (v3.24.0): same guards, same toast |
| `useCanvasWait.ts` | (v3.26.116) A canvas wait in one line: `useCanvasWait(active, { title, hint?, actions?, failed?, endAtOnce? })` starts it while `active`, updates it in place (same start time) and ends it — `endAtOnce` evaluated when it turns inactive: the user cancelled, no minimum time nor fade. Actions always call the latest callbacks |
| `useReducedMotion.ts` | (v3.26.116) `prefers-reduced-motion`, live (`useSyncExternalStore` over `matchMedia`): inline styles cannot hold the media query. `DiInkLoader`, `CanvasWaitHost` |
| `useSaveLoad.ts` | Save/load projects as `.dior` files (format v2, v3.21.0 — see §8): save flow (empty-canvas and name questions → overwrite through the linked file handle on Chromium, or a dated download elsewhere), `meta` + thumbnail, «Guardar como…», «Duplicar como nuevo dibujo»; load through `utils/diorLoader.ts` (v3.27.4: read, parse and validation in a worker, canvas wait, a newer load drops the one in flight; `FileReader` + `JSON.parse` on the main thread until then), meta decided before `LOAD_PROJECT` so the linked file knows its `projectId`. **Not IndexedDB** — that is `useAutoSave.ts`. Fires `project_saved` / `project_loaded` at the confirmed-success point inside each `try`. Since v3.27.0 every successful load and save feeds the gallery's «Recientes» (`utils/galleryRecents.ts`), and `triggerFileSelect(onPicked?)` |
| `useStrokeKeys.ts` | (v3.26.111) Binds `canvas/strokeKeyHandler.ts` to the document (keydown / keyup, bubbling) and `blur` (a lost window is a released Shift); the listeners stay bound and call the handler of the latest render through a ref. Called in `StrataCanvas` next to the gizmo's Escape effect |
| `useFormatGate.ts` | The CINEMA format gate (v3.29.10; placed on the frame since v3.29.17): measures the canvas container's parent with a `ResizeObserver` and returns the gate style (`formatGateOf`), or undefined. v3.29.19: when the gate starts to apply with the frame not whole on the stage, dispatches `SET_DRAWING_ZOOM` with `gateStageFit`. v3.29.22, Plana: on entering with a frame dispatches `SET_FLAT_FRAME_VIEW` (DRAW's view kept, the camera from `flatCamera` or `flatGateCamera`), gives the view back when the frame goes, and moves the camera with the frame's centre. Used once, by `StrataCanvas` |
| `useSpacePan.ts` | Space bar on the main canvas (moved verbatim from `StrataCanvas.tsx`, v3.26.50): hold to pan, tap to reset the view (`RESET_DRAWING_VIEW`). Armed in DRAW and in the flat front view (v3.26.74). Only ARMS (keydown: DRAW only, not mid-stroke, not with `shouldIgnoreGlobalKey`, autorepeat ignored; cursor `grab`) and RELEASES (keyup, unconditional by design; `blur` releases without reset). The pan itself is done by the pointer handlers through the same refs, which therefore stay declared in `StrataCanvas` and are passed in. Called at the point the inline effect sat |
| `useSuperRisoExport.ts` | «Export › Super Riso ↗» (v3.23.0, §8): builds the `.dior` in memory (`buildDiorData` + thumbnail, no file, no version bump), checks it with `frameOf` on the serialized copy, sends it with the DRAW `drawView`; toasts for opened / empty / failed (with «Descargar .dior») v3.25.7: with a format frame, `drawView` = `format.rect` (same coordinates as the view: the active layer's plane at zoom 1), protocol unchanged. v3.25.28: frame or view as seen from the active layer ÷ `layer0Scale(camera.z)` = `frameOf`'s plane (for the frame, `format.rect` itself). |
| `useImageImport.ts` | ~90 | (v3.30.0) `importPicture(file)`: limits, read, placement in the view, `ADD_IMAGE`, Move tool, «Quitar fondo» toast → `REPLACE_IMAGE`. `useImageAssetsPrune` (App): drops decoded pictures the project no longer has |
| `useFileDrop.ts` | ~55 | v3.25.2: window-level file drop → Open. Reacts only to drags whose `dataTransfer.types` has `"Files"` (dnd-kit drags are pointer-based, so internal drags never trigger it); `preventDefault` on every file drag so a missed drop never navigates away; counter for dragenter/leave; Escape/dragend hides; `canDrop()` is read at drag time. First file only, no MIME filter (empty on iOS). Wired in `App.tsx`, not in StrataCanvas |
| `useOpenPrompt.ts` | ~30 | v3.25.3: shared state of the Open guard (`useSyncExternalStore`, like `useSavePrompt`): the validated file waiting for the user's answer (`apply`) and `afterSave`, the same load waiting for «Save first» to finish writing; v3.27.1: `askBeforeOpening(apply)` (never a second dialog) and `dropPendingOpen()` |
| `useGalleryOpen.ts` | ~30 | (v3.27.0) Whether the gallery panel is open (`useSyncExternalStore`): `setGalleryOpen` from the Open button and Ctrl/Cmd+O, `useGalleryOpen` in `GalleryPanel`, `isGalleryOpen` (drop gate), `openFromOutside(load)` (drop and OS launch: close it, then load); v3.27.1: the «Abiertos» list (`useOpenedFiles`, `addOpenedFiles`) and `showLaunchedFiles` (several files launched at once); v3.27.10: `rememberOpenedFiles` (files chosen from a recent with no handle, one entry per name, newest wins) |
| `useSavePrompt.ts` | Shared state of the save flow's questions (`{ step: 'empty' or 'name', intent: 'save', 'saveAs' or 'duplicate' }`, `useSyncExternalStore`): `useSaveLoad` runs in several components, the dialogs are mounted once (v3.21.0) |

### App shell, i18n and files without a group above

Rows added in v3.26.45 (docs/audit-2026-11.md §6 listed them as missing). Line counts approximate.

| File | Lines | Purpose |
|---|---|---|
| `main.tsx` | ~17 | Entry: `installAnalytics()` once before the first render, `LanguageProvider`, `fonts.ts`, `index.css` |
| `App.tsx` | ~205 | `App` (`?preview=true` → `PreviewPage` in dev only; otherwise `StrataProvider` + `ToastProvider` + `PwaUpdatePrompt` + the mobile gate) and `AppContent`: autosave recovery, welcome and tour modals, sounds, theme on `html`/`body`, file drop and launched files, the export-progress modals |
| `fonts.ts` | ~35 | Self-hosted `@fontsource` fonts, latin subset only (UI: Manrope, Sora; canvas text fonts), registered at the entry point so the service worker precaches them |
| `workers/diorLoad.worker.ts` | ~30 | (v3.27.4) The load worker: reads a `.dior`, parses and validates it (`utils/diorLoadCore.ts`) and hands the project back one piece per request (`{ file }` → first piece, `{ more: true }` → each of the rest; `{ kind: 'read' }` if the file cannot be read). One per load, terminated by `utils/diorLoader.ts`; its own chunk in the build |
| `workers/diorThumb.worker.ts` | ~20 | (v3.27.0) The gallery worker: reads a `.dior` and answers with its card's thumbnail (`utils/diorThumbCore.ts`); its own chunk in the build (~1.5 KB) |
| `workers/xeroxMaps.worker.ts` | ~20 | (v3.29.4) Fotocopia's live zone maps off the main thread: `regionCore` (`superRiso/xeroxMapsCore.ts`) on the RGBA copy it is sent, answers with the arrays (transferred) and the ms it took. Started by `superRiso/xeroxMaps.ts`. v3.29.5: it can receive an `ImageBitmap` instead of the RGBA and read it itself (`OffscreenCanvas` 2D, `willReadFrequently`); `noOffscreen` if it cannot |
| `components/PwaUpdatePrompt.tsx` | ~60 | Service-worker lifecycle as a Sonner toast (`registerType: 'prompt'`: a new SW waits until the user presses «Recargar»); since v3.26.90 also asks for a new `sw.js` when the app returns to the foreground and every 30 min (§8 «PWA and service worker»); inert in `npm run dev` |
| `components/AppErrorBoundary.tsx` | ~55 | (v3.26.68) Root React error boundary, mounted in `main.tsx` inside `LanguageProvider` around `<App />`. `componentDidCatch` → `analytics.reportBoundaryError(error)` → `exception` with `fatal: true` (same reporter: context, cleaning, dedupe, cap). Fallback: «Algo ha fallado» / «Something went wrong» + one reassuring line + «Recargar» (`error.boundary.*` keys in both dictionaries), `T` / `TYPE` tokens, light or dark from `prefers-color-scheme` (the theme state lives in the reducer, which is what may have broken). It never reads or writes the autosave (IndexedDB, `diorame-autosave-v1`): after a reload the welcome modal offers «Continuar trabajo anterior» as always. Not in the `dior-render.js` graph. In dev React also fires the window `error` event, so one render error appears twice (`fatal: false` then `true`); production React 18 does not |
| `components/ui/` | 5 files | What is left of the shadcn folder after v3.26.41 (the 34 npm packages only the deleted files used went in v3.26.46; of Radix only `react-slot` and `react-tooltip` remain): `utils.ts` (`cn`), `button.tsx`, `ripple-button.tsx`, `enhanced-tooltip.tsx` (the tooltip every `Di*` icon button uses) and `toast-provider.tsx` (the Sonner `Toaster`). Imported by `App.tsx` and `design-system/` only |
| `components/figma/ImageWithFallback.tsx` | ~18 | `<img>` with a fallback, from the Figma Make scaffold |
| `i18n/` | 6 files + 2 dictionaries | `LanguageContext.tsx` (`LanguageProvider`, `useLanguage`), `detectLanguage.ts` (saved choice → `navigator.language` → `en`; key `diorame-language`), `interpolate.ts` (`{key}` placeholders), `types.ts` (`Language`, `Dictionary`), `useTranslation.ts` (`t(key, params)`; a missing key returns the key), `index.ts`. `dictionaries/en.ts` and `es.ts` hold the same keys (670 each at v3.26.114; enforced by `tests/i18nParity.test.ts`) and are exempt from the 400-line limit (data, CLAUDE.md rule 2) |
| `design-system/` (rest) | — | `DiPill`, `DiVSep`, `DiMiniSlider`, `DiActionButton`, `DiBadge`, `DiButton`, `DiDivider`, `DiIconButton`, `DiPanel`, `DiSlider`, `DiToggleSlider` (primitives, table in CLAUDE.md), `Ico.tsx` + `icons.ts` (the icon set as data, `ICONS` / `ICON_SECTIONS`; `kofi` since v3.28.8 is the one icon with its own fixed colours, the official Ko-fi symbol), `tokens.ts` (`T`, `TYPE`, `SPACE`, `RADIUS`, `SHADOW`, `BLUR`, `Z_INDEX`, `dk`, `diTokens`), `useTheme.ts`, `Wordmark.tsx`, `LanguageToggle.tsx`, `index.ts` (the public API) |
| `modals/DiModal*.tsx`, `DiModalContext.ts` | ~19–170 each | The pieces of the `DiModal` compound component: `DiModal` (shell; `width` takes px or, since v3.27.0, a CSS length), `DiModalBackdrop`, `DiModalHeader`, `DiModalBody`, `DiModalFooter`, `DiModalActions` (`PrimaryAction`, `SecondaryAction`, `TertiaryAction`), `DiModalCloseButton`, `DiModalContext` |
| `modals/WelcomeRecents.tsx` | ~115 | (v3.27.2) Fila «Recientes» del Welcome: hasta 6 tarjetas con miniatura (`listRecents` + `thumbFromBlob`), abre con `useGalleryActions.openItem` y el cargador único; «Ver todos» abre la galería. Sin recientes no pinta nada. v3.27.10: un reciente sin handle (iPad) muestra su fecha y el icono de Archivos, la cabecera lleva «En iPad se abren desde Archivos» y pulsarlo abre el selector múltiple (`useRecentPicker`) |
| `modals/ImageAdjustHost.tsx` | ~25 | (v3.30.2) Mounted once (`App.tsx`): listens for `openImageAdjust` and lazy-loads the background panel (outside the main chunk) |
| `modals/ImageAdjustPanel.tsx` | ~110 | (v3.30.2) «Quitar fondo y recortar»: preview on a checkerboard of a ≤ 420 px copy cut one frame after each change; tolerance, enclosed gaps, clean specks, trim to the drawing; «Aplicar» = `finishCut` + `REPLACE_IMAGE` with the new corners, one undo step |
| `modals/PrivacyNotice.tsx` | ~40 | (v3.26.108) Collapsible privacy notice (`modal.privacy.*`): anonymous measurement with GoatCounter, no cookies. In `WelcomeAbout` and `MobileBlockScreenV2`; v3.28.9: `defaultExpanded` opens it from the start (the welcome's «Privacidad» link) |
| `modals/WelcomeAbout.tsx` | ~125 | (v3.28.9) The welcome's second page («Más»): Graintouch, bug-report email, keyboard shortcuts (fine pointer only), sound credits and the privacy notice, with «‹ Volver». Also exports `ResourceLink` and `SoundsToggle` (the «Activar sonidos» checkbox, which stays on page 1). Positioned `absolute inset 0` inside the right column, so the video and the modal's height do not change |
| `modals/useModalBehavior.ts` | ~87 | Behaviour shared by the `DiModal` variants: Escape (`closeOnEsc`), focus trap over the focusable elements, initial focus, and per-variant scroll lock / backdrop rules |
| `bottombar/_shared.tsx` | — | Tool and layer buttons shared by the bottom-bar zones |
| `bottombar/Camera{Presets,Sliders,Speed}Zone.tsx` | — | The three zones of the CINEMA `CameraBar`: preset buttons, focal / distance / spacing sliders, speed and handheld |
| `colorpalette/{GradientControls,PaletteHeader,SwatchGrid}.tsx` | — | Gradient angle / intensity sliders (commit on release), the flat / gradient / fade segment and palette switch, and the 24 swatches (organic blob paths, contrast ring on dark colours) |
| `viewport/{GridTogglePill,ShowUIButton}.tsx` | — | The composition-guide toggle, and the eye button that brings the UI back when `isUIHidden` (sonar pulse on mount) |
| `pixelArtPalettes.ts` | — | Pixel-art palettes and the 4×4 Bayer matrix, extracted from `StrataCanvas.tsx` |
| `tools/dior-file-icon/` | — | `make_dior_file_icons.py` (generates the `.dior` file icons, 16–256 px, with Pillow) and `set-windows-file-icon.ps1` (writes the icon into HKCU for the installed PWA: Chrome ignores the manifest's `file_handlers` icons) |
| `tools/port-lab/` | — | (v3.26.116) Lab ↔ Diorame sheets of the Lab v23.32 port: `compare.js` (`await __portLab()`, after `tools/draw-stress/harness/markeredge.js`: the Lab engine built from a tag's sources inside the dev page, the SAME source, parameters, markers, sprays, orientation map and seed for both engines), `run.mjs` (headless Chrome with a throwaway profile → one JPEG per case: Lab | Diorame | |Δ|×8 + a 1:1 crop, and `index.html` with the numbers; outputs are not committed), `README.md` (setup). v3.28.0: `__portLab({ lab: 'v23.40', set: 'grain' })` (Grain and «Escaneado» cases) and `__xgenSame()` (Line / Screen with the new and the previous `FS_XGEN` text, a new engine per render: same hashes) |

### Analytics (`src/analytics/`)

| File | Lines | Purpose |
|---|---|---|
| `analytics.ts` | ~290 | Sole door to analytics: GoatCounter since v3.26.108 (GA4 removed), no cookies. `analytics.*` API, `flushSessionDepth`, `installErrorCapture`, `installAnalytics()` (called once from `main.tsx`); re-exports `track` and the types. Sibling files: `events.ts` (~130, the typed `DioramEventMap` contract and the global `window.goatcounter` typing), `eventNames.ts` (~60, pure: event + params → `app_<event>[/<key param>]`, or `null` = not sent; only app enums reach a name, an `exception` carries its severity and error class), `transport.ts` (~135: internal traffic `?internal=1` → `diorame_internal` + `skipgc`, loads `count.v5.js` with SRI only on `diorame.dumaker.com` and never for internal traffic, console mode elsewhere, bounded queue while the script arrives), `session.ts` (~60, module-level session counters — never React state, to avoid a re-render per stroke). Names, dropped events and the third-party audit: `docs/analytics.md` |
| `errors.ts` | ~170 | (v3.26.66) Silent capture of uncaught errors → `exception` event. Pure core with injected deps (`createErrorReporter({ send, context, origin })`), so `tests/errorReporter.test.ts` runs the same code in Node; `installErrorCapture()` in `analytics.ts` wires `window` `error` + `unhandledrejection` (called from `installAnalytics()`). **Event `exception`:** `description` (message + first useful stack frame `file:line`, ≤100 chars, paths / URLs / query strings reduced to the file name, quoted strings ≥25 chars replaced by `"…"`), `fatal` (false from `window`; true from the root `AppErrorBoundary` since v3.26.68), and the context `app_version`, `mode` (`draw` / `cinema`), `tool`, `device_class` (`ipad` / `tablet` / `desktop` / `mobile`), `standalone` (`yes` / `no`). Mode and tool come from `state.mode` / `state.tool` in `session.ts`, synced by an effect in `App.tsx` via `analytics.errorContext()` (emits nothing). **Anti-noise:** dedupe per session by signature (message + file + line, query ignored; duplicates and discards do not spend the cap), cap of 10 events per session, and discards for `chrome-/moz-/safari-(web-)extension://` stacks, `ResizeObserver loop…`, `Script error.` without detail, scripts from another origin (GoatCounter, GTM and GA by name), and resource load failures (`target ≠ window`). Never throws (try/catch + re-entrancy guard), no UI, no toasts; outside production `track` logs it to the console. It reuses `track()`, so `?internal=1` and the non-production-host gate apply unchanged; the context stays in the app (only severity and error class reach GoatCounter). Not in the `dior-render.js` graph (the Lab does not report). Never sends drawing content, project name or user text: a rejection that is not an `Error` is reported as «Unhandled rejection (non-error)», never serialised |

### Design-system preview (`src/preview/`)

Dev-only page, reached with `?preview=true` (`App.tsx`). Split in v3.26.43 from a single 957-line file; code moved, not rewritten.

| File | Lines | Purpose |
|---|---|---|
| `PreviewPage.tsx` | ~340 | `PreviewPage` (provider) and `PreviewPageContent`: header, theme switch, the primitives, the live bar/panel sections and the icon gallery. |
| `previewModalsSection.tsx` | ~250 | `PreviewModalsSection`: the `DiModal` variants, the modal/overlay triggers and `DiSelectorPopover`, with the open/close state they need. |
| `previewSeededSections.tsx` | ~290 | Layers, FX, Text Session and Integrated UI sections, each in its own `StrataProvider` seeded with a `Partial<AppState>`. |
| `previewHelpers.tsx` | ~105 | `Section`, `Subsection`, `LabelledItem`, `IconGroup`. |

### Project Docs (`docs/`)

Prose docs that live outside `src/`. Not code, but part of the file map: they hold
decisions that the code cannot express on its own. At the repo root, besides `README.md` and `CLAUDE.md`: `I18N_GUIDE.md`
(how to add a string; the rule is enforced by `tests/i18nParity.test.ts`). The living debt list is `ux-debt.md`. Removed on
30 Nov 2026 (older entries that name them refer to git history): `BACKLOG.md` (open items moved to `ux-debt.md`),
`ANIMATION_DESIGN.md`, `DESIGN_MAP.md`, `I18N_INVENTORY.md`, `BRIEF-CLAUDE-CODE.md`, `refactor-resumen-2026-11.md`.

| File | Purpose |
|---|---|
| `analytics.md` | What reaches GoatCounter (event names, dropped parameters and events), the 12 `format` values of `artwork_exported`, internal traffic, the third-party / storage audit (no third-party embeds since v3.26.108: the tour video is served by the app) and the "hook into the success branch, never `onFinish`" rule. Read before touching `src/analytics/` |
| `super-riso.md` | Super Riso product description, design rationale and measured numbers (desktop and iPad). The code map is §14 |
| `ux-debt.md` | Running list of known UX debt, with the reasoning behind each accepted quirk. |
| `session-report-2026-11-25-fotocopia-v2.md` | Report of the Fotocopia v2 session of 25 Nov 2026 (v3.26.97 → v3.26.101, Lab v23.14 → v23.16): what was published, measured causes, false diagnoses, method lessons, repo state and what is left. Written to be handed to another assistant session. |
| `RETOMAR-fotocopia.md` | **Entry document of the paused Fotocopia v2 project** (25 Nov 2026), in plain Spanish: what is published, what works and what does not, decisions, order for resuming and where everything is. |
| `fotocopia-v2-proposal.md` | **Decisions taken; phases 0.5–3 done in the Lab (v23.15) and the toner ported to the app (3p, v3.26.100); phases 4–5 not started.** Fotocopia's four open problems as one project: jagged toner edges (binary per simulated pixel; not a regression), the Lab's zoom (raw blurred drawing while zooming, preview capped at 2048 px; not a regression), the marker's battlements (stroke end decided per pixel) and `FS_XCOLOR`'s cold compile (superlinear in body size: marker + watercolour 8–9 s, watercolour alone 0.6 s, marker with one `strokes()` call 1.1 s). Engine anatomy, the proposal (1-px-ramp threshold, per-stroke table, two programs, screen-resolution preview), the four guards that fail today with their prototypes (`docs/media/fotocopia-v2/proto/`, not wired into `tools/`), the phase plan and the nine decisions (taken on 25 Nov 2026). |
| `fx-in-draw.md` | **Paused project (F0 done, F1 next):** FX also in DRAW. Goal, the 8 base decisions, Moisés's answers, the accepted UX (two-face inspector, cards, accordion, reveal, compare), the inventory (FX verdict table, Super Riso heights, usable height per viewport), the composition risks, phases F0–F6 with model and risk, what to test on the iPad and how it was measured. Read it before touching `FXPanel`, the `renderFrame` FX gate or the DRAW PNG export |
| `audit-2026-11.md` | **Closed refactor record (v3.26.6 – v3.26.65).** The Phase 0 audit (monoliths, cut proposals, the brush thickness model measured with the real reducer, the test plan, the phase order, documentation drift) and, appended as they close, the decisions taken (D1–D8) and the result of each phase. The detailed record |
| `media/` | Corporate media (itch.io / devlog covers and screenshots, hooks GIFs, logos, the itch launcher zip) and evidence images (among them `espera-vs-lab-{light,dark}.png`, the canvas wait beside the Lab's, v3.26.116). Not used by the app; files here are public, so nothing private goes in. |

### Dev Tools (`tools/`)

Dev-only pages served by `npm run dev`, never bundled: the app build takes `index.html` and the second build `src/dior-render.ts` (it emits `dior-render.js`, §8, since v3.26.91 `vite.dior-render.config.ts`)
as input. Typechecked by `npm run typecheck` (`tsconfig.json` includes `tools` since v3.17.51 —
before that it only included `src`, and this claim was false), so they break loudly if the
APIs they import change.

| File | Lines | Purpose |
|---|---|---|
| `svg-diff/index.html` | ~30 | Page shell. Open `http://localhost:3000/tools/svg-diff/` with the dev server running. |
| `svg-diff/harness.ts` | ~320 | SVG export fidelity instrument. Reference = `renderFrame` (the HQ PNG pipeline) one layer at a time; candidate = the real `exportAsSVG` output (download intercepted) rasterized by the browser. Both reduced to a binary ink mask; the world→pixel map is **measured** per layer with a calibration square, sub-pixel (area + centroid from antialiased coverage; layers behind 0 are perspective-scaled even in DRAW). Reports structural mismatches (no agreeing pixel within 2 px → immune to antialias).. Frames the SVG with the exporter's own `svgBounds`. `auditGlyphs`: every character of the five text faces exported alone vs Canvas → contour OK / live-text fallback / **bad** (must be 0). Counts live `<text>` apart from masks. `renderReference` takes optional state overrides and an active Move transform (used by `tools/text-check`) |
| `svg-diff/cases.ts` | ~100 | The synthetic scenes of the table (T0–T9 + variants, T26–T28 = isolated groups, incl. the nesting shortcuts: shapes inside holes; optional per-case `scale` = supersampling via `renderScale` for sub-pixel detail like 1-unit taps): eraser alone, overlapping erasers, self-crossing eraser, content over eraser, drawBehind after eraser, symmetry mirror crossing the axis, drawInside after eraser / on an empty layer / followed by drawBehind, tapered tap, uniform brush ends.; text cases T10–T18: each face, several lines, alignments, rotation, eraser and drawInside over text, characters outside the font, live text with an eraser far / on top. T14b and T19–T25 (v3.17.57): stretched, squashed, sheared (rotated + stretched), mirrored H/V with counters, mirrored with eraser, drawInside in stretched+mirrored text, live text mirrored+stretched. T23 caught paper.js returning an empty subtract for one glyph (1 629 px, uncounted; also without the mirror) — 2 px since v3.17.59 |
| `svg-diff/main.ts` | ~110 | Runs every case on load, renders the table + diff images (red = ink only in SVG, blue = ink only in Canvas); a file input adds a real `.dior` scene per layer. Also counts `<mask>`/`<clipPath>` left in each SVG (should be 0 since v3.17.48). Loading a `.dior` applies the same legacy migration as `LOAD_PROJECT` (`lineMode`/`lineThickness` → `brush*`) and runs `auditStrokes`: every uniform stroke alone vs Canvas's round stroke (found a dropped end cap diluted in the whole-scene diff). Result also on `window.__svgDiff` for automated runs. **Run it before and after any change to `exportAsSVG`.** Loads the app fonts (`src/fonts.ts`) so Canvas paints the real faces. Rows with live text are amber (expected, counted apart). `?manual` runs nothing on load (for automation: `captureSVG` patches `URL.createObjectURL` globally, two runs at once collide) |
| `text-check/index.html` | ~30 | Page shell. Open `http://localhost:3000/tools/text-check/` (`?only=gizmo,pick,drawinside,preview,fingerprints`, `?manual`). How to run and criteria: `tools/text-check/README.md` (v3.17.60+) |
| `text-check/ink.ts` | ~75 | Truth for every section: `paintInk` paints with the REAL renderers (`renderTextShape`, plain fills with eraser composite) and returns the alpha raster + ink bounds; `reduce` runs the real `appReducer` (`TRANSFORM_LAYER` / `FLIP_LAYER`) on a one-layer scene |
| `text-check/checks.ts` | ~95 | 1 · gizmo box (`getLayerBoundingBox`) vs painted ink — 5 fonts × plain + deformed by the reducer + stroke+text + eraser; 2 · CINEMA picking as a black box, asked about every painted pixel (2 px tolerance: rotated antialias fringe). Each with a self-test that must fail (box shrunk 3 px; picking a text 10 % smaller) |
| `text-check/pipeline.ts` | ~160 | Through `renderFrame` (svg-diff's `renderReference`): 3 · drawInside fits inside a stretched/mirrored text (after-render = image of before-render under the transform; the pre-v3.17.56 control must misfit); 4 · live Move preview = committed result (0 px); 5 · SHA-256 fingerprints of the legacy fixture loaded by `LOAD_PROJECT`, against a reference fixed in this browser's localStorage (self-tests: two passes agree, +0.001 rad changes one) |
| `text-check/main.ts` | ~55 | Runs the sections, renders the tables, publishes `window.__textCheck`; «Fijar referencia» stores section 5's fingerprints |
| `draw-stress/generate.mjs` + `scene.ts` | ~30 + ~75 | (v3.25.4) `node tools/draw-stress/generate.mjs` writes ten synthetic `.dior` to `tools/draw-stress/out/` (git-ignored): 500/1 000/2 000/3 500/5 000 brush strokes, in 1 layer and in 6. Strokes through the real `strokeGenerators.ts` (70 % tapered / 30 % uniform, 60–150-point spines, thickness 6–40, primary inks), fixed seed; `scene.ts` is bundled in memory with esbuild. ~235 outline points per stroke (6× the example scene's blobs); outlines rounded to 0.01 px so the 5 000 file (40 MB) stays under the 50 MB open limit. Procedure and thresholds (≥ 50 fps @ 2 000, ≥ 30 @ 5 000) in `draw-stress/README.md`, read with the `?perf=1` HUD |
| `draw-stress/harness/*.js` | ~90 / ~95 / ~75 | (v3.25.15, versioned; they lived in the git-ignored `out/`) In-page harnesses, injected with a `<script>` in the dev page. `g1toner.js` (~130, v3.26.106: `__g1Check({ dpr })`, the Lab's G1 — toner staircase — on the VISIBLE canvas: the Lab's toner sheet dropped as a `.dior`, «Flyer punk», Dirt 0, Plana, limit 12 %; README §4 and §14). Super Riso's `markeredge.js` and `labcompare.js`: README §4. `pixcheck.js` (`__pixcheck(label)`): 7 DRAW cases through `renderDrawSnapshot`, seeded (since v3.28.5 unseeded — the render reads no `Math.random`, and `pixcheck`, `pixcheck2`, `__cinemaHash` and `__diorRenderHash` give 0 px between two runs without it), pixels + CPU stored in IndexedDB; `'after'` compares against `'before'` (0 px / SHA-256). `pixcheck2.js` (`__pixcheck2(label)`): 7 branch cases (CINEMA wiggle, wiggle + pixel art, pixel-art taps, Move preview on the example and on text, text scene light/dark) against `'x-before'`; run a warm-up first (fonts). `alphaleak.js` (`__alphaLeakCheck()`): self-contained, no baseline — the pixel-art brush-tap `globalAlpha` leak, tap painted last vs first must match at alpha 255 (same layer at opacity 0.5 and 0.25, and a text-only next layer); fails on v3.25.14. Scenes for the first two: `generate.mjs`. `timelapse.js` (v3.25.17; v3.25.20: sampled frames — first, 25/50/75 % of the drawing, last — with the per-layer cache AND the full re-render, each against the other and against the PNG of the frame's scene; merged case with a layer above; `__timelapseTiming()` compares cache vs full on 60 s / 15 fps / 1920 and the ETA predicted vs actual at 10/50/90 %): `__timelapseCheck()` — last AND mid frame vs the PNG of their scene (same seed): example solid/paper, 2000×6; merged-layer case (appearance by `t`, paint by array, 0 px); a self-check that must fail (painting in `t` order) and a stability check (a session re-rendered without any seed: 0 px since v3.25.18). Since v3.25.18 engine and PNG are compared with every 2D context forced onto the CPU rasterizer (`onCpu`, `willReadFrequently`) and a flat paper: Chrome picks GPU or CPU per canvas by its own state (memory pressure after loading big scenes) and the two backends' antialiasing differs (measured up to 61 levels), so a long-lived session canvas and a later one-shot PNG are only comparable on the same backend; the real texture on the default backend is reported, not judged. `__timelapseTiming()` — 30 s at 1080×1920. `__timelapse({source, framing, long, duration, background})` — the user's drawing (autosave or a `.dior` URL) as an MP4, downloaded and played on the page |
| `draw-stress/legacy/*.js` | ~55 / ~70 / ~55 | One-off harnesses kept for the record, not maintained and not part of any check: `exportcap.js` (drive the export menu and hash the download; cited in the v3.25.21 changelog entry), `exportcheck.js` (export + menu before / after for the ExportPill split), `grainmem.js` (CINEMA HQ hashes with seeded grain + canvas memory of an A4 300 PNG). Versioned as they were on 30 Nov 2026 (they lived in the git-ignored `out/`); their UI texts and selectors are of their time |
| `commit-stroke-golden/generate.mjs` | ~95 | (v3.26.47) Freezes `tests/fixtures/commitStroke.golden.json`: cuts the literal text of the shape-building block out of `StrataCanvas.tsx` (working tree or `--rev`), wraps it with stand-ins for what it closes over, compiles it with esbuild and records the dispatched action. `--check` compares instead of writing. Only meaningful while the block was inline: since v3.26.48 the file no longer holds it and the script says so |
| `handlers-golden/harness.mjs` + `runtime.ts` + `stubs.ts` + `generate.mjs` | ~145 + ~240 + ~10 + ~50 | (v3.26.53, handlers sprint; since v3.26.60 the region starts at the `// --- Event Handlers ---` comment and an esbuild plugin resolves sonner, the analytics facade and `canvas/transformUtils.ts` to `stubs.ts` for every module of the bundle, so the harness follows a handler whose body moved to a module) Runs the pointer / touch handlers of `StrataCanvas.tsx` as they are WRITTEN: `harness.mjs` cuts the literal text of `handleTouchStart … resetGestureState` (plus `MAX_PAN`, `setIsDrawing`, `getActiveZ`) out of the file, keeps its import lines (the pure modules the handlers call are the real ones; only React, sonner, analytics, `StrataContext` and the pixel-scanning `getLayerBoundingBox` are stood in), wraps it in a function whose parameters replace what the component closes over and bundles it with esbuild. `runtime.ts` provides refs with the component's initial values, the real `appReducer` behind `dispatch`, a clock, a seeded `Math.random`, a counting `crypto.randomUUID`, and records per event what was dispatched, `preventDefault`, pointer capture and which refs changed. `generate.mjs [--rev <rev>] [--check]` freezes / compares `tests/fixtures/handlers.golden.json` (frozen with the handlers of v3.26.52). Because the handler text is read from the file, the same harness runs the code before and after a piece of logic moves to a module | Since v3.26.110 `setTimeout` / `clearTimeout` run on the scenario clock: a `tick` fires the due timers and records each as a `timer` trace entry (code without timers leaves none). Since v3.26.111 a `key` step: to `handleStrokeKey` when the revision defines it (an optional handler), then, if not stopped, a keydown to `SHORTCUT` (the DRAW mappings of `useKeyboardShortcuts` a stroke can meet: tool letters, Ctrl+Z / Ctrl+Y); its trace entry adds `stopped` |
| `handlers-golden/desktop-matrix.js` | ~215 | (v3.26.55) In-page desktop matrix of the canvas handlers, no baseline: inject it in the dev page on a fresh canvas and `await __handlersMatrix()` → `{ pass, checks }` (32 checks). Drives the REAL app with synthetic pointer / touch / wheel / keyboard events and reads the Provider's state: the three brush modes, dot, symmetry, blob, draw inside / behind, eraser, micro-stroke, pointercancel, text, two- and three-finger taps, pinch with a moving centre and its cooldown, the still-centre pinch (current behaviour), the Move tool (dead zone, translate, corner, side, rotate, deferred deselect, select-and-drag, drag abandoned by a second finger), undo / redo, Space, wheel, middle button, and CINEMA (double click, orbit pinch and middle button). Needs the render loop alive (it reports `rafAlive`): with the built-in browser pane hidden the rAF is frozen and the gizmo has no handles — then mount the app in a page whose `requestAnimationFrame` was replaced by a timer before `main.tsx` is imported |
| `quickshape/scene.ts` + `generate.mjs` + `svgcheck.js` | ~250 + ~30 + ~55 | (v3.26.110) QuickShape sheet. `node tools/quickshape/generate.mjs` writes `tools/quickshape/out/quickshape-lamina.dior` (git-ignored; open it in the app: layer 1, hidden, holds the strokes as drawn) and prints its checks (exit 1 on failure): every case recognized as its kind through the real recognizer, live stroke, `buildStrokeShapes` and reducer — Ink / Uniform / Tapered × line / rectangle / rotated / square / ellipse / circle at 8 and 24, Blob clean / smoothed / organic, symmetry, the adjustment (turn, scale, line end, angles next to 0° / 45° left as asked) —, the 11 «almost» cases (letters O, l, D, arrow, handwriting, arc, L, triangle, scribble, spiral, zigzag) NOT recognized, and the seam of closed Ink outlines by nonzero winding (no pore). `svgcheck.js` → `await __quickShapeSvgCheck()` in `tools/svg-diff/?manual`: every cell moved to the origin (svg-diff's view is centred there: a cell outside it «passes» empty) and compared Canvas vs SVG; a cell needs ink AND ≤ 10 structural px; self-check: Tapered loops whose spine ends on its start (painted as a tap) must fail. State at v3.26.110: 69 / 71 cells; the two Tapered 8 axis-aligned rectangles give 20–58 px depending on a ¼-px offset (raster registration of thin straight edges, not the seam) — open, see the changelog. Since v3.26.111 rows 8–10 (F2) run the gesture itself (timer captured, `setQuickShapeShift`, `cancelQuickShape`): Shift and the «Forma perfecta» switch → square / circle (box in the shape's frame, or one radius) / line on a multiple of 15°, also adjusted and in Blob; Shift released → the free shape; Esc → exactly the hand samples, then what follows. Self-check: with `perfectQuickShape` disabled the 13 perfect cells fail. State at v3.26.111: 87 / 87 |
| `build-guards/check-build.mjs` | ~90 | (v3.26.91) Last step of `npm run build` (so of the CI before every deploy): fails the build if `build/dior-render.js` stops being self-contained (any import, exports other than `frameOf` / `paletteOf` / `parseDior` / `renderDior`, the Super Riso engine inside, a missing `assets/` file) or if the service-worker precache grows (total > 3.5 MB, a file > 1 MB, an image > 300 KB, any video/audio). A `sw.js` without a Workbox precache (the kill-switch) is reported, not failed. Its functions are tested by `tests/buildGuards.test.ts` |
| `load-timing/*.mjs` + `README.md` | ~45 / ~100 / ~70 / ~25 / ~35 / ~70 / ~100 / ~135 | (v3.26.91) Load and bridge measurement in a real headless Chrome with throwaway profiles (puppeteer-core installed in a temp folder, never in the app): `serve.mjs` (GitHub-Pages-like static server with simulated deploys and a stale `dior-render.js`), `measure.mjs` (cold / warm / update: canvas, poster, video, logo, update toast, MB from the network), `staleopen.mjs` (tab left open across a deploy), `bridge.mjs` (N real «Export › Super Riso ↗» openings, `--restart` = cold Lab shaders), `labstages.mjs` (Lab start-up, time inside WebGL compile/link), `srstart.mjs` (v3.26.95: Super Riso switched on in the app through the UI, then Fotocopia; main-thread blocks and time inside WebGL compile/link, `--cold`), `dioropen.mjs` (v3.27.4: a `.dior` opened through the real loader by a drop; long tasks, main-thread `JSON.parse`, rAF gap, canvas wait; `--second` = another file dropped mid-load, `--throttle`, `--welcome`, `--shot`). Before/after numbers in its README `srexport.mjs` (v3.27.4: «Captura → Alta calidad» through the UI right when a technique appears, or `--at` ms after choosing it, while it compiles; long tasks after the click, frames, the progress modal's texts, `--cancel`, `--headed`, `--nowarm`; also the frames and long tasks of the live view's own wait). |
| `svg-diff/fixtures/text-legacy-v3.17.55.dior` | — | Real `.dior` saved by v3.17.55 (before `textMatrix`): 30 texts, 5 fonts, rotations, 3 alignments, multi-line, grad mode, uniform scale, and layers flipped the OLD way (rotation negated + align swapped). Regression fixture: it must open and render byte-identical (seeded SHA-256 per shape and per layer — method in the v3.17.56 commit); loadable in svg-diff with the file input |

### Tests (`tests/`, Vitest — v3.26.7)

The safety net of the refactor (plan and invariants: `docs/audit-2026-11.md` §3.6, §4, §5). They run the **real** reducer (`appReducer`) and the **real** stroke generators in Node: no DOM, no canvas, no mocks.

- **Run:** `npm test` (`vitest run`; 971 tests in 23 files at v3.27.1 (959 in 22 at v3.27.0; 947 in 20 before the pre-publish round); 937 in 19 at v3.26.117; 917 at v3.26.115 (915 at v3.26.114); 692 in 13 since v3.26.68 (688 at v3.26.66) (663 in 12 at v3.26.63; the handlers suite hung under Vitest on Windows until v3.26.67) — 476 in 10 at v3.26.25, under 1 s of tests, ~1.5 s wall clock). One file: `npx vitest run tests/<file>`. In CI since v3.26.9: a blocking step of `.github/workflows/deploy.yml`, after the typecheck and before the build, so a red test is never deployed.
- **Config:** `vitest.config.ts` inherits only `resolve.alias` from `vite.config.ts` (no PWA plugin, no Tailwind, no build entries; 738 tests in 15 files since v3.26.91); `environment: 'node'`. Vitest 4.1.12, pinned: the last line that declares Vite ^6.0 (5.x needs Vite ≥ 6.4). Adding it leaves the production build byte-identical.
- **Typecheck:** `tsconfig.json` includes `tests`.
- **What they do NOT cover:** pixels, WebGL, iPad. That stays with the browser harnesses of `tools/` above. Gestures: since v3.26.53 `handlers.characterization.test.ts` runs the canvas handlers through scripted pointer / touch events in Node (what each event dispatches and which refs it changes); WHEN the browser delivers an event, React's timing and the real DOM stay with `tools/handlers-golden/desktop-matrix.js` and the iPad.

| File | Lines | Covers |
|---|---|---|
| `superRisoExportWait.test.ts` | ~165 | (v3.27.4; v3.27.8: a recording of the live canvas is cancelled, once, by a Super Riso failure while it lasts or still pending when it starts, and the failure says `inExport`) The export wait with a stand-in «is it ready?» and fake timers: which exports carry Super Riso; runs inside the call when not involved (engine not even asked) or ready; not ready → waits, publishes it and runs once; Cancel and «abandoned» never run it; a failure while waiting cancels and marks the pending failure `inExport`; gives up after `GIVE_UP_MS`; a wait left behind is cancelled by a new one. v3.28.4: the panel changed during the wait → the frames render with the FX of the click and the rest of the live state (`fxAtClick`), and the export effect of `StrataCanvas.tsx` uses it for PNG, PNG sequence and GIF (read from its source). Not covered: the MP4 and the pixels |
| `exportDeterminism.test.ts` | ~105 | (v3.28.5) Two exports of a drawing are the same file, with `Math.random` free: the ink texture and the grain noise are the same on every call without reading it (the ink texture = mulberry32 under seed 1, the Lab's; ×2 upscales the same one); the grain jitter and the grunge step of the same exported frame record the same context calls, and another frame differs (the instrument sees it); the particle field starts the same. Not covered: a whole `renderFrame` (browser: two PNG of the example in Cine «Plana» with Super Riso → same SHA-256) |
| `exportMilestone.test.ts` | ~45 | (v3.28.8) The export counter: across 200 exports only the 5th and the 25th are milestones; it continues from the stored count; a damaged value starts from zero; blocked storage never shows a milestone and never throws |
| `superRisoExportEngine.test.ts` | ~90 | (v3.28.3) The lifetime of the export engine with stand-in engines: the same PNG 10 times renders on 10 engines, each new and destroyed after its frame; the frames of a GIF / PNG-sequence share one, destroyed after the last; an export left half-way does not lend its engine to the next one; the engine that prepares the programs never renders and outlives the exports. Not covered: the pixels (browser check on native D3D11, `docs/informes/2026-12-07-exportacion.md`) |
| `superRisoFailure.test.ts` | ~145 | (v3.27.4) Super Riso failures. Store: the first failure stands until taken, taking clears it and bumps nothing, the epoch grows per failure, kinds, the export watch (`inExport`), a failure ends «preparing», the lost-context grace with fake timers (restored in time → nothing; lost for good → `context`; lost in the background → only counts on screen). **The real `createEngine` on a stand-in WebGL2 context whose programs do not link**: `SuperRisoShaderError` at the first use with zero draw calls; the same stand-in with programs that link draws (the control) |
| `i18nParity.test.ts` | ~190 | (v3.26.114) **ES / EN parity: no visible text without its two keys.** Dictionaries: same keys, none empty or written twice, same `{params}`, and a Spanish value identical to the English one has to be listed (`SAME_IN_BOTH`). Code: every key it names exists, built keys (`t(`a.b.${x}`)`) start like a real one, no orphan key (v3.26.115: every key is named whole or starts like a built one), no literal visible text in any file of `src/`, and `shortcut` strings spell only `Ctrl` / `Shift` / `Space` as words. Files outside the product UI (`SKIPPED_FILES`) and strings that stay literal (`EXCEPTIONS`) carry a reason, and a stale entry fails. The scan is checked against a planted case of each rule and a clean snippet. **What it cannot see:** a one-word, unaccented string that reaches the screen through a variable or helper whose name says nothing about text (`return 'Soft'`); which variant of a built key exists, or an unused one inside such a family (only the prefix is checked); whether a translation is good, or names a thing as its button does; `index.html` and `manifest.webmanifest` (static, English) |
| `helpers/i18nScan.ts` | ~215 | (v3.26.114) The scan of `i18nParity.test.ts`: parses each file with `@babel/parser` and reports by rule: JSX text, strings in JSX expressions, text attributes (`title`, `aria-label`, `tooltip`…), text-named properties and variables, toasts / dialogs / DOM text / `fillText`, an exception `.message` inside a toast, language ternaries, `toLocaleString()` without the app's language, and any other string that reads as a sentence or has Spanish characters. Skips imports, types, `console.*`, thrown errors, class lists and style values |
| `helpers/fixtures.ts` | ~120 | Spines, `stroke()` (mirrors what `handlePointerUp` stamps), `richState()` (3 layers, thickness 10 / 30 / 50), measures (`spanY`, `maxDiff`, `looks`), `diorOf()` (the real `buildDiorData`, back from JSON) |
| `helpers/actions.ts` | ~120 | `CATALOGUE`: one entry or more per reducer action, with a payload that does something on `richState(1)` |
| `helpers/commitStrokeCases.ts` | ~75 | The 46 cases of `commitStroke.test.ts`: the slice of `AppState` that builds a shape plus the pointer samples. Self-contained (no React): the golden generator bundles it |
| `helpers/handlerScenarios.ts` | ~335 | The 194 scripted gestures of `handlers.characterization.test.ts` (125 since v3.26.63; the 12 `flat/*` of the flat front view since v3.26.72, frozen with the handlers of v3.26.71; 2 more `flat/*` since v3.26.81, frozen with the handlers of v3.26.80: a second finger takes a one-finger pan over as a pinch, a palm landing under a Pencil pan does not re-seed it) (pointer and touch events on a 1000×800 stand-in canvas): strokes in every tool, micro-strokes, pan (middle button, Space), two- and three-finger taps and pinch with their thresholds, CINEMA orbit, the CINEMA double click, and the Move tool (selection table, handles, dead zone, abandoned drags). Pure data: the golden generator bundles it | The 13 `quickshape/*` (v3.26.110) were frozen with the handlers of v3.26.109 in a test-only commit; QuickShape changes 9 of them. The 15 of v3.26.111 (Shift, Esc, B / M / Ctrl+Z mid-stroke, Ctrl+Z after, the «Forma perfecta» switch) were frozen with the whole tree of v3.26.110; v3.26.111 changes 12, the other 3 (Esc before a snap, Ctrl+Z after a stroke, the switch with «Formas al mantener» off) stay. The 10 of v3.26.113 (a «U» with Blob: snap, adjust, Shift, Esc, «Forma perfecta», smoothing + symmetry; the «U» with no pause; a «C» and an «L» with Blob; the «U» with Ink) were frozen with the whole tree of v3.26.112; v3.26.113 changes the first 6, the other 4 stay Since v3.26.117, 17 `quickshape/tap-after/*` (a one-finger tap after releasing a snapped shape), frozen with the handlers of v3.26.116, where that tap was a discarded finger micro-stroke |
| `layerInk.test.ts` | ~115 | (v3.27.9) `layerHasInk` and `CLEAR_DRAW_MODES` with a bounding-box stand-in for the pixel scan: new layer, draw, erase all (modes back to normal, shapes kept), undo / redo, half erase, thin stroke left, per-layer judgement, cache, same-state no-op |
| `reducer.smoke.test.ts` | ~60 | The 96 actions (since v3.27.9: `CLEAR_DRAW_MODES`; 95 since v3.26.117; 94 since v3.26.111; 93 since v3.26.110, 91 since v3.26.25) run on a state with content, alone and chained, without throwing. Reads the `case` names from wherever `appReducer` lives, so a new action without a catalogue entry fails |
| `strokeGenerators.golden.test.ts` | ~145 | 6 spines × tapered / uniform / ink × thickness 1 / 20 / 70 against `fixtures/strokes.golden.json` (tolerance 1e-9). Guards Ink's `_inkSmoothPass` ×3 weight 0.3 (through the output: it is not exported) and the curved densify: slow stroke equal to the frozen pre-v3.26.4 reference (`fixtures/ink-slow-pre-3.26.4.json`, generated with the generator of commit `8adfc50^`), fast arc within 1 px of the curve (4.96 px with the old chords), point-count formula |
| `history.characterization.test.ts` | ~205 | Hybrid undo contract: a 24-gesture session undone and redone step by step (I1, I2), a layer's pair only moves with its own restyle (I3, v3.26.3), view state never in a snapshot (I13), cap of 50 (I14) |
| `brush.characterization.test.ts` | ~380 | Thickness model: a resize scales the stored thickness in the three modes, geometric mean for a per-axis stretch, stored exact (D3, D4, I6), restyle touches only its layer's regenerable strokes (I7), pure selection (I8), one drag = one step and none when it ends where it started (I9, G6), restyle at the same thickness (I10), move / flip are isometries and carry the eraser polygon (I12, H8), an Ink stroke keeps its pattern through move, rotate, flip and resize (G5), the mode button keeps each stroke's thickness. At ~380 lines: new brush tests go to another file |
| `mixedThickness.test.ts` | ~180 | «Mixto» (v3.26.23): how a thickness is shown, which layers are mixed (merge, resize, save / load; 30 and 30.45 are not), the slider unifies in one undo step and undo brings back each stroke's thickness and the pair in force, the mode button does not unify, a new stroke on a mixed layer |
| `proportionalScale.test.ts` | ~175 | Proportional scale of a «Mixto» layer (v3.26.25): ratios between strokes kept (1e-9, also with a merge's non-whole thicknesses), k on the thickness at the start of the gesture, mode / Ink seed / `inkMirrored` kept and outline regenerated, only the active layer, kMin / kMax at both ends and on a layer already past 70, one gesture = one step, exact undo and the pair in force, k = 1 leaves no step, a new stroke at pair × k, the lock out of the `.dior`, the history and `isDirty` and kept across a load, unify mode identical with the lock either way |
| `layers.characterization.test.ts` | ~285 | Navigation never leaks a layer's thickness (I4), `ADD_LAYER` / `NEXT_LAYER` semantics (a new layer takes the active layer's pair, G8), delete / reorder / duplicate remap, merge scales outline + spine + `brushThickness` together (I5) |
| `images.test.ts` | ~140 | (v3.30.0) Imported pictures through the real reducer: where they land, one undo step, pixels outside the history, no free layer, background removal step, corners stay a parallelogram under Move + flip; `.dior` round trip (only used pictures written, damaged ones left out); `sceneInks` takes their colours; `removeBackground` (edge cleared, enclosed paper and ink kept, busy edge refused, self-check) and `measureInks` |
| `isDirty.test.ts` | ~185 | Every action that changes what `buildDiorData` writes marks `isDirty`, except an explicit list with its reasons: by design (load, save, new canvas, automatic CINEMA init), drag previews (the gesture's commit decides) and «where the user is» (`SET_TOOL` and walking between layers: the file carries the active tool and the active layer's brush pair, but nothing was edited). H1 closed in v3.26.8 |
| `analyticsNames.test.ts` | ~35 | (v3.26.108) `analytics/eventNames.ts`: `app_` prefix and key parameter, the unsent duplicate, and that an `exception` name never carries the message |
| `errorReporter.test.ts` | ~175 | (v3.26.66) `analytics/errors.ts`: ≤100-char description, path / URL / query cleaning, signature dedupe, cap of 10 per session, every noise filter, device class, and that a failing `send` / context / junk input never propagates |
| `commitStroke.test.ts` | ~50 | «Pointer samples → shape» (v3.26.48): `canvas/commitStroke.ts` against `fixtures/commitStroke.golden.json`, the output of the inline block of `handlePointerUp` frozen BEFORE the cut (v3.26.47, by `tools/commit-stroke-golden/generate.mjs`). 46 cases from `helpers/commitStrokeCases.ts`: brush in the three modes with 1 / 2 / many samples, plain and mirrored; blob and eraser with smoothing, zoom padding and symmetry; draw inside / behind; layer z. Exact comparison. Checked when written: a planted change in the 1-sample padding (6 cases) and in the small-shape offset (10) both fail. Never regenerate the fixture from the extracted module. H11 (v3.26.52): the fixture still records the pre-fix mirrored eraser; for the 4 eraser-with-symmetry cases the test expects that polygon mirrored, and checks points / polygon are the mirror image of the original's (the 8 fail without the fix) |
| `quickShape.test.ts` | ~295 | (v3.26.110) QuickShape: the recognizer on synthetic strokes sampled like the handler (clean, noisy, overshooting, rotated, near-square / near-circle, turning sense) and the «almost» cases that must give `null` (letters O / l / D, arrow, handwriting, arc, L, U, triangle, scribble, spiral, zigzag, a line for Blob, a shape too small on screen); the output geometry (spacing ≤ step, exact corners, seam and overlap, turning sense); the live stroke (closed spines never end on their start — a Tapered one would be painted as a tap —, also from a corner); the adjustment (no jump, line end, centre pivot, uniform scale, and no magnet: from a straightened snap a line reaches 2° / 43° / 88° / 91° and a rectangle or ellipse 0.2° / 3° / 86° exactly); `ADD_QUICKSHAPE` (two steps, undo → hand, redo, symmetry pairs); and the perfect form (v3.26.111: square, circle, lines to 15° with start and length kept, never accumulated over the adjustment) |
| `quickShapeBlob.test.ts` | ~100 | (v3.26.113) Blob's closing chord: the «U» in four orientations and at 20°, clean and by hand, both turning senses → rectangle; the same «U» → null with Brush; unequal or splayed arms, «L», «V», horseshoe, a «C» open 120° or more, half ellipses and arcs → null; 300° of a circle → circle; closed and overshot strokes read the same as with Brush |
| `helpers/quickShapeStrokes.ts` | ~40 | (v3.26.113) The synthetic strokes of the two QuickShape test files (`sample`, `rotate`, `rectPath`, `ellipsePath`), moved out of `quickShape.test.ts` unchanged |
| `handlers.characterization.test.ts` | ~125 | Pointer / touch handlers of `StrataCanvas.tsx` (v3.26.53): the literal handler text of the working tree, run by `tools/handlers-golden/harness.mjs` through the 125 gestures of `helpers/handlerScenarios.ts`, against `fixtures/handlers.golden.json` (trace per event: actions dispatched, `preventDefault`, pointer capture, refs changed; final state). Frozen with the handlers of v3.26.52, so it stays untouched while their logic moves to modules. Plus readable anchors on the thresholds (micro-stroke > 2 samples, tap < 300 / 250 ms, pinch when the centre moves > 10 px, zoom 0.5–3, 150 ms cooldown, Move dead zone and deferred deselect, double click 300 ms / 40 px) and `[COMPORTAMIENTO ACTUAL · pinch con el centro quieto]`. Does not cover event delivery, React timing, the RAF or the real `getLayerBoundingBox` |
| `dior.roundtrip.test.ts` | ~360 | `buildDiorData` → JSON → `LOAD_PROJECT` (I11), the 30 keys of a `.dior`, the additive fields of v3.26.22 with and without them in the file (`layerBrushSettings`, `inkSeed`, `inkMirrored`; G7), the autosave holding the same fields as the file (`buildDiorFields`, v3.26.19), migration of old files, the `tool` value by generation of the file (current v2, a real v3.17.55 file, autosave, pre-v2.3.0), «loading B after A inherits nothing from A» |
| `flatView.test.ts` | ~95 | (v3.26.71) Flat front view: `isFlatView` / `flatViewCamera`, the preset dirties and survives a `.dior` round trip (unknown preset → default), the default stays *forward*, the tick is static and ignores the handheld while time and Stop Motion run; «Centrar vista» fits the Formato through DRAW's camera in the flat view and through `state.camera` elsewhere (v3.26.73). Pixels: `tools/draw-stress/harness/flatcheck.js` v3.26.80: distortion — activation, centre and normalisation with/without Formato, screen ↔ PNG Formato equivalence from layers 0 / 3 and in animation, the formula, and the monotonic limit swept over the panel's whole range (intensity −1…1 × focal 24–300 mm × 5 rays × 60 half-frames: 4,8 M points, never folds; the unlimited formula is caught folding). |
| `buildGuards.test.ts` | ~60 | (v3.26.91) The build guards of `tools/build-guards/check-build.mjs` fail on what production served up to v3.26.87 (`dior-render.js` re-exporting hashed chunks; the 4.3 MB precache with the 1.6 MB logo), on a dynamic import, a missing or extra export, a missing asset, the Super Riso engine inside, a video in the precache; pass the self-contained file and the 2.8 MB precache; read the Workbox manifest and skip the kill-switch |
| `historyShortcut.test.ts` | ~55 | (v3.27.3) `historyShortcut`: Ctrl/Meta+Z undoes, +Shift+Z redoes and does not undo, Y redoes, Alt/other keys no; the global handler stands down in an input / textarea |
| `thumbCachePrune.test.ts` | ~60 | (v3.27.0) Pruning of the gallery's thumbnail cache with fake dates: > 90 days out, exactly 90 kept, above 2000 the least recently used, the 2000 counted after the old ones go |
| `recentPick.test.ts` | ~125 | (v3.27.10) A recent with no handle, with `useGalleryActions` running for real (React, i18n, sonner and the IndexedDB modules stood in): Files icon only where there is no single-file dialog; a press asks the picker with the card's name and shows no toast; several chosen → the card's one opens, `.txt` not remembered; the next card of a chosen file opens with no picker (size mismatch asks again); handle / `File` cards unchanged |
| `superRisoXerox.test.ts` | ~70 | (v3.28.0) Fotocopia, pure data (no WebGL): `sanitizeXerox` keeps `mode: 'grain'` and `scan` (missing → .3, unknown mode → `line`, clamped 0–1); the «Foto fotocopiada» style applies, resets `scan` and is recognised; `xeroxParams` — Line and Screen at the defaults carry `tone` 0 / `body` 0 / `gfine` 0 / `soft` .05 and the scanner of always; Grain gives 4.5 / .5 / 1 and the fine stretch of the slider (.015 mm + `gfine` 1 at 0 %, .035 mm at 30 %, .14 mm at 100 %); «Escaneado» to .20 mm and .75 at 100 %, noise 0 at 0 % |
| `galleryExternalOpen.test.ts` | ~55 | (v3.27.0) A drop / OS launch with the gallery open: `dropAllowed` (welcome or gallery alone → yes; another dialog or an export → no) and `openFromOutside` (the gallery is closed before the loader runs) |
| `diorLoad.test.ts` | ~175 | (v3.27.4) Opening a `.dior` off the main thread. Core: the pieces put back together equal `JSON.parse` for any piece size, a shape is never cut, the readable count follows `LOAD_PROJECT`'s rule, what is not a project is one `invalid`. Loader with a stand-in worker: result + worker ended + canvas wait until `done()`, a second load aborts the first (late messages ignored, one wait throughout), `invalid` vs `read`, main-thread fallback when the worker cannot start or fails half way, the «slow» flag (from 1 s, inherited, cleared) |
| `launchConsumer.test.ts` | ~145 | (v3.27.1) The OS launch into the open window: one consumer, last launch wins (also over a slow read), one file opens / several are shown, the last one waits without a subscriber, and «Cambios sin guardar» / «Save first» with a new launch |
| `diorName.test.ts` | ~30 | (v3.27.0) The name a file opens with: `diorNameFromFile` strips `.dior` / `.dior.json` / `.json` and the date of a download, round trip with `projectFileStem`, 100 characters |
| `dior.damaged.test.ts` | ~110 | `LOAD_PROJECT` against damaged files (v3.26.20): twelve kinds of entry that cannot be drawn are left out, the healthy strokes around them stay identical and their layer can still be moved, transformed, flipped, re-styled, merged and saved; damaged spines and eraser polygons; hidden / pinned layers and render modes filtered; the two real files of the repo (the v3.17.55 `.dior` and the example scene) lose nothing |

**`[COMPORTAMIENTO ACTUAL · …]` in a test name** = it pins what the app does today, pending the decision or fix the tag names. One is left since v3.26.53: the pinch with a still centre, read as a two-finger tap (`handlers.characterization.test.ts`; to be characterised on an iPad). H1, H6 and H7 were pinned until v3.26.8 fixed them, and I6, G1, G3–G8 and H8 until the thickness model of v3.26.22–3.26.23. It changes only in the commit that takes that decision, and the change must be visible in the test's diff.

**The golden references are not regenerated to make a test pass.** `DIORAME_WRITE_GOLDEN=1 npx vitest run tests/strokeGenerators.golden.test.ts` rewrites `strokes.golden.json` and is a deliberate decision to change the reference (a change of stroke style approved by Moisés). `ink-slow-pre-3.26.4.json` is frozen: never regenerate.

**Checked when written (v3.26.7), each fault planted in `src/` and reverted:** `_inkSmoothPass` weight 0.3 → 0.31 fails 15 tests (12 Ink goldens + the 3 frozen); `restoreLayerBrushSettings` returning the snapshot's pairs fails 2 (I3, pure selection on a layer without regenerable strokes); `LOAD_PROJECT` dropping a field (`locked3DLayers`, `pointOfInterest`, `layerGradParams`) fails 4–5 of the round trip.

### Render Pipeline Architecture

**Pattern: "caller orchestrates, modules are pure"**

- `StrataCanvas.tsx` — manages the React lifecycle and refs. Calls `renderFrame(ctx, buildRenderContext())` on every animation frame.
- `renderPipeline.ts` — pure orchestrator. Receives `RenderContext`, sequences all render phases, never touches React refs or closures directly.
- `canvas/*.ts` modules — pure functions receiving typed parameters. Never import React hooks or access component state directly.

**Core types exported by `renderPipeline.ts`:**

| Type | Purpose |
|---|---|
| `RenderContext` | Bundle of all refs, state snapshots, frame-persistent refs, canvas refs, and overrides |
| `PerFrameComputed` | Values computed once per frame and shared across all layer render calls |
| `TransformRefState` | Per-ref transform state for the current frame. Shared with `StrataCanvas.tsx` (its `transformRef` imports it, so the two can't drift). `layerBB` is `… \| null` — null means "no bounding box for the active layer" and makes `drawGizmo` early-return |

**RenderContext overrides:**

| Override | Effect |
|---|---|
| `renderZsOverride?` | Forces an alternative layer order (used by Move tool) |
| `skipLiveStroke?` | Omits live stroke rendering |
| `skipCinematicOverlays?` | Omits particles and cinematic overlays |
| `exportFrame?` | `{ index, count, fps }` of a GIF / PNG-sequence frame (v3.17.74): Super Riso's reprint seed and the export instance's lifetime |

**5 frame-persistent refs in StrataCanvas:**
`accumulatedTimeRef`, `accumulatedHandheldTimeRef`, `lastTimeRef`, `wiggleFrameRef`, `shapePatternRef` — migrated from `let` in useEffect closure to component-level `useRef` in v3.0.0.

**`renderFrame` phase sequence:**
[idle-skip in DRAW: `idleGuard.shouldRender` before the call, v3.25.10] → throttle → quantize cam → FL/focus → buffers → [Super Riso `beginSuperRisoFrame`, only when on] → background → viewport → layer loop → post-processing (Super Riso in the `applyRisoV2` slot) → overlays → cinematic tick

### Isolated Groups (`Shape.group`, v3.24.0)

`group?: string[]` is the chain of isolated groups a shape belongs to, outermost first; absent = top level. Purely additive: older `.dior` files do not change, and `LOAD_PROJECT` keeps the field (`...rest`). Consecutive shapes sharing `group[depth]` are one group. Created only by `MERGE_LAYER_DOWN`; no shape creator sets it, and every reducer that transforms shapes spreads it along.

**Render:** `paintShapeRun` paints a group on a clean pooled canvas with the usual per-shape logic and lands it on the parent with source-over, alpha 1. **SVG:** `resolveRun` in `svgGeometry.ts` does the same with geometry; the group's pieces enter the parent's sequence as ordinary pieces, under later erasers and drawInside.

**Cost:** one full-canvas `drawImage` per group per frame, on the layers that have them, at most one pooled canvas per depth. On the iPad's TBDR GPU each group is one more full-screen pass; not measured there. A layer without groups: same bytes (SHA-256 with seeded `Math.random`, 1× and 2×) and same time (8.3 vs 8.4 ms) as before. Repeating duplicate + merge deepens the nesting without limit: real, but unlikely.

| Consumer of a layer's shapes | Verdict |
|---|---|
| `renderLayerBody.ts` (live pipeline) | Adjusted: `paintShapeRun` |
| `transformUtils.ts` `getLayerBoundingBox` (gizmo, Move grab, `frameOf`) | Adjusted: it composites with eraser and drawInside, and a group eraser would shrink the box over B's ink |
| `pickLayerAtPoint.ts` (CINEMA picking) | Adjusted: an eraser in a group only cancels that group |
| `svgGeometry.ts` (SVG export) | Adjusted: `resolveRun` |
| `drawSnapshot.ts` (DRAW PNG, HQ ×2) | Inherits (`renderFrame`). The pool resizes to the physical size |
| `animationExportRender.ts` (GIF, PNG sequence) | Inherits (`renderFrame`) |
| Onion skin | Inherits (`renderLayer`) |
| `projectThumbnail.ts` | Inherits (`renderDrawSnapshot`) |
| `timelapse.ts` (v3.25.17) | Inherits (`createRectSession` → `renderFrame`). `sceneAt` keeps array order, so a group cut by k stays contiguous; verified 0 px on a merged layer with eraser + drawInside |
| `diorRender.ts` / `dior-render.js` | Inherits (`LOAD_PROJECT` + `renderDrawSnapshot` + `getLayerBoundingBox`). No contract change, no page side effects |
| `.dior` and autosave (`diorPayload.ts`, `useAutoSave.ts`) | Inherits: shapes are saved whole |
| `svgExport.ts` `svgBounds` | No effect: bounds, no compositing |
| `isLayerEmpty`, `LayerRow.tsx`, `LayersPanel.tsx` | No effect: «has a non-eraser shape» |
| Move hit-testing (`moveGizmoInteraction.ts`) | No effect: tests the gizmo box, which comes from `getLayerBoundingBox` |
| Waypoints (`StrataCanvas.tsx`), `useExportFlow.ts` | No effect: centroids and counts |
| Super Riso (`sceneInks.ts`, `xeroxMarkers.ts`, `stencilScene.ts`) | No effect: reads colours and usage from shapes; the image comes from `offCtx` |

### CINEMA Framing (POI) — Invariants

The double-click framing point (`state.pointOfInterest`) went through several
rounds of "fixed" that weren't (v3.17.17 → v3.17.25) before the real bug was
found. The invariants below exist to stop that from happening again — every
one of them was violated at some point, silently, while every automated check
in play kept passing.

**1. `state.camera` is FROZEN once CINEMA starts — by design, not by bug.**
`ControlsV2` dispatches `UPDATE_CAMERA` once on entering CINEMA and never
again. The cinematic tick (`renderPipeline` phase 5) moves the camera every
frame by writing `rc.cameraRef.current` directly — it does NOT dispatch,
on purpose: dispatching every frame would mean a React re-render every frame
for the whole CINEMA animation loop, to move a value nothing in the render
tree needs as state. So `state.camera` is correct in DRAWING and stale from
the first tick onward in CINEMA. **Any code path that needs the real camera
while in CINEMA must not read `state.camera` — read `drawnFrameRef` (next
point) or `cameraRef` with the frame-timing caveat in point 3.**

**2. `renderFrame` stamps `drawnFrameRef` with the optics ACTUALLY used to
draw the current frame — camera, `focalLength`, `viewZoomOffset`, and (for
`arc`/`orbit`) the pivot POI and `arcPivotScale`. This looks redundant with
`cameraRef` and is not — do not remove it.** It is written after
`quantizePixelArtCamera` and after the `zoom` preset's focal-length override,
so it is the exact numbers the frame on screen was painted with, not an
approximation of them. `DrawnFrameOptics` (type in `renderPipeline.ts`) is
the contract; `unprojectCinematicPoint`'s correctness for a POI click depends
on every field of it being sourced from here, never recomputed from `state`.

**3. The cinematic tick runs AFTER drawing (it is phase 5, the last phase of
`renderFrame`).** So by the time a frame has finished rendering,
`cameraRef.current` already holds the NEXT frame's camera, not the one on
screen. This is the reason point 2 exists: reading `cameraRef` directly from
a click handler is one frame stale (irrelevant at ~1-2 units of drift for
most presets, ~98 units of Z per frame for `twist` — enough to matter).
Stamping mid-frame, before the tick runs, is what removes the lag instead of
bounding it.

**4. The `zoom` preset overwrites `focalLength` every frame** with an
exponential sweep (1250 → 40000, `renderPipeline.ts` right before the
`drawnFrameRef` stamp). `state.focalLength` never learns this value — it
still holds whatever the user set in the FX panel. Un-projecting with
`state.focalLength` during `zoom` is invisible in the math (both numbers are
"a focal length", nothing type-checks the mismatch) and produces 40-90 units
of world-space error depending on where in the sweep the click landed.

**5. ⚠️ THE POI MARKER (`drawPoiMarker.ts`) CANNOT VALIDATE THAT FRAMING IS
CORRECT — this is the point that actually cost the most time, so read it
twice.** The marker is drawn AT the POI, projected through the exact same
forward projection that moves the camera toward that POI. Camera converges to
POI, marker sits at POI: the two will coincide by construction, forever,
regardless of whether the POI itself is the right point. The marker measures
**the render pipeline's self-consistency**, not whether the double-click
picked the pixel the user actually touched. The same failure shape sank a
verification pass twice in this project's history:

- The marker (v3.17.22) shipped as "the instrument" and drew a perfectly
  stable dot through three later commits (v3.17.23/24/25) while the framing
  underneath it was still wrong in 8 of 11 CINEMA presets.
- A 4,140-combination round-trip test (`unprojectPoint.ts`, v3.17.17) reported
  zero error the whole time for the same reason: it fed the SAME camera to
  both the forward projection and the inverse. That is a test of the algebra
  being self-consistent, not of the algebra matching what was drawn.

**The only test that actually catches a framing bug feeds the two directions
from DIFFERENT sources**: project a known world point using the LIVE camera
from a running `computeCinematicTick` loop (not a value you hand-picked), then
un-project the resulting screen pixel through the exact production code path
(`StrataCanvas`'s double-click handler logic, or an equivalent that reads
`drawnFrameRef` the same way), and check the point lands back inside the
original shape in world space. If both sides of a test can be traced to one
shared camera variable, the test cannot fail even when the feature is broken.

**6. The `arc`/`orbit` pivot has NO circular dependency on the POI being
computed — it was documented as one (v3.17.20) and that was wrong.**
`transformPoint` shifts every screen point by `(idealCamera − POI) ×
arcPivotScale` on those two presets. The POI in that formula is the one
ALREADY in `state` when the frame was drawn (captured in `drawnFrameRef`) —
never the new POI a click is about to produce. Since the old POI is fully
known at click time, undoing the shift is one subtraction before calling
`unprojectCinematicPoint`, not an iterative solve. `orbit` shifts both X and
Y; `arc` shifts X only. Both must subtract the handheld shake from the camera
first (`camera − shake`) to recover the ideal camera the forward pass pivots
around, mirroring what `transformPoint` does.

### Type Checking & CI Gate (v3.16.x)

`tsconfig.json` (raíz) + script `npm run typecheck` (`tsc --noEmit`). `strict: false`
con **6 de las 8** flags de `strict` activadas sueltas (ver comentario en el propio
`tsconfig.json` para el porqué de cada una). Las dos que faltan no son deuda:
`strictFunctionTypes` choca con un desacople deliberado (`AnimationRecordOptions.dispatch`
en `exportHandlers.ts`) y `strictPropertyInitialization` es inaplicable — no hay ni una
clase en el codebase.
`vite build` NO comprueba tipos — esbuild los descarta sin mirarlos. `npm run
typecheck` es la única comprobación de tipos que existe en este proyecto.

**A partir de v3.16.10, `.github/workflows/deploy.yml` corre `npm run typecheck`
entre `npm ci` y `npm run build`, sin `continue-on-error`.** Si `tsc` falla,
el job entero falla — ni `Build` ni `Deploy` se ejecutan, y no se sube nada a
GitHub Pages. Es fallo duro a propósito: la única red automática antes de que un
cambio llegue a producción.

**Entorno del workflow (v3.17.64):** `runs-on: ubuntu-24.04` fijado (no `ubuntu-latest`,
que migra a 26.04 desde el 19-oct-2026: el deploy de producción no cambia de sistema
sin decisión), Node 24 (el mismo que el desarrollo local; Node 20 está en fin de vida),
`npm ci` (determinista con `package-lock.json`; falla si el lock no cuadra con
`package.json`), acciones en majors que declaran Node 24 (`actions/checkout@v7`,
`actions/setup-node@v7`, `peaceiris/actions-gh-pages@v4`) y `workflow_dispatch` para
relanzarlo a mano. Pages sigue en modo «rama gh-pages»: el `CNAME` viaja en el build.

**Para diagnosticar un fallo de CI**: correr `npm run typecheck` en local
reproduce EXACTAMENTE lo que hace CI — mismo comando, mismo `tsconfig.json`,
misma versión de `typescript` (fijada en `package.json`/`package-lock.json`, no
"latest" en el runner). Si pasa en local, pasa en CI.

---

## 11. What NOT To Do

This section is critical. These actions are **forbidden**:

### Code Changes
- **No Ungated Changes to the StrataCanvas.tsx Core**: RAF loop, `buildRenderContext`, refs↔render sync and live-stroke timing need an explicit GO. The handlers take normal discipline — the old "never add lines" rule described the pre-v3.0.0 file. See CLAUDE.md § "Tocar StrataCanvas.tsx"
- **No Large Refactors**: Do not rewrite entire files or systems
- **No Speculative Optimization**: Only optimize proven bottlenecks
- **No Experimental Features**: Every feature must be justified and tested
- **No Dependency Bloat**: Avoid adding new libraries unless absolutely necessary
- **No Breaking Changes**: Existing behavior must remain identical

### Protected Behaviors (do NOT modify)
- Eraser tool logic
- Draw Inside / Draw Behind compositing
- Clipping / composition / rendering pipeline
- Isolated groups (v3.24.0) do not change the logic of eraser, drawInside or drawBehind, only their scope: what is inside a `Shape.group` reaches only that group
- Undo/redo follow the HYBRID contract (v3.11.3): brush/palette selectors display document properties — when changing them restyled/remapped shapes it is a content op (undo step; selector travels with undo/redo), when it changed nothing it is a pure selection (no step; last-writer-wins onto the current snapshot). `hiddenLayers` and `locked3DLayers` are pure view state, never in `HistorySnapshot`; since v3.24.1 UNDO/REDO reassign `hiddenLayers`, `locked3DLayers` and `postProcessing.focusTargetLayer` by CONTENT (`utils/remapViewLayers.ts`) and they stay out of the snapshot. Limits: a hidden or pinned layer deleted or merged away comes back visible/unpinned (nothing recorded it), and an empty layer keeps its index. Do not revert to the 3.7.3 (always-travel) or 3.11.2 (never-travel) models — both failed in production

### UX Changes
- **No Hidden Complexity**: Every interaction must be transparent
- **No Mode Confusion**: Users should always know what mode they're in
- **No Inconsistent Shortcuts**: Keyboard shortcuts must be memorable and conflict-free
- **No Palette Bloat**: Do not add more than 2-3 palettes

### Performance Violations
- **No Frame Drops**: Changes that cause stuttering are reverted
- **No Synchronous Heavy Operations**: Use async/deferred for file I/O, exports, etc.
- **No Unbounded Memory Growth**: History, particles, and caches must have limits

### Visual Violations
- **No Dark Patterns**: UI must be honest and straightforward
- **No Cluttered UI**: Less is more — every UI element must earn its space
- **No Accessibility Regressions**: Tooltips, shortcuts, and focus states must remain functional

---

## 12. Collaboration Rules

### How to Propose Changes
1. **Start with "Why"**: Explain the problem being solved
2. **Show, Don't Tell**: Provide mockups, examples, or prototypes
3. **Measure Impact**: Quantify performance, UX, or visual improvements
4. **Respect the Baseline**: Changes must not break existing functionality

### Change Workflow
1. **Small Commits**: One logical change per commit
2. **Incremental Testing**: Test after every small change
3. **Reversibility**: Changes must be easy to undo if issues arise
4. **Conservative Cleanup**: Only remove obvious dead code, unused imports, etc.

### Acceptable Change Categories
- **Bug Fixes**: Correct broken behavior
- **Performance Wins**: Proven optimizations with benchmarks
- **UX Polish**: Small tweaks that improve clarity or efficiency
- **New Tools/Features**: Justified additions that fit the philosophy
- **Accessibility**: Improvements to keyboard nav, tooltips, focus states
- **Extractions**: Moving self-contained blocks out of StrataCanvas into dedicated files

### Unacceptable Change Categories
- **Rewrites**: "Let's rebuild this from scratch"
- **Bikeshedding**: Arguing over trivial naming or formatting
- **Scope Creep**: "While we're at it, let's also add..."
- **Aesthetic Overhauls**: Changing the visual identity without justification

### Code Review Standards
- **Performance First**: If it slows down, it doesn't ship
- **Behavior Preservation**: Existing workflows must work identically
- **Clarity Over Cleverness**: Readable code beats clever code
- **Documentation**: Complex logic requires inline comments
- **Max 400 lines per file**: Split before exceeding
- **Tabs for indentation**: Never mix spaces

### Architectural Exceptions (400-line rule)

| File | Lines | Reason |
|---|---|---|
| `src/components/strata/StrataCanvas.tsx` | ~835 | Thin React shell after the v3.0.0 extraction; still oversize (phase 6, v3.26.47–3.26.50, took out `commitStroke`, wheel zoom and the Space bar; the handlers sprint, v3.26.53–3.26.65, took the pointer / touch handlers out to `canvas/`: 1 719 → 853 lines; ~835 since v3.26.69 (H12). What is left is refs, effects, `resetGestureState`, the RAF core and JSX). Extraction remains the preferred direction, but it is no longer frozen — see CLAUDE.md § "Tocar StrataCanvas.tsx" for what needs an explicit GO. |
| `src/components/strata/canvas/renderPipeline.ts` | ~765 | Frame orchestrator. Accepted oversize: its purpose is to sequence all render sub-modules in the correct order. Splitting into smaller files would fragment the orchestration logic without reducing real complexity. |

---

## 13. Animation System

**Added**: v3.1.0 (core in DRAW) → v3.7.0 (all four exports complete).

### Conceptual Model

Animation is a **toggle inside DRAW mode**, not a separate mode. Activating it via `TOGGLE_ANIMATION_MODE` enters a frame-by-frame session while remaining in DRAW.

- **Frames** = non-empty, non-hidden layers. `getAnimationFrames(state)` is the canonical function: iterates `state.totalLayers`, returns indices where at least one non-eraser shape exists (`isLayerEmpty`) and the layer is not hidden.
- Frame order = layer order: Layer 0 = Frame 1, ascending.
- On entering animation mode, `layerIndexBeforeAnimation` stores the active layer. On exit: playback stops, that layer is restored (clamped to valid range).

### Z Flattening

Z depth is never erased — temporarily flattened in `renderLayerBody.ts` when:

```
isAnimFlat = isAnimationMode && (!isCinematic || isAnimationFlatZ)
```

When `isAnimFlat` is true, `baseZ + shapeZ + camZ` are all zeroed → exact scale 1.0 (`focalLength / focalLength`). When false, real Z depth is used (parallax and DoF as normal).

> **Why all three zeroed, not just `baseZ`**: `camZ` derives from `cameraRef.current.z`, which retains the last cinematic camera value after visiting CINEMA mode. Zeroing only `baseZ` would leave a non-1.0 scale dependent on the user's CINEMA history. Zeroing all three guarantees `dz = 0` → exact scale 1.0 in every scenario.

### CINEMA Animation — Three States

| State | Condition | Render behavior |
|---|---|---|
| Animation OFF | `!isAnimationMode` | All layers in 3D, full parallax, cinematic camera (unchanged) |
| Anim ON + zero-Z OFF | `isAnimationMode && !isAnimationFlatZ` | Current frame at its real Z depth — animation travels through 3D space |
| Anim ON + zero-Z ON | `isAnimationMode && isAnimationFlatZ` | Current frame flattened (2D flipbook); camera and FX still apply |

When `isAnimationFlatZ` is active, focal-length and layer-spacing sliders are disabled in `CameraSlidersZone.tsx` (no effect on a flat scene). Zoom slider remains active; under flat CINEMA `camZ = effectiveCameraZ − currentCamera.z` (= `viewZoomOffset`) gives a non-zero uniform `dz`, enabling the zoom slider to scale the plane (v3.5.1 fix).

> **Why `camZ = viewZoomOffset` instead of 0 under zero-Z**: Setting `camZ = 0` kills the zoom — `dz = 0` → `layerScale = focalLength / focalLength = 1.0` fixed, the zoom slider does nothing. Using `camZ = viewZoomOffset` gives a uniform, non-zero `dz` across all layers (they remain flattened *relative to each other* since `shapeZ = 0` for all), while letting the zoom slider scale the whole plane. `camX`/`camY` are not flattened — the cinematic camera keeps moving in X/Y, which is intentional. Focal-length and layer-spacing are disabled in the UI because they have no effect without relative Z differences between layers; zoom (control distance) does, so it stays enabled.

### Single-Frame Filter

`renderPipeline.ts`: when animation mode is active, `renderZs` is filtered to include only the current frame's Z (the flipbook effect). `renderZsOverride` (Move tool) runs before this filter and is unaffected.

### Playback

- `useAnimationPlayback` hook (`src/hooks/useAnimationPlayback.ts`), invoked in `ControlsV2`: `setInterval` at `1000 / animationFramerate` ms → dispatches `ADVANCE_ANIMATION_FRAME`.
- `ADVANCE_ANIMATION_FRAME` respects `animationPlaybackMode`:
  - **Loop**: wraps last → first.
  - **Ping-pong**: bounces without repeating extremes (1→2→3→2→1→2→3). Governed by `animationDirection (1 | -1)` runtime state.
- Skips empty and hidden layers — only real frames advance.
- `STEP_ANIMATION_FRAME` (payload ±1): used by pill buttons for manual navigation. Wraps circularly, never creates a layer. Intentionally diverges from `NEXT_LAYER`/`PREV_LAYER` (keyboard `[`/`]`) — button = navigate frames, shortcut = build layers.

> **Why the divergence is intentional — do not unify**: The pill frame buttons are *viewing controls* (scroll through the animation, including in CINEMA where creating layers would be wrong). `]`/`[` are *construction tools* (build the frame sequence in DRAW, creating layers at the end up to `MAX_LAYERS`). Unifying them would either break CINEMA (if they created) or remove the ability to grow the animation beyond existing layers (if they never created). The shortcut hint was removed from the button tooltips to avoid implying they match.

### Onion Skin (DRAW only)

Enabled by `isOnionSkinEnabled`. Implemented in `renderPipeline.ts` as an additive pre-pass before painting the active frame:

- `getOnionGhostZs(state)` (in `animationFrames.ts`) → `{ prev, next }` layer indices.
  - Current layer IS a frame → sequence neighbors.
  - Current layer is EMPTY → last frame below the index (prev), first frame above (next). Key use case: drawing a new blank frame while seeing adjacent frames as reference.
- Opacities: `ONION_ALPHA_PREV = 0.40`, `ONION_ALPHA_NEXT = 0.22` (set via `offCtx.globalAlpha`; reset to 1.0 after each ghost). Real color, no tint.
- Does NOT auto-disable during playback (auto-hiding while the toggle reads "on" would appear broken).
- **Never in an exported video (v3.17.65):** the pre-pass is gated on `!isExporting` (`REQUEST_EXPORT` → `FINISH_EXPORT`), because `exportAsMP4` records `canvas.captureStream()` of the LIVE canvas. The re-render exports (GIF, PNG-sequence, HQ PNG) already force `isOnionSkinEnabled: false` in `animationExportRender.ts`. On screen the ghosts disappear while recording and come back on the next frame after `FINISH_EXPORT`.
- `renderLayerBody.ts` and `composeLayer.ts`: unmodified.

### Animation shortcuts (v3.29.26)

`P` play / pause (the only key live while playing), `,` / `.` step frames (CINEMA too), `N` new blank frame, `Shift+N` duplicate frame, `O` onion skin (DRAW). Space is deliberately left to the canvas pan. The layers panel marks each frame `F1, F2…` (or «–» with the reason: hidden / pinned).

### Animation Player UI

`AnimationPlayerUI.tsx` (`topbar/`) — collapsible pill docked to the right of the mode switch in `TopBar`.

- **Collapsed**: bounce icon only (primary toggle: expand/collapse + animation on/off).
- **Expanded**: bounce · frame-back · play/pause · frame-fwd · X/N counter · blank + duplicate frame (DRAW only, `ADD_LAYER` / `DUPLICATE_LAYER`) · FPS selector (4/6/8/12) · loop/ping-pong toggle · onion skin toggle (DRAW only) · zero-Z depth toggle (CINEMA only).
- Secondary toggles (loop/ping-pong, onion, depth) use `iconWeight="secondary"` for visual hierarchy. All icons at `iconSize=16`.

### Export Infrastructure

All animation exports share `renderAnimationFrames`. Export `useEffect` branches are in `StrataCanvas.tsx`, following the existing export pattern.

**`renderAnimationFrames` (`animationExportRender.ts`)**:
- Dedicated offscreen canvases (main, offscreen, helper, composition, pixel) — no contact with the live RAF.
- Fresh `cameraRef` per frame: the cinematic tick mutates `cameraRef.current`; per-frame fresh refs keep mutations local.
- Renders each frame with the same mode / FX / `isAnimationFlatZ` as the current state. `skipLiveStroke + skipCinematicOverlays` suppress gizmo and particles.
- Async with `setTimeout(0)` yield between frames (UI stays responsive). No RAF pause needed — dedicated canvases, JS single-threaded.

**Video (exportAsMP4, `exportHandlers.ts`)** — when `isAnimationMode`:
- Dynamic duration: `(1000 / framerate) × frameCount × animationExportLoops` (1 | 2 | 3).
- 80ms pre-roll at `frame[0]` before `recorder.start`; stop just before the loop's wrap to avoid a duplicated frame.
- Static 6s recording (`STATIC_RECORD_MS`) unchanged when `isAnimationMode` is false.
- v3.27.8, with Super Riso on (CINEMA): the recording starts when the technique is ready (`superRiso/exportWait.ts`, the same wait and «Cancelar» as PNG / GIF), and a Super Riso failure while recording stops it without a file (`watchSuperRisoRecording`).

**PNG Sequence (`pngSequenceHandler.ts`)**:
- `ImageData[]` → PNG bytes (canvas `toDataURL`) → ZIP via `fflate`.
- Files: `{project}_frame_01.png` (2-digit padding, up to 10 frames). ZIP: `{project}_frames.zip`.

**GIF (`gifHandler.ts`)**:
- `ImageData[]` → animated GIF via `gifenc` (`quantize + applyPalette` per frame).
- `gifExportScale` (1 / 0.5 / 0.25): downscale via temp canvas before encoding.
- GIF delay = `Math.round(1000 / framerate)` ms. `gifenc` expects milliseconds and divides by 10 internally to write centiseconds (1/100 s) to the GIF stream. Passing centiseconds directly was the v3.7.0 bug — it caused a double /10 conversion and GIFs ~10× too fast.
- Infinite native loop (`repeat: 0`). `animationExportLoops` not used (GIF loop extension handles looping; embedding N cycles would balloon file size).
- **Ping-pong**: GIF has no native ping-pong mode. When `playbackMode === 'pingpong'` and `frames.length > 2`, `gifHandler` builds a mirror sequence before encoding: `[1,2,3] → [1,2,3,2]`. The native GIF loop then produces `1→2→3→2→1→...`. PNG sequence remains linear by design.

**Playback safety lock**:
- `isPlaybackLocked = isAnimationMode && isAnimationPlaying` — when true in DRAW mode, all editing is disabled: tools, modifiers, layers, color, mode switch.
- Canvas input is cut via a `position:fixed; z-index:1` overlay rendered in `ControlsV2` (above the canvas at z:0, below all UI panels at z≥50). StrataCanvas was not modified.
- Keyboard shortcuts blocked via guard in `useKeyboardShortcuts`. Animation controls (play/pause, frame-nav via `AnimationPlayerUI` onClick handlers) remain live.

### New Dependencies

| Package | Purpose |
|---|---|
| `fflate` | ~8KB ESM — ZIP encoding for PNG sequence export |
| `gifenc` | GIF encoder: `GIFEncoder`, `quantize`, `applyPalette` |
| `paper` | Boolean path ops for the SVG export (`svgGeometry.ts`). Imported dynamically: its own ~210 KB chunk, loaded only on SVG export, precached by the service worker (offline OK) |
| `mediabunny` (pinned **1.62.1**) | MP4 muxer + WebCodecs encoder glue for the DRAW timelapse (`timelapseEncode.ts`, v3.25.17). Successor of the deprecated `mp4-muxer` (same author, Vanilagy), MPL-2.0. Exact version published 2026-10-22 (≥ 2 weeks old when added); npm SLSA provenance and registry signatures verified (`npm audit signatures`). Dependencies: two `@types` packages only. Imported dynamically: its own chunk, 200 KB (51 KB gzip) in the app build since v3.25.19 (279 KB in an isolated build), precached by the SW like `paper`/`fontkit` (offline OK; verified in `build/sw.js`) |
| `fontkit` (pinned **2.0.4**) | Glyph shaping + outlines for text → outlines in the SVG export (`svgText.ts`). Reads the woff2 the app already precaches. Imported dynamically, only when the scene has text: own ~360 KB chunk (`browser-module-*.js`, 151 KB gzip), precached by the SW (offline OK). Exact pin: `svgText.ts` uses its internal `_decode()` |

### Animation State Fields

| Field | Type | Default | Purpose |
|---|---|---|---|
| `isAnimationMode` | `boolean` | `false` | Animation toggle |
| `isAnimationPlaying` | `boolean` | `false` | Playback active |
| `animationFramerate` | `4 \| 6 \| 8` | `6` | Frames per second |
| `animationPlaybackMode` | `'loop' \| 'pingpong'` | `'loop'` | Loop vs. bounce |
| `animationDirection` | `1 \| -1` | `1` | Runtime ping-pong direction (not persisted) |
| `isOnionSkinEnabled` | `boolean` | `false` | Ghost frames in DRAW |
| `isAnimationFlatZ` | `boolean` | `false` | Flatten Z in CINEMA |
| `layerIndexBeforeAnimation` | `number` | `0` | Layer restored on animation exit |
| `animationExportLoops` | `1 \| 2 \| 3` | `1` | Video export loop count |
| `gifExportScale` | `number` | `1` | GIF scale preset (1 / 0.5 / 0.25) |

### StrataCanvas Modifications During the Sprint

- **v3.1.0–v3.4.0**: `StrataCanvas.tsx` was **not modified** (empty diffs confirmed in all four commits).
- **v3.5.0–v3.7.0**: Minimal additions — one `useEffect` export branch per format (MP4, PNG sequence, GIF), following the established export pattern. Render pipeline and event handlers were not touched.

---

## 14. Super Riso

State as of v3.26.117 (techniques Fotocopia (3.19.x; toner redone in 3.26.100, lab v23.16; dry toner with hand colour and marker without saw teeth in 3.26.104, lab v23.18; simulated at screen px in 3.26.105; shaders of lab v23.32 in 3.26.116) and Stencil (3.20.x)). Map of this chapter: **inventory** (tables) → Fotocopia → Stencil → **GPU and integration traps** → **provenance: the Lab** → pending items (in `docs/ux-debt.md`). Design rationale, product description and measured numbers live in `docs/super-riso.md`. 

**What it is.** A CINEMA FX with three **techniques** on one engine and one hook (Riso, Fotocopia, Stencil; selector at the top of the block) that turns every composed frame into a print in real time. Riso is the original: a scanned-riso print — ink separation, per-ink halftone (grain or dots), registration drift, ink film, paper fibres and inclusions, optional animated reprint. A WebGL2 post-process, the ONE authorised exception to «Canvas 2D only» (CLAUDE.md, FX filter 5). Coexists with the old Riso FX but is **mutually exclusive** with it (`TOGGLE_FX` switches the other off).

**State and actions** (`StrataContext`, `types/strataTypes.ts`, `constants/superRiso.ts`):
- `postProcessingEnabled.superRiso` (boolean, off by default — the master snapshot uses `Object.keys`, so only booleans fit there) and `postProcessing.superRiso: SuperRisoSettings` = `{ style, inkSet 'own'|'cmyk'|'dpal', maxInks 1–8, paper 'white'|'natural'|'recycled'|'cream', screen 'grain'|'dots', screenSize, imperfection, resolution (0–1), reprintFps 0|4|6|8|12, fullQuality, technique 'riso'|'xerox'|'stencil', xerox: XeroxSettings, stencil: StencilSettings }`.
- `SET_SUPER_RISO` (partial patch, re-sanitised; `xerox` and `stencil` merged field by field — `patchSuperRiso`), `APPLY_SUPER_RISO_STYLE` (style of the CURRENT technique — the ids overlap, `'zine'` exists in both. Riso `'clean'|'zine'|'lofi'|'cmyk'`: fixes the print controls, keeps `reprintFps` and `fullQuality`), `TOGGLE_FX 'superRiso'`.
- Saved in `.dior` and autosave. `.dior` has no allow-list for `postProcessing`, so `LOAD_PROJECT` merges over the defaults and `sanitizeSuperRiso` clamps every field and checks every enum: an old, partial or hand-edited file cannot put the engine in an impossible state.

**Lazy loading.** `superRiso/flag.ts` is the only static import from the pipeline. The engine (dynamic-import chunk), its 4 textures (`/textures/superRiso/*.png`, runtime `CacheFirst`, excluded from the precache) and the WebGL context are loaded the FIRST time `postProcessingEnabled.superRiso` is true in any mode — switching it on, or loading a `.dior` / autosave that has it on. Never before: a session that never uses it makes zero requests and creates no GL context. Until the chunk arrives `getSuperRiso()` returns null and frames go out unchanged. No WebGL2: `FXPanel.toggleFx` probes `isWebGL2Available()` when the user switches it on and shows a toast instead. Any failure at runtime (textures, exception, context loss) disables or skips Super Riso WITHOUT leaving `offCtx` half-written.

**Where it sits in the frame.** (1) `beginSuperRisoFrame()` is called by `renderFrame` BEFORE phase 1 (see below). (2) `applySuperRiso(offCtx, w, h, input)` runs in phase 3, in the `applyRisoV2` slot, before chromatic aberration, vignette, grain and grunge. It «prints what you see»: it flattens the canvas BASE colour (`drawBackground.backgroundBaseColor`, no paper texture — Super Riso brings its own) with `offCtx` on top, using the same operator as the transfer (multiply in light, source-over in dark); `srcPaper` is the background colour in light mode and **white in dark mode** (the dark background must be ink, not paper). The opaque result replaces `offCtx` and the transfer to `ctx` uses `source-over` while Super Riso is on. Inks come from the shapes' fill colours (`sceneInks.ts`, cached per scene) — never a per-frame k-means, which would make inks flicker with the camera. Physical scale is in mm of a virtual 240 mm sheet, so an HQ ×2 export is the same print at more resolution.

**Quality levels** (`quality.ts`, `frame.ts`; measured, never guessed from device type):
- **detect** — the first frames at a canvas size run at full level: 5 warm-up + 30 measured. Cost = engine GPU timer where it exists (desktop), else the wait from upload to a 1×1 readback (Safari/iPad). Median > 12 ms → *preview*, else *full*. Re-measured only when the size changes.
- **full** — the lab's engine + lossless variants (`FS_SPREAD_LL`, verified 0 px against the lab on a frozen frame; `FS_BLUR1` and `FS_SEP0_LL` until v3.20.12). Desktop in motion, and EVERY export, always.
- **preview — «modo ligero»** (v3.20.14; until v3.20.13: res .75 + preview shaders on every frame) — live only, on devices measured slow (the iPad):
  - **In motion:** res .5, preview + light shader variants (Riso: SPREAD/SCAN 3×3, SCREEN 1 subsample instead of 3×3; Fotocopia: 1 generation; Stencil: no lift / wide fog passes, and no drips, splats or bridges as before), **pipelined (pipe 1) and held**: a new print only on a new 12 fps tick (stop-motion cadence) and only if something changed since the held result was flattened (motion vector, scene, reprint seed); otherwise neither flatten, nor CPU maps, nor engine. An animation changing while the camera moves rides on the same 12 fps prints.
  - **Stillness rule (v3.20.15, Moisés's decision):** only what the USER moves counts as motion — the camera without the handheld shake (`renderPipeline`: `cameraRef` minus `lastShakeRef`, rounded to 1e-4; `cinematicCamera` also returns the shake's roll, `newShake.r`), rotation, optics, the gizmo, a running camera preset — and editing (the state object). Wiggle, particles, handheld shake and stop-motion playback (`SuperRisoInput.anim` + `playing`, whose scene changes are animation) count as a still image.
  - **At rest** (camera still ≥ 300 ms, `STILL_MS`): one frame is **refined** at full level and res 1 and held; with reprint, refined at its fps. With nothing animated, zero Super Riso work after that (srdebug logs each refine and what last changed). **With an animation**, re-refined at full level whenever it changes the frame (`quality.animKey`), at most every `ANIM_MS` = 125 ms (8/s); held in between: wiggle ≈ 4/s, particles and handheld ≈ 8/s (`live.animRefines` counts them).
  - **What kept a still scene re-rendering (v3.20.13):** a discrete animation. The sample scene has wiggle on: `wiggleFrame` (motion index 7) changes every 250 ms < `STILL_MS`, so the image never counted as still and the preview engine ran on every frame. Without animations a still scene already cost one refine.
  - **Held results ignore the CPU maps version** (`frame.hk`): Fotocopia redoes its marker maps every ~300 ms in motion and the bump used to invalidate the held / pending result → a synchronous frame (WebKit's 2D→WebGL wait) ~2.5 times a second; now the next tick prints the new maps.
  - Not applied: half the marker candidates per zone in Fotocopia's `strokes()` — its `dk` (−1…2) and `dj` (−1…0) loops are the neighbouring passes that overlap the pixel; dropping any opens gaps between strokes (changes the look).
  - Verified on desktop with `?srdebug=1&srlevel=preview` (rAF driven by a MessageChannel: the hidden pane throttles it): moving ≈ 12 prints/s, the rest held, sim at res .5 with the light variants, for the three techniques; wiggle only ≈ 4 prints/s; still: one refine, then nothing. Judged by eye on the iPad.
- **`fullQuality`** — on a preview device forces the full level held between reprint ticks (12 fps without reprint): full quality, image advancing in steps. None of the light mode applies.
- `superRiso/deviceLevel.ts` exports `isSuperRisoPreviewDevice()` / `subscribeSuperRisoPreviewDevice()` (static-importable, no WebGL): `SuperRisoBlock` reads it with `useSyncExternalStore` to show the notice and the `fullQuality` chip only on preview devices.

**`beginSuperRisoFrame` and pipe 1 (the hook).** WebKit makes a canvas→WebGL upload wait until the 2D work pending in the same frame has finished (19–24 ms, almost fixed, measured on iPad). `renderFrame` therefore calls `beginSuperRisoFrame(w, h, input)` BEFORE phase 1 — when no 2D of the frame is pending: it uploads the flatten left by phase 3 of the PREVIOUS frame and runs the engine; phase 3 then flattens the current `offCtx` for the next frame and shows the result, one frame late. With no valid pending result (first frame, size, theme or parameter change) that frame goes the synchronous way, so no frame is ever drawn at a stale size. **Protected:** the position of this call and its one-frame contract are part of the render-pipeline core (CLAUDE.md). Pipe 2 (two frames late) exists under `srdebug` only.

**`RenderContext.exportFrame`** — `{ index, count, fps }`, set by the GIF / PNG-sequence renderers (`animationExportRender.ts`). Super Riso derives the reprint seed from it (`floor(index · reprintFps / fps)`) and when the export engine is trimmed: after the last frame its frame-size targets are freed (since v3.26.116 the engine itself lives for the session; before, it was created at frame 0 and destroyed after the last). Live reprint seed = pure tick of `reprintFps` (0 = fixed). The same field fixed the frozen wiggle in exports (`wiggleFrame = floor(i · 4 / fps)`). **Protected** like the other `RenderContext` overrides.

**Exports** (PNG HQ, GIF, PNG-sequence): their own engine instance (`exportEngine.ts`; a new one per export since v3.28.3, its programs prewarmed in the background by an engine kept for the session, v3.26.116), always synchronous, always full level, res 1, on a separate flatten canvas, detected by `skipCinematicOverlays`. The live view keeps its own level and recovers on its own. MP4 records the live canvas, so it carries the live level and is not deterministic.

**Debugging — only with `?srdebug=1`.** Without it every URL knob is ignored and `cfg` is `DEFAULT_CFG`. With it: the overlay (fps, ms p50/p95, per-stage CPU, level · mode · path), the **Medir** button (automatic measurement sequence A–G + per-pass profile P, plain-text report), `window.__superRiso`, and the `runtimeConfig.ts` knobs: `srpdb`, `srres`, `srmip`, `srbypass`, `srdarkpaper`, `srsim`, `sroff`, `srbitmap`, `srpipe=1|2`, `srhold`, `srlossless=0`, `srpreview` / `srprevmask`, `srlevel=preview|full`. Any of `srres` / `srpipe` / `srhold` / `srpreview` / `srprevmask` switches the automatic levels off. `?superriso=1` no longer exists. Measurement pitfalls: CLAUDE.md, «Lecciones de medición».

**Riso · lab v18 (v3.20.12).** Five changes, ported 1:1 (shader bodies byte-identical to `shaders.studio.js` apart from the tile coordinates and the flipped SCAN, as before):
- **FILL pass (overprint / trap)** between SEP0 and WARP: each light ink continues under the darker inks printed after it, with the density of its surroundings (`FS_FILL`, 8 × 8 loop without `break`), so misregistration no longer opens white paper threads beside each dark stroke (the «emboss» look). Chain: SEP0 → blur at ¼ (σ = `fillMm·pxmm/4`, two passes, into `sol`) → FILL (into `loc`) → WARP reads FILL. `fillMm = max(.2, misreg·.9 + .12)` mm; `uFill` = `fill` (1). Diorame renders whole frames, so the lab's tile margin (+2·fillMm) has no equivalent.
- **SEP0 prefers one ink:** when the winning set has 2–3 inks and the darkest alone gives an error ≤ e + `uSingle` (.035) with density > .97, only that ink prints (blacks print with black, not black + another ink in grain). `FS_SEP0_LL` carries the final solve's error along (`e = ba`, or `es` when the second-pass set wins), so it stays lossless.
- **SCREEN / SPREAD close to solid continuously:** `d = mix(d, 1, smoothstep(solidLv−.08, solidLv+.14, d)·(grad ? .5 : 1))`, solid from .995, instead of the hard `solidLv` threshold (no false contours in gradients).
- **No twin inks in «Dibujo»** (`sceneInks.ts`): two scene colours with `dP < .12 + .055·clamp((.4 − min L)/.2, 0, 1)` (stricter between darks) merge, the one with more surface surviving. Riso palette and CMYK unchanged.
- **Imperfection curve** (`panel.fromPanel`): the v18 ranges in the slot table below.
Cost: three more passes per frame (two at ¼, FILL at full size); not measured on iPad, where the preview level runs them too (part of the look, not optional).

**Riso · lab v21 (v3.20.13).** Gradients without bands or rings, ported 1:1 from `riso-v18-a-v21.diff` (shader bodies byte-identical to `shaders.studio.js`, as before):
- **`FS_LUT`, coverages in optical density:** per LUT colour, a Beer-law least-squares fit (`b = −log(t/paper)`, each ink `a = −log(ink/paper)`) with a tone-aware L2 regulariser (an ink pays less the more parallel its density is to the target's: a grey prints with grey and black, a red with red; `uMu = inkCost·.25`), 80 coordinate-descent sweeps without `break`, then Murray-Davies density → screen coverage. Strictly convex → one solution, continuous in the colour: no ink set is ever *chosen*, so a gradient in the original gives gradient plates. 33³, 8 channels in 2 MRT textures, one pass only when inks / paper change (same key). Uniforms `uInk`, `uN`, `uPaper`, `uMu`; `uCon`, `uOp`, `uCost`, `uPair` are gone.
- **`FS_SEP0` = a trilinear read of that LUT** (`uSetA` / `uSetB`, LINEAR targets: hardware bilinear in R/G + a manual mix between the two B slices), then a soft fade under `uMinDot` (`smoothstep(minDot·.25, minDot·1.25)`, no step). No per-pixel search, no single-ink block (v18's `uSingle` is unused), no blurred PREP: the `BLUR prep` passes, `prepH` / `prepV` targets, `FS_BLUR1` and `FS_SEP0_LL` / `FS_SEP0_PV` are gone.
- **`FS_FILL` only under solid darker ink:** `f` is gated by `smoothstep(.85, .97, sol)`, `sol` = the densest later ink at the pixel (shape edges). In tone areas the overprint is already the separation's; filling there darkened and stained gradients.
- **SCREEN / SPREAD close to solid later:** `smoothstep(max(solidLv, .93), .99, d)·(grad ? .3 : 1)`. v3.28.2 (Lab v23.42, L-4): in `FS_SCREEN` the threshold is `clamp(solidLv, .93, .985)` — at .99 or more the ramp inverted; Diorame has no slider for it (`solidLv` = .8 → .93): same output.
- `analyze()`'s new paper detection does not apply: no Riso route calls it (srcPaper is the canvas background, `frame.ts`).
Cost: two fewer full-size passes per frame (the PREP blur), and SEP0 drops from the heaviest pass to a texture read; the LUT costs more but runs only on ink / paper changes. Not measured (agility).

### Super Riso · inventory (one place for tables)

**State schema** — `postProcessing.superRiso` (`types/strataTypes.ts`; defaults, ranges, saneado and migration: `constants/superRiso.ts`, `superRisoXerox.ts`, `superRisoStencil.ts`). `sanitizeSuperRiso` runs in `LOAD_PROJECT` and on every `SET_SUPER_RISO`: every field clamped, every enum checked, unknown fields dropped.

| Where | Fields (default · range) |
|---|---|
| root | `technique` riso · riso\|xerox\|stencil — `style` clean · clean\|zine\|lofi\|cmyk (Riso's) — `inkSet` own · own\|cmyk\|dpal — `maxInks` 6 · 1–8 — `paper` white · white\|natural\|recycled\|cream — `screen` grain · grain\|dots — `screenSize` .35 · 0–1 — `imperfection` .2 · 0–1 — `resolution` .85 · 0–1 (**shared by the three techniques**) — `reprintFps` 0 · 0\|4\|6\|8\|12 — `fullQuality` false |
| `xerox` | `style` zine · flyer\|zine\|water\|fluor\|degen\|photo\|munari\|lid\|'' — `mode` line · line\|photo — `screenSize` .35 · 0–1 — `dark` .5, `toner` .75, `dirt` .4, `sloppy` .55 · 0–1 — `gens` 2 · 1–6 — `hand` marker · none\|marker\|water — `what` auto · auto\|color\|fill — `pal` kit · own\|kit — `n` 3 · 1–6 — `over` {} · zone hex → marker hex — `box` [] · ≤ 6 hexes (empty = Red, Yellow, Cyan) — `paper` copy · 7 papers\|custom, `paperHex` — `fillCover` .85 · .2–1 — `fillSeed` 1 — `fine` {} · only the keys of `XEROX_FINE_RANGES`, each clamped (set by a style's overrides; no slider) |
| `stencil` | `style` banksy · 8 styles\|'' — `mode` tone · tone\|color — `n` 1 · 1–4 (1–3 with `color`) — `dark` .5, `cut` .3, `load` .7, `lift` .35, `over` .25, `drips` .12, `splat` .05, `sloppy` .25 · 0–1 — `bridges` false — `colors` spray · spray\|own — `manual` [] · ≤ 5 hexes, used only while their count equals the layers — `accent` false — `cloud` white · none\|white\|color, `cloudHex` #16a3a3 — `sup` card · 7 supports\|custom, `supHex`, `supType` 0–4 — `supTex` .5 · 0–1 — `dropSize` .23 · 0–1 |

**Migration** (all in the sanitisers; scenes saved before a field existed open with its default): no `technique`/`xerox`/`stencil` → Riso with the Fotocopia and Stencil defaults (3.19.0 / 3.20.0). Fotocopia ≤ 3.19.0 → 3.19.1: `colors 'own'` → `pal 'own'`; `'markers'` and `'manual'` → `pal 'kit'`; a `manual` list saved with `what 'fill'` → `box`; `over = {}`; `colors` and `manual` are dropped. No `screenSize` → .35 (3.19.2). Stencil has no migrations yet.

**Panel anatomy** — visible: technique · 4/9/8 styles · the technique's creative controls · Reprint; collapsible «Ajustes de impresión» with five slots in the same order. `SuperRisoBlock` owns the block; `XeroxControls` / `StencilControls` hold only the visible part.

| Slot | Riso | Fotocopia | Stencil |
|---|---|---|---|
| 1 | Paper (4 swatches) | Paper (7 swatches) | Support (7 swatches; each fixes colour, generator type and default texture) |
| 2 | Screen grain\|dots | Screen line\|photo (`xerox.mode`) | Surface texture (`supTex = lerp(0, 1.5, v)`, starts at the support's own) |
| 3 | Screen size → `grain = lerp(.09,.30,v)` mm, `lpi = round(lerp(120,45,v))` | Screen size → line: `grain = lerp(.035,.14,v)` mm; photo: `lpi = round(80 − 65·v^.7)` | Droplet size → `drop = lerp(.4,3,v)` (default ≈ 1) |
| 4 | Imperfection (lab v18 curve) → misregistration `.04+.6·i^1.6`, rotation `lerp(.01,.1)`, scale `lerp(.2,1.2)`, edge `lerp(.2,.65)`, voids `lerp(.05,.4)`, texture `lerp(.5,1.05)`; starve, mottle, bleed, ink load as before | Dirt → hairs, scratches, prints, smear, specks, fog, streaks, bands, hollow solids (`xBase`) | Sloppiness → misregistration `lerp(0,2.2)`, blade edge `lerp(.3,1.1)`, uneven pass `lerp(.2,.85)` (`sBase`) |
| 5 | Resolution — **the same function for the three** (`panel.resolutionParams`): `pxmm = frameW·lerp(.4,1,r)/240`, `crisp = r < .5` (lo-fi enlarged without smoothing), scanner softness `lerp(1,.65,r)` px, scanner noise `lerp(.6,.35,r)`. `frameW` = canvas px for Riso and Stencil; for Fotocopia, the screen's device px (canvas / renderScale × DPR, cap 4096 / 2048 on tablets, v3.26.105; exports a fixed DPR 2, v3.26.106; desktop live view at least ×1.5, v3.26.107) | | |

**Styles** (each also resets what the table does not list to its default; Fotocopia's resets `fine`, `over`, `what`, `toner .75`; Stencil's resets `manual` and `colors`, and the support fixes colour, type and texture).
- Riso: Taller limpio (own, 6 inks, white, grain .35, imp .2, res .85) · Fanzine (dpal, 4, recycled, grain .65, .75, .6) · Lo-fi (own, 4, natural, grain .8, .55, **.1**) · Cuatricromía (cmyk, 4, white, dots .45, .45, .7).
- Fotocopia: Flyer punk (dark .55, toner .85, 2 gens, dirt .55, no colour) · Fanzine a rotulador (3 markers, kit, sloppy .55) · Acuarela sobre copia (water, own, n 4, 1 gen) · Papel flúor (pink paper, no colour) · Copia de copia (5 gens, toner .5, dirt .85, recycled) · Modo foto (photo, screenSize .6) · Munari (`fine.motion 10`) · Tapa abierta (2 markers, `fine.lid 1`).
- Stencil: Banksy en cartón (1 layer, white cloud, cardboard) · Lienzo limpio · Retrato en muro (lift .55, over .45, drips .6) · Multicapa (3 layers, sloppy .45, white wall) · Acento de color (accent, paper) · Capas de color (colour mode, n 3) · Callejero sucio (2 layers, lift .85, over .7, drips .75, splat .7, sloppy .7, teal cloud) · Plantilla de letras (bridges, paper).

**Passes, in order** (all at the frame's simulation size unless marked ¼; global coordinates `gpx()` + `uOff`/`uImg`, `uOff = 0`).

| Technique | Programs | Notes |
|---|---|---|
| Riso | LUT 33³ (only when inks/paper change) → PREP → SEP0 (trilinear LUT read) → blur ¼ ×2 (σ = fillMm·pxmm/4) → FILL → WARP → blur ×2 + blur ¼ ×2 → SCREEN → SPREAD → COMPOSE → SCAN | 14 passes (FILL and its two ¼ blurs since v3.20.12; the PREP blur ×2 gone in v3.20.13); lossless variants and preview variants (`shadersFast.ts`) |
| Fotocopia | PREP → XLUM → (blur ×2 + XGEN) × gens → XDIRT → blur ¼ ×2 (solids) → [colour: blur ¼ ×2 → XID → (marker: XEDGE → blur 1:1 by stages) → blur ¼ ×2 (mask) → XCOLOR] → XCOMP → SCAN | no lossy variants; since v3.26.100 XLUM reads up to 49 + 4 more samples of PREP (ink-texture flattening, edge gradient) and XGEN 15 per generation |
| Stencil | PREP → blur ×2 (σ = cut·½·pxmm) → SCUT (MRT, ≤ 5 layers) → blur ¼ ×2 → blur ¼ ×2 (wide) → SPRAY → SCAN | sizes aligned to 4 (Fotocopia and Stencil) |

**CPU work and when it runs**

| What | Technique | Live | Export |
|---|---|---|---|
| Inks from the scene's colours (`sceneInks`) | Riso | cached per scene; never per frame | same |
| Markers and zone colours (`xeroxMarkers`) | Fotocopia | cached per scene + settings | same |
| Orientation and gaps maps (`xeroxMaps`; 560 / 1024 px) | Fotocopia | at once when their inputs change; otherwise ≤ every 300 ms, only if camera/scene changed, computed in a worker since v3.29.4 (an idle callback on the main thread before); the last result is reused meanwhile | every exported frame, synchronous |
| Thresholds (`stencilTones`, Otsu on 256 px) | Stencil | first time at once; then only with the camera at rest (≥ 200 ms), ≤ every 300 ms; reused while it moves | reuses the live ones when they match |
| Drips, splats, bridges (3072 px), cloud (¼ of 1024) (`stencilMaps`) | Stencil | idle callback at rest; **while the camera moves drips, splats and bridges are off and the cloud keeps its last map**; seed fixed at 1 (the reprint only changes the GPU seed) | every exported frame |

The key of a frame (`frame.prepare`) carries `resolution`, the technique's settings and the maps' version, so pending, held and refined results pick up a new map.

**Textures.** On disk (4 PNG, `/textures/superRiso/`, runtime `CacheFirst`, not precached): `greennoise1024`, `ink_black`, `ink_red`, `ink_lut`. Generated at runtime, once per session, in a module cache shared by the live and export engines: paper fibres (1024², seed 11) and inclusions (1024², seed 23) — Riso — and the **spray field** (2048², seed 7, ~150 ms, on the first Stencil render; Stencil only). Each engine instance uploads its own GL textures from them; Fotocopia's and Stencil's programs and targets are created lazily per instance (so the first frame of an export instance compiles them).

**Quality levels, exports, context loss.** The three techniques share detect / full / preview / refine / `fullQuality` (see above); Fotocopia and Stencil have no lossy shader variants; *preview* lowers the resolution (res .5) and, in motion, applies their light simplifications (v3.20.14). Exports (PNG HQ ×2, GIF, PNG sequence) use their own engine (`exportEngine.ts`), synchronous, full level, with the CPU maps computed for the exported frame. A lost context drops the engine with its Fotocopia/Stencil parts (`recreateEngine`); the next frame builds a new one and the frame in between goes out without Super Riso.

**i18n.** Audit of v3.20.1: 173 `fx.*superRiso*` / `fx.group.superRiso` keys in ES and in EN, same set (no missing, none only in one language); every key the code uses exists; no orphan (keys built from a ternary — `xerox.pal.{marker,water}`, `xerox.box.{marker,water}` — and the dynamic prefixes look orphaned to a literal search but are used). Whole dictionaries: 533 keys each, same set.

### Technique Fotocopia (copy art / xerox) — v3.19.0

The lab's Fotocopia technique (validated by Moisés in the lab, `lab/tools/studio/`), ported 1:1: the copier as a dirty threshold (toner, generations, physical dirt, hollow solids) plus colour put on by hand afterwards (marker or watercolour) that does not match the line. Anatomy of the style: `lab/research/xerox-anatomia.md`.

**Passes** (`xeroxEngine.ts`, lab `renderXerox`): PREP (same bilateral clean-up, source paper → white) → **XLUM** (perceptual luminance → soft toner density with the darkness dial; photo mode = 45° line screen; Munari = dark trail in the scan direction; open lid = dirty black frame) → per generation: separable blur (optics + toner scatter) + **XGEN** (threshold with clustered toner grain, glass specks, background fog, drum streaks) → **XDIRT** (hairs, lint, dust clusters, glass scratches, toner prints, fuser smear; fixed on the sheet) → solids at ¼ (edge effect) → with colour: original blurred at ¼ → **XID** (marker id per zone: nearest key colour, or the CPU gaps map; majority vote) → mask blur → **XCOLOR** (marker: individual bevelled strokes with dark end band, wet edge, dry streaks, fast frayed exits, overlap darkening; watercolour: organic edge, drying rim, blooms, granulation, dry brush) → **XCOMP** (paper × hand colour, opaque toner on top with hollow solids and bands) → SCAN (Diorame's, `uNorm 0`). All noise in mm of the sheet; the lab's tile coordinates (`gpx()`, `uOff`, `uImg`) are kept with `uOff = 0`. Same ¼ targets as the lab; sizes aligned to 4.

**Panel and mappings (v3.19.2).** Same anatomy as Riso (tables above). Specific to Fotocopia: the «Modo foto» style fixes `screenSize .6` (≈ 35 lpi) and no other style touches it; from v3.19.2 to v3.26.99 Resolution replaced the lab's fixed `scanBlur .06 mm` / `scanNoise .3`; **since v3.26.100 `scanBlur` is the lab's .06 mm again** and only the scanner noise follows Resolution (a style's `fine.scanNoise` still goes on top); the chosen resolution is the full-quality one.

**State**: schema, defaults and migration in the inventory above; data, styles and saneado in `constants/superRisoXerox.ts`. Old scenes open as Riso with the Fotocopia defaults («Fanzine a rotulador»).

**Colour model (v3.19.1, the lab's v13; one model, no «by hand» mode).** `what` is `'auto'|'color'|'fill'`; the panel shows only «Manchas de color» / «Huecos en blanco» and marks the RESOLVED one (`auto` → `color` when the drawing has colour zones, else `fill`; pressing a button sets it explicitly). *Colour patches:* each row is a ZONE (a pool colour of the drawing, by chroma) → the colour it is painted with. `pal 'own'`: the zone's own colour; `pal 'kit'`: the nearest marker (or watercolour: same 16 colours, different name) WITHOUT repeats, zones in chroma order. `over` holds the colour picked by hand for THAT zone (editing a row only touches its entry; ↺ deletes it; changing `pal` clears them all); it is tied to a zone by the nearest zone colour (okd < .012), not by exact hex, because the drawing changes while it is painted and the zone colours drift slightly. Since v3.26.104 (Lab v23.18 `xOverBind`) the binding is ONE TO ONE: pairs (pick, zone) within the tolerance are taken nearest first, each pick goes to one zone and each zone takes one pick at most, and each row carries the key of its own pick (`XeroxRow.over`, a string): the picker and ↺ delete THAT key. Before (`xOverFor`: each zone took the nearest pick within .012 — in squared distance, ≈ 0.11 OKLab, wide) two similar zones (a red and a dark red) shared one pick, and editing one row deleted the other's. Slider «Zones coloured» 1..min(6, zones) with «N de M»; with no zones, a note points to «Huecos en blanco». `keys` = zone colours, `paint` = row colours. *White gaps:* the rows are the box (`box`, default Red / Yellow / Cyan, 1–6, add/remove); each closed gap gets one at random; «Gaps coloured» and «Otro reparto» (`fillSeed`) stay. `applyXeroxStyle` resets `over` and `what`. **Migration** of scenes saved before 3.19.1 (`sanitizeXerox`): `colors 'own'` → `pal 'own'`; `'markers'` and `'manual'` → `pal 'kit'`; `manual` with `what 'fill'` → `box`; `over = {}`; `colors` and `manual` no longer exist.

**Derived and fixed values** (`xeroxParams.ts` = lab `xBase()`; no fine-tuning sliders in Diorame): from Dirt → hairs, scratches, prints, smear, glass specks, fog, drum streaks, bands, hollow solids; from Sloppiness → stroke overshoot, watercolour edge escape, colour offset, mask blur, edge wobble, coverage; fixed → threshold .44, scatter .05 mm, stroke 5 mm at 35°, overlap .28, strength 1, dry .5, fast .35, granulation .6, dry brush .3, blooms .5, vote .25 mm, clean-up .12 mm. Toner grain and ruling come from Screen size (in Grain mode, v3.28.0, with the Lab's remap down to .015 mm); the scanner's softness is the lab's .06 mm of sheet (v3.26.100; from v3.19.2 to v3.26.99 it followed Resolution) and its noise follows Resolution (`panel.resolutionParams`), not the lab's fixed .06 mm / .3 (a style's `fine.scanNoise` still goes on top). Since v3.28.0 «Escaneado» (`xerox.scan`, default .3) moves both from there: softness .06 → .20 mm above 30 %, noise from 0 (0 %) through the Resolution value (30 %) to .75 (100 %). **Style `fine` overrides** (Munari → `motion: 10`, Tapa abierta → `lid: 1`) live in `state.xerox.fine` and go on top of `xBase()` exactly like the lab's `xparams()`; touching a control keeps them, applying another style replaces them.

**Markers and CPU maps.** The palette (`xeroxMarkers.ts`) comes from the scene's colours, as Riso's inks do (the lab k-means the image; the scene does not flicker with the camera). The zone maps (`xeroxMaps.ts`: orientation per colour patch, white-gaps ids) are expensive: exports compute them on every frame; live computes them when their inputs change and otherwise refreshes them at most every 300 ms, in an idle callback, only if the image moved. Colour itself is identified per frame in the XID shader, so only orientation and gaps lag.

**Quality levels:** see the inventory. The reprint changes the seed per tick as in Riso (dirt included, as in the lab).

**Marker edges at low resolution (v3.20.1).** The marker decides each stroke's ends from the colour mask (XID vote → blur at ¼ → read bilinearly at full resolution). The blur is .8 mm, i.e. `.8·pxmm/4` texels of the ¼ grid. The lab never runs below ~7 px/mm (≥ 1.5 texels: smooth edges); Diorame does — a ~1000 px canvas at Resolution .85 is ~3.9 px/mm, .78 texels — and the barely blurred binary vote then shows the ¼ texel as a staircase. Verified: the lab's engine with Diorame's exact parameters and size gives the same staircase, so it was not an integration bug (¼ targets LINEAR, mask blur at every level, pxmm of the target, every uniform set, the ids map only in white gaps). Fix: the marker's mask blur is floored at 1.5 texels (identical to the lab from 7.5 px/mm up); the watercolour keeps the lab's .3. The stroke-end steps that remain are the model's own (they are there in the lab too).

**Marker stroke ends (Lab v22 → v3.22.0).** Those remaining steps were the real staircase Moisés saw (it was there in v3.20.1 too, measured at ×4 with the same parameters: not a regression). Each pass ended with a straight cut where its CENTRE LINE crossed the contour (`eM`, read from the mask on the stroke axis), so on oblique or curved contours every pass stopped as a square block the width of the marker. Now the end against the contour is the signed distance to the contour IN EACH PIXEL (`eP`: mask minus threshold over the length of its gradient, same over/undershoot hash per pass, plus a little noise), mixed 90 % with the old bevelled cut (`eF`/`eB`), which keeps the tip's character. Verified in the example scene (CINEMA, Fotocopia › Zine, camera frozen at t = 0, same frame before/after, ×4): the staircase is gone; the frayed ends of fast strokes remain (model). The 1.5-texel floor stays.

**Marker edges: the real cause and the fix (Lab v23.8 → v3.26.83) [VERIFICADO].** *Cause:* the marker cut every stroke where a zone field crossed its threshold, and that field was XID's vote — binary, at ¼ resolution — blurred at ¼ and read bilinearly. The contour of such a field copies the ¼ grid: one-texel steps (4 output px) on oblique and curved edges, worse the fewer px/mm (Diorame: ~3.8). The border texels (colour mixed with black, or with another colour) got no identity, so the field also drew back one texel: a strip of bare paper beside black solids. And between two colours the stroke model itself left paper: fast exits fray and each colour fades to half ink exactly on the border. The 1.5-texel floor (v3.20.1) and the per-pixel stroke end (v3.22.0) hid part of it; neither touched the grid. The watercolour does not suffer it: it warps its edge with noise before reading the field. *Fix:* **`FS_XEDGE`** (marker only) builds the zone at FULL resolution — each pixel takes the label of the neighbouring ¼ texels whose colour resembles ITS OWN (joint bilateral upsampling of the vote), does not paint paper, and carries a weight that is 0 where the original is certain black. The engine blurs that field by the same .8 mm at full resolution, in stages (BLUR takes 13 samples at σ/3), and `strokes()` reads it normalised by the weight (`mkF`): the colour reaches under the black. **The ¼ mask decides WHICH marker paints; no visible edge reads it.** Against ANOTHER marker's zone (`othF`) a stroke neither frays nor breaks and the two colours overlap .15 mm, decided per STROKE (what lies just past its exit end), fading out with Sloppiness (`1 − slop`), which keeps its gaps. Against paper the fast strokes fray as before. The watercolour still reads `mkA`: byte-identical output. *Cost:* marker only — one full-size pass plus two blur passes per stage (one stage up to ~3.8 px/mm, two up to ~15) and three full-size MRT targets; not measured on iPad. *Guard:* `tools/draw-stress/harness/markeredge.js` (below). *What it was NOT:* the amount of blur, the stroke-end model, texture filtering, unset uniforms, a regression. *Discarded on the way:* deciding the zone at 1:1 with a colour rule of its own (soft thresholds, or «closer to the key than to the paper») — it changes WHAT is painted (the pale sky of the sample scene lost its colour) and the fill's grain opens holes; and switching the fray off per pixel — it came back as a thin line of paper parallel to the border.

**The guard (`__markerEdgeCheck`, v3.26.83).** A fixed sheet (light patches with curved and oblique edges, two colours touching, colour against black) as a Diorame scene, «Fanzine a rotulador», fixed seed, through the real export path in CINEMA (forward) and the flat view at Resolution .85 and .1, as PNG HQ ×2, and at the «modo ligero» level with the engine driven directly; each compared with the same frame at renderScale ×4, reduced. `edgePx` / `stairPx` in px of the simulation, `haloDarkPct` / `haloColorPct` with Sloppiness 0. Limits .32 / .2 / 3 / 4.5 (lo-fi and modo ligero, whose simulated pixel is bigger than the output's: .45 / .2 / 8 / 4.5). v3.26.82: 6/6 FAIL (edge .97–1.11, stair .14–.43, halo dark 9–17 %, halo colour 35–41 %); v3.26.83: 6/6 PASS (edge .25–.35, stair .06–.19, halo dark 0–6.3 %, halo colour .4–2.4 %). `stairPx` of the two normal CINEMA cases sits at .19 against a .2 limit: thin margin, noted. `__superRisoHash('before'|'after')`: 18 seeded renders of everything that is not Fotocopia + marker — identical.

**Toner without staircases, organic mid-tones (Lab v23.15 → v3.26.100) [VERIFICADO].** Three shaders change, ported 1:1. *Edges:* `XLUM`'s threshold and each `XGEN` generation's span at least one pixel of the signal they threshold (gradient from 4 texture reads, no `dFdx` / `fwidth`), so a contour keeps its sub-pixel position as coverage instead of a per-pixel black / white decision; flat tones keep the old widths. *Grain:* the toner grain (`grainF`: clusters read at two rotations, fine grain faded when smaller than a pixel, a two-scale mottle of ≈1 mm and ≈0.45 mm) is part of the thresholded field with its own gradient; the cluster is never finer than 1.25 px. *Specks, fog, dust:* a 0.07 mm minimum radius and proportional coverage when they do not fill a pixel; hairs, scratches and drum streaks get a one-pixel edge (`XGEN`, `XDIRT`). *Ink texture:* the layers' ink texture (`composeLayer`'s pattern: cell noise of ±1 %, one cell = one logical px) sat right on the copier's threshold in a mid-tone and was amplified ×20 into a checkerboard; `XLUM` now flattens it before the threshold — the mean of the 7 × 7 similar neighbours (±0.03) at 1.3 cells. `uTexPx` = simulated px per cell = `renderScale · simW / w` (`frame.prepare` → `XeroxEngineParams.tex`, set on every render); below 0.75 it does nothing. `SuperRisoInput.renderScale` is filled in by `renderFrame` since v3.26.101 (one field in the input object handed to `beginSuperRisoFrame`; only `frame.prepare` reads it, for Fotocopia), so an HQ ×2 export flattens over the same 49 cells as the live view. *Scanner softness (app only, v3.26.100):* Fotocopia's `scanBlur` is the lab's .06 mm of sheet again (`xeroxParams`), not the shared Resolution softness of v3.19.2 (1 → .65 px): on top of an antialiased grain of ~1 px, ~.7 px of blur turned mid-tones into soft 3–4 px blobs («a coarse screen», Moisés); the scanner NOISE still follows Resolution. The grain cannot be finer than one simulated pixel (~.2 mm at Resolution .85 until v3.26.105; since then Fotocopia simulates at the screen's device px: ~.13 mm, 1.1 screen px — «Fotocopia at screen resolution» below). *Cost:* `XGEN` 15 texture reads per generation (was 2), `XLUM` up to 49 more; 1.3 ms of engine GPU on desktop at 1366 × 1024, **iPad not measured**. *Checked:* `__superRisoHash` — Riso and Stencil identical, every Fotocopia case changes; `__markerEdgeCheck` passes 6 / 6 with no known failure left (the lo-fi colour halo went from 6 % to .1 % with the lab's scanner softness). *What it was NOT / discarded:* the copier's grain as the origin of the checkerboard (it was the drawing's texture), a 25-cell mean (left a mottle at the cells' pitch), taking the lightest neighbour (the texture is continuous noise: it bleached the zone), a narrower ramp, attenuating specks by area without a minimum size. Full account: `docs/fotocopia-v2-proposal.md` §7.

**Specks (v3.20.1).** Synced with the lab v15 (`lab-v14-a-v15-motas.diff`): no square cells anywhere — XGEN's fine grain is a rotated value noise and its background fog is round specks, XDIRT's dust clusters are round specks, XCOMP's mottle and toner black use rotated value noise.

**Known difference with the lab:** `srcPaper`. Diorame prints what you see: the source paper is the canvas base colour (as in Riso). The lab detects the drawing's dominant light colour as paper; on a scene with a beige sky that brightens every colour before the threshold, so dark greens stay colour in the lab and become toner in Diorame. With the same `srcPaper` and markers both render the same (verified on the sample scene, styles Fanzine a rotulador, Flyer punk and Munari).

### Technique Stencil (plantilla + spray) — v3.20.0

The lab v14's Stencil technique (validated by Moisés in the lab, `lab/tools/studio/`), ported 1:1. Anatomy of the style: `lab/research/stencil-anatomia.md`. The image is posterized by necessity into up to 4 templates (tones, or the drawing's colours + black), cut with a blade (faceted edge, minimum cut size, optional bridges), sprayed (droplet field: speckled with little load, solid with a lot), with the template lifted in places (mist underneath), overspray, drips, splats, a freehand cloud behind and a support (wall, cardboard, canvas, wood, paper) whose texture and pores modulate the coverage.

**Passes** (`stencilEngine.ts`): prep (`uPaper 1,1,1`) → separable blur ×2 (σ = cut·½·pxmm, the simplified source) → **SCUT** (MRT: one template per layer; tone / colour zone / black / accent; per-layer misregistration, blade edge, bridges; antialias `uAA`) → blur at ¼ (σ = liftMm·pxmm/4) and again ×2 (the soft and wide versions) → **SPRAY** (support → cloud → layers: lift, overspray, uneven load, drips → colour; droplet density `uTp`) → SCAN (paper = the support). Global coordinates kept with `uOff = 0`, `uImg` = target size, sizes aligned to 4.

**Specks (v3.20.1, lab v15):** wall pores come from `pores()` — round specks on 3 rotated grids of different scales, grouped by patches (no visible grid) —, the wall grain is value noise, and the pore coverage depends on the load (heavy spray fills the pores).

**Pores inside the paint (v3.22.4, lab v22.8) [VERIFICADO].** The wall pores (`pores()`) used to cut through loaded paint: the pore factor inside the paint was `.9-.45·smoothstep(1,1.3,dens)` ≈ .81 at the default load, so every pore lightened solid black. Fixed in the shader, ported 1:1: `cv = sprayCov(...)·(1 - pore·.9·(1 - smoothstep(.45,.9,dens))·(1 - drip))` — loaded paint fills the pores; they only show with little load (mist, edges). The pores open above 7.5 px/mm, which is why the specks appeared on wide / HiDPI canvases and in 300 ppp exports (the lab's preview, ≤ 6.9 px/mm, hid it). **v3.22.3's cap of the live resolution (`STENCIL_LIVE_MAX_PXMM` = 7.5) was a patch on the symptom and is removed**: it hid the specks live but not in exports, and cost sharpness on large screens. **Not the cause:** shaders otherwise byte-identical to the lab, SPRAY uniforms, droplet texture, load mapping, `uTp`.

**GPU traps:** see «Super Riso · GPU and integration traps» below (all of them apply to these shaders).

**State**: schema and defaults in the inventory above; data, styles and saneado in `constants/superRisoStencil.ts`. Old scenes open as Riso with the Stencil defaults («Banksy en cartón»). No `fine` field: no lab style uses one. `manual` (per-layer spray colours) only applies while its length equals the number of layers, so changing the layers or the mode clears it.

**Panel.** Same anatomy as Riso and Fotocopia (tables above). Visible: technique · styles · Plantillas (Tones / Drawing colours, layers, Darkness, Simplify the cut, Bridges) · Spray (Paint load, Lifted stencil, Overspray, Drips, Splatter) · Colours (Sprays / From the drawing, a row per layer + «Cloud»; a click opens the 18 sprays and only that row changes; Colour accent; Background cloud) · Reprint. The rest of SFINE has no slider: `sBase()` values.

**Source paper.** Only normalised when it is light (`stencilPaper`, lab `sPaper`: OKLab L > .8); with a dark or coloured background the background is part of the template. It starts from the background colour Diorame already knows (as Riso and Fotocopia: the base colour in light mode, white in dark mode).

**Thresholds on the drawing (v3.20.1).** `stencilTones` leaves out of its histogram the pixels of the scene's background colour (`frame.base`, the one Diorame flattens under the drawing; OKLab distance < .04), in light and dark mode, so the background does not take a class of the Otsu split; with less than 5 % of pixels left it uses the whole histogram. The light-paper exclusion stays. The thresholds cache is keyed by the background colour too (a theme or background change measures again). `srcPaper` stays white in dark mode: the dark background is paint. Measured: light mode unchanged; a frame at 60 % over `#050505` goes from .64 (background vs drawing) to .33 (the drawing's own split). **Fog caveat:** in dark mode the atmospheric fog tints the drawing itself towards the dark background — on the sample scene the background is never visible, and with fog on «Banksy en cartón» still lands at .3125 (almost all black) while with fog off it is .4375 in both modes. The exclusion cannot catch fogged pixels (they are a blend, not the background colour).

**CPU work and its policy** (`stencilScene.ts`). Colour zones = the scene's colours (`xeroxMarkers.xPool`). Thresholds (multilevel Otsu over the frame) and maps (drips, splats, bridges, cloud) are expensive: thresholds are computed at once the first time and then only with the camera at rest (reused in motion: no flicker); maps are computed on the still frame in an idle callback (≤ every 300 ms). **While the camera moves, drips, splats and bridges are OFF** (they would float off the drawing) and the cloud keeps its last map; when it stops they are recomputed and appear. «At rest» looks at the camera only (position, rotation, optics, the Move gizmo: motion indices 0–6 and 9) for 200 ms — the line wiggle and the particles do not count, or the maps would never appear with Stop Motion on. With a cinematic preset playing the camera never rests, so the live view shows no drips: stop the camera (speed 0) to see them; exports always have them. **Exports** compute the maps for every exported frame (GIF / sequence included; slower is acceptable) and reuse the live thresholds when they match. **Reprint** changes the GPU seed per tick; the CPU maps keep seed 1. The spray texture is generated once per session in CPU and shared by the live and export engines.

**Quality levels:** see the inventory.

**Known differences with the lab:** (1) `srcPaper` — the lab detects the drawing's dominant light colour as paper; Diorame uses the canvas background (white in dark mode). The thresholds shift with it (Otsu is sensitive); in dark mode the darkening of the sample scene comes from the fog (see «Thresholds on the drawing»). (2) The scanner follows the shared Resolution control (`lerp(1, .65, r)` px of softness) instead of the lab's .05 mm, so the spray is a little softer. With the same inputs both render the same (verified on the sample scene: Banksy en cartón, Multicapa, Callejero sucio).

### Super Riso · GPU and integration traps

Every item cost a bug. They are the checklist for porting or touching any Super Riso shader or pass.

1. **A uniform that is not set → NaN → the result depends on the GPU.** (Riso's `uFill` and v3.20.13's `uMu` / `uSetA` / `uSetB` are set on every render.) Stencil's SCUT without `uPxMm` divided by 0: empty layers on a real RTX, fine in the software renderer. Every uniform of every pass is set, every time; a render that "works in the software renderer" proves nothing.
2. **No derivatives (`fwidth`/`dFdx`/`dFdy`), no `texture()` on a mipmapped texture and no `break` / `continue` in the loops that reach them** [VERIFICADO, Lab L-8 → v3.27.6]. In ANGLE/Direct3D, inside a loop with `break` or `continue` (and in the functions called from it) a derivative is ZERO and `texture()` reads level 0; OpenGL and Metal compute them: the same shader gives two images. Riso had the three (`exS` with `textureGrad(dFdx, dFdy)`, `amDots` with `fwidth(spot)`, ink loops leaving with `break` / `continue`), so the other backends printed a softer screen and ink than Windows. The code now says what Direct3D was already doing, for every backend: `textureLod(…, 0.)`, a fixed margin (`aa = .01`), loops as `if(i<uN){…}`; antialiasing (`uAA`) and droplet density (`uTp`) of Stencil are computed in JS (`stencilEngine.ts`). Measured on the app (RTX 5070 Ti, same source image, a fresh engine per render, 28 cases): Direct3D 11 ↔ ANGLE OpenGL went from 14–72 % of the channels different to **0.05–0.30 %** (max 5–33, ≤ 0.001 % over 16/255; what is left sits on threshold edges — [SOSPECHA, Lab] the `sin` of `hash2` not giving the same bits in every compiler), and Direct3D before ↔ after is byte-identical in the 28. Outlier [POR CONFIRMAR]: `fx-lofi` in lossless mode, 22 % of the channels (max 18) between the two backends, not explained (the 2D upscale of the source at Resolution .1 and its mipmaps were not isolated). **What does NOT work:** removing only the `break` (the derivatives switch on and Windows changes 10–64 %). Static guard: `lab\tools\measure\guards\gputraps.mjs`. Fotocopia keeps 18 `break` / `continue` (`FS_XID`, `FS_XCOLOR`, `FS_XDIRT`), harmless because those bodies use no derivative and no mipmapped texture. Real Mac / iPad not tested: the «other backend» is ANGLE OpenGL on the same card (`--use-angle=gl`). Apply the same criterion to any equivalent construction you meet while porting.
3. **Int arrays go up with `uniform1iv`** (`RunApi.iv`; `uKind`, `uCh`), not as floats.
4. **Whole frame instead of tiles.** The lab renders in tiles with global coordinates; Diorame renders the whole frame (`uOff = 0`, `uImg` = target size, `HEADX` in `shadersCommon.ts`). Fotocopia and Stencil sizes are aligned to 4 so the ¼ targets fall on the full grid.
5. **No visible edge is derived from a ¼ mask (v3.26.83).** A binary mask at ¼, however blurred, shows its texel as a staircase when something thresholds it at full resolution. A ¼ mask may decide identity; the edge comes from the original at full resolution (`FS_XEDGE`, guard `markeredge.js`). History — the patch this replaces: **marker-mask blur ≥ 1.5 texels of the ¼ grid** (`xeroxEngine.ts`, still there for the identity). At ~3.9 px/mm (a ~1000 px canvas at Resolution .85) the lab's .8 mm blur was .78 texels and the marker edge showed the ¼ texel as a staircase. The lab never runs that low; its engine fed Diorame's exact parameters produced the same staircase, which is why it was not an integration bug. Lab v16 has the same floor.
6. **No specks or pores on fixed grid cells.** Cell hashes show the grid when enlarged. Use value noise, or round specks on rotated grids of different scales, grouped by patches (`pores()`, XGEN fog, XDIRT dust).
7. **Source paper.** `srcPaper` = the canvas background in light mode and **white in dark mode** (the dark background is ink/paint, as in Riso and Fotocopia); Stencil only normalises it when it is light (`stencilPaper`). Stencil's thresholds are measured **on the drawing alone**: pixels of the background colour are left out of the histogram (fallback to the whole one below 5 %), and the cache is keyed by that colour. Fog in dark mode tints the drawing itself and is not caught by that exclusion (pending list).
8. **CPU maps and the frame.** The flatten canvas is overwritten next frame: copy it (at map size) before computing in an idle callback. The maps' version goes into the frame key. Never recompute per live frame. «At rest» means the camera only (motion indices 0–6 and 9): the line wiggle and the particles do not count, and with a cinematic preset playing the camera never rests.
9. **Compare with the lab using the SAME inputs** (source paper, markers/layers, thresholds, `pxmm`, scanner). Most "differences" found were inputs, not shaders; the shader bodies are verified byte for byte against `tools/studio/shaders.*.js`. Instrument since v3.26.104: `tools/draw-stress/harness/labcompare.js` (the Lab engine built from a tag's sources in the Diorame page, same inputs; baseline residual 0.001–0.010 mean |Δ|).
10. **Test pitfalls** (see also CLAUDE.md, «Lecciones de medición»): `import()` of an app module from the console may load a second instance (Vite's `?t=`): use the exact URL from `performance.getEntriesByType('resource')`; a hidden or narrow browser pane freezes the `rAF`.
11. **Shader start-up (v3.26.95, Lab v23.11).** Never ask for `COMPILE_STATUS` / `LINK_STATUS` right after issuing a compile: it serialises the batch (cold shader cache: after a deploy that changes shaders, a private tab, a new device). `compile()` issues; `Program.u` checks at first use. Measured with `tools/load-timing/srstart.mjs --cold` (RTX 5070 Ti, ANGLE/D3D11, 4 alternated rounds): switching Super Riso on (Riso, 11 programs) blocks 1.04 → 0.72 s; switching to Fotocopia 6.2 → 5.9 s, because **`FS_XCOLOR` alone takes ~5.7 s to compile cold** on Direct3D (the other six ~0.2 s) and no parallelism shortens one program [VERIFICADO desktop; iPad / Metal not measured]. Warm unchanged (0.06–0.16 s). **Do NOT issue Fotocopia's / Stencil's programs at engine creation** to hide `FS_XCOLOR` (what the Lab does): measured (3/3), a program whose parallel link ends long before its first use did not reach Chrome's shader disk cache, so the NEXT session paid `FS_XCOLOR` again (4.1–4.3 s instead of 0.1 s); it only hid the cold cost (0.1 s if the user waited 8 s before switching, 3.7 s if not). Shortening Fotocopia cold means changing `FS_XCOLOR` — Lab first (`docs/ux-debt.md`). **v3.26.116 (Lab v23.31): the live view no longer blocks.** `Engine.ready()` polls without waiting and `applySuperRiso` paints without the effect meanwhile (`preparing.ts`, notice in the UI). Two more traps measured on the way (RTX 5070 Ti, ANGLE / D3D11, `srstart`-style runs, fresh profiles): (a) the FIRST status query after issuing a batch waits for the GPU process to translate it (275 ms for one `getProgramParameter`, 500 ms in all for Riso) — so nothing is asked until a `fenceSync` of the batch is signalled; and the C2a variant `FS_SPREAD_LL` (the default lossless level) compiled at first use cost 575 ms — `ready()` covers the variants of the live modes. (b) **Waiting for `COMPLETION_STATUS_KHR` and using the program after it finished kept it out of Chrome's shader disk cache — EVERY session compiled Fotocopia cold again** (9.6–10 s without the effect in sessions 2 and 3, against 0.15 s with the blocking first use; same new shader both ways). The Lab v23.31 uses the same pattern: probably the same loss there [POR CONFIRMAR in the Lab]. Fix: `shaderCache.ts` — a worker compiles the same sources and waits for each link on its own thread; the page asks nothing until it is done. Result, 3 alternated cold rounds (v3.26.115 → v3.26.116, build served locally): switching Super Riso on 0.79–1.06 s blocked → **0 long tasks** (effect at ~0.3 s); switching to Fotocopia 6.8–8.2 s frozen → **no block of the compile** (effect at 10.6–12.7 s: the new `FS_XCOLOR` compiles longer, as in the Lab, 5.6 → 9.0 s); sessions 2 and 3 of a profile: Fotocopia effect at 0.17–0.23 s. What remains above 100 ms is not the compile: the first Riso frame (target allocation, LUT; ≤ ~200 ms, sometimes) and Fotocopia's CPU maps every ~300 ms in motion (80–194 ms; v3.26.115 had them too, 65–147 ms). **Exports** keep their own engine and its blocking first use: they always carry the effect, but the FIRST export of a technique in a browser that never compiled it blocks for the whole compile (~15 s measured on the dev server) — the export context does not reuse the live view's nor the worker's programs within that session (from the next session it reads the disk cache). **Since then:** one export engine kept for the session and warmed in the background once the live view is ready (`exportEngine.prewarmExport`): measured cold on the dev server, an export 15 s after the effect appeared took 353 ms (longest task 159 ms); one started the moment the effect appeared still waits for the rest of its compile (11.6 s) — issuing it at the same time as the live view did not make it any earlier. iPad / Metal not measured. **v3.27.4 — what that block really was, and a second one found on the way** (`tools/load-timing/srexport.mjs`, fresh profiles, `--disable-gpu-shader-disk-cache`, RTX 5070 Ti, dev server): (a) the export launched the frame AFTER the effect appears does not wait for a compile any more (0.37–0.51 s longest task, 5/5: the HQ render itself, 0.34 s with everything compiled); the multi-second block is the export launched WHILE the technique compiles (1.5 s after choosing Fotocopia: ONE task of 8.2–11.3 s, 2/2; Stencil 1.0 s; Riso at switch-on 0.8–1.05 s) — the export engine's blocking first use. Fixed: the export asks `exportReady()` until it is true (`exportWait.ts`): 0.31–0.40 s (4/4), Stencil 0.54 s; Riso at switch-on stays at ~1.0 s (0.6 s with everything compiled: ~0.4 s of first use after the link is complete, not a compile). (b) **While a technique compiles cold the page gets NO frames, although its main thread is free** (no long task): choosing Fotocopia, `requestAnimationFrame` fired at 13–229 ms and then not until 9 063 ms (gap 8.8–9.2 s, 3/3, headless and in a real window). Cause measured: the cache warmer (`shaderCache.ts`) waits for each link with a blocking `LINK_STATUS` in its worker, and that wait holds the GPU process, which presents every frame of the page — with the warmer stubbed (`--nowarm`) the same compile gave 561 frames, largest gap 67 ms. So on this GPU the canvas wait («Calentando la fotocopiadora…», shown after 1 s) and the export's «Preparando Super Riso…» are in the DOM but not on screen until the compile ends; clicks and timers are served. NOT fixed in v3.27.4 (the warmer is what puts the programs in the disk cache: trap (b) above). **v3.27.5 (6 Dec 2026) — the disk cache does not need a blocking wait; it needs the link to be resolved by a command of the page** (`srexport.mjs --noexport`, fresh profile then the same profile twice more, ≥ 3 rounds per case, headless and in a window; table in `tools/load-timing/README.md`). Read in Chromium's source and consistent with every measurement [mechanism POR CONFIRMAR step by step]: with `KHR_parallel_shader_compile` enabled, `linkProgram` carries a completion query and the GPU process resolves the link itself when it completes, outside the window in which a finished binary is also written to disk — it stays in the GPU process's memory. So: (1) a worker that polls `COMPLETION_STATUS_KHR` with the extension enabled before linking keeps the frames (gap 33–50 ms) but EVERY session is cold (13.6–14.1 s), as (b) above; (2) warming later, with the effect on screen, writes nothing: the late worker finds the 7 programs in memory (15–16 ms) — which also corrects the note above, a context that links the same sources AFTER another finished them does reuse them within the session; (3) **the worker links BEFORE enabling the extension (no query), enables it only to poll, and asks `LINK_STATUS` once complete**: gap 33–83 ms instead of 9.1–13.3 s, 757–888 frames instead of 7–20, sessions 2 and 3 at 0.18–0.25 s (0.16–0.37 s before). Cost: Fotocopia's first appearance at 12.8–14.9 s instead of 9.5–13.8 s — two `FS_XCOLOR` compiles at once (page and worker) with the page painting. Prototype measured, not in the repo: the page issuing its programs when the worker is done (they then come from memory) gives 9.2–10.3 s with the same frames and cache; it changes when `engine.compile()` issues, and the export engine must wait for the same warmer. `--cold` cannot be session 1 of a cache test (it does not write). `docs/ux-debt.md`. **v3.27.7 — that step, done** (`engine.ts` notes the programs and issues them when the warmer is done with their sources; `warmShaderCache` answers for sources already sent only when they are finished). One round per case, same machine and method [VERIFICADO desktop, 1 pass each; iPad / Metal not measured]: Fotocopia's first appearance at 9.5 s with a largest frame gap of 50 ms (562 frames), second session of the profile 0.22 s; Riso at switch-on 0.37 s, Stencil 0.91 s; a PNG launched 1.5 s after choosing Fotocopia (`--cold --at=1500`) arrives 8.6 s after the click with 488 frames and a longest task of 239 ms (14.4 s after choosing it in v3.27.5). **v3.28.1 (Lab v23.41) — the wait itself, shortened: one colour program per medium and compile per technique.** `FS_XCOLOR` was one program holding the marker and the watercolour; measured alone, cold [VERIFICADO, Direct3D 11, a new Chrome per case]: the whole 10.1 s, the marker 5.8 s, the watercolour 0.56 s — and the loop of 6 inks is NOT the cost (5.8 → 5.0 s with one ink). Now `FS_XCOLOR_M` / `FS_XCOLOR_W` (a `const int uMed` in front of the same text), and the engine compiles a program the first time it is asked for, so the warmer gets the technique in use and, in Fotocopia, its medium. First appearance, new profile, one pass each (`srexport.mjs --noexport`; B/W and watercolour with the style already chosen): Fotocopia B/W 9.7 → **0.29 s**, watercolour 10.2 → **0.83 s**, marker 9.9 → **5.6 s**; Riso 0.41 → 0.40 s, Stencil 1.00 → 0.94 s; second session of the profile unchanged (0.13–0.39 s); largest frame gap while it compiles 17–33 ms. Not done, on purpose: issuing ahead the programs of a technique that is not in use (b, above) — the Lab does precompile at idle, the app does not. What is left: the marker's ~5.6 s, which only a rewrite of the marker shortens (it changes the image: Lab first, with Moisés). **v3.29.3 — hidden, not shortened:** the marker's sources go to the WORKER ahead of time (`prewarmMarker.ts`: 8 s after the app loads, in idle, and once Super Riso's technique is ready; desktop only) and they DO reach the disk cache — the loss above was for programs the PAGE issued ahead. Measured [VERIFICADO desktop, 2 passes each]: Fotocopia ≥ ~15 s after opening the app 5.7 → 0.16 s; a session that only warmed, then one that picks Fotocopia at once, 0.16 s; no frame gap over 50 ms in DRAW while it compiles.

### Super Riso · provenance: the Lab is the canonical source

The **Super Riso Lab** (`C:\Users\Usuario\Desktop\Diorame\lab`, outside this repo) is the visual and code reference of the three techniques. **Version control since 25 Nov 2026:** `lab\web` is the public repo `DrKlanes/super-riso` (GitHub Pages, super-riso.dumaker.com); `lab\tools` (the canonical sources in `studio\`, and `measure\guards\`: the Fotocopia v2 guards) is the private repo `DrKlanes/super-riso-lab-tools`, tagged per Lab version from v23.13; the rest of `lab\` is not versioned. Contents: `tools\studio\` (`shaders.studio.js` Riso, `shaders.xerox.js`, `shaders.stencil.js`, `engine.studio.js`, `ui.src.html`), `research\` (`riso-anatomia.md`, `xerox-anatomia.md`, `stencil-anatomia.md`, `PLAN-super-riso.md`), `lab\` (published versions `super-riso-lab-vN.html`). Its `tools\README.md` carries the list of sources and the Lab ↔ Diorame table.

**Lab v23.46, ported in v3.29.14:** hand colour by layers — the split votes among every zone and the counter only switches inks on, lighter same-family washes run under darker ones (`FS_XID` `uLay`, `uNKey`), and «white gaps» are dealt stably (`regionCore` `stable`); `xerox.rv` 1 keeps saved scenes as they were; `portsync.mjs` with `FS_XID` identical. **Lab v23.45, ported in v3.29.8:** `waterF`'s early return where the wash does not cover (same pixels, less GPU), 1:1; `portsync.mjs` in green (19 identical, 7 different and annotated, 1 only in the Lab). **Lab v23.43 (acuarela-borde), ported in v3.28.6:** the watercolour at low «Descuido» (0–35 %) reads the full-resolution field with no sway (`FS_XCOLOR_W`: `uFull`, `mkW`, `waterF`; the engine runs XEDGE for it; `xWFull` in `xeroxParams.ts`), 1:1; `portsync.mjs` in green (19 identical, 7 different and annotated, 1 only in the Lab). **Lab v23.42 (L-4), ported in v3.28.2:** `FS_SCREEN`'s solid threshold (`clamp(uSolidLv,.93,.985)`) and Fotocopia's `sd()` on `offset` (`xeroxParams.ts`). **NOT ported:** Stencil's wall pores at any resolution (`FS_SPRAY`: `pores1` × 9 samples per pixel, `* .61`) — the live engine's GPU time rose 0.60 → 0.98 ms per frame (+63 %), over the 10 % allowed; `FS_SPRAY` is annotated in `portsync.mjs` (`ESPERADO`) and the debt is in `docs/ux-debt.md`. Does not apply: the grain against ppi (`FS_SCANW`, `simK`, `boxDown`) — Diorame does not export by ppi. `portsync.mjs` in green: 19 passes identical, 7 different and annotated, 1 only in the Lab. **Riso synced with Lab v23.36** (v3.27.6: `EXF` byte-identical to `shaders.studio.js`; `FS_SEP`, `FS_SCREEN`, `FS_SPREAD`, `FS_COMPOSE` and `FS_SCAN` with only the differences of always — tile coordinates, `gpx()` in the Lab against `gl_FragCoord.xy` here, and the flipped SCAN; `lab\tools\measure\guards\portsync.mjs` in green: 18 passes identical, 6 different and annotated). **Fotocopia synced with Lab v23.41** (v3.28.1: the hand colour as the template `XCOLOR` and the two programs `FS_XCOLOR_M` / `FS_XCOLOR_W`, `portsync.mjs` in green — 20 passes identical, 6 different and annotated; v3.28.0, Lab v23.40: `FS_XGEN` with the Grain branch — `uTone`, `uBody`, `uFine` —, `portsync.mjs` in green with `FS_XGEN` identical again; v3.26.116, Lab v23.32: the seven `FS_X*` bodies byte-identical to the tag's `shaders.xerox.js`, `FS_XCOLOR` now in `shadersXeroxColor.ts`; before that, Lab v23.18 in v3.26.104, Lab v23.16 in v3.26.100 and Lab v23.9 in v3.26.86). **History — synced with Lab v23.8** (v3.26.83: the seven `FS_X*` bodies byte-identical to `shaders.xerox.js`, which is verbatim inside the published page; v3.22.0: the six `FS_X*` bodies checked against the published v22 page, ignoring whitespace. v3.20.13: the Riso shader bodies are byte-identical to `shaders.studio.js` apart from the tile coordinates and the flipped SCAN; the `FS_X*` and `FS_S*` bodies are byte-identical to `shaders.xerox.js` / `shaders.stencil.js`, checked in the v3.20.1 audit; v17 changed nothing that Diorame uses — `.dior` work in the lab's UI, not ported; v19–v20 are intermediate steps folded into v21's diff).

| Lab | What | Diorame |
|---|---|---|
| v7 | Fotocopia validated | 3.19.0 |
| v13 | «Color a mano» by zones (`pal`/`over`/`box`) | 3.19.1 |
| v14 | Stencil | 3.20.0 |
| v15 | specks without grid (`lab-v14-a-v15-motas.diff`) | 3.20.1 |
| v16 | marker mask blur ≥ 1.5 texels | 3.20.1 |
| v18 | Riso: FILL (overprint), single ink in darks, continuous solids, no twin inks, Imperfection curve (`riso-v17-a-v18.diff`) | 3.20.12 |
| v21 | Riso: optical-density LUT + trilinear SEP0 (gradients without bands or rings), FILL only under solid ink, solids closed later (`riso-v18-a-v21.diff`) | 3.20.13 |
| v22 | Fotocopia: marker stroke ends against the contour computed per pixel (`xerox-v21-a-v22.diff`); the Lab opens `.dior` through `dior-render.js` (`ui-v21-a-v22.diff`, §8) | 3.22.0 |
| v22.8 | Stencil: loaded paint fills the wall pores (`FS_SPRAY`, the `pores()` factor; the pores used to cut through solid black) | 3.22.4 |
| v23.6 – v23.8 | Fotocopia · marker: the edge comes from the original at full resolution (`FS_XEDGE`), the ¼ mask only gives the identity; no paper halo against black or between two colours (`xerox-v23.5-a-v23.8.diff`) | 3.26.83 |
| v23.11 | Start-up: the 19 WebGL programs are compiled and linked at once and checked at first use (`KHR_parallel_shader_compile` where available): cold start 8.6 s → 1.2 s, same GLSL. Bridge heartbeat `superriso:loading`; a failed `dior-render.js` import is retried once with `?v=` | 3.26.88 (bridge) · 3.26.95 (the app's engine: deferred status per batch, NOT the up-front issue of every technique — trap 11) |
| v23.12 | Full-screen loading state when the scene comes from Diorame (`?from=diorame`, or a scene sent to an open Lab): no sample image; real phases «Preparando las tintas…» (start-up) → «Recibiendo tu escena de Diorame…» → «Dibujando tu escena…» → fades out once the preview is painted (15 s at most); a reassuring line after 6 s in a phase; failure with «Reintentar» and «Descargar .dior» (the file received); no scene in 20 s → «Volver a Diorame» / «Ver la imagen de ejemplo». ES/EN by the browser language, light/dark, `prefers-reduced-motion` | 3.26.93 |
| v23.13 | «‹ Diorame» works: closes the Lab tab, or goes to Diorame in the same tab; asks first with unexported changes (§8, «Bridge Diorame → Lab») | — (Lab only, no app change) |
| v23.14 | Fotocopia v2, phase 2 (UI only; engine and shaders untouched): while zooming / panning a `.dior` the Lab shows the LAST PRINT reframed, never the raw drawing blurred; the preview is computed at the stage's device pixels (floor 2048 px as before, cap 4096 px, 2048 on tablets / phones / low memory, never above the export); back to sharp in 0.13–0.21 s instead of 1.7–2.0 s (80 ms debounce, no PNG round trip, whole-drawing ink analysis memoised per drawing). Export and preview at rest byte-identical to v23.13. `docs/fotocopia-v2-proposal.md` §7 | — (Lab only, no app change) |
| v23.15 | Fotocopia v2, phase 3 · toner (`shaders.xerox.js`; one new engine parameter, `tex` → `uTexPx`): the thresholds of `XLUM` and of each `XGEN` generation span at least one pixel of their signal (edges get coverage instead of a staircase: guard G1 40.7 % → 6.5 %); specks, fog and dust have a 0.07 mm minimum radius and proportional coverage; mid-tones no longer show a checkerboard — Diorame's ink texture (square-cell noise of ±1 %, one cell per project unit, so it grows with the Lab's zoom) is flattened before the threshold, the toner cluster is never finer than 1.25 px, and the grain carries a two-scale mottle. Riso and Stencil byte-identical. `docs/fotocopia-v2-proposal.md` §7 | 3.26.100 |
| v23.16 | Fotocopia · toner grain (`XGEN`): the grain's gradient counts half in the threshold width (crisper specks), the cluster may go down to 1 px (was 1.25) and the mottle follows the grain size (15 × and 6 × `uGrain`, weight .09) | 3.26.100 |
| v23.17 | Fotocopia · «dry toner» only with hand colouring (`XGEN`, `XCOMP`, uniform `uTDry` ← `tonerDry` = marker or watercolour, set on every render); without colour, identical to v23.16 | 3.26.104 |
| v23.18 | Fotocopia · marker without saw teeth (`XCOLOR`: `strokes` with full candidate windows and one-pixel ramps from mm distances, `markerO` / `oriSeam` / `marker`; `regionMaps` → orientation map PER COLOUR, one row of 3 columns per marker at half resolution, `__srOriRows` → uniform `uOriRows`, set on every render; 0 = the old 1-texel map path). Hand colours: each pick bound to ONE zone (`xOverBind`, one to one) and an edit removes its own row's pick, not the nearest one (the same bug was in Diorame: `xOverFor`). Riso's «×» fix of v23.18 is Lab UI only | 3.26.104 |
| v23.19 | Stencil redoes its maps when the image is reframed (its cache was keyed without the framing) | — (Diorame keys its Stencil maps by the camera: it never had the bug) |
| v23.20 – v23.24 | Photo mode: Screen (lpi) and Angle in the Copier; the screen 5–80 lpi on a logarithmic slider (v23.24; shader: `uAngOn` / `uScrAxis`, 45° = the v23.19 text). Colours: counter «− N +», gamuts Markers / Watercolours (v23.22–v23.23) | 3.26.116: the shader, the 5–80 lpi logarithmic screen in «Tamaño de trama» (photo mode shows «N lpi») and the Angle as segments under «Trama» in photo mode (`xerox.photoAng`, `snapPhotoAngle`); no counter |
| v23.25 – v23.28 | Lab UI only (framing, anatomy F2 + F3, honest colour counter); v23.28 exact colours of a `.dior` through `paletteOf` ordered by importance (∛area × ΔE00) | — (reported, not ported: Diorame orders zones by chroma) |
| v23.29 – v23.30 | Dirt at 0 % is clean glass (`gd()` in `xBase`; `FS_XGEN` fog particles only with fog > 0) and continuous 0–10 %; markers 16 (6 fluorescent · 6 fibre · 4 pastel); 27 sprays in five families (`sg`) | 3.26.116 (gamuts behind `gv` / `sg`: scenes saved before keep their automatic colours) |
| v23.31 | Marker gaps per pass in scale with Sloppiness («Muy fuerte»), replacing the soft mask; `whenReady`: no frozen page while a technique compiles | 3.26.116 (the engine's wait, plus the cache worker: §14 trap 11) |
| v23.32 | Lab ES / EN (`?lang`) and help texts | 3.26.116: «Super Riso ↗» opens the Lab with `?lang=` of Diorame (a reused tab keeps its language) |
| v23.33 | Safe export (render queue per engine, panel waiting while exporting, blobs freed, loupe = export); touches `engine.studio.js` and `ui.src.html`, no shader file | — (files changed since the v23.32 tag checked; not ported) |
| v23.34 – v23.35 | Lab UI only: controls and help texts (L-2), saving of styles and hand colours (L-3); `ui.src.html` and `i18n\`, no shader file, no engine | — (Lab only, no app change) |
| v23.36 | `.dior` drawn the same in every session (L-7: the Lab lends a seeded `Math.random` during `renderDior` and passes `seed`). Riso the same on every graphics backend (L-8: `EXF` `exS` with `textureLod`, `amDots` with `aa = .01`, loops of SEP / SCREEN / SPREAD / COMPOSE as `if(i<uN){…}`; on Windows not a pixel changes) | 3.27.6: `renderDior({seed})` (§8) and the Riso shaders (`shadersCommon.ts`, `shadersSeparation.ts`, `shadersPrint.ts`, and the `continue` of the lossless SPREAD in `shadersFast.ts`); trap 2 |
| v23.37 – v23.39 | «Tamaño de trama» also in Line mode (`xBase`: the curve Diorame already had); export cap on tablets and phones, textures only of the active technique; start-up never shows an unfitted image. `ui.src.html`, `engine.studio.js` and texts, no shader file | — (Lab only; the Line curve was already Diorame's) |
| v23.40 | Fotocopia · Grain mode: greys from the density of the toner grain (`FS_XGEN`: `uTone`, `uBody`, `uFine`, first generation only; `XLUM` with `soft` 1), finer grain only in Grain (to .015 mm, `xGrainG` / `xFineG`), «Escaneado» slider in the three modes (`xScanBlur` / `xScanNoise`, JS only), «Foto» → «Trama» / «Screen» (label), factory style «Foto fotocopiada» | 3.28.0 (1:1; the scanner noise curve is anchored on Diorame's Resolution value instead of the Lab's fixed .3) |
| v23.41 | Fotocopia appears sooner the first time: one colour program per medium (`XCOLOR` → `FS_XCOLOR_M` / `FS_XCOLOR_W`, no `uMed` uniform) and programs compiled when asked for, per technique and medium (`need`, `progsReady(tech, params)`, `warm`); idle precompile of the rest, one list at a time. No pixel changes | 3.28.1 (shaders 1:1; `ready(tech, hand)`; no idle precompile here: trap 11) |
| v23.42 | L-4, ranges and scales: Riso «Umbral de sólido» without a dead stretch (`FS_SCREEN`, `clamp(uSolidLv,.93,.985)`); Fotocopia «Descuido» 0 % no longer displaces the colour (`xBase`, `sd()` on `offset`); Stencil wall pores at any resolution (`FS_SPRAY`); on export the grain keeps its size in mm (`simK`, `boxDown`, `FS_SCANW`) | 3.28.2: solid threshold 1:1 (no slider here: same output) and `sd()`; wall pores NOT ported (live engine GPU +63 %: `docs/ux-debt.md`); grain against ppi does not apply (no export by ppi here) |
| v23.43 | Fotocopia · watercolour edge without steps at low «Descuido»: from 0 to 35 % the wash goes in a straight line to the full-resolution field (XEDGE, blurred like its overflow) and its sway to 0; from 35 % up, `water()` as always (`FS_XCOLOR_W`: `uFull`, `mkW`, `waterF`; `XMEDP` with `xedge`; `xWFull`) | 3.28.6 (1:1; Lab ↔ Diorame in the residual at 0 / 15 / 60 %; engine GPU +41 % live below 35 %, fps unchanged: `docs/ux-debt.md`) |
| v23.44 | Lab UI only: «Acerca de» panel (`ui.src.html`, `i18n\`), no shader file | — (the app has its own Ko-fi since 3.28.8) |
| v23.45 | Fotocopia · watercolour below 35 % of «Descuido» costs less GPU: `waterF` returns 0 where `cov` = 0, before the 18 rim reads (same pixels) | 3.29.8 (1:1; engine 5.84 → 5.08 ms live at 0 %, `docs/ux-debt.md`) |
| v23.46 | Fotocopia · hand colour: inks add up (every zone in the split, the counter only switches inks on; glazes of the same colour family, `FS_XID` `uLay` / `uNKey`) and «white gaps» dealt stably (rendezvous per position, neighbours differ, small gaps dropped first; `regionMaps` `stable`); `st.x.rv` | 3.29.14 (1:1; `xerox.rv`) |
| v23.47 | Fotocopia · watercolour gamut 8 + 8: Quinacridone rose and Permanent green light (`GAMAS.water`, `gv` 4; `GAMAS29` for gv 3); the style header no longer reads «modificado» on a state saved before v23.46 (`slice` without `rv`) | 3.29.15 (gamut 1:1; the header fix is Lab-only UI) |

**Port of Lab v23.36 (v3.27.6), how it was checked** [VERIFICADO, RTX 5070 Ti, Chrome headless with a throwaway profile; two temporary Vite servers — code before and after — and ONE harness for both]. *The A/B without copying the repo:* two `vite` run from `app` with a `--config` kept outside it that imports `vite.config.ts`, adds a `load` plugin (`enforce: 'pre'`) serving the changed files from a folder filled with `git show HEAD:<path>`, its own `cacheDir`, a fixed port and `open: false`; nothing is written in `app`. Other backends on the same machine: `--use-angle=gl` (OpenGL), `d3d11-warp` (software), `d3d11on12`, `vulkan` — they tell «the shader» from «the driver», they do not replace a real Mac or iPad. *Text:* the 15 Riso pieces against `shaders.studio.js` with only the known differences; `portsync.mjs` and `gputraps.mjs` in green. *Before ↔ after on Windows (Direct3D 11), a fresh engine per render:* 28 cases (19 presets at full level + clean / cmyk / zine-dots in lab, lossless, preview and light), **28/28 byte-identical**, repeatable. *Through the app's real export path* (`renderExportFrame`, the persistent engine of `exportEngine.ts`), 77 cases: on **D3D11on12** (same card, same HLSL translation) before ↔ before 77/77 identical, after ↔ after 77/77 identical, **before ↔ after 33 identical and the rest ≤ 0.0045 % of the channels, max 3/255**. On native Direct3D 11, 3 + 3 alternated sessions: the 34 Stencil / Fotocopia / 2D controls identical in the 9 pairs, 25 Riso cases within the Lab's rule (≤ 16/255 in ≤ 0.1 % of the channels), **18 above it** (0.5–3 % of the channels, max 7–15; worst `riso-inks8-dots/flat` 1.6 % max 79 and `riso-imp1/forward` 9.8 % max 38, which differ 7–8 % from themselves) — fine grain inside ink masses, and not the port: see the next paragraph. *`renderDior({seed})`:* `seed: 1` alone = the Lab's wrapper alone = both together (between two identical calls 1 level moves in ~1 pixel, the 2D raster, also before); with a view, exact; `Math.random` restored; without `seed` two calls differ 22 %; the old code ignored `seed` (22.7 %). *Shader cache (v3.27.5):* it is rebuilt with the new text — Riso `effectAt` 334 ms on a new profile, 153 / 134 ms the next sessions (before 384 / 135 / 118), frame gap 17 ms; Fotocopia on the ported tree 15.9 s the first time (gap 50 ms; three dev servers running) and 233 / 217 ms after. `npm test` 1002 passing. **Not tested: real Mac / iPad** (Metal).

**The persistent export engine drifts on native Direct3D 11 with NVIDIA (found while checking v3.27.6; older than it; open).** One WebGL engine asked for the SAME render again and again changes its own output: against a fresh engine, the same case six times gives identical, 0.001 %, 1.7 %, 6.86 %, 6.86 % of the channels; a sequence of 15 presets ends with 12–13 different (up to 8.6 %, max 59). With the shaders of v3.27.5 and with the ported ones alike. [VERIFICADO] It happens only on native D3D11: zero differences on ANGLE OpenGL, D3D11 WARP (software), D3D11on12 and Vulkan on the same machine. Cause [POR CONFIRMAR]: the driver re-optimising shaders in the background is the plausible one. **What it is NOT** [VERIFICADO, each ruled out by measuring]: the 2D source drawing (same fingerprint), a uniform left unset (all equal between renders), the source texture or its mipmaps (equal level by level), the upload path (CPU / copy), a missing `finish()` / `flush()`, textures left bound to units, the timer query (`EXT_disjoint_timer_query` always / never), ANGLE's translation (WARP and D3D11on12 share it and do not drift), or the port. Consequences: an export of Riso is not reproducible bit by bit between sessions on that backend, and `__superRisoHash` is unstable (8 of 18 fingerprints differ between two sessions of v3.27.5 untouched). **To compare two versions:** a fresh engine per render, or Chrome with `--use-angle=d3d11on12`. Not fixed (it would touch the engine's lifetime, v3.26.116); first to check in the Lab whether its engine drifts too. `docs/ux-debt.md`. **v3.28.3 (7 Dec 2026) — robust fix: a new engine per export** (`exportEngine.ts`; the kept engine only prepares the programs, which then come out of the GPU process's memory: trap 11). Measured in Chrome headless with a throwaway profile, RTX 5070 Ti, native D3D11, dev server, example scene at 1000×750, seeded, the export render (`renderSnapshot`) 10 times per case [VERIFICADO]: kept engine, 2–6 different fingerprints per case in 6 of 7 cases (Riso, Riso «zine», Stencil, Fotocopia marker ×1 and watercolour; so NOT only Riso), and other values again in a second round; new engine per render, 1 fingerprint per case; new code, 1 fingerprint in 20 renders in the 5 cases at ×1, equal to the old code with a new engine per render (no change of look). Cost: +20–30 ms per export (Riso 16 → 36 ms, Fotocopia 85 → 110 ms, Stencil 260 → 280 ms). **A second, independent cause is left at HQ ×2** [VERIFICADO]: Riso ×2 gave 2 fingerprints in 10 (3 of 20 renders) and Fotocopia ×2 1 of 20 — it is the accelerated 2D canvas at 2000×1500, not Super Riso: the 2D render alone, with no Super Riso, gives 5 fingerprints in 40 at ×2 (1 in 40 at ×1), the engine's output follows the source one to one, and with `--disable-accelerated-2d-canvas` source, engine and result are identical 40 of 40. It is the old «`__superRisoHash` is not deterministic in Riso HQ×2» (v3.26.94). Not fixed: forcing those canvases to the CPU changes the antialiasing (the look); **out of scope of v3.28.5, still open**. **v3.28.5 — the 2D source no longer reads `Math.random`** (Moisés's decision A): ink texture (seed 1, the Lab's), grain noise, grain jitter, grunge step and particles of an export come from fixed seeds or from the frame number (`utils/seededRandom.ts`). Through the UI (example → Cine → «Plana» → Super Riso Riso, grain 50, fog, distortion and Stop Motion on, `Math.random` free): two «Resolución de pantalla» PNG, the same SHA-256 [VERIFICADO, built-in browser]. **The drift does not show in the built-in browser of the Claude desktop app** (Electron, same GPU, same native D3D11 renderer string): kept engine and new engine gave the same fingerprint in every case, 10 + 4 + 4 + 4 renders — a pass there proves nothing about the drift; measure in Chrome. `docs/informes/2026-12-07-exportacion.md`.

**Port of v23.17 + v23.18 (v3.26.104), how it was checked** [VERIFICADO, RTX 5070 Ti, dev server, Claude's browser pane]: the seven `FS_X*` bodies byte-identical to `shaders.xerox.js` at tag `v23.18` (script over the committed text, CRLF normalised). Lab ↔ Diorame with the SAME inputs (trap 9: the Lab engine built from its sources at `v23.18` inside the Diorame page, same source canvas, same `xeroxParams`, same orientation map): `regionMaps` output byte-identical to the Lab's (example scene and test sheet); print mean |Δ| 0.001–0.010 levels, ≤ 0.008 % of pixels over 16 (marker 0 / .55 / 1, watercolour, B/N; 960 and 1440 px) — the same residual as v3.26.103 against Lab v23.16 (0.001–0.010; the Lab renders in tiles with a margin, Diorame the whole frame), while v3.26.104 against Lab v23.16 differs by 3.3 (marker) and 1.3 (watercolour). `__superRisoHash` (3 passes each): Riso, Riso fanzine, Stencil, Fotocopia flyer and photo identical; Fotocopia watercolour changes (the dry toner, expected). `__markerEdgeCheck` 6/6 with no known failure (edgePx lower in all six than v3.26.103). Hand colours through the real panel on a scene with a red and a dark red (≈ .003 apart): before, picking Verde on row 1 turned row 2 Verde too, and picking Azul on row 2 changed row 1; now each row keeps its own pick and ↺ resets only its row. **Not measured:** iPad, the live CPU cost of the new `regionMaps` (Lab: +10–15 ms, idle callback here), the cold compile of the new `FS_XCOLOR` in the app (Lab: 5.6 s vs 5.9 s).

**Fotocopia at screen resolution (v3.26.105, app only; the Lab's preview model of v23.14) [VERIFICADO, desktop; iPad sin medir].** *Cause of «Tamaño de trama at 0 is still coarse»:* the toner grain has a floor of ONE simulated pixel (`grainF`: cluster `max(3·uGrain, 1 px)`, mottles `max(15·uGrain, 3 px)` and `max(6·uGrain, 1.5 px)`), and Diorame simulated at canvas px — CSS px, which the browser stretches by the DPR. A 1366 px canvas at Resolution .85: 5.2 px/mm, sim 1240 px, all three terms already on their floor at Screen size 0 (dead zone 0–.28 of the slider); one simulated px = 1.1 canvas px = **1.65 screen px** at DPR 1.5. Lowering the slider's minimum (grain .035 → .02 mm) gives a byte-identical render (SHA-256, 3 passes, example scene in CINEMA and flat view, grey wedge). The Lab's preview runs at the stage's device px (≥ 2048, ≤ 4096) with a fixed .06 mm grain: one texel ≈ 1.55 screen px on A4 landscape, ≈ 1.1 on A3, 1.0 on A2 (ppp only caps the preview below the screen). *Fix:* `frame.prepare` simulates Fotocopia at `canvas / renderScale × DPR` (`xeroxScale`; cap 4096 px, 2048 on iPad / phones / ≤ 4 GB, as the Lab; the factor goes into the key, so a DPR change re-renders) and `drawFrom` reduces it into the canvas with `imageSmoothingQuality 'high'`. Grain floor = 1.1 screen px (the Lab's A3). In v3.26.105 the ×1 exports used the device's DPR too; **since v3.26.106 they use a fixed DPR 2** (below); HQ ×2 already simulates above the screen at DPR ≤ 2 and is unchanged; Riso and Stencil untouched. No shader changes. *Measured* (1366 × 1024, DPR 1.5, RTX 5070 Ti): sim 1240 × 932 → 1864 × 1396; engine GPU median 2.1 → 4.4 ms, upload + engine + reduction 2.8 → 5.0 ms (8 alternated rounds × 6); engine work textures 100 → 224 MB (RGBA8; the export engine is another instance); G1 (the Lab's toner sheet as a Diorame scene, «Flyer punk», Dirt 0, 3 pans, measured on the output canvas) **14.0–14.7 % → 6.5–9.0 %** (the Lab's limit is 12: Diorame was over it at its live resolution and no app guard saw it); `__markerEdgeCheck` 6/6 (edge and stair equal or better, HQ ×2 identical); `__superRisoHash`: Riso, Riso fanzine, Stencil and every `-hq2` identical to v3.26.104, Fotocopia ×1 changes. Live path checked through the UI (example scene → Cine → Super Riso → Fotocopia, `?srdebug=1`): canvas 1024 × 768 → sim 1396 × 1048. Variants board (V0 / V1 / V2, example scene and a grey wedge, CINEMA and flat, Screen size 0 and 35, 100 % and ×3) judged by Moisés. *Pending:* iPad — 1.5× the pixels at rest and in the light mode (res .5 → .75), ~224 MB per engine; if it does not fit, the lever is a lower cap on preview devices. *What it was NOT:* the slider range; the scanner (.06 mm since v3.26.100).

**Deterministic Fotocopia exports and the G1 guard in the app (v3.26.106) [VERIFICADO, desktop].** *Exports (Moisés's decision):* every render with `isLive` false — PNG of the flat view, DRAW and Formato, GIF, PNG sequence (`skipCinematicOverlays`) — simulates Fotocopia at `canvas / renderScale × 2` (`XEROX_EXPORT_DPR`), whatever the screen; same caps as the live view (4096; **2048 on tablets, phones and ≤ 4 GB devices**, so on an iPad an export of a canvas wider than 1024 px simulates at 2048 and differs from a desktop's). HQ ×2 is unchanged (canvas / 2 × 2 = ×1). The live view keeps the real DPR. Checked: the example scene, seeded, through `renderSnapshot` (CINEMA forward at 1366 and 1000 px, flat view at 1366) with `devicePixelRatio` forced to 1, 1.5 and 2, 3 passes each: one SHA-256 per case at the three DPRs, sim 2484 × 1864 at 1366 px. *Not covered:* CINEMA's PNG «Vista» (×1) is NOT a re-render — it is the live canvas upscaled to device px (`exportHandlers.ts`, unchanged since before Super Riso): its size and content follow the screen, as always. MP4 records the live canvas (not deterministic, as before). *View vs export on screens with DPR ≠ 2:* the export simulates at ×2 and the view at the screen's DPR, so on a DPR 1.5 screen the exported toner grain is a little finer than the view's (floor .55 vs .73 canvas px), on a DPR 1 screen clearly finer (.55 vs 1.1); at DPR 2 they match. *G1 in the app:* `tools/draw-stress/harness/g1toner.js` (`__g1Check({ dpr })`) — the Lab's `stair()` verbatim, the Lab's toner sheet dropped on the window as a `.dior` («Flyer punk», Dirt 0, Plana), «Cine» clicked, the visible canvas read when it settles, three pans; limit 12 %. v3.26.104 FAILS 13.8–14.0 % (sim 1240 × 932); v3.26.106 PASSES 6.3–6.5 % at DPR 1.5 and 5.1–5.4 % at DPR 2, and FAILED 13.8–14.1 % at DPR 1 (a DPR 1 screen's view was simulated at canvas px: the v3.26.104 resolution) — fixed in v3.26.107, below. `__superRisoHash`: Riso, Riso fanzine, Stencil and every `-hq2` identical to v3.26.104; `__markerEdgeCheck` 6/6. G2, G2 interno, G3 and G4 remain Lab-only.

**Desktop live view at least ×1.5 (v3.26.107, Moisés's decision) [VERIFICADO, desktop].** `xeroxScale` uses `max(1.5, DPR)` for the live view on desktop (`XEROX_LIVE_MIN`); tablets, phones and ≤ 4 GB devices keep the real DPR (`XEROX_SMALL`, same caps); exports unchanged (fixed DPR 2). On a DPR 1 screen the view is now supersampled ×1.5 and reduced into the canvas: grain floor .73 canvas px (was 1.1) — still coarser than the export's .55. *Checked:* `__g1Check` (cold page, warm-up pass added to the harness: a cold first print could settle on a transitional frame, measured 9.9 % against 6.5 % warm) PASSES at DPR 1 6.3–6.5 % (sim 1864 × 1396), DPR 1.5 6.3–6.5 %, DPR 2 5.0–5.3 %; export hashes identical to v3.26.106 (example scene, CINEMA forward 1366 / 1000 and flat view 1366, «Fanzine» and «Flyer punk», DPR 1 / 1.5 / 2, 3 passes); `__superRisoHash` Riso, Stencil and `-hq2` identical; `__markerEdgeCheck` 6/6 with v3.26.106's numbers. *Cost at DPR 1, 1366 × 1024* (8 alternated rounds × 6, same session, RTX 5070 Ti): engine GPU median 2.14 → 4.42 ms; upload + engine + reduction 2.7 → 5.3 ms; engine work textures 100 → 224 MB. The panel of the built-in browser was hidden for this run: the page's rAF was driven by a `MessageChannel` (rAF stops in a hidden pane).

**Port of Lab v23.19 → v23.32 (v3.26.116), how it was checked** [VERIFICADO, RTX 5070 Ti, Chrome headless with throwaway profiles; iPad not measured; published in v3.26.116 after Moisés's visual OK]: shader bodies byte-identical to the tag (script, CRLF normalised). Gamuts, initial boxes, the 27 sprays, the five families and every ES / EN name equal to `ui.src.html` / `textos.js` of `v23.32` (script). Lab ↔ Diorame with the same inputs (`tools/port-lab/`, example scene 960 × 720): marker at Sloppiness 0 / 55 % mean |Δ| 0.004 / 0.005 (instrument residual 0.001–0.010); 75 / 100 % 0.02 / 0.18 (0.03 / 0.23 % of pixels over 16), concentrated on the frame borders — the uncoloured zones read the zone field up to ~70 mm away and beyond the image the Lab sees its tile margin, Diorame the edge of its frame; watercolour 0.013; photo screen 5 / 15 / 40 / 80 lpi 0.008–0.055, 0 % over 16; Stencil «Capas de color» with the 27 sprays 0.012. Cross pair (app ↔ Lab v23.18, marker 55 %): 7.5 — the instrument sees the change. `__superRisoHash` (18 seeded renders): 17 identical to v3.26.115 (Riso, Riso fanzine, Stencil, Fotocopia watercolour and flyer, every `-hq2`); «fotocopia-foto» changes on purpose (the «Modo foto» style is now 40 lpi, the Lab's); with the same lpi forced the photo render differs by at most 1/255 (0 % of channels over 16: the `uAngOn` branch at 45°, CLAUDE.md's «uniform if» trap, inside the Lab's identity rule). `__markerEdgeCheck` as it was **failed** — halos 10–14 % / 53–60 % because the guard's light test colours now got PASTEL markers of the new gamut, which it cannot read, and `stairPx` 0.313 / 0.245 against 0.2 from the v23.31 gaps at Sloppiness 55 % (stroke ends inside the zones, placed differently at ×1 and ×4 by design). **Recalibrated (Moisés delegated the decision):** the old library (`gv: 0`) and the edges at Sloppiness 0 (`EDGE_SLOPPY`); v3.26.115 and v3.26.116 give the same six rows number for number, and **v3.26.82 still FAILS 6/6** (edge ~1 px, stair up to 0.42, halos 8–42 %): the guard still sees what it watches. **Photo-screen angle** (Lab v23.20, `xerox.photoAng`, segments 0 · 15 · 45 · 75 · 90 · 135 under «Trama» in photo mode): 0° and 135° against the Lab with the same inputs, mean |Δ| 0.024 / 0.031, 0 % over 16. `__g1Check` 9.3 → 9.5 % (limit 12; Dirt 0 % now clean). Desktop matrix 32/32 (headless Chrome with live rAF, not the built-in pane).

**Product decision: the Riso paper colour only affects what is printed.** In Diorame the paper colour chosen in Super Riso tints the print (inks over that paper), not the canvas background; in the Lab (v22.7) it also tints the page behind the image. This is deliberate, not an accidental difference: in Diorame the background is the drawing's own (paper texture / dark mode). Do not "fix" it to match the Lab.

**Pending (Moisés, iPad):** PWA with «Super Riso ↗» (expected: download fallback, no `opener`), with the `superriso` tab already open (reuse + 2.5 s probe), and the «‹ Diorame» button of Lab v23.13 both in a Safari tab and in the PWA (`window.close` may be ignored by iPadOS: expected to fall back to focusing or opening Diorame). [POR CONFIRMAR]

**Procedure for any future change:** validate in the Lab → diff of the shader files → port 1:1 (never "simplify" GLSL) → compare against the Lab with the same inputs (trap 9) → update the table above and `tools\README.md`.

## Appendix A: Technical Constants

### Key Configuration Values
```typescript
BASE_DEPTH_STEP = 150           // Z-units per layer
MAX_LAYERS = 10                 // Maximum number of layers
MAX_HISTORY_STEPS = 50          // Undo/redo limit
CINEMATIC_DEPTH_MULTIPLIER = 3  // CINEMA mode depth scaling
DRAW_FOCAL_LENGTH = 10000       // DRAW focal length (shallow parallax, not orthographic; ~1.5 % per layer since v3.25.29, 5000 before)
NEAR_CLIP = 50                  // Near clipping plane
MAX_PAN = 1500                  // Maximum pan offset
APP_VERSION                     // → src/constants/version.ts (single source; not duplicated here)
```

### Post-Processing Effects
- **Grain**: Film grain overlay (0-1)
- **Vignette**: Edge darkening (0-1)
- **Distortion**: Lens distortion (0-1)
- **DoF**: Depth of field blur (0-1)
- **Chromatic Aberration**: RGB channel offset (0-1)
- **Fog**: Atmospheric depth fog (0-1)
- **Particles**: Floating particles (circle, square, stroke types)
- **Glow**: Soft glow around shapes (0-1)
- **Riso**: Risograph halftone texture (0-1)
- **Pixel Art**: Pixelation effect (size 2-12, depth 2-16 colors, dither 0-1)
- **Grunge**: Overlay texture (subtle, medium, intense)
- **Wiggle**: Hand-drawn line wobble (light, medium, heavy)
- **Super Riso** (v3.18.0, public; group «Super Riso» in the FX panel): WebGL2 scanned-riso post-process, loaded on demand the first time it is on, independent of Riso (both can be on since v3.28.7). Technique Riso, Fotocopia (v3.19.0) or Stencil (v3.20.0). Full description: §14.

---

## Appendix B: Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| **Cmd/Ctrl + S** | Save project |
| **Cmd/Ctrl + Shift + S** | Save as (only where the browser can overwrite files, `canOverwriteFiles`) |
| **Cmd/Ctrl + E** | Export SVG |
| **Cmd/Ctrl + Shift + E** | Export SVGZ |
| **Cmd/Ctrl + Z** | Undo |
| **Cmd/Ctrl + Shift + Z** / **Cmd/Ctrl + Y** | Redo (v3.27.3: both work; Z without Shift is Undo) |
| **Shift + D** | Toggle dark mode |
| **Shift + ?** | Open the Welcome modal (shortcuts list) |
| **B** / **L** / **E** / **T** / **M** | Tool: blob / brush / eraser / text / move (DRAW only) |
| **[** / **]** | Previous / Next layer (DRAW only) |
| **Shift + M** | Merge down (DRAW only) |
| **Space** (hold) | Pan the canvas (DRAW) |
| **Space** (tap) | Center the view (`RESET_DRAWING_VIEW`) |
| **Esc** | Cancel the gesture in progress |

Source of truth: `utils/keyboardShortcuts.ts` (`SHORTCUTS_GROUPS`, the list the Welcome modal shows), `hooks/useKeyboardShortcuts.ts` and, for Space and Esc, `StrataCanvas.tsx`. During a stroke none of them acts (v3.26.111, `canvas/strokeKeyHandler.ts`): only Shift (QuickShape's perfect form) and Esc (QuickShape back to the hand; the gizmo drag's cancel) are read. There are no keys for the mode (D/V), for hiding the UI, for the drawing modifiers or for camera pan. Shortcuts are ignored while a text session is open, while an input has focus and during animation playback in DRAW (`shouldIgnoreGlobalKey`).

---

## Appendix C: Changelog Highlights (1.7.3 → 3.30.2)

### 3.30.2 · feat(layers): panel «Quitar fondo y recortar», wiggle por imagen y malla sin costuras de lejos

Primera prueba de Moisés de v3.30.1 (12 dic 2026). Tres retoques:
- **Wiggle:** todas las imágenes se movían a la vez. La semilla del Stop Motion eran los dos primeros caracteres del id, y todas las imágenes empiezan por `image-`. Ahora una imagen siembra con su id entero (`shapeWiggle.ts`); los trazos conservan su semilla y su movimiento.
- **Distorsión con la cámara lejana:** la malla dejaba ver su cuadrícula. Cada triángulo pintaba su celda con 1 px de margen de la imagen, y con la imagen reducida ×10 ese margen no llegaba a cubrir el recorte agrandado. Ahora el margen se mide en píxeles de pantalla, la imagen reducida se pinta desde copias a mitad de tamaño (mipmaps) y la malla añade celdas cuanto más se curva (4–24 por lado).
- **Quitar fondo y recortar:** el aviso abre un panel con vista previa (también el botón de varita del panel de capas, con una imagen en la capa activa). Ajustes: tolerancia del fondo, huecos interiores (el papel encerrado, como dentro de un pendiente; también el blanco de los ojos, por eso va apagado), limpiar migas (motas sueltas por tamaño, y el halo casi transparente de un JPEG) y recortar al dibujo (la imagen se ajusta a lo visible y sus esquinas se mueven en el mismo paso, sin desplazar el dibujo). Volver a abrirlo en la misma sesión parte de los píxeles originales y de los últimos ajustes: deshace el recorte o recupera lo borrado. Tras recargar trabaja sobre la imagen ya recortada. «Aplicar» es un paso de deshacer.
- **Build:** React sale a su propio chunk (`vite.config.ts`, `manualChunks`). El chunk principal estaba a 0,4 KB del límite de 1 MB de la guardia de precache y ahora queda en ~0,9 MB. Mismos archivos precacheados, una petición más en paralelo. El panel se carga bajo demanda (`ImageAdjustHost`).
- **Verificado** (Chrome sin GPU, servidor de desarrollo, clics reales): escaneo JPEG con papel con grano, motas y un anillo. Vista previa, huecos interiores, migas, recorte (la caja del gizmo se ajusta y el dibujo no se mueve), reapertura desde la varita con el recorte quitado (vuelve al marco entero, alineado). Imagen de 2048 px en Cine a −5000 con distorsión −1: sin cuadrícula a ×6. Sin probar en iPad.
- **Tests:** `tests/images.test.ts`, 17 (+4: recortar con esquinas y deshacer, huecos interiores, migas, caja visible y esquinas de una parte).
- **Files**: `modals/ImageAdjustHost.tsx`, `modals/ImageAdjustPanel.tsx`, `utils/imageAdjust.ts` (nuevos); `canvas/renderImageShape.ts`, `canvas/shapeWiggle.ts`, `utils/imagePixels.ts`, `utils/imageImport.ts`, `hooks/useImageImport.ts`, `state/images.ts`, `types/strataActions.ts`, `layers/ImportImageButton.tsx`, `layers/LayersPanel.tsx`, `App.tsx`, `vite.config.ts`, `i18n/dictionaries/{es,en}.ts`, tests, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (3 archivos nuevos; filas de `imagePixels`, `imageImport`, `renderImageShape`, `shapeWiggle`, `ImportImageButton`).


### 3.30.1 · feat(cinema): las imágenes importadas se curvan con la distorsión de lente

Moisés (12 dic 2026), antes de probar v3.30.0: quería que la imagen se curvara como los trazos. Por qué no lo hacía: Canvas 2D solo pinta una imagen con una transformación lineal (las rectas siguen rectas), y la lente empuja cada punto según su distancia al centro. Ahora, cuando la lente dobla la imagen, se pinta como una malla de triángulos cuyos vértices pasan por la misma proyección que los trazos; sin distorsión, el `drawImage` de siempre. Detalle y coste: §6 «Imported images».
- **Verificado** (Chrome sin GPU, servidor de desarrollo, `.dior` de prueba con un damero de 800 × 600 enmarcado por cuatro trazos, distorsión −0,9, Cine): los bordes de la imagen siguen la curva del marco de trazos; sin costuras visibles a ×4. Coste A/B alternado en la misma sesión (60 fotogramas, render por software): ~10 ms más por fotograma con la malla.
- **Files**: `canvas/renderImageShape.ts`, `canvas/renderLayerBody.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`renderImageShape.ts`).

### 3.30.0 · feat(layers): importar imágenes (PNG, JPG, WebP) como capa, con «Quitar fondo» sin IA

Moisés (12 dic 2026): componer escenas en Cine con dibujos con transparencia hechos en otras apps. Versión mínima acordada: la imagen es una forma más de una capa, con su profundidad; se mueve, escala y voltea con la capa; goma, Pintar dentro / detrás, blob y brush actúan sobre ella (decisión suya); los FX y Super Riso se le aplican como al resto; sin panel nuevo, sin filtros ni recortes. Detalle: §6 «Imported images».
- **Entrada:** arrastrar el archivo a la ventana o el botón de imagen del panel de capas. Va a la capa activa si está vacía; si no, a una capa nueva arriba del todo, en un solo paso de deshacer, con Mover elegido. Tope: 2048 px de lado, 6 imágenes por dibujo.
- **Quitar fondo:** una imagen sin transparencia ofrece «Quitar fondo» en un aviso: color del borde + relleno desde el borde con tolerancia adaptativa, canto suavizado y sin halo. El blanco encerrado por el dibujo se queda (la goma lo limpia).
- **.dior:** campo nuevo `images` (31 claves), aditivo; las apps antiguas lo ignoran y pintan cada imagen como un cuadrilátero de su color. `dior-render.js` (contrato con el Lab) decodifica las imágenes antes de pintar; las cuatro exportaciones del contrato no cambian.
- **Límites conocidos:** la distorsión de lente no curva la imagen (sigue sus esquinas; resuelto en v3.30.1); el SVG la deja fuera con aviso; la caja del gizmo es el rectángulo entero hasta que la imagen se decodifica. El chunk principal queda a ~2 KB del límite de 1 MB de la guardia de precache (+8,8 KB; la lectura de píxeles va en un chunk aparte).
- **Verificado** (Chrome, servidor de desarrollo, escena de ejemplo, clics reales): botón y arrastre; aviso y «Quitar fondo» sobre un escaneo con papel irregular (borde fuera, papel encerrado dentro); goma sobre la imagen; Cine con FX y con Super Riso (la imprime con sus tintas); autoguardado y «Continuar» devuelven la imagen. No pasados: los arneses de píxel (`pixcheck`, `flatcheck`): el cambio de render es una rama nueva solo para formas de imagen; una escena sin imágenes no toca código nuevo.
- **Tests:** `tests/images.test.ts` (nuevo, 13); `dior.roundtrip` (31 claves), `reducer.smoke` (100 acciones), catálogo con `ADD_IMAGE` / `REPLACE_IMAGE`.
- **Files**: `canvas/renderImageShape.ts`, `state/images.ts`, `utils/imageAssets.ts`, `utils/imagePixels.ts`, `utils/imageImport.ts`, `constants/imageImport.ts`, `hooks/useImageImport.ts`, `layers/ImportImageButton.tsx` (nuevos); `types/strataTypes.ts`, `types/strataActions.ts`, `state/appReducer.ts`, `state/loadProject.ts`, `state/project.ts`, `constants/initialState.ts`, `utils/diorPayload.ts`, `canvas/renderLayerBody.ts`, `canvas/transformUtils.ts`, `canvas/idleGuard.ts`, `canvas/diorRender.ts`, `canvas/diorPalette.ts`, `canvas/svgExport.ts`, `superRiso/sceneInks.ts`, `layers/LayersPanel.tsx`, `App.tsx`, `i18n/dictionaries/{es,en}.ts`, tests, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (8 archivos nuevos; filas de `sceneInks`, `idleGuard`, `svgExport`, `diorPalette`).


### 3.29.26 · feat(animación): paquete de usabilidad (atajos, etiquetas de fotograma, nuevo fotograma, 12 fps)

Auditoría de la animación por capas (12 dic 2026): los fotogramas son capas y la interfaz no lo decía. Cambios baratos, sin tocar render, reducer ni export: **atajos** `P` reproducir / pausar (vivo también durante la reproducción, que bloquea el resto), `,` `.` fotograma anterior / siguiente, `N` fotograma nuevo en blanco (`ADD_LAYER`) y `Shift+N` duplicar fotograma (`DUPLICATE_LAYER`, que ya pasa a la copia) y `O` papel cebolla; Espacio sigue siendo el pan del lienzo. **Panel de capas**: en modo animación cada capa con tinta muestra `F1, F2…` (su posición en `getAnimationFrames`) o «–» con motivo (oculta / fijada); el ojo y el pin llevan `title` y `aria-label` (antes ninguno), y el del pin dice «fondo fijo» en animación. **Píldora**: botones «Nuevo fotograma en blanco» y «Duplicar fotograma» (solo DRAW), `fps` 4 / 6 / 8 / 12, play desactivado con menos de 2 fotogramas, pista sobre el contador, atajos en los tooltips; los atajos entran en el modal de atajos.
- **Files**: `hooks/useKeyboardShortcuts.ts`, `topbar/AnimationPlayerUI.tsx`, `layers/LayerRow.tsx`, `utils/keyboardShortcuts.ts`, `i18n/dictionaries/{en,es}.ts`, `tests/i18nParity.test.ts` (`layers.row.frame`, «F{n}», a la lista de iguales en ambos idiomas), `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`AnimationPlayerUI.tsx`, §13).

### 3.29.25 · fix(cinema): la barra de «Ajustar con tiradores» ya no se sale por la derecha

Ronda de iPad de Moisés (12 dic 2026): en CINE el botón de Formato está en la píldora de abajo a la derecha, y la barra (candado, desde el centro, «Listo») crecía hacia la derecha desde él y quedaba medio fuera de la pantalla en horizontal. Ahora, si el botón está en la mitad derecha de la pantalla, la barra se alinea por su borde derecho y crece hacia la izquierda; en Dibujar (botón abajo a la izquierda) sigue igual. Comprobado en el navegador a 1180 × 820.
- **Files**: `viewport/FormatFrameEditor.tsx`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`FormatFrameEditor.tsx`).

### 3.29.24 · fix(cinema): vídeo · el tamaño que no se puede grabar se apaga y el mayor pasa a ser «Máx.»

Moisés (12 dic 2026): el menú ofrecía 3840 px con un encuadre de 3840 × 2716 y luego decía «este navegador no codifica este tamaño». H.264 limita el fotograma a 36 864 macrobloques (~9,4 Mpx): el 4K panorámico cabe, un encuadre más alto no. Decidido con él: la opción mayor que no se puede grabar pasa a ser «Máx.», el mayor tamaño que el navegador graba con esa proporción, y cualquier otra que no se pueda grabar sale apagada con su motivo.
- **Búsqueda** (`canvas/cinemaVideo.ts`, `largestVideoLong`): búsqueda binaria del lado largo par entre la opción anterior y la mayor, preguntando a `timelapseCodec`. Tooltip de «Máx.» con el tamaño real.
- **Nivel 5.2 de H.264** (`timelapseEncode.ts`): mismo tope por fotograma que el 5.1 y el doble de macrobloques por segundo. Sin él, la tabla de niveles cortaba antes que el navegador: un 4:3 se quedaba en 3330 × 2496 a 30 fps (con 5.2, 3544 × 2656) y el 4K a 60 fps no salía. El timelapse no cambia (el nivel más bajo que quepa, como antes).
- **Verificado** (Chrome, escritorio, escena de ejemplo en un preset 3D a 1366 × 1024): «Máx.» = 3544 × 2656; exportado de verdad (descarga interceptada): MP4 de 3544 × 2656, 5 s, 50 MB, en 9 s.
- **Tests**: `tests/videoMaxSize.test.ts` (nuevo).
- **Files**: `canvas/cinemaVideo.ts`, `canvas/timelapseEncode.ts`, `topbar/CinemaVideoSection.tsx`, `i18n/dictionaries/{es,en}.ts`, `tests/videoMaxSize.test.ts`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`CinemaVideoSection.tsx`, `cinemaVideo.ts`, `timelapseEncode.ts`).

### 3.29.23 · fix(super-riso): Fotocopia · «Zonas que se colorean» encima de la lista de colores

Moisés (12 dic 2026): en el Lab el número de colores va encima de los colores (Lab v23.21) para que, al añadir o quitar uno, la lista crezca hacia abajo sin empujar el control; en Diorame el deslizador estaba debajo y se movía bajo el dedo. Ahora va encima. Riso no tiene lista y en Stencil el número ya estaba encima. Comprobado en el navegador: al pasar de 1 a 3 zonas el deslizador no se mueve (0 px). El Lab usa un contador «− N +» en la cabecera; aquí se queda el deslizador.
- **Files**: `fx/XeroxControls.tsx`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`XeroxControls.tsx`: el recuento va encima de las filas).

### 3.29.22 · feat(cinema): Plana con Formato tiene su propia cámara dentro de un marco fijo

Moisés (12 dic 2026), tras revisar v3.29.21: en los presets 3D el marco «funciona maravillosamente», pero en Plana el zoom y el arrastre movían también el marco, porque Plana usaba la vista de Dibujar como cámara. Decidido: Plana como los presets.

- **Marco fijo** (`utils/formatGate.ts`): al entrar en Plana con marco, `useFormatGate` guarda la vista de Dibujar en `state.flatFrameView` (ajustada si el marco no cabía, `stageFitView`) y Plana usa la misma ventanilla que los 3D, colocada con esa vista (`frameViewOf`). `drawingZoom` / `drawingPan` pasan a ser la cámara de Plana, relativa al centro de la ventanilla (`flatGateCamera` la arranca mostrando exactamente el marco): los gestos de rueda, arrastre, pellizco y espacio no cambian, y `renderFrame` no suma desplazamiento en Plana. Fuera, el mismo fondo sin FX bajo el velo (`gateBackdrop.ts` le suma el desplazamiento de la ventanilla).
- **Volver**: `SET_MODE` y `SET_CINEMATIC_TYPE` fuera de Plana devuelven a Dibujar su vista (`leaveFlatFrame`, `state/drawView.ts`) y guardan la cámara de Plana en `state.flatCamera` para la vuelta (solo sesión). Quitar el marco en Plana devuelve la vista de Dibujar. Mover o redimensionar el marco en Plana mueve la cámara con él: el dibujo se queda quieto en pantalla. «Centrar vista» en Plana vuelve a encuadrar el marco.
- **Exportaciones**: `flatExportState` (en `exportState` de `StrataCanvas.tsx`) convierte lo que la cámara ve dentro del marco en el marco del dibujo y apaga la ventanilla, así que PNG Formato, vídeo (Formato y Vista) y Capas salen como antes, sin tocar sus rutas. Verificado: el PNG Formato tras zoom y arrastre en Plana es lo que se ve en el marco.
- **Render**: en Plana con ventanilla no se dibuja el marco del mundo (`renderPipeline.ts`) y la distorsión se centra y normaliza en el lienzo, que es el marco (`renderLayerBody.ts`). Sin marco, Plana es exactamente la de antes (`__flatCheck`, `__flatDistortCheck`: pass).
- **Estado y acción**: `flatFrameView`, `flatCamera` (ni `.dior` ni `isDirty`; `null` en proyecto nuevo y `LOAD_PROJECT`) y `SET_FLAT_FRAME_VIEW`. Tiradores y menú de Formato colocan el marco con `frameViewOf`.
- **Tests**: `tests/flatFrameCamera.test.ts` (nuevo); `reducer.smoke` (98 acciones) y `superRisoExportWait` (texto de `exportState`) cambian con el comportamiento.
- **Files**: `utils/formatGate.ts`, `hooks/useFormatGate.ts`, `state/drawView.ts`, `state/cinema.ts`, `state/appReducer.ts`, `state/project.ts`, `state/loadProject.ts`, `constants/initialState.ts`, `types/strataTypes.ts`, `types/strataActions.ts`, `canvas/renderPipeline.ts`, `canvas/renderLayerBody.ts`, `canvas/gateBackdrop.ts`, `StrataCanvas.tsx`, `viewport/FormatFrameEditor.tsx`, `viewport/FormatPill.tsx`, tests, `REFERENCE.md`, `CLAUDE.md`, `docs/ux-debt.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`formatGate.ts`, `useFormatGate.ts`, `drawView.ts`, `flatView.ts`, `gateBackdrop.ts`).

### 3.29.21 · style(cinema): velo de fuera del Formato más opaco (0,8)

Calibrado de Moisés (11 dic 2026): «funciona mejor una veladura más opaca y marcada». `GATE_VEIL` por defecto pasa de 0,6 a 0,8 (`canvas/gateBackdrop.ts`); `?gateveil` sigue permitiendo probar otros valores.

- **Files**: `canvas/gateBackdrop.ts`, `REFERENCE.md`, `docs/ux-debt.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (fila de `StrataCanvas.tsx`).

### 3.29.20 · fix(cinema): con Formato en los presets 3D, la distorsión sale del centro del marco

Moisés (11 dic 2026): «distorsión debería funcionar desde el centro de formato, ahora parece afectar desde el centro de la imagen».

- **Causa**: en 3D la distorsión de lente se aplica en `transformPoint` alrededor del eje de la cámara (el centro de la vista completa); la ventanilla de v3.29.17 desplaza la escena (`formatGateShift`) y el marco ya no está en ese eje. La normalización ya era la del marco (medio lienzo de la ventanilla).
- **Arreglo**: `FrameProjectionParams.distortOrigin` / `PerFrameComputed.distortOrigin` (`formatDistortOrigin`, `utils/formatGate.ts`): con ventanilla y distorsión, la lente se centra en el centro del marco. Sin ventanilla es null y la aritmética es la de siempre (rama aparte, mismos píxeles). `unprojectPoint` lo invierte igual (clic de encuadre en CINEMA con distorsión).
- **Otros FX revisados**: la viñeta ya sale del centro del lienzo (= el marco); aberración cromática, brillo, grano y papel no tienen centro; niebla y DoF van por profundidad. Plana ya centraba la distorsión en el marco (v3.26.80).
- **Tests**: `tests/gateDistortion.test.ts` (el centro del marco no se mueve, simetría, sin origen = lo de siempre, la inversa).
- **Files**: `canvas/transformPoint.ts`, `canvas/renderPipeline.ts`, `canvas/renderLayerBody.ts`, `canvas/unprojectPoint.ts`, `canvas/cinemaFraming.ts`, `utils/formatGate.ts`, `tests/gateDistortion.test.ts`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`formatGate.ts`).

### 3.29.19 · fix(cinema): al entrar en un preset 3D, el marco de Formato cabe entero en pantalla

Segunda pasada sobre v3.29.16–18 (11 dic 2026). El zoom y el desplazamiento de Dibujar son navegación: con un detalle ampliado, el marco puede ser mayor que la pantalla o quedar fuera, y en 3D eso daba un lienzo enorme (más GPU, no menos) o ninguna imagen.

- **Ajuste al entrar** (`utils/formatGate.ts` → `gateStageFit`, `hooks/useFormatGate.ts`): cada vez que la ventanilla empieza a aplicarse (entrar en un preset 3D, añadir o cargar un marco) y el marco no cabe entero en el escenario, la vista de Dibujar se ajusta a él (el mismo ajuste que «Centrar vista»). Si ya cabe, no se toca nada. Después, mover o ajustar el marco a mano sigue siendo libre.
- **Files**: `utils/formatGate.ts`, `hooks/useFormatGate.ts`, `StrataCanvas.tsx` (pasa `dispatch`, fuera del núcleo), `tests/formatGate.test.ts`, `REFERENCE.md`, `docs/ux-debt.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`formatGate.ts`, `useFormatGate.ts`).

### 3.29.18 · feat(cinema): mandos por URL para calibrar el fondo de fuera del Formato y medirlo en iPad

Mientras Moisés revisa v3.29.16–17 (11 dic 2026, noche): mandos para calibrar a ojo y medir en iPad con un solo push, sin cambiar nada por defecto.

- **Mandos** (`canvas/gateBackdrop.ts`): `?gatebg=0` apaga el fondo (el escenario liso de v3.29.10), `?gatescale=0.25|0.5|1` su resolución, `?gateveil=0..1` el velo (por defecto 0,6) y `?gateevery=N` lo redibuja un fotograma de cada N (los demás dejan el último en pantalla). `GATE_VEIL` pasa de `StrataCanvas.tsx` a `gateBackdrop.ts`.
- **Coste medido en escritorio** [VERIFICADO, CPU, escena de ejemplo con viñeta, brillo, DoF, niebla, aberración y grano, 1366 × 1024, 6 rondas alternadas, mediana]: vista completa con FX 8,3 ms; marco 4:5 de 720 × 900 con FX 4,5 ms; fondo sin FX a ½ 4,3 ms (marco + fondo 8,8 ms). El fondo cuesta casi lo mismo a 1 (7,3), ½ (4,4) o ¼ (3,7): lo caro son los trazados de las capas, no los píxeles. Por eso `?gateevery` es el mando que más puede ahorrar en iPad. Sin Super Riso en la medida.
- **Files**: `canvas/gateBackdrop.ts`, `StrataCanvas.tsx`, `REFERENCE.md`, `docs/ux-debt.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (filas de `gateBackdrop.ts` y `StrataCanvas.tsx`).

### 3.29.17 · feat(cinema): Formato en los presets 3D como en Dibujar — tiradores, ajustar a la vista, moverlo — y fuera del marco la escena sin FX

Pedido de Moisés (11 dic 2026): «la opción más flexible, poder usarla tal como se usa en Dibujar, con tiradores, ajuste a vista o colocarla donde queramos», y su idea para ahorrar GPU: «lo que quede fuera del marco no se le aplique FX». Retoma la idea aparcada del 9 dic (visor con veladura). GO dado en el mensaje («trabaja y avanza todo lo posible»); candidata local a la espera de su ojo.

- **La ventanilla es el marco de Dibujar** (`utils/formatGate.ts`): en los presets 3D con marco, el lienzo se coloca y se dimensiona donde Dibujar y Plana pintan el marco (mismo `format.rect`, `drawingZoom` y `drawingPan`; `frameOnStage`), en vez de centrado y lo más grande posible (v3.29.10). Un solo marco compartido por los tres modos.
- **La escena queda registrada a la vista completa** (`renderPipeline.ts`, núcleo): `renderFrame` suma a `viewPan` el desplazamiento `formatGateShift(state)` (centro del escenario − centro del marco), sacado del ESTADO, así que la vista en vivo y todas las exportaciones de CINE (Captura, HQ, vídeo, GIF, secuencia PNG) lo llevan sin tocar sus `RenderContext`. El doble toque para encuadrar desproyecta con el mismo desplazamiento (`cinemaFraming.ts`). Distorsión de lente: sobre el eje de la cámara (como un objetivo descentrable); viñeta, aberración y Super Riso, normalizados al marco.
- **Menú Formato completo en 3D** (`FormatPill.tsx`, `FormatFrameEditor.tsx`): «Ajustar a la vista» (sobre el escenario, no sobre el lienzo, que es el marco) y «Ajustar con tiradores» (los tiradores se colocan desde el centro del escenario: `gateStage`).
- **Fuera del marco, la escena sin FX** (`canvas/gateBackdrop.ts`, nuevo; `StrataCanvas.tsx`, núcleo del bucle RAF): tras cada render vivo, un segundo `renderFrame` de la misma escena, sin FX ni marco, a media resolución, en un lienzo a pantalla completa detrás de la ventanilla y bajo un velo del color del escenario al 60 % (`GATE_VEIL`). Usa copias de las referencias de cámara tomadas ANTES del render vivo (el tick las adelanta al final), así que es el mismo fotograma y no adelanta nada. Nunca se exporta. Los FX corren solo en los píxeles del marco.
- **«Centrar vista» no hace nada en 3D con marco** (`drawView.ts`): `viewportSize` es la ventanilla y encajar en ella encogería el marco que mide.
- **Comprobado** [VERIFICADO, escena de ejemplo, 1366 × 1024]: render del marco descentrado contra el recorte de la vista completa con la misma cámara: 0 px con diferencia > 40 (desplazado 3 px: 10 691; 10 px: 43 775); dentro y fuera de la ventanilla alineados a ojo; tiradores (esquina y mover) y menú completo en Cine; vídeo con 4:5 → MP4 1024 × 1280; Dibujar y Cine pintan el marco en el mismo sitio. Sin marco, nada cambia: `__cinemaHash` 10/10 idénticos (0 px), `__flatCheck()` y `__flatDistortCheck()` `pass: true`. Tests, typecheck y build en verde.
- **Sin medir [POR CONFIRMAR]:** el coste en iPad del segundo render (dibuja todas las capas otra vez, a ½ resolución), el ojo de Moisés sobre el velo (60 %) y el borde, un marco mayor que la pantalla (el lienzo crece con él) y la costura con distorsión o pixel art (el fondo va sin FX).
- **Tests:** `tests/formatGate.test.ts` reescrito (la ventanilla ya no es la centrada); `tests/flatView.test.ts`: «Centrar vista» en un preset 3D con marco ya no encaja.
- **Files**: `utils/formatGate.ts`, `canvas/gateBackdrop.ts` (nuevo), `canvas/renderPipeline.ts`, `canvas/cinemaFraming.ts`, `StrataCanvas.tsx`, `hooks/useFormatGate.ts`, `viewport/FormatPill.tsx`, `viewport/FormatFrameEditor.tsx`, `state/drawView.ts`, `tests/formatGate.test.ts`, `tests/flatView.test.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (fila nueva de `gateBackdrop.ts`; filas de `formatGate.ts`, `useFormatGate.ts`, `StrataCanvas.tsx`, `FormatPill.tsx`, `FormatFrameEditor.tsx`, `cinemaFraming.ts`, `drawView.ts`).

### 3.29.16 · feat(cinema): el vídeo de la vista Plana respeta «Encuadre: Formato»

Pedido de Moisés (11 dic 2026): en CINE, con un Formato activo, el vídeo salía con la vista entera. En los presets 3D ya no pasaba (desde v3.29.10 el lienzo ES la ventanilla del formato y el vídeo la sigue por construcción [VERIFICADO: 1:1 → MP4 1280 × 1280]); el hueco estaba en **Plana**, donde el marco es del mundo y la Captura PNG ya ofrecía Formato / Vista, pero el vídeo no.

- **Menú** (`topbar/CinemaVideoSection.tsx`): en Plana con marco, «Encuadre: Formato / Vista» como en su Captura (Formato cada vez que se abre el menú, mismas claves de texto). Con Formato, los tamaños (1280 / 1920 / 3840 por lado largo) toman la proporción del marco.
- **Render** (`canvas/cinemaVideo.ts`, `cinemaVideoExport.ts`): con Formato, cada fotograma usa la receta del PNG Formato (`createRectSession`): el plano del marco (`frameInView` con la cámara de Plana) a zoom 1 con el desplazamiento que pone su esquina en (0, 0), a `renderScale` = ancho / ancho del marco. `renderFrame` no se toca; sin marco o con Vista, el camino de antes, idéntico.
- **Comprobado** [VERIFICADO, escena de ejemplo, 1366 × 1024]: Plana + 1:1 → MP4 1280 × 1280 cuyo fotograma es lo de dentro del marco; Vista → 1280 × 960 como antes; preset 3D con 1:1 → 1280 × 1280. Tests, typecheck y build en verde. **Sin probar [POR CONFIRMAR]:** el ojo de Moisés, animación de dibujos en Plana y el iPad. La ruta sin H.264 (grabación en tiempo real) sigue grabando la vista.
- **Files**: `canvas/cinemaVideo.ts`, `canvas/cinemaVideoExport.ts`, `topbar/CinemaVideoSection.tsx`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (filas de `cinemaVideo.ts`, `cinemaVideoExport.ts`, `CinemaVideoSection.tsx`).

### 3.29.15 · feat(super-riso): Fotocopia · acuarela con Rosa quinacridona y Verde permanente claro (port 1:1 del Lab v23.47)

Pedido de Moisés (10 dic 2026): con la acuarela, un verde claro del dibujo caía en Amarillo limón y un rosa claro en Naranja de cadmio, porque la gama no tenía ni uno ni otro.

- **Gama** (`XEROX_GAMUTS.water`, mismos hex, nombres y orden que `GAMAS.water` del Lab v23.47): 8 + 8, con Rosa quinacridona (`#e8709a`, tras Rojo cadmio) y Verde permanente claro (`#78c25a`, tras Azul cerúleo). El selector pinta 8 columnas en acuarela (rotuladores, 7 como siempre).
- **Compatibilidad** (`gv` 4): escenas nuevas y cualquier estilo aplicado. Una escena guardada con `gv` 3 conserva los 7 + 7 para los colores AUTOMÁTICOS (`XEROX_WATER_GV3`, la `GAMAS29` del Lab) hasta que se aplique un estilo; el selector enseña ya los 16. Los colores elegidos a mano se guardan como hex: no cambian.
- **Comprobado** [VERIFICADO]: test nuevo (`tests/superRisoXerox.test.ts`: gv 4 / 3, 16 / 14 acuarelas, rotuladores iguales), paridad ES / EN, typecheck y build. En el Lab, `migra.mjs` desde v23.46: todo IGUAL.
- **Files**: `constants/superRisoXerox.ts`, `types/strataTypes.ts`, `fx/XeroxControls.tsx`, `i18n/dictionaries/es.ts`, `i18n/dictionaries/en.ts`, `tests/superRisoXerox.test.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: N/A (sin archivos nuevos; `superRisoXerox.ts` y `XeroxControls.tsx` hacen lo mismo con una gama más).

### 3.29.14 · feat(super-riso): Fotocopia · las tintas se suman (veladuras) y «Huecos en blanco» estable (port 1:1 del Lab v23.46)

Port de `lab\tools\studio` v23.46 (OK visual de Moisés en el Lab y luz verde para portarlo, 9 dic 2026). Antes, el reparto del color a mano era exclusivo: cada píxel iba a la tinta más parecida de las encendidas, así que al subir el contador la tinta nueva «robaba» zonas a las anteriores y la 1 parecía tapada por la 2. Y en «Huecos en blanco» cada hueco tiraba un color al azar: añadir uno a la caja lo rebarajaba todo.

- **Tintas** (`FS_XID`, byte a byte con el Lab; `uLay`, `uNKey`): el reparto vota entre TODAS las zonas del dibujo (`keys` = el pool entero, hasta 6) y el contador solo enciende tintas: una zona cuya tinta está apagada se queda sin color, no se la queda otra. Veladura: una zona más clara de la misma familia de color (tono a menos de 75° en OKLab, croma > .04 en las dos, L más de .03 por encima) corre también bajo la más oscura, y se multiplican (Beer-Lambert, como siempre). Con `uLay` 0, el texto exacto anterior.
- **Huecos en blanco** (`regionCore` con `stable`, `boxHex`): cada hueco ordena los colores de la caja por un azar fijo de su posición, la semilla y el propio color (rendezvous), los vecinos no repiten color si la caja da para ello, y «Huecos coloreados» quita primero los pequeños. La línea (qué es hueco) es la de siempre: en un dibujo con color se mantiene el fondo creativo de hoy. Guardias de Fotocopia tras publicar [VERIFICADO, 10 dic 2026]: `__g1Check` 9,5 % (límite 12), `__markerEdgeCheck` 6/6, `__superRisoHash` Stencil idéntico y el resto con la misma variación que la app tiene contra sí misma entre aperturas. «Otro reparto» sigue siendo lo único que rebaraja.
- **Compatibilidad** (`xerox.rv`, como `gv`): 2 = lo nuevo (escenas nuevas y cualquier estilo aplicado); un `.dior` guardado antes no lo tiene → 1 y se imprime como se guardó (`xlay` 0, `keys` = las zonas encendidas, reparto aleatorio) hasta que se aplique un estilo.
- **Comprobado** [VERIFICADO]: `portsync.mjs` con `FS_XID` igual al Lab; tests nuevos (`tests/xeroxMapsCore.test.ts`: reparto estable determinista, un color nuevo solo cambia los huecos que gana cuando no tienen vecinos (con vecinos, la regla de vecinos puede mover también alguno), vecinos sin repetir, cobertura; `tests/superRisoXerox.test.ts`: `rv`), huellas del camino antiguo intactas, typecheck, build y guardias de build en verde. **[POR CONFIRMAR]:** comparación visual Lab ↔ Diorame por la UI de la app (en el Lab: 62 de 434 salidas cambian y son justo las de color a mano con varias zonas; con `rv` 1, 177/177 idénticas a v23.45).
- **Files**: `superRiso/shadersXerox.ts`, `superRiso/xeroxEngine.ts`, `superRiso/xeroxParams.ts`, `superRiso/xeroxMarkers.ts`, `superRiso/xeroxMaps.ts`, `superRiso/xeroxMapsCore.ts`, `constants/superRisoXerox.ts`, `types/strataTypes.ts`, `tests/xeroxMapsCore.test.ts`, `tests/superRisoXerox.test.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`xeroxMapsCore.ts`, `xeroxMarkers.ts`; §14 tabla del Lab y estado del port).

### 3.29.13 · feat(cinema): el DoF va por encima de Super Riso por defecto

Moisés lo probó en PC con `?dofprint=1` (v3.29.11) y le dio luz verde (9 dic 2026). Desde ahora, con Super Riso y DoF activos, las capas se imprimen nítidas y el desenfoque por profundidad se aplica a la lámina impresa (`canvas/dofOverPrint.ts`, sin cambios de algoritmo), en vivo y en todas las exportaciones. **`?dofprint=0`** devuelve el orden anterior (DoF debajo de la impresión) para comparar.

- **Cambia a propósito** toda imagen y exportación con Super Riso + DoF: sus huellas de `__superRisoHash` cambian si el caso lleva DoF. Sin Super Riso, nada cambia [VERIFICADO: `__cinemaHash` 10/10 idénticos (0 px), `__flatCheck()` `pass: true`; en vivo sin parámetro, la escena de ejemplo con Super Riso y DoF sale con el desenfoque por encima del grano].
- **Sin medir [POR CONFIRMAR]:** el coste en iPad (hasta 3 desenfoques a pantalla completa más máscaras a ½ por fotograma), WebKit (`applyBlurCompat`), el vídeo y el GIF.
- **Files**: `canvas/dofOverPrint.ts`, `canvas/renderPipeline.ts` y `canvas/composeLayer.ts` (comentarios), `docs/dof-over-super-riso-proposal.md`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (filas de `dofOverPrint.ts` y `composeLayer.ts`).

### 3.29.12 · revert(cinema): fuera del Formato, negro otra vez

Decisión de Moisés (9 dic 2026), tras probar el gris de v3.29.11: fuera de la ventanilla vuelve el negro de v3.29.10 (`T.stage`), sin filete. Lo que pedía en realidad era una **veladura** sobre la escena de fuera (ver lo que queda fuera de cuadro, como un visor); se aparca por coste (el lienzo volvería a pantalla completa: Super Riso y los FX sobre ~2/3 más de píxeles en un 4:5 apaisado) y queda como idea en `docs/ux-debt.md`.

- Se quitan los tokens `stageGateDark`, `gateEdge` y `gateEdgeDark`; `useFormatGate` vuelve a no leer `isDarkMode`. `StrataCanvas.tsx`, `useFormatGate.ts` y `tokens.ts` quedan idénticos a v3.29.10 [VERIFICADO: `git diff v3.29.10` vacío en los tres].
- **Files**: `hooks/useFormatGate.ts`, `StrataCanvas.tsx`, `design-system/tokens.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: N/A (las filas de `useFormatGate.ts` y `StrataCanvas.tsx` ya describen el negro de v3.29.10).

### 3.29.11 · feat(cinema): fondo gris fuera del Formato y DoF por encima de Super Riso (de prueba, `?dofprint=1`)

Dos peticiones de Moisés (9 dic 2026).

- **Fondo de fuera del Formato:** el negro puro de v3.29.10 dificultaba ver con precisión dónde acaba la ventanilla. Ahora gris de escenario (`T.stageLight` en claro, el del Lab; `T.stageGateDark` #3a3a3a en oscuro) y un filete de 1 px en el borde (`T.gateEdge` / `T.gateEdgeDark`, `box-shadow` del contenedor). Valores provisionales para calibrar a ojo.
- **DoF por encima de Super Riso** (opción A de `docs/dof-over-super-riso-proposal.md`, GO de Moisés), **solo con `?dofprint=1`** para compararlo con el DoF de siempre antes de hacerlo el comportamiento normal. Con el parámetro, Super Riso y DoF activos: las capas se componen **nítidas** y cada una añade su silueta a la máscara de su nivel de desenfoque (3 niveles del radio por capa, orden de pintor, máscaras a ½ resolución); tras la impresión (y tras la textura Riso), cada nivel desenfoca el fotograma impreso y lo devuelve por su máscara suavizada (`canvas/dofOverPrint.ts`). Papel, tinta y tóner se desenfocan como una lámina fotografiada. El resplandor deja de sumar el radio del DoF en ese modo. Sin el parámetro o sin Super Riso, nada cambia.
- **Medido** [VERIFICADO, escritorio, Chrome, localhost, escena de ejemplo]: con el parámetro, en vivo el primer plano enfocado (capa 4) queda nítido y el fondo desenfocado por encima del grano de la impresión; sin él, el DoF de siempre (bordes del tóner duros sobre el desenfoque). PNG Alta calidad con el parámetro: 2048×1536, correcto. `__cinemaHash` sin el parámetro: 10/10 idénticos; `__flatCheck()` `pass: true`.
- **Sin medir [POR CONFIRMAR]:** el coste (hasta 3 desenfoques a pantalla completa más las máscaras por fotograma; riesgo en iPad), los halos entre capas, el vídeo y el GIF con el parámetro, y WebKit (usa `applyBlurCompat`).
- **Files**: `canvas/dofOverPrint.ts` (nuevo), `canvas/composeLayer.ts`, `canvas/renderLayerBody.ts`, `canvas/renderPipeline.ts` (`PerFrameComputed.dofPrint` y la pasada tras Super Riso: núcleo, GO de Moisés), `hooks/useFormatGate.ts`, `StrataCanvas.tsx`, `design-system/tokens.ts`, `docs/dof-over-super-riso-proposal.md`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (fila nueva de `dofOverPrint.ts`; fila de `composeLayer.ts`).

### 3.29.10 · feat(cinema): el Formato también en los presets 3D de CINE, en vivo y en todas las exportaciones

Pedido de Moisés (9 dic 2026, pista P2 de `docs/cinema-video-proposal.md`, con su GO de núcleo): hasta ahora solo la vista plana respetaba el Formato de DRAW.

- **Cómo:** con un marco y un preset 3D (todos menos Plana), el contenedor del lienzo se dimensiona a una **ventanilla** con la proporción del formato, centrada y lo más grande posible dentro del escenario (`utils/formatGate.ts`, `hooks/useFormatGate.ts`, que mide al padre del contenedor: el lienzo no puede ser la referencia, es lo que la ventanilla cambia). Fuera, fondo `T.stage`. La proyección de CINE es `centro + mundo·escala`: un lienzo más pequeño recorta, no reescala. `renderFrame`, el RAF y `buildRenderContext` no cambian: leen el `w, h` del contenedor como siempre. Sin marco, el contenedor queda exactamente como antes (`inset-0`, sin estilo nuevo).
- **Por eso todo sigue al formato sin código propio:** viñeta, aberración, distorsión (normalizada por la mitad del lienzo), grano, Super Riso y Pixel Art se calculan sobre la ventanilla; «Captura» (pantalla y Alta calidad ×2), Vídeo, GIF y secuencia PNG salen con la proporción del formato. El `viewportSize` del estado (medido sobre el lienzo, ControlsV2) pasa a ser la ventanilla, así que el resumen del vídeo da el tamaño real.
- **Píldora de Formato en todos los presets de CINE** (`POIPill`): en 3D solo proporción, orientación y «Quitar» (sin tiradores ni «Ajustar a la vista»: el sitio del marco en el dibujo no cambia la imagen de CINE). La píldora es opaca siempre (ahora lleva un control); en Narrativa solo se atenúa su pista. Es el mismo formato del proyecto: cambiarlo en CINE lo cambia en DRAW. En CINE, un marco nuevo se mide con la cámara de DRAW (`flatViewCamera`), como ya hacía Plana.
- **Medido** [VERIFICADO, escritorio, Chrome, localhost, escena de ejemplo, 1366×1024 DPR 1]: 4:5 → lienzo 819×1024 centrado; los 11 presets 3D con ventanilla, Plana a lienzo completo; DRAW a lienzo completo y vuelta a CINE con ventanilla. Viñeta al 100, aberración y distorsión: oscurecen y deforman desde los bordes de la ventanilla, en vivo y en el MP4 (esquinas a la misma luminancia, 85/255, en los dos). Vídeo 1536×1920 (4:5), 5 s, 19,5 MB; PNG Alta calidad 1638×2048. 1180×820 (barra de cámara compacta): la píldora cabe y la ventanilla se ajusta. `__cinemaHash` before/after: 10/10 idénticos (0 px); `__flatCheck()` `pass: true`.
- **Sin probar [POR CONFIRMAR]:** iPad (táctil sobre la ventanilla, rotación). El fondo de fuera (`T.stage`) y que la ventanilla ocupe todo el alto sin margen bajo las barras son valores para calibrar a ojo.
- Cierra «Formato en CINEMA» de `docs/ux-debt.md`.
- **Files**: `utils/formatGate.ts` (nuevo), `hooks/useFormatGate.ts` (nuevo), `tests/formatGate.test.ts` (nuevo), `StrataCanvas.tsx` (estilo del contenedor y fondo; GO de Moisés), `viewport/FormatPill.tsx`, `viewport/POIPill.tsx`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (filas nuevas de `formatGate.ts` y `useFormatGate.ts`; filas de `StrataCanvas.tsx`, `FormatPill.tsx`, `CameraBar.tsx`).

### 3.29.9 · feat(cinema): vídeo de CINE fotograma a fotograma, en MP4 de alta calidad (sin grabar la pantalla)

Pedido de Moisés (9 dic 2026, pista P1 de `docs/cinema-video-proposal.md`): un export de vídeo de CINE potente, para no tener que capturar la pantalla con OBS.

- **Antes:** «Vídeo» en CINE grababa el lienzo vivo en tiempo real (`MediaRecorder` + `captureStream`, 6 s fijos): a la resolución de la pantalla, con los tirones del equipo y el Super Riso en su nivel *preview*.
- **Ahora** (`canvas/cinemaVideo.ts`, `cinemaVideoExport.ts`, `topbar/CinemaVideoSection.tsx`): cada fotograma se renderiza aparte con `renderFrame` (sin tocarlo) en lienzos propios, a `renderScale` = lado largo / ancho de la vista, con `exportFrame { index, count, fps }` (semillas y motor de exportación de Super Riso a calidad completa, como GIF y secuencia PNG), y se codifica en H.264 con WebCodecs + Mediabunny (`createMp4Writer`, ahora con `fps` y tasa de bits propios). La cámara avanza con un **reloj virtual**: durante cada render síncrono `Date.now` devuelve el tiempo del fotograma y el tick ve `dt = 1/fps`; la pose del fotograma 0 sale de `computeCinematicTick(0, …)`. Sin tirones, sea cual sea el equipo.
- **Opciones** (recordadas en `localStorage` `diorame-video-prefs`): Duración 5 / 15 / 30 s (con animación de dibujos: Bucles 1 / 3 / 6 del ciclo del flipbook, ping-pong incluido), Desde «El inicio» (tiempo de cámara 0) o «Ahora» (el tiempo y la órbita de la vista), Ritmo 30 / 60 fps, Tamaño por lado largo 1280 / 1920 / 3840 (en táctil hasta 1920), cada uno sondeado con `timelapseCodec`. Tasa de bits variable de 0,3 bits por píxel y fotograma, entre 4 y 80 Mbps (`QUALITY_VERY_HIGH` daba 47 MB por 5 s a 1280).
- **Progreso:** la espera de Super Riso sigue en `ExportProgressV2`; la codificación, en `TimelapseProgressV2` («Creando el vídeo…», %, tiempo restante, Cancelar), que ahora sabe de qué tipo es (`timelapseProgress.start(controller, kind)`). Wake Lock como el timelapse.
- **Sin H.264** (sin `VideoEncoder` o ningún tamaño codificable): queda la grabación en tiempo real, ahora con duración elegible (5 / 15 / 30 s, `setNextRecordingSeconds`) y 16 Mbps (`videoBitsPerSecond`; también para el MP4 de la animación de DRAW).
- **Medido** [VERIFICADO, escritorio, Chrome, localhost, escena de ejemplo]: 15 s a 1920×1440 / 30 fps → 49,6 MB, 6 s de render, movimiento continuo; Super Riso, «Ahora», 5 s → 18,3 MB en 3 s, efecto visible.
- **Corrección de la propuesta:** la velocidad de los presets NO depende de los Hz de la pantalla (cada tick parte de `state.camera`); §1.3 de `docs/cinema-video-proposal.md` corregido.
- **Límites conocidos:** el RAF vivo de CINE sigue renderizando durante la exportación; un vídeo cancelado deja vivo el motor de exportación de Super Riso hasta la siguiente; las partículas avanzan por render, así que a 30 fps van más lentas que en vivo. **Sin probar [POR CONFIRMAR]:** el modo animación en el navegador, la ruta sin H.264 y el iPad.
- **Files**: `canvas/cinemaVideo.ts` (nuevo), `canvas/cinemaVideoExport.ts` (nuevo), `topbar/CinemaVideoSection.tsx` (nuevo), `canvas/timelapseEncode.ts`, `canvas/timelapseProgress.ts`, `canvas/timelapseExport.ts`, `canvas/exportHandlers.ts`, `StrataCanvas.tsx` (efecto de exportación, zona normal), `types/strataTypes.ts`, `modals/ExportProgressV2.tsx`, `modals/TimelapseProgressV2.tsx`, `App.tsx`, `topbar/ExportPill.tsx`, `i18n/dictionaries/{es,en}.ts`, `tests/superRisoExportWait.test.ts`, `docs/cinema-video-proposal.md` (nuevo), `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (filas nuevas de `cinemaVideo.ts`, `cinemaVideoExport.ts`, `CinemaVideoSection.tsx`; filas de `ExportPill.tsx`, `timelapseEncode.ts`, `timelapseProgress.ts`, `exportHandlers.ts`, TimelapseProgressV2).

### 3.29.8 · perf(super-riso): la acuarela de Fotocopia a «Descuido» bajo cuesta menos GPU, con la misma imagen (port 1:1 del Lab v23.45)

Deuda de `docs/ux-debt.md` (GO de Moisés, 9 dic 2026). Por debajo del 35 % de «Descuido» la acuarela pasa por `waterF`, que leía el campo 23 veces por tinta y píxel también donde la aguada no cubre.

- **Shader** (`shadersXeroxColor.ts`, `XCOLOR`, byte a byte con el tag v23.45): `waterF` calcula `cov` antes que el cerco y devuelve 0 si vale 0. Exacto: ese píxel ya se multiplicaba por `cov` (`D*=zone*cov`), así que no pintaba. Sin derivadas ni `break` / `continue` nuevos; `water()` intacto. Motor, parámetros y `StrataCanvas`, sin tocar.
- **Medido** [VERIFICADO, escritorio, RTX 5070 Ti, ANGLE / D3D11, Chrome headless con perfiles desechables, Cine, escena de ejemplo, «Acuarela sobre copia» al 0 %, 1920×1080 a DPR 1,5, consultas de tiempo por pasada, A/B alternado 6 rondas]: motor 5,84 → 5,08 ms por frame, XCOLOR 3,29 → 2,55 ms; fps 60 en las dos. La misma escena por `water()` (sin XEDGE) da 4,80 ms: el sobrecoste del 0 % baja de +22 % a +6 %, y lo que queda es XEDGE y su desenfoque (0,46 ms), inherente al efecto. Proxy de GPU lenta (`--use-angle=d3d11-warp`, por software): XCOLOR 962 → 684 ms (−29 %).
- **Identidad** [VERIFICADO]: acuarela a 0 / 10 / 20 / 30 / 34 / 35 / 50 % en Cine, vista plana y PNG ×2, dos aperturas por versión, píxel a píxel: antes contra después, máx. 2/255 en ≤ 0,005 % de los píxeles, lo mismo que la base contra sí misma (la exportación no es determinista entre aperturas, así que las huellas de `__superRisoHash` cambian en todas las técnicas, también en las que no se tocan). `__markerEdgeCheck()` y `__g1Check()` (9,54 %) en verde; Lab: `portsync.mjs`, `gputraps.mjs` y `regress-px.mjs` contra v23.44 en verde.
- **Lo que NO era:** leer una sola textura por `mkW` (−0,03 ms): el coste es la aritmética del cerco, no el ancho de banda.
- **Efecto secundario:** el texto de `XCOLOR` va también en el programa del rotulador; tras el deploy, la primera vez que se use cada medio compila en frío (en escritorio el rotulador se precalienta en segundo plano desde v3.29.3).
- **Sin medir [POR CONFIRMAR]:** iPad real.
- **Files**: `superRiso/shadersXeroxColor.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`.
- REFERENCE.md §10 sync: updated (`shadersXeroxColor.ts`; §14 tabla del Lab y estado del port).

### 3.29.7 · refactor(format): los tiradores de Formato usan tokens del Design System (sin cambio visible)

Revisión independiente del repo: `viewport/FormatFrameEditor.tsx` llevaba valores a pelo.

- **Tokens:** `zIndex: 60` de la barra → `Z_INDEX.formatBar` (nuevo, 60); `'#ffffff'` / `'#0e0e0e'` del relleno de los tiradores → `T.white` / `T.stage`; la sombra `0 1px 3px rgba(0,0,0,0.25)` de los dos tiradores → `SHADOW.knob` (nuevo, mismo valor). Los valores resultantes son idénticos: nada cambia en pantalla.
- **Tests (sin cambio de producto):** `exportDeterminism.test.ts` fija la textura de tinta (`createInkTexture(1)` y `(2)`) con una huella SHA-256 de sus píxeles, además de las medias y umbrales de v3.29.6: cualquier cambio de aspecto la hace fallar. `xeroxMapsCore.test.ts` (nuevo) fija con SHA-256 lo que devuelve `regionCore` (mapas de zonas de Fotocopia) en modo relleno y en modo `keys`, sobre un RGBA sintético, más `mapSize`. Si el aspecto o los mapas se cambian a propósito, se regeneran las huellas en el mismo commit.
- **Comentarios:** `canvasUtils.ts` y el test citaban «v3.29.4 (variant C)»; la textura orgánica llegó en v3.29.6.
- **Files**: `viewport/FormatFrameEditor.tsx`, `design-system/tokens.ts`, `tests/exportDeterminism.test.ts`, `tests/xeroxMapsCore.test.ts` (nuevo), `utils/canvasUtils.ts` (comentario), `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (fila de FormatFrameEditor; fila de tokens).**

### 3.29.6 · fix(render): la textura de tinta es orgánica, sin el ajedrezado de bloques en las masas de color

Visto por Moisés (9 dic 2026) en Diorame y en el Lab: al ampliar una ilustración, las masas de color planas llevaban una trama sutil de bloques cuadrados.

- **Causa [VERIFICADO]:** la textura de tinta que `composeLayer` pone `source-atop` sobre cada capa era ruido blanco BINARIO por píxel (`createNoise`: 30 % de píxeles a alfa 15, tile de 256), creado con `cell = renderScale` y ampliado **sin suavizado** (nearest). En HQ ×2, bloques de 2×2; en el Lab, que abre los `.dior` con `renderDior` a la anchura de la lámina (S ≈ 2–4+, fraccionario), bloques de 2 y 3 px mezclados: el ajedrezado. En la vista en vivo, el lienzo va a px CSS y el navegador estira cada píxel de ruido ×DPR. Descartados: `texture-paper.png` (sin estructura de bloques, escalado suave) y el grano FX (apagado por defecto).
- **Arreglo (variante C, elegida por Moisés entre cuatro en un tablero lado a lado):** `createInkTexture(cell)` genera ruido de valor periódico en dos octavas (retícula de 1 y 2,5 px lógicos, semilla 1), evaluado en cada píxel físico del tile de 256·cell: la misma variación de densidad de la película de tinta a cualquier escala, nunca ampliada. Oscurecimiento medio el de antes (4,5/255), pico 9 en lugar de 15. Caché del último `cell` (el Lab llama a `renderDior` muchas veces con el mismo tamaño). Coste: 14 ms a ×2, 49 ms a ×4, una vez por tamaño.
- **Cambia a propósito** el aspecto en vivo, todas las exportaciones y lo que el Lab recibe de `dior-render.js` (en cuanto se despliegue): `pixcheck`, `pixcheck2`, `__cinemaHash`, `__diorRenderHash` y `__superRisoHash` dan huellas nuevas. El render real (`renderDior`, escena de ejemplo, ×1 / ×2 / ×2,37 / ×4) da 0 px de diferencia con la lámina aprobada.
- **Guardias [VERIFICADO, Chromium headless con SwiftShader, sin GPU, 1366×1024]:** `__g1Check` PASA (5,56–5,96 %, límite 12); `__markerEdgeCheck` PASA 6/6 sin fallos conocidos. A ojo, Fotocopia y Stencil sobre el original nuevo: sin mirar.
- Tests: `exportDeterminism.test.ts` deja de fijar el ruido binario y comprueba un campo continuo, el oscurecimiento medio y que ×2 no repite filas (la versión anterior suspende los dos tests nuevos).
- Cierra en Diorame la deuda «Stencil puede tener el damero de la textura de tinta» (`docs/ux-debt.md`).
- **Files**: `utils/canvasUtils.ts`, `tests/exportDeterminism.test.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (fila de `canvasUtils.ts`).**

### 3.29.5 · perf(superriso): el worker de los mapas de Fotocopia también lee la copia del fotograma

Medido por Moisés con v3.29.4 en el iPad Pro M2 (9 dic 2026, su escena en Cine con cámara, nivel preview, overlay de `?srdebug=1`): worker → 33,5 fps, 0/240 frames de más de 50 ms; camino de antes (`srmapsync=1`) → 24,2 fps, 58/240. Pero cada refresco aún costaba **33–39 ms en el hilo principal** (≈3 por segundo): leer la copia pequeña (`getImageData`, que en Safari espera a la GPU) y poner el resultado en lienzos.

- **Cambio:** el hilo principal solo pide un `ImageBitmap` de la copia (`createImageBitmap(stage)`, asíncrono) y lo transfiere; el worker lo pinta sobre blanco en un `OffscreenCanvas` y lee los píxeles allí, igual que `readPixels`. Sin `createImageBitmap` / `OffscreenCanvas`, o si el worker no puede abrir un 2D (`noOffscreen`), los refrescos siguientes leen en el hilo principal como en v3.29.4.
- **Imagen:** mapas idénticos byte a byte con el camino del hilo principal (modos «línea» y «relleno», escena de ejemplo, huellas SHA-256 iguales).
- **Medido en escritorio [VERIFICADO, mismo recorrido que v3.29.4]:** hilo principal por refresco 7–8 → **0–1 ms**; con la CPU ×4 en nivel ligero, 45,8 → 59,7 fps, 0 frames de más de 50 ms. [POR CONFIRMAR: iPad. La parte que queda en el hilo principal es poner el resultado en lienzos; el overlay lo muestra como «hilo principal».]
- **Files**: `superRiso/xeroxMaps.ts`, `workers/xeroxMaps.worker.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (filas de `xeroxMaps.ts` y `workers/xeroxMaps.worker.ts`).**

### 3.29.4 · perf(superriso): los mapas de Fotocopia se calculan en un worker (Fotocopia a golpes con la cámara en movimiento)

Moisés (9 dic 2026, iPad Pro M2): en una escena compleja con la cámara en movimiento, Fotocopia va a golpes; ya pasaba antes.

- **Causa medida en escritorio [VERIFICADO, RTX 5070 Ti, Chrome headless, escena de ejemplo en Cine con su cámara, 1366×1024, 6 s por caso]:** los mapas de CPU de Fotocopia (`xeroxMaps.ts`: orientación de los trazos y huecos; `getImageData` + rellenos por inundación a 560 / 1024 px) se rehacían en movimiento cada ~300 ms en un `requestIdleCallback` del hilo principal, que con la página animando vence su plazo y corre igual: **65–117 ms por vez, ~3,3 veces por segundo** → 20 tareas largas en 6 s, 11–14 frames de más de 50 ms (máx. 67–100 ms), 51–53 fps. Con la CPU frenada ×4: 335–349 ms por vez, frame máximo 367 ms, 24 fps. Riso en el mismo recorrido: 0 tareas largas, 60 fps. En el nivel ligero (el del iPad, forzado con `srlevel=preview`, CPU ×4) el efecto se actualizaba 6,7 veces/s en vez de 12.
- **Arreglo:** la aritmética de los mapas pasa sin cambios a `superRiso/xeroxMapsCore.ts` (sin DOM: RGBA de entrada y de salida) y los refrescos en vivo se calculan en `workers/xeroxMaps.worker.ts`; el hilo principal solo lee la copia pequeña del fotograma y pone el resultado en lienzos (6–8 ms). Las exportaciones y el primer mapa en vivo siguen síncronos, con el mismo núcleo. Sin worker (no arranca o falla) → el camino de antes.
- **Medido después, mismo recorrido, A/B en la misma sesión (`?srdebug=1&srmapsync=1` = el camino de antes):** 0 tareas largas, 0 frames de más de 50 ms, 60 fps (antes 20 · 11 · 53); CPU ×4: frame máximo 34 ms y 44 fps (antes 367 ms y 24 fps); nivel ligero con CPU ×4: el efecto vuelve a 12 actualizaciones/s y ninguna tarea larga.
- **Imagen:** los mapas son idénticos byte a byte — v3.29.3, v3.29.4 en el hilo principal y v3.29.4 en el worker, modos «línea» y «relleno», dos semillas, escena de ejemplo (huellas SHA-256 iguales). Ni shaders ni pasadas ni parámetros cambian, por eso no se pasaron `__g1Check` / `__markerEdgeCheck`. Lo único que cambia en vivo: el mapa refrescado llega ~70–140 ms más tarde (lo que tarda el worker), dentro del retraso de hasta 300 ms que ya tenía.
- **Overlay de `?srdebug=1`** (`perfOverlay.ts`), dos líneas nuevas: nivel (y si el efecto va limitado a 12/s), ruta, frames de más de 50 ms de los últimos 240; y los mapas de Fotocopia: dónde se calculan, ms en el hilo principal y en el worker, refrescos por segundo. `srmapsync=1` (solo con `srdebug=1`) vuelve al cálculo en el hilo principal, para comparar en el iPad con un solo push.
- [POR CONFIRMAR: iPad. Lo que quede a golpes allí puede ser el límite de 12 actualizaciones/s del nivel ligero en movimiento, que es diseño (v3.20.14), no este bloqueo.]
- **Files**: `superRiso/xeroxMaps.ts`, `superRiso/xeroxMapsCore.ts` (nuevo), `workers/xeroxMaps.worker.ts` (nuevo), `superRiso/perfOverlay.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (filas nuevas de `xeroxMapsCore.ts` y `workers/xeroxMaps.worker.ts`; `xeroxMaps.ts`, `perfOverlay.ts`).**

### 3.29.3 · perf(superriso): el rotulador de Fotocopia se compila en segundo plano antes de pedirlo

Deuda de `docs/ux-debt.md` (GO de Moisés, 9 dic 2026): la primera vez en un navegador, elegir Fotocopia (estilo por defecto «Fanzine», rotulador) dejaba la espera de lienzo ~5,7 s.

- **Qué costaba [VERIFICADO, RTX 5070 Ti, ANGLE / D3D11, Chrome headless, perfiles nuevos]:** solo compilar. Cada programa del medio, compilado aparte en frío: `FS_XCOLOR_M` **5,47 s**; `FS_XGEN` 0,17 · `FS_XDIRT` 0,13 · `FS_XID` 0,06 · `FS_XCOMP` 0,05 · `FS_XLUM` 0,04 · `FS_XEDGE` 0,04 s (`FS_XCOLOR_W` 1,0 s). Ni texturas ni LUT. Línea base con `srexport.mjs --noexport`: efecto a los **5,69–5,80 s** (3/3); 2.ª sesión 0,16 s.
- **Arreglo, sin tocar shaders, motor ni pipeline:** `superRiso/prewarmMarker.ts` entrega las fuentes del rotulador (las mismas, con el mismo VS) al calentador de la caché (`shaderCache.ts`) ANTES de que se pidan, en dos momentos, el que llegue primero y una vez por página: 8 s después de montar la app, en un hueco ocioso (`hooks/useMarkerPrewarm.ts`, chunk dinámico de ~63 KB con las fuentes), y cuando la técnica de Super Riso en uso está lista (`exportEngine.prewarmExport`). Al elegir Fotocopia, `Engine.ready()` encuentra esas fuentes ya enviadas, espera lo que quede de ese trabajo y enlaza desde la memoria del proceso de GPU. **Solo escritorio** (sin pantalla táctil) y solo con `KHR_parallel_shader_compile`; el iPad sigue como antes.
- **Medido [VERIFICADO, mismo equipo, 2 pasadas por caso, perfil nuevo]:** entrar en Fotocopia ≥ ~15 s después de abrir la app → **0,16 s** (antes 5,7–5,8 s); elegirla 5 s después de encender Super Riso, con la app recién abierta → 1,9 s; 1,5 s después → 5,0–5,6 s (lo que queda del mismo trabajo, nunca más que antes). Sin coste de frames: en DRAW con la escena de ejemplo, 0 huecos de más de 50 ms mientras compila (541 frames en 9 s, igual que sin precalentar); en Riso, hueco máximo 400 → 417–420 ms (3 rondas A/B alternadas; ese hueco de ~0,4 s ya existía). **Llega a la caché de disco:** una sesión que solo precalienta y otra después que elige Fotocopia enseguida → 0,16 s (2/2). Corrige la trampa 11 de §14: lanzar por adelantado no escribía en disco cuando lo lanzaba la página; a través del worker sí.
- **Imagen:** idéntica por construcción (mismas fuentes, mismos programas, mismos parámetros); ni shaders ni pasadas tocados, por eso no se pasaron `__g1Check` / `__markerEdgeCheck`.
- `tools/load-timing/srexport.mjs`: `--srwait=ms` (espera entre encender Super Riso y cambiar de técnica; 5000 por defecto, como antes).
- [POR CONFIRMAR: iPad / Metal / Safari, sin medir y sin cambio de comportamiento allí; Firefox.]
- **Files**: `superRiso/prewarmMarker.ts` (nuevo), `hooks/useMarkerPrewarm.ts` (nuevo), `superRiso/exportEngine.ts`, `App.tsx`, `tools/load-timing/srexport.mjs`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (filas nuevas de `prewarmMarker.ts` y `useMarkerPrewarm.ts`; `exportEngine.ts`, `shaderCache.ts`).**

### 3.29.2 · feat(draw): interruptor «Desde el centro» en la barrita de los tiradores de Formato

Petición de Moisés (8 dic 2026): en el iPad echaría de menos «desde el centro», que en v3.29.1 solo se alcanzaba con Mayús o Alt.

- **Interruptor junto al candado** (`FormatFrameEditor.tsx`, icono nuevo `scale-centre`: las esquinas de `maximize` con un punto en el centro; no `target`, que es el de «Centrar vista» justo al lado). Encendido, todo arrastre y Alt + flechas redimensionan desde el centro; **Mayús o Alt lo invierten** durante ese arrastre, así que con teclado siguen las dos opciones a mano en los dos estados. Apagado por defecto: en escritorio nada cambia respecto a v3.29.1. Como el candado, es estado de la edición (no va al `.dior` ni al historial) y vuelve a apagado al salir.
- Tooltips: el del candado queda en «Proporción fija» / «Proporción libre»; el del interruptor dice el modo y qué hace la tecla («Desde el centro · Mayús o Alt al arrastrar: desde la esquina opuesta» y al revés).
- **Verificado:** typecheck, `npm test` y build en verde. En el navegador integrado (1366×1024, escena de ejemplo, 16:9) con eventos de puntero de tipo táctil: interruptor encendido, esquina inferior derecha −100 px → centro fijo en (683, 512), proporción 1,778; con Mayús −60 px → la esquina superior izquierda fija. [VERIFICADO por Moisés el 9 dic 2026, en producción: el interruptor funciona en el iPad.]
- **Files**: `viewport/FormatFrameEditor.tsx`, `design-system/icons.ts`, `i18n/dictionaries/{es,en}.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (fila de FormatFrameEditor).**

### 3.29.1 · feat(draw): Mayús o Alt redimensionan el marco de Formato desde el centro

Petición de Moisés tras probar v3.29.0 en escritorio (8 dic 2026): Mayús no invierte el candado; redimensiona desde el centro, que le resulta más potente y natural, y así tiene las dos opciones a mano.

- **Mayús o Alt/Opción mantenidas al arrastrar un tirador = desde el centro** (`resizeRect(…, fromCenter)`, `utils/formatResize.ts`): el centro queda fijo y el lado opuesto replica el arrastre (el tamaño cambia el doble). Alt además de Mayús porque es la convención de Adobe y Figma. Se combina con el candado: con proporción fija sigue fija. **El candado de la barrita es el único control de la proporción.** Teclado: Alt + flechas, desde el centro (Mayús + flechas sigue siendo el paso de 10 px).
- **Arreglo de paso:** una esquina con proporción fija arrastrada hacia dentro por un solo eje no encogía el marco (v3.29.0 tomaba el mayor de los dos factores). Ahora manda el eje que más cambia, creciendo o encogiendo.
- Tooltips del candado: «Proporción fija · Mayús o Alt al arrastrar: desde el centro» (y «libre»); EN «Ratio locked · Shift or Alt while dragging: from the centre».
- **Verificado:** `npm test` (`formatHandles.test.ts`: desde el centro libre, lado y esquina con proporción; esquina hacia dentro por un eje), typecheck y build en verde. En el navegador integrado (1366×1024, escena de ejemplo, marco A): esquina inferior derecha con Alt −100 px → centro fijo en (683, 512), proporción 1,415; sin modificador → esquina opuesta fija y el marco encoge; lado derecho con Mayús −50 px → los dos lados se mueven 50 px. Los modificadores se enviaron como eventos de puntero sintéticos (el arrastre del navegador integrado no los transmite). [VERIFICADO por Moisés el 9 dic 2026: Mayús/Alt desde el centro en escritorio.]
- **Files**: `utils/formatResize.ts`, `viewport/FormatFrameEditor.tsx`, `i18n/dictionaries/{es,en}.ts`, `tests/formatHandles.test.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (filas de FormatFrameEditor y formatResize).**

### 3.29.0 · feat(draw): Timelapse bajo «Movimiento» y tiradores en el marco de Formato

Petición de Moisés (8 dic 2026), con las decisiones delegadas.

**1. Timelapse en el menú de exportar de DRAW.** El timelapse ya era un vídeo MP4, pero vivía como tercera «Salida» de «Imagen › Captura», junto a PNG y Capas (ZIP). Ahora tiene su propia fila desplegable, «Timelapse (vídeo)», bajo el grupo **MOVIMIENTO**, con el mismo patrón que usa CINE para Vídeo y GIF (`ExportGroupHeader` + `ExportGroupRow`). El grupo se ve siempre en DRAW; con animación activa le siguen Vídeo, GIF y Secuencia PNG como antes. Las opciones, el códec, el encuadre (compartido con «Captura») y el archivo no cambian. `DrawOutput` vuelve a ser `'png' | 'layers'`; la clave `topbar.snapshot.output.timelapse` pasa a `topbar.export.timelapse` (mismo texto).

**2. Formato › «Ajustar con tiradores».** «Ajustar a la vista» se queda; al lado, una opción nueva abre la edición del marco con tiradores (`viewport/FormatFrameEditor.tsx`, geometría pura en `utils/formatResize.ts`):
- **Tiradores DOM** sobre el marco que sigue pintando el lienzo: 4 esquinas, 4 lados y un disco central para moverlo; zona de toque de 44 px; `touch-action: none`. Solo los tiradores reciben eventos: dibujar, pellizcar, desplazar y la rueda siguen llegando al lienzo. **`StrataCanvas.tsx`, sus handlers y el pipeline de render no se tocan.**
- **Proporción fija por defecto** (candado en la barrita de edición, encima del botón de Formato): esquinas con la esquina opuesta fija; lados con el lado opuesto fijo y la otra dimensión centrada. **Mayús mantenida invierte el candado** durante el arrastre (con el candado abierto, Mayús fija la proporción, como en las formas perfectas). Un redimensionado libre convierte el marco en **«Personalizado»** (`FormatType` `'custom'`, aparece en el segmento solo mientras lo es; sin orientación; «Ajustar a la vista» conserva su proporción).
- **Teclado:** Tab a un tirador, flechas 1 px (Mayús 10 px); una ráfaga de flechas = un paso de deshacer. Intro o Esc terminan; también «Listo», quitar el marco o cambiar de modo.
- **Deshacer:** cada arrastre previsualiza con `SET_FORMAT` y termina con UNA acción nueva, `COMMIT_FORMAT_EDIT { before, after }`, que empuja un paso con `formatChange` (campo opcional de `HistorySnapshot`). Deshacer/rehacer ese paso pone `before` / `after`; ningún otro paso toca el marco, y el menú (`SET_FORMAT`) sigue fuera del historial como hasta ahora.
- **Persistencia:** `.dior` y autoguardado ya llevaban `format`. `sanitizeFormat` acepta `'custom'` guardando su `h` (orientación derivada de la forma). **Una versión anterior a 3.29.0 abre un marco «Personalizado» como sin marco** (degradación limpia, nada se rompe). `dior-render.js` intacto.
- **Exportar con un marco «Personalizado»:** tamaños por lado largo 2048 · 3000 · 4096 px con su proporción (`framePresets`, `utils/formatExport.ts`), en DRAW y en la vista Plana; el timelapse ya iba por lado largo.
- **Capas de la interfaz:** los tiradores van en `Z_INDEX.formatHandles` = 55, por encima de los paneles laterales (50) solo mientras se edita, para que un tirador bajo el carril de capas o la paleta siga siendo alcanzable.
- **Verificado:** `npm test` (`tests/formatHandles.test.ts` nuevo: geometría, `custom` en archivo y exportación, deshacer/rehacer, gesto nulo sin paso), typecheck y build en verde. En el navegador integrado a 1366×1024 con la escena de ejemplo: esquina con proporción (1,414 exacto), lado libre, eventos `pointerType: 'touch'`, flechas + deshacer, Ctrl+Z / Ctrl+Mayús+Z, «Personalizado» sobrevive a recargar (autoguardado), menú de exportar con «Timelapse (vídeo)» bajo MOVIMIENTO y tamaños 2048/3000/4096 para el marco libre. [POR CONFIRMAR: iPad real con dedo y Apple Pencil, tras el deploy.]
- **Files**: `viewport/FormatFrameEditor.tsx`, `utils/formatResize.ts`, `tests/formatHandles.test.ts` (nuevos), `viewport/FormatPill.tsx`, `topbar/ExportPill.tsx`, `topbar/DrawCaptureSection.tsx`, `topbar/FlatCaptureSection.tsx`, `utils/formatFrame.ts`, `utils/formatExport.ts`, `state/drawView.ts`, `state/history.ts`, `state/appReducer.ts`, `types/strataTypes.ts`, `types/strataActions.ts`, `design-system/tokens.ts`, `i18n/dictionaries/{es,en}.ts`, `tests/helpers/actions.ts`, `tests/isDirty.test.ts`, `tests/reducer.smoke.test.ts` (97 acciones), `docs/ux-debt.md`, `CLAUDE.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (añadidos FormatFrameEditor y formatResize; filas de ExportPill, DrawCaptureSection, TimelapseSection, FormatPill, formatFrame, formatExport, history, drawView).**

### 3.28.9 · feat(ui): modal de inicio corto, con el vídeo entero

Petición de Moisés (8 dic 2026): el modal estaba sobrecargado y, al ser tan alto, rompía el vídeo incrustado.

- **Causa:** el vídeo de bienvenida es 4:5 (864×1080) pero vivía en una columna de 250 px tan alta como todo el texto (~590 px): `object-fit: cover` le recortaba casi la mitad del ancho.
- **Layout** (`modals/WelcomeModalV2.tsx`): 680 px de ancho; vídeo a la izquierda en 4:5 (`flex: 0 0 50%` + `aspect-ratio`), 340×425, sin recorte; el modal baja de ~590 a ~425 px (Recientes cuelga debajo como antes). Columna derecha en una pantalla: logo, versión y tagline; botones; Tour; «por @dumaker» + píldora Ko-fi (siguen a la vista); «Activar sonidos» abajo a la izquierda; «Privacidad» y «Más» abajo a la derecha. **Idioma** arriba a la derecha, en la línea de la X, en las dos páginas.
- **Botones, en este orden:** «Continuar trabajo anterior» (solo con autosave), «Empezar a dibujar», «Cargar archivo», «Cargar escena de ejemplo». Un solo primario: «Continuar» si hay trabajo previo; si no, «Empezar a dibujar».
- **Segunda página «Más»** (`modals/WelcomeAbout.tsx`, nueva): Graintouch, aviso de error por email, atajos (solo con puntero fino), créditos de sonido y Privacidad, con «‹ Volver». Mismo contenido y comportamiento que antes. «Privacidad» abre esa página con el texto ya desplegado (`PrivacyNotice` `defaultExpanded`). Siempre se reabre en la página 1.
- **Claves nuevas:** `modal.welcome.about.link` («Más» / «More») y `modal.welcome.about.back` («Volver» / «Back»), en los dos idiomas.
- **Hover:** `ResourceLink` filtra por `pointerType` (solo ratón).
- **Verificado:** typecheck, `npm test` y build en verde. En el navegador integrado: 1024×1366 (iPad Pro 12.9 vertical) el vídeo mide 340×425 = 0,8 exacto; 744 de ancho y 375 de ancho (pantalla de bloqueo móvil con «Privacidad», sin cambios). [POR CONFIRMAR: en un iPad real, tras el deploy.]
- **Files**: `modals/WelcomeAbout.tsx` (nuevo), `modals/WelcomeModalV2.tsx`, `modals/PrivacyNotice.tsx`, `i18n/dictionaries/{es,en}.ts`, `tests/i18nParity.test.ts` (la excepción de los nombres de Pixabay pasa a `WelcomeAbout.tsx`), `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadido `WelcomeAbout.tsx`; fila de `PrivacyNotice.tsx`).**

### 3.28.8 · feat(ui): tres sitios discretos de Ko-fi (modal de inicio, galería y el toast de la 5.ª y la 25.ª exportación)

Decisión de Moisés (8 dic 2026). Tono de gratitud: nada de pedir ni de dar pena, sin cifras ni horas. Diorame sigue siendo gratis para siempre: Ko-fi nunca bloquea ni se repite.

- **Modal de inicio** (`modals/WelcomeModalV2.tsx`): el enlace de texto «Apóyame en Ko-fi 💜» pasa a ser una píldora pequeña con la taza oficial (`KofiPill.tsx`, nueva), en la línea de «por @dumaker». Borde y fondo de las píldoras de siempre: destaca algo más que un enlace sin competir con «Empezar a dibujar». Texto sin el emoji (la taza ya lleva corazón).
- **Galería** (`gallery/GalleryPanel.tsx`): la misma píldora abajo a la derecha, «Apoya Diorame en Ko-fi», opaca y con sombra sobre la rejilla; desaparece mientras está la barra de selección.
- **Contador de exportaciones** (`utils/exportMilestone.ts` + `canvas/exportSuccessToast.ts`, nuevos): los siete `toast.success` de exportación pasan por un helper único que cuenta en `localStorage` (`diorame_export_count`) cada exportación terminada. Solo en la 5.ª y la 25.ª el mismo toast lleva un panelito con el tinte y la esquina de la capa activa (`.di-kofi-note` en `styles/globals.css`, claro y oscuro: ajuste de Moisés tras verlo en local, para que se vea más) con la línea y un enlace «Ko-fi» morado con la taza (funciona en táctil) y dura 10 s. Nunca más. Fuera del `.dior`, del autoguardado y de `isDirty`.
- **Icono:** el símbolo oficial de Ko-fi (`landing/assets/img/kofi-symbol.svg`) entra como dato en `design-system/icons.ts` (`kofi`), sin importar SVG: sus trazados con sus colores propios dentro de un `<g stroke="none">` escalado a la caja de 24, sin la máscara de lienzo completo del original. Es el único icono con colores fijos: `color` no lo tiñe.
- **Analítica:** los clics a Ko-fi no se miden (no había evento; `docs/analytics.md` lo dice ahora con los tres orígenes).
- **Verificado:** typecheck, `npm test` (1060, uno nuevo: `tests/exportMilestone.test.ts`) y build en verde. En el navegador integrado (perfil de la sesión, servidor de desarrollo): modal con la píldora, galería con la píldora, y con el contador en 4, una exportación SVG del ejemplo da el toast con el panelito, la línea y «Ko-fi» (contador a 5); modal en EN y en oscuro. **Pendiente [POR CONFIRMAR]:** iPad. Validado por Moisés en localhost (app, 8 dic), con el ajuste del panelito.
- **Files**: `KofiPill.tsx`, `canvas/exportSuccessToast.ts`, `utils/exportMilestone.ts`, `constants/kofi.ts`, `tests/exportMilestone.test.ts` (nuevos), `modals/WelcomeModalV2.tsx`, `gallery/GalleryPanel.tsx`, `canvas/{exportHandlers,gifHandler,pngSequenceHandler,svgExport,timelapseExport}.ts`, `design-system/icons.ts`, `styles/globals.css`, `i18n/dictionaries/{es,en}.ts`, `tests/i18nParity.test.ts` (`toast.kofi.action`, marca igual en los dos idiomas), `docs/analytics.md`, `REFERENCE.md`, `version.ts`, `package.json`.
- REFERENCE.md §10 sync: updated (añadidos `KofiPill.tsx`, `exportSuccessToast.ts`, `exportMilestone.ts`, `kofi.ts`, `exportMilestone.test.ts`; fila de `icons.ts`).

### 3.28.7 · feat(fx): Riso y Super Riso pueden estar activos a la vez

- **Estado:** `toggleFx` (`state/fx.ts`) ya no apaga el otro al encender uno; `LOAD_PROJECT` (`state/loadProject.ts`) abre un `.dior` con los dos activos (y su snapshot de máster OFF) tal cual.  Quitada la exclusión en estado, sin texto de interfaz que la mencionara.
- **Orden** (`renderPipeline.ts`, fase 3): `applyRisoV2` pasa a aplicarse DESPUÉS de `applySuperRiso` (textura encima de la impresión); con Super Riso apagado no hay nada entre las dos llamadas, así que Riso solo da los mismos píxeles de siempre. Las exportaciones usan el mismo camino. `applyRisoV2` y Super Riso no se tocan.
- **Verificado:** typecheck, `npm test` (1054) y build en verde; escena de ejemplo → Cine → Super Riso + Riso: se ven los dos, y la captura PNG («Resolución de pantalla») sale con la impresión y el grano de Riso. **Sin medir [POR CONFIRMAR]:** iPad y huellas de píxel de Riso solo.

### 3.28.6 · feat(super-riso): acuarela de Fotocopia sin escalones a «Descuido» bajo (port 1:1 del Lab v23.43, acuarela-borde)

Port de `lab\tools\studio` v23.43 (publicado el 7 dic 2026). Ningún borde visible sale de una máscara a ¼ (§14): con «Descuido» bajo el vaivén de la aguada ya no tapaba la rejilla a ¼ de su máscara y el contorno salía a escalones.

- **Shader** (`shadersXeroxColor.ts`, `XCOLOR`, byte a byte con el tag): `uFull`, `mkW` (mezcla de la máscara a ¼ y del campo a resolución completa `mkF`) y `waterF` (el `water()` de siempre sobre ese campo, con un píxel de rampa por diferencias de lecturas: sin derivadas, sin `break` / `continue` nuevos). `water()` intacto y en uso cuando `uFull` = 0.
- **Motor** (`xeroxEngine.ts`): la acuarela con `wFull` > 0 pasa también por XEDGE, desenfocado lo mismo que su desborde (`sloppy` mm), y la compila (`MED[2]`); `uFull` se fija en cada render.
- **Parámetros** (`xeroxParams.ts`, `xBase`): `xWFull` — de 0 a 35 % de «Descuido» la aguada pasa en recta al campo a resolución completa (`wFull` 1 → 0) y el vaivén (`wobMm`) baja a 0; del 35 % arriba, lo de siempre. «Acuarela sobre copia» (40 %) no cambia. Rotulador, B/N, Riso y Stencil no cambian.
- **Verificado** [escritorio, RTX 5070 Ti, Chrome headless con perfil desechable]: `portsync.mjs` (19 pasadas idénticas, 7 distintas y anotadas, 1 solo del Lab) y `gputraps.mjs` en verde. **Lab ↔ Diorame con las mismas entradas** (`tools/port-lab`, `set: 'water'`): acuarela a «Descuido» 0 / 15 / 60 % con |Δ| medio 0,011 / 0,010 / 0,006 y 0,006 / 0 / 0,001 % de píxeles > 16 (residuo de siempre); cruce contra v23.42: 3,96 / 2,11 / 0,006 (el instrumento ve el cambio a 0 y 15 % y no a 60 %); los casos de siempre, los números de v3.28.1 (sprays 0,34: `FS_SPRAY` del Lab v23.42 no portado). **Identidad con v3.28.5** (`:3001`) en `__superRisoHash`, 3 cargas por versión, sin sembrar: Riso, «Fanzine», Stencil, Fotocopia por defecto (rotulador), «Flyer punk», «Modo foto» y «Acuarela sobre copia», CINEMA / Plana / ×2, la misma huella (`riso/forward-hq2`: v3.28.5 da 2 huellas consigo misma y el árbol nuevo una de ellas); control: acuarela a 0 % sale distinta. **Rendimiento en Cine, acuarela a 0 %** (A/B alternado, 6 rondas de 6 s, 1920×1080 a DPR 1,5): fps 54,6 de mediana en las dos (mín. 53,0 / 52,0), frame p50 16,6 ms; GPU del motor 4,15 → 5,84–5,90 ms (+41 %, solo por debajo del 35 %): `docs/ux-debt.md`. Typecheck, tests (uno nuevo: la curva de la acuarela) y build en verde.
- **Sin medir [POR CONFIRMAR]:** iPad, Metal y Safari; `__markerEdgeCheck()` y `__g1Check()` no se han pasado (rotulador y tóner no cambian: huellas idénticas).
- **Files**: `superRiso/{shadersXeroxColor.ts,xeroxEngine.ts,xeroxParams.ts}`, `tests/superRisoXerox.test.ts`, `tools/port-lab/{compare.js,README.md}`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`.
- REFERENCE.md §10 sync: updated (`shadersXeroxColor.ts`, `xeroxEngine.ts`, `xeroxParams.ts`; §14 tabla del Lab y estado del port).

### 3.28.5 · fix(export): exportar dos veces el mismo dibujo da el mismo archivo — el render ya no lee `Math.random` (decisión de Moisés A)

- **Qué pasaba** [VERIFICADO, informe del 7 dic]: con `Math.random` real dos exportaciones nunca salían iguales. Inventario del camino de render: textura de tinta y ruido de grano (`createNoise`, al redimensionar), desplazamiento del grano (cada fotograma), paso del grunge (`Date.now`), campo de partículas (posición inicial aleatoria y el array vivo, que la exportación movía). El wiggle de Stop Motion ya era determinista por fotograma.
- **Arreglo** (`utils/seededRandom.ts`, mulberry32 de `layersZip.ts`, ahora una sola copia): (a) aspecto estático → semilla fija: textura de tinta con semilla 1 (la del Lab con `renderDior({seed:1})`, L-7) y ruido de grano con la suya, iguales en vivo, en cada exportación y a cualquier tamaño (`createInkTexture` / `createGrainNoise`; fuera `consumeNoiseRandoms`); (b) animación → del número de fotograma en las exportaciones: desplazamiento del grano (`GRAIN_FRAME_SEED + i`), paso del grunge (de `exportFrame`, 0 en una imagen fija) y partículas (GIF / secuencia PNG parten de un campo nuevo sembrado; el PNG pinta una copia del vivo). En vivo el grano y el grunge siguen animados como antes. «Nueva tirada» de Super Riso sigue cambiando solo la impresión.
- **Cambio de aspecto:** el mismo carácter (mismo ruido, densidad y alfa), otra tirada fija de la textura; el `renderDior` del Lab cambia una vez (antes su textura bajo `seed: 1` dependía del tamaño).
- **Verificado:** typecheck, tests (nuevo `tests/exportDeterminism.test.ts`) y build en verde; `pixcheck` 7/7, `pixcheck2` 7/7, `__cinemaHash` 10/10 y `__diorRenderHash` 2/2 con 0 px entre dos pasadas SIN sembrar (los arneses ya no siembran). Por la UI en el navegador integrado: ejemplo → Cine → «Plana» → Super Riso Riso con grano, niebla, distorsión y Stop Motion → dos PNG con el mismo SHA-256. Con la cámara animada (preset de la escena) dos PNG difieren porque la cámara se movió: es lo que se ve.
- **Fuera de alcance (abierto):** el residuo de «Alta calidad» ×2 del lienzo 2D acelerado de Chrome (§14); el MP4 graba el lienzo vivo.
- **Files**: `utils/{seededRandom.ts,canvasUtils.ts}`, `canvas/{renderPipeline.ts,postProcessing.ts,renderParticles.ts,layersZip.ts,diorRender.ts,timelapseSources.ts}`, `StrataCanvas.tsx`, `tests/exportDeterminism.test.ts`, `tools/draw-stress/harness/{pixcheck,pixcheck2,flatcheck}.js`, docs.
- REFERENCE.md §10 sync: updated (añadidos `utils/seededRandom.ts` y `exportDeterminism.test.ts`; cambiados `canvasUtils.ts`, `postProcessing.ts`, `renderParticles.ts`, `layersZip.ts`, `diorRender.ts`, arneses).


### 3.28.4 · fix(export): la exportación usa los FX del clic en «Exportar», no los de después de la espera (B1)

- **Qué pasaba** [por lectura de código, sin medir en navegador]: PNG, secuencia PNG y GIF leían el estado al ejecutarse, después de la espera «Preparando Super Riso…» (`superRiso/exportWait.ts`); con el panel de FX usable durante esa espera, un cambio hecho ahí entraba en el archivo.
- **Arreglo**: el efecto de exportación de `StrataCanvas.tsx` (zona normal) guarda el estado del clic y cada exportación pinta con `fxAtClick(vivo, clic)`: el estado vivo con `fxMasterEnabled`, `postProcessingEnabled` y `postProcessing` (Super Riso y el resto de FX del panel) del clic. Solo los campos de FX: el resto se sigue leyendo al ejecutarse, junto a los refs de escena con los que tiene que casar. Sin cambio durante la espera, el objeto es el mismo de antes (misma exportación).
- **NO cubierto · MP4**: graba el lienzo vivo, así que lleva lo que diga el panel mientras graba; fijar sus FX exige tocar el render en vivo (núcleo, GO de Moisés).
- **Verificación**: `tests/superRisoExportWait.test.ts` (cambio de técnica, de Super Riso y del interruptor de FX durante la espera → se exporta con los del clic); typecheck, tests y build en verde. Sin pasada por navegador (decisión de la sesión).
- **Files**: `superRiso/exportWait.ts`, `StrataCanvas.tsx`, `tests/superRisoExportWait.test.ts`, `docs/informes/2026-12-07-exportacion.md`.
- REFERENCE.md §10 sync: updated (cambiados `exportWait.ts` y `superRisoExportWait.test.ts`).

### 3.28.3 · fix(super-riso): un motor nuevo por exportación (deriva del motor guardado en Direct3D 11 nativo con NVIDIA)

Arreglo robusto de «The persistent export engine drifts» (§14); la causa raíz sigue abierta. Sin tocar shaders y sin cambio de aspecto.

- **Motor de exportación** (`exportEngine.ts`): cada exportación pinta en un motor WebGL propio, creado en su primer fotograma y destruido tras el último (PNG: uno por archivo; GIF / PNG-secuencia: uno para todos sus fotogramas). El motor guardado de la sesión (v3.26.116) sigue, pero ya no pinta: lanza los programas en segundo plano y responde a `exportReady()`, de modo que los del motor de cada exportación salen de la memoria del proceso de GPU (§14, trampa 11). `Engine.trim()` queda sin uso en las exportaciones.
- **Medido** [Chrome headless con perfil desechable, RTX 5070 Ti, ANGLE / D3D11 nativo, escena de ejemplo 1000×750, `Math.random` sembrado]: el mismo fotograma ×10 en el motor guardado daba hasta 6 huellas (Riso 5–6, «Fanzine» 4, Stencil 2, Fotocopia 5, acuarela 2); con este cambio, los 5 casos a ×1 dan UNA huella en 20 renders, la misma que «motor nuevo por render» en v3.28.2. Coste: +20–30 ms por exportación (Riso 16 → 36 ms, Fotocopia 85 → 110, Stencil 260 → 280). Por la UI real (`tools/load-timing/srexport.mjs`, «Alta calidad»): Fotocopia 496 ms, Riso 313, Stencil 595; en frío la espera de `exportWait.ts` sigue funcionando (tarea más larga 278 ms).
- **NO resuelto · HQ ×2**: Riso 2 huellas (3 de 20 renders), Fotocopia 2 (1 de 20). No es el motor: el lienzo 2D acelerado a 2000×1500 ya sale distinto antes de Super Riso (solo 2D a ×2: 5 huellas en 40; a ×1: 40/40; con `--disable-accelerated-2d-canvas`: 40/40 también con Super Riso).
- **NO resuelto · `Math.random` real**: por la UI (ejemplo → Cine → «Plana» → Riso, grano apagado), con `Math.random` fijo 3 PNG de pantalla y 2 de «Alta calidad» salen idénticos; con el real, distintos siempre. Origen exacto [POR CONFIRMAR] (textura de tinta del 2D, o Niebla / Distorsión / Stop Motion, activos en la prueba).
- **Lo que NO es**: el navegador integrado de la app de escritorio no reproduce la deriva (mismo renderer ANGLE; 22 renders iguales con el código de v3.28.2): la deriva se mide en Chrome real.
- **Verificado**: typecheck, tests (uno nuevo: `superRisoExportEngine.test.ts`, qué motor pinta cada fotograma y cuándo se destruye), build, `portsync.mjs` y `gputraps.mjs` en verde. **Sin medir [POR CONFIRMAR]:** iPad, Metal y Safari. Informe y pasos pendientes: `docs/informes/2026-12-07-exportacion.md`.
- **Files**: `superRiso/{exportEngine.ts,engine.ts}`, `tests/superRisoExportEngine.test.ts`, `CLAUDE.md`, `REFERENCE.md`, `docs/informes/2026-12-07-exportacion.md`, `version.ts`, `package.json`.

### 3.28.2 · fix(super-riso): «Descuido» 0 % de Fotocopia ya no desplaza el color; umbral de sólido de Riso acotado (port parcial del Lab v23.42, L-4)

Port de `lab\tools\studio` v23.42 (lote L-4, publicado el 7 dic 2026). De sus cuatro cambios entran dos; uno se queda fuera por coste y otro no aplica.

- **Fotocopia · «Descuido»** (`xeroxParams.ts`, `xBase`): `sd()`, como `gd()` con la Suciedad. Por debajo del 10 % el desplazamiento del color a mano (`offset`) baja en recta hasta 0 (antes el 0 % dejaba 0,1 mm); del 10 % para arriba, el de siempre. El desborde (`sloppy`) y el vaivén del borde (`wobMm`) no bajan: a cero, la acuarela enseña los escalones de su máscara a ¼ (lámina L-4 del Lab, fila «descartado»). Es el único cambio visible, y es pequeño (filos).
- **Riso · umbral de sólido** (`shadersPrint.ts`, `FS_SCREEN`): `clamp(uSolidLv,.93,.985)` en lugar de `max(uSolidLv,.93)`. Diorame no tiene ese deslizador (`solidLv` = .8): la salida es idéntica.
- **NO portado · poros de la pared de Stencil** (`FS_SPRAY`, 3×3 muestras de `pores1` por píxel): en Cine, escena de ejemplo, «Retrato en muro», A/B alternado en la misma sesión (v3.28.1 en `:3001`, el árbol con el port en `:3000`, 6 rondas de 6 s, 1920×1080 a DPR 1,5, simulación 1744×980, RTX 5070 Ti, ANGLE / D3D11), la GPU del motor pasa de 0,60 a **0,98 ms por frame (+63 %)**, mínimo y mediana; fps 60,0 en los dos (el `rAF` va a 60 y sobra frame) y CPU 0,1 ms en los dos. Supera el 10 % admitido para el render en vivo: se queda como estaba y se anota en `docs/ux-debt.md` («Los poros de la pared de Stencil…») y en `ESPERADO` de `portsync.mjs`.
- **No aplica · grano frente a ppp** (`simK`, `boxDown`, `scanWide`, `FS_SCANW`): Diorame no exporta por ppp y simular a 300 ppp en vivo no es viable. `FS_SCANW` queda solo en el Lab.
- **Verificado** [escritorio, Chrome headless con perfil desechable]: `portsync.mjs` (19 pasadas idénticas, 7 distintas y anotadas, 1 solo del Lab) y `gputraps.mjs` en verde; `FS_SCREEN` igual al del Lab sentencia a sentencia salvo `gpx()`. Identidad con motor NUEVO por render, 3 por caso, la misma fuente sembrada en v3.28.1 (`:3001`) y en este árbol (`:3000`): Riso por defecto y «Fanzine», Fotocopia por defecto, «Flyer punk», acuarela, Trama y Grano, y rotulador y acuarela con Descuido al 10 % — UNA huella por caso y la misma en las dos versiones; control positivo: rotulador con Descuido 0 % y 5 % y acuarela con 0 % salen distintos (`offset` 0,1 → 0; 0,205 → 0,155). `__markerEdgeCheck()` (mide con Descuido 0): `pass: true`, 6 de 6 «ok», en las dos versiones. Typecheck, 1040 tests (uno nuevo: la curva de «Descuido») y build en verde.
- **Sin medir [POR CONFIRMAR]:** iPad, Metal y Safari. `__g1Check()` no se ha pasado (B/N sin color a mano: `offset` no interviene).
- **Files**: `superRiso/{xeroxParams.ts,shadersPrint.ts}`, `tests/superRisoXerox.test.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`.
- REFERENCE.md §10 sync: updated (`xeroxParams.ts`, `shadersPrint.ts`; §14: tabla del Lab y estado del port).

### 3.28.1 · perf(super-riso): Fotocopia aparece antes la primera vez — un programa de color por medio y compilación por técnica (port del Lab v23.41)

Port 1:1 de `lab\tools\studio` v23.41 (publicado el 6 dic 2026 con `regress-px` exacto: 434 de 434 salidas). Ningún píxel cambia; cambia cuánto se espera la primera vez que una técnica se usa en un navegador (o tras un deploy que cambia shaders).

- **Un programa de color por medio** (`shadersXeroxColor.ts`): el texto de `FS_XCOLOR` pasa a la plantilla `XCOLOR` (sin el uniform `uMed`) y hay dos programas, `FS_XCOLOR_M` (rotulador) y `FS_XCOLOR_W` (acuarela), con `uMed` como constante. El compilador descarta la rama del otro medio. No hay tercero «para Grano»: Grano vive en `FS_XGEN`.
- **Compilar por técnica y por medio** (`engine.ts`, `xeroxEngine.ts`, `preparing.ts`, `exportEngine.ts`, `applySuperRiso.ts`): nada se compila al crear el motor; cada programa, la primera vez que se pide. `ready(tech, hand, ...modes)`: Riso pide sus diez a la vez; Fotocopia y Stencil solo `prep` / `blur` / `scan` de esos diez; Fotocopia sin color no compila `FS_XID`, `FS_XEDGE` ni el color. El calentador (`shaderCache.ts`, sin cambios de código) recibe solo esas fuentes. Cambiar de medio puede ser una espera propia la primera vez («Calentando la fotocopiadora…»).
- **No portado, a propósito:** la precompilación en reposo del Lab. En la app, los programas lanzados por adelantado no llegaban a la caché de disco (§14, trampa 11).
- **Medido** [RTX 5070 Ti, ANGLE / D3D11, Chrome headless, servidores de desarrollo de v3.28.0 y de este árbol alternados, perfil nuevo, una pasada por caso; `tools/load-timing/srexport.mjs --noexport`]: primera aparición de Fotocopia con rotulador (estilo por defecto) 9,9 → **5,6 s**; B/N «Flyer punk» 9,7 → **0,29 s** y «Acuarela sobre copia» 10,2 → **0,83 s** (estilo ya elegido en una sesión previa, caché de shaders en disco desactivada); Riso 0,41 → 0,40 s; Stencil 1,00 → 0,94 s. Segunda sesión del mismo perfil, sin cambio: Fotocopia 0,15 → 0,18 s, Riso 0,14 → 0,13 s, Stencil 0,40 → 0,39 s. Hueco máximo entre frames mientras compila: 17–33 ms (antes 17–67 ms). Los huecos > 100 ms que quedan son los de antes, en el primer frame con el efecto: Riso 433 ms (antes 439), Stencil 250–283 ms (antes 267–333).
- **Verificado:** `portsync.mjs` (20 pasadas idénticas, 6 distintas y anotadas) y `gputraps.mjs` en verde. Identidad con motor NUEVO por render (D3D11 deriva entre renders de un mismo motor), 3 por caso, la misma fuente sembrada en v3.28.0 y en este árbol: 16 casos — Riso ×2, Stencil ×2, Fotocopia B/N en Línea, Trama, Grano y Copia de copia, rotulador y acuarela en los tres modos, rotulador con Descuido 100 — con UNA huella por caso y la misma en las dos versiones. Lab v23.41 ↔ Diorame con las mismas entradas (`__portLab`): los números de siempre (rotulador 0,004 / 0,005 / 0,02 / 0,181, acuarela 0,013, trama 0,008–0,055, Stencil 0,012), iguales contra v23.40. `__g1Check()` `pass` (9,1–9,6 %; v3.28.0 en la misma tanda: 9,1–9,5 %) y `__markerEdgeCheck()` `pass`, 6 casos «ok». Typecheck, 1039 tests y build en verde.
- **FALSO DIAGNÓSTICO a evitar:** `__superRisoHash('before'|'after')` tal cual (un motor de exportación para toda la sesión) da huellas distintas entre v3.28.0 y este árbol en 11 de 18 casos. No es el port: v3.28.0 contra sí misma, en tres cargas de página, da 2–3 huellas en 10 de 18 casos, y en los 18 hay al menos una huella común con el árbol nuevo. Para identidad, motor nuevo por render y ≥ 3 pasadas por versión.
- **Queda:** el rotulador sigue en ~5,6 s la primera vez (acortarlo exige reescribirlo: Lab primero, cambia la imagen); iPad / Metal / Safari sin medir [POR CONFIRMAR]; una pasada por caso.
- **Files**: `superRiso/{shadersXeroxColor.ts,shadersXerox.ts,xeroxEngine.ts,engine.ts,preparing.ts,exportEngine.ts,applySuperRiso.ts,shaderCache.ts}`, `tools/load-timing/{README.md,srexport.mjs}`, `tools/port-lab/README.md`, `docs/ux-debt.md`, `docs/informes/2026-12-07-xcolor.md` (nuevo), `REFERENCE.md`, `version.ts`, `package.json`.
- REFERENCE.md §10 sync: updated (cambiados `engine.ts`, `shadersXeroxColor.ts`, `xeroxEngine.ts`, `preparing.ts`, `shaderCache.ts`, `exportEngine.ts`; §14 trampa 11 y tabla del Lab).


### 3.28.0 · feat(super-riso): Fotocopia gana el modo «Grano», el deslizador «Escaneado» y el estilo «Foto fotocopiada» (port del Lab v23.40)

Port 1:1 de `lab\tools\studio` v23.40, cuyo aspecto aprobó Moisés en el Lab (láminas de `lab\renders\fotocopia-grano\`). Nada recalibrado.

- **Modo «Grano»** (`xerox.mode: 'grain'`): los grises salen de la densidad del grano de tóner en vez de un umbral o una trama de puntos. `FS_XGEN` gana `uTone` / `uBody` / `uFine` y la rama `if(uTone>0.){…}`, solo en la 1.ª generación (las demás copian esa copia, como siempre); `XLUM` deja el tono continuo (`soft` 1). Valores del Lab: `XTONE` 4,5 · `XTSOFT` 1 · `XBODY` 0,5.
- **Trama más fina solo en Grano:** «Tamaño de trama» baja hasta 0,015 mm con el remapeo del Lab (`xGrainG` / `xFineG`: por debajo del 30 % el grano va de 0,015 a 0,035 mm y entra el grano fino `uFine`; del 30 % arriba, la curva de siempre hasta 0,14 mm). Línea y Trama, la curva de siempre.
- **Selector «Línea · Trama · Grano» / «Line · Screen · Grain»:** «Foto» pasa a «Trama» solo como etiqueta (la clave `photo` y el estilo «Modo foto» no cambian).
- **«Escaneado» / «Scan»** en los tres modos (`xerox.scan`, 30 % por defecto = la copia de siempre), en «Ajustes de impresión» tras Suciedad: a la derecha el escáner se desenfoca hasta 0,20 mm de hoja y su ruido sube hasta 0,75; a la izquierda solo baja el ruido hasta 0 (`xScanBlur` / `xScanNoise`, solo JS). Aplicar un estilo lo devuelve al 30 %.
- **Estilo de fábrica «Foto fotocopiada» / «Photocopied photo»** (9 estilos): Grano, Oscuridad 60, 1 generación, Suciedad 40, Tamaño de trama 37, sin color, papel de copia.
- **`.dior`:** `sanitizeXerox` acepta `mode: 'grain'` y `scan` (ausente → 0,3). Un archivo con el modo nuevo abierto en una versión anterior cae a Línea / «Fanzine a rotulador» sin romperse (comprobado con el `sanitizeXerox` de v3.27.10: `mode` → `'line'`, `style` → `'zine'`, `scan` descartado).
- **Decisión conservadora (anotada):** en el Lab el ruido del escáner al 30 % es un 0,3 fijo; en Diorame sale de Resolución (`resolutionParams`, 0,35–0,6) desde v3.19.2. La curva del Lab se ancla en ESE valor: 0 al 0 %, el de Resolución al 30 % (ni un píxel cambia), 0,75 al 100 %. El desenfoque sí es el del Lab (0,06 → 0,20 mm).
- **Verificado** [RTX 5070 Ti, Chrome, servidor de desarrollo]: `portsync.mjs` en verde (`FS_XGEN` vuelve a ser IGUAL: 18 pasadas idénticas, 6 distintas y anotadas, las de Riso de siempre) y `gputraps.mjs` en verde. Línea y Trama con los valores por defecto no cambian: `__xgenSame()` (`tools/port-lab/compare.js`) renderiza Flyer punk, Fanzine, Acuarela, Modo foto y Copia de copia con el texto nuevo y con el anterior de `FS_XGEN` (motor nuevo por render, 3 por texto): huellas idénticas en los cinco; con una constante cambiada a propósito, las detecta. Lab v23.40 ↔ Diorame con las mismas entradas (`__portLab({ lab: 'v23.40', set: 'grain' })`, 960 × 720): Grano (estilo, trama 0 / 15 / 100 %, 3 generaciones) y «Escaneado» 0 / 65 / 100 % en |Δ| medio 0,006–0,008 (residuo del instrumento 0,001–0,010), Trama 0,025–0,031 (lo de siempre en Trama), ≤ 0,002 % de píxeles > 16; contra el Lab v23.39 los casos de Grano dan 14–43 (el instrumento ve el cambio). En el navegador integrado: escena de ejemplo → Cine → Super Riso → Fotocopia → «Foto fotocopiada» → PNG 1366 × 1024 con el grano. **Coste:** Cine a 60 fps con Grano (GPU del motor p50 1,3 ms, simulación 1864 × 1396); A/B contra el motor, 10 rondas alternadas: Línea 1,75 ms · Grano 1,83 ms · Trama 1,88 ms de mediana por render — sin caída. **Sin probar en iPad.**
- **Tests:** `tests/superRisoXerox.test.ts` (nuevo, 7: saneado, estilo, parámetros de Línea / Trama intactos, valores de Grano, curva de «Escaneado»).
- **Files**: `superRiso/{shadersXerox.ts,xeroxEngine.ts,xeroxParams.ts}`, `constants/superRisoXerox.ts`, `types/strataTypes.ts`, `fx/SuperRisoBlock.tsx`, `i18n/dictionaries/{en,es}.ts`, `tests/superRisoXerox.test.ts` (nuevo), `tools/port-lab/{compare.js,README.md}`, `docs/super-riso.md`, `REFERENCE.md`, `version.ts`, `package.json`.
- REFERENCE.md §10 sync: updated (añadido `tests/superRisoXerox.test.ts`; cambiados `xeroxParams.ts`, `superRisoXerox.ts`, `fx/SuperRisoBlock.tsx`, `tools/port-lab/`).

### 3.27.10 · fix(ipad): abrir un reciente sin handle es un gesto directo — fecha + icono de Archivos, selector múltiple, sin toast

En iPad (y donde no hay `showOpenFilePicker`) un reciente no se puede reabrir solo. Antes la tarjeta sustituía la fecha por «Elegir de nuevo» y, al pulsarla, un toast avisaba y abría un selector de un solo archivo: dos pasos de confusión por cada dibujo.

- **Tarjeta** (Welcome y galería): la fecha relativa de siempre más un icono pequeño de Archivos (`Ico` `open`); `aria-label` «Abrir «{name}» desde Archivos». Solo donde el selector de Archivos es el camino (`opensFromFiles`: sin handle y sin `showOpenFilePicker`); en Chromium de escritorio la tarjeta no lleva marca.
- **Cabecera** (fila del Welcome y pestaña Recientes de la galería), solo con tarjetas así: «En iPad se abren desde Archivos» / «On iPad they open from Files».
- **Pulsar:** abre el selector directamente, sin toast (`gallery.toast.pickAgain*` y `modal.welcome.recent.pickAgain` retiradas). El selector admite varios archivos: se abre el que se llama como la tarjeta (si ninguno, el primero) y todos los elegidos que parecen dibujos (`.dior` / `.json`) quedan en memoria para la sesión (`rememberOpenedFiles`, la lista de «Abiertos»; un nombre repetido sustituye al anterior). Pulsar después la tarjeta de un reciente que ya está en memoria lo abre sin selector. La coincidencia es por nombre **y tamaño**: un dibujo guardado de nuevo con el mismo nombre (otro tamaño) se vuelve a pedir en vez de abrir la copia vieja. Decisión mía, no de la spec.
- **Siempre por el cargador único** (`useSaveLoad.handleLoadProject`): «Cambios sin guardar», espera de tintas, nombre del archivo. Un elegido que no es un proyecto da el toast de siempre («Este archivo no es un proyecto de Diorame») y el dibujo actual queda intacto.
- **PC intacto:** con handle, o en Chromium de escritorio (donde un reciente sin handle sigue usando su diálogo de un archivo, que enlaza el handle para «Guardar»), el camino es el de antes.
- **Probado** en el navegador integrado (servidor de desarrollo, sin `showOpenFilePicker`: es el camino iPad real; recientes sembrados en IndexedDB): tarjetas con fecha + icono y cabecera en el Welcome y en la galería; pulsar → el selector múltiple se pide (`accept` `.dior,.json,application/json`, `multiple`), 0 toasts; elegir Bravo + Alfa + una nota → abre Alfa, el Welcome se cierra, «Abiertos» = Alfa, Bravo (la nota no); Bravo desde la galería → abre sin selector; Charlie (no elegido) → vuelve a pedir el selector; un archivo corrupto como elegido → toast de error y el dibujo actual intacto. 0 errores de consola. **Sin probar en iPad real** [POR CONFIRMAR]: que Safari entrega los archivos elegidos como `File` legibles después de haber cerrado el selector, y que el selector múltiple de Archivos permite elegir varios `.dior` sin filtro de tipo.
- **Files**: `gallery/{recentPick,useRecentPicker}.ts` (nuevos), `gallery/{useGalleryActions.ts,GalleryPanel.tsx,GalleryCard.tsx}`, `modals/WelcomeRecents.tsx`, `hooks/useGalleryOpen.ts`, `i18n/dictionaries/{es,en}.ts`, `tests/recentPick.test.ts` (nuevo), `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated.**

### 3.27.9 · fix(draw): «Pintar dentro» y «Pintar detrás» se desactivan también en una capa borrada entera

Los dos botones se deshabilitaban solo si la capa no tenía formas «que no fueran goma»: dibujar y borrarlo todo con la goma los dejaba activos, sin tinta dentro ni detrás de la que pintar. Criterio nuevo, «la capa tiene tinta visible» (`utils/layerInk.ts`, `layerHasInk`): sin gomas en la capa, la respuesta es gratis (sus formas SON la tinta); con gomas, un escaneo de alfa de la capa pintada a resolución reducida (`layerHasVisibleInk` en `canvas/transformUtils.ts`: ≤ 1024 px de lado, alfa ≥ 12 de 255 cuenta como tinta, así que un trazo de 1 px sobre 4000 px sigue contando y la franja tenue que deja una goma no; mismas operaciones de composición que `getLayerBoundingBox`, que comparte con él el pintado de cada forma —`paintBoundsShape`, a escala 1 idéntico al anterior— y los grupos aislados vía `paintShapeRun`). Se cachea por capa (mismas formas, mismo resultado) y solo se pregunta cuando cambian las formas de la capa o la capa activa, desde `hooks/useLayerInk.ts` (lo usa `DrawingToolbar`, y solo con Blob o Pincel: Move, Texto y Goma no tienen esos botones, así que arrastrar con Move no reescanea). Si un modo estaba activo y la capa se queda sin tinta, el efecto del hook despacha `CLEAR_DRAW_MODES` (`state/tool.ts`: devuelve el MISMO estado si no hay modo activo, sin paso de undo, sin `isDirty`: los modos no se guardan). No se elimina ninguna forma. Deshacer el borrado devuelve los botones; rehacerlo los quita. No toca el núcleo de `StrataCanvas.tsx` ni los handlers.

Comprobado en el navegador integrado (servidor de desarrollo, pulsaciones sintéticas sobre el lienzo): capa con tinta → activos; Pintar dentro activado + goma sobre todo → desactivados y modo normal, formas intactas; deshacer → activos; rehacer → desactivados; media goma → activos; goma que deja una franja de ~2 px → activos; goma total → desactivados. Coste: con ~500 formas y varias gomas en la capa, soltar un trazo (con el escaneo incluido) o volver a Blob tarda 5–11 ms hasta quedar libre el hilo, sin ninguna tarea larga (> 50 ms). `tools/text-check` (secciones 1, 3 y 4, que usan `getLayerBoundingBox`): todo OK, autocomprobación cazada. `tests/layerInk.test.ts` (nuevo, +11) con un escáner de sustitución por cajas (Node no tiene canvas); `reducer.smoke.test.ts`: 96 acciones.

### 3.27.8 · fix(export): el vídeo (MP4) espera a Super Riso y se cancela si falla

El MP4 graba el lienzo en vivo y no pasaba por la espera de exportación: lanzado mientras una técnica compilaba, los primeros segundos salían sin el efecto. Ahora usa la misma espera que PNG, secuencia PNG y GIF (`superRiso/exportWait.ts`: modal «Preparando Super Riso…» con «Cancelar»; sin Super Riso o con el motor listo, arranca en el acto como antes). Mientras graba, `watchSuperRisoRecording` vigila: si Super Riso falla (o había fallado sin que la interfaz lo recogiera aún), la grabación se detiene, no se escribe archivo y el aviso «Super Riso se ha desactivado» dice que la exportación se ha cancelado. Comprobado en el navegador integrado (servidor de desarrollo, escena de ejemplo, Cine + Super Riso + Fotocopia, descarga capturada): MP4 de 6 s entregado con su toast; con un fallo forzado a los 2 s de grabación (`reportSuperRisoFailure` de la instancia de la app), ningún archivo, el aviso con «La exportación se ha cancelado…» y el modal cerrado. La pestaña estaba en segundo plano (`rAF` a 1 fps): el contenido del vídeo no se juzgó.

- **Files**: `superRiso/exportWait.ts`, `canvas/exportHandlers.ts`, `StrataCanvas.tsx` (efecto de exportación: zona normal), `docs/ux-debt.md`.
- **Tests**: `tests/superRisoExportWait.test.ts` (+2).
- REFERENCE.md §10 sync: updated (cambiados `exportWait.ts`, `exportHandlers.ts`, `superRisoExportWait.test.ts`).

### 3.27.7 · perf(super-riso): la primera Fotocopia vuelve a ~9,5 s sin perder los frames ni la caché

El paso de `engine.ts` pendiente desde v3.27.5 (GO de Moisés). Con `KHR_parallel_shader_compile` y el calentador, `compile()` anota el programa y `ready()` lo emite cuando el calentador (`shaderCache.ts`) ha terminado con sus fuentes: el enlace de la página sale de la memoria del proceso de GPU y `FS_XCOLOR` se compila una vez, no dos a la vez. `warmShaderCache()` responde cuando TODAS las fuentes pedidas han terminado, también las que otro motor envió antes: el motor de exportación espera al mismo calentador. Sin worker o sin la extensión, y en un primer uso que llega antes, se emite en el acto (primer uso bloqueante, como antes). Medido (`tools/load-timing/srexport.mjs`, RTX 5070 Ti, headless, servidor de desarrollo, una pasada por caso): Fotocopia, perfil nuevo — efecto a los **9,5 s** (v3.27.6: 12,8–14,9 s), hueco máximo entre frames **50 ms**, 562 frames; 2.ª sesión del mismo perfil **0,22 s**. Controles: Riso al encender 0,37 s, Stencil 0,91 s; exportar PNG 1,5 s después de elegir Fotocopia (`--cold --at=1500`): archivo a los 8,6 s del clic, 488 frames, tarea más larga 239 ms. Shaders sin tocar (`portsync.mjs` y `gputraps.mjs` del Lab en verde). iPad / Metal sin medir.

- **Files**: `superRiso/{engine.ts,shaderCache.ts}`, `tools/load-timing/README.md`, `docs/ux-debt.md`.
- REFERENCE.md §10 sync: updated (cambiados `engine.ts`, `shaderCache.ts`; §14 trampa 11).

### 3.27.6 · fix(super-riso): Riso deja de depender del motor gráfico y `renderDior` acepta `seed` (port del Lab v23.36: L-8 + L-7)

Port 1:1 de `lab\tools\studio\shaders.studio.js` v23.36. En Direct3D (Windows), dentro de un bucle con `break` / `continue` una derivada vale cero y `texture()` lee el nivel 0; OpenGL y Metal las calculan: el mismo shader daba dos impresiones (en otros motores, trama y tinta más blandas). Ahora `exS` lee con `textureLod(…, 0.)`, `amDots` usa `aa = .01` y los bucles de SEP / SCREEN / SPREAD / COMPOSE van con `if(i<uN){…}`: el código dice para todos lo que Windows ya hacía. Medido (RTX 5070 Ti, Chrome headless): en Direct3D, antes ↔ después **28/28 casos idénticos byte a byte** con motor nuevo por render; por la ruta real de exportación en D3D11on12, ≤ 0,0045 % de canales y máx. 3/255; Direct3D ↔ ANGLE OpenGL con la misma imagen pasa de 14–72 % de canales distintos a 0,05–0,30 % (salvo `fx-lofi` sin pérdida, 22 %, sin explicar). `renderDior(project, {width, view, seed?})`: con `seed`, la textura de tinta sale de un generador sembrado y el mismo `.dior` se dibuja igual cada vez; sin `seed`, como antes (el Lab v23.36 ya pasa `seed: 1`: su resultado no cambia). La caché de shaders de v3.27.5 se regenera con el texto nuevo (Riso 334 ms con perfil nuevo, 153 / 134 ms después). **Sin probar en Mac / iPad reales.** Hallazgo aparte y anterior a esta versión: el motor persistente de exportación cambia su propia salida al repetir renders en Direct3D 11 nativo con NVIDIA (hasta 8,6 % de canales; no pasa en OpenGL, WARP, D3D11on12 ni Vulkan); por esa ruta 18 de 43 casos de Riso superan la regla de identidad del Lab con el código de antes y con el de después. Detalle, lo que NO es la causa y cómo comparar versiones: §14, «Port of Lab v23.36» y trampa 2; `docs/ux-debt.md`.

- **Files**: `superRiso/{shadersCommon.ts,shadersSeparation.ts,shadersPrint.ts,shadersFast.ts}`, `canvas/diorRender.ts`, `docs/ux-debt.md`.

**Dos ajustes antes de publicar.** (1) Un fallo del motor apaga Super Riso **para la sesión**, no en el proyecto (`superRiso/failure.ts`: `isSuperRisoSessionOff` / `setSuperRisoSessionOff` / `switchOffSuperRisoForSession`; hook `useSuperRisoSessionOff`): no marca «cambios sin guardar», no suena, y guardar conserva Super Riso activado en el `.dior`; panel, lienzo, exportaciones y la espera de tintas lo ven apagado, y «Reactivar» o encenderlo desde el panel lo quita con motor nuevo. Comprobado en el navegador (servidor de desarrollo, `?srdebug=1`, pérdida real de contexto con `WEBGL_lose_context`, guardado capturado): estado limpio antes y después del fallo, `.dior` guardado tras el fallo con `superRiso: true`, Reactivar por toast y por panel, PNG de alta calidad 2048×1536 con Super Riso; `tests/superRisoFailure.test.ts` (+4). (2) El modal «Preparando Super Riso…» de la exportación ya no dice «Solo la primera vez en este navegador» (lo dice la espera de tintas del lienzo, que sale a la vez).

### 3.27.5 · perf(super-riso): la pantalla sigue viva mientras una técnica compila en frío

El calentador de la caché de shaders (`superRiso/shaderCache.ts`) ya no espera cada enlace bloqueando: enlaza antes de activar `KHR_parallel_shader_compile`, pregunta sin esperar y pide `LINK_STATUS` al completarse. Medido (`tools/load-timing/srexport.mjs --noexport`, RTX 5070 Ti, ≥ 3 pasadas, headless y con ventana): hueco entre frames mientras Fotocopia compila por primera vez 9,1–13,3 s → **33–83 ms**; 2.ª y 3.ª sesión igual de rápidas (0,18–0,25 s); el efecto llega la primera vez a los 12,8–14,9 s (antes 9,5–13,8 s). Alternativas descartadas, el paso siguiente (`engine.ts`) y lo que decide Moisés: `docs/ux-debt.md`; tabla: `tools/load-timing/README.md`; mecanismo: §14 trampa 11. Sin tocar shaders, el motor ni `StrataCanvas`.

- **Files**: `superRiso/shaderCache.ts`, `tools/load-timing/{srexport.mjs,README.md}` (`--noexport`, `--idle`), `docs/ux-debt.md`.

### 3.27.4 · perf(open) + fix(super-riso): abrir un .dior no bloquea el hilo; un fallo de Super Riso se dice; exportar espera a Super Riso sin congelar

Sesión autónoma del 6 dic 2026 (`docs/informes/2026-12-06-hilo-libre.md`).

- **A · Abrir un `.dior` grande:** leer, analizar y validar el archivo pasa a un worker (`workers/diorLoad.worker.ts`, núcleo puro `utils/diorLoadCore.ts`, cargador único `utils/diorLoader.ts`); el proyecto cruza a la página en trozos de ~8 000 puntos, uno por petición. Espera de lienzo «Abriendo el dibujo…» si tarda más de 1 s (el Welcome se aparta desde ese segundo). Abrir otro a medias cancela el anterior. Un archivo ilegible ya tiene toast. La miniatura de «Recientes» de un archivo sin miniatura propia (el bloqueo grande medido: 441 ms) se pinta en un momento sin dibujo (recientes en pantalla, pestaña oculta o 5 s sin entrada). Medido con el `.dior` de 21 MB (1 715 trazos, 399 188 puntos): tarea más larga 410–441 ms → ninguna > 50 ms; 529–610 ms bloqueados → 0. Números: `tools/load-timing/README.md`.
- **B · Fallos de Super Riso:** un programa que no compila o no enlaza, un contexto WebGL perdido que no vuelve en 4 s, las texturas o el código del motor que no llegan → Super Riso se apaga para la sesión (v3.27.4 con `TOGGLE_FX`; desde v3.27.6 con el interruptor de sesión de `failure.ts`, que no ensucia el dibujo ni suena) y sale el toast «Super Riso se ha desactivado» con el motivo y «Reactivar» (motor nuevo desde cero). En un fotograma de exportación (PNG alta calidad, GIF, secuencia PNG) el archivo no se escribe y el toast lo dice. Un contexto que vuelve a tiempo sigue en silencio. Piezas: `superRiso/failure.ts` (store), `superRiso/health.ts` (escucha del contexto, fuera de `applySuperRiso.ts`: 395 → 385 líneas), `fx/SuperRisoHealth.tsx` (toast). El motor lanza `SuperRisoShaderError` en el primer uso del programa (`engine.ts`).
- **C · Exportar mientras Super Riso compila:** causa medida antes de tocar (`tools/load-timing/srexport.mjs`): el motor de exportación usaba sus programas en el acto y, si aún compilaban, ese primer uso esperaba con la página congelada — una sola tarea de **8,2–11,3 s** exportando 1,5 s después de elegir Fotocopia en frío (el modal no llegaba ni a pintarse). Ahora PNG, secuencia PNG y GIF preguntan sin esperar (`superRiso/exportWait.ts`, cada 100 ms) y arrancan solos cuando el motor está listo: tarea más larga **0,31–0,40 s** (lo que cuesta la captura). Mientras, el modal de exportación dice «Preparando Super Riso…» con «Cancelar». Una exportación que no lleva Super Riso, o con el motor listo, corre igual que antes (dentro de la misma llamada). Hallazgo aparte, sin tocar: durante esa compilación en frío la pantalla no recibe frames (~9 s) aunque el hilo esté libre — lo retiene el calentador de la caché de shaders (§14, trampa 11; `docs/ux-debt.md`).
- **Tests:** `tests/diorLoad.test.ts` (nuevo, 10), `tests/superRisoFailure.test.ts` (nuevo, 7: el motor real sobre un WebGL2 de pega cuyos programas no enlazan), `tests/superRisoExportWait.test.ts` (nuevo, 8).
- **Files**: A — `utils/{diorLoadCore,diorLoader,readableShapes,galleryRecents}.ts`, `workers/diorLoad.worker.ts`, `hooks/useSaveLoad.ts`, `state/loadProject.ts`, `App.tsx`, `modals/{GalleryPanel,WelcomeRecents}.tsx`, `tools/load-timing/dioropen.mjs`. B — `canvas/superRiso/{failure,health,applySuperRiso,engine,exportEngine,flag,preparing}.ts`, `fx/SuperRisoHealth.tsx`, `ControlsV2.tsx`, `canvas/exportHandlers.ts`, `StrataCanvas.tsx` (efecto de exportación, zona normal). C — `canvas/superRiso/{exportWait,exportEngine,applySuperRiso}.ts`, `modals/ExportProgressV2.tsx`, `StrataCanvas.tsx` (efecto de exportación), `tools/load-timing/srexport.mjs`. Comunes — `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `docs/ux-debt.md`, `CLAUDE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated.**

### 3.27.3 · feat(shortcuts): Ctrl/Cmd+Shift+Z rehace; fix(welcome): Recientes muestra menos tarjetas en vez de encogerlas

- **Rehacer:** `Ctrl/Cmd+Shift+Z` rehace; `Ctrl/Cmd+Y` se mantiene; `Ctrl/Cmd+Z` deshace. La decisión vive en `historyShortcut` (`utils/keyboardShortcuts.ts`), que usa `useKeyboardShortcuts`: `e.key` en minúsculas (con Shift llega «Z»; nunca `e.code`, para AZERTY / QWERTZ) y Shift leído aparte, así que el deshacer no captura Ctrl+Shift+Z. En un campo de texto sigue mandando el navegador (`shouldIgnoreGlobalKey`, sin cambios). Se confirmó antes que Ctrl+Shift+Z no estaba asignado a nada. Textos: tooltip de rehacer (`DocumentPill`) y la lista de atajos del Welcome («Ctrl+Shift+Z / Ctrl+Y»).
- **Welcome · Recientes:** la fila mide su ancho y muestra solo las tarjetas que caben a ≥ 110 px (1–6) en vez de encogerlas: con el modal de 580 px salen 4 de ~127 px, en 768 px vertical y en escritorio.
- **Tests:** `tests/historyShortcut.test.ts` (nuevo, 6 tests).
- **Files**: `utils/keyboardShortcuts.ts`, `hooks/useKeyboardShortcuts.ts`, `topbar/DocumentPill.tsx`, `modals/WelcomeRecents.tsx`, `tests/historyShortcut.test.ts` (nuevo), `REFERENCE.md`, `docs/ux-debt.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated.**

### 3.27.2 · feat(welcome): fila «Recientes» en la bienvenida

- **Qué:** el Welcome muestra hasta 6 recientes con miniatura (`modals/WelcomeRecents.tsx`, nuevo), con los mismos datos (`galleryRecents`) y la misma caché de miniaturas que la pestaña Recientes de la galería. Sin recientes la fila no aparece.
- **Abrir:** una tarjeta usa `useGalleryActions.openItem` y el cargador único (`useSaveLoad.handleLoadProject`): misma validación, mismo «Cambios sin guardar», mismos toasts; al cargar cierra el Welcome conmutado (no borra el autoguardado). Un reciente sin handle (iPad) lo indica («Elegir de nuevo») y al pulsarlo abre el selector de Archivos. «Ver todos» abre la galería (que arranca en Recientes si hay).
- **Files**: `modals/WelcomeRecents.tsx` (nuevo), `modals/WelcomeModalV2.tsx`, `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated.**

### 3.27.1 · fix(pwa): el doble clic en un .dior reutiliza la ventana abierta

- **Problema:** en la PWA instalada (Windows, Chrome / Edge) cada doble clic en un `.dior` abría otra ventana. El manifest tenía `file_handlers` y no tenía `launch_handler`.
- **Arreglo:** `launch_handler: { client_mode: ["focus-existing", "auto"] }` (no `navigate-existing`: recarga y pierde el estado). El consumidor de `launchQueue` se registra una vez (`utils/launchConsumer.ts`, nuevo) y gana el último lanzamiento, también sobre un archivo que aún se esté leyendo.
- **Varios archivos en un lanzamiento:** antes se abría el primero y los demás se perdían; ahora la galería los enseña en «Abiertos» sin abrir ninguno. En Chromium de escritorio esa pestaña no existía (ahí está «Carpeta»): aparece como tercera tras un lanzamiento así. Sus tarjetas guardan el handle y releen el archivo al abrirse.
- **Sin diálogos apilados:** con «Cambios sin guardar» abierto, el archivo nuevo sustituye al anterior; con «Guardar antes» en marcha, es el que se abre al terminar de guardar.
- **Efecto lateral de `focus-existing`:** abrir Diorame desde su icono también enfoca la ventana abierta.
- Comprobado: typecheck, `npm test` (971, con `launchConsumer.test.ts` nuevo) y build. En el navegador integrado (servidor de desarrollo, lanzamientos simulados sobre `launchHub`): varios archivos, uno sobre el Welcome, dos seguidos con cambios sin guardar, un tercero durante «Guardar antes», varios sobre el diálogo y abrir una tarjeta. [POR CONFIRMAR] con la PWA instalada y doble clic real.
- REFERENCE.md §10 sync: updated (añadidos `utils/launchConsumer.ts` y su test; cambiados `projectFile.ts`, `useGalleryOpen.ts`, `useOpenPrompt.ts`).

### 3.27.0 · feat(gallery): «Abrir» abre una galería de .dior en un panel (publicada el 30 nov 2026 tras el OK visual de Moisés en localhost)

- **Qué cambia:** el botón Abrir y **Ctrl/Cmd+O** (atajo nuevo; antes no había) abren un panel encima del lienzo con «Recientes» (24, IndexedDB, todas las plataformas) y «Carpeta» (Chromium de escritorio: `showDirectoryPicker`, con permiso recordado y «Volver a abrir “X”») o «Abiertos» (iPad y navegadores sin selector de carpetas). El selector de siempre es «Abrir archivo…» dentro del panel. Soltar un archivo y el doble clic de la PWA siguen abriendo directo. El Welcome no cambia.
- **Tarjetas:** miniatura sobre papel, nombre, «fecha relativa · tamaño», subcarpeta, insignia «Abierto»; clic = abrir; menú ⋯ (Renombrar, Mover a descartados / Quitar de recientes); selección múltiple con barra flotante. Renombrar nunca sobrescribe; descartar nunca borra (mueve a `_descartados`).
- **Sin bloqueos:** las miniaturas salen de un worker (la embebida del `.dior`), con caché en IndexedDB y lectura perezosa; los `.dior` sin miniatura se renderizan con el motor interno, de uno en uno, en tiempo ocioso. Medido en escritorio (dev, en frío): 40 tarjetas de 5,7 MB, primera pantalla 0,64 s, las 40 en 1,15 s, 0 tareas largas.
- **Recientes** se alimentan en el cargador único y en el guardado (`useSaveLoad`): todas las vías de abrir cuentan.
- **Distinto de la spec:** la miniatura embebida mide 256 px (el guardado no cambia), así que no se reescala a 400: solo se reduce una mayor; los `.dior` sin miniatura sí salen a 400 px. El orden es un `<select>` nativo y el menú ⋯ es propio de la tarjeta: `DiSelectorPopover` queda por debajo del `z-index` del modal y su Esc cerraría también el panel. «Abierto» sin handle se decide por `projectId`. En Recientes la barra de selección dice «Quitar de recientes».
- **Antes de publicar, tras el OK visual de Moisés (sin cambio visual):** (1) soltar un `.dior` o abrirlo por `launchQueue` con la galería abierta la cierra y abre ese archivo, como desde una tarjeta (antes la guarda de soltar lo bloqueaba si no había Welcome); (2) poda de la caché de miniaturas al abrir el panel, en tiempo ocioso: fuera lo no usado en 90 días y, por encima de 2000, lo menos usado; cada entrada guarda su último uso; nunca toca los recientes; (3) precarga 1200 px por debajo, worker a 3 en vuelo y prioridad a lo que está en pantalla. Medido en frío con 40 archivos de 5,7 MB: 0 tareas largas (hueco máximo 10 ms), así que se queda en 3. Tests nuevos `thumbCachePrune` y `galleryExternalOpen` (959 en 22 archivos). Probado en el navegador integrado: soltar con la galería abierta y con el Welcome oculto debajo, la poda sobre IndexedDB con fechas falsas, el orden de salida al worker con la lista a media altura.
- **Nombre del proyecto = nombre del archivo** (segunda ronda de Moisés, 30 nov 2026): renombrar un archivo y abrirlo mostraba el nombre de dentro. Ahora, al abrir desde un archivo, manda su nombre (sin extensión ni fecha de descarga) y el siguiente «Guardar» lo escribe dentro; vale también para lo renombrado en el Explorador. Autoguardado y escena de ejemplo, sin cambio. `tests/diorName.test.ts` nuevo (947 tests en 20 archivos).
- **Ronda de Moisés en localhost (30 nov 2026), corregido en la misma candidata:** (1) tras una recarga limpia, cargar desde la galería dejaba el Welcome abierto encima del dibujo («Volver al dibujo»): Ctrl+O la apilaba sobre el Welcome. Ahora el Welcome se oculta mientras la galería está abierta y se cierra al cargar desde ella (sin borrar el autoguardado). (2) Ctrl+O con el foco en un campo de texto (el nombre del proyecto) abría el diálogo del navegador: el atajo va ahora antes de la guarda de foco. (3) «Cargar archivo» del Welcome abre la galería. (4) Nuevo: «Renombrar» también en Recientes, para los archivos dentro de la carpeta elegida; renombrar o descartar actualiza los recientes de ese archivo. No reproducido: «el icono de la carpetita abre el explorador» — aquí abre la galería y ningún diálogo nativo (interceptado). Probado: lo anterior en el navegador integrado; renombrar desde Recientes con handles reales del OPFS (nombre ocupado → rechazado sin tocar nada; nombre libre → archivo renombrado, reciente actualizado y reabrible; reciente fuera de la carpeta → no se ofrece).
- **Sin probar aquí:** el selector de carpetas del sistema (Carpeta con permiso real, renombrar, descartar, «Volver a abrir»), el permiso de un reciente tras recargar, iPad. Probado en el navegador integrado: Ctrl/Cmd+O y el botón, Esc, claro y oscuro, Recientes (soltar archivos), Carpeta en solo lectura (el mismo grid con 39–40 archivos, subcarpetas, `_descartados` ignorado, roto, legado sin miniatura), buscador, orden, selección, «Quitar de recientes», abrir una tarjeta → «Cambios sin guardar» → carga → reciente con «Abierto».
- Comprobado: typecheck, `npm test` (937; `gallery.card.meta` añadida a `SAME_IN_BOTH` del test de paridad: solo parámetros) y build (worker en su propio chunk, 1,5 KB; guardias del build en verde).
- REFERENCE.md §10 sync: updated (añadidos `gallery/*` ×7, `utils/galleryRecents.ts`, `galleryFolder.ts`, `galleryThumbs.ts`, `diorThumbCore.ts`, `dataUrl.ts`, `hooks/useGalleryOpen.ts`, `workers/diorThumb.worker.ts`; cambiados `DocumentPill`, `useKeyboardShortcuts`, `DiModal`, `useSaveLoad`).

### 3.26.117 · feat(quickshape): un toque con un dedo justo al soltar = forma perfecta (publicada el 30 nov 2026 tras el OK de Moisés en el iPad)

- **El gesto:** al soltar una forma enganchada que no salió perfecta, un toque con **un dedo** en el lienzo durante **1,5 s** (`QUICKSHAPE_TAP_PERFECT_MS`) la convierte en perfecta: cuadrado, círculo, línea en pasos de 15°. Un paso más de deshacer (perfecta → libre → a mano). Una vez por forma; otro trazo entre medias lo anula. Ese toque era un microtrazo de dedo que la app ya descartaba: no choca con deshacer de dos dedos, rehacer de tres ni el pellizco.
- **Por qué después y no durante (lo que NO funciona):** la petición era «un dedo apoyado mientras el Pencil sigue en la pantalla», como en Procreate. Medido en el iPad con un registro de eventos en pantalla: **mientras el Pencil toca la pantalla, WebKit no entrega ningún toque de dedo a la web** (ni `pointerdown` táctil ni `touchstart`), en Safari y en Chrome. El primer intento (dedo durante el trazo) pasaba todas las pruebas de escritorio y no recibía nada en el iPad; se retiró antes de publicarlo. Vivió en la rama local `backup/quickshape-finger-during-stroke`, borrada el 30 nov 2026: su punta era `2689bd4` (sobre `f9ca180`, sus tests; base `289bb3f`). No estaba en el remoto ni en tags: recuperable solo en este ordenador y solo hasta que Git recoja los commits huérfanos.
- **Núcleo:** no se toca el RAF, `buildRenderContext` ni la sincronía refs↔render. Cambia `handlePointerUp`: guarda la forma perfecta al soltar y el descarte del microtrazo de dedo despacha `PERFECT_QUICKSHAPE`. El orden y el momento de los handlers no cambian.
- Textos: «Formas al mantener» dice «Mayús, o un toque con un dedo justo al soltar»; «Forma perfecta», que en tablet basta con ese toque y que el interruptor la deja fija.
- Comprobado: `npm test` (937), typecheck y build; 17 escenarios nuevos (commit de test aparte, congelados con v3.26.116: cambian los 9 que deben y los 8 «nada» salen idénticos) y un ancla legible que falla con la referencia vieja; Moisés lo probó en el iPad real («funciona bien»). **Límite aceptado:** a diferencia de Procreate, la forma perfecta no se ve mientras se ajusta giro y tamaño; se elige libre y se hace perfecta al soltar.
- REFERENCE.md §10 sync: updated (cambiados `quickShapeGesture.ts`, `pointerMoveUpHandlers.ts`, `state/shapes.ts`, `constants/quickShape.ts`, `handlerScenarios.ts`).

### 3.26.116 · feat(fx): Super Riso Lab v23.32 en Cine y espera de lienzo (publicada el 30 nov 2026 tras el OK visual de Moisés en local)

- **Sin congelar al compilar** (Lab v23.31): mientras una técnica compila por primera vez, Cine se pinta sin Super Riso y lo tapa la **espera de lienzo** (abajo); nada consulta al proceso de GPU antes de una valla de la tanda, y un worker compila los mismos programas para que lleguen a la caché de disco (esperar a `COMPLETION_STATUS_KHR` los dejaba fuera: cada sesión compilaba en frío). Activar Super Riso 0,79–1,06 s bloqueado → 0 tareas largas; pasar a Fotocopia 6,8–8,2 s congelado → sin bloqueo de compilación. Las exportaciones: un solo motor de exportación para la sesión, precalentado en segundo plano cuando la vista ya está lista y recortado entre exportaciones; siempre con efecto (una exportación que empieza antes de que termine su compilación la espera). Exportar 15 s después de ver el efecto: 353 ms (antes, ~15 s la primera vez en un navegador nuevo) (§14 trampa 11).
- **Fotocopia, shaders del Lab v23.32** (byte a byte): rotulador con huecos por pasada en escala con el Descuido («Muy fuerte»), sin la máscara difusa (la acuarela, idéntica); trama del modo Foto con ángulo (su control, más abajo en esta entrada); sin motas de velo con el velo a 0. `FS_XCOLOR` pasa a `shadersXeroxColor.ts`.
- **Gamas del Lab:** rotuladores 16 (flúor 6 · fibra 6 · pastel 4), acuarelas 14, sprays 27 en cinco familias; el reparto automático y las cajas iniciales salen de la gama del modo. Lo guardado no cambia: `xerox.gv` / `stencil.sg` (un `.dior` o autoguardado anterior se queda con la lista vieja hasta aplicar un estilo; los colores elegidos a mano son hex y no se tocan).
- **Trama de Foto 5–80 lpi, logarítmica** (antes 80 → 15); el panel muestra «N lpi» en Foto. El estilo «Modo foto» pasa a 40 lpi (el del Lab; Tamaño de trama .6 → .25, que da también su grano). Escenas anteriores (`gv` 0): la curva de siempre.
- **Suciedad a 0 % = cristal limpio**, continua entre 0 y 10 % (Lab v23.29–v23.30). **Ángulo de la trama** del modo Foto (Lab v23.20): segmentos 0 · 15 · 45 · 75 · 90 · 135° bajo «Trama», solo en Foto (`xerox.photoAng`; lo guardado sin él, 45°).
- **Espera de lienzo** (nuevo elemento del sistema de diseño): `DiInkLoader` (la hoja de desregistro del Lab, `#dioLoad`, réplica exacta con tokens `T.loader`), `CanvasWaitHost` (velo del color del escenario bajo los paneles), `useCanvasWait` / `utils/canvasWait.ts`. Primer uso: la compilación de Super Riso, con textos de imprenta por técnica («Preparando las tintas…», «Calentando la fotocopiadora…», «Cortando las plantillas…»; pista a los 6 s «Solo la primera vez en este navegador.»). Sustituye al toast de la primera candidata, que con la caché caliente parpadeaba 0,2–0,4 s. Regla de comunicación en §3 «UX Approach» y en CLAUDE.md. **Sin estado de fallo cableado:** hoy el motor lanza el error de compilación en el primer uso y `applySuperRiso` solo apaga Super Riso para la sesión; mostrarlo necesitaría publicar ese `disable` en `preparing.ts` (o un store hermano) y, para «Reintentar», reponer `disabled` y recrear el motor (`hooks.recreateEngine` ya existe).
- **Exportar › Super Riso ↗** abre el Lab con `?lang=` de Diorame. **Tooltips:** «Forma perfecta» con Blob sin líneas; el de Formas al mantener de Blob en dos líneas (985 → 422 / 452 px a 1000 px de ventana; `whitespace-pre-line` en `EnhancedTooltip`).
- Comprobado: `npm test`, typecheck y build; láminas Lab ↔ Diorame generadas con `tools/port-lab/` (con el ángulo) y capturas de la espera (claro / oscuro, ES / EN, reducir movimiento, junto al `#dioLoad` del Lab; en el repo queda esa comparación, `docs/media/espera-vs-lab-{light,dark}.png`, y el resto de salidas está en la historia de git, commit `e07f5c6` y anteriores); `__superRisoHash`, `__g1Check`, matriz de escritorio; `__markerEdgeCheck` **recalibrada** (gama vieja y bordes con Descuido 0: v3.26.115 y la candidata, mismas seis filas; v3.26.82 sigue fallando 6/6; §14). iPad sin medir.
- REFERENCE.md §10 sync: updated (añadidos `shadersXeroxColor.ts`, `preparing.ts`, `shaderCache.ts`, `fx/SuperRisoPreparing.tsx`, `viewport/CanvasWaitHost.tsx`, `design-system/DiInkLoader.tsx`, `utils/canvasWait.ts`, `hooks/useCanvasWait.ts`, `hooks/useReducedMotion.ts`, `tools/port-lab/`; cambiados `exportEngine.ts`, `engine.ts`).

### 3.26.115 · fix(i18n): limpieza de textos tras el control de paridad

- **«Formas al mantener», un tooltip por herramienta:** Brush, «línea, rectángulo o elipse»; Blob (`bottombar.draw.mod.quickShapeBlob`), «rectángulo o elipse (con Blob basta con tres lados del rectángulo)». La barra mide lo mismo con las dos.
- **`<html lang>`** sigue al idioma de la app, también al cambiarlo sin recargar (`LanguageProvider`). `index.html` sigue saliendo con `lang="en"` y su descripción, y la del manifest, se quedan en inglés a propósito.
- **Español:** «fotogramas» en los siete textos que decían «frames»; «Cámara en mano · baja / media / alta»; «Profundidad (paralaje)»; «vista previa en 3D» (texto de compartir en móvil); papel de Fotocopia «Blanco de copia» (antes «Copia blanco»); «Reimpresión» apagada dice «apagada», con clave propia (`fx.superRiso.reprint.off`) porque `common.off` también acompaña a «FX».
- **14 claves sin uso** fuera de los dos diccionarios, y control nuevo en `i18nParity.test.ts`: ninguna clave huérfana (sobre los diccionarios de v3.26.114 falla con las 14). Límite: dentro de una familia de claves construidas (`t(`a.b.${x}`)`) no distingue cuál sobra.
- Verificado: `npm test` (917), tsc, build; en la app real, los dos tooltips, el ancho de la barra y `<html lang>`. Matriz de escritorio con el panel oculto y `rAF` sobre temporizador: 27/32, idéntica a la de v3.26.114 (fallan en las dos las cinco comprobaciones de Mover); las de trazo, en verde. **Sin verificar:** el ojo de Moisés y el iPad.

### 3.26.114 · fix(i18n): paridad ES / EN y control automático en `npm test`

- **Repaso desde v3.26.105:** las claves añadidas (QuickShape, privacidad, tour) existían en los dos idiomas; QuickShape no tiene avisos propios. Corregido: «Forma perfecta» decía «líneas a 15°» y son múltiplos de 15° (ES «en pasos de 15°», EN «in 15° steps»); su tooltip ES decía «Mayús» mientras el resto de la app mostraba «Shift+…» y «Space».
- **Texto que no pasaba por i18n** (en inglés también con la app en español): los avisos «Layer is hidden» y de pérdida / recuperación del contexto del lienzo; el mensaje interno de la excepción como descripción de «Error al cargar el proyecto» y «Error al cargar el ejemplo» (ahora el texto genérico, y la excepción va a la consola); los nombres de tecla de los tooltips, del menú Guardar y de la lista de atajos (`localizeShortcut`: «Mayús», «Espacio»; en Mac, ⇧ como antes). Además: la duración del timelapse usaba el idioma del navegador para el decimal, y el aviso de CINEMA en ES decía «Storytelling» cuando el preset se llama «Narrativa».
- **Control:** `tests/i18nParity.test.ts` + `tests/helpers/i18nScan.ts` (§10 «Tests»). Corre en cada `npm test` y en el CI. Sobre el código de v3.26.113 fallaba con 10 hallazgos reales. `@babel/parser` 7.29.7 pasa a dependencia de desarrollo explícita (ya estaba instalado; TypeScript 7 no trae API de análisis en JS).
- **Referencia de handlers:** sin regenerar. El arnés (`tools/handlers-golden/runtime.ts`) responde a `t` con el diccionario inglés real, así que el aviso de capa oculta se traza con las mismas palabras; los 177 escenarios salen idénticos.
- `StrataCanvas.tsx`: `t` en `handlerEnv` y un `tRef` para los dos avisos del efecto del bucle de render, sin tocar sus dependencias ni el bucle.

### 3.26.113 · feat(draw): QuickShape — rectángulo de tres lados con Blob (publicada el 29 nov 2026 tras el OK de Moisés en local)

- Blob rellena cerrando el final con el inicio, así que una **«U»** (tres lados, en cualquier orientación) dejada quieta es un rectángulo: el cuarto lado es ese cierre. Brush, sin cambios. Los trazos de Blob con los extremos juntos o pasados del inicio, tampoco: mismo resultado que antes.
- Solo cuando la cuerda es lo único que cierra el trazo: **rectángulo** si es un cuarto lado creíble (paralela al lado opuesto ±10°, longitud ±20 %, perpendicular a los contiguos ±15°; además de las comprobaciones de siempre) y **elipse** solo si la cuerda es ≤ 25 % del contorno cerrado (trazo remuestreado + cuerda; medido sobre las muestras crudas, el temblor alargaba el trazo y bajaba el porcentaje). Knobs en `constants/quickShape.ts`.
- Medido con trazos sintéticos: «U» limpias y a mano en 0 / 20 / 45 / 90 / 180 / 270° → rectángulo (una de 300×60 con temblor de ±3 falla 2 de cada 40 en alguna orientación). En una «U» de 150×200, el segundo brazo ±5–10 % → rectángulo; 25 % corto o 20 % largo o más → no. Como el paralelismo se mide en ángulo, el margen depende de la proporción: en una ancha (200×100) aún entra con un 20 %. En una «U» alta y estrecha (60×250) los ±10° exigen acabar casi a nivel: con un 5 % de brazo de más o de menos solo entra 7 de 40. Brazos abocinados 6° o más en una «U» de 150×200 → no (la longitud). «L», «V», «J», «S», escalón, herradura de fondo redondo y rectángulo pausado a mitad del tercer lado → no.
- **Frontera de la «C»:** con 120° de abertura o más no se reconoce nunca, círculo u óvalo. Un **círculo** con 90° de abertura queda justo bajo el 25 % (cuerda del 23 %) y a mano entra aproximadamente la mitad de las veces; desde 95° no entra y hasta 85° entra siempre. Con el knob a 0,20 la frontera bajaría a: 85° o más no entra, 75° o menos entra. **Decisión de Moisés (29 nov 2026): se publica con el 25 %.** En **óvalos** manda además dónde cae el hueco: en el extremo del eje largo la cuerda es corta y algunos con 90–95° de abertura pasan como elipse; bajar el knob solo los reduce en parte.
- Ajuste al mantener, Mayús, «Forma perfecta», Esc y los dos pasos de deshacer, sin cambios de código. Núcleo, handlers y `strokeGenerators.ts`, sin tocar.
- Verificado: `npm test` (886), tsc, build; 17 de los tests nuevos fallan con el reconocedor de v3.26.112; caracterización de handlers con 10 escenarios nuevos congelados con el árbol completo de v3.26.112 en un commit de test aparte (cambian 6; los 4 restantes y los 167 previos, idénticos); matriz de escritorio 32/32 con `rAF` vivo, idéntica a la del reconocedor de v3.26.112 salvo el punto de encuadre del doble clic en CINEMA, que también cambia entre dos pasadas del mismo código (cámara animada); lámina `tools/quickshape` 87/87; en la app real con eventos sintéticos: «U» con Blob → rectángulo y dos pasos, «C» con Blob y «U» con Ink a mano. **Sin verificar:** el ojo de Moisés y el iPad.

### 3.26.112 · fix(draw): QuickShape sin imán durante el ajuste (publicada el 29 nov 2026 tras el OK de Moisés en local)

- Con la forma enganchada, ángulo y tamaño son libres: fuera el imán suave de líneas (0/45/90° ±4°) y de rectángulos y elipses (0/90° ±7°) en `adjustQuickShape`. Los ángulos exactos solo se piden: Mayús o «Forma perfecta». El enderezado **del snap** no cambia, y como el ajuste se mide desde el puntero del snap, el primer movimiento parte del ángulo enderezado sin salto. Sin cambios en umbrales, pausa, Mayús, Esc, interruptores ni núcleo.
- Consecuencia: tras el snap, cualquier movimiento del puntero, aunque sea mínimo, saca la forma del ángulo exacto. [POR CONFIRMAR en iPad: temblor del Pencil al levantar.]
- Tests: los dos del imán, sustituidos por tres «sin imán» desde un snap real (fallan con el código de v3.26.111). Referencia de handlers: de 167 escenarios cambia solo `quickshape/ink/line/held/end-follows` (final 45,000° → 45,290°, misma longitud). Lámina `tools/quickshape`: sus dos casos de imán piden ahora 5° y 43°.

### 3.26.111 · feat(draw): QuickShape F2 — Mayús y «Forma perfecta», Esc para cancelar, teclado bloqueado durante el trazo (publicada el 29 nov 2026 tras el OK de Moisés en local)

- Con la forma enganchada, **Mayús** la hace perfecta: rectángulo → cuadrado, elipse → círculo (lado / radio = media de los dos, mismo centro y giro), línea → múltiplo de 15° (mismo origen y longitud); también durante el ajuste, y al soltar Mayús vuelve la forma libre tal como está. Sin pulsar nada en tablet: interruptor **«Forma perfecta»** junto a «Formas al mantener» (`TOGGLE_QUICKSHAPE_PERFECT`, `localStorage`, desactivado por defecto, atenuado si «Formas al mantener» está apagado; fuera del `.dior`, del historial y de `isDirty`). La perfecta se calcula encima de la ajustada y nunca se guarda: no acumula.
- **Esc** con la forma enganchada devuelve el trazo a mano exactamente como iba en el snap, y sigue como trazo a mano; ese trazo ya no vuelve a engancharse. Esc sin forma: lo de siempre (cancelar el arrastre del gizmo).
- **Teclado durante el trazo** (`isDrawing`): ningún atajo actúa ni se encola (`canvas/strokeKeyHandler.ts`, en el documento, antes de los atajos de `window`). Medido antes, en la app: B a mitad de trazo lo confirmaba como Blob, M lo perdía, E tras el snap lo confirmaba como goma, Ctrl+Z deshacía el trazo anterior y el trazo en curso borraba su rehacer.
- Núcleo (GO de Moisés): Mayús y Esc reescriben `currentPointsRef` desde un evento de teclado, mismo patrón que el temporizador de F1. RAF, `buildRenderContext`, `RenderContext`, `strokeGenerators.ts` y el `touchstart` nativo, sin tocar.
- Barra: la zona de modificadores pasa de 190 a 222 px (7 botones en Blob); la píldora tiene la misma anchura con todas las herramientas, así que nada se mueve al cambiar de herramienta (respecto a v3.26.110 la píldora entera es 32 px más ancha). Icono nuevo `quick-shape-perfect` (cuadrado + círculo), provisional.
- Verificado: `npm test` (831), tsc, build; caracterización de handlers con 15 escenarios nuevos congelados con el árbol completo de v3.26.110 en un commit de test aparte (cambian 12; los 152 previos idénticos); matriz de escritorio 32/32 con `rAF` vivo (comprobaciones de trazo idénticas a v3.26.110); lámina `tools/quickshape` 87/87 (las 13 celdas perfectas fallan si se anula `perfectQuickShape`); en la app real con eventos sintéticos: B / M / E / Ctrl+Z ignorados a mitad de trazo, Ctrl+Z tras el trazo deshace, Mayús quieta → 160×160, Mayús pulsada y suelta → libre, Esc → un solo paso a mano sin re-snap, interruptor → cuadrado, círculo y línea a 15,000°. **Sin verificar:** el ojo de Moisés y el iPad.

### 3.26.110 · feat(draw): QuickShape — «Formas al mantener», con ajuste mientras se mantiene (publicada el 29 nov 2026 tras el OK de Moisés en local)

- Brush (Ink, Uniform, Tapered) y Blob: deja quieto el final del trazo (500 ms en 6 px) y se convierte en línea, rectángulo o elipse; si nada encaja, queda a mano. Enderezado (líneas 0/45/90° ±4°, rectángulos y elipses 0/90° ±7°), cuadrado / círculo por tolerancia (6 % / 8 %). Mientras se mantiene: la línea fija su inicio y el final sigue al puntero; las cerradas giran y escalan sobre su centro fijo; imán suave a los mismos ángulos; sin salto (todo se mide desde el puntero del snap). Al soltar, `ADD_QUICKSHAPE`: un deshacer devuelve el trazo a mano, el segundo lo quita. Simetría sin código nuevo. Goma excluida; Blob solo formas cerradas. Interruptor en la barra de modificadores (Brush y Blob), activado por defecto, en `localStorage`, fuera del `.dior`, del historial y de `isDirty`. Decisiones de Moisés en `docs/quickshape-investigacion.md` §7; knobs en `constants/quickShape.ts`.
- Núcleo (GO de Moisés): un temporizador escribe `currentPointsRef` fuera de un evento de puntero, y tras el snap `handlePointerMove` edita la forma en vez de añadir muestras. RAF, `buildRenderContext`, `RenderContext`, `strokeGenerators.ts` y el `touchstart` nativo, sin tocar.
- Geometría: espina densificada a 0,95 × `segLen` de Ink (sin almohada); costura de Ink / Uniform en mitad de un lado y de Tapered donde empezó la mano (lazo caligráfico decidido); un segmento de solape para todos, porque una espina de Tapered cuyos extremos coinciden se pinta como un toque (`isTaperedDot`, `renderPathShape.ts`) — medido con la lámina: el primer lazo Tapered salía como un punto. Blob con suavizado: Chaikin como hoy (`commitStroke.ts` sin cambios: Chaikin solo corre con el suavizado activo); con orgánico: el mismo temblor de la mano, misma función e intensidad, reproducido desde la fase del snap.
- Verificado: `npm test` (806), tsc, build; caracterización de handlers con 13 escenarios `quickshape/*` congelados con v3.26.109 en un commit de test aparte (el runtime dispara temporizadores con el reloj del escenario): cambian 9, los 139 previos idénticos; `pixcheck` / `pixcheck2` 14/14 a 0 px y mismo SHA; lámina `tools/quickshape` 69/69; `svgcheck` 69/71 celdas (Ink sin poro por devanado nonzero); en la app real con eventos sintéticos: snap, dos pasos de deshacer, giro de 30,00° sobre el centro, línea enderezada, sin snap a 499 ms, dos dedos y cancelación abandonan, interruptor persistente. **Sin verificar:** la matriz de escritorio de handlers (panel del navegador oculto: `rAF` parado), el ojo de Moisés y el iPad.
- Abierto: en SVG, los rectángulos Tapered finos (8) con lados alineados a los ejes difieren de Canvas en 20–58 px según un desplazamiento de ¼ px (registro de raster en bordes rectos finos, no la costura); a mano, 2–3 px. Sin causa confirmada.


### 3.26.109 · feat(dior-render): `paletteOf`, los colores exactos de un .dior para el Lab

- Nueva exportación opcional de `dior-render.js`: `paletteOf(proyecto, {view}?) → Promise<[{hex, area, role, layers, gradient?}]>`, los colores distintos de las formas visibles con el área que se ve de cada uno en el encuadre, ordenados por área, con el papel marcado `role: 'paper'`. Buffer de identificadores pintado por los painters reales (goma, dentro/detrás y grupos como en pantalla), sin textura: determinista. Reglas (degradados, paletas, transparencias, negro de línea, papel) en §8. `parseDior`, `frameOf` y `renderDior` sin cambios (misma huella); el Lab la detecta con `typeof paletteOf === 'function'`. La guardia del build pasa a cuatro exportaciones. Sin cambio visual en la app (pixcheck y pixcheck2: 14 casos a 0 px).

### 3.26.108 · feat(privacy): fuera Google Analytics, entra GoatCounter

- GA4 retirado por completo (`gtag` fuera de `index.html`). `src/analytics` envía a GoatCounter (cuenta `diorame`, `count.v5.js` con SRI, solo en `diorame.dumaker.com`); eventos `app_*` sin parámetros (`docs/analytics.md`). `?internal=1` activa también `skipgc` y no carga el contador. Descartados `mobile_gate_shown`, `share_clicked`, `onboarding_step`, `ui_error`.
- Aviso de privacidad ES/EN en el Welcome y en la pantalla móvil (`modals/PrivacyNotice.tsx`). Tour por la interfaz alojado en la app (`public/tour/video/tour-{es,en}.mp4`, 720p30 H.264 ~9,8 MB, subtítulos `.vtt`, `<video controls>` con la portada local; crédito musical CC BY 4.0 bajo el vídeo), fuera el iframe de YouTube; NetworkOnly como los vídeos del Welcome (sin conexión no se ve). El enlace «Tour por la interfaz» del Welcome abre ese modal y el Welcome se oculta mientras (nunca apilados: Escape cerraría los dos y cerrar el Welcome descarta el autoguardado).

### 3.26.107 · feat(fx): Fotocopia en vivo a ×1,5 mínimo en escritorio

- En escritorio la vista en vivo de Fotocopia se simula a `max(1,5, DPR)`; tabletas, móviles y equipos con ≤ 4 GB, sin cambios; exportaciones, sin cambios (DPR 2 fijo, huellas idénticas a v3.26.106). G1 a DPR 1: 13,8–14,1 % → 6,3–6,5 % (pasa; 1,5 y 2 también). Coste a DPR 1 (1366×1024, escritorio): GPU del motor 2,14 → 4,42 ms, 100 → 224 MB. `g1toner.js` hace una pasada de calentamiento. Detalle: §14, «Desktop live view at least ×1.5».

### 3.26.106 · feat(fx): exportaciones de Fotocopia deterministas (DPR 2 fijo) y guardia G1 en la app

- Las exportaciones que re-renderizan (PNG de Plana, DRAW y Formato, GIF, secuencia PNG) simulan Fotocopia a lienzo × 2 sea cual sea la pantalla (mismos topes que la vista; 2048 en tabletas): misma huella a DPR 1, 1,5 y 2. La vista sigue al DPR real; HQ ×2 no cambia; el PNG «Vista» de CINEMA sigue siendo la captura del lienzo vivo. Guardia `g1toner.js` (`__g1Check`): G1 del Lab sobre el lienzo visible; v3.26.104 falla (14,0 %), la actual pasa a DPR 1,5 (6,5 %) y 2 (5,4 %) y **falla a DPR 1** (14,1 %, la vista de una pantalla DPR 1 va a px de lienzo: pendiente). Detalle: §14, «Deterministic Fotocopia exports and the G1 guard».

### 3.26.105 · feat(fx): Fotocopia a resolución de pantalla — grano más fino con «Tamaño de trama» al mínimo (publicada el 26 nov 2026 tras el OK de Moisés en local)

- El grano del tóner tenía un suelo de 1 px de simulación, y la simulación iba a px de lienzo (px CSS, estirados ×DPR): al mínimo, la mota medía 1,65 px de pantalla a DPR 1,5 y el tramo 0–0,28 del deslizador no hacía nada (bajar el mínimo daba un render idéntico byte a byte). Fotocopia se simula ahora a lienzo × DPR (tope 4096 px; 2048 en tabletas), como la vista previa del Lab v23.14, y se reduce al lienzo: mota de 1,1 px de pantalla. Ningún shader cambia. G1 14,0–14,7 % → 6,5–9,0 %; `__markerEdgeCheck` 6/6; Riso, Stencil y HQ ×2 idénticos; GPU del motor 2,1 → 4,4 ms y 100 → 224 MB en escritorio; **iPad sin medir**. Detalle: §14, «Fotocopia at screen resolution».

### 3.26.104 · feat(fx): Fotocopia — Lab v23.17 + v23.18 (publicada el 26 nov 2026 tras el OK visual de Moisés en local)

- Tóner seco con color a mano (`uTDry` ← `tonerDry`; sin color, idéntico), rotulador sin dientes de sierra (`FS_XCOLOR` nuevo, mapa de orientación por color, `uOriRows`) y colores a mano emparejados uno a uno (`xOverBind`; cada fila borra solo su elección). Los siete `FS_X*` idénticos byte a byte al tag `v23.18`; comparado con el motor del Lab con las mismas entradas (`tools/draw-stress/harness/labcompare.js`). Detalle y medidas: §14, «Port of v23.17 + v23.18».

### 3.26.103 · docs: cierre y pausa de Fotocopia v2

- Solo documentación (el único cambio en `src/` es `APP_VERSION`). Nuevo `docs/RETOMAR-fotocopia.md`; estado real y pausa en la propuesta §7; valoración de Moisés en `ux-debt.md`; hallazgos y plan de la fase 4 en `known-issues/marker-edges.md` §8; §14: el Lab v23.17 no está en Diorame; reglas de trabajo en `CLAUDE.md`.

### 3.26.102 · docs: cierre de la sesión de Fotocopia v2 del 25 nov 2026

- Solo documentación: `docs/session-report-2026-11-25-fotocopia-v2.md` (informe de la sesión), lecciones de método en `CLAUDE.md`, deuda abierta en `docs/ux-debt.md` («Fotocopia v2»), `docs/super-riso.md` y §14 al día (escáner de Fotocopia, pasadas, estado). En el Lab: `tools\README.md` al día (repos, guardias, tabla Lab ↔ Diorame hasta v23.16).

### 3.26.101 · fix(fx): Fotocopia en HQ ×2 aplana la textura de tinta como en vivo

- `renderFrame` pasa `renderScale` a Super Riso (un campo en el objeto de entrada del gancho; GO de Moisés). Solo lo lee Fotocopia (`frame.prepare`, `tex`). Con S = 1 nada cambia: 14 huellas idénticas; cambian las tres de Fotocopia en HQ ×2. `CLAUDE.md` y `docs/known-issues/marker-edges.md`: la guardia del rotulador pasa 6/6 sin fallos conocidos desde v3.26.100.

### 3.26.100 · feat(fx): Fotocopia — tóner sin escalones y tonos medios orgánicos (Lab v23.15)

- Port 1:1 de `XLUM`, `XGEN` y `XDIRT` (los siete `FS_X*` idénticos al Lab v23.16), y el desenfoque del escáner de Fotocopia vuelve a los 0,06 mm del Lab (era la suavidad de Resolución, que engordaba el grano): contornos con cobertura en vez de escalera, grano y moteado de tóner, motas con tamaño mínimo, y la textura de tinta de las capas aplanada antes del umbral (`tex` / `uTexPx`, `frame.prepare`). Riso y Stencil idénticos (`__superRisoHash`); `__markerEdgeCheck` pasa. Cambia el aspecto de TODOS los estilos de Fotocopia, también al exportar.
- Pendiente: GO para pasar `renderScale` a Super Riso (HQ ×2), guardias G1–G4 en Diorame, iPad. `docs/fotocopia-v2-proposal.md` §7.

### 3.26.99 · docs: Fotocopia v2 — fase 3 (tóner) hecha en el Lab (v23.15)

- Solo documentación: `docs/fotocopia-v2-proposal.md` §7 (tóner sin escalones, motas con tamaño mínimo, tonos medios sin damero: la causa era la textura de tinta de Diorame amplificada por el umbral; qué se descartó y dos lecciones de método) y fila v23.15 de la tabla del Lab en §14. **Sin portar:** los shaders de Fotocopia de la app siguen en Lab v23.9 (fase 3p pendiente).

### 3.26.98 · docs: Fotocopia v2 — decisiones de Moisés y fases 0.5, 1 y 2 hechas en el Lab (v23.14)

- Solo documentación: `docs/fotocopia-v2-proposal.md` registra las nueve decisiones y el estado de las fases (fuente canónica del Lab versionada en un repo privado; cuatro guardias implantadas en `lab\tools\measure\guards\`; Lab v23.14 con el zoom que reencuadra la última impresión y la vista a resolución de pantalla, exportación idéntica). §14: fila v23.14 de la tabla del Lab y dónde está versionado cada trozo del Lab. Ningún cambio en la app.

### 3.26.97 · docs: Fotocopia v2, fase 0 — investigación y propuesta

- Solo documentación: `docs/fotocopia-v2-proposal.md` (tóner dentado, zoom del Lab, rotulador y compilación de `FS_XCOLOR` como un único proyecto; ninguno es regresión; guardias que fallan hoy; decisiones pendientes de Moisés) y su evidencia en `docs/media/fotocopia-v2/`. Ningún shader ni lógica tocados.

> Super Riso series (3.17.68 → 3.18.0): it was built behind a URL flag, `?superriso=1`, while it was measured on desktop and iPad, and the entries below describe it as it was at each step. The flag was removed in 3.18.0 and the final state is in §14. The `srpipe` / `srhold` / `srbitmap` / … knobs mentioned below survive only behind `?srdebug=1`.

### 3.26.96 · docs: «‹ Diorame» del Lab v23.13 y dónde se prueba en el navegador

- Solo documentación: §8 (puente), tabla de versiones del Lab y pendiente de iPad en §14; en `CLAUDE.md` («Verificación»), las pruebas de navegador van siempre en perfil desechable o en el servidor local.

### 3.26.95 · perf(superriso): arranque del motor como el Lab v23.11 — compilar en paralelo, comprobar al usar

- `engine.ts`: `compile()` solo lanza compilación y enlace; el estado y los uniforms se leen en el primer uso del programa (`Program.u`, getter), y los errores se lanzan ahí (los recoge el `try` de siempre de `applySuperRiso` / `exportEngine`). Mismo GLSL, sin tocar el gancho ni `applySuperRiso.ts`. §14, trampa 11.
- Medido en frío (`tools/load-timing/srstart.mjs --cold`, perfil nuevo por ejecución, 4 rondas alternadas, RTX 5070 Ti): activar Super Riso en CINEMA 1,04 → **0,72 s** de bloqueo; pasar a Fotocopia 6,2 → 5,9 s (un solo programa, `FS_XCOLOR`, son ~5,7 s). En caliente igual (0,06–0,16 s).
- Probado y DESCARTADO: lanzar al crear el motor también los programas de Fotocopia y Stencil (lo que hace el Lab) dejaba Fotocopia en 0,1 s si se espera, pero la sesión SIGUIENTE volvía a compilar `FS_XCOLOR` (4,1–4,3 s, 3/3): no llegaba a la caché de shaders de Chrome.
- Verificación: `__superRisoHash` 16/18 idénticos y estables en 19 pasadas; los 2 de Riso HQ×2 **no son deterministas tampoco con el código anterior** (mismos valores alternando; deuda previa, `docs/ux-debt.md`). `__markerEdgeCheck` idéntico antes/después (pass, 1 fallo conocido). Pendiente: ojo de Moisés y el iPad.

### 3.26.88 – 3.26.94 · Carga, aviso de versión y apertura del Lab (sesión del 25 nov 2026)

Síntomas del 24 nov (18 deploys): el modal de bienvenida tardaba en mostrar su imagen/vídeo, el aviso de versión nueva tardaba (o no salía), y «Exportar › Super Riso» fallaba a veces con «No se pudo abrir Super Riso». Medido con `tools/load-timing/` (Chrome real, perfiles desechables, servidor tipo GitHub Pages); informe: `docs/session-report-2026-11-25.md`.
- **3.26.88 · fix(superriso):** Diorame esperaba 8 s fijos desde el clic. El Lab en frío (shaders fuera de la caché del navegador) tardaba 8,0 s (v23.5) / 8,6 s (v23.8+); hasta el 24 nov sus shaders no cambiaban desde el 8 nov y la caché siempre estaba caliente (0,6 s). Ese día, tres deploys del Lab cambiaron shaders → la primera apertura tras cada uno, 6–6,6 s + ~1,7 s de la cadena de Diorame = en el filo. Ahora: latido `superriso:loading` (Lab v23.11) + 60 s para Labs antiguos + fin inmediato si se cierra la pestaña; toast de carga. Lab v23.11: los 19 programas WebGL se compilan en paralelo y se comprueban en su primer uso → 8,4 s → 1,2 s en frío.
- **3.26.89 · perf(welcome):** póster (primer fotograma, WebP 6–64 KB) en el `<video>` y logo de 99 KB en lugar del PNG maestro de 1,6 MB. Frío a 10 Mbps: logo 6,55 → 1,55 s; imagen en el panel a 1,3 s (antes, nada hasta el vídeo a 1,8 s). Precache 4,30 → 2,82 MB.
- **3.26.90 · fix(pwa):** `registration.update()` al volver al primer plano y cada 30 min. Pestaña abierta durante un deploy: el aviso no salía nunca → 0,34 s al volver.
- **3.26.91 · fix(build):** `dior-render.js` autocontenido (segundo build, Super Riso fuera) y guardias de build (contrato con el Lab y tamaño del precache). Una copia vieja de `dior-render.js` en caché tras un deploy importaba chunks borrados → «No se pudo cargar el motor de Diorame» en el Lab (reproducido). Mismo SHA-256 que 3.26.87.
- **3.26.93 · feat(superriso) + Lab v23.12:** «Abriendo en Super Riso Lab…» hasta que el Lab confirma la escena; el Lab, al llegar desde Diorame, muestra un estado de carga propio (fases reales, sin imagen de ejemplo, «Reintentar» / «Descargar .dior» si falla). 20/20 + 20/20 en producción. **3.26.94 · docs:** informe y capturas (`docs/media/session-2026-11-25/`).
- **Falsos diagnósticos (medidos, NO eran la causa):** regresión entre v3.26.52 y v3.26.87 (carga idéntica: lienzo 1,08 s, vídeo 1,8 s a 10 Mbps); incidencia de GitHub Pages (githubstatus.com sin incidencias de Pages el 24–25 nov; el HTTP 408 fue de un `git push`); «precache enorme que se invalida en cada versión» (el precache era 4,3 MB y una versión re-descarga ~1,5–4,5 MB; los 20 MB de texturas van en caché de ejecución y sobreviven a los deploys); fallo de chunks de la app en pestaña sin SW tras un deploy (no se reprodujo).

### 3.26.87 · docs: Rotulador cerrado como problema conocido

- Decisión de Moisés (24 nov 2026): no más intentos por ahora. Sin cambios en `src/` ni shaders; se mantiene v3.26.86 / Lab v23.9 (mitiga, no elimina las almenas). Documento para retomarlo: `docs/known-issues/marker-edges.md`. Guardia `markeredge.js`: umbrales originales restaurados (escalera 0,2; halo de color lo-fi 4,5); tres casos listados como «FALLO CONOCIDO» (cinema-normal y cinema-png-hq2 en escalera, cinema-lofi en halo de color) y aviso de que la guardia NO ve las almenas. La entrada «Marker edges: the real cause and the fix» de §14 NO es causa definitiva: cubre solo la rejilla ¼ y los halos.

### 3.26.86 · fix(fx): Rotulador — extremo frente a flanco del trazo (Lab v23.9)

- Decisión de Moisés: aplicar el arreglo candidato de `docs/marker-edges-attempt-4.md` §4 para juzgarlo a ojo. En `strokes()` (`FS_XCOLOR`) se distingue por píxel si el contorno cruza el trazo (extremo) o corre a su lado (flanco): el bisel `eM` va acotado y solo en extremos, la elección de extremo usa la pendiente por píxel, y el flanco recorta con la distancia real, sin deshilachar. Port 1:1 del Lab v23.9 (`xerox-v23.8-a-v23.9.diff`).
- **Sin guardia que lo respalde** (ninguna métrica separa aún con holgura; §5 del documento). Comprobado: 7 `FS_X*` idénticos al Lab; `__superRisoHash` 18/18; `pixcheck` / `pixcheck2` 0 px; `flatcheck`, `__cinemaHash` y `dior-render` en verde. `markeredge.js`: límites de escalera 0,2 → 0,26 y halo entre colores en lo-fi 4,5 → 8, anotado en el arnés (esa guardia no ve este defecto). Coste no medido en A/B.

### 3.26.85 · docs: Rotulador, 4.º intento — reproducido en la app real, arreglo no publicado

- Las almenas del Rotulador siguen en v3.26.84 / Lab v23.8. Reproducidas por la UI real y diagnosticadas: **no es una textura ni la máscara a ¼**, es el fin de trazo de `strokes()` (`FS_XCOLOR`) cuando el contorno corre paralelo al trazo (`eM` dividido por una pendiente casi nula y la elección de extremo por su signo). La guardia de v3.26.83 pasó porque comparaba con una referencia supermuestreada en la que el defecto sale igual. Arreglo candidato probado en pantalla y **no aplicado**: no hay todavía una guardia que falle con holgura. Todo en `docs/marker-edges-attempt-4.md` y `docs/media/marker-edges-2/`. La entrada «Marker edges: the real cause and the fix» de §14 describe solo la parte de la máscara a ¼.
- CLAUDE.md «Comportamientos protegidos»: las guardias visuales de Super Riso se miden sobre el canvas visible por la UI.

### 3.26.84 · docs: informe de la sesión desatendida del 24 nov 2026

- `docs/session-report-2026-11-24.md`: las tres tareas (gestos de Plana, `pixcheck2`, Rotulador), criterios y medidas, decisiones, comandos de reversión de app y Lab, y qué mirar a ojo y en iPad.

### 3.26.83 · fix(fx): Rotulador — el borde sale del original, no de la máscara a ¼ (Lab v23.8)

- **Causa real y arreglo:** §14 «Marker edges: the real cause and the fix». La escalera era la rejilla a ¼ del voto de zonas leída como borde; el halo junto al negro, los texels de borde sin identidad; el halo entre colores, el deshilachado del propio trazo. `FS_XEDGE` + desenfoque a resolución completa; la máscara a ¼ solo decide la identidad. Port 1:1 (los 7 cuerpos `FS_X*` idénticos al Lab publicado).
- **Criterios:** `__markerEdgeCheck` 6/6 (antes 0/6); `pixcheck` y `pixcheck2` 7/7 a 0 px; `flatcheck` 7/7; `__cinemaHash` 10/10 a 0 px; `dior-render.js` mismo SHA-256; `__superRisoHash` 18/18 idénticos (Riso, Stencil, Acuarela, Fotocopia sin color; CINEMA, Plana y HQ ×2). Evidencia: `docs/media/marker-edges/`. Informe: `docs/session-report-2026-11-24.md`.
- **Pendiente de ojo e iPad (Moisés):** el aspecto en una escena real y el coste de las tres pasadas nuevas en el iPad (no medido).

### 3.26.82 · chore(tools): `pixcheck2` estable en pasadas repetidas

- **Causa [VERIFICADO]:** los casos de la vista previa del Move hacían `await import()` entre `seedRandom()` y el render; con la app viva animando en CINEMA su RAF consumía el `Math.random` sembrado (global) y la textura salía distinta (38 019–591 244 px). No era el backend GPU/CPU ni estado residual entre pasadas. Arreglo en `tools/draw-stress/harness/pixcheck2.js` (import fuera del bucle, fuentes cargadas antes del primer render) y la misma trampa en `flatcheck.js` · `__diorRenderHash` (render de calentamiento). Sin tocar `src/`.
- Verificado con la app en CINEMA: tres `after` seguidos a 0 px, fallo plantado cazado, `__diorRenderHash` mismo SHA-256 en tres pasadas. `docs/ux-debt.md` (entrada cerrada, con los falsos diagnósticos); regla en CLAUDE.md «Verificación», junto a la de limpieza de temporales.

### 3.26.81 · test(handlers): los dos gestos de Plana que se probaron a mano

- `tests/helpers/handlerScenarios.ts` + `tests/fixtures/handlers.golden.json`: `flat/touch1/pan/second-finger-lands/pinch-takes-over` (un dedo en pan y llega el segundo: el pinch arranca desde el pan que dejó el dedo, sin deshacer, y los `pointermove` del primer dedo ya no mueven nada) y `flat/pen/pan/palm-lands/pan-not-reseeded` (el `pointerdown` de la palma no vuelve a sembrar el pan del Pencil). Generados con `--rev HEAD` (handlers de v3.26.80, sin tocar `src/`); los 137 previos, idénticos (comparación JSON caso a caso). 139 escenarios.
- **Leído en el código, no cubierto por el escenario** (`docs/ux-debt.md`): `handlePointerMove` y `handlePointerUp` no miran el `pointerId` durante un pan; si la palma emite `pointermove` o se levanta antes que el Pencil, movería o terminaría el pan. [POR CONFIRMAR en iPad]

### 3.26.80 · feat(flat): distorsión en Plana — opción A (límite monótono)

- **Decisión de Moisés: opción A.** En Plana la distorsión es la de CINEMA (misma fórmula `f = 1 + k·r²`, mismo `k` del panel y la focal), aplicada sobre la geometría ya proyectada con la fórmula de DRAW (`transformPoint.ts`, `flatDistort`), centrada y normalizada en el marco de Formato o, sin él, en el viewport (`utils/flatView.ts`). **Con barril (k < 0) r² se limita a 1/(3|k|)**, donde `r·(1 + k·r²)` deja de crecer: sin ese límite la fórmula se pliega sobre geometría a escala de DRAW (los vértices lejanos cruzan el centro y entran en el encuadre y en el PNG; en CINEMA la perspectiva lo evita). Dentro de ese radio es exactamente la función de CINEMA (a la focal por defecto, todo el marco hasta una intensidad de 1,6). En el panel de FX deja de estar atenuada.
- Criterios (página recién cargada; `pixcheck`/`pixcheck2` en primera pasada): `flatcheck` 7/7 a 0 px y mismo SHA-256; `pixcheck` y `pixcheck2` 7/7 a 0 px; `alphaleak` y timelapse en verde; 8 hashes de CINEMA y `dior-render.js` idénticos; arnés de gestos 137 idénticos; parpadeo de animación con distorsión 0 px; PNG Formato = marco en pantalla 0 px con 0,6 / −0,5 / 1 / 1,6 (`__flatDistortCheck`, montaje en `docs/flat-view-proposal.md` §13.4). Test de Node: la función con límite no se pliega en todo el rango del panel.

### 3.26.79 · docs: distorsión en Plana — investigada, parada

- `docs/flat-view-proposal.md` §13: cómo se aplica la distorsión en CINEMA y cómo encaja en Plana. Implementada y con todos los criterios formales en verde, pero **no publicada**: la fórmula de CINEMA (`f = 1 + k·r²`) se pliega en Plana con barril moderado-fuerte o con zoom (los vértices lejanos atraviesan el centro y entran en el encuadre y en el PNG). Opciones y capturas (`docs/media/flat-distortion-*.jpg`); recomendada A, un límite monótono. Decide Moisés; el trabajo está en la rama local `wip/flat-distortion`. Además: por qué el PNG Formato no coincide al píxel con la pantalla ni en DRAW puro (textura tras `consumeNoiseRandoms`, GPU/CPU, float32 en posición absoluta, antialiasing que sigue al recorte) y cómo hacer sólida esa comparación.

### 3.26.70 → 3.26.78 · Vista frontal plana «Plana» / «Flat» en CINEMA

Preset nuevo, el primero de CINEMA: la escena de frente, **idéntica al píxel a DRAW** (no ortográfica: DRAW conserva su ~1,5 %/capa), con los FX de CINEMA. Propuesta, decisiones D1–D8 y resultados: `docs/flat-view-proposal.md`.

- **3.26.70 · docs:** la propuesta (opción C ⭐: la geometría por la rama de DRAW de `transformPoint`, la puerta de FX intacta).
- **3.26.71 · C1:** `'flat'` en `CinematicType` y en la lista de `LOAD_PROJECT` (aditivo); tick estático sin cámara en mano (D7); `utils/flatView.ts` (`isFlatView`, `flatViewCamera` = la cámara de DRAW); `tests/flatView.test.ts`.
- **3.26.72 · C2 (test):** 12 escenarios `flat/*` del arnés de handlers, congelados con el código de 3.26.71; los 125 previos idénticos.
- **3.26.73 · C3 (núcleo, GO condicionado):** `renderFrame` toma la cámara de DRAW del estado (nunca `cameraRef`), el zoom/pan de DRAW, el marco de Formato y sin POI; `renderLayerBody` proyecta como DRAW (`projCinematic`) y solo la profundidad de niebla/DoF sigue la regla de CINEMA (D5); «Centrar vista» por la cámara de DRAW. `flatcheck` 7/7 a 0 px con el mismo SHA-256 que DRAW (autocomprobación con `forward` falla 7/7); `pixcheck`/`pixcheck2`, `alphaleak`, timelapse, hashes de CINEMA y `dior-render.js`, idénticos.
- **3.26.74 · C4:** los gestos de DRAW (rueda, Espacio, pinch, pan de dos dedos, toques de deshacer/rehacer) y arrastre simple = pan (D3), solo con condiciones ampliadas o ramas detrás de `flat`; 125 escenarios idénticos, cambian solo los 11 `flat/*` previstos.
- **3.26.75 · C6:** PNG de Plana con los encuadres Vista (re-render ×1 / HQ) y Formato de DRAW, siempre sobre papel (`FlatCaptureSection`); vídeo con el encuadre de pantalla (D6).
- **3.26.76 · C7 (núcleo, GO condicionado):** animación sin parpadeo — en Plana + animación la niebla/DoF toman la profundidad de Z plana (`__flatAnimCheck`: 5 fotogramas idénticos; antes 68–94 mil px).
- **3.26.77 · C5 (UI, expone la feature):** «Plana» primera de la barra (icono `cam-flat` PROVISIONAL), cámara/velocidad/cámara en mano y distorsión atenuadas, la píldora de POI pasa a ser la de encuadre (pista + Formato + Centrar vista), cursor de mano; `useIsCameraBarCompact` 1100 → 1300 px (con 12 presets la barra de una fila ya no cabía a 1180×820 con ningún preset).
- **3.26.78 · C8 (docs):** este resumen, CLAUDE.md, `fx-in-draw.md` (D8: en pausa hasta probar Plana) y la propuesta en estado HECHO con la matriz de iPad por riesgo.

### 3.26.69 · fix(canvas): fuera el relanzamiento nativo del `pointerdown` del Pencil (H12, H13)

- **H12:** el efecto nativo de `StrataCanvas` registraba, además del `touchstart`, un `pointerdown` en captura que relanzaba los eventos `pen` a `handlePointerDown` con `{ ...e }`. El spread de un `PointerEvent` no copia `pointerType` ni `isPrimary` (getters del prototipo), así que el handler salía en sus guardas sin escribir nada: un no-op **desde el commit base** (`f8f0c32`, código previo al repo, sin commit ni entrada que explique su origen). Intención original, según su comentario: el `preventDefault` del `touchstart` bloquearía los `pointer events` del Pencil y había que relanzarlos a mano. Falso en iPad: el trazo del Pencil lo inicia el `onPointerDown` de React. Eliminado (con el import de `CanvasPointerInput` que solo usaba él).
- **El `touchstart` `{ capture: true, passive: false }` con `preventDefault` se queda tal cual** (decisión A de Moisés): bloquea los eventos de ratón de compatibilidad y los gestos nativos de Safari, y `useAutoSave` cuenta con que el canvas lo cancele. Pasa a «Comportamientos protegidos» de CLAUDE.md: no se quita ni cambia de opciones sin ronda de iPad.
- **H13:** su `removeEventListener` lleva ya `{ capture: true }`, como el registro.
- Verificado: arnés de handlers 125/125 idénticos, matriz de escritorio 32/32, text-check y `__mergeDriftCheck()` en verde, 692 tests. Falta la mini-ronda de iPad.

### 3.26.68 · feat(analytics): ErrorBoundary raíz

- `components/AppErrorBoundary.tsx` + `analytics.reportBoundaryError` / `errors.ts#reportBoundaryError`: `exception` con `fatal: true` y pantalla mínima i18n. Autoguardado intacto: verificado en dev (error de render temporal → fallback, evento fatal, recarga → «Continuar trabajo anterior» devuelve las 7 capas; el registro de IndexedDB idéntico byte a byte).

### 3.26.67 · test(infra): `tests/handlers.characterization.test.ts` ya no se cuelga en Windows

- Causa: Vite, al analizar `tools/handlers-golden/harness.mjs` bajo Vitest en Windows, se quedaba colgado en el `import(pathToFileURL(outFile).href)` no literal (el módulo nunca terminaba de cargar; esbuild y el harness estaban bien: 75 ms con node plano). Arreglo: `/* @vite-ignore */` en ese `import()`. Referencia y expectativas intactas; `npm test` completo ~1,6 s en Windows.

### 3.26.66 · feat(analytics): captura silenciosa de errores

- Evento GA4 `exception` desde `window` `error` / `unhandledrejection`, con dedupe por sesión, tope de 10 y filtros de ruido. `analytics/errors.ts` nuevo, `session.ts` (+`mode`, `tool`), `events.ts` (+`exception`), `App.tsx` (efecto de contexto). Sin ErrorBoundary (no existe; propuesta aparte). `dior-render.js` no lleva analytics. Detalle en §10 «Analytics» y `docs/analytics.md`.

### 3.26.53 – 3.26.65 — Sprint de handlers de `StrataCanvas.tsx` (rama `refactor/handlers`)

`StrataCanvas.tsx` 1 719 → 853 líneas. Los handlers de puntero y táctiles salen a `canvas/`, movidos sin reescribir; refs, efectos, `resetGestureState`, el listener nativo del Pencil y el bucle RAF se quedan, idénticos al byte a v3.26.52. Informe, hallazgos y matriz de iPad: `docs/handlers-sprint-report.md`.

- **3.26.53 · test:** `tools/handlers-golden/` ejecuta el texto literal de los handlers con el reducer real y registra, evento a evento, qué se despacha y qué refs cambian. Referencia congelada con el código de v3.26.52 (112 gestos); `tests/handlers.characterization.test.ts` compara contra ella el archivo del árbol de trabajo. Fija como comportamiento actual que un pinch con el centro quieto no hace zoom y, soltado antes de 300 ms, deshace.
- **3.26.54 / .56 / .58 / .63 · test:** escenarios añadidos al plantar fallos que no hacían saltar nada (112 → 125), siempre regenerando con `--rev v3.26.52`; el de capa oculta, corregido.
- **3.26.55 · refactor:** `canvas/touchGestures.ts` (umbrales de toque y pinch, matemática del pinch y de la órbita táctil). Matriz de escritorio versionada: `tools/handlers-golden/desktop-matrix.js`.
- **3.26.57 · refactor:** `canvas/cinemaFraming.ts` (doble clic de CINEMA).
- **3.26.59 · refactor:** `canvas/pointerMath.ts` (puntero → mundo, temblor orgánico, pan, órbita con ratón, filtro de micro-trazos) y, en `moveGizmoInteraction.ts`, la tabla de selección del Move.
- **3.26.60 · chore:** el arnés sigue a un handler hasta el módulo al que se mueve.
- **3.26.61 / .62 / .64 · refactor:** los cuerpos de los handlers a `canvas/touchHandlers.ts`, `canvas/pointerDownHandler.ts` y `canvas/pointerMoveUpHandlers.ts`: fábricas sin hooks, llamadas una vez por render con `handlerEnv` (`canvas/handlerEnv.ts`). 204 + 228 + 226 líneas byte-idénticas a como estaban.
- **3.26.65 · docs:** informe del sprint, resumen, este apéndice, conteos de CLAUDE.md.
- **Verificado en cada refactor:** las trazas idénticas a la referencia; 72 fallos plantados cazados; regiones no movidas idénticas al byte; `npm test` 529 → 663, typecheck y build; `text-check` 5/5, `__mergeDriftCheck()`; matriz de escritorio 32/32. **No verificado:** nada en iPad; sin capturas (el panel del navegador estuvo oculto y el `rAF` congelado: la matriz corrió con `requestAnimationFrame` sobre un temporizador).
- **Hallazgos, sin arreglar:** H12 (el listener nativo de `pointerdown` del Pencil es un no-op: el spread de un `PointerEvent` no copia `pointerType`; verificado en Chrome, por confirmar en Safari), H13 (su `removeEventListener` sin `capture`), H14 (en DRAW los handlers proyectan con `state.focalLength` y el gizmo con `DRAW_FOCAL_LENGTH`; inocuo mientras la cámara esté en el plano de la capa activa).

### 3.26.52 — H11: la goma espejada lleva su polígono espejado

**fix(canvas)** — Con simetría, la goma espejada guardaba el `eraserPolygon` del original sin espejar (`canvas/commitStroke.ts`); ahora pasa por el mismo espejo que sus `points`. El lienzo nunca lo notó: la goma recorta por `points`, también en el SVG. `eraserPolygon` solo lo lee `svgBounds`, así que el efecto era el marco del SVG: el lado espejado se quedaba corto hasta medio grosor de goma (7 px en un toque a grosor 20, ~2 px en un trazo) cuando esa goma era lo más extremo de la escena. Mover / voltear / acoplar arrastraban el polígono equivocado; ahora arrastran el bueno. **Archivos ya guardados:** no se migran; sus gomas simétricas antiguas conservan el polígono del otro lado, sin efecto en el lienzo ni en la geometría del SVG, solo en ese margen del marco.

- **Tests:** el fixture de `commitStroke` no cambia (registra el código anterior al corte); los 4 casos de goma con simetría cambian de expectativa en el test, y 4 tests nuevos comprueban que `points` y `eraserPolygon` de la goma espejada son la imagen especular de los del original. Sin el fix fallan esos 8. 524 → 529.
- **Verificado:** `tools/svg-diff` 47/47 casos idénticos antes y después (sus escenas no pasan por `commitStroke`); en el dev server, goma con simetría → mover → voltear: el centro del polígono sigue al de los puntos (antes quedaba en el lado contrario); el SVG de esa escena es idéntico salvo ids.

### 3.26.47 – 3.26.51 — `StrataCanvas.tsx`, la parte segura (fase 6)

- **3.26.47 · test:** referencia «muestras del puntero → forma» (46 casos) congelada ejecutando el texto literal del bloque de `handlePointerUp` (`tools/commit-stroke-golden/generate.mjs`): pincel en los tres modos, blob, goma, simetría, dentro / detrás. Fija como comportamiento actual que la goma espejada lleva el `eraserPolygon` sin espejar (H11).
- **3.26.48 · refactor:** `canvas/commitStroke.ts` (`buildStrokeShapes`), movido sin reescribir; `tests/commitStroke.test.ts` idéntico a la referencia. El handler conserva el cuándo y el `dispatch`.
- **3.26.49 · refactor:** `hooks/useCanvasWheelZoom.ts`, llamado donde estaba el efecto.
- **3.26.50 · refactor:** `hooks/useSpacePan.ts`; los refs siguen en `StrataCanvas` (los leen los handlers de puntero).
- **3.26.51 · docs:** resultado en `docs/audit-2026-11.md`, resumen, este apéndice. `StrataCanvas.tsx` 1 922 → 1 719 líneas; handlers de puntero / táctil y bucle RAF idénticos al byte a v3.26.46.

### 3.26.46 — Dependencias huérfanas

**chore(deps)** — Tras borrar `components/ui/` (3.26.41), `npm uninstall` de 34 paquetes que ya no importaba nadie: 24 `@radix-ui/*` (quedan `react-slot` y `react-tooltip`), `cmdk`, `embla-carousel-react`, `input-otp`, `lucide-react`, `next-themes`, `react-day-picker`, `react-hook-form`, `react-resizable-panels`, `recharts` y `vaul`; y sus alias en `vite.config.ts` y `paths` en `tsconfig.json`. Paquetes en `node_modules`: 566 → 463. JS del build idéntico (mismos nombres con hash y tamaños, `diorRender-*.js` incluido).

### 3.26.45 — Documentación al día tras el refactor (fase 7)

**docs** — Se corrigen los desfases de `docs/audit-2026-11.md` §6, cada uno verificado contra el código antes de tocarlo. REFERENCE: atajos (Apéndice B: no existen `D`/`V`, `Shift+H`, `Shift+S/I/B/O`, `Cmd+Shift+Z` ni flechas; sí `Ctrl+S`, `Ctrl+Y`, `Shift+?`, `B/L/E/T/M` y Espacio), paralaje de DRAW con foco 10000 (~1,5 % por capa; `kA` ~1,015), «VIEW Mode» → «CINEMA Mode», tema claro y oscuro, `Shape.color` como hex, campos guardados del `.dior`, filas de §10 que faltaban (`App.tsx`, `main.tsx`, `i18n/`, `components/ui/`, piezas de `DiModal`, …) y este Apéndice, que estaba parado en 3.25.29. CLAUDE.md: exención de los diccionarios i18n a la regla de 400 líneas, deuda declarada (`StrataCanvas.tsx`, `postProcessing.ts`), tabs con sus excepciones, tabla de primitivas Di* completa, `T` frente a `diTokens`, convención de imágenes. Tres pendientes nuevos en `docs/ux-debt.md`.

### 3.26.44 — H10: tres campos de gradiente que nadie leía

**fix(state)** — `ADD_LAYER`, `NEXT_LAYER` y `DUPLICATE_LAYER` escribían `paletteGradientAngle`, `paletteGradientIntensity` y `paletteGradientType` en el estado: no están en `AppState`, ni el `.dior`, ni el autoguardado, ni `dior-render.js` ni el Lab los leen. Se quita la escritura (y las dos variables locales que solo la alimentaban). Cambio de comportamiento, así que el test `dior.roundtrip` pierde esas tres claves de su lista de excepciones. 476/476.

### 3.26.41 – 3.26.43 — Higiene (fase 7)

- **3.26.41 · chore(ui):** fuera 45 archivos de `components/ui/` (5 013 líneas) sin ningún importador; quedan `utils`, `button`, `ripple-button`, `enhanced-tooltip` y `toast-provider`. Los chunks JS del build no cambian de tamaño (solo 24 bytes de nombres con hash); `dior-render.js` idéntico.
- **3.26.42 · refactor(analytics):** `analytics.ts` (535 líneas) → fachada de ~240 + `events.ts`, `transport.ts`, `session.ts`. Código movido; los importadores no cambian (la fachada reexporta `track`, `setAnalyticsConsent` y los tipos). Mismos eventos GA4, mismos nombres, comprobado en dev con `?internal=1`.
- **3.26.43 · refactor(preview):** `PreviewPage.tsx` (957 líneas, solo dev) → cuatro archivos (`PreviewPage`, `previewModalsSection`, `previewSeededSections`, `previewHelpers`). Código movido; misma página (36 encabezados, 199 botones).

### 3.26.26 – 3.26.40 — Reducer fuera de `StrataContext.tsx` (fase 3B)

**refactor(state)** — El resto del reducer, un módulo por commit y sin reescribir: `layerNav`, `layerReorder`, `palette`, `fx`, `animation`, `textSession`, `shapes`, `cinema`, `drawView`, `tool`, `ui`, `project` y, al final, `appReducer.ts` (el `switch`). `StrataContext.tsx` baja de 1 314 a ~65 líneas (Provider, `useStrata` y reexports). `canvas/diorRender.ts` y los demás `.ts` sin React importan de `state/` y `constants/`: **React sale del grafo de `dior-render.js`** (127 539 → 120 829 bytes, mismos exports, mismos píxeles). Tests sin tocar. Detalle: `docs/audit-2026-11.md`, «Fase 3B — resultado».

### 3.26.25 — Escalado proporcional de una capa «Mixto»

**feat(brush)** — En una capa con trazos de varios grosores, un candado junto al valor elige entre escalar todos los trazos por k (por defecto, `SCALE_LAYER_THICKNESS_PREVIEW`) o unificarlos (tocar el slider). El gesto se cierra con `COMMIT_BRUSH_THICKNESS`: un paso de undo, ninguno si k acaba en 1. `SET_BRUSH_SCALE_PROPORTIONAL` es preferencia de UI: ni `.dior`, ni historial, ni `isDirty`. 91 acciones. Pendientes de validación en `docs/ux-debt.md`.

### 3.26.22 – 3.26.24 — El grosor guardado es el que se ve; «Mixto» (fase 4)

**feat(brush)** — Decisiones D3 y D4 de la auditoría. Al redimensionar, `brushThickness` escala con la geometría en los tres modos (Uniform pasa a engordar: cambio visible aceptado; con estirado no uniforme, la media geométrica √(sx·sy)); lo no entero se guarda exacto y se redondea solo al mostrar. Cada trazo de Ink lleva su semilla (`inkSeed`, `inkMirrored`) para que un restyle tras mover o voltear conserve el patrón. La capa guarda su par (`layerBrushSettings`, campo opcional del `.dior`). 3.26.23: el panel de grosor muestra «Mixto» cuando una capa tiene trazos de varios grosores. 3.26.24: cierre de la fase (auditoría, deuda de UX, resumen). Con ellas se cierran I6, G1, G3–G8 y H8.

### 3.26.19 – 3.26.20 — Persistencia: una lista de campos y archivos dañados

**fix(persistence)** — 3.26.19 (H2): el `.dior` y el autoguardado comparten una sola lista, `buildDiorFields` (`utils/diorPayload.ts`). 3.26.20 (H3): `LOAD_PROJECT` deja fuera lo que no se puede dibujar (`readableShapes`: objeto, al menos un punto, `x`/`y` finitos, `zIndex` finito), recorta `hiddenLayers` / `locked3DLayers` a capas que existen y acepta en `layerRenderModes` solo `'flat'` / `'grad'`; el toast cuenta lo cargado y avisa de lo descartado.

### 3.26.9 – 3.26.18 — Red de seguridad, indentación y primeros cortes del reducer

- **3.26.9 · ci:** `npm test` es un paso bloqueante del deploy, tras el typecheck y antes del build.
- **3.26.10 · docs:** decisiones D3 y D4 de la auditoría.
- **3.26.11 · style:** `StrataContext.tsx` y `StrataCanvas.tsx` a tabs; commit solo de espacios (`git diff -w` vacío, bundle byte-idéntico).
- **3.26.12 – 3.26.14 · refactor:** `constants/layers.ts` (fuera las 8 copias de `BASE_DEPTH_STEP`), `types/strataActions.ts` (la unión `Action`), `constants/initialState.ts`.
- **3.26.15 – 3.26.18 · refactor:** primeros módulos de `src/state/`: `history`, `loadProject`, `brush`, `layerTransform`.

### 3.26.8 — Lagunas de `isDirty` y de `LOAD_PROJECT`

**fix(persistence)** — H1: `SET_BRUSH_MODE`, `SET_PALETTE_MODE`, `COMMIT_PALETTE_GRADIENT`, `SET_ACTIVE_PALETTE`, `ADD_LAYER`, `NEXT_LAYER` (cuando crea capa), `TOGGLE_PALETTE_APPLY_TO_ALL` y `TOGGLE_3D_LOCK` marcan `isDirty`. H6: un archivo sin `isDarkMode` o `projectName` toma los defaults, no los del proyecto anterior. H7: `tool` se traduce solo en archivos anteriores a v2.3.0 (antes, un proyecto guardado con el pincel reabría con el blob). Navegar entre capas y `SET_TOOL` siguen sin ensuciar, por decisión.

### 3.26.6 – 3.26.7 — Auditoría y Vitest

**docs / test** — 3.26.6: `docs/audit-2026-11.md` (monolitos, modelo de grosor, plan). 3.26.7: Vitest con tests en `tests/` que ejecutan el reducer y los generadores de trazo reales en Node (humo de las acciones, referencias golden de `strokeGenerators`, caracterización de historial, grosor, carga y acoplado). `src/` sin cambios.

### 3.26.3 – 3.26.5 — Undo del grosor por capa, Ink en curva

- **3.26.3 · fix(undo):** el grosor de una capa solo se mueve con el undo/redo de su propio restyle. Dos causas apiladas: la fuga por el global `currentBrushThickness` (una capa sin entrada caía al valor de la última visitada) y el commit que solo ocurría en `pointerup` (el teclado nunca confirmaba). `utils/layerBrush.ts`; el slider confirma con el evento `change`. Contrato de undo híbrido (v3.11.3) intacto.
- **3.26.4 · fix(ink):** los trazos rápidos de Ink se cierran en curva, no en facetas. `_inkDensify` coloca los puntos intermedios sobre la Catmull-Rom centrípeta (`_crCentripetal`); `_inkSmoothPass`, el wobble, el contorno y la semilla no se tocan. Los trazos anteriores conservan sus facetas hasta que se regeneran.
- **3.26.5 · docs(ux-debt):** grosor frente al slider, grosor de capa vacía, facetas de Ink anteriores a 3.26.4 y la vista previa del trazo en vivo.

### 3.26.0 – 3.26.2 — Pantalla de bloqueo móvil

- **3.26.0 · feat(mobile):** la pantalla de bloqueo convierte el clic en una visita futura: «Envíame el enlace» (Web Share; si no, portapapeles + toast, con `location.href` completo para conservar utm), vídeo de presentación en el idioma de la app, enlace a la landing y eventos GA4 `mobile_*`.
- **3.26.1 · fix(mobile):** los CTAs de la pantalla usan la geometría de píldora de los botones del Welcome (`RADIUS.pill`, 44 px).
- **3.26.2 · fix(i18n):** «comprimido» / «compressed» en minúscula en la opción de exportación SVG. Entre 3.26.2 y 3.26.3, sin versión: icono propio para los `.dior` vía `file_handlers` y la herramienta `tools/dior-file-icon/` (Chrome ignora esos iconos en Windows).

### 3.25.29 — Paralaje de DRAW a la mitad

**change(draw)** — `DRAW_FOCAL_LENGTH` 5000 → 10000 (`constants/renderConstants.ts`, una constante). La escala entre capas contiguas pasa de ~3 % a ~1,5 %. Las capas no activas quedan más cerca de la activa y del marco: en la capa 3 el marco encoge −4,3 % (antes −8,3 %). CINEMA no usa la constante (su focal es `state.focalLength`).
- **Se ajusta solo:** render y gizmo (la capa activa sigue a escala 1), «Dibujo completo» (`drawingBounds`), marco (`layer0Scale`), acoplar (`planeScale`), `dior-render.js` (`frameOf` / `renderDior`: el Lab, al desplegar, verá los ficheros multicapa con el paralaje nuevo; firmas y marco del contrato intactos).
- **Medido:** pixcheck2, casos CINEMA (3): 0 px. pixcheck, escenas de una capa (2): 0 px y mismo hash. Escenas multicapa de DRAW (5 + 4 de pixcheck2): cambian, como se espera; hay que fijar referencia nueva. alphaleak, `__timelapseCheck()` y `__mergeDriftCheck()` → `pass: true`; residuo de cascada 0,49 / 1,28 px (antes 1,87 / 4,93).
- **Files**: `constants/renderConstants.ts`, `utils/mergeLayers.ts` (comentario), `REFERENCE.md`, `CLAUDE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: N/A (sin cambios de archivos .ts/.tsx más allá del valor; Apéndice A y fila de formatFrame actualizados).**

### 3.25.28 — El marco de Formato vive en la capa 0; acoplar ya no saca el dibujo del marco

**fix(draw)** — En uso real (grabación gráfica de 40 min en iPad, ciclos «capa nueva → dibujar ajustado al marco → Acoplar abajo»), lo acoplado se salía del marco: ~3 % más grande, más desplazamiento si el marco estaba lejos del origen, y ×1,03ⁿ en cascada. Había dos referencias: el marco iba con el plano de la capa ACTIVA, y el acoplado conserva la alineación ENTRE capas. Ningún acoplado puede cumplir las dos cosas a la vez.
- **Marco en el plano de la capa 0** (`format.rect`, `utils/formatFrame.ts`): se dibuja como la tinta de la capa 0. Con una capa superior activa encoge con el paralaje (−2,9 % en la capa 1, −8,3 % en la 3). Overlay, PNG Formato, timelapse Formato y «Centrar vista» lo proyectan con la cámara viva (`frameInView`, WYSIWYG): desde cualquier capa recortan la misma región de la capa 0. FormatPill lleva la vista al plano del marco (`toFramePlane`). En animación de DRAW el marco sigue en el plano activo (cada frame del flipbook es su capa).
- **Acoplar conserva el aspecto desde la cámara de A**, con la que se dibujó (`mergeLayers.ts`, `planeScale(…, viewZ = z_A)`). Antes era desde la de B, a ~0,09 % por acoplado. Lo que tocaba la capa de abajo o el marco lo sigue tocando.
- **Super Riso ↗:** `drawView` (marco o vista) ÷ `layer0Scale(camera.z)`, que es el plano de `frameOf` (cámara en 0). Con el marco es `format.rect` tal cual. Antes, con una capa superior activa, el Lab recibía la vista ~3 % por capa desplazada. El protocolo no cambia.
- **Lo que NO era:** acoplar con coordenadas tal cual (sin reproyectar) dejaba el marco a 0 px, pero rompía la alineación relativa: una flecha que tocaba una burbuja de la capa 0 quedaba a 14 px (centrado) y a 48 px (marco desplazado), y a 40/135 px en cascada.
- **Medido** (`tools/draw-stress/harness/mergedrift.js`, `pass: true`; marcos centrado / desplazado a (400,300)): S1 (5 ciclos acoplando a la 0) 0 / 0 px; flecha↔burbuja y flecha↔marco 0 / 0 px; cascada 3→0 1,9 / 4,9 px (segundo orden, tolerancia 0,4 % de la esquina lejana); PNG Formato desde la capa 2 = desde la capa 0, 0 px de alfa. En v3.25.27 el mismo arnés falla: S1 23 / 61 px, cascada 72 / 188 px, PNG 16 440 / 63 224 px de alfa. Autocomprobaciones (deben fallar): marco en el plano activo (22 / 59 px), `planeScale` desde B (0,43 / 1,48 px), recorte de `format.rect` sin proyectar. pixcheck (7) + pixcheck2 (7): 0 px y mismos SHA-256; alphaleak, `__timelapseCheck()` → `pass: true` (órdenes de acoplado intactos).
- **Proyectos existentes:** `.dior` sin cambio de esquema, pero `format.rect` se lee ahora en el plano de la capa 0. Un marco creado con la capa 0 activa queda igual. **Un marco creado con otra capa activa se verá más pequeño** en esa capa (−2,9 % por capa): «Formato › Ajustar a la vista» lo recoloca. Lo acoplado antes de esta versión conserva su desvío: el acoplado no deja marca y no se puede reparar automáticamente.
- **Files**: `utils/formatFrame.ts`, `utils/mergeLayers.ts`, `utils/superRisoBridge.ts`, `canvas/drawFormatFrame.ts`, `canvas/renderPipeline.ts` (1 llamada del overlay), `canvas/formatSnapshot.ts`, `canvas/timelapse.ts`, `canvas/drawingBounds.ts` (comentario), `StrataContext.tsx` (`RESET_DRAWING_VIEW`), `viewport/FormatPill.tsx`, `hooks/useSuperRisoExport.ts`, `tools/draw-stress/harness/mergedrift.js` (nuevo), `tools/draw-stress/README.md`, `CLAUDE.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (filas de formatFrame, mergeLayers, drawFormatFrame, formatSnapshot, timelapse, FormatPill, useSuperRisoExport; §6 y §8).**

### 3.25.27 — «Dibujo completo» mide lo que DRAW pinta

**fix(draw)** — La caja de `drawingBounds` (export «Dibujo completo», encuadre del timelapse) usaba `z·layerSpacingFactor` y, en animación, escala 1 para todas las capas. DRAW no hace ninguna de las dos cosas: proyecta cada punto con la z cruda (`transformPoint.ts`, rama DRAW) y en animación las capas fijadas conservan su paralaje. Ahora la caja usa `FL / (FL + z − camera.z)`, igual que el render.
- **Lo que NO era:** el render de DRAW no tenía fuga del espaciado de CINEMA. En `renderLayerBody` el espaciado solo llega a `dz` (recorte cercano y opacidad, inalcanzables con F = 5000; `layerAvgZ`, solo FX, apagados en DRAW). Medido: el mismo hash con espaciado 1 y 1,6. `renderLayerBody` no se toca.
- **Verificado:** con espaciado 1,6 la caja era hasta un 5,7 % más ancha (capa 0: 5026 frente a 4756 de ancho); ahora es idéntica a la de espaciado 1, en las capas 0 y 3. En animación (capa 0 fijada, frame 3 activo) la caja coincide con la tinta pintada (±0,6 px a zoom 0,12). pixcheck (7) + pixcheck2 (7): 0 px y mismos SHA-256 antes/después; alphaleak y `__timelapseCheck()` → `pass: true`. CINEMA no cambia (el render no se toca; pixcheck2 incluye sus casos).
- **Files**: `canvas/drawingBounds.ts`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (fila de drawingBounds).**

### 3.25.26 — Super Riso ↗ ya no recarga el Lab abierto

**fix** — Con el Lab ya abierto, Exportar › Super Riso ↗ hacía `window.open(url, 'superriso')` y lo recargaba: se perdían el estilo y el encuadre preparados. Ahora se reutiliza la pestaña con un ping (Lab v23.5).
- **Puente (§8):** referencia viva → `postMessage({type:'superriso:ping'})` + `focus()`; sin referencia (p. ej. tras recargar Diorame) → `window.open('', 'superriso')` sin URL. El Lab responde `ready` sin recargarse y se envía el `.dior` como siempre (`image` con `drawView`). Sin respuesta en 1 s (ventana en blanco, Lab < v23.5) se navega esa ventana al Lab (`?from=diorame`). Se elimina el sondeo de 2,5 s. Plan B de 8 s intacto.
- **Lab v23.5:** «‹ Diorame» ya no cierra el Lab (solo devuelve el foco) y recuerda el encuadre por proyecto.
- **Files**: `utils/superRisoBridge.ts`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated.**

### 3.25.25 — Timelapse: ritmo por tiempo real de dibujo

**feat(timelapse)** — Los frames se reparten por el tiempo en que se dibujó cada forma (`t`), no por su posición en la cola: las ráfagas pasan rápido, los trazos lentos se ven, y una pausa de horas ya no regala segundos de vídeo quieto. Solo cambia CUÁNDO aparece cada forma; orden de pintado, caché por capa, codificador, UI, duración total, fps y los 2,5 s finales, igual.
- **Regla** (`timelapseSchedule.ts`, `frameShapeCounts`): una forma aparece en la suma de los huecos con la anterior, cada hueco acotado a `TIMELAPSE_IDLE_GAP_MS` = 1 s (constante, fácil de ajustar). Frame 0 = papel en blanco, último frame de dibujo = todo.
- **Ficheros mixtos:** las formas sin `t` (o con el `t` sintético ≤ 0 que estampa Acoplar abajo) son siempre la cabeza del orden de aparición y se reparten UNIFORMES a su ritmo de siempre hasta el primer frame B cuyo reparto uniforme las alcanza; desde B la cola con `t` rellena los frames restantes por tiempo comprimido. Sin formas con `t`: exactamente el reparto anterior. Cola sin amplitud (una sola forma con `t`, o todas con el mismo): uniforme.
- **ETA / progreso:** salen de la misma lista `ks` por frame que ya usaba el motor (`planWork`), sin tocar el ajuste: coherentes sin cambios.
- **Verificado:** `__timelapseCheck()` → `pass: true`. Caso nuevo (60 formas con `t` fabricado: ráfaga de 20 a 40 ms, 10 lentas a 800 ms, pausa de 2 h, ráfaga, lentas; vídeo de 4 s a 15 fps): hueco de la pausa = 1000 ms comprimidos (4 frames de 313,9 ms de dibujo, ≤ 5 permitidos); frames distintos por forma: ráfagas 0,15, lentas 1,0; repintados del motor = cambios de `k` esperados (27 = 27); último frame vs PNG de la escena, misma semilla, CPU: 0 px; MP4 6,533 s. Autocomprobación con reparto uniforme: ráfagas 1,0 = lentas 1,0 → falla, como debe. Mixto (10 sin `t`): cabeza idéntica al uniforme. Ejemplo, 2000×6 (sin `t`) y el caso de 3 capas (sin amplitud): reparto idéntico al anterior. Casos previos (ejemplo, 2000×6, acoplado, 3 capas) sin cambios, 0 px. pixcheck (7) + pixcheck2 (7): 0 px y mismos SHA-256 antes/después; alphaleak `pass: true`. UI en localhost: ejemplo (sin `t`) 3,41 MB, 1920×1440, 17,533 s; dibujo nuevo con trazos reales (7 formas, huecos de 12,6 s / 5,4 s / 8 s y ráfagas de ~50 ms): 1,31 MB, 17,533 s, los huecos largos pasan a ~70 frames (≈ 1 s) y las ráfagas a 3–4.
- **Files**: `canvas/timelapseSchedule.ts`, `canvas/timelapse.ts`, `tools/draw-stress/harness/timelapse.js`, `tools/draw-stress/README.md`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (fila de timelapseSchedule).**

### 3.25.24 — Acoplar abajo conserva el orden de dibujo en el timelapse

**fix(timelapse)** — Un `.dior` antiguo (sin `t`) acoplado entre dos capas mostraba en el timelapse la capa de arriba al final, aunque se hubiera dibujado primero.
- **Causa:** `MERGE_LAYER_DOWN` hace `[...rest, ...merged]` (la capa A pasa al final del array, necesario para que la capa acoplada se pinte igual) y el timelapse ordena las formas sin `t` por índice de array. Con `t` el orden sobrevive; sin él, no. El ranking (`appearanceRanks`) estaba bien: índice global, sin `t` primero, luego por `t`. Ningún otro camino reordena el array (`REORDER_LAYERS`, `MOVE_LAYER_TO`, guardar y cargar solo tocan `zIndex`; `DUPLICATE_LAYER` añade al final con `t` de ahora, correcto).
- **Arreglo** (`utils/mergeLayers.ts`): antes de reordenar, TODAS las formas del proyecto sin `t` (todas las capas, por índice global) reciben un `t` sintético negativo (`índice − nº de formas`) que conserva su orden y queda antes de cualquier `Date.now()`. No cambia el orden de pintado ni el render.
- **Límite:** un fichero ya acoplado antes de este arreglo (caso Puwax: 93 blobs, goma, 345 trazos, 1 capa) no recupera el orden; el `.dior` no guarda cuándo se dibujó cada forma.
- **Verificado:** `__timelapseCheck()` → `pass: true`, con el caso nuevo de 3 capas sin `t` (acoplar 1→0, capa 2 intacta + una forma nueva con `t`): orden `c1 b1 a1 c2 b2 a2 new`; la autocomprobación (estampado restringido a las capas acopladas) da `c1 c2 b1 a1 b2 a2 new` y debe fallar el orden esperado.
- **Files**: `utils/mergeLayers.ts`, `tools/draw-stress/harness/timelapse.js`, `tools/draw-stress/README.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: N/A (sin archivos nuevos ni cambio de rol).**

### 3.25.23 — Menú de exportación: foco de teclado en todo el menú, orden único, separador

**fix(ux)** — Revisión visual de v3.25.22 (en un commit nuevo: v3.25.22 ya estaba subida y no se reescribe historia publicada).
- **Foco solo de teclado en toda la fila del menú** (también «SVG» al abrir): `DiSelectorOption` (compartido por todos los popovers) usa `isKeyboardFocus`. **Hallazgo:** `matches(':focus-visible')` por sí solo no basta: tras abrir con un clic, Chrome da `:focus-visible = true` al foco que el popover mueve por script, y la fila «SVG» salía resaltada. Nuevo `utils/inputModality.ts` (último dispositivo de entrada) y la condición es «última entrada = tecla Y `:focus-visible`». Comprobado en el navegador: tras clic de ratón, `focus()` sobre la primera fila con `:focus-visible` verdadero → fondo `transparent`; tras una tecla → fondo morado. Ctrl+E (teclado) sí resalta; el ratón y el táctil no.
- **Mismo orden de ajustes en todas las salidas:** lo propio de la salida primero (Timelapse: Duración, Ritmo), luego siempre Fondo → Encuadre → Tamaño, justo encima del botón (el tamaño depende del encuadre). PNG y Capas ya iban así; Timelapse tenía Tamaño antes de Fondo.
- **Separador** (`ExportSeparator`, el existente) antes de «Super Riso ↗» en DRAW.
- **Sin cambios** en handlers ni en archivos de salida (solo orden de JSX, foco y un separador).
- **Files**: `utils/inputModality.ts` (nuevo), `popovers/DiSelectorOption.tsx`, `topbar/exportConfigParts.tsx`, `design-system/DiSegmentControl.tsx`, `topbar/TimelapseSection.tsx`, `topbar/ExportPill.tsx`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (añadido inputModality).**

### 3.25.22 — Menú de exportación: foco solo con teclado, px reales en Vista

**fix(ux)** — Tres seguimientos de v3.25.21.
- **Foco solo con `:focus-visible`** (lista de tamaños y segmentos): la fila seleccionada ya no lleva el fondo morado (selección = punto radio / segmento activo, nada más); el fondo y el contorno morado aparecen solo con foco de teclado (`onFocus` + `matches(':focus-visible')`: el foco programático que el popover da al abrir con ratón/táctil no lo enciende) y el hover solo con ratón (`pointerType === 'mouse'`, sin hover pegado en táctil). `DiSegmentControl`: segmentos ahora `role="radio"` con `tabIndex`, Enter/Espacio y contorno de foco-visible; **corrige también** que en v3.25.21 la opción `disabled` no atenuaba ni cambiaba el cursor (solo bloqueaba el clic). **Límite conocido:** la navegación Tab/flechas del popover solo cicla por `role="option"`, así que los segmentos siguen sin alcanzarse con teclado desde ahí (ya era así).
- **Vista con píxeles reales**: `viewSnapshotSize(state.viewportSize, 'device' | 'hq')` en `utils/formatExport.ts` (`floor(w·S) × floor(h·S)`, S = 1 o `min(2, 8192/w, 8192/h)`; `hqScale` de `exportHandlers.ts` pasa a usar la misma `viewScale`, `MAX_DIMENSION` vive ahora en `formatExport.ts`). Resumen «1024 × 768 px · PNG · papel». **Comprobado contra el PNG descargado** (viewport 1024×768): Resolución de pantalla → resumen y PNG 1024 × 768; Alta calidad → resumen y PNG 2048 × 1536.
- **Salidas idénticas a v3.25.20** (`exportcap.js`, `Math.random` sembrado, misma escena de ejemplo, mismo viewport; v3.25.20 servida desde un worktree del tag en otro puerto): PNG Dibujo completo 2048 liso `68c5b6170f299d91` (1 814 705 B) = idéntico; Capas ZIP, 7 PNG por contenido (hashes de cada entrada) = idénticos; PNG Vista papel `c269bed01f78f4cc` (1 358 419 B) = idéntico, estable en dos exportaciones seguidas en cada versión. **Hallazgo:** la primera tirada de la v3.25.20 (servidor recién arrancado, compilando en frío) dio `10fd5738…` en Vista papel; repetida en página recargada dio `c269…` igual que la nueva: es el estado de carga/rasterizado del papel en una primera página fría (ya visto en v3.25.18/20), no el código.
- **Files**: `design-system/DiSegmentControl.tsx`, `topbar/exportConfigParts.tsx`, `topbar/DrawCaptureSection.tsx`, `utils/formatExport.ts`, `canvas/exportHandlers.ts`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: N/A (sin archivos .ts/.tsx nuevos ni renombrados).**

### 3.25.21 — Menú de exportación de DRAW: configuración + un solo botón

**fix(ux)** — Dentro de una sección con ajustes todo es configuración y un único botón primario, al final, lanza el export. Captura › PNG · Capas (ZIP) · Timelapse (vídeo). Mismos handlers, mismos `setNext*`, mismos archivos: no se toca ningún export.
- **Tamaño pasa de filas-disparador a control seleccionable**: `DiSegmentControl` hasta 3 opciones (Vista: Resolución de pantalla / Alta calidad; Dibujo completo: 2048 / 3000 / 4096; Formato 16:9, 4:3, 4:5, 1:1) y lista tipo radio con estado seleccionado claro para > 3 (Formato A: A4 150/300, A3 200/300; `topbar/exportConfigParts.tsx`). `DiSelectorOption` no sirve para esto (cierra el popover al elegir y no tiene estado seleccionado) y no se tocó. `DiSegmentControl` gana `disabled` por opción: los tamaños que no caben siguen con su nota «demasiado grande para este dispositivo».
- **Se recuerda la última elección por salida y formato** (`diorame-png-size-prefs`: `png:format:A`, `layers:drawing`, `png:view`…; si lo guardado ya no cabe, el primero que cabe).
- **Un botón primario a ancho completo** (`DiButton variant="brand"`, el relleno morado del design system; no se crea estilo nuevo): «Exportar PNG» / «Exportar capas (ZIP)» / «Exportar vídeo» (EN: Export PNG / Export layers (ZIP) / Export video). Con la fila `topbar.timelapse.export` retirada de los diccionarios.
- **Línea de resumen bajo el botón** con los tokens del helper de Super Riso: «3508 × 2480 px · PNG · liso», «7 capas · 1754 × 1240 px · ZIP» (`exportedLayerCount` en `layersZip.ts`, mismo filtro que `exportedLayers`), «1920 × 1440 px · MP4 · 15 fps · 17,5 s». En Vista el tamaño en píxeles no se conoce hasta renderizar: el resumen nombra el modo, no inventa píxeles.
- **Teclado y táctil**: el botón es `role="option"` (la navegación con flechas del popover lo alcanza) y Enter/Espacio no llegan a los atajos globales. Sin dependencias de hover.
- **Sin cambios**: filas SVG / SVG (Comprimido) y Super Riso ↗.
- **Verificado** (localhost, escena de ejemplo, luz y oscuro): PNG Formato A4 150 ppp → blob `image/png` 1,36 MB, nombre `paisaje-<ts>.png`, el menú se cierra; Capas (ZIP) → `application/zip` 2,65 MB, `Paisaje capas.zip`; la navegación Salida → Timelapse → PNG no rompe. **Bug propio cazado en la verificación:** dos hooks nuevos quedaron tras el `return` anticipado del timelapse («Rendered fewer hooks than expected» al cambiar de salida); subidos sobre el `return`.
- **Files**: `topbar/exportConfigParts.tsx` (nuevo), `topbar/DrawCaptureSection.tsx`, `topbar/TimelapseSection.tsx`, `canvas/layersZip.ts` (solo `exportedLayerCount`), `design-system/DiSegmentControl.tsx`, `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (añadido exportConfigParts; filas de DrawCaptureSection y TimelapseSection).**

### 3.25.20 — Timelapse: caché por capa, ritmo 15/30 fps y progreso por trabajo

**perf(export)** — En el iPad, 60 s a 1920 de una pieza compleja tardaba ~420 s y el tiempo restante no era lineal. Salida exacta, sin tocar `renderPipeline` ni el bucle vivo.
- **Caché por capa** (`canvas/timelapseSources.ts`, solo dentro de la sesión del timelapse): cada capa se renderiza sola —por una única sesión transparente, como «Capas (ZIP)»— y solo cuando cambia su propio conjunto de formas visibles; el frame apila las capas cacheadas de atrás adelante con source-over (lo que hace `renderFrame` en su búfer; Capas ZIP apiladas = PNG transparente, 0 px desde v3.25.11) y transfiere la pila sobre el fondo, dibujado una vez, con la operación de `renderFrame` (multiply en claro, source-over en oscuro). El re-render completo de v3.25.17 queda como `layerCache: false` para comparar. Memoria: un lienzo del tamaño del vídeo por capa con tinta (≤ 10), liberados al acabar.
- **Exacto** (`__timelapseCheck`, `pass: true`; vídeo de 4 s a 15 fps; frames primero, 25/50/75 % del dibujo y último; caché frente a re-render completo y frente al PNG de la escena de cada frame, misma semilla, en CPU): **0 px** en todos, en el ejemplo (sólido y papel liso), 2000×6 y el caso acoplado (grupo con borrador + drawInside, más una capa encima). Autocomprobación que debe fallar (pintar en orden `t`): 77 800 px.
- **Speedup** (escritorio, 60 s a 15 fps, lado largo 1920, papel; sin caché → con caché): 500×1 capa 5,6 → 5,5 s (1,02×: una sola capa no tiene nada que cachear); ejemplo, 7 capas 5,5 → 3,2 s (1,72×); 2000×6 14,8 → 4,3 s (3,44×); 5000×6 31,8 → 6,5 s (**4,89×**). Formas renderizadas en el vídeo (2000×6): 900 000 → 151 367. [POR MEDIR en iPad.]
- **Ritmo 15 · 30 fps**, por defecto 15 (la estética escalonada de Diorame): el MP4 se codifica a ese ritmo (verificado con Mediabunny: 263 paquetes = 225 + 38 del final, 15 fps medios, 17,53 s). El final quieto sigue en 2,5 s. El nivel H.264 lo escribe el codificador según el stream (Chrome: `avc1.64001f` a 1080×810 / 15 fps); el ≥ 4.0 solo condiciona lo que se pide.
- **Tamaño por defecto:** 1080 en táctil (`isTouchDevice`), 1920 en escritorio; los dos disponibles. El menú pasa a segmentos (Duración, Ritmo, Tamaño, Fondo, Encuadre) y una fila «Exportar timelapse» con el tamaño real, el ritmo y la duración; las elecciones se recuerdan.
- **Progreso y tiempo restante por trabajo**, no por frames: el tiempo de cada repintado se ajusta en vivo (mínimos cuadrados) como a·formas + b·renders de capa + c, más la media medida de copia + codificación por frame, y se proyecta sobre los frames planificados (`planWork`). La barra usa el mismo modelo. Predicho / real a 10 · 50 · 90 %: ejemplo 3,5/2,7 · 1,6/1,5 · 0,3/0,4 s; 2000×6 4,2/3,8 · 2,0/2,2 · 0,4/0,6; 5000×6 5,8/5,9 · 3,1/3,4 · 0,6/0,8.
- **Exports existentes sin cambios:** PNG Vista papel, PNG Dibujo completo 2048 liso y Capas (ZIP) desde el menú, con `Math.random` sembrado, mismos bytes que la referencia — en una página recién cargada. **Hallazgo:** en una página que había cargado escenas de estrés de 40 MB, el PNG Vista con papel salía distinto (determinista, pero distinto) y los otros dos iguales: es el estado de rasterizado de Chrome con la textura de papel escalada (ya visto en v3.25.18), no el código; recargando, idéntico.
- **Files**: `canvas/timelapseSources.ts` (nuevo), `canvas/timelapse.ts`, `canvas/timelapseEncode.ts`, `canvas/timelapseExport.ts`, `canvas/timelapseProgress.ts`, `topbar/TimelapseSection.tsx`, `modals/TimelapseProgressV2.tsx`, `i18n/dictionaries/{es,en}.ts`, `tools/draw-stress/harness/timelapse.js`, `tools/draw-stress/README.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (añadido timelapseSources; filas de timelapse, timelapseEncode, timelapseExport, timelapseProgress, TimelapseSection, del arnés y del modal).**

### 3.25.19 — Timelapse de DRAW: la UI (C2)

**feat(export)** — Exportar › Captura › Salida: **Timelapse (vídeo)**, el motor de v3.25.17 con su menú, su progreso y su cancelación.
- **Menú** (`topbar/TimelapseSection.tsx`, propio: `DrawCaptureSection` ~200 y `ExportPill` ~285 siguen por debajo de 400): línea de ayuda, Duración 15/30/60 s, Fondo Papel/Liso (sin transparente), Encuadre Formato/Vista/Dibujo completo (compartido con el PNG) y una fila por lado largo 1080 / 1920 con su tamaño real (aspecto conservado, lados pares). Cada tamaño se sondea con `VideoEncoder.isConfigSupported` (H.264); sin ninguno codificable, o sin `VideoEncoder`, las opciones se sustituyen por una nota. Duración y fondo se recuerdan (`localStorage`).
- **Progreso real** (`modals/TimelapseProgressV2.tsx` + `canvas/timelapseProgress.ts`): %, frames hechos / total, tiempo restante y **Cancelar** (botón visible: en tablet no hay Esc; ni el fondo ni Esc lo cierran). **Wake Lock** de pantalla mientras codifica; se libera al acabar, al cancelar y si falla (`finally`).
- **Bucle vivo quieto** (`idleGuard.ts`, GO de Moisés): durante el timelapse el lienzo vivo no repinta en cada tick (el vídeo se renderiza fuera del bucle); un repintado al empezar y otro al acabar.
- **Archivo:** `<proyecto> timelapse.mp4`. **Analytics:** `artwork_exported` con `format: 'timelapse'` y el fondo. **i18n** es/en. **SW:** el chunk de Mediabunny (200 KB, 51 KB gzip) entra en el precache como `paper`/`fontkit`: funciona sin conexión. Bundle principal +13 KB (745,7 → 758,8 KB).
- **Verificado en escritorio** (Chrome del panel, 1366×1024, escena de ejemplo, descargas interceptadas): flujo completo desde el menú → `Paisaje timelapse.mp4`, 1080×810, 17,5 s (15 + 2,5) al cargarlo en `<video>`. Cancelar a los 2,5 s de uno de 60 s a 1920 (el modal decía «27 % · 508 / 1875 frames · quedan ~7 s»): sin descarga, toast «Timelapse cancelado», el `VideoEncoder` creado queda `closed`, el Wake Lock (simulado: el navegador del panel lo deniega por permisos, y entonces el export sigue sin él) queda `released`, el modal se cierra. Lienzo vivo durante la codificación: 1 repintado en 2,5 s. Sin `VideoEncoder` → la nota y ninguna fila. **Exports existentes sin cambios**, desde el mismo menú con `Math.random` sembrado: PNG Vista papel, PNG Dibujo completo 2048 liso y Capas (ZIP) (comparado por el contenido de cada PNG: las fechas del ZIP cambian siempre) — mismos bytes antes y después.
- **[POR CONFIRMAR en iPad]:** H.264 en Safari iPadOS, Wake Lock, tiempos y memoria con 60 s a 1920.
- **Files**: `canvas/timelapseExport.ts`, `canvas/timelapseProgress.ts`, `topbar/TimelapseSection.tsx`, `modals/TimelapseProgressV2.tsx` (nuevos), `topbar/DrawCaptureSection.tsx`, `canvas/idleGuard.ts`, `StrataCanvas.tsx` (una rama en el efecto de export, zona normal), `App.tsx`, `modals/ExportProgressV2.tsx`, `types/strataTypes.ts` (`ExportType`), `i18n/dictionaries/{es,en}.ts`, `docs/analytics.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (añadidos timelapseExport, timelapseProgress, TimelapseSection, TimelapseProgressV2; filas de DrawCaptureSection, idleGuard, modales y mediabunny; §8 Export Formats).**

### 3.25.18 — Pipeline: la rama de *resize* ya no se dispara en cada render; el grano solo cuando se usa

**perf(render)** — GO de Moisés. Dos cambios en `renderPipeline.ts`, sin cambio de salida:
- **Tamaño truncado:** la rama de *resize* y `ensureCanvas` comparan con el tamaño que un lienzo puede tener (`Math.floor(w)`), no con el fraccionario. Con el medio píxel de `renderRectSnapshot` (`w·S` = W + 0,5) la comparación salía cierta en CADA render: una sesión reasignaba sus 5 lienzos y regeneraba ruido y textura de tinta en cada frame (el timelapse lo pagaba con 92 de 133 ms/frame en el ejemplo). Un render suelto parte de un lienzo nuevo y entra en la rama como siempre; el bucle vivo tiene `w` entero: sin cambio.
- **Grano solo si se dibuja:** el ruido de grano (a tamaño LÓGICO: decenas de MP en un «Dibujo completo» de un dibujo grande) se crea solo si `applyGrain` va a correr (FX + grano > 0,01). Si no, `consumeNoiseRandoms` hace las mismas llamadas a `Math.random` sin lienzos: el patrón de tinta que se crea después sale byte-idéntico con una semilla (saltarlo sin más habría cambiado esa textura). El ref del ruido queda `null` y se crea cuando el grano vuelva a usarse.
- **Idéntico:** pixcheck + pixcheck2, 14 casos 0 px y mismos SHA-256; alphaleak pasa; PNG de CINEMA sembrados (HQ ×2 con grano, grano + viñeta + aberración cromática ×2, ×1 oscuro con grano, HQ ×2 sin grano): mismos hashes antes/después (referencia tomada dos veces: el *grunge* no es determinista — depende de `Date.now()` — y se cambió por la aberración). Timelapse (`__timelapseCheck`): `pass: true` en la primera y la segunda pasada tras recargar.
- **CPU** (A/B alternado, mediana de 7, ms; viejo → nuevo): PNG DRAW ×1 ejemplo 21,3 → 17,5, 2000×6 88,2 → 73,4; Dibujo completo 1080 ejemplo 111,1 → 69,1, 2000×6 92,3 → 82,5; sesión por frame ejemplo 108 → 4, 2000×6 59,9 → 15,5. **Timelapse 30 s (975 frames, 1080×1920):** 500×1 20,6 → 3,9 s; 2000×6 57,7 → 13,3 s; ejemplo 129,9 → **4,6 s**.
- **Memoria de lienzos** (bytes de *backing store* asignados durante el export, instrumentando `width`/`height`: proxy del término dominante, no la memoria del proceso): A4 300 (2480×3508) 179,5 → 169,6 MB; Dibujo completo 4096 (4096×3188) 279,1 → 252,7 MB. [POR MEDIR en iPad.]
- **Hallazgo de método (arnés del timelapse):** tras cargar escenas grandes, Chrome rasteriza algunos lienzos nuevos en CPU y otros en GPU según su estado; el antialiasing difiere hasta 61 niveles. Con sesiones de vida larga (este cambio) el lienzo de la sesión y un PNG suelto posterior pueden caer en *backends* distintos: la primera pasada tras recargar fallaba (papel, 490 000 px) y la segunda pasaba. No era la lógica: forzando CPU en los dos lados (`willReadFrequently`) da 0 px en ambas pasadas. El arnés compara así; la textura real en GPU se informa sin juzgar. Falso diagnóstico descartado: «el remuestreo de la textura de papel» (con papel liso fallaba igual). Dentro de un mismo vídeo el lienzo es siempre el mismo y no se lee: no se ha visto cambiar de *backend* a mitad. [POR CONFIRMAR en iPad.]
- **Files**: `canvas/renderPipeline.ts`, `utils/canvasUtils.ts`, `canvas/drawSnapshot.ts` y `canvas/timelapse.ts` (comentarios; `inspect` recibe también el lienzo de la sesión), `tools/draw-stress/harness/timelapse.js`, `tools/draw-stress/README.md`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (filas de renderPipeline, canvasUtils, drawSnapshot, timelapse y del arnés).**

### 3.25.17 — Timelapse de DRAW: motor (C1, sin UI)

**feat(export)** — El dibujo reconstruido trazo a trazo en un MP4, offline desde la lista de formas (no grabado en tiempo real). Sin UI todavía (C2): se usa desde la consola (`tools/draw-stress/harness/timelapse.js`, `__timelapse()`).
- **Orden:** `t` (v3.25.16) decide CUÁNDO aparece cada forma (sin `t` primero, en orden de array; luego por `t`); el pintado dentro de cada capa es SIEMPRE el orden del array (`timelapseSchedule.ts`). Frame 0 = papel en blanco, último frame de dibujo = todo, reparto uniforme (desde v3.25.25, por tiempo real de dibujo comprimido para las formas con `t`); 2,5 s quieto al final; 30 fps. Formas en capas ocultas (o fuera del frame de animación) no gastan frames.
- **Render:** sesiones persistentes (`createSnapshotSession` / `createDrawSnapshotSession` / `createRectSession`): `renderSnapshot`, `renderDrawSnapshot`, `renderRectSnapshot` pasan a ser un render de una sesión nueva — pixcheck + pixcheck2, 14 casos: **0 px, mismos SHA-256**; CPU en A/B alternado igual (viejo 21,2 / 61,4 / 23,9 ms, nuevo 19,1 / 62,3 / 22,8). Encuadres = los del PNG (Formato, Vista, Dibujo completo) con la proyección viva; tamaño por lado largo 1080/1920, aspecto conservado, lados pares, sin barras. Un frame cuyo k no cambia se recodifica sin repintar.
- **Dos hallazgos medidos:** (1) el medio píxel de `renderRectSnapshot` hace que la rama de *resize* de `renderFrame` se dispare en CADA render de una sesión y regenere la textura de la tinta con `Math.random`: el vídeo parpadeaba (MP4 2,9 MB → 0,5 MB al arreglarlo). Arreglo: la misma semilla en cada render — cada frame es exactamente el PNG de su escena con esa semilla (como Capas ZIP entre capas). (2) Un lienzo que ha pasado por `VideoFrame` rasteriza después el papel escalado distinto en Chrome (≤ 3 niveles en 402 779 px, persiste tras los *reset*): el codificador lee una copia 1:1 y la sesión nunca toca WebCodecs.
- **Codificación:** WebCodecs H.264 (High, si no Main; nivel ≥ 4.0 según tamaño) + Mediabunny MP4 (`fastStart: 'in-memory'`), sondeo `isConfigSupported` (sin H.264 → sin timelapse; sin VP9/WebM en v1), contrapresión del codificador, cancelación (`AbortSignal`), cesión de turno con `MessageChannel`. **Dependencia:** `mediabunny` **1.62.1** exacta (publicada 2026-10-22, procedencia SLSA y firmas verificadas, solo dos `@types` de dependencias), importada con `import()`: chunk de 279 KB / 65 KB gzip (build aislado); en C1 nada de la app la importa, así que el bundle de producción no cambia.
- **Verificado** (`__timelapseCheck()`, `pass: true`): último frame y frame 30 frente al PNG de su escena con la misma semilla, **0 px** en ejemplo sólido, ejemplo papel y 2000×6; capa acoplada (B, A con borrador + drawInside → acoplar → grupo; dos trazos después): aparición `B1 A1 A2 A3 B2 C1 C2` frente a array `B1 B2 A1 A2 A3 C1 C2`, a k = 4 pinta `B1 A1 A2 A3`, último frame 0 px. Autocomprobaciones que fallan a propósito: pintar en orden `t` → 102 674 px; re-renderizar la sesión sin semilla → ~199 000 px. MP4: duración 4,5 s (2 + 2,5) y tamaño correctos al cargarlo en `<video>`.
- **Coste** (escritorio, panel visible, 30 s = 975 frames a 1080×1920, papel): 500×1 capa 20,6 s; 2000×6 57,7 s; ejemplo **129,9 s**. 92 de los 133 ms/frame del ejemplo son la rama de *resize* regenerando el grano a tamaño lógico (33,5 MP con S ≈ 0,25), que en DRAW ni se usa: arreglo propuesto en `renderPipeline.ts` (comparar contra el tamaño truncado) → **GO pendiente**, detalle en `docs/ux-debt.md`. [POR MEDIR en iPad; POR CONFIRMAR H.264 en Safari iPadOS.]
- **Files**: `canvas/timelapse.ts`, `canvas/timelapseSchedule.ts`, `canvas/timelapseEncode.ts`, `tools/draw-stress/harness/timelapse.js` (nuevos), `canvas/drawSnapshot.ts`, `canvas/formatSnapshot.ts`, `tools/draw-stress/README.md`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: updated (añadidos timelapse, timelapseSchedule, timelapseEncode y el arnés timelapse.js; filas de drawSnapshot y formatSnapshot; mediabunny en dependencias; consumidor en Isolated Groups).**

### 3.25.16 — Sello de creación de cada forma (`Shape.t`)

**feat(data)** — Primera pieza del timelapse de DRAW: cada forma nueva guarda cuándo se creó, `t?: number` (`Date.now()`, ms). Lo pone el **reducer**, no los handlers de puntero: `ADD_SHAPE`, `ADD_SHAPES` (el par de simetría comparte `t`) y `COMMIT_TEXT_SESSION`. `DUPLICATE_LAYER`: los clones llevan un `t` nuevo (la copia es contenido creado al duplicar).
- **Regla del timelapse:** `t` decide CUÁNDO aparece una forma; el orden de pintado dentro de cada capa es SIEMPRE el del array (borrador, drawInside/Behind y grupos dependen de él). Nunca se ordenan las formas por `t` para pintar. Motivo: Acoplar abajo (`[...rest, ...merged]`) y Duplicar dejan su contenido al final del array; con el orden del array como reloj aparecería de golpe al final.
- **Se conserva** en mover, transformar, voltear, recolorear, regrosar, undo/redo (va en el snapshot), Acoplar abajo (`onPlane` copia la forma), `.dior` y autoguardado (las formas se guardan enteras). `LOAD_PROJECT` lo sanea: número finito o fuera. Un `.dior` antiguo no trae `t`: el timelapse usará el índice del array. `dior-render.js` sin cambios de contrato. ~15 bytes por forma en el `.dior`.
- **Verificado** con el `appReducer` real en el navegador: alta, simetría (mismo `t`), texto; `t` intacto tras mover, transformar, cambiar paleta, 2 × undo + redo; duplicar → 3 clones con `t` posterior y originales intactos; acoplar el duplicado → originales intactos; guardar (`buildDiorData` → JSON) → cargar: mismos `t`; saneo (`'nope'`, `null`, `Infinity`, ausente → sin `t`; válido se queda); ejemplo antiguo (2369 formas) → ninguna con `t`.
- **Files**: `types/strataTypes.ts`, `StrataContext.tsx`, `REFERENCE.md`, `version.ts`, `package.json`, `package-lock.json`. **REFERENCE.md §10 sync: N/A (sin archivos nuevos ni cambio de rol).**

### 3.25.15 — Pixel art: el toque de pincel ya no deja `globalAlpha` puesto

**fix(render)** — En CINEMA con pixel art, el toque de pincel (blob de ≤ 3 puntos) se salta, pero `renderPathShape` volvía DESPUÉS de fijar `globalAlpha` a la opacidad de la capa. Si la capa se estaba desvaneciendo junto a la cámara (opacidad < 1) y el toque era su última forma pintada, ese alfa se filtraba: la copia de pixel art (`'copy'`) bajaba la capa entera a ese alfa (el pixel art binariza el alfa, así que el resultado dependía del orden de una forma invisible), y seguía en el lienzo auxiliar compartido para la capa siguiente (una capa solo de texto salía al 50 %) y, en vivo, para el frame siguiente. DRAW no estaba afectado (el pixel art es de CINEMA); sí el vivo de CINEMA y sus exportaciones (PNG HQ, GIF, secuencia PNG).
- **Arreglo:** el toque se decide antes de tocar el contexto (camino de salto sin cambios de estado). **Defensivo:** cada capa empieza el lienzo auxiliar con `globalAlpha = 1` y `source-over`, para que ningún pintor futuro pueda filtrar estado entre capas o frames.
- **Casos permanentes:** `tools/draw-stress/harness/alphaleak.js` (toque al final vs al principio; misma capa a opacidad 0,5 y 0,25; capa siguiente solo de texto). Con el arreglo: 255 en los dos órdenes, 0 px de diferencia. Autocomprobación: con el código anterior los tres fallan (128/64 frente a 255; 270 400, 150 400 y 5 200 px distintos). Los arneses `pixcheck.js` y `pixcheck2.js` pasan de `out/` (ignorada) a `harness/` (versionada).
- **Sin efectos colaterales:** los 14 casos de los arneses (7 DRAW + 7 de ramas) siguen con 0 px y los mismos SHA-256 (ninguno reúne capa desvanecida + toque final). **CPU** sin cambios en A/B alternado en las mismas condiciones (código anterior 19,4–20,7 / 56,9–67,6 / 24,3–27,7 ms; nuevo 19,4–20,6 / 56,4–65,4 / 26,5–27,8 ms en ejemplo / 2000×6 / 500×1; el equipo iba más lento que en la referencia de v3.25.13, por eso el A/B).
- **Files**: `canvas/renderPathShape.ts`, `canvas/renderLayerBody.ts`, `tools/draw-stress/harness/{pixcheck,pixcheck2,alphaleak}.js` (nuevos), `tools/draw-stress/README.md`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (filas de renderPathShape y renderLayerBody; añadido harness en Dev Tools).**

### 3.25.14 — Export: la ayuda de «Capas (ZIP)» como línea de ayuda

**fix(ui)** — Con «Salida: Capas (ZIP)», la explicación bajo el selector usaba el estilo de etiqueta de sección (mayúsculas, espaciado). Ahora usa los mismos tokens que la línea de ayuda de «Super Riso ↗» (la descripción de `DiSelectorOption`: `TYPE.numericValue` + `dk(dark, T.muted, T.textDarkMuted)`, interlineado 1.4); no se crea ningún token nuevo. Texto: «Un PNG transparente por capa · numerados de abajo arriba» / «One transparent PNG per layer · numbered bottom to top» (también el tooltip de la opción).
- **Verificado** en el navegador: estilo calculado de la ayuda = el de la línea de Super Riso, en claro (Sora 10 px, 600, rgb(140,140,140), sin mayúsculas) y en oscuro (rgba(255,255,255,0.4)).
- **Files**: `topbar/DrawCaptureSection.tsx`, `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: N/A (sin archivos nuevos ni cambio de rol).**

### 3.25.13 — Refactor: renderLayerBody por debajo de 400 líneas

**refactor(render)** — Regla dorada 2 en el camino caliente del render, sin cambiar lógica («el llamador orquesta, módulos puros»). `renderLayerBody.ts` (~458 → ~300 líneas): el trabajo por forma pasa, copiado literalmente, a `renderPathShape.ts` (proyección del contorno con el pool, pixel art, tap, punto tapered, despacho a los pintores), `shapeWiggle.ts` y `moveTransformPreview.ts`. El bucle de formas solo los llama; las condiciones que no cambian dentro de una capa (puerta del Move, puerta del wiggle, parámetros de los pintores) se calculan una vez por capa.
- **Idéntico al píxel:** el arnés de la opción 3 (7 casos: ejemplo y estrés 2000×6 / 500×1, claro/oscuro, capas activas 0/2/3/5, zoom 0,6–2, sólido/transparente, HQ ×2) → 0 px y mismos SHA-256 (los mismos que en v3.25.6). Como esos casos no recorren todas las ramas movidas, 7 más con referencia sacada del código anterior (`git stash`): CINEMA con wiggle, con wiggle + pixel art, con pixel art (taps), la vista previa del Move (escena de ejemplo y textos), y la escena de textos `svg-diff` en claro y en oscuro con zoom → 0 px, mismos hashes. Ambos arneses validados con dos pasadas iguales antes del cambio (la primera pasada de textos difería por la carga de fuentes; referencia tomada con las fuentes ya cargadas).
- **CPU** (snapshot ×1, mediana de 7, escritorio; varias pasadas): ejemplo 7,8–8,2 → 7,5–7,8 ms; 2000×6 capas 38,0–38,8 → 34,9–42,5 ms (mediana ~37,7); 500×1 16,2–17,0 → 10,0–16,0 ms. Sin regresión.
- **Files**: `canvas/renderLayerBody.ts`, `canvas/renderPathShape.ts`, `canvas/shapeWiggle.ts`, `canvas/moveTransformPreview.ts` (nuevos), `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadidos renderPathShape, shapeWiggle, moveTransformPreview; fila de renderLayerBody).**

### 3.25.12 — Refactor: ExportPill por debajo de 400 líneas

**refactor(export)** — Regla dorada 2. `ExportPill.tsx` (484 → ~285 líneas) se parte por responsabilidad, sin cambiar comportamiento: `topbar/exportMenuParts.tsx` (cabecera de grupo, fila desplegable, separador) y `topbar/DrawCaptureSection.tsx` (el bloque «Captura» de DRAW: salida, fondo, encuadre, tamaños y sus manejadores). Las elecciones siguen en el estado de ExportPill: plegar «Captura» no las pierde, como antes.
- **Verificado byte a byte** con un arnés en el navegador (exportaciones reales de la UI, descarga interceptada, `Math.random` sembrado; escena de ejemplo, capa activa 3, zoom 0,8, marco A vertical fijo, viewport 1843×1206): antes vs después, idénticos los bytes de PNG Vista pantalla (papel), Vista alta calidad (liso), Formato A4 150 (transparente; y papel en oscuro), Dibujo completo 2048 (papel), los ZIP de Capas en Formato A4 150 y Dibujo completo 2048 (nombres y bytes de cada PNG) y el SVG; idéntico el HTML del menú en 9 estados (claro, oscuro y táctil simulado; PNG y Capas; los tres encuadres). El arnés se validó antes del cambio con dos pasadas iguales (la primera versión daba falsos positivos: el primer PNG tras cargar y el estilo de la animación del popover; corregido con una exportación de calentamiento y normalizando ese estilo).
- **Files**: `topbar/ExportPill.tsx`, `topbar/DrawCaptureSection.tsx`, `topbar/exportMenuParts.tsx` (nuevos), `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadidos DrawCaptureSection y exportMenuParts; fila de ExportPill).**

### 3.25.11 — Export «Capas (ZIP)»: un PNG transparente por capa

**feat(export)** — Para llevar el dibujo a After Effects: en la Captura de DRAW, «Salida: PNG / Capas (ZIP)».
- **Es el PNG transparente de siempre, una vez por capa:** mismas opciones de encuadre (Formato / Vista / Dibujo completo), mismos tamaños y tope de área, misma proyección viva (capa activa). Se reutiliza literalmente la función de render del PNG (`exportHandlers.ts` resuelve el encuadre una sola vez).
- **Capas:** las visibles con formas; ocultas y vacías fuera. Sin fondo. Nombres `<proyecto>_01.png`, `_02`… de abajo arriba (las capas no tienen nombre propio en Diorame). Un solo ZIP (Safari en iPad bloquea descargas múltiples): `<proyecto> capas.zip`. Una capa cada vez, liberando su lienzo antes de la siguiente.
- **Hallazgo — textura aleatoria por render:** `renderFrame` regenera el patrón de textura de la tinta (`shapePattern`, que `composeLayer` aplica a cada capa) con `Math.random` en cada snapshot. Sin más, cada capa del ZIP llevaría una textura distinta y la pila no igualaría ningún PNG. Solución: una semilla por exportación, la misma en el render de cada capa (`Math.random` sembrado solo durante el render síncrono y restaurado al acabar).
- **Test de aceptación (exportaciones reales de la UI, descarga interceptada):** componer los PNG del ZIP en orden con source-over frente al PNG transparente del mismo encuadre y tamaño con la misma semilla: **0 px distintos** en claro · Vista pantalla (7 capas, 1843×1206), oscuro · Vista alta calidad (3686×2412), claro y oscuro · Formato A4 150 con marco (1240×1754), oscuro · Dibujo completo 2048 con la capa 5 oculta y una capa 7 vacía (2048×1594, 6 PNG: las dos se saltan). Autocomprobación: los mismos PNG en orden inverso → 695 741 px distintos. Nombres `Paisaje_01…07.png`, ZIP `Paisaje capas.zip`, entradas sin recompresión, CRC de cada entrada correcto, directorio central válido; un ZIP `fflate` igual abre con `python -m zipfile -t`. PNG normal sin cambios (export de la UI = `renderDrawSnapshot` directo, 0 px) y SVG sin tocar (exporta).
- **Nota:** `fflate` se carga con `import()`, pero ya estaba en el bundle principal por la PNG-secuencia (`pngSequenceHandler.ts` lo importa estáticamente): el import diferido no separa nada. [POR CONFIRMAR en iPad: memoria con 10 capas a A4 300.]
- **Files**: `canvas/layersZip.ts` (nuevo), `canvas/exportHandlers.ts`, `topbar/ExportPill.tsx`, `i18n/dictionaries/{es,en}.ts`, `docs/ux-debt.md` (`ExportPill.tsx` ya pasa de 400 líneas: partir antes de la próxima adición), `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadido layersZip; filas de exportHandlers y ExportPill).**

### 3.25.10 — DRAW no repinta en reposo (idle-skip)

**perf(render)** — Para sesiones largas en directo (batería y calor del iPad): en DRAW el bucle rAF sigue vivo, pero solo llama a `renderFrame` si algo cambió (`canvas/idleGuard.ts`). GO explícito para tocar el bucle de `StrataCanvas.tsx`: una comprobación antes de la llamada, más crear/liberar el guard y marcarlo al restaurarse el contexto.
- **Inventario** (qué cambia en DRAW sin estado): nada depende del tiempo (wiggle, partículas, cámara en mano, marcador POI y tick de cámara son de CINEMA; Super Riso no se aplica en DRAW; el throttle de 8 ms solo actúa al dibujar). Por refs: trazo en vivo y vista previa del Move → entrada en `window` + longitud del trazo. Asíncrono: papel/grunge/grano (identidad, asignados en `onload`) y fuentes (`loadingdone`). Entorno: tamaño/DPR, `visibilitychange`/`pageshow`, contexto restaurado. Siempre: exportando (el MP4 de DRAW graba el lienzo vivo), flipbook reproduciendo, CINEMA.
- **Regla:** pinta si hubo cambio en los últimos 500 ms **o** si hay un cambio más nuevo que el último frame pintado (con solo la gracia, un frame de más de 500 ms se saltaría el cambio).
- **Interruptor sin deploy:** `?idle=0` lo apaga y se recuerda; `?idle=1` lo enciende. HUD `?perf=1`: «renders/s» e «idle-skip on/OFF».
- **Falso diagnóstico descartado:** en la primera ronda un cambio de tema dejó el lienzo distinto de un repintado forzado (929 173 px) y la carga parecía no determinista. No era el guard: el panel del navegador estaba oculto y el rAF congelado (contador de renders parado en 5 con `dark: true` y el píxel sin cambiar); sin ticks no pinta nada, con o sin guard. Con el rAF a 60: 0 px en ambas direcciones. Hipótesis de recurso asíncrono tardío comprobada y descartada: arranque en frío sin entrada → 0 px; las texturas se asignan en `onload`; una carga de fuente despierta 13 renders (`loadingdone`).
- **Verificado** (escritorio, escena de ejemplo, rAF a 60, oráculo «repintar no cambia nada»: tras cada acción el lienzo cambió y un repintado forzado da 0 px distintos): abrir `.dior`, cambio de capa, tema claro→oscuro y oscuro→claro, zoom (rueda), pan (botón central), paleta, añadir forma, deshacer, rehacer, marco de formato (alta, 4:3 vertical, quitar), «Centrar vista», guía, ocultar/mostrar UI, redimensionar (1843×1206 → 1366×1024), volver desde otra pestaña real, restaurar el autoguardado. Reposo: 0 renders en 4 s con 62 ticks de rAF, y 0 en 10 s. **Primer trazo tras 10,5 s de reposo:** empieza exactamente en su primer punto (−150, −80), 2 renders en los dos frames tras el `pointerdown`, el trazo en vivo se ve antes de soltar (7 727 px). Interruptor: `?idle=0` → 57 renders/s en reposo y persiste sin el parámetro; `?idle=1` → 0. Exportaciones: no pasan por el bucle (`renderFrame` solo se llama en `drawSnapshot`, `animationExportRender` y el bucle), salida sin cambios. [POR MEDIR: batería/temperatura y renders/s en iPad.]
- **Files**: `canvas/idleGuard.ts` (nuevo), `StrataCanvas.tsx` (bucle rAF), `viewport/PerfHud.tsx`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadido idleGuard; filas de StrataCanvas y PerfHud; secuencia de fases).**

### 3.25.9 — Export PNG «Dibujo completo»

**feat(export)** — Tercera opción de encuadre del PNG de DRAW: **Formato** (solo con marco) · **Vista** · **Dibujo completo**. Por defecto, Formato si hay marco; si no, Vista. «Encuadre» se muestra ahora siempre en DRAW.
- **Área:** la caja de toda la tinta visible con la **proyección viva** (capa activa, como Vista y Formato), capas ocultas fuera, + 4 % del lado largo (mín. 32) por lado (`canvas/drawingBounds.ts`, archivo propio; el pipeline no cambia). Se renderiza con `renderRectSnapshot`, la misma receta que Formato.
- **Tamaños por lado largo:** 2048 · 3000 · 4096 px, con los px reales de la caja actual; mismo tope de área (18 MP escritorio / 9 MP táctil) y misma nota «demasiado grande para este dispositivo». Nada visible → fila desactivada «Nada visible que exportar». Los tres fondos funcionan igual.
- **Verificado** (escritorio, escena de ejemplo, capa activa 3, capa 6 oculta, marco 3:4 activo): la caja (4336×3375 de mundo) contiene lo que queda fuera del marco; PNG 2048×1594 con la tinta a 75–76 px de los cuatro bordes (≈ 4 %: sale entera). Frente a un render de Vista con zoom en que cabe todo (rejilla 64×50, transparente): diferencia media 1,87 / 255; desplazado 1 % → 5,72. Capas ocultas: ocultar la capa 0 encoge la caja; todas ocultas o vacío → null y la fila desactivada. Táctil simulado: 4096 × 3188 desactivado con la nota. Fondos: papel (esquina 248), liso (255), transparente (alfa 0). Vista (1843×1206; HQ 3686×2412) y Formato (iPad 2048×2732) sin cambios.
- **Coste:** medir la caja pinta cada capa (`getLayerBoundingBox`): ~0,5 s en la escena de ejemplo en escritorio, al elegir el modo y otra vez al exportar. [POR MEDIR en iPad.]
- **Files**: `canvas/drawingBounds.ts` (nuevo), `canvas/formatSnapshot.ts`, `canvas/exportHandlers.ts`, `topbar/ExportPill.tsx`, `utils/formatExport.ts`, `i18n/dictionaries/{es,en}.ts`, `docs/ux-debt.md` (quitado «Dibujo completo»), `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadido drawingBounds; filas de formatSnapshot, formatExport, exportHandlers, ExportPill).**

### 3.25.8 — Formato 4:3 / 3:4

**feat(draw)** — Nuevo formato del marco: **4:3** (horizontal) / **3:4** (vertical), con orientación como A y 16:9. Orden en el menú: Libre · A · 16:9 · 4:3 · 4:5 · 1:1 (tooltip «4:3 horizontal · 3:4 vertical (pantalla del iPad)»).
- **Export PNG:** 1600×1200, 2732×2048 (nativo del iPad), 4096×3072 (12,6 MP: por encima del tope táctil de 9 MP, solo escritorio); en vertical se giran los lados. Nombres por el lado largo («1600 px», «iPad · 2732 px», «4096 px»), válidos en las dos orientaciones.
- **Carga:** `sanitizeFormat` acepta `4:3` por la lista `FORMAT_TYPES`; un `.dior` antiguo (sin `format`, o con los otros tipos) carga igual que antes; un tipo desconocido (`3:4`) → sin marco.
- **Verificado** (escritorio): orden del menú; 4:3 → proporción 1,3333, vertical → 0,75; ejemplo antiguo sin `format` → sin marco; presets en el menú; export «iPad · 2732 px» en vertical → PNG 2048×2732; tope táctil simulado: 4096 desactivado; saneo 4:3 h = w·3/4 y 3:4 h = w·4/3.
- **Files**: `types/strataTypes.ts`, `utils/formatFrame.ts`, `utils/formatExport.ts`, `viewport/FormatPill.tsx`, `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (filas de FormatPill y formatExport).**

### 3.25.7 — Formato en DRAW: export PNG del marco y puente a Super Riso

**feat(export)** — Segunda mitad del Formato (C2; solo PNG).
- **Encuadre:** con marco, la Captura de DRAW ofrece «Formato / Vista» (Formato al abrir el menú). Formato = exactamente el rect del marco con la **proyección viva** (la cámara de la capa activa; las demás capas con su paralaje en pantalla). Vista = como antes (pantalla / alta calidad).
- **Tamaños por formato** con sus px reales: A → A4 150/300 ppp, A3 200/300 ppp; 16:9 → Full HD, 4K; 4:5 → 1080×1350, 2160×2700; 1:1 → 1080, 2048, 4096 (la orientación gira los lados). **Tope de área:** 18 MP en escritorio (A3 300 entra), 9 MP en táctil (iPad: A4 300 / A3 200); los que no caben salen desactivados. Antes de renderizar se prueba que el lienzo se pueda dibujar: si no, error en vez de un PNG vacío.
- **Super Riso ↗:** con marco, `drawView` = el rect del marco; el protocolo no cambia.
- **Cambio de tipo/orientación del marco:** conserva el centro y se dimensiona al 88 % de la vista actual (antes conservaba el lado largo: un A apaisado girado a vertical quedaba más alto que la pantalla).
- **Verificado** (escritorio, escena de ejemplo, capa activa 3): A4 150 → PNG 1240×1754. Contenido frente al recorte del marco en un render de la vista (rejilla 62×87, fondo transparente): diferencia media 2,7 / 255; con el recorte desplazado 1 % → 5,3, 5 % → 13,8, y con la proyección de la capa 0 → 16,1 (usa la proyección viva). «Vista» sigue dando 1843×1206. Puente con la pestaña del Lab simulada: `drawView` = rect del marco, mismo origen. Tope táctil por script (`maxTouchPoints` 5): A3 300 y 4096² desactivados. El autoguardado restaura el marco y al cargar «Centrar vista» lo encuadra. [POR CONFIRMAR en iPad: memoria de A4 300 / A3 200.]
- **Fuera de alcance** hasta después del evento (→ `docs/ux-debt.md`): SVG Formato, «Dibujo completo», recorte del MP4 de DRAW, no repintar en reposo, caché de capas.
- **Files**: `utils/formatExport.ts`, `canvas/formatSnapshot.ts` (nuevos), `canvas/exportHandlers.ts`, `topbar/ExportPill.tsx`, `hooks/useSuperRisoExport.ts`, `utils/formatFrame.ts`, `viewport/FormatPill.tsx`, `i18n/dictionaries/{es,en}.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadidos formatExport, formatSnapshot; filas de ExportPill, exportHandlers, useSuperRisoExport).**

### 3.25.6 — DRAW: proyección sin un objeto por punto

**perf(render)** — Primera palanca de rendimiento para sesiones largas (opción 3 de las medidas con `tools/draw-stress`): el bucle de capa proyectaba cada punto de cada forma en cada frame creando dos objetos por punto.
- **`createProjectInto`** (`transformPoint.ts`): la misma aritmética, expresión por expresión, escrita en un objeto del llamador. `createTransformPoint` lo envuelve: el resto de usos no cambia.
- **`renderLayerBody.ts`**: proyección del contorno con un objeto de trabajo y un pool de puntos reutilizado entre formas y frames. Las líneas uniformes ya no proyectan el contorno (pintan su espina; del contorno solo se leía la longitud y la opacidad, que es la de la capa).
- **Idéntico al píxel:** `renderDrawSnapshot`, `Math.random` sembrado, 7 casos (escena de ejemplo y estrés 2 000 × 6 capas y 500 × 1 capa; claro y oscuro; capas activas 0/2/3/5; zooms 0,6–2; fondo sólido y transparente; HQ ×2): **0 píxeles distintos** en los 7, mismos SHA-256. Determinismo: dos pasadas antes del cambio, mismos hashes. Autocomprobación: el mismo render con pan +0,01 px da 227 558 px distintos.
- **CPU** (`renderDrawSnapshot` ×1, 1366×1024, mediana de 7, escritorio): ejemplo 31,9 → 22,3 ms (−30 %); 2 000 × 6 capas 135,9 → 82,0 ms (−40 %); 500 × 1 capa 37,5 → 25,2 ms (−33 %). Incluye la creación de los lienzos del snapshot; el frame vivo no se pudo medir con fiabilidad (panel del navegador estrangulado). [POR MEDIR en iPad con `?perf=1`.]
- **Files**: `canvas/transformPoint.ts`, `canvas/renderLayerBody.ts`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (filas de transformPoint y renderLayerBody).**

### 3.25.5 — Formato en DRAW: marco guía del encuadre

**feat(draw)** — Para grabación gráfica en directo: un marco de formato anclado al mundo, con lo de fuera atenuado.
- **Formatos:** A (√2), 16:9, 4:5 (solo vertical), 1:1; orientación para A y 16:9. Botón propio en la píldora de abajo a la izquierda (`FormatPill`), menú con Libre / formatos / orientación / «Ajustar a la vista» / «Quitar». Un marco nuevo ocupa ~88 % de la vista.
- **Paralaje (opción A):** el marco vive en el plano de la capa activa (escala 1: `camera.z` sigue a la capa activa). Las otras capas se desplazan ~3 % por capa respecto al origen; el export usará la proyección viva.
- **«Centrar vista»** (pill, toque de Espacio, tras cargar): con marco, lo encuadra (margen 6 %, zoom 0,5–3); sin marco, igual que antes. El reducer conoce el tamaño del lienzo: `viewportSize` en el estado, por un `ResizeObserver` en `ControlsV2` (no se serializa).
- **Pan en espacio mundo:** `|pan| ≤ MAX_PAN · zoom` en rueda, pellizco y arrastre (antes ±1500 px de pantalla: a zoom 3 el centro no pasaba de ±500 de mundo y las esquinas de un marco ajustado a zoom ~0,6 eran inalcanzables). Solo cambia el límite, no el orden ni el timing de los handlers.
- **Persistencia:** `format` es estado de vista (nunca en `HistorySnapshot`), marca `isDirty`, va en `.dior` (`diorPayload`) y en el autoguardado; `LOAD_PROJECT` lo sanea (ausente → sin marco, nunca el del proyecto anterior). `CLEAR_CANVAS` lo quita; duplicar lo conserva. `dior-render.js` intacto (`frameOf` sigue midiendo la tinta).
- **Overlay:** `drawFormatFrame.ts`; oculto con la UI oculta, al exportar y en CINEMA.
- **Verificado** (escritorio, escena de 500 trazos): marcos 16:9 y A con atenuado; reducer/utils por script (proporciones, 88 %, orientación, saneo, carga con/sin marco, borrar, duplicar, undo); «Centrar vista» vuelve a zoom 0,59 con el marco centrado; a zoom 3 el pan llega a ±4 500 px (±1 500 de mundo) y alcanza las esquinas (±1 271, ±899). [POR CONFIRMAR: modo oscuro e iPad.]
- **Files**: `utils/formatFrame.ts`, `canvas/drawFormatFrame.ts`, `viewport/FormatPill.tsx` (nuevos), `StrataContext.tsx`, `StrataCanvas.tsx` (3 clamps), `renderPipeline.ts` (1 llamada), `ControlsV2.tsx`, `ResetViewPill.tsx`, `types/strataTypes.ts`, `diorPayload.ts`, `useAutoSave.ts`, `design-system/icons.ts`, `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadidos FormatPill, drawFormatFrame, formatFrame).**

### 3.25.4 — Herramienta de estrés de DRAW (`?perf=1`)

**chore(perf)** — Antes de construir el Formato de DRAW para una grabación gráfica en directo, medir si DRAW aguanta sesiones largas.
- **Escenas:** `tools/draw-stress/generate.mjs` (ver §10 Dev Tools). Se generan en local; no van a `public/`.
- **HUD `?perf=1`** (`viewport/PerfHud.tsx`): fps medio y p95 del intervalo (5 s), huecos > 50 ms, formas, clon del autoguardado. rAF propio: el bucle de StrataCanvas no se toca.
- **Por qué importa:** DRAW repinta todas las formas de todas las capas visibles en cada rAF, sin caché por capa ni salto en reposo, y el clon del autoguardado es síncrono y lineal en formas. Umbrales: ≥ 50 fps con 2 000 trazos, ≥ 30 con 5 000. Si fallan, las salidas (caché de capas, no repintar en reposo) son núcleo: GO explícito.
- **Hallazgo:** con contornos en float completo (como guarda la app) 5 000 trazos de pincel pesan ~66 MB: un `.dior` así no se podría abrir (límite 50 MB). [POR CONFIRMAR con un archivo real de sesión larga.]
- **Files**: `viewport/PerfHud.tsx` (nuevo), `ControlsV2.tsx`, `tools/draw-stress/*` (nuevo), `.gitignore`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated (añadidos PerfHud y draw-stress).**

### 3.25.3 — Aviso de cambios sin guardar al abrir un archivo

**fix(open)** — Abrir (botón), arranque desde el sistema (`file_handlers`) y soltar un archivo sustituían el proyecto sin avisar. Las tres vías acaban en `useSaveLoad.handleLoadProject`, que ahora es la única guarda.
- **Orden:** primero se valida el contenido (inválido → `toast.load.notProject`, sin diálogo, proyecto intacto); después, si `isDirty`, pregunta; si no, carga directo (un documento recién abierto y vacío no está sucio: sin diálogo).
- **Diálogo** (`SaveDialogsV2`, `variant="alert"`, EN/ES `modal.openUnsaved.*`): «Cambios sin guardar» / «Abrir este archivo sustituirá tu dibujo actual.» con *Guardar antes* · *Abrir igualmente* · *Cancelar*. *Guardar antes* lanza el Guardar normal (sobrescribe si hay handle, si no «Guardar como»; la pregunta de lienzo vacío y la del nombre siguen aplicando) y carga **solo si el guardado tuvo éxito**: `useOpenPrompt.afterSave` lo ejecuta `performSave` tras `PROJECT_SAVED` y se descarta si el selector se cancela, falla la escritura o se cierra una pregunta.
- **`handleLoadProject(file, handle, onLoaded)`:** `onLoaded` (cierra el Welcome) corre solo cuando el archivo de verdad se cargó, también tras responder el diálogo; lo usan el drop, el arranque desde el sistema y «Cargar archivo» del Welcome.
- **¿Hay red de seguridad?** No: el autoguardado (`useAutoSave`) escribe el proyecto ABIERTO con `isDirty`; tras cargar, la siguiente edición lo sobrescribe en ~1,5 s y `Guardar` lo borra. No sirve de recuperación al abrir otro archivo.
- **Huecos de `isDirty`:** los de FX y cámara ya estaban cerrados (v3.20.7). Cerrado ahora: `UNDO` y `REDO` no marcaban sucio (guardar, deshacer y abrir otro archivo perdía el cambio sin aviso); una línea cada uno en el reducer. No quedan huecos conocidos.
- **Verificado en navegador** (picker de guardado simulado, sin diálogos nativos): inválido sin diálogo; limpio carga directo; sucio pregunta; *Cancelar* no carga; *Abrir igualmente* carga; *Guardar antes* escribe y luego carga; cancelar la pregunta de lienzo vacío no carga ni escribe. tsc y build en verde.
- **Files**: `hooks/useOpenPrompt.ts` (nuevo), `hooks/useSaveLoad.ts`, `modals/SaveDialogsV2.tsx`, `modals/WelcomeModalV2.tsx`, `App.tsx`, `StrataContext.tsx` (`UNDO`/`REDO`), `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated.**

### 3.25.2 — Arrastrar y soltar un .dior para abrirlo

**feat(open)** — Soltar un archivo sobre la ventana lo abre por el mismo camino que Abrir (`useSaveLoad.handleLoadProject`): mismo `FileReader`, misma validación por contenido (`toast.load.notProject`, proyecto intacto) y mismos `.dior` / `.dior.json` / `.json`. **Abrir no tiene confirmación de cambios sin guardar** (ni el botón ni el arranque desde el sistema), así que el drop tampoco: abrir sustituye el proyecto, el autoguardado cubre el resto.
- **`hooks/useFileDrop.ts`** (nuevo, nivel ventana, fuera de StrataCanvas y del pipeline): solo reacciona si `dataTransfer.types` incluye `"Files"`; los drags internos (capas, paleta: dnd-kit, por pointer events) no llevan `Files` y ni se tocan. `preventDefault` siempre en dragover/drop de archivos (si no, el navegador navega al archivo y se pierde el trabajo). Sin filtro por MIME (en iOS llega vacío); primer archivo, el resto se ignoran. Contador de dragenter/dragleave contra el parpadeo sobre hijos; Escape y `dragend` ocultan.
- **`modals/FileDropOverlay.tsx`** (nuevo): pantalla completa, tokens del design system claro/oscuro, `pointer-events: none` (no interfiere con el dibujo), texto `drop.openProject` EN/ES.
- **Puerta:** `canDrop()` bloquea con cualquier `[aria-modal="true"]` abierto salvo el Welcome (donde soltar también carga y lo cierra) y durante un export; fuera, el drop sigue con `preventDefault` y `dropEffect = 'none'`. `handleLoadProject` gana un 3.er parámetro opcional `onLoaded` para cerrar el Welcome solo si el archivo era válido.
- **Verificado en navegador (eventos sintéticos):** `.dior` v2 y `.dior.json` sin tipo cargan; un PNG da el toast y el Welcome sigue abierto; varios archivos usan el primero; texto arrastrado y diálogo abierto no muestran overlay; Escape lo oculta; drawing intacto. tsc y build en verde.
- **[POR CONFIRMAR] en iPad real (Moisés):** ver nota de cierre.
- **Files**: `hooks/useFileDrop.ts`, `modals/FileDropOverlay.tsx` (nuevos), `App.tsx`, `hooks/useSaveLoad.ts`, `i18n/dictionaries/{es,en}.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated.**

### 3.25.1 — Abrir .dior en iPad (sin `accept` en Apple táctil)

**fix** — En Safari/PWA de iPadOS los `.dior` salían en gris en el selector de Abrir: iOS WebKit traduce `accept` a UTIs, `.dior` no tiene UTI y, junto a `.json`, solo `.json` queda seleccionable (renombrar a `.json` funcionaba). `"*/*"` no vale: en iOS deja todo en gris.
- **`utils/appleTouch.ts`:** `isAppleTouchWebKit()` (`/iPad|iPhone|iPod/` o Macintosh con `maxTouchPoints > 1`) y `diorAccept()`: `undefined` en Apple táctil, `DIOR_ACCEPT` en el resto (escritorio sin cambios). Lo usan los dos `<input type="file">` que abren proyectos: `DocumentPill` (Abrir) y `WelcomeModalV2` («Cargar archivo»). En Chromium de escritorio manda `showOpenFilePicker` (`pickOpenFile`), el input es solo fallback.
- **Validación por contenido** (`useSaveLoad.handleLoadProject`): sin `accept` llega cualquier archivo; si no es JSON con `shapes[]` sale el toast `toast.load.notProject` («This file isn't a Diorame project» / «Este archivo no es un proyecto de Diorame») y el proyecto actual queda intacto. Siguen válidos `.dior`, `.dior.json` y `.json`. Un fallo posterior (reducer) mantiene el toast genérico.
- **iOS/iPadOS no soporta `file_handlers`:** «Abrir con Diorame» desde Archivos es imposible allí; la vía es Abrir dentro de la app.
- **Arrastrar y soltar:** no existía; implementado en 3.25.2.
- **[POR CONFIRMAR]:** en el iPad real (lo valida Moisés tras el push, pestaña privada para saltarse el SW).
- **Files**: `utils/appleTouch.ts` (nuevo), `DocumentPill.tsx`, `WelcomeModalV2.tsx`, `hooks/useSaveLoad.ts`, `i18n/dictionaries/en.ts` y `es.ts`, `version.ts`, `package.json`.

### 3.25.0 — Modal del tour en vídeo para el usuario nuevo

**feat** — La primera vez que un usuario nuevo pulsa «Empezar a dibujar» sale `TourModalV2` (`modals/`): portada local y, solo al pulsar play, un iframe `youtube-nocookie.com` (autoplay, `rel=0`, `playsinline`). Cierra con X, Esc o clic fuera; el iframe se desmonta y el foco vuelve al canvas. El modal de capas/onboarding espera a que cierre (`useTourOpen`).
- **Primera vez (`utils/tourFirstRun.ts`):** flag `diorame-tour-seen`, marcado al ABRIR (no al reproducir). Es usuario previo (se marca sin mostrar) si existe `diorame-visited`, `diorame-layers-tooltip-seen` o `diorame-onboarding-seen` (leídos UNA vez al cargar el módulo: la app escribe `visited` en el primer trazo), si hay autosave o si `localStorage` falla. Restaurar autosave, abrir un `.dior` y cargar el ejemplo usan otras salidas y no lo abren (`WelcomeModalV2` recibe `onStart` solo para «Empezar a dibujar»).
- **Facade:** nada de YouTube se pide antes de play (comprobado: 0 peticiones). Portadas `public/tour/tour-{es,en}.webp` (960×540, ~37 KB, del `maxresdefault` de cada ID), precacheadas con `tour/*.webp` en `globPatterns`. Sin red (`navigator.onLine`, evento `offline` o 12 s sin `load`): mensaje corto + enlace a YouTube.
- **Service worker:** sin regla para `youtube-nocookie.com`: el iframe es navegación de otro origen, fuera del alcance del SW (no se intercepta ni se cachea). No hay CSP ni cabeceras en el repo.
- **Límite:** con el foco dentro del iframe, Esc no llega a la página; X y clic fuera siguen cerrando.
- **Analytics:** `tour_video` (`shown` / `played`), `docs/analytics.md`.
- **[POR CONFIRMAR]:** autoplay y pantalla completa del iframe en la PWA de iPad (no probado en dispositivo).
- **Files**: `utils/tourFirstRun.ts`, `modals/TourModalV2.tsx`, `public/tour/*` (nuevos), `constants/videos.ts`, `App.tsx`, `WelcomeModalV2.tsx`, `OnboardingOverlayConnected.tsx`, `analytics.ts`, `i18n/dictionaries/en.ts` y `es.ts` (`modal.tour.*`), `vite.config.ts`, `version.ts`, `package.json`.

### 3.24.2 — Tour por la interfaz en el modal de bienvenida

**feat** — El enlace del modal pasa a ser el tour de la interfaz (1:50) según el idioma activo («Tour por la interfaz (2 min)» / «Interface tour (2 min)»), en su propia línea sobre `@dumaker · Ko-fi`: junto a ellos no cabe en los ~282 px útiles. Se elimina por completo el tutorial antiguo (desactualizado). Solo enlace `target="_blank"`, sin iframe ni embed: el modal no depende de la red.
- **Sin analytics:** `welcome_modal` es un evento único por sesión (cargar ejemplo, restaurar, cerrar), no hay patrón de clic en enlaces.
- **Files**: `constants/videos.ts` (nuevo), `WelcomeModalV2.tsx`, `i18n/dictionaries/en.ts` y `es.ts` (clave `modal.welcome.tutorial`), `version.ts`, `package.json`.

### 3.24.1 — Deshacer/rehacer ya no descoloca ocultas, fijadas ni foco

**fix** — Ocultar y fijar guardan posiciones y no están en el snapshot (contrato híbrido, intacto): al deshacer o rehacer eliminar, acoplar, duplicar, añadir, subir/bajar o arrastrar una capa, apuntaban a otra capa. `utils/remapViewLayers.ts` las reasigna por contenido (id de forma) en UNDO y REDO; si no se encuentra el contenido, conserva el índice mientras exista.
- **Desviación:** `ADD_LAYER`, `DUPLICATE_LAYER` y `DELETE_CURRENT_LAYER` no desplazaban `focusTargetLayer` (el foco de DoF quedaba en otra capa ya al hacer la operación, sin deshacer). Ahora lo desplazan (`shiftFocusLayer`); si se borra la capa enfocada, el foco pasa a libre (-1).
- **Límites:** una capa oculta o fijada que se borra o se acopla y se deshace vuelve visible/sin fijar; una capa vacía conserva su índice; deshacer un duplicado con el clon oculto oculta la capa que ocupe ese índice.
- **Verificado** con el reducer real y su historial (operación → deshacer → rehacer → deshacer × 9 operaciones, doble acoplado) y en la app (borrar con el botón + Ctrl+Z). Deshacer un trazo no mueve nada; ocultar/fijar no crea paso; los fotogramas de animación se mantienen.
- **Files**: `utils/remapViewLayers.ts` (nuevo), `StrataContext.tsx`, `REFERENCE.md`, `docs/ux-debt.md`, `version.ts`, `package.json`.

### 3.24.0 — Acoplar abajo (Merge down)

**feat** — Botón tras Duplicar en el riel y en el panel abierto, y Shift+M: la capa activa pasa a la de abajo y se ve igual. Reglas en §6 «Merge Down»; consumidores en §10 «Isolated Groups».
- **`Shape.group`:** la goma, el dentro y el detrás de la capa acoplada solo actúan sobre ella (`canvas/renderShapeRun.ts`, `svgGeometry.ts`); lo dibujado después actúa sobre toda la capa.
- **Paralaje de DRAW [VERIFICADO]:** cambiar solo el `zIndex` desplaza las formas ~3 % por capa (60 582 px distintos en la escena de prueba). La capa acoplada y las de encima se reescalan para seguir en su sitio con la cámara en la capa acoplada. Es una desviación consciente de «solo baja el `zIndex`».
- **Verificado en Chrome de escritorio:** capa comparada con B activa antes de acoplar: Δ ≤ 2/255 en ≤ 513 px de 1,4 M en goma, dentro y detrás (dos renders del mismo estado ya difieren Δ1 en 107 px). Controles: sin grupos 29 213 px, sin reescalar 60 582 px. Grupos anidados, goma y dentro nuevos sobre el conjunto, undo/redo, `.dior`, HQ ×2 y SVG (svg-diff, 0 px estructurales, T26–T28 nuevos). `text-check` sin cambios. Sin grupos: mismos bytes y mismo tiempo.
- **[POR CONFIRMAR]:** coste en iPad de la pasada por grupo; prueba en el Lab real, que importa `dior-render.js` de producción (probado el módulo local).
- **Files**: `utils/mergeLayers.ts`, `hooks/useMergeLayerDown.ts`, `canvas/renderShapeRun.ts` (nuevos), `canvas/renderLayerBody.ts`, `canvas/svgGeometry.ts`, `canvas/transformUtils.ts`, `canvas/pickLayerAtPoint.ts`, `StrataContext.tsx`, `layers/LayersPanel.tsx`, `hooks/useKeyboardShortcuts.ts`, `utils/keyboardShortcuts.ts`, `design-system/icons.ts`, `i18n/dictionaries/{es,en}.ts`, `types/strataTypes.ts`, `tools/svg-diff/cases.ts`, `REFERENCE.md`, `docs/ux-debt.md`, `version.ts`, `package.json`.

### 3.23.0 — Exportar › Super Riso ↗: del DRAW al Lab con su vista

**feat** — Una opción más en el menú Exportar de DRAW («Super Riso ↗ · Imprimir en riso, fotocopia o stencil · exportar en alta»): un clic abre el Lab (v22.9) con el dibujo y el encuadre que se ve en pantalla, sin guardar en disco ni tocar el archivo enlazado.
- **Puente (§8):** `.dior` en memoria (`buildDiorData`, el mismo payload que Guardar, sin subir `meta.version`) + `drawView` (rectángulo de mundo visible, en coordenadas de `frameOf`). `window.open` dentro del gesto, `ready` → `image` → `received`, siempre con el origen exacto del Lab. Sin respuesta en 8 s (popup bloqueado, PWA de iPad sin `opener`) → toast con «Descargar .dior». Pestaña reutilizable (mismo nombre `superriso`), con sondeo a los 2,5 s si no recarga. Vacío → aviso y cierre de la pestaña abierta.
- **`frameOf` devuelve también `{x0, y0}`** (contrato de `dior-render.js`, ampliado sin romper `{width, height}`): el Lab convierte `vista = drawView − (x0, y0)`.
- **Desarrollo:** `VITE_SUPER_RISO_LAB_URL` apunta el menú a un Lab local.
- **Verificado en Chrome de escritorio** (build + Lab en localhost): zoom y paneo en DRAW → Super Riso ↗ → el Lab abre ese encuadre («Vista»; mismo aspecto 3384×1309 y los elementos caen en la misma posición relativa) → «Sin efecto» → A4 300 ppp = 3508×1356; «‹ Diorame» cierra la pestaña del Lab. Popup bloqueado simulado → toast + descarga de `Paisaje.dior` (formato 2, `meta.version` 0, 2369 formas). **Pendiente (Moisés):** PWA en iPad.
- **Trampas:** el panel del navegador integrado navega la misma pestaña en `window.open` (sin `opener`), no sirve para probar el puente; y un Chrome que ya visitó `localhost:4173` sirve el service worker viejo hasta desregistrarlo.
- **Files**: `utils/superRisoBridge.ts`, `utils/diorPayload.ts`, `hooks/useSuperRisoExport.ts` (nuevos), `hooks/useSaveLoad.ts`, `topbar/ExportPill.tsx`, `canvas/diorRender.ts`, `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`. **REFERENCE.md §10 sync: updated.**

### 3.22.4 — Stencil: los poros ya no atraviesan la pintura cargada

**fix(fx)** — Port 1:1 de lab v22.8 en FS_SPRAY: la pintura cargada rellena los poros de «pared» (factor `.9·(1-smoothstep(.45,.9,dens))` en vez de `.9-.45·smoothstep(1,1.3,dens)`). Causa real: los poros de «pared» (`pores()`, se abren por encima de ~7,5 px/mm: pantallas anchas, HiDPI y exportaciones a 300 ppp) atravesaban la pintura cargada; no era la densidad ni un fallo de port. Retira `STENCIL_LIVE_MAX_PXMM` de 3.22.3 (parche del síntoma: ocultaba las motas en vivo pero no en exportaciones y costaba nitidez). **Files**: `superRiso/shadersStencil.ts`, `superRiso/stencilParams.ts`, `superRiso/frame.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.22.3 — Stencil: sin motas claras en el negro en pantallas grandes (superado por 3.22.4: el tope se retiró)

**fix(fx)** — Con el soporte «pared» y todo el spray a cero, las zonas negras mostraban puntos claros de tamaños variados en lienzos anchos o HiDPI (no en el Lab). Causa medida: los poros de la pared (`pores()` en FS_SPRAY) solo se abren por encima de 7,5 px/mm y atraviesan la pintura; la vista del Lab no pasa de 6,9 px/mm y Diorame, a resolución de pantalla, sí (2560 px = 10,67). El Lab a 10,67 px/mm pinta las mismas motas: no era un fallo de port (shaders y uniforms idénticos). Arreglo: el render vivo de Stencil se limita a 7,5 px/mm (`STENCIL_LIVE_MAX_PXMM`, `stencilParams.ts`; `frame.ts` lo pasa solo en vivo). Por debajo de ese ancho (≈ 1800 px a resolución máxima) nada cambia; por encima, la simulación va a 1800 px de ancho y se amplía. Exportaciones sin tope (como las del Lab: a alta resolución los poros vuelven). Riso y Fotocopia intactos. **Verificado** en 2560×1600, escena de ejemplo, «Retrato en muro» con el spray a cero: mismo recorte, 4,4 % de píxeles con mota antes → 0 % después (igual que el soporte papel). **Files**: `superRiso/stencilParams.ts`, `superRiso/frame.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.22.2 — Guardar: el nombre escrito en el diálogo manda

**fix(save)** — Si en el picker (Guardar con nombre cambiado, Guardar como, primer Guardar) se escribe un nombre distinto del sugerido, `state.projectName` pasa a ser ese nombre (`diorNameFromFile`: sin `.dior` ni sufijo « (YYYY-MM-DD HH-mm)») y es también el nombre enlazado al handle: campo y archivo coinciden y el siguiente Guardar sobrescribe sin picker. Duplicar no abre picker; su primer Guardar sí y entra por el mismo camino. Verificado con picker simulado: sugerido «Y», devuelto «Z (2026-10-31 11-30).dior» → campo «Z» → Guardar sin picker. **Files**: `hooks/useSaveLoad.ts`, `utils/projectMeta.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.22.1 — Guardar: nombre nuevo = archivo nuevo

**fix(save)** — Con un `.dior` enlazado, cambiar el nombre y pulsar Guardar sobrescribía el archivo con el nombre antiguo. Criterio Photoshop/Affinity/Krita: el original nunca se toca sin pedirlo (detalle en §8).
- Fuente de verdad: `state.projectName` (documento) frente al nombre con el que se enlazó el handle; no se compara con `handle.name`.
- Nombre cambiado → picker con `suggestedName` = nombre nuevo y `startIn` = handle actual; confirmar enlaza el nuevo; cancelar no guarda nada. Sin FS Access, la descarga usa el nombre del campo.
- Botón partido Guardar + ▾ en un solo control; menú con Guardar (Ctrl+S), Guardar como… (Ctrl+Shift+S, nuevo), Duplicar. Tooltip de Guardar según el estado.
- **Verificado en Chromium** (pickers y archivos simulados en memoria): abrir → nombre igual = sobrescribe sin picker; cambiar nombre → picker con el nombre nuevo y `startIn` = original, existen los dos archivos y el original queda byte-idéntico; Guardar otra vez = sobrescribe el nuevo sin picker; cambiar nombre y cancelar = 1 picker, nada escrito, nombre intacto; sin API → descarga con el nombre del campo. **Pendiente:** el picker real y el aspecto del botón en tema oscuro/iPad los valida Moisés.
- **Files**: `utils/projectFile.ts`, `hooks/useSaveLoad.ts`, `hooks/useKeyboardShortcuts.ts`, `utils/keyboardShortcuts.ts`, `ControlsV2.tsx`, `topbar/DocumentPill.tsx`, `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.22.0 — Super Riso Lab v22: bordes del rotulador y `.dior` en el Lab

**feat** — Tres piezas del Lab v22.
- **Fotocopia · bordes del rotulador (port 1:1, `xerox-v21-a-v22.diff`):** el final de cada pasada contra el contorno se calcula en cada píxel (distancia con signo desde el gradiente de la máscara), mezclado al 90 % con el corte biselado original. Causa: el corte a escuadra donde el eje del trazo cruzaba el contorno dibujaba una escalera del ancho del rotulador en contornos oblicuos y curvos. No era una regresión: v3.20.1 la tenía igual (medido a ×4 con los mismos parámetros, worktree de v3.20.1 frente a v3.21.0). Los seis `FS_X*` coinciden con el Lab v22. Verificado: escena de ejemplo, CINEMA, Fotocopia › Zine, cámara congelada, mismo encuadre antes/después a ×4: la escalera desaparece. El resto del motor de Fotocopia, sin tocar.
- **`dior-render.js` (§8):** módulo ES público en `https://diorame.dumaker.com/dior-render.js` para que el Lab abra `.dior`: `parseDior` (v1, v2, `.dior.json`), `frameOf` (caja de tinta de las capas visibles en la proyección de DRAW a zoom 1 + 4 % del lado largo, mínimo 32 px; `Error('vacío')`), `renderDior` (el export PNG de DRAW a `renderScale = width / view.w`, hasta 8192, limitado al canvas máximo del dispositivo). Segunda entrada del build con `preserveEntrySignatures: 'strict'`. `renderSnapshot` / `renderDrawSnapshot` pasan tal cual de `exportHandlers.ts` a `drawSnapshot.ts` (sin `sonner`, que inyecta CSS al importarse). Verificado con el build local + Lab v22 (`?diorame=`): `.dior` v2 y v1, texto con las cinco fuentes, vista ×4 alineada al centésimo de píxel con la vista 1×, 8192 px, vacío; en el Lab, 1:1 → Encuadrar → Listo → exportar = PNG 3508×3508; ni CSS, ni service worker, ni globales en la página del Lab.
- **Manifest:** `file_handlers` del `.dior` con iconos (el de la app a 48/96/192/256/512; `public/pwa/icon-{48,96,256}.png` nuevos, reducidos del de 512). Chromium en Windows puede seguir mostrando el icono de la app en lugar de este: es del navegador.
- **Files**: `canvas/superRiso/shadersXerox.ts`, `canvas/diorRender.ts`, `canvas/drawSnapshot.ts`, `src/dior-render.ts` (nuevos los tres últimos), `canvas/exportHandlers.ts`, `canvas/projectThumbnail.ts`, `vite.config.ts`, `public/manifest.webmanifest`, `public/pwa/icon-{48,96,256}.png`, `REFERENCE.md`, `CLAUDE.md`, `docs/fx-in-draw.md`, `docs/ux-debt.md`, `version.ts`, `package.json`.

### 3.21.0 — Formato .dior v2: guardado inteligente

**feat(save)** — Cada `.dior` sabe qué dibujo es, qué versión y cómo se ve (esquema en §8). Problema real: 442 archivos para 102 dibujos (`project-<timestamp>`, `.json` añadido por Safari, copias `(1)`, `(2)`).
- **Extensión correcta:** el Blob pasa de `application/json` a `application/octet-stream`; abrir acepta `.dior`, `.dior.json` y `.json`.
- **Nombre limpio:** `<Nombre> (YYYY-MM-DD HH-mm).dior` en las descargas; un proyecto sin nombre lo pide en el primer guardado.
- **`meta` (formatVersion 2):** `projectId` fijo desde que se crea el lienzo (estado + autoguardado), `version` +1 por guardado, `createdAt`, `updatedAt`, `derivedFrom`, `shapeCount`, `thumbnail` (WebP/JPEG 256 px desde las formas, solo para uso interno: galería futura y Super Riso Lab — el sistema no puede mostrar miniaturas de una web app). Un `.dior` antiguo recibe meta nuevo en memoria al cargarlo.
- **Duplicar como nuevo dibujo** (menú junto a Guardar): `projectId` nuevo, `derivedFrom` = el anterior.
- **Sobrescribir en Chromium de escritorio:** «Guardar» = `showSaveFilePicker` la primera vez y el mismo `FileSystemFileHandle` después; «Guardar como…» crea otro; «Abrir» enlaza el `.dior` abierto. Sin la API (iPad, Safari, Firefox) cada guardado es una descarga y la UI no promete sobrescribir.
- **Aviso de lienzo vacío** antes de guardar.
- **PWA de escritorio:** `file_handlers` en el manifest + `launchQueue`: doble clic en un `.dior` abre Diorame con ese proyecto (enlazado para sobrescribir).
- **Verificado en escritorio** (Chromium, escena de ejemplo, con selector de guardado simulado y descargas capturadas — sin diálogos reales): 2 «Guardar» = 1 selector y 2 escrituras al mismo archivo (versión 1→2); «Guardar como…» abre selector nuevo; duplicar → id nuevo, `derivedFrom` correcto, sin heredar el archivo; sin la API → descarga `Paisaje (copia) (2026-10-30 23-09).dior`, `application/octet-stream`; reabrir conserva id y sube versión; el `.dior` de ejemplo (sin meta) como `.dior` y como `.dior.json` abre y recibe meta; lienzo vacío pregunta; sin nombre lo pide y sanea `Bosque: noche/día?` → `Bosque noche día (…).dior`. Miniatura 256×192 WebP ≈ 8,7 KB, mirada: encuadre de inicio con papel. **Pendiente:** iPad (que no salga `.json`) lo valida Moisés tras el push; la escritura real a disco y `file_handlers` (exige reinstalar la PWA) no se probaron con diálogos reales. `tsc` y build limpios.
- **Files**: `utils/projectMeta.ts`, `utils/projectFile.ts`, `canvas/projectThumbnail.ts`, `hooks/useSavePrompt.ts`, `modals/SaveDialogsV2.tsx` (nuevos), `hooks/useSaveLoad.ts`, `hooks/useAutoSave.ts`, `StrataContext.tsx`, `types/strataTypes.ts`, `StrataCanvas.tsx` (registro de la miniatura, zona normal), `canvas/exportHandlers.ts` (`export` de `renderDrawSnapshot`), `ControlsV2.tsx`, `topbar/DocumentPill.tsx`, `modals/WelcomeModalV2.tsx`, `App.tsx`, `public/manifest.webmanifest`, `i18n/dictionaries/{es,en}.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.15 — Super Riso: las animaciones no cuentan como movimiento

**perf(fx)** — Decisión de Moisés, solo tier lento (escritorio y exportaciones sin cambios). Regla de quietud nueva: solo es «movimiento» lo que mueve el usuario (cámara sin temblor de mano, giro, óptica, gizmo, preset de cámara en marcha) y la edición; wiggle, partículas, temblor de cámara en mano y la reproducción stop motion cuentan como escena quieta.
- **Cámara quieta + animación** → calidad completa (refinado, variantes completas), re-refinado al ritmo en que la animación cambia el frame con un máximo de 8/s (`ANIM_MS` = 125 ms); hold entre medias. Wiggle ≈ 4/s, partículas y temblor ≈ 8/s.
- **Cámara quieta sin animación** → un refinado y cero trabajo. **Cámara en movimiento** → modo ligero (sin cambios).
- `renderPipeline` separa `motion` (cámara de `cameraRef` menos `lastShakeRef`, redondeada a 1e-4; `cinematicCamera` devuelve ahora también el giro del temblor, `newShake.r`) de `anim` (+ `playing`); `quality.animKey`.
- **Stencil:** el reposo de sus mapas mira solo la cámara del usuario: goteras, salpicaduras y puentes también con temblor de mano activo (también en escritorio).
- **Verificado en escritorio** (`?srdebug=1&srlevel=preview`): wiggle con cámara quieta → nivel completo, 12 refinados en 3 s, el resto hold; partículas ≈ 7,5/s; temblor ≈ 7/s; sin animación 0; mover → ligero; parar → completo; Stencil con temblor + wiggle trae mapa de goteras. Sin forzar: *full*, síncrono, como antes. `tsc` y build limpios.
- **Files**: `canvas/{renderPipeline,cinematicCamera}.ts`, `canvas/superRiso/{applySuperRiso,frame,quality,stencilScene,runtimeConfig}.ts`, `REFERENCE.md`, `docs/super-riso.md`, `version.ts`, `package.json`.

### 3.20.14 — Super Riso: modo ligero para GPUs lentas

**perf(fx)** — Solo el tier lento (iPad, nivel *preview* medido); escritorio y exportaciones idénticos; «Calidad completa siempre» lo desactiva.
- **Escena quieta = cero trabajo.** Lo que la seguía reprocesando: una animación discreta (el wiggle de la escena de ejemplo cambia `wiggleFrame` cada 250 ms < 300 ms de quietud: nunca se refinaba y el motor corría en cada frame). Ahora el resultado retenido se reutiliza mientras nada cambie (vector de movimiento, escena, semilla de reimpresión): sin aplanado, sin mapas de CPU, sin motor. En reposo, un refinado completo y nada más (con reimpresión, a su fps).
- **En movimiento, cadencia stop motion:** impresión a 12 fps como máximo (hold existente, ahora encadenado con pipe 1), resolución .5.
- **Simplificaciones solo en movimiento:** Riso SCREEN con 1 submuestra (`FS_SCREEN_LT`, bit 16 de preview); Fotocopia 1 generación; Stencil sin las pasadas lift / wide. No entró: la mitad de candidatos del rotulador (abre huecos entre pasadas).
- **Fotocopia sin frames síncronos en movimiento:** el resultado retenido ignora la versión de los mapas de CPU (`frame.hk`).
- `applySuperRiso.ts` partido antes de crecer: texturas → `textures.ts`, `pathLabel` → `frame.ts`.
- **Verificado en escritorio** con `?srdebug=1&srlevel=preview`: en movimiento ≈12 impresiones/s en las tres técnicas, sim a res .5 con variantes ligeras; solo wiggle ≈4/s; quieta: un refinado y ningún reproceso (log). Sin forzar: nivel *full*, síncrono, variantes lab/lossless como antes. `tsc` y build limpios.
- **Files**: `canvas/superRiso/{applySuperRiso,frame,quality,deviceLevel,engine,shadersFast,xeroxEngine,stencilEngine,textures}.ts`, `REFERENCE.md`, `CLAUDE.md`, `version.ts`, `package.json`.

### 3.20.13 — Super Riso · Riso: separación del Lab v21

**fix(fx)** — Port 1:1 de `riso-v18-a-v21.diff`: degradados sin bandas ni anillos. El panel de Riso no cambia; Fotocopia y Stencil no se tocan.
- **LUT en densidad óptica:** mínimos cuadrados con ley de Beer y regularización L2 «consciente del tono», coberturas Murray-Davies; solución única y continua en el color (nunca se elige un juego de tintas). Uniforms `uInk/uN/uPaper/uMu` (`inkCost·.25`).
- **SEP0 = lectura trilineal del LUT** + desvanecido suave bajo `minDot`. Sin búsqueda por píxel ni bloque de una tinta. Fuera el blur del PREP (2 pasadas), `FS_BLUR1`, `FS_SEP0_LL` y `FS_SEP0_PV`.
- **FILL solo bajo tinta oscura sólida**; **SCREEN/SPREAD** cierran a sólido desde `max(solidLv,.93)` (en `FS_SCREEN`, `clamp(solidLv,.93,.985)` desde v3.28.2, Lab v23.42: mismo resultado con el `solidLv` fijo de Diorame).
- `analyze()` (detección de papel del Lab): N/A, ninguna ruta de Riso lo usa.
- **Verificado en escritorio:** `ojo_avizor` por los dos motores con los mismos parámetros: misma imagen (diferencia media 0,56 en rejilla 16×12), degradado de fondo tramado continuo; escena de ejemplo en CINEMA con viñeta, Fanzine claro/oscuro y Taller limpio frente al Lab v21 (0,7–2,1: la diferencia de Fanzine se concentra en el grano FM, en la cadena de entrada, no en las pasadas portadas); PNG HQ 2732×2048; Fotocopia y Stencil renderizan; `tsc` y build limpios.
- **Files**: `canvas/superRiso/{shadersSeparation,shadersPrint,shadersFast,engine}.ts`, `REFERENCE.md`, `docs/super-riso.md`, `version.ts`, `package.json`.

### 3.20.12 — Super Riso · Riso: depuración del Lab v18

**fix(fx)** — Port 1:1 de `riso-v17-a-v18.diff`; el panel de Riso no cambia y Fotocopia y Stencil no se tocan.
- **Pasada FILL (sobreimpresión):** las tintas claras siguen bajo las oscuras que imprimen después; adiós a los hilos de papel blanco junto a los trazos oscuros. SEP0 → blur ¼ ×2 → FILL → WARP; `fillMm = max(.2, misreg·.9+.12)`.
- **SEP0, una sola tinta en oscuros** (`uSingle .035`): las manchas negras van con negro, no con islas de dos tintas. La variante sin pérdida arrastra el error del solve final.
- **SCREEN/SPREAD:** paso continuo a sólido (sin escalones en degradados).
- **Tintas «Dibujo» sin gemelas** (regla `tooClose` del Lab, gana la de más superficie).
- **Curva de Imperfección** del Lab v18.
- **Verificado en escritorio:** escena de ejemplo en CINEMA, Taller limpio y Fanzine en claro y oscuro, frente al motor del Lab v18 con las mismas entradas: misma imagen (diferencia media 0,6 en rejilla 16×12; el grano fino difiere porque el Lab remuestrea el frame antes del PREP); sin halos blancos ni islas de dos tintas; PNG HQ 2048×1536; regla de gemelas con colores sintéticos (6 → 4); `tsc` y build limpios.
- **Files**: `canvas/superRiso/{shadersSeparation,shadersPrint,shadersFast,engine,panel,sceneInks,frame}.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

> Docs-only commits of the Super Riso series carry no version: `e4d7fff` (audit after 3.18.0), `23172d8` (docs of 3.20.1) and the v3.20.1 system audit (tables, traps and provenance in §14; `docs/super-riso.md`, `docs/ux-debt.md`, `CLAUDE.md`); the docs commit that closes the 3.20.2–3.20.8 series (`docs/fx-in-draw.md`, §10 sync, `ux-debt.md`, `CLAUDE.md`).

### 3.20.11 — Los huecos se rellenan en `LOAD_PROJECT`: ningún valor se filtra entre proyectos

**fix(persist)** — Efecto lateral de 3.20.10: al cargar un fichero sin campos de cámara, el estado conservaba los del proyecto anterior hasta entrar en CINEMA (`LOAD_PROJECT` caía a `state.*`); si se guardaba antes, el fichero heredaba la cámara de otro proyecto.
- **Arreglo:** `LOAD_PROJECT` rellena cada hueco con `CINEMA_VIEW_DEFAULTS` (nuevo, `constants/cinemaView.ts`: focal 3840, zoom −2500, separación 1.0, preset *forward*) o con `initialState` (velocidad, cámara en mano y su intensidad): nunca con el estado vivo. Como los huecos ya vienen rellenos, `cinemaViewSet` (uno por campo) vuelve a ser un booleano, `cinemaViewInitialized` (puesto por `LOAD_PROJECT`, borrado por `CLEAR_CANVAS`), y `INIT_CINEMA_VIEW` solo sirve a un proyecto nuevo.
- **Mismo defecto de 3.20.9, encontrado al verificar:** un proyecto nuevo guardado SIN pasar por CINEMA escribía los marcadores del estado inicial (focal 800, zoom −600) y, al reabrirlo, esos valores «mandaban». `cinemaViewForSave` (`utils/cinemaView.ts`), usado por el guardado `.dior` y por el autoguardado, escribe los valores por defecto mientras el proyecto no tiene vista propia.
- **Verificado en navegador (sin descargas, 2 bloqueadas):** proyecto A con todo personalizado (2000/−900/1,5/*spiral*, velocidad 0,4, cámara en mano alta) → cargar un fichero antiguo → **guardar sin entrar en CINEMA** → el fichero lleva 3840/−2500/1/*forward*, velocidad 1, cámara en mano apagada/*medium*, nada de A; proyecto nuevo guardado sin pasar por CINEMA → 3840/−2500/1/*forward* y, reabierto, CINEMA lo conserva; autoguardado de un proyecto nuevo → mismos valores por defecto. Los cuatro caminos como en 3.20.10 (ejemplo conserva *yoyo*; completo intacto; antiguo y parcial rellenan lo que falta; nuevo todo por defecto), `isDirty` false, 0 llamadas a `camera_preset_used`.
- **Files**: `constants/cinemaView.ts` y `utils/cinemaView.ts` (nuevos), `StrataContext.tsx`, `types/strataTypes.ts`, `ControlsV2.tsx`, `hooks/useSaveLoad.ts`, `hooks/useAutoSave.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.10 — Los valores por defecto de CINEMA rellenan huecos, campo a campo

> **Mecanismo sustituido en 3.20.11** (el criterio, «los guardados mandan y los defaults rellenan huecos, campo a campo», sigue): `cinemaViewSet` (uno por campo) volvió a un booleano porque los huecos se rellenan en `LOAD_PROJECT`; ver la entrada 3.20.11.

**fix(persist)** — Ajuste de 3.20.9: «todo o nada» seguía pisando una elección guardada. La escena de ejemplo guarda el preset *yoyo* (elegido a propósito para la primera impresión de la app) pero no la focal, el zoom ni la separación; como le faltaban dos campos recibía los cuatro valores por defecto y su *yoyo* se sustituía por *forward* en la primera entrada a CINEMA.
- **Criterio:** al cargar un proyecto, **los valores guardados mandan y los defaults solo rellenan huecos, campo a campo.** `cinemaViewInitialized` (un booleano) pasa a `cinemaViewSet` (uno por `focalLength`, `viewZoomOffset`, `layerSpacingFactor`, `cinematicType`). `LOAD_PROJECT` marca cada campo que el fichero trae con un valor válido (número; preset de la lista); `CLEAR_CANVAS` los desmarca; `INIT_CINEMA_VIEW` rellena solo los desmarcados y marca los cuatro (con los cuatro marcados no hace nada). `ControlsV2` la despacha si falta alguno. Sigue sin marcar `isDirty` ni contar en analytics.
- **Verificado en navegador (sin descargas, 0 bloqueadas):** escena de ejemplo → conserva *yoyo*, el resto 3840/−2500/1; `.dior` completo por el `<input type=file>` real → 2000/−900/1,5/*spiral* intacto; `.dior` antiguo sin campos → 3840/−2500/1/*forward*; fichero parcial (solo zoom −1300) → conserva −1300 y rellena 3840/1/*forward*; proyecto nuevo (página limpia y tras abrir otros) → 3840/−2500/1/*forward*, `isDirty` false en todos. Entradas a CINEMA: 0 llamadas a `camera_preset_used`; el clic en un preset sí la registra (`pulse`).
- **Files**: `StrataContext.tsx`, `types/strataTypes.ts` (`CinemaViewSet`), `ControlsV2.tsx`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.9 — Abrir un proyecto ya no pisa su cámara de CINEMA

**fix(persist)** — Pérdida silenciosa de trabajo: al abrir un `.dior` o «Continuar trabajo anterior» y entrar en CINEMA por primera vez en la sesión, `ControlsV2` fijaba focal 3840, zoom −2500, separación 1.0 y preset *forward* encima de lo guardado (reproducido: 2000 / −900 / 1,5 / *spiral* → 3840 / −2500 / 1 / *forward*). La señal que decidía «primera vez» era una clave de `sessionStorage` que solo borraba el montaje de la app o «Nuevo»: no sabía nada de las cargas. `projectWasLoaded` no servía: es pegajosa en la sesión (sigue `true` tras «Nuevo») y la usa el tooltip de capas.
- **Señal nueva y mínima:** `cinemaViewInitialized` (transitoria, no se serializa) sustituye a la clave de `sessionStorage` (que desaparece de `ControlsV2` y `DocumentPill`). **[En 3.20.9 era un booleano único; desde 3.20.10 es `cinemaViewSet`, uno por campo: ver esa entrada.]** En 3.20.9: `LOAD_PROJECT` la ponía a `true` solo si el fichero traía `focalLength` y `viewZoomOffset`; `CLEAR_CANVAS` la ponía a `false`; `INIT_CINEMA_VIEW` no hacía nada si estaba `true`. Un fichero sin esos campos recibía todos los valores por defecto.
- **Verificado en navegador (sin descargas):** (A) `.dior` por el `<input type=file>` real → 2000/−900/1,5/*spiral* antes y después de entrar en CINEMA; (B) «Continuar trabajo anterior» con un autoguardado en IndexedDB → 2400/−1200/0,7/*arc* intacto; (C) proyecto nuevo, también tras haber abierto uno → 3840/−2500/1/*forward*, `isDirty` false, y un cambio del usuario sobrevive a salir y volver a CINEMA; fichero sin campos de cámara → valores por defecto.
- **Analytics:** `camera_preset_used` sigue saliendo solo del clic en un preset (`CameraPresetsZone`): con el módulo de analytics espiado, el clic en el tercer preset registra `yoyo` y ninguna de las entradas a CINEMA (cargadas o nuevas) registra nada.
- **Files**: `StrataContext.tsx`, `types/strataTypes.ts`, `ControlsV2.tsx`, `topbar/DocumentPill.tsx`, `docs/ux-debt.md`, `docs/fx-in-draw.md`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.8 — HQ ×2: el grano de la tinta y el temblor de Stop Motion escalan

**fix(fx)** — Decisión de Moisés: HQ es la misma impresión con más resolución. Dos restos del arreglo del grano (3.20.4) que seguían en píxeles de dispositivo:
- **Patrón de grano de la tinta** (`shapePattern`, `createNoise(256, 256, 15, 1, .3)`): celdas de 1 px físico → ahora `cell = S` (mismo mecanismo que el grano). Medido en una ventana plana de tinta de la escena de ejemplo (48 px lógicos, paso alto de luminancia: sd y autocorrelación horizontal): vista sd 2,15 · lag-1 −0,37; HQ antes, reducido ×2: sd **1,15**; HQ ahora, reducido ×2: sd **2,03** · lag-1 −0,37 · lag-2 0,03.
- **Stop Motion**: la amplitud (2/4/8 px) se sumaba a puntos ya proyectados (físicos) sin ·S → ahora `amp·S`. Medido con `wiggleFrame` 0 (determinista en el export) y desplazamiento por correlación de teselas entre HQ con y sin Stop Motion (154 teselas con borde, luminancia suavizada para ignorar el grano): mediana 1 → **3** px, p90 2 → **4**, media 1,21 → **2,58** (×2,1). Un valor atípico de 12 px es un falso emparejamiento.
- **A S = 1 la vista no cambia ni un píxel.** Render con `Math.random` sembrado (mulberry32, semilla 777), escena de ejemplo (2 369 formas) en DRAW con los FX apagados, lienzo regenerado a 1000×700 (que regenera ruido y patrón), hash FNV-1a de todos los píxeles, en página recién cargada con el mismo procedimiento: código anterior `ef41ca06`, código nuevo `ef41ca06`. La amplitud de Stop Motion a S = 1 es `amp·1` (exacto); en vivo depende del reloj y no se pudo sembrar.
- **Files**: `canvas/renderPipeline.ts` (las dos llamadas a `createNoise` del patrón), `canvas/renderLayerBody.ts` (una línea), `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.7 — Ajustes guardados que no marcaban `isDirty`

**fix(persist)** — El autoguardado y el aviso de `beforeunload` dependen de `isDirty`. Estos campos se guardan en el `.dior` y en el autoguardado pero sus acciones no lo marcaban, así que tocar solo uno y recargar lo perdía sin aviso: preset (`SET_CINEMATIC_TYPE`), velocidad, cámara en mano (`TOGGLE_HANDHELD`, `SET_HANDHELD_INTENSITY`), focal, zoom y separación de capas, punto de interés (`SET/CLEAR_POINT_OF_INTEREST`), capas ocultas (`TOGGLE_LAYER_VISIBILITY`) y nombre del proyecto. Ahora marcan; las acciones con un valor idéntico al actual no (`CLEAR_POINT_OF_INTEREST` sin POI tampoco).
- **La animación nunca cuenta.** El tick de CINEMA escribe `cameraRef` (un ref), jamás despacha; `state.camera` no se guarda. Comprobado: en CINEMA con el preset *forward* animando 33 s sin tocar nada (cubre el intervalo de 30 s) el objeto `state` es el mismo antes y después (cero despachos), `isDirty` sigue `false` y hay 0 escrituras de autoguardado. Todos los `SET_VIEW_ZOOM_OFFSET` de `StrataCanvas` son rueda, pellizco o botón central del usuario.
- **Dos despachos automáticos que no deben ensuciar:** la primera vista CINEMA de la sesión (`ControlsV2`) fijaba 4 valores por defecto con 4 acciones; ahora es una sola, `INIT_CINEMA_VIEW`, que no marca (si no, entrar en CINEMA en un lienzo vacío y cerrar la pestaña avisaría de cambios sin guardar). Y «Nuevo» (`DocumentPill`) renombraba a «sin título» después de `CLEAR_CANVAS`: ahora lo hace antes, para que el proyecto nuevo arranque limpio. Medido: `isDirty` false tras la entrada a CINEMA y tras «Nuevo».
- **Medido:** las 11 acciones marcan desde un estado limpio (`MARK_CLEAN`) y las 4 repeticiones del mismo valor no.
- **Files**: `StrataContext.tsx` (11 reducers + `INIT_CINEMA_VIEW`), `ControlsV2.tsx`, `topbar/DocumentPill.tsx`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.6 — El autoguardado no corre durante un gesto

**fix(persist)** — La escritura del autoguardado clona la escena entera de forma síncrona (35–50 ms en escritorio con 2 369 formas, más en iPad): si saltaba justo al apoyar el Pencil, el inicio del trazo daba un tirón. Medido en escritorio con un pointerdown sostenido 2 s que cubre el instante del debounce: **antes**, el `put` caía durante el gesto (a +125 ms del pointerdown); **ahora**, 0 escrituras durante el gesto y una ~1 s después de soltar. Rueda (zoom) y touch (con pointer events suprimidos) igual: 0 durante, 1 después. Un pointer sin `pointerup` no bloquea para siempre (caduca a los 30 s; `blur` lo limpia). Los volcados de `visibilitychange`/`pagehide` siguen siendo inmediatos.
- **Efecto de borde:** con el canvas ocupado, `requestIdleCallback` puede tardar hasta su `timeout` de 1 s, así que tras la última rueda el `put` llegó a los ~2,4 s (1,5 s de debounce + ~0,9 s de espera de hueco).
- **Files**: `hooks/useAutoSave.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.5 — Persistencia de FX: máster OFF, volcado al ocultar y modo oscuro

**fix(persist)** — Tres pérdidas de ajustes reales tras una recarga, medidas en el código y reproducidas.
- **Máster OFF = look perdido.** Ni el `.dior` ni el autoguardado escribían `fxMasterEnabled` ni `postProcessingSnapshot`: con el máster apagado todas las banderas son `false` y el look que estaba encendido solo vivía en el snapshot, que se perdía. Ahora viajan los dos, y `LOAD_PROJECT` restaura el snapshot solo con el máster apagado, saneado (un booleano por FX conocido, `=== true`; Riso y Super Riso excluyentes; vacío o basura → se descarta). Antes `LOAD_PROJECT` además heredaba el snapshot del proyecto anterior (no lo reiniciaba). Ficheros viejos (sin los campos) abren con el máster encendido, como siempre.
- **Autoguardado cada 30 s.** Ahora también 1,5 s tras el último cambio (debounce) y de inmediato en `visibilitychange` → hidden y en `pagehide`; no al volver a visible. No repite la escritura del mismo estado.
- **`TOGGLE_DARK_MODE` no marcaba `isDirty`:** el tema cambia el aspecto de Super Riso y se perdía; ahora marca.
- **Verificado en navegador** (escena de ejemplo, 2 369 formas): autoguardado con máster OFF → recarga → «Continuar trabajo anterior» → máster OFF con el snapshot `{grain, vignette, distortion, wiggle, fog, riso}` y, al encender el máster, vuelven los seis; guardado `.dior` (Ctrl+S) con máster OFF → carga sobre un estado distinto → máster OFF + snapshot del fichero; entradas hostiles saneadas; autoguardado viejo (sin campos) restaura con máster ON; debounce escribe a ~1,6 s; `visibilitychange` hidden y `pagehide` escriben en ~50 ms; «visible» no escribe.
- **Coste:** el clon estructurado de la escena de ejemplo cuesta ~35–50 ms en escritorio, síncrono, una vez tras cada pausa de 1,5 s con cambios (antes, una vez cada 30 s). No medido en iPad. [POR MEDIR]
- **No verificado:** la PWA mandada a segundo plano en el iPad (escritura de IndexedDB al ocultar). Pendiente de Moisés.
- **Files**: `hooks/useAutoSave.ts`, `hooks/useSaveLoad.ts`, `StrataContext.tsx` (`LOAD_PROJECT`, `TOGGLE_DARK_MODE`), `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.4 — Grano en HQ ×2: conserva su tamaño en pantalla

**fix(fx)** — El export HQ de CINEMA regeneraba el lienzo de ruido a 2× con celdas de 1 px físico (`createNoise(w, h)` con `w` físico): el grano salía a la mitad de tamaño que en pantalla. Contradecía la nota de 3.9.4 («grain ya escalaba solo»): el patrón de ruido es 1:1 en píxeles, no relativo al lienzo.
- **Medido con píxeles** (proyecto vacío, 1366×1024, grano 1, diferencia «con grano − sin grano» del mismo render; autocorrelación horizontal): antes, HQ lag-1 = .25 y lag-2 = .03 (celda de 1 px físico); ahora HQ lag-1 = .51–.62 (celdas de 2×2) y, reducido ×2 a píxeles lógicos, lag-1 = .20 / sd 2.1, en el rango de la vista (lag-1 .18–.43 según el desplazamiento aleatorio, sd 1.8–2.7). La amplitud no cambia.
- **Arreglo:** `createNoise(..., cell)`: ruido a resolución lógica ampliado ×`cell` por vecino más cercano (`imageSmoothingEnabled = false`), una vez al regenerarse. `renderFrame` pasa `renderScale`; con S = 1 devuelve el mismo canvas de antes (byte-idéntico).
- **Resto de FX con textura:** *Grunge*: ya escala (imagen escalada por la diagonal; medido: HQ reducido ×2 vs vista, lag-1/2/4/8 = .68/.52/.41/.33 vs .73/.59/.46/.37). *Riso antiguo*: el grano y el desgaste de papel se estiran a `w×h` (ya escalan), pero el fantasma de desregistro tenía desplazamientos fijos de 2/1 px: a 2× quedaba a la mitad de distancia relativa; ahora `·scale`.
- **Pendiente entonces** (resuelto en 3.20.8): el patrón de grano de la tinta (`shapePattern`, 256² a 1 px) y la amplitud del Stop Motion (2/4/8 px) tenían el mismo defecto en HQ.
- **Files**: `utils/canvasUtils.ts`, `canvas/renderPipeline.ts` (solo las dos llamadas a `createNoise` y el argumento `S` de `applyRisoV2`), `canvas/postProcessing.ts`, `docs/ux-debt.md`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.3 — FXPanel: altura calculada con las anclas reales

**fix(ui)** — A 1180×820 el panel de FX desplegado (con ≥ 6 FX o Super Riso abierto) medía 740 px, de y = 40 a 780, y pisaba la píldora de exportar y la CameraBar. El tope `vh − 80` no conocía los demás paneles. Ahora el panel vive en un contenedor que ocupa la banda libre entre el TopBar (12 + 40 + 8) y la barra inferior (12 + 40 u 88 + 8, según `useIsCameraBarCompact`), con el safe-area en PWA; el panel se centra en la banda y el scroll interno absorbe el resto. El cálculo es `utils/panelLayout.ts` y lo reutilizará el inspector de DRAW.
- **Medido con 11 FX activos y Super Riso (Stencil):** 1180×820 → panel de y = 60 a 760, barra en 768; 1366×1024 → 60–964, barra 972; 820×1180 → 60–1072, barra 1080; 1024×1366 → 60–1258, barra 1266. Hueco de 8 px en los cuatro.
- **Files**: `utils/panelLayout.ts` (new), `fx/FXPanel.tsx`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.2 — CameraBar vertical: cabe entera en los cuatro viewports del iPad

**fix(ui)** — A 820×1180 la barra de cámara medía 873 px y, centrada, perdía el primer botón (x = −19). Causa: `BottomBar` ponía la pastilla de encuadre (`POIPill`, 154 px) a la derecha de las presets (709 px). Arreglo: `CameraBar` es dueña de la pastilla; en compacto va junto a los sliders (fila 1) y las presets quedan solas (fila 2): ninguna fila pasa de 709 px. El `matchMedia` compacto sale a `hooks/useIsCameraBarCompact.ts` (lo reutiliza el cálculo de alturas de los paneles laterales).
- **Verificado:** 820×1180 (x = 56), 1024×1366 (x = 158), 1180×820 y 1366×1024 (una fila, x = 7 y 100).
- **Files**: `bottombar/CameraBar.tsx`, `bottombar/BottomBar.tsx`, `hooks/useIsCameraBarCompact.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.1 — Super Riso: bordes del rotulador, motas orgánicas y umbrales de Stencil sobre el dibujo

**fix(fx)** — Tres arreglos (un commit cada uno).
- **(A) Bordes dentados del rotulador en Fotocopia.** Causa real: el desenfoque de la máscara tras XID (.8 mm) cae por debajo de un texel de la rejilla ¼ cuando Diorame renderiza a menos de ~7 px/mm, cosa que el Lab nunca hace (3,9 px/mm con un lienzo de ~1000 px y Resolución .85 → .78 texels): el voto binario se ve como escalera. El motor del Lab con los mismos parámetros y tamaño da los mismos escalones; la integración era correcta. Arreglo: mínimo de 1,5 texels para el rotulador (idéntico al Lab desde 7,5 px/mm); la acuarela no cambia.
- **(B) Motas orgánicas.** Shaders sincronizados con el Lab v15 (`lab-v14-a-v15-motas.diff`): XGEN, XDIRT y XCOMP sin celdas; en Stencil, `pores()` en motas redondas sobre 3 rejillas giradas, grano de pared con vnoise y cobertura de poros que depende de la carga.
- **(C) Umbrales de Stencil sobre el dibujo.** `stencilTones` excluye los píxeles del color de fondo de la escena (claro y oscuro; respaldo con < 5 %); la caché de tonos se indexa por el color de fondo. En claro, sin cambios. Con fondo oscuro visible el umbral pasa de .64 a .33. En la escena de ejemplo en oscuro el fondo no se ve: Banksy sigue en .3125 por la niebla, que tiñe el dibujo hacia el fondo oscuro; Multicapa se lee (.27/.45/.58).
- **Verificado en escritorio:** bordes del rotulador frente al Lab a su resolución; «Retrato en muro» y «Copia de copia» exportados en HQ (2048×1536) y ampliados 4× sin rejilla; Riso con los mismos parámetros; `tsc` y build limpios.
- **Files**: `canvas/superRiso/{xeroxEngine,shadersXerox,shadersStencil,stencilCpu,stencilScene,frame}.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.20.0 — Super Riso: técnica Stencil (plantilla + spray)

**feat(fx)** — Tercera técnica, «Stencil», portada 1:1 del Lab v14 (§14, «Technique Stencil»).
- **Motor:** `FS_SCUT` y `FS_SPRAY` copiados byte a byte (`shadersStencil.ts`); cadena de `renderStencil` en `stencilEngine.ts`; `engine.render` despacha por `tech`. Trampas de GPU del Lab respetadas (todos los uniforms, sin derivadas ni `break` en bucles, `uniform1iv`).
- **CPU:** `sprayField` (una vez por sesión), `stencilTones` (Otsu multinivel) y `stencilMaps` (goteras, salpicaduras, puentes, nube) en `stencilCpu.ts`; política en `stencilScene.ts`: en reposo se calculan, en movimiento goteras/salpicaduras/puentes apagados y la nube con el último mapa; en exportación, por fotograma.
- **Estado:** `technique 'stencil'` + `stencil` (el `st.s` del Lab + `supTex`, `dropSize`), saneado; `APPLY_SUPER_RISO_STYLE` aplica los 8 SSTYLES.
- **Panel:** `fx/StencilControls.tsx` (Plantillas, Spray, Colores) y el mismo «Ajustes de impresión» (Soporte, Textura del soporte, Tamaño de gota, Descuido, Resolución); 68 claves nuevas ES/EN.
- **Generalizado sin cambiar Riso ni Fotocopia:** `HEADX` pasa a `shadersCommon`; `RunApi.iv`; `xPool` exportado; el store de `xeroxPalette.ts` gana el de Stencil; `SuperRisoBlock` reparte las cinco ranuras del bloque de impresión entre tres técnicas.
- **Verificado en escritorio:** Banksy en cartón, Multicapa y Callejero sucio frente al Lab v14 con las mismas entradas: coinciden; goteras y salpicaduras aparecen en reposo y se apagan al mover la cámara; PNG exportado con goteras; Riso y Fotocopia con los mismos parámetros que antes; una escena antigua abre con los valores por defecto; consola sin errores; `tsc` y build limpios.
- **Files**: `canvas/superRiso/{shadersStencil,stencilEngine,stencilParams,stencilCpu,stencilScene}.ts` (nuevos), `engine.ts`, `frame.ts`, `shadersCommon.ts`, `shadersXerox.ts`, `xeroxMarkers.ts`, `xeroxPalette.ts`, `fx/StencilControls.tsx` (nuevo), `fx/SuperRisoBlock.tsx`, `src/constants/superRisoStencil.ts` (nuevo), `src/constants/superRiso.ts`, `StrataContext.tsx`, `types/strataTypes.ts`, `i18n/dictionaries/{en,es}.ts`, `docs/super-riso.md`, `CLAUDE.md`, `version.ts`, `package.json`.

### 3.19.2 — Fotocopia: misma anatomía de panel que Riso + controles de calidad

**feat(fx)** — Fotocopia repite la estructura de Riso: lo creativo a la vista y «Ajustes de impresión» plegable, con los mismos 5 controles en el mismo orden.
- **Reutilizado de Riso:** el bloque plegable «Ajustes de impresión» de `SuperRisoBlock` (botón, chevron, estado de plegado, `Field`, `DiChip` de muestras, `DiSegmentControl`, `DiMiniSlider`), sus claves i18n (`printSettings`, `paper`, `screen`, `screenSize`, `resolution`), el slider de Resolución y su traducción (`panel.resolutionParams`, antes inline en `fromPanel`). Riso no cambia.
- **Generalizado:** el bloque ya no es solo de Riso: cada campo toma el valor de la técnica activa (Papel, Trama, Tamaño de trama, Imperfección↔Suciedad). `fromPanel` pasa a usar `resolutionParams` con el mismo resultado.
- **Fotocopia:** Papel (7 papeles del Lab) · Trama Línea|Foto (`xerox.mode`, antes «Modo») · Tamaño de trama (`xerox.screenSize`, .35; Línea → grano `lerp(.035,.14,v)` mm; Foto → `lpi = round(80 − 65·v^0.7)`; «Modo foto» lo fija en .6) · Suciedad (`xerox.dirt`) · Resolución (compartida, en la raíz de `superRiso`).
- **Efecto visible:** la resolución por defecto de Fotocopia pasa a ser la de Riso (.7 en el estado por defecto, .85 con «Taller limpio»), y el escáner usa su suavizado y ruido, no los fijos del Lab.
- **Verificado en escritorio:** Foto con Tamaño de trama 0→100 pasa de 80 a 15 lpi en vivo; Línea cambia el grano de .035 a .14 mm; Lo-fi se pixela como en Riso; PNG exportado a calidad completa; Riso con los mismos parámetros de antes; una escena antigua sin `screenSize` abre con .35; consola sin errores; `tsc` y build limpios.
- **Files**: `fx/SuperRisoBlock.tsx`, `fx/XeroxControls.tsx`, `canvas/superRiso/{panel,xeroxParams,frame}.ts`, `constants/superRisoXerox.ts`, `types/strataTypes.ts`, `i18n/dictionaries/{en,es}.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.19.1 — Fotocopia: «Color a mano» rehecho (modelo único por zonas)

**fix(fx)** — Editar el color de un rotulador cambiaba otra zona: el modo «A mano» reasignaba todos los rotuladores por parecido. Ahora hay un modelo único (el del Lab v13), sin «A mano».
- **Manchas de color:** cada fila es una zona del dibujo → su color. `pal` «Los del dibujo» / «Rotuladores» (o «Acuarelas»); `over` guarda el color elegido a mano para ESA zona (buscado por zona más cercana, okd < .012); ↺ lo borra; cambiar `pal` borra todos. Slider «Zonas que se colorean» con «N de M»; nota si el dibujo no tiene manchas de color.
- **Huecos en blanco:** la caja de rotuladores (`box`, 1–6) con añadir/quitar, más «Huecos coloreados» y «Otro reparto».
- **Auto** deja de ser un botón: se resuelve y se marca el efectivo. Con Acuarela el selector dice «Acuarelas».
- **Migración:** `colors` y `manual` desaparecen (`own`→`pal own`; `markers`/`manual`→`pal kit`; `manual` en huecos→`box`).
- **Verificado en escritorio:** cambiar una fila solo cambia esa zona y ↺ la devuelve; Acuarela → «Acuarelas»; Huecos → caja Rojo/Amarillo/Cian; migración de los formatos viejos; consola sin errores; `tsc` y build limpios.
- **Files**: `constants/superRisoXerox.ts`, `types/strataTypes.ts`, `canvas/superRiso/{xeroxMarkers,xeroxPalette,frame}.ts`, `fx/XeroxControls.tsx`, `i18n/dictionaries/{en,es}.ts`, `REFERENCE.md`, `version.ts`, `package.json`.

### 3.19.0 — Super Riso: técnica Fotocopia (copy art)

**feat(fx)** — Selector «Técnica: Riso / Fotocopia» en el panel Super Riso. Fotocopia es el pipeline del Lab portado 1:1 (§14, «Technique Fotocopia»), con la misma calidad en escritorio y en exportaciones.
- **Motor:** 6 shaders copiados byte a byte del Lab (`shadersXerox.ts`), cadena de pasadas en `xeroxEngine.ts`; `engine.render` elige el camino por `tech`. Sin variantes con pérdida; el nivel preview solo baja la resolución.
- **CPU:** paleta de rotuladores desde los colores de la escena (`xeroxMarkers.ts`); mapas de orientación y huecos (`xeroxMaps.ts`): en exportación cada fotograma, en vivo al cambiar sus entradas y, si no, como mucho cada 300 ms en un idle callback y solo si la imagen se movió.
- **Estado:** `technique` + `xerox` (el `st.x` del Lab), saneado y migración (las escenas antiguas abren en Riso). `SET_SUPER_RISO` fusiona `xerox` campo a campo; `APPLY_SUPER_RISO_STYLE` aplica los XSTYLES con la técnica Fotocopia, `fine` incluido (Munari, Tapa abierta).
- **Panel:** `fx/XeroxControls.tsx` (Copiadora, Color a mano con lista y selector de los 16 rotuladores, Papel); 8 estilos; 69 claves nuevas en ES y EN.
- **De paso:** `fmDots` acota el desfase de la semilla como el Lab (`mod(…,1024.)`).
- **Verificado en escritorio** (escena de ejemplo, CINEMA): Fanzine a rotulador, Flyer punk y Munari frente al Lab v7 con la misma imagen: con el mismo `srcPaper` y los mismos rotuladores salen iguales; export PNG HQ con Fotocopia; selector de rotuladores; consola sin errores; `tsc` y build limpios.
- **Files**: `canvas/superRiso/{shadersXerox,xeroxEngine,xeroxParams,xeroxMarkers,xeroxMaps,xeroxPalette}.ts` (nuevos), `engine.ts`, `frame.ts`, `shadersPrint.ts`, `shadersFast.ts`, `fx/{XeroxControls,superRisoFields}.tsx` (nuevos), `fx/SuperRisoBlock.tsx`, `src/constants/superRisoXerox.ts` (nuevo), `src/constants/superRiso.ts`, `StrataContext.tsx`, `types/strataTypes.ts`, `src/i18n/dictionaries/{en,es}.ts`, `docs/super-riso.md`, `CLAUDE.md`, `src/constants/version.ts`, `package.json`.

### 3.18.0 — Super Riso L2: panel en FXPanel, i18n y lanzamiento

**feat(fx)** — Super Riso sale del flag y llega a todos: cuarto grupo del FXPanel, EN/ES y carga bajo demanda.
- **Panel:** `fx/SuperRisoBlock.tsx` (ancho útil 196 px, sin desbordes a 1366×1024 ni a 1920×1080). Visible: estilos 2×2, Tintas, Número de tintas, Reimpresión. Plegable «Ajustes de impresión» (cerrada): Papel (4 muestras con tooltip), Trama, Tamaño de trama, Imperfección, Resolución. «Calidad completa siempre» y el aviso de efecto exigente, solo con `isSuperRisoPreviewDevice()`. Botón en la píldora plegada, icono `fx-super-riso`.
- **Design system:** nuevo `DiChip` (chip con muestra de color opcional y tooltip); `DiSegmentControl` admite `tooltip` por opción.
- **Lanzamiento:** `?superriso=1` eliminado (`SUPER_RISO_URL_FLAG` fuera; estado inicial apagado). `flag.ts` carga el chunk y las texturas la primera vez que el estado lo trae encendido, en cualquier modo (también al abrir un `.dior`). Sin activarlo no se pide ni el chunk ni las texturas. Depuración, solo con `?srdebug=1`.
- **Sin WebGL2:** al activarlo, aviso (toast) y no hace nada más.
- **i18n:** 31 claves `fx.*superRiso*` en EN y ES (paridad comprobada, 391/391).
- **Verificado en escritorio:** cada control mueve la imagen por encima del ruido de fondo (distancia media de color a 16×12 ≥ 1,08 frente a 0,48 de ruido); los 4 estilos; exclusión con Riso en ambos sentidos; guardar y cargar `.dior` (la carga trae el chunk y las 4 texturas, antes 0); claro y oscuro; aviso y chip de calidad completa con `?srdebug=1&srlevel=preview`; `tsc` y build limpios.
- **Files**: `src/components/strata/fx/SuperRisoBlock.tsx` (nuevo), `fx/FXPanel.tsx`, `src/design-system/DiChip.tsx` (nuevo), `DiSegmentControl.tsx`, `index.ts`, `icons.ts`, `canvas/superRiso/flag.ts`, `canvas/renderPipeline.ts`, `src/constants/superRiso.ts`, `StrataContext.tsx`, `src/i18n/dictionaries/{en,es}.ts`, `src/constants/version.ts`, `package.json`.

### 3.17.74 — Super Riso L1: motor real, estado, niveles de calidad, reimpresión y exportaciones (entonces tras el flag)

**feat(fx)** — Super Riso pasa del prototipo (C1) a motor de producción, todavía oculto tras el flag de URL (retirado en 3.18.0: panel, i18n y lanzamiento).
- **Estado y persistencia:** `postProcessingEnabled.superRiso` + objeto `postProcessing.superRiso` (fuente única de defaults, estilos y saneado en `constants/superRiso.ts`), `SET_SUPER_RISO` / `APPLY_SUPER_RISO_STYLE`, exclusión con Riso, merge saneado en `LOAD_PROJECT` (los `.dior` antiguos abren con los defaults) y los cambios de FX marcan `isDirty` (se autoguardan).
- **Motor:** parámetros desde el estado (`fromPanel`); tintas desde los colores de relleno de las formas (`sceneInks.ts`), cacheadas por escena; srcPaper desde `drawBackground.backgroundBaseColor` (blanco en oscuro). **SEP0 sin pérdida** (`FS_SEP0_LL`): 0 px frente al lab en frame congelado, −7,5 % de GPU en SEP0 en escritorio.
- **Niveles:** medidos al activar, por tamaño de lienzo (`quality.ts`). Escritorio 1080p: 3,1 ms → completo. Descartado el readback como métrica en Chrome: medía 11 ms en 1080p para 2,9 ms de motor, porque espera también el 2D del frame, que el vivo nunca espera. Vista previa en movimiento, refinado en reposo (300 ms) y `fullQuality`. `deviceLevel.ts` publica el booleano para el aviso de L2.
- **Reimpresión:** semilla = tick puro de `reprintFps` en vivo (0 = fija); en GIF / PNG-secuencia, `floor(i · reprintFps / fpsExport)` vía `RenderContext.exportFrame`. Dos GIF salen idénticos al byte (con el grano apagado: el grano usa `Math.random` por frame, comportamiento previo).
- **Wiggle en exportación arreglado:** en GIF / PNG-secuencia, `wiggleFrame = floor(i · 4 / fps)`; estaba congelado en 0.
- **Exportaciones** en su propia instancia del motor, creada y destruida en cada una, siempre a nivel completo (PNG HQ 3840×2160 → motor a 3494×1965).
- **Hallazgo de C2a cerrado («el primer frame tras cambiar tintas difiere»):** no se reproduce (45 cambios, 695 frames, 0 desviaciones con fuente y semilla congeladas; offCtx idéntico durante 150 frames en vivo). Las diferencias aparecían al **leer el lienzo WebGL fuera del render** (desde un `requestAnimationFrame`, o al inicio del render siguiente): artefacto del instrumento, no del motor. Medir siempre dentro del render o sobre offCtx.
- Workbox: caché en tiempo de ejecución `CacheFirst` para `/textures/superRiso/`, fuera del precache.
- Depuración (overlay, Medir, `window.__superRiso`, knobs `sr*`) solo con `?srdebug=1`.

### 3.17.73 — Super Riso C2a: perfilado por pasada, nivel sin pérdida, vista previa y canalización de 2 frames (entonces tras el flag)

**perf(fx)** — iPad (3.17.72): la canalización quitó la espera de la subida; ahora la vuelta espera al motor (22/28/38 ms a .5/.75/1). El objetivo es res .75 a ≤33 ms de frame, lo que exige bajar la GPU del motor de ~28 a ~15 ms. Regla de Moisés (decisión 5): el nivel completo solo admite optimizaciones SIN PÉRDIDA y se usa en escritorio y en todas las exportaciones; la vista previa con pérdida es solo para el vivo en GPUs lentas.
- **Perfilado por pasada** (`passProfiler.ts`, fila P de "Medir"): sincronización forzada tras cada pasada, que sirve para ordenarlas pero infla el total, y temporizador de GPU por pasada en escritorio.
  - Escritorio a .75 (RTX 5070 Ti, temporizador): SEP0 ~0,9 ms, SPREAD ~0,5, SCAN ~0,4 (aunque fluctúa entre ejecuciones en ANGLE), SCREEN ~0,13; el resto, <0,03.
- **`srlossless=1`:** BLUR de PREP con un canal y salida temprana en SPREAD para tintas vacías. Idéntico al laboratorio (0 px sobre frame congelado a .75 y 1, dos cámaras y oscuro; control = 0 px). En escritorio, SPREAD −59 % y GPU del render −11 % a −34 % según la ejecución.
  - Descartada una deduplicación de `solve` en SEP0: era idéntica, pero no más rápida (presión de registros).
  - Un único target RGBA en lugar de MRT solo sirve con ≤4 tintas; la escena de prueba usa 6, así que queda para C2b.
- **`srpreview=1` / `srprevmask=N`** (vivo; implica sin pérdida): 1 SEP0 con 3 iteraciones · 2 SPREAD 3×3 · 4 SCAN 3×3 · 8 SCREEN 2×2. En escritorio, GPU del render −46 % a −52 %. Capturas al 100 % para el juicio de Moisés en `lab/renders/c2a/`.
- **`srpipe=2`:** la salida es exactamente la síncrona de dos frames antes, verificado al bit. Los dos primeros frames y cada cambio van por síncrono.
- **Exportaciones:** siempre síncronas y a nivel completo aunque el vivo esté en vista previa (el motor lo registra en `lastVariants`).
  - **Corregido:** heredaban `srres`/`srsim` del vivo. Ahora usan res 1, subida completa y mipmap, como el laboratorio.
- **Hallazgo, no arreglado:** el primer frame tras un cambio de tintas (cambio de tema) puede diferir ligeramente del siguiente (media ~1 nivel, máx. 30–40, cantidad variable entre ejecuciones), también en síncrono y con los shaders del laboratorio. La entrada del motor es idéntica y forzar el recálculo del LUT con las mismas tintas da 0 px. Hipótesis: SEP0 lee parte del LUT anterior en el frame en que este cambia. Ticket para C2b.

### 3.17.72 — Super Riso C1c: subida canalizada y retención a 12 fps (entonces tras el flag)

**perf(fx)** — Medido en iPad (3.17.71): todo el coste de Super Riso está en `texImage2D`, 19–24 ms casi fijos incluso subiendo 622×427. Es una sincronización: WebKit espera a que termine el dibujo 2D pendiente del frame antes de entregar el canvas a WebGL. Esta versión prueba a esquivarla, todo tras el flag de URL de entonces (retirado en 3.18.0); sin flag no cambia nada.
- **`srpipe=1`, subida canalizada.** `renderPipeline` llama a `beginSuperRisoFrame()` antes de la fase 1; es el único cambio en el pipeline y solo ocurre con el flag. Ahí se sube el aplanado del frame anterior y corre el motor, cuando aún no hay 2D de este frame pendiente. La fase 3 aplana el frame actual para el siguiente y muestra el resultado con 1 frame de retraso.
  - Primer frame, cambio de tamaño, de tema o de parámetros: ese frame va por síncrono, nunca con un resultado viejo. Lo elegí así para no tener frames sin efecto al activar.
  - Las exportaciones van siempre por síncrono, sobre su propio canvas de aplanado. Se detectan por `skipCinematicOverlays`, sin tocar `RenderContext`.
- **`srhold=1`, retención:** el motor solo corre en los ticks de 12 fps; entre ticks se redibuja una copia 2D del último resultado. Es el plan B estético: toda la imagen avanza a 12 fps.
- **"Medir":** A bypass · B res .5 síncrono · C res .5 pipe · D res .75 pipe · E res 1 pipe · F res 1 pipe+hold, con sim-upload en todas salvo A. El informe añade subida p95, ms "sin explicar" (frame − bypass − Super Riso), los frames por camino (pipe/sync/held) y dónde cae la espera.
- **Verificado en escritorio sobre frame congelado** (control = 0 px):
  - El frame N canalizado es idéntico al bit al síncrono de N−1, y el primer frame es idéntico al síncrono.
  - Al cambiar de tema: el frame del cambio va síncrono e idéntico al síncrono oscuro, y el siguiente vuelve a pipe.
  - Al cambiar de tamaño: el frame del cambio va síncrono y el siguiente es idéntico al síncrono. La única diferencia es el grano, que se regenera con `Math.random` al redimensionar; pasa igual sin pipe y sin Super Riso, así que es previo.
  - PNG HQ y GIF con pipe activo pasan por la ruta síncrona y el vivo sigue en pipe. Las exportaciones no son deterministas entre sí ni sin pipe ni sin Super Riso (comportamiento previo), así que la identidad byte a byte no es comprobable.

### 3.17.71 — Super Riso C1b: desglose del puente 2D↔WebGL y caminos alternativos (entonces tras el flag)

**perf(fx)** — Medido en iPad (3.17.69): la CPU de Super Riso es de ~25 ms fijos, independientes de la resolución de simulación, y en Chrome de escritorio es de 0,1 ms. El cuello de botella es el puente 2D↔WebGL, no el motor. Esta versión mide cada etapa por separado y prueba caminos alternativos, todo tras el flag de URL de entonces (retirado en 3.18.0); sin el flag no cambia nada.
- **Desglose por etapa** (CPU p50 por fila del informe de "Medir"): aplanado, subida (`texImage2D`), `generateMipmap`, render del motor y vuelta (`drawImage` a offCtx), más la espera de `createImageBitmap` aparte. En WebKit las esperas síncronas caen en la etapa que las provoca.
- **Caminos nuevos** (`bridge.ts`, knobs en la URL):
  - `srsim=1`: aplanado y subida al tamaño de la simulación.
  - `sroff=1`: motor en `OffscreenCanvas` y vuelta por `transferToImageBitmap`; sin OffscreenCanvas+WebGL2 cae al canvas DOM y el informe lo dice.
  - `srbitmap=1`: subida por `createImageBitmap`, con un frame de latencia y solo en vivo; las exportaciones siguen síncronas.
  - `srmip=0` pasa a quitar SOLO el mipmap, porque con `srsim` la propia reducción 2D cumple esa función.
- **Secuencia de "Medir":** A bypass · B res .5 actual · C +sim-upload · D +sin mip · E +offscreen · F +bitmap · G y H con la mejor de C–F (menor frame p50, elegida en ejecución) a res 1 y .75.
- **Verificado en escritorio sobre un frame congelado** (cámara, semilla, `performance.now` y `Date.now` fijados; control del mismo camino dos veces = 0 píxeles):
  - C frente a D: idénticos.
  - D frente a E: 0,06 % de píxeles, ≤2 niveles.
  - E frente a F: idénticos, ya asentado.
  - B frente a C: puntos de trama sueltos que cruzan el umbral (media 1,6 niveles); a ojo, indistinguibles.

### 3.17.70 — Safari en pestaña: la interfaz ya no se corta por abajo

**fix(layout)** — En iPad, en Safari con barras visibles (no en la PWA instalada), el borde inferior del panel de paleta, de la barra inferior y del overlay quedaba cortado ~100 px. Causa: el root era `h-[100vh]` (v3.10.9) y en Safari `100vh` es la altura **sin** barras, así que el root excedía el área visible y todo lo anclado con `position:absolute; bottom` dentro de él caía fuera (los `position:fixed` ya iban bien, por eso solo fallaban unos). Hipótesis confirmada en el código —única fuente de la altura del root, `useIsStandalone` solo se usaba en `TopBar`—; el comportamiento de iOS no es reproducible en Chrome (ver verificación).
- `App.tsx`: el root usa la clase `app-root` más `app-root--standalone` o `app-root--browser` según `useIsStandalone()`.
- `globals.css`: **standalone = `100vh` estático, exactamente como v3.10.9** (esquiva el Bug A de `dvh` y el Bug B de `position:fixed`; el `env(safe-area-inset-top)` de `TopBar` no se toca). **Navegador = `100dvh`** dentro de `@supports (height: 100dvh)`, con `100vh` de *fallback*. La variable `--app-h` expone la misma altura.
- `FXPanel` y `LayersPanel`: sus `maxHeight: calc(100vh - …)` pasan a `calc(var(--app-h, 100vh) - …)`, para no excederse de la altura visible.
- Verificado en Chrome (build de producción) a 1366×1024, 1024×1366, 1180×820 y 820×1180, en DRAW y CINEMA, con standalone emulado y sin él: el root mide `innerHeight`, sin scroll, paleta y barra inferior a 12 px del borde y paneles dentro del viewport. **No verificable sin iPad real:** la diferencia `100vh`/`100dvh` con barras de Safari, el comportamiento de `dvh` al mostrar u ocultar las barras, y que la PWA standalone siga igual.

### 3.17.69 — Super Riso: modo de medición automático (entonces tras el flag)

**feat(fx)** — El overlay del flag de URL (hoy `?srdebug=1`) gana un botón **Medir** (táctil, ≥44 px) que ejecuta sin recargar 5 configuraciones (bypass · defecto · `preserveDrawingBuffer:false` · +res 0.75 · +res 0.5; 2 s de calentamiento descartados + 8 s medidos cada una), restaura la configuración previa y entrega un texto plano con datos del dispositivo (UA, DPR, tamaño del canvas y de simulación, GPU, `MAX_TEXTURE_SIZE`, versión, tema, preset) y una tabla (fps, ms de frame p50/p95, CPU de Super Riso, GPU si hay temporizador). Botón **Copiar** con *fallback* a texto seleccionable. Cambiar `preserveDrawingBuffer` recrea el contexto WebGL sobre un canvas nuevo. Único cambio fuera de `canvas/superRiso/`: `renderPipeline` pasa el preset y la velocidad de cámara a la llamada (para avisar si no se está en CINEMA o la cámara no se mueve). Sin flag, nada cambia.

### 3.17.68 — Super Riso, oculto tras el flag de URL (histórico)

**feat(fx)** — El prototipo C1 de Super Riso entra en main **oculto**: sin el flag `?superriso=1` (retirado en 3.18.0) el comportamiento es el de 3.17.67 (verificado: no se importa el chunk, no se piden texturas, no hay contexto WebGL, ni overlay ni `window.__superRiso`). Con el flag: motor WebGL2 portado del laboratorio (shaders idénticos al byte), estilo fijo "Taller limpio", tintas `dpal` calculadas una vez por tema, reimpresión a 12 fps, salida opaca con transferencia `source-over`, `try/catch` total y manejo de pérdida/restauración de contexto. Medido en escritorio (RTX 5070 Ti): +~0,4 ms de frame, ~4–5 ms de GPU. **Pendiente: medirlo en iPad en producción.** Sin estado, panel, persistencia ni i18n (C2–C4). CLAUDE.md, filtro de FX nº 5: enmendado con la excepción única de Super Riso. Crédito de riso-colors (MIT) en `Attributions.md`.

### 3.17.67 — La analítica solo sale desde producción

**fix(analytics)** — GA4 se enviaba también desde builds de producción servidos en `localhost` (`vite preview`), ensuciando los datos con pruebas locales (detectado en el spike de Super Riso: unas 25 cargas de medición llegaron a la propiedad con `dl=localhost`). Causa: la puerta era `import.meta.env.DEV`, que es `false` en cualquier build de producción, y el snippet de `index.html` cargaba `gtag.js` y disparaba `page_view` en incondicional.
- `index.html`: `gtag.js` solo se inyecta si `location.hostname === 'diorame.dumaker.com'` (el dominio de `public/CNAME`) o `VITE_GA_DEBUG=1`. En cualquier otro host no hay petición a googletagmanager.
- `analytics.ts`: `IS_DEV` pasa a ser `DEV || hostname !== 'diorame.dumaker.com'`, así que en otros hosts se loguea en consola como en dev.

### 3.14.1 — Revertido el riso de 3.14.0

**revert(fx)** — La reescritura del riso (3.14.0) se retira entera: `risoInk.ts` eliminado y `applyRisoV2` restaurado sin cambios. Veredicto visual en dispositivo: *"terrible, prefiero 1000 veces el riso anterior — una textura sin sentido, mal aplicada y sin ningún tipo de sentido estético"*. En la captura, el moteado de carga de tinta se reescalaba como **bloques duros** de decenas de píxeles sobre todo el lienzo.

**El fallo de método, que importa más que el efecto**: la reescritura se validó con proxies numéricos —σ de luminancia, % de tinta conservada, luminancia de borde frente a interior— medidos sobre **una mancha sólida aislada**, nunca sobre un dibujo real y **sin mirar el resultado ni una vez**. Todas las métricas dieron bien y el efecto era inservible. Los números decían "3.7× más textura" y lo que había era ruido a bloques.

**Regla que sale de aquí**: un FX no se da por bueno con estadística. Antes de commitear hay que **renderizar un frame a archivo y mirarlo**, y sobre contenido real, no sobre un rectángulo de prueba. Ver también 3.13.3, donde un efecto correcto y medido tampoco valía nada.

Riso queda como estaba en 3.13.3. La versión sube en vez de volver a 3.13.3 porque Diorame es PWA: retroceder el número rompe el flujo de actualización del service worker.

- **Files**: `src/components/strata/canvas/risoInk.ts` (eliminado), `postProcessing.ts`, `renderPipeline.ts`, `src/constants/version.ts`, `package.json`.

---


### 3.13.3 — Desregistro eliminado del catálogo: correcto no es lo mismo que valioso

**revert(fx)** — El FX de desregistro se retira por completo (tipos, estado, panel, icono, i18n, módulo). Veredicto en revisión visual, tras la corrección de 3.13.2: *"no es un efecto atractivo, ni aporta, tan solo mueve sutilmente las capas"*.

**La lección, que es la razón de conservar esta entrada**: 3.13.0 era **conceptualmente erróneo** (fantasma translúcido = visión doble) y 3.13.2 lo dejó **conceptualmente correcto** — planchas rígidas por tinta, separación garantizada, eje de avance del papel, todo medido y verificado. Y aun así el efecto no valía nada. Un desplazamiento de capas en bloque, sobre un lienzo digital que no tiene la trama ni el registro físico de una imprenta, se lee como capas mal colocadas y punto: **la textura risográfica de Diorame ya la aportan `riso` y `grain`, que operan a escala de grano, y ahí es donde vive el carácter del medio.** El desregistro necesita ese contexto de grano y superposición de tramas para leerse como imprenta; aislado, es solo una traslación.

Corolario para el criterio de futuros FX: la verificación técnica (medí duplicación cero, tinta sólida, separación mínima entre planchas) **prueba que el código hace lo que dice, no que el efecto merezca existir**. Esas son dos preguntas distintas y solo la segunda la responde el ojo.

**Retrocompatibilidad**: los `.dior` guardados con 3.13.0-3.13.2 llevan claves `misregistration` en `postProcessing`/`postProcessingEnabled`. `LOAD_PROJECT` mergea por spread, así que la clave sobrante entra en el estado y nadie la consulta jamás — sin migración y sin ruido.

- **Files**: `src/components/strata/canvas/misregistration.ts` (eliminado), `composeLayer.ts`, `renderLayerBody.ts`, `renderPipeline.ts`, `src/types/strataTypes.ts`, `src/components/strata/StrataContext.tsx`, `src/components/strata/fx/FXPanel.tsx`, `src/design-system/icons.ts`, `src/i18n/dictionaries/{en,es}.ts`, `src/constants/version.ts`, `package.json`.

---

### 3.13.2 — Desregistro: enfoque correcto (la plancha es la tinta)

> **[ELIMINADO en 3.13.3]** — El enfoque de esta entrada es el correcto y está verificado, pero el efecto resultante no aportaba valor artístico y se retiró del catálogo. Se conserva por el método (modelar el proceso físico, no la apariencia) y por el hallazgo del reparto por rango frente al hash.

**fix(fx)** — El efecto de 3.13.0 era **conceptualmente erróneo**, cazado en revisión visual: *"simula más bien mareo o ir drogado, una duplicación desenfocada de las capas con transparencia sutil"*. Diagnóstico exacto. Se conserva aquí porque es el tipo de error que se repite si no se documenta.

**Qué estaba mal**: estampaba la imagen **ya compuesta** desplazada, en `screen` y al 35% de alfa. Eso duplica *todo el dibujo* como un fantasma translúcido — visión doble. Una Riso no hace nada de eso.

**Cómo funciona de verdad**: la Riso imprime **una plancha por tinta**, una pasada cada una. Entre pasadas el papel se recarga y cae desviado, así que cada tinta se desplaza **como bloque rígido respecto a las demás**. No se duplica nada y nada se vuelve translúcido: cada tinta se imprime una vez, sólida. Lo que se ve es la *consecuencia* — donde dos tintas debían encontrarse se abre **una hendidura de papel desnudo**, y donde ahora se montan, la tinta se dobla y oscurece.

**La traducción a Diorame estaba delante todo el tiempo: las capas SON las planchas.** El efecto es per-capa, sobre el paso de composición, no un post-proceso sobre el frame terminado. Las hendiduras de papel salen solas: al mover una capa se descubre lo que había debajo.

**Tres decisiones que le dan la calidad gráfica**:
- **La unidad que se mueve es la TINTA, no la capa.** `buildPlateMap` agrupa las capas por color: dos capas del mismo hex se habrían impreso en la misma pasada, así que viajan juntas. Indexar por índice de capa habría delatado el truco.
- **Las direcciones se reparten entre las tintas PRESENTES, no se hashean por color.** Primer intento: hash del hex → ángulo. Falla en silencio, y la medición lo destapó — sobre una paleta de 12 colores, **5 de 66 pares caían a menos de 4 px uno de otro**, y en la escena de ejemplo el verde y el negro quedaban a 1 px: esas planchas viajan como una sola, justo entre las que el efecto debía notarse. Repartir por rango garantiza separación 360/n sea cual sea la paleta (mínimo medido: 5-13 px para 2-6 planchas).
- **El abanico arranca en el eje de avance del papel** (cuarto de vuelta) y el eje transversal va atenuado (`CROSS_AXIS_BIAS = 0.6`): el papel pasa por rodillos, así que el desregistro real deriva sobre todo en la dirección de alimentación. Con 2 o 3 tintas el resultado es puramente vertical, que es exactamente el aspecto de una Riso mal registrada.

**La plancha 0 es la referencia y no se mueve**, así que la composición no deriva en bloque; y un dibujo de **una sola tinta no muestra nada**, que es lo correcto: una tinta no puede estar desregistrada consigo misma.

Recorrido máximo 13 px (≈2 mm en A4 a ~1366 px de ancho, el extremo de una impresión descuidada), offsets **enteros** (un desplazamiento subpíxel remuestrea la plancha y se lee como desenfoque, no como desajuste) o alineados a la rejilla si pixel art está activo. El offset envuelve los pasos 5-6 de `composeLayer` — los únicos que escriben al offscreen — así que el glow viaja con su tinta.

**Verificado** midiendo la composición real: 10.000 px pintados, **exactamente los mismos que la fuente** (cero duplicación); **cero píxeles semitransparentes** (tinta sólida); bbox trasladado exactamente por el offset (bloque rígido). Separación mínima entre planchas de 5 a 13 px para 2-6 tintas; intensidad 0 y tinta única dan (0,0) exacto; `renderScale = 2` duplica el recorrido.

- **Files**: `src/components/strata/canvas/misregistration.ts` (reescrito), `src/components/strata/canvas/composeLayer.ts`, `src/components/strata/canvas/renderLayerBody.ts`, `src/components/strata/canvas/renderPipeline.ts`, `src/constants/version.ts`, `package.json`.

---


### 3.13.1 — Commit-on-release en los sliders de gradiente

**fix(undo)** — Cierra el único pendiente que dejó abierto el contrato híbrido (anotado en la entrada de 3.11.2). Los tres ajustes de gradiente mutaban `layerGradParams` en vivo sin tocar el historial: el valor viajaba **a caballo del siguiente snapshot de contenido**, así que el próximo trazo lo horneaba y deshacer ese trazo revertía también el gradiente — un ajuste que el usuario nunca asoció a ese undo.

**No es un contrato nuevo, es una instancia más del de 3.11.3.** El gradiente no regenera shapes (se aplica en render-time), así que "material" significa: *¿hay tinta a la que este gradiente repinte?* — el mismo test que ya usa `SET_PALETTE_MODE`.

- Los tres setters existentes pasan a ser **el preview del drag** (fuera del historial, como `SET_BRUSH_THICKNESS_PREVIEW`) y marcan `gradParamsPendingCommit`, un flag transitorio que no entra en `HistorySnapshot` ni se serializa en `.dior`.
- **`COMMIT_PALETTE_GRADIENT`** (nuevo, disparado en `onPointerUp`/`onPointerCancel` — pointer events, no mouse, para que funcione bajo un dedo): sin flag pendiente es no-op (un tap que no movió nada no merece paso ni patch); con shapes afectadas empuja **un único** paso de undo para todo el drag; sin shapes hace `patchCurrentSnapshot` (last-writer-wins).
- **`SET_PALETTE_GRADIENT_TYPE`** patchea siempre. Solo llega en cascada detrás de `SET_PALETTE_MODE` (`PaletteHeader` dispara ambas para un tap), y MODE ya aplicó el contrato para ese gesto: patchear completa su par post-cambio en vez de abrir un segundo paso para lo que el usuario sintió como una sola acción.

**Verificado** (instrumentando el reducer real, escena de ejemplo con 2369 shapes): capa vacía → drag de 3 pasos deja el historial en 1 entrada y estampa 270° en el snapshot presente (ningún undo posterior lo resucita). Capa con 28 shapes → el mismo drag produce **exactamente un** paso (hist 1→2) con el par post-cambio; el undo devuelve el gradiente al estado previo y el redo lo reaplica. Gesto plano→fade → un solo paso, con `gradType: 'fade'` en el snapshot (sin el patch quedaría `'solid'` y deshacer hasta ahí resucitaría el tipo equivocado). Regresión: `COMMIT_BRUSH_THICKNESS` sin preview sigue sin crear paso muerto.

- **Files**: `src/components/strata/StrataContext.tsx`, `src/components/strata/colorpalette/GradientControls.tsx`, `src/types/strataTypes.ts`, `CLAUDE.md`, `src/constants/version.ts`, `package.json`.

---

### 3.13.0 — Desregistro de tintas como FX propio

> **[CORREGIDO en 3.13.2, ELIMINADO en 3.13.3]** — El enfoque de esta entrada (fantasma translúcido de la imagen compuesta) era conceptualmente erróneo: se leía como visión doble, no como imprenta. Ver 3.13.2 para el modelo correcto y 3.13.3 para por qué el efecto acabó retirándose igualmente.

**feat(fx)** — El fantasma de tintas desalineadas vivía enterrado dentro de `applyRisoV2` como pasada 3, a opacidad fija `intensity * 0.08` y sin control: el rasgo más reconociblemente risográfico del pipeline era invisible salvo que supieras que estaba. Ahora es un efecto propio del grupo Texture con su slider 0-1.

**Decisiones**:
- **Riso conserva su pasada interna.** Delegarla obligaría a una migración en `LOAD_PROJECT` que encendería un toggle en silencio en proyectos ya guardados. Con los dos activos los fantasmas se acumulan — coherente artísticamente, y es la única opción con retrocompatibilidad exacta del `.dior`.
- **Estático, no animado.** El desregistro real de imprenta está horneado en la copia; animarlo se lee como jitter digital, no como papel. Mantiene además el export determinista. (El grunge sí se anima, pero porque simula suciedad de proyección, que sí cambia frame a frame.)
- **Dos placas en diagonales opuestas** `(2,1)` y `(-1,-2)`, con recorrido `(1 + intensity·3)·renderScale` y **offsets redondeados a entero** — un desplazamiento subpíxel remuestrea el fantasma y lo hace hervir cuando la cámara se mueve.
- **Ubicación**: fase 3, sobre el offscreen, después de riso y antes de la transferencia con aberración cromática — así los fantasmas arrastran el grano riso y viñeta/grano/grunge los ven como una sola imagen.

**Verificado** (midiendo el bbox de píxeles pintados sobre el módulo real): intensidad 0 deja el bbox intacto (no-op exacto); a 0.5 las placas caen en (+5,+3) y (−2,−5); a 1.0 en (+8,+4) y (−4,−8); con `renderScale = 2` se duplican exactamente. Dos invocaciones idénticas producen los mismos bytes — sin parpadeo entre frames.

**Nota de arquitectura**: la píldora colapsada del FXPanel **no deriva del catálogo declarativo** — son botones escritos a mano. Un FX nuevo exige tocar los dos sitios.

- **Files**: `src/components/strata/canvas/misregistration.ts` (nuevo), `src/components/strata/canvas/renderPipeline.ts`, `src/types/strataTypes.ts`, `src/components/strata/StrataContext.tsx`, `src/components/strata/fx/FXPanel.tsx`, `src/design-system/icons.ts`, `src/i18n/dictionaries/{en,es}.ts`, `src/constants/version.ts`, `package.json`.

---

### 3.12.0 — Glow y DoF vivos en iPad: blur sin `ctx.filter`

**feat(fx)** — Los dos FX más cinemáticos del catálogo (Glow y **DoF con su rack focus automático del preset Storytelling**) estaban muertos en iPadOS: WebKit acepta la asignación de `ctx.filter` y la ignora en silencio. La app lo detectaba (`supportsCanvasFilter()`) y, en vez de resolverlo, avisaba — badge de warning en la fila del panel, toast al activar, y un efecto que no hacía nada. Es decir: la profundidad de campo, el rasgo más "cine" del producto, no existía en el dispositivo principal de trabajo y validación.

**Solución**: `applyBlurCompat()` en `canvas/blurCompat.ts` — aproximación de blur gaussiano por **mip chain con `drawImage`**: mitades hacia abajo hasta el nivel objetivo, reconstrucción por dobles hacia arriba. Sin `getImageData`: todo son blits acelerados por GPU, universales en cualquier navegador.

**Dos trampas resueltas en la calibración** (ambas medidas, no supuestas):

1. **El blur de una mip chain está cuantizado a potencias de dos** — a secas produce mesetas y saltos en el slider (la respuesta medida era no monótona: radio 20 → σ 29.6 pero radio 30 → σ 27.3). Se corrige mezclando los dos niveles adyacentes por la parte fraccionaria del nivel, lo que da una respuesta continua.
2. **`source-over` con `globalAlpha` NO es una mezcla lineal**: atenúa el destino por `(1 − mix·srcAlpha)`, no por `(1 − mix)`, así que en las colas del blur sobrevive el nivel nítido y el radio efectivo colapsa (σ 26 donde tocaban 40). La mezcla honesta es `destination-out` con relleno alpha=mix para escalar el destino, y luego `lighter` con `globalAlpha=mix` para sumar encima.

**Calibración verificada** (segundo momento de la derivada del borde, medido contra `ctx.filter` en Chrome): σ ≈ **0.68 · downscale total** ⇒ `BLUR_COMPAT_K = 0.68` hace que `radius` signifique lo mismo en ambas rutas. Error ≤ 8.3% en todo el rango vivo (4–65 px) y respuesta monótona; en el rango de export HQ (hasta 130 px) ≤ 18%.

**Contrato de la función**: el draw final atraviesa el `globalCompositeOperation` y `globalAlpha` vigentes en el contexto destino — sustituye exactamente al `drawImage` que reemplaza. Esto es lo que permite que `applyDoFBlur`, que **es también la composición de la capa al offscreen**, no altere ni el orden ni el alfa de la mezcla. Verificado: con `dofBlur = 0` el resultado es idéntico bit a bit al de 3.11.3.

**Fallback, no sustitución**: la ruta nativa se mantiene íntegra donde `ctx.filter` funciona (Chrome/Firefox renderizan byte-idéntico a 3.11.3); el camino nuevo solo entra donde el efecto era inservible, así que el riesgo es unidireccional. Flag de desarrollo `localStorage['diorame-force-blur-compat'] = 'true'` para forzar la ruta compat en desktop y comparar ambas lado a lado.

**Coste medido en desktop**: 20 blurs a pantalla completa con radio 65 (el peor caso por frame: 10 capas × glow+dof) en **~1 ms** — las pasadas intermedias son minúsculas. Respeta `renderScale` sin contrato nuevo: los radios llegan ya escalados desde `applyGlow`/`composeLayer`, y a `scale=2` el área de bloom crece como debe.

**Validado en dispositivo (iPad Pro)**: ambos efectos funcionan. **Coste real aceptado como quirk**: en escenas complejas el iPad Pro se atasca. El blur es per-capa (hasta 10 por frame, y glow + DoF pueden sumar dos por capa), así que el coste escala con el número de capas visibles, no con el radio. Decisión: se acepta — el efecto existe donde antes no existía, y bajar el coste exigiría desacoplar el blur del bucle de capas (compartir un mip por radio, o componer el DoF por bandas de profundidad en vez de por capa). Anotado por si algún día molesta; **no es deuda agendada**.

**Retirada del gate**: eliminados `browserUnsupported` del catálogo de `FXPanel`, el prop y los 6 badges de `FXRow`, los dos botones envueltos de la píldora colapsada, y la clave i18n `fx.common.browserUnsupported` en ambos diccionarios. `browserCapabilities.ts` se conserva: ahora su consumidor es el router de blur.

- **Files**: `src/components/strata/canvas/blurCompat.ts` (nuevo), `src/components/strata/canvas/postProcessing.ts`, `src/components/strata/fx/FXPanel.tsx`, `src/components/strata/fx/FXRow.tsx`, `src/i18n/dictionaries/{en,es}.ts`, `src/constants/version.ts`, `package.json`.

---

### 3.11.3 — Undo híbrido: el selector viaja solo con los pasos materiales

**fix(undo)** — El contrato contenido-puro de 3.11.2 sobrecorrigió: deshacer el restyle de trazos devolvía la geometría pero dejaba el selector marcando el estilo nuevo (UI mentirosa), y deshacer un remapeo de paleta restauraba los hex viejos con el selector en la paleta nueva (mezcla de colores de ambas paletas). Validado en dispositivo como antinatural.

**Insight de diseño**: los selectores de tipo de trazo y paleta de Diorame NO son preferencias de herramienta (brush size de Photoshop) — son **displays de propiedades del documento** (estilo de la capa, set de tintas), como el blend mode de una capa: cuando su cambio altera el lienzo, deshacerlo debe revertir contenido Y selector juntos.

**Contrato híbrido**:
- **Cambio material** (restyle/remapeo modificó shapes): paso de undo con snapshot del par post-cambio (`shapes` + `layerBrushSettings`/`activePaletteId`). El selector viaja con undo/redo — canvas y selector nunca se desincronizan.
- **Selección pura** (nada que restylar/remapear): sin paso de undo, y **last-writer-wins** — `patchCurrentSnapshot()` estampa el valor nuevo sobre el snapshot presente, de modo que un undo posterior jamás resucita la selección vieja. (Esta pieza es la que faltaba en 3.7.3 y la fuga que empujó a 3.11.2.)
- `SET_PALETTE_MODE` (plano/degradado) entra al mismo modelo: en capa vacía ya no crea paso muerto.
- `createSnapshot` **materializa** el brush efectivo de la capa activa cuando el mapa no tiene entrada (las capas solo escriben su entrada al primer cambio explícito; sin materializar, el undo caía al valor vivo y el selector no viajaba — cazado en verificación).
- Se mantienen de 3.11.2: `hiddenLayers`/`locked3DLayers` fuera del historial (estado de vista puro), fix de capa fantasma en `DELETE_CURRENT_LAYER`, y guards anti-paso-muerto.

**Validado** (dev, instrumentando el estado real del reducer): flujo completo trazo→restyle→trazo→undo×2 (primer undo no mueve selector; segundo deshace restyle y marca el tipo anterior); redo re-aplica restyle y selector; paleta: selección pura sobrevive al undo, remapeo viaja con undo/redo sin mezcla; conteo de pasos exacto (sin pasos muertos ni pasos de más). **Validado en dispositivo (iPad)**: flujos de trazo y paleta confirmados naturales, sin fricción.

- **Files**: `src/types/strataTypes.ts`, `src/components/strata/StrataContext.tsx`, `src/constants/version.ts`, `package.json`.

---

### 3.11.2 — Undo restaura contenido, nunca herramienta (contrato nuevo de historial)

> **[REFINADO en 3.11.3]** — El modelo contenido-puro de esta entrada generó selector mentiroso tras deshacer restyles y mezcla de paletas tras deshacer remapeos. Sus otras piezas (snapshot de capa fantasma, guards, hiddenLayers/locked3D fuera del historial) siguen vigentes. Ver 3.11.3.

**fix(undo)** — Deshacer un trazo también desmarcaba el tipo de trazo elegido y devolvía la paleta activa a la anterior — antinatural frente al estándar de software de diseño (Photoshop/Procreate: undo toca el documento, no la herramienta). El audit destapó **cinco defectos de la misma familia**:

1. UNDO/REDO restauraban estado de herramienta desde el snapshot: `layerBrushSettings` → `brushMode`/`currentBrushThickness`, y `activePaletteId`/`palette`.
2. `SET_BRUSH_MODE` y `SET_ACTIVE_PALETTE` snapshoteaban `{...state, shapes: nuevas}` — shapes post-cambio con el setting pre-cambio (snapshot inconsistente: el undo del siguiente trazo "desmarcaba" el selector).
3. `TOGGLE_3D_LOCK` no pusheaba historial pero `locked3DLayers` sí se restauraba → deshacer tras bloquear una capa en 3D revertía el candado en silencio.
4. `DELETE_CURRENT_LAYER` snapshoteaba shapes reindexadas con `totalLayers` y mapas per-layer viejos → undo/redo cruzando un borrado resucitaba una capa fantasma con modos de render desalineados (corrupción real).
5. Los snapshots iniciales (`initialState`, `CLEAR_CANVAS`) omitían `activePaletteId` (TS no lo caza: `vite build` no typechequea) → deshacer hasta el fondo tras un clear corrompía la paleta a `undefined`.

**Contrato nuevo**: `HistorySnapshot` adelgazado a contenido puro — `{ shapes, totalLayers, layerRenderModes, layerGradParams }`. UNDO/REDO preservan en vivo todo el estado de herramienta/vista (`hiddenLayers` ya lo hacía; ahora también `locked3DLayers`, brush settings y paleta activa). Si el undo fuerza salto de capa (cambio de conteo), el brush adopta la memoria per-layer VIVA de la capa destino — mismo comportamiento que el cambio manual (`SET_CURRENT_LAYER`).

**Guards anti-paso-muerto**: `SET_BRUSH_MODE`, `SET_ACTIVE_PALETTE` y `COMMIT_BRUSH_THICKNESS` solo pushean historial si realmente modificaron shapes (regeneración de trazos / remapeo de colores). Cambiar tipo de trazo en capa vacía o alternar paleta con canvas vacío = cambio de herramienta puro, cero entradas de undo.

**Reversión documentada**: esto invierte deliberadamente el modelo de **3.7.3** (que hizo que undo restaurara selector de paleta y brush para "sincronizar" — ver anotación en esa entrada). El síntoma que 3.7.3 quería curar (ajuste pegado tras undo) era real, pero el remedio conflaba selector con contenido; el modelo vigente restaura el contenido (hex/geometría embebidos en las shapes) sin tocar el selector. Trade-off aceptado: deshacer MÁS ALLÁ de un restyle de trazo/paleta puede dejar capa con trazos estilo X y selector marcando Y (modos mixtos por capa son representables — cada shape hornea su `brushMode`/`brushThickness`/hex).

**Pendiente conocido (fuera de scope)** — **[RESUELTO en 3.13.1]**: los sliders de gradiente (`SET_PALETTE_GRADIENT_ANGLE`/`INTENSITY`/`TYPE`) no creaban paso de undo propio; sus ajustes viajaban a caballo del siguiente snapshot de contenido y se revertían al deshacerlo. Curado con commit-on-release, como el ciclo de thickness.

- **Validado** (dev, funcional): toggle de paleta en canvas vacío no crea paso de undo (botón undo sigue deshabilitado); dibujar + deshacer elimina el trazo y el selector de paleta NO se mueve; toggle con contenido crea paso propio (remapeo) y deshacerlo restaura colores sin mover el selector; truncado de rama redo intacto; cero errores de consola. Pendiente validación en dispositivo: flujo de tipo de trazo, candado 3D y borrar-capa+undo.
- **Files**: `src/types/strataTypes.ts` (HistorySnapshot), `src/components/strata/StrataContext.tsx` (createSnapshot, UNDO, REDO, SET_BRUSH_MODE, SET_ACTIVE_PALETTE, COMMIT_BRUSH_THICKNESS, DELETE_CURRENT_LAYER, initialState, CLEAR_CANVAS, LOAD_PROJECT), `src/constants/version.ts`, `package.json`.

---

### 3.11.1 — Fix export iPad: descargas silenciosamente descartadas (PNG/SVG/MP4/GIF/ZIP)

**fix(export)** — En iPad (Safari y PWA standalone), exportar imagen en Modo Cine mostraba el toast de éxito pero no guardaba archivo ni abría el share sheet nativo. Desktop funcionaba. **Causa raíz doble en `exportAsPNG`, y ninguna lanza excepción — de ahí el falso éxito:**

- **`toDataURL` (data: URL gigante)**: iPadOS WebKit descarta en silencio las descargas de `data:` URLs grandes (varios MB de base64; hasta 8192px de lado en HQ). Desktop Chrome las acepta — por eso el bug era invisible fuera de iPad.
- **Anchor desacoplado del DOM**: iOS Safari no honra de forma fiable `.click()` en un `<a>` no insertado en el documento.

Los otros 4 sinks de descarga (SVG, MP4, GIF, ZIP de secuencia PNG) usaban blob URL (correcto) pero compartían el anchor desacoplado + `revokeObjectURL` **síncrono** tras el click — race con el share sheet async de iOS: la URL muere antes de que WebKit la lea.

**Fix**: `src/utils/downloadBlob.ts` (nuevo) replica el patrón del guardado `.dior` (`useSaveLoad.ts`), ya verificado en producción en iPad: blob URL + anchor oculto añadido al `body` + cleanup/revoke diferido (200ms, mismo valor que el flujo `.dior`). Los 5 sinks migrados al helper. `exportAsPNG` pasa de `toDataURL` a `canvas.toBlob` (async — evita además el pico de memoria del string base64 en iOS): toasts y `onFinish` resuelven en el callback, con rama de error si `toBlob` devuelve `null`.

**Regla destilada** (también en CLAUDE.md): toda descarga de archivo nueva DEBE usar `downloadBlob()` — nunca `toDataURL` + anchor, nunca anchor fuera del DOM, nunca revoke síncrono.

**Falso diagnóstico descartado**: no era necesario `navigator.share()` para obtener el diálogo nativo — el patrón `<a download>` bien ejecutado ya lo abre en standalone, y `navigator.share` exige activación de usuario transitoria que la cadena dispatch → useEffect → re-render HQ no garantiza (riesgo de `NotAllowedError` intermitente).

- **Validado**: iPad real (export estándar + HQ en Modo Cine → aparece el share sheet nativo y el archivo se guarda de verdad); desktop sin regresión (verificación funcional en dev: anchor con `blob:` URL adjunto al body, cleanup diferido ejecutado, cero errores de consola nuevos).
- **Files**: `src/utils/downloadBlob.ts` (nuevo), `src/components/strata/canvas/exportHandlers.ts`, `src/components/strata/canvas/gifHandler.ts`, `src/components/strata/canvas/pngSequenceHandler.ts`, `src/constants/version.ts`, `src/REFERENCE.md`.

---

### 3.11.0 — Fuentes auto-hospedadas (offline) vía @fontsource

**feat(pwa)** — La tipografía deja de depender del CDN de Google Fonts y funciona **offline** dentro de la PWA. Antes había **dos** puntos de carga CDN: el `<link>` de `index.html` (7 familias) y un `useEffect` dentro de `StrataCanvas.tsx` que inyectaba un `<link>` dinámico para las 5 fuentes del canvas. Ambos eliminados.

- **7 familias auto-hospedadas vía `@fontsource`** (woff2 bundleado, subset **latin** — cubre EN/ES; otros subsets omitidos a propósito para no inflar el precache):
  - **UI** (`design-system/tokens.ts`): Manrope 400/500/600/700 · Sora 400/600.
  - **Canvas** (`renderTextShape.ts`, todas en bold): Inter (`pharma`) · Courier Prime (`noir`) · Cinzel (`mansion`) · Bangers (`comic`, single-weight) · Inknut Antiqua (`dungeons`). Se hospedan 400+700 (Bangers solo 400).
  - Pesos = exactamente los que se renderizaban antes → **apariencia idéntica**. Cadena de fallback a system fonts intacta.
- **Imports** centralizados en `src/fonts.ts` (nuevo), importado en `main.tsx` antes de los estilos. Sin fallback woff2 manual: los 15 `latin-*.css` existen en @fontsource.
- **Service worker (offline)**: `globPatterns` de `vite.config.ts` amplía a `…,woff2}` → los **15 woff2 entran al precache** (CacheFirst, inmutables). El precache pasa de 12 a 27 entradas. Offline cubierto aunque las fuentes del canvas se carguen lazy (el SW las precachea todas al instalar, no on-demand).
- **StrataCanvas**: se elimina el `useEffect` "Load Fonts" (−6 líneas, reduce el monolito; no toca render loop/gestos/proyección). Sustituido por un comentario que apunta a `src/fonts.ts`.
- **Validado**: build verde (15 woff2 en `sw.js`), **cero** referencias a `fonts.googleapis.com`/`gstatic.com` en HTML/JS/CSS final, fuentes servidas desde mismo origen, las 5 del canvas cargan on-demand sin error, render UI idéntico (Manrope).
- **Files**: `src/fonts.ts` (nuevo), `src/main.tsx`, `index.html`, `vite.config.ts`, `src/components/strata/StrataCanvas.tsx`, `src/constants/version.ts`, `package.json` (+7 deps `@fontsource/*`).

---

### 3.10.10 — Fix bug intermitente iPad: estado de gesto/tooltip huérfano tras guardar

**fix** — En iPad PWA standalone, guardar un `.dior` dispara un `<a download>.click()` que abre el share sheet del sistema → la app pasa a background e iOS puede no entregar los eventos de cierre de gesto (`pointerup`/`leave`/`cancel`/`touchend`/`blur`). Quedaban huérfanos: `gestureRef.isPinching=true` (bloquea zoom **y** dibujo), `isDrawingRef=true`, pointer capture sin liberar, y el tooltip de Radix `open=true`. No existía ningún handler de visibility que lo limpiara — el hook `useCanvasRecovery` que esta doc describía **nunca se había implementado**. Solo un refresh lo curaba. Fix en 3 capas:

- **Capa 1 — `useCanvasRecovery` (el fix de fondo, ahora real)**: hook nuevo (`src/hooks/useCanvasRecovery.ts`) que escucha `visibilitychange` + `pageshow` y llama un callback `resetGestureState` SOLO al volver a `visible` (nunca al ir a hidden — un gesto vivo al volver es necesariamente huérfano; resetear al hidden mataría trazos legítimos). `resetGestureState` (en StrataCanvas, `useCallback`) limpia `isPinching`/`isOrbitTouch`, `isPanningRef`, `isDrawingRef`, `currentPointsRef`, `drawingPointerTypeRef` y libera el pointer capture huérfano (vía `activePointerIdRef`, try/catch).
- **Capa 2 — `onPointerCancel` en el canvas (red de seguridad)**: el JSX tenía `onPointerUp`/`Leave`/`onTouchCancel` pero NO `onPointerCancel`, y el dibujo va por pointer events. Se añade `onPointerCancel={resetGestureState}` — apunta a `resetGestureState`, **no** a `handlePointerUp`, porque un cancel = gesto abortado: descarta el trazo parcial en vez de commitearlo como shape.
- **Capa 3 — tooltip (`enhanced-tooltip.tsx`)**: (1) `useEffect` que fuerza `open=false` en cualquier `visibilitychange` → defiende contra el tooltip pegado cuando el cierre por `pointerleave`/`blur` nunca llega. (2) Se setea `pointerTypeRef` también en `onPointerEnter` (que precede a `focus` en touch) → elimina el race donde Radix abría el tooltip por focus antes de que `onPointerDown` marcara el input como touch.

`useCanvasRecovery` no toca el render loop, refs de frame, ni la lógica de pinch/draw — solo limpieza defensiva de lifecycle. La descripción de Canvas Recovery (sección 7 y changelog 1.10.x) se corrigió para reflejar el código real.

- **Files**: `src/hooks/useCanvasRecovery.ts` (nuevo), `src/components/strata/StrataCanvas.tsx`, `src/components/ui/enhanced-tooltip.tsx`, `src/constants/version.ts`, `package.json`, `src/REFERENCE.md`.

---

### 3.10.9 — Fix DEFINITIVO franja inferior PWA standalone iPad: root a 100vh estático

**fix(pwa)** — Fix definitivo de la franja inferior en iPad standalone, validado en dispositivo. El root de la app pasa a `h-[100vh]` estático (viewport units estáticas, NO dvh, NO position:fixed).

**Causa raíz completa — dos bugs de iOS standalone, un fix que los esquiva ambos:**
- **Bug A** (`100dvh`): en cold start, `dvh` reporta ~22px menos que la pantalla física en standalone iOS; solo se corrige tras rotación/reflow. Era el bug original (≤v3.10.6).
- **Bug B** (`position:fixed`): en standalone, los elementos `fixed` se desplazan como si una navbar invisible empujara el viewport *tras haber puesto la app en segundo plano y reanudarla*. Se dispara exactamente por el file picker al guardar → franja aparece y ya no desaparece. **Introducido en v3.10.8.** Documentado en Apple Developer Forums thread/744327 como sin fix oficial de Apple.
- **`100vh` estático** esquiva ambos: no sufre el recorte de arranque de `dvh` ni el desplazamiento post-backgrounding de `fixed`. Documentado como la unidad robusta para standalone en la literatura de iOS PWA.

El fix de franja superior (`paddingTop` standalone en TopBar, v3.10.8) se mantiene intacto. `useEffect` fondo tema-aware se mantiene como defensa de overscroll/rubber-band.

- **Files**: `src/App.tsx` (quita `position:fixed inset:0`, quita magenta debug), `src/constants/version.ts`, `package.json`.

---

### 3.10.8 — Fix safe-area PWA standalone iPad: franja inferior + superior

**fix(pwa)** — Dos fixes de safe-area para iPad en modo PWA standalone.

- **Franja inferior** ⚠️ **REVERTIDO en v3.10.9**: el root pasó de `h-[100dvh]` a `position: fixed; inset: 0`. Este cambio esquivaba el Bug A (dvh corto en cold start) pero exponía el Bug B de iOS standalone (position:fixed se rompe tras backgrounding — el file picker del guardado lo dispara, franja aparece permanente). El fix definitivo es `h-[100vh]` estático, aplicado en v3.10.9.
- **Franja superior**: nuevo hook `useIsStandalone` (reactivo, combina `matchMedia('(display-mode: standalone)')` + `navigator.standalone` legacy). En `TopBar`, `paddingTop` se amplía a `calc(12px + env(safe-area-inset-top, 0px))` solo cuando `isStandalone=true` → el DocumentPill libra la franja de sistema iOS. Navegador: byte-idéntico (12px). Portable (funciona en iOS y Android).
- **Cleanup debug**: `SafeAreaDebugOverlay.tsx` eliminado; referencias en `App.tsx` y grep vacío.
- **useEffect fondo tema-aware** (v3.10.7): se mantiene como defensa belt-and-suspenders para rubber-band/overscroll iOS.

- **Files**: `src/App.tsx`, `src/components/strata/topbar/TopBar.tsx`, `src/hooks/useIsStandalone.ts` (nuevo), `src/components/SafeAreaDebugOverlay.tsx` (eliminado).

---

### 3.10.7 — Fix franja blanca inferior en PWA standalone iPad

**fix(pwa)** — En PWA standalone iPad, tras un ciclo de foco (guardar → file picker iOS → volver), `100dvh` resuelve ~30-40px más corto que la pantalla física y asoma el fondo del viewport bajo el root (`h-[100dvh]`). El body era `#ffffff` siempre (el tema es estado JS, NO aplica clase `.dark` al DOM), así que la franja era blanca en ambos temas. **Fix:** un `useEffect` en `App.tsx` sincroniza el `backgroundColor` de `html`/`body` con el tema — `#f8fafc` (claro, = slate-50/canvas) / `#050505` (oscuro, = base del canvas) → la franja queda **invisible** en claro y oscuro. No toca el root, el canvas, el SW ni el manifest. No condicional a standalone (inerte en navegador, donde el hueco no aparece).

**Workaround de visibilidad, no de causa raíz.** La causa raíz (fluctuación de `100dvh` en standalone iOS) quedó documentada aquí. El fix definitivo — `h-[100vh]` estático — se aplicó en v3.10.9 (v3.10.8 usó `position:fixed` pero exponía otro bug de iOS; ver v3.10.8 y v3.10.9).

- **Files**: `src/App.tsx`.

---

### 3.10.6 — PWA completa: service worker, offline y toast de actualización

**feat(pwa) — Service worker en producción (Fases 1-3)**. La app es ahora una PWA con offline real. Construido con `vite-plugin-pwa` (generateSW, `registerType: 'prompt'`). **Primer despliegue del SW.**

- **Precache app-shell** (12 entradas): JS/CSS/HTML, iconos PWA, manifest, favicon, logo (<2 MiB), 1 ilustración welcome → la app **abre offline**.
- **Runtime cache de texturas** (`diorame-textures`, CacheFirst): `texture-paper` (~7 MiB) y `texture-grunge` (~13 MiB) están **fuera del precache** (cap 2 MiB) pero se cachean en runtime tras la 1ª carga online → **papel/grunge disponibles offline tras el primer uso**. Inmutables (hash en el nombre), `maxEntries: 10`.
- **Vídeos welcome — `NetworkOnly`**: `welcome-videos/*.mp4` se reenvían directos a la red con el Range header intacto (206 Partial Content) → streaming idéntico a sin SW. NO se cachean (bajo demanda, sin offline, por diseño). `navigateFallbackDenylist` excluye `/welcome-videos/` del fallback HTML. *(Resuelve la regresión de carga de vídeo introducida por el SW.)*
- **Toast de actualización** (`PwaUpdatePrompt.tsx`): con `registerType: 'prompt'`, al detectar versión nueva muestra un toast Sonner persistente "Nueva versión disponible / Recargar" → `updateServiceWorker(true)` (skipWaiting + reload). Toast breve `offlineReady`. i18n EN/ES (`pwa.update.*`, `pwa.offlineReady.message`). Registro vía `useRegisterSW` (hook React) montado junto a `ToastProvider`.
- **Kill-switch de rollback** documentado en `assets-source/kill-switch-sw.js` + `PWA-ROLLBACK-README.md` (NO se despliega; red de seguridad para purgar un SW roto en el campo).
- **Invariantes**: `manifest: false` (usa el `public/manifest.webmanifest` de Fase 0, sin duplicar), sin `base` (scope raíz, CNAME intacto). `vite.config.ts` solo gana el plugin PWA.
- **Files**: `vite.config.ts`, `src/components/PwaUpdatePrompt.tsx` (nuevo), `src/App.tsx`, `i18n/en.ts` + `es.ts`, `assets-source/` (kill-switch). `package.json`/`package-lock.json` (vite-plugin-pwa).

---

### 3.10.5 — PWA Fase 0: app instalable (manifest + iconos + meta tags)

**feat(pwa) — Fase 0 de PWA**: la app es ahora **instalable** como aplicación (Add to Home Screen con icono propio + modo standalone), sin service worker. **Offline diferido a fase futura** (riesgo de caché cero en esta fase).

- **`public/manifest.webmanifest`** (nuevo): name/short_name "Diorame", `display: standalone`, `start_url`/`scope` "/", `theme_color`/`background_color` `#511d65` (morado de marca), `orientation: any`, `lang: en`. 3 iconos: 192/512 `purpose:any` + 512 `purpose:maskable`.
- **Iconos** (creados manualmente): `public/pwa/icon-192.png`, `icon-512.png`, `icon-512-maskable.png` (fondo sólido #511d65), `public/apple-touch-icon.png` (180×180 en raíz). Máster 1024 conservado fuera de `public/` en `assets-source/` (no deployable).
- **`index.html`**: `<link rel="manifest">`, `<meta name="theme-color">`, `<link rel="apple-touch-icon">`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`. Favicon intacto.
- **SIN service worker / vite-plugin-pwa**: instalabilidad sí, offline no. `vite.config.ts` sin cambios (sin `base`, scope raíz limpio para el SW futuro).

---

### 3.10.4 — Welcome modal: créditos en desplegable + botón "Cargar archivo"

**feat(welcome) — Dos mejoras de UX en el welcome modal**:

1. **Créditos de sonido a desplegable**: los créditos ("Sonidos por Juniorsoundays, freesound_community & Photoqueiros") se movieron a un disclosure colapsable ("Créditos de sonido" / "Sound credits"), replicando el patrón exacto del desplegable de atajos de teclado existente. El toggle "Activar sonidos" sigue visible. Colapsado por defecto.

2. **Botón secundario "Cargar archivo"**: tercer botón en la zona de acciones (mismo nivel visual que "Cargar escena de ejemplo"). Reutiliza `useSaveLoad().handleLoadProject` con un `<input type="file" accept=".dior">` propio del modal — `DocumentPill` intacto, sin compartir refs. Flujo: archivo elegido → carga + cierra modal; cancelar → modal permanece abierto.

- **i18n**: `modal.welcome.cta.loadFile` (EN: "Load file" / ES: "Cargar archivo"), `modal.welcome.sounds.credits` (EN: "Sound credits" / ES: "Créditos de sonido").
- **Files**: `WelcomeModalV2.tsx`, `i18n/en.ts`, `i18n/es.ts`.

---

### 3.10.3 — Dos vídeos nuevos en la rueda del welcome modal

**feat(welcome)**: añade `8.mp4` y `9.mp4` a `public/welcome-videos/`. La rueda aleatoria del welcome modal pasa de 7 a **9 vídeos**. Selección vía `Math.floor(Math.random() * WELCOME_VIDEOS.length)` — sin off-by-one, rango 1–9 cubierto íntegramente.

- **Files**: `public/welcome-videos/8.mp4`, `public/welcome-videos/9.mp4`, `WelcomeModalV2.tsx`.

---

### 3.10.2 — DiActionButton migrado a EnhancedTooltip

**refactor(ui) — Unificación de tooltips**: `DiActionButton` usa ahora `EnhancedTooltip` (Radix UI) en lugar del atributo `title` HTML nativo, igualando el patrón de `DiIconButton`. Los 19 consumidores que pasan `tooltip=` no necesitan cambios (prop pública conservada). Código muerto eliminado: `hasFinePointer`, `formatShortcut` y `titleText`. El tooltip se suprime en touch (filtro `pointerType` interno de `EnhancedTooltip`); botones sin `tooltip` retornan el elemento sin envolver.

- **Files**: `src/design-system/DiActionButton.tsx`.

---

### 3.10.1 — DoF rack focus que sigue al tour en Storytelling

**feat(camera) — Storytelling + DoF lock: rack focus automático**: cuando el preset `storytelling` está activo y el DoF está en modo `lock` (`focusTargetLayer ≥ 0`), el plano de enfoque sigue automáticamente la capa hacia la que viaja la cámara con **rack focus suave** (índice de capa fraccional interpolado con la misma `frac` que la pose).

- **Acople implícito**: override puro en tiempo de render dentro del bloque de foco de `renderPipeline`. `state.focusTargetLayer` **nunca se muta** → el lock manual se restaura solo al salir de storytelling o apagar DoF.
- **Rack focus fraccional**: `focusLayerIndex = lerp(waypoints[seg].layerIndex, waypoints[(seg+1)%n].layerIndex, frac)`. Usa los `layerIndex` reales (no `seg`) porque los waypoints saltan capas pinned/vacías. Durante la obertura (`s=0`) colapsa a `waypoints[0].layerIndex` — sin salto en el handoff beat→viaje.
- **Coherencia proyectiva**: la fórmula `shapeZ/effectiveCameraZ` reutiliza exactamente el mismo cómputo que el bloque lock preexistente (con `CINEMATIC_DEPTH_MULTIPLIER` y `layerSpacingFactor`) → al posarse en un waypoint, `fxFocusDist = dzStar` = distancia de encuadre → la capa enmarcada queda nítida por construcción.
- **Fuera del gate byte-idéntico**: otros 10 presets, DoF off, `n=0` (sin waypoints), exports → `focusLayerIndex=null` → gate falla → ruta original intacta.
- **Files**: `cinematicCamera.ts` (`focusLayerIndex` en `CinematicTickResult` + interpolación por ramas), `renderPipeline.ts` (`storyFocusRef` en `RenderContext`, gate + override, escritura tras tick), `StrataCanvas.tsx` (`storyFocusRef` + `buildRenderContext`), `animationExportRender.ts` / `exportHandlers.ts` (`storyFocusRef: {current:null}` en fake RC).

---

### 3.10.0 — Preset cinemático "Storytelling" (tour data-driven)

**feat(camera) — Nuevo preset "Storytelling" (Narrativa)**: 11º movimiento cinemático. Tour contemplativo que recorre el **centroide de contenido visible** de cada capa en orden de stack (profundidad Z), con cámara orgánica continua.

- **Waypoints data-driven**: un waypoint por capa, computado en `StrataCanvas` (useEffect sobre `[state.shapes, state.locked3DLayers]`) como promedio de los puntos de las shapes de la capa. `radius` = mitad del lado mayor del bbox (medida barata de tamaño para zoom adaptativo). Sin `getImageData`.
- **Exclusiones**: capas **pinned** (`locked3DLayers`) y capas **sin contenido visible** (solo-eraser o sin puntos efectivos) no generan waypoint. Los **erasers se excluyen** del centroide/radius (solo sustraen, no aportan contenido espacial). El **texto sí cuenta** como contenido (aporta su ancla).
- **Obertura de entrada**: arranca posada en `wp[0]` con un beat de respiración a amplitud plena (`INTRO_DURATION ≈ 4.5`), luego entra al viaje con handoff C0-continuo. Stateless: función cerrada de `t` desde 0, scrub-safe, nunca re-entrada en loops posteriores.
- **Flujo orgánico continuo**: un único parámetro `s(t)` glide a lo largo de un spline cíclico Catmull-Rom a través de las poses. Velocidad **ondulante** (warp sinusoidal: lenta en cada capa, rápida entre capas) pero **estrictamente > 0** — sin frenazos, sin reversa, sin costura. Forma cerrada → reconstruible para cualquier `t`.
- **Encuadre real (~70% del canvas)**: cada capa aterriza a una distancia de cámara que la hace llenar `TARGET_FILL_RATIO` del canvas, invirtiendo la proyección `layerScale = FL/(FL+dz)` → `dz* = FL·(1−k)/k`. Cap de apparent-scale robusto al focal length (`min(cap artístico, FL/FADE_SAFE_DISTANCE)`) → degradación elegante en capas extremas sin entrar al fade de opacidad.
- **Respiración perceptualmente constante y continua**: amplitud relativa (fracción de la distancia de framing) → el swing de tamaño aparente se ve igual en capas cercanas y lejanas. Interpolada (`ampLerp`) entre waypoints adyacentes con la misma `frac` que la pose → sin escalón C0 en fronteras de segmento (mata el pop de zoom al llegar a cada capa).
- **Loop sin costura**: el retorno frente→fondo es un segmento más del spline cíclico, no una fase especial.
- **Files**: `strataTypes.ts` (tipo `Waypoint`, `'storytelling'` en `CinematicType`), `cinematicCamera.ts` (rama del motor + 4 params de framing), `renderPipeline.ts` (`waypoints` en `RenderContext`), `StrataCanvas.tsx` (`waypointsRef` + useEffect), `StrataContext.tsx` (whitelist `LOAD_PROJECT`), `animationExportRender.ts` / `exportHandlers.ts` (`waypoints: []`), `icons.ts` (`cam-storytelling`), `CameraPresetsZone.tsx`, `i18n/en.ts` + `es.ts`.

---

### 3.9.10 — Pulidos finales + cierre del sprint squash & stretch (Fase 5)

**feat — Pulidos finales de squash & stretch (cierra el sprint)**:
1. **Asas de lado ocultas en capas de solo-texto**: `renderFrame` computa `isActiveLayerPureText` (todas las shapes de la capa activa son texto) y lo pasa a `drawGizmo`, que omite las barras `mt/mb/ml/mr` del dibujo **y** del objeto `handles`. Como `hitTestGizmo` guarda con `handles.mt && …`, dejarlas `undefined` también **bloquea el hit-test** de los modos `scale_t/b/l/r` — sin guard extra en StrataCanvas. Capas **mixtas** (texto + trazos): asas visibles (los trazos se deforman, el texto no). Esquinas (uniforme, sí aplica a texto vía `fontSize·scale`) y rotación intactas.
2. **`eraserPolygon` horneado**: el reducer `TRANSFORM_LAYER` aplica el mismo `transformPoint` a `eraserPolygon` que a `points`/`originalPoints`. El **canvas** siempre renderizó el eraser desde `points` (sin cambio, ni uniforme ni deformado); `eraserPolygon` solo se usa en el cálculo de bounds del **SVG export**, que antes quedaba **stale** tras cualquier transform y ahora es coherente.

**Sprint squash & stretch — COMPLETO (Fases 0-5):** extracción del Move-gizmo a módulo puro (`moveGizmoInteraction.ts`), motor `scaleX/scaleY` con bake no uniforme, asas de lado visuales (barras orientadas), drag mono-eje (`scale_t/b/l/r`), preview en vivo (espeja el bake, sin salto), y pulidos. **Texto excluido** de la deformación por shape. **Quirk aceptado** (decisión, no pendiente): tras deformar no uniformemente un trazo brush, cambiar su grosor/tipo lo regenera desde el spine deformado (puede saltar) — se eligió mantener "deformar el outline" como semántica de squash & stretch.
- **Files**: `drawGizmo.ts`, `renderPipeline.ts`, `StrataContext.tsx`.

---

### 3.9.9 — Deformación interactiva con preview en vivo (squash & stretch Fase 3 + 4)

**feat — Squash & stretch interactivo en el Move (Fase 3 drag + Fase 4 preview)**: arrastrar las asas de lado del gizmo deforma la capa en su eje — izq/der → `scaleX`, arriba/abajo → `scaleY` — con escala **mono-eje** respecto al centro del box (ratio de la distancia horizontal/vertical del puntero al centro vs. el inicio; sin rotación). Nuevos modos `scale_t/b/l/r` en `moveGizmoInteraction.ts` (hit-test + `computeMoveTransform`); el commit incluye `scaleX/scaleY` en el payload, que dispara la ruta no uniforme del reducer (motor de Fase 1) horneando la deformación en `points` y `originalPoints`. **Preview EN VIVO** durante el arrastre: `renderLayerBody` y el `project()` del gizmo aplican `scaleX/scaleY` espejando **exactamente** la fórmula del bake (`rx=(ox·cos−oy·sin)·sx`, `ry=(ox·sin+oy·cos)·sy`), así que la capa y el bounding box se deforman mientras arrastras y **no hay salto al soltar**. Esquinas (escala uniforme) y todo el Move actual **byte-idénticos** cuando no hay `scaleX/scaleY`. Texto **no se deforma** (excluido por shape en reducer y preview). Clamp anti-flip `≥0.01` en el camino no uniforme.
- **Files**: `moveGizmoInteraction.ts`, `StrataCanvas.tsx` (tipo `mode` + payload), `renderPipeline.ts` (tipo), `renderLayerBody.ts` (preview), `drawGizmo.ts` (gizmo en vivo).
- **Nota de versión**: combina Fase 3 + Fase 4 en un commit; **v3.9.8 no llegó a desplegarse** (su commit no se ejecutó), por eso se salta sin dejar hueco real en el historial.

---

### 3.9.7 — Asas de lado medio en el gizmo del Move (squash & stretch Fase 2)

**feat (en progreso) — 4 asas de lado medio en el gizmo del Move**: añadidas las asas top/bottom/left/right (`mt/mb/ml/mr`) al `GizmoHandles` (opcionales, para mantener compatible la ref inline de StrataCanvas sin tocarla) y dibujadas en `drawGizmo.ts` como **barras pill** (14×4px, extremos redondeados) cuyo eje largo corre **a lo largo del borde adyacente** del box — verticales en izq/der (estiramiento horizontal), horizontales en arriba/abajo (estiramiento vertical). **Siguen la rotación del box**: los ángulos se derivan de las esquinas ya proyectadas (`topAngle`/`leftAngle`). Sutilmente distintas de las asas de esquina (círculos ⌀12) para comunicar "deformación de eje" vs "escala uniforme". Mismo relleno blanco + borde azul. **Solo dibujo** — sin hit-test ni drag aún (Fase 3). Rounded rect vía `arcTo` manual (compat iPad). El caso "capa de texto" (asas irrelevantes) se gestiona en Fase 3.
- **Files**: `drawGizmo.ts`.

---

### 3.9.6 — Motor de deformación no uniforme (squash & stretch Fase 1)

**feat (en progreso) — Motor `scaleX/scaleY` en el transform del Move**: el tipo `Transform`/`currentTransform` se extiende con `scaleX?`/`scaleY?` (en `moveGizmoInteraction.ts`, `renderPipeline.TransformRefState`, `StrataCanvas` `transformRef`) y el payload de `TRANSFORM_LAYER` los acepta. El reducer hornea la deformación en `points` **y** `originalPoints` (spine) con una fórmula unificada por eje — `rx=(ox·cos−oy·sin)·sx`, `ry=(ox·sin+oy·cos)·sy` — que **colapsa carácter por carácter al caso uniforme** cuando `sx===sy===scale`. Retrocompat total: todo transform sin `scaleX/scaleY` (esquinas del gizmo) es byte-idéntico al actual. **Texto excluido** (fuerza uniforme, `fontSize·scale` intacto). **Clamp anti-flip** (`≥0.01`) aplicado solo al camino no uniforme para no alterar el uniforme legacy. **Sin gizmos visuales aún** (Fase 2): este commit es el motor puro, validado por consola.
- **Files**: `moveGizmoInteraction.ts`, `renderPipeline.ts`, `StrataCanvas.tsx` (tipo), `StrataContext.tsx` (reducer + payload).

---

### 3.9.5 — Botón centrar capa (Move) + extracción Move-gizmo (squash & stretch Fase 0)

**feat — Botón "centrar capa" en las acciones del Move**: tercer botón en la fila de acciones del gizmo del Move (junto a reflejar H/V), icono crosshair. Traslada la capa actual al **centro del canvas** (origen del mundo `0,0`, donde centra Reset View) moviendo el centro de su bounding box ahí. Traslación pura vía `MOVE_LAYER` (hornea points + originalPoints, con undo). i18n EN/ES.
- **Files**: `StrataCanvas.tsx` (overlay de acciones del Move), `en.ts`, `es.ts`.

**refactor — Extracción de la interacción del Move-gizmo (Fase 0 de squash & stretch)**: la lógica de interacción del gizmo del Move (hit-test de asas, matemática de transform de onPointerMove, guard de commit) se extrajo de `StrataCanvas.tsx` a `canvas/moveGizmoInteraction.ts` (módulo puro: recibe valores, devuelve valores, no toca refs ni el RAF). Comportamiento **byte-idéntico** — solo reubicado. StrataCanvas −35 líneas netas. Prepara el terreno para las fases 1-5 de squash & stretch sin crecer el monolito. RAF/buildRenderContext/live-stroke intactos.
- **Files**: `moveGizmoInteraction.ts` (nuevo), `StrataCanvas.tsx`.

**docs — Reclasificación de squash & stretch en BACKLOG**: riesgo HIGH → MEDIUM. El modelo de datos es destructivo (transform horneado en `points`), así que la deformación no uniforme de trazos no toca proyección/SVG/save-load. Decisiones cerradas (texto excluido, asas de lado = escala pura de eje) y faseado 0-5.

---

### 3.9.4 — Captura HQ: fidelidad de FX a escala (Fase B)

**feat — FX a escala en HQ (cierra el HQ real)**: complemento de la Fase A (v3.9.3). Los efectos cuyos radios están en **píxeles fijos** (y por tanto no escalan solos con `renderScale`) ahora se multiplican por S para paridad visual total en HQ:
- **Glow**: la base del blur (`35`/`20` px) se multiplica por S (`applyGlow` recibe `scale`).
- **DoF**: `dofBlur` se escala **una sola vez** en `composeLayer` (`·opts.scale`); ese valor alimenta tanto a `applyGlow` (sumado a su radio) como a `applyDoFBlur` — nunca doble.
- **Pixel-art**: el grid de snapping `pSize` se multiplica por S en los sitios que operan sobre coordenadas **físicas** (proyectadas ×S) de `renderLayerBody`, conservando el tamaño relativo de los bloques. La quantización de cámara (`quantizePixelArtCamera`) y de `viewPan` permanecen en espacio **lógico** a propósito: el ancla alineada al grid lógico mapea al grid físico vía la proyección ×S.

Sin cambios (ya escalaban solos): **chromatic aberration** usa un factor proporcional a `w/h` (`s = 1 + 0.03·caInt`, desplazamiento ∝ `w`), no un offset en px fijos; y los FX basados en `w/h` (fog, vignette, grain, grunge, riso). **[Corregido en 3.20.4 y 3.20.8: el grano NO escalaba (celdas de 1 px físico), el fantasma de desregistro del Riso antiguo tenía offsets fijos de 2/1 px, y tampoco escalaban el patrón de grano de la tinta ni la amplitud de Stop Motion. Grunge sí.]** `renderScale` default=1 deja el RAF en vivo y los exports existentes byte-idénticos. **Con A (v3.9.3) + B, el HQ tiene paridad visual completa con el preview** en toda la casuística (dibujo puro y full FX).
- **Files**: `postProcessing.ts`, `composeLayer.ts`, `renderLayerBody.ts`.

---

### 3.9.3 — Captura HQ = re-render real a 2× (Fase A)

**feat — HQ snapshot a doble resolución genuina**: la captura HQ era un **upscale falso** (`exportHandlers.ts` hacía `drawImage(canvas, 0,0, targetW, targetH)`, estirando el bitmap ya renderizado → borroso al ampliar). Ahora es **re-render REAL a 2×**: la escena se renderiza de nuevo a resolución física doble mediante `renderScale` paramétrico en el pipeline — proyección 3D, linework y trazos a 2× de detalle genuino, sin interpolar. El canvas y todos los buffers offscreen se dimensionan a `S·w × S·h`; la proyección se escala por S (`viewZoom·S`, `viewPan·S`, centro físico) para mantener el encuadre idéntico. El export usa canvases offscreen **propios** (calcados de `animationExportRender.ts`), nunca los del RAF en vivo. La distorsión de lente se preserva vía un **centro lógico desacoplado** (`distortCenterX/Y`, sin `·S`). `renderScale` default=1 deja el RAF en vivo y los exports existentes (mp4/gif/png-seq) **byte-idénticos**. La captura **device** permanece intacta (upscale del bitmap vivo a `dpr`). HQ scale=2 sobre resolución CSS, con clamp a `MAX_DIMENSION=8192`.
- **Files**: `renderPipeline.ts`, `transformPoint.ts`, `renderLayerBody.ts`, `exportHandlers.ts`, `StrataCanvas.tsx` (solo el call-site del export).

**Pendiente (Fase B) — fidelidad de FX a escala**: los efectos con blur/offset en píxeles (glow, DoF, chromatic aberration) y el grid de pixel-art (`pSize`) no escalan con S todavía; en HQ quedan a **radio relativo reducido** hasta Fase B. La geometría y el linework ya son correctos a 2×.

---

### 3.9.2 — Warnings de consola (DiModal + LayerRow)

**fix — Warning dev `ref is not a prop` en DiModal**: causa real **React 18.3.1, no React 19** (la premisa del backlog era falsa). El `motion.div` del panel se creaba con `ref={panelRef}`; React 18.3 instala un getter de warning sobre `props.ref` en todo elemento creado con ref, y `framer-motion@12.38` (`PopChild`) lee `children.props?.ref` (ruta React 19) antes del fallback React 18, disparándolo. El prefijo `"[object Object]"` delataba el `type` exótico de `motion` (forwardRef), no el backdrop. Fix: ref movida a un wrapper interno `display:contents` que envuelve `{children}` — el hijo directo de `AnimatePresence` ya no se crea con ref → warning eliminado en origen, sin depender de versión de framer-motion. Focus-trap (`querySelectorAll` atraviesa `display:contents`) y animación intactos. Un intento local previo (no commiteado) había envuelto `DiModalBackdrop` en `forwardRef`: código muerto basado en diagnóstico erróneo; descartado.
- **Files**: `DiModal.tsx`.

**fix — Warning `<button>` anidado en LayerRow**: la fila de capa era un `motion.button` que contenía otros `<button>` (visibilidad, pin) — `validateDOMNesting` inválido. Cambiada la fila a `motion.div` con `onKeyDown` (Enter/Space) para activación por teclado; `role="button"`/`tabIndex` ya los inyecta dnd-kit vía `{...attributes}`. Los `stopPropagation` de los botones internos y la accesibilidad se conservan.
- **Files**: `LayerRow.tsx`.

---

### 3.9.1 — Deuda técnica menor (design-system)

**chore — Reubicación del icono `pen`**: la definición de `pen` en `icons.ts` estaba físicamente posicionada en la zona "Custom additions" aunque `ICON_SECTIONS` lo clasifica correctamente como 'Drawing Tools'. Movido al bloque Drawing Tools del archivo para eliminar la discrepancia.
- **Files**: `icons.ts`.

**chore — Token `BLUR` propio**: `T.blur = 'blur(12px)'` era el único valor no-color dentro del objeto `T`. Extraído a `export const BLUR = { default: 'blur(12px)' } as const`, análogo a `SHADOW` y `RADIUS`. 6 referencias actualizadas en 3 componentes.
- **Files**: `tokens.ts`, `DiPill.tsx`, `DiPanel.tsx`, `TextSessionPanel.tsx`.

---

### 3.9.0 — Reorganización I/O de TopBar (DocumentPill + ExportPill)

**feat — Reorganización de la arquitectura de I/O de la TopBar**: las operaciones de archivo ya no están divididas por modo. Nuevo `DocumentPill` transversal (info, nuevo, abrir, guardar .dior, nombre de proyecto; undo/redo solo en DRAW) visible en ambos modos — ahora se puede guardar, cargar y nombrar proyectos también desde CINEMA (antes era imposible). Nuevo `ExportPill` (solo icono) contextual a la derecha: SVG/SVGZ en DRAW; Captura (calidad device/HQ), Vídeo (loops ×1/×3/×6), GIF (100%/50%/25%), Secuencia PNG en CINEMA, con sub-opciones inline anidadas sin popovers anidados. Eliminados `FileControlsPill` y `SnapshotRecordPill`. `TopBar` rediseñada en grid `auto/1fr/auto` — resuelve de paso el solape del pill central en tablet sin necesidad de pill flotante.
- **Files**: `DocumentPill.tsx` (nuevo), `ExportPill.tsx` (nuevo), `ProjectNameButton.tsx` (nuevo), `TopBar.tsx`, `FileControlsPill.tsx` (eliminado), `SnapshotRecordPill.tsx` (eliminado), `en.ts`, `es.ts`.

**feat — Loops de export de vídeo ampliados**: opciones de loop cambiadas de ×1/×2/×3 a ×1/×3/×6.
- **Files**: `ExportPill.tsx`, `en.ts`, `es.ts`.

**fix — Pill de nombre de proyecto**: el pill del DocumentPill se ensanchaba al entrar en modo edición (botón con `maxWidth` variable vs input con `width` fijo). Ambos modos ahora comparten un wrapper de ancho fijo — sin saltos.
- **Files**: `ProjectNameButton.tsx`.

**fix — Toasts en modo dark**: los toasts informativos ignoraban el modo oscuro (colores hardcodeados en light). `ToastProvider` lee `isDarkMode` vía `useStrata()` y aplica tokens `dk()` + prop `theme` de Sonner.
- **Files**: `toast-provider.tsx`.

---

### 3.8.0 — Capas ancladas como fondo/overlay persistente en animación

**feat — Capas ancladas (pin / `isLocked3D`) como fondo/overlay persistente en animación**: una capa con pin deja de contar como frame del flipbook (excluida de `getAnimationFrames`) y se pinta FIJA en todos los fotogramas, respetando su orden de pila: debajo de los frames = fondo persistente, encima = overlay persistente. Ideal para fondos fijos con sujeto animado. Funciona en DRAW y CINEMA (en CINEMA la capa anclada queda clavada en pantalla vía el comportamiento `isLocked3D` existente, mientras los frames responden a la cámara). El export (vídeo/GIF/PNG seq) hereda el comportamiento automáticamente. Implementación: filtro sobre `renderZs` (frame activo + zs de capas ancladas) en lugar de un único z. Preserva el orden back-to-front de `sortedZs`.
- **Files**: `animationFrames.ts`, `renderPipeline.ts`.

**fix — Live stroke en animación**: al introducir lo anterior, el trazo en vivo dejaba de verse en capas-frame vacías (el filtro leía `currentSortedZs` en vez de `renderZs`, ignorando la inyección de `activeZ` del injection block). Corregido filtrando sobre `renderZs`.
- **Files**: `renderPipeline.ts`.

---

### 3.7.4 — Onboarding: sección Animation

**feat — Onboarding didáctico: nueva sección "Animate/Animar"** (tras Draw y Cinema) que presenta la función de animación a quien entra por primera vez. Una card centrada (icono `bounce`) con badge "NEW/NUEVO" en púrpura de marca. Card del mismo ancho que las del grid 3-col para cierre visual coherente. i18n EN/ES.
- **Files**: `OnboardingOverlayV2.tsx`, `en.ts`, `es.ts`.

---

### 3.7.3 — Sincronización de ajustes de dibujo tras undo

> **[MODELO SUPERSEDIDO — ver 3.11.3]** — Esta entrada hizo que UNDO/REDO restauraran SIEMPRE `activePaletteId` y brush settings. En producción resultó antinatural (deshacer un trazo desmarcaba el tipo de trazo/paleta elegidos), pero su reemplazo puro (3.11.2, nunca restaurar) también falló (selector mentiroso, mezcla de paletas). El contrato vigente es el híbrido de 3.11.3: el selector viaja solo con los pasos que modificaron shapes.

**fix — Desincronización de ajustes de dibujo tras undo (patrón)**: el visual volvía atrás con undo pero el "ajuste activo" del próximo trazo quedaba pegado. Dos síntomas del mismo patrón:
- **Paleta**: `activePaletteId` no se capturaba en el snapshot → tras undo las shapes recuperaban su color (hex embebido) pero la paleta activa y el próximo trazo quedaban en la paleta nueva. Fix: `activePaletteId` añadido a `HistorySnapshot` + `createSnapshot` + `initialSnapshot` (LOAD_PROJECT); `UNDO`/`REDO` restauran `activePaletteId` y derivan `palette`.
- **Brush**: `currentBrushThickness`/`brushMode` no se re-derivaban en `UNDO`/`REDO` desde `layerBrushSettings` (que sí estaba en el snapshot) → próximo trazo con grosor/estilo viejo. Fix: derivar ambos del snapshot en `UNDO`/`REDO` (patrón idéntico a `paletteMode`).
- **Files**: `strataTypes.ts`, `StrataContext.tsx`.

---

### 3.7.2 — Undo de modo de color + DoF flat CINEMA

**fix — Undo de modo de color**: `SET_PALETTE_MODE` no pusheaba history → los cambios de modo (plano/degradado/fade, incluyendo "aplicar a todas") no se podían deshacer. Fix: `pushHistory` en ambas ramas del caso; `UNDO`/`REDO` derivan `paletteMode` de `snapshot.layerRenderModes[layerIndex]` al restaurar. El snapshot ya capturaba `layerRenderModes` — no hubo que ampliarlo.
- **Files**: `StrataContext.tsx`.

**fix — DoF enfocado en flat CINEMA**: con `isAnimationFlatZ` activo, todas las capas comparten el mismo `dz` extremo (`currentCamera.z − effectiveCameraZ`), muy lejano del `fxFocusDist` del slider → `dofBlur` máximo en todas las capas → escena completamente desenfocada. Fix: cuando `isCinematic && isAnimationMode && isAnimationFlatZ`, se fuerza `fxFocusDist = currentCamera.z − effectiveCameraZ` (= `dz` de las capas planas) → `Math.abs(layerAvgZ − fxFocusDist) = 0` → `dofBlur = 0` → todo enfocado. CINEMA con profundidad real (`isAnimationFlatZ` off) no se ve afectado.
- **Files**: `canvas/renderPipeline.ts`.

---

### 3.7.1 — GIF fixes + playback safety + export UI redesign

**fix — GIF export FPS**: `gifHandler.ts` calculaba el delay en centisegundos (`100/fps`) pero `gifenc` espera milisegundos y divide entre 10 internamente → doble conversión → GIF ~10× acelerado. Fix: `delayMs = Math.round(1000 / framerate)`.

**fix — GIF export ping-pong**: el export ignoraba `animationPlaybackMode`; el GIF salía siempre en loop clásico. GIF no tiene ping-pong nativo → solución: secuencia espejo `[1,2,3]→[1,2,3,2]` construida en `gifHandler` antes del encode. `StrataCanvas` solo transmite `playbackMode` como dato. PNG sequence permanece lineal por diseño.

**fix — Playback safety lock (DRAW)**: durante playback en DRAW, todas las herramientas de edición siguen activas → estado indefinido. Fix: `isPlaybackLocked = isAnimationMode && isAnimationPlaying` deshabilita herramientas, modificadores, capas, paleta y cambio de modo. Input del canvas cortado con overlay `position:fixed z-index:1` en `ControlsV2` (StrataCanvas no modificado). Controles de animación permanecen activos. Atajos de teclado bloqueados vía guard en `useKeyboardShortcuts`.
- **Files**: `ControlsV2.tsx`, `DrawingToolbar.tsx`, `ToolOptionsPanel.tsx`, `LayersPanel.tsx`, `ColorPalette.tsx`, `ModeSwitchPill.tsx`, `useKeyboardShortcuts.ts`.

**feat — Rediseño UI export de animación**: controles sueltos (DiSegmentControl de loops y escala GIF, botones con iconos placeholder `bounce`/`film`) reemplazados por botones de texto `Vídeo`/`GIF`/`PNG seq` con `DiSelectorPopover` por formato. Opciones: Vídeo→loops (×1/×2/×3), GIF→escala (100%/50%/25%), PNG seq→acción directa. `RecordBtn` condicionado a `!isAnimationMode`; indicador REC separado solo durante grabación de vídeo. i18n ES: "onion skin" → "Papel cebolla".
- **Files**: `SnapshotRecordPill.tsx`, `en.ts`, `es.ts`.

---

### 3.7.0 — GIF export

**feat — Animated GIF export (`gifenc`)**

- `gifHandler.ts` (new): `exportAsGIF` — `ImageData[]` → animated GIF via `gifenc`. Per-frame palette quantization (`quantize + applyPalette`; trivial with the Riso ≤24-color palette). `gifExportScale` (1 / 0.5 / 0.25) downscales before encoding to control file size. GIF delay = `round(100 / framerate)` centiseconds. Infinite native loop (`repeat: 0`). `animationExportLoops` intentionally not used — the GIF loop extension handles it natively; embedding N cycles would balloon file size.
- New state `gifExportScale` + `SET_GIF_EXPORT_SCALE`. `ExportType += 'gif'`.
- `SnapshotRecordPill`: GIF button + scale control (CINEMA, animation on).
- New dependency: `gifenc`.
- `renderFrame / renderPipeline / renderLayerBody / animationExportRender`: untouched.
- **Files**: `canvas/gifHandler.ts` (new), `StrataCanvas.tsx`, `topbar/SnapshotRecordPill.tsx`, `StrataContext.tsx`, `types/strataTypes.ts`, `i18n/dictionaries/{en,es}.ts`.

---

### 3.6.0 — Frame-by-frame export infrastructure + PNG sequence

**feat — Shared animation export infrastructure + PNG sequence**

- `animationExportRender.ts` (new): `renderAnimationFrames(options, onProgress)` — renders each real animation frame to dedicated offscreen canvases using a fake `RenderContext` (separate from the live RAF's refs). Fresh `cameraRef` per frame keeps cinematic tick mutations local. Async with `setTimeout(0)` yield between frames. Returns `ImageData[]`.
- `pngSequenceHandler.ts` (new): `exportAsPNGSequence` — `ImageData[]` → PNG bytes (canvas `toDataURL`) → ZIP via `fflate`. Files: `{project}_frame_01.png` (2-digit padding). ZIP: `{project}_frames.zip`.
- `ExportType += 'png-sequence'`. New dependency: `fflate`.
- `StrataCanvas.tsx`: new export `useEffect` branch (minimal, follows existing pattern).
- `renderFrame / renderPipeline / renderLayerBody`: untouched (called, not modified).
- **Files**: `canvas/animationExportRender.ts` (new), `canvas/pngSequenceHandler.ts` (new), `StrataCanvas.tsx`, `topbar/SnapshotRecordPill.tsx`, `i18n/dictionaries/{en,es}.ts`.

---

### 3.5.2 — fix: pill frame buttons navigate with wrap, never create

**fix — `STEP_ANIMATION_FRAME` for pill button frame navigation**

New `STEP_ANIMATION_FRAME` reducer action (payload ±1): navigates the real frame sequence with circular wrap in both DRAW and CINEMA. Never creates a layer. Replicates the side effects of `NEXT/PREV_LAYER` (camera.z, draw-inside/behind, paletteMode, brushSettings) for consistent layer state on arrival. Pill buttons now dispatch `STEP_ANIMATION_FRAME`; keyboard shortcuts `[`/`]` remain `PREV/NEXT_LAYER` (navigate + create in DRAW) — button and shortcut diverge by design.
- **Files**: `StrataContext.tsx`, `topbar/AnimationPlayerUI.tsx`.

---

### 3.5.1 — fix: zoom + focal/spacing disabled under zero-Z

**fix — Functional zoom and disabled sliders when `isAnimationFlatZ` is active**

- `renderLayerBody.ts`: under flat CINEMA, `camZ = effectiveCameraZ − currentCamera.z` (= `viewZoomOffset`) instead of 0, so the zoom (distance) slider produces visible scaling on the flat plane. The `!isAnimFlat` branch is byte-identical to before.
- `CameraSlidersZone.tsx`: focal-length and layer-spacing sliders disabled (opacity 0.35 + `pointer-events: none`) when `isAnimationFlatZ` is active; zoom slider remains enabled.
- **Files**: `canvas/renderLayerBody.ts`, `bottombar/CameraSlidersZone.tsx`.

---

### 3.5.0 — Video export with dynamic duration + loop control

**feat — MP4/WebM records the real animation duration**

- `exportAsMP4` gains optional `AnimationRecordOptions`. When present: `duration = (1000 / framerate) × frameCount × loops`. Orchestration inside `exportAsMP4`: stop prior playback, jump to `frame[0]`, 80ms pre-roll, `recorder.start`, start playback, stop after `durationMs`. Clean stop before the wrap to `frame[0]` — no duplicated frame at loop seams. Static 6s recording (`STATIC_RECORD_MS`) unchanged when `isAnimationMode` is false.
- New state `animationExportLoops` (1 | 2 | 3) + `SET_ANIMATION_EXPORT_LOOPS`. x1/x2/x3 segment control in `SnapshotRecordPill` (CINEMA, animation on).
- `StrataCanvas.tsx` diff minimal (one import + enriched mp4 branch, following existing export pattern).
- **Files**: `canvas/exportHandlers.ts`, `StrataCanvas.tsx`, `topbar/SnapshotRecordPill.tsx`, `StrataContext.tsx`, `types/strataTypes.ts`.

---

### 3.4.1 — Animation pill icon polish

**polish — Animation pill icons redesigned to match UI line-weight standard**

All 10 animation icons (bounce, play, pause, frame-back, frame-fwd, anim-loop, anim-pingpong, onion, depth-on, depth-off) redesigned to stroke-only at 1.5pt, matching the system icon family. Secondary toggles (loop/ping-pong, onion, depth) use `iconWeight="secondary"` for visual hierarchy. All pill buttons at `iconSize=16`. No logic changes.
- **Files**: `design-system/icons.ts`, `topbar/AnimationPlayerUI.tsx`.

---

### 3.4.0 — Onion skin in DRAW

**feat — Ghost-frame overlay for frame-by-frame drawing reference**

- `getOnionGhostZs` added to `animationFrames.ts`: returns `{ prev, next }` layer indices in the real frame sequence. Two branches: (1) current layer IS a frame → sequence neighbors; (2) current layer is EMPTY → last frame below index (prev), first frame above (next). The empty-layer branch is the primary use case: drawing a new blank frame while seeing adjacent frames as reference.
- `renderPipeline.ts`: additive pre-pass before the active frame — sets `offCtx.globalAlpha` to `ONION_ALPHA_PREV = 0.40` (previous) and `ONION_ALPHA_NEXT = 0.22` (next), resets to 1.0 after each ghost. `renderLayerBody` and `composeLayer` unmodified. Real color, no tint. Does NOT auto-disable during playback.
- DRAW-only toggle in expanded `AnimationPlayerUI` (mutually exclusive with CINEMA-only zero-Z toggle).
- `renderLayerBody.ts` and `StrataCanvas.tsx`: untouched (empty diffs).
- **Files**: `utils/animationFrames.ts`, `canvas/renderPipeline.ts`, `topbar/AnimationPlayerUI.tsx`.

---

### 3.3.0 — Animation playback in CINEMA with optional depth

**feat — Three-state CINEMA animation**

Animation mode extends into CINEMA mode. Depth behavior controlled by the `isAnimationFlatZ` toggle:

1. **Animation OFF**: CINEMA as before — all layers in 3D, full parallax, cinematic camera.
2. **Anim ON + zero-Z OFF**: only the current frame renders at its real Z depth. Animation travels through 3D space as it plays — time and depth as two independent axes.
3. **Anim ON + zero-Z ON**: only the current frame, flattened to a single plane (2D flipbook). Camera and FX still apply.

`renderLayerBody.ts`: Z-flatten condition becomes `isAnimFlat = isAnimationMode && (!isCinematic || isAnimationFlatZ)`. `renderPipeline.ts`: single-frame filter applies in CINEMA too (was DRAW-only). `AnimationPlayerUI` loses its DRAW-only guard; zero-Z toggle added (CINEMA-only). `StrataCanvas.tsx`: untouched (empty diff). Camera tick and playback interval are orthogonal — no conflict.
- **Files**: `canvas/renderLayerBody.ts`, `canvas/renderPipeline.ts`, `topbar/AnimationPlayerUI.tsx`.

---

### 3.2.0 — Animation control redesign: collapsible pill + frame nav + ping-pong

**feat — Collapsible pill in TopBar, frame navigation buttons, ping-pong playback**

- `AnimationPlayerUI` relocated from `bottombar/` to `topbar/`, redesigned as a collapsible pill docked beside the mode switch. Collapsed = bounce icon; expanded = full controls rightward (no overlap with mode switch).
- Frame back/forward buttons dispatch `PREV_LAYER`/`NEXT_LAYER` (later replaced by `STEP_ANIMATION_FRAME` in v3.5.2).
- Ping-pong mode: `animationPlaybackMode ('loop' | 'pingpong')` + `animationDirection (1 | -1)`. `ADVANCE_ANIMATION_FRAME` bounces without repeating extremes (1→2→3→2→1→2→3). `TOGGLE_ANIMATION_PLAYBACK_MODE` action added.
- `STEP_ANIMATION_FRAME` (added then superseded before shipping) removed.
- New icons: bounce, frame-back, frame-fwd, anim-loop, anim-pingpong.
- `StrataCanvas.tsx`: untouched (empty diff).
- **Files**: `topbar/AnimationPlayerUI.tsx` (new), `StrataContext.tsx`, `topbar/TopBar.tsx`, `bottombar/BottomBar.tsx`, `types/strataTypes.ts`.

---

### 3.1.0 — Frame-by-frame animation core in DRAW mode

**feat — Animation mode (first milestone)**

Architecture: animation is a **toggle inside DRAW mode** (not a separate mode). Frames = layers with drawable content (non-empty, non-hidden). Layer 0 = Frame 1, ascending order.

- **State**: `isAnimationMode`, `isAnimationPlaying`, `animationFramerate (4|6|8)`, `isOnionSkinEnabled`, `isAnimationFlatZ`, `layerIndexBeforeAnimation`.
- **Reducer**: `TOGGLE_ANIMATION_MODE` (stores layer on enter, restores on exit, stops playback); `ADVANCE_ANIMATION_FRAME` (infinite loop, skips empty/hidden); `SET_ANIMATION_PLAYING`; `SET_ANIMATION_FRAMERATE`; `TOGGLE_ONION_SKIN`; `TOGGLE_ANIMATION_FLAT_Z`.
- **`animationFrames.ts`** (new): `getAnimationFrames` + `isLayerEmpty`. Uses a local `BASE_DEPTH_STEP` constant to avoid circular import with `StrataContext`.
- **`renderLayerBody.ts`**: when `isAnimationMode && !isCinematic`, zeros `baseZ + shapeZ + camZ` → exact scale 1.0 (`focalLength/focalLength`).
- **`renderPipeline.ts`**: single-frame filter — renders only the current frame's Z when `isAnimationMode && !isCinematic` (flipbook effect). Does not touch `hiddenLayers`.
- **`useAnimationPlayback.ts`** (new): `setInterval` hook invoked in `ControlsV2`.
- **`StrataCanvas.tsx`**: untouched throughout — empty diff verified in commit.
- **Files**: `utils/animationFrames.ts` (new), `hooks/useAnimationPlayback.ts` (new), `canvas/renderLayerBody.ts`, `canvas/renderPipeline.ts`, `StrataContext.tsx`, `types/strataTypes.ts`, `i18n/dictionaries/{en,es}.ts`.

---

### 3.0.1 — 2026-05-31

**fix — Cmd+Z works after touching brush thickness slider**

- **Root cause**: Guard 2 in `useKeyboardShortcuts.ts` used `activeEl.tagName === 'INPUT'` to block shortcuts while typing. This incorrectly blocked Cmd+Z (and all other shortcuts) when `<input type="range">` (the brush thickness slider) had focus — which it held indefinitely on macOS and iPadOS after any interaction.
- **Fix**: Exclude `type="range"` from Guard 2 — sliders are intentional shortcut targets. Changed to `activeEl instanceof HTMLInputElement && activeEl.type !== 'range'`.
- **Files**: `src/hooks/useKeyboardShortcuts.ts` (1 file, 3-line diff). `src/constants/version.ts`, `package.json` (version bump).

---

### 3.0.0 — 2026-05-31

**refactor — Render pipeline orchestrator (Plan C completion)**

Extracted the remaining render logic from `StrataCanvas.tsx` into a dedicated pipeline module. StrataCanvas reduced from ~2326 to ~1289 lines (−44.6%).

**Key changes:**
- **`renderPipeline.ts`** — new frame orchestrator in `canvas/`. Exports `renderFrame(ctx, rc: RenderContext)`, `RenderContext`, `PerFrameComputed`, `TransformRefState`. Sequences all render sub-phases in order.
- **`renderLayerBody.ts`** — new per-layer renderer extracted from StrataCanvas. Exports `renderLayer(z, rc, offCtx, pfc)`.
- **`NEAR_CLIP = 50`** unified in `renderConstants.ts` — eliminated 3 local const declarations.
- **5 frame-persistent `useRef`s** — migrated from `let` in useEffect closure to component-level refs: `accumulatedTimeRef`, `accumulatedHandheldTimeRef`, `lastTimeRef`, `wiggleFrameRef`, `shapePatternRef`.
- **Render pipeline exception** — `renderPipeline.ts` (~476 lines) documented as accepted 400-line oversize in §12 Architectural Exceptions.
- **Files**: `src/components/strata/canvas/renderPipeline.ts` (new), `src/components/strata/canvas/renderLayerBody.ts` (new), `src/constants/renderConstants.ts`, `src/components/strata/StrataCanvas.tsx`.

---

### 2.9.3 — 2026-05-xx

**fix — ADD_LAYER: "+" button always creates a new layer**

Prior behavior: the "+" button in LayersPanel dispatched `NEXT_LAYER`, which navigated to the next layer and only created a new one at the end. This was confusing — pressing "+" while in the middle of the stack navigated instead of creating.

**Fix**: LayersPanel now dispatches `ADD_LAYER`, a new dedicated action that always inserts a new layer above the active one, shifts indices, and does not navigate. `NEXT_LAYER` retains its navigate-or-create-at-top semantics for the `]` keyboard shortcut.

---

### 2.9.2 — 2026-05-xx

**refactor — renderShape decomposition complete (regular fill branch)**

Extracted the regular fill / blob / tapered brush branch from the monolithic `renderShape` in StrataCanvas into `canvas/renderRegularFillShape.ts`. Combined with v2.9.0 and v2.9.1, the `renderShape` function is fully decomposed — all four shape-type branches now live in dedicated modules.

---

### 2.9.1 — 2026-05-xx

**refactor — extract uniform-line and eraser branches**

Extracted uniform-line stroke rendering into `canvas/renderUniformLineShape.ts` and eraser shape rendering into `canvas/renderEraserShape.ts`. Both modules are pure functions receiving typed parameters from the render context.

---

### 2.9.0 — 2026-05-xx

**refactor — extract renderTextShape (text branch of renderShape)**

First extraction from the monolithic `renderShape` function in StrataCanvas. Text rendering logic moved to `canvas/renderTextShape.ts` — pure function, no React imports, receives typed font/alignment params.

---

### 2.1.0 — 2026-05-24

Internationalization release. EN/ES bilingual support shipped, with several architectural refactors and visual polish.

**Key changes:**
- **i18n system**: full EN/ES support with browser-based auto-detection, localStorage persistence, and EN|ES toggle in WelcomeModal (bottom-left corner). Custom solution without external i18n libraries.
- **Product renames**: `Orbit → Free` (EN) / `Libre` (ES), `View → Cinema` (EN) / `Cine` (ES), `Tapered → Fluido` (ES only, Brush type). `Handheld → Pocket` (EN/ES) to avoid trademark associations.
- **Tagline updated**: “Draw in 2D. And watch it come alive in 3D.” / “Dibuja en 2D. Y mira cómo cobra vida en 3D.”
- **G3 resolved**: `paletteGradient*` UI-mirror fields removed from AppState. New named type `LayerGradParams` (canonical, `gradType` required). `GradientControls` and `PaletteHeader` now read directly from `layerGradParams[currentLayerIndex]`. Reducer simplified — no more bidirectional sync between mirror and canonical state.
- **Architectural refactors during i18n**: `DiSegmentControl` decoupled from string values via `{value, label}[]` API (i18n-safe by construction). Sentinel pattern for `Untitled Project` with Unicode normalization (NFD + diacritics strip). `Wordmark` component unified across the design system.
- **WelcomeModal visual polish**: width expanded 440px → 580px to let the tagline breathe. Footer links unified into a single row with middot separators (`tutorial · @dumaker · Ko-fi 💜`). Ko-fi heart emoji changed from 🤍 to 💜 for brand consistency.
- **Surgical exception to StrataCanvas (frozen zone)**: `t` translation function passed to pure export functions (1 import + 1 hook + 5 call sites + dependency array). Second authorized modification to the frozen zone, after careful review.
- **Cleanup**: 4 orphan i18n keys removed (`fx.atmosphere.stopMotion.tooltip`, `modal.welcome.gotIt`, `common.cancel`, `common.done`). Unused `state` destructuring removed from `ResetViewPill`. New atomic write protocol added to CLAUDE.md.
- **G5 reclassified**: ResetViewPill draw-only behavior was already operational in production — no actual work required, gap recategorized in DESIGN_MAP.

**Discarded (not deferred)**:
- **Symmetry dual axis**: evaluated and consciously discarded. Current vertical symmetry (horizontal mirror) covers real use cases; the risk of modifying StrataCanvas (frozen zone, two surgical exceptions already spent) does not justify the marginal value. Out of backlog.

---

### 2.0.0 — 2026-05-23

**Fase 10 completa — UI redesign V2 en producción.**

Full replacement of the legacy monolithic controls (Controls.tsx + ControlsDrawing.tsx + ControlsCinematic.tsx + ControlsExport.tsx) with a modular atom-based V2 UI system, orchestrated by the thin `ControlsV2` root.

**Key changes:**
- **UI v2**: TopBar/BottomBar as mode-variable containers, fixed panels (LayersPanel, ColorPalette, FXPanel) replace the legacy monolith. `ControlsV2` is the new thin orchestrator.
- **Full-canvas**: Paper texture fills the entire viewport. No card/frame border in drawing mode.
- **Pass-through during draw**: All UI panels become pointer-events transparent while a stroke is active (`state.isDrawing`), ensuring uninterrupted strokes across panel areas.
- **TEXT gradient**: TEXT shapes now apply `paletteMode` gradient/fade (parity with blob/brush shapes).
- **Master FX toggle**: `TOGGLE_FX_MASTER` as snapshot/restore — disables all effects, preserves individual settings, restores on re-enable.
- **FXMasterBtn**: Visual distinction for master toggle (35×35 / 21px icon vs 30×30 / 18px FX rows, purple inset outline).
- **Non-neutral FX defaults**: `distortion` initial value changed from 0 to -0.3 for visible effect on first toggle.
- **T.warning token**: `#F59E0B` amber added as `T.warning` / `T.warningDark` design token.
- **Bug report**: WelcomeModal bug report link opens in new tab (preserves unsaved canvas state).

### 1.16.0 — 2026-05-17

**Fase 8 completa — cutover UI redesign V2 a producción.**

7 cutovers atómicos en `feat/ui-redesign-v2` reemplazando todos los componentes legacy por sus equivalentes V2 construidos en Fase 7.5. Sin coexistencia, sin regresiones funcionales, validados visualmente uno por uno en navegador.

**Sub-fases:**
- **8.0** Pre-cutover: integración del nuevo icono `layers` (isométrico, 3 planos apilados), array del Layer Panel en PreviewPage sincronizado, tag `pre-phase-8` como rollback.
- **8.1** Cutover MobileBlockScreen + extracción del hook `useIsMobile`.
- **8.2** Cutover ExportProgress (banner variant, sin backdrop, sin scroll lock). Pulse animation (`ico-pulse`) preservada.
- **8.3** Cutover WelcomeModal + extracción del hook `useLoadExampleScene` (reutilizado en 8.6).
- **8.4** Cutover ClearCanvasAlertDialog (alert variant). Tres dispatches del `onConfirm` preservados exactamente: `CLEAR_CANVAS` + `UPDATE_CAMERA` reset + `sessionStorage.removeItem('diorame-view-initialized')`.
- **8.5** Cutover ControlsExport → `ComplexSceneModalV2`. Nuevo callback `onUseCompressed` añade tercera vía al usuario (export SVGZ comprimido) cuando la escena supera el threshold de complejidad (800 shapes).
- **8.6** Cutover OnboardingOverlay (medium-high risk). Introducción del patrón adapter (`OnboardingOverlayConnected`) que aísla la conexión al state global. Toque mínimo en `StrataCanvas.tsx`: 1 línea (swap de import con alias).
- **8.7** Cutover SVG Export Popover → `DiSelectorPopover` (primitivo de 7.5.2). Dos fixes posteriores al primitivo descubiertos en validación:
  - `mousedown` → `pointerdown` en click-outside listener (W3C spec: `preventDefault()` en `pointerdown` del canvas suprimía `mousedown` compatibility events).
  - Return-focus condicional al anchor: solo cuando el cierre fue por teclado (ESC, Enter en opción). Evita tooltip fantasma al cerrar por pointer.
- **8.8** Housekeeping: actualización de REFERENCE.md, BACKLOG.md, CLAUDE.md. Bump a 1.16.0. Push de la rama. Merge a `main` queda pendiente de decisión post-validación en uso real.

**Reglas operativas consolidadas:**
- Tablet como consideración sistemática en todo prompt que toque UX (documentado en CLAUDE.md).
- Swap de import con alias en `StrataCanvas.tsx` como excepción documentada al "no tocar StrataCanvas" (documentado en CLAUDE.md).

**Deuda técnica abierta para Fase 9:** ver `BACKLOG.md`.

**Fase 9 — Housekeeping interno (post Fase 8):**

8 sub-fases de limpieza técnica sobre la misma rama `feat/ui-redesign-v2`, sin push a main. No introducen cambios visibles para el usuario; reducen deuda acumulada y preparan el código para las fases siguientes del rediseño UI.

- **9.1** Hex hardcodeados `rgb(154,15,249)` en MobileBlockScreenV2 reemplazados por `T.purple`. Commit `61a934d`.
- **9.2** Hook `useIsMobile` consolidado: dos implementaciones idénticas (en `src/hooks/` y `src/components/ui/`) unificadas en la convención moderna `src/hooks/`. Commit `a656827`.
- **9.3** Array hardcodeado del Layer Panel en PreviewPage refactorizado a metadata uniforme `ICON_SECTIONS` en `icons.ts`. PreviewPage itera dinámicamente sobre las 9 secciones. Commit `4c7d9a9`.
- **9.4** Tokens de sombra migrados a objeto `SHADOW`: `T.shadow` → `SHADOW.surface`. `T.shadowStrong` eliminado como dead code (0 consumidores). Commit `6bafcd3`.
- **9.5** Union type `state.exportRequest` restringido: eliminados `'none'` y `'webm'` (valores muertos), modelado de "no export" via `null`. Narrowing residual eliminado de App.tsx. `ExportType` duplicado entre `strataTypes` y `ExportProgressV2` consolidado en fuente única. Commit `10a9ec5`.
- **9.6** `EnhancedTooltip` ya no muestra tooltips en input touch. Estado controlado + `pointerTypeRef` detectan `pointerType === 'touch'` y suprimen el tooltip entero. Mejora crítica de UX en tablet. Commit `2a8accf`.
- **9.7** Focus trap del primitivo `DiModal` excluye variant `banner` para coherencia con scroll lock y ESC handler. Fix de 1 línea. Commit `1ede6b7`.
- **9.8** `IconBtn` promovido a `DiActionButton` como primitivo oficial del design system. Añadidas props `disabled` (interna, elimina 10 wrappers ad-hoc) y `danger` (variante semántica para acciones destructivas como trash). Hover migrado a pointer events. 11 consumidores migrados. `topbar/_shared.tsx` eliminado. Commit `bada128`.

**Deuda técnica abierta tras Fase 9:** ver `BACKLOG.md` (items 6, 10-14). Las nuevas entradas (11-14) son deuda detectada durante esta misma fase: warning de framer-motion con React 19, integración pendiente de EnhancedTooltip en DiActionButton, discrepancias menores en agrupación de iconos, y agrupación pendiente de tokens de blur.

---

### 1.15.1 — .dior serialization for VIEW params, first-time VIEW reset, CLEAR_CANVAS full reset

- **feat** — “Load example scene” button added to `WelcomeModal` and `OnboardingOverlay`: fetches `/examples/diorame_onboarding.dior`, dispatches `LOAD_PROJECT`, closes modal/overlay on success. Shows toast on error.

- **feat** — Updated copy: `WelcomeModal` description rewritten; `OnboardingOverlay` subtitle and all feature descriptions updated to reflect current capabilities.

- **feat** — Complete `.dior` serialization for VIEW parameters (`ControlsDrawing.tsx` + `LOAD_PROJECT` reducer): `focalLength`, `viewZoomOffset`, `layerSpacingFactor`, `cinematicSpeed`, `isHandheldEnabled`, `handheldIntensity` are now saved and restored. Fixed `safeCinematicType` to accept all 10 valid `CinematicType` values (previously only `'orbit'` and `'flythrough'` were accepted).

- **feat** — First-time VIEW reset (`Controls.tsx`): on the first DRAW→VIEW transition per browser session (since v3.20.9–3.20.10 only for a project without values of its own, and only for the missing fields — see Appendix C), camera is preset to `focalLength=3840` (240mm), `viewZoomOffset=-2500`, `layerSpacingFactor=1.0`, `cinematicType='forward'`. Uses `sessionStorage` flag `diorame-view-initialized`; subsequent transitions leave user settings untouched.

- **fix** — `CLEAR_CANVAS` now resets all VIEW camera parameters (`focalLength`, `viewZoomOffset`, `layerSpacingFactor`, `cinematicSpeed`, `isHandheldEnabled`, `handheldIntensity`, `cinematicType`), `postProcessing`, and `postProcessingEnabled` to `initialState` defaults. Also removes `diorame-view-initialized` from `sessionStorage` so the first-time VIEW preset triggers again.

### 1.15.0 — Procedural RISO V2: halftone grain + 3-pass ink pipeline

**Commits:** `908b5d3`–`b1836b0`
**Files:** `src/components/strata/canvas/postProcessing.ts`, `src/components/strata/StrataCanvas.tsx`

- **feat — `generateRisoGrain`** (`908b5d3`): Replaces PNG-based `risoTexture`. Generates a deterministic halftone grain canvas entirely in software. Architecture: (1) pre-computed density map per cell using bilinear-interpolated smooth noise across 40-cell macro blocks + per-cell micro variation; (2) per-pixel halftone dot — anisotropic distance (x × 1.6) to a jitter-displaced center, hard threshold with micropitting; (3) sinusoidal organic modulation (`organic` factor, range ~0.40–1.04) applied to alpha before write, creating broad zones of dense and sparse grain without gradients.

- **feat — `applyRisoV2`** (`908b5d3`): Replaces `applyRiso`. Three-pass pipeline, no `ctx.filter` (iPad compatible): **Pass 1** — paper grain (`destination-out`, alpha = `intensity × 0.6`, draws `cachedGrainCanvas`); **Pass 2** — ink spread (`multiply`, alpha = `intensity × 0.15`, draws snapshot in `helperCtx`); **Pass 3** — misregistration ghost (`screen`, alpha = `intensity × 0.08`, two fixed offsets +2/+1 and −1/−2 to avoid per-frame flicker). `helperCtx` (existing `helperCanvasRef`) used as explicit intermediate buffer — no self-draw.

- **infra — `StrataCanvas.tsx`** (`908b5d3`): Removed `risoTexture` import and `risoImgRef`/`processedRisoRef` refs. Added `risoGrainRef`. Replaced async PNG `useEffect` with synchronous `generateRisoGrain` call inside a `ResizeObserver` — grain regenerates automatically when canvas dimensions change.

- **tweak — grain params** (`5c764f9`–`c4837a2`): Multiple iterations to tune `cellSize` (settled at 3px), dot `radius` (settled at `density × 0.52`), macro density range (0.52–0.64), and organic modulation coefficients (base 0.72, harmonics 0.18/0.14).

### 1.14.1 — Smooth Blob (blobSmoothing) + mutual exclusivity with Organic

**Commits:** `9ff11a4`, `fe70dd0`
**Files:** `src/components/strata/StrataContext.tsx`, `src/components/strata/ControlsDrawing.tsx`, `src/components/strata/StrataCanvas.tsx`, `src/types/strataTypes.ts`

- **feat — blobSmoothing state & toggle** (`9ff11a4`): New `blobSmoothing: boolean` field in `AppState` (default `false`). `TOGGLE_BLOB_SMOOTHING` action added to the reducer and Action union. Toggle button (Spline icon) added in `ControlsDrawing.tsx` next to the Organic Mode button; active only when tool is `brush` or `eraser`.

- **feat — Chaikin subdivision pipeline** (`9ff11a4`): When `blobSmoothing` is active, raw `finalPoints` are processed in `handlePointerUp` before the shape is committed: decimate (keep every 3rd point, always preserve first/last) → 3 iterations of Chaikin corner-cutting (0.75/0.25 split). Applies to both `brush` (blob fills) and `eraser` tools.

- **feat — mutual exclusivity with isOrganicMode** (`fe70dd0`): Activating `blobSmoothing` now sets `isOrganicMode: false` in the reducer, and vice versa — only one mode can be active at a time. Both buttons in `ControlsDrawing.tsx` are disabled (with tooltip "Disable Smooth first" / "Disable Organic first") when the other mode is active.

### 1.14.0 — SVG Export overhaul + Undo/Redo shortcuts & gestures

**Commits:** `f6c52fb`, `99e6589`, `cc67951`, `b597795`, `e45f9fa`, `666e59c`, `0348d71`, `21d3f56`, `2cc6c72`
**Files:** `src/components/strata/canvas/exportHandlers.ts`, `src/components/strata/Controls.tsx`, `src/components/strata/StrataCanvas.tsx`
**Also touched:** `src/types/strataTypes.ts`

- **Fix — fill vs. stroke differentiation** (`f6c52fb`): SVG export now
  correctly distinguishes blob shapes (closed path + fill) from brush/line
  shapes (open path + stroke). Previously all shapes exported as filled
  silhouettes regardless of type. Uses `shape.type === 'stroke'` to branch;
  blob shapes use `createSmoothClosedPath`, strokes use `createSmoothOpenPath`
  with `stroke-width="${shape.lineThickness ?? 8}"`, `stroke-linecap="round"`,
  `stroke-linejoin="round"`.

- **Fix — drawInside draw order** (`99e6591`): `isDrawInside` shapes now emit
  in their correct position within the layer draw sequence, not batched at the
  end. Replaced dual-array approach (`svgStack` + `drawInsideShapes`) with a
  single-pass `layerEntries` accumulator. Each `isDrawInside` shape captures
  a snapshot of `normalShapesSoFar` at the exact moment it is processed, and
  its `<clipPath>` + `<defs>` emit inline before the shape, not after the
  full layer.

- **Fix — eraser: nested group+mask replicating destination-out** (`666e59c`):
  Replaced the single-mask-per-layer bucket approach with a nested groups
  stack. Each eraser uses `parts.splice(layerPartsStart)` to extract ALL
  previously emitted content for the current layer, wraps it in
  `<g mask="url(#maskN)">` with a `fill-rule="evenodd"` combined path
  (full-viewport white rect + eraser subpaths as holes), and reinserts.
  `layerPartsStart` is NOT reset between groups, so each successive eraser
  accumulates and wraps all preceding layer output — identical to Canvas
  `destination-out` compositing.

- **Fix — isDrawBehind in masked groups** (`666e59c`): `isDrawBehind` shapes
  inside a masked group now emit BEFORE `prevParts` (the spliced prior
  content), so they appear behind all existing layer content. This replicates
  Canvas `destination-over`.

- **Fix — isDrawBehind in no-eraser groups** (`0348d71`): In groups without
  erasers, `sortBehind` (which merely reordered within the group) was replaced
  by the same splice approach: if there is already emitted layer content,
  `parts.splice(layerPartsStart)` extracts it, behind shapes emit first, then
  prior content is reinserted, then normal shapes. This ensures behind shapes
  in any group appear behind ALL preceding layer output, not just their own
  group's shapes. `sortBehind` helper removed.

- **Fix — eraser path algorithm** (`666e59c`): Eraser mask paths use
  `createSmoothClosedPath(e.points)` — the same quadratic midpoint algorithm
  as Canvas `drawSmoothLine + fill()`. The `eraserPolygon` field (tapered
  stroke polygon) is NOT used because it is geometrically different.

- **Infra — eraser data for SVG** (`b597795`, `e45f9fa`): `lineThickness` is
  now stored in eraser shapes (previously `undefined` for all erasers).
  `eraserPolygon?: Point[]` added to the `Shape` interface in `strataTypes.ts`
  (retained for future use; not used in current mask generation).

- **feat — Undo/Redo keyboard shortcuts** (`21d3f56`): `Ctrl+Z` / `Cmd+Z` for
  Undo, `Ctrl+Y` / `Cmd+Y` for Redo. Added to the existing global `keydown`
  `useEffect` in `Controls.tsx`. Guard: no-op while `textSession.isActive`.

- **feat — Undo/Redo touch gestures** (`2cc6c72`): 2-finger tap (< 300ms) →
  Undo; 3-finger tap (< 250ms) → Redo. Drawing mode only. Implemented in
  `StrataCanvas.tsx` by extending `gestureRef` with `tapStartTime`,
  `tapMoved`, `tapTouchCount`. `isPinching` is now deferred until
  `handleTouchMove` confirms movement > 10px, ensuring taps never trigger
  the post-pinch cooldown. Compatible with existing pinch/zoom and palm
  rejection. `textSession.isActive` guard applied in both `handleTouchStart`
  and tap detection in `handleTouchEnd`.

### 1.13.x — Design System completion + RISO/Grain fix
- **DiToggleSlider** (`src/design-system/DiToggleSlider.tsx`): new primitive for the checkbox-toggle + label + value + range input pattern; supports optional `children` for extra content below the slider
- **DiToggleSlider adoption in ControlsCinematic**: 11 of 12 FX Mix sliders (Grain, Vignette, Chromatic Aberration, Fog, Glow, RISO, Distortion, Wiggle, Grunge, Particles, Depth of Field) replaced with DiToggleSlider; Pixel Art excluded (uses custom UI)
- **DS-5 — Local uiTheme objects removed**: `LayersPanel.tsx` and `ToolOptionsPanel.tsx` local `uiTheme` replaced with `diTokens`; 6 new tokens added (`layerBgActive`, `layerBorderActive`, `borderSubtle`, `segmentActiveBg`, `segmentHoverBg`, `segmentHoverText`)
- **Bugfix — RISO and Grain over Pixel Art**: removed `!isPixelArt` guard from both RISO and Grain conditions in the render pipeline; both effects now correctly apply on top of the pixel-art-processed image

### 1.12.x — Design System (DS-1 through DS-5)
- **DS-1 — Token centralization** (`src/design-system/tokens.ts`): single `diTokens` object with 35+ keys covering surfaces, borders, text, interaction, sliders/toggles, spinners, brand and dialog colors; replaces all `uiTheme` prop drilling
- **DS-2 — Primitive components** (`src/design-system/`): six new Di* components — `DiButton` (variants: default, ghost, icon, brand), `DiIconButton` (icon button with `EnhancedTooltip` integrated), `DiSlider` (label + formatted value + range), `DiPanel` (surface container), `DiDivider` (horizontal/vertical separator), `DiBadge` (status pill with optional icon)
- **DS-3 — Primitive adoption**: `ControlsDrawing.tsx` — 4 DiBadge, 9 DiDivider, 4 DiIconButton; `ControlsCinematic.tsx` — 3 DiIconButton, 3 DiSlider, 3 DiPanel, 2 DiDivider; `ToolOptionsPanel.tsx` — 2 DiSlider (Angle, Intensity)
- **DS-4 — Prop drilling eliminated**: `Controls.tsx` no longer creates or passes `uiTheme`; `ControlsDrawing` and `ControlsCinematic` import `diTokens` directly
- **DS-5 — Local uiTheme objects removed**: `LayersPanel.tsx` and `ToolOptionsPanel.tsx` local `uiTheme` replaced with `diTokens`; 6 new tokens added (`layerBgActive`, `layerBorderActive`, `borderSubtle`, `segmentActiveBg`, `segmentHoverBg`, `segmentHoverText`); `theme: any` typed as `typeof diTokens` in `LayerItemProps`
- **Bugfix**: Symmetry, Draw Inside, Draw Behind, and Organic Mode buttons now correctly disabled when Text tool is active

### 1.8.x — Brush & Stroke Enhancements
- Added **Ink line mode** (`generateInkStroke`): deterministic noise-based wobble, width variation, ink-bleed edges, round end caps
- Per-layer brush settings (thickness + mode stored per layer, restored on layer switch)
- Stroke generators extracted to `StrataContext.tsx` as shared utilities (`generateStrokeForMode`)

### 1.9.x — Layer Management & Persistence
- **Layers Panel** (`LayersPanel.tsx`): dedicated UI for layer visibility, 3D lock, reorder (up/down), duplicate, and delete
- **Layer flip** (horizontal/vertical): flip buttons appear as overlay near Move tool bounding box
- **Project save/load** (`.dior` format): JSON serialization with browser download; file reader with validation and 50 MB size guard
- **Alternative palette**: second 24-color palette; switchable via `SET_ACTIVE_PALETTE` action
- **Onboarding overlay** (`OnboardingOverlay.tsx`): contextual hints on empty canvas, persists dismissal to localStorage
- **Export progress indicator** (`ExportProgress.tsx`): visual overlay during video captures
- **SVG/SVGZ export**: vector export with complexity warning (>800 shapes), keyboard shortcuts Cmd+E / Cmd+Shift+E

### 1.10.x — Depth, Recovery & Polish
- **Layer Spacing slider**: range expanded to 0.00-2.00 (was 0.5-2.0); value of 0 produces flat 2D visualization
- **Canvas recovery hook**: *documented here but never actually committed in 1.10.x — the file did not exist.* A real `useCanvasRecovery` was finally implemented in v3.10.10 (see that changelog entry); this line is kept for historical accuracy.
- **Save deferral**: `handleSaveProject` wraps heavy JSON.stringify + download in `setTimeout(_, 0)` to avoid blocking the synchronous click path
- **Tool Options Panel** (`ToolOptionsPanel.tsx`): extracted context-sensitive UI for Brush line mode/thickness and Gradient settings
- **Fit-to-view on load**: `shouldFitToView` flag triggers auto-fit after loading a project
- **VIEW mode controls refinement**: drag = pan, Shift+drag = orbit, scroll/MMB = zoom (touch: 1-finger pan, 2-finger orbit, pinch zoom)

### 1.11.x — Modular Refactoring (Phases 1–5)
- **StrataCanvas.tsx** reduced from ~3205 to ~2143 lines through systematic extraction
- **Type system centralized**: all interfaces and types moved to `src/types/strataTypes.ts`; re-exported from `StrataContext` for backwards compatibility
- **Stroke generators extracted**: `generateTaperedStroke`, `generateUniformStroke`, `generateInkStroke`, `generateStrokeForMode` → `src/utils/strokeGenerators.ts`
- **Color utilities extracted**: `hexToHSL`, `hslToHex`, `getVibrantVariant`, `hexToRgba` → `src/utils/colorUtils.ts`
- **Canvas utilities extracted**: `createNoise`, `drawSmoothLine`, `drawStraightLine` → `src/utils/canvasUtils.ts`
- **Render constants extracted**: `PARTICLE_COUNT`, `DOUBLE_CLICK_DELAY`, `RENDER_THROTTLE_MS`, etc. → `src/constants/renderConstants.ts`
- **Canvas pipeline modularized** into `src/components/strata/canvas/`: `PixelArtProcessor.ts`, `postProcessing.ts`, `cinematicCamera.ts`, `exportHandlers.ts`, `transformUtils.ts`
- **Controls.tsx split** into three focused components: `ControlsDrawing.tsx` (950 lines), `ControlsCinematic.tsx` (1003 lines), `ControlsExport.tsx` (80 lines); `Controls.tsx` reduced to 229-line compositor

---

## UI Redesign v2 — Estado actual

**Producción.** El rediseño UI v2 está integrado en `feat/ui-redesign-v2` y consolidado en versión 1.16.0. Tras 7 sub-fases de cutover atómico (Fase 8.1 a 8.7), todos los componentes legacy fueron reemplazados por sus equivalentes V2 en commits singulares (sin coexistencia, sin stacking inverso de z-index).

### Inventario producción

**Modales** (vía primitivo compound `DiModal` salvo donde se indique):
- `WelcomeModalV2` — dialog, sin persistencia (opens on every load por diseño)
- `ClearCanvasAlertV2` — alert variant (ESC y backdrop deshabilitados)
- `ComplexSceneModalV2` — dialog con tercera vía "Use Compressed" (SVGZ)
- `ExportProgressV2` — banner variant (sin backdrop, sin scroll lock)
- `OnboardingOverlayV2` — componente propio (no usa primitivo), conectado al state global vía adapter
- `MobileBlockScreenV2` — componente propio, `prefers-color-scheme` autónomo
- Añadidos después de la Fase 8: `TourModalV2` (tour de la interfaz, primera vez), `SaveDialogsV2` (preguntas del flujo de guardado), `TimelapseProgressV2` (progreso del vídeo timelapse) y `FileDropOverlay` (soltar un `.dior` sobre la ventana)

**Popovers** (vía primitivo `DiSelectorPopover`):
- Export options (SVG / SVG Compressed) en `topbar/ExportPill.tsx`; el mismo primitivo lo usan hoy `DocumentPill`, `FormatPill` y `LayersPanel`

**Patrón adapter (introducido en 8.6):**
`OnboardingOverlayConnected.tsx` aísla la conexión al state global (`useStrata`, `useLoadExampleScene`, 4 condiciones de visibilidad, localStorage persistence) del componente puro V2. Permite mantener `StrataCanvas.tsx` con un cambio de 1 línea (swap de import con alias) y deja el componente V2 testable con props puras. Patrón aplicable a futuros V2 que necesiten lectura compleja de state global.

**Hooks reutilizables introducidos:**
- `src/hooks/useIsMobile.ts` (8.1) — viewport detection vía `matchMedia`
- `src/hooks/useLoadExampleScene.ts` (8.3) — fetch + parse + dispatch de escena de ejemplo, agnóstico al cierre del modal consumidor

### Tokens y design system

Sin cambios respecto a 7.5. La sección "Phase 7.5 — Modal System (V2)" de este documento sigue siendo la fuente de verdad para tokens, primitives `Di*`, y convenciones visuales.

**Fase 9 — cleanup interno completado.** Tras los 7 cutovers de Fase 8, una segunda pasada de housekeeping resolvió 8 items de deuda técnica acumulada: consolidación de hooks duplicados, restricción de tipos contaminados, promoción de primitivos al design system, fixes de UX en tablet, y migración de tokens. Sin cambios funcionales visibles para el usuario; mejora interna que reduce fricción para futuras fases del rediseño.

---

## Phase 7.5 — Modal System (V2)

### Overview

Phase 7.5 of the UI Redesign v2 builds the complete modal and onboarding system for Diorame's new design language. This includes a reusable `DiModal` compound component primitive, the `DiSelectorPopover` utility popover, and six standalone V2 components: `WelcomeModalV2`, `ClearCanvasAlertV2`, `ComplexSceneModalV2`, `ExportProgressV2`, `OnboardingOverlayV2`, and `MobileBlockScreenV2`.

All components live in parallel with their legacy counterparts until Fase 8 cutover. Nothing in this phase modifies production behavior.

- **Branch**: `feat/ui-redesign-v2`
- **Validation**: `/preview?preview=true` — all components rendered with live state from `StrataProvider`
- **Status**: Implementation complete. Pending Fase 8 (global cutover to V2 components).
- **Commits**: 29 commits — range `fae7754` → `2e5c19a`

---

### New Tokens (added in 7.5.0)

Tokens added to `src/design-system/tokens.ts`. All existing `T.*` values are unchanged.

| Token | Value | Use |
|---|---|---|
| `RADIUS.modal` | `24` | Border-radius for DiModal panels. Popovers and banners continue using `RADIUS.panel = 20` to differentiate anchored vs. floating surfaces. |
| `SHADOW.modal` | `0 24px 64px -16px rgba(0,0,0,0.24), 0 8px 24px -8px rgba(0,0,0,0.16)` | Modal box-shadow (light mode) |
| `SHADOW.modalDark` | `0 24px 64px -16px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04)` | Modal box-shadow (dark mode). Inner 1px ring replaces border. |
| `Z_INDEX.onboarding` | `800` | `OnboardingOverlayV2` — below banners |
| `Z_INDEX.toast` | `900` | Banner variant (`ExportProgressV2`) — above onboarding, below popovers |
| `Z_INDEX.popover` | `950` | `DiSelectorPopover` — above banners |
| `Z_INDEX.modalBackdrop` | `999` | Backdrop behind modal panels |
| `Z_INDEX.modal` | `1000` | Modal panel container |
| `T.danger` | `rgb(220, 38, 38)` | Destructive action background (light mode) |
| `T.dangerDark` | `rgb(248, 113, 113)` | Destructive action background (dark mode) |
| `T.dangerHover` | `rgb(185, 28, 28)` | Destructive hover state (light mode) |
| `T.dangerHoverDark` | `rgb(252, 165, 165)` | Destructive hover state (dark mode) |

> **Nota:** la migración de tokens de sombra a `SHADOW` se completó en Sub-fase 9.4 (`T.shadow` → `SHADOW.surface`, `T.shadowStrong` eliminado como dead code).

---

### Core Primitives

#### DiModal — Compound Component

**Location:** `src/components/strata/modals/`

| File | Purpose |
|---|---|
| `DiModal.tsx` | Root — portal to `document.body`, backdrop, `AnimatePresence`, context provider |
| `DiModalContext.ts` | Internal context: `{ onClose, dark, variant }` — read by all sub-components |
| `useModalBehavior.ts` | Behavior hook: focus trap, ESC handler, scroll lock, initial focus, ARIA roles |
| `DiModalBackdrop.tsx` | Backdrop overlay — `blur(8px)` + asymmetric dim |
| `DiModalHeader.tsx` | Title + optional subtitle + optional close slot |
| `DiModalBody.tsx` | Padded scrollable content area |
| `DiModalFooter.tsx` | Action row — `justify-content: flex-end`, `gap: 8` |
| `DiModalCloseButton.tsx` | Standalone X button (used standalone in `WelcomeModalV2`) |
| `DiModalActions.tsx` | 6 action button variants (see table below) |
| `index.ts` | Barrel — `Object.assign` compound export + all V2 component named exports |

**API:**

```jsx
<DiModal open={...} onClose={...} variant="dialog|alert|banner" size="sm|md|lg" dark={dark}>
  <DiModal.Header title="..." subtitle="..." />
  <DiModal.Body>...</DiModal.Body>
  <DiModal.Footer>
    <DiModal.SecondaryAction onClick={onClose}>Cancel</DiModal.SecondaryAction>
    <DiModal.PrimaryAction onClick={onConfirm}>OK</DiModal.PrimaryAction>
  </DiModal.Footer>
</DiModal>
```

**Variants:**

| Variant | Backdrop | Scroll lock | ESC closes | Enter | Exit |
|---|---|---|---|---|---|
| `dialog` | ✅ blur+dim | ✅ | ✅ | 220ms fade+scale | 180ms fade+scale |
| `alert` | ✅ blur+dim | ✅ | ❌ (initial focus: Cancel) | 160ms fade+scale | 140ms fade+scale |
| `banner` | ❌ | ❌ | ❌ | 180ms slide-down | 150ms slide-up |

**Sizes:** `sm` = 340px · `md` = 440px (default) · `lg` = 680px

**Action sub-components:**

| Component | Height | Style | Notes |
|---|---|---|---|
| `PrimaryAction` | 36px | Purple fill, white text | Default CTA |
| `SecondaryAction` | 36px | Transparent + border | Cancel / secondary |
| `DestructiveAction` | 36px | Danger fill, white text | Irreversible actions |
| `TertiaryAction` | 36px | Transparent, no border | Ghost / low-emphasis |
| `PrimaryActionLg` | 44px | Purple fill — larger touch target | Dominant CTAs (Welcome, Onboarding) |
| `SecondaryActionLg` | 44px | Transparent + border — larger touch target | Symmetrical partner to `PrimaryActionLg` |

All actions read `dark` from `DiModalContext`. To use Actions outside a `DiModal` (e.g. `OnboardingOverlayV2`), wrap in `<DiModalContext.Provider value={{ onClose, dark, variant: 'dialog' }}>`.

---

#### DiSelectorPopover — Utility Popover

**Location:** `src/components/strata/popovers/`

| File | Purpose |
|---|---|
| `DiSelectorPopover.tsx` | Main popover — portal, auto-placement, keyboard nav |
| `DiSelectorOption.tsx` | Option row sub-component |
| `usePopoverPosition.ts` | Auto-placement hook: measures available space above/below anchor, flips as needed |
| `index.ts` | Barrel export |

**API:**

```jsx
<DiSelectorPopover
  anchorRef={btnRef}
  open={...}
  onClose={...}
  dark={dark}
  placement="auto"
  align="center"
>
  <DiSelectorOption title="..." description="..." onSelect={...} />
</DiSelectorPopover>
```

Not a modal — anchored to a trigger element. `Z_INDEX.popover = 950`. No backdrop, no focus trap. Keyboard: `Esc` closes, arrow keys + `Tab` navigate options.

---

### V2 Modal Components

All located in `src/components/strata/modals/`.

#### WelcomeModalV2 _(7.5.3 + 7.5.3.1)_

- **Primitive:** `DiModal` — `variant="dialog"`, `size="md"`
- **Props:** `open`, `onClose`, `onLoadExample` (async), `dark`
- Split layout: 160px illustration column + 280px content column
- No `DiModal.Header` — title inline; `DiModal.CloseButton` rendered standalone top-right
- Illustration system: `welcomeIllustrations.ts` maps version string → asset path; assets served from `public/welcome-illustrations/`
- No persistence — opens every page load (intentional design: returning users get a fresh illustration)
- Footer: `PrimaryActionLg` "Start drawing" + `SecondaryAction` "Load example scene" (stacked)
- `APP_VERSION` sourced from `src/constants/version.ts` (refactored out of `StrataContext.tsx` in 7.5.3)

#### ClearCanvasAlertV2 _(7.5.4)_

- **Primitive:** `DiModal` — `variant="alert"`, `size="sm"`
- **Props:** `open`, `onClose`, `onConfirm`, `dark`
- `alert` variant: ESC disabled, initial focus on Cancel (`data-di-cancel="true"`)
- Footer: `SecondaryAction` "Cancel" + `DestructiveAction` "Clear canvas"

#### ComplexSceneModalV2 _(7.5.4)_

- **Primitive:** `DiModal` — `variant="dialog"`, `size="md"`
- **Props:** `open`, `onClose`, `onContinue`, `onUseCompressed`, `shapeCount`, `dark`
- Body: shape count formatted via `Intl.NumberFormat('en-US')` + purple-wash recommendation box (`T.purple10` / `T.purple20` bg)
- Footer (3 buttons): `TertiaryAction` "Use Compressed instead" (left) · `<div style={{ flex: 1 }} />` spacer · `SecondaryAction` "Cancel" · `PrimaryAction` "Continue" (right)

#### ExportProgressV2 _(7.5.5)_

- **Primitive:** `DiModal` — `variant="banner"` (no backdrop, no scroll lock, no ESC)
- **Props:** `open`, `exportType` (`'png' | 'mp4' | 'svg' | 'svgz'`), `dark`
- No `onClose` — parent controls lifecycle by toggling `open`
- Layout: single-line — pulsing icon (16px) · label · `flex: 1` spacer · 80×4px progress bar · percentage
- Icon mapping: `camera` (png) · `record` (mp4) · `export` (svg/svgz) — all exist in `ICONS`
- Progress: asymptotic simulation `p += (100 − p) × 0.02` at 50ms intervals; resets when `open` → false
- `ico-pulse` keyframe defined in `src/styles/globals.css`

#### OnboardingOverlayV2 _(7.5.6 + 7.5.6.1)_

- **Primitive:** None — standalone component
- **Props:** `open`, `onClose`, `onLoadExample` (async), `dark`
- `position: fixed; inset: 0` · `pointer-events: none` wrapper · `auto` on content · `Z_INDEX.onboarding = 800`
- Animation: opacity fade only (no scale) — enter 250ms, exit 200ms via framer-motion
- Layout: centered container max-width 640px, 6 cards in 2 sections:
  - **DRAW**: Blob (`blob`) / Brush (`brush`) / Layers (`duplicate`)
  - **VIEW**: Motion (`camera`) / Effects (`sparkles`) / Depth (`depth-far`)
- Cards: transparent background + `RADIUS.iconBtn` border — glass-like effect on the canvas
- Card title: Manrope 700 16px · description: `TYPE.numericValue` muted
- CTAs: `SecondaryActionLg` "Load example scene" + `PrimaryActionLg` "Start drawing" (both 44px)
- Actions used outside `DiModal` — wrapped in `<DiModalContext.Provider value={{ onClose, dark, variant: 'dialog' }}>`

#### MobileBlockScreenV2 _(7.5.7)_

- **Primitive:** None — standalone terminal component
- **Props:** None
- `position: fixed; inset: 0` · `z-index: 9999` hardcoded (independent of design system — renders before `ThemeProvider`)
- Theming: CSS custom properties + `@media (prefers-color-scheme: dark)` injected via `<style dangerouslySetInnerHTML>`:

| CSS variable | Light value | Dark value | Token reference |
|---|---|---|---|
| `--mbs-bg` | `rgb(255, 255, 255)` | `rgb(26, 26, 26)` | `T.white` / `T.dark` |
| `--mbs-text` | `rgb(26, 26, 26)` | `rgba(255, 255, 255, 0.85)` | `T.dark` / `T.textDark` |
| `--mbs-muted` | `rgb(140, 140, 140)` | `rgba(255, 255, 255, 0.40)` | `T.muted` / `T.textDarkMuted` |

- Layout: vertically centered — logo (120px) → wordmark text → `tablet` + `monitor` icons (52px, `T.purple`, gap 16px) → primary message (Manrope 600 16px) → secondary message (Manrope 400 14px, max-width 320px)
- No animations · No CTAs · No interactive elements
- **Fase 8 integration:** In `App.tsx`, use `useIsMobile()` hook (already in legacy `MobileBlockScreen.tsx`):
  ```tsx
  const isMobile = useIsMobile();
  if (isMobile) return <MobileBlockScreenV2 />;
  ```

---

### Design Decisions

| # | Decision | Resolution |
|---|---|---|
| 1 | Modal system | Compound component (`DiModal`) with `Object.assign` sub-component API. No Radix UI — full control over animation, theming, and behavior with no external dependency. |
| 2 | Backdrop | `blur(8px)` + asymmetric dim: `rgba(0,0,0,0.32)` light / `rgba(0,0,0,0.55)` dark. Semi-transparent to preserve spatial context. |
| 3 | Surface treatment | Flat solid background + deep `SHADOW.modal` + 1px border (dark only — replaces border with inner ring in `SHADOW.modalDark`). |
| 4 | Animation | Fade + scale `0.96 → 1`. No spring/bounce. Per-variant timing. Banner uses translate-Y instead of scale. |
| 5 | WelcomeModal persistence | No localStorage — opens every load. Intentional: users can reload for a fresh illustration without added UI complexity. |
| 6 | Modal sizes | `sm` 340px · `md` 440px · `lg` 680px. Three breakpoints cover all current use cases without a fluid system. |
| 7 | Footer layout | `justify-content: flex-end`. Multi-button layouts use `<div style={{ flex: 1 }} />` to anchor left-side buttons. All footer buttons use pre-styled Action sub-components — no raw `<button>` in modal footers. |
| 8 | Border radius | `RADIUS.modal = 24` for floating dialogs vs. `RADIUS.panel = 20` for anchored panels. 4px delta provides perceptible visual hierarchy. |
| 9 | Banner variant | No backdrop, no scroll lock, no ESC handler. Architectural fix applied in 7.5.5.1 — initial implementation incorrectly shared all behaviors with `dialog`. |
| 10 | MobileBlockScreen theming | CSS custom properties via injected `<style>` tag — required because component renders before `ThemeProvider` and cannot use `dk()` or `T` tokens at runtime. Hex values are hardcoded with inline token reference comments. |

---

### Changelog — Sub-phase History

29 commits on `feat/ui-redesign-v2` (range `fae7754` → `2e5c19a`).

| Sub-fase | Description | Commits |
|---|---|---|
| **7.5.0** | New modal design tokens: `RADIUS.modal`, `SHADOW.modal/Dark`, full `Z_INDEX` scale, `T.danger*` | `fae7754` |
| **7.5.1** | `DiModal` compound: context + behavior hook · sub-components · root + barrel · preview | `4b87580`, `2b4a966`, `c25bfed`, `29629ab` |
| **7.5.2** | `DiSelectorPopover`: `Z_INDEX.popover` token · position hook · option · popover · preview | `e979b1b`, `1327b61`, `b0b4648`, `c2bc873`, `8f21a53` |
| **7.5.3** | `WelcomeModalV2`: APP_VERSION refactor · illustration map · component · preview | `068b386`, `bfb3906`, `a51b553`, `17f22df` |
| **7.5.3.1** | `DiModal.PrimaryActionLg` variant + WelcomeModal CTA reorder | `247b60c`, `8054046` |
| **7.5.3.1.1** | Fix: `PrimaryActionLg` border-radius → `RADIUS.pill` | `ffbe476` |
| **7.5.4** | `ClearCanvasAlertV2` + `ComplexSceneModalV2` + preview triggers | `a00f538`, `47e6355`, `07773d6` |
| **7.5.5** | `ExportProgressV2` banner + preview triggers for all 4 export types | `81c100d`, `4341da1` |
| **7.5.5.1** | Architectural fix: `banner` → no backdrop, `Z_INDEX.toast`, no scroll lock, no ESC | `2ea7069` |
| **7.5.6** | `OnboardingOverlayV2` with 6-card grid + preview trigger | `a413883`, `0c168c7` |
| **7.5.6.1** | `DiModal.SecondaryActionLg` + OnboardingOverlay visual polish | `22d5b95`, `8f966b0` |
| **7.5.7** | `MobileBlockScreenV2` + preview trigger with escape button | `c8e15fa`, `2e5c19a` |


> **Estado tras Fase 8:** todos los componentes V2 descritos en esta sección están en producción (versión 1.16.0). Esta sección queda como referencia histórica del diseño y decisiones tomadas durante la construcción del sistema en paralelo.

---

## Final Notes

This document is a living reference. It should evolve with the project, but its core principles remain fixed.

**When in doubt**:
1. Prioritize stability over features
2. Measure performance before and after
3. Respect the existing baseline
4. Keep changes small and reversible

Diorame is a tool for artists, not engineers. Every decision should serve the creative experience first.
