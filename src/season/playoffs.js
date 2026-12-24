import { SEASON } from '../tuning.js';
import { CONFERENCES } from '../data/teams.js';
import { seeding } from './league.js';
import { simPlayoff } from './simgame.js';

/**
 * The postseason: eight seeds a conference, four rounds, the BLITZ BOWL at the end.
 *
 * Eight rather than the six-with-byes a real league uses. A bye is a week where the player's team
 * does nothing, which in a career mode reads as the game being broken, and the bracket maths for
 * an odd count is a pile of special cases for no gain. Eight per conference is 1v8, 2v7, 3v6, 4v5,
 * reseeded each round, all the way down — no special cases at all. The five division winners take the
 * top five seeds, and the best three of the rest get in behind them.
 */

export const ROUNDS = ['WILD CARD', 'DIVISIONAL', 'CONFERENCE FINAL', 'BLITZ BOWL'];

/** Seed the bracket off the final standings. */
export function createPlayoffs(league) {
  const seeds = CONFERENCES.map((_, conf) =>
    seeding(league, conf).slice(0, SEASON.PLAYOFF_SEEDS).map((r) => r.idx));

  return {
    round: 0,
    seeds,
    /** Who is still alive, per conference, in seed order. Collapses to one each by the final. */
    alive: seeds.map((s) => s.slice()),
    games: [],
    champion: null,
    runnerUp: null,
  };
}

/**
 * Build this round's pairings.
 *
 * Rounds 0-2 run both conferences separately and RESEED — the best remaining team always draws
 * the worst remaining one, which is what makes a high seed worth chasing all year. Round 3 is the
 * two survivors, and is the only game in the postseason that crosses conferences.
 */
export function roundGames(po) {
  if (po.round >= 3) {
    return [{ home: po.alive[0][0], away: po.alive[1][0], conf: -1, round: 3, hs: 0, as: 0, played: false }];
  }
  const out = [];
  for (let conf = 0; conf < po.alive.length; conf++) {
    const live = po.alive[conf];
    for (let i = 0; i < live.length / 2; i++) {
      // Higher seed hosts. `live` is kept in seed order, so index IS seed order.
      out.push({ home: live[i], away: live[live.length - 1 - i], conf, round: po.round, hs: 0, as: 0, played: false });
    }
  }
  return out;
}

/** The winner of a finished playoff game. Ties are impossible — see `simPlayoff`. */
export const winnerOf = (g) => (g.hs > g.as ? g.home : g.away);

/**
 * Advance the bracket past a completed round.
 *
 * `alive` is rebuilt in SEED order rather than bracket order, which is what makes the reseeding
 * above work: the array position of a survivor has to mean "current seed", not "where he was
 * drawn last time".
 */
export function advanceRound(po, games) {
  // Kept so the bracket can show how everybody got here.
  po.past = [...(po.past || []), games];
  if (po.round >= 3) {
    const g = games[0];
    po.champion = winnerOf(g);
    po.runnerUp = po.champion === g.home ? g.away : g.home;
    po.round = 4;
    return;
  }

  for (let conf = 0; conf < po.alive.length; conf++) {
    const won = games.filter((g) => g.conf === conf).map(winnerOf);
    po.alive[conf] = po.seeds[conf].filter((idx) => won.includes(idx));
  }
  po.round++;
}

/** Play out one round for every game the user is not in. Returns the games that were simulated. */
export function simRound(league, games, rnd) {
  const played = [];
  for (const g of games) {
    if (g.played) continue;
    if (g.home === league.userTeam || g.away === league.userTeam) continue;
    const r = g.fh != null ? { hs: g.fh, as: g.fa } : simPlayoff(league.rosters[g.home], league.rosters[g.away], rnd);
    g.hs = r.hs;
    g.as = r.as;
    g.played = true;
    played.push(g);
  }
  return played;
}

export const roundName = (r) => ROUNDS[r] || 'OFFSEASON';
