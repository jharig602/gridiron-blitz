import { DAILY, GAUNTLET } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { LEGENDS_TEAM, isGhost } from '../data/ghosts.js';
import { borrowRules, getSettings } from '../game/settings.js';
import { setPerks, clearPerks } from '../game/perks.js';
import * as gauntlet from './gauntlet.js';
import * as daily from './daily.js';
import { report } from './trophies.js';

/**
 * THE ARCADE: the gauntlet, the daily drive and the trophies. This file is the seam between their rules and a real
 * game. main.js calls `begin` before kickoff, `whistle` at the final one and `watch` every frame of a daily, and
 * tells it when the game screen is left. `live` is the arcade game being played, or null for any other kind.
 *
 * One of these may never leak: a perk, a borrowed difficulty and a borrowed sky belong to the game they were
 * made for. `leave` is called by setScreen for everything that is not the game or the settings over it.
 */
export let live = null;

export function leave() {
  if (!live) return;
  live = null;
  borrowRules(null);
  clearPerks();
}

/** Set the rules for the next gauntlet game. Returns { home, away, side, mode }. */
export function beginGauntlet(run) {
  const f = gauntlet.fixture(run);
  const last = run.rung === GAUNTLET.RUNGS - 1;
  borrowRules(f.rules);
  setPerks(f.perks[0], f.perks[1]);
  live = { kind: 'gauntlet', side: f.side, last, title: last ? 'THE LAST GAME' : `THE GAUNTLET  -  GAME ${run.rung + 1} OF ${GAUNTLET.RUNGS}` };
  return { home: f.home, away: f.away, side: f.side, mode: run.friend ? 'coop' : 'solo' };
}

export function beginDaily(key = daily.dayKey()) {
  const c = daily.challengeFor(key);
  borrowRules({ difficulty: c.difficulty, quarterLength: 120, mutators: {}, sky: c.sky });
  live = { kind: 'daily', side: 0, key, c, title: c.name, over: null, counts: daily.today(key).stars == null };
  return { home: c.you, away: c.them, side: 0, mode: 'solo' };
}

/** Is today's drive settled? Asked between plays. Returns 'won' or 'lost' the one time it becomes true. */
export function watch(g) {
  if (live?.kind !== 'daily' || live.over) return null;
  if (!['score', 'pat', 'playcall', 'kickoff', 'final', 'overtime'].includes(g.phase)) return null;
  const v = daily.verdict(live.c, g);
  return v ? settleDaily(v === 'won') : null;
}

function settleDaily(won) {
  const t = daily.settle(live.key, won);
  live.over = { won, t: 0, stars: won ? t.stars : 0, left: DAILY.TRIES - t.tries, fresh: [] };
  if (won && live.counts) live.over.fresh = report({ won, stars: t.stars, days: daily.streak(live.key), us: 0, them: 0, team: {}, men: {} }).fresh;
  return won ? 'won' : 'lost';
}

/** Walking out of one. A try is a try and a game is a life. */
export function quit() {
  const was = live;
  if (was?.kind === 'gauntlet' && !was.filed) { const run = gauntlet.current(); if (run) gauntlet.finish(run, 0, 1); }
  if (was?.kind === 'daily' && !was.over) settleDaily(false);
}

/**
 * The final whistle of any game at all. `mem` is the booth's memory of it.
 * Returns { fresh: trophies just won, streak } or null for a game nobody can win: two people, or none.
 */
export function whistle({ mem, score, ot, side, foe, mode, watched, record, sky }) {
  const out = {};
  if (live?.kind === 'gauntlet' && !live.filed) {
    live.filed = true;
    const before = gauntlet.current();
    out.rung = before.rung + (score[side] > score[1 - side] ? 1 : 0);
    const run = gauntlet.finish(before, score[side], score[1 - side]);
    out.lives = run.lives;
    out.gauntletWon = run.over === 'won';
  }
  if (mode === 'versus' || watched) return null;
  return report({ ...describe(mem, score, side, foe), ot, record, sky, ...out });
}

const most = (list, f) => list.reduce((a, p) => Math.max(a, f(p) || 0), 0);
const sum = (list, f) => list.reduce((a, p) => a + (f(p) || 0), 0);

/** A finished game as the trophies want it. */
export function describe(mem, score, side, foe = 0) {
  const us = score[side];
  const them = score[1 - side];
  const men = [...mem.players.values()].filter((p) => p.team === side);
  const mine = mem.scores.filter((s) => s.team === side);
  // The score that put them in front to stay.
  let ahead = 0;
  let winner = null;
  for (const s of mem.scores) {
    const now = Math.sign(s.after[side] - s.after[1 - side]);
    if (now > 0 && ahead <= 0) winner = s;
    ahead = now;
  }
  const round = mem.season?.round || '';
  return {
    whole: true, won: us > them, us, them, cpu: true,
    trailed: mem.teams[1 - side].largestLead || 0,
    late: !!winner && winner.quarter === 4 && winner.clock <= 10,
    longest: most(mine.filter((s) => s.how === 'pass' || s.how === 'run'), (s) => s.yards),
    gave: mem.giveaways.filter((x) => x.team === side && x.lost !== false).length,
    team: {
      py: sum(men, (p) => p.passYards), ry: sum(men, (p) => p.rushYards), pt: sum(men, (p) => p.passTD), rt: sum(men, (p) => p.rushTD),
      ic: sum(men, (p) => p.ints), sk: sum(men, (p) => p.sacks), dt: mine.filter((s) => s.how === 'return').length,
    },
    men: { pt: most(men, (p) => p.passTD), td: most(men, (p) => p.rushTD + p.recTD) },
    difficulty: live?.kind === 'gauntlet' ? null : getSettings().difficulty,
    playoff: !!round, bowl: /bowl/i.test(round),
    ghost: isGhost(foe) && foe !== LEGENDS_TEAM, legends: foe === LEGENDS_TEAM,
  };
}

export const teamName = (i) => (i === LEGENDS_TEAM ? 'THE LEGENDS' : `${TEAMS[i].city} ${TEAMS[i].name}`.toUpperCase());
