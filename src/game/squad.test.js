import { SQUAD, HIT, PLAYAI } from '../tuning.js';
import { rosterFor, setRosterProvider } from '../data/roster.js';
import {
  createSquad, activePlayer, chooseLineup, endOfPlay, chargeExertion,
  fatigueMult, rollInjury, stateOf, lostToday,
} from './squad.js';

/**
 * FATIGUE, INJURIES AND SUBSTITUTION.
 *
 * The load-bearing claims, each asserted against the real functions rather than the data:
 *   - a starter who plays every snap actually tires,
 *   - sitting out actually recovers him,
 *   - a winded man is actually replaced, and by somebody fresher,
 *   - an injured man is replaced immediately regardless of anybody's wind,
 *   - Iron Man really is immune,
 *   - and none of this ever writes to the cached roster.
 *
 * That last one is the quiet killer: rosters are cached for the whole session, so a single stray
 * write would leave a team permanently exhausted in every later game, and it would look like bad
 * balance rather than a bug.
 *
 * Run with `DBG.squadTest()`.
 */

/**
 * Fatigue, injuries and substitution, asserted against the GENERATED league.
 *
 * Borrows the roster provider so a live career cannot change what this measures — see the same
 * pattern in ratings.test.js and season/tests.js.
 */
export function runSquadTest(state) {
  const borrowed = setRosterProvider(null);
  try {
    return squadAssertions(state);
  } finally {
    setRosterProvider(borrowed);
  }
}

function squadAssertions(state) {
  const results = [];
  const check = (name, pass, detail = '') => results.push({ name, pass: !!pass, detail });

  const rosters = [rosterFor(0), rosterFor(1)];
  const squad = createSquad(rosters);
  const slot = 4;                       // the running back
  const chart = rosters[0].offenseDepth[slot];
  const starter = chart[0];
  const backup = chart[1];

  // --- depth ---------------------------------------------------------------------------------
  check('every slot has a backup',
    rosters[0].offenseDepth.every((c) => c.length >= 2) && rosters[0].defenseDepth.every((c) => c.length >= 2),
    `${rosters[0].offenseDepth.length} offensive slots`);
  check('a roster is 42 players', rosters[0].players.length === 42, `${rosters[0].players.length}`);
  check('backups are marked', rosters[0].players.filter((p) => p.backup).length === 28,
    `${rosters[0].players.filter((p) => p.backup).length} backups`);
  check('the starter outranks his backup on average',
    rosters[0].offenseDepth.filter((c) => c[0].overall >= c[1].overall).length >= 5,
    `${rosters[0].offenseDepth.filter((c) => c[0].overall >= c[1].overall).length}/7 slots`);
  check('surnames are still unique across the deeper roster',
    new Set(rosters[0].players.map((p) => p.name.last)).size === rosters[0].players.length, '');

  // --- fatigue drains ------------------------------------------------------------------------
  {
    const onField = new Set([starter]);
    const before = stateOf(squad, 0, starter).fatigue;
    for (let i = 0; i < 5; i++) endOfPlay(squad, 0, onField);
    const after = stateOf(squad, 0, starter).fatigue;
    check('playing every snap tires a starter', after < before - 20,
      `${before.toFixed(0)} -> ${after.toFixed(0)} over 5 snaps`);

    const benchAfter = stateOf(squad, 0, backup).fatigue;
    check('…while the man on the bench recovers', benchAfter >= SQUAD.MAX - 0.01,
      `backup at ${benchAfter.toFixed(0)}`);
  }

  // --- resting recovers ------------------------------------------------------------------------
  {
    const st = stateOf(squad, 0, starter);
    const low = st.fatigue;
    const empty = new Set();
    for (let i = 0; i < 3; i++) endOfPlay(squad, 0, empty);
    check('sitting out recovers wind', st.fatigue > low + 20,
      `${low.toFixed(0)} -> ${st.fatigue.toFixed(0)} over 3 plays off`);
  }

  // --- exertion costs more than standing around -------------------------------------------------
  {
    const s2 = createSquad([rosterFor(0), rosterFor(1)]);
    const a = rosterFor(0).offenseDepth[4][0];
    const b = rosterFor(0).offenseDepth[0][0];
    chargeExertion(s2, 0, a, 45, 80);   // carried it 45 yards on full turbo
    chargeExertion(s2, 0, b, 2, 0);     // stood on the line
    check('working hard costs more wind than standing still',
      stateOf(s2, 0, a).fatigue < stateOf(s2, 0, b).fatigue - 3,
      `runner ${stateOf(s2, 0, a).fatigue.toFixed(0)} vs lineman ${stateOf(s2, 0, b).fatigue.toFixed(0)}`);
  }

  // --- being tired actually costs performance ---------------------------------------------------
  check('fresh players carry no penalty', fatigueMult(SQUAD.MAX) === 1, '');
  // Asserted against the tuning rather than a literal, so retuning MAX_PENALTY does not fail a
  // test that is really only claiming "being winded costs you something real".
  check('winded players are slower',
    fatigueMult(0) <= 1 - SQUAD.MAX_PENALTY * 0.9 && fatigueMult(0) > 0.6,
    `${fatigueMult(0).toFixed(3)}x at empty (MAX_PENALTY ${SQUAD.MAX_PENALTY})`);
  check('the penalty ramps rather than snapping on',
    fatigueMult(SQUAD.FRESH_UNTIL) === 1 && fatigueMult(SQUAD.FRESH_UNTIL - 20) < 1,
    'no penalty until FRESH_UNTIL');

  // --- substitution on fatigue ------------------------------------------------------------------
  {
    const s3 = createSquad([rosterFor(0), rosterFor(1)]);
    const st = stateOf(s3, 0, rosterFor(0).offenseDepth[slot][0]);
    st.fatigue = 10;                                  // exhausted
    const changes = chooseLineup(s3, 0);
    const sub = changes.find((c) => c.unit === 'offense' && c.slot === slot);
    check('a winded starter is replaced', !!sub, sub ? `${sub.off.name.last} -> ${sub.on.name.last}` : 'NO SUB');
    check('…and the man who comes on is fresher',
      !sub || stateOf(s3, 0, sub.on).fatigue > stateOf(s3, 0, sub.off).fatigue, '');
    check('…and the field reflects it',
      activePlayer(s3, 0, 'offense', slot) === rosterFor(0).offenseDepth[slot][1], '');
  }

  // --- no pointless substitution ----------------------------------------------------------------
  {
    const s4 = createSquad([rosterFor(0), rosterFor(1)]);
    const cur = rosterFor(0).offenseDepth[slot][0];
    const bk = rosterFor(0).offenseDepth[slot][1];
    stateOf(s4, 0, cur).fatigue = 40;                 // below SUB_AT
    stateOf(s4, 0, bk).fatigue = 45;                  // but barely fresher
    const changes = chooseLineup(s4, 0);
    check('a barely-fresher backup does NOT come on',
      !changes.some((c) => c.slot === slot && c.unit === 'offense'),
      `margin ${SQUAD.SUB_MARGIN} required`);
  }

  // --- injury ------------------------------------------------------------------------------------
  {
    const s5 = createSquad([rosterFor(0), rosterFor(1)]);
    const victim = rosterFor(0).offenseDepth[slot][0];
    const always = () => 0;                            // every roll succeeds
    const inj = rollInjury(s5, 0, victim, SQUAD.INJURY_FORCE * 2, always);
    check('a heavy hit can injure', !!inj, `${inj}`);
    check('…and he is out for at least a play', stateOf(s5, 0, victim).outFor >= 1,
      `${stateOf(s5, 0, victim).outFor} plays`);

    const changes = chooseLineup(s5, 0);
    check('an injured starter is replaced immediately',
      changes.some((c) => c.unit === 'offense' && c.slot === slot), '');

    // And he comes back.
    const st = stateOf(s5, 0, victim);
    const need = st.outFor;
    for (let i = 0; i < need; i++) endOfPlay(s5, 0, new Set());
    check('…and returns once the count expires', st.outFor === 0 && st.injury === null,
      `back after ${need} plays`);
  }

  // --- done for the day, and the next man up -------------------------------------------------------
  {
    const sx = createSquad([rosterFor(0), rosterFor(1)]);
    const chart = rosterFor(0).offenseDepth[slot];
    rollInjury(sx, 0, chart[0], SQUAD.INJURY_FORCE * 2, () => 0);
    check('the worst injury ends his day', stateOf(sx, 0, chart[0]).injury === 'out', '');
    for (let i = 0; i < 40; i++) endOfPlay(sx, 0, new Set());
    check('…and he does not come back', stateOf(sx, 0, chart[0]).outFor > 0, '');
    check('…and the game knows who it lost', lostToday(sx, 0).length === 1 && lostToday(sx, 0)[0].games >= 1, '');
    chooseLineup(sx, 0);
    check('the second string comes on, not the third', activePlayer(sx, 0, 'offense', slot) === chart[1], '');

    const sy = createSquad([rosterFor(0), rosterFor(1)]);
    stateOf(sy, 0, chart[0]).fatigue = 10;
    chooseLineup(sy, 0);
    stateOf(sy, 0, chart[0]).fatigue = 100;
    chooseLineup(sy, 0);
    check('a rested starter takes his job back', activePlayer(sy, 0, 'offense', slot) === chart[0], '');
  }

  // --- a light hit never injures ------------------------------------------------------------------
  {
    const s6 = createSquad([rosterFor(0), rosterFor(1)]);
    const v = rosterFor(0).offenseDepth[slot][0];
    check('a light hit never injures anybody',
      rollInjury(s6, 0, v, SQUAD.INJURY_FORCE - 1, () => 0) === null, '');
  }

  // --- Iron Man ------------------------------------------------------------------------------------
  {
    const s7 = createSquad([rosterFor(0), rosterFor(1)]);
    const iron = rosterFor(0).players.find((p) => p.traits?.includes('Iron Man'))
      || rosterFor(1).players.find((p) => p.traits?.includes('Iron Man'));
    if (iron) {
      const team = rosterFor(0).players.includes(iron) ? 0 : 1;
      check('Iron Man cannot be injured',
        rollInjury(s7, team, iron, SQUAD.INJURY_FORCE * 5, () => 0) === null,
        `${iron.name.last}`);
    } else {
      check('Iron Man cannot be injured', true, '(no Iron Man in these two rosters)');
    }
  }

  // --- THE QUIET KILLER: squad state must never touch the cached roster ---------------------------
  {
    const before = JSON.stringify(rosterFor(0).offenseDepth[slot][0]);
    const s8 = createSquad([rosterFor(0), rosterFor(1)]);
    const p = rosterFor(0).offenseDepth[slot][0];
    stateOf(s8, 0, p).fatigue = 3;
    rollInjury(s8, 0, p, SQUAD.INJURY_FORCE * 3, () => 0);
    for (let i = 0; i < 5; i++) endOfPlay(s8, 0, new Set([p]));
    const after = JSON.stringify(rosterFor(0).offenseDepth[slot][0]);
    check('fatigue and injury never write to the cached roster', before === after,
      'a stray write would leave a team exhausted in every later game');

    // And a brand-new squad over the same roster starts fresh.
    const s9 = createSquad([rosterFor(0), rosterFor(1)]);
    check('a new game starts with fresh legs',
      stateOf(s9, 0, p).fatigue === SQUAD.MAX && stateOf(s9, 0, p).outFor === 0,
      `${stateOf(s9, 0, p).fatigue}`);
  }

  // --- the two deadlocks that made plays run forever -------------------------------------------
  //
  // Both were found by instrumenting an actual stall rather than by tuning: sustained contact
  // never resolving into a tackle, and the option quarterback freezing on a fixed target point.
  // Guarded here because neither would announce itself — the symptom is just "plays feel long".
  {
    check('sustained contact resolves into a tackle',
      HIT.WRAP_TIME > 0 && HIT.WRAP_TIME < 2,
      `WRAP_TIME ${HIT.WRAP_TIME}s — without this, a stagger loop keeps carrier and tackler `
      + 'welded at one contact radius until the 12-second valve fires');
    check('the wrap tackle is never a highlight',
      HIT.WRAP_FORCE < HIT.BIG_FORCE,
      `WRAP_FORCE ${HIT.WRAP_FORCE} must stay under BIG_FORCE ${HIT.BIG_FORCE}`);
    check('a quarterback who keeps it on a run eventually takes off',
      PLAYAI.QB_KEEP_AFTER > 0 && PLAYAI.QB_KEEP_AFTER < 3,
      `QB_KEEP_AFTER ${PLAYAI.QB_KEEP_AFTER}s — otherwise a failed handoff leaves him standing `
      + 'on the mesh point holding the ball');
  }

  const passed = results.filter((r) => r.pass).length;
  const out = { pass: passed === results.length, passed, total: results.length, fails: results.filter((r) => !r.pass), results };
  if (!out.pass) console.error('DBG.squadTest FAILED', out.fails);
  return out;
}
