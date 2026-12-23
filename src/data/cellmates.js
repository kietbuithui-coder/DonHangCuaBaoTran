// Personality archetypes. Every trait is read by systems/cellmate.js; values are jittered per person.
// greed: share of the cage they grab. fear: hesitation, and how easily threats work.
// kindness: giving and restraint. aggression: demands and shoving. honesty: fairness in barter.
// voice: parameters for the synthesised murmur, so no two types sound alike.
export const PERSONALITIES = {
  pragmatist: { greed: 0.5, fear: 0.4, kindness: 0.45, aggression: 0.35, honesty: 0.8, voice: { pitch: 115, rate: 0.17, wave: 'sine' } },
  greedy: { greed: 0.9, fear: 0.45, kindness: 0.15, aggression: 0.5, honesty: 0.45, voice: { pitch: 140, rate: 0.11, wave: 'sawtooth' } },
  kind: { greed: 0.25, fear: 0.45, kindness: 0.9, aggression: 0.1, honesty: 0.95, voice: { pitch: 175, rate: 0.19, wave: 'triangle' } },
  coward: { greed: 0.45, fear: 0.9, kindness: 0.5, aggression: 0.1, honesty: 0.7, voice: { pitch: 205, rate: 0.09, wave: 'triangle' } },
  violent: { greed: 0.7, fear: 0.15, kindness: 0.2, aggression: 0.9, honesty: 0.65, voice: { pitch: 82, rate: 0.2, wave: 'sawtooth' } },
  schemer: { greed: 0.65, fear: 0.55, kindness: 0.3, aggression: 0.25, honesty: 0.1, voice: { pitch: 130, rate: 0.14, wave: 'square' } },
};
