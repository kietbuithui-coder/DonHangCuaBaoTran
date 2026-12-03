# ARCHITECTURE (v0.1)

```
index.html            canvas + script load order
css/style.css         pixel-perfect scaling, cursor, page bg
src/
  core/
    namespace.js      PP global, constants, save key
    rng.js            seeded mulberry32, pick/chance/shuffle
    font.js           3x5 bitmap font + text draw/measure/wrap
    draw.js           pixel primitives: ellipse/poly/line/rect, dither,
                      color utils (hex/hsl/mix/shade), noise
    audio.js          WebAudio synth SFX + BGM scheduler, volume buses
    save.js           versioned localStorage save/load/validate/migrate
    engine.js         480x270 canvas, integer scale, loop, input, scenes,
                      immediate-mode UI hit dispatch, particles helper
  data/
    palette.js        locked brand palette
    products.js       60+ SKU catalog (24 categories), generators, starter kit
    suppliers.js      8 suppliers (lead time, min order, unlocks, discounts)
    customers.js      24 base profiles + variant generator + names
    styles.js         10 makeup styles (palettes, weights, price mult)
    upgrades.js       furniture/equipment/interior/decor catalog
  systems/            (pure logic, node-testable, no DOM)
    state.js          new game, day/time, state shape, defaults
    economy.js        transactions + ledger + daily summary (rent/salaries)
    inventory.js      stock count/consume/add, low-stock, value
    orders.js         place order, delivery tick, receiving w/ discrepancies
    customersys.js    arrivals, pricing, result application (rep/XP/review)
    progression.js    brand levels, unlocks, daily quests
    makeup/
      geometry.js     face geometry + zone shape definitions (pure)
      steps.js        16-step pipeline definition + criteria
      scoring.js      per-step + weighted overall scoring, grades, reviews
      service.js      service session lifecycle, consumption, serialize
  art/
    cat.js            parameterized cat renderer (poses/expressions/heads)
    props.js          product/tool/furniture/box sprites (deterministic)
    shop.js           shop scene renderer + hotspots + ambience
    faceart.js        face layers, masks, brush engine, particles,
                      coverage sampling, snapshots, (de)serialize
  ui/
    kit.js            panels/buttons/sliders/tooltip/dialog/hotspots
  screens/
    title.js          menu, customization, settings, how-to
    shop.js           hub scene, HUD, customers queue, day flow, consult
    makeup.js         craft view: step rail, product panel, brush bar,
                      per-step mechanics, inspection, payment, photo
    panels.js         modal management: inventory, suppliers, receive,
                      finance, upgrades, gallery, staff, quests, clean
src/main.js           boot
test/logic.test.js    node harness: economy/inventory/orders/save/scoring
```

Rules honored: no giant single script, no fake data (every UI number reads live state), data-driven config, systems communicate via explicit calls, rendering never mutates economy state directly.