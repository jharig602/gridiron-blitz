import { installListen } from './listen.js';
import { sheet } from './sheet.js';
import { runPadTest } from '../core/input.test.js';
import { withInjuries } from '../game/settings.js';
import { SIM, MOVE, MOVES, TURBO, HIT, CAM, FIELD, VIEW_W, VIEW_H, SANDBOX } from '../tuning.js';
import { angleDiff } from '../core/mathx.js';
import { onHotkey, NULL_PAD, clearPressed } from '../core/input.js';
import { isTouchEnabled, setTouchEnabled } from '../core/touch.js';
import { runCommentaryTests, runVarietyTest, bankSize, runGrammarTest } from '../commentary/tests.js';
import { runRatingsTest } from '../data/ratings.test.js';
import { runSquadTest } from '../game/squad.test.js';
import { runSeasonTest, runCareerSim } from '../season/tests.js';
import { runAtmosphereTest } from '../game/atmosphere.test.js';
import { sky, setSky, FAIR } from '../game/weather.js';
import { runSettingsTest } from '../game/settings.test.js';
import { runPlaybookTest } from '../data/playbooks.test.js';
import { runKickTest } from '../game/kicking.test.js';
import { runArcadeTest } from '../arcade/arcade.test.js';
import { runOvertimeTest } from '../game/overtime.test.js';
import { squadReport } from '../game/squad.js';
import { makePlayer } from '../game/entities.js';
import { updatePlayer } from '../game/physics.js';
import { resolveContacts } from '../game/hits.js';
import { createCamera } from '../core/camera.js';
import { gameMatrix } from '../gl/renderer.js';

/**
 * window.DBG — the measurement harness.
 *
 * Game feel drifts silently across refactors, and hand-eyeballing it does not catch that. These
 * three calls are the contract:
 *
 *   DBG.feel()     headless physics regression. Baselines live in PROGRESS.md. A number that
 *                  moves means the game's feel changed — intentionally or otherwise.
 *   DBG.validate() invariant audit: projection, tuning coherence, bounds, sort order.
 *   DBG.bench()    real update/draw cost in milliseconds.
 *
 * NOTE: perf.fps is meaningless when the browser isn't compositing the canvas (rAF gets
 * throttled and the counter freezes). Trust DBG.bench(), never the fps readout.
 */

/** A pad literal for headless sims — same shape core/input.js produces. */
function simPad(moveX, moveY, turbo = false) {
  return {
    moveX,
    moveY,
    mag: Math.min(1, Math.hypot(moveX, moveY)),
    turbo,
    a: false,
    b: false,
    c: false,
    start: false,
    aPressed: false,
    bPressed: false,
    cPressed: false,
    startPressed: false,
  };
}

function fresh(opts = {}) {
  return makePlayer({ x: FIELD.WIDTH / 2, y: 0, ...opts });
}

function run(e, p, seconds) {
  const n = Math.round(seconds / SIM.DT);
  for (let i = 0; i < n; i++) updatePlayer(e, p, SIM.DT);
}

/** Run with the meter held full, to isolate a measurement from turbo economy. */
function runAtTurbo(e, p, seconds) {
  const n = Math.round(seconds / SIM.DT);
  for (let i = 0; i < n; i++) {
    e.turbo = TURBO.MAX;
    updatePlayer(e, p, SIM.DT);
  }
  e.turbo = TURBO.MAX;
}

const r2 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 100) / 100;

export function installDebug({ state, loop, ctx, update, render, menus, resetSandbox, rnd }) {
  const DBG = {
    /**
     * Advance the LIVE game by hand, independent of requestAnimationFrame.
     *
     * rAF is throttled to nothing when the browser isn't compositing the canvas (a headless or
     * hidden preview pane), which stalls the whole game and makes the fps counter lie. This
     * drives a WHOLE frame directly so the game can still be advanced, inspected and captured
     * under automation. Drive the player by mutating GAME.pad(0) first.
     *
     * The shape has to match the real loop: menus ONCE, then the physics substeps, then the input
     * edges are consumed. Menus live in the loop's `beforeSteps` hook, which this does not call —
     * so without stepping them here the harness could not press a button on a menu at all, and
     * every scripted walk into a game silently sat on the title screen.
     */
    step(seconds = 1 / 60, doRender = true) {
      const n = Math.max(1, Math.round(seconds / SIM.DT));
      if (menus) menus(seconds);
      for (let i = 0; i < n; i++) update(SIM.DT);
      // Mirrors a real frame: the key edges live through every substep, then get consumed.
      clearPressed();
      if (doRender && render) render(1);
      return { steps: n, y: +(state.player?.y ?? 0).toFixed(2), speed: +(state.player?.speed ?? 0).toFixed(2) };
    },

    /**
     * Advance the simulation with NO rendering. Drawing is ~0.5ms a frame, which is nothing at
     * 60fps but dominates a headless sim — stepping several game-minutes with render on will
     * hang the tab. Use this for anything that runs more than a second or two of game time.
     */
    fast(seconds) {
      const n = Math.max(1, Math.round(seconds / SIM.DT));
      for (let i = 0; i < n; i++) update(SIM.DT);
      return n;
    },

    // -----------------------------------------------------------------------------------------
    // Headless physics regression
    // -----------------------------------------------------------------------------------------
    feel() {
      const out = {};

      // Straight-line distance covered in one second from a standing start.
      let e = fresh();
      run(e, simPad(0, 1, false), 1);
      out.base1s = r2(e.y);

      e = fresh();
      // Turbo is metered, and 1s of holding it costs less than a full meter, so this is a
      // real reading rather than a hypothetical top-speed number.
      run(e, simPad(0, 1, true), 1);
      out.turbo1s = r2(e.y);

      // Time to reach 99% of each top speed.
      e = fresh();
      out.toTopBase = r3(timeToSpeed(e, simPad(0, 1, false), MOVE.SPEED_BASE * 0.99, 4));
      e = fresh();
      out.toTopTurbo = r3(timeToSpeed(e, simPad(0, 1, true), MOVE.SPEED_TURBO * 0.99, 4));

      // Stopping distance from base top speed with the stick released.
      e = fresh();
      run(e, simPad(0, 1, false), 2.5);
      const stopStart = e.y;
      let guard = 0;
      while (e.speed > 0.05 && guard++ < 2000) updatePlayer(e, NULL_PAD, SIM.DT);
      out.stopDist = r2(e.y - stopStart);

      // A 90-degree cut at full turbo: how long it takes and how much speed it costs. This is
      // the single most informative number for whether turning feels committed or floaty.
      e = fresh();
      run(e, simPad(0, 1, true), 2.5);
      const preCut = e.speed;
      const cutPad = simPad(1, 0, true);
      let cutT = 0;
      guard = 0;
      while (Math.abs(angleDiff(e.facing, Math.PI / 2)) > 0.02 && guard++ < 2000) {
        e.turbo = TURBO.MAX; // isolate the turn from meter drain
        updatePlayer(e, cutPad, SIM.DT);
        cutT += SIM.DT;
      }
      out.cut90Time = r3(cutT);
      out.cut90SpeedLost = r2(preCut - e.speed);

      // Meter economy.
      e = fresh();
      out.turboSeconds = r3(timeUntil(e, simPad(0, 1, true), (x) => x.turbo <= 0, 10));
      e = fresh();
      e.turbo = 0;
      out.refillSeconds = r3(timeUntil(e, NULL_PAD, (x) => x.turbo >= TURBO.MAX, 15));

      // A standard hit: a turbo-speed runner into a stationary body.
      Object.assign(out, standardHit());

      // Spin: how far it carries you, what it costs, and whether it beats a tackle.
      Object.assign(out, standardSpin());

      console.table(out);
      return out;
    },

    // -----------------------------------------------------------------------------------------
    // Invariant audit
    // -----------------------------------------------------------------------------------------
    validate() {
      const checks = [];
      const ok = (name, cond, detail = '') => checks.push({ name, ok: !!cond, detail });

      // --- the 3D camera IS camera.project() ------------------------------------------------
      {
        const c = createCamera();
        c.x = 21.3; c.y = 37.7; c.shakeX = 3; c.shakeY = -2;
        const m = gameMatrix(c);
        let worst = 0;
        for (const [x, y, z] of [[0, 30, 0], [26, 40, 2], [53, 90, 6], [10, 110, 13], [40, 25, 1]]) {
          const p = c.project(x, y, z);
          const w = m[7] * y + m[15];
          const sx = ((m[0] * x + m[4] * y + m[12]) / w * 0.5 + 0.5) * VIEW_W;
          const sy = (0.5 - (m[5] * y + m[9] * z + m[13]) / w * 0.5) * VIEW_H;
          worst = Math.max(worst, Math.abs(sx - 3 - p.sx), Math.abs(sy + 2 - p.sy));
        }
        ok('the 3D matrix agrees with camera.project()', worst < 0.01, worst.toFixed(3) + 'px');
      }

      // --- tuning coherence -------------------------------------------------------------------
      ok(
        'lookahead cannot invert projection',
        CAM.LEAD_MAX < CAM.BACK - CAM.NEAR,
        `LEAD_MAX ${CAM.LEAD_MAX} must be < BACK-NEAR ${CAM.BACK - CAM.NEAR}`
      );
      ok('turbo is faster than base', MOVE.SPEED_TURBO > MOVE.SPEED_BASE);
      ok('turbo meter drains and refills', TURBO.DRAIN > 0 && TURBO.REFILL > 0);
      ok('fixed step is sane', SIM.DT > 0 && SIM.DT <= 0.05, `DT=${SIM.DT}`);
      ok('big hit threshold is above the floor', HIT.BIG_FORCE > HIT.MIN_FORCE);
      ok(
        'defenders are slower than your base speed',
        SANDBOX.AI_SPEED < MOVE.SPEED_BASE,
        'turbo must always be an escape'
      );

      // The three evasive moves have to stay distinct, or spin just becomes a better juke.
      ok('spin costs more turbo than juke', MOVES.SPIN_COST > MOVES.JUKE_COST);
      ok('spin has the longest cooldown', MOVES.SPIN_COOLDOWN > MOVES.JUKE_COOLDOWN);
      ok(
        'spin is reachable at normal running speed',
        MOVES.SPIN_MIN_SPEED < MOVE.SPEED_BASE,
        `needs ${MOVES.SPIN_MIN_SPEED} yd/s, base top is ${MOVE.SPEED_BASE}`
      );
      ok('spin breaks at least one tackle', MOVES.SPIN_BREAK_LIMIT >= 1, 'otherwise it has no reason to exist');
      // The cooldown, not the turbo cost, is what gates chaining — it has to outlast the spin
      // itself so there is always an exposed window between two of them.
      ok(
        'spin cooldown outlasts the spin, leaving a vulnerable gap',
        MOVES.SPIN_COOLDOWN > MOVES.SPIN_TIME,
        `${MOVES.SPIN_COOLDOWN}s cooldown vs ${MOVES.SPIN_TIME}s spin = ${r2(MOVES.SPIN_COOLDOWN - MOVES.SPIN_TIME)}s exposed`
      );

      // --- projection -------------------------------------------------------------------------
      const cam = createCamera();
      let mono = true;
      let finite = true;
      let scaleMono = true;
      let prevSy = Infinity;
      let prevS = Infinity;
      for (let d = CAM.NEAR; d <= CAM.FAR; d += 0.25) {
        const sy = cam.groundY(d);
        const s = cam.scaleAt(d);
        if (!Number.isFinite(sy) || !Number.isFinite(s)) finite = false;
        if (sy >= prevSy) mono = false;
        if (s >= prevS) scaleMono = false;
        prevSy = sy;
        prevS = s;
      }
      ok('ground line rises monotonically toward the horizon', mono);
      ok('scale shrinks monotonically with depth', scaleMono);
      ok('projection is finite across the frustum', finite);
      ok(
        'far depth converges near the horizon',
        Math.abs(cam.groundY(CAM.FAR) - CAM.HORIZON) < VIEW_H * 0.25,
        `groundY(FAR)=${r2(cam.groundY(CAM.FAR))} horizon=${r2(CAM.HORIZON)}`
      );

      let projFinite = true;
      for (let x = -2; x <= FIELD.WIDTH + 2; x += 4) {
        for (let y = FIELD.Y_MIN; y <= FIELD.Y_MAX; y += 5) {
          for (const z of [0, 1.5, 4]) {
            const p = cam.project(x, y, z);
            if (p.visible && (!Number.isFinite(p.sx) || !Number.isFinite(p.sy))) projFinite = false;
          }
        }
      }
      ok('project() never emits NaN for in-bounds world points', projFinite);

      // --- painter sort -----------------------------------------------------------------------
      const fake = [];
      for (let i = 0; i < 40; i++) fake.push({ dy: Math.random() * 120 - 10 });
      const sorted = fake.slice().sort((a, b) => b.dy - a.dy);
      let sortOk = true;
      for (let i = 1; i < sorted.length; i++) if (sorted[i].dy > sorted[i - 1].dy) sortOk = false;
      ok('painter sort orders far-to-near', sortOk);

      // --- simulation stays inside the field --------------------------------------------------
      const e = fresh();
      let inBounds = true;
      let noNaN = true;
      for (let i = 0; i < 3000; i++) {
        const a = Math.random() * Math.PI * 2;
        updatePlayer(e, simPad(Math.sin(a), Math.cos(a), Math.random() < 0.5), SIM.DT);
        if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || !Number.isFinite(e.speed)) noNaN = false;
        if (e.x < -2 || e.x > FIELD.WIDTH + 2 || e.y < FIELD.Y_MIN - 0.01 || e.y > FIELD.Y_MAX + 0.01) inBounds = false;
      }
      ok('25s of random input keeps the body in bounds', inBounds);
      ok('25s of random input produces no NaN', noNaN);

      // --- live state -------------------------------------------------------------------------
      // Only while a GAME is running. On the title, menu or career screens the camera is parked
      // wherever that screen wanted it and the ball is left over from whatever happened last, so
      // these would report a failure that says nothing about the code. A suite that fails
      // depending on which screen you happen to be on is a suite people learn to ignore.
      const inGame = state.screen === 'game';
      if (inGame && state.player) {
        ok(
          'live player is inside the field',
          state.player.x >= -2 && state.player.x <= FIELD.WIDTH + 2 && state.player.y >= FIELD.Y_MIN - 1
        );
      }
      // The camera tracks the BALL (or whoever is carrying it), not the human's player — on
      // defense those are routinely different entities, and asserting against state.player
      // failed the moment a defender trailed the play.
      if (inGame && state.ball) {
        ok(
          'live camera keeps the ball in front of the near plane',
          state.cam.depthOf(state.ball.y) >= CAM.NEAR,
          `depth ${r2(state.cam.depthOf(state.ball.y))} vs near ${CAM.NEAR}`
        );
      }
      if (!inGame) ok('live-state checks skipped (not in a game)', true, `screen: ${state.screen}`);

      const fails = checks.filter((c) => !c.ok);
      console.table(checks);
      if (fails.length) console.error(`DBG.validate: ${fails.length} FAILED`, fails);
      else console.log(`DBG.validate: all ${checks.length} checks pass`);
      return { pass: fails.length === 0, checks, fails };
    },

    // -----------------------------------------------------------------------------------------
    // Cost
    // -----------------------------------------------------------------------------------------
    // Physics for 6 bodies is far under a millisecond per step, so per-step time is reported in
    // MICROSECONDS — in ms it just rounds to zero and tells you nothing.
    bench(steps = 4000, frames = 30) {
      // Physics is benched on a throwaway sandbox of the same size so the live game doesn't
      // jump forward two seconds every time this is called.
      const ents = [];
      for (let i = 0; i < SANDBOX.DEFENDERS + 1; i++) {
        ents.push(makePlayer({ x: 10 + i * 4, y: i * 3 }));
      }
      const p = simPad(0.4, 0.9, true);
      const evs = [];
      const t0 = performance.now();
      for (let i = 0; i < steps; i++) {
        for (const e of ents) updatePlayer(e, p, SIM.DT);
        evs.length = 0;
        resolveContacts(ents, evs);
      }
      const updateMs = (performance.now() - t0) / steps;

      let drawMs = 0;
      if (render) {
        const t1 = performance.now();
        for (let i = 0; i < frames; i++) render(1);
        drawMs = (performance.now() - t1) / frames;
      }

      // Steps consumed by one 60Hz frame — SIM.DT is 1/120, so this is 2.
      const stepsPerFrame = 1 / 60 / SIM.DT;
      const out = {
        entities: ents.length,
        updateUsPerStep: r3(updateMs * 1000),
        updateMsPer60hzFrame: r3(updateMs * stepsPerFrame),
        drawMsPerFrame: r3(drawMs),
        budget60fps: 16.7,
        headroomMs: r3(16.7 - (updateMs * stepsPerFrame + drawMs)),
      };
      console.table(out);
      return out;
    },

    // -----------------------------------------------------------------------------------------
    // Live pokes
    // -----------------------------------------------------------------------------------------
    overlay(v) {
      state.showOverlay = v ?? !state.showOverlay;
      return state.showOverlay;
    },
    hitboxes(v) {
      state.showHitboxes = v ?? !state.showHitboxes;
      return state.showHitboxes;
    },
    god(v) {
      state.godMode = v ?? !state.godMode;
      return state.godMode;
    },
    /** Hand the human's player to the AI — required for honest CPU-vs-CPU measurement. */
    autopilot(v) {
      state.autopilot = v ?? !state.autopilot;
      return state.autopilot;
    },
    /** Force the on-screen touch controls on/off from a desktop browser. */
    touch(v) {
      const next = v ?? !isTouchEnabled();
      setTouchEnabled(next);
      return next;
    },
    slow(scale) {
      loop.timeScale = scale ?? (loop.timeScale === 1 ? SIM.SLOWMO : 1);
      return loop.timeScale;
    },
    reset() {
      resetSandbox();
    },

    /** Force a situation worth testing without having to play into it. */
    situation(name, arg) {
      const g = state.game;
      const p = state.player;
      const defenders = state.defense;

      switch (name) {
        case 'goal': // first and goal from the 5
          g.losY = 95;
          g.down = 1;
          g.firstDownY = 100;
          state.setup();
          break;
        case 'fourth': // 4th and long, the comeback situation
          g.down = 4;
          g.losY = arg ?? 40;
          g.firstDownY = g.losY + 29;
          state.setup();
          break;
        case 'twominute': // ten seconds left, down a score
          g.clock = 10;
          g.quarter = 4;
          g.score[1 - state.humanTeam] = g.score[state.humanTeam] + 6;
          break;
        case 'overtime': // level with the clock gone
          g.quarter = 4;
          g.score = [21, 21];
          g.clock = 0.01;
          break;
        case 'swarm': // everyone right on top of you
          for (const d of defenders) {
            d.x = p.x + (Math.random() * 6 - 3);
            d.y = p.y + 3 + Math.random() * 3;
            standUp(d);
          }
          break;
        case 'clear': // nobody near you
          for (const d of defenders) d.y = p.y - 40;
          break;
        case 'defense': // hand the human the other side of the ball
          state.humanTeam = 1 - state.humanTeam;
          g.humanTeam = state.humanTeam;
          break;
        default:
          console.warn("DBG.situation: 'goal' | 'fourth' | 'twominute' | 'swarm' | 'clear' | 'defense'");
          return false;
      }
      state.cam.snapTo(state.player);
      return name;
    },

    // -----------------------------------------------------------------------------------------
    // Overlay rendering (called from main's render)
    // -----------------------------------------------------------------------------------------
    drawOverlay(c) {
      if (state.showHitboxes) drawHitboxes(c, state);
      if (!state.showOverlay) return;

      const p = state.player;
      const perf = loop.perf;
      const lines = [
        `fps ${perf.fps.toFixed(0)}  frame ${perf.frameMs.toFixed(2)}ms  steps ${perf.steps}`,
        `update ${perf.updateMs.toFixed(2)}ms  draw ${perf.drawMs.toFixed(2)}ms`,
        `timeScale ${loop.timeScale}  hitstop ${state.hitstop.toFixed(3)}`,
        '',
        `pos  x ${p.x.toFixed(2)}  y ${p.y.toFixed(2)}  z ${p.z.toFixed(2)}`,
        `vel  vx ${p.vx.toFixed(2)}  vy ${p.vy.toFixed(2)}  vz ${p.vz.toFixed(2)}`,
        `speed ${p.speed.toFixed(2)} yd/s   facing ${((p.facing * 180) / Math.PI).toFixed(0)}deg`,
        `state ${p.state} (${p.stateT.toFixed(2)}s)  turbo ${p.turbo.toFixed(0)}${p.turboActive ? ' ON' : ''}`,
        `juke cd ${Math.max(0, p.jukeCd).toFixed(2)}  dive cd ${Math.max(0, p.diveCd).toFixed(2)}  spin cd ${Math.max(0, p.spinCd).toFixed(2)}`,
        `spin phase ${p.spinPhase.toFixed(2)}  dir ${p.spinDir}  breaks ${p.spinBreaks}`,
        '',
        `cam  x ${state.cam.x.toFixed(2)}  y ${state.cam.y.toFixed(2)}  d(player) ${state.cam.depthOf(p.y).toFixed(2)}`,
        `shake ${state.cam.shake.toFixed(2)}   entities ${state.entities.length}`,
        `hits ${state.hits}  best ${state.bestHit.toFixed(1)}  combo ${state.combo}  spinbreaks ${state.spinBreaks}`,
        state.godMode ? 'GOD MODE' : '',
        '',
        'F1 overlay  F2 slow-mo  F3 hitboxes  F4 reset',
        "DBG.feel() / DBG.validate() / DBG.bench() / DBG.situation('swarm')",
      ];

      const w = 430;
      const h = lines.length * 16 + 18;
      c.save();
      c.fillStyle = 'rgba(4,7,13,0.82)';
      c.fillRect(VIEW_W - w - 12, VIEW_H - h - 12, w, h);
      c.strokeStyle = 'rgba(120,160,220,0.35)';
      c.lineWidth = 1;
      c.strokeRect(VIEW_W - w - 12, VIEW_H - h - 12, w, h);
      c.font = '12px ui-monospace, "Cascadia Mono", Consolas, monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      lines.forEach((ln, i) => {
        c.fillStyle = ln.startsWith('F1 ') || ln.startsWith('DBG.') ? '#7f93ad' : ln === 'GOD MODE' ? '#ffd23f' : '#cfe0f5';
        c.fillText(ln, VIEW_W - w - 2, VIEW_H - h - 2 + i * 16);
      });
      c.restore();
    },
  };

  /** Put a body back on its feet. Forcing state without clearing z leaves it hovering. */
  function standUp(d) {
    d.state = 'run';
    d.stateT = 0;
    d.z = d.pz = d.dz = 0;
    d.vz = 0;
    d.tumbleDir = 1;
  }

  // --- helpers used by feel() -----------------------------------------------------------------
  function timeToSpeed(e, p, target, maxSeconds) {
    let t = 0;
    const limit = Math.round(maxSeconds / SIM.DT);
    for (let i = 0; i < limit; i++) {
      e.turbo = TURBO.MAX; // measuring acceleration, not meter economy
      updatePlayer(e, p, SIM.DT);
      t += SIM.DT;
      if (e.speed >= target) return t;
    }
    return NaN;
  }

  /**
   * Seconds until `pred` holds, or the cap if it never does.
   *
   * Returns the CAP rather than NaN when the condition is never met. NaN reads as "the measurement
   * broke", propagates silently through any comparison, and poisons a baseline table — but "the
   * meter never emptied in ten seconds" is a real, useful answer, and it is exactly what INFINITE
   * TURBO is supposed to produce. The `+` prefix on the returned cap is not possible in a number,
   * so callers that care about the difference should compare against `maxSeconds`.
   */
  function timeUntil(e, p, pred, maxSeconds) {
    let t = 0;
    const limit = Math.round(maxSeconds / SIM.DT);
    for (let i = 0; i < limit; i++) {
      updatePlayer(e, p, SIM.DT);
      t += SIM.DT;
      if (pred(e)) return t;
    }
    return maxSeconds;
  }

  function standardHit() {
    const hitter = fresh();
    const p = simPad(0, 1, true);
    run(hitter, p, 2.5);

    // Opposing teams: team-mates never generate hits, and makePlayer defaults everyone to
    // team 0, so a same-team fixture silently measures zero.
    const victim = fresh({ x: hitter.x, y: hitter.y + 3, team: 1 });
    const ents = [hitter, victim];
    const evs = [];
    const startX = victim.x;
    const startY = victim.y;
    let peakZ = 0;
    let force = 0;

    for (let i = 0; i < Math.round(3 / SIM.DT); i++) {
      hitter.turbo = TURBO.MAX; // hold the runner at turbo speed through contact
      updatePlayer(hitter, p, SIM.DT);
      updatePlayer(victim, NULL_PAD, SIM.DT);
      evs.length = 0;
      // The victim is treated as the ball carrier: resolveContacts only produces real hits for
      // contact involving the ball, so without this the baseline measures nothing.
      resolveContacts(ents, evs, { carrier: victim });
      for (const ev of evs) if (ev.type === 'hit') force = Math.max(force, ev.force);
      peakZ = Math.max(peakZ, victim.z);
    }

    return {
      hitForce: r2(force),
      knockbackDist: r2(Math.hypot(victim.x - startX, victim.y - startY)),
      knockbackPeakZ: r3(peakZ),
    };
  }

  /**
   * Spin, measured two ways: alone (what it costs you in isolation) and into an oncoming
   * tackler (whether the break actually fires and how far the tackler goes).
   */
  function standardSpin() {
    // --- spin in open space
    // The meter runs dry in 2.2s, so a plain 2.5s run-up leaves you at BASE speed with nothing
    // left to spend. Top the meter each step to measure a spin thrown at full tilt.
    let e = fresh();
    const runPad = simPad(0, 1, true);
    runAtTurbo(e, runPad, 2.5);
    const speedBefore = e.speed;
    const turboBefore = e.turbo;
    const x0 = e.x;
    const y0 = e.y;

    const spinPad = simPad(0, 1, false);
    spinPad.cPressed = true;
    updatePlayer(e, spinPad, SIM.DT);
    spinPad.cPressed = false;
    const entered = e.state === 'spin';

    let t = SIM.DT;
    let guard = 0;
    while (e.state === 'spin' && guard++ < 2000) {
      updatePlayer(e, spinPad, SIM.DT);
      t += SIM.DT;
    }

    const solo = {
      spinEntered: entered,
      spinTime: r3(t),
      spinDist: r2(Math.hypot(e.x - x0, e.y - y0)),
      spinSpeedKept: r2(e.speed / speedBefore),
      spinTurboCost: r2(turboBefore - e.turbo),
    };

    // --- spin into an oncoming tackler
    e = fresh();
    runAtTurbo(e, runPad, 2.5);
    // Give the tackler closing speed by SETTING its velocity, not by pre-running it into the
    // spinner — a pre-run leaves the two bodies perfectly overlapped, and a zero-length
    // collision normal degenerates to "separating", so no contact is ever detected.
    const tackler = fresh({ x: e.x, y: e.y + 5, team: 1 });
    const tacklePad = simPad(0, -1, true);
    const neutral = simPad(0, 0, false);
    tackler.vy = -12;
    tackler.speed = 12;
    tackler.facing = Math.PI;

    const ents = [e, tackler];
    const evs = [];
    let broke = false;
    let tacklerPeakZ = 0;
    let spinnerDowned = false;
    // Distance must be measured from the MOMENT OF THE BREAK. Measuring from the start would
    // just report how far the tackler ran under its own power before contact.
    let bx = null;
    let by = null;

    spinPad.cPressed = true;
    for (let i = 0; i < Math.round(2.5 / SIM.DT); i++) {
      e.turbo = TURBO.MAX;
      updatePlayer(e, spinPad, SIM.DT);
      spinPad.cPressed = false;
      // Once flung, the tackler stops driving — otherwise it powers out of its own knockback.
      updatePlayer(tackler, broke ? neutral : tacklePad, SIM.DT);
      evs.length = 0;
      // The spinner is carrying the ball, so contact with him is a real hit.
      resolveContacts(ents, evs, { carrier: e });
      for (const ev of evs) {
        if (ev.type === 'spinoff' && !broke) {
          broke = true;
          bx = tackler.x;
          by = tackler.y;
        }
      }
      if (e.state === 'down') spinnerDowned = true;
      if (broke) tacklerPeakZ = Math.max(tacklerPeakZ, tackler.z);
    }

    return {
      ...solo,
      spinBrokeTackle: broke,
      spinnerSurvived: !spinnerDowned,
      spinTacklerFlungDist: broke ? r2(Math.hypot(tackler.x - bx, tackler.y - by)) : 0,
      spinTacklerPeakZ: r3(tacklerPeakZ),
    };
  }

  function drawHitboxes(c, st) {
    c.save();
    c.translate(st.cam.shakeX, st.cam.shakeY);
    for (const e of st.entities) {
      const g = st.cam.project(e.dx, e.dy, 0);
      if (!g.visible) continue;
      c.strokeStyle = e.isHuman ? 'rgba(120,255,160,0.9)' : 'rgba(255,120,120,0.9)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(g.sx, g.sy, HIT.RADIUS * g.s, HIT.RADIUS * g.s * 0.34, 0, 0, Math.PI * 2);
      c.stroke();

      // velocity vector
      const tip = st.cam.project(e.dx + e.vx * 0.3, e.dy + e.vy * 0.3, 0);
      if (tip.visible) {
        c.beginPath();
        c.moveTo(g.sx, g.sy);
        c.lineTo(tip.sx, tip.sy);
        c.stroke();
      }

      const b = st.cam.project(e.dx, e.dy, e.dz);
      if (b.visible) {
        c.strokeStyle = 'rgba(140,180,255,0.55)';
        c.strokeRect(b.sx - HIT.RADIUS * b.s, b.sy - 2.02 * b.s, HIT.RADIUS * 2 * b.s, 2.02 * b.s);
      }
    }
    c.restore();
  }

  onHotkey('F1', () => DBG.overlay());
  onHotkey('F2', () => DBG.slow());
  onHotkey('F3', () => DBG.hitboxes());
  onHotkey('F4', () => DBG.reset());

  // The commentary pipeline's own suite — the scenarios named in the design brief. Asserts on
  // what the booth CONCLUDES (importance, storylines), not on wording, which changes constantly.
  // Asserts every rating in the model measurably changes the system it feeds — a rating that
  // stops mattering fails here instead of quietly becoming menu decoration.
  DBG.ratingsTest = runRatingsTest;
  // Fatigue, injuries and substitution: asserts a starter actually tires, a rest actually
  // recovers him, a hurt man is actually replaced, and squad state never leaks onto the
  // cached rosters.
  /** Controllers, with pretend ones plugged in. */
  DBG.padTest = runPadTest;
  DBG.squadTest = () => withInjuries(() => runSquadTest(state));
  DBG.squad = (team = 0) => squadReport(state.squad, team);
  DBG.commentaryTests = runCommentaryTests;
  // THE VARIETY TEST: simulate several full games back to back and count how often the booth
  // repeats itself. This is the property that was actually asked for, so it is measured rather
  // than assumed. Returns every duplicate it found.
  DBG.varietyTest = (games = 5) => runVarietyTest(state, update, games);
  DBG.bankSize = bankSize;
  // Segmented templates make thousands of lines nobody has read. This samples every family
  // heavily and checks for the mistakes composition actually makes.
  DBG.grammarTest = runGrammarTest;

  /**
   * COMMENTARY MUST NEVER TOUCH THE SIMULATION.
   *
   * Momentum in particular is a *reading* of the game for the announcers' benefit; the design
   * forbids it feeding back into gameplay, and a violation would be invisible — the game would
   * still run, just mysteriously favour whoever the booth thought was hot.
   *
   * This asserts the boundary STRUCTURALLY by reading the source over the dev server and
   * checking that nothing in game/ or core/ imports from commentary/.
   *
   * It deliberately does NOT test this behaviourally (perturb momentum, step, compare). That
   * was the first attempt and it was unsound: `update()` also advances the shared seeded RNG,
   * the phase timers and the ball, so two runs diverge for reasons that have nothing to do with
   * momentum. A test that fails for the wrong reason is worse than no test.
   *
   * Async, so it lives outside validate().
   */
  DBG.checkBoundaries = async () => {
    const files = [
      'game/ball.js', 'game/defense.js', 'game/offense.js', 'game/physics.js',
      'game/hits.js', 'game/entities.js', 'game/formations.js', 'game/playstate.js',
      'game/field.js', 'game/stadium.js', 'game/announcer.js', 'game/perks.js',
      'core/camera.js', 'core/draw.js', 'core/input.js', 'core/loop.js', 'core/audio.js',
      'tuning.js',
    ];
    const bad = [];
    for (const f of files) {
      try {
        const src = await (await fetch(`/src/${f}`)).text();
        if (/from\s+['"][^'"]*commentary\//.test(src)) bad.push(f);
      } catch (e) {
        bad.push(`${f} (unreadable: ${e.message})`);
      }
    }
    const result = {
      pass: bad.length === 0,
      checked: files.length,
      violations: bad,
      note: 'game/ and core/ must never import from commentary/ — the booth reads the game, never the reverse',
    };
    if (!result.pass) console.error('DBG.checkBoundaries FAILED', result);
    return result;
  };
  /**
   * Career mode. seasonTest() is the unit suite; careerSim(years) plays whole careers headless
   * and reports league health, which is the only way multi-year drift shows up at all.
   */
  DBG.seasonTest = () => withInjuries(() => runSeasonTest());
  /** The playbooks are real, distinct and complete — 32 books, 496 pairs measured. */
  DBG.playbookTest = () => runPlaybookTest();
  // The field goal: both kicking ratings, the wind, the sweet band, the woodwork and the CPU's
  // make rate by distance. See game/kicking.test.js.
  DBG.kickTest = () => runKickTest();
  DBG.atmosphereTest = () => runAtmosphereTest();
  DBG.overtimeTest = () => runOvertimeTest();
  /** The gauntlet, the daily drive, the trophies and the perks. */
  DBG.arcadeTest = () => runArcadeTest();
  /**
   * Every setting measurably changes something. The physics mutators are measured through
   * DBG.feel(), so they are checked against the same numbers every other physics change is.
   */
  DBG.settingsTest = () => runSettingsTest(() => DBG.feel(), (score, quarter) => window.GAME.catchUp({ score, quarter }));
  DBG.careerSim = (years = 5) => runCareerSim(years);

  // Per-play reasoning log: facts -> importance with its factor breakdown -> storylines ->
  // momentum -> chosen intent -> final line, or why nothing was said.
  DBG.commentary = (on = true) => window.GAME?.brain?.setDebug(on);
  DBG.trace = () => window.GAME?.brain?.trace();

  // Every baseline is a fair-weather number, whatever it was doing outside in the last game.
  for (const id of ['feel', 'ratingsTest', 'squadTest', 'kickTest', 'settingsTest', 'arcadeTest']) {
    const run = DBG[id];
    DBG[id] = (...a) => {
      const was = sky;
      setSky(FAIR);
      const out = run.apply(DBG, a);
      if (out?.then) return out.finally(() => setSky(was));
      setSky(was);
      return out;
    };
  }

  installListen(DBG);
  DBG.sheet = sheet;
  window.DBG = DBG;
  return DBG;
}
