/**
 * DBG.listen(level, crew, seconds) — a whole game played on fast forward, and every caption the
 * booth put up, with the situation it was said in. Reading one of these is how announcer bugs are
 * found: nothing else shows a line that is well written and wrong.
 */
export function installListen(DBG) {
  DBG.listen = async (level = 0, crew = null, seconds = 18) => {
    const G = window.GAME;
    const { setAdultLevel, adultSetting } = await import('../commentary/generator.js');
    const { seatCrew } = await import('../game/announcer.js');
    const { onAir } = await import('../data/crews.js');
    const had = adultSetting();
    G.loop.stop();
    setAdultLevel(level);
    G.audio.setMuted(true);
    G.startGame('solo', 0);
    G.state.screen = 'game';
    DBG.autopilot(true);
    if (crew) seatCrew(crew);
    const g = G.state.game;
    const out = [];
    let last = '';
    const until = performance.now() + seconds * 1000;
    while (performance.now() < until && g.phase !== 'final') {
      for (let k = 0; k < 20; k++) {
        DBG.fast(1 / 30);
        G.announcer.tick(1 / 30);
        const f = G.announcer.feed;
        if (!f.text || f.text === last) continue;
        last = f.text;
        out.push({ at: `Q${g.quarter} ${Math.round(g.clock)}`, phase: g.phase, down: g.down, score: g.score.join('-'), seat: f.who.id, flow: f.flow, text: f.text });
      }
    }
    setAdultLevel(had);
    return { crew: onAir.crew.id, finished: g.phase === 'final', lines: out };
  };

  /**
   * DBG.cutoffs(seconds, level) — who gets cut off, and by what. A game on fast forward with a pretend voice that takes
   * as long as a real one and keeps the game's own time, because that is what a real one is racing. `cuts` are lines
   * stopped before the last word, and `midWord` the ones stopped in the middle of a sentence. There should be none.
   */
  DBG.cutoffs = async (seconds = 18, level = 0) => {
    const G = window.GAME;
    const synth = window.speechSynthesis;
    const { setAdultLevel, adultSetting } = await import('../commentary/generator.js');
    const had = adultSetting();
    const was = [G.announcer.on(), performance.now.bind(performance)];
    const real = was[1];
    let now = real();
    let queue = [];
    let spoken = 0;
    let first = 0;
    const cuts = [];
    let dead = null;
    const long = (u) => (u.text.length * 66 / (u.rate || 1)) + 180;
    synth.speak = (u) => {
      queue.push({ u, left: long(u), all: long(u), begun: false });
      if (dead) { dead.by = G.announcer.feed.text; dead.prio = G.announcer.feed.priority; dead = null; }
    };
    synth.cancel = () => {
      if (queue.length) {
        const whole = queue.reduce((n, q) => n + q.all, first);
        dead = { at: `${G.state.game.phase} Q${G.state.game.quarter}`, said: G.state.lastFeed, midWord: queue[0].begun, heard: Math.round(100 * (1 - queue.reduce((n, q) => n + q.left, 0) / whole)), missed: Math.round(queue.reduce((n, q) => n + q.left, 0)) };
        cuts.push(dead);
      }
      queue = [];
      first = 0;
    };
    performance.now = () => now;
    G.loop.stop();
    G.audio.setMuted(true);
    G.announcer.set(true);
    setAdultLevel(level);
    G.startGame('solo', 0);
    G.state.screen = 'game';
    DBG.autopilot(true);
    const tick = (dt) => {
      now += dt * 1000;
      const q = queue[0];
      if (!q) return;
      if (!q.begun) { q.begun = true; q.u.onstart?.(); }
      q.left -= dt * 1000;
      if (q.left > 0) return;
      queue.shift();
      first = queue.length ? first + q.all : 0;
      if (!queue.length) spoken++;
      q.u.onend?.();
    };
    const until = real() + seconds * 1000;
    const g = G.state.game;
    let time = 0;
    try {
      while (real() < until && g.phase !== 'final') {
        DBG.fast(1 / 60);
        G.announcer.tick(1 / 60);
        tick(1 / 60);
        time += 1 / 60;
        if (queue.length) G.state.lastFeed = G.announcer.feed.text;
      }
    } finally {
      delete synth.speak;
      delete synth.cancel;
      delete performance.now;
      G.announcer.set(false);
      G.announcer.set(was[0]);
      setAdultLevel(had);
    }
    return { finished: g.phase === 'final', minutes: +(time / 60).toFixed(1), spoken, cuts };
  };

  /** DBG.repeats(games, level, crew) — several games straight, and every caption heard twice. */
  DBG.repeats = async (games = 3, level = 0, crew = null, seconds = 12) => {
    const heard = new Map();
    let calls = 0;
    let done = 0;
    for (let i = 0; i < games; i++) {
      const r = await DBG.listen(level, crew, seconds);
      done += r.finished ? 1 : 0;
      for (const l of r.lines) { calls++; heard.set(l.text, [...(heard.get(l.text) || []), `${i + 1}:${l.at}`]); }
    }
    const twice = [...heard].filter(([, at]) => at.length > 1).sort((a, b) => b[1].length - a[1].length);
    return { games, done, calls, different: heard.size, fresh: `${Math.round((heard.size / calls) * 100)}%`, worst: twice.slice(0, 30).map(([t, at]) => `${at.length}x ${t}`) };
  };
}
