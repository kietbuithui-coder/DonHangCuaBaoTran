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

export const createChest = () => Array(INVENTORY.chestSlots).fill(null);

// Move a whole stack between two sets of slots (bag, chest). With no target slot it finds a place.
// Returns how many units moved; a bag (maxWeight) takes only what it can carry.
export function moveStack(src, from, dst, to = null, maxWeight = Infinity, srcMaxWeight = Infinity) {
  const a = src[from];
  if (!a || (src === dst && from === to)) return 0;
  if (to === null) to = dst.findIndex((s) => stackable(s, a.id, a.fresh));
  if (to < 0) to = dst.findIndex((s) => !s);
  if (to < 0) return 0;
  const b = dst[to];
  const room = () => (src === dst ? Infinity : maxWeight - totalWeight(dst));
  if (b && !stackable(b, a.id, a.fresh)) {
    // Different things trade places, if both sides can take the weight.
    const gain = ITEMS[a.id].weight * a.qty - ITEMS[b.id].weight * b.qty;
    if (gain > room() + 1e-9) return 0;
    if (src !== dst && -gain > srcMaxWeight - totalWeight(src) + 1e-9) return 0;
    src[from] = b;
    dst[to] = a;
    if (src !== dst) { delete a.equipped; delete b.equipped; }
    return a.qty;
  }
  const fit = Math.floor((room() + 1e-9) / ITEMS[a.id].weight);
  const n = Math.min(a.qty, b ? INVENTORY.maxStack - b.qty : a.qty, fit);
  if (n <= 0) return 0;
  if (b) {
    if (b.fresh !== null) b.fresh = (b.fresh * b.qty + a.fresh * n) / (b.qty + n);
    b.qty += n;
  } else {
    dst[to] = { ...a, qty: n };
    if (src !== dst) delete dst[to].equipped;
  }
  a.qty -= n;
  if (!a.qty) src[from] = null;
  return n;
}
