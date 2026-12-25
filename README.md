# Hố Rỗng: Cơn Đói

2D / 2.5D survival roguelike in a vertical prison. **Current build: Phase 0–6, deeper floors, scarcity and endless mode** — your cell, the floor around it, the supply cage, a cellmate with a will of their own, fights, and a shaft to other floors.

```bash
npm start      # http://localhost:5173  (no dependencies, no build step; Node 18+)
npm test       # logic, reachability, save/load and bot-played balance tests
```

**Play without installing anything:** download `HoRong.html` and open it in Chrome, Edge or Firefox. After changing the source, run `npm run build`.

People on the floors have errands, with three days to do them: bring what they ask, carry a sealed bundle to someone else, or bring someone down. You can hold three at once.

If your chest is robbed while you are out, come home quickly by the corridor: the thief may still be there, holding it.

Once a faction trusts you, their trader will take you in: a ration every day, but their rivals turn against you.

A cellmate who trusts you can be asked along: they follow you out, hit back in fights and nobody asks two people for a toll.

**Things connect.** Ingredients cook into meals (stew, fish soup, egg bread); a hot meal buys off the inspector, a mouldy
loaf knocks him or anyone out. Tin and wire make a saw: cut the cage chain over three days and no food ever comes again,
which angers most factions and opens three new endings. A wedge holds the cage for a day instead.

On a phone the layout follows the way you hold it; there is a full-screen button and a button-size slider in Settings.

Nobody tells you how to play: there are no hints or goal markers, only the prison rules on your cell wall and, now and then, a thought of your own.

**You are watched.** Outside the cell a guard walks with you. One area is permitted each day. While he is looking he takes weapons and stops you at doors,
and prisoners close to him turn away, hold their demands and break off fights. He stops for a cigarette now and then.

**Things turn up** in your cell and out on the floor, shown and never explained. Some are still with you days later.
There is also an old man. Where you find him, and in what state, is his story.

## Controls

| Action | Keyboard / mouse | Touch |
|---|---|---|
| Move | WASD, arrows, or click | Tap |
| Run | Shift, or double-click | Double-tap |
| Interact | E / Q, or click the object | Tap object, then button |
| Bag | 1–8 select, F use, G drop, or click | Tap slot |
| Settings | Esc or gear | Gear |
| Fight: light / heavy / shove | J / K / H, or click them (light) | Đánh / Mạnh / Đẩy |
| Fight: guard (hold) / dodge | L / Space | Đỡ / Né |

## The loop

The supply cage stops at your floor once a day at 12:00 (a bell rings an hour before). Grab what you can before it leaves.
Pipe water is dirty: boil it on the coil stove. Raw food should be cooked. Food goes off. The deeper your floor, the less arrives.

## Bag, floor and chest

Drag an item out of the bag onto the floor to leave the whole stack there (the Drop button leaves one). Click it, or press E beside it, to pick it up.
The storage chest in your cell has 12 slots and no weight limit: drag or tap to store and take. Each cell has its own, and food still spoils in it.

## Deeper floors

Behind one of the near rooms runs a back gallery: generator room, guard post, archive, and deeper down a dormitory and an old kitchen (11 to 13 rooms a floor).
The archive needs power: find the guard card, open the guard post, take the fuse, crack the generator lock, throw the breaker. Press M or the map button to see where you have been.
Steam vents burst on a rhythm; live plates shock only while the power is on. Some days bring a blackout, short tempers or a truce.

People pace their rooms and react: to theft, a drawn weapon, food on the floor, wounds, news of a killing. You can run from them through a door.
A hungry cellmate eats what you leave on the floor, and raids your chest if they do not trust you.

## The deep floors

Floors are measured as depth (1–100, whatever the prison size).

- **Food runs out.** Above depth 60 nothing changes; from there the cage, lockers, traders and starting stashes hold less, and at 95+ there is next to none. Water still comes.
- **Cell bolts jam** below depth 40: in open hours you pick the lock (3–5 pins, find the order; a mistake wears the pick). Below depth 65 the ladder up is grated too.
- **Wire** comes loose from the bed frame (2 a day). **Craft** (C, or the hammer button): lockpick, rat trap, shiv, spiked club, false bottom.
- **Rat traps** by the hole in the back wall may catch a raw rat every 8 hours and fall apart after three. At the bottom this is what keeps you alive.
- **Searches** every 2–4 days take weapons, tools, wire and food beyond 4 portions. He walks in first: you have a few seconds to hide things. Comply, bribe (the price rises), hide it on you, blame your cellmate or block the door; he remembers.
- **Hiding places** (the loose stone): three spots, safer ones hold less.

## Endless mode

Tick **Endless** when starting a new run. Every 7 days you wake on another floor, on the whole further down; what you carry and your cellmate come with you, the chest, traps and hiding places stay behind. There is no way out. The record is days survived.

## Coded locks

The service shaft, the generator room and two rooms with better loot are locked by puzzles: deduce a code, continue a number series, light nine breakers, or order marks from clues.
A mistake shocks you and costs half an hour; after three the lock changes its combination.

## Story and endings

Climb to floor 1 or go down to the lowest floor. Scraps of paper, each with a drawing, lie behind the coded locks and in hidden caches; they are kept in the journal in Settings.
At either end of the pit you choose a way out. Which of the seven endings are open depends on what you read, who is still with you, whom you killed and who trusts you.

## Your cellmate

Walk up to talk, give, barter (select a bag slot first), ask, agree to split the cage in halves, or threaten.
They take from the cage, eat, drink, remember what you did, and when pushed they demand, shove or steal while you sleep.
They can collapse and die; you can save them. Their bedroll can be rummaged, if you dare.

## Fighting

The dot over their head warns you: yellow is a quick blow, red a heavy one. Guard just before it lands to parry and counter.
Start on one of a faction and another of theirs may come running; you fight whoever is nearer when you swing.
Heavy hits break a guard; a shove into a wall or the furniture hurts. Weapons wear out and break.
A slat and a pipe are hidden in the cell; a can lid plus a strip of blanket (tear it at the bed) makes a shiv.
Wounds bleed until bandaged, and hurt arms, legs and heads slow you down.
You can stop, buy them off, give up or run; a beaten cellmate can be spared or stripped. Killing is remembered by whoever comes next.

## The floor

Cell doors unlock from 13:00 to 22:00. Beyond yours: a corridor and seeded rooms to scavenge. Painted signs show where each door leads.
Some rooms are dark, flooded, full of bad air or already stripped, and many are built around pillars, a counter or a wall you have to walk round.
Sometimes you walk in on two prisoners trading; put food down and their offer is yours instead.
The three who live on a floor are not strangers to each other: one of them has a friend who will back them, and one has an enemy. Talk and they will tell you.
In a riot the corridor burns and the room you are let into has a hoard lying open. Grates and your night-locked cell door can be forced with a slat, pipe or shiv.
While you are away the cage still comes, and your cellmate takes from it. Locked out at night? Force your door, or wait.
The service shaft leads up (exhausting) or down (easy, leaner) to another cell. A cellmate who trusts your halves promise comes along.
Prison size (30 / 50 / 75 / 100 floors) is chosen in Settings when starting a new run.

## Factions

Five groups hold the floors: Gatherers, Ration Council, Protectors, Deep Cult and Free Ones. Their mark is painted in the corridor and their people wear their colour.
Outside the cell you meet a trader, a guard and a wanderer. Talk, barter (select a bag slot first), give, pay a toll or refuse it, or attack.
Each faction remembers how you treat its people: enemies attack on sight, friends hand you things and leave your cage alone.
Power shifts day by day and floors change hands. Your standing with each faction is listed in Settings.

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Art Bible](docs/ART_BIBLE.md)
- [Roadmap and status](docs/ROADMAP.md)
