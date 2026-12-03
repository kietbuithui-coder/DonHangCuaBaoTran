# PHASE 0 — PROJECT AUDIT & PRE-PRODUCTION

## 1. Environment audit (verified)

| Item | Result |
|---|---|
| Repository | `kietbuithui-coder/DonHangCuaBaoTran`, branch `arena/301b0429-donhangcuabaotran` |
| Existing source | **None** — repo contains only `README.md` (initial commit `f99435f`). No engine project, no assets, no prior code to preserve. |
| Runtime available | Node.js v22.22.3, Python 3.11.2, git/gh configured |
| Unity 2D + C# | **Not possible in this environment.** No Unity editor/runtime exists in the sandbox; the delivery surface is a live browser preview (HTTP-served static app). |
| Asset pipeline | No external image assets provided in the conversation (the two reference images mentioned in the brief were **not attached**). All art is therefore **procedurally generated pixel art** rendered on canvas — which guarantees the "no placeholder images / consistent style / unique product sprites" rules and is *required* anyway by the layered makeup-face system. |

## 2. Technology decision (recorded, per brief §25 "tự chọn giải pháp hợp lý và ghi lại quyết định")

- **Engine:** HTML5 Canvas 2D, custom mini-engine (fixed 480×270 internal resolution, integer upscale, `image-rendering: pixelated`).
- **Language:** Vanilla JS (classic scripts, one global namespace `PP`, strict module files). Zero build step → zero dependency risk, instant preview.
- **Architecture:** Data-driven configuration (products, suppliers, customers, styles, upgrades as pure data modules), system modules with clear responsibilities, scene manager, event-free direct calls where sensible (kept simple; no premature abstraction).
- **Rendering:** All sprites/backgrounds drawn procedurally with a pixel-primitive library (ellipse spans, scanline polygons, Bresenham lines, Bayer 4×4 dithering, 3×5 bitmap font). Every product gets a deterministic unique sprite derived from its ID (body shape per category + color + cap/label variants).
- **Makeup system:** The client's face is built from **independent layer canvases** (foundation, concealer, powder, prep, eyeshadow L/R, liner, lashes, blush, contour, highlight, lip, dirt) composited through **pre-baked zone masks**. Brush engine operates on raw `ImageData` with pressure/opacity/size, alpha quantization and ordered dithering → real painting, blending, erasing, pixel-art-safe.
- **Audio:** WebAudio synthesis (no audio files): SFX (door chime, puffs, spray, register, purr, meow…) + procedural lo-fi BGM loop, separate volume buses.
- **Save:** Versioned JSON in `localStorage`, autosave + manual save, validation + migration chain, in-service makeup progress serialized as layer PNG snapshots.

## 3. Scope & production roadmap (batches)

| Batch | Phase | Content | Status |
|---|---|---|---|
| **B1** | 0+1+2 | Audit, docs, engine, pixel-art foundation (shop scene, cat characters, props), **full playable makeup vertical slice** (16-step interactive pipeline, layer rendering, brushes, scoring), consultation, payment, rating, gallery snapshot | this batch |
| B2 | 3 | Inventory & supply chain depth: 60+ SKU catalog UI polish, 8 suppliers, ordering flow, delivery ticking, receiving mini-game (count/discrepancy), consumption edge cases, shelf organization | next |
| B3 | 4 | Business management: full finance ledger UI, appointments, staff hiring/effects, upgrades & decor placement, brand progression/quests | |
| B4 | 5 | Content: 24+ customer profiles wired to visits, more styles/minigames (color matching, brush cleaning, photography), events, unlock tree | |
| B5 | 6+7 | Polish: animations, lighting, VFX, UI transitions, audio mix, QA pass against §26 checklist, release | |

## 4. Known constraints / risks

1. Reference images absent → visual direction reconstructed from the written brief (warm cream/peach/dusty-rose/lavender/cocoa/honey-gold/teal/beige palette, "Premium High-Detail Illustrative Pixel Art"). Will adjust if user supplies the images.
2. Single-turn scope: B1 delivers the vertical slice + core loop skeleton; supplier/finance/staff panels ship in functional-but-basic form and are expanded in B2/B3. Reported honestly per batch-report rules.
3. Browser-only verification: logic systems get Node test harness (§26 data tests); visual systems verified via served preview + code review (no headless GPU here).

## 5. Asset list (procedural, generated in code — no image files)

- Shop interior (wall/floor/window/door/shelves/station/reception/sofa/decor spots, day-night light)
- Cat renderer: parameterized (fur color, pattern, eyes, ears, accessories, outfit) — artist pose + customer poses + head portraits + expressions
- Product sprites: 24 categories × deterministic variants (bottles, jars, tubes, palettes, brushes, sprays…)
- Furniture/upgrade sprites, mirror with bulbs, register, boxes, plants, rug, lamps, paintings
- UI kit: pixel panels, buttons, sliders, tooltips, 3×5 bitmap font
- Makeup face: base cat face + 13 makeup layers + zone masks + particles (powder puffs, spray mist, sparkles, hearts)