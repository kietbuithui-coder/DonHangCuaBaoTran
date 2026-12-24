import { WORLD, LIFT_HIT, liftSlotPos } from '../data/room.js';
import { TIME } from '../data/config.js';
import { DRIP_HOURS } from '../systems/game.js';
import { hoursUntilLift } from '../systems/supply.js';
import { weakness } from '../systems/survival.js';
import { canvas, glow, ellipse, rrect } from './util.js';
import { drawItem } from './items.js';
import { trapsHere, trapReady, inspectorAt } from '../systems/schemes.js';
import { createCharacter } from '../systems/character.js';
import { equippedWeapon } from '../systems/inventory.js';
import { MOVES } from '../data/combat.js';
import { drawCharacter } from './character.js';
import * as room from './room.js';
import { ENDLESS } from '../data/recipes.js';
import { lawNear } from '../systems/warden.js';
import { drawHappening, drawSignal, drawRiot, drawWeeks } from './happenings.js';
import { drawIncident } from './incidents.js';
import { drawBlock } from './blocks.js';
import { incidentHere } from '../systems/incidents.js';
import { smoking } from '../systems/warden.js';
import { alive } from '../systems/cellmate.js';
import { groundHere } from '../systems/game.js';
import { peopleHere, holderOf } from '../systems/factions.js';
import { FACTIONS } from '../data/factions.js';
import { escort } from '../systems/companion.js';
import { isDark, hazardState, roomOf, inCell, isLocked, objectKey, actionsOf, eventOn, allowedArea } from '../systems/floorgen.js';
import { drawDoor, drawProp, drawDecor, drawWater, drawFumes, drawMark, drawHazard } from './props.js';

// Which stance a fighter is in this instant.
function fightPose(f) {
  if (!f) return null;
  if (f.stagger > 0 || f.flash > 0) return 'hurt';
  if (f.dodge > 0) return 'dodge';
  if (f.move) {
    const wound = f.t < MOVES[f.move].windup * 0.8;
    if (f.move === 'shove') return 'shove';
    return f.move === 'heavy' ? (wound ? 'heavyUp' : 'heavy') : wound ? 'windup' : 'punch';
  }
  return f.block > 0 ? 'guard' : null;
}

// One stroke on the wall for each time the gas has moved you on.
const weeksSurvived = (s) => Math.floor((s.clock.day - 1) / ENDLESS.days);

export class Renderer {
  constructor(el) {
    this.el = el;
    this.ctx = el.getContext('2d');
    this.dark = canvas(WORLD.w / 2, WORLD.h / 2);
    this.cam = { x: WORLD.w / 2, y: WORLD.h / 2, scale: 1 };
    this.shell = null;
    this.t = 0;
    this.hover = null;
    this.sparks = [];
    this.shake = 0;
    this.particles = Array.from({ length: 60 }, (_, i) => ({ x: (i * 271) % WORLD.w, y: (i * 137) % 800, s: 0.6 + ((i * 7) % 10) / 8 }));
    this.resize();
  }

  // Short-lived impact marks; a small nudge of the camera, never a quake.
  impact(x, y, color, size = 26) {
    this.sparks.push({ x, y, color, size, t: 0 });
    this.shake = Math.min(7, this.shake + size / 8);
  }

  resize() {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    this.el.width = Math.round(this.el.clientWidth * dpr);
    this.el.height = Math.round(this.el.clientHeight * dpr);
    this.dpr = dpr;
  }

  // Fill the window, but never show less than 760 world units across (narrow phones).
  updateCamera(dt, player) {
    const { width: w, height: h } = this.el;
    let scale = Math.max(w / WORLD.w, h / WORLD.h);
    if (w / scale < 760) scale = w / 760;
    const vw = w / scale;
    const vh = h / scale;
    const fit = (target, view, size) => (view >= size ? size / 2 : Math.max(view / 2, Math.min(size - view / 2, target)));
    const k = Math.min(1, dt * 4);
    const tx = fit(player.x, vw, WORLD.w);
    const ty = fit(player.y - 110, vh, WORLD.h);
    const snap = this.cam.scale !== scale;
    this.cam.x += (tx - this.cam.x) * (snap ? 1 : k);
    this.cam.y += (ty - this.cam.y) * (snap ? 1 : k);
    this.cam.scale = scale;
  }

  toScreen(x, y) {
    return {
      x: (this.el.width / 2 + (x - this.cam.x) * this.cam.scale) / this.dpr,
      y: (this.el.height / 2 + (y - this.cam.y) * this.cam.scale) / this.dpr,
    };
  }

  toWorld(clientX, clientY) {
    const r = this.el.getBoundingClientRect();
    return {
      x: ((clientX - r.left) * this.dpr - this.el.width / 2) / this.cam.scale + this.cam.x,
      y: ((clientY - r.top) * this.dpr - this.el.height / 2) / this.cam.scale + this.cam.y,
    };
  }

  // What is under a world point: a cage item, an object, or nothing.
  pick(state, p) {
    const here = inCell(state);
    if (here && state.lift.phase === 'docked') {
      let best = null;
      state.lift.cargo.forEach((item, i) => {
        const q = liftSlotPos(i);
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (item && d < 34 && (!best || d < best.d)) best = { kind: 'cargo', slot: i, d };
      });
      if (best) return best;
    }
    const under = (m) => (m.state !== 'idle' && m.state !== 'yield' ? Math.hypot(p.x - m.x, (p.y - m.y + 10) * 1.6) < 80 : Math.abs(p.x - m.x) < 38 && p.y > m.y - 205 && p.y < m.y + 10);
    if (here && state.mate && under(state.mate)) return { kind: 'mate' };
    const person = peopleHere(state).find(under);
    if (person) return { kind: 'person', id: person.id };
    const lying = groundHere(state);
    for (let i = lying.length - 1; i >= 0; i--) {
      if (Math.hypot(p.x - lying[i].x, (p.y - lying[i].y + 14) * 1.2) < 32) return { kind: 'ground', index: i };
    }
    for (const [id, o] of Object.entries(roomOf(state).objects)) {
      const { x, y, w, h } = o.hit;
      if (!actionsOf(state, id).length) continue;
      if (p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h) return { kind: 'object', id };
    }
    const l = LIFT_HIT;
    if (here && p.x >= l.x && p.x <= l.x + l.w && p.y >= l.y && p.y <= l.y + l.h) return { kind: 'lift' };
    return null;
  }

  lampLevel(state) {
    const t = this.t;
    const flicker = Math.sin(t * 37) > 0.96 || (Math.sin(t * 0.9) > 0.985 && Math.sin(t * 60) > 0) ? 0.45 : 1;
    const night = state.clock.hour < 6 || state.clock.hour >= 22;
    return (night ? 0.3 : 1) * flicker;
  }

  // The man with the keys, in a coat no prisoner is issued.
  inspector(ctx, state, t) {
    const at = inspectorAt(state);
    this.keeper ??= {};
    const who = (this.keeper[state.seed] ??= { ...createCharacter(`${state.seed}:inspector`), shirt: '#2a2f3a', pants: '#171a21', height: 1.1, build: 1.15 });
    return [at.y, () => drawCharacter(ctx, at.x, at.y, who, { pose: at.moving ? 'walk' : 'idle', face: at.moving ? 'left' : 'down', t, weak: 0, scale: 1.02 + ((at.y - 430) / 470) * 0.2, weapon: 'pipe' })];
  }

  // The guard who walks you: cap on, pipe in hand, and now and then a cigarette with his back to you.
  warden(ctx, state, t) {
    const w = state.warden;
    const resting = smoking(state);
    const look = (this.guard ??= {});
    const who = (look[`${state.seed}:${state.floor}`] ??= { ...createCharacter(`${state.seed}:${state.floor}:warden`), shirt: '#3f4a33', pants: '#20241c', height: 1.08, build: 1.2 });
    const scale = 1.02 + ((w.y - 430) / 470) * 0.2;
    const fighting = state.fight && state.fight.time > 5;
    drawCharacter(ctx, w.x, w.y, who, { pose: w.moving ? 'walk' : fighting || w.armed ? 'windup' : 'idle', face: w.face, t, weak: 0, scale, weapon: 'pipe' });
    const top = w.y - 212 * scale;
    rrect(ctx, w.x - 26, top - 4, 52, 16, 7, '#252b1e', '#10171a', 3);
    rrect(ctx, w.x - 6 + (w.face === 'right' ? 16 : -16), top + 8, 24, 6, 3, '#10171a');
    ellipse(ctx, w.x, top + 3, 5, 5, '#d5b84a');
    if (resting) {
      const mouth = w.x + (w.face === 'right' ? 22 : -22);
      ellipse(ctx, mouth, top + 40, 4, 4, '#ff9a3c');
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.6 + i / 3) % 1;
        ellipse(ctx, mouth + Math.sin(k * 6 + i) * 9, top + 34 - k * 70, 6 + k * 12, 6 + k * 12, `rgba(210,214,200,${0.55 * (1 - k)})`);
      }
    } else if (w.armed || fighting) {
      glow(ctx, w.x, top - 34, 30, '255,90,60', 0.9);
      rrect(ctx, w.x - 4, top - 50, 8, 22, 3, '#ff6a50', '#10171a', 2);
      ellipse(ctx, w.x, top - 20, 5, 5, '#ff6a50', '#10171a', 2);
    }
  }

  draw(state, dt, settings) {
    this.t += dt;
    const t = this.t;
    const { ctx } = this;
    const { lift, player, body } = state;
    const here = inCell(state);
    const place = roomOf(state);
    const shellKey = `${state.seed}:${state.floor}:${place.id}`;
    if (this.shellKey !== shellKey) {
      this.shell = here ? room.bakeShell(state.floor) : room.bakeShell(state.floor, { cell: false, key: place.id });
      if (!here) drawDecor(this.shell.getContext('2d'), place.type);
      this.shellKey = shellKey;
      this.cam.scale = 0; // jump the camera, do not glide between rooms
    }
    this.updateCamera(dt, player);
    const { cam } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#070d0f';
    ctx.fillRect(0, 0, this.el.width, this.el.height);
    this.shake = Math.max(0, this.shake - dt * 30);
    const jolt = settings.effects ? Math.sin(t * 90) * this.shake : 0;
    ctx.setTransform(cam.scale, 0, 0, cam.scale, this.el.width / 2 - cam.x * cam.scale + jolt, this.el.height / 2 - cam.y * cam.scale);

    const travel = TIME.liftTravelSeconds;
    if (here) room.drawShaft(ctx, t, lift, Math.min(1, lift.t / travel), state.chain);
    const offset = here ? room.liftOffset(lift, travel) : null;
    if (offset !== null) {
      room.drawCage(ctx, offset, () => {
        lift.cargo.forEach((item, i) => {
          if (!item) return;
          const q = liftSlotPos(i);
          ellipse(ctx, q.x, q.y + 20, 25, 7, 'rgba(0,0,0,0.3)');
          const hot = this.hover?.kind === 'cargo' && this.hover.slot === i;
          if (hot) glow(ctx, q.x, q.y, 50, '255,235,160', 0.65);
          drawItem(ctx, item.id, q.x, q.y - (hot ? 5 : 0), 54, item.fresh);
        });
      });
    }
    ctx.drawImage(this.shell, 0, 0);
    const hot = (id) => this.hover?.kind === 'object' && this.hover.id === id;
    const emptied = (id) => state.loot[objectKey(state, id)]?.length === 0;
    const props = here ? [] : Object.entries(place.objects);
    if (here) {
      const hoursLeft = hoursUntilLift(lift, state.clock);
      room.drawOpeningFrame(ctx, t, lift, lift.phase === 'away' && hoursLeft <= TIME.liftWarningHours, hoursLeft);
      room.drawWallProps(ctx, t, { lockerEmpty: !state.stashes.locker.length, drip: state.drip, dripMax: DRIP_HOURS * 2, rulesRead: state.rulesRead });
      room.drawVent(ctx, !state.stashes.vent.length);
      const at = (id) => this.hover?.kind === 'object' && this.hover.id === id;
      room.drawRatRun(ctx, trapsHere(state).length, trapsHere(state).filter((t) => trapReady(state, t)).length, at('ratrun'));
      room.drawHideout(ctx, at('hideout'));
    } else {
      for (const [id, o] of props) {
        if (o.kind === 'door') drawDoor(ctx, o, { locked: isLocked(state, id), hot: hot(id), today: o.to === allowedArea(state) });
        else if (!o.at && o.kind !== 'note' && o.kind !== 'incident') drawProp(ctx, o, { empty: emptied(id), hot: hot(id), t, on: !!state.power[state.floor] });
      }
    }
    if (place.type === 'corridor') {
      const holder = holderOf(state);
      drawMark(ctx, 485, 290, holder, FACTIONS[holder].color);
      drawMark(ctx, 1110, 290, holder, FACTIONS[holder].color);
    }
    const event = eventOn(state);
    if (here) {
      drawSignal(ctx, 1300, 128, event, t);
    } else drawSignal(ctx, 800, 150, event, t);
    const lamp = isDark(state) ? 0.04 : here && event === 'blackout' ? 0.08 : this.lampLevel(state);
    room.drawLamp(ctx, lamp);
    if (place.variant === 'flooded') drawWater(ctx, t);

    const action = state.action;
    const weak = weakness(body);
    const depthScale = 1.02 + ((player.y - 430) / 470) * 0.2;
    if (!here && event === 'riot') drawRiot(ctx, t);
    if (here && state.endless) drawWeeks(ctx, weeksSurvived(state));
    if (here && state.happening) drawHappening(ctx, state.happening.id, place.objects[state.happening.id], t, state, hot(state.happening.id));
    const person = () => {
      if (state.sleeping && here) return;
      if (action?.type === 'faint' || state.dead || state.sleeping) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(Math.PI / 2 - 0.08);
        drawCharacter(ctx, 0, 70, state.character, { pose: 'idle', face: 'down', t: 0, weak: 1, scale: depthScale });
        ctx.restore();
        return;
      }
      const pose = fightPose(state.fight?.you) ?? (action ? action.type : player.moving ? (player.running ? 'run' : 'walk') : 'idle');
      drawCharacter(ctx, player.x, player.y, state.character, {
        pose, face: player.face, t, weak, scale: depthScale, weapon: equippedWeapon(state.inventory)?.id,
        held: action?.item && (action.type === 'eat' || action.type === 'drink') ? action.item : null, drawHeld: drawItem,
      });
    };
    const sleeper = state.sleeping
      ? () => {
          const c = state.character;
          ctx.save();
          ctx.translate(262, 548);
          ellipse(ctx, 0, 40, 36, 52, c.shirt, '#10171a', 3);
          ellipse(ctx, 0, -14, 27, 27, c.skin, '#10171a', 3);
          if (c.hairStyle !== 'bald') ellipse(ctx, -5, -27, 29, 17, c.hairColor, '#10171a', 3);
          ellipse(ctx, 3, -10, 5, 1.6, '#10171a');
          ellipse(ctx, 17, -10, 4, 1.6, '#10171a');
          ctx.restore();
        }
      : null;

    const m = state.mate;
    const actor = (m, fighting) => () => {
      const swings = fighting === true ? state.fight.them : fighting;
      const scale = 1.02 + ((m.y - 430) / 470) * 0.2;
      if (m.state !== 'idle' && m.state !== 'yield') {
        // Lying down: asleep, collapsed or gone.
        ctx.save();
        ctx.translate(m.x, m.y - 12);
        ctx.rotate(-Math.PI / 2 + 0.06);
        if (m.state === 'dead') ctx.filter = 'grayscale(0.85) brightness(0.6)';
        drawCharacter(ctx, 0, 90, m.character, { face: 'down', t: m.state === 'asleep' ? 0.05 : 0, weak: 1, scale: scale * 0.92 });
        ctx.restore();
        return;
      }
      // Two of theirs going at each other trade blows out of step.
      const scuffle = m.brawl ? ['windup', 'punch', 'guard', 'hurt'][(Math.floor(t * 4) + (m.role === 'raider' ? 2 : 0)) % 4] : null;
      const pose = m.state === 'yield' ? 'yield' : scuffle ?? fightPose(swings ?? null) ?? (m.task?.type === 'eat' || m.task?.type === 'drink' ? m.task.type : m.task?.type === 'grab' ? 'grab' : m.task?.type === 'sip' ? 'fill' : m.moving ? 'walk' : 'idle');
      drawCharacter(ctx, m.x, m.y, m.character, { pose, face: m.face, t: t + 1.7, weak: weakness(m.body), scale, held: m.loot || m.barter ? m.pocket[0]?.id : m.task?.item, drawHeld: drawItem, // Nothing sharp is on show with the guard at their shoulder.
        weapon: !here && !fighting && lawNear(state, m) ? null : m.weapon?.id });
      if (fighting) {
        // Their remaining strength, and a tell before every blow.
        rrect(ctx, m.x - 44, m.y - 258, 88, 11, 5, 'rgba(8,14,16,0.85)');
        rrect(ctx, m.x - 42, m.y - 256, Math.max(3, 84 * m.body.health / 100), 7, 3, '#d0524a', null);
        const f = swings;
        if (f.move && !f.hit) {
          const heavy = f.move === 'heavy';
          glow(ctx, m.x, m.y - 285, heavy ? 36 : 24, heavy ? '255,80,50' : '255,200,80', 0.9);
          ellipse(ctx, m.x, m.y - 285, heavy ? 10 : 7, heavy ? 10 : 7, heavy ? '#ff5038' : '#ffd060', '#10171a', 3);
        }
      }
      if (m.id && state.jobs.some((j) => j.target === m.id && j.floor === state.floor && !j.done)) {
        // The one the errand is about.
        const bob = Math.sin(t * 3) * 5;
        glow(ctx, m.x, m.y - 278 + bob, 30, '255,225,130', 0.7);
        ctx.fillStyle = '#ffd060';
        ctx.fillRect(m.x - 6, m.y - 292 + bob, 12, 18);
        ctx.fillRect(m.x - 6, m.y - 268 + bob, 12, 8);
      }
      if (m.demand > 0) {
        rrect(ctx, m.x - 40, m.y - 262, 80, 10, 5, 'rgba(8,14,16,0.85)');
        rrect(ctx, m.x - 38, m.y - 260, 76 * Math.min(1, m.demand / 9), 6, 3, '#d0524a', null);
      }
    };
    const bedroll = () => {
      ellipse(ctx, 1145, 815, 108, 30, 'rgba(0,0,0,0.3)');
      rrect(ctx, 1052, 782, 184, 54, 14, '#59503f');
      rrect(ctx, 1188, 790, 40, 38, 10, '#8f8a74');
      rrect(ctx, 1060, 790, 100, 38, 8, '#4a4038', '#10171a', 2);
      if (m?.pocket.length) rrect(ctx, 1048, 768, 34, 28, 10, '#6f6a55');
    };

    // Things left lying about.
    const litter = groundHere(state).map((g, i) => [g.y - 6, () => {
      const hot = this.hover?.kind === 'ground' && this.hover.index === i;
      ellipse(ctx, g.x, g.y + 2, 22, 7, 'rgba(0,0,0,0.35)');
      glow(ctx, g.x, g.y - 16, hot ? 52 : 30, '255,235,160', hot ? 0.6 : 0.18);
      drawItem(ctx, g.id, g.x, g.y - (hot ? 22 : 18), 46, g.fresh);
      if (g.qty > 1) {
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f1ead0';
        ctx.fillText(`×${g.qty}`, g.x + 22, g.y);
      }
    }]);

    if (!here) for (const h of place.hazards) drawHazard(ctx, h, hazardState(state, h), t);
    const found = here ? null : incidentHere(state);
    const spot = () => drawIncident(ctx, found, place.objects.incident, t, hot('incident'), state.seed);
    // A man stands among the others; a thing lies under their feet.
    const standing = found?.startsWith('elder_') && found !== 'elder_gone';
    if (found && !standing) spot();
    // A note lies flat on the floor, under everything.
    for (const [id, o] of props) if (o.kind === 'note') drawProp(ctx, o, { empty: false, hot: hot(id), t });

    // Painter's order by depth (the y where each thing touches the floor).
    const layers = !here ? [
      ...props.filter(([, o]) => o.at).map(([id, o]) => [o.kind === 'hatch' ? 0 : o.at.y, () => drawProp(ctx, o, { empty: emptied(id), hot: hot(id), t })]),
      [player.y, person],
      ...litter,
      ...place.obstacles.filter((o) => o.shape).map((o) => [o.y2, () => drawBlock(ctx, o)]),
      ...(standing ? [[place.objects.incident.hit.y + 74, spot]] : []),
      ...peopleHere(state).map((q) => [q.y, actor(q, state.fight?.npc === q.id ? state.fight.them : state.fight?.side === q.id ? state.fight.flank : null)]),
      ...(escort(state) ? [[m.y, actor(m, false)]] : []),
      ...(state.warden?.room === state.room ? [[state.warden.y, () => this.warden(ctx, state, t)]] : []),
    ] : [
      [690, () => room.drawCot(ctx, sleeper)],
      [650, () => room.drawStove(ctx, t, action?.type === 'cook', (x, y) => action.item && drawItem(ctx, action.item, x, y, 52))],
      [838, () => room.drawCrate(ctx, !state.stashes.crate.length)],
      [player.y, person],
      [700, bedroll],
      [668, () => room.drawChest(ctx, this.chestOpen, hot('chest'))],
      ...litter,
      ...(m ? [[m.y, actor(m, !!state.fight && !state.fight.npc)]] : []),
      ...(state.inspection || state.sweep ? [this.inspector(ctx, state, t)] : []),
    ];
    layers.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());

    if (action && action.type !== 'faint') {
      const w = 80;
      rrect(ctx, player.x - w / 2, player.y - 262, w, 10, 5, 'rgba(8,14,16,0.85)');
      rrect(ctx, player.x - w / 2 + 2, player.y - 260, Math.max(4, (w - 4) * Math.min(1, action.t / action.duration)), 6, 3, '#e6d69a', null);
    }

    if (place.variant === 'foul') drawFumes(ctx, t);

    if (settings.effects) {
      for (const p of this.particles) {
        p.x = (p.x + Math.sin(t * 0.3 + p.s * 9) * 0.12 + WORLD.w) % WORLD.w;
        p.y = (p.y + p.s * 0.09) % 840;
        ellipse(ctx, p.x, p.y, p.s * 1.5, p.s * 1.5, 'rgba(230,230,200,0.16)');
      }
    }

    this.drawLight(state, lamp);
    if (state.fight) {
      const y = state.fight.you;
      if (y.counter > 0) glow(ctx, player.x, player.y - 120, 110, '255,235,150', 0.4);
    }
    for (const s of this.sparks) {
      s.t += dt;
      const k = s.t / 0.25;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + s.x;
        ctx.moveTo(s.x + Math.cos(a) * s.size * k, s.y + Math.sin(a) * s.size * k);
        ctx.lineTo(s.x + Math.cos(a) * s.size * (0.5 + k), s.y + Math.sin(a) * s.size * (0.5 + k));
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    this.sparks = this.sparks.filter((s) => s.t < 0.25);
    if (m && alive(m)) glow(ctx, m.x, m.y - 110, 130, '150,140,100', 0.07);
    room.drawForeground(ctx, (WORLD.w / 2 - cam.x) * 0.18);

    // Item / object name under the pointer (name only; the picture is the thing itself).
    const gone = (this.hover?.kind === 'ground' && !groundHere(state)[this.hover.index]) || (this.hover?.kind === 'object' && !place.objects[this.hover.id]) || (this.hover?.kind === 'person' && !peopleHere(state).some((o) => o.id === this.hover.id));
    const label = gone ? null : this.labelFor?.(this.hover);
    if (label) {
      ctx.font = '600 22px system-ui, sans-serif';
      const q = this.hover.kind === 'cargo' ? liftSlotPos(this.hover.slot) : null;
      const who = this.hover.kind === 'person' ? peopleHere(state).find((o) => o.id === this.hover.id) : null;
      const thing = this.hover.kind === 'ground' ? groundHere(state)[this.hover.index] : null;
      const at = thing ? { x: thing.x, y: thing.y - 58 } : q ? { x: q.x, y: q.y - 46 } : who ? { x: who.x, y: who.y - (who.state === 'dead' ? 80 : 250) } : this.hover.kind === 'mate' ? { x: m.x, y: m.y - (m.state === 'idle' ? 250 : 80) } : { x: place.objects[this.hover.id].hit.x + place.objects[this.hover.id].hit.w / 2, y: place.objects[this.hover.id].hit.y - 14 };
      const tw = ctx.measureText(label).width + 24;
      const lx = Math.min(WORLD.w - tw / 2 - 8, Math.max(tw / 2 + 8, at.x));
      rrect(ctx, lx - tw / 2, at.y - 18, tw, 34, 8, 'rgba(9,18,21,0.92)', '#8a8c70', 2);
      ctx.fillStyle = '#f1ead0';
      ctx.textAlign = 'center';
      ctx.fillText(label, lx, at.y + 7);
    }

    // Screen-space mood: vignette, and a slow red pulse when the body is failing.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const { width: w, height: h } = this.el;
    const need = Math.min(body.hunger, body.thirst, body.health);
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, need < 20 ? `rgba(95,12,8,${0.6 + Math.sin(t * 3) * 0.18})` : 'rgba(0,4,6,0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    if (state.sleeping || action?.type === 'faint') {
      ctx.fillStyle = `rgba(2,6,10,${state.sleeping ? 0.55 : 0.75})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  drawLight(state, lamp) {
    const here = inCell(state);
    const dark = isDark(state);
    const d = this.dark.getContext('2d');
    d.setTransform(0.5, 0, 0, 0.5, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, WORLD.w, WORLD.h);
    d.fillStyle = `rgba(3,12,18,${dark ? 0.9 : 0.64 - lamp * 0.22})`;
    d.fillRect(0, 0, WORLD.w, WORLD.h);
    d.globalCompositeOperation = 'destination-out';
    glow(d, 800, 250, 640, '0,0,0', 0.85 * lamp);
    glow(d, 800, 640, 540, '0,0,0', 0.7 * lamp);
    glow(d, state.player.x, state.player.y - 90, dark ? 330 : 230, '0,0,0', dark ? 0.85 : 0.5);
    if (here && state.lift.phase !== 'away') glow(d, 800, 300, 330, '0,0,0', 0.8);
    if (here && state.action?.type === 'cook') glow(d, 1372, 570, 260, '0,0,0', 0.8);
    this.ctx.drawImage(this.dark, 0, 0, WORLD.w, WORLD.h);
    this.ctx.globalCompositeOperation = 'lighter';
    glow(this.ctx, 800, 70, 430, '150,135,85', 0.2 * lamp);
    if (here && state.lift.phase === 'docked') glow(this.ctx, 800, 330, 260, '70,90,70', 0.2);
    this.ctx.globalCompositeOperation = 'source-over';
  }
}
