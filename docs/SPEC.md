# SPEC — Simulator 3D Alat Ukur (3D Measurement Tools Training Simulator)

Full project specification for Claude Code. This file is the single source of truth.
Save it in the repository as `docs/SPEC.md`.

---

## 0. How to work on this project (read first)

1. Read this entire document before doing anything else.
2. Start in **plan mode**. Do not write code yet. Deliver:
   - a summary of your understanding (max 15 bullets),
   - the proposed folder structure (compare with §4 and explain any deviation),
   - the phase plan (compare with §21 and propose changes with reasons),
   - a list of open questions or risks.
   Wait for my approval.
3. Work **one phase at a time**. At the end of every phase:
   - run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`,
   - report bundle sizes against the budgets in §3.3,
   - update `PROGRESS.md` (checklist + notes + known issues),
   - commit with a descriptive message,
   - stop and tell me exactly what to check in the browser.
4. Never silently drop, simplify, or reinterpret a requirement. If something is impractical, too heavy, or technically unwise, propose an alternative and ask.
5. Engineering values (standards, thresholds, accuracy specifications, dimensions) are **training references**. Keep them in config files with a `source` field. If you believe a value is wrong, flag it in your report; do not change it silently.
6. In Phase 0, create:
   - `CLAUDE.md` (max ~80 lines): commands, conventions, architecture map, layer rules, and a pointer to `docs/SPEC.md`.
   - `PROGRESS.md`: the phase checklist from §21 with status, notes, and known issues.
   - `docs/DECISIONS.md`: date, decision, reason (append whenever an implementation decision changes or clarifies this spec).
7. Use real brand names nowhere (no Fluke, Mitutoyo, Megger, Kyoritsu, WIKA, etc. in models, textures, or UI). All devices are generic, with invented model names (e.g., "SIMU-DMM 6000"). Do not imitate a real brand's trade dress (for example, no yellow-and-gray Fluke look). "Megger" may appear only as the colloquial Indonesian term in explanatory text, never as a device name.

---

## 1. Overview

### 1.1 Purpose
A realistic, lightweight, browser-based 3D simulator that teaches vocational trainees in the oil & gas / industrial sector (Indonesia) how to use 7 measurement tools correctly and safely, how to read them, and how to report results with correct significant figures (angka penting) and precision (ketelitian).

### 1.2 Users
- **Peserta (trainee)**: learns, practices, takes tests. Uses a laptop or an Android tablet, sometimes with a slow or no internet connection in the training room.
- **Instruktur (instructor)**: configures tests, distributes exam codes, collects results, adjusts thresholds and tolerances.

### 1.3 Scope
1. Jangka sorong (vernier caliper)
2. Mikrometer sekrup (micrometer screw gauge)
3. Busur derajat & bevel protractor (protractor)
4. Multimeter digital (digital multimeter)
5. Tang ampere (clamp meter)
6. Pressure gauge (Bourdon) including a calibration bench
7. Insulation resistance tester ("megger") including a full safety procedure
8. Learning module: Angka Penting & Ketelitian
9. Results, instructor mode, export, offline support

### 1.4 Goals
- Realistic 3D look and behavior, faithful scale geometry (readings derived from what is rendered are mathematically exact).
- Teaches procedures and safety (K3), not only reading numbers.
- Diagnoses *why* an answer is wrong (common-mistake detection), not just right/wrong.
- Very light: fast first load, runs on mid-range tablets, works offline after the first visit.
- Fully static: deploys on Vercel, no backend.

### 1.5 Non-goals (for now)
- No server, accounts, or multi-device sync (all data stays on the device).
- Not a certified assessment or calibration tool; standard values are training references.
- No VR/WebXR yet, but keep the scene and interaction layers decoupled so a WebXR mode can be added later without rewriting tools.
- No physics engine; constraints are handled analytically.

---

## 2. Product structure (screens & routes)

Hash-based routing (no server rewrites needed).

| Route | Screen |
|---|---|
| `#/` | Beranda (home): grid of 8 cards (7 tools + Angka Penting), progress per card, trainee name |
| `#/alat/<toolId>` | Tool screen, default mode Belajar |
| `#/alat/<toolId>/belajar` | Learn mode |
| `#/alat/<toolId>/latihan` | Practice mode |
| `#/alat/<toolId>/ujian` | Test mode (asks for exam code or uses local settings) |
| `#/angka-penting` | Learning module index |
| `#/angka-penting/<lessonId>` | A lesson |
| `#/hasil` | Hasil Saya (my results/history) |
| `#/pengaturan` | Settings (quality, sound, accessibility, units display) |
| `#/instruktur` | Instructor mode (PIN gate) |
| `#/tentang` | About, help, keyboard shortcuts, standards references |

Tool IDs: `jangka-sorong`, `mikrometer`, `busur`, `multimeter`, `tang-ampere`, `pressure-gauge`, `megger`.

First launch: ask for trainee name (required), participant number (optional), class/batch (optional). Show the notice "Data hanya disimpan di perangkat ini."

---

## 3. Technical stack & constraints

### 3.1 Stack
- Node.js LTS (≥ 20), npm.
- Vite + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`).
- Three.js (latest stable at setup time; pin the exact version), using addons from `three/addons/...` (OrbitControls, RoomEnvironment, RoundedBoxGeometry, BufferGeometryUtils).
- No UI framework. UI = plain TypeScript + DOM + one CSS file (CSS custom properties).
- Vitest for unit tests.
- ESLint + Prettier (dev only).

### 3.2 Dependencies
- Runtime dependencies: **only `three`**. Everything else is written in-house (router, store, tweening, PRNG, decimal arithmetic, CSV, charts on 2D canvas, WebAudio sounds, service worker).
- Dev dependencies are allowed when justified (typescript, vite, vitest, eslint, prettier; optionally a bundle visualizer).
- Ask before adding anything else.

### 3.3 Budgets
| Item | Budget |
|---|---|
| Initial load (HTML + CSS + JS shell + three core + scene infra), gzip | ≤ 250 KB |
| Each tool chunk (lazy-loaded), gzip | ≤ 60 KB |
| Angka Penting module chunk, gzip | ≤ 40 KB |
| Total app, gzip | ≤ 700 KB |
| External assets (GLB, HDR, images, fonts, audio) | none (procedural only; tiny SVG favicon/logo allowed) |
| Frame rate | 60 fps mid-range laptop; ≥ 30 fps mid-range Android tablet |
| Draw calls per tool scene | ≤ 150 |
| Triangles per tool scene | ≤ 300k |
| GPU texture memory per scene | ≤ 64 MB at high quality |
| Time to interactive on 4G (first visit) | ≤ 3 s target |

Add a script `npm run size` that prints the gzip size of every built chunk and fails if a budget is exceeded.

### 3.4 Browser & device support
- Latest Chrome, Edge, Firefox; Safari ≥ 16; Chrome on Android tablets.
- WebGL2 required. If it is unavailable, show a clear message in Bahasa Indonesia with suggestions.
- Mouse, touch, and keyboard input.

### 3.5 Units & numeric conventions
- **1 world unit = 1 mm** in every scene (hand tools map directly to measurement math; large props such as motors and the workbench are simply larger numbers). Camera near = 1, far = 20000.
- All measurement math uses **exact decimal arithmetic** (§7.5): an in-house fixed-point `Dec` type based on `BigInt` (value = integer × 10^exponent). Never compare readings as floating-point numbers.
- Internal integer units: lengths in µm, angles in arc-minutes (or arc-seconds where needed), pressures in mbar (or Pa), electrical values in instrument counts per range.
- UI number formatting uses Indonesian conventions: decimal comma (`23,45 mm`). Instrument LCDs in 3D show a decimal **point** like real instruments; the Learn mode explains that reports in Bahasa Indonesia use a comma.

---

## 4. Repository structure

```
/
├─ index.html
├─ vite.config.ts
├─ vercel.json
├─ package.json
├─ tsconfig.json
├─ CLAUDE.md
├─ PROGRESS.md
├─ README.md                      (Bahasa Indonesia)
├─ docs/
│  ├─ SPEC.md                     (this file)
│  ├─ DECISIONS.md
│  ├─ ARCHITECTURE.md
│  ├─ CONFIG.md                   (how instructors edit config, Bahasa Indonesia)
│  ├─ CONTENT.md                  (pedagogical content source, Bahasa Indonesia)
│  └─ TESTING.md                  (manual test checklist)
├─ public/
│  ├─ favicon.svg
│  └─ config/                     (JSON config, editable without rebuilding)
│     ├─ app.json
│     ├─ standards.json
│     └─ tools/<toolId>.json
├─ scripts/
│  └─ size.mjs
└─ src/
   ├─ main.ts
   ├─ app/                        (router, store, event bus, config loader, storage, sw registration)
   ├─ core/                       (PURE logic: no DOM, no three)
   │  ├─ decimal/                 (Dec type, parse, format, rounding)
   │  ├─ sigfig/                  (counting, rounding to n sig figs, operations)
   │  ├─ uncertainty/
   │  ├─ input/                   (measurement answer parser)
   │  ├─ check/                   (answer checker, diagnosis framework, scoring)
   │  ├─ scales/                  (vernier engine, micrometer engine, dial engine)
   │  ├─ instruments/             (digital display model, ranges, accuracy)
   │  ├─ circuit/                 (small MNA DC/AC circuit solver)
   │  ├─ insulation/              (IR vs time model, PI, DAR, temperature correction)
   │  ├─ calibration/             (pressure calibration math)
   │  ├─ rng/                     (seeded PRNG)
   │  └─ questions/               (question generators per tool)
   ├─ scene/                      (3D infrastructure)
   │  ├─ renderer.ts, environment.ts, workbench.ts, materials.ts
   │  ├─ camera-rig.ts, interaction.ts, loupe.ts
   │  ├─ scale-lines.ts           (instanced tick/line rendering)
   │  ├─ glyph-atlas.ts           (numerals/symbols texture atlas)
   │  ├─ lcd.ts                   (7-segment display)
   │  ├─ leads.ts                 (test lead cables)
   │  ├─ quality.ts, sound.ts, dispose.ts
   ├─ tools/
   │  ├─ jangka-sorong/  (model.ts, interaction.ts, scenarios.ts, learn-script.ts, index.ts)
   │  ├─ mikrometer/
   │  ├─ busur/
   │  ├─ multimeter/
   │  ├─ tang-ampere/
   │  ├─ pressure-gauge/
   │  └─ megger/
   ├─ modes/                      (learn, practice, exam controllers; feedback panel)
   ├─ learn/                      (Angka Penting module: lessons, widgets, quiz generators)
   ├─ ui/                         (layout, panels, home, results, settings, instructor, print)
   ├─ i18n/
   │  └─ id.ts                    (ALL user-facing strings)
   └─ styles/
      └─ main.css
```

Layer rules (enforce with ESLint `no-restricted-imports`):
- `core/` must not import `three`, DOM APIs, `scene/`, `tools/`, `ui/`.
- `scene/` must not import `tools/` or `ui/`.
- `tools/` may import `core/` and `scene/`.
- `ui/` and `modes/` may import everything except other tools' internals.

---

## 5. Architecture

### 5.1 Tool module contract

```ts
export type ToolId =
  | 'jangka-sorong' | 'mikrometer' | 'busur' | 'multimeter'
  | 'tang-ampere' | 'pressure-gauge' | 'megger';

export interface ToolDefinition {
  id: ToolId;
  titleKey: string;                       // i18n key
  load(): Promise<ToolFactory>;           // dynamic import → separate chunk
}

export interface ToolFactory {
  create(ctx: ToolContext): ToolInstance;
}

export interface ToolContext {
  scene: THREE.Scene;
  cameraRig: CameraRig;
  interaction: InteractionSystem;
  materials: MaterialLibrary;
  glyphs: GlyphAtlas;
  sound: SoundSystem;
  quality: QualitySettings;
  config: ToolConfig;                     // from public/config/tools/<id>.json
  standards: StandardsConfig;
  rng: Rng;
  events: EventBus;
  requestRender(): void;
}

export interface ToolInstance {
  readonly variants: VariantInfo[];
  setVariant(variantId: string): void;
  setScenario(scenario: Scenario): void;   // what is being measured / the circuit / the object
  getObservation(): Observation;           // ground truth: true value, displayed value(s), procedure log
  getCameraPresets(): CameraPreset[];
  getHighlightTargets(): Record<string, THREE.Object3D>;  // for Learn mode highlights
  reset(): void;
  update(dtSeconds: number): boolean;      // true = needs another frame (animation running)
  dispose(): void;
}
```

Mode controllers (`modes/`) are tool-agnostic. They use the per-tool `QuestionGenerator` and `AnswerChecker` from `core/questions` and `core/check`.

```ts
export interface Question {
  id: string;
  toolId: ToolId;
  variantId: string;
  scenario: Scenario;
  promptKey: string;
  promptParams: Record<string, string>;
  answerSpec: AnswerSpec;
  seed: number;
}

export interface AnswerSpec {
  quantity: 'length' | 'angle' | 'voltage' | 'current' | 'resistance' | 'pressure' | 'ratio' | 'choice' | 'procedure';
  expected: Dec | Dec[];                  // Dec[] = several accepted values (e.g., flickering LCD history)
  unit: string;                           // canonical unit
  acceptedUnits: string[];                // equivalent units allowed (if config allows)
  resolution: Dec;                        // NST / LC of the reading
  requireSigFigs: boolean;
  requireUnit: boolean;
  requireUncertainty: boolean;
  tolerance: { mode: 'exact' | 'absolute' | 'relative'; value: Dec };
  diagnosisContext: Record<string, unknown>; // data the tool's diagnosis rules need
}

export interface CheckResult {
  correct: boolean;
  criteria: {
    value: Criterion; sigFigs?: Criterion; unit?: Criterion;
    uncertainty?: Criterion; procedure?: Criterion;
  };
  diagnoses: Diagnosis[];                 // ordered, most likely first
  explanationSteps: ExplanationStep[];    // step-by-step breakdown of the correct reading
  score: number;                          // 0..100
  safetyViolation?: SafetyViolation;      // K3 violation → score 0 for this question
}
```

### 5.2 State & events
- A tiny observable store (`app/store.ts`) for app state (route, trainee, settings, current tool, mode, exam session).
- A typed event bus (`app/events.ts`). Tools emit domain events used by Learn scripts and procedure grading, for example: `jaw:contact`, `jaw:closed`, `lock:on`, `ratchet:click`, `switch:position`, `lead:plugged`, `probe:placed`, `fuse:blown`, `test:start`, `test:stop`, `discharge:complete`, `loto:applied`, `camera:preset`.

### 5.3 Seeded randomness
- `core/rng`: deterministic PRNG (e.g., mulberry32 or xoshiro128**) with helpers: `int(min,max)`, `pick(array)`, `decStep(min,max,step)`, `normal(mean,sd)`.
- Every question stores its seed. Exams created from an exam code (§17.3) generate the same questions on every device.

### 5.4 Config loading
- Config JSON files in `public/config/` are fetched at startup (cached by the service worker) and validated with a small hand-written validator. On a validation error, show which file and key, then fall back to built-in defaults.
- Instructor overrides (from instructor mode) are stored in localStorage and merged on top.

### 5.5 i18n
- Every user-facing string lives in `src/i18n/id.ts` (keys grouped by screen/tool). No hard-coded UI text elsewhere.
- Technical terms stay in English where Indonesian practitioners use them (range, COM, Polarization Index, ratchet, snubber, LOTO, guard).
- Glossary in Appendix A must be followed for consistent terminology.

---

## 6. 3D scene foundation

### 6.1 Renderer
- `WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })`.
- `outputColorSpace = SRGBColorSpace`, `toneMapping = ACESFilmicToneMapping`, `toneMappingExposure ≈ 1.0` (tune).
- Shadows: `PCFSoftShadowMap`; one shadow-casting directional light only.
- Pixel ratio: `min(devicePixelRatio, quality.maxPixelRatio)`.
- Handle `webglcontextlost` / `webglcontextrestored` with a friendly message and automatic rebuild of the current tool.

### 6.2 Lighting & environment
- `RoomEnvironment` through `PMREMGenerator` → `scene.environment` (realistic metal reflections without an HDR file).
- Key: one `DirectionalLight` with a tight shadow frustum around the active tool (shadow map 2048 high / 1024 medium / off low).
- Fill: `HemisphereLight` (soft, cool sky / warm ground).
- On low quality: no shadow map; use a baked blob shadow (radial-gradient canvas texture on a plane under the tool).

### 6.3 Workbench & set
- Workshop bench: wooden top or an ESD/anti-slip rubber mat (procedural texture; muted blue-green), large enough for the tool and props.
- Background: soft light-gray gradient (not black), slight vignette via CSS overlay.
- Per-tool props: objects to measure, panel/MCC, pipe line, motor, calibration bench, etc. (see tool sections).

### 6.4 Materials library (`scene/materials.ts`)
Shared, cached instances; tools must not create duplicate materials.

| Name | Material | Notes |
|---|---|---|
| `steelSatin` | MeshStandardMaterial, metalness 1, roughness ≈ 0.35 | caliper beam, micrometer sleeve/thimble |
| `steelPolished` | metalness 1, roughness ≈ 0.12 | measuring faces, chrome parts |
| `steelDark` | metalness 1, roughness ≈ 0.5, darker color | knurling, screws |
| `paintEnamel` | metalness 0, roughness ≈ 0.45 | micrometer frame (dark gray-blue), gauge case paint options |
| `plasticBlack` | metalness 0, roughness ≈ 0.55 | DMM body, knobs |
| `rubberHolster` | metalness 0, roughness ≈ 0.85 | DMM/clamp holster (safety orange `#E86A10` or dark gray; never yellow+gray) |
| `acrylicClear` | transparent, opacity ≈ 0.3, roughness ≈ 0.05, `depthWrite: false` | protractor |
| `glass` | transparent, opacity ≈ 0.15, metalness 0, roughness ≈ 0.02 (no transmission pass) | gauge window, LCD cover |
| `copper`, `brass` | metal | conductors, terminals, objects |
| `cablePVC.<color>` | metalness 0, roughness ≈ 0.6 | conductor insulation colors (Appendix B.3) |
| `lcdBackground` | slight emissive greenish-gray `#B9C3B0` | backlight toggle increases emissive |
| `engraving` | unlit or standard, near-black `#151515` | scale lines and numbers |

Knurling (thimble, roller, lock screw): use a small procedural normal map generated once on a canvas, shared.

### 6.5 Scale lines & text rendering (critical for realism and lightness)
- **Scale lines (ticks)** are real geometry: `InstancedMesh` of thin quads, one draw call per scale. Positions come **only** from pure functions in `core/scales` (e.g., `vernierLinePositions(params)`). This makes lines crisp at any zoom and guarantees that visuals match the math.
- Offset line quads ~0.02 mm above the surface plus `polygonOffset` to avoid z-fighting. Lines can follow cylinders (sleeve, thimble) and arcs (dials) by placing each instance on the surface with the correct orientation.
- **Numerals & symbols**: one glyph atlas (`scene/glyph-atlas.ts`): digits 0–9, `, . - + ° ′ ″ Ω µ m k M V A ~ ⎓ % bar psi kPa MPa kg/cm²` and letters needed for annunciators, rendered once at startup onto a canvas (≈ 128 px cells, system sans-serif font), with mipmaps and maximum anisotropy. Labels are instanced quads with UV offsets. If `⎓` or `Ω` is missing from the system font, draw them as vector paths on the atlas.
- **Static labels** (nameplates, CAT ratings, device model text, warning stickers): small `CanvasTexture`s (≤ 1024×512), generated once.
- **7-segment LCD** (`scene/lcd.ts`): digits built from instanced segment quads (7 segments + decimal point per digit, plus minus sign); annunciators from the glyph atlas; bargraph as instanced segments. Updating the display only toggles instance visibility/colors — no texture uploads per frame.

### 6.6 Camera
- `PerspectiveCamera`, fov 30–35° (less distortion when reading scales).
- `OrbitControls` with damping, min/max distance, polar angle limits, and per-tool target.
- Camera presets per tool (buttons in the bottom toolbar), animated with in-house easing (≈ 600 ms, `easeInOutCubic`; instant when "reduce motion" is on). Common presets: `Tampak depan`, `Lihat dekat skala` (perpendicular to the scale, no parallax), `Reset`. Tools add their own presets.
- The "Lihat dekat skala" preset must be exactly perpendicular to the reading surface.

### 6.7 Interaction system (`scene/interaction.ts`)
- Raycasting on pointer events, with pointer capture.
- Hover: cursor change and subtle emissive tint on interactive parts; tooltip with the part name (from i18n).
- Drag types:
  1. **Axis-constrained translation**: project the pointer ray onto a 3D line (caliper slider, depth rod, blade slide).
  2. **Rotation about an axis**: angle from the pointer position on the plane perpendicular to the axis (micrometer thimble, rotary switch, valve handle, protractor blade), plus wheel support.
  3. **Drag-and-snap**: move an object toward sockets/targets; snap when within a radius (test-lead plugs → jacks, probe tips → test points, clamp jaws → cable segments, padlock → lockout point).
  4. **Plane translation/rotation**: move and rotate on the bench plane (semicircular protractor).
- Fine control for precision: the mouse wheel over a part = fine step; Shift = coarse step; on-screen `−`/`+` buttons for touch devices; keyboard arrows for the selected part (Shift = coarse, Ctrl = very coarse).
- While a part is being dragged, OrbitControls is disabled.
- Touch: one finger on a part = manipulate; one finger on empty space = orbit; two fingers = zoom/pan.
- Configurable "Bantuan kontak" (contact assist): auto-snap to contact surfaces (default ON in Belajar/Latihan, configurable in Ujian).

### 6.8 Loupe (kaca pembesar)
- Toggle button and keyboard shortcut `L`.
- A second camera renders the region around a target point into a `WebGLRenderTarget` (512×512 high, 256×256 low). The result is drawn as a circular overlay (screen-space quad with a circular mask shader) at a fixed corner or following the pointer (setting).
- Magnification 4× / 8× (toggle). The loupe camera looks perpendicular to the reading surface by default; an option lets it follow the main camera angle so parallax remains visible.
- Rendering the loupe happens only when the main view re-renders (on-demand).

### 6.9 Render loop & performance
- **Render on demand**: render only after `requestRender()` (input, damping, tween, animation). Tools return `true` from `update()` while something animates (needle oscillation, LCD update, timers), keeping the loop alive only then.
- Lazy-load each tool via dynamic `import()`. Show a lightweight loading indicator.
- Merge static geometry where possible (`mergeGeometries`), share geometries/materials, and avoid per-frame allocations.
- Add an optional FPS/draw-call/memory overlay (`?debug=1`).

### 6.10 Quality tiers (`scene/quality.ts`)
| Setting | Rendah (low) | Sedang (medium) | Tinggi (high) |
|---|---|---|---|
| maxPixelRatio | 1 | 1.5 | 2 |
| Shadows | blob only | 1024 | 2048 |
| Static label textures | 512 | 1024 | 1024 |
| Loupe target | 256 | 384 | 512 |
| Antialias | on | on | on |

Auto-detect on the first tool load (sample frame time for ~2 s; drop one tier if below 30 fps), with manual override in Settings.

### 6.11 Lifecycle & disposal
- `dispose()` must free all geometries, materials (tool-owned only), textures, render targets, and event listeners.
- Test: after switching tools 20 times, `renderer.info.memory.geometries` and `.textures` return to baseline (±2).

### 6.12 Sound (`scene/sound.ts`)
- WebAudio, synthesized at runtime (no audio files): ratchet click, rotary switch detent, jaw contact tick, lock click, continuity beep (~2.7 kHz), lead-alert beep, fuse pop (noise burst + low thump), megger test tone (soft high-voltage whine), calibration pump click, success/error chimes (subtle).
- Global mute toggle and volume slider; default volume low. Respect the browser's user-gesture requirement.

### 6.13 Accessibility in 3D
- Every interactive part is reachable by keyboard: `Tab` cycles through the "active parts" list in the side panel; arrow keys adjust the selected part.
- `prefers-reduced-motion` and a manual "kurangi animasi" setting disable camera tweens and decorative animation.

---

## 7. Core logic (pure TypeScript, fully unit-tested)

### 7.1 Generic vernier engine (linear and angular)
Parameters:
- `d` = main scale division (e.g., 1 mm, or 1° for angles)
- `n` = number of vernier divisions
- `k` = modulus (1 or 2)
- `LC` = least count = `d / n`
- vernier division spacing `v = k·d − LC` (so the vernier span is `n·v = (n·k − 1)·d`)

For a reading position `x` (vernier zero relative to main zero):
- main part `M = floor(x / d) · d`
- fractional part `f = x − M`
- aligned vernier line index `i = round(f / LC)`; if `i = n`, carry: `M += d`, `i = 0`
- reading `R = M + i·LC`
- line `j` of the vernier is at `x + j·v`; line `i` coincides with main line `(M/d) + i·k`.

Exposed pure functions (used by both the renderer and the checker):
- `mainScaleLines(params) → {position, length: 'short'|'mid'|'long', label?}[]`
- `vernierLines(params, x) → {position, index, label?}[]`
- `alignedIndex(params, x) → i`
- `reading(params, x) → Dec`
- `readingBreakdown(params, x) → { main, index, fraction, total }`

Negative positions (negative zero error) must work: e.g., `x = −0.15 mm`, `d = 1`, `LC = 0.05`: `M = −1`, `f = 0.85`, `i = 17`, `R = −1 + 0.85 = −0.15`. Teaching formula: `e = −(n − i) × LC`.

### 7.2 Micrometer engine
- Pitch `p = 0.5 mm`, thimble divisions `N = 50`, `LC = p / N = 0.01 mm`.
- Reading position `x` (thimble edge relative to sleeve zero) = actual gap `g` + zero error `e`.
- Sleeve reading `S = floor(x / 0.5) · 0.5` (upper mm lines and lower half-mm lines).
- Half-mm line visible ⇔ `S mod 1 = 0.5`.
- Thimble value `T = round((x − S) / 0.01)`, with carry when `T = 50`.
- Thimble rotation angle `θ = (x / p) · 360°`.
- Vernier micrometer variant: sleeve vernier with 10 lines spanning 9 thimble divisions (`n = 10`, `k = 1`, `d = 0.01 mm`, `LC = 0.001 mm`), reusing the generic vernier engine on the circumferential axis.
- Observable rule for rendering: when `x` increases by 0.01 mm, the thimble line aligned with the datum line increments by 1; on the visible front face, numbers **above** the datum line are **larger** (e.g., at reading 7,38 mm, "40" is above the datum and "35" below). Consequently: thimble zero below the datum line when closed = **positive** zero error; above = **negative** zero error. Derive the rotation direction from this rule and add a unit test.

### 7.3 Dial engine (analog gauges)
- Parameters: range min/max, sweep angle (270°), start angle (zero at the 7:30 position, full scale at 4:30), major/minor divisions, label step.
- `tickMarks(params) → {angle, kind, label?}[]`, `angleForValue(v)`, `valueForAngle(a)`.
- Needle tip height above dial `h` (e.g., 3.5 mm for NS 100) used for parallax.
- **Parallax**: given camera position and needle tip position, intersect the line camera→needle-tip with the dial plane → apparent angle → apparent value. Expose `apparentReading(cameraPos, needleTip, dialPlane)` and the viewing angle relative to the dial normal.

### 7.4 Digital instrument display model
- `DigitalRange { maxCounts: 6000; resolution: Dec; decimals: number; unit: string; prefix: '' | 'm' | 'µ' | 'k' | 'M' | 'G' | 'T' }`.
- `display(trueValue, range, accuracySpec, instrumentOffset, noise) → { text: '5.012', counts, overload: boolean }`.
- Autorange: up-range when |counts| > 5999; down-range when |counts| < 540 (except the lowest range); one step per 0.3 s.
- Update rate 3 readings/s; noise ±1 count random walk; resistance settles over 0.5–1.5 s.
- `accuracySpec = { percentOfReading: Dec; digits: number }` → `uncertainty(reading) = pct·|reading| + digits·resolution`.
- Every instrument instance gets a fixed random systematic offset within ±50% of its spec, so "true value" ≠ displayed value (realistic).

### 7.5 Decimal arithmetic (`core/decimal`)
- `Dec` = `{ int: bigint; exp: number }` plus the original digit string when parsed from user input (needed for significant figures).
- Operations: add, sub, mul, div (with explicit scale), compare, abs, neg, toFixed(decimals), toString(locale 'id' | 'en').
- Rounding modes: `half-even` and `half-up` (see §7.7).

### 7.6 Measurement answer parser (`core/input`)
Accept, normalize, and keep the digit string as typed:
- Decimal comma or point: `23,45`, `23.45`.
- With unit: `23,45 mm`, `2,345 cm`, `5,01 V`, `1,2 MΩ`, `1,2 Mohm`, `1,2 M`, `450 kΩ`, `6,2 bar`, `90 psi`, `37°25'`, `37° 25′`, `37 25` (in angle fields).
- Scientific notation: `1,50 × 10³`, `1,50x10^3`, `1,50*10^3`, `1,50e3`, `1,50E-3`.
- Uncertainty: `(23,450 ± 0,025) mm`, `23,450 ± 0,025 mm`, `23,450 +- 0,025 mm`, `23,450 +/- 0,025`.
- Thousand separators: if both `.` and `,` appear → `.` = thousands, `,` = decimal (Indonesian format). Multiple dots → thousands separators. A single dot followed by exactly three digits and no comma (`1.500`) is **ambiguous** → show an inline question ("Maksud Anda 1,500 atau 1500?") instead of guessing.
- Returns `{ value: Dec; digits: string; sigFigs: number; decimals: number; unit?: Unit; uncertainty?: Dec; warnings: string[] }`.
- Units table with prefixes and conversions (mm, cm, m, µm, °, ′, V, mV, kV, A, mA, µA, Ω, kΩ, MΩ, GΩ, TΩ, bar, mbar, psi, kPa, MPa, kg/cm²).

### 7.7 Significant figures & rounding (`core/sigfig`)
Rules (Indonesian curriculum conventions, configurable where noted):
1. All non-zero digits are significant.
2. Zeros between non-zero digits are significant.
3. Leading zeros are not significant.
4. Trailing zeros after the decimal point are significant.
5. Trailing zeros in an integer without a decimal point: **not significant** unless marked (Indonesian textbook convention; underline marking is not supported in input, so recommend scientific notation). Config `trailingZerosInInteger: 'not-significant' | 'ambiguous-warning' | 'significant'` (default `'not-significant'`, with a hint suggesting scientific notation).
6. In scientific notation, all mantissa digits are significant.
7. Exact numbers (counted quantities, defined constants such as ½, 2, π used as exact) have unlimited significant figures.

Rounding (`roundingMode` in `app.json`):
- `half-even` (default, aturan genap–ganjil commonly taught in Indonesian physics textbooks): if the dropped part is exactly 5 (5 followed only by zeros or nothing), round up if the preceding digit is odd, keep it if even; if the dropped part is more than 5 (including 5 followed by any non-zero digit), round up; if less, round down.
- `half-up`: exactly 5 always rounds up.
- `acceptBothRoundings: true` (default): when the only difference between the trainee's answer and the expected answer is the tie-rounding convention, mark it correct and show a note explaining both conventions.

Operations:
- Addition/subtraction: the result keeps the fewest decimal places among the measured operands ("hanya boleh mengandung satu angka taksiran").
- Multiplication/division: the result keeps the fewest significant figures among the measured operands.
- Powers/roots: the result keeps the significant figures of the base.
- Exact numbers do not limit the result.
- Provide `computeWithSigFigs(expression)` for the quiz generators and step-by-step explanations (intermediate results unrounded, round only at the end; show both).

### 7.8 Uncertainty (`core/uncertainty`)
- Single analog reading: `Δx = ½ × NST` (default for rulers, calipers, micrometers, protractors, dial gauges). Config `analogRule: 'half-lc' | 'one-lc'`.
- Single digital reading: `Δx = 1 digit of the last place` (default) or the manufacturer specification when the question says so. Config `digitalRule: 'one-digit' | 'spec'`.
- Report: `x = (x₀ ± Δx) unit`, with `Δx` rounded to 1 significant figure (config: allow 2 if the first digit is 1) and `x₀` rounded to the same decimal place as `Δx`.
- Relative uncertainty `Δx / x × 100%` and the textbook relationship: ≈10% → 2 AP, ≈1% → 3 AP, ≈0,1% → 4 AP.
- Repeated measurements: `x̄ = Σxᵢ / n`; `Δx = (1/n) · √[(nΣxᵢ² − (Σxᵢ)²) / (n − 1)]` (equivalent to s/√n).
- Instrument specification: `U = a% × reading + b × resolution`.

### 7.9 Answer checker & diagnosis framework (`core/check`)
- Criteria: value (within tolerance), significant figures / decimals consistent with the instrument resolution, unit (presence and correctness; equivalent units allowed if config `allowEquivalentUnits: true`), uncertainty notation (when required), procedure (for procedure-based tools).
- **Diagnosis rules** are declarative per tool: `{ id, when(answer, ctx) → boolean, messageKey, params(answer, ctx), severity }`. Evaluate all rules; show the best match first. Each tool section lists its rules. Every rule has a unit test with a crafted wrong answer.
- `explanationSteps`: an ordered breakdown that the feedback panel renders and that drives 3D highlights (e.g., step "Skala utama: 23 mm" highlights main-scale line 23; step "Garis nonius ke-9" highlights vernier line 9 and zooms the loupe there).

### 7.10 Scoring
- Practice: show each criterion separately; no score pressure, but track accuracy and streak.
- Exam: per question score = weighted sum (config `scoring.weights`, default value 60, sigFigs 20, unit 10, uncertainty 10; if a criterion is not required, redistribute its weight proportionally).
- Procedure-based questions: procedure score per §14/§15 rubrics.
- Any safety violation (K3) → that question scores 0, and the violation is listed in the result with an explanation.
- Pass mark (`passingScore`, default 70).

---

## 8. Modes (common behavior)

### 8.1 Belajar (Learn)
- A tutorial engine runs a per-tool script: `steps: { id, textKey, cameraPreset?, highlight?: string[], loupe?: target, waitFor?: EventName | predicate, allowSkip: boolean }[]`.
- UI: side panel with step text, `Kembali` / `Lanjut` buttons, progress dots, "Ulangi langkah". Steps with `waitFor` advance automatically when the trainee performs the action.
- Highlights: pulsing outline/emissive tint plus a floating label (HTML overlay positioned by projecting the 3D point).
- Ends with 3 guided practice questions with hints available.

### 8.2 Latihan (Practice)
- Random question (seeded); `Soal baru` button.
- Progressive hints: `Petunjuk 1` (what to look at), `Petunjuk 2` (partial reading), `Tunjukkan jawaban` (full breakdown; question counted as not answered by the trainee).
- After submit: criteria checklist (✓/✗ with text, not color alone), diagnosis messages, step-by-step explanation with 3D highlights, link "Kenapa jawaban saya salah?" → relevant lesson in the Angka Penting module.
- Session stats: answered, correct %, streak; stored in history.

### 8.3 Ujian (Test)
- Start: enter an exam code (from the instructor) or use local default settings.
- N questions (default 10), optional timer (default 20 min), no hints, no answer reveal until finished.
- Contact assist and loupe availability follow exam settings.
- Finish: score, pass/fail, per-question review (trainee answer, correct answer, diagnoses), duration, verification code (§17.4). Saved to history.
- Leaving the page mid-exam: progress saved; resuming is allowed but the elapsed time continues.

### 8.4 Answer input UI
- Value field (text, `inputmode="decimal"`), unit dropdown (or typed unit), optional `±` field when uncertainty is required; angle questions use two fields (derajat, menit).
- Live parse preview under the field ("Terbaca: 23,45 mm — 4 angka penting").
- Inline message for ambiguous input (§7.6).
- Submit with Enter.

---

## 9. Tool 1 — Jangka sorong (vernier caliper)

### 9.1 Variants
| id | NST (LC) | Vernier divisions `n` | Vernier span | `k` | Vernier labels |
|---|---|---|---|---|---|
| `js-010` | 0,1 mm | 10 | 9 mm | 1 | 0, 5, 10 at divisions 0, 5, 10 (classic school model "10 skala nonius = 9 mm") |
| `js-005` (default) | 0,05 mm | 20 | 39 mm | 2 | 0, 1, 2, … 10 every 2 divisions (each label = 0,1 mm) |
| `js-002` | 0,02 mm | 50 | 49 mm | 1 | 0, 1, 2, … 10 every 5 divisions (each label = 0,1 mm) |

Range 0–150 mm. Optional inch scale on the upper beam edge (setting, default off; when on, a diagnosis rule detects inch-scale readings).

### 9.2 3D model (approximate real dimensions, mm)
- **Beam** (batang skala utama): 230 × 16 × 3,5, `steelSatin`. Main scale on the front face near the edge where the vernier plate sits: lines every 1 mm (short ≈ 2,5), every 5 mm (mid ≈ 3,5), every 10 mm (long ≈ 4,5) labeled `0 1 2 … 15` (centimeter numbers — a deliberate teaching point; the panel explains "angka = cm, garis kecil = 1 mm").
- **Fixed outside jaw** (rahang tetap bawah): ≈ 40 long downward, ≈ 11 wide at the root tapering to ≈ 2 at the tip; flat measuring face perpendicular to the beam.
- **Fixed inside jaw** (rahang tetap atas): ≈ 16 upward, knife-edge, measuring face outward.
- **Slider** (rahang geser): body ≈ 60 × 30 × 9 wrapping the beam; movable outside jaw and inside jaw mirroring the fixed jaws; **vernier plate** on the front with a beveled reading edge (vernier lines engraved on the bevel, sitting ~0,3 mm above the beam face so slight natural parallax exists); **thumb roller** (roda penggerak, Ø ≈ 8, knurled) below; **locking screw** (sekrup pengunci, knurled head Ø ≈ 6) on top.
- **Depth rod** (batang pengukur kedalaman): ≈ 1,5 × 4 cross-section, slides in a groove on the back of the beam, fixed to the slider, protrudes from the beam's right end by exactly the jaw opening.
- Small generic marking on the slider: `0–150 mm  0,05 mm` (matching the variant), `HARDENED`. No brand.

### 9.3 Interactions
- Drag the slider along the beam axis (1:1 world mm).
- Thumb roller: wheel = 0,01 mm per notch, Shift+wheel = 0,1 mm; drag on the roller = fine movement.
- Keyboard (slider selected): ←/→ 0,01 mm, Shift 0,1 mm, Ctrl 1 mm. Touch: `−`/`+` buttons with press-and-hold repeat.
- Locking screw: click toggles lock (screw rotates ≈ 90°, click sound). While locked, attempts to move show a toast "Sekrup pengunci masih terkunci".
- **Contact constraints** (analytic): outside jaws cannot close below the object's outside dimension; inside jaws cannot open beyond the inner dimension; the depth rod cannot extend past the hole depth. Contact = tick sound + stop + `jaw:contact` event.
- Without an object, the jaws close to gap 0, where the vernier shows the zero error.
- Object panel ("Pilih benda"): choosing an object places it automatically at the correct measuring location (outside: near the jaw root to minimize Abbe error; inside: around the inside jaws; depth: under the beam end).
- Camera presets: `Tampak depan`, `Lihat dekat skala` (perpendicular to the vernier window), `Rahang`, `Kedalaman`. Loupe default target = vernier window.

### 9.4 Zero error
- Offset `e` between the actual jaw gap `g` and the vernier zero: reading position `x = g + e`.
- `e` random in `[−0,10; +0,10] mm` in steps of the variant LC (config `zeroError.enabled`, `zeroError.max`).
- Correct result = reading − e. Positive e: vernier zero to the right of main zero when closed; negative: to the left, read as `e = −(n − i) × LC`.
- The procedure log records whether the trainee closed the jaws to check zero before measuring (`zeroChecked`). In exams with zero error enabled, not checking is reported in the procedure criterion.

### 9.5 Scenario objects (procedural)
| id | Object | Measurement | Value range |
|---|---|---|---|
| `blok` | Steel block (gauge-block-like) | outside | 5–140 mm |
| `poros` | Round shaft (cylinder) | outside diameter | 5–60 mm |
| `pipa` | Pipe section | OD (outside jaws), ID (inside jaws) | OD from ASME B36.10 nominal sizes: ½" 21,3; ¾" 26,7; 1" 33,4; 1½" 48,3; 2" 60,3; 3" 88,9; 4" 114,3 mm with ±0,3 mm manufacturing deviation; ID from wall thickness |
| `cincin` | Ring/bushing | inside diameter | 10–80 mm |
| `blok-lubang` | Stepped block with blind hole | depth | 2–100 mm |
| `baut` | Hex bolt/nut | across flats, thread OD | e.g., M10 (s = 16), M12 (s = 18), M16 (s = 24) with small deviations |

True values are multiples of the current LC (exactly one vernier line aligns) unless config `continuousValues: true` (advanced: any value; the expected reading is the nearest line, tolerance ±1 LC).

### 9.6 Learn script (outline; final text in `i18n/id.ts`)
1. Kenali bagian-bagian (highlight each part with a label).
2. Menentukan NST: `NST = d / n` (example for the selected variant; explain `k = 2` spacing for the 0,05 model).
3. Periksa titik nol: rapatkan rahang → baca kesalahan nol (positive and negative examples).
4. Buka rahang, letakkan benda, rapatkan dengan roda penggerak sampai menyentuh, kunci.
5. Baca skala utama: garis tepat di sebelah kiri garis nol nonius.
6. Cari garis nonius yang paling segaris (gunakan loupe, lihat tegak lurus).
7. Hitung: `hasil = skala utama + (i × NST) − e`.
8. Tulis hasil dengan angka penting dan satuan yang benar; opsional `(x₀ ± Δx)`.
9. Ukur diameter dalam dan kedalaman.
10. Three guided questions.

### 9.7 Question types
- Read the reading (given a set position).
- Measure an object (outside / inside / depth).
- Detect and correct zero error.
- Write the result with uncertainty.
- Repeated measurement (5× the same shaft with random scatter ±1 LC) → mean and Δx (links to §16).

### 9.8 Diagnosis rules
| id | Condition | Message (gist, Bahasa Indonesia) |
|---|---|---|
| `js-main-next-line` | answer − expected = +1 mm | Skala utama dibaca 1 mm terlalu besar; ambil garis tepat di kiri nol nonius. |
| `js-main-prev-line` | answer − expected = −1 mm | Skala utama dibaca 1 mm terlalu kecil. |
| `js-vernier-not-multiplied` | answer = main + i × 0,1 (or + i × 0,01) while LC ≠ that | Nomor garis nonius harus dikalikan NST (… mm). |
| `js-vernier-off-by-one` | \|answer − expected\| = 1 LC | Garis yang paling segaris adalah garis ke-i, bukan ke-(i±1). |
| `js-cm-mm` | answer = expected / 10 or × 10 | Angka skala utama dalam cm; garis kecil = 1 mm. |
| `js-zero-not-corrected` | answer = uncorrected reading | Belum dikoreksi kesalahan titik nol (e = …). |
| `js-zero-wrong-sign` | answer = reading + e | Tanda koreksi terbalik: hasil = bacaan − e. |
| `js-sigfig-too-few` | value equal, fewer decimals | Nilai benar, tetapi tulis sampai … desimal (contoh 23,40 mm). |
| `js-sigfig-too-many` | more decimals than LC allows | Terlalu banyak angka di belakang koma untuk NST … mm. |
| `js-inch-scale` | matches the inch-scale reading | Anda membaca skala inci. |
| `unit-missing` / `unit-wrong` | shared rules | — |

### 9.9 Acceptance criteria
- All variants render lines at exact positions; for 1000 random positions, the visually aligned line (computed from rendered instance positions) equals `alignedIndex()` (unit test on the position functions).
- Contact constraints hold for all objects; the lock works; zero error is visible and detectable.
- All three modes work; every diagnosis rule fires for its crafted wrong answer.

---

## 10. Tool 2 — Mikrometer sekrup (micrometer screw gauge)

### 10.1 Variants
| id | Range | LC | Notes |
|---|---|---|---|
| `mk-001` (default) | 0–25 mm | 0,01 mm | standard |
| `mk-0001v` | 0–25 mm | 0,001 mm | vernier on sleeve (advanced) |
| `mk-25-50` | 25–50 mm | 0,01 mm | zero check with a 25,000 mm setting standard rod (advanced) |

### 10.2 3D model (approximate, mm)
- **C-frame** ≈ 75 × 50, thickness ≈ 8, `paintEnamel` (dark gray-blue) with heat-insulating side plates (slightly different shade).
- **Anvil** (landasan/poros tetap) Ø 6,35 with a polished carbide face.
- **Spindle** (poros geser) Ø 6,35, polished; advances exactly with the reading.
- **Lock** (pengunci): lever or ring on the frame near the spindle.
- **Sleeve** (selubung/laras, skala utama) Ø ≈ 12: datum line (garis horizontal) along its length; above it mm lines 0–25 (labels at 0, 5, 10, 15, 20, 25); below it half-mm lines (0,5; 1,5; … 24,5).
- **Thimble** (selubung luar, skala putar/nonius) Ø ≈ 17, length ≈ 30, beveled edge carrying 50 lines (every 5th longer, labeled 0, 5, … 45); knurled grip area.
- **Ratchet stop** Ø ≈ 10 at the end.
- Generic marking on the frame: `0–25 mm  0,01 mm`.

### 10.3 Mechanics & interactions
- Thimble: wheel = 1 division (0,01 mm) per notch, Shift+wheel = 10 divisions; drag across the thimble rotates it; drag along the axis ("putar cepat") = 1 mm per ~20 px. Touch `−`/`+` buttons.
- Ratchet: wheel/drag on the ratchet turns the thimble; at contact, the ratchet slips with click sounds and the gap stays at contact (correct measuring force). The Learn script teaches "putar ratchet sampai berbunyi 2–3 klik".
- Overtightening: if the trainee tightens past contact with the thimble (not the ratchet), the reading becomes smaller than true by `δ = min(extraRotation × factor, overtightenMaxMm)` (default max 0,02 mm, exaggerated for teaching, configurable) and a warning appears ("Terlalu kencang! Gunakan ratchet untuk sentuhan akhir"). The procedure log records `usedRatchet`.
- Lock toggles rotation.
- Zero check: closing the spindle onto the anvil (no object) using the ratchet shows the zero error; for `mk-25-50`, insert the 25,000 mm standard rod.
- Optional Learn step: clean the measuring faces (wipe animation).
- Camera presets: `Tampak depan`, `Lihat dekat skala` (perpendicular to sleeve/thimble), `Landasan`.

### 10.4 Zero error
- `e` random in `[−0,05; +0,05] mm` in 0,01 steps (config). Correct result = reading − e.
- Positive: thimble zero below the datum line when closed (e.g., aligned line 3 → e = +0,03). Negative: thimble zero above the datum (aligned line 47 → e = −0,03).

### 10.5 Scenario objects
| id | Object | Range |
|---|---|---|
| `kawat` | Copper conductor (single wire) | 0,5–4 mm; include conductor sizes 1,5 / 2,5 / 4 / 6 mm² (Ø ≈ 1,38 / 1,78 / 2,26 / 2,76 mm) |
| `plat` | Sheet/shim thickness | 0,5–6 mm |
| `pin` | Pin/shaft | 3–24 mm |
| `bola` | Bearing ball | e.g., 6,350 / 7,938 / 9,525 mm |

Values quantized to the variant LC. Extra question: compute cross-sectional area `A = π d² / 4` from a measured wire diameter with correct significant figures (π exact), and compare with the nominal mm² size.

### 10.6 Learn script (outline)
1. Bagian-bagian mikrometer.
2. NST = pitch / jumlah skala putar = 0,5 / 50 = 0,01 mm.
3. Bersihkan permukaan ukur; periksa titik nol dengan ratchet.
4. Buka, letakkan benda, putar thimble sampai hampir menyentuh, selesaikan dengan ratchet (2–3 klik), kunci.
5. Baca skala utama (mm penuh + cek garis 0,5 mm di bawah garis datum).
6. Baca skala putar (garis yang segaris dengan garis datum).
7. Hitung: `hasil = skala utama + (skala putar × 0,01) − e`; tulis dua desimal.
8. Vernier variant: estimate the third decimal from the sleeve vernier.
9. Three guided questions.

### 10.7 Diagnosis rules
| id | Condition | Message gist |
|---|---|---|
| `mk-missed-half` | answer = expected − 0,50 | Garis 0,5 mm di bawah datum sudah terlihat, tambahkan 0,50 mm. |
| `mk-extra-half` | answer = expected + 0,50 | Garis 0,5 mm belum terlihat. |
| `mk-thimble-off-by-one` | ±0,01 | Garis skala putar yang segaris adalah …. |
| `mk-thimble-scale` | answer uses thimble × 0,1 or × 0,001 | Setiap garis skala putar = 0,01 mm. |
| `mk-zero-not-corrected`, `mk-zero-wrong-sign` | as caliper | — |
| `mk-overtightened` | procedure: contact without ratchet | Hasil terlalu kecil karena terlalu kencang. |
| `mk-sigfig` | missing trailing zero (5,7 vs 5,70) | Tulis sampai dua desimal sesuai NST 0,01 mm. |
| `mk-estimation-missing` | vernier variant, only two decimals | Mikrometer ini teliti sampai 0,001 mm. |

### 10.8 Acceptance criteria
- Thimble rotation and spindle travel are exactly consistent (unit test: for 1000 random x, aligned thimble line = engine value; numbering direction matches §7.2).
- Half-mm visibility is correct at boundaries (x = 5,49 / 5,50 / 5,51).
- Ratchet/overtightening behavior works and is logged.

---

## 11. Tool 3 — Busur derajat & bevel protractor

### 11.1 Variants
| id | Instrument | Resolution |
|---|---|---|
| `bs-dasar` (default) | Semicircular protractor, radius ≈ 60 mm, dual scale (outer 0→180 one direction, inner 0→180 the other), lines every 1°, longer at 5° and 10°, labels every 10°, baseline and center mark | 1° (option: estimate 0,5°) |
| `bs-bevel` | Universal bevel protractor | 5′ |

### 11.2 Semicircular protractor
- Model: transparent acrylic (`acrylicClear`), printed black scale lines (instanced), center crosshair.
- Workpiece: a worksheet on the bench with two rays from a vertex (rays ≥ 90 mm so they cross the scale), random angle 10°–170° (integer, or 0,5° steps in estimation mode), random orientation; or a cut steel plate with an angled edge.
- Interactions: drag to move on the bench plane; rotate with a rotation handle ring, right-drag, or two-finger rotate; keyboard Q/E rotate, arrows move. Snap assist: center within 2 mm of the vertex and baseline within 2° of a ray → snap exactly.
- Teaching: choose the scale (inner or outer) that starts at 0 on the ray aligned with the baseline.
- Diagnosis: `bs-wrong-scale` (answer = 180° − expected), `bs-off-by-one` (±1°), `bs-not-aligned` (procedure: baseline not aligned at submit).

### 11.3 Universal bevel protractor
- Model: stock/body (≈ 150 × 20 × 8 working edge), dial disc Ø ≈ 70 with a main scale in degrees `0–90–0–90` (four quadrants, labels every 10°), vernier plate on the turret with 12 divisions on each side of zero (labels 0, 15, 30, 45, 60 at divisions 0, 3, 6, 9, 12), blade 150 × 13 × 2 sliding through the turret with a blade clamp, turret lock nut, optional acute-angle attachment, optional magnifier over the vernier.
- Engine: generic vernier with `d = 1° (60′)`, `n = 12`, `k = 2`, `LC = 5′` (1 vernier division = 23°/12 = 1°55′).
- Workpiece: a steel plate with a machined angled face; workpiece angle `α` in [10°, 170°] in 5′ steps.
- Setup: stock on the reference face, blade flush with the angled face (snap when within ±2°). The dial shows the acute value `β = α` (α ≤ 90°) or `β = 180° − α` (α > 90°); the trainee must decide from the setup whether the workpiece angle is acute or obtuse and report `α`.
- Reading: main scale = the degree line passed by the vernier zero (in the direction of increasing numbers); vernier = read **in the same direction** from zero, find the coinciding line, minutes = i × 5′.
- Answer input: two fields (derajat, menit) by default; text parsing also accepted.
- Diagnosis: `bv-vernier-wrong-side` (minutes from the opposite side), `bv-supplement-missing` (answer = β when α = 180° − β), `bv-supplement-arith` (wrong 180° − β arithmetic with minutes, e.g., 180° − 52°45′ ≠ 128°15′), `bv-decimal-degree` (37,25° written for 37°25′; explain 25′ = 0,42°), `bv-off-by-one` (±5′).
- Uncertainty: ½ NST = 2,5′ (bevel), 0,5° (basic).

---

## 12. Tool 4 — Multimeter digital

### 12.1 Device "SIMU-DMM 6000" (generic)
- 6000-count True-RMS handheld DMM, body ≈ 180 × 88 × 48 mm, `plasticBlack` body with `rubberHolster` (safety orange by default; theme option dark gray), tilt stand.
- Label: `CAT III 600 V / CAT II 1000 V` (generic), input symbols, fuse ratings near jacks.
- LCD (7-segment, §6.5): 4 digits (max 5999), decimal points, minus, `OL`, annunciators `AUTO`, `HOLD`, `AC`, `DC`, `TRMS`, `m`, `k`, `M`, `µ`, `V`, `A`, `Ω`, continuity icon, diode icon, battery icon, `LEAd` (lead alert), optional 61-segment bargraph.
- Rotary switch (8 positions, clockwise): `OFF`, `V~`, `V⎓`, `mV⎓`, `Ω / •))) / →|` (SELECT cycles), `µA` (SELECT AC/DC), `mA` (SELECT AC/DC), `A` (SELECT AC/DC). Detents with sound.
- Buttons: `SELECT`, `RANGE` (press = manual range and step; hold 2 s = back to AUTO), `HOLD`, backlight.
- Jacks (4 mm shrouded): `A` (10 A max, fused 11 A/1000 V), `mA µA` (400 mA max, fused 440 mA/1000 V), `COM`, `VΩ→|`.
- Test leads: red/black, ≈ 1 m, `TubeGeometry` along a CatmullRom curve updated while dragging (`scene/leads.ts`); probes with finger guards; 4 mm shrouded plugs; optional alligator clips.

### 12.2 Ranges & specifications (configurable in `tools/multimeter.json`)
| Function | Ranges | Accuracy |
|---|---|---|
| V⎓ | 6,000 / 60,00 / 600,0 / 1000 V | ±(0,5% + 2) |
| mV⎓ | 600,0 mV | ±(0,5% + 2) |
| V~ (TRMS, 45–500 Hz) | 6,000 / 60,00 / 600,0 / 1000 V | ±(1,0% + 3) |
| Ω | 600,0 Ω / 6,000 kΩ / 60,00 kΩ / 600,0 kΩ / 6,000 MΩ / 60,00 MΩ | ±(0,9% + 2); 60 MΩ ±(1,5% + 3) |
| Continuity | beep below 30 Ω (configurable) | — |
| Diode | test current ≈ 1 mA, open voltage ≈ 3 V, display to 3,000 V, `OL` above | ±(1,5% + 3) |
| µA | 600,0 / 6000 µA | ±(1,0% + 3) |
| mA | 60,00 / 400,0 mA | ±(1,0% + 3) |
| A | 6,000 / 10,00 A | ±(1,5% + 3) |

- V input impedance 10 MΩ (used by the loading-effect scenario).
- Display formats per range: `x.xxx`, `xx.xx`, `xxx.x`, `xxxx` (leading zeros blank), `OL` on overload.
- Residual readings: TRMS AC on a shorted/dead input shows a few counts; DC on an AC source shows ≈ 0 ± a few counts.
- Lead alert (config on/off): lead in `A` or `mA µA` jack while the selector is not on a current function → beep + `LEAd`.

### 12.3 Electrical model (`core/circuit`)
- Small modified-nodal-analysis solver (≤ 30 nodes) for DC, and for AC RMS magnitudes in resistive circuits (no phase needed here; true-RMS display combines DC and AC components where relevant).
- Elements: voltage source (with internal resistance), current-limited PSU, resistor, switch (open/closed), fuse (rating, I²t-like blow model: blows instantly above 10× rating, after a short time above 1,35× rating), diode/LED (piecewise-linear, iterate), lamp (resistor, optional cold/hot), 2-wire 4–20 mA transmitter (current source controlled by PV with compliance voltage), and **the meter itself** as an element depending on function and jacks:
  - V functions: 10 MΩ between `VΩ` and `COM`;
  - mA/µA: shunt ≈ 1 Ω through the 440 mA fuse between `mA µA` and `COM`;
  - A: shunt ≈ 0,01 Ω through the 11 A fuse between `A` and `COM`;
  - Ω/continuity/diode: test source (≈ 3 V open, current-limited) between `VΩ` and `COM`.
- Consequences emerge from the solution: a current jack across a voltage source → large current → fuse blows (`fuse:blown`), plus a safety violation when the source is mains.
- Ohms on a live circuit: the result is invalid/erratic; flag `ohm-on-live`.

### 12.4 Scenarios
1. **Baterai**: AA (1,20–1,62 V), 9 V (7,5–9,6 V), aki 12 V (11,8–12,9 V). Questions: measure DC voltage, judge condition (table in config, approximate), reverse polarity reading shows a minus sign (explain).
2. **Stopkontak** (Schuko/Type F socket on a wall panel): L–N and L–PE 210–235 V AC 50 Hz (nominal 230 V, commonly called "220 V"), N–PE 0–3 V. Indonesian sockets are non-polarized: identify which contact is live by measuring to PE. Strong safety framing (CAT rating, finger guards, one hand when possible).
3. **Papan resistor**: 6 resistors with 4-band and 5-band color codes from E12/E24 (Appendix B), actual value random within tolerance. Questions: read the color code (nominal + tolerance), measure, judge within tolerance. In-circuit variant: a parallel path makes the reading low → teach "lepas satu kaki resistor" (lift one leg).
4. **Rangkaian DC 24 V**: PSU 23,5–24,5 V, MCB/fuse, switch, lamp 24 V 5 W (≈ 0,21 A) or resistor loads, terminal blocks with a removable link for current measurement. Questions: voltage across the load; voltage across a closed switch (≈ 0 V) vs an open switch (≈ 24 V); find a blown fuse (full voltage across it); measure current in series (open the link, insert the meter, correct jack and function).
5. **Loop 4–20 mA**: 24 V DC loop supply, 2-wire pressure transmitter `PT-101` (0–10 bar), 250 Ω resistor. Questions: loop current in series (mA), voltage across 250 Ω (1–5 V), compute PV = (I − 4) / 16 × span with correct significant figures.
6. **Kontinuitas**: a 3-core cable reel (one open core, one core-to-core short), fuses (good/blown), switch contacts NO/NC. Power is off; the procedure requires verifying no voltage first.
7. **Dioda/LED**: forward/reverse tests (Si ≈ 0,55–0,70 V, red LED ≈ 1,7–2,0 V; `OL` reverse).
8. **Efek pembebanan** (advanced): divider 2 × 10 MΩ from 10 V → the meter reads ≈ 3,33 V instead of 5 V; explain input impedance.

### 12.5 Display-based answers
- The expected answer is what the LCD shows (not the hidden true value). Because the last digit may flicker, accept any value displayed during the last 3 s before submission, or the HOLD value.
- Uncertainty exercise from the spec, e.g., 5,012 V on the 6 V range with ±(0,5% + 2): U = 0,02506 + 0,002 = 0,02706 V → 0,03 V → `(5,01 ± 0,03) V`.

### 12.6 Learn script (outline)
1. Bagian multimeter, kategori CAT, inspeksi kabel probe sebelum dipakai.
2. Fungsi selektor dan pasangan jack (V/Ω/diode → VΩ; mA/µA → mA µA; A → A).
3. Mengukur tegangan DC baterai.
4. Mengukur tegangan AC stopkontak (safety first).
5. Mengukur resistansi (rangkaian harus mati), kontinuitas, dioda.
6. Mengukur arus: rangkaian diputus, meter dipasang seri; peran sekring.
7. Resolusi vs range: the same source measured on manual ranges 6 V / 60 V / 600 V (5.012 / 5.01 / 5.0) → angka penting.
8. Akurasi vs resolusi; menghitung ketidakpastian dari spesifikasi.
9. Three guided questions.

### 12.7 Diagnosis & safety rules
| id | Condition | Type |
|---|---|---|
| `dm-wrong-acdc` | V⎓ on an AC source or V~ on DC | diagnosis |
| `dm-wrong-jack` | leads in the wrong jacks for the function | diagnosis |
| `dm-current-parallel` | current jack across a source | safety violation (mains) / fuse blown |
| `dm-ohm-live` | Ω/continuity on an energized circuit | safety violation |
| `dm-ol-manual` | manual range too low → `OL` reported as a number | diagnosis |
| `dm-decimal-shift` | answer × 10ⁿ of expected | diagnosis (decimal point / range) |
| `dm-prefix` | Ω vs kΩ vs MΩ, mV vs V, mA vs A confusion | diagnosis |
| `dm-in-circuit-R` | resistance measured with a parallel path | diagnosis |
| `dm-leads-left-in-A` | voltage attempt with a lead in the A jack | safety warning |
| `dm-polarity` | magnitude correct, sign ignored where sign matters | diagnosis |
| `dm-sigfig` | fewer/more digits than displayed | diagnosis |

Fuse replacement mini-task after a blown fuse: open the battery/fuse door (simplified), choose the correct fuse (440 mA/1000 V or 11 A/1000 V fast-acting HRC) among wrong options (glass fuse 250 V, wrong rating) with explanations.

---

## 13. Tool 5 — Tang ampere (clamp meter)

### 13.1 Device "SIMU-CLAMP 600" (generic)
- Body ≈ 210 × 75 × 38 mm, jaw opening 30 mm (conductor Ø ≤ 30 mm), trigger lever, tactile safety barrier (hand guard) below the jaws.
- Selector: `OFF`, `A~` (60,00 / 600,0 A), `A⎓` (60,00 / 600,0 A, Hall effect), `V~`, `V⎓` (600 V), `Ω / •)))`.
- Buttons: `HOLD`, `INRUSH`, `ZERO` (DC A zero), `MIN/MAX` (optional).
- Jacks `COM`, `VΩ` for leads (optional use).
- Accuracy: A~ ±(2,0% + 5); A⎓ ±(2,0% + 5) after zeroing; without zeroing, DC residual offset 0,2–1,5 A (random, config).
- INRUSH: captures the highest 100 ms RMS value after the current rises above a threshold (e.g., > 1 A from near zero).

### 13.2 Mechanics & physics
- Trigger opens the movable jaw (animated pivot); release closes it.
- Drag-and-snap the clamp to cable segments marked as clampable; while the jaw is open, the set of enclosed conductors is determined geometrically.
- Reading = magnitude of the **phasor sum** of the enclosed conductor currents (core computes complex sums): single phase L only → I; L + N together → ≈ 0 (residual = leakage, a few mA); whole 3-core/4-core cable → ≈ 0; three phases of a balanced load → ≈ 0.
- Jaw not fully closed (conductor resting at the jaw tips/gap when released) → reading 20–60% lower and unstable, warning icon; feedback explains.
- Conductor off-center → ±1% error (optional).

### 13.3 Scenarios
1. **MCC motor feeder**: panel door open, individual cores after the cable gland in IEC/PUIL 2011 colors (L1 brown, L2 black, L3 gray, PE green-yellow; option for the old PUIL 2000 colors red/yellow/black — Appendix B.3). Motor nameplate (static texture), e.g., `5,5 kW, 230/400 V Δ/Y, 18,9/10,9 A, 50 Hz, 1450 rpm, cos φ 0,83, IP55, Ins. Cl. F`. Load 60–100% (≈ 7–11 A per phase) with 0–15% imbalance. Questions: measure I_L1, I_L2, I_L3; average; % load vs nameplate FLA; current imbalance `= max |Iₖ − Ī| / Ī × 100%` and judgment vs limit (`standards.json`, default 10%, guideline).
2. **Inrush**: arm INRUSH, then press the motor START button on the panel (DOL start); inrush ≈ 5–8 × FLA. Pressing START before arming → missed capture (diagnosis).
3. **Single-phase heater**: 2000 W at 230 V → ≈ 8,7 A; compare measured vs calculated `I = P / V` with significant figures.
4. **Whole cable vs single core**: NYM 3 × 2,5 mm² feeding a load; clamp the whole cable (≈ 0) vs one core.
5. **DC** (optional): battery charger output 5–40 A DC; must press ZERO with the jaws closed and empty before clamping.

### 13.4 Learn script & diagnosis
- Learn: APD and CAT rating, hand behind the barrier, choose A~/A⎓, open jaws, clamp **one** conductor, center it, close fully, read/hold, inrush procedure, DC zero.
- Diagnosis: `cl-multicore` (≈ 0 A because currents cancel), `cl-jaw-open`, `cl-wrong-function` (AC vs DC), `cl-no-zero` (DC offset), `cl-inrush-not-armed`, `cl-range`, `cl-imbalance-calc` (wrong formula), `cl-sigfig`.

---

## 14. Tool 6 — Pressure gauge (Bourdon) & calibration

### 14.1 Device
- Bourdon-tube gauge, nominal size NS 100 (Ø 100 mm dial), accuracy class 1.0 (EN 837-1), stainless case with bayonet ring, glass window (`glass`), bottom connection ½" NPT with a hex socket, optional liquid filling (glycerine: slightly tinted, with a small bubble), white dial with black markings, unit text, class mark `Cl. 1.0`, red adjustable max pointer (optional), zero stop pin.
- Needle black aluminum, tip height above the dial ≈ 3,5 mm (parallax).

### 14.2 Variants (`tools/pressure-gauge.json`)
| id | Range | Labels every | Minor division |
|---|---|---|---|
| `pg-6` | 0–6 bar | 1 bar | 0,1 bar |
| `pg-10` (default) | 0–10 bar | 1 bar | 0,2 bar |
| `pg-16` | 0–16 bar | 2 bar | 0,2 bar |
| `pg-25` | 0–25 bar | 5 bar | 0,5 bar |
| `pg-100psi` | 0–100 psi | 10 psi | 2 psi |
| `pg-10kg` | 0–10 kg/cm² | 1 kg/cm² | 0,2 kg/cm² |
| dual scale | bar (outer, black) + psi (inner, red) | — | optional |

Sweep 270°. Reading resolution default: ½ minor division (config `readingStep: 'minor' | 'half-minor'`).

### 14.3 Gauge behavior model
- Needle angle = f(P) with configurable nonlinearity, plus **friction/stiction** (needle moves only when the change exceeds a friction band; the "Ketuk" (tap) action releases it), plus hysteresis.
- Pulsation: P(t) = mean + amplitude · sin(2πft) (f = 2–5 Hz) plus noise; a **snubber** or liquid filling reduces the amplitude (configurable factor). The correct reading of a pulsating gauge is the mean.
- Overpressure: P > 1,3 × FS → needle hits the stop; the gauge is damaged (permanent zero shift) and a safety/procedure message appears.
- Mirror band (advanced): a reflective arc strip. Implementation: in the band region, the dial has an annular cut-out; a mirrored copy of the needle is placed at −h below the dial plane with a dark glossy backing. This reproduces true mirror parallax cheaply. Reading is correct when the needle covers its reflection.

### 14.4 Process set
- A pipe line (painted carbon steel) with a pump/tank, a manual control valve (drag-rotate handle) that changes pressure smoothly, a gauge isolation valve (needle valve) below the gauge, a vent/bleed screw, and an optional snubber. Pipe tag `PI-101`.
- Questions: read the gauge; read a pulsating gauge (mean); detect parallax (the trainee's answer is compared with the apparent reading at the camera angle at submission; if the answer matches the apparent value instead of the true value → `pg-parallax` diagnosis with the viewing angle); unit conversion with significant figures (1 bar = 100 kPa = 14,5038 psi; 1 kg/cm² = 0,980665 bar).

### 14.5 Range selection exercise
- Given NOP (normal operating pressure), maximum pressure, and whether the pressure is pulsating, choose a gauge from a catalog (0–6, 0–10, 0–16, 0–25 bar).
- Rules (in `standards.json`, source EN 837-2 guideline): steady pressure max ≤ 75% FS; pulsating max ≤ 2/3 FS; NOP preferably ≥ 25% FS for readability (config). Explain the choice.

### 14.6 Calibration bench (comparison method)
Equipment: hand pump (pneumatic or hydraulic) with a fine-adjust volume knob and release valve, a test manifold with a UUT port and a reference port, and a **reference digital pressure calibrator** (0–20 bar, resolution 0,001 bar, accuracy ±0,05% FS, with its own certificate number and due date). A dead-weight tester is an optional later extension.

Graded procedure:
1. Identify the UUT (tag, serial, range, unit, class, NS) — fill in the form.
2. Visual inspection (glass, needle, zero stop, connection).
3. Record ambient temperature and humidity.
4. Mount the UUT vertically (as used) on the manifold.
5. As-found zero at vent.
6. Exercise (preload) the gauge to full scale 2–3 times.
7. Upscale points 0, 25, 50, 75, 100% FS: **approach each point from below**; tap the gauge before reading; if the target is overshot, vent below and re-approach (overshoot without re-approach → procedure deduction).
8. Downscale points 100, 75, 50, 25, 0% FS: approach from above; tap before reading.
9. Compute: error `eᵢ = UUT − REF`; `%FS = eᵢ / span × 100`; hysteresis `hᵢ = |UUT_down − UUT_up|`; maximum permissible error = class% × span (class 1.0 on 0–10 bar → ±0,1 bar); hysteresis limit (config, default = class tolerance).
10. Decision: PASS as-found / ADJUST / FAIL (replace).
11. Adjustment: `Atur zero` (moves all readings) and `Atur span` (scales deviation from zero); adjusting span slightly shifts zero (realistic interaction, requires iteration; config). Nonlinearity cannot be adjusted → if it exceeds tolerance, the gauge must be replaced.
12. As-left run, final decision, calibration label.
13. Test accuracy ratio check: reference accuracy vs UUT tolerance (e.g., 0,01 bar vs 0,1 bar = 10:1 ≥ 4:1).

As-found fault generator: zero offset ±(0–3)% FS, span error ±(0–3)%, quadratic nonlinearity (0–1,5% at mid-scale), friction/hysteresis (0–1%), noise.

Calibration sheet (printable, generated in the UI): institution (config), report number, date, technician, UUT data, reference data (ID, certificate no., due date), environment, procedure reference, data table (nominal %, REF, UUT up, UUT down, error up/down, %FS, hysteresis), as-found and as-left, maximum error vs tolerance, result, next due date (default +12 months), notes, and an error-vs-pressure chart drawn on a 2D canvas.

### 14.7 Diagnosis rules
`pg-parallax`, `pg-minor-division` (wrong minor division value), `pg-label-step` (counted labels incorrectly), `pg-pulsation-peak` (reported peak instead of mean), `pg-unit-conversion`, `pg-range-choice` (selection rule violated), `pg-cal-approach` (overshoot not re-approached), `pg-cal-no-tap`, `pg-cal-error-sign` (error = REF − UUT), `pg-cal-%FS` (divided by reading instead of span), `pg-sigfig`.

---

## 15. Tool 7 — Insulation resistance tester ("megger")

### 15.1 Device "SIMU-IR 5000" (generic)
- Rugged case with lid, large digital display plus an arc bargraph, showing resistance (kΩ/MΩ/GΩ/TΩ, 3 significant digits), actual test voltage, elapsed timer, leakage current, capacitance after the test, PI/DAR results, `LIVE` warning, and discharge voltage after the test.
- Terminals: `LINE` (shrouded HV), `GUARD`, `EARTH`. Leads: red (LINE, insulated crocodile clip), black (EARTH), blue (GUARD).
- Selector: `OFF`, `V` (voltmeter AC/DC up to 600 V for live detection), `250 V`, `500 V`, `1000 V`, `2500 V`, `5000 V`.
- Buttons: `TEST` (press to start; press again to stop), `MODE` (Spot 1 min / DAR / PI / Timed).
- Range 10 kΩ – 1 TΩ, short-circuit current ≈ 2 mA (≤ 1 kV) / ≈ 3 mA (2,5–5 kV), accuracy ±5% ±3 digits (training values, config).
- Live-circuit protection: if external voltage > 30 V is present, display `LIVE` and inhibit the test (the trainee still fails the procedure for reaching this point without isolation).
- Automatic discharge after the test with the decaying voltage shown.

### 15.2 Insulation physics model (`core/insulation`)
Total current while testing:
- `i_leak = V / R_leak`
- `i_surf = V / R_surf` (surface leakage across dirty/humid terminations; flows to GUARD instead of the measurement when GUARD is connected correctly)
- `i_abs(t) = K_abs · V · t^(−n)` (dielectric absorption, n ≈ 0,3–0,8)
- `i_cap(t)`: the terminal voltage ramps up limited by the short-circuit current charging capacitance C, then decays quickly
- Displayed `R(t) = V_term(t) / i_measured(t)`.

Scenario presets (tune parameters to hit targets):
| State | IR 1 min (at 40 °C) | PI | Curve |
|---|---|---|---|
| Baik/kering | 2–20 GΩ | 2,5–5 | rising steadily |
| Basah/kotor | 5–50 MΩ | 1,0–1,4 | flat |
| Rusak | 0,1–2 MΩ | ≈ 1,0 | flat, possibly unstable |
| Permukaan terminal kotor | low without GUARD, high with GUARD | — | guard demonstration |

- Temperature: `R_T = R_40 × 2^((40 − T)/10)` (IR halves per 10 °C rise). Correction to 40 °C: `R_40 = R_T × K_T`, `K_T = 0,5^((40 − T)/10)` (IEEE 43 approximation).
- After the test, stored charge decays through the tester's discharge circuit; disconnecting leads or touching while the voltage > 50 V = safety violation.
- Accelerated time for long tests: ×1, ×10, ×30, ×60 (the PI 10-minute test can run in 10–60 s real time); the simulated clock is always shown.

### 15.3 Test objects & connections
1. **Motor 3-fasa 400 V, 5,5 kW** (random-wound, class F): terminal box with U1 V1 W1 / W2 U2 V2 and removable star/delta links, PE terminal; supply cable from an MCC breaker (variant: fed from a VFD). Tests: winding-to-earth (phases linked) and phase-to-phase (links removed). Test voltage 500 V DC.
2. **Motor MV 6,6 kV** (form-wound, class F): test 2500–5000 V DC; MV breaker rack-out and earthing.
3. **Kabel NYY 4 × 16 mm², 0,6/1 kV, 50 m**: each core vs the other cores + earth; installation test per IEC 60364-6 (circuits up to 500 V → 500 V DC test, ≥ 1,0 MΩ); dirty termination → use GUARD.

### 15.4 Standards (in `standards.json`, with sources; instructors should verify against current editions)
- IEEE 43-2013 test voltage by winding rated voltage: < 1000 V → 500 V; 1000–2500 V → 500–1000 V; 2501–5000 V → 1000–2500 V; 5001–12000 V → 2500–5000 V; > 12000 V → 5000–10000 V.
- IEEE 43-2013 minimum IR1min at 40 °C: kV + 1 MΩ (most windings made before about 1970, all field windings, others not listed); 100 MΩ (most DC armature and AC windings built after about 1970, form-wound coils); 5 MΩ (most machines with random-wound stator coils and form-wound coils rated below 1 kV).
- IEEE 43-2013 minimum PI: thermal class A → 1,5; classes B, F, H → 2,0. If IR1min > 5000 MΩ, PI may not be meaningful.
- DAR (60 s / 30 s) interpretation guideline (manufacturer guidance, not IEEE 43): < 1,25 kurang; 1,25–1,6 baik; > 1,6 sangat baik.
- IEC 60364-6 (PUIL 2011 adopts IEC 60364) installation insulation: SELV/PELV → 250 V DC, ≥ 0,5 MΩ; up to and including 500 V → 500 V DC, ≥ 1,0 MΩ; above 500 V → 1000 V DC, ≥ 1,0 MΩ.
- Post-test grounding guideline: ground the winding for at least 4 × the test duration before retesting or handling (large windings, after PI).

### 15.5 Graded safety procedure (interactive in 3D + checklist panel)
Ordered steps (some groups may be in any order, defined in config):
1. **APD**: helm, kacamata safety, sarung tangan isolasi (sesuai kelas tegangan), sepatu safety (select items on a PPE rack).
2. **Izin kerja** (work permit) confirmed.
3. **Isolasi**: switch off the MCC breaker (MV: rack out).
4. **LOTO**: personal padlock + danger tag on the breaker handle (drag-and-snap).
5. **Prove–Test–Prove** with the DMM (reusing module 4 in V mode): test on a known live source/proving unit → test U–V, V–W, W–U, U–PE, V–PE, W–PE (all ≈ 0 V) → test the known source again.
6. **Discharge/earth** the conductors (MV: earthing stick).
7. **Disconnect** the motor from the supply cable; for the VFD variant, the VFD must be disconnected (testing through a VFD = critical failure). Remove links for phase-to-phase tests.
8. Record winding/ambient temperature and humidity (thermometer/hygrometer props).
9. Select the test voltage according to the rated voltage (too high = critical failure; too low = deduction).
10. Connect **EARTH first** (frame/PE), then LINE, then GUARD if used.
11. Check the tester shows no live voltage; place a barrier and sign "AWAS TEGANGAN TINGGI — SEDANG PENGUJIAN".
12. Run the test (Spot / DAR / PI); nobody touches the object.
13. Stop the test; wait for the automatic discharge (< 30 V shown) and apply grounding for the configured time.
14. Disconnect LINE first, then EARTH.
15. Restore links/connections, remove the barrier, remove LOTO (only by its owner), record results.

**Critical failures** (immediate fail, explanation shown): skipping LOTO, skipping prove–test–prove, testing through a VFD, touching or disconnecting before discharge, test voltage far above the recommendation, attempting to test a live object.

### 15.6 Interpretation tasks
- Temperature-correct IR to 40 °C; compute `PI = IR10min / IR1min` and `DAR = IR60s / IR30s`; compare with criteria; choose a recommendation: `Layak dioperasikan` / `Bersihkan & keringkan (drying out), uji ulang` / `Perlu perbaikan (rewind/ganti)`.
- Printable test report: equipment data, rated voltage, thermal class, test voltage, T and RH, readings at 30 s / 1 min / 10 min, corrected values, PI, DAR, criteria used, result, recommendation, tester ID and calibration due date, technician, date.

### 15.7 Diagnosis rules
`mg-wrong-voltage`, `mg-no-loto`, `mg-no-ptp`, `mg-vfd`, `mg-no-discharge`, `mg-lead-order`, `mg-no-guard` (surface leakage scenario), `mg-temp-correction` (wrong direction), `mg-pi-inverted` (IR1/IR10), `mg-dar-pi-confused`, `mg-criteria` (wrong threshold for winding type), `mg-units` (MΩ vs GΩ).

---

## 16. Learning module — Angka Penting & Ketelitian

All content in Bahasa Indonesia (source text in `docs/CONTENT.md`, strings in `i18n/id.ts`). Each lesson = short explanation + interactive widget + 5-question mini-quiz (generated, seeded). Every tool's feedback links to the relevant lesson.

### L1 — Pengukuran dan Nilai Skala Terkecil (NST)
- Mengukur = membandingkan besaran dengan satuan baku.
- NST = nilai terkecil yang masih dapat dibaca dari alat (selisih dua garis skala terdekat, atau digit terakhir pada alat digital).
- Istilah "ketelitian alat" sering dipakai untuk NST (contoh: "jangka sorong dengan ketelitian 0,05 mm").
- Tabel NST tujuh alat dalam simulator: mistar 1 mm (pembanding); jangka sorong 0,1 / 0,05 / 0,02 mm; mikrometer 0,01 mm (0,001 mm vernier); busur 1°; bevel protractor 5′; pressure gauge 0–10 bar: 0,2 bar; multimeter: tergantung range (range 6 V → 0,001 V); tang ampere range 60 A → 0,01 A; megger: tergantung range (3 digit penting).
- Widget: "Tentukan NST" — random scale snippets (ruler, vernier, dial), the trainee enters NST.

### L2 — Ketidakpastian pengukuran tunggal
- Analog: Δx = ½ × NST. Digital: Δx = 1 digit terakhir (atau sesuai spesifikasi pabrik).
- Penulisan: x = (x₀ ± Δx) satuan; x₀ ditulis sampai tempat desimal yang sama dengan Δx.
- Contoh: mistar 12,5 cm → (12,50 ± 0,05) cm; jangka sorong 0,1 mm, bacaan 23,4 mm → (23,40 ± 0,05) mm; mikrometer 5,73 mm → (5,730 ± 0,005) mm; multimeter 5.012 V (range 6 V) → (5,012 ± 0,001) V berdasarkan resolusi, atau (5,01 ± 0,03) V berdasarkan spesifikasi akurasi.
- Ketidakpastian relatif = Δx/x × 100% dan hubungannya dengan jumlah angka penting (≈10% → 2 AP; ≈1% → 3 AP; ≈0,1% → 4 AP).
- Widget: build the notation from a reading + instrument.

### L3 — Pengukuran berulang
- x̄ = Σxᵢ / n; Δx = (1/n)·√[(nΣxᵢ² − (Σxᵢ)²)/(n − 1)].
- Widget: measure the same shaft 5× with the caliper (random scatter), table fills automatically, the trainee computes x̄ and Δx; step-by-step check.

### L4 — Aturan angka penting
Rules from §7.7 with examples:
- 14,256 → 5 AP; 7000,2003 → 9 AP; 2,50 → 3 AP; 0,0042 → 2 AP; 3500 → 2 AP (konvensi buku Indonesia; tulis 3,50 × 10³ untuk 3 AP); 2,30 × 10⁻⁴ → 3 AP; 100,0 → 4 AP.
- Bilangan eksak (hasil membilang, konstanta pasti) tidak membatasi AP.
- Widget: "Hitung angka penting" — random numbers including edge cases; the trainee taps the significant digits (they highlight) and enters the count.

### L5 — Pembulatan
- < 5 dibuang; > 5 dibulatkan ke atas; tepat 5: aturan genap–ganjil (default) or ke atas (setting). Examples: 7,85 → 7,8 (genap–ganjil) / 7,9 (ke atas); 7,75 → 7,8; 2,45 → 2,4 (genap–ganjil) / 2,5 (ke atas); 2,451 → 2,5 (both).
- The lesson states clearly that both conventions exist and which one the instructor selected.
- Widget: rounding game (to n AP or n decimals).

### L6 — Operasi angka penting
- Penjumlahan/pengurangan: 12,3 + 1,25 = 13,55 → 13,6.
- Perkalian/pembagian: 2,5 × 3,14 = 7,85 → 7,8 (genap–ganjil) / 7,9 (ke atas).
- Pangkat/akar: (2,4)² = 5,76 → 5,8.
- Bilangan eksak: keliling = 2 × π × r; luas kawat A = π d²/4 (d hasil mikrometer).
- Industrial examples: P = V × I; I = P / V for the heater; PV from 4–20 mA; error %FS in calibration.
- Widget: calculator that shows unrounded and correctly rounded results with the rule applied.

### L7 — Akurasi, presisi, dan resolusi
- Akurasi (ketepatan): kedekatan dengan nilai sebenarnya. Presisi: kedekatan hasil-hasil pengukuran berulang satu sama lain. Resolusi: perubahan terkecil yang dapat ditampilkan alat. Note that "ketelitian" is used in Indonesian both for NST and for presisi; the lesson clarifies both usages.
- Resolusi ≠ akurasi: a DMM can display 5.012 V but the true value may differ by ±0,027 V.
- Widget: target diagram with bias and spread sliders (4 quadrants: akurat & presisi, presisi tidak akurat, akurat tidak presisi, tidak keduanya), plus a data-set classification exercise.

### L8 — Jenis kesalahan
- Kesalahan umum (kekeliruan/keteledoran): salah baca, salah catat, salah pakai alat.
- Kesalahan sistematis: kesalahan titik nol, kalibrasi, paralaks, gesekan, terlalu kencang (overtightening), alat lelah/rusak — each linked to the simulator tool where it occurs.
- Kesalahan acak: fluktuasi, getaran, pulsasi, noise.
- Widget: classify scenarios.

### L9 — Memilih alat ukur yang tepat
- Required precision → instrument choice (e.g., diameter kawat 0,8 mm → mikrometer; panjang pipa 2 m → meteran; tekanan kerja 6 bar pulsating → gauge 0–10 bar dengan snubber).
- Widget: matching exercise.

### Final quiz
- 20 random questions across L1–L9 (seeded), score saved to results.

---

## 17. Results, instructor mode, export, offline

### 17.1 Storage
- localStorage with a versioned schema (`schemaVersion`) and migrations. Data: trainee profile, settings, per-tool progress, practice stats, exam results (questions with seeds, answers, criteria, diagnoses, score, timestamps, duration, exam code, verification code), instructor overrides.
- Wrap all storage access in try/catch; handle quota errors gracefully.

### 17.2 Hasil Saya
- List of sessions/exams with filters by tool; detail view with per-question review; print view (A4 print CSS); CSV export; JSON backup export/import.
- CSV columns: nama, no_peserta, kelas, alat, mode, kode_ujian, tanggal, durasi_detik, skor, lulus, jumlah_soal, benar, pelanggaran_k3, kode_verifikasi.

### 17.3 Instructor mode (`#/instruktur`, PIN from `app.json`, default `1234`; clearly documented as a deterrent, not security)
- Create an exam: choose tool(s), variant(s), number of questions, time limit, flags (zero error, uncertainty required, contact assist, loupe allowed, continuous values, rounding convention, tolerance), passing score.
- Generates an **exam code** (≤ 16 characters, base32, with a checksum character) encoding version, seed, and settings. All trainees entering the same code get identical questions.
- Edit config overrides (thresholds, tolerances, scoring weights) with a "reset to default" button.
- View, export (CSV/JSON), and clear results stored on this device.
- Verify a trainee's verification code.

### 17.4 Verification code
- Short code = truncated SHA-256 (SubtleCrypto) of the canonical result payload + exam code + a salt from config. Documented as tamper-evident only.

### 17.5 Offline (PWA-lite)
- Hand-written service worker: precache the built assets (list generated at build time by a small Vite plugin or script) and the config JSON; cache-first for hashed assets, network-first for config. Web app manifest (name, icons from the SVG, theme color) so it can be installed on tablets.
- Show "Siap digunakan offline" after caching completes.

---

## 18. UI/UX & visual design

### 18.1 Layout
- Desktop (≥ 1200 px): top bar (title/logo, tool name, mode tabs Belajar | Latihan | Ujian, settings); left panel (320 px: steps/checklist/parts list); center 3D canvas; right panel (360 px: question, answer input, feedback); bottom toolbar over the canvas (camera presets, loupe, reset, help).
- Tablet (768–1199 px): full-width canvas; left and right panels become collapsible drawers/bottom sheet; large touch targets (≥ 44 px).
- Phone (< 768 px): supported in a basic way (bottom sheet UI), not the primary target.

### 18.2 Style
- Professional industrial look; neutral grays, background `#F4F5F7`, panels white with subtle shadows, radius 10 px.
- Accent: safety orange `#E86A10`. Status: success `#1E7F3C` + ✓, error `#B3261E` + ✗, warning `#B26A00` + ⚠ (never color alone).
- System font stack; base size 16 px; numbers in tabular figures where possible.
- Optional dark theme (setting).
- Contrast WCAG AA; visible focus outlines; `aria-live="polite"` for feedback; all controls labeled.

### 18.3 Branding (config)
- `appTitle` (default "Simulator Alat Ukur 3D"), `institutionName` (default empty), optional `logoUrl` (SVG in /public). Shown on the home screen, printouts, and calibration/test reports.

### 18.4 Help
- Keyboard shortcut overlay (`?`), per-tool quick help, "Tentang" page listing standards references (Appendix C) with the disclaimer that values are training references.

---

## 19. Config files (examples; Claude Code defines the full schemas and documents them in `docs/CONFIG.md`)

`public/config/app.json`
```json
{
  "appTitle": "Simulator Alat Ukur 3D",
  "institutionName": "",
  "logoUrl": "",
  "instructorPin": "1234",
  "verificationSalt": "ganti-dengan-teks-acak",
  "roundingMode": "half-even",
  "acceptBothRoundings": true,
  "trailingZerosInInteger": "not-significant",
  "uncertainty": { "analogRule": "half-lc", "digitalRule": "one-digit", "deltaSigFigs": 1 },
  "allowEquivalentUnits": true,
  "scoring": { "weights": { "value": 60, "sigFigs": 20, "unit": 10, "uncertainty": 10 }, "passingScore": 70 },
  "exam": { "defaultQuestions": 10, "defaultTimeLimitMin": 20, "contactAssist": true, "loupeAllowed": true },
  "practice": { "contactAssist": true },
  "cableColors": "iec-puil2011"
}
```

`public/config/standards.json` (excerpt)
```json
{
  "ieee43": {
    "source": "IEEE Std 43-2013",
    "testVoltage": [
      { "maxRatedV": 999, "testV": [500] },
      { "minRatedV": 1000, "maxRatedV": 2500, "testV": [500, 1000] },
      { "minRatedV": 2501, "maxRatedV": 5000, "testV": [1000, 2500] },
      { "minRatedV": 5001, "maxRatedV": 12000, "testV": [2500, 5000] },
      { "minRatedV": 12001, "testV": [5000, 10000] }
    ],
    "minIR1min_MOhm": { "pre1970_field_other": "kV+1", "formWound_post1970": 100, "randomWound_or_below1kV": 5 },
    "minPI": { "A": 1.5, "B": 2.0, "F": 2.0, "H": 2.0 },
    "piNotMeaningfulAbove_MOhm": 5000,
    "tempCorrection": { "baseC": 40, "halvingIntervalC": 10 },
    "groundingFactorTimesTestDuration": 4
  },
  "dar": { "source": "Manufacturer guideline (not IEEE 43)", "poorBelow": 1.25, "excellentAbove": 1.6 },
  "iec60364_6": {
    "source": "IEC 60364-6 (adopted by PUIL 2011)",
    "table": [
      { "circuit": "SELV/PELV", "testV": 250, "minMOhm": 0.5 },
      { "circuit": "<=500V", "testV": 500, "minMOhm": 1.0 },
      { "circuit": ">500V", "testV": 1000, "minMOhm": 1.0 }
    ]
  },
  "en837": {
    "source": "EN 837-1 / EN 837-2",
    "classes": [0.1, 0.25, 0.6, 1.0, 1.6, 2.5, 4.0],
    "maxSteadyFractionOfFS": 0.75,
    "maxPulsatingFractionOfFS": 0.6667,
    "minNopFractionOfFS": 0.25
  },
  "motorCurrentImbalance": { "source": "General guideline", "investigateAbovePercent": 10 }
}
```

`public/config/tools/<toolId>.json`: variants, ranges, accuracy specs, scenario value ranges, zero-error settings, fault generator ranges, time multipliers, etc.

---

## 20. Testing

### 20.1 Unit test vectors (must exist and pass)
Scales:
- Caliper `js-005`: x = 23,45 → main 23, i = 9, reading "23,45". x = 0,95 → main 0, i = 19. x = −0,15 → main −1, i = 17, reading −0,15, e formula −(20 − 17) × 0,05.
- Caliper `js-002`: x = 41,38 → main 41, i = 19.
- Caliper `js-010`: x = 12,7 → main 12, i = 7.
- Micrometer: x = 5,78 → sleeve 5,5 (half line visible), thimble 28. x = 7,38 → sleeve 7,0, thimble 38. x = 12,50 → sleeve 12,5, thimble 0. Boundary x = 5,49 / 5,50 / 5,51.
- Micrometer zero error: closed, aligned line 47 → e = −0,03; observed 5,75 → corrected 5,78. Aligned line 3 → e = +0,03.
- Bevel: α = 37°25′ → main 37°, i = 5. α = 127°15′ → dial shows 52°45′, expected answer 127°15′.
- Dial: 0–10 bar, 270° sweep: angle(5 bar) = start + 135°; apparent reading with the camera 30° off-normal and h = 3,5 mm differs from true by the expected geometric amount.

Significant figures & rounding:
- Count: "0,0042" → 2; "2,50" → 3; "3500" → 2 (default convention); "3,50e3" → 3; "7000,2003" → 9; "100,0" → 4; "14,256" → 5.
- Half-even: 7,85 → 7,8; 7,75 → 7,8; 2,45 → 2,4; 2,451 → 2,5. Half-up: 7,85 → 7,9; 2,45 → 2,5.
- Operations: 12,3 + 1,25 → 13,6; 2,5 × 3,14 → 7,8 (half-even) / 7,9 (half-up); (2,4)² → 5,8.

Parser:
- "23,45 mm", "23.45mm", "2,345 cm", "1,50 × 10³ Ω", "1,50e3", "(23,450 ± 0,025) mm", "37°25'", "1.500" (ambiguous flag), "1.234,5" (→ 1234,5).

Uncertainty:
- DMM 5,012 V, ±(0,5% + 2), resolution 0,001 → U = 0,02706 → 0,03 → (5,01 ± 0,03) V.
- Repeated: [12,35; 12,40; 12,35; 12,45; 12,40] → x̄ = 12,39; Δx per formula (compute and assert).

Electrical & instruments:
- 4–20 mA: 12,00 mA, 0–10 bar → 5,00 bar; 7,2 mA → 2,0 bar.
- Imbalance: 10,2 / 10,8 / 11,4 A → average 10,8, max deviation 0,6 → 5,6%.
- Autorange thresholds; display formatting per range; OL behavior.
- Circuit solver: divider, series current, short through A jack blows the fuse, loading effect 2 × 10 MΩ from 10 V → ≈ 3,33 V.
- Clamp phasor sum: balanced 3-phase → ≈ 0; L + N → ≈ 0.

Insulation:
- 800 MΩ at 30 °C → 400 MΩ at 40 °C; 800 MΩ at 20 °C → 200 MΩ.
- PI: 1200 MΩ (1 min), 3600 MΩ (10 min) → 3,0. DAR: 30 s 900 MΩ, 60 s 1200 MΩ → 1,33.
- Scenario presets produce PI within their target ranges.

Calibration:
- Example data set with known errors, %FS, hysteresis, and PASS/FAIL decisions.

Diagnosis:
- Every rule in §9–§15 has a test with a crafted wrong answer that triggers it, and a correct answer that does not.

Geometry consistency:
- For each scale, positions from `core/scales` used to build instances equal the expected mathematical positions (no rendering needed in tests).

### 20.2 Manual test checklist (`docs/TESTING.md`)
- Each tool: all variants, all modes, interactions with mouse, touch, and keyboard; loupe; camera presets; every diagnosis reachable in the UI; safety violations show correctly.
- Performance: budgets in §3.3 on a laptop and an Android tablet; no console errors; memory baseline after switching tools 20 times.
- Offline: load once, go offline, reload, use a tool.
- Print views and CSV exports open correctly (Excel/LibreOffice with Indonesian locale).

---

## 21. Phases & acceptance

| Phase | Content | Done when |
|---|---|---|
| 0 | Project setup: Vite TS, ESLint/Prettier, Vitest, layer rules, CLAUDE.md, PROGRESS.md, DECISIONS.md, config loader + validation, i18n skeleton, router, store, home screen, settings shell, first Vercel deploy | the shell deploys and runs; `npm test` passes |
| 1 | Core: Dec, parser, sig figs, rounding, uncertainty, vernier/micrometer/dial engines, checker & diagnosis framework, scoring, PRNG | all §20.1 core vectors pass |
| 2 | Scene foundation: renderer, environment, bench, materials, instanced scale lines, glyph atlas, LCD, camera rig & presets, interaction system, loupe, on-demand loop, quality tiers, sound, disposal | a demo scale renders crisply; interactions work on mouse/touch/keyboard; budgets met |
| 3 | Jangka sorong complete (all modes, diagnoses) + Learn/Practice/Exam controllers + feedback panel | §9.9 met; **stop for my review** |
| 4 | Angka Penting module (L1–L9 + final quiz), linked from feedback | all lessons and widgets work |
| 5 | Mikrometer complete | §10.8 met |
| 6 | Busur & bevel protractor complete | rules in §11 tested |
| 7 | Multimeter complete (circuit solver, scenarios, fuse task) | §12 complete |
| 8 | Tang ampere complete | §13 complete |
| 9 | Pressure gauge + range selection + calibration bench + certificate | §14 complete |
| 10 | Megger + safety procedure + report | §15 complete |
| 11 | Results, instructor mode, exam codes, verification, CSV/JSON/print, PWA-lite offline, accessibility pass, performance pass, README/CONFIG/CONTENT/TESTING docs, final deploy | everything in §17–§20 done; budgets met |

After every phase: §0 step 3.

---

## 22. Deployment (Vercel)

- Vercel auto-detects Vite: build `npm run build`, output `dist`. Node version pinned via `engines` in `package.json` (and `.nvmrc`).
- `vercel.json`:
```json
{
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "headers": [
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/index.html", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] },
    { "source": "/sw.js", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] },
    { "source": "/config/(.*)", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] }
  ]
}
```
- Workflow: push to GitHub → Vercel builds previews for branches/PRs and production for `main`.
- README explains both the GitHub integration and the CLI (`npx vercel`, `npx vercel --prod`).

---

## 23. Code conventions

- TypeScript strict; no `any` (use `unknown` + narrowing); named exports; files ≤ ~400 lines; pure functions in `core/`.
- Code comments and identifiers in English; user-facing text only through `i18n/id.ts`.
- No per-frame allocations in hot paths; reuse vectors/matrices.
- Every tool registers its diagnosis rules, question generators, and Learn script in its `index.ts`.
- Commit messages: `phase-N: <what>`.
- Keep `docs/DECISIONS.md` and `PROGRESS.md` current.

---

## Appendix A — Glossary (EN → ID, use consistently)

| English | Bahasa Indonesia |
|---|---|
| Vernier caliper | Jangka sorong |
| Main scale | Skala utama |
| Vernier scale | Skala nonius |
| Outside / inside jaws | Rahang luar (bawah) / rahang dalam (atas) |
| Depth rod | Batang pengukur kedalaman |
| Locking screw | Sekrup pengunci |
| Thumb roller | Roda penggerak |
| Micrometer screw gauge | Mikrometer sekrup |
| Anvil / Spindle | Landasan (poros tetap) / Poros geser |
| Sleeve / Thimble | Selubung (skala utama) / Selubung luar (skala putar) |
| Datum line | Garis datum (garis horizontal) |
| Ratchet stop | Ratchet (pemutar ratchet) |
| Least count | Nilai skala terkecil (NST) |
| Zero error | Kesalahan titik nol |
| Parallax error | Kesalahan paralaks |
| Significant figures | Angka penting (AP) |
| Uncertainty | Ketidakpastian |
| Accuracy / Precision / Resolution | Akurasi (ketepatan) / Presisi (ketelitian) / Resolusi |
| Protractor / Bevel protractor | Busur derajat / Bevel protractor (busur bilah) |
| Blade / Stock / Dial | Bilah / Badan (stock) / Piringan skala |
| Digital multimeter | Multimeter digital |
| Rotary switch | Sakelar putar (selektor) |
| Jack / Test lead / Probe | Jack (terminal) / Kabel uji / Probe |
| Fuse | Sekring |
| Continuity | Kontinuitas |
| Clamp meter | Tang ampere |
| Jaw / Trigger | Rahang / Pelatuk |
| Inrush current | Arus asut (inrush) |
| Pressure gauge | Pressure gauge (manometer) |
| Bourdon tube | Tabung Bourdon |
| Needle / Pointer | Jarum penunjuk |
| Snubber | Snubber (peredam pulsasi) |
| Accuracy class | Kelas akurasi |
| Full scale (FS) | Skala penuh (FS) |
| Calibration / As-found / As-left | Kalibrasi / As-found (kondisi awal) / As-left (kondisi akhir) |
| Hysteresis | Histeresis |
| Insulation resistance tester | Insulation tester ("megger") |
| Insulation resistance | Tahanan isolasi |
| Polarization Index (PI) / DAR | Polarization Index (PI) / Dielectric Absorption Ratio (DAR) |
| Guard terminal | Terminal guard |
| Discharge | Pelepasan muatan (discharge) |
| Lockout/Tagout | LOTO (penguncian dan penandaan) |
| Work permit | Izin kerja |
| Personal protective equipment | Alat Pelindung Diri (APD) |
| Occupational safety | K3 (Keselamatan dan Kesehatan Kerja) |

## Appendix B — Reference data

### B.1 Resistor color code
Black 0, brown 1, red 2, orange 3, yellow 4, green 5, blue 6, violet 7, gray 8, white 9. Multiplier gold ×0,1, silver ×0,01. Tolerance: brown ±1%, red ±2%, gold ±5%, silver ±10%.

### B.2 E-series
E12: 10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82. E24 adds: 11, 13, 16, 20, 24, 30, 36, 43, 51, 62, 75, 91.

### B.3 Cable colors (configurable)
- `iec-puil2011` (default): L1 coklat, L2 hitam, L3 abu-abu, N biru, PE hijau-kuning.
- `puil2000` (legacy): R merah, S kuning, T hitam, N biru, PE hijau-kuning.
(Instructors should confirm the convention used at their site.)

### B.4 Pipe outside diameters (ASME B36.10, mm)
½" 21,3; ¾" 26,7; 1" 33,4; 1¼" 42,2; 1½" 48,3; 2" 60,3; 3" 88,9; 4" 114,3.

### B.5 Unit conversions
1 bar = 100 kPa = 0,1 MPa = 14,5038 psi; 1 kg/cm² = 0,980665 bar; 1 inch = 25,4 mm (exact); 1° = 60′.

## Appendix C — Standards & references (training reference only)
- IEEE Std 43-2013 — Recommended Practice for Testing Insulation Resistance of Electric Machinery.
- IEC 60364-6 — Low-voltage electrical installations, Verification (basis of PUIL 2011 verification requirements).
- PUIL 2011 (SNI 0225:2011) — Persyaratan Umum Instalasi Listrik.
- EN 837-1 / EN 837-2 — Pressure gauges: Bourdon tube gauges; selection and installation recommendations.
- ASME B36.10 — Welded and seamless wrought steel pipe.
- IEC 61010-1 / IEC 61010-031 — Safety requirements for measuring equipment and probe assemblies (CAT ratings).
- Buku fisika SMA/SMK kurikulum nasional — conventions for angka penting, pembulatan, ketidakpastian.

Always show the disclaimer: "Nilai standar dalam simulator ini untuk keperluan pelatihan. Selalu rujuk edisi standar terbaru dan prosedur perusahaan."
