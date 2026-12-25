import { GAUNTLET, PERK } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { GHOSTS, LEGENDS_TEAM, ghostClubs, isGhost } from '../data/ghosts.js';
import { generateRoster } from '../data/roster.js';
import { PERKS, maxOf } from '../game/perks.js';
import { stream } from '../core/rng.js';
import { read, write } from './store.js';

/**
 * THE GAUNTLET. Eight games, each harder than the last, and three lives. Win and you pick one of three perks for
 * the rest of the run; lose and it costs a life and you play them again. A club that no longer exists turns up
 * twice, and the last game is against the best men who ever played. Beat them and the next HEAT opens, where
 * everybody has more of an edge.
 *
 * This is only the rules. A game is played by main.js, which asks `fixture` what to set up and tells `finish`
 * the score. Everything is in one record, so closing the window costs nothing.
 */
const RECORD = { runs: 0, wins: 0, best: 0, heat: 0, beaten: [] };
export const record = () => read('gauntlet.record', RECORD);
export function current() { const r = read('gauntlet.run', {}); return r.foes ? r : null; }
const keep = (run) => { write('gauntlet.run', run); return run; };
export const abandon = () => write('gauntlet.run', {});
/** The hardest heat that is open. */
export const heatsOpen = () => Math.min(GAUNTLET.HEATS, record().heat) + 1;

let overalls = null;
/** Weakest first. The league's own strength, whatever a career has done to its copy. */
const ranked = () => (overalls ||= TEAMS.map((_, i) => [i, generateRoster(i).overall]).sort((a, b) => a[1] - b[1]).map((x) => x[0]));

function edgeFor(rnd, levels) {
  const out = {};
  for (let i = 0; i < levels; i++) {
    const open = PERKS.filter((p) => (out[p.id] || 0) < maxOf(p.id));
    const p = open[Math.floor(rnd.next() * open.length)];
    out[p.id] = (out[p.id] || 0) + 1;
  }
  return out;
}

export function start(team, heat = 0, seed = Math.floor(Math.random() * 1e9), friend = false) {
  const rnd = stream(`gauntlet-${seed}`);
  const pool = ranked().filter((i) => i !== team);
  const old = ghostClubs.filter((i) => i !== team).sort(() => rnd.next() - 0.5);
  const foes = [];
  for (let r = 0; r < GAUNTLET.RUNGS; r++) {
    // A slice of the league further up the table each time.
    const from = Math.floor((r / GAUNTLET.RUNGS) * pool.length);
    const slice = pool.slice(from, from + 6).filter((i) => !foes.some((f) => f.t === i));
    let t = slice[Math.floor(rnd.next() * slice.length)];
    if (GAUNTLET.GHOSTS.includes(r)) t = old.pop();
    if (r === GAUNTLET.RUNGS - 1) t = team === LEGENDS_TEAM ? old.pop() : LEGENDS_TEAM;
    foes.push({ t, edge: edgeFor(rnd, GAUNTLET.EDGES[r] + heat * GAUNTLET.HEAT_EDGE) });
  }
  write('gauntlet.record', { ...record(), runs: record().runs + 1 });
  return keep({ team, heat, seed, friend, rung: 0, lives: GAUNTLET.LIVES, perks: {}, foes, results: [], choice: null, over: null });
}

/** What the next game is: { home, away, side, rules, perks: [home, away] }. */
export function fixture(run) {
  const foe = run.foes[run.rung];
  const side = run.rung % 2;               // home, then away
  const mine = run.perks;
  return {
    home: side ? foe.t : run.team,
    away: side ? run.team : foe.t,
    side,
    rules: { difficulty: GAUNTLET.LEVELS[Math.min(GAUNTLET.RUNGS - 1, run.rung + Math.floor(run.heat / 2))], quarterLength: GAUNTLET.QUARTER, mutators: {} },
    perks: side ? [foe.edge, mine] : [mine, foe.edge],
  };
}

/** Three to pick from. A spare life is one of them now and then, when you have lost one. */
function offer(run) {
  const rnd = stream(`offer-${run.seed}-${run.rung}-${run.lives}`);
  const open = PERKS.filter((p) => (run.perks[p.id] || 0) < maxOf(p.id)).map((p) => p.id).sort(() => rnd.next() - 0.5);
  const three = open.slice(0, GAUNTLET.CHOICES);
  if (run.lives < GAUNTLET.LIVES && rnd.next() < 0.5) three[three.length - 1] = 'life';
  return three;
}

/** A game is over. Returns the run as it is now. */
export function finish(run, us, them) {
  const foe = run.foes[run.rung].t;
  run.results.push({ t: foe, us, them, rung: run.rung });
  if (us > them) {
    run.rung++;
    const rec = record();
    if (isGhost(foe) && !rec.beaten.includes(foe)) rec.beaten = [...rec.beaten, foe];
    rec.best = Math.max(rec.best, run.rung);
    if (run.rung >= GAUNTLET.RUNGS) {
      run.over = 'won';
      rec.wins++;
      rec.heat = Math.max(rec.heat, Math.min(GAUNTLET.HEATS, run.heat + 1));
    } else run.choice = offer(run);
    write('gauntlet.record', rec);
  } else {
    run.lives--;
    if (run.lives <= 0) run.over = 'lost';
  }
  return keep(run);
}

export function take(run, id) {
  if (!run.choice?.includes(id)) return run;
  if (id === 'life') run.lives = Math.min(GAUNTLET.LIVES, run.lives + 1);
  else run.perks[id] = Math.min(maxOf(id) ?? PERK.MAX, (run.perks[id] || 0) + 1);
  run.choice = null;
  return keep(run);
}

export const setFriend = (run, on) => { run.friend = on; return keep(run); };
/** The teams from outside the league this player may pick, most recently folded last. */
export const unlockedGhosts = () => GHOSTS.filter((i) => record().beaten.includes(i));
