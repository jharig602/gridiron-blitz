import { FIRE } from '../tuning.js';
import { clearFire } from './entities.js';

/**
 * WHOSE FIRE IT IS. A body on the field is a slot: the same one is your running back on one play, your kicker on the next
 * and the other team's running back after that. So a man's streak and his fire are written down under his name when he
 * leaves the body and picked up again when he is next painted into one.
 *
 * HOW LONG IT LASTS: until his own side of the ball lets him down. A man who caught fire on offense burns until his offense
 * gives the ball up without a score; one who caught fire on defense, until his defense is scored on. Scoring never puts
 * out your own fire, and neither does the kickoff after it: he comes back out burning. But a man who has carried his side
 * to FIRE.SCORES more has burned himself out: a fire with no end to it stops being an event.
 */
export function createHeat() {
  const men = new Map();
  const keyOf = (e) => (e.roster ? `${e.team}|${e.roster.id ?? `${e.name?.first} ${e.name?.last} ${e.num}`}` : null);
  return {
    /** He is about to be somebody else. The same man can be in two bodies on a kick return, so the hotter one counts. */
    leave(e) {
      const key = keyOf(e);
      if (!key || (!e.fireStreak && !e.onFire)) return;
      const m = men.get(key);
      men.set(key, { team: e.team, streak: Math.max(m?.streak || 0, e.fireStreak), lit: !!m?.lit || (e.onFire && !!e.fireUnit), unit: e.fireUnit || m?.unit || null, t: e.fireT, scores: Math.max(m?.lit ? m.scores : 0, e.fireScores || 0) });
    },
    /** And now he is this man. */
    enter(e) {
      const m = men.get(keyOf(e));
      e.fireStreak = m?.streak || 0;
      e.onFire = !!m?.lit;
      e.fireUnit = m?.lit ? m.unit : null;
      e.fireT = m?.t || 0;
      e.fireScores = m?.lit ? m.scores : 0;
      if (!e.onFire) e.embers.length = 0;
    },
    /** His offense scored. Call it BEFORE the scorer is given credit: the one that lit him is not one of his. */
    scored(team, entities) {
      const spent = (n) => n >= FIRE.SCORES;
      for (const m of men.values()) if (m.lit && m.team === team && m.unit === 'offense' && spent(++m.scores)) { m.lit = false; m.streak = 0; }
      for (const e of entities) if (e.onFire && e.team === team && e.fireUnit === 'offense' && spent(e.fireScores = (e.fireScores || 0) + 1)) clearFire(e);
    },
    /** One side of the ball let its men down. Returns somebody it went out on, a man on the field if there is one, or null. */
    douse(team, unit, entities) {
      let any = null;
      for (const m of men.values()) if (m.lit && m.team === team && m.unit === unit) { any = m; m.lit = false; m.streak = 0; }
      for (const e of entities) if (e.onFire && e.team === team && e.fireUnit === unit) { any = e; clearFire(e); }
      return any;
    },
    /** Everybody, everywhere, streaks and all: a new game. */
    reset(entities) {
      men.clear();
      for (const e of entities) { clearFire(e); e.fireStreak = 0; }
    },
  };
}
