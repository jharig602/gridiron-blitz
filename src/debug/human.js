/**
 * A PERSON AT QUARTERBACK. Two computers playing each other say nothing about what it is like to hold the
 * controller: for months running round the end was worth 24 yards a try and a throw to an open man was caught 42%
 * of the time, and every average looked fine. Dev only:
 *
 *   await (await import('/src/debug/human.js')).human('pass', 15000)
 *
 * 'pass' reads the badges a fifth of a second late and throws at the best one. 'edge' holds turbo and sprints round
 * the end. Every play is first and 30 from the 30, on a called pass. `ms` is how long to spend: about 80 plays a second.
 */
import { BALL } from '../tuning.js';
import { pad } from '../core/input.js';
import { playsIn } from '../game/formations.js';
import { newDrive } from '../game/playstate.js';

const wobble = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const up = (e) => e.state !== 'down' && e.state !== 'getup';
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const DT = 1 / 120;

export async function human(how = 'pass', ms = 15000) {
  const { setMatchup } = await import('../main.js');
  const { GAME, DBG } = window;
  const s = GAME.state;
  const p = pad(0);
  GAME.loop.stop();
  GAME.announcer.stop();
  const n = { plays: 0, thrown: 0, caught: 0, picked: 0, yards: 0, ten: 0 };
  const until = performance.now() + ms;

  for (let i = 0; performance.now() < until; i++) {
    const team = (i * 7) % 32;
    setMatchup(team, (i * 11 + 5) % 32);
    GAME.startGame('solo', 0);
    s.opening = null;
    s.screen = 'game';
    for (let k = 0; k < 8; k++) one(team);
  }
  s.autopilot = false;
  const pct = (a, b) => +(100 * a / Math.max(1, b)).toFixed(1);
  return { how, plays: n.plays, caught: pct(n.caught, n.thrown), picked: pct(n.picked, n.thrown), yardsAPlay: +(n.yards / n.plays).toFixed(1), tenOrMore: pct(n.ten, n.plays) };

  function one(team) {
    const g = s.game;
    Object.assign(g, { score: [0, 0], quarter: 1, clock: 100, pendingBoundary: null, ot: null, isKickoff: false, pendingTurnover: false, possession: 0 });
    s.autopilot = false;
    newDrive(g, 0, 30);
    GAME.beginPlayCall();
    s.seats[0].call.star = pickOne(playsIn('pass', team).filter((q) => q.kind === 'pass'));
    GAME.confirmPlay();
    Object.assign(p, { moveX: 0, moveY: 0, mag: 0, turbo: false, a: false, b: false, c: false, aHeldT: 0, bHeldT: 0, cHeldT: 0 });
    let guard = 0;
    while (g.phase === 'presnap' && guard++ < 600) DBG.fast(DT);

    const los = g.losY;
    const think = 1.1 + wobble() * 0.5;
    const hold = Math.max(0.05, 0.17 + wobble() * 0.1);
    const side = Math.random() < 0.5 ? -1 : 1;
    const seen = [];
    let target = -1;
    let held = 0;
    let thrown = false;
    let result = '';
    let last = los;
    let carrier = null;

    while (g.phase === 'live' && guard++ < 3600) {
      const qb = s.offense.find((e) => e.role === 'QB');
      const t = g.phaseT;
      p.turbo = false;
      p.moveX = p.moveY = p.mag = 0;
      if (s.ball.carrier === qb && !thrown) {
        let near = null;
        let gap = 99;
        for (const d of s.defense) {
          const z = Math.hypot(d.x - qb.x, d.y - qb.y);
          if (up(d) && z < gap) { gap = z; near = d; }
        }
        if (how === 'edge') {
          const wide = t < 0.9;
          const x = wide ? side : side * 0.15;
          const y = wide ? 0.25 : 1;
          Object.assign(p, { mag: 1, turbo: t > 0.2, moveX: x / Math.hypot(x, y), moveY: y / Math.hypot(x, y) });
          if (qb.x < 3) p.moveX = 0.3;
          if (qb.x > 50) p.moveX = -0.3;
          if (!wide && gap < 3.2 && near.y > qb.y - 0.5 && Math.random() < 0.05) p.a = p.aPressed = true;
        } else {
          const room = s.eligibles.map((r) => Math.min(...s.defense.filter(up).map((d) => Math.hypot(d.x - r.x, d.y - r.y))));
          seen.push(room.map((q) => (q < BALL.OPEN_TIGHT ? 0 : q < BALL.OPEN_WIDE ? 1 : 2)));
          const was = seen[Math.max(0, seen.length - 26)];
          if (t < 0.6) Object.assign(p, { moveY: -1, mag: 1 });
          else if (gap < 5) Object.assign(p, { mag: 1, moveX: (qb.x - near.x) / gap, moveY: Math.min(0, (qb.y - near.y) / gap) });
          if (target < 0 && (t > think || gap < 2.6)) {
            const open = [0, 1, 2].filter((j) => was[j] && s.eligibles[j].y > los + 1);
            const best = Math.max(...open.map((j) => was[j]));
            if (open.length) target = pickOne(open.filter((j) => was[j] === best));
            else if (t > 2.6 || gap < 2.2) target = room.indexOf(Math.max(...room));
          }
          if (target >= 0) {
            const key = 'abc'[target];
            held += DT;
            p[`${key}HeldT`] = held;
            p[key] = held < hold;
            if (held >= hold) p[`${key}Released`] = true;
          }
        }
      }
      DBG.fast(DT);
      for (const key of 'abc') { p[`${key}Pressed`] = false; if (how === 'edge') p[key] = false; }
      if (!thrown && s.ball.thrownBy === qb && s.ball.state === 'flight') {
        thrown = true;
        s.autopilot = true; // what he does once he has caught it is not what is being measured
        for (const key of 'abc') Object.assign(p, { [key]: false, [`${key}Released`]: false, [`${key}HeldT`]: 0 });
      }
      if (thrown && !result) result = s.ballEvents.find((e) => ['catch', 'intercept', 'drop', 'incomplete'].includes(e.type))?.type || '';
      if (s.ball.state === 'carried' && s.ball.carrier) { carrier = s.ball.carrier; last = carrier.y; }
    }
    n.plays++;
    n.thrown += thrown;
    n.caught += result === 'catch';
    n.picked += result === 'intercept';
    if (thrown && result !== 'catch') return;
    const gained = carrier?.team === 0 ? Math.min(100, last) - los : 0;
    n.yards += gained;
    n.ten += gained >= 10;
  }
}
