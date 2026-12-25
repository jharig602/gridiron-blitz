import { COMMENTARY, HIT } from '../tuning.js';
import { findCallback, playerMem } from './memory.js';
import { emotionFor } from './importance.js';

/**
 * THE PLANNER — decides WHAT to say, before anything decides HOW to say it.
 *
 * Output is a `CommentaryIntent`: a category, a focus, a set of facts, the storylines in play,
 * an emotion, and optionally a moment to call back to. The generator turns that into English.
 *
 * Keeping these two apart is what lets the booth stay coherent. If the wording layer picked its
 * own subject, a "third drop" line and a "he finally caught one" line could both fire on the
 * same play. Here, exactly one thing is chosen to be about, and the wording layer serves it.
 *
 * @typedef {Object} CommentaryIntent
 * @property {number}   importance
 * @property {string}   category   'play_by_play'|'reaction'|'analysis'|'callback'|'stat'|'game_state'
 * @property {Object[]} focusPlayers
 * @property {number}   focusTeam
 * @property {string[]} facts       machine-readable fact tags the templates key off
 * @property {string[]} narrativeTags
 * @property {string}   emotion
 * @property {Object}   callback    a remembered moment, or null
 * @property {Object}   summary     the play this is about
 */

const MARKS = new Set(['recordBroken', 'recordClimb', 'milestone']);

/**
 * Build the intent for a completed play.
 * Returns null when the play does not deserve a word — which is most of them.
 */
export function planPostPlay(summary, mem, stories, sit, score, opts = {}) {
  // A mark that has just fallen is said, however small the play was that did it, and nothing older
  // gets in front of it.
  const mark = summary.mark?.fell ? stories.find((s) => MARKS.has(s.tag)) : null;
  if (mark) score = Math.max(score, COMMENTARY.COLOUR_FLOOR, COMMENTARY.STORY_MIN_SCORE);
  if (score < COMMENTARY.SILENCE_FLOOR && !opts.force) return null;

  const facts = factsFor(summary);
  const tags = stories.map((s) => s.tag);

  // Who is this about? The player at the centre of what just happened, falling back to whoever
  // has the loudest storyline running.
  const focus = [];
  if (summary.intercepter) focus.push(summary.intercepter);
  else if (summary.sacker) focus.push(summary.sacker);
  else if (summary.receiver) focus.push(summary.receiver);
  else if (summary.runner) focus.push(summary.runner);
  if (summary.passer && !focus.includes(summary.passer)) focus.push(summary.passer);

  // --- is there something worth REMEMBERING out loud? ----------------------------------------
  // A callback is the single strongest signal that the booth has been watching, so it gets
  // first refusal on any play important enough to talk about at all.
  let callback = null;
  let category = 'play_by_play';

  const lead = mark || pickLeadStory(stories, summary);
  if (!mark && score >= COMMENTARY.CALLBACK_MIN_SCORE) {
    const subject = focus[0];
    // Prefer a callback about the player this play is already about.
    const suits = (m) => callbackSuits(m, summary, mem);
    callback = subject ? findCallback(mem, { player: subject, minAge: 1, suits }) : null;
    // Nobody in particular: only the lines that are not about anybody in particular.
    if (!callback) callback = findCallback(mem, { kind: 'leadChange', minAge: 2, suits });
    if (callback) category = 'callback';
  }

  if (!callback && lead && score >= COMMENTARY.STORY_MIN_SCORE) category = 'analysis';
  else if (!callback && score >= 8) category = 'reaction';

  return {
    importance: score,
    category,
    focusPlayers: focus,
    focusTeam: summary.scoringTeam ?? summary.offense,
    facts,
    narrativeTags: tags,
    /**
     * The full story objects, not just their tags. The generator needs these because a colour
     * template must take its subject and its numbers from THE SAME story it was matched on —
     * matching on one story and filling from another printed "that is eight now for Sandoval",
     * naming a receiver in the quarterback-is-struggling line.
     */
    stories,
    leadStory: lead ? lead.tag : null,
    leadStoryData: lead ? lead.data : null,
    leadStoryTeam: lead ? lead.team : null,
    leadStoryPlayer: lead ? lead.player : null,
    emotion: emotionFor(score, summary),
    callback,
    summary,
    sit,
  };
}

/**
 * Whether a remembered moment has anything to do with THIS play. "That is twice he has taken one
 * away" is a line about a catch; hung on a rushing touchdown by the same man it is nonsense, and
 * these were being chosen on the man alone.
 */
export function callbackSuits(m, s, mem) {
  // The same body can be a different man by now, if the first one was helped off.
  if (m.name && m.player?.name?.last !== m.name) return false;
  const good = s.result !== 'interception' && s.result !== 'fumble' && s.result !== 'sack' && s.result !== 'incomplete';
  const caught = good && s.playType === 'pass' && s.receiver === m.player;
  const p = m.player && playerMem(mem, m.player);
  switch (m.kind) {
    case 'drop': return caught && s.yards >= 8;
    case 'interception': return good && s.passer === m.player && s.playType === 'pass' && s.yards >= 12;
    case 'bigHit': return s.bigHitBy === m.player && s.biggestHit >= HIT.BIG_FORCE && p?.bigHits === 2;
    case 'fumble': return s.result === 'fumble' && s.fumbler === m.player;
    case 'missedKick': return s.result === 'field_goal' && s.scoringTeam === m.team;
    case 'leadChange': return mem.moments.some((x) => x.kind === 'leadChange' && x.at === mem.plays);
    case 'sack': return s.result === 'sack' && s.sacker === m.player;
    case 'touchdown': return s.result === 'touchdown' && (s.playType === 'pass' ? s.receiver : s.runner) === m.player
      && mem.scores.filter((x) => x.kind === 'td' && x.scorer && x.scorer === p).length === 2;
    case 'contested': return caught && s.contested;
    case 'injury': return good;
    default: return false;
  }
}

/**
 * Pick the ONE storyline to lead with.
 *
 * Hottest is not always right: a story about the player who just did the thing beats a hotter
 * story about somebody standing on the sideline. Relevance first, heat second.
 */
function pickLeadStory(stories, summary) {
  if (!stories.length) return null;
  let best = null;
  let bestScore = -1;
  for (const s of stories) {
    let rel = s.heat;
    if (s.player && (s.player === summary.passer || s.player === summary.receiver
      || s.player === summary.runner || s.player === summary.intercepter)) rel += 1.2;
    else if (s.team === summary.offense) rel += 0.35;
    else if (s.team === summary.defense && summary.turnover) rel += 0.5;
    else if (s.player) rel -= 0.5;  // a story about somebody uninvolved
    if (rel > bestScore) {
      bestScore = rel;
      best = s;
    }
  }
  return best;
}

/**
 * Machine-readable fact tags. Templates key off these rather than re-deriving conditions, so a
 * template never has to know the shape of a PlaySummary.
 */
function factsFor(s) {
  const f = [];
  f.push(`type:${s.playType}`);
  f.push(`result:${s.result}`);
  if (s.scoringPlay) f.push('scored');
  if (s.turnover) f.push('turnover');
  if (s.defensiveScore) f.push('defensive_score');
  if (s.causedLeadChange) f.push('lead_change');
  if (s.tiedGame) f.push('tied');
  if (s.wasFourthDown) f.push('fourth_down');
  if (s.wasThirdDown) f.push('third_down');
  if (s.convertedFirstDown) f.push('first_down');
  if (s.occurredInRedZone) f.push('red_zone');
  if (s.occurredInFinalMinute) f.push('final_minute');
  if (s.contested) f.push('contested');
  if (s.dropped) f.push('drop');
  // Was the ball actually CAUGHT on this play? Colour lines that assume a catch ("apparently he
  // found his hands") must not fire on an incompletion or a run — the storyline being true does
  // not make the sentence true, and a line that contradicts the play breaks the whole illusion
  // that somebody is watching.
  if (s.receiver && !s.dropped && !s.turnover && s.result !== 'incomplete') f.push('caught');
  if (s.runner && s.playType === 'run') f.push('ran');
  if (s.brokenTackles >= 2) f.push('broken_tackles');
  if (s.yards >= 40) f.push('huge_gain');
  else if (s.yards >= 20) f.push('long_gain');
  else if (s.yards <= -4) f.push('big_loss');
  else if (s.yards <= 2 && s.yards >= -1) f.push('no_gain');
  return f;
}

/**
 * The IMMEDIATE call, fired the instant something happens rather than after the whistle.
 *
 * Deliberately much simpler than the post-play planner: a live call has to be out of the
 * announcer's mouth while the ball is still in the air, so it carries no storyline and no
 * callback — just the event and how loud it is. The analysis comes after the play, which is
 * exactly the split a real broadcast uses.
 */
export function planLive(kind, ctx = {}) {
  return {
    importance: COMMENTARY.LIVE_PRIORITY[kind] ?? 5,
    category: 'play_by_play',
    live: true,
    kind,
    focusPlayers: ctx.player ? [ctx.player] : [],
    focusTeam: ctx.team ?? null,
    facts: [`live:${kind}`],
    narrativeTags: [],
    emotion: (COMMENTARY.LIVE_PRIORITY[kind] ?? 5) >= 9 ? 'shocked' : 'excited',
    callback: null,
  };
}
