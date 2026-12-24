import { SEASON } from '../tuning.js';

/**
 * A fast statistical result for a game the player is not in.
 *
 * There are fifteen other games every week and sixteen weeks in a season. A real engine game runs
 * ~450ms headless, so simulating the league properly would be nearly two minutes of spinner per
 * season — and the player would have watched none of it. This model produces a plausible score
 * from the two team overalls in microseconds.
 *
 * It is deliberately NOT the same code as the engine and makes no claim to agree with it. What it
 * has to be is *fair*: the better team wins more often, home field is worth something, and the
 * spread is wide enough that a 4-12 team can beat a 12-4 team on a given Sunday. A model that is
 * too tight makes the standings a sorted list of team overalls and the season pointless.
 */
export function simResult(homeRoster, awayRoster, rnd) {
  const edge = (homeRoster.overall - awayRoster.overall) * SEASON.SIM_RATING_SCALE + SEASON.SIM_HOME_EDGE;

  // Two independent draws rather than one margin, so scores look like football scores rather than
  // a base number plus and minus the same figure.
  const hs = score(SEASON.SIM_BASE_SCORE + edge / 2, rnd);
  const as = score(SEASON.SIM_BASE_SCORE - edge / 2, rnd);
  // Snapping scores onto multiples of 7 and 3 makes them look right and makes them COLLIDE — the
  // first standings table this produced had a team at 2-1-3 after six games. Overtime settles it,
  // tilted toward the better side, exactly as the playoff version does.
  return breakTie(hs, as, homeRoster, awayRoster, rnd);
}

/** Nobody leaves level. A field goal in overtime, to whoever was more likely to get it. */
function breakTie(hs, as, home, away, rnd) {
  if (hs !== as) return { hs, as };
  const homeOdds = 0.5 + (home.overall - away.overall) * 0.012 + 0.04;
  return rnd.next() < homeOdds ? { hs: hs + 3, as } : { hs, as: as + 3 };
}

/** One team's points: a noisy draw, floored at zero and nudged onto football-shaped numbers. */
function score(mean, rnd) {
  // Sum of two uniforms — a cheap bell, so blowouts and shutouts are rare but possible.
  const noise = (rnd.next() + rnd.next() - 1) * SEASON.SIM_SPREAD;
  const raw = Math.max(0, mean + noise);
  // Round toward the scores football actually produces: multiples of 7 and 3 are more likely
  // than the numbers between them.
  const n = Math.round(raw);
  const near7 = Math.round(n / 7) * 7;
  const near3 = Math.round(n / 3) * 3;
  if (Math.abs(n - near7) <= 1) return Math.max(0, near7);
  if (Math.abs(n - near3) <= 1) return Math.max(0, near3);
  return n;
}

/** A playoff game cannot end level. Break the tie the way overtime would — toward the better team. */
export function simPlayoff(homeRoster, awayRoster, rnd) {
  // simResult already refuses to return a tie, so this is just the same call under a name that
  // says what the caller needs from it.
  return simResult(homeRoster, awayRoster, rnd);
}
