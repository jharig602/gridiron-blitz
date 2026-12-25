import { CROWD } from '../tuning.js';
import { clamp } from '../core/mathx.js';

/**
 * THE PEOPLE IN THE SEATS. They came to see the HOME side, and they are the only ones in the building
 * with no interest in being fair.
 *
 * Two things live here. MORALE runs -1 to 1 and moves with every play: it is why a visiting offense
 * that keeps moving the chains slowly shuts the place up. LEVEL is how loud they are this second:
 * loud when the visitors are at the line, loudest on third and fourth down, hushed for their own
 * quarterback, and up out of their seats when somebody gets loose.
 *
 * It returns the NAMES of sounds; core/crowdvoice.js makes them. Nothing here changes the game.
 */
export const createCrowd = () => ({ morale: 0.15, level: 0.3, up: 0, awayUp: 0, t: 0, wait: 5, board: null, boardT: 0, last: null, seen: '' });

/**
 * What each thing is worth to the side it is about (`t` in the call): how good, or how bad.
 * The keys are the same ones the booth calls.
 */
const WORTH = {
  touchdown: 3, pickSix: 3.2, scoopSix: 3.2, safety: 2.4, fgGood: 1.6, patGood: 0.6, won: 3, overtimeWin: 3.4,
  fgMiss: -1.6, patMiss: -1.1, fgBlocked: -2.2, sack: 1.7, intercept: 2.6, bigHit: 1, monsterHit: 1.7, brokenUp: 0.9,
  fumble: -1.6, drop: -1, stuffed: -0.9, turnoverOnDowns: -2, bigreturn: 1.7, contested: 1.3, caught: 0.35, incomplete: -0.5,
  kickOut: -0.9, shank: -0.8, pinned: 1.5, puntBlocked: -2.6,
  pitchLoose: -0.6, punt: -0.4, onFire: 0.8, spinoff: 0.5, lateHit: 0,
};
const SCORES = new Set(['touchdown', 'pickSix', 'scoopSix', 'safety', 'fgGood', 'overtimeWin', 'won']);

/**
 * Something happened. `t` is whose doing it was, 0 for the home side. `o`: gain (yards), first (made
 * the sticks), down, turnover (a recovery that changed hands), level (how adult the booth is).
 * Returns [sound, strength] pairs.
 */
export function react(c, key, t, o = {}) {
  let v = WORTH[key];
  if (key === 'tackle' || key === 'sideline') {
    // An ordinary play is good for the offense when it moves the sticks and bad when it dies on third.
    v = clamp((o.gain || 0) / 16, 0, 1.6) + (o.first ? 0.5 : 0) - (!o.first && o.down >= 3 ? 1.3 : 0);
  }
  if (key === 'recover') v = o.turnover ? 2.1 : 0.5;
  if (key === 'incomplete' && o.down >= 3) v = -1.4;
  if (v === undefined) return [];
  const home = t === 0;
  const good = home ? v : -v;
  c.morale = clamp(c.morale + good * CROWD.MORALE_STEP, -1, 1);

  const out = [];
  if (key === 'lateHit') {
    // Theirs is an outrage. Ours was a football play.
    if (!home) { out.push(['boo', 1]); if (o.level >= CROWD.RUDE_FROM && c.t - (c.rudeAt ?? -99) > 60) { c.rudeAt = c.t; out.push(['rude', 1]); show(c, 'PLEASE DO NOT', 'CHANT THAT', 5); } } else out.push(['cheer', 0.6]);
    return out;
  }
  // One noise at a time: the bigger thing wins, and the smaller one was only a detail of it.
  if (c.last && c.t - c.last.at < 0.7 && Math.abs(good) <= c.last.size) return out;
  c.last = { at: c.t, size: Math.abs(good) };

  if (good > 0) {
    c.up = Math.max(c.up, good * 0.85);
    if (good >= 0.7) out.push(['cheer', clamp(good / 3, 0.25, 1)]);
    else if (good >= 0.3) out.push(['clap', good]);
    if (home && SCORES.has(key)) {
      out.push(['horn', key === 'fgGood' ? 0.5 : 1]);
      if (key !== 'won' && key !== 'overtimeWin') out.push(['organ', 1]);
      show(c, key === 'fgGood' ? 'IT IS GOOD' : key === 'safety' ? 'SAFETY' : key === 'won' || key === 'overtimeWin' ? 'WE WIN' : 'TOUCHDOWN', 'MAKE SOME NOISE', 4);
    }
    if (key === 'won' || key === 'overtimeWin') out.push(['sing', 1]);
  } else if (good < 0) {
    const bad = -good;
    // The few who made the trip have the place to themselves.
    if (bad >= 1.4) { c.awayUp = Math.max(c.awayUp, bad); out.push(['farcheer', clamp(bad / 3, 0.3, 1)]); }
    const theirFault = home || key === 'turnoverOnDowns';
    if (theirFault && bad >= 0.4 && c.morale < CROWD.BOO_BELOW) out.push(['boo', clamp(bad / 2, 0.4, 1)]);
    else if (bad >= 0.7) out.push(['groan', clamp(bad / 2.6, 0.35, 1)]);
  }
  return out;
}

const show = (c, line, sub, t) => { c.board = [line, sub]; c.boardT = t; };

/**
 * One tick. `s`: phase, down, possession, live, gain (how far past the line the ball is), lead (home
 * minus away), late (0..1 through the fourth quarter), hype, kick (0 or 1 while that side is lining
 * one up, else null), fresh (the home side just moved the sticks), roof.
 */
export function stepCrowd(c, s, dt) {
  c.t += dt;
  c.up = Math.max(0, c.up - dt);
  c.awayUp = Math.max(0, c.awayUp - dt);
  if (c.boardT > 0 && (c.boardT -= dt) <= 0) c.board = null;
  c.morale += (0.1 - c.morale) * dt * CROWD.MORALE_FADE;

  // --- how loud ---------------------------------------------------------------------------------
  const theirs = s.possession === 1;
  const waiting = s.phase === 'presnap' || s.phase === 'playcall';
  const spirit = 0.5 + 0.5 * c.morale;
  let want = CROWD.MURMUR;
  if (s.kick != null) want = s.kick === 1 ? CROWD.THIRD : CROWD.HUSH;
  else if (waiting && theirs) {
    const top = s.down >= 3 ? CROWD.THIRD : CROWD.THEIR_BALL;
    // It takes a lot to shut them up on third down, and not much on first.
    want = top * (s.down >= 3 ? 0.55 + 0.45 * spirit : 0.35 + 0.65 * spirit);
    if (s.phase === 'playcall') want *= 0.85;
  } else if (s.phase === 'presnap') want = CROWD.HUSH;
  else if (s.live) want = CROWD.MURMUR + (theirs ? 0.12 * spirit : clamp(s.gain / 30, 0, 1) * 0.6);
  want *= 0.75 + 0.5 * s.hype;
  // Getting beaten badly and late, they are looking for the car keys.
  if (s.lead <= -17) want *= 1 - 0.45 * s.late;
  if (s.roof) want *= CROWD.ROOF;
  want = clamp(want + Math.min(1, c.up) * 0.5, 0.05, 1);
  c.level += (want - c.level) * Math.min(1, dt * (want > c.level ? 2.2 : 1.1));

  // --- what they are chanting --------------------------------------------------------------------
  c.wait -= dt;
  if (c.wait > 0 || !waiting) return [];
  const say = (id, line, sub, wait) => { c.wait = wait; if (line) show(c, line, sub, 4.5); return [[id, 0.55 + 0.45 * spirit]]; };
  if (theirs && s.down >= 3 && c.morale > -0.75) return say('defense', s.down === 4 ? 'FOURTH DOWN' : 'THIRD DOWN', c.t % 2 < 1 ? 'DE-FENSE' : 'GET LOUD', 11);
  if (s.lead >= 9 && s.late > 0.7) return say('sing', 'GOOD NIGHT', 'DRIVE SAFELY', 22);
  if (theirs && c.morale > 0.25 && s.down === 1) return say('stomp', 'ON YOUR FEET', 'LET THEM HEAR IT', 26);
  if (!theirs && s.phase === 'playcall' && s.fresh && c.morale > -0.2) return say('letsgo', 'FIRST DOWN', 'LET\'S GO', 24);
  if (!theirs && s.phase === 'playcall' && c.morale > 0.2 && s.hype > 0.5) return say('organ', null, null, 30);
  return [];
}
