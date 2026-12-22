# Hố Rỗng: Cơn Đói

2D / 2.5D survival roguelike in a vertical prison. **Current build: Phase 0–2** — one cell, the survival loop, the supply cage and a cellmate with a will of their own.

```bash
npm start      # http://localhost:5173  (no dependencies, no build step; Node 18+)
npm test       # logic, reachability, save/load and bot-played balance tests
```

## Controls

| Action | Keyboard / mouse | Touch |
|---|---|---|
| Move | WASD, arrows, or click | Tap |
| Run | Shift, or double-click | Double-tap |
| Interact | E / Q, or click the object | Tap object, then button |
| Bag | 1–8 select, F use, G drop, or click | Tap slot |
| Settings | Esc or gear | Gear |

## The loop

The supply cage stops at your floor once a day at 12:00 (a bell rings an hour before). Grab what you can before it leaves.
Pipe water is dirty: boil it on the coil stove. Raw food should be cooked. Food goes off. The deeper your floor, the less arrives.

## Your cellmate

Walk up to talk, give, barter (select a bag slot first), ask, agree to split the cage in halves, or threaten.
They take from the cage, eat, drink, remember what you did, and when pushed they demand, shove or steal while you sleep.
They can collapse and die; you can save them. Their bedroll can be rummaged, if you dare.

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Art Bible](docs/ART_BIBLE.md)
- [Roadmap and status](docs/ROADMAP.md)
