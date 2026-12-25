// Who is close to whom, and who cannot stand whom, among the three who live on a floor. Worked out from the
// seed, so it needs no saving. No DOM here.
import { createRng } from '../core/rng.js';

const residents = (s) => (s.people[s.floor]?.list ?? []).filter((p) => p.role !== 'raider');

export function tiesOn(s) {
  const list = residents(s);
  if (list.length < 3) return null;
  const rng = createRng(s.seed, 'ties', s.floor);
  const ids = list.map((p) => p.id);
  const c = ids.splice(rng.int(0, ids.length - 1), 1)[0]; // the odd one out
  const [a, b] = ids;
  return { friends: [a, b], enemies: [c, rng.chance(0.5) ? a : b] };
}

const across = (s, p, kind) => {
  const pair = tiesOn(s)?.[kind];
  if (!pair?.includes(p.id)) return null;
  const id = pair[0] === p.id ? pair[1] : pair[0];
  return residents(s).find((o) => o.id === id) ?? null;
};
export const friendOf = (s, p) => across(s, p, 'friends');
export const enemyOf = (s, p) => across(s, p, 'enemies');
