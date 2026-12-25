import { RUN_PLAYS, PASS_PLAYS } from './plays.js';
import { playbookFor } from '../data/playbooks.js';
import { FIELD } from '../tuning.js';
import { clamp } from '../core/mathx.js';

/**
 * Alignments, routes, and the Milestone 2 play set.
 *
 * ---------------------------------------------------------------------------------------------
 * INVARIANT: THE OFFENSE ALWAYS DRIVES TOWARD +y.
 * ---------------------------------------------------------------------------------------------
 * When possession changes, the ball's position is MIRRORED (y -> 100 - y) rather than the
 * offense being pointed the other way. The camera lives behind the offense looking downfield, so
 * this is invisible in play — and it means nothing downstream ever needs a direction flag:
 * routes, pursuit angles, the first-down marker, the projection, and the field renderer are all
 * written once, for one direction.
 *
 * The alternative (a real direction flag) would have to thread a sign through the projection,
 * the yard-line iteration order, and every AI aiming calculation. Yard numbers are symmetric
 * (10-20-...-50-...-20-10), so the mirrored field still reads correctly; the only thing that has
 * to follow possession is which endzone gets which team colour.
 *
 * Milestone 4 replaces this file's PLAYS with the real 12-and-8 playbook.
 */

/** Offensive alignment, as (x, y) offsets from the ball's spot on the line of scrimmage. */
export const OFFENSE_SET = [
  { role: 'C', dx: 0, dy: -0.6, block: true },
  { role: 'G', dx: -1.9, dy: -0.6, block: true },
  { role: 'G', dx: 1.9, dy: -0.6, block: true },
  { role: 'QB', dx: 0, dy: -3.6 },
  { role: 'RB', dx: -2.4, dy: -6.2, eligible: true },
  { role: 'WR', dx: -11.5, dy: -0.4, eligible: true },
  { role: 'WR', dx: 11.5, dy: -0.4, eligible: true },
];

/** Defensive alignment. `covers` indexes into the eligible receivers list. */
export const DEFENSE_SET = [
  { role: 'DL', dx: -2.3, dy: 1.0 },
  { role: 'DL', dx: 2.3, dy: 1.0 },
  { role: 'LB', dx: -4.8, dy: 5.0 },
  { role: 'LB', dx: 4.8, dy: 5.0 },
  // PRESS. At 6 yards off, a corner with the same top speed as the receiver simply stays 6
  // yards away all play — measured separation never dropped below the contest radius, so no
  // pass was ever contested. Press coverage is also just more Blitz.
  { role: 'CB', dx: -11.5, dy: 2.4, covers: 1 },
  { role: 'CB', dx: 11.5, dy: 2.4, covers: 2 },
  { role: 'S', dx: 0, dy: 13.5 },
];

/**
 * FIELD GOAL UNIT, in the SAME SLOT ORDER as OFFENSE_SET — slot i is roster player i, so the
 * centre snaps, the guards hold the middle and the receivers become the wings. The running back's
 * slot is where the KICKER stands; main.js repaints it with the team's specialist.
 *
 * Offsets are from the ball on the line, like every other set. `hold` marks the holder, who
 * kneels beside the spot seven yards back; the kicker's mark is for a right-footed man,
 * approaching from behind and to the left, and is mirrored for a lefty.
 */
export const FG_SET = [
  { role: 'C', dx: 0, dy: -0.6, block: true },
  { role: 'G', dx: -1.15, dy: -0.7, block: true },
  { role: 'G', dx: 1.15, dy: -0.7, block: true },
  { role: 'QB', dx: 0.75, dy: -7, hold: true },
  { role: 'K', dx: -2.1, dy: -9.6, kicker: true },
  { role: 'WR', dx: -2.35, dy: -1.1, block: true },
  { role: 'WR', dx: 2.35, dy: -1.1, block: true },
];

/** The block unit, in DEFENSE_SET's slot order. Everybody comes; the safety is the leaper. */
export const FG_BLOCK_SET = [
  { role: 'DL', dx: -0.65, dy: 0.9 },
  { role: 'DL', dx: 0.65, dy: 0.9 },
  { role: 'LB', dx: -1.9, dy: 0.9 },
  { role: 'LB', dx: 1.9, dy: 0.9 },
  { role: 'CB', dx: -3.3, dy: 1.2 },
  { role: 'CB', dx: 3.3, dy: 1.2 },
  { role: 'S', dx: 0, dy: 3.4, leaper: true },
];

/**
 * KICKOFFS AND PUNTS. All four are in slot order, like every other set, and slot KICK_SLOT is the man it is about: the
 * kicker on one side and the returner on the other. The same index is the same man after the field turns round (main.js
 * `cutToReturn`), so nobody jumps across it. `dy` is from the ball.
 *
 * The coverage team spreads evenly across the width so there is no seam to walk through.
 */
export const KICK_SLOT = 4;
export const KICKOFF_SET = [
  // They line up behind it and hit the line running, as the kicker does.
  { role: 'C', dx: -5, dy: -7 },
  { role: 'G', dx: -13, dy: -7 },
  { role: 'G', dx: 13, dy: -7 },
  { role: 'QB', dx: 5, dy: -3 },
  { role: 'K', dx: -1.6, dy: -6, kicker: true },
  { role: 'WR', dx: -21, dy: -7 },
  { role: 'WR', dx: 21, dy: -7 },
];
/** Two up close in case it is short, four to make a wall of, and him. */
export const KICKOFF_RETURN_SET = [
  { role: 'DL', dx: -8, dy: 12 },
  { role: 'DL', dx: 8, dy: 12 },
  { role: 'LB', dx: -4, dy: 27 },
  { role: 'LB', dx: 4, dy: 27 },
  { role: 'S', dx: 0, dy: 55 },
  { role: 'CB', dx: -14, dy: 31 },
  { role: 'CB', dx: 14, dy: 31 },
];
export const PUNT_SET = [
  { role: 'C', dx: 0, dy: -0.6, block: true },
  { role: 'G', dx: -1.3, dy: -0.7, block: true },
  { role: 'G', dx: 1.3, dy: -0.7, block: true },
  { role: 'QB', dx: 1.6, dy: -6, block: true },
  { role: 'K', dx: 0, dy: -13, kicker: true },
  { role: 'WR', dx: -19, dy: -0.8 },
  { role: 'WR', dx: 19, dy: -0.8 },
];
export const PUNT_RETURN_SET = [
  { role: 'DL', dx: -0.7, dy: 0.9 },
  { role: 'DL', dx: 0.7, dy: 0.9 },
  { role: 'LB', dx: -2.6, dy: 1 },
  { role: 'LB', dx: 2.6, dy: 1 },
  { role: 'S', dx: 0, dy: 40 },
  { role: 'CB', dx: -19, dy: 2.4 },
  { role: 'CB', dx: 19, dy: 2.4 },
];
/** Where the wall forms, from the spot it is coming down on: across and up the field. By slot. */
export const RETURN_WALL = [[-3.5, 13], [3.5, 13], [-3, 8], [3, 8], [0, 0], [-9, 10], [9, 10]];

/**
 * Routes as waypoint chains, in yards relative to where the receiver lined up.
 * `+y` is downfield; `+x` is toward the right sideline.
 */
export const ROUTES = {
  // --- the originals --------------------------------------------------------------------------
  go: [{ x: 0, y: 26 }],
  post: [{ x: 0, y: 11 }, { x: 7, y: 24 }],
  slant: [{ x: 0, y: 3 }, { x: 8, y: 11 }],
  out: [{ x: 0, y: 9 }, { x: -7, y: 11 }],
  curl: [{ x: 0, y: 11 }, { x: 0, y: 8.5 }],
  flat: [{ x: -5, y: 2.5 }, { x: -11, y: 4 }],
  wheel: [{ x: -5, y: 1.5 }, { x: -8, y: 16 }],
  drag: [{ x: 9, y: 5 }, { x: 18, y: 7 }],

  // --- added for the expanded playbook --------------------------------------------------------
  // A playbook is only as varied as its routes: eight concepts cannot make forty distinct plays,
  // they can only make forty arrangements of the same eight. Each of these is a different ANSWER
  // to coverage — beating it deep, underneath, inside, outside, or by coming back to the ball.
  seam: [{ x: 3, y: 25 }],                            // vertical, leaning into the middle
  fade: [{ x: -3, y: 9 }, { x: -5, y: 24 }],          // up the sideline, away from help
  corner: [{ x: 0, y: 10 }, { x: -8, y: 22 }],        // the post's mirror image
  dig: [{ x: 0, y: 13 }, { x: 12, y: 15 }],           // deep, then hard across the middle
  comeback: [{ x: 0, y: 15 }, { x: -4, y: 12 }],      // sell deep, break back to the sideline
  hitch: [{ x: 0, y: 6 }, { x: 0, y: 4.5 }],          // quick sit-down against soft coverage
  stick: [{ x: -3, y: 6 }, { x: -4, y: 5 }],          // short, outside, and stop
  cross: [{ x: 6, y: 9 }, { x: 20, y: 15 }],          // all the way over the top
  swing: [{ x: -7, y: 0 }, { x: -13, y: 2 }],         // back, wide and behind the line
  angle: [{ x: -5, y: 3 }, { x: 4, y: 8 }],           // back shows outside, cuts under
  bubble: [{ x: -6, y: -1 }, { x: -10, y: 1.5 }],     // receiver screen, behind the line
  checkdown: [{ x: -2, y: 4 }, { x: -2, y: 3 }],      // the safety valve, nothing more
};

/**
 * Mirror a route for a receiver lined up on the other side, so `slant` always breaks INSIDE and
 * `out` always breaks toward the nearer sideline regardless of which side you're on.
 *
 * ROUTES ARE AUTHORED FOR THE LEFT RECEIVER, so it is the RIGHT one that gets mirrored. This was
 * the wrong way round and every route in the game ran backwards: `slant` broke outside, `out`
 * broke inside, `post` ran away from the posts, and `drag` on the right-hand receiver finished at
 * x=56 on a field 53.3 wide — pinned against the sideline by the clamp in `assignRoutes`. It was
 * invisible because the names were the only thing claiming otherwise.
 */
export function routeFor(name, side) {
  const r = ROUTES[name] || ROUTES.go;
  return side > 0 ? r.map((p) => ({ x: -p.x, y: p.y })) : r.map((p) => ({ ...p }));
}

/**
 * Every offensive play in the game, in one flat list with a `category`.
 *
 * The CONCEPTS live in `game/plays.js`, split into runs and passes; this file adds the category
 * and the special-teams cards so the rest of the game keeps seeing one array. What a given TEAM
 * can actually call is a subset — see `data/playbooks.js` and `playsIn(category, team)`.
 */
export const PLAYS = [
  ...RUN_PLAYS.map((p) => ({ ...p, category: 'run' })),
  ...PASS_PLAYS.map((p) => ({ ...p, category: 'pass' })),

  // --- special teams ------------------------------------------------------------------------
  // The original design said no punting and no field goals. The play-call menu asked for a
  // third category, and "special teams" with nothing in it is not a category.
  {
    id: 'punt', category: 'special', name: 'PUNT', kind: 'punt',
    blurb: 'Flip the field and live to fight again', assign: ['flat', 'go', 'go'],
  },
  {
    id: 'fieldgoal', category: 'special', name: 'FIELD GOAL', kind: 'fg',
    blurb: 'Three points, if you can hit it', assign: ['flat', 'go', 'go'],
  },

  // --- clock plays --------------------------------------------------------------------------
  // Not special TEAMS, but they live here for the same reason punts do: SPECIAL is the category
  // for "not a normal down", and a fourth category for two cards would be worse.
  {
    id: 'kneel', category: 'special', name: 'KNEEL', kind: 'kneel',
    blurb: 'Take a knee. Lose a yard, keep the clock moving', assign: ['flat', 'flat', 'flat'],
  },
  {
    id: 'spike', category: 'special', name: 'SPIKE', kind: 'spike',
    blurb: 'Throw it at his feet. Burns a down, stops the clock', assign: ['flat', 'flat', 'flat'],
  },
];

/** The three play-call categories, in menu order. */
export const CATEGORIES = [
  { id: 'run', name: 'RUN', blurb: 'Hand it off, keep it on the ground' },
  { id: 'pass', name: 'PASS', blurb: 'Drop back and throw it' },
  { id: 'special', name: 'SPECIAL', blurb: 'Kick it, kneel on it, or spike it' },
];

/** The defensive side of the same menu. */
export const DEF_CATEGORIES = [
  { id: 'zone', name: 'ZONE', blurb: 'Guard grass, keep it in front' },
  { id: 'man', name: 'MAN', blurb: 'Lock on and follow him everywhere' },
  { id: 'blitz', name: 'BLITZ', blurb: 'Bring pressure and take your chances' },
];

/** Every play in one category, in a stable order so cycling is predictable. */
/**
 * The plays available in a category — for a TEAM if one is given, otherwise the whole pool.
 *
 * The team argument is what makes a playbook mean anything: the play-call reel and the CPU both
 * ask through here, so a team can only call what it carries. Passing no team gives the full pool,
 * which is what the tests and the roster screens want.
 */
export const playsIn = (category, teamIndex) => {
  if (teamIndex == null || category === 'special') {
    return PLAYS.filter((p) => p.category === category);
  }
  const book = playbookFor(teamIndex);
  return category === 'run' ? book.run : category === 'pass' ? book.pass : [];
};
export const defPlaysIn = (category) => DEF_PLAYS.filter((p) => p.category === category);

/**
 * Defensive plays.
 *
 * `rush` is how many defenders come after the quarterback — everyone else has a coverage job,
 * and THAT is the point of this table. The old three-play set left most defenders rushing on
 * every call, so every snap looked like an all-out blitz and coverage never happened.
 *
 * Knobs:
 *   `rush`     how many come. 2 is a normal front, 5 is everybody.
 *   `cbMan`    corners lock onto their receiver rather than sitting in a zone.
 *   `lbZone`   linebackers drop into zones instead of manning the back.
 *   `deep`     everyone plays further off — concede the short throw.
 *   `nickel`   swap a linebacker for a fifth defensive back who doubles the primary receiver.
 *   `dropDL`   a defensive lineman drops into coverage instead of rushing (the zone blitz).
 *   `zones`    per-role zone landmarks, as {dx, depth} from the ball. See zoneOf().
 */
export const DEF_PLAYS = [
  {
    id: 'cover2',
    name: 'COVER 2',
    blurb: 'Corners press, two deep safeties',
    category: 'zone',
    rush: 2,
    cbMan: true,
    lbZone: true,
    zones: { LB: [{ dx: -11, depth: 6 }, { dx: 11, depth: 6 }], S: [{ dx: 0, depth: 20 }] },
  },
  {
    id: 'cover3',
    name: 'COVER 3',
    blurb: 'Three deep, everything underneath is yours',
    category: 'zone',
    rush: 2,
    cbMan: false,
    lbZone: true,
    zones: {
      CB: [{ dx: -14, depth: 17 }, { dx: 14, depth: 17 }],
      LB: [{ dx: -11, depth: 6 }, { dx: 11, depth: 6 }],
      S: [{ dx: 0, depth: 21 }],
    },
  },
  {
    id: 'nickel',
    name: 'NICKEL',
    blurb: 'Extra back, double the top receiver',
    category: 'man',
    rush: 3,
    cbMan: true,
    lbZone: false,
    nickel: true,
    zones: { LB: [{ dx: 0, depth: 9 }], S: [{ dx: 0, depth: 18 }] },
  },
  {
    id: 'manfree',
    name: 'MAN FREE',
    blurb: 'Everybody locked on, one man over the top',
    category: 'man',
    rush: 2,
    cbMan: true,
    lbZone: false,
    zones: { S: [{ dx: 0, depth: 19 }] },
  },
  {
    id: 'robber',
    name: 'ROBBER',
    blurb: 'The safety sits in the middle and waits for it',
    category: 'man',
    rush: 3,
    cbMan: true,
    lbZone: false,
    zones: { LB: [{ dx: 0, depth: 7 }], S: [{ dx: 0, depth: 9 }] },
  },
  {
    id: 'fire',
    name: 'DOUBLE FIRE',
    blurb: 'Both backers through the front door',
    category: 'blitz',
    rush: 4,
    cbMan: true,
    lbZone: false,
    zones: { S: [{ dx: 0, depth: 16 }] },
  },
  {
    id: 'zoneblitz',
    name: 'ZONE BLITZ',
    blurb: 'Backer comes, lineman drops',
    category: 'blitz',
    // Three, not four: one lineman drops out and both backers come, which is exactly a
    // three-man pressure look. A fourth would spill over onto the safety (see assignDefense)
    // and leave nothing deep — that is ALL-OUT BLITZ's job, not this one's.
    rush: 3,
    cbMan: true,
    lbZone: true,
    dropDL: true,
    zones: { DL: [{ dx: 0, depth: 6 }], LB: [{ dx: 5, depth: 8 }], S: [{ dx: 0, depth: 17 }] },
  },
  {
    id: 'blitz',
    name: 'ALL-OUT BLITZ',
    blurb: 'Send everybody. Corners on an island.',
    category: 'blitz',
    rush: 5,
    cbMan: true,
    lbZone: false,
    zones: { S: [{ dx: 0, depth: 13 }] },
  },
  {
    id: 'prevent',
    name: 'PREVENT',
    blurb: 'Drop deep, give up the short stuff',
    category: 'zone',
    rush: 2,
    cbMan: false,
    lbZone: true,
    deep: true,
    zones: {
      CB: [{ dx: -15, depth: 24 }, { dx: 15, depth: 24 }],
      LB: [{ dx: -12, depth: 11 }, { dx: 12, depth: 11 }],
      S: [{ dx: 0, depth: 30 }],
    },
  },
];

/**
 * The zone landmark for one defender: where he drops to and holds.
 *
 * `seat` is his index among defenders of the same role, so the two linebackers in Cover 2 take
 * different halves instead of standing on top of each other — which is what a single shared
 * `ZONE_DEPTH` used to produce.
 */
export function zoneOf(play, role, seat, ballX, losY) {
  const list = play?.zones?.[role];
  const spot = list ? list[seat % list.length] : null;
  const depth = spot ? spot.depth : 10;
  const dx = spot ? spot.dx : 0;
  return {
    x: clamp(ballX + dx, 3, FIELD.WIDTH - 3),
    y: losY + depth,
  };
}

/** Where each offensive player lines up for a given ball spot. */
export function offenseSpots(losY, ballX, set = OFFENSE_SET) {
  return set.map((s) => ({
    ...s,
    x: clamp(ballX + s.dx, 2, FIELD.WIDTH - 2),
    y: clamp(losY + s.dy, FIELD.Y_MIN + 1, FIELD.Y_MAX - 1),
  }));
}

export function defenseSpots(losY, ballX, set = DEFENSE_SET) {
  return set.map((s) => ({
    ...s,
    x: clamp(ballX + s.dx, 2, FIELD.WIDTH - 2),
    y: clamp(losY + s.dy, FIELD.Y_MIN + 1, FIELD.Y_MAX - 1),
  }));
}

/** Deal three play cards. Milestone 4 turns this into the real 3-card selection flow. */
export function dealPlays(rand, count = 3) {
  const pool = PLAYS.slice();
  const out = [];
  while (out.length < count && pool.length) {
    out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return out;
}

export function dealDefPlays(rand, count = 3) {
  const pool = DEF_PLAYS.slice();
  const out = [];
  while (out.length < count && pool.length) {
    out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return out;
}
