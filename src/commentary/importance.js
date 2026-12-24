import { COMMENTARY } from '../tuning.js';

/**
 * IMPORTANCE SCORING — how big a deal was that?
 *
 * One number, roughly 0..14, that decides whether the booth says nothing, says something small,
 * or loses its mind. The scale from the design brief:
 *
 *   0–2   usually silence
 *   3–4   a minor comment
 *   5–6   normal play-by-play
 *   7–8   an excited reaction
 *   9–10  a major game moment
 *   11+   the game turned right there
 *
 * SILENCE IS A FEATURE. The floor is deliberately above zero: an announcer who reacts to every
 * three-yard run has nothing left for the play that matters, and the measured budget is roughly
 * one line every five seconds. Most plays should score under the floor and produce nothing.
 *
 * Every contribution is returned alongside the total so the debug log can explain the number
 * rather than just asserting it — a score you cannot explain is a score you cannot tune.
 */

/**
 * THE SEASON BUILDUP — how much this game's place in the year multiplies a play's importance.
 *
 * The year should tighten. Week one of a career is exactly an exhibition; the last week of the
 * regular season is noticeably bigger; the playoffs restart above that and climb every round to
 * the Blitz Bowl. A team can also be playing for NOTHING, and that pulls the number back down —
 * otherwise the booth gets louder purely because the calendar moved, which is the opposite of
 * what a buildup is.
 *
 * Returns exactly 1 outside a career, and the whole block below then contributes nothing.
 *
 * @param {Object|null} season the record from `season/broadcastContext()`
 */
export function stakesLift(season) {
  if (!season || !season.active) return 1;
  const S = COMMENTARY.STAKES;

  // Playoffs: one step per round, and past the end of the table the last round holds.
  if (season.poRound != null) {
    return S.ROUNDS[Math.min(season.poRound, S.ROUNDS.length - 1)];
  }

  // Regular season: OPENING to FINALE along a curve, by week.
  const weeks = Math.max(1, season.weeks - 1);
  const t = Math.min(1, Math.max(0, (season.week - 1) / weeks));
  let lift = S.OPENING + (S.FINALE - S.OPENING) * t ** S.RAMP;

  // ...unless nobody in this game is playing for anything. Only ever applies late, because a
  // team cannot be mathematically finished in week two — `gamesLeft` sees to that on its own.
  const out = (side) => side
    && side.backFromCut != null
    && side.backFromCut > side.gamesLeft + S.ELIMINATED_MARGIN;
  const dead = (out(season.home) ? 1 : 0) + (out(season.away) ? 1 : 0);
  // Both out is the full discount; one out is half of it, because the other team still cares.
  if (dead) lift *= 1 - (1 - S.DEAD_RUBBER) * (dead / 2);

  return +lift.toFixed(3);
}

/** What to call the lift in the debug log. A number you cannot explain is a number you cannot tune. */
function stakesLabel(season) {
  if (!season) return 'stakes';
  if (season.poRound != null) return season.round || 'playoff';
  return `week ${season.week}/${season.weeks}`;
}

/** @returns {{ score: number, factors: Array<[string, number]> }} */
export function scorePlay(summary, mem, stories, sit) {
  const f = [];
  const add = (label, n) => { if (n) f.push([label, +n.toFixed(2)]); };

  // --- what happened ------------------------------------------------------------------------
  if (summary.result === 'touchdown') add('touchdown', 5);
  if (summary.defensiveScore) add('defensive score', 3);
  if (summary.result === 'interception') add('interception', 4.5);
  if (summary.result === 'fumble') add('fumble', 4);
  if (summary.result === 'sack') add('sack', 2.5);
  if (summary.result === 'safety') add('safety', 4);
  if (summary.result === 'field_goal') add('field goal', 2);
  if (summary.result === 'missed_field_goal') add('missed kick', 2.5);
  if (summary.result === 'turnover_on_downs') add('turnover on downs', 3);
  if (summary.result === 'incomplete') add('incompletion', 0.5);
  if (summary.dropped) add('drop', 1.5);

  // --- how far -------------------------------------------------------------------------------
  const y = summary.yards;
  if (y >= 40) add('huge gain', 3);
  else if (y >= 25) add('long gain', 2);
  else if (y >= 15) add('good gain', 1);
  else if (y <= -6) add('big loss', 2);
  else if (y <= -2) add('loss', 0.8);

  // --- the situation it happened in ----------------------------------------------------------
  if (summary.wasFourthDown) add('fourth down', 2);
  else if (summary.wasThirdDown) add('third down', 0.8);
  if (summary.wasFourthDown && summary.convertedFirstDown) add('fourth-down conversion', 2);
  if (summary.wasFourthDown && summary.result === 'turnover_on_downs') add('fourth-down stop', 1.5);
  if (summary.convertedFirstDown && summary.distance >= 20) add('converted long', 1.2);
  if (summary.occurredInRedZone) add('red zone', 0.8);
  if (summary.brokenTackles >= 2) add('broken tackles', summary.brokenTackles * 0.6);
  if (summary.biggestHit >= COMMENTARY.BIG_HIT_FORCE) add('big hit', 1.5);
  if (summary.contested) add('contested catch', 1.2);

  // --- what it did to the GAME ---------------------------------------------------------------
  // This block is what separates a touchdown that matters from one that doesn't.
  if (summary.causedLeadChange) add('lead change', 3);
  if (summary.tiedGame) add('tied it up', 2);
  if (sit.finalMinute) add('final minute', 2.5);
  else if (sit.lateGame) add('late game', 1.2);
  if (sit.oneScore && sit.quarter >= 4) add('one-score game', 1.2);
  if (sit.blowout) add('blowout, matters less', -1.5);

  // --- the storylines it lands inside ---------------------------------------------------------
  for (const s of stories) {
    const w = COMMENTARY.STORY_WEIGHT[s.tag];
    if (!w) continue;
    // Only credit a storyline if this play actually belongs to it — a comeback bonus should not
    // attach to the opposing team's routine first down.
    const mine = s.team == null || s.team === summary.offense
      || (summary.turnover && s.team === summary.defense);
    if (!mine) continue;
    add(`story: ${s.tag}`, w * s.heat);
  }

  // --- damping ---------------------------------------------------------------------------------
  // A run of loud plays should not each be maximally loud. This is what stops four straight
  // touchdowns all being called as though each were the first.
  const recentLoud = mem.recent.slice(-3).filter((r) => r.importance >= 7).length;
  if (recentLoud) add('recently loud', -recentLoud * 0.6);

  let score = f.reduce((a, [, n]) => a + n, 0);

  // --- what the GAME is worth -------------------------------------------------------------------
  // A Blitz Bowl is not called like week three. But this MULTIPLIES rather than adds, and that is
  // the whole design: a flat bonus on every snap would push routine handoffs over the silence
  // floor and make the biggest game of the year the most talkative one, which is backwards. A
  // multiplier leaves a nothing play a nothing play and makes the plays that already mattered
  // matter more.
  //
  // Null outside a career, so an exhibition scores exactly what it always did.
  const lift = stakesLift(mem.season);
  if (lift !== 1 && score > 0) {
    add(`${stakesLabel(mem.season)} x${lift.toFixed(2)}`, score * (lift - 1));
    score *= lift;
  }

  return { score: Math.max(0, +score.toFixed(2)), factors: f };
}

/** Bucket a score into the tone the booth should take. */
export function emotionFor(score, summary) {
  if (score >= 11) return 'shocked';
  if (score >= 8) return 'excited';
  if (score >= 5.5) return 'impressed';
  if (summary && (summary.result === 'incomplete' || summary.yards <= 0)) return 'critical';
  return 'neutral';
}
