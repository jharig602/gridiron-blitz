import { COMMENTARY } from '../tuning.js';

/**
 * HOW CRUDE A LINE IS, and how crude the player has asked for.
 *
 * The slider runs 0 (clean) to 10. It moves two things: how OFTEN a crude line is picked over a clean
 * one, and how STRONG it may be: below 7 the booth says the same line with the language turned down,
 * so nothing has to be written twice and a new line is graded the moment it exists. Used by the booth, the halftime show
 * and the signs in the crowd, so it lives here where all of them can reach it.
 */
const STRONG = /fuck|motherf|f---|\bffs\b|\bwtf\b/gi;
const MEDIUM = /shit|goddamn|god damn|\bbastards?\b|\bbitch|\bpricks?\b/gi;
const MILD = /\bdamn|\bhell\b|\b(?:dumb|hard|bad|jack|sorry-|grown-)?ass(?:es)?\b|\barse|\bcrap|\bpiss|\bbloody\b|\bsuck|\bscrew|\bballs\b|\bdrunk\b/gi;

const count = (text, re) => (text.match(re) || []).length;

/** 0 clean, 1 mild, 2 medium, 3 strong. */
export const severity = (text) => (text.search(STRONG) >= 0 ? 3 : text.search(MEDIUM) >= 0 ? 2 : text.search(MILD) >= 0 ? 1 : 0);
/** Every word counted, for picking the filthiest of several. */
export const heat = (text) => count(text, STRONG) * 3 + count(text, MEDIUM) * 2 + count(text, MILD);

/** [what is said, what a politer man says], most particular first. Placeholders like {P} never match. */
const TO_MEDIUM = [
  [/whoop-de-fucking-do/g, 'whoop-de-goddamn-do'],
  [/motherf(?:ucker|---er)/g, 'bastard'],
  [/fuck-up/g, 'screw-up'],
  [/fucking/g, 'goddamn'],
  [/fucked/g, 'screwed'],
  [/fucker/g, 'bastard'],
  [/zero f---s/g, 'zero damns'],
  [/holy fuck/g, 'holy shit'],
  [/oh,? fuck me/g, 'oh, hell'],
  [/oh, fuck\b/g, 'oh, shit'],
  [/fuck me/g, 'hell'],
  [/fuck yes/g, 'hell yes'],
  [/for fuck's sake/g, "for God's sake"],
  [/\ba fuck\b/g, 'a damn'],
  [/the fuck\b/g, 'the hell'],
  [/fuck (?=him|it|this|that|them|you)/g, 'screw '],
  [/fuck/g, 'damn'],
  [/, ffs/g, ', damn it'],
  [/\bffs\b/g, 'damn it'],
  [/\bwtf\b/g, 'what the hell'],
];
const TO_MILD = [
  [/god ?damn/g, 'damn'],
  [/horseshit|bullshit/g, 'garbage'],
  [/shitting myself/g, 'losing my mind'],
  [/shitting/g, 'kidding'],
  [/shit (?=himself|the bed)/g, 'wet '],
  [/\bshit (?=at\b|throw|toss|call|execution)/g, 'lousy '],
  [/eat shit/g, 'eat dirt'],
  [/jack shit/g, 'jack squat'],
  [/deep shit/g, 'deep trouble'],
  [/\ba shit\b/g, 'a damn'],
  [/((?:holy|as|the|oh,?|well,) )shit/g, '$1hell'],
  [/^shit(?=!)/g, 'hell'],
  [/shit/g, 'crap'],
  [/son of a bitch/g, 'son of a gun'],
  [/sons of bitches/g, 'sons of guns'],
  [/\bbitch\b/g, 'pain'],
  [/\bbastard/g, 'devil'],
  [/\bprick/g, 'jerk'],
];
const swap = (text, rules) => rules.reduce((line, [from, to]) => line.replace(new RegExp(from.source, 'gi'), (was, ...rest) => {
  const said = to.replace('$1', typeof rest[0] === 'string' ? rest[0] : '');
  if (was.length > 1 && was === was.toUpperCase()) return said.toUpperCase();
  return was[0] === was[0].toUpperCase() ? said[0].toUpperCase() + said.slice(1) : said;
}), text);

export const SALT_MAX = COMMENTARY.SALT.length - 1;
const at = (level) => COMMENTARY.SALT[Math.max(0, Math.min(SALT_MAX, Math.round(level) || 0))];

/** The line, with nothing in it stronger than the level allows. Run it BEFORE names go in. */
export function tone(level, text) {
  const { cap } = at(level);
  const medium = cap < 3 ? swap(text, TO_MEDIUM) : text;
  return cap < 2 ? swap(medium, TO_MILD) : medium;
}
/** Is this no stronger than the level allows? What `tone` promises; the tests hold it to that. */
export const saltAllows = (level, text) => severity(text) <= at(level).cap;

/** Chance that a crude line is preferred over a clean one. */
export const saltLead = (level) => at(level).lead;
/** How many crude lines to think of before saying the worst of them. */
export const saltReach = (level) => at(level).reach;
/** What the level is like, in a few words. */
export const saltWord = (level) => at(level).word;
