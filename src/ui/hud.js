// DOM HUD: four bars, clock, bag grid, one item card, contextual action buttons.
import { ITEMS, isConsumable } from '../data/items.js';
import { INVENTORY } from '../data/config.js';
import { inCell } from '../systems/floorgen.js';
import { totalWeight } from '../systems/inventory.js';
import { staminaCap } from '../systems/survival.js';
import { itemIcon } from '../render/items.js';
import { MOVES, DODGE } from '../data/combat.js';

const $ = (id) => document.getElementById(id);
const svg = (body, color) => `<svg viewBox="0 0 24 24" fill="${color}" aria-hidden="true">${body}</svg>`;
const VITALS = [
  ['health', '#d0524a', '<path d="M12 21C4 15 2 11.5 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3.500-2 7-10 13z"/>'],
  ['hunger', '#d69a45', '<path d="M2 11h20c0 5-4 9-10 9S2 16 2 11zm5-8c2 2-1 3 1 5H6c-2-2 1-3-1-5zm6 0c2 2-1 3 1 5h-2c-2-2 1-3-1-5z"/>'],
  ['thirst', '#55a9d1', '<path d="M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z"/>'],
  ['stamina', '#b9c35c', '<path d="M13 2 4 14h6l-1 8 10-13h-6z"/>'],
];
const INJURY = {
  bleed: ['<path d="M9 2s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11zm10 9s3 3.500 3 5.500a3 3 0 0 1-6 0c0-2 3-5.500 3-5.500z"/>', '#e0453a'],
  arm: ['<path d="M4 20 8 10l5-6 4 1-1 4-3 1-1 3 7 1 1 5-9 1-3-3-1 4z"/>', '#e3a54a'],
  leg: ['<path d="M8 2h6l-1 8 2 7 6 2v3H11l-2-9z"/>', '#e3a54a'],
  head: ['<path d="M12 2a9 9 0 0 0-6 16v4h9v-3h4v-5l2-1-2-3c0-5-3-8-7-8zm1 4-3 5h3l-2 6 6-7h-3l2-4z"/>', '#c9b3e8'],
};
const GEAR = svg('<path d="M10 2h4l.5 3 2 1 2.800-1.500 2 3.500-2.300 2v3l2.300 2-2 3.500-2.800-1.500-2 1-.5 3h-4l-.5-3-2-1-2.800 1.500-2-3.500 2.300-2v-3l-2.300-2 2-3.500 2.800 1.500 2-1zm2 6.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>', '#e9e3c9');

export class Hud {
  constructor({ t, onUse, onDrop, onEquip, onBandage, onCraft, onSettings, onMove, onThrow, onMap, onCraftMenu }) {
    Object.assign(this, { t, onUse, onDrop, onEquip, onBandage, onCraft, onMove, onThrow });
    this.chestOpen = false;
    this.dragged = false;
    this.selected = null;
    $('vitals').innerHTML = VITALS.map(([k, color, icon]) =>
      `<div class="vital" data-k="${k}">${svg(icon, color)}<div class="track"><div class="fill" style="background:${color}"></div></div></div>`).join('');
    $('gear').innerHTML = GEAR;
    $('map').innerHTML = svg('<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zm7 0v13l4 1.3V6.300z"/>', '#e9e3c9');
    $('map').addEventListener('click', onMap);
    $('craft').innerHTML = svg('<path d="M14 3l7 7-3 3-2-2-9 10-4-4 10-9-2-2z"/>', '#e9e3c9');
    $('craft').addEventListener('click', onCraftMenu);
    $('gear').addEventListener('click', onSettings);
    this.cache = {};
    this.queue = [];
    this.showing = null;
  }

  reset() {
    this.selected = null;
    this.chestOpen = false;
    this.cache = {};
    this.queue = [];
    this.showing = null;
    clearTimeout(this.queueTimer);
    for (const id of ['say', 'toast', 'bubble']) $(id).classList.remove('on');
  }

  // Only touch the DOM when the content changed, so buttons stay clickable.
  once(key, value, render) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    render();
  }

  select(i, state) {
    this.selected = state.inventory[i] && this.selected !== i ? i : null;
  }

  update(state) {
    const { body, inventory, clock } = state;
    const T = this.t();
    for (const [k] of VITALS) {
      const el = document.querySelector(`[data-k="${k}"]`);
      el.title = T.ui[k];
      el.querySelector('.fill').style.width = `${body[k]}%`;
      el.classList.toggle('low', k === 'stamina' ? body.stamina < 15 && staminaCap(body) < 60 : body[k] < 25);
    }
    const h = Math.floor(clock.hour);
    const m = Math.floor((clock.hour - h) * 6) * 10;
    const time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    $('craft').setAttribute('aria-label', T.action.craft_menu);
    $('map').hidden = inCell(state);
    $('map').setAttribute('aria-label', T.action.map);
    this.once('clock', `${clock.day}${time}${state.floor}${state.room}${T.ui.day}`, () => {
      $('clock').innerHTML = `<b>${time}</b><span>${T.ui.day} ${clock.day} · ${T.ui.floor} ${state.floor}${state.room && state.room !== 'cell' ? ` · ${T.room[state.room]}` : ''}</span>${state.endless ? `<span class="endless">${T.ui.endlessShort} · ${T.ui.movesIn(Math.max(0, state.moveDay - clock.day))}</span>` : ''}`;
      $('gear').setAttribute('aria-label', T.ui.settings);
    });

    if (this.selected !== null && !inventory[this.selected]) this.selected = null;
    const sig = JSON.stringify([inventory.map((s) => s && [s.id, s.qty, s.equipped, s.dur, s.fresh === null ? 1 : s.fresh === 0 ? 0 : s.fresh < 0.25 ? 2 : 1]), this.selected, T.ui.day, this.chestOpen]);
    this.once('bag', sig, () => this.renderBag(state, T));
    $('chest').hidden = !this.chestOpen;
    if (this.chestOpen) {
      const inside = JSON.stringify([state.chest.map((s) => s && [s.id, s.qty, s.dur, s.fresh === 0]), T.ui.day]);
      this.once('chest', inside, () => this.renderChest(state, T));
    }
  }

  // One slot of the bag or the chest. A short press is a tap; moving while held drags it.
  slot(where, s, i, T, onTap) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `slot${s ? '' : ' empty'}${where === 'bag' && this.selected === i ? ' selected' : ''}${s?.equipped ? ' equipped' : ''}`;
    b.dataset.slot = i;
    b.dataset.where = where;
    if (!s) return b;
    const label = s.fresh === 0 ? `${T.item[s.id]} (${T.spoiled})` : T.item[s.id];
    b.innerHTML = `<img alt="" draggable="false" src="${itemIcon(s.id, s.fresh)}"><span class="name">${label}</span>${s.qty > 1 ? `<span class="qty">${s.qty}</span>` : ''}${s.dur ? `<span class="dur"><i style="width:${(100 * s.dur) / ITEMS[s.id].durability}%"></i></span>` : ''}`;
    b.title = label;
    b.addEventListener('click', () => !this.dragged && onTap());
    b.addEventListener('pointerdown', (e) => e.button <= 0 && this.drag(e, [where, i], s));
    return b;
  }

  drag(start, from, item) {
    let ghost = null;
    this.dragged = false;
    const move = (e) => {
      if (e.pointerId !== start.pointerId) return;
      if (!ghost) {
        if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 9) return;
        this.dragged = true;
        ghost = document.createElement('img');
        ghost.id = 'ghost';
        ghost.alt = '';
        ghost.src = itemIcon(item.id, item.fresh);
        document.body.append(ghost);
      }
      ghost.style.left = `${e.clientX}px`;
      ghost.style.top = `${e.clientY}px`;
    };
    const end = (e) => {
      if (e.pointerId !== start.pointerId) return;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      if (!ghost) return;
      ghost.remove();
      setTimeout(() => (this.dragged = false), 0); // swallow the click that ends a drag
      if (e.type === 'pointercancel') return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const slot = under?.closest('[data-where]');
      if (slot) return this.onMove(from, [slot.dataset.where, Number(slot.dataset.slot)]);
      if (from[0] === 'bag' && under?.id === 'stage') this.onThrow(from[1], e.clientX, e.clientY);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }

  renderChest(state, T) {
    const head = document.createElement('header');
    head.innerHTML = `<b>${T.chest.title}</b><span>${T.chest.help}</span><button type="button">${T.chest.close}</button>`;
    head.querySelector('button').addEventListener('click', () => (this.chestOpen = false));
    const grid = document.createElement('div');
    grid.className = 'grid';
    grid.append(...state.chest.map((s, i) => this.slot('chest', s, i, T, () => this.onMove(['chest', i], ['bag']))));
    $('chest').replaceChildren(head, grid);
  }

  renderBag(state, T) {
    const { inventory } = state;
    const label = (s) => (s.fresh === 0 ? `${T.item[s.id]} (${T.spoiled})` : T.item[s.id]);
    $('bag').replaceChildren(...inventory.map((s, i) => this.slot('bag', s, i, T, () => {
      if (this.chestOpen) return this.onMove(['bag', i], ['chest']);
      this.select(i, state);
      this.update(state);
    })));
    $('weight').textContent = `${totalWeight(inventory).toFixed(1)} / ${INVENTORY.maxWeight} ${T.ui.weight}`;

    const card = $('card');
    const s = this.selected === null || this.chestOpen ? null : inventory[this.selected];
    card.hidden = !s;
    if (!s) return card.replaceChildren();
    card.innerHTML = `<img alt="" src="${itemIcon(s.id, s.fresh)}"><strong>${label(s)}</strong><div class="row"></div>`;
    const row = card.querySelector('.row');
    const button = (text, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', fn);
      row.append(b);
    };
    const kind = ITEMS[s.id].kind;
    if (isConsumable(s.id)) button(T.action[kind === 'water' ? 'drink' : kind === 'medicine' ? 'use' : 'eat'], () => this.onUse(this.selected));
    if (kind === 'weapon') button(T.action[s.equipped ? 'unequip' : 'equip'], () => this.onEquip(this.selected));
    if (kind === 'cloth') button(T.action.bandage, () => this.onBandage(this.selected));
    const has = (id) => inventory.some((x) => x?.id === id);
    if ((s.id === 'tin' || s.id === 'cloth') && has('tin') && has('cloth')) button(T.action.craft, () => this.onCraft());
    button(T.action.drop, () => this.onDrop(this.selected));
  }

  // Injuries show as small icons beside the bars, only while you have them.
  injuries(injuries) {
    const active = Object.keys(INJURY).filter((k) => injuries[k] > 0);
    this.once('injuries', active.join(), () => {
      $('injuries').innerHTML = active.map((k) => `<span data-injury="${k}">${svg(INJURY[k][0], INJURY[k][1])}</span>`).join('');
    });
  }

  // prompt: { x, y, actions: [{ label, run }] } in screen pixels, or null.
  prompts(prompt) {
    const el = $('prompts');
    el.hidden = !prompt;
    if (!prompt) return;
    this.once('prompts', prompt.key, () => {
      el.replaceChildren(...prompt.actions.map((a, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = `${i < 2 && prompt.keys !== false ? `<kbd>${i ? 'Q' : 'E'}</kbd>` : ''}${a.label}`;
        b.addEventListener('click', a.run);
        return b;
      }));
    });
    // Words during a fight sit well away from the fight buttons.
    el.classList.toggle('parley', !!prompt.parley);
    if (prompt.parley) {
      el.classList.remove('below');
      el.style.left = '';
      el.style.top = `${Math.max($('top').getBoundingClientRect().bottom, $('vitals').getBoundingClientRect().bottom) + 8}px`;
      return;
    }
    const half = el.offsetWidth / 2 + 6;
    el.style.left = `${Math.max(half, Math.min(innerWidth - half, prompt.x))}px`;
    el.classList.toggle('below', !!prompt.below);
    // Stay clear of the top HUD, the bag and the errand note sitting on it.
    const job = $('job');
    const bagTop = job.hidden ? $('bag').getBoundingClientRect().top : job.getBoundingClientRect().top;
    el.style.top = `${prompt.below ? Math.min(prompt.y, bagTop - el.offsetHeight - 6) : Math.max(120, prompt.y)}px`;
  }

  flash(id, html, ms) {
    const el = $(id);
    el.innerHTML = html;
    el.classList.add('on');
    clearTimeout(this[`${id}Timer`]);
    this[`${id}Timer`] = setTimeout(() => el.classList.remove('on'), ms);
  }

  // Toasts queue, so one event never hides another.
  toast(text, items = []) {
    const html = `${text}${items.map((id) => `<img alt="${this.t().item[id]}" title="${this.t().item[id]}" src="${itemIcon(id)}">`).join('')}`;
    if (this.queue.at(-1) === html || this.showing === html) return;
    this.queue.push(html);
    if (!this.showing) this.nextToast();
  }

  nextToast() {
    this.showing = this.queue.shift() ?? null;
    if (!this.showing) return;
    this.flash('toast', this.showing, 1700);
    this.queueTimer = setTimeout(() => this.nextToast(), 2000);
  }

  // The cellmate's words float above their head.
  bubble(at, text) {
    const el = $('bubble');
    if (text !== undefined) {
      el.textContent = text;
      el.classList.add('on');
      clearTimeout(this.bubbleTimer);
      this.bubbleTimer = setTimeout(() => el.classList.remove('on'), 3200);
    }
    if (!at) return;
    const half = el.offsetWidth / 2 + 6;
    el.style.left = `${Math.max(half, Math.min(innerWidth - half, at.x))}px`;
    el.style.top = `${Math.max(110, at.y)}px`;
  }

  // Both sides of a barter, as pictures.
  offer(offer) {
    const el = $('offer');
    el.hidden = !offer;
    if (!offer) return;
    const T = this.t();
    this.once('offer', `${offer.give}${offer.take}${offer.fresh}${T.ui.day}`, () => {
      const side = (id, fresh) => `<figure><img alt="" src="${itemIcon(id, fresh)}"><figcaption>${fresh === 0 ? `${T.item[id]} (${T.spoiled})` : T.item[id]}</figcaption></figure>`;
      el.innerHTML = `${side(offer.give, null)}<span>⇄</span>${side(offer.take, offer.fresh)}`;
    });
  }

  // A thought hangs over your own head for a few seconds.
  think(text, at) {
    const el = $('thought');
    if (text !== undefined) {
      clearTimeout(this.thoughtTimer);
      if (text) el.textContent = text;
      el.classList.toggle('on', !!text);
      if (text) this.thoughtTimer = setTimeout(() => el.classList.remove('on'), 4200);
    }
    if (!at) return;
    const half = el.offsetWidth / 2 + 6;
    el.style.left = `${Math.min(innerWidth - half, Math.max(half, at.x))}px`;
    let top = at.y;
    // Someone talking right there goes first: the thought sits above their words.
    const spoken = $('bubble');
    if (spoken.classList.contains('on')) {
      const b = spoken.getBoundingClientRect();
      if (b.left < at.x + half && b.right > at.x - half && b.top < top && b.bottom > top - el.offsetHeight) top = b.top - 6;
    }
    el.style.top = `${Math.max(el.offsetHeight + 6, top)}px`;
  }

  say(text) {
    this.flash('say', text, 3400);
  }
}
