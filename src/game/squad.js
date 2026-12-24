import { SQUAD, RATINGS } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { scale } from '../data/ratings.js';
import { fatigueScale, injuryScale } from './settings.js';

/** What can go. Said out loud by the booth and printed on the injury card. */
export const INJURY_PARTS = ['KNEE', 'SHOULDER', 'ANKLE', 'RIBS', 'HAMSTRING', 'WRIST', 'BACK', 'ELBOW', 'HIP', 'COLLARBONE'];
/** "Plays" to miss when he is not coming back today. */
export const OUT = 999;

/**
 * WHO IS ACTUALLY ON THE FIELD — fatigue, injuries, and substitutions.
 *
 * THE SEPARATION THAT MATTERS: rosters (`data/roster.js`) are STATIC and cached for the whole
 * session; a team's players never change. Everything that happens *to* those players during a
 * game — how tired they are, whether they are hurt, who is currently starting — lives here, in
 * per-game state that is thrown away at the whistle. Putting fatigue on the roster object would
 * have left a team permanently exhausted three games later, and the bug would look like bad
 * balance rather than bad bookkeeping.
 *
 * FATIGUE IS NOT TURBO. Turbo is a per-play burst meter that refills within the same snap; this
 * is cross-play endurance that only comes back by sitting out. They are deliberately separate
 * numbers with separate feels: turbo is a decision you make during a play, fatigue is a cost you
 * carry between them.
 */

/** Per-game state for one player. */
const freshPlayer = () => ({
  fatigue: SQUAD.MAX,     // 0..100, high is fresh
  snaps: 0,
  outFor: 0,              // plays remaining on an injury
  injury: null,           // 'shaken' | 'knocked' | 'out'
  what: null,             // which part of him
  games: 0,               // further games he will miss, if this is a career
  justSubbed: false,
});

/**
 * Build the live squad state for one game. `rosters` is [homeRoster, awayRoster].
 */
export function createSquad(rosters) {
  const state = [];
  for (const roster of rosters) {
    const per = new Map();
    for (const p of roster.players) {
      const st = freshPlayer();
      // Carried in from last week. He is on the sheet and he is not playing.
      if (p.hurt) Object.assign(st, { outFor: OUT, injury: 'out', what: p.hurt.what, carried: true });
      per.set(p, st);
    }
    state.push({
      roster,
      per,
      /** Which depth index is currently starting at each slot, per unit. */
      offenseActive: roster.offenseDepth.map(() => 0),
      defenseActive: roster.defenseDepth.map(() => 0),
      /** Substitutions and injuries that happened since the last time anyone asked. */
      pending: [],
    });
  }
  return { teams: state };
}

const teamOf = (squad, teamIndex) => squad.teams[teamIndex];
export const stateOf = (squad, teamIndex, player) => teamOf(squad, teamIndex)?.per.get(player) || null;

/** Who is lined up at this slot right now. */
export function activePlayer(squad, teamIndex, unit, slot) {
  const t = teamOf(squad, teamIndex);
  if (!t) return null;
  const depth = unit === 'offense' ? t.roster.offenseDepth : t.roster.defenseDepth;
  const active = unit === 'offense' ? t.offenseActive : t.defenseActive;
  const chart = depth[slot];
  if (!chart) return null;
  return chart[active[slot]] || chart[0];
}

// ---------------------------------------------------------------------------------------------
// Fatigue
// ---------------------------------------------------------------------------------------------

/**
 * How fast a player tires and recovers. Both scale off the `stamina` rating, so a high-stamina
 * back can carry the ball all day and a low-stamina one genuinely has to come off.
 */
const drainRate = (p) => SQUAD.DRAIN_PER_SNAP * scale(p.ratings?.stamina ?? 70, SQUAD.DRAIN_SCALE);
const restRate = (p) => SQUAD.REST_PER_SNAP * scale(p.ratings?.stamina ?? 70, SQUAD.REST_SCALE);

/**
 * Run the book-keeping for one completed play.
 *
 * `onField` is the set of roster players who actually took the snap — everyone else is resting,
 * and that asymmetry is the whole mechanic.
 */
export function endOfPlay(squad, teamIndex, onField, activeUnit = null) {
  const t = teamOf(squad, teamIndex);
  if (!t) return;

  // THREE STATES, not two. This is the difference between a mechanic that bites and one that
  // never fires at all.
  //
  // Possession alternates, so a unit is off the field for roughly half of every game. Treating
  // "my unit isn't playing" as a full rest meant recovery outran drain on every cycle and nobody
  // ever got tired — a measured game bottomed out at 60 wind with zero substitutions. But your
  // offense sitting on the bench while your defense works is NOT the same as being pulled for a
  // breather, so:
  //
  //   on the field        -> drain
  //   BENCHED while your own unit plays -> full recovery. This is a real rest.
  //   unit off the field  -> slight recovery only. You are standing on the sideline in pads
  //                          watching, not recovering.
  const activeSquad = activeUnit
    ? new Set((activeUnit === 'offense' ? t.roster.offenseDepth : t.roster.defenseDepth).flat())
    : null;

  for (const [player, st] of t.per) {
    st.justSubbed = false;
    if (st.outFor > 0) {
      st.outFor--;
      if (st.outFor <= 0) {
        st.injury = null;
        // He comes back off the bench with some of his wind recovered, not fresh.
        st.fatigue = Math.max(st.fatigue, SQUAD.RETURN_FATIGUE);
      }
      continue;
    }
    if (onField.has(player)) {
      st.snaps++;
      st.fatigue = clamp(st.fatigue - drainRate(player), 0, SQUAD.MAX);
    } else {
      const benched = activeSquad ? activeSquad.has(player) : true;
      const rate = benched ? restRate(player) : restRate(player) * SQUAD.SIDELINE_REST;
      st.fatigue = clamp(st.fatigue + rate, 0, SQUAD.MAX);
    }
  }
}

/**
 * Extra fatigue for work done during the play — distance covered and turbo burned.
 *
 * Charged separately from the flat per-snap cost so a lineman who stood still and a back who
 * carried it forty yards do not tire at the same rate. Called with the entity, which carries the
 * live per-play numbers, and the roster player it was wearing.
 */
export function chargeExertion(squad, teamIndex, player, yards, turboUsed) {
  const st = stateOf(squad, teamIndex, player);
  if (!st) return;
  // IRON MEN scales this to zero — nobody ever needs a rest.
  const work = (Math.abs(yards) * SQUAD.DRAIN_PER_YARD + turboUsed * SQUAD.DRAIN_PER_TURBO) * fatigueScale();
  st.fatigue = clamp(st.fatigue - work * scale(player.ratings?.stamina ?? 70, SQUAD.DRAIN_SCALE), 0, SQUAD.MAX);
}

/** Take the wind out of him directly — a late hit costs breath, not yards. */
export function chargeWind(squad, teamIndex, player, amount) {
  const st = stateOf(squad, teamIndex, player);
  if (st) st.fatigue = clamp(st.fatigue - amount * fatigueScale(), 0, SQUAD.MAX);
}

/**
 * Fatigue's effect on the field: a tired player is slower and less explosive.
 *
 * Returns a multiplier applied on top of his rating-derived scalars. It stays at 1 until he is
 * genuinely winded — a penalty that starts immediately would just feel like the game getting
 * worse for no visible reason.
 */
export function fatigueMult(fatigue) {
  if (fatigue >= SQUAD.FRESH_UNTIL) return 1;
  const t = clamp((SQUAD.FRESH_UNTIL - fatigue) / SQUAD.FRESH_UNTIL, 0, 1);
  return 1 - t * SQUAD.MAX_PENALTY;
}

// ---------------------------------------------------------------------------------------------
// Injuries
// ---------------------------------------------------------------------------------------------

/**
 * Roll for an injury after a heavy hit. Returns the injury, or null.
 *
 * Most cost a play or two and some cost a handful. About one in six ends his afternoon, and in a
 * career carries on into the weeks after it — which is what the men behind him are for.
 */
export function rollInjury(squad, teamIndex, player, force, rand) {
  const st = stateOf(squad, teamIndex, player);
  if (!st || st.outFor > 0) return null;
  if (player.traits?.includes('Iron Man')) return null;
  if (force < SQUAD.INJURY_FORCE) return null;

  // Toughness resists, and being already winded makes you easier to hurt.
  const tough = scale(player.ratings?.toughness ?? 70, SQUAD.TOUGH_SCALE);
  const tired = 1 + (1 - st.fatigue / SQUAD.MAX) * SQUAD.TIRED_INJURY_BONUS;
  const over = (force - SQUAD.INJURY_FORCE) / SQUAD.INJURY_FORCE;
  const chance = clamp(SQUAD.INJURY_BASE * (1 + over) * tired / tough, 0, SQUAD.INJURY_CAP) * injuryScale();
  if (rand() >= chance) return null;

  const how = rand();
  const span = ([lo, hi]) => lo + Math.floor(rand() * (hi - lo + 1));
  st.what = INJURY_PARTS[Math.floor(rand() * INJURY_PARTS.length)];
  if (how < SQUAD.OUT_SHARE) {
    st.injury = 'out';
    st.outFor = OUT;
    st.games = 1 + Math.floor(rand() ** 2 * SQUAD.OUT_GAMES);
  } else if (how < SQUAD.OUT_SHARE + SQUAD.KNOCKED_SHARE) {
    st.injury = 'knocked';
    st.outFor = span(SQUAD.KNOCKED_PLAYS);
  } else {
    st.injury = 'shaken';
    st.outFor = span(SQUAD.SHAKEN_PLAYS);
  }
  const t = teamOf(squad, teamIndex);
  t.injuries = (t.injuries || 0) + 1;
  t.pending.push({ type: 'injury', player, team: teamIndex, injury: st.injury, what: st.what, plays: st.outFor });
  return st.injury;
}

// ---------------------------------------------------------------------------------------------
// Substitution
// ---------------------------------------------------------------------------------------------

/**
 * Decide the lineup for the next play. Call before the formation is set.
 *
 * Three reasons to make a change, in priority order:
 *   1. The man in there is HURT. Non-negotiable — somebody else plays.
 *   2. The man in there is WINDED and a fresher body is available. Judgement: only if the backup
 *      is meaningfully fresher, because swapping a tired starter for a barely-fresher backup
 *      trades quality for nothing.
 *   3. The man in there is a BACKUP and the one he is covering for is ready again. He is worse than
 *      the starter by design, so he does not keep the job a play longer than he has to.
 *
 * The replacement is the NEXT MAN UP, not the freshest: with three in a slot, freshest-first sent
 * the third string on ahead of the second, because nobody is as rested as a man who never plays.
 */
export function chooseLineup(squad, teamIndex) {
  const t = teamOf(squad, teamIndex);
  if (!t) return [];
  const changes = [];

  const run = (unit) => {
    const depth = unit === 'offense' ? t.roster.offenseDepth : t.roster.defenseDepth;
    const active = unit === 'offense' ? t.offenseActive : t.defenseActive;
    depth.forEach((chart, slot) => {
      const cur = chart[active[slot]];
      const curSt = t.per.get(cur);
      if (!curSt) return;

      const hurt = curSt.outFor > 0;
      const winded = curSt.fatigue <= SQUAD.SUB_AT;
      let best = null;
      let bestIdx = active[slot];
      let back = false;
      for (let idx = 0; idx < chart.length && !best; idx++) {
        if (idx === active[slot]) continue;
        const s = t.per.get(chart[idx]);
        if (!s || s.outFor > 0) continue;
        if (!hurt && !winded) {
          if (idx > active[slot] || s.fatigue < SQUAD.RETURN_AT) continue;
          back = true;
        } else if (!hurt && s.fatigue < curSt.fatigue + SQUAD.SUB_MARGIN) continue;
        best = chart[idx];
        bestIdx = idx;
      }
      if (!hurt && !winded && !back) return;
      if (!best) return;   // nobody healthy to bring on; he plays hurt

      const bestSt = t.per.get(best);
      // Only swap for tiredness if the change is actually worth making.
      if (!hurt && !back && bestSt.fatigue < curSt.fatigue + SQUAD.SUB_MARGIN) return;

      active[slot] = bestIdx;
      bestSt.justSubbed = true;
      changes.push({ unit, slot, off: cur, on: best, reason: hurt ? curSt.injury || 'injury' : back ? 'return' : 'winded' });
    });
  };

  run('offense');
  run('defense');
  if (changes.length) t.pending.push(...changes.map((c) => ({ type: 'sub', ...c })));
  return changes;
}

/** Who comes on for this man: the next healthy one down his own depth chart. */
export function nextManUp(squad, teamIndex, player) {
  const t = teamOf(squad, teamIndex);
  const chart = t && [...t.roster.offenseDepth, ...t.roster.defenseDepth].find((c) => c.includes(player));
  return chart?.find((p) => p !== player && t.per.get(p)?.outFor === 0) || null;
}

/** Everybody whose afternoon ended in this game, for a career to remember. */
export const lostToday = (squad, teamIndex) => [...teamOf(squad, teamIndex).per]
  .filter(([, st]) => st.injury === 'out' && !st.carried)
  .map(([p, st]) => ({ id: p.id, what: st.what, games: st.games }));

/** Drain and clear the notification queue — injuries and substitutions worth announcing. */
export function takeEvents(squad, teamIndex) {
  const t = teamOf(squad, teamIndex);
  if (!t || !t.pending.length) return [];
  const out = t.pending.slice();
  t.pending.length = 0;
  return out;
}

/** A readable summary, for the debug overlay and tests. */
export function squadReport(squad, teamIndex) {
  const t = teamOf(squad, teamIndex);
  if (!t) return null;
  const rows = [];
  for (const [p, st] of t.per) {
    rows.push({
      who: `${p.role}#${p.num} ${p.name.last}`,
      backup: !!p.backup,
      fatigue: Math.round(st.fatigue),
      snaps: st.snaps,
      out: st.outFor,
      injury: st.injury,
    });
  }
  return rows.sort((a, b) => a.fatigue - b.fatigue);
}
