import { SIM } from '../tuning.js';

/**
 * Fixed-timestep loop with interpolated rendering.
 *
 * Physics always advances in exact SIM.DT steps regardless of display refresh rate. That is
 * what makes DBG.feel() a real regression test — the same inputs always produce the same
 * numbers, on a 60Hz laptop or a 165Hz monitor.
 *
 * `render(alpha)` gets the 0..1 blend between the previous and current physics states.
 *
 * `beforeSteps(rawDt)` runs exactly ONCE per displayed frame, before any physics steps. Input
 * polling belongs there: edge-triggered actions like "A was just pressed" must be sampled per
 * frame, not per physics step, or a single button tap would fire in every substep.
 *
 * `afterSteps(rawDt)` runs once per frame AFTER the physics steps — where consuming those input
 * edges belongs, so update() can still read them.
 */
export function createLoop(update, render, beforeSteps, afterSteps) {
  let acc = 0;
  let last = 0;
  let raf = 0;
  let running = false;

  const perf = {
    fps: 0,
    frameMs: 0,
    updateMs: 0,
    drawMs: 0,
    steps: 0,
    _fpsAcc: 0,
    _fpsCount: 0,
  };

  /** Global time scale — F2 slow-mo, and 0 while paused. */
  let timeScale = 1;

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);

    const rawDt = Math.min((now - last) / 1000, SIM.MAX_FRAME);
    last = now;

    perf._fpsAcc += rawDt;
    perf._fpsCount++;
    if (perf._fpsAcc >= 0.25) {
      perf.fps = perf._fpsCount / perf._fpsAcc;
      perf.frameMs = (perf._fpsAcc / perf._fpsCount) * 1000;
      perf._fpsAcc = 0;
      perf._fpsCount = 0;
    }

    acc += rawDt * timeScale;

    if (beforeSteps) beforeSteps(rawDt);

    const tU = performance.now();
    let steps = 0;
    // Cap steps so a long stall can't wedge us in the update loop forever.
    while (acc >= SIM.DT && steps < 8) {
      update(SIM.DT);
      acc -= SIM.DT;
      steps++;
    }
    if (steps === 8) acc = 0;
    perf.steps = steps;
    perf.updateMs = performance.now() - tU;

    // AFTER the steps, so a key edge sampled in beforeSteps survives every substep of the frame
    // and is still readable inside update(). Clearing it any earlier makes it unreadable.
    if (afterSteps) afterSteps(rawDt);

    const tD = performance.now();
    render(acc / SIM.DT);
    perf.drawMs = performance.now() - tD;
  }

  return {
    perf,
    get timeScale() {
      return timeScale;
    },
    set timeScale(v) {
      timeScale = v;
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
