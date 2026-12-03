# PAWDER & PURR — GAME DESIGN DOCUMENT (working draft, v0.1)

## High concept
Cozy pixel-art shop simulator: you are a cat makeup artist restoring a once-famous feline beauty salon. Real interactive makeup craft (16-step pipeline, layer-based face painting) + real business management (stock, suppliers, orders, finance, upgrades, staff, progression).

## Core loop (brief §5) — implemented mapping
1. Prepare shop → morning panel: check stock/hygiene/quests.
2. Check stock / import / restock shelves → Inventory + Supplier panels, receiving mini-game.
3. Open shop → day clock runs (real-time), arrivals scheduled by reputation.
4. Greet → door animation + chime, customer walks to waiting sofa, patience ticks.
5. Consult → portrait panel: event, wanted style, budget, favorite colors, dislikes, makeup level; choose tier (Basic/Premium/Luxury) → accept / suggest / decline.
6. Prep check → required products in stock? tools clean? (brush-cleaning mini-game or pay hygiene penalty).
7. Makeup pipeline (16 interactive steps, no "makeup all" button):
   Cleanse → Skin Prep (toner/serum/moisturizer/primer) → Foundation → Concealer → Powder → Eyebrows → Eyeshadow → Eyeliner → Mascara/Lashes → Blush → Contour → Highlight → Lips (balm/liner/color/gloss) → Setting Spray → Final Inspection.
8. Inspect → before/after compare, fix any step, present to mirror → expression-driven reaction computed from score.
9. Payment → register animation; price = tier base × style multiplier; excellent = tip chance.
10. Rating → weighted score (fit 30 / technique 30 / harmony 15 / hygiene 10 / experience 10 / budget 5), per-step grades, generated review, reputation + XP.
11. Manage → finance ledger, orders, upgrades, gallery photo.
12. Next day → rent + salaries, deliveries arrive, new quests, autosave.

## Makeup mechanics (brief §7) — design per step
- **Cleansing:** dirt blobs on dirt-layer; wipe by dragging cotton pad (erase brush); complete < 4% dirt left.
- **Skin prep:** 4 products × 4 face zones; click zone with product selected → sheen/dot stamp; order enforced.
- **Foundation:** SKU + shade choice vs customer skin tone (color-match), tool (brush/sponge), coverage/opacity/pressure sliders; paint with dithered falloff; missed-patch + over-thick + uniformity detection; blend brush to soften.
- **Concealer:** under-eyes / nose / chin zones; dab then blend; ≥60% coverage per zone.
- **Powder:** puff press-hold per zone; particle puffs; coverage sweet-spot 70–95%, over-press = cakey penalty.
- **Eyebrows:** shape preset + shade; trace guide curve with pencil; accuracy + L/R symmetry scored.
- **Eyeshadow:** palette/single colors; paint lid masks (multi-color support), crease/accent per style; fluffy-brush blending lowers harshness; symmetry scored.
- **Eyeliner:** trace bezier lash-line + optional wing; thickness slider; eraser to fix; accuracy scored.
- **Mascara:** up-down stroke counting over lash line grows lash pixels (length param); false-lash attach option.
- **Blush / Contour / Highlight:** paint zones with color choice; coverage/placement/symmetry; highlight has shine sweet-spot (greasy penalty).
- **Lips:** balm → liner (trace outline) → fill (lip mask, spill penalty) → gloss (shine pass); color vs preference.
- **Setting spray:** burst-spray per zone; over-spray = damp spots penalty; mist particles.
- **Final:** compare slider, step re-edit, mirror reveal, photo mini-game (frame/light/angle), score card.

## Characters
- Player cat: 6 base coats + customization (color, pattern, eyes, ears, accessory, outfit, apron, bow) at new game.
- 24 base customer profiles + procedural variant generator (name/fur/pattern/eyes/face/personality/taste/budget/patience/favorites/dislikes/event/history).
- Personalities alter patience, pickiness (score tolerance), budget, dialogue.

## Economy
- Cash, daily revenue/expenses ledger, rent 15/day (scaled), staff salaries, product COGS on purchase, service price = tier × style mult.
- Consumption: cotton pads, sponges, serum/powder units decrement inventory exactly; out-of-stock blocks steps with clear warning + alternative picker.
- 8 suppliers: catalog, wholesale price, quality, lead time, min order, discounts, unlock levels. Orders deduct cash immediately; deliveries tick per day; receiving mini-game with discrepancy claims.

## Progression
- Brand XP → level 1..10 → unlock suppliers, styles, VIP customers, staff, decor, equipment. Daily quests (3) + milestone goals. Reputation (stars) gates customer count/tier.

## Save
- Autosave (day end, service end, purchases) + manual; versioned; validated; migrated; makeup session resumable via layer snapshots.