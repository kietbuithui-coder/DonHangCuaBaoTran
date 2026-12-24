// A drawing on each scrap of paper, so the story can be followed by looking. SVG, no words.
const INK = '#3b2f24';
const RED = '#a33c30';
const line = (x1, y1, x2, y2, c = INK, w = 3) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const rect = (x, y, w, h, fill = 'none', c = INK) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke="${c}" stroke-width="3"/>`;
const dot = (x, y, r, fill = 'none', c = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${c}" stroke-width="3"/>`;
const person = (x, y, c = INK) => dot(x, y, 6, 'none', c) + line(x, y + 6, x, y + 24, c) + line(x - 9, y + 13, x + 9, y + 13, c) + line(x, y + 24, x - 7, y + 36, c) + line(x, y + 24, x + 7, y + 36, c);
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const floors = (n, x = 70, w = 100) => many(n, (i) => line(x, 14 + i * (90 / n), x + w, 14 + i * (90 / n), INK, 2)) + line(x, 10, x, 104) + line(x + w, 10, x + w, 104);
const arrow = (x1, y1, x2, y2, c = INK) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const tip = (d) => line(x2, y2, x2 - Math.cos(a + d) * 10, y2 - Math.sin(a + d) * 10, c);
  return line(x1, y1, x2, y2, c) + tip(0.5) + tip(-0.5);
};

const ART = [
  // The intake slip: a volunteer, and an empty line to sign on.
  () => rect(70, 8, 100, 96) + person(100, 24) + line(128, 30, 156, 30) + line(128, 44, 156, 44) + line(86, 86, 154, 86, RED) + line(86, 78, 94, 70, RED) + line(94, 78, 86, 70, RED),
  // One table a day, lowered past every floor.
  () => floors(4) + rect(96, 40, 48, 8, INK) + many(4, (i) => dot(102 + i * 12, 34, 4)) + line(120, 8, 120, 34),
  // They watch the fighting and do nothing.
  () => person(70, 52) + person(112, 52) + line(79, 62, 103, 66, RED, 4) + `<path d="M150 40 Q178 18 206 40 Q178 62 150 40Z" fill="none" stroke="${INK}" stroke-width="3"/>` + dot(178, 40, 8, INK),
  // Eighty floors, counted.
  () => many(8, (g) => many(4, (i) => line(34 + g * 24 + i * 4, 40, 33 + g * 24 + i * 4, 66, INK, 2)) + line(30 + g * 24, 60, 50 + g * 24, 46, INK, 2)) + dot(200, 92, 10, 'none', RED) + line(194, 86, 206, 98, RED),
  // The cage is let down from above into a machine at the bottom.
  () => floors(5) + line(120, 2, 120, 30, RED) + rect(104, 30, 32, 20, 'none', RED) + arrow(150, 26, 150, 80, RED) + dot(108, 94, 9) + dot(128, 92, 7),
  // Each ration smaller than the last.
  () => many(5, (i) => rect(38 + i * 36, 30 + i * 13, 24, 66 - i * 13, i > 2 ? 'none' : '#c9a66a')) + line(26, 96, 214, 96) + arrow(52, 14, 196, 62, RED),
  // Those above eat first.
  () => floors(3, 60, 120) + person(92, 8) + rect(116, 26, 34, 8, '#c9a66a') + person(92, 68) + dot(132, 92, 3, INK) + arrow(196, 20, 196, 96, RED),
  // Nobody at the desk; the machine still runs.
  () => line(60, 70, 120, 70) + line(70, 70, 70, 100) + line(110, 70, 110, 100) + line(140, 56, 140, 100) + line(140, 78, 162, 78) + line(162, 78, 162, 100) + dot(196, 46, 22, 'none', RED) + dot(196, 46, 6, RED) + many(8, (i) => line(196 + Math.cos(i * 0.785) * 22, 46 + Math.sin(i * 0.785) * 22, 196 + Math.cos(i * 0.785) * 31, 46 + Math.sin(i * 0.785) * 31, RED)),
  // A breaker at the bottom, a door at the top.
  () => floors(5) + rect(108, 8, 24, 28) + dot(126, 24, 2, INK) + rect(104, 82, 32, 20, 'none', RED) + line(112, 92, 126, 80, RED, 5),
  // Carry it up, or go down and switch it off.
  () => person(120, 40) + arrow(150, 56, 150, 10) + arrow(90, 56, 90, 104, RED) + line(76, 106, 104, 106, RED),
];

const cage = (x, y, c = INK) => rect(x, y, 30, 22, 'none', c) + line(x + 10, y, x + 10, y + 22, c, 2) + line(x + 20, y, x + 20, y + 22, c, 2);
const sun = (x, y) => dot(x, y, 14, '#d9a441', '#d9a441') + many(8, (i) => line(x + Math.cos(i * 0.785) * 20, y + Math.sin(i * 0.785) * 20, x + Math.cos(i * 0.785) * 28, y + Math.sin(i * 0.785) * 28, '#d9a441'));
const door = (x) => rect(x, 24, 46, 78) + dot(x + 36, 66, 2, INK);
const links = (x, y1, y2) => many(Math.floor((y2 - y1) / 12), (i) => `<ellipse cx="${x}" cy="${y1 + i * 12}" rx="${i % 2 ? 3 : 6}" ry="8" fill="none" stroke="${INK}" stroke-width="3"/>`);
const table = (x, y) => line(x, y, x + 60, y) + line(x + 8, y, x + 8, y + 22) + line(x + 52, y, x + 52, y + 22);

const ENDING_ART = {
  chain: () => links(120, 10, 112) + person(136, 40) + line(127, 53, 120, 50) + arrow(170, 80, 170, 20, RED),
  exodus: () => floors(4) + line(120, 6, 120, 104, '#b99a62', 4) + many(4, (i) => person(i % 2 ? 136 : 104, 8 + i * 22.5)),
  keeper: () => table(90, 66) + rect(100, 56, 14, 10, '#c9a66a') + rect(126, 56, 14, 10, '#c9a66a') + person(120, 24) + person(48, 62) + person(192, 62),
  truth: () => door(36) + person(120, 40) + rect(124, 54, 16, 20, '#f4ecd0') + sun(196, 40),
  together: () => door(36) + person(120, 46) + person(152, 46) + line(129, 59, 143, 59) + sun(204, 30),
  alone: () => door(36) + person(130, 46) + sun(196, 36),
  beast: () => door(36) + person(130, 46, RED) + sun(196, 36) + line(118, 98, 142, 98, RED, 5) + dot(150, 100, 3, RED, RED),
  shutdown: () => rect(96, 16, 48, 78) + line(120, 56, 120, 86, RED, 7) + dot(120, 34, 8, INK) + many(2, (i) => door(30 + i * 150) + line(30 + i * 150, 24, 56 + i * 150, 34)),
  faithful: () => table(90, 62) + person(120, 20, RED) + many(4, (i) => person([40, 68, 172, 200][i], 62)) + dot(120, 8, 3, RED, RED),
  swallowed: () => `<path d="M40 20 Q120 130 200 20" fill="#2a2018" stroke="${INK}" stroke-width="3"/>` + many(7, (i) => line(58 + i * 21, 34 + Math.sin((i / 6) * Math.PI) * 30, 66 + i * 21, 50 + Math.sin((i / 6) * Math.PI) * 30, '#e6dcbc')) + person(120, 6, RED),
};

const svg = (inner) => `<svg class="sketch" viewBox="0 0 240 112" role="img" aria-hidden="true">${inner}</svg>`;
export const endingSketch = (id) => svg(ENDING_ART[id]?.() ?? '');
export const DRAWN_ENDINGS = Object.keys(ENDING_ART);
export const sketch = (index) => `<svg class="sketch" viewBox="0 0 240 112" role="img" aria-hidden="true">${ART[index]?.() ?? ''}</svg>`;
export const SKETCHES = ART.length;
