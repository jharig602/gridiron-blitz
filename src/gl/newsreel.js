import { FIELD } from '../tuning.js';
import { TEAMS, kitFor } from '../data/teams.js';
import { rosterFor } from '../data/roster.js';
import { clamp } from '../core/mathx.js';
import { makePlayer } from '../game/entities.js';
import { massOf } from '../data/bodies.js';
import { createTape } from './replay.js';

/**
 * THE NEWSREEL. Highlights from games nobody was at.
 *
 * The other games in a career are only scores and who made them (season/around.js), so there is no
 * tape of them. This stages one: the right two teams with their real men in their real kits, the right man
 * scoring from the right distance, acted out and filmed by the same tape that records your own plays.
 * What comes back is an ordinary clip that also says whose stadium it is in.
 */

const DT = 1 / 60;
const CX = FIELD.WIDTH / 2;
const SNAP = 0.7;
const LINE = ['C', 'G', 'T', 'OL', 'TE'];

/** Turn towards a spot and run at it, with a body's worth of inertia. */
function run(e, tx, ty, top, dt, grip = 17) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  const want = d < 0.25 ? 0 : Math.min(top, d * 3.2);
  const ax = (d ? (dx / d) * want : 0) - e.vx;
  const ay = (d ? (dy / d) * want : 0) - e.vy;
  const a = Math.hypot(ax, ay);
  const k = a > grip * dt ? (grip * dt) / a : 1;
  e.vx += ax * k;
  e.vy += ay * k;
}

/**
 * @param {object} game  { home, away } team indices
 * @param {object} play  { side, name, yards, passer } from season/around.js
 * @param {Function} rnd 0..1
 */
export function makeReel(game, play, id, rnd = Math.random) {
  const idx = [game.home, game.away];
  const r = (a, b) => a + rnd() * (b - a);
  const sides = [rosterFor(idx[play.side]), rosterFor(idx[1 - play.side])];
  const named = (p, n) => p && `${p.name.first} ${p.name.last}` === n;
  const dress = (p, team, role) => {
    const kit = kitFor(team, TEAMS[idx[0]], TEAMS[idx[1]]);
    const e = makePlayer({ team, role: role || p.role, num: p.num, mass: massOf(p), palette: { color: kit.jersey, colorDark: kit.dark, colorAccent: kit.number } });
    return Object.assign(e, { kit, roster: p, name: p.name, ratings: p.ratings, traits: p.traits, overall: p.overall, height: p.height, weight: p.weight, isSet: true });
  };

  // The man himself has to be out there, starter or not.
  const men = sides[0].offense.slice();
  const star = sides[0].players.find((p) => named(p, play.name));
  if (!star) return null;
  if (!men.includes(star)) men[Math.max(0, men.findIndex((p) => p.role === star.role))] = star;
  const off = men.map((p) => dress(p, play.side));
  const def = sides[1].defense.map((p) => dress(p, 1 - play.side));
  const qb = off.find((e) => e.role === 'QB');
  const hero = off.find((e) => e.roster === star);
  if (!qb || !hero) return null;
  const keeps = hero === qb;
  const pass = !keeps && hero.role !== 'RB';

  // --- where they line up ---------------------------------------------------------------------------
  const los = 100 - play.yards;
  const bx = CX + r(-5, 5);
  const put = (e, x, y, facing) => { e.x = clamp(x, 2, FIELD.WIDTH - 2); e.y = y; e.facing = e.viewHeading = facing; };
  const line = off.filter((e) => LINE.includes(e.role));
  line.forEach((e, i) => { put(e, bx + (i - (line.length - 1) / 2) * 1.8, los - 0.9, 0); e.crouch = 1; });
  put(qb, bx, los - 4.6, 0);
  const wide = off.filter((e) => !line.includes(e) && e !== qb && e.role !== 'RB');
  wide.forEach((e, i) => put(e, i % 2 ? r(42, 47) : r(6, 11), los - 0.6, 0));
  off.filter((e) => e.role === 'RB').forEach((e, i) => put(e, bx + (i ? -2.4 : 2.4), los - 5.6, 0));
  const front = def.filter((e) => e.role === 'DL');
  front.forEach((e, i) => { put(e, bx + (i - (front.length - 1) / 2) * 1.9, los + 0.9, Math.PI); e.crouch = 1; });
  const mids = def.filter((e) => e.role === 'LB');
  mids.forEach((e, i) => put(e, bx + (i - (mids.length - 1) / 2) * 5, los + 4.8, Math.PI));
  const backs = def.filter((e) => !front.includes(e) && !mids.includes(e));
  const deep = Math.min(15, play.yards * 0.6 + 3);
  backs.forEach((e, i) => { const m = wide[i]; put(e, m ? m.x + r(-0.6, 0.6) : bx + r(-6, 6), los + (m ? Math.min(5, play.yards * 0.5 + 1) : deep), Math.PI); e.man = m; });

  const all = [...off, ...def];
  const ball = { x: bx, y: los, z: 0.2, vx: 0, vy: 0, vz: 0, spin: 0, state: 'dead', carrier: null, thrownBy: null, intendedFor: null, isKick: false };

  // --- the plan ----------------------------------------------------------------------------------------
  const out = hero.x < CX ? 1 : -1;
  const catchAt = play.yards <= 24
    ? { x: clamp(hero.x + out * r(2, 11), 6, 47), y: r(102.5, 106) }
    : { x: clamp(hero.x + out * r(1, 13), 8, 45), y: los + Math.min(34, play.yards * r(0.45, 0.62)) };
  const stem = { x: hero.x, y: hero.y + (catchAt.y - hero.y) * 0.55 };
  const path = Math.hypot(stem.x - hero.x, stem.y - hero.y) + Math.hypot(catchAt.x - stem.x, catchAt.y - stem.y);
  const flight = clamp(Math.hypot(catchAt.x - bx, catchAt.y - los + 7) / 24, 0.5, 1.7);
  const caught = Math.max(SNAP + 1.0 + flight, SNAP + path / 8.4 + 0.35);
  const thrown = caught - flight;
  const G = 11;
  // A lane to the end zone that has a bend in it, because nobody runs in a straight line.
  const from = pass ? catchAt.x : bx;
  const hole = bx + (rnd() < 0.5 ? -1 : 1) * r(1.5, 5.5);
  const corner = clamp(from + (rnd() < 0.5 ? -1 : 1) * r(5, 14), 5, FIELD.WIDTH - 5);
  const handoff = SNAP + 0.62;
  const chasers = def.filter((e) => !front.includes(e));
  chasers.forEach((e, i) => { e.lag = 1.5 + i * 0.8 + r(0, 0.8); e.side = r(-1.6, 1.6); });
  let dives = play.yards > 6 ? 2 : 1;

  const tape = createTape();
  const cam = { entities: all, ball };
  tape.roll(cam);
  let scored = null;
  const loose = () => ball.state === 'carried' && ball.carrier === hero && (keeps ? T > SNAP + 1.1 : true);
  let T = 0;
  for (; T < 16 && (scored == null || T < scored + 1.6); T += DT) {
    if (T >= SNAP && ball.state === 'dead') { ball.state = 'carried'; ball.carrier = qb; for (const e of all) e.crouch = 0; }
    if (pass && ball.carrier === qb && T >= thrown) {
      Object.assign(ball, { state: 'flight', carrier: null, thrownBy: qb, intendedFor: hero, z: 1.9 });
      ball.vx = (catchAt.x - ball.x) / flight;
      ball.vy = (catchAt.y - ball.y) / flight;
      ball.vz = (1.45 - ball.z) / flight + (G * flight) / 2;
    }
    if (ball.state === 'flight' && T >= caught) { ball.state = 'carried'; ball.carrier = hero; }
    if (!pass && !keeps && ball.carrier === qb && T >= handoff) ball.carrier = hero;
    const away = loose();

    for (const e of all) {
      if (T < SNAP) continue;
      if (e.state !== 'run') {
        // Went for the tackle and got a handful of grass.
        e.stateT += DT;
        const f = Math.exp(-(e.state === 'down' ? 5 : 0.8) * DT);
        e.vx *= f; e.vy *= f;
        if (e.state === 'dive') { e.z = Math.max(0, 0.75 * Math.sin(Math.PI * Math.min(1, e.stateT / 0.5))); if (e.stateT > 0.5) { e.state = 'down'; e.stateT = 0; e.z = 0; e.lastHitForce = 8; } }
      } else if (e === hero && away) {
        if (e.y >= 100 && scored == null) { scored = T; tape.mark('td', { by: play.name }); }
        if (scored != null) { run(e, e.x + 1, Math.max(e.y, 104.5), 6, DT, 9); if (T > scored + 0.45) e.celebrateT = 1; } else {
          const near = clamp((e.y - los) / Math.max(8, 96 - los), 0, 1);
          run(e, !pass && e.y < los + 2 ? hole : from + (corner - from) * Math.sin(near * Math.PI * 0.62), e.y + 7, 9.6, DT, 24);
        }
      } else if (e === hero && pass) {
        const past = e.y > stem.y - 1.2;
        const to = past ? catchAt : stem;
        const left = Math.max(0.12, caught - T);
        const d = past ? Math.hypot(catchAt.x - e.x, catchAt.y - e.y) : Math.hypot(stem.x - e.x, stem.y - e.y) + Math.hypot(catchAt.x - stem.x, catchAt.y - stem.y);
        // Never brakes for the ball: he aims past it, at the speed that gets him there on time.
        const h = Math.hypot(to.x - e.x, to.y - e.y) || 1;
        run(e, e.x + ((to.x - e.x) / h) * 9, e.y + ((to.y - e.y) / h) * 9, clamp(d / left, 2, 10.5), DT, 26);
      } else if (e === qb) {
        if (keeps) run(e, T < SNAP + 1.1 ? bx : corner, T < SNAP + 1.1 ? los - 8 : e.y + 7, 7, DT);
        else if (T < (pass ? thrown : handoff + 0.3)) run(e, pass ? bx : hero.x, pass ? los - 8.5 : los - 5, pass ? 4 : 2, DT);
        else run(e, e.x, Math.min(e.y + 5, 97), 4, DT);
      } else if (e === hero) {
        run(e, qb.x + 0.5, qb.y + 0.4, 6, DT);
      } else if (e.team === play.side) {
        if (scored != null) run(e, hero.x + e.id % 3 - 1, hero.y - 1.6, 8, DT);
        else if (line.includes(e)) {
          const m = front[line.indexOf(e)] || mids[line.indexOf(e) - front.length];
          run(e, m ? m.x : e.x, m ? m.y - 0.95 : e.y + 2, 5, DT);
          e.blockedT = m && away === false ? 0.3 : 0;
          e.assignment = 'block';
        } else run(e, e.x + (CX - e.x) * 0.1, Math.min(e.y + 6, 101), away ? 7.5 : 7, DT);
      } else if (front.includes(e)) {
        if (away) run(e, hero.x, hero.y - 3, 5.6, DT); else { run(e, qb.x + (e.x - qb.x) * 0.8, Math.max(qb.y + 2.6, e.y - 0.5), 2.4, DT, 9); e.blockedT = 0.3; }
      } else if (scored != null) {
        run(e, e.x, e.y, 1, DT, 9);
      } else if (away) {
        const d = Math.hypot(hero.x - e.x, hero.y - e.y);
        const ahead = e.y > hero.y + 0.5;
        // Somebody always has a shot at him, and always comes up with a handful of grass.
        if (dives && ahead && d < 3) {
          dives--;
          e.state = 'dive';
          e.stateT = 0;
          const tx = hero.x + (e.x < hero.x ? -0.9 : 0.9) - e.x;
          const ty = hero.y + 0.8 - e.y;
          const h = Math.hypot(tx, ty) || 1;
          e.vx = (tx / h) * 7;
          e.vy = (ty / h) * 7;
          e.facing = e.viewHeading = Math.atan2(e.vx, e.vy);
        } else if (dives && ahead) {
          run(e, hero.x + hero.vx * 0.4, hero.y + Math.min(9, d * 0.6), 8.6, DT, 18);
        } else run(e, hero.x + e.side, hero.y - e.lag, 9.5, DT, 16);
      } else if (e.man) {
        run(e, e.man.x + Math.sign(CX - e.man.x) * 0.9, Math.max(e.y - 1, e.man.y - (T > thrown ? 1.5 : 0.4)), 9.3, DT, 15);
      } else {
        // The deep man stays deeper than the deepest, right up until it matters.
        const last = pass && !mids.includes(e);
        run(e, last ? (T > thrown ? catchAt.x : (hero.x + CX) / 2) : e.x + (qb.x - e.x) * 0.15, last ? Math.min(98, Math.max(los + deep, (T > thrown ? catchAt.y : hero.y) + 9)) : los + (mids.includes(e) ? 6 : deep), last ? 9 : 4, DT);
      }
      e.x += e.vx * DT;
      e.y = Math.min(e.y + e.vy * DT, FIELD.Y_MAX - 0.6);
      e.speed = Math.hypot(e.vx, e.vy);
      e.turboActive = e === hero && away && scored == null;
      if (e.state === 'run') {
        const eyes = e === qb && pass && T < caught ? Math.atan2(catchAt.x - e.x, catchAt.y - e.y) : e.speed > 1.4 ? Math.atan2(e.vx, e.vy) : Math.atan2(ball.x - e.x, ball.y - e.y);
        const back = front.includes(e) && !away ? Math.PI : line.includes(e) && !away ? 0 : eyes;
        e.facing += Math.atan2(Math.sin(back - e.facing), Math.cos(back - e.facing)) * Math.min(1, DT * 10);
        e.viewHeading = e.facing;
      }
    }

    // Nobody stands inside anybody else.
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.9 || d < 1e-4 || a.state !== 'run' || b.state !== 'run') continue;
        const k = ((0.9 - d) / d) * 0.5;
        if (a !== hero) { a.x -= dx * k; a.y -= dy * k; }
        if (b !== hero) { b.x += dx * k; b.y += dy * k; }
      }
    }

    if (ball.state === 'flight') {
      ball.x += ball.vx * DT; ball.y += ball.vy * DT; ball.z += ball.vz * DT; ball.vz -= G * DT;
      ball.spin += DT * 26;
    } else if (ball.carrier) Object.assign(ball, { x: ball.carrier.x, y: ball.carrier.y, z: 1.2, vx: 0, vy: 0, vz: 0 });
    tape.sample(cam, DT);
  }
  if (scored == null) return null;
  const clip = tape.cut({ losY: los, possession: play.side, quarter: play.quarter });
  return clip && Object.assign(clip, { id, matchup: idx, mood: ['day', 'dusk', 'night'][(idx[0] + idx[1]) % 3] });
}
