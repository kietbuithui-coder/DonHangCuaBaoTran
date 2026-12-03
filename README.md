# PAWDER & PURR: THE FELINE BEAUTY STUDIO

A cozy pixel-art shopkeeper + **real interactive makeup** simulation, rendered at
480×270 and integer-upscaled. Pure HTML5 Canvas + vanilla JS — no build step, no
dependencies, no image/audio files (all art and sound are generated procedurally
in code).

## Run it

Open `index.html` through any static server (module-free classic scripts):

```bash
python3 -m http.server 8000 --bind 0.0.0.0
# → http://localhost:8000/index.html
```

## Tests

```bash
node test/logic.test.js   # pure-logic: economy, inventory, orders, scoring, saves, catalog
node test/boot.test.js    # headless boot: loads ALL scripts against a software-canvas shim
                          # and drives the full 15-step makeup service end-to-end
```

`boot.test.js` implements a real pixel framebuffer (fillRect / drawImage /
destination-out / getImageData) so masks, coverage and compositing behave exactly
like the browser, then simulates pointer + keyboard input through the actual
engine loop.

## Layout

```
index.html          canvas + authoritative script load order
css/style.css       page chrome, integer scaling, pixelated rendering
src/core/           namespace, rng, bitmap font, draw primitives, WebAudio,
                    versioned save, engine (loop/input/scenes/hotspots)
src/data/           palette (+WCAG text tokens), i18n (EN→VI dictionary),
                    108 products/25 categories, 8 suppliers, 12 styles,
                    28 customer profiles, upgrades/decor/staff
src/systems/        state, economy, inventory, orders, progression, customers,
                    events (daily shop events), organize (shelf mini-game),
                    makeup/{geometry,steps,scoring,service}
src/art/            faceart (layered face + pixel brush engine), cat, props, shop
src/ui/kit.js       immediate-mode UI (panels, buttons, sliders, bars, cursors)
src/screens/        title, shop, makeup, panels
docs/               PHASE 0 audit, GDD, visual direction, architecture
test/               logic + headless-boot test suites
```

## The makeup pipeline (15 hand-driven steps)

cleanse → skin prep → foundation → concealer → powder → brows → eyeshadow →
eyeliner → mascara/lashes → blush → contour → highlight → lips → setting spray →
inspect. Each step is a distinct mini-mechanic (wipe, zone-press, freehand
paint/blend/erase, traced guides, wand wiggle, spray hold). Scored by request
match 30 / technique 30 / harmony 15 / hygiene 10 / experience 10 / budget 5.
There is no "MAKEUP ALL" button.

## Daily events

Every day rolls one deterministic event (seeded by save seed + day — no save
migration needed): FESTIVAL (+2 arrivals, less patience), RAINY DAY (slower but
calmer crowd), WEDDING SEASON (elegant-style bias, big tips), PHOTO SHOOT
(bonus rep), CAT SHOW (guaranteed VIP visit at level 4+), SUPPLY MARKET
(orders −10%), GALLERY OPENING (richer budgets), or a quiet CALM DAY. The
event shows as a banner on the morning panel and a chip in the HUD, and feeds
the arrival, patience, tip, rep, discount and budget multipliers.

## Vietnamese & English (i18n)

The game ships with a full Vietnamese translation. **Settings → TIẾNG ANH /
TIẾNG VIỆT** toggles instantly; the choice persists both in `localStorage`
(works before a save exists) and in the save file (`settings.lang`).

- `src/data/i18n.js` holds a 440+ entry dictionary; `PP.t(s)` falls back to the
  source string for anything untranslated, so partial coverage degrades safely.
- The 3×5 bitmap font (`src/core/font.js`) renders Vietnamese diacritics with
  combining-mark overlays: circumflex/breve/horn above the glyph cell, tone
  marks stacked above those, and the nặng dot below — 67 precomposed keys are
  synthesized from NFC so the table never depends on hand-typed accents.
- Overflow guards: buttons auto-truncate labels that cannot fit their box, the
  HUD event chip and morning banner clamp long event names, and every
  dictionary entry is regression-tested to render without `?` fallbacks.

## Shop systems

- **Suppliers & orders** — 8 brands with level gates, per-brand carts with
  per-line totals and a 7-day delivery calendar. Shipments can hide shortfalls
  and damaged units; the **receiving mini-game** (cut tape → reveal → count every
  unit → inspect) pays honest 90% refunds for real shortfalls and flagged damage.
- **Shelf organization** — sort counter units into the right bays for
  accuracy-scaled XP (hotkey `O` or Inventory → TIDY UP).
- **Staff** — hire assistants/receptionists/inventory managers/cleaners and pick
  each one's *duty* (tool duty vs prep XP, front desk vs bookings, order
  discounts vs +8 storage, tip boost vs auto-clean).
- **Decor placement mini-game** — bought decor hangs from a sweeping rail; drop
  it on a blinking spot for PERFECT (+2 rep) / GOOD (+1 rep) / OK placement.
  Placed decor feeds rep gain and arrivals.
- **Tool hygiene** — every completed service leaves the tools dirty (hygiene
  score penalty until washed), unless the shop auto-cleans: UV Tool Sterilizer,
  an assistant on TOOL DUTY, or a cleaner on HYGIENE duty keeps them spotless.
- **Readability** — light panels use WCAG-AA text tokens (`textSub`, `textGold`,
  `textTeal`, `textGreen`, `textRed`, all ≥4.5:1 on both panel backgrounds,
  regression-tested); the cream/gold family stays on dark surfaces (HUD, toasts,
  tooltips, title/makeup overlays) where light-on-dark is correct.

## Save

Versioned JSON in `localStorage` with validation, migration, and mid-service
resume (makeup layers serialized as PNG snapshots). Autosaves on every step,
purchase, and day rollover.