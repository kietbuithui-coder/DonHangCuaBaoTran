// DOM HUD: four bars, clock, bag grid, one item card, contextual action buttons.
import { ITEMS, isConsumable } from '../data/items.js';
import { INVENTORY } from '../data/config.js';
import { totalWeight } from '../systems/inventory.js';
import { staminaCap } from '../systems/survival.js';
import { itemIcon } from '../render/items.js';

const $ = (id) => document.getElementById(id);
const svg = (body, color) => `<svg viewBox="0 0 24 24" fill="${color}" aria-hidden="true">${body}</svg>`;
const VITALS = [
  ['health', '#d0524a', '<path d="M12 21C4 15 2 11.5 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3.500-2 7-10 13z"/>'],
  ['hunger', '#d69a45', '<path d="M2 11h20c0 5-4 9-10 9S2 16 2 11zm5-8c2 2-1 3 1 5H6c-2-2 1-3-1-5zm6 0c2 2-1 3 1 5h-2c-2-2 1-3-1-5z"/>'],
  ['thirst', '#55a9d1', '<path d="M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z"/>'],
  ['stamina', '#b9c35c', '<path d="M13 2 4 14h6l-1 8 10-13h-6z"/>'],
];
const GEAR = svg('<path d="M10 2h4l.5 3 2 1 2.800-1.500 2 3.500-2.300 2v3l2.300 2-2 3.500-2.800-1.500-2 1-.5 3h-4l-.5-3-2-1-2.800 1.500-2-3.500 2.300-2v-3l-2.300-2 2-3.500 2.800 1.500 2-1zm2 6.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>', '#e9e3c9');

export class Hud {
  constructor({ t, onUse, onDrop, onAction, onSettings }) {
    Object.assign(this, { t, onUse, onDrop, onAction });
    this.selected = null;
    $('vitals').innerHTML = VITALS.map(([k, color, icon]) =>
      `<div class="vital" data-k="${k}">${svg(icon, color)}<div class="track"><div class="fill" style="background:${color}"></div></div></div>`).join('');
    $('gear').innerHTML = GEAR;
    $('gear').addEventListener('click', onSettings);
    this.cache = {};
    this.queue = [];
    this.showing = null;
  }

  reset() {
    this.selected = null;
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
    this.once('clock', `${clock.day}${time}${state.floor}${T.ui.day}`, () => {
      $('clock').innerHTML = `<b>${time}</b><span>${T.ui.day} ${clock.day} · ${T.ui.floor} ${state.floor}</span>`;
      $('gear').setAttribute('aria-label', T.ui.settings);
    });

    if (this.selected !== null && !inventory[this.selected]) this.selected = null;
    const sig = JSON.stringify([inventory.map((s) => s && [s.id, s.qty, s.fresh === null ? 1 : s.fresh === 0 ? 0 : s.fresh < 0.25 ? 2 : 1]), this.selected, T.ui.day]);
    this.once('bag', sig, () => this.renderBag(state, T));
  }

  renderBag(state, T) {
    const { inventory } = state;
    const label = (s) => (s.fresh === 0 ? `${T.item[s.id]} (${T.spoiled})` : T.item[s.id]);
    $('bag').replaceChildren(...inventory.map((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `slot${s ? '' : ' empty'}${this.selected === i ? ' selected' : ''}`;
      b.dataset.slot = i;
      if (s) {
        b.innerHTML = `<img alt="" src="${itemIcon(s.id, s.fresh)}"><span class="name">${label(s)}</span>${s.qty > 1 ? `<span class="qty">${s.qty}</span>` : ''}`;
        b.title = label(s);
        b.addEventListener('click', () => {
          this.select(i, state);
          this.update(state);
        });
      }
      return b;
    }));
    $('weight').textContent = `${totalWeight(inventory).toFixed(1)} / ${INVENTORY.maxWeight} ${T.ui.weight}`;

    const card = $('card');
    const s = this.selected === null ? null : inventory[this.selected];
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
    button(T.action.drop, () => this.onDrop(this.selected));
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
        b.innerHTML = `${i < 2 ? `<kbd>${i ? 'Q' : 'E'}</kbd>` : ''}${a.label}`;
        b.addEventListener('click', a.run);
        return b;
      }));
    });
    const half = el.offsetWidth / 2 + 6;
    el.style.left = `${Math.max(half, Math.min(innerWidth - half, prompt.x))}px`;
    el.classList.toggle('below', !!prompt.below);
    // Stay clear of the top HUD and the bag.
    const bagTop = $('bag').getBoundingClientRect().top;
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

  say(text) {
    this.flash('say', text, 3400);
  }
}
