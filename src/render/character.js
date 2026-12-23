// Procedural 2D rig. Feet are at (0,0); the figure is about 200 units tall at scale 1.
import { PAL, ellipse, rrect, poly } from './util.js';

const INK = PAL.ink;

// Outlined limb through joints: the ink pass first, then the colour pass.
function limb(ctx, pts, width, color) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, c] of [[width + 6, INK], [width, color]]) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

function ponytail(ctx, view, hy, col) {
  const pts = view === 'side' ? [[-20, hy - 8], [-34, hy + 12], [-30, hy + 36]] : view === 'up' ? [[0, hy - 8], [3, hy + 14], [0, hy + 40]] : [[16, hy - 8], [34, hy + 8], [32, hy + 34]];
  limb(ctx, pts, 12, col);
}

function hair(ctx, c, view, hy) {
  const col = c.hairColor;
  if (c.hairStyle === 'bald') return ellipse(ctx, -5, hy - 17, 7, 3, 'rgba(255,255,255,0.25)');
  ctx.fillStyle = col;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  const cap = (drop) => {
    ctx.beginPath();
    ctx.arc(0, hy - 2, 27, Math.PI, 0);
    if (view === 'up') ctx.bezierCurveTo(28, hy + drop, -28, hy + drop, -27, hy - 2);
    else if (view === 'side') {
      ctx.lineTo(24, hy - 9);
      ctx.quadraticCurveTo(0, hy - 14, -6, hy + drop * 0.6);
      ctx.lineTo(-27, hy + drop * 0.6);
    } else ctx.quadraticCurveTo(0, hy - 24, -27, hy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  const back = view === 'side' ? -20 : 0;
  if (c.hairStyle === 'buzz') {
    ctx.globalAlpha *= 0.75;
    cap(10);
    ctx.globalAlpha /= 0.75;
    return;
  }
  if (c.hairStyle === 'mop') for (const x of [-20, -7, 7, 19]) ellipse(ctx, x, hy - 20, 11, 11, col);
  if (c.hairStyle === 'tail' && view === 'side') ponytail(ctx, view, hy, col);
  if (c.hairStyle === 'bun') ellipse(ctx, back * 1.1, hy - 30, 13, 12, col, INK, 3);
  cap(c.hairStyle === 'crop' || c.hairStyle === 'mop' ? 16 : 24);
  if (c.hairStyle === 'tail' && view === 'up') ponytail(ctx, view, hy, col);
  if (c.hairStyle === 'bob' || c.hairStyle === 'long') {
    const len = c.hairStyle === 'long' ? 52 : 24;
    if (view === 'up') rrect(ctx, -27, hy - 8, 54, len, 16, col, INK, 3);
    else if (view === 'side') rrect(ctx, -30, hy - 8, 22, len, 10, col, INK, 3);
    else for (const s of [-1, 1]) limb(ctx, [[s * 24, hy - 6], [s * 26, hy - 8 + len - 8]], 9, col);
  }
}

// pose: idle | walk | run | eat | drink | search | pry | grab | cook | fill | listen
//       guard | windup | punch | heavyUp | heavy | shove | dodge | hurt | yield
export function drawCharacter(ctx, x, y, c, { pose = 'idle', face = 'down', t = 0, weak = 0, scale = 1, held = null, drawHeld, weapon = null } = {}) {
  const moving = pose === 'walk' || pose === 'run';
  const kneel = pose === 'yield';
  const crouch = pose === 'search' || pose === 'pry' ? 34 : kneel ? 46 : pose === 'dodge' ? 30 : pose === 'guard' ? 10 : 0;
  const cycle = t * (pose === 'run' ? 13 : 9 - weak * 3);
  const swing = moving ? Math.sin(cycle) : 0;
  const bob = moving ? Math.abs(Math.cos(cycle)) * 5 : Math.sin(t * (2 + weak * 2)) * 1.6;
  const slump = weak * 13 + (pose === 'run' ? 5 : pose === 'hurt' ? -12 : pose === 'punch' || pose === 'shove' ? 8 : pose === 'heavy' ? 16 : 0);
  const view = face === 'up' ? 'up' : face === 'down' ? 'down' : 'side';
  const shirtShade = shade(c.shirt, 0.72);

  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, 2, 40 * c.build, 12, 'rgba(0,0,0,0.42)');
  ctx.scale(scale * (face === 'left' ? -1 : 1), scale * c.height);

  const hip = -78 + crouch * 0.7 - bob * 0.5;
  const shoulder = -134 + crouch - bob + slump * 0.6;
  const hy = shoulder - 30 + slump * 0.4;
  const lean = view === 'side' ? slump * 0.9 + crouch * 0.6 + (pose === 'listen' ? 8 : 0) : 0;
  const bw = (view === 'side' ? 16 : 25) * c.build;

  // Legs
  const legs = view === 'side'
    ? [1, -1].map((s) => ({ s, pts: [[0, hip], [s * swing * 18 + crouch * 0.7, (hip + 0) / 2 - 2], [s * swing * 30, -5 - Math.max(0, s * Math.cos(cycle)) * (moving ? 12 : 0)]] }))
    : [-1, 1].map((s) => {
        const lift = moving ? Math.max(0, s * swing) * 14 : 0;
        return { s, pts: [[s * 12, hip], [s * (13 + crouch * 0.4), (hip - lift) / 2 - 3], [s * (13 + crouch * 0.15), -5 - lift]] };
      });
  for (const [i, leg] of legs.entries()) {
    const color = view === 'side' && i === 1 ? shade(c.pants, 0.7) : c.pants;
    limb(ctx, leg.pts, 17, color);
    const [fx, fy] = leg.pts[2];
    rrect(ctx, fx - 10 + (view === 'side' ? 3 : 0), fy - 5, view === 'side' ? 25 : 20, 11, 5, '#22282a');
  }

  // Arms: hand targets per pose
  const handY = hip + 6;
  let arms = [-1, 1].map((s) => {
    const sx = view === 'side' ? lean : s * (bw + 4);
    const reach = moving ? (view === 'side' ? s * swing * -28 : 0) : 0;
    const hand = view === 'side' ? [lean + reach, handY] : [s * (bw + 10), handY + (moving ? s * swing * 9 : 0)];
    return { s, sx, hand };
  });
  const main = arms[1];
  const chew = Math.sin(t * 14) * 3;
  if (pose === 'eat' || pose === 'drink') main.hand = [view === 'side' ? lean + 24 : 10, hy + 16 + chew];
  if (pose === 'grab') arms.forEach((a) => (a.hand = view === 'side' ? [52, shoulder + 10] : [a.s * 16, shoulder - 34]));
  if (pose === 'cook' || pose === 'fill') arms.forEach((a) => (a.hand = view === 'side' ? [48 + a.s * 4, shoulder + 30 + Math.sin(t * 6 + a.s) * 4] : [a.s * 14, shoulder + 20]));
  // Fighting stances. In front/back view the hands move toward the opponent's side.
  const fwd = view === 'up' ? -1 : 1;
  if (pose === 'guard') arms.forEach((a) => (a.hand = view === 'side' ? [34 + a.s * 5, shoulder + 4 + a.s * 8] : [a.s * 8, shoulder + 2]));
  if (pose === 'windup') main.hand = view === 'side' ? [-26, shoulder + 12] : [40, shoulder + 8];
  if (pose === 'punch') main.hand = view === 'side' ? [70, shoulder + 10] : [8, shoulder + 14 + fwd * 34];
  if (pose === 'heavyUp') main.hand = view === 'side' ? [-20, hy - 34] : [40, hy - 30];
  if (pose === 'heavy') main.hand = view === 'side' ? [66, shoulder + 40] : [4, shoulder + 30 + fwd * 30];
  if (pose === 'shove') arms.forEach((a) => (a.hand = view === 'side' ? [62, shoulder + 14 + a.s * 6] : [a.s * 18, shoulder + 12 + fwd * 24]));
  if (pose === 'hurt') arms.forEach((a) => (a.hand = view === 'side' ? [-24 + a.s * 6, shoulder + 16] : [a.s * 52, shoulder + 22]));
  if (kneel) arms.forEach((a) => (a.hand = view === 'side' ? [28 + a.s * 8, hy - 8] : [a.s * 46, hy - 6]));
  if (crouch && pose !== 'yield' && pose !== 'guard' && pose !== 'dodge') arms.forEach((a) => (a.hand = view === 'side' ? [46 + Math.sin(t * 9 + a.s * 2) * 9, hip + 24] : [a.s * 20 + Math.sin(t * 9 + a.s * 2) * 8, hip + 4]));
  if (pose === 'listen') main.hand = [view === 'side' ? 40 : 30, shoulder - 8];

  const drawArm = (a, color) => {
    const sy = shoulder + 8;
    const elbow = [(a.sx + a.hand[0]) / 2 + (view === 'side' ? -6 : a.s * 6), (sy + a.hand[1]) / 2 + 4];
    limb(ctx, [[a.sx, sy], elbow, a.hand], 12, color);
    ellipse(ctx, a.hand[0], a.hand[1], 7.5, 7.5, c.skin, INK, 3);
  };
  const behind = view === 'up' && ['eat', 'drink', 'grab', 'cook', 'fill'].includes(pose);
  if (view === 'side') drawArm(arms[0], shirtShade);
  if (behind) arms.forEach((a) => drawArm(a, shirtShade));

  // Torso
  poly(ctx, [[lean - bw, shoulder], [lean + bw, shoulder], [bw * 0.82, hip + 6], [-bw * 0.82, hip + 6]], c.shirt, INK, 3.5);
  poly(ctx, [[lean + bw * 0.35, shoulder + 3], [lean + bw - 3, shoulder + 3], [bw * 0.82 - 3, hip + 2], [bw * 0.3, hip + 2]], shirtShade);
  rrect(ctx, -bw * 0.84, hip - 2, bw * 1.68, 9, 3, shade(c.pants, 0.65), INK, 2);
  if (view === 'down') {
    rrect(ctx, lean - 17, shoulder + 14, 20, 12, 2, '#d6d0b8', INK, 2); // inmate tag
    ctx.fillStyle = INK;
    ctx.fillRect(lean - 14, shoulder + 19, 14, 2.5);
  }

  // Head
  rrect(ctx, lean - 8, hy + 17, 16, 18, 5, shade(c.skin, 0.8), INK, 2);
  ctx.save();
  ctx.translate(lean + (view === 'side' ? 5 : 0), 0);
  if (view === 'down' && c.hairStyle === 'tail') ponytail(ctx, view, hy, c.hairColor);
  ellipse(ctx, 0, hy, 25, 27, c.skin, INK, 3.5);
  const blink = (t % 4) < 0.12;
  const eye = (ex) => {
    if (blink || weak > 0.75) rrect(ctx, ex - 4, hy + 1, 8, 2.5, 1, INK, null);
    else ellipse(ctx, ex, hy + 2, 3, 3.8, INK);
    if (weak > 0.3) rrect(ctx, ex - 5, hy + 8, 10, 2.5, 1, 'rgba(70,30,40,0.45)', null);
  };
  const mouthOpen = (pose === 'eat' || pose === 'drink') && chew > 0;
  if (view === 'down') {
    eye(-9);
    eye(9);
    if (mouthOpen) ellipse(ctx, 0, hy + 15, 5, 4, '#4a2320');
    else rrect(ctx, -5, hy + 14 + (weak > 0.4 ? 1 : 0), 10, 2.5, 1, '#6b3a32', null);
  } else if (view === 'side') {
    eye(13);
    ellipse(ctx, 25, hy + 7, 4, 4, c.skin, INK, 2);
    rrect(ctx, 14, hy + 15, 8, mouthOpen ? 5 : 2.5, 1, '#6b3a32', null);
    ellipse(ctx, -4, hy + 4, 5, 7, shade(c.skin, 0.85), INK, 2);
  }
  hair(ctx, c, view, hy);
  ctx.restore();

  if (view === 'side') drawArm(arms[1], c.shirt);
  else if (!behind) arms.forEach((a) => drawArm(a, c.shirt));
  if (held && drawHeld && view !== 'up') drawHeld(ctx, held, main.hand[0], main.hand[1] - 4, 34);
  // The weapon stays in the striking hand and follows the swing.
  if (weapon && drawHeld && !held && !kneel) {
    const angle = pose === 'heavyUp' || pose === 'windup' ? -1.1 : pose === 'punch' || pose === 'heavy' ? 0.9 : 0.15;
    ctx.save();
    ctx.translate(main.hand[0], main.hand[1]);
    ctx.rotate(angle);
    drawHeld(ctx, weapon, 14, -18, weapon === 'shiv' ? 40 : 66);
    ellipse(ctx, 0, 0, 7.5, 7.5, c.skin, INK, 3);
    ctx.restore();
  }
  ctx.restore();
}
