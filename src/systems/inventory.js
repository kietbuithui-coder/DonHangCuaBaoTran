import { ITEMS } from '../data/items.js';
import { INVENTORY } from '../data/config.js';

// A slot is null or { id, qty, fresh } where fresh is 1 (new) .. 0 (spoiled); null = does not spoil.
// Weapons never stack and also carry { dur, equipped }.
export const createInventory = () => Array(INVENTORY.slots).fill(null);

export const totalWeight = (inv) => inv.reduce((w, s) => w + (s ? ITEMS[s.id].weight * s.qty : 0), 0);

const stackable = (slot, id, fresh) =>
  slot && slot.id === id && slot.qty < INVENTORY.maxStack && ITEMS[id].kind !== 'weapon' && (slot.fresh === null || (slot.fresh > 0) === (fresh > 0));

export function canAdd(inv, id, fresh = null) {
  if (totalWeight(inv) + ITEMS[id].weight > INVENTORY.maxWeight + 1e-9) return false;
  return inv.some((s) => !s || stackable(s, id, fresh));
}

export function addItem(inv, id, fresh = ITEMS[id].spoilHours ? 1 : null, dur = ITEMS[id].durability) {
  if (!canAdd(inv, id, fresh)) return false;
  const i = inv.findIndex((s) => stackable(s, id, fresh));
  if (i >= 0) {
    const s = inv[i];
    if (s.fresh !== null) s.fresh = (s.fresh * s.qty + fresh) / (s.qty + 1);
    s.qty += 1;
  } else {
    inv[inv.findIndex((s) => !s)] = dur ? { id, qty: 1, fresh, dur } : { id, qty: 1, fresh };
  }
  return true;
}

export function removeAt(inv, index) {
  const s = inv[index];
  if (!s) return null;
  const taken = s.dur ? { id: s.id, fresh: s.fresh, dur: s.dur } : { id: s.id, fresh: s.fresh };
  if (--s.qty <= 0) inv[index] = null;
  return taken;
}

export const equippedWeapon = (inv) => inv.find((s) => s?.equipped) ?? null;

export function equip(inv, index) {
  const slot = inv[index];
  if (!slot || ITEMS[slot.id].kind !== 'weapon') return;
  const on = !slot.equipped;
  for (const s of inv) if (s) delete s.equipped;
  if (on) slot.equipped = true;
}

export function spoil(inv, hours) {
  for (const s of inv) if (s && s.fresh !== null) s.fresh = Math.max(0, s.fresh - hours / ITEMS[s.id].spoilHours);
}
