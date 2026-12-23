import { createRng } from '../core/rng.js';
import { NAMES } from '../data/names.js';

export function createCharacter(seed) {
  const rng = createRng(seed, 'character');
  const gender = rng.chance(0.5) ? 'female' : 'male';
  const pool = NAMES[gender];
  return {
    gender,
    name: `${rng.pick(NAMES.family)} ${rng.pick(pool.middle)} ${rng.pick(pool.given)}`,
    age: rng.int(19, 54),
    skin: rng.pick(['#e8bd98', '#d9a47c', '#c48a62', '#a56d49', '#7f5236', '#f0cbab']),
    hairColor: rng.pick(['#17151a', '#2b1d16', '#4a2f1d', '#6b6a68', '#7a3b22']),
    hairStyle: gender === 'female' ? rng.pick(['bob', 'tail', 'long', 'bun']) : rng.pick(['crop', 'buzz', 'mop', 'bald']),
    shirt: rng.pick(['#7d7a68', '#5f7478', '#8a5c46', '#6d6f7d', '#927c4e', '#586a55']),
    pants: rng.pick(['#343c45', '#3f382f', '#2c3f40', '#443036']),
    build: 0.9 + rng() * 0.22,
    height: 0.95 + rng() * 0.1,
  };
}
