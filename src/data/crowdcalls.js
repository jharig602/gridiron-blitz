/** The booth on the noise in the building. Merged into data/calls.js; `loud` and `hush` are tags. */
export const CROWD_CALLS = {
  setup: { lines: [
    { when: 'loud d3', say: ['Listen to this place. {DD}.', '{DD}, and everybody in here is standing.', 'They are making it hard to hear out there. {DD} for {T}.', 'It is deafening in here on {DD}.', 'I hope {QB} has good hand signals. {DD}, and you cannot hear a thing.'] },
    { when: 'loud d4', say: ['Fourth down, and the roof is about to come off.', 'Fourth down. You can feel this in the floor.'] },
    { when: 'hush', say: ['{T} have taken the air right out of this building. {DD}.', 'You could hear a pin drop in here. {DD}.', 'It has gotten awful quiet. {DD} for {T}.'] },
  ] },
};
