import { PERK, FIELD } from '../tuning.js';

/**
 * PERKS: an edge one SIDE has for one game, a level at a time. The gauntlet hands them out. `game/` does not
 * know where they came from, and with none held every number here is exactly 1 or 0, so an ordinary game and
 * every baseline are untouched.
 *
 * Same rule as a rating or a setting: each one has a hook, and DBG.arcadeTest() measures it.
 */
export const PERKS = [
  { id: 'wheels', name: 'WHEELS', blurb: 'Everybody on your team runs faster' },
  { id: 'hammer', name: 'BATTERING RAM', blurb: 'Your hits land harder. Much harder' },
  { id: 'glue', name: 'STICKY FINGERS', blurb: 'Your receivers hold on to more of them' },
  { id: 'hawks', name: 'BALL HAWKS', blurb: 'More of the throws you get a hand to are yours' },
  { id: 'vice', name: 'VICE GRIP', blurb: 'Your ball carriers fumble far less' },
  { id: 'pockets', name: 'PICKPOCKETS', blurb: 'Your tackles knock the ball loose more often' },
  { id: 'tank', name: 'BIGGER TANK', blurb: 'Your turbo lasts longer' },
  { id: 'chains', name: 'SHORT STICKS', blurb: 'Your first downs are six yards closer' },
  { id: 'temper', name: 'HOT HEADS', blurb: 'Your men catch fire after two big plays, not three', max: 1 },
  { id: 'wall', name: 'BRICK WALL', blurb: 'Your line holds its blocks better' },
];
export const perkOf = (id) => PERKS.find((p) => p.id === id);
export const maxOf = (id) => perkOf(id)?.max ?? PERK.MAX;

let held = [{}, {}];
/** What each side has: [{ wheels: 2, ... }, {}]. Home first. */
export const setPerks = (home = {}, away = {}) => { held = [home || {}, away || {}]; };
export const clearPerks = () => setPerks();
export const level = (team, id) => held[team]?.[id] || 0;

export const perkSpeed = (team) => 1 + PERK.WHEELS * level(team, 'wheels');
export const perkHit = (team) => 1 + PERK.HAMMER * level(team, 'hammer');
export const perkCatch = (team) => PERK.GLUE * level(team, 'glue');
export const perkPick = (team) => 1 + PERK.HAWKS * level(team, 'hawks');
/** On the odds of `victim`'s side losing it, hit by the other. */
export const perkFumble = (victim) => (1 - PERK.VICE * level(victim, 'vice')) * (1 + PERK.POCKETS * level(1 - victim, 'pockets'));
export const perkDrain = (team) => 1 - PERK.TANK * level(team, 'tank');
export const perkBlock = (team) => 1 + PERK.WALL * level(team, 'wall');
export const perkStreak = (team, streak) => streak - level(team, 'temper');
/** How far a first down is for this side. */
export const toGain = (team) => FIELD.FIRST_DOWN - PERK.CHAINS * level(team, 'chains');
