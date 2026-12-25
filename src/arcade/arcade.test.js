import { DAILY, GAUNTLET, SIM, TURBO, FIELD } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { GHOSTS, LEGENDS_TEAM, ghostClubs, isGhost } from '../data/ghosts.js';
import { rosterFor } from '../data/roster.js';
import { stream } from '../core/rng.js';
import { NULL_PAD } from '../core/input.js';
import { makePlayer } from '../game/entities.js';
import { updatePlayer } from '../game/physics.js';
import { resolveContacts } from '../game/hits.js';
import { makeBall, updateBall, fumbleChance } from '../game/ball.js';
import { createGame, newDrive, spotBall } from '../game/playstate.js';
import { cpuSpeedScale, quarterSeconds, getSettings, borrowRules, borrowing, mutatorOn, MUTATORS } from '../game/settings.js';
import * as P from '../game/perks.js';
import * as store from './store.js';
import * as G from './gauntlet.js';
import * as D from './daily.js';
import * as T from './trophies.js';
import * as A from './index.js';

/**
 * `DBG.arcadeTest()` — the gauntlet, the daily drive, the trophies, and every perk measurably doing what its card says.
 * Everything is kept in memory while it runs: the player's own run and streak are not touched.
 */
export function runArcadeTest() {
  const results = [];
  const ok = (name, cond, detail = '') => results.push({ name, pass: !!cond, detail: String(detail) });
  store.pretend();
  try {
    perks(ok);
    ghosts(ok);
    gauntlet(ok);
    daily(ok);
    trophies(ok);
    seams(ok);
  } finally {
    store.real();
    A.leave();
    P.clearPerks();
    borrowRules(null);
  }
  const fails = results.filter((r) => !r.pass);
  if (fails.length) console.error('DBG.arcadeTest FAILED', fails);
  return { pass: !fails.length, passed: results.length - fails.length, total: results.length, fails, results };
}

const man = (team, o = {}) => makePlayer({ x: 20, y: 20, num: 1, team, eligible: true, ...o });

/** The turbo left after a second and a half of it. */
function drained(team) {
  const e = man(team);
  for (let i = 0; i < 1.5 / SIM.DT; i++) updatePlayer(e, { ...NULL_PAD, moveY: 1, mag: 1, turbo: true }, SIM.DT);
  return TURBO.MAX - e.turbo;
}
/** The force of one flying tackle, home into away. */
function smack() {
  const a = man(0, { x: 20, y: 18 });
  const b = man(1, { x: 20, y: 18.7 });
  Object.assign(a, { vy: 13, speed: 13, state: 'dive', diveT: 0.1 });
  const ev = [];
  resolveContacts([a, b], ev, { carrier: b, rand: () => 0.99 });
  return ev.find((x) => x.force)?.force || 0;
}
/** Out of 1500 deep balls that arrive in a home man's hands, how many he keeps. `foe`: he is the defender. */
function kept(foe) {
  const rnd = stream('perk-catch');
  let n = 0;
  for (let i = 0; i < 1500; i++) {
    const e = man(0, { x: 20, y: 30 });
    const ball = makeBall();
    Object.assign(ball, { state: 'flight', team: foe ? 1 : 0, x: 20, y: 29.9, z: 1.5, vx: 0, vy: 4, vz: 0, originX: 20, originY: 5, flightT: 3.2, thrownBy: null, intendedFor: foe ? null : e });
    const ev = [];
    updateBall(ball, SIM.DT, [e], () => rnd.next(), ev);
    if (ev.some((x) => x.type === (foe ? 'intercept' : 'catch'))) n++;
  }
  return n / 1500;
}

function perks(ok) {
  P.clearPerks();
  ok('nobody holding anything is exactly the ordinary game', [0, 1].every((t) => P.perkSpeed(t) === 1 && P.perkHit(t) === 1 && P.perkCatch(t) === 0 && P.perkPick(t) === 1
    && P.perkFumble(t) === 1 && P.perkDrain(t) === 1 && P.perkBlock(t) === 1 && P.perkStreak(t, 3) === 3 && P.toGain(t) === FIELD.FIRST_DOWN));
  const measured = new Set();
  const one = (id, plain, perked, better, side = 0) => {
    P.clearPerks();
    const was = plain();
    const n = P.maxOf(id);
    P.setPerks(side ? {} : { [id]: n }, side ? { [id]: n } : {});
    const now = (perked || plain)();
    P.clearPerks();
    measured.add(id);
    ok(`${P.perkOf(id).name} can be felt`, better(was, now), `${(+was).toFixed(3)} -> ${(+now).toFixed(3)}`);
  };
  one('wheels', () => P.perkSpeed(0), null, (a, b) => b > a * 1.08 && b < 1.15);
  one('hammer', smack, null, (a, b) => a > 0 && b > a * 1.4);
  one('glue', () => kept(false), null, (a, b) => b > a + 0.1);
  one('hawks', () => kept(true), null, (a, b) => a > 0 && b > a * 1.5);
  one('vice', () => fumbleChance(man(0), 26), null, (a, b) => a > 0 && b < a * 0.2 && b > 0);
  one('pockets', () => fumbleChance(man(0), 18), null, (a, b) => a > 0 && b > a * 1.8, 1);
  one('tank', () => drained(0), null, (a, b) => a > 0 && b < a * 0.55 && b > 0);
  one('chains', () => { const g = createGame(0); newDrive(g, 0, 20); const first = g.firstDownY - 20; spotBall(g, 60, 26); return first + (g.firstDownY - 60); }, null, (a, b) => a === 60 && b === 24);
  one('temper', () => P.perkStreak(0, 3), null, (a, b) => a === 3 && b === 2);
  one('wall', () => P.perkBlock(0), null, (a, b) => b > a * 1.25);
  ok('every perk is measured here', P.PERKS.every((p) => measured.has(p.id)), P.PERKS.filter((p) => !measured.has(p.id)).map((p) => p.id));
  P.setPerks({ wheels: 3, tank: 3 }, {});
  ok('and is only for the side that has it', P.perkSpeed(1) === 1 && P.perkDrain(1) === 1);
  P.clearPerks();
}

function ghosts(ok) {
  ok('the old clubs are not in the league', TEAMS.length === 40 && !TEAMS.some((t) => t.folded || t.abbr === 'LGD') && [...TEAMS.keys()].every((i) => i >= 0));
  ok('but each one is a whole team', GHOSTS.every((i) => { const t = TEAMS[i]; const r = rosterFor(i); return t.city && t.color && t.dark && t.accent && t.endzone && t.bias && r.offense.length === rosterFor(0).offense.length && r.players.length === rosterFor(0).players.length; }));
  ok('every folded club has a man in the Hall', ghostClubs.every((i) => rosterFor(i).players.some((p) => p.legend)));
  const best = Math.max(...[...TEAMS.keys()].map((i) => rosterFor(i).overall));
  ok('the Legends are better than anybody', rosterFor(LEGENDS_TEAM).overall > best + 3, `${rosterFor(LEGENDS_TEAM).overall} v ${best}`);
  ok('and are the great men by name', rosterFor(LEGENDS_TEAM).players.filter((p) => p.legend && p.string === 1).length >= 12, rosterFor(LEGENDS_TEAM).players.filter((p) => p.legend).length);
  ok('nobody shares a surname', GHOSTS.every((i) => new Set(rosterFor(i).players.map((p) => p.name.last)).size === rosterFor(i).players.length), GHOSTS.map((i) => rosterFor(i).players.length - new Set(rosterFor(i).players.map((p) => p.name.last)).size));
}

function gauntlet(ok) {
  const run = G.start(21, 0, 99);
  const foes = run.foes.map((f) => f.t);
  ok('eight different games, none of them yourself', foes.length === GAUNTLET.RUNGS && new Set(foes).size === foes.length && !foes.includes(21), foes);
  ok('two old clubs on the way and the Legends last', GAUNTLET.GHOSTS.every((r) => isGhost(foes[r])) && foes.filter(isGhost).length === GAUNTLET.GHOSTS.length + 1 && foes[foes.length - 1] === LEGENDS_TEAM);
  const league = foes.filter((i) => !isGhost(i)).map((i) => rosterFor(i).overall);
  ok('it gets harder', league[league.length - 1] > league[0] + 3, league);
  ok('the same seed is the same run', JSON.stringify(G.start(21, 0, 99).foes) === JSON.stringify(run.foes));
  ok('a run is still there when you come back', G.current()?.team === 21);
  let r = G.current();
  ok('home first, then away', G.fixture(r).home === 21 && G.fixture(r).side === 0 && G.fixture({ ...r, rung: 1 }).away === 21 && G.fixture({ ...r, rung: 1 }).side === 1);
  r = G.finish(r, 7, 21);
  ok('a loss costs a life and you play them again', r.lives === GAUNTLET.LIVES - 1 && r.rung === 0 && !r.choice && !r.over);
  r = G.finish(r, 21, 7);
  ok('a win is a choice of three', r.rung === 1 && r.choice.length === GAUNTLET.CHOICES && new Set(r.choice).size === 3);
  ok('which is the same three after closing the window', JSON.stringify(G.current().choice) === JSON.stringify(r.choice));
  r = G.take(r, 'nonsense');
  ok('only what was offered', !!r.choice);
  const id = r.choice.find((x) => x !== 'life');
  r = G.take(r, id);
  ok('and it is yours', r.perks[id] === 1 && !r.choice && G.fixture(r).perks[1][id] === 1, id);
  let lives = 0;
  for (let i = 0; i < 40; i++) { const q = G.finish(Object.assign(G.start(21, 0, i), { lives: 1 }), 9, 0); if (q.choice.includes('life')) { lives++; if (lives === 1) { G.take(q, 'life'); ok('a spare life is a life', q.lives === 2, q.lives); } } }
  ok('a spare life turns up sometimes', lives > 5 && lives < 35, lives);
  ok('and never with three', Array.from({ length: 30 }, (_, i) => G.finish(G.start(21, 0, i), 9, 0)).every((q) => !q.choice.includes('life')));
  r = G.start(3, 0, 5);
  while (!r.over) { r = G.finish(r, 30, 10); if (r.choice) r = G.take(r, r.choice.find((x) => x !== 'life')); }
  ok('beat all eight and it is won', r.over === 'won' && r.results.length === GAUNTLET.RUNGS && G.record().wins === 1 && G.record().best === GAUNTLET.RUNGS);
  ok('which opens the next heat', G.heatsOpen() === 2);
  ok('and the old clubs you beat are yours', G.unlockedGhosts().length === GAUNTLET.GHOSTS.length + 1, G.unlockedGhosts());
  const edge = (q) => q.foes.reduce((a, f) => a + Object.values(f.edge).reduce((x, y) => x + y, 0), 0);
  ok('a heat gives everybody more', edge(G.start(3, 2, 5)) === edge(G.start(3, 0, 5)) + 2 * GAUNTLET.RUNGS);
  r = G.start(3, 0, 6);
  for (let i = 0; i < GAUNTLET.LIVES; i++) r = G.finish(r, 0, 3);
  ok('three losses and it is over', r.over === 'lost' && r.lives === 0);
  ok('the Legends can run it too', G.start(LEGENDS_TEAM, 0, 1).foes.every((f) => f.t !== LEGENDS_TEAM));
  G.abandon();
  ok('and it can be given up', G.current() === null);
}

function daily(ok) {
  const day = (i) => D.dayKey(new Date(2027, 0, 1 + i, 12));
  ok('the same day is the same drive', JSON.stringify(D.challengeFor('2027-03-04')) === JSON.stringify(D.challengeFor('2027-03-04')));
  const year = Array.from({ length: 366 }, (_, i) => D.challengeFor(day(i)));
  ok('every kind comes round', new Set(year.map((c) => c.id)).size === 6);
  ok('and the days differ', new Set(year.map((c) => `${c.id}${c.you}${c.them}${c.clock}`)).size > 340);
  ok('never against yourself', year.every((c) => c.you !== c.them && TEAMS[c.you] && TEAMS[c.them]));
  ok('one score always settles it', year.every((c) => (c.ball ? c.score[1] - c.score[0] === c.by : c.score[0] - c.score[1] === c.by) && c.by >= 1 && c.by <= 5));
  ok('a fourth down can be made', year.every((c) => !c.toGo || c.at + c.toGo <= 100));
  const c = year.find((x) => x.ball && x.by >= 4);
  const at = (score, possession, phase = 'playcall') => D.verdict(c, { score, possession, phase });
  const [us, them] = c.score;
  ok('your ball: still going', at([us, them], 0) === null);
  ok('a touchdown wins it on the spot', at([us + 6, them], 0, 'score') === 'won');
  ok('losing the ball loses it', at([us, them], 1) === 'lost');
  ok('and so does the clock', at([us, them], 0, 'final') === 'lost');
  ok('a field goal is not enough', at([us + 3, them], 1, 'kickoff') === 'lost');
  const h = year.find((x) => !x.ball);
  const on = (score, possession, phase = 'playcall') => D.verdict(h, { score, possession, phase });
  ok('their ball: still going', on(h.score, 1) === null);
  ok('getting it back wins it', on(h.score, 0) === 'won' && on(h.score, 1, 'final') === 'won');
  ok('letting them in loses it', on([h.score[0], h.score[1] + 6], 1, 'score') === 'lost');
  ok('a field goal does them no good', on([h.score[0], h.score[1] + 3], 0, 'kickoff') === 'won');

  ok('first try is three stars', D.settle(day(0), true).stars === 3 && D.streak(day(0)) === 1);
  D.settle(day(1), false);
  ok('second is two, and the streak goes on', D.settle(day(1), true).stars === 2 && D.streak(day(1)) === 2);
  ok('playing it again changes nothing', D.settle(day(1), false).stars === 2 && D.settle(day(1), true).tries === 2 && D.streak(day(1)) === 2);
  ok('it is still alive the next morning', D.streak(day(2)) === 2);
  for (let i = 0; i < DAILY.TRIES; i++) D.settle(day(2), false);
  ok('three misses is a zero', D.today(day(2)).stars === 0);
  ok('and the streak is gone the day after', D.streak(day(3)) === 0 && D.log().best === 2);
  ok('it starts again from one', D.settle(day(5), true) && D.streak(day(5)) === 1);
  ok('the calendar has the lot', D.calendar(6, day(5)).map((x) => x.stars).join() === '3,2,0,,,3', D.calendar(6, day(5)).map((x) => x.stars).join());
  D.settle('2026-12-31', true);
  ok('new year is only another day', D.settle('2027-01-01', true) && D.today('2027-01-01').stars != null);
  const line = D.brag(day(1), 'https://example.test/');
  ok('the brag gives nothing away', /★★☆/.test(line) && line.includes(day(1)) && !line.includes(TEAMS[D.challengeFor(day(1)).you].name), line);
}

const GAME = { whole: true, won: true, us: 21, them: 14, cpu: true, trailed: 0, late: false, longest: 20, gave: 1, team: { py: 100, ry: 50, pt: 2, rt: 1, ic: 0, sk: 0, dt: 0 }, men: { pt: 2, td: 1 }, difficulty: 'normal' };
function trophies(ok) {
  store.write('profile', {});
  const ids = T.TROPHIES.map((t) => t.id);
  ok('thirty-two different trophies', ids.length === 32 && new Set(ids).size === 32 && new Set(T.TROPHIES.map((t) => t.name)).size === 32);
  const first = T.report({ ...GAME });
  ok('a first win is one trophy', first.fresh.map((t) => t.id).join() === 'first', first.fresh.map((t) => t.id));
  ok('and is not won twice', !T.report({ ...GAME }).fresh.length);
  ok('three on the trot is another', T.report({ ...GAME }).fresh.some((t) => t.id === 'streak3') && T.profile().streak === 3);
  T.report({ ...GAME, won: false, us: 0 });
  ok('a loss ends a streak and keeps the best', T.profile().streak === 0 && T.profile().best === 3 && T.profile().games === 4);
  // Every one of them can be won, and not by an ordinary game.
  const ways = {
    shutout: { them: 0 }, rout: { us: 50, them: 10 }, fifty5: { us: 52 }, comeback: { trailed: 14 }, walkoff: { late: true }, overtime: { ot: true }, air: { team: { ...GAME.team, py: 410 } }, fivetd: { men: { pt: 5, td: 0 } },
    ground: { team: { ...GAME.team, ry: 200 } }, hat: { men: { pt: 0, td: 3 } }, long: { longest: 80 }, picks: { team: { ...GAME.team, ic: 4 } }, taken: { team: { ...GAME.team, dt: 1 } }, sacks: { team: { ...GAME.team, sk: 3 } },
    clean: { gave: 0 }, storm: { sky: 'snow' }, hard: { difficulty: 'blitz' }, bowl: { bowl: true, playoff: true }, playoff: { playoff: true }, history: { record: true }, half: { rung: 4 }, ghost: { ghost: true }, legends: { legends: true },
    unhurt: { gauntletWon: true, lives: 3 }, daily: { stars: 3 }, daily3: { days: 3 }, daily7: { days: 7 },
  };
  const wrong = [];
  for (const [id, how] of Object.entries(ways)) {
    store.write('profile', { got: { first: 1 } });
    if (!T.report({ ...GAME, ...how }).fresh.some((t) => t.id === id)) wrong.push(id);
  }
  ok('each can be won the way it says', !wrong.length, wrong);
  store.write('profile', {});
  for (let i = 0; i < 50; i++) T.report({ ...GAME });
  ok('and the long ones by keeping at it', ['ten', 'fifty', 'streak3', 'streak7'].every(T.has));
  ok('all of them are covered', ids.every((id) => ways[id] || ['first', 'ten', 'fifty', 'streak3', 'streak7'].includes(id)), ids.filter((id) => !ways[id]));
  store.write('profile', {});
  T.report({ won: true, stars: 3, days: 1, us: 0, them: 0, team: {}, men: {} });
  ok('a daily drive is not a game', T.profile().games === 0 && T.has('daily') && T.profile().streak === 0);
}

function seams(ok) {
  const before = JSON.stringify(getSettings());
  const [was, long] = [cpuSpeedScale(), quarterSeconds()];
  G.start(3, 0, 5);
  Object.assign(G.current(), {});
  const f = A.beginGauntlet({ ...G.current(), rung: 7, perks: { wheels: 2 } });
  ok('the gauntlet brings its own rules', borrowing() && cpuSpeedScale() > 1.05 && quarterSeconds() === GAUNTLET.QUARTER && P.level(f.side, 'wheels') === 2 && !MUTATORS.some((m) => mutatorOn(m.id)));
  ok('without touching the settings', JSON.stringify(getSettings()) === before);
  A.leave();
  ok('and takes them away again', !borrowing() && !A.live && cpuSpeedScale() === was && quarterSeconds() === long && P.level(f.side, 'wheels') === 0);
  G.start(3, 0, 5);
  A.beginGauntlet(G.current());
  A.quit();
  ok('walking out costs a life', G.current().lives === GAUNTLET.LIVES - 1);
  A.leave();
  A.beginDaily('2027-05-05');
  A.quit();
  ok('or a try', D.today('2027-05-05').tries === 1);
  A.leave();
  const mem = { players: new Map(), scores: [
    { team: 1, kind: 'td', how: 'run', yards: 30, quarter: 1, clock: 40, after: [0, 7] },
    { team: 0, kind: 'td', how: 'pass', yards: 85, quarter: 2, clock: 9, after: [7, 7] },
    { team: 0, kind: 'fg', how: 'fg', yards: 0, quarter: 4, clock: 3, after: [10, 7] }],
  teams: [{ largestLead: 3 }, { largestLead: 7 }], giveaways: [{ team: 0 }, { team: 0, lost: false }, { team: 1 }] };
  const d = A.describe(mem, [10, 7], 0, -10);
  ok('a game is described from what happened in it', d.won && d.late && d.longest === 85 && d.trailed === 7 && d.gave === 1 && d.ghost && !d.legends, JSON.stringify(d));
  ok('and from the other side too', !A.describe(mem, [10, 7], 1, 0).won && !A.describe(mem, [10, 7], 1, 0).late);
  G.abandon();
}
