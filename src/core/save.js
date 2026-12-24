// Versioned, checksummed saves with a one-step backup. Storage is injectable for tests.
import { hashSeed } from './rng.js';
import { createCellmate } from '../systems/cellmate.js';
import { noInjuries } from '../systems/survival.js';
import { createChest } from '../systems/inventory.js';
import { createFactions } from '../systems/factions.js';

export const SAVE_VERSION = 17;
const RUN = 'horong.run';
const BACKUP = 'horong.run.bak';
const META = 'horong.meta';
const SETTINGS = 'horong.settings';

// Add an entry here whenever SAVE_VERSION increases: MIGRATIONS[n] upgrades n -> n+1.
const MIGRATIONS = {
  // Phase 1 runs had no cellmate: one moves in. Meta and settings pass through untouched.
  1: (data) => (data.clock ? { ...data, mate: createCellmate(data.seed, 0, data.clock.day), missing: [] } : data),
  // Phase 2 runs had no fighting: add injuries, weapons and the fight slot.
  2: (data) => {
    if (!data.clock) return data;
    const { shoveDay, ...mate } = data.mate;
    return {
      ...data,
      fight: null, kills: 0, sheetTorn: false,
      body: { ...data.body, injuries: noInjuries() },
      mate: { ...mate, fightDay: 0, weapon: null, yieldFor: 0, body: { ...mate.body, injuries: noInjuries() } },
    };
  },
  // Phase 3 runs never left the cell of a 100-floor prison.
  3: (data) => (data.clock ? { ...data, size: 100, room: 'cell', loot: {}, opened: {}, floors: {}, mates: data.mate?.generation ?? 0 } : data),
  // Phase 4 floors were empty of people.
  4: (data) => (data.clock ? { ...data, factions: createFactions(), turf: {}, people: {} } : data),
  // Phase 5 had nowhere to put things down, and no coded locks.
  5: (data) => (data.clock ? { ...data, chest: createChest(), ground: {}, puzzles: {} } : data),
  // Phase 6 adds the story.
  6: (data) => (data.clock ? { ...data, notes: [], noteSpots: {}, ended: null } : data),
  // Floors gained back rooms, power, traps and a map.
  7: (data) => (data.clock ? { ...data, time: 0, keys: {}, fuses: {}, power: {}, visited: {}, burnt: null, raided: [] } : data),
  // Lockpicks, traps, hiding places, searches and strange happenings.
  8: (data) => (data.clock ? { ...data, picked: {}, pins: {}, traps: {}, hides: {}, wireDay: 0, suspicion: 0, inspected: data.clock.day, inspection: false, encounter: null, encounterDay: data.clock.day } : data),
  // Endless runs, an inspector with a memory and a story that unfolds over days.
  9: (data) => (data.clock ? { ...data, endless: false, moveDay: 0, relocate: false, thread: 0, threadDay: 0, inspector: { bribes: 0, defied: 0 }, inspectionT: 0 } : data),
  // Errands.
  10: (data) => (data.clock ? { ...data, job: null, spilled: {}, member: null, doleDay: 0, companion: false, sweep: null, chain: { cuts: 0, day: 0, broken: 0, wedged: 0 }, porter: [] } : data),
  // Version 11 was handed out while these were still being added, so fill only what is missing.
  11: (data) => (data.clock ? { job: null, spilled: {}, member: null, doleDay: 0, companion: false, sweep: null, chain: { cuts: 0, day: 0, broken: 0, wedged: 0 }, porter: [], ...data } : data),
  // Faction ranks, brawls and cell thieves.
  12: (data) => (data.clock ? { ...data, deeds: 0, brawls: {}, raid: null } : data),
  // Text encounters gave way to things you can see; a guard walks you outside; the rules are on the wall.
  13: (data) => {
    if (!data.clock) return data;
    const { encounter, encounterDay, hintIndex, ...rest } = data;
    return { ...rest, happening: null, happeningDay: data.clock.day, warden: null, unseen: 0, rulesRead: false };
  },
  // Things to come across outside the cell, and what they leave behind.
  14: (data) => (data.clock ? { ...data, handled: null, owed: [], trail: null, favor: 0, pipeUntil: 0 } : data),
  15: (data) => (data.clock ? { ...data, elder: { stage: 'tally', next: data.clock.day + 1, since: 0 } } : data),
  // Several errands at once, a thief to catch and the heap of a riot.
  16: ({ job, ...data }) => (data.clock ? { ...data, jobs: job ? [job] : [], lurk: null, stormed: '' } : data),
};

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

function defaultStorage() {
  try {
    const s = globalThis.localStorage;
    s.setItem('horong.probe', '1');
    s.removeItem('horong.probe');
    return { storage: s, persistent: true };
  } catch {
    return { storage: memory(), persistent: false };
  }
}

function encode(data) {
  const body = JSON.stringify(data);
  return JSON.stringify({ v: SAVE_VERSION, sum: hashSeed(body), body });
}

function decode(raw) {
  if (!raw) return null;
  try {
    const { v, sum, body } = JSON.parse(raw);
    if (sum !== hashSeed(body) || v > SAVE_VERSION) return null;
    let data = JSON.parse(body);
    for (let n = v; n < SAVE_VERSION; n++) data = MIGRATIONS[n](data);
    return data;
  } catch {
    return null;
  }
}

export function createSaveStore(storage) {
  const resolved = storage ? { storage, persistent: true } : defaultStorage();
  const s = resolved.storage;
  const write = (key, value) => {
    try {
      s.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  };
  return {
    persistent: resolved.persistent,
    saveRun(state) {
      const prev = s.getItem(RUN);
      if (decode(prev)) write(BACKUP, prev);
      // In-flight actions hold callbacks, so they are not saved: the item is only spent on completion.
      return write(RUN, encode({ ...state, action: null }));
    },
    loadRun: () => decode(s.getItem(RUN)) ?? decode(s.getItem(BACKUP)),
    clearRun() {
      s.removeItem(RUN);
      s.removeItem(BACKUP);
    },
    loadMeta: () => decode(s.getItem(META)) ?? { runs: 0, bestDays: 0, discovered: [], endings: [] },
    saveMeta: (meta) => write(META, encode(meta)),
    loadSettings: () => ({
      master: 0.8, music: 0.6, sfx: 0.9, effects: true, largeText: false, lang: 'vi', difficulty: 'standard', buttonSize: 1,
      ...decode(s.getItem(SETTINGS)),
    }),
    saveSettings: (settings) => write(SETTINGS, encode(settings)),
  };
}
