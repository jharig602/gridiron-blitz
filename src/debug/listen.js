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
