/**
 * Plays whole CPU-vs-CPU games with no picture and reports what a game is made of. Dev only; run it
 * from a console and collect `window.M` when it says done, because sixty games outlast one call:
 *
 *   (await import('/src/debug/measure.js')).run(40)
 *
 * Averages are PER GAME, both teams together, unless they say otherwise.
 */
export function run(games = 40, opts = {}) {
  const G = window.GAME;
  const D = window.DBG;
  G.loop.stop();
  G.announcer.stop();
  D.autopilot(true);
  const rows = [];
  const M = window.M = { done: false, rows, out: null };
  const one = (i) => {
    opts.matchup?.((i * 7) % 32, (i * 11 + 5) % 32);
    G.startGame('solo', i % 2);
    G.state.opening = null;
    G.state.screen = 'game';
    const s = G.state;
    const mem = () => G.brain.mem;
    let sim = 0;
    const seen = { late: 0, inj: 0, subs: 0, monster: 0, long: 0, len: [], recov: 0 };
    let was = '';
    let from = 0;
    while (s.game.phase !== 'final' && sim < 4000) {
      if (s.game.phase === 'halftime') { s.halftime.i = s.halftime.script.length; s.halftime.next = 0; s.halftime.t = 9; }
      D.fast(1 / 30);
      sim += 1 / 30;
      if (s.game.phase === 'live' && was !== 'live') from = sim;
      if (was === 'live' && s.game.phase !== 'live') seen.len.push(sim - from);
      was = s.game.phase;
    }
    const m = mem();
    const P = [...m.players.values()];
    const sum = (k) => P.reduce((n, p) => n + (p[k] || 0), 0);
    rows.push({
      pts: s.game.score[0] + s.game.score[1], margin: Math.abs(s.game.score[0] - s.game.score[1]), plays: m.plays,
      int: m.giveaways.filter((x) => x.kind === 'int').length, fum: m.giveaways.filter((x) => x.kind === 'fumble').length,
      lost: m.giveaways.filter((x) => x.kind === 'fumble' && x.lost === true).length,
      sacks: m.teams[0].sacksMade + m.teams[1].sacksMade, big: m.teams[0].bigHits + m.teams[1].bigHits,
      late: s.lateHits || 0, inj: s.squad?.teams.reduce((n, t) => n + (t.injuries || 0), 0) || 0, att: sum('attempts'), cmp: sum('completions'), drops: sum('drops'),
      pass: m.teams[0].passYards + m.teams[1].passYards, rush: m.teams[0].rushYards + m.teams[1].rushYards, tds: m.scores.filter((x) => x.kind === 'td').length,
      ret: m.scores.filter((x) => x.how === 'return').length, stalls: seen.len.filter((x) => x > 11).length, len: seen.len.reduce((a, b) => a + b, 0) / Math.max(1, seen.len.length),
      halfGap: 0, sim,
    });
  };
  let i = 0;
  const step = () => {
    const until = performance.now() + 700;
    while (i < games && performance.now() < until) one(i++);
    M.at = i;
    if (i < games) { setTimeout(step, 0); return; }
    const out = {};
    for (const k of Object.keys(rows[0])) out[k] = +(rows.reduce((n, r) => n + r[k], 0) / rows.length).toFixed(2);
    out.cmpPct = +(out.cmp / out.att * 100).toFixed(1);
    out.close = +(rows.filter((r) => r.margin <= 8).length / rows.length * 100).toFixed(0);
    M.out = out;
    M.done = true;
  };
  setTimeout(step, 0);
  return 'running';
}
