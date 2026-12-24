import { SEASON } from '../tuning.js';
import { stream } from '../core/rng.js';
import { injuryScale } from '../game/settings.js';
import { INJURY_PARTS } from '../game/squad.js';
import { rebuildRoster } from '../data/roster.js';

/**
 * INJURIES THAT OUTLIVE THE GAME. A man carried off on Sunday is on the roster with a `hurt` record
 * (what, and how many games he still has to miss) and the next man in his slot starts until it runs
 * out. `rebuildRoster` puts the hurt at the bottom of the depth chart, and everything else — the
 * lineup, the team rating, the simulated scores — follows from that without knowing why.
 */
const clock = (league) => (league.playoffs ? 100 + league.playoffs.round : league.week);

export function hurt(league, team, id, what, games) {
  const roster = league.rosters[team];
  const p = roster?.players.find((x) => x.id === id);
  if (!p || games < 1) return null;
  p.hurt = { what, games, since: clock(league) };
  rebuildRoster(roster);
  return p;
}

/**
 * Close a week: everybody who sat out is a game nearer, and the games nobody watched hurt a few
 * people of their own. `live` is the teams whose game was really played, whose injuries came from
 * hits rather than from here.
 */
export function injuryWeek(league, live = []) {
  const now = clock(league);
  const rnd = stream(`hurt-${league.year}-${now}-${league.seed}`);
  for (const roster of league.rosters) {
    let changed = false;
    for (const p of roster.players) {
      if (!p.hurt || p.hurt.since === now) continue;
      p.hurt.games--;
      if (p.hurt.games <= 0) { delete p.hurt; changed = true; }
    }
    const roll = rnd.next();
    const who = Math.floor(rnd.next() * (roster.offense.length + roster.defense.length));
    const long = rnd.next();
    if (!live.includes(roster.teamIndex) && roll < SEASON.INJURY_ODDS * injuryScale()) {
      const p = [...roster.offense, ...roster.defense][who];
      if (p && !p.hurt && !p.traits?.includes('Iron Man')) {
        p.hurt = { what: INJURY_PARTS[Math.floor(long * 997) % INJURY_PARTS.length], games: 1 + Math.floor(long * long * SEASON.INJURY_GAMES), since: now };
        changed = true;
      }
    }
    if (changed) rebuildRoster(roster);
  }
}

/** A winter is long enough for anything. */
export function healAll(league) {
  for (const roster of league.rosters) {
    let changed = false;
    for (const p of roster.players) if (p.hurt) { delete p.hurt; changed = true; }
    if (changed) rebuildRoster(roster);
  }
}

export const hurtOn = (roster) => roster.players.filter((p) => p.hurt).sort((a, b) => b.overall - a.overall);
