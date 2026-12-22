import { STORY, ENDING_IDS, FRAGMENTS } from '../data/story.js';
import { holderOf, standing } from '../systems/factions.js';
// Settings (pauses the game) and the death screen. Everything wordy lives here, not in the HUD.
const overlay = () => document.getElementById('overlay');
const panel = () => document.getElementById('panel');

export const isOpen = () => !overlay().hidden;
export const closeMenu = () => (overlay().hidden = true);

const range = (key, label, v) => `<label>${label}<input type="range" data-set="${key}" min="0" max="1" step="0.05" value="${v}"></label>`;
const check = (key, label, v) => `<label>${label}<input type="checkbox" data-set="${key}" ${v ? 'checked' : ''}></label>`;
const option = (value, text, current) => `<option value="${value}" ${value === current ? 'selected' : ''}>${text}</option>`;

export function openSettings({ T, settings, state, meta, persistent, onChange, onNewRun, onResume }) {
  const u = T.ui;
  const story = STORY[settings.lang] ?? STORY.vi;
  const journal = [...state.notes].sort((a, b) => a - b).map((i) => `<p class="scrap">${i + 1}. ${story.fragments[i]}</p>`).join('');
  panel().innerHTML = `
    <h1>${u.settings}</h1>
    <p>${story.ui.goal}</p>
    <details><summary>${story.ui.journal} (${state.notes.length}/${FRAGMENTS}) · ${story.ui.seen} ${meta.endings?.length ?? 0}/${ENDING_IDS.length}</summary>${journal}${(meta.endings ?? []).map((id) => `<p><b>${story.endings[id][0]}</b></p>`).join('')}</details>
    <p>${state.character.name} · ${state.character.age} · Seed ${state.seed}</p>
    <p>${u.holder} ${T.faction[holderOf(state)]}<br>${Object.keys(state.factions).map((id) => `${T.faction[id]}: ${T.standing[standing(state, id)]}`).join(' · ')}</p>
    ${range('master', u.master, settings.master)}${range('music', u.music, settings.music)}${range('sfx', u.sfx, settings.sfx)}
    ${check('effects', u.effects, settings.effects)}${check('largeText', u.textSize, settings.largeText)}
    <label>${u.language}<select data-set="lang">${option('vi', 'Tiếng Việt', settings.lang)}${option('en', 'English', settings.lang)}</select></label>
    <p>${u.controls}</p>
    ${persistent ? '' : `<p>${u.saveFail}</p>`}
    <hr>
    <label>${u.seed}<input id="new-seed" maxlength="24" placeholder="${u.randomize}"></label>
    <label>${u.size}<select id="new-size">${[30, 50, 75, 100].map((n) => option(n, `${n} ${u.floors}`, state.size)).join('')}</select></label>
    <label>${u.startFloor}<input id="new-floor" type="number" min="1" max="100" placeholder="${u.randomize}"></label>
    <label>${u.difficulty}<select data-set="difficulty">${['gentle', 'standard', 'harsh'].map((d) => option(d, u[d], settings.difficulty)).join('')}</select></label>
    <p>${u.newWarn}</p>
    <div class="row"><button type="button" id="new-run">${u.newRun}</button><button type="button" id="resume">${u.resume}</button></div>`;
  overlay().hidden = false;
  for (const el of panel().querySelectorAll('[data-set]')) {
    el.addEventListener('input', () => {
      const value = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      onChange(el.dataset.set, value);
    });
  }
  panel().querySelector('#new-run').addEventListener('click', () => {
    onNewRun({ seed: panel().querySelector('#new-seed').value.trim() || undefined, floor: Number(panel().querySelector('#new-floor').value) || undefined, size: Number(panel().querySelector('#new-size').value) });
  });
  panel().querySelector('#resume').addEventListener('click', onResume);
  panel().querySelector('#resume').focus();
}

export function openDeath({ T, state, meta, onNewRun }) {
  const u = T.ui;
  panel().innerHTML = `
    <h1>${u.dead}</h1>
    <p>${state.character.name} · ${state.character.age} · ${u.floor} ${state.floor} · Seed ${state.seed}</p>
    <div class="big">${T.cause[state.dead.cause]}</div>
    <p>${u.survived} ${state.dead.days} ${u.days} · ${u.best}: ${meta.bestDays}</p>
    <div class="row"><button type="button" id="new-run">${u.again}</button></div>`;
  overlay().hidden = false;
  panel().querySelector('#new-run').addEventListener('click', () => onNewRun({ size: state.size }));
}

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
  }[puzzle.kind]();
  const typed = puzzle.kind !== 'lights';
  panel().innerHTML = `
    <h1>${u[puzzle.kind]}</h1>
    <p>${u[`${puzzle.kind}Help`]}</p>
    ${body}
    ${typed ? `<input id="answer" inputmode="numeric" autocomplete="off" maxlength="${puzzle.length ?? 8}" aria-label="${u[puzzle.kind]}">` : `<p>${u.presses}: ${puzzle.limit - puzzle.used}</p>`}
    ${note ? `<p class="alarm" role="alert">${note}</p>` : ''}
    <p>${u.tries}: ${puzzle.left} · ${u.warn}</p>
    <div class="row"><button type="button" id="leave">${u.leave}</button>${typed ? `<button type="button" id="submit">${u.submit}</button>` : ''}</div>`;
  overlay().hidden = false;
  panel().querySelector('#leave').addEventListener('click', onClose);
  for (const b of panel().querySelectorAll('[data-cell]')) b.addEventListener('click', () => onPress(Number(b.dataset.cell)));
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
