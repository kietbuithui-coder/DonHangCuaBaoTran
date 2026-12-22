import { holderOf, standing } from '../systems/factions.js';
// Settings (pauses the game) and the death screen. Everything wordy lives here, not in the HUD.
const overlay = () => document.getElementById('overlay');
const panel = () => document.getElementById('panel');

export const isOpen = () => !overlay().hidden;
export const closeMenu = () => (overlay().hidden = true);

const range = (key, label, v) => `<label>${label}<input type="range" data-set="${key}" min="0" max="1" step="0.05" value="${v}"></label>`;
const check = (key, label, v) => `<label>${label}<input type="checkbox" data-set="${key}" ${v ? 'checked' : ''}></label>`;
const option = (value, text, current) => `<option value="${value}" ${value === current ? 'selected' : ''}>${text}</option>`;

export function openSettings({ T, settings, state, persistent, onChange, onNewRun, onResume }) {
  const u = T.ui;
  panel().innerHTML = `
    <h1>${u.settings}</h1>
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
