# Hố Rỗng: Cơn Đói

2D / 2.5D survival roguelike in a vertical prison. **Current build: Phase 0 + Phase 1** — one cell, the survival loop and the supply cage.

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

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Art Bible](docs/ART_BIBLE.md)
- [Roadmap and status](docs/ROADMAP.md)
