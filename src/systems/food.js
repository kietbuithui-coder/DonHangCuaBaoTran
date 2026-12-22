import { ITEMS } from '../data/items.js';

const clamp = (v) => Math.max(0, Math.min(100, v));

// Apply one consumed unit to the body. Returns { sickened, cured }.
export function consume(body, { id, fresh }, rng) {
  const def = ITEMS[id];
  if (def.kind === 'medicine') {
    const cured = body.sick > 0;
    body.sick = 0;
    body.health = clamp(body.health + def.heal);
    for (const k of ['arm', 'leg', 'head']) body.injuries[k] /= 2;
    return { sickened: false, cured };
  }
  const spoiled = fresh === 0;
  body.hunger = clamp(body.hunger + def.hunger * (spoiled ? 0.5 : 1));
  body.thirst = clamp(body.thirst + def.thirst);
  const risk = spoiled ? 0.75 : def.risk + (fresh !== null && fresh < 0.2 ? 0.2 : 0);
  const sickened = risk > 0 && rng() < risk;
  if (sickened) body.sick = Math.min(36, body.sick + (spoiled ? 18 : 12));
  return { sickened, cured: false };
}
