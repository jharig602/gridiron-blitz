import { stream } from '../core/rng.js';
import { TEAMS } from './teams.js';
import { makePlayer } from './roster.js';

/**
 * THE KICKER — one per team, a specialist who lives outside the 28-man roster.
 *
 * Rosters are 14 starters and 14 backups across seven formation slots, and there is no slot a
 * kicker belongs in. Adding one would change roster generation, every depth chart, the draft, the
 * cap and every saved career. So he is generated the same way any other player is — name, number,
 * body — from his team's own seed, and simply stands apart from the roster. Every session and
 * every career sees the same man.
 *
 * Two ratings of his own, and both reach the kick (asserted by DBG.kickTest):
 *   power     how far his leg reaches — where his range sits between KICK.RANGE_MIN and MAX
 *   accuracy  how steady the target is — the sway shrinks as it rises
 */

/** How a team got to this many points: touchdowns, and then field goals. */
export function threesIn(points) {
  for (let td = Math.floor(points / 7); td >= 0; td--) if ((points - td * 7) % 3 === 0) return (points - td * 7) / 3;
  return 0;
}
/** The field goals he tried in a game nobody watched, as yards, minus for a miss. The makes are the ones on the scoreboard. */
export function simKicks(points, spec, rnd) {
  const far = () => Math.round(21 + (rnd.next() + rnd.next()) * 17);
  const out = Array.from({ length: threesIn(points) }, far);
  // The worse he is, and the further out, the likelier there was one that did not count.
  const d = Math.max(far(), far());
  if (rnd.next() < 0.1 + (100 - (spec.kicking?.accuracy ?? 70)) / 160 && rnd.next() < (d - 18) / 32) out.splice(Math.floor(rnd.next() * (out.length + 1)), 0, -d);
  return out;
}
/** A quick game has no season behind it, so he is given one: the same one all night, and it is as good as he is. */
export function madeUpSeason(teamIndex, games, seed) {
  const rnd = stream(`kicks-${teamIndex}-${seed}`);
  const spec = kickerFor(teamIndex);
  return Array.from({ length: games }, () => simKicks([10, 13, 16, 17, 20, 21, 23, 24, 27, 30, 31][Math.floor(rnd.next() * 11)], spec, rnd)).flat();
}

const cache = new Map();

export function kickerFor(teamIndex) {
  if (cache.has(teamIndex)) return cache.get(teamIndex);
  const t = TEAMS[teamIndex] || TEAMS[0];
  const rnd = stream(`kicker-${t.abbr}-${teamIndex}`);
  const p = makePlayer(rnd, 'K', -1, { centre: 62 });
  // Kickers wear the single-digit and teen numbers.
  p.num = 1 + Math.floor(rnd.next() * 19);
  p.name.num = p.num;
  // Most kickers are right-footed, and a right-footed miss hooks left. See KICK.HOOK_ACCEL.
  p.foot = rnd.next() < 0.82 ? 'R' : 'L';
  const roll = (lo, hi) => Math.round(lo + (hi - lo) * (rnd.next() * 0.6 + rnd.next() * 0.4));
  p.kicking = { power: roll(52, 98), accuracy: roll(52, 98) };
  cache.set(teamIndex, p);
  return p;
}
