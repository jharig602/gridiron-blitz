import { TEAMS } from './teams.js';
import { LEGENDS, OLD_CLUBS } from './legends.js';
import { generateRoster, rebuildRoster, seatRoster } from './roster.js';
import { overallOf, RATING_KEYS } from './ratings.js';
import { assignBody } from './bodies.js';
import { stream } from '../core/rng.js';
import { GAUNTLET } from '../tuning.js';

/**
 * TEAMS THAT ARE NOT IN THE LEAGUE: the five clubs that folded, and THE LEGENDS, who are the best man ever at
 * every position. They can be played and played against like anybody else, but nothing that walks the league
 * may meet one.
 *
 * SO THEY LIVE AT NEGATIVE PLACES IN `TEAMS`. `TEAMS[-10]` is a team to everything that looks one up, and
 * `TEAMS.length`, `map` and `forEach` do not know it is there. No save ever holds one.
 */
const KIT = {
  AKR: { dark: '#1f2a36', endzone: '#3d4b59', bias: 'AIR' },
  SCR: { dark: '#2a2118', endzone: '#5c4512', bias: 'RUN' },
  BKN: { dark: '#2b1712', endzone: '#4a2119', bias: 'BLITZ' },
  BTE: { dark: '#2c120b', endzone: '#5e2314', bias: 'BLITZ' },
  STL: { dark: '#16293d', endzone: '#1c3b59', bias: 'BAL' },
};
const CLUBS = [
  ...OLD_CLUBS.map((c) => ({ ...c, ...KIT[c.abbr], conf: 0, div: '', folded: c.gone })),
  { abbr: 'LGD', est: 1922, city: 'The', name: 'Legends', conf: 0, div: '', bias: 'BAL', color: '#17130a', dark: '#0b0906', accent: '#ffd23f', endzone: '#3a2f10',
    say: 'The best man who ever played, at every position. They have not lost since they died.' },
];

export const GHOSTS = CLUBS.map((_, i) => -10 - i);
CLUBS.forEach((c, i) => { TEAMS[GHOSTS[i]] = c; });
export const isGhost = (i) => i < 0;
export const LEGENDS_TEAM = GHOSTS[GHOSTS.length - 1];
export const ghostClubs = GHOSTS.slice(0, -1);
export const ghostName = (i) => (i === LEGENDS_TEAM ? 'THE LEGENDS' : `${TEAMS[i].city} ${TEAMS[i].name}`.toUpperCase());

/** Everybody a bit better, until the starters come to `to`. */
function lift(roster, to) {
  for (let i = 0; i < 40 && roster.overall !== to; i++) {
    const by = roster.overall < to ? 1 : -1;
    for (const p of roster.players) {
      for (const k of RATING_KEYS) p.ratings[k] = Math.max(35, Math.min(99, p.ratings[k] + by));
      p.overall = overallOf(p);
    }
    rebuildRoster(roster);
  }
}

/** One of the old men into a starter's shirt, at his best. */
function seat(roster, legend, rnd) {
  const p = roster.players.filter((m) => m.role === legend.r && m.string === 1 && !m.legend).sort((a, b) => b.overall - a.overall)[0];
  if (!p) return;
  const cut = legend.n.indexOf(' ');
  Object.assign(p.name, { first: legend.n.slice(0, cut), last: legend.n.slice(cut + 1), nickname: null, silly: false });
  p.legend = true;
  p.star = true;
  for (const k of RATING_KEYS) p.ratings[k] = Math.min(99, Math.max(p.ratings[k], 78) + 6);
  p.overall = overallOf(p);
  assignBody(rnd, p);
}

for (const i of GHOSTS) {
  const club = TEAMS[i];
  const all = i === LEGENDS_TEAM;
  const roster = generateRoster(i);
  rebuildRoster(roster);
  const rnd = stream(`ghost-${club.abbr}`);
  for (const l of LEGENDS) if (all || l.at.includes(club.abbr)) seat(roster, l, rnd);
  rebuildRoster(roster);
  lift(roster, all ? GAUNTLET.LEGENDS_RATING : GAUNTLET.GHOST_RATING);
  seatRoster(i, roster);
}
