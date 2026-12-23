import { canFullscreen, toggleFullscreen } from './screen.js';
import { itemIcon } from '../render/items.js';
import { STORY, ENDING_IDS, FRAGMENTS } from '../data/story.js';
import { holderOf, standing } from '../systems/factions.js';
import { rankOf, RANK_AT } from '../systems/membership.js';
// Settings (pauses the game) and the death screen. Everything wordy lives here, not in the HUD.
const overlay = () => document.getElementById('overlay');
const panel = () => document.getElementById('panel');

export const isOpen = () => !overlay().hidden;
export const closeMenu = () => (overlay().hidden = true);

const range = (key, label, v) => `<label>${label}<input type="range" data-set="${key}" min="0" max="1" step="0.05" value="${v}"></label>`;
const size = (key, label, v) => `<label>${label}<input type="range" data-set="${key}" min="0.7" max="1.6" step="0.05" value="${v}"></label>`;
const check = (key, label, v) => `<label>${label}<input type="checkbox" data-set="${key}" ${v ? 'checked' : ''}></label>`;
const option = (value, text, current) => `<option value="${value}" ${value === current ? 'selected' : ''}>${text}</option>`;

export function openSettings({ T, settings, state, meta, persistent, onChange, onNewRun, onResume, onHelp }) {
  const u = T.ui;
  const story = STORY[settings.lang] ?? STORY.vi;
  const journal = [...state.notes].sort((a, b) => a - b).map((i) => `<p class="scrap">${i + 1}. ${story.fragments[i]}</p>`).join('');
  panel().innerHTML = `
    <h1>${u.settings}</h1>
    <p>${story.ui.goal}</p>
    <details><summary>${story.ui.journal} (${state.notes.length}/${FRAGMENTS}) · ${story.ui.seen} ${meta.endings?.length ?? 0}/${ENDING_IDS.length}</summary>${journal}${(meta.endings ?? []).map((id) => `<p><b>${story.endings[id][0]}</b></p>`).join('')}</details>
    <p>${state.character.name} · ${state.character.age} · Seed ${state.seed}</p>
    <p>${state.member ? `${u.member} ${T.faction[state.member]} · ${u.ranks[rankOf(state)]}${rankOf(state) < 2 ? ` (${state.deeds}/${RANK_AT[rankOf(state) + 1]})` : ''}<br>` : ''}${u.holder} ${T.faction[holderOf(state)]}<br>${Object.keys(state.factions).map((id) => `${T.faction[id]}: ${T.standing[standing(state, id)]}`).join(' · ')}</p>
    ${range('master', u.master, settings.master)}${range('music', u.music, settings.music)}${range('sfx', u.sfx, settings.sfx)}
    ${check('guide', T.help.toggle, settings.guide)}${check('effects', u.effects, settings.effects)}${check('largeText', u.textSize, settings.largeText)}
    ${size('buttonSize', u.buttonSize, settings.buttonSize)}
    ${canFullscreen() ? `<div class="row"><button type="button" id="panel-full">${u.fullscreen}</button></div>` : `<p>${u.addToHome}</p>`}
    <label>${u.language}<select data-set="lang">${option('vi', 'Tiếng Việt', settings.lang)}${option('en', 'English', settings.lang)}</select></label>
    <p>${u.controls}</p>
    ${persistent ? '' : `<p>${u.saveFail}</p>`}
    <hr>
    <label>${u.seed}<input id="new-seed" maxlength="24" placeholder="${u.randomize}"></label>
    <label>${u.size}<select id="new-size">${[30, 50, 75, 100].map((n) => option(n, `${n} ${u.floors}`, state.size)).join('')}</select></label>
    <label>${u.startFloor}<input id="new-floor" type="number" min="1" max="100" placeholder="${u.randomize}"></label>
    <label>${u.endless}<input id="new-endless" type="checkbox" ${state.endless ? 'checked' : ''}></label>
    <label>${u.difficulty}<select data-set="difficulty">${['gentle', 'standard', 'harsh'].map((d) => option(d, u[d], settings.difficulty)).join('')}</select></label>
    <p>${u.newWarn}</p>
    <div class="row"><button type="button" id="help">${T.help.open}</button><button type="button" id="new-run">${u.newRun}</button><button type="button" id="resume">${u.resume}</button></div>`;
  overlay().hidden = false;
  for (const el of panel().querySelectorAll('[data-set]')) {
    el.addEventListener('input', () => {
      const value = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      onChange(el.dataset.set, value);
    });
  }
  panel().querySelector('#new-run').addEventListener('click', () => {
    onNewRun({ seed: panel().querySelector('#new-seed').value.trim() || undefined, floor: Number(panel().querySelector('#new-floor').value) || undefined, size: Number(panel().querySelector('#new-size').value), endless: panel().querySelector('#new-endless').checked });
  });
  panel().querySelector('#panel-full')?.addEventListener('click', () => toggleFullscreen());
  panel().querySelector('#help').addEventListener('click', onHelp);
  panel().querySelector('#resume').addEventListener('click', onResume);
  panel().querySelector('#resume').focus();
}

export function openDeath({ T, state, meta, onNewRun }) {
  const u = T.ui;
  panel().innerHTML = `
    <h1>${u.dead}</h1>
    <p>${state.character.name} · ${state.character.age} · ${u.floor} ${state.floor} · Seed ${state.seed}</p>
    <div class="big">${T.cause[state.dead.cause]}</div>
    <p>${u.survived} ${state.dead.days} ${u.days} · ${u.best}: ${state.endless ? `${meta.bestEndless ?? 0} (${u.endlessShort})` : meta.bestDays}</p>
    <p>${u.record(state.kills, state.notes.length, state.thread)}</p>
    <h2>${u.board}</h2>
    <ol class="board">${(meta.records ?? []).map((r) => `<li>${r.days} ${u.days} · ${u.floor} ${r.floor}/${r.size}${r.endless ? ` · ${u.endlessShort}` : ''}${T.cause[r.how] ? ` · ${T.cause[r.how]}` : ''}</li>`).join('')}</ol>
    <div class="row"><button type="button" id="new-run">${u.again}</button></div>`;
  overlay().hidden = false;
  panel().querySelector('#new-run').addEventListener('click', () => onNewRun({ size: state.size, endless: state.endless }));
}

// Drawn rather than typed: not every device has these shapes in its font.
const SHAPES = {
  '●': '<circle cx="12" cy="12" r="9"/>', '▲': '<path d="M12 3l10 18H2z"/>', '■': '<rect x="4" y="4" width="16" height="16"/>',
  '★': '<path d="M12 2l3 7h7l-5.500 4.500L18.500 21 12 16.500 5.500 21l2-7.500L2 9h7z"/>', '◆': '<path d="M12 2l9 10-9 10-9-10z"/>',
};
const shape = (m) => `<svg class="glyph" viewBox="0 0 24 24" role="img" aria-label="${m}">${SHAPES[m]}</svg>`;

// A coded lock. The game is paused while you think.
export function openPuzzle({ T, puzzle, note, onAnswer, onPress, onClose }) {
  const u = T.puzzle;
  const clue = ({ guess, exact, near }) => {
    const parts = [exact && `${exact} ${u.exact}`, near && `${near} ${u.near}`].filter(Boolean);
    return `<li><b>${[...guess].join(' ')}</b><span>${parts.join(' · ') || u.none}</span></li>`;
  };
  const body = {
    code: () => `<ul class="clues">${puzzle.clues.map(clue).join('')}</ul>`,
    sequence: () => `<div class="big">${puzzle.terms.join(', ')}, ?</div>`,
    lights: () => `<div class="breakers">${puzzle.lights.map((on, i) => `<button type="button" data-cell="${i}" class="${on ? 'on' : ''}" aria-pressed="${on}">${on ? '●' : '○'}</button>`).join('')}</div>`,
    order: () => `<ul class="clues">${puzzle.clues.map((c) => `<li><span>${c.type === 'not' ? u.not(shape(c.a), c.at + 1) : u[c.type](shape(c.a), shape(c.b))}</span></li>`).join('')}</ul>
      <output id="picked">${Array(puzzle.marks.length).fill('·').join(' ')}</output>
      <div class="marks">${puzzle.marks.map((m) => `<button type="button" data-mark="${m}">${shape(m)}</button>`).join('')}<button type="button" data-mark="">${u.clear}</button></div>`,
  }[puzzle.kind]();
  const typed = puzzle.kind === 'code' || puzzle.kind === 'sequence';
  panel().innerHTML = `
    <h1>${u[puzzle.kind]}</h1>
    <p>${u[`${puzzle.kind}Help`]}</p>
    ${body}
    ${typed ? `<input id="answer" inputmode="numeric" autocomplete="off" maxlength="${puzzle.length ?? 8}" aria-label="${u[puzzle.kind]}">` : puzzle.kind === 'lights' ? `<p>${u.presses}: ${puzzle.limit - puzzle.used}</p>` : ''}
    ${note ? `<p class="alarm" role="alert">${note}</p>` : ''}
    <p>${u.tries}: ${puzzle.left} · ${u.warn}</p>
    <div class="row"><button type="button" id="leave">${u.leave}</button>${typed ? `<button type="button" id="submit">${u.submit}</button>` : ''}</div>`;
  overlay().hidden = false;
  panel().querySelector('#leave').addEventListener('click', onClose);
  for (const b of panel().querySelectorAll('[data-cell]')) b.addEventListener('click', () => onPress(Number(b.dataset.cell)));
  let picked = '';
  for (const b of panel().querySelectorAll('[data-mark]')) {
    b.addEventListener('click', () => {
      const mark = b.dataset.mark;
      picked = mark ? (picked.includes(mark) ? picked : picked + mark) : '';
      panel().querySelector('#picked').innerHTML = puzzle.marks.map((_, i) => (picked[i] ? shape(picked[i]) : '·')).join(' ');
      if (picked.length === puzzle.marks.length) onAnswer(picked);
    });
  }
  if (!typed) return;
  const input = panel().querySelector('#answer');
  const send = () => input.value.trim() && onAnswer(input.value);
  panel().querySelector('#submit').addEventListener('click', send);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && send());
  input.focus();
}

export function openNote({ lang, index, onClose }) {
  const story = STORY[lang] ?? STORY.vi;
  panel().innerHTML = `
    <h1>${story.ui.note} ${index + 1}/${FRAGMENTS}</h1>
    <p class="scrap">${story.fragments[index]}</p>
    <div class="row"><button type="button" id="resume">${story.ui.close}</button></div>`;
  overlay().hidden = false;
  panel().querySelector('#resume').addEventListener('click', onClose);
}

export function openCrossroads({ lang, where, endings, onChoose, onClose }) {
  const story = STORY[lang] ?? STORY.vi;
  panel().innerHTML = `
    <h1>${story.ui[`${where}Title`]}</h1>
    <p>${story.ui.warn}</p>
    ${endings.map((e) => `<button type="button" data-ending="${e.id}" ${e.open ? '' : 'disabled'}>${e.open ? story.endings[e.id][0] : `??? — ${story.locked[e.id]}`}</button>`).join('')}
    <div class="row"><button type="button" id="resume">${story.ui.back}</button></div>`;
  overlay().hidden = false;
  for (const b of panel().querySelectorAll('[data-ending]')) b.addEventListener('click', () => onChoose(b.dataset.ending));
  panel().querySelector('#resume').addEventListener('click', onClose);
}

export function openEnding({ T, lang, state, onNewRun }) {
  const story = STORY[lang] ?? STORY.vi;
  const [title, text] = story.endings[state.ended.id];
  panel().innerHTML = `
    <h1>${story.ui.ending}</h1>
    <div class="big">${title}</div>
    <p class="scrap">${text}</p>
    <p>${state.character.name} · ${T.ui.survived} ${state.ended.days} ${T.ui.days} · Seed ${state.seed}</p>
    <div class="row"><button type="button" id="new-run">${T.ui.newRun}</button></div>`;
  overlay().hidden = false;
  panel().querySelector('#new-run').addEventListener('click', () => onNewRun({ size: state.size }));
}

const picture = (T, id, extra = '') => `<img class="thing" alt="${T.item[id]}" title="${T.item[id]}" src="${itemIcon(id)}">${extra}`;

function open(html, handlers) {
  panel().innerHTML = html;
  overlay().hidden = false;
  for (const [selector, fn] of Object.entries(handlers)) for (const el of panel().querySelectorAll(selector)) el.addEventListener('click', () => fn(el.dataset));
}

export function openHelp({ T, onClose }) {
  const u = T.help;
  open(`<h1>${u.title}</h1><dl class="help">${u.lines.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl><div class="row"><button type="button" id="resume">${u.start}</button></div>`, { '#resume': onClose });
}

export function openLock({ T, lock, note, onPin, onClose }) {
  const u = T.lock;
  open(`<h1>${u.title}</h1><p>${u.help}</p>
    <div class="pins">${Array.from({ length: lock.pins }, (_, i) => `<button type="button" data-pin="${i}" class="${lock.set.includes(i) ? 'on' : ''}" ${lock.set.includes(i) ? 'disabled' : ''}>${u.pin} ${i + 1}</button>`).join('')}</div>
    <p>${u.pick}: ${'▮'.repeat(lock.pick)} · ×${lock.picks}</p>
    ${note ? `<p class="alarm" role="alert">${note}</p>` : ''}
    <div class="row"><button type="button" id="leave">${u.leave}</button></div>`,
  { '[data-pin]': (d) => onPin(Number(d.pin)), '#leave': onClose });
}

export function openCraft({ T, recipes, count, can, onMake, onClose }) {
  const u = T.craft;
  open(`<h1>${u.title}</h1><p>${u.help}</p>
    <ul class="recipes">${recipes.map((r) => `<li>${picture(T, r.gives)}<span><b>${T.item[r.gives]}</b><small>${u.uses[r.gives]}${r.stove ? ` (${u.stove})` : ''}</small><small>${Object.entries(r.needs).map(([id, n]) => `${T.item[id]} ${count(id)}/${n}`).join(' · ')}</small></span><button type="button" data-make="${r.gives}" ${can(r) ? '' : 'disabled'}>${u.make}</button></li>`).join('')}</ul>
    <div class="row"><button type="button" id="leave">${u.close}</button></div>`,
  { '[data-make]': (d) => onMake(d.make), '#leave': onClose });
}

export function openHides({ T, bag, hides, risk, next, selected, onSelect, onMove, onClose }) {
  const u = T.hides;
  const cell = (item, data, on = '') => `<button type="button" class="slot${on}" ${item ? data : 'disabled'}>${item ? picture(T, item.id, item.qty > 1 ? `<i>×${item.qty}</i>` : '') : ''}</button>`;
  open(`<h1>${u.title}</h1><p>${u.help}</p><p>${u.next(next)}${hides.panel ? ` ${u.panel}.` : ''}</p>
    ${Object.entries(hides.spots).map(([spot, slots]) => `<div class="spot"><button type="button" data-spot="${spot}">${u[spot]}<small>${u.risk} ${Math.round(risk(spot) * 100)}%</small></button>${slots.map((it, i) => cell(it, `data-take="${spot}" data-i="${i}"`)).join('')}</div>`).join('')}
    <p>${u.bag}</p><div class="spot">${bag.map((it, i) => cell(it, `data-bag="${i}"`, i === selected ? ' selected' : '')).join('')}</div>
    <div class="row"><button type="button" id="leave">${u.close}</button></div>`,
  {
    '[data-bag]': (d) => onSelect(Number(d.bag)),
    '[data-spot]': (d) => selected !== null && onMove(['bag', selected], d.spot),
    '[data-take]': (d) => onMove([d.take, Number(d.i)]),
    '#leave': onClose,
  });
}

// A search and a strange happening cannot be dismissed: you have to answer.
export function openInspection({ T, name, mood, price, choices, onChoose }) {
  const u = T.inspect;
  open(`<h1>${u.title}</h1><p class="scrap">${name}: “${u.greet[mood]}”</p><p>${u.text}</p><div class="choices">${choices.map((c) => `<button type="button" data-choice="${c}">${u[c]}${c === 'bribe' ? ` ${u.price(price)}` : ''}</button>`).join('')}</div>`,
    { '[data-choice]': (d) => onChoose(d.choice) });
}

export function openEncounter({ T, text, choices, onChoose }) {
  const u = T.encounter;
  open(`<h1>${text.title}</h1><p class="scrap">${text.text}</p><div class="choices">${choices.map((c) => `<button type="button" data-choice="${c.id}" ${c.open ? '' : 'disabled'}>${text[c.id]}${c.cost ? `<small>${u.cost[typeof c.cost === 'number' ? 'stamina' : c.cost] ?? u.costItem(T.item[c.cost])}</small>` : ''}</button>`).join('')}</div>`,
    { '[data-choice]': (d) => onChoose(d.choice) });
}

export function openResult({ T, title, text, label, items, onClose }) {
  const tally = items.reduce((m, id) => ({ ...m, [id]: (m[id] ?? 0) + 1 }), {});
  open(`<h1>${title}</h1><p>${text}</p>${items.length ? `<p>${label}</p><p>${Object.entries(tally).map(([id, n]) => picture(T, id, n > 1 ? `×${n}` : '')).join(' ')}</p>` : ''}
    <div class="row"><button type="button" id="leave">${T.encounter.ok}</button></div>`,
  { '#leave': onClose });
}

// Only what you have seen: rooms you stood in, and the doors leading out of them.
export function openMap({ T, state, rooms, onClose }) {
  const u = T.map;
  const seen = (id) => id === 'corridor' || state.visited[`${state.floor}:${id}`];
  const lockOf = (from, id, o) => {
    if (o.cellDoor) return '';
    if (o.power) return state.power[state.floor] ? '' : u.locks.power;
    if (!o.locked || state.opened[`${state.floor}:${from}:${id}`]) return '';
    return u.locks[o.puzzle ? 'puzzle' : o.card ? 'card' : 'locked'];
  };
  // A room is on the map if you have been in it, or it lies on the way to one you have.
  const parent = { corridor: null };
  const queue = ['corridor'];
  for (const id of queue) {
    for (const o of Object.values(rooms[id].objects)) {
      if (o.kind !== 'door' || !rooms[o.to] || o.to in parent) continue;
      parent[o.to] = id;
      queue.push(o.to);
    }
  }
  const known = new Set();
  for (const id of Object.keys(rooms)) if (seen(id)) for (let at = id; at; at = parent[at]) known.add(at);
  const done = new Set(['cell']);
  const branch = (id) => {
    done.add(id);
    const here = state.room === id ? ` <em>◀ ${u.here}</em>` : '';
    const children = Object.entries(rooms[id].objects)
      .filter(([, o]) => o.kind === 'door' && !done.has(o.to))
      .map(([door, o]) => {
        const lock = lockOf(id, door, o);
        const tag = lock ? ` <small>🔒 ${lock}</small>` : '';
        return known.has(o.to) ? `<li>${branch(o.to)}${tag}</li>` : `<li><span class="dim">${T.room[o.to]} · ${u.unknown}</span>${tag}</li>`;
      });
    return `<b>${T.room[id]}</b>${here}${children.length ? `<ul>${children.join('')}</ul>` : ''}`;
  };
  const have = ['card', 'fuse'].filter((k) => state.keys[`${state.floor}:${k}`]).map((k) => u[k]);
  if (state.power[state.floor]) have.push(u.power);
  panel().innerHTML = `
    <h1>${u.title} · ${state.floor}</h1>
    <div class="map">${branch('corridor')}</div>
    <p>${have.join(' · ')}</p>
    <div class="row"><button type="button" id="resume">${T.ui.resume}</button></div>`;
  overlay().hidden = false;
  panel().querySelector('#resume').addEventListener('click', onClose);
}
