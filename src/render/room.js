// The first cell: baked concrete shell plus the props that change at runtime.
import { PAL, canvas, poly, path, rrect, ellipse, box, vgrad, glow } from './util.js';
import { WORLD, FLOOR } from '../data/room.js';
import { TIME } from '../data/config.js';
import { createRng } from '../core/rng.js';

const INK = PAL.ink;
export const OPENING = { x: 596, y: 142, w: 408, h: 290 };

function grime(ctx, rng, x, y, w, h, n, colors, maxR) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rng.pick(colors);
    ctx.beginPath();
    ctx.ellipse(x + rng() * w, y + rng() * h, 1 + rng() * maxR, 1 + rng() * maxR * 0.6, rng() * 3, 0, 7);
    ctx.fill();
  }
}

function crack(ctx, rng, x, y, len) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < len; i++) {
    x += rng() * 18 - 7;
    y += rng() * 14 - 3;
    ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(10,18,20,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function pipe(ctx, pts, width, color) {
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  for (const [w, c, dy] of [[width + 5, INK, 0], [width, color, 0], [width * 0.22, 'rgba(255,255,255,0.18)', -width * 0.22]]) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy)));
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  }
}

export function bakeShell(floorNumber, { cell = true, key = '' } = {}) {
  const c = canvas(WORLD.w, WORLD.h);
  const ctx = c.getContext('2d');
  const rng = createRng('shell', floorNumber, key);
  const { backY, frontY, backLeft: bl, backRight: br, frontLeft: fl, frontRight: fr } = FLOOR;

  // Floor
  ctx.fillStyle = '#141f22';
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  const floorPts = [[bl, backY], [br, backY], [fr, frontY], [fl, frontY]];
  poly(ctx, floorPts, vgrad(ctx, backY, frontY, '#394648', '#566060', '#3b4546'));
  ctx.save();
  path(ctx, floorPts);
  ctx.clip();
  const rows = [backY, 478, 535, 603, 682, 775, 885, frontY + 40];
  const cols = 11;
  for (let r = 0; r < rows.length - 1; r++) {
    for (let i = -1; i <= cols; i++) {
      const xa = (y) => {
        const k = (y - backY) / (frontY - backY);
        return bl + (fl - bl) * k + ((br - bl + (fr - fl - (br - bl)) * k) / cols) * (i + (r % 2) * 0.5);
      };
      const w = (br - bl) / cols;
      const tone = rng() * 0.14 - 0.07;
      poly(ctx, [[xa(rows[r]), rows[r]], [xa(rows[r]) + w * (1 + (rows[r] - backY) / 1600), rows[r]], [xa(rows[r + 1]) + w * (1 + (rows[r + 1] - backY) / 1600), rows[r + 1]], [xa(rows[r + 1]), rows[r + 1]]],
        tone > 0 ? `rgba(210,225,215,${tone})` : `rgba(0,10,14,${-tone * 2})`, 'rgba(8,16,18,0.5)', 2);
    }
  }
  grime(ctx, rng, fl, backY, fr - fl, frontY - backY, 1700, ['rgba(10,20,20,0.2)', 'rgba(150,165,155,0.1)', 'rgba(70,45,30,0.12)'], 4);
  for (let i = 0; i < 9; i++) glow(ctx, 250 + rng() * 1100, 470 + rng() * 390, 40 + rng() * 80, rng.pick(['8,14,16', '60,40,25']), 0.35);
  for (let i = 0; i < 12; i++) crack(ctx, rng, 200 + rng() * 1200, 450 + rng() * 420, rng.int(3, 8));
  // floor drain
  ellipse(ctx, 1085, 540, 36, 15, '#222c2e', INK, 4);
  for (let x = 1062; x <= 1108; x += 11) rrect(ctx, x, 530, 4, 20, 2, INK, null);
  ctx.restore();

  // Back wall
  ctx.fillStyle = vgrad(ctx, 60, backY, '#2a3c3f', '#536060', '#3a4749');
  ctx.fillRect(bl, 60, br - bl, backY - 60);
  grime(ctx, rng, bl, 60, br - bl, backY - 70, 2200, ['rgba(8,18,20,0.2)', 'rgba(170,185,175,0.1)', 'rgba(20,50,52,0.16)'], 3);
  for (const y of [185, 310]) {
    ctx.fillStyle = 'rgba(8,16,18,0.45)';
    ctx.fillRect(bl, y, br - bl, 3);
  }
  for (let x = bl + 190; x < br; x += 205) {
    ctx.fillStyle = 'rgba(8,16,18,0.4)';
    ctx.fillRect(x, 60, 3, backY - 60);
    for (const y of [80, 170, 200, 295, 325, 405]) ellipse(ctx, x + 16, y, 4, 4, '#222e30');
  }
  for (let i = 0; i < 26; i++) {
    const x = bl + rng() * (br - bl);
    const y = 90 + rng() * 120;
    const h = 40 + rng() * 150;
    ctx.fillStyle = vgrad(ctx, y, y + h, 'rgba(120,70,42,0.45)', 'rgba(120,70,42,0)');
    ctx.fillRect(x, y, 2 + rng() * 7, h);
  }
  for (let i = 0; i < 7; i++) crack(ctx, rng, bl + rng() * 1100, 70 + rng() * 260, rng.int(4, 9));
  ctx.fillStyle = vgrad(ctx, backY - 34, backY, 'rgba(10,20,22,0)', 'rgba(10,20,22,0.7)');
  ctx.fillRect(bl, backY - 34, br - bl, 34);

  // Side walls (darker, converging toward the back)
  poly(ctx, [[0, 0], [bl, 60], [bl, backY], [fl, frontY], [0, WORLD.h]], vgrad(ctx, 0, WORLD.h, '#152427', '#2d3c3e', '#111c1f'), INK, 4);
  poly(ctx, [[WORLD.w, 0], [br, 60], [br, backY], [fr, frontY], [WORLD.w, WORLD.h]], vgrad(ctx, 0, WORLD.h, '#152427', '#2a393b', '#111c1f'), INK, 4);
  for (const k of [0.33, 0.66]) {
    for (const [xa, xb] of [[bl, 0], [br, WORLD.w]]) {
      ctx.beginPath();
      ctx.moveTo(xa, 60 + (backY - 60) * k);
      ctx.lineTo(xb, WORLD.h * k);
      ctx.strokeStyle = 'rgba(6,12,14,0.6)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  grime(ctx, rng, 0, 80, bl, 700, 260, ['rgba(5,12,14,0.35)', 'rgba(110,70,45,0.14)'], 5);
  grime(ctx, rng, br, 80, WORLD.w - br, 700, 260, ['rgba(5,12,14,0.35)', 'rgba(110,70,45,0.14)'], 5);

  // Ceiling and service pipes
  poly(ctx, [[0, 0], [WORLD.w, 0], [br, 60], [bl, 60]], '#101b1e', INK, 4);
  pipe(ctx, [[0, 40], [bl + 10, 86], [560, 86], [580, 108], [1020, 108], [1040, 86], [br - 10, 86], [WORLD.w, 40]], 17, PAL.rust);
  pipe(ctx, [[bl, 118], [1110, 118], [1122, 132], [1122, 290]], 11, PAL.steel);
  for (const x of [260, 470, 760, 900, 1190]) rrect(ctx, x, x > 600 && x < 1000 ? 96 : 74, 14, 26, 3, PAL.steelLight);

  if (!cell) {
    // Every other room: no shaft, its own tint.
    ctx.fillStyle = rng.pick(['rgba(70,45,25,0.12)', 'rgba(20,60,55,0.14)', 'rgba(30,35,70,0.13)', 'rgba(0,0,0,0.12)']);
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    return c;
  }

  // Stencilled floor number
  ctx.font = '900 54px "Arial Narrow", "Roboto Condensed", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(214,205,160,0.5)';
  ctx.fillText(String(floorNumber).padStart(3, '0'), 1030, 182);

  // Vent register on right wall
  poly(ctx, [[1494, 640], [1552, 618], [1562, 752], [1502, 736]], '#1a2628', PAL.steel, 5);

  // Cut out the shaft opening; the shaft is drawn behind this layer.
  ctx.clearRect(OPENING.x, OPENING.y, OPENING.w, OPENING.h);
  return c;
}

export function drawShaft(ctx, t, lift, phaseK, chain) {
  const { x, y, w, h } = OPENING;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = vgrad(ctx, y, y + h, '#03090b', '#0d2024', '#03080a');
  ctx.fillRect(x, y, w, h);
  // Far side of the shaft: windows of other cells, scrolling while the cage moves.
  const scroll = lift.phase === 'arriving' ? phaseK * 420 : lift.phase === 'leaving' ? 420 + phaseK * 420 : 0;
  for (let i = -1; i < 4; i++) {
    const wy = y + 30 + i * 140 + (scroll % 140);
    ctx.fillStyle = '#132a2e';
    ctx.fillRect(x, wy + 82, w, 12);
    for (let j = 0; j < 3; j++) {
      const wx = x + 62 + j * 112;
      ctx.fillStyle = '#071215';
      ctx.fillRect(wx, wy + 18, 60, 50);
      const lit = (j * 7 + i * 3 + 20) % 5;
      if (lit < 2) glow(ctx, wx + 30, wy + 44, 34, lit ? '190,150,90' : '110,170,170', 0.28 + Math.sin(t * 2 + j) * 0.04);
    }
  }
  const shake = lift.phase === 'arriving' || lift.phase === 'leaving' ? Math.sin(t * 46) * 2 : 0;
  for (const cx of [x + 24, x + w - 24]) {
    // Once sawn through, the left chain is a stump that swings.
    const stump = chain?.broken && cx === x + 24;
    for (let cy = y - 20 + (scroll % 22); cy < y + (stump ? h * 0.4 : h); cy += 22) {
      ctx.strokeStyle = '#4b5a5e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx + shake + (stump ? (Math.sin(t * 1.4) * (cy - y)) / 9 : 0), cy, 6, 12, 0, 0, 7);
      ctx.stroke();
    }
  }
  // Bright metal where the saw has bitten.
  if (!chain?.broken) for (let i = 0; i < (chain?.cuts ?? 0); i++) rrect(ctx, x + 14, y + h * 0.55 + i * 16, 20, 5, 2, '#d9a662', null);
  ctx.restore();
}

// The cage: travels down from above, docks, continues downward.
export function liftOffset(lift, travel) {
  const k = Math.min(1, lift.t / travel);
  const ease = k * k * (3 - 2 * k);
  if (lift.phase === 'arriving') return -(1 - ease) * 300;
  if (lift.phase === 'leaving') return ease * 320;
  return lift.phase === 'docked' ? 0 : null;
}

export function drawCage(ctx, dy, drawTray) {
  const { x, y, w, h } = OPENING;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(0, dy);
  // back bars
  for (let bx = x + 30; bx <= x + w - 30; bx += 58) {
    ctx.fillStyle = '#263539';
    ctx.fillRect(bx, y + 40, 6, 270);
  }
  // hanging chains + roof beam
  ctx.fillStyle = '#4b5a5e';
  for (const cx of [x + 34, x + w - 40]) ctx.fillRect(cx, y - 260, 6, 300);
  rrect(ctx, x + 18, y + 28, w - 36, 18, 3, PAL.rust);
  // two-step tray shelf
  poly(ctx, [[x + 30, 306], [x + w - 30, 306], [x + w - 14, 396], [x + 14, 396]], '#8d9691', INK, 4);
  ctx.fillStyle = 'rgba(20,35,38,0.35)';
  ctx.fillRect(x + 28, 348, w - 56, 3);
  rrect(ctx, x + 14, 396, w - 28, 30, 4, PAL.steel);
  for (let sx = x + 24; sx < x + w - 36; sx += 34) poly(ctx, [[sx, 422], [sx + 14, 400], [sx + 24, 400], [sx + 10, 422]], '#b08f3a');
  drawTray?.();
  for (const bx of [x + 18, x + w - 26]) rrect(ctx, bx, y + 28, 8, 380, 2, PAL.rustLight);
  ctx.restore();
}

export function drawOpeningFrame(ctx, t, lift, warning, hoursLeft) {
  const { x, y, w, h } = OPENING;
  for (const fx of [x - 26, x + w]) {
    rrect(ctx, fx, y - 22, 26, h + 22, 3, PAL.steel);
    for (let fy = y; fy < y + h - 10; fy += 46) ellipse(ctx, fx + 13, fy, 4, 4, '#25323a', INK, 2);
  }
  rrect(ctx, x - 40, y - 40, w + 80, 30, 4, PAL.concreteDark);
  rrect(ctx, x - 34, y + h - 4, w + 68, 12, 3, PAL.concreteLight);
  for (let sx = x - 30; sx < x + w + 20; sx += 40) poly(ctx, [[sx, y - 12], [sx + 16, y - 38], [sx + 30, y - 38], [sx + 14, y - 12]], 'rgba(180,145,55,0.55)');
  // Signal lamp: the only "timer" — amber dots fill as the next cage nears, red while it moves.
  const moving = lift.phase === 'arriving' || lift.phase === 'leaving';
  const blink = Math.sin(t * 9) > 0;
  const lampColor = moving || warning ? (blink ? '#e0503e' : '#511d19') : lift.phase === 'docked' ? '#8fd18a' : '#2c3b37';
  rrect(ctx, x + w / 2 - 70, y - 56, 140, 34, 10, '#17242a');
  ellipse(ctx, x + w / 2, y - 39, 11, 11, lampColor, INK, 3);
  if (lampColor !== '#2c3b37') glow(ctx, x + w / 2, y - 39, 46, lift.phase === 'docked' ? '130,210,130' : '230,80,60', 0.45);
  const lit = lift.phase === 'docked' ? Math.ceil(6 * (1 - lift.t / TIME.liftDockSeconds)) : Math.max(0, 6 - Math.ceil(hoursLeft / 4));
  for (let i = 0; i < 6; i++) {
    const dx = x + w / 2 + (i < 3 ? -56 + i * 14 : -28 + i * 14);
    ellipse(ctx, dx, y - 39, 4, 4, i < lit ? '#e6c25e' : '#33424a');
  }
}

export function drawWallProps(ctx, t, { lockerEmpty, drip, dripMax, hintSeen }) {
  // Locker
  rrect(ctx, 252, 182, 100, 250, 5, PAL.steel);
  rrect(ctx, 260, 192, 84, 232, 3, lockerEmpty ? '#10191c' : '#51636a');
  if (lockerEmpty) {
    poly(ctx, [[260, 192], [236, 204], [236, 440], [260, 424]], '#51636a', INK, 3);
    for (const y of [262, 342]) rrect(ctx, 262, y, 80, 7, 2, PAL.steel, null);
  } else {
    for (let y = 210; y < 250; y += 9) rrect(ctx, 274, y, 56, 3, 1, INK, null);
    rrect(ctx, 326, 300, 8, 30, 3, '#b9a86a');
    ellipse(ctx, 300, 385, 16, 12, 'rgba(120,70,40,0.5)');
  }
  // Scratched tally marks and a crude drawing of the cage
  ctx.strokeStyle = hintSeen ? 'rgba(225,228,210,0.8)' : 'rgba(215,220,205,0.55)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let g = 0; g < 4; g++) {
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(398 + g * 38 + i * 6, 214);
      ctx.lineTo(396 + g * 38 + i * 6, 244);
    }
    if (g < 3) {
      ctx.moveTo(392 + g * 38, 238);
      ctx.lineTo(422 + g * 38, 218);
    }
  }
  ctx.rect(428, 268, 64, 38);
  ctx.moveTo(460, 252);
  ctx.lineTo(460, 268);
  ctx.moveTo(452, 310);
  ctx.lineTo(460, 328);
  ctx.lineTo(468, 310);
  ctx.moveTo(530, 312);
  ctx.arc(520, 300, 9, 0, 7);
  ctx.moveTo(520, 309);
  ctx.lineTo(520, 332);
  ctx.lineTo(510, 346);
  ctx.moveTo(520, 332);
  ctx.lineTo(530, 346);
  ctx.moveTo(508, 320);
  ctx.lineTo(532, 320);
  ctx.stroke();
  // Leaking pipe + basin
  rrect(ctx, 1112, 286, 20, 18, 3, PAL.rustLight);
  const full = Math.min(1, drip / dripMax);
  rrect(ctx, 1072, 386, 100, 46, [6, 6, 22, 22], PAL.steel);
  ellipse(ctx, 1122, 388, 50, 12, '#1c2a2d', INK, 3);
  if (full > 0.05) ellipse(ctx, 1122, 390, 14 + full * 30, 3 + full * 6, '#6b6a41');
  const k = (t * 0.7) % 1;
  ellipse(ctx, 1122, 306 + k * k * 80, 3, 5, `rgba(160,200,190,${0.9 - k * 0.3})`);
  // Steel door
  rrect(ctx, 1232, 168, 136, 264, 6, PAL.concreteDark);
  rrect(ctx, 1244, 180, 112, 252, 4, vgrad(ctx, 180, 432, '#56666b', '#3a484d'));
  for (const y of [198, 300, 414]) for (const x of [1256, 1344]) ellipse(ctx, x, y, 5, 5, PAL.steelLight, INK, 2);
  rrect(ctx, 1274, 218, 52, 26, 4, '#0c1416');
  for (let x = 1286; x < 1320; x += 12) rrect(ctx, x, 218, 3, 26, 1, PAL.steel, null);
  rrect(ctx, 1256, 318, 34, 12, 4, PAL.rustLight);
}

export function drawCot(ctx, sleeper) {
  // Iron frame cot seen along its length against the left wall.
  ellipse(ctx, 260, 680, 110, 34, 'rgba(0,0,0,0.35)');
  for (const [x, y] of [[182, 520], [336, 520], [170, 680], [348, 680]]) rrect(ctx, x, y - 6, 9, 38, 2, '#232f33');
  poly(ctx, [[186, 500], [336, 500], [356, 680], [166, 680]], '#6a6650', INK, 4);
  rrect(ctx, 166, 680, 190, 18, 3, PAL.steel);
  poly(ctx, [[198, 508], [324, 508], [328, 546], [194, 546]], '#a8a48e', INK, 3);
  sleeper?.();
  poly(ctx, [[182, 590], [340, 586], [352, 668], [170, 672]], sleeper ? '#4e6362' : '#566b69', INK, 3);
  for (const y of [612, 640]) {
    ctx.strokeStyle = 'rgba(10,20,20,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(186, y);
    ctx.quadraticCurveTo(260, y + 10, 338, y - 4);
    ctx.stroke();
  }
  rrect(ctx, 182, 476, 158, 9, 4, PAL.rust);
  for (const x of [186, 232, 284, 332]) rrect(ctx, x - 4, 478, 7, 30, 2, PAL.rust);
}

export function drawStove(ctx, t, cooking, drawFood) {
  ellipse(ctx, 1390, 655, 105, 20, 'rgba(0,0,0,0.35)');
  for (const x of [1314, 1460]) rrect(ctx, x, 600, 12, 52, 2, '#27343a');
  box(ctx, 1304, 614, 172, 52, 20, '#68737a', PAL.steel);
  ellipse(ctx, 1372, 572, 46, 19, '#1d282b', INK, 3);
  ctx.strokeStyle = cooking ? '#ff8a3a' : '#7d4633';
  ctx.lineWidth = 3.5;
  for (const r of [34, 22, 10]) {
    ctx.beginPath();
    ctx.ellipse(1372, 572, r, r * 0.4, 0, 0, 7);
    ctx.stroke();
  }
  if (cooking) {
    glow(ctx, 1372, 570, 90, '255,140,60', 0.5 + Math.sin(t * 20) * 0.06);
    drawFood?.(1372, 552);
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.8 + i / 3) % 1;
      ellipse(ctx, 1360 + i * 14 + Math.sin(k * 6) * 8, 540 - k * 70, 7 + k * 9, 6 + k * 7, `rgba(210,225,220,${0.3 * (1 - k)})`);
    }
  }
  // dented pot and frayed cable
  rrect(ctx, 1424, 548, 36, 34, [3, 3, 12, 12], '#4a5458');
  ellipse(ctx, 1442, 549, 18, 6, '#222b2e', INK, 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1470, 590);
  ctx.quadraticCurveTo(1520, 600, 1512, 520);
  ctx.stroke();
}

export function drawCrate(ctx, empty) {
  ellipse(ctx, 368, 838, 92, 18, 'rgba(0,0,0,0.38)');
  box(ctx, 294, 838, 144, 38, 62, empty ? '#16100c' : PAL.woodLight, PAL.wood);
  for (const y of [796, 817]) rrect(ctx, 298, y, 136, 3, 1, 'rgba(20,12,8,0.6)', null);
  for (const x of [306, 420]) rrect(ctx, x, 778, 9, 58, 1, PAL.rust, INK, 2);
  if (empty) poly(ctx, [[438, 776], [492, 836], [480, 846], [430, 792]], PAL.woodLight, INK, 3);
}

// The rat hole in the back wall, with whatever traps are waiting by it.
export function drawRatRun(ctx, traps, ready, hot) {
  ctx.fillStyle = '#05080a';
  ctx.beginPath();
  ctx.ellipse(540, 432, 30, 26, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = hot ? '#e8c977' : '#2a3438';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = 0; i < traps; i++) {
    const x = 488 + i * 36;
    ctx.fillStyle = '#8a6a46';
    ctx.fillRect(x, 436, 28, 10);
    ctx.strokeStyle = '#c3cdce';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 5, i < ready ? 436 : 424, 18, i < ready ? 4 : 12);
  }
}

// A flagstone that sits a little proud of the others.
export function drawHideout(ctx, hot) {
  ctx.fillStyle = hot ? '#3d4a4c' : '#222d30';
  ctx.strokeStyle = hot ? '#e8c977' : '#0a1012';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(604, 724);
  ctx.lineTo(684, 720);
  ctx.lineTo(690, 764);
  ctx.lineTo(596, 768);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// The storage chest: steel, strapped, with a lid that lifts while you use it.
export function drawChest(ctx, open, hot) {
  ellipse(ctx, 522, 668, 84, 16, 'rgba(0,0,0,0.38)');
  if (hot) glow(ctx, 520, 625, 100, '255,235,160', 0.3);
  box(ctx, 454, 668, 132, 34, 46, '#6d7f83', '#46575d');
  for (const x of [472, 556]) rrect(ctx, x, 624, 11, 44, 1, PAL.rust, INK, 2);
  if (open) {
    poly(ctx, [[454, 588], [586, 588], [580, 548], [460, 548]], '#56676c', INK, 3);
    rrect(ctx, 462, 592, 116, 20, 2, '#0c1416');
  } else rrect(ctx, 508, 628, 24, 20, 3, '#d8c57a', INK, 3);
}

export function drawVent(ctx, open) {
  if (open) {
    poly(ctx, [[1498, 646], [1546, 628], [1555, 742], [1505, 729]], '#030607');
    poly(ctx, [[1470, 792], [1528, 776], [1548, 806], [1488, 824]], PAL.steel, INK, 3);
  } else {
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = PAL.steelLight;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(1499, 654 + i * 15);
      ctx.lineTo(1553, 636 + i * 20);
      ctx.stroke();
    }
    ellipse(ctx, 1508, 726, 7, 12, 'rgba(154,98,65,0.7)');
  }
}

export function drawLamp(ctx, level) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  for (const x of [720, 880]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 36);
    ctx.stroke();
  }
  rrect(ctx, 690, 30, 220, 26, 6, '#4a5a5c');
  rrect(ctx, 702, 50, 196, 11, 5, `rgb(${120 + level * 125},${125 + level * 115},${100 + level * 80})`);
}

// Near-camera silhouettes; drawn with a parallax offset so the cell reads as deep.
export function drawForeground(ctx, ox) {
  ctx.save();
  ctx.translate(ox, 0);
  pipe(ctx, [[-80, 925], [520, 922], [545, 960]], 30, '#0b1416');
  pipe(ctx, [[1100, 970], [1130, 918], [1680, 914]], 26, '#0b1416');
  for (const x of [60, 250, 440, 1190, 1390, 1540]) rrect(ctx, x, 890, 16, 80, 3, '#0b1416', '#1b2b2e', 2);
  pipe(ctx, [[18, -40], [34, 420], [-40, 520]], 40, '#0a1214');
  ctx.strokeStyle = '#0a1214';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(1500, -20);
  ctx.quadraticCurveTo(1560, 260, 1640, 190);
  ctx.moveTo(1440, -20);
  ctx.quadraticCurveTo(1530, 180, 1640, 90);
  ctx.stroke();
  ctx.restore();
}
