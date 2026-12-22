// Brain-teaser locks. A puzzle is rebuilt from (seed, door, round), so reloading cannot change it.
import { createRng } from '../core/rng.js';

export const TRIES_PER_CODE = 3; // after this many failures the lock resets to a new puzzle

// How a guess looks against the secret: right digit in the right place / in the wrong place.
export function judge(secret, guess) {
  const exact = [...guess].filter((c, i) => secret[i] === c).length;
  const shared = [...guess].filter((c) => secret.includes(c)).length;
  return [exact, shared - exact];
}

export function codes(length) {
  let out = [''];
  for (let i = 0; i < length; i++) out = out.flatMap((p) => [...'0123456789'].filter((d) => !p.includes(d)).map((d) => p + d));
  return out;
}

// Deduction lock: clues are added until exactly one code fits them all.
function code(rng, depth) {
  const all = codes(depth > 60 ? 4 : 3);
  const answer = rng.pick(all);
  let left = all;
  const clues = [];
  while (left.length > 1) {
    const guess = rng.pick(all);
    if (guess === answer) continue;
    const [exact, near] = judge(answer, guess);
    const next = left.filter((c) => {
      const [e, n] = judge(c, guess);
      return e === exact && n === near;
    });
    // Insist on informative clues, so the list stays short enough to reason about.
    if (next.length > Math.max(1, left.length * 0.6)) continue;
    clues.push({ guess, exact, near });
    left = next;
  }
  return { kind: 'code', length: answer.length, clues, answer };
}

const SEQUENCES = [
  (r) => { const a = r.int(2, 9); const d = r.int(2, 5); const g = r.int(1, 3); return (i) => a + d * i + (g * i * (i - 1)) / 2; }, // growing steps
  (r) => { const a = r.int(1, 5); const b = r.int(2, 7); const s = [a, b]; for (let i = 2; i < 8; i++) s.push(s[i - 1] + s[i - 2]); return (i) => s[i]; }, // sum of the last two
  (r) => { const a = r.int(1, 4); const m = r.int(2, 3); const c = r.int(1, 4); const s = [a]; for (let i = 1; i < 8; i++) s.push(s[i - 1] * m - c); return a * (m - 1) === c ? (i) => s[i] + i * i : (i) => s[i]; }, // times then minus
  (r) => { const a = r.int(2, 9); const b = r.int(20, 40); const p = r.int(2, 6); const q = r.int(2, 5); return (i) => (i % 2 ? b - q * ((i - 1) / 2) : a + p * (i / 2)); }, // two interleaved
  (r) => { const k = r.int(1, 7); return (i) => (i + 2) * (i + 2) + k * (i % 2 ? -1 : 1); }, // squares, nudged
];

function sequence(rng) {
  const f = SEQUENCES[rng.int(0, SEQUENCES.length - 1)](rng);
  return { kind: 'sequence', terms: [0, 1, 2, 3, 4, 5].map(f), answer: String(f(6)) };
}

// 3×3 breakers: pressing one flips it and its neighbours. Light them all.
export function pressCell(lights, i) {
  const x = i % 3;
  const y = Math.floor(i / 3);
  return lights.map((on, j) => (Math.abs((j % 3) - x) + Math.abs(Math.floor(j / 3) - y) <= 1 ? !on : on));
}

function lights(rng, depth) {
  const presses = 3 + (depth > 40 ? 1 : 0) + (depth > 70 ? 1 : 0);
  const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const answer = Array.from({ length: presses }, () => cells.splice(rng.int(0, cells.length - 1), 1)[0]);
  const start = answer.reduce(pressCell, Array(9).fill(true));
  return { kind: 'lights', start, limit: presses + 3, answer };
}

// Put the marks in order from what is said about them; the clues leave exactly one arrangement.
export const MARKS = ['●', '▲', '■', '★', '◆'];
const permutations = (items) => (items.length < 2 ? [items.join('')] : items.flatMap((x, i) => permutations(items.filter((_, j) => j !== i)).map((rest) => x + rest)));
export const holds = (order, { type, a, b, at }) =>
  type === 'before' ? order.indexOf(a) < order.indexOf(b) : type === 'beside' ? Math.abs(order.indexOf(a) - order.indexOf(b)) === 1 : order[at] !== a;
export const arrangements = (marks, clues) => permutations(marks).filter((o) => clues.every((c) => holds(o, c)));

function order(rng, depth) {
  const marks = MARKS.slice(0, depth > 50 ? 5 : 4);
  const all = permutations(marks);
  const answer = rng.pick(all);
  let left = all;
  const clues = [];
  while (left.length > 1) {
    const type = rng.pick(['before', 'beside', 'not']);
    const a = rng.pick(marks);
    const b = rng.pick(marks.filter((m) => m !== a));
    const clue = type === 'not' ? { type, a, at: rng.int(0, marks.length - 1) } : { type, a, b };
    if (!holds(answer, clue)) continue;
    const next = left.filter((o) => holds(o, clue));
    if (next.length === left.length) continue;
    clues.push(clue);
    left = next;
  }
  // Drop whatever turned out to be redundant, so every line left matters.
  for (let i = clues.length - 1; i >= 0; i--) {
    const rest = clues.filter((_, j) => j !== i);
    if (arrangements(marks, rest).length === 1) clues.splice(i, 1);
  }
  return { kind: 'order', marks, clues, answer };
}

const KINDS = { code, sequence, lights, order };
export const PUZZLE_KINDS = Object.keys(KINDS);

export const makePuzzle = (kind, seed, key, round, depth) => KINDS[kind](createRng(seed, 'puzzle', key, round), depth);
