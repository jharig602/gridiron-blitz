import { stream } from '../core/rng.js';
import { kickerFor, simKicks } from '../data/kickers.js';
import { PHASE } from './league.js';

/**
 * EVERY FIELD GOAL THIS SEASON, so that when the booth says a man has not missed from under fifty it is so.
 *
 * A game somebody played has its kicks written down, in `league.kicks`. A game nobody played is worked out from its
 * final score with a seeded stream, the same way every time, so nothing needs keeping for those.
 */

const now = (league) => (league.phase === PHASE.PLAYOFFS ? `p${league.playoffs.round}` : `w${league.week}`);

export function fileKicks(league, team, kicks) {
  if (league.kicks?.year !== league.year) league.kicks = { year: league.year, of: {} };
  league.kicks.of[`${now(league)}-${team}`] = [...kicks];
}

export function seasonKicks(league, team) {
  const out = [];
  const kept = league.kicks?.year === league.year ? league.kicks.of : {};
  const spec = kickerFor(team);
  const add = (games, id) => {
    const g = games.find((x) => x.played && (x.home === team || x.away === team));
    if (g) out.push(...(kept[`${id}-${team}`] || simKicks(g.home === team ? g.hs : g.as, spec, stream(`kicks-${league.seed}-${league.year}-${id}-${team}`))));
  };
  league.schedule.forEach((games, w) => add(games, `w${w}`));
  (league.playoffs?.past || []).forEach((games, r) => add(games, `p${r}`));
  return out;
}
