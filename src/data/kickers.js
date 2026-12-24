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
