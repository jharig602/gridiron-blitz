import { SQUAD } from '../tuning.js';
import { createGame } from './playstate.js';
import { createSquad, chargeExertion, stateOf, rollInjury } from './squad.js';
import { rosterFor } from '../data/roster.js';
import {
  DIFFICULTIES, QUARTER_LENGTHS, MUTATORS, ASSIST, getSettings, loadSettings,
  setDifficulty, cycleQuarterLength, cycleAssist, toggleMutator, mutatorOn,
  cpuSpeedScale, cpuCatchBonus, quarterSeconds, headScale, everyoneOnFire, autoplayOn,
  SKIES, cycleSky, forcedSky, CROWD_LEVELS, cycleCrowd, crowdVolume,
  hitForceScale, turboDrainScale, fatigueScale, frictionScale, mutatorLine, catchUpOn, toggleCatchUp,
  INJURIES, cycleInjuries, injuryScale, cpuWits,
  CREW_CHOICES, cycleCrew, LIGHTS, cycleLights, tipsOn, toggleTips,
} from './settings.js';

/**
 * `DBG.settingsTest()` — every setting measurably changes something.
 *
 * This is the same rule `DBG.ratingsTest()` enforces for ratings, for the same reason: a menu item
 * whose hook has been deleted still LOOKS like it works. It sits there, it toggles, it saves, and
 * it does nothing. A settings screen full of those is worse than no settings screen.
 *
 * The physics mutators are measured through `DBG.feel()`, the existing headless probe, so they are
 * checked against the same numbers every other physics change is checked against.
 *
 * Like the season suite, this touches REAL settings and real localStorage, so it stashes what the
 * player had and puts it back.
 */
export function runSettingsTest(feel, catchUp = null) {
  const results = [];
  const ok = (name, cond, detail = '') => results.push({ name, pass: !!cond, detail: String(detail) });

  // Stash. Everything below mutates the live settings, and the player did not ask for that.
  const before = JSON.parse(JSON.stringify(getSettings()));
  const restore = () => {
    setDifficulty(before.difficulty);
    while (getSettings().quarterLength !== before.quarterLength) cycleQuarterLength(1);
    while (getSettings().assist !== before.assist) cycleAssist(1);
    if (catchUpOn() !== before.catchUp) toggleCatchUp();
    while (getSettings().crew !== before.crew) cycleCrew(1);
    while (getSettings().lights !== before.lights) cycleLights(1);
    if (tipsOn() !== (before.tips !== false)) toggleTips();
    while (getSettings().injuries !== before.injuries) cycleInjuries(1);
    for (const m of MUTATORS) if (mutatorOn(m.id) !== !!before.mutators[m.id]) toggleMutator(m.id);
  };

  try {
    // Start from a clean, straight game.
    for (const m of MUTATORS) if (mutatorOn(m.id)) toggleMutator(m.id);
    setDifficulty('normal');
    ok('a straight game has no mutators', !MUTATORS.some((m) => mutatorOn(m.id)), '');
    ok('and the mutator line is empty', mutatorLine() === '', mutatorLine());

    const base = feel();

    // --- difficulty ---------------------------------------------------------------------------
    // PRO must be exactly neutral, or every DBG baseline in PROGRESS.md was measured against a
    // game nobody plays.
    setDifficulty('normal');
    ok('PRO leaves the CPU unscaled', cpuSpeedScale() === 1, `${cpuSpeedScale()}`);
    ok('PRO gives the CPU no catch bonus', cpuCatchBonus() === 0, `${cpuCatchBonus()}`);

    setDifficulty('rookie');
    const rookieSpeed = cpuSpeedScale();
    const rookieCatch = cpuCatchBonus();
    setDifficulty('blitz');
    ok('BLITZ makes the CPU faster than ROOKIE', cpuSpeedScale() > rookieSpeed,
      `${rookieSpeed} -> ${cpuSpeedScale()}`);
    ok('BLITZ makes the CPU surer-handed than ROOKIE', cpuCatchBonus() > rookieCatch,
      `${rookieCatch} -> ${cpuCatchBonus()}`);
    ok('every difficulty is reachable', DIFFICULTIES.every((d) => setDifficulty(d.id) === d.id), '');
    setDifficulty('normal');

    // A smarter opponent at every step up, not just a faster one.
    const wits = DIFFICULTIES.map((d) => { setDifficulty(d.id); return cpuWits(); });
    ok('every difficulty thinks harder than the last', wits.every((w, i) => !i || w > wits[i - 1]), wits.join(' < '));
    setDifficulty('normal');
    ok('PRO thinks at exactly one', cpuWits() === 1, `${cpuWits()}`);

    // --- the broadcast, and the tips ------------------------------------------------------------
    const crewsSeen = new Set(CREW_CHOICES.map(() => cycleCrew(1)));
    ok('every crew can be picked', crewsSeen.size === CREW_CHOICES.length, [...crewsSeen].join());
    const lightsSeen = new Set(LIGHTS.map(() => cycleLights(1)));
    ok('every kickoff time can be picked', lightsSeen.size === LIGHTS.length, [...lightsSeen].join());
    const skies = new Set(SKIES.map(() => { const s = cycleSky(1); return `${s}:${forcedSky()}`; }));
    ok('every kind of weather can be picked, and REAL forces none', skies.size === SKIES.length && skies.has('auto:null'), [...skies].join());
    const crowds = CROWD_LEVELS.map(() => { cycleCrowd(1); return crowdVolume(); });
    ok('the crowd can be turned down and off', crowds.includes(0) && crowds.includes(1), crowds.join());
    const tips = tipsOn();
    ok('tips can be turned off and on', toggleTips() === !tips && toggleTips() === tips, '');

    // --- injuries -----------------------------------------------------------------------------
    {
      // A steady 10% roll: OFF must never hurt anybody with it, BRUTAL must hurt more than ON.
      const count = () => {
        let n = 0;
        let i = 0;
        const squad = createSquad([rosterFor(0), rosterFor(1)]);
        for (const p of rosterFor(0).players) if (rollInjury(squad, 0, p, 40, () => (i++ * 0.6180339) % 1)) n++;
        return n;
      };
      const at = {};
      for (let k = 0; k < INJURIES.length; k++) { at[getSettings().injuries] = count(); cycleInjuries(1); }
      ok('INJURIES OFF means nobody is ever hurt', at.off === 0, `${at.off}`);
      ok('BRUTAL hurts more people than ON', at.brutal > at.on && at.on > 0, `${at.on} -> ${at.brutal}`);
      while (getSettings().injuries !== 'on') cycleInjuries(1);
      ok('and it is ON by default at a scale of one', injuryScale() === 1, `${injuryScale()}`);
    }

    // --- quarter length -----------------------------------------------------------------------
    const startQ = quarterSeconds();
    cycleQuarterLength(1);
    ok('quarter length changes', quarterSeconds() !== startQ, `${startQ} -> ${quarterSeconds()}`);
    ok('and only to a listed value', QUARTER_LENGTHS.includes(quarterSeconds()), `${quarterSeconds()}`);
    ok('a new game starts on that clock', createGame(0).clock === quarterSeconds(),
      `${createGame(0).clock} vs ${quarterSeconds()}`);
    while (quarterSeconds() !== startQ) cycleQuarterLength(1);
    ok('cycling wraps back round', quarterSeconds() === startQ, `${quarterSeconds()}`);

    // --- autoplay -----------------------------------------------------------------------------
    while (getSettings().assist !== 'off') cycleAssist(1);
    ok('autoplay is off by default', !autoplayOn(), '');
    cycleAssist(1);
    ok('and can be turned on', autoplayOn(), getSettings().assist);
    ok('every assist level is reachable', ASSIST.length >= 2, `${ASSIST.length}`);
    while (getSettings().assist !== 'off') cycleAssist(1);

    // --- catch-up ------------------------------------------------------------------------------
    // The hook is a closure over the live score in main.js, so it is handed in as a probe.
    if (catchUp) {
      if (!catchUpOn()) toggleCatchUp();
      const down17 = catchUp([0, 17], 2);
      ok('CATCH-UP helps the side that is behind', down17[0] > 0.9, down17.join(' / '));
      ok('...and never touches the leader', down17[1] === 0, down17.join(' / '));
      ok('...and does nothing in a one-score game', catchUp([0, 3], 2)[0] === 0, catchUp([0, 3], 2).join(' / '));
      ok('...and pulls harder in the fourth', catchUp([0, 17], 4)[0] > down17[0], catchUp([0, 17], 4).join(' / '));
      toggleCatchUp();
      ok('and it can be turned off', catchUp([0, 17], 4)[0] === 0, '');
      toggleCatchUp();
    }

    // --- the mutators, each measured -----------------------------------------------------------
    // ROCKET HITS: bodies fly further.
    toggleMutator('rocketHits');
    ok('ROCKET HITS scales hit force', hitForceScale() > 1.5, `${hitForceScale()}`);
    const rocket = feel();
    ok('ROCKET HITS actually throws people further',
      rocket.knockbackDist > base.knockbackDist * 1.4,
      `${base.knockbackDist} -> ${rocket.knockbackDist}`);
    toggleMutator('rocketHits');

    // ICE RINK: nobody stops.
    toggleMutator('iceField');
    ok('ICE RINK cuts friction', frictionScale() < 0.5, `${frictionScale()}`);
    const ice = feel();
    ok('ICE RINK actually makes them slide',
      ice.stopDist > base.stopDist * 1.5, `${base.stopDist} -> ${ice.stopDist}`);
    toggleMutator('iceField');

    // INFINITE TURBO: the meter never moves.
    toggleMutator('infiniteTurbo');
    ok('INFINITE TURBO zeroes the drain', turboDrainScale() === 0, `${turboDrainScale()}`);
    const turbo = feel();
    ok('INFINITE TURBO actually keeps the meter up',
      turbo.turboSeconds > base.turboSeconds * 2, `${base.turboSeconds}s -> ${turbo.turboSeconds}s`);
    toggleMutator('infiniteTurbo');

    // IRON MEN: exertion costs nothing.
    toggleMutator('noFatigue');
    ok('IRON MEN zeroes fatigue', fatigueScale() === 0, `${fatigueScale()}`);
    {
      const squad = createSquad([rosterFor(0), rosterFor(1)]);
      const p = rosterFor(0).offense[4];
      const st = stateOf(squad, 0, p);
      const full = st.fatigue;
      chargeExertion(squad, 0, p, 60, 100);
      ok('IRON MEN actually stops anybody tiring', stateOf(squad, 0, p).fatigue === full,
        `${full} -> ${stateOf(squad, 0, p).fatigue}`);
    }
    toggleMutator('noFatigue');
    {
      const squad = createSquad([rosterFor(0), rosterFor(1)]);
      const p = rosterFor(0).offense[4];
      const full = stateOf(squad, 0, p).fatigue;
      chargeExertion(squad, 0, p, 60, 100);
      ok('and without it they still do', stateOf(squad, 0, p).fatigue < full,
        `${full} -> ${stateOf(squad, 0, p).fatigue}`);
    }

    // BIG HEADS and EVERYONE ON FIRE are presentation, so the accessor IS the hook.
    ok('BIG HEADS is off by default', headScale() === 1, `${headScale()}`);
    toggleMutator('bigHeads');
    ok('BIG HEADS scales the head', headScale() > 1.5, `${headScale()}`);
    toggleMutator('bigHeads');

    ok('EVERYONE ON FIRE is off by default', !everyoneOnFire(), '');
    toggleMutator('alwaysOnFire');
    ok('EVERYONE ON FIRE reads as on', everyoneOnFire(), '');
    toggleMutator('alwaysOnFire');

    // --- the screen tells the truth ------------------------------------------------------------
    toggleMutator('bigHeads');
    toggleMutator('iceField');
    ok('the mutator line names what is on',
      mutatorLine().includes('BIG HEADS') && mutatorLine().includes('ICE RINK'), mutatorLine());
    toggleMutator('bigHeads');
    toggleMutator('iceField');

    // Every mutator in the list must be one this suite actually measured. A new one added without
    // a test is exactly the decoration this file exists to prevent.
    const measured = new Set(['bigHeads', 'rocketHits', 'infiniteTurbo', 'noFatigue', 'alwaysOnFire', 'iceField']);
    ok('every mutator in the menu is covered here',
      MUTATORS.every((m) => measured.has(m.id)),
      MUTATORS.filter((m) => !measured.has(m.id)).map((m) => m.id).join(',') || 'all covered');

    // --- and the straight game is unchanged ----------------------------------------------------
    // The most important assertion in the file: with everything back off, the game measures
    // EXACTLY the numbers recorded in PROGRESS.md. A settings system that leaves a residue is a
    // settings system that quietly rebalances the game for everybody.
    const after = feel();
    ok('a straight game measures exactly as it did before',
      after.knockbackDist === base.knockbackDist && after.stopDist === base.stopDist
      && after.turboSeconds === base.turboSeconds,
      `${base.knockbackDist}/${base.stopDist}/${base.turboSeconds} vs ${after.knockbackDist}/${after.stopDist}/${after.turboSeconds}`);

    // Clearing the saved settings must actually reset them — it did not, and "get back to normal"
    // silently kept whatever was set.
    toggleMutator('rocketHits');
    setDifficulty('blitz');
    const savedRaw = (() => { try { return window.localStorage.getItem('gridiron.settings'); } catch { return null; } })();
    try { window.localStorage.removeItem('gridiron.settings'); } catch { /* nothing to restore */ }
    loadSettings();
    ok('loading with nothing saved returns to the defaults',
      !mutatorOn('rocketHits') && cpuSpeedScale() === 1 && !autoplayOn(),
      `rocket=${mutatorOn('rocketHits')} cpu=${cpuSpeedScale()} auto=${autoplayOn()}`);
    ok('and the straight game measures right again',
      feel().knockbackDist === base.knockbackDist,
      `${base.knockbackDist} vs ${feel().knockbackDist}`);
    try { if (savedRaw != null) window.localStorage.setItem('gridiron.settings', savedRaw); } catch { /* fine */ }
  } finally {
    restore();
    loadSettings();
  }

  const fails = results.filter((r) => !r.pass);
  const out = { pass: fails.length === 0, passed: results.length - fails.length, total: results.length, fails, results };
  if (fails.length) console.error('DBG.settingsTest FAILED', fails);
  else console.log(`DBG.settingsTest: all ${results.length} checks pass`);
  return out;
}
