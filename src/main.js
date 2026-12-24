// Wires the headless Game to rendering, audio, HUD, input and saving.
import { Game, createRun, groundHere } from './systems/game.js';
import { createSaveStore } from './core/save.js';
import { Input } from './core/input.js';
import { STRINGS } from './data/strings.js';
import { liftSlotPos } from './data/room.js';
import { roomOf, inCell, actionsOf, doorsOpen, floorPlan, allowedArea } from './systems/floorgen.js';
import { Renderer } from './render/renderer.js';
import { Audio } from './audio/audio.js';
import { Hud } from './ui/hud.js';
import { PERSONALITIES } from './data/cellmates.js';
import { LINES, FACTION_LINES } from './data/dialogue.js';
import { peopleHere, personById, personActions, holderOf, standing } from './systems/factions.js';
import { foe } from './systems/combat.js';
import { socialActions } from './systems/social.js';
import { alive } from './systems/cellmate.js';
import { endingsAt } from './systems/story.js';
import { createCharacter } from './systems/character.js';
import { RECIPES, INSPECT } from './data/recipes.js';
import { lockState, countOf, canCraft, hidesHere, findChance, nextInspection, inspectionChoices, bribePrice } from './systems/schemes.js';
import { addRecord } from './systems/records.js';
import { escort } from './systems/companion.js';
import { fit, canFullscreen, toggleFullscreen, watchBottom } from './ui/screen.js';
import { nextThought } from './systems/thoughts.js';
import { incidentHere } from './systems/incidents.js';
import { carried, JOB_DAYS } from './systems/jobs.js';
import * as menus from './ui/menus.js';

const store = createSaveStore();
const settings = store.loadSettings();
const meta = store.loadMeta();
const audio = new Audio();
const canvasEl = document.getElementById('stage');
const renderer = new Renderer(canvasEl);
const T = () => STRINGS[settings.lang] ?? STRINGS.vi;

let game;
let speaker = null; // faction member or guard who spoke last, if any
const mind = {}; // when you last thought of what
let clockNow = 0;
const incidentName = (id) => (id === 'crate' ? 'spillCrate' : id);
let lastFoe = null;
let saveClock = 0;

const hud = new Hud({
  t: T,
  onUse: (i) => game.useSlot(i),
  onDrop: (i) => game.dropSlot(i),
  onMove: (from, to) => game.moveItem(from, to),
  onThrow: (i, x, y) => game.dropSlot(i, renderer.toWorld(x, y), true),
  onEquip: (i) => game.equipSlot(i),
  onBandage: (i) => game.bandage(i),
  onCraft: () => game.craftShiv(),
  onSettings: () => toggleSettings(),
  onMap: () => toggleMap(),
  onCraftMenu: () => toggleCraft(),
});

function applySettings() {
  document.getElementById('full').setAttribute('aria-label', (STRINGS[settings.lang] ?? STRINGS.vi).ui.fullscreen);
  document.body.classList.toggle('large', settings.largeText);
  document.documentElement.lang = settings.lang;
  fit(settings.buttonSize, settings.largeText ? 1.25 : 1);
  audio.setVolume(settings);
}

const save = () => {
  if (game && !game.state.dead && !game.state.ended) store.saveRun(game.state);
};

function onEvent(type, data) {
  const msg = T().msg;
  switch (type) {
    case 'message':
      hud.toast(msg[data]);
      audio.play(data === 'trapSet' || data === 'trapBroke' ? 'snap' : data === 'sick' ? 'sick' : data === 'faint' || data === 'cured' ? 'ui' : 'deny');
      break;
    case 'found': hud.toast(msg.found, data); audio.play('pickup'); break;
    case 'pickup': audio.play('pickup'); save(); break;
    case 'drop': audio.play('drop'); save(); break;
    case 'moved': audio.play('stash'); save(); break;
    case 'chestOpen': hud.chestOpen = true; hud.selected = null; audio.play('door'); break;
    case 'burn': hud.toast(msg[`burn_${data}`]); audio.play('slam'); break;
    case 'floorEvent': if (data !== 'truce') audio.play('bell'); break;
    case 'taken': audio.play('pickup'); break;
    case 'puzzle': showPuzzle(data); break;
    case 'note':
      audio.play('ui');
      menus.openNote({ lang: settings.lang, index: data, onClose: menus.closeMenu });
      save();
      break;
    case 'crossroads':
      menus.openCrossroads({
        lang: settings.lang, where: data, endings: endingsAt(game.state, data),
        onChoose: (id) => { menus.closeMenu(); game.chooseEnding(data, id); },
        onClose: menus.closeMenu,
      });
      break;
    case 'ending':
      meta.endings = [...new Set([...(meta.endings ?? []), data.id])];
      meta.runs += 1;
      meta.bestDays = Math.max(meta.bestDays, data.days);
      meta.records = addRecord(meta.records, record(data.days, data.id));
      store.saveMeta(meta);
      store.clearRun();
      audio.play('bell');
      hud.prompts(null);
      menus.openEnding({ T: T(), lang: settings.lang, state: game.state, onNewRun: newRun });
      break;
    case 'lockOpen': showLock(data); break;
    case 'pin': audio.play('pin'); break;
    case 'rummage': audio.play('search'); break;
    case 'seized': hud.toast(msg.seized, data); audio.play('deny'); save(); break;
    case 'chainBroke': hud.toast(msg.chainBroke); audio.play('keys'); renderer.shake = 14; save(); break;
    case 'allyHit': audio.play('hit'); break;
    case 'scuffle': audio.play('hit'); break;
    case 'raid': hud.toast(data.caught ? msg.raidCaught : `${msg.raided} ${T().faction[data.faction]}`); audio.play('deny'); save(); break;
    case 'slip': audio.play('slip'); save(); break;
    case 'crafted': audio.play('craft'); save(); break;
    case 'hideOpen': hideSelected = null; showHides(); break;
    case 'inspection': hud.toast(msg.keys); audio.play('keys'); save(); break;
    case 'relocated':
      menus.closeMenu();
      hud.reset();
      hud.toast(msg.relocated);
      audio.play('gas');
      save();
      break;
    case 'delivered': audio.play('knock'); save(); break;
    case 'trail': audio.play('search'); save(); break;
    case 'happening': audio.play(data === 'rats' || data === 'leak' ? 'slip' : 'knock'); save(); break;
    case 'elder': speaker = 'elder'; hud.bubble(null, T().elder[data]); audio.play('voice'); save(); break;
    case 'warden': speaker = 'warden'; hud.bubble(null, T().warden[data]); audio.play(data === 'weapon' ? 'deny' : 'voice'); save(); break;
    case 'newDay':
      if (game.state.endless && data === game.state.moveDay - 1) hud.toast(msg.moveSoon);
      break;
    case 'unlocked': hud.toast(msg.unlocked); audio.play('door'); save(); break;
    case 'shock': hud.toast(msg.shock); audio.play('slam'); save(); break;
    case 'say': {
      if (data.npc) {
        const who = personById(game.state, data.npc);
        const set = FACTION_LINES[settings.lang] ?? FACTION_LINES.vi;
        const lines = set[data.faction][data.key] ?? set.any[data.key];
        const text = lines[data.n % lines.length].replace('{who}', data.who?.name ?? '').replace('{room}', data.who ? T().room[data.who.room].toLowerCase() : '');
        speaker = data.npc;
        hud.bubble(null, text);
        audio.speak(PERSONALITIES[who.character.voiceType].voice, who.voicePitch, text.length);
        break;
      }
      speaker = null;
      const m = game.state.mate;
      const set = (LINES[settings.lang] ?? LINES.vi)[data.key];
      const lines = set[data.type] ?? set.any;
      const line = lines[data.n % lines.length];
      hud.bubble(null, line);
      audio.speak(PERSONALITIES[data.type].voice, m.voicePitch, line.length);
      break;
    }
    case 'gave': hud.toast(msg.gave, [data]); audio.play('pickup'); save(); break;
    case 'mateGrab': if (inCell(game.state)) hud.toast(msg.mateGrab, [data]); audio.play('pickup'); break;
    case 'stolen': hud.toast(msg.stolen, [data]); audio.play('deny'); break;
    case 'enterRoom': {
      audio.play('door');
      const variant = roomOf(game.state).variant;
      if (variant && variant !== 'cache') hud.toast(msg[variant]);
      renderer.hover = null;
      save();
      break;
    }
    case 'forced': audio.play('slam'); break;
    case 'doorsOpened': case 'doorsLocked': hud.toast(msg[type]); audio.play('door'); break;
    case 'floorChanged': hud.toast(`${T().ui.floor} ${data}`); audio.play('door'); save(); break;
    case 'swing': case 'dodge': audio.play(type); break;
    case 'hit': case 'blocked': case 'parry': case 'slam': {
      // `data` is whoever was on the receiving end.
      const at = data === 'you' ? game.state.player : (lastFoe ?? game.state.mate);
      renderer.impact(at.x, at.y - 130, type === 'hit' ? '#ff6a4a' : type === 'slam' ? '#ffb060' : '#e8f0ff', type === 'slam' ? 60 : 34);
      audio.play(type);
      break;
    }
    case 'broke': hud.toast(msg.broke, [data]); audio.play('broke'); break;
    case 'backup': audio.play('door'); break;
    case 'fightStart': audio.play('shove'); lastFoe = foe(game.state); break;
    case 'turf': hud.toast(`${msg.turf} ${T().faction[data]}`); break;
    case 'fightEnd':
      if (data === 'escaped' || data === 'knockedOut') hud.toast(msg[data]);
      save();
      break;
    case 'mateDied': case 'mateCollapsed': hud.toast(msg[type]); audio.play('drop'); break;
    case 'newcomer': hud.toast(msg.newcomer); audio.play('door'); break;
    case 'actionStart': if (data !== 'grab' && data !== 'faint') audio.play(data); break;
    case 'consumed': save(); break;
    case 'bell': hud.toast(msg.bell); audio.play('bell'); break;
    case 'liftArriving': case 'liftDocked': case 'liftLeaving': audio.play(type); break;
    case 'rules':
      audio.play('ui');
      menus.openRules({ T: T(), area: T().room[allowedArea(game.state)], search: nextInspection(game.state), onClose: menus.closeMenu });
      break;
    case 'death':
      if (game.state.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, data.days);
      else meta.bestDays = Math.max(meta.bestDays, data.days);
      meta.runs += 1;
      meta.records = addRecord(meta.records, record(data.days, data.cause));
      store.saveMeta(meta);
      store.clearRun();
      audio.play('death');
      hud.prompts(null);
      menus.openDeath({ T: T(), state: game.state, meta, onNewRun: newRun });
      break;
  }
}

function start(state) {
  game = new Game(state);
  game.on(onEvent);
  hud.reset();
  menus.closeMenu();
  mind.born = mind.last = mind.seen = undefined;
  speaker = null;
  if (state.dead) menus.openDeath({ T: T(), state, meta, onNewRun: newRun });
}

function newRun(options) {
  store.clearRun();
  start(createRun({ ...options, difficulty: settings.difficulty }));
  save();
}

// Something is waiting for an answer, so no other menu may take its place.
const asked = () => !!(game.state.inspection && game.state.inspectionT >= INSPECT.arrives);

function toggleSettings() {
  if (game.state.dead || game.state.ended) return;
  if (asked() && menus.isOpen()) return;
  if (menus.isOpen()) return menus.closeMenu();
  save();
  menus.openSettings({
    T: T(), settings, state: game.state, meta, persistent: store.persistent,
    onChange: (key, value) => {
      settings[key] = value;
      store.saveSettings(settings);
      applySettings();
      if (key === 'lang') {
        hud.reset();
        menus.closeMenu();
        toggleSettings();
      }
    },
    onNewRun: newRun,
    onResume: menus.closeMenu,
  });
}

function showPuzzle(id, note = '') {
  const puzzle = game.puzzleFor(id);
  if (!puzzle) return menus.closeMenu();
  const after = (result) => {
    if (game.state.dead) return;
    if (result === 'open') return menus.closeMenu();
    showPuzzle(id, result === 'wrong' ? T().msg.shock : '');
  };
  menus.openPuzzle({
    T: T(), puzzle, note,
    onAnswer: (value) => after(game.answerPuzzle(id, value)),
    onPress: (cell) => after(game.pressLight(id, cell)),
    onClose: menus.closeMenu,
  });
}

function showLock(target, note = '') {
  menus.openLock({
    T: T(), note, lock: lockState(game.state, target),
    onPin: (pin) => {
      const result = game.pushPin(target, pin);
      if (result === 'open' || result === 'broke' || result === null) return menus.closeMenu();
      showLock(target, result === 'slip' ? T().lock.slip : '');
    },
    onClose: menus.closeMenu,
  });
}

let hideSelected = null;
function showHides() {
  const s = game.state;
  menus.openHides({
    T: T(), bag: s.inventory, hides: hidesHere(s), selected: hideSelected,
    risk: (spot) => findChance(s, spot), next: nextInspection(s),
    onSelect: (i) => {
      if (s.inventory[i].id === 'panel') game.moveHidden(['bag', i]);
      else hideSelected = i === hideSelected ? null : i;
      showHides();
    },
    onMove: (from, spot) => {
      game.moveHidden(from, spot);
      hideSelected = null;
      showHides();
    },
    onClose: menus.closeMenu,
  });
}

function toggleCraft() {
  if (asked()) return;
  if (menus.isOpen()) return menus.closeMenu();
  if (game.state.dead || game.state.ended || game.busy) return;
  const show = () => menus.openCraft({
    T: T(), recipes: RECIPES, count: (id) => countOf(game.state, id), can: (r) => canCraft(game.state, r),
    onMake: (gives) => { game.craft(gives); if (!game.state.dead) show(); },
    onClose: menus.closeMenu,
  });
  show();
}

// The man with the keys waits for an answer.
function showPending() {
  const s = game.state;
  if (s.dead || s.ended || menus.isOpen()) return;
  const t = T();
  if (s.inspection) {
    // You have until he is in the middle of the room to hide what you can.
    if (s.inspectionT < INSPECT.arrives) return;
    menus.openInspection({
      T: t, choices: inspectionChoices(s), price: bribePrice(s),
      name: createCharacter(`${s.seed}:inspector`).name,
      mood: s.inspector.defied ? 'defied' : s.inspector.bribes ? 'bribed' : 'first',
      onChoose: (choice) => {
        const r = game.resolveInspection(choice);
        save();
        menus.openResult({ T: t, title: t.inspect.title, text: t.inspect.result[r.outcome], label: t.inspect.lost, items: r.taken, onClose: menus.closeMenu });
      },
    });

  }
}

function toggleMap() {
  const s = game.state;
  if (asked()) return;
  if (menus.isOpen()) return menus.closeMenu();
  if (s.dead || s.ended || inCell(s)) return;
  menus.openMap({ T: T(), state: s, rooms: floorPlan(s.seed, s.floor, s.size), onClose: menus.closeMenu });
}

// The thing the player is standing next to, if any.
function nearby() {
  const { player, lift, mate } = game.state;
  const here = inCell(game.state);
  const toMate = mate && here ? Math.hypot(player.x - mate.x, player.y - mate.y) : Infinity;
  const people = peopleHere(game.state);
  const pressing = people.find((p) => p.demand > 0 || p.offer || game.state.fight?.npc === p.id);
  if (pressing) return { kind: 'person', id: pressing.id };
  const closest = people.find((p) => Math.hypot(player.x - p.x, player.y - p.y) < 112);
  if (closest) return { kind: 'person', id: closest.id };
  // A demand, an open offer or a fight stays on screen wherever you are.
  if (here && alive(mate) && (mate.demand > 0 || mate.offer || game.state.fight)) return { kind: 'mate' };
  if (here && lift.phase === 'docked' && player.y < 500 && player.x > 580 && player.x < 1020) {
    let best = null;
    lift.cargo.forEach((item, i) => {
      const d = Math.abs(liftSlotPos(i).x - player.x);
      if (item && (!best || d < best.d)) best = { kind: 'cargo', slot: i, d };
    });
    if (best) return best;
  }
  if (alive(mate) && toMate < 112) return { kind: 'mate' };
  const lying = groundHere(game.state);
  for (let i = lying.length - 1; i >= 0; i--) {
    if (Math.hypot(player.x - lying[i].x, (player.y - lying[i].y) * 1.3) < 70) return { kind: 'ground', index: i };
  }
  for (const [id, o] of Object.entries(roomOf(game.state).objects)) {
    if (actionsOf(game.state, id).length && Math.hypot(player.x - o.stand.x, (player.y - o.stand.y) * 1.3) < 62) return { kind: 'object', id };
  }
  return null;
}

function actionsFor(target) {
  if (!target) return null;
  const t = T();
  if (target.kind === 'mate') {
    const m = game.state.mate;
    const list = socialActions(game.state);
    if (!list.length) return null;
    return {
      key: `m${list.join()}${settings.lang}`,
      at: { x: m.x, y: m.y + (m.state === 'idle' || m.state === 'yield' ? 16 : 50) },
      below: true,
      // In a fight E/Q would be too easy to hit by accident, so parley is click only.
      keys: !game.state.fight,
      parley: !!game.state.fight,
      actions: list.map((a) => ({ label: t.action[a], run: () => game.social(a, hud.selected) })),
    };
  }
  if (target.kind === 'person') {
    const p = personById(game.state, target.id);
    const list = p ? personActions(game.state, p) : [];
    if (!list.length) return null;
    return {
      key: `p${p.id}${list.join()}${settings.lang}`,
      at: { x: p.x, y: p.y + (p.state === 'dead' ? 50 : 16) },
      below: true,
      keys: !game.state.fight,
      parley: !!game.state.fight,
      actions: list.map((a) => ({ label: a === 'back' ? `${t.action.back} ${t.faction[p.faction]}` : t.action[a], run: () => game.deal(p.id, a, hud.selected) })),
    };
  }
  if (target.kind === 'cargo') {
    const item = game.state.lift.cargo[target.slot];
    if (!item) return null;
    const p = liftSlotPos(target.slot);
    return { key: `c${target.slot}${item.id}${settings.lang}`, at: { x: p.x, y: 250 }, actions: [{ label: `${t.action.grab} · ${t.item[item.id]}`, run: () => game.interact('lift', target.slot) }] };
  }
  if (target.kind === 'ground') {
    const item = groundHere(game.state)[target.index];
    if (!item) return null;
    return { key: `g${target.index}${item.id}${item.qty}${settings.lang}`, at: { x: item.x, y: item.y - 56 }, actions: [{ label: `${t.action.pickup} · ${t.item[item.id]}`, run: () => game.pickUp(target.index) }] };
  }
  const o = roomOf(game.state).objects[target.id];
  if (!o) return null;
  const list = actionsOf(game.state, target.id);
  return {
    key: `o${game.state.floor}${game.state.room}${target.id}${list}${settings.lang}`,
    at: { x: o.hit.x + o.hit.w / 2, y: o.hit.y - (o.kind === 'door' && !inCell(game.state) ? 40 : 8) },
    actions: list.map((a) => ({ label: a === 'enter' ? `${t.action.enter} · ${t.room[o.to]}` : t.action[a], run: () => game.interact(target.id, a) })),
  };
}

renderer.labelFor = (hover) => {
  if (!hover) return null;
  // The action buttons already mark the object you are standing at.
  const near = !game.busy && !game.state.player.moving && nearby();
  if (near && near.kind === hover.kind && near.id === hover.id && near.slot === hover.slot && near.index === hover.index) return null;
  if (hover.kind === 'object') {
    const o = roomOf(game.state).objects[hover.id];
    if (inCell(game.state)) return T().object[hover.id];
    if (o.kind === 'incident') return T().object[incidentName(incidentHere(game.state))];
    return o.kind === 'door' ? (o.grate ? T().object.vent : T().room[o.to]) : T().object[o.kind];
  }
  if (hover.kind === 'mate') {
    const m = game.state.mate;
    return `${m.character.name}, ${m.character.age}`;
  }
  if (hover.kind === 'person') {
    const p = personById(game.state, hover.id);
    return p && `${p.character.name} · ${T().faction[p.faction]} (${T().standing[standing(game.state, p.faction)]})`;
  }
  if (hover.kind === 'ground') {
    const item = groundHere(game.state)[hover.index];
    return item && `${T().item[item.id]}${item.qty > 1 ? ` ×${item.qty}` : ''}`;
  }
  if (hover.kind === 'cargo') {
    const item = game.state.lift.cargo[hover.slot];
    return item && (item.fresh === 0 ? `${T().item[item.id]} (${T().spoiled})` : T().item[item.id]);
  }
  return null;
};

const touch = matchMedia('(pointer: coarse)');

// Combat buttons: same intents for mouse and touch.
const PAD = [['light', 'J'], ['heavy', 'K'], ['shove', 'H'], ['dodge', 'Space'], ['block', 'L'], ['flee', 'R']];
const pad = document.getElementById('pad');
function renderPad() {
  pad.replaceChildren(...PAD.map(([move, key]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.move = move;
    b.innerHTML = `${T().action[move]}<kbd>${key}</kbd>`;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (menus.isOpen()) return;
      if (move === 'block') input.block = true;
      else if (move === 'flee') game.fleeNearest();
      else game.fightMove(move, input.vector());
    });
    if (move === 'block') for (const up of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(up, () => (input.block = false));
    return b;
  }));
  pad.dataset.lang = settings.lang;
}

const input = new Input(canvasEl, {
  unlock: () => audio.unlock(),
  blocked: () => menus.isOpen(),
  hover: (x, y) => {
    renderer.hover = x === null ? null : renderer.pick(game.state, renderer.toWorld(x, y));
    canvasEl.style.cursor = renderer.hover ? 'pointer' : 'default';
  },
  point: (x, y) => {
    if (game.state.sleeping) return game.wake();
    const p = renderer.toWorld(x, y);
    const hit = renderer.pick(game.state, p);
    if (game.state.fight) {
      // Click them to strike; click the floor to move.
      if (hit?.kind === 'mate' || hit?.kind === 'person') return game.fightMove('light');
      // A door is a way out of a fight with a stranger.
      if (hit?.kind === 'object' && game.flee(hit.id)) return;
      return game.goToInFight(p);
    }
    if (hit?.kind === 'cargo') return game.interact('lift', hit.slot);
    if (hit?.kind === 'mate') {
      const m = game.state.mate;
      // Walking up reveals the choices; the dead can only be searched.
      return alive(m) ? game.goTo(game.besideMate()) : game.goTo({ x: m.x - 80, y: m.y });
    }
    if (hit?.kind === 'person') return game.goTo(game.beside(personById(game.state, hit.id)));
    if (hit?.kind === 'ground') return game.pickUp(hit.index);
    if (hit?.kind === 'object') {
      const o = roomOf(game.state).objects[hit.id];
      if (!o) return; // the room changed under the pointer
      const list = actionsOf(game.state, hit.id);
      // Single-action things are used directly; otherwise walk there and choose.
      return list.length === 1 ? game.interact(hit.id, list[0]) : game.goTo(o.stand);
    }
    game.goTo(hit?.kind === 'lift' ? { x: p.x, y: 470 } : p);
  },
  key: (code) => {
    if (code === 'KeyM') return toggleMap();
    if (code === 'KeyC') return toggleCraft();
    if (code === 'KeyR' && game.state.fight && !menus.isOpen()) return game.fleeNearest();
    if (code === 'Escape') {
      if (hud.chestOpen) return (hud.chestOpen = false);
      return toggleSettings();
    }
    if (menus.isOpen()) return;
    if (game.state.sleeping) return game.wake();
    const move = { KeyJ: 'light', KeyK: 'heavy', KeyH: 'shove', Space: 'dodge' }[code];
    if (move && game.state.fight) return game.fightMove(move, input.vector());
    if (code === 'KeyE' || code === 'KeyQ') {
      const found = actionsFor(nearby());
      if (found && found.keys !== false) found.actions[code === 'KeyE' ? 0 : 1]?.run();
    }
    else if (/^Digit[1-8]$/.test(code)) hud.select(Number(code.slice(5)) - 1, game.state);
    else if (code === 'KeyF' && hud.selected !== null) game.useSlot(hud.selected);
    else if (code === 'KeyG' && hud.selected !== null) game.dropSlot(hud.selected);
  },
});

function mood() {
  const s = game.state;
  if (s.fight) return 'fight';
  if (Math.min(s.body.hunger, s.body.thirst, s.body.health) < 25) return 'tense';
  if (s.lift.phase !== 'away') return 'cage';
  return s.clock.hour >= 21 || s.clock.hour < 6 ? 'night' : 'calm';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  showPending();
  const paused = menus.isOpen();
  const state = game.state;
  if (!paused) {
    const intent = input.vector();
    if (state.sleeping && (intent.dx || intent.dy)) game.wake();
    game.update(dt, intent);
    saveClock += dt;
    if (saveClock > 4) {
      saveClock = 0;
      save();
    }
  }
  if (hud.chestOpen && !game.atChest()) hud.chestOpen = false;
  renderer.chestOpen = hud.chestOpen;
  renderer.draw(state, paused ? 0 : dt, settings);
  hud.update(state);
  const thought = paused ? null : nextThought(state, mind, (clockNow += dt));
  if (thought) hud.think(T().thoughts[thought]);
  if (paused || state.dead) hud.think('');
  else hud.think(undefined, renderer.toScreen(state.player.x, state.player.y - 262));
  showJob(paused);
  const fighting = !!state.fight && !paused;
  pad.hidden = !fighting;
  // There is nowhere to run from your own cellmate.
  const runner = pad.querySelector('[data-move="flee"]');
  if (runner) runner.hidden = !state.fight?.npc;
  if (fighting && pad.dataset.lang !== settings.lang) renderPad();
  if (!state.fight) input.block = false;
  hud.injuries(state.body.injuries);
  const prompt = paused || hud.chestOpen ? null : fighting ? actionsFor(nearby()) : !game.busy && !state.player.moving ? actionsFor(nearby()) : null;
  hud.prompts(prompt && { ...prompt, ...renderer.toScreen(prompt.at.x, prompt.at.y) });
  const mate = state.mate;
  const talker = speaker === 'elder' ? (inCell(state) ? null : { x: 650, y: 760, state: 'idle' }) : speaker === 'warden' ? (state.warden && { ...state.warden, state: 'idle' }) : speaker ? peopleHere(state).find((p) => p.id === speaker) : inCell(state) || escort(state) ? mate : null;
  if (talker) hud.bubble(renderer.toScreen(talker.x, talker.y - (talker.state === 'idle' ? 270 : 130)));
  if (!talker) hud.bubble({ x: -999, y: -999 });
  hud.offer(paused ? null : inCell(state) ? mate?.offer : peopleHere(state).find((p) => p.offer)?.offer);
  audio.setMood(mood());
  audio.update(dt, { moving: !paused && state.player.moving, running: state.player.running, wet: inCell(state) ? Math.hypot(state.player.x - 1085, state.player.y - 540) < 70 : roomOf(state).variant === 'flooded' });
  requestAnimationFrame(frame);
}

const relayout = () => {
  fit(settings.buttonSize, settings.largeText ? 1.25 : 1);
  renderer.resize();
};
addEventListener('resize', relayout);
document.addEventListener('fullscreenchange', relayout);
const full = document.getElementById('full');
full.hidden = !canFullscreen();
full.addEventListener('click', () => toggleFullscreen());
watchBottom(document.getElementById('bottom'));
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => document.hidden && save());

applySettings();
const saved = store.loadRun();
start(saved ?? createRun({ difficulty: settings.difficulty }));
requestAnimationFrame(frame);

// Read-only handle for automated browser tests.
globalThis.__horong = { get game() { return game; }, renderer };

// The errand on offer in this room, otherwise the ones you have taken.
function showJob(paused) {
  const s = game.state;
  const t = T();
  const list = (ids) => ids.map((id) => t.item[id]).join(', ');
  const asking = peopleHere(s).find((p) => p.ask);
  const line = (job, offer) => {
    const left = offer ? JOB_DAYS : Math.max(0, job.due - s.clock.day);
    const target = job.target ? s.people[offer ? s.floor : job.floor]?.list.find((p) => p.id === job.target) : null;
    const who = target && `${t.faction[target.faction]} (${target.character.name})`;
    const where = target && t.room[target.home?.room ?? target.room];
    if (job.type === 'carry') return offer ? t.ui.carryOffer(who, where, list(job.reward), left) : t.ui.carryLine(who, where, job.floor, left);
    if (job.type === 'punish') return offer ? t.ui.punishOffer(who, where, list(job.reward), left) : t.ui.punishLine(who, where, job.done, left);
    return offer ? t.ui.jobOffer(list([job.want]), job.qty, list(job.reward), left) : t.ui.jobLine(list([job.want]), carried(s, job.want), job.qty, t.faction[job.faction], job.floor, left);
  };
  // What is being asked of you now, otherwise everything you have taken on.
  // A small screen only has room for the most urgent one.
  const due = [...s.jobs].sort((a, b) => a.due - b.due);
  const cramped = innerHeight < 700 || innerWidth < 500;
  const mine = cramped && due.length > 1 ? `${line(due[0], false)} (+${due.length - 1})` : due.map((j) => line(j, false)).join('\n');
  const text = asking ? line(asking.ask, true) : mine;
  const el = document.getElementById('job');
  el.hidden = paused || !text || hud.chestOpen;
  if (el.textContent !== text) el.textContent = text;
}

const record = (days, how) => ({ days, how, floor: game.state.floor, size: game.state.size, endless: game.state.endless, seed: game.state.seed });
