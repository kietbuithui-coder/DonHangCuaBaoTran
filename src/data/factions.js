// The five groups that share out the prison.
// skim: cage items they take before it reaches you. toll: they charge for using the corridor.
export const FACTIONS = {
  gatherers: { color: '#8f4a32', power: 3, skim: 2, toll: true, aggression: 0.75, taste: { food: 1.25, weapon: 1.2 }, goods: { jerky: 3, can: 3, stick: 1, pipe: 1, tin: 2, bread: 2 } },
  council: { color: '#8a7a3c', power: 3, skim: 1, toll: true, aggression: 0.45, taste: { food: 1.1, water: 1.3 }, goods: { water: 4, bread: 3, rice: 3, ration: 1, beans: 2 } },
  protectors: { color: '#3f6a7d', power: 2, skim: 0, toll: false, aggression: 0.35, taste: { medicine: 1.4, cloth: 1.5 }, goods: { medicine: 2, cloth: 3, water: 2, porridge: 2, stick: 1 } },
  cult: { color: '#5b3f6b', power: 2, skim: 1, toll: true, aggression: 0.6, taste: { food: 1.6, medicine: 0.6 }, goods: { mystery: 4, medicine: 2, dirtyWater: 3, cloth: 2 } },
  free: { color: '#4f6e47', power: 1, skim: 0, toll: false, aggression: 0.3, taste: { container: 2, scrap: 2 }, goods: { potato: 3, carrot: 3, apple: 2, egg: 2, bottle: 2, biscuit: 2, shiv: 1 } },
};
export const FACTION_IDS = Object.keys(FACTIONS);
