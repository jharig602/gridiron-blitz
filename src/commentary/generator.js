import { COMMENTARY } from '../tuning.js';
import { PLAY_BY_PLAY, COLOUR, CALLBACKS, ADULT_PBP, ADULT_COLOUR, ADULT_CALLBACKS } from './lines.js';
import { assembleFresh, commit, sentences } from '../data/phrasebook.js';
import { mention } from './naming.js';
import { setCrude } from '../game/announcer.js';
import { SALT_MAX, saltLead, saltReach, tone, heat } from '../data/salt.js';

/**
 * THE GENERATOR — turns a CommentaryIntent into English.
 *
 * This layer decides HOW to say something and nothing else. It may not invent a fact: every
 * number and name it prints comes out of the intent, which came out of the play summary, which
 * came from the game. That is the rule that keeps commentary from ever becoming a source of
 * truth about the game.
 *
 * `TextGenerator` is deliberately an interface with one implementation. A local language model
 * could be dropped in behind it later — it would receive the same intent and be held to the same
 * rule (wording only, facts supplied) — without anything upstream changing. See `describeIntent`,
 * which already produces the strict fact list such a model would be given.
 */

/** @typedef {{ generate(intent): string|null }} TextGenerator */

/**
 * ADULT MODE, a level from 0 (off, the default) to 10. See data/salt.js for what a level does.
 *
 * The adult banks are ADDED to the clean ones rather than replacing them, so the game still gets
 * called properly and the crude material arrives as the reaction. An adult family carrying the
 * same `when` tags competes on equal specificity and wins as often as the level says.
 *
 * Persisted per browser, because it is a preference rather than a per-game setting.
 */
const LEVEL_KEY = 'gridiron.salt';
/** What was asked for: 0 to 10, or BAR_NIGHT, which climbs from 0 to 10 over a game. */
export const BAR_NIGHT = SALT_MAX + 1;
let setting = 0;
/** What it is at this moment. The same thing, unless it is bar night. */
let level = 0;
/** What switching it back on goes back to. */
let lastOn = COMMENTARY.SALT_DEFAULT;
const legal = (n) => Math.max(0, Math.min(BAR_NIGHT, Math.round(Number(n)) || 0));
try {
  const saved = localStorage.getItem(LEVEL_KEY);
  // Before the slider this was a switch, and ON meant what SALT_DEFAULT means now.
  if (saved === null) setting = localStorage.getItem('gridiron.adult') === '1' ? COMMENTARY.SALT_DEFAULT : 0;
  else {
    const [now, on] = saved.split(',');
    setting = legal(now);
    lastOn = legal(on) || lastOn;
  }
} catch {
  /* private window, or storage blocked — stay off */
}
// The live calls in game/announcer.js have a crude register too, and game/ may not import from
// here — so this pushes the setting to it, at load and on every change. One switch, not two.
level = setting === BAR_NIGHT ? 0 : setting;
setCrude(level);
export const isAdult = () => setting > 0;
export const adultSetting = () => setting;
export const adultLabel = () => (setting === BAR_NIGHT ? 'BAR NIGHT' : setting ? `${setting} OF ${SALT_MAX}` : 'OFF');
export const adultLevel = () => level;
/** On or off, remembering the level. With no argument it flips. Returns whether it is on. */
export const setAdult = (on = !isAdult()) => setAdultLevel(on ? (setting || lastOn) : 0) > 0;
export function setAdultLevel(n) {
  setting = legal(n);
  if (setting) lastOn = setting;
  level = setting === BAR_NIGHT ? 0 : setting;
  setCrude(level);
  try {
    localStorage.setItem(LEVEL_KEY, `${setting},${lastOn}`);
  } catch {
    /* not persisting is fine; the toggle still works for this session */
  }
  // The banks change under it, so old lines are no longer a fair guide to what to avoid.
  resetHistory();
  return setting;
}

/**
 * BAR NIGHT. How much of the game has gone, 0 to 1. They turn up sober and polite, and by the last
 * few minutes of the fourth they are at 10. Does nothing at any other setting.
 */
export function setEvening(gone) {
  if (setting !== BAR_NIGHT) return;
  const now = Math.min(SALT_MAX, Math.floor((gone / COMMENTARY.BAR_FULL) * SALT_MAX));
  if (now === level) return;
  level = now;
  setCrude(level);
}

const pbpBank = () => (level ? PLAY_BY_PLAY.concat(ADULT_PBP) : PLAY_BY_PLAY);
const colourBank = () => (level ? COLOUR.concat(ADULT_COLOUR) : COLOUR);

// ---------------------------------------------------------------------------------------------
// Repetition control
// ---------------------------------------------------------------------------------------------

/**
 * The last N delivered lines, and the template ids behind them.
 *
 * Two different failure modes need blocking, and they are not the same thing:
 *   - the SAME SENTENCE twice, which is obvious and jarring;
 *   - the same SENTENCE SHAPE repeatedly ("X for Y yards" four plays running), which is subtler
 *     and is what actually makes generated commentary sound generated.
 * So both the rendered text and the template id are remembered.
 */
const history = [];

export function rememberLine(text, templateId) {
  history.push({ text, templateId, at: Date.now() });
  if (history.length > COMMENTARY.HISTORY) history.shift();
}

export function resetHistory() {
  history.length = 0;
  storyUsed.clear();
  storyClock = 0;
}

/**
 * Per-storyline cooldown, counted in delivered colour lines.
 *
 * Repetition control on wording is not enough on its own: `repeatedTargeting` took six
 * consecutive calls in a measured game using six *different* sentences, which is the same
 * failure wearing a disguise. A storyline has to step aside and let another one speak.
 */
const storyUsed = new Map();
let storyClock = 0;
const storyOnCooldown = (tag) => storyClock - (storyUsed.get(tag) ?? -99) < COMMENTARY.STORY_COOLDOWN;
function markStory(tag) {
  storyClock++;
  storyUsed.set(tag, storyClock);
}

/** Was this player actually part of the play just completed? */
function involvedInPlay(p, s) {
  if (!p || !s) return false;
  if (p === s.passer || p === s.receiver || p === s.runner) return true;
  if (p === s.intercepter || p === s.sacker || p === s.fumbler) return true;
  if (p === s.bigHitBy || p === s.brokenUpBy || p === s.recoveredBy) return true;
  return (s.tacklers || []).includes(p);
}

const usedRecently = (text) => history.some((h) => h.text === text);
const templateUsedRecently = (id, within) =>
  history.slice(-within).some((h) => h.templateId === id);

/** First three words, as a crude "sentence shape" fingerprint. */
const opener = (s) => s.toLowerCase().replace(/[^a-z ]/g, '').split(/\s+/).slice(0, 3).join(' ');
const openerUsedRecently = (text) => {
  const o = opener(text);
  return history.slice(-COMMENTARY.OPENER_WINDOW).some((h) => opener(h.text) === o);
};

// ---------------------------------------------------------------------------------------------
// Slot filling
// ---------------------------------------------------------------------------------------------

function fill(template, intent, teams, storyFirst = false) {
  const s = intent.summary || {};
  const focus = intent.focusPlayers || [];

  // {P} is whoever the line is ABOUT — and for a storyline line that is the story's subject,
  // not whoever happened to touch the ball. Getting this backwards attached the
  // quarterback-is-struggling line to a receiver, which is worse than saying nothing.
  const p1 = storyFirst
    ? (intent.leadStoryPlayer || focus[0] || null)
    : (focus[0] || intent.leadStoryPlayer || null);
  let p2 = focus[1] || null;
  if (!p2) {
    if (s.result === 'sack') p2 = s.passer;
    else if (s.passer && p1 !== s.passer) p2 = s.passer;
  }

  const teamIdx = intent.leadStoryTeam ?? intent.focusTeam ?? s.offense ?? 0;
  const other = 1 - teamIdx;

  // {N} comes from the storyline that is being told, so "that is {N} drops" always prints the
  // real number of drops rather than something reconstructed in the template.
  const d = intent.leadStoryData || {};
  const n = d.ints ?? d.drops ?? d.sacks ?? d.targets ?? d.broken ?? d.giveaways
    ?? d.points ?? d.previousDeficit ?? d.had ?? d.att ?? d.fumbles ?? d.hits
    // Season storylines count different things — a streak, a drought, a series record — but they
    // are still "the number this line is about", so they go through the same slot.
    ?? d.pick ?? d.streak ?? d.years ?? d.titles ?? d.wins ?? d.games ?? d.week
    ?? s.brokenTackles ?? 0;

  return sentences(template
    // Season slots. `{REC}` is a won-lost string and `{YR}` a calendar year, so neither can go
    // through {N} — number words would turn "9-3" into nonsense and 2031 into a sentence.
    .replace(/\{REC\}/g, () => String(d.record ?? ''))
    .replace(/\{YR\}/g, () => String(d.year ?? d.lastTitle ?? d.lastYear ?? ''))
    // The record book: what the list is, who was above him, how many he has and how far off he is.
    .replace(/\{WHAT\}/g, () => d.what || 'yards')
    .replace(/\{WHO\}/g, () => d.who || 'the old record')
    .replace(/\{SCOPE\}/g, () => d.scope || 'career')
    .replace(/\{COUNT\}/g, () => String(d.count ?? 0).replace(/\B(?=(\d{3})+$)/g, ','))
    .replace(/\{NEED\}/g, () => numberWord(d.need ?? 1))
    .replace(/\{PLACE\}/g, () => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][d.place] || 'the top ten')
    .replace(/\{SEASONS\}/g, () => numberWord(d.seasons ?? 10))
    .replace(/\{AGE\}/g, () => String(d.age ?? 'his age'))
    .replace(/\{LINE\}/g, () => d.line || 'a long career')
    .replace(/\{COLLEGE\}/g, () => String(d.college || 'college'))
    .replace(/\{ROUND\}/g, () => String(d.round || 'the playoffs'))
    .replace(/\{P2\}/g, () => (p2 ? mention(p2) : 'the quarterback'))
    .replace(/\{P\}/g, () => (p1 ? mention(p1) : fallbackSubject(s)))
    .replace(/\{T2\}/g, () => teams[other]?.name || 'the defense')
    .replace(/\{T\}/g, () => teams[teamIdx]?.name || 'the offense')
    .replace(/\{YDS\}/g, () => String(Math.round(Math.abs(s.yards || 0))))
    .replace(/\{DIST\}/g, () => String(Math.ceil(s.distance || 0)))
    .replace(/\{N\}/g, () => numberWord(Math.round(n))));
}

/**
 * Small counts read as words, not digits. "That is 2 drops" is a stat line; "that is two drops"
 * is a person talking. Above ten, digits are what a person would say anyway.
 */
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
function numberWord(n) {
  if (!Number.isFinite(n) || n < 0) return '0';
  return n <= 10 ? WORDS[n] : String(n);
}

/**
 * When there is genuinely no named subject, name the ROLE rather than saying "he". A pronoun
 * with no antecedent is the most obvious tell that a line was assembled by a machine.
 */
function fallbackSubject(s) {
  if (s.playType === 'run') return 'the running back';
  if (s.playType === 'pass') return 'the receiver';
  return 'the ball carrier';
}

// ---------------------------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------------------------

/**
 * Is this one of the crude ones?
 *
 * Adult families are identified by their `a_` id prefix, which is the only marker they have and is
 * checked by `DBG.commentaryTests()` so a family added without it fails rather than quietly never
 * being preferred.
 */
const isCrudeFamily = (t) => !!t.id?.startsWith('a_');

/** Every template whose `when` facts are all present. More specific matches score higher. */
function candidates(bank, intent) {
  const facts = new Set(intent.facts || []);
  const tags = new Set(intent.narrativeTags || []);
  const out = [];
  for (const t of bank) {
    if (t.when && !t.when.every((w) => facts.has(w))) continue;
    if (t.tags && !t.tags.some((g) => tags.has(g))) continue;
    // Specificity: a template requiring three facts beats one requiring one.
    out.push({ t, specificity: (t.when?.length || 0) + (t.tags?.length || 0) });
  }
  // Most specific first — "touchdown on fourth down in the final minute" should beat "touchdown".
  out.sort((a, b) => b.specificity - a.specificity);
  return out;
}

/** How many distinct lines a `parts` template can produce. Used by the coverage test. */
export const variantCount = (t) =>
  (t.parts ? t.parts.reduce((n, seg) => n * Math.max(1, seg.length), 1) : (t.lines?.length || 0));

/**
 * Pick a line from the best-matching families, rejecting anything that repeats recent wording.
 *
 * Walks families in specificity order and, within the top tier, tries every line before falling
 * back to a less specific family — so repetition control degrades to a plainer call rather than
 * to silence.
 */
function choose(bank, intent, teams, storyFirst = false) {
  const cands = candidates(bank, intent);
  if (!cands.length) return null;

  // Consider the most specific tier plus one below it, so there is room to avoid repeats.
  const topSpec = cands[0].specificity;
  const pool = cands.filter((c) => c.specificity >= topSpec - 1);

  // ADULT MODE PUTS THE CRUDE FAMILIES FIRST — as often as the level says, and last otherwise.
  //
  // The banks are concatenated, so an adult family and its clean equivalent match the same facts
  // at the same specificity and a plain shuffle gave each a coin flip. Measured across six games
  // that left only 11% of delivered lines carrying any profanity with the mode switched ON, which
  // is not what turning it on is asking for.
  //
  // Sorted, not filtered: the clean bank is still in the pool and still wins sometimes, which is
  // what keeps the game being CALLED properly between the swearing. A booth that curses on every
  // single line stops sounding like a person and starts sounding like a filter.
  const shuffled = pool.slice().sort(() => Math.random() - 0.5);
  if (level) {
    const want = Math.random() < saltLead(level) ? 1 : -1;
    shuffled.sort((a, b) => want * (isCrudeFamily(b.t) - isCrudeFamily(a.t)));
  }
  let fallback = null;

  for (const { t } of shuffled) {
    const say = (raw) => (isCrudeFamily(t) ? tone(level, raw) : raw);
    const softBlocked = templateUsedRecently(t.id, COMMENTARY.TEMPLATE_WINDOW);

    // Segmented template: sample the space rather than enumerating it. A few hundred variants
    // per entry means a random draw is almost always fresh, and ATTEMPTS caps the work.
    if (t.parts) {
      // Two things are being avoided: the same sentence, and the same OPENING. The second is
      // the one you notice — three plays running that begin "Would you look at this" reads as
      // a tic even though every line was different.
      //
      // The fallback must therefore also prefer a fresh opener. An earlier version set the
      // fallback from the first assembly and broke immediately on a soft-blocked template,
      // which skipped the opener check entirely and put that exact tic on screen.
      let best = null;
      const reach = isCrudeFamily(t) ? saltReach(level) : 1;
      const ready = [];
      for (let i = 0; i < COMMENTARY.ASSEMBLE_ATTEMPTS; i++) {
        const made = assembleFresh(t.parts);
        const text = fill(say(made.text), intent, teams, storyFirst);
        if (usedRecently(text)) continue;
        const freshOpener = !openerUsedRecently(text);
        if (!best || (freshOpener && !best.fresh)) best = { text, id: t.id, fresh: freshOpener, used: made.used };
        if (freshOpener && !softBlocked && ready.push({ text, id: t.id, used: made.used }) >= reach) break;
      }
      if (ready.length) return spoken(ready.reduce((a, b) => (heat(b.text) > heat(a.text) ? b : a)));
      if (best && !fallback) fallback = best;
      continue;
    }

    const lines = t.lines.slice().sort(() => Math.random() - 0.5);
    for (const raw of lines) {
      const text = fill(say(raw), intent, teams, storyFirst);
      if (usedRecently(text)) continue;
      if (!fallback) fallback = { text, id: t.id };
      if (softBlocked) continue;
      if (openerUsedRecently(text)) continue;
      return { text, id: t.id };
    }
  }
  // Everything was recently used in some way — take the least-bad rather than going silent on a
  // play we already decided was worth calling.
  return fallback && spoken(fallback);
}

const spoken = (line) => { if (line.used) commit(line); return { text: line.text, id: line.id }; };

/**
 * The procedural generator. Returns `{ lead, answer }` — Chip's call and Rex's follow-up, either
 * of which may be null.
 */
export function generate(intent, teams) {
  if (!intent) return null;

  const lead = choose(pbpBank(), intent, teams);
  if (lead) rememberLine(lead.text, lead.id);

  // Rex only speaks when there is something to add: a storyline, or a callback.
  let answer = null;
  if (intent.importance >= COMMENTARY.COLOUR_FLOOR) {
    if (intent.callback) {
      // Callbacks are looked up by kind rather than matched on facts, so they never pass through
      // the family selection that biases toward the crude bank — they need their own switch or
      // they stay a steady supply of clean lines in a mode the player turned on deliberately.
      const clean = CALLBACKS[intent.callback.kind];
      const crude = (level && ADULT_CALLBACKS[intent.callback.kind]?.map((l) => tone(level, l))) || [];
      const bank = crude.length && Math.random() < saltLead(level) ? crude : clean;
      if (bank) {
        const raw = bank[Math.floor(Math.random() * bank.length)];
        const text = fill(raw, intent, teams);
        if (!usedRecently(text)) {
          answer = { text, id: `callback:${intent.callback.kind}` };
        }
      }
    }
    if (!answer && intent.leadStory) {
      // Walk the storylines in priority order — lead first, then the rest by heat — and take the
      // first that HAS a template. Crucially, the matched story also supplies {P} and {N}, so the
      // subject and the numbers always belong to the line being spoken.
      const ordered = [];
      const lead = (intent.stories || []).find((s) => s.tag === intent.leadStory);
      if (lead) ordered.push(lead);
      for (const s of intent.stories || []) if (s !== lead) ordered.push(s);

      for (const s of ordered) {
        // A storyline about a PERSON only gets aired when that person was in the play. "They
        // have gone to Sandoval eight times now" is a true sentence, but said over a completion
        // to Cole it reads as a non-sequitur — and a booth that talks about somebody who was not
        // involved sounds like it is reading a stat sheet, not watching.
        // `alwaysRelevant` exempts stories whose subject is bound up in the play by definition
        // even though he never touched the ball — an injured man, or one being taken off to
        // rest. Without it those lines were detected every time and aired never.
        if (s.player && !s.alwaysRelevant && !involvedInPlay(s.player, intent.summary)) continue;
        // One storyline must not monopolise the broadcast. repeatedTargeting took the last six
        // calls of a measured game in a row, which is the same failure as repeating a line.
        if (storyOnCooldown(s.tag)) continue;
        const scoped = {
          ...intent,
          narrativeTags: [s.tag],
          leadStoryPlayer: s.player || null,
          leadStoryData: s.data || {},
          leadStoryTeam: s.team ?? intent.focusTeam,
        };
        answer = choose(colourBank(), scoped, teams, true);
        if (answer) {
          markStory(s.tag);
          break;
        }
      }
    }
  }
  if (answer) rememberLine(answer.text, answer.id);

  if (!lead && !answer) return null;
  return { lead, answer };
}

/**
 * The strict fact list a language model would be handed if one were ever plugged in behind
 * `TextGenerator`. Exposed now because it is also exactly what the debug log wants to show, and
 * because writing it down keeps the "facts come from the game, wording comes from the generator"
 * contract concrete rather than aspirational.
 */
export function describeIntent(intent, teams) {
  if (!intent) return [];
  const s = intent.summary || {};
  const f = [];
  f.push(s.quarter > 4 ? 'Overtime. There is no clock.' : `Quarter ${s.quarter}, ${Math.floor((s.clock || 0) / 60)}:${String(Math.floor((s.clock || 0) % 60)).padStart(2, '0')} remaining.`);
  f.push(`${teams[s.offense]?.name || 'Offense'} had the ball, ${s.down} and ${Math.ceil(s.distance || 0)}.`);
  if (s.playType) f.push(`It was a ${s.playType} play.`);
  if (s.yards) f.push(`It gained ${Math.round(s.yards)} yards.`);
  if (s.scoringPlay) f.push(`It scored ${s.points} points for ${teams[s.scoringTeam]?.name}.`);
  if (s.turnover) f.push('It was a turnover.');
  if (s.causedLeadChange) f.push('It changed the lead.');
  for (const p of intent.focusPlayers || []) {
    if (p?.name) f.push(`${p.name.first} ${p.name.last} (${p.role}) was involved.`);
  }
  for (const t of intent.narrativeTags || []) f.push(`Storyline in play: ${t}.`);
  return f;
}
