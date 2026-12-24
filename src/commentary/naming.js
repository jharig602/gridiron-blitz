import { stream } from '../core/rng.js';

/**
 * How the booth refers to people.
 *
 * NOTE ON OWNERSHIP: real names now come from the ROSTERS (`data/roster.js`) and are bound onto
 * entities in `paint()` alongside ratings. What lives here is the FORMATTING — deciding between
 * a full name, a surname and a nickname based on who has been mentioned recently — plus a
 * fallback generator for any entity that reaches the booth without a roster behind it.
 *
 * WHY THIS EXISTS AT ALL: the callbacks are the whole point of the commentary system, and
 * "that's number 21's third drop" does not land the way "that's Vance's third drop" does. A
 * jersey number is an identifier; a name is a character. Without names the announcers can track
 * everything perfectly and still sound like a scoreboard reading itself out.
 *
 * Every name here is invented. No real player names, and none of these are drawn from any real
 * league's rosters — see the top of CLAUDE.md.
 *
 * Names are generated from a SEEDED stream keyed on team and jersey number, so the same player
 * is the same person every time the game is loaded, without anything being stored.
 */

const FIRST = [
  'Marcus', 'Dante', 'Tyrell', 'Cole', 'Rashad', 'Bo', 'Jax', 'Cyrus', 'Deion', 'Elias',
  'Rocco', 'Malik', 'Vance', 'Otis', 'Kade', 'Silas', 'Ronan', 'Trey', 'Zane', 'Amos',
  'Bruno', 'Deshawn', 'Emmitt', 'Ford', 'Gunnar', 'Hollis', 'Isaiah', 'Jericho', 'Knox', 'Lonzo',
  'Moses', 'Nico', 'Orion', 'Pierce', 'Quincy', 'Reggie', 'Solomon', 'Tank', 'Ulysses', 'Wendell',
];

const LAST = [
  'King', 'Cole', 'Vance', 'Boone', 'Rivers', 'Stone', 'Marsh', 'Locke', 'Bruno', 'Whitlock',
  'Hayes', 'Dupree', 'Salazar', 'Okafor', 'Bianchi', 'Novak', 'Castille', 'Ramsey', 'Ellery',
  'Fontaine', 'Grimes', 'Holloway', 'Ivers', 'Jessup', 'Kowalski', 'Lindqvist', 'Mancini',
  'Nakamura', 'Oyelaran', 'Prescott', 'Quintero', 'Rasmussen', 'Sandoval', 'Thibodeaux',
  'Ueda', 'Valdez', 'Whitfield', 'Xiong', 'Yarborough', 'Zaragoza',
];

/**
 * Nicknames. Deliberately sparse — roughly one player in six gets one, because a nickname is
 * only fun when it is rare. A booth where everybody has one is a booth where nobody does.
 */
const NICKNAMES = [
  'The Cannon', 'Freight Train', 'Sticky', 'The Vacuum', 'Hot Sauce', 'Big Country',
  'The Eraser', 'Sunday Money', 'Concrete', 'The Ghost', 'Mailman', 'Deep Fryer',
  'The Lawnmower', 'Bad News', 'Wheels', 'The Hammer',
];

const NICKNAME_ODDS = 0.17;

/**
 * Give one entity a name. Idempotent and deterministic: keyed on team and jersey number, so the
 * same player is the same person across reloads with nothing persisted.
 */
export function nameEntity(e, teamAbbr = '') {
  if (e.name) return e.name;
  const rnd = stream(`name-${teamAbbr}-${e.team}-${e.num}`);
  const first = FIRST[Math.floor(rnd.next() * FIRST.length)];
  const last = LAST[Math.floor(rnd.next() * LAST.length)];
  const nickname = rnd.next() < NICKNAME_ODDS
    ? NICKNAMES[Math.floor(rnd.next() * NICKNAMES.length)]
    : null;

  e.name = { first, last, nickname, num: e.num, role: e.role };
  return e.name;
}

/**
 * Name a whole roster, guaranteeing UNIQUE SURNAMES.
 *
 * This matters more than it looks. `mention()` shortens to the surname after a player has been
 * introduced, so two men called Prescott become the same word — and the booth ends up appearing
 * to say the quarterback went up and made a contested catch on his own throw. A duplicate
 * surname is not a cosmetic collision, it silently corrupts who the commentary is about.
 */
export function nameRoster(players, teamAbbr = '') {
  const taken = new Set(usedSurnames);
  for (const p of players) {
    nameEntity(p, teamAbbr);
    if (!taken.has(p.name.last)) {
      taken.add(p.name.last);
      usedSurnames.add(p.name.last);
      continue;
    }
    // Walk the pool from a stable offset until a free surname turns up, so the substitution is
    // still deterministic rather than whatever Math.random felt like.
    const start = LAST.indexOf(p.name.last);
    for (let i = 1; i <= LAST.length; i++) {
      const cand = LAST[(start + i) % LAST.length];
      if (taken.has(cand)) continue;
      p.name.last = cand;
      taken.add(cand);
      usedSurnames.add(cand);
      break;
    }
  }
}

/** Surnames already handed out this game, across both rosters. */
const usedSurnames = new Set();
export function resetSurnames() {
  usedSurnames.clear();
}

/**
 * How to refer to somebody, given how recently he was mentioned.
 *
 * REPEATING THE FULL NAME EVERY TIME IS THE TELL of a generated announcer. Real commentary
 * introduces a player once and then uses the surname, so `mention()` tracks who has been named
 * recently and shortens automatically.
 */
const recent = new Map();
let mentionClock = 0;

/** Advance the "recently mentioned" window. Real seconds. */
export function tickNaming(dt) {
  mentionClock += dt;
}

export function resetNaming() {
  recent.clear();
  mentionClock = 0;
}

/** Seconds a player stays "already introduced" before he gets his full name again. */
const REINTRODUCE_AFTER = 45;

/**
 * Refer to a player. Returns a surname for somebody just mentioned, a full name for somebody
 * new, and occasionally a nickname for the players who have one.
 *
 * `style` forces a form: 'full' | 'last' | 'nick' | 'number'.
 */
export function mention(e, style = null) {
  if (!e) return 'somebody';
  const n = e.name || nameEntity(e);

  if (style === 'number') return `number ${n.num}`;
  if (style === 'last') return n.last;
  if (style === 'full') {
    recent.set(e, mentionClock);
    return `${n.first} ${n.last}`;
  }
  if (style === 'nick' && n.nickname) {
    recent.set(e, mentionClock);
    return n.nickname;
  }

  const seenAt = recent.get(e);
  const known = seenAt != null && mentionClock - seenAt < REINTRODUCE_AFTER;
  recent.set(e, mentionClock);

  // A nickname is a treat, not a habit: only for players who have one, only once they have
  // already been introduced properly, and only sometimes even then.
  if (known && n.nickname && Math.random() < 0.22) return n.nickname;
  if (known) return n.last;
  return `${n.first} ${n.last}`;
}

/** Position, for lines that describe a role rather than a person. */
export const roleWord = (e) => {
  switch (e?.role) {
    case 'QB': return 'quarterback';
    case 'RB': return 'running back';
    case 'WR': return 'receiver';
    case 'CB': return 'corner';
    case 'S': return 'safety';
    case 'LB': return 'linebacker';
    case 'DL': return 'lineman';
    default: return 'player';
  }
};
