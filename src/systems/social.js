// What you can do to and with the cellmate. Each returns nothing and reports through events.
import { ITEMS, isConsumable } from '../data/items.js';
import { addItem, removeAt, canAdd } from './inventory.js';
import { consume } from './food.js';
import { inCell } from './floorgen.js';
import { startFight, inFight, PARLEY, MERCY } from './combat.js';
import { alive, attitude, say, remember, worth, mateGain, refuseDemand, POCKET } from './cellmate.js';
import { canInvite, invite, stayHere } from './companion.js';

// Which actions make sense right now. Barter and pacts open up with time or trust.
export function socialActions(state) {
  if (!inCell(state)) return [];
  const m = state.mate;
  if (!alive(m)) return [];
  if (inFight(state)) return ['truce', 'appease', 'surrender'];
  if (m.state === 'yield') return ['spare', 'strip', 'attack'];
  if (m.demand > 0) return ['give', 'condition', 'lie', 'threaten', 'refuse', 'attack'];
  if (m.offer) return ['accept', 'decline'];
  if (m.state === 'collapsed') return ['give'];
  if (m.state === 'asleep') return ['talk', 'attack'];
  const list = ['talk', 'give'];
  if (state.clock.day >= 4 || m.trust >= 10) list.push('trade');
  if (state.body.hunger < 45 || state.body.thirst < 45) list.push('ask');
  if (!m.pact && (state.clock.day >= 2 || m.trust >= 10)) list.push('pact');
  if (canInvite(state)) list.push('invite');
  if (state.companion) list.push('stayHere');
  list.push('threaten', 'attack');
  return list;
}

// The slot you have selected, or failing that your best spare food or water.
function chooseGift(state, selected) {
  if (selected !== null && state.inventory[selected] && isConsumable(state.inventory[selected].id)) return selected;
  const m = state.mate;
  let best = -1;
  state.inventory.forEach((it, i) => {
    if (!it || !isConsumable(it.id) || ITEMS[it.id].kind === 'medicine' || it.id === 'laced') return;
    if (best < 0 || worth(it.id, m.body) > worth(state.inventory[best].id, m.body)) best = i;
  });
  return best;
}

export const SOCIAL = {
  ...PARLEY,
  ...MERCY,

  invite,
  stayHere,

  attack(game) {
    startFight(game, 'player');
  },

  // Share, but on terms: the food buys a split-halves promise.
  condition(game, selected) {
    const m = game.state.mate;
    const i = chooseGift(game.state, selected);
    if (i < 0) return game.emit('message', 'nothingToGive');
    SOCIAL.give(game, selected);
    if (m.trust > -50) {
      m.pact = true;
      remember(game, 'pact', 5);
      say(game, 'pactYes');
    }
  },

  // Bluff that you have nothing. Easier to believe when your bag really looks light.
  lie(game) {
    const s = game.state;
    const m = s.mate;
    const food = s.inventory.reduce((n, it) => n + (it && ITEMS[it.id].kind === 'food' ? it.qty : 0), 0);
    const believed = game.roll() + food * 0.12 + Math.max(0, -m.trust) / 200 < 0.75;
    m.demand = 0;
    if (believed) return say(game, 'lieBelieved');
    remember(game, 'lied', -20);
    say(game, 'lieCaught');
    if (m.traits.aggression > 0.55) startFight(game, 'mate');
  },

  talk(game) {
    const { mate: m, clock } = game.state;
    if (m.state === 'asleep') {
      m.state = 'idle';
      remember(game, 'woke', -3);
    }
    if (!m.met) {
      m.met = true;
      say(game, 'meet');
    } else if (m.body.hunger < 25) say(game, 'starving');
    else if (m.body.thirst < 25) say(game, 'thirsty');
    else say(game, attitude(m) === 'neutral' ? 'idle' : attitude(m));
    if (m.talkedDay < clock.day) {
      m.talkedDay = clock.day;
      remember(game, 'talked', m.trust > -30 ? 3 : 0);
    }
  },

  give(game, selected) {
    const s = game.state;
    const m = s.mate;
    const i = chooseGift(s, selected);
    if (i < 0) return game.emit('message', 'nothingToGive');
    const hungry = m.body.hunger < 40 || m.body.thirst < 40 || m.body.sick > 0;
    const down = m.state === 'collapsed';
    const unit = removeAt(s.inventory, i);
    if (unit.id === 'laced') {
      consume(m.body, unit, () => 0);
      m.demand = 0;
      game.emit('gave', unit.id);
      remember(game, 'lied', -35);
      return say(game, 'poisoned');
    }
    // A cooked meal, shared, is not forgotten.
    if (ITEMS[unit.id].meal && unit.fresh !== 0) m.trust = Math.min(100, m.trust + 8);
    const cooked = ITEMS[unit.id].cooksInto && unit.fresh !== 0;
    const rotten = unit.fresh === 0;
    if (ITEMS[unit.id].leaves) addItem(s.inventory, ITEMS[unit.id].leaves);
    // A hungry or fallen person consumes at once; otherwise they pocket it.
    if (hungry || down || m.pocket.length >= POCKET) consume(m.body, cooked ? { id: ITEMS[unit.id].cooksInto, fresh: unit.fresh } : unit, () => game.roll());
    else mateGain(game, unit.id, unit.fresh);
    game.emit('gave', unit.id);
    m.demand = 0;
    if (rotten) {
      remember(game, 'gaveRotten', -15);
      return say(game, 'hostile');
    }
    if (down) {
      m.state = 'idle';
      m.body.health = Math.min(100, m.body.health + 15);
      remember(game, 'saved', 40);
      return say(game, 'saved');
    }
    const gain = unit.id === 'medicine' ? 20 : hungry ? 16 : 7;
    remember(game, 'gave', Math.round(gain * (1.2 - m.traits.greed * 0.5)));
    say(game, 'thanks');
  },

  refuse(game) {
    refuseDemand(game);
  },

  // Barter: you put the selected item up; they name one of theirs.
  trade(game, selected) {
    const s = game.state;
    const m = s.mate;
    if (selected === null || !s.inventory[selected]) return game.emit('message', 'chooseFirst');
    const mine = s.inventory[selected];
    if (!m.pocket.length) return say(game, 'noGoods');
    // Liars value their own goods high and like to pass on stale ones.
    const budget = worth(mine.id, m.body) * (mine.fresh === 0 ? 0.1 : 0.8 + m.traits.honesty * 0.3 + Math.max(0, m.trust) / 200);
    const stale = (it) => (m.traits.honesty < 0.4 && it.fresh !== null ? 1 - it.fresh : 0);
    const options = m.pocket
      .map((it, index) => ({ it, index, value: worth(it.id, m.body) }))
      .filter((o) => o.it.id !== mine.id && o.value <= budget)
      .sort((a, b) => stale(b.it) - stale(a.it) || b.value - a.value);
    if (!options.length || m.trust < -40) return say(game, 'refuseTrade');
    m.offer = { slot: selected, give: mine.id, take: options[0].it.id, index: options[0].index, fresh: options[0].it.fresh };
    say(game, 'offer');
  },

  accept(game) {
    const s = game.state;
    const m = s.mate;
    const offer = m.offer;
    m.offer = null;
    if (!offer) return;
    const theirs = m.pocket[offer.index];
    const at = s.inventory[offer.slot]?.id === offer.give ? offer.slot : s.inventory.findIndex((it) => it?.id === offer.give);
    if (!theirs || theirs.id !== offer.take || at < 0) return say(game, 'refuseTrade');
    const mine = removeAt(s.inventory, at);
    if (!addItem(s.inventory, theirs.id, theirs.fresh)) {
      addItem(s.inventory, mine.id, mine.fresh);
      return game.emit('message', 'full');
    }
    m.pocket.splice(offer.index, 1);
    mateGain(game, mine.id, mine.fresh, mine.dur);
    remember(game, 'traded', 4);
    say(game, 'deal');
    game.emit('pickup', theirs.id);
  },

  decline(game) {
    game.state.mate.offer = null;
  },

  ask(game) {
    const s = game.state;
    const m = s.mate;
    const need = s.body.thirst < s.body.hunger ? 'thirst' : 'hunger';
    const i = m.pocket.findIndex((it) => ITEMS[it.id][need] > 0 && canAdd(s.inventory, it.id, it.fresh));
    const willing = m.trust + m.traits.kindness * 50 - m.traits.greed * 20 >= 30 && m.body.hunger > 30;
    if (i < 0 || !willing || m.memory.some((e) => e.type === 'begged' && e.day === s.clock.day)) return say(game, 'begNo');
    const [it] = m.pocket.splice(i, 1);
    addItem(s.inventory, it.id, it.fresh);
    remember(game, 'begged', -4);
    say(game, 'begGive');
    game.emit('found', [it.id]);
  },

  pact(game) {
    const m = game.state.mate;
    const bar = 18 - m.traits.kindness * 15 - m.traits.fear * 8 + m.traits.greed * 10;
    if (m.trust < bar) return say(game, 'pactNo');
    m.pact = true;
    remember(game, 'pact', 5);
    say(game, 'pactYes');
  },

  threaten(game) {
    const s = game.state;
    const m = s.mate;
    const armed = s.inventory.some((it) => it?.equipped);
    const strength = (s.body.health + s.body.stamina) / 200 + (armed ? 0.35 : 0) - (m.weapon ? 0.25 : 0);
    const theirs = (m.body.health / 100) * (0.4 + m.traits.aggression * 0.6);
    const yields = strength * 0.7 + m.traits.fear * 0.6 + game.roll() * 0.3 > theirs + 0.55;
    m.pact = false;
    m.offer = null;
    remember(game, 'threatened', -25);
    if (yields) {
      m.demand = 0;
      const i = m.pocket.findIndex((it) => canAdd(s.inventory, it.id, it.fresh));
      if (i >= 0) {
        const [it] = m.pocket.splice(i, 1);
        addItem(s.inventory, it.id, it.fresh);
        game.emit('found', [it.id]);
      }
      return say(game, 'threatYield');
    }
    say(game, 'threatNo');
    if (m.traits.aggression > 0.55) startFight(game, 'mate');
  },
};

// Going through their bedroll. Silent only if they sleep soundly, cannot see, or are gone.
export function rifle(game) {
  const s = game.state;
  const m = s.mate;
  if (!m || !m.pocket.length) return game.emit('message', 'empty');
  const i = m.pocket.findIndex((it) => canAdd(s.inventory, it.id, it.fresh));
  if (i < 0) return game.emit('message', 'full');
  const helpless = m.state === 'dead' || m.state === 'collapsed';
  const caught = !helpless && (m.state !== 'asleep' || game.roll() < 0.35);
  const [it] = m.pocket.splice(i, 1);
  addItem(s.inventory, it.id, it.fresh);
  game.emit('found', [it.id]);
  if (caught) {
    if (m.state === 'asleep') m.state = 'idle';
    m.pact = false;
    remember(game, 'robbed', -35);
    say(game, 'caught');
    // Their food is worth a fight, if they have it in them.
    if (m.traits.aggression > 0.55) startFight(game, 'mate');
  }
}

