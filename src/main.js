import { VIEW_W, VIEW_H, FIELD, HIT, BALL, RULES, PLAYAI, SIM, MOVE, FIRE, CELEB, SQUAD, SEASON, KICK, SPRITE, COMMENTARY, CATCHUP, LATE, MOVES, BOOT, FUMBLE, WEATHER, DAILY, GAUNTLET, STADIUM } from './tuning.js';
import { clamp } from './core/mathx.js';
import { stream } from './core/rng.js';
import { createLoop } from './core/loop.js';
import {
  attachInput, pollInput, pad, keyPressed, keyHeld, anyKeyPressed, onHotkey, clearPressed, NULL_PAD,
  setPadSplit, useMenuButtons, onPad, labelFor, legend, capturing,
} from './core/input.js';
import { loadBindings } from './core/bindings.js';
import { createControlsUI, updateControlsUI, drawControlsUI } from './ui/controls.js';
import {
  attachTouch, applyTouch, drawTouchControls, setTouchLayout,
  registerTapZones, consumeTap, consumePause, consumeAimDrag, addTapZone, consumeTapOn, isTouchEnabled, setTouchEnabled,
} from './core/touch.js';
import { createCamera } from './core/camera.js';
import {
  drawShadow, drawTrail, drawPlayer, drawBall, drawReceiverIcon, sortForPainter,
  drawFire, updateFireFx, drawImpactBurst, boldText, roundRect,
  updateViewFx, ballVisual,
} from './core/draw.js';
import * as audio from './core/audio.js';
import { createCrowd, react, stepCrowd } from './game/crowd.js';
import { createHeat } from './game/fire.js';
import { makePlayer, beginStep, syncDraw, resetPlayer } from './game/entities.js';
import { updatePlayer } from './game/physics.js';
import { sky, setSky, stepSky, forecast, forecastFor, skyWords, windiness, LAST_WEEK, FAIR } from './game/weather.js';
import { day, startDay, stepDay, slotFor, isDark, KICKOFFS } from './game/daylight.js';
import { resolveContacts, resolveLateHits } from './game/hits.js';
import { createCoach } from './game/coach.js';
import { drawLens } from './gl/lens.js';
import { drawField, drawFalling } from './game/field.js';
import { drawGoalpost, drawWindRibbons, GOALPOST_YS } from './game/stadium.js';
import { perkSpeed, perkStreak, setPerks, clearPerks } from './game/perks.js';
import { makeBall, attachTo, throwTo, pitchTo, shakeLoose, killBall, updateBall, syncBallDraw, fumbleChance } from './game/ball.js';
import {
  offenseSpots, defenseSpots,
  OFFENSE_SET, DEFENSE_SET, FG_SET, FG_BLOCK_SET,
  KICKOFF_SET, KICKOFF_RETURN_SET, PUNT_SET, PUNT_RETURN_SET, RETURN_WALL, KICK_SLOT,
  CATEGORIES, DEF_CATEGORIES, playsIn, defPlaysIn, PLAYS, DEF_PLAYS,
} from './game/formations.js';
import {
  createGame, newDrive, spotBall, turnover, scoreTouchdown, scoreSafety,
  tickClock, tickPlayClock, toGo, applyBoundary, quarterExpiring, toHash, chargeRunoff,
  startOvertime, overtimeOver, overtimeMove, nextScoreWins, clockMatters,
} from './game/playstate.js';
import { makeBrain, driveOffense, assignRoutes, assignBlocks, shedBlocks } from './game/offense.js';
import { makeDefBrain, driveDefense, assignDefense, assignZones } from './game/defense.js';
import { drawHud, drawBooth } from './ui/hud.js';
import { createOpening, stepOpening, openingCam, drawOpening } from './ui/opening.js';
import {
  initAnnouncer, announce, tickAnnouncer, stopAnnouncer, setAnnouncer, isAnnouncerOn, boothInfo,
  feed as announcerFeed, stats as announcerStats, resetStats as resetAnnouncerStats,
  speakLines, narrate, converse, wrapUp, boothQuiet, resumeTalk, clearBooth, seatCrew,
  resetSpokenHistory,
} from './game/announcer.js';
import { isSpeaking, mouthOpen } from './game/speech.js';
import { numberWord, yardsWord, loadPhrases, savePhrases } from './data/phrasebook.js';
import { onAir, CREWS } from './data/crews.js';
import { toggleFullscreen, showFullscreenButton } from './core/fullscreen.js';
import { createTape } from './gl/replay.js';
import { createStudio } from './gl/studio.js';
import { makeReel } from './gl/newsreel.js';
import { setAdult, adultLevel, adultLabel, setEvening } from './commentary/generator.js';
import { createCommentary } from './commentary/index.js';
import { buildHalftime } from './commentary/halftime.js';
import { updateTips, clearTip } from './ui/tips.js';
import { paceOf } from './season/club.js';
import { drawGoalSheet, drawToasts, stepToasts } from './ui/goals.js';
import { boxScore, buildPostgame } from './commentary/postgame.js';
import { postgameCam, drawPostgame } from './ui/postgame.js';
import './data/ghosts.js';
import { TEAMS as ALL_TEAMS, TEAMS as TEAMS_ALL, randomTeam, kitFor } from './data/teams.js';
import { rosterFor, leagueOveralls } from './data/roster.js';
import { massOf } from './data/bodies.js';
import { kickerFor, madeUpSeason } from './data/kickers.js';
import {
  planKick, rollWind, swayAt, strike, stepBall, judgeCrossing, cpuKick, rangeOf, GOAL_X, GOAL_Y,
  claimFor, jinxed,
} from './game/kicking.js';
import { planBoot, landing, bootAt, pullOf, outcomeOf, cpuBoot } from './game/boot.js';
import {
  loadSettings, getSettings, forcedSky, crowdVolume, headScale, everyoneOnFire, quarterSeconds, cpuSpeedScale, mutatorLine, autoplayOn, catchUpOn,
} from './game/settings.js';
import { applyRatings, bestReturner, returnSpeedOf } from './data/ratings.js';
import { createSquad, activePlayer, chooseLineup, endOfPlay, chargeExertion, chargeWind, fatigueMult, rollInjury, stateOf, takeEvents, squadReport, nextManUp, lostToday } from './game/squad.js';
import * as arcade from './arcade/index.js';
import { current as gauntletRun, start as startGauntlet, unlockedGhosts } from './arcade/gauntlet.js';
import { brag, dayKey as arcadeDay, today as dailyToday, streak as dailyStreak } from './arcade/daily.js';
import { TROPHIES, trophyCount } from './arcade/trophies.js';
import { createArcadeUI, updateArcade, drawArcade, drawVerdict } from './ui/arcade.js';
import { createLockIn, dropLockIn, stepLockIn, drawLockIn } from './ui/lockin.js';
import { createSelectState, updateTeamSelect, drawTeamSelect } from './ui/teamselect.js';
import { createTitleState, updateTitle, drawTitle } from './ui/title.js';
import { createSeasonUI, updateSeasonUI, drawSeasonUI } from './ui/season.js';
import { careerToFile, careerFromFile } from './ui/careerfile.js';
import { createSettingsUI, updateSettingsUI, drawSettingsUI } from './ui/settings.js';
import * as season from './season/index.js';
import { PHASE } from './season/league.js';
import { installDebug } from './debug/dbg.js';
import { scene3d, sizeScene, drawBackdrop, watchSpeed } from './gl/index.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
/**
 * The game thinks in 1280 x 720 and always will — touch, HUD and projection all depend on it. The
 * canvas underneath is as sharp as the screen it is on: `pixelScale` real pixels to each of those.
 */
let pixelScale = 1;
function fitCanvas() {
  const css = canvas.getBoundingClientRect().width || VIEW_W;
  pixelScale = clamp((css * (window.devicePixelRatio || 1)) / VIEW_W, 1, 2);
  const w = Math.round(VIEW_W * pixelScale);
  const h = Math.round(VIEW_H * pixelScale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  pixelScale = w / VIEW_W;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const rnd = stream('m2-game');
const rand = () => rnd.next();

/** The two teams in this game, as indices into the league. */
const matchup = [0, 31];
const TEAMS = [ALL_TEAMS[matchup[0]], ALL_TEAMS[matchup[1]]];

/** Swap in a different matchup and repaint everything that depends on team colour. */
export function setMatchup(homeIdx, awayIdx) {
  matchup[0] = homeIdx;
  matchup[1] = awayIdx;
  TEAMS[0] = ALL_TEAMS[homeIdx];
  TEAMS[1] = ALL_TEAMS[awayIdx];
  state.teams = TEAMS;
  state.matchup = matchup;
  // Fresh legs and a clean injury sheet. Squad state is PER GAME — rosters are static and
  // cached, so fatigue must never live on them or a team stays exhausted three games later.
  state.squad = createSquad([rosterFor(homeIdx), rosterFor(awayIdx)]);
  state.injuryCard = null;
}

export const state = {
  tape: createTape(),
  /** The computer sideline's notebook. Made here as well as at kickoff: a call is made while the page loads. */
  coach: createCoach(),
  time: 0,
  cam: createCamera(),
  game: createGame(0),
  ball: makeBall(),

  teams: TEAMS,
  offense: [],
  defense: [],
  entities: [],
  eligibles: [],
  events: [],
  ballEvents: [],

  /** The entity the human is driving right now. */
  player: null,
  humanTeam: 0,
  onDefense: false,

  /**
   * THE SEATS — one per human at the keyboard.
   *
   * Slot 0 is always a person. Slot 1 is only `active` in two-player, and when it is not, that
   * team is driven by the AI exactly as before. Everything a human needs to hold PER PERSON
   * lives here rather than on `state`: which entity he is driving, whether he is on defense,
   * whether he is in throw mode and how long he has held the button.
   *
   * `state.player` remains an alias for seat 0's entity. Twenty-odd call sites read it — the
   * camera, the HUD, god mode, the hit reactions — and none of them care that a second person
   * exists, so they were left alone rather than churned.
   */
  seats: [
    { slot: 0, team: 0, player: null, onDefense: false, throwMode: false, charge: 0, chargeSlot: -1, active: true, pitchLive: false, pitchTarget: null },
    { slot: 1, team: 1, player: null, onDefense: false, throwMode: false, charge: 0, chargeSlot: -1, active: false, pitchLive: false, pitchTarget: null },
  ],
  /** True once the second seat is in use. Set from the team-select screen. */
  twoPlayer: false,
  /** 'solo' | 'versus' | 'coop' — how many seats and whose side they are on. */
  seatMode: 'solo',
  throwMode: false,
  charge: 0,
  chargeSlot: -1,

  hitstop: 0,
  flash: 0,
  combo: 0,
  comboT: 0,
  bestHit: 0,
  /** Which calls have been made on this play, so the booth does not tell the same play twice. */
  told: new Set(),
  hits: 0,
  spinBreaks: 0,

  banner: '',
  bannerT: 0,

  pickingDefense: false,
  homeColor: TEAMS[0].endzone,
  awayColor: TEAMS[1].endzone,
  firstDownY: RULES.DRIVE_START_Y + FIELD.FIRST_DOWN,

  showOverlay: false,
  showHitboxes: false,
  godMode: false,
  /** When true the AI drives the human's player too — see DBG.autopilot(). */
  autopilot: false,
  paused: false,

  matchup,
  /** Live per-game fatigue, injuries and lineups. See game/squad.js. */
  squad: createSquad([rosterFor(0), rosterFor(31)]),
  /** Extra-point timing kick. See startPat(). */
  pat: { active: false, pos: 0, dir: 1, result: null, t: 0, team: 0 },
  /** Crowd excitement, 0..1 — drives both the noise bed and the stands animation. */
  hype: 0.3,
  crowdFlash: 0,
  crowd: createCrowd(),
  /** Option pitch availability, set every frame by updateBallExchange(). */
  pitchLive: false,
  pitchTarget: null,
  /** Expanding shockwave rings at monster-hit impact points. */
  bursts: [],
  /** Seconds of REAL time left in a slow-motion moment. */
  slowmoT: 0,
  /** 'title' | 'mode' | 'saves' | 'select' | 'season' | 'game' */
  screen: 'title',
  select: createSelectState(),
  title: createTitleState(),
  /** Career mode. Null unless a season is running — see season/index.js. */
  seasonUI: null,
  careerMode: false,
  /** Set while a league fixture is being played, so the final whistle reports back. */
  careerGame: null,
  pickingCareerTeam: false,
  /** 'solo' | 'coop' | 'rival' — what kind of career the franchise grid is being used for. */
  careerType: 'solo',
  mode: { index: 0 },
  /** The save picker's cursor and its two-step delete confirmation. */
  saves: { index: 0, confirmDelete: -1, confirmT: 0 },
  /** The settings screen's cursor, and which door it was opened from. */
  settings: { index: 1, from: 'mode' },
  /** The controller page. See ui/controls.js. */
  controls: createControlsUI(),
  pauseIndex: 0,
  /** This week's goals reached in this game: which, and the ones still to be shown. */
  /** Field goals tried in this game, by side, as yards: minus for a miss. And each side's season before it. */
  kicks: [[], []],
  kickYear: [null, null],
  goalsHit: new Set(),
  toasts: [],
  goalsPaid: null,
  /** Swallows input briefly after a screen change — see setScreen(). */
  inputCooldown: 0,
};

// ---------------------------------------------------------------------------------------------
// Team select
// ---------------------------------------------------------------------------------------------

const navLatch = {};
function edge(name, down) {
  const was = navLatch[name];
  navLatch[name] = down;
  return down && !was;
}

function updateTitleScreen(dt) {
  const p = pad(0);
  const p2 = pad(1);
  const keys = {
    confirm: !screenBusy() && (p.startPressed || p.aPressed || p2.startPressed || p2.aPressed),
    // ANY key starts it. A title screen that only answers to one key is a title screen people
    // stare at wondering whether the game has hung.
    any: anyKeyPressed(),
  };
  consumeEdges(p);
  consumeEdges(p2);

  const action = updateTitle(state.title, dt, keys, rand, state, setMatchup);
  if (!action) return;
  setScreen('mode');
  state.mode.index = 0;
  audio.blip(720, 0.1, 0.18);
  audio.roar(0.7);
}

/**
 * Career mode's screens, and the two things only `main.js` can do for them: start a real game,
 * and leave.
 */
/**
 * Change screens, and swallow input for a moment.
 *
 * A screen that opens another screen hands it the very keypress that opened it: the update loop
 * runs two 1/120 substeps a frame, so substep 1 switches to the new screen and substep 2 runs it
 * with the button still down. NEW CAREER did this — it opened the franchise grid, picked a team,
 * opened the season hub and started that team's first game, all from one press of ENTER.
 *
 * The cooldown is short enough to be invisible and long enough to outlast one frame's substeps.
 */
function setScreen(name) {
  state.lockIn = null;
  // Nothing a gauntlet or a daily drive changed may outlive it.
  if (!['game', 'settings', 'controls'].includes(name)) arcade.leave();
  state.screen = name;
  state.inputCooldown = 0.12;
  // Whatever was under the thumbs in the game is not there any more.
  if (name !== 'game') setTouchLayout('none');
}

/**
 * One logical button from a pad edge and any number of keyboard edges.
 *
 * BOTH sources are read every time, deliberately without short-circuiting. `padEdge || keyPressed(k)`
 * looks equivalent and is not: when the pad edge is set, `keyPressed` is never called, so the KEY
 * edge is left sitting in the pressed set and fires again on the next update substep. A 60Hz frame
 * runs two of those, so one press ran its action twice — and a toggle turned itself straight back
 * off, which is exactly what "I press offer and nothing happens" looked like on the trade screen.
 *
 * Consume everything, then decide.
 */
function button(padEdge, ...codes) {
  let key = false;
  for (const c of codes) if (keyPressed(c)) key = true;
  return !!padEdge || key;
}

/**
 * GOING BACK. Every screen in the game answers to the same four things: the button in the top left
 * corner, BACKSPACE, ESC, and the pad's B. It used to be a line of small print on some screens and
 * nothing at all on team select, where the only way out of a wrong turn was to play the game.
 *
 * Read once a frame per screen; `BACK_BTN` is drawn by `drawBack`, which every menu ends with.
 */
const BACK_BTN = { x: 18, y: 16, w: 124, h: 42 };
function wantsBack(...padEdges) {
  const tapped = consumeTapOn('nav-back');
  const pressed = button(padEdges.some(Boolean), 'Backspace', 'Escape');
  if (!tapped && (!pressed || screenBusy())) return false;
  audio.blip(320, 0.05, 0.1);
  return true;
}

function drawBack(ctx, label = '‹ BACK') {
  const b = BACK_BTN;
  ctx.fillStyle = 'rgba(12,17,26,0.92)';
  roundRect(ctx, b.x, b.y, b.w, b.h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 9);
  ctx.stroke();
  boldText(ctx, label, b.x + b.w / 2, b.y + 28, 19, '#ffd23f', 'center');
  addTapZone({ id: 'nav-back', ...b });
}

/** True while a freshly-opened screen should ignore confirm and back. */
const screenBusy = () => state.inputCooldown > 0;

function updateSeasonScreen(dt) {
  const p = pad(0);
  // Every key is read through `button()`, which consumes ALL of its sources rather than
  // short-circuiting. See the helper: mixing a pad edge and a key edge in one `||` leaves the key
  // edge unconsumed and fires the action again on the next substep.
  const keys = {
    // These are HELD: the list does its own repeating, so holding one runs down the table.
    up: button(p.moveY > 0.5, 'ArrowUp', 'KeyW') || keyHeld('ArrowUp', 'KeyW'),
    down: button(p.moveY < -0.5, 'ArrowDown', 'KeyS') || keyHeld('ArrowDown', 'KeyS'),
    left: edge('sl', button(p.moveX < -0.5, 'ArrowLeft', 'KeyA')),
    right: edge('sr', button(p.moveX > 0.5, 'ArrowRight', 'KeyD')),
    pageUp: button(false, 'PageUp') || keyHeld('PageUp'),
    pageDown: button(false, 'PageDown') || keyHeld('PageDown'),
    home: button(false, 'Home'),
    end: button(false, 'End'),
    confirm: !screenBusy() && button(p.startPressed || p.aPressed, 'Enter'),
    back: wantsBack(p.bPressed),
    tab: button(p.altPressed, 'Tab'),
    repeat: p.moveY > 0.9 || p.moveY < -0.9,
  };
  consumeEdges(p);

  const action = updateSeasonUI(state.seasonUI, season, keys, dt);
  if (!action) return;

  if (action.type === 'exit') {
    season.persist();
    state.careerMode = false;
    season.end();
    setScreen('mode');
    return;
  }
  if (action.type === 'play') startSeasonGame(action.game, action.fill);
}

/**
 * Kick off the real engine for a league fixture.
 *
 * Three ways two people end up in one game:
 *   - the two rival franchises are drawn against each other      -> versus, a seat on each
 *   - a co-op career                                             -> coop, both on the one team
 *   - `fill` — the other person takes the CPU opponent's controls -> versus
 *
 * The matchup is set from the SCHEDULE, so home advantage in the sim and the endzone paint on the
 * field agree with each other. `careerGame` is what tells the final whistle to report back rather
 * than dropping the player on the team-select screen.
 */
function startSeasonGame(game, fill) {
  const league = season.current();
  const g = game || (league.phase === PHASE.PLAYOFFS ? season.playoffGame() : season.thisWeek());
  if (!g) return;
  setMatchup(g.home, g.away);

  const derby = season.isDerby(g);
  const mine = season.franchises();
  // Seat 0 drives the franchise that owns this fixture. In a derby that is whoever is HOME, so
  // player one is not always the home side — the schedule decides who hosts, not the players.
  const seat0Team = derby
    ? mine[0]
    : (mine.includes(g.home) ? g.home : g.away);
  const side = seat0Team === g.home ? 0 : 1;

  const mode = derby || fill ? 'versus' : season.careerMode() === 'coop' ? 'coop' : 'solo';
  state.careerGame = { game: g, home: g.home, away: g.away, playoff: league.phase === PHASE.PLAYOFFS };
  startGame(mode, side);
}

/**
 * The final whistle in a career game: hand the score back AT ONCE, not when the player leaves the
 * post-game screen — closing the window there must not cost anybody a win. The score is read off the
 * game state rather than tracked separately, so a career result can never disagree with what the
 * player just watched.
 */
function fileSeasonGame() {
  const g = state.game;
  const cg = state.careerGame;
  cg.filed = true;
  if (!season.active()) return;

  // `score[0]` is always the HOME team's — see setMatchup.
  //
  // Only THIS fixture is recorded. The rest of the week waits for the player to press NEXT WEEK,
  // because in a rival career the other franchise still has a game to play and resolving it here
  // would decide it behind their back.
  payGoals();
  season.recordKicks({ home: matchup[0], away: matchup[1] }, state.kicks);
  const lost = [lostToday(state.squad, 0), lostToday(state.squad, 1)];
  season.recordInjuries({ home: matchup[0], away: matchup[1] }, lost);
  if (cg.playoff) season.recordPlayoffGame(g.score[0], g.score[1]);
  else season.recordGame(cg.game, g.score[0], g.score[1], [boxScore(brain.mem, 0), boxScore(brain.mem, 1)]);
  season.persist();
}

// THE WEEK'S GOALS, during the game that decides them. What they are and what they pay is season/club.js's.
/** What one side has done so far, as that module wants it. */
function goalFacts(side) {
  const mem = brain.mem;
  const g = state.game;
  return {
    box: [boxScore(mem, side), boxScore(mem, 1 - side)], us: g.score[side], them: g.score[1 - side],
    gave: mem.giveaways.filter((x) => x.team === side && x.lost !== false).length, hits: mem.teams[side].bigHits,
    longest: Math.max(0, ...mem.scores.filter((s) => s.team === side && (s.how === 'pass' || s.how === 'run')).map((s) => s.yards)),
    first: mem.scores[0]?.team === side,
  };
}
const goalSides = () => (state.careerGame && season.active() ? [0, 1].filter((i) => season.franchises().includes(matchup[i])) : []);
const goalsFor = (side) => season.goalsNow(matchup[side], goalFacts(side), paceOf(quarterSeconds()));

/** After every play: has anybody just done one? */
function checkGoals() {
  for (const side of goalSides()) {
    goalsFor(side).forEach((g, i) => {
      const key = `${side}${i}`;
      if (!g.done || state.goalsHit.has(key)) return;
      state.goalsHit.add(key);
      state.toasts.push({ text: g.text, pts: g.pts, t: 0 });
      audio.blip(660, 0.09, 0.2);
      audio.blip(990, 0.16, 0.2);
    });
  }
}
/** The whistle. Pays each franchise in the game, and keeps what it said for the final screen. */
function payGoals() {
  for (const side of goalSides()) {
    const r = season.goalsDone(matchup[side], goalFacts(side), paceOf(quarterSeconds()));
    if (side === state.humanTeam || !state.goalsPaid) state.goalsPaid = r;
  }
}

/** Back to the hub. The score went into the league the moment the game ended — see above. */
function finishSeasonGame() {
  const bracket = state.careerGame?.playoff;
  state.careerGame = null;
  state.postgame = null;
  if (!season.active()) { backToSelect(); return; }
  setScreen('season');
  state.seasonUI = state.seasonUI || createSeasonUI();
  // A playoff game finishes the round, so there is a paper about it.
  state.seasonUI.view = bracket && season.paper(season.franchises()[state.seasonUI.focus] ?? season.franchises()[0]) ? 'paper' : 'hub';
  state.seasonUI.action = 0;
  killBall(state.ball);
  setTouchLayout('none');
  stopAnnouncer();
}

/**
 * The save picker: every career you have going, newest first.
 *
 * Reached from LOAD CAREER, and from NEW CAREER when every slot is full — deleting one there is
 * how you make room, rather than a new career silently overwriting a league somebody was playing.
 */
function updateSavesScreen(dt) {
  const p = pad(0);
  const slots = season.listSaves();
  const sv = state.saves;
  sv.index = Math.min(sv.index, Math.max(0, slots.length - 1));
  sv.confirmT = Math.max(0, sv.confirmT - dt);
  if (sv.confirmT <= 0) sv.confirmDelete = -1;

  const down = edge('svd', p.moveY < -0.5 || keyPressed('ArrowDown') || keyPressed('KeyS'));
  const up = edge('svu', p.moveY > 0.5 || keyPressed('ArrowUp') || keyPressed('KeyW'));
  if (down && slots.length) sv.index = (sv.index + 1) % slots.length;
  if (up && slots.length) sv.index = (sv.index - 1 + slots.length) % slots.length;

  const tap = consumeTap();
  let tapped = null;
  if (tap && typeof tap.id === 'string') {
    if (tap.id.startsWith('slot')) { sv.index = Number(tap.id.slice(4)); tapped = 'load'; }
    else if (tap.id === 'del') tapped = 'delete';
    else if (tap.id === 'back') tapped = 'back';
    else if (tap.id === 'tofile' || tap.id === 'fromfile') tapped = tap.id;
  }

  const confirm = !screenBusy() && button(p.startPressed || p.aPressed, 'Enter');
  const back = wantsBack(p.bPressed);
  const toFile = tapped === 'tofile' || (!screenBusy() && button(p.cPressed, 'KeyE'));
  const fromFile = tapped === 'fromfile' || (!screenBusy() && button(false, 'KeyL'));
  // Delete is a separate key, and it asks twice. Losing a ten-season league to a stray keypress
  // is not a thing a menu should be able to do.
  const del = !screenBusy() && button(p.altPressed, 'Delete', 'KeyX');
  consumeEdges(p);

  if (back || tapped === 'back') { setScreen('mode'); return; }

  sv.noteT = Math.max(0, (sv.noteT || 0) - dt);
  if (toFile && slots.length) {
    const name = careerToFile(slots[sv.index].slot);
    savesNote(name ? `SAVED TO YOUR DOWNLOADS:  ${name}` : 'THAT CAREER WOULD NOT SAVE TO A FILE', !!name);
    return;
  }
  if (fromFile) {
    const asked = careerFromFile((r) => {
      const at = r.ok ? season.listSaves().findIndex((m) => m.slot === r.slot) : -1;
      if (at >= 0) sv.index = at;
      savesNote(r.ok ? 'CAREER LOADED FROM THE FILE' : r.why, r.ok);
    });
    if (!asked) savesNote('USE THE MOUSE OR THE L KEY FOR THAT ONE', false);
    return;
  }

  if ((del || tapped === 'delete') && slots.length) {
    const slot = slots[sv.index].slot;
    if (sv.confirmDelete === slot) {
      season.deleteSave(slot);
      sv.confirmDelete = -1;
      audio.blip(300, 0.08, 0.14);
    } else {
      sv.confirmDelete = slot;
      sv.confirmT = 3;
      audio.blip(520, 0.05, 0.1);
    }
    return;
  }

  if ((confirm || tapped === 'load') && slots.length) {
    const l = season.resume(slots[sv.index].slot);
    if (!l) { state.banner = 'THAT SAVE WOULD NOT LOAD'; state.bannerT = 1.6; return; }
    state.careerMode = true;
    state.seasonUI = createSeasonUI();
    setScreen('season');
    audio.blip(760, 0.1, 0.18);
  }
}

/** One line under the careers, for what just happened to a file. */
function savesNote(text, good) {
  Object.assign(state.saves, { note: text, noteGood: good, noteT: 9 });
  audio.blip(good ? 760 : 240, 0.1, 0.16);
}

/**
 * The pause menu, and the settings screen it opens.
 *
 * Pause used to be a frozen frame with no way out but the same key. Now it is three choices, and
 * SETTINGS is reachable from here — which is what "settings in any game" means: you should not
 * have to quit to change the quarter length or turn the announcers off.
 */
const PAUSE_ITEMS = [
  { id: 'resume', label: 'RESUME' },
  { id: 'settings', label: 'SETTINGS' },
  // Said out loud before it is pressed: leaving one of these counts.
  { id: 'quit', get label() { return arcade.live?.kind === 'gauntlet' ? 'QUIT, AND LOSE A LIFE' : arcade.live?.kind === 'daily' && arcade.live.counts ? 'QUIT, AND USE UP A TRY' : 'QUIT TO MENU'; } },
];

function updatePauseMenu(dt) {
  const p = pad(0);
  const p2 = pad(1);
  const down = edge('pd', p.moveY < -0.5 || p2.moveY < -0.5 || button(false, 'ArrowDown', 'KeyS'));
  const up = edge('pu', p.moveY > 0.5 || p2.moveY > 0.5 || button(false, 'ArrowUp', 'KeyW'));
  if (down) state.pauseIndex = (state.pauseIndex + 1) % PAUSE_ITEMS.length;
  if (up) state.pauseIndex = (state.pauseIndex - 1 + PAUSE_ITEMS.length) % PAUSE_ITEMS.length;

  const tap = consumeTap();
  let chose = null;
  if (tap && typeof tap.id === 'string' && tap.id.startsWith('pause')) {
    state.pauseIndex = Number(tap.id.slice(5));
    chose = PAUSE_ITEMS[state.pauseIndex].id;
  }
  const confirm = !screenBusy() && button(p.startPressed || p.aPressed || p2.startPressed || p2.aPressed, 'Enter');
  // Back out of a pause is back to the game. ESC is not read here: it is the pause hotkey itself.
  const back = consumeTapOn('nav-back') || button(p.bPressed || p2.bPressed, 'Backspace');
  consumeEdges(p);
  consumeEdges(p2);
  if (confirm) chose = PAUSE_ITEMS[state.pauseIndex].id;
  if (back) chose = 'resume';
  if (!chose) return;

  audio.blip(620, 0.06, 0.12);
  if (chose === 'resume') togglePause(false);
  else if (chose === 'settings') { state.settings.from = 'pause'; setScreen('settings'); }
  else {
    togglePause(false);
    if (arcade.live) { arcade.quit(); toArcade(arcade.live.kind); } else if (state.careerGame) { state.careerGame = null; setScreen('season'); }
    else backToSelect();
  }
}

function drawPauseMenu(ctx) {
  ctx.fillStyle = 'rgba(4,7,13,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  boldText(ctx, 'PAUSED', VIEW_W / 2, 190, 52, '#f5c518', 'center');

  const zones = [];
  const w = 420;
  const h = 62;
  const x = (VIEW_W - w) / 2;
  PAUSE_ITEMS.forEach((it, i) => {
    const y = 250 + i * (h + 16);
    const on = i === state.pauseIndex;
    ctx.fillStyle = on ? 'rgba(48,70,104,0.96)' : 'rgba(12,17,26,0.92)';
    roundRect(ctx, x, y, w, h, 9);
    ctx.fill();
    ctx.strokeStyle = on ? '#ffd23f' : 'rgba(140,170,215,0.3)';
    ctx.lineWidth = on ? 4 : 2;
    roundRect(ctx, x, y, w, h, 9);
    ctx.stroke();
    boldText(ctx, it.label, VIEW_W / 2, y + 40, 24, on ? '#ffd23f' : '#dfe6f0', 'center');
    zones.push({ id: `pause${i}`, x, y, w, h });
  });

  const line = mutatorLine();
  if (line) boldText(ctx, line, VIEW_W / 2, VIEW_H - 92, 14, '#7fb6ff', 'center');
  const side = goalSides().includes(state.humanTeam) ? state.humanTeam : goalSides()[0];
  if (side != null) drawGoalSheet(ctx, goalsFor(side), 500);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,204,224,0.6)';
  ctx.textAlign = 'center';
  ctx.fillText(legend('UP / DOWN   -   ENTER   -   ESC resumes'), VIEW_W / 2, VIEW_H - 60);
  registerTapZones(zones);
  drawBack(ctx, '‹ RESUME');
}

/**
 * The settings screen, from either door.
 *
 * `from` decides where BACK goes: to the mode menu if that is where you came in, or back to the
 * paused game if you opened it mid-match. Getting this wrong drops a player out of a game they
 * were in the middle of.
 */
function updateSettingsScreen(dt) {
  const p = pad(0);
  const keys = {
    up: edge('setu', p.moveY > 0.5 || button(false, 'ArrowUp', 'KeyW')),
    down: edge('setd', p.moveY < -0.5 || button(false, 'ArrowDown', 'KeyS')),
    left: edge('setl', p.moveX < -0.5 || button(false, 'ArrowLeft', 'KeyA')),
    right: edge('setr', p.moveX > 0.5 || button(false, 'ArrowRight', 'KeyD')),
    confirm: !screenBusy() && button(p.startPressed || p.aPressed, 'Enter'),
    back: wantsBack(p.bPressed),
  };
  consumeEdges(p);

  const action = updateSettingsUI(state.settings, keys);
  if (!action) return;
  if (action.type === 'controls') { setScreen('controls'); return; }
  if (state.settings.from === 'pause') setScreen('game');
  else setScreen('mode');
}

/** The controller page. Always opened from settings, always goes back there. */
function updateControlsScreen(dt) {
  const p = pad(0);
  const keys = {
    up: edge('cu', p.moveY > 0.5 || button(false, 'ArrowUp', 'KeyW')),
    down: edge('cd', p.moveY < -0.5 || button(false, 'ArrowDown', 'KeyS')),
    left: edge('cl', p.moveX < -0.5 || button(false, 'ArrowLeft', 'KeyA')),
    right: edge('cr', p.moveX > 0.5 || button(false, 'ArrowRight', 'KeyD')),
    confirm: !screenBusy() && button(p.startPressed || p.aPressed, 'Enter'),
    back: !capturing() && wantsBack(p.bPressed),
  };
  consumeEdges(p);
  if (updateControlsUI(state.controls, keys)?.type === 'back') setScreen('settings');
}

/**
 * The mode menu, between the title and team select.
 *
 * Three ways in: an exhibition, a new career, or the career already in progress. CONTINUE only
 * appears when a save exists, because an option that tells you it cannot do anything is worse
 * than an option that is not there.
 */
function updateModeScreen(dt) {
  const p = pad(0);
  const p2 = pad(1);
  const items = modeItems();
  const m = state.mode;

  const down = edge('md', p.moveY < -0.5 || p2.moveY < -0.5 || keyPressed('ArrowDown') || keyPressed('KeyS'));
  const up = edge('mu', p.moveY > 0.5 || p2.moveY > 0.5 || keyPressed('ArrowUp') || keyPressed('KeyW'));
  if (down) m.index = (m.index + 1) % items.length;
  if (up) m.index = (m.index - 1 + items.length) % items.length;

  const tap = consumeTap();
  if (tap && typeof tap.id === 'string' && tap.id.startsWith('mode') && items[Number(tap.id.slice(4))]) {
    m.index = Number(tap.id.slice(4));
    chooseMode(items[m.index].id);
    consumeEdges(p);
    return;
  }

  const confirm = !screenBusy() && button(p.startPressed || p.aPressed || p2.startPressed || p2.aPressed, 'Enter');
  const back = wantsBack(p.bPressed, p2.bPressed);
  consumeEdges(p);
  consumeEdges(p2);

  if (back) {
    if (!m.careers) { setScreen('title'); return; }
    m.careers = false;
    m.index = modeItems().findIndex((it) => it.id === 'careers');
    state.inputCooldown = 0.12;
    return;
  }
  if (confirm) chooseMode(items[m.index].id);
}

/** What the gauntlet and the daily drive have to say for themselves on the menu. */
function arcadeBlurb(kind) {
  if (kind === 'gauntlet') {
    const run = gauntletRun();
    return run && !run.over ? `Game ${run.rung + 1} of ${GAUNTLET.RUNGS} is waiting, with ${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left.` : 'Eight games, each one harder. Three lives. The Legends at the end.';
  }
  const t = dailyToday();
  const s = dailyStreak();
  return `${t.stars == null ? 'Two minutes or less, one chance to win it. New every day.' : t.stars ? 'Done for today. A new one tomorrow.' : 'A new one tomorrow.'}${s > 1 ? `  ${s} days in a row.` : ''}`;
}

function modeItems() {
  if (state.mode.careers) {
    return [
      { id: 'career', label: 'ONE PLAYER', blurb: 'A full season, playoffs, the Blitz Bowl, then the draft. Year after year.' },
      { id: 'careerCoop', label: 'TWO PLAYERS, ONE TEAM', blurb: 'One franchise, both of you on the field for every game.' },
      { id: 'careerRival', label: 'TWO PLAYERS, RIVALS', blurb: 'A franchise each in one league. Draft, trade and meet twice a year.' },
      ...(season.listSaves().length ? [] : [{ id: 'load', label: 'LOAD A CAREER FILE', blurb: 'Bring in a career you saved to a file from another browser or computer.' }]),
    ];
  }
  const items = [
    { id: 'exhibition', label: 'EXHIBITION', blurb: 'One game. Pick two teams and go.' },
  ];
  const saves = season.listSaves();
  if (saves.length) {
    items.push({
      id: 'load',
      label: saves.length === 1 ? 'CONTINUE CAREER' : `YOUR CAREERS (${saves.length})`,
      blurb: saves.length === 1
        ? season.saveSummary() || 'Pick up your saved league where you left it.'
        : 'Choose which of your saved leagues to play.',
    });
  }
  items.push(
    { id: 'careers', label: 'NEW CAREER', blurb: 'A full season, playoffs, the Blitz Bowl, then the draft. One player or two.' },
    { id: 'gauntlet', label: 'THE GAUNTLET', blurb: arcadeBlurb('gauntlet') },
    { id: 'daily', label: 'DAILY DRIVE', blurb: arcadeBlurb('daily') },
    { id: 'trophies', label: 'TROPHIES', blurb: `${trophyCount()} of ${TROPHIES.length} won.` },
    { id: 'settings', label: 'SETTINGS', blurb: 'Announcers, difficulty, quarter length, and the fun modes.' },
  );
  return items;
}

function chooseMode(id) {
  audio.blip(660, 0.06, 0.12);
  if (id === 'exhibition') {
    season.end();
    state.careerMode = false;
    setScreen('select');
    state.select = createSelectState();
    state.select.mode = state.seatMode;
    state.select.extra = unlockedGhosts();
    return;
  }
  if (id === 'careers') { state.mode.careers = true; state.mode.index = 0; state.inputCooldown = 0.12; return; }
  if (id === 'gauntlet' || id === 'daily' || id === 'trophies') { season.end(); state.careerMode = false; toArcade(id); return; }
  if (id === 'settings') {
    state.settings.from = 'mode';
    setScreen('settings');
    return;
  }
  if (id === 'load') {
    state.saves.index = 0;
    state.saves.confirmDelete = -1;
    setScreen('saves');
    return;
  }
  // Every slot taken: send them to the picker to free one rather than quietly overwriting a
  // league somebody has ten seasons invested in.
  if (season.slotsFull()) {
    state.banner = 'ALL SAVE SLOTS FULL — DELETE ONE';
    state.bannerT = 2.2;
    state.saves.index = 0;
    setScreen('saves');
    return;
  }
  // A new career picks its franchise (or two) on the same grid an exhibition uses.
  season.end();
  state.careerMode = true;
  state.careerType = id === 'careerRival' ? 'rival' : id === 'careerCoop' ? 'coop' : 'solo';
  state.pickingCareerTeam = true;
  setScreen('select');
  state.select = createSelectState();
  // A rival career uses BOTH grids — one franchise each — so player two drives the second, which
  // is exactly what 'versus' means to the team-select screen.
  state.select.mode = state.careerType === 'rival' ? 'versus' : 'solo';
}

// ---------------------------------------------------------------------------------------------
// THE ARCADE — the gauntlet, the daily drive and the trophies. Rules in arcade/, pages in ui/arcade.js.
// ---------------------------------------------------------------------------------------------

function toArcade(view) {
  const fresh = state.arcadeUI;
  setScreen('arcade');
  state.pickingRun = null;
  state.postgame = null;
  state.opening = null;
  state.arcadeUI = createArcadeUI(view);
  if (fresh && view === 'gauntlet') state.arcadeUI.heat = Math.min(fresh.heat, state.arcadeUI.heat);
  state.bannerT = 0;
  killBall(state.ball);
  setTouchLayout('none');
  stopAnnouncer();
}

function updateArcadeScreen(dt) {
  const p = pad(0);
  const p2 = pad(1);
  const keys = {
    left: edge('al', p.moveX < -0.5 || p2.moveX < -0.5 || keyPressed('ArrowLeft') || keyPressed('KeyA')),
    right: edge('ar', p.moveX > 0.5 || p2.moveX > 0.5 || keyPressed('ArrowRight') || keyPressed('KeyD')),
    confirm: !screenBusy() && button(p.startPressed || p.aPressed || p2.startPressed || p2.aPressed, 'Enter'),
  };
  const back = wantsBack(p.bPressed, p2.bPressed);
  consumeEdges(p);
  consumeEdges(p2);
  if (back) { state.mode.careers = false; setScreen('mode'); return; }
  const ui = state.arcadeUI;
  const did = updateArcade(ui, keys, dt);
  if (!did) return;
  if (did.id === 'took') { audio.slam(); return; }
  audio.blip(660, 0.06, 0.12);
  if (did.id === 'pick') {
    setScreen('select');
    state.pickingRun = true;
    state.pickingCareerTeam = false;
    state.select = createSelectState();
    state.select.run = true;
    state.select.extra = unlockedGhosts();
  } else if (did.id === 'copy') {
    const line = brag(arcadeDay(), location.protocol === 'https:' ? location.origin + location.pathname : '');
    const done = (ok) => { ui.note = ok ? 'COPIED. PASTE IT TO SOMEBODY.' : 'THIS BROWSER WOULD NOT LET ME COPY IT'; ui.noteT = 3; };
    if (navigator.clipboard) navigator.clipboard.writeText(line).then(() => done(true), () => done(false)); else done(false);
  } else if (did.id === 'play' && ui.view === 'daily') startDaily();
  else if (did.id === 'play') {
    const f = arcade.beginGauntlet(gauntletRun());
    setMatchup(f.home, f.away);
    startGame(f.mode, f.side);
  }
}

/** Straight into the last minute of a game that never happened. */
function startDaily() {
  const f = arcade.beginDaily();
  const { c } = arcade.live;
  setMatchup(f.home, f.away);
  startGame('solo', 0);
  state.opening = null;
  clearBooth();
  const g = state.game;
  Object.assign(g, { quarter: RULES.QUARTERS, clock: c.clock, clockStopped: true, pendingBoundary: null, isKickoff: false, pendingTurnover: false, score: c.score.slice(), openingKicker: null });
  brain.catchUp(c.score);
  newDrive(g, c.ball ? 0 : 1, c.at);
  if (c.down === 4) { g.down = 4; g.firstDownY = Math.min(100, c.at + c.toGo); }
  beginPlayCall();
  setTouchLayout('presnap');
  say(c.name, 2.4);
  audio.whistle();
}

/** Every frame of a daily drive: is it over, and has everybody had a look at how? */
function watchDaily(dt) {
  const v = arcade.watch(state.game);
  if (v) {
    if (v === 'won') { audio.roar(1.6); audio.fanfare(); state.crowdFlash = 3; } else audio.whistle(true);
    state.bannerT = 0;
  }
  const o = arcade.live?.over;
  if (!o) return false;
  o.t += dt;
  let go = o.t > DAILY.MOST;
  if (o.t > DAILY.HOLD) {
    if (consumeTap()) go = true;
    const p = pad(0);
    if (p.startPressed || p.aPressed || p.bPressed || p.cPressed || keyPressed('Enter')) { consumeEdges(p); go = true; }
  }
  if (go) toArcade('daily');
  return true;
}

/** The final whistle of any kind of game, once. */
function wholeGame() {
  if (state.whistled) return;
  state.whistled = true;
  const g = state.game;
  state.prizes = arcade.whistle({
    mem: brain.mem, score: g.score, ot: !!g.ot, side: state.humanTeam, foe: matchup[1 - state.humanTeam], mode: state.seatMode,
    watched: state.autopilot || autoplayOn(), record: state.brokeRecord, sky: (sky.kind === 'dome' ? '' : sky.kind),
  });
}

function updateSelectScreen(dt) {
  const p = pad(0);
  const keys = {
    left: edge('l', p.moveX < -0.5 || keyPressed('ArrowLeft')),
    right: edge('r', p.moveX > 0.5 || keyPressed('ArrowRight')),
    up: edge('u', p.moveY > 0.5 || keyPressed('ArrowUp')),
    down: edge('d', p.moveY < -0.5 || keyPressed('ArrowDown')),
    confirm: !screenBusy() && button(p.startPressed || p.aPressed, 'Enter'),
    random: keyPressed('KeyR'),
    blitz: keyPressed('KeyB'),
    // M toggles adult commentary here as well as in game, so it can be set before kickoff.
    // P flips between one player and head to head.
    players: button(p.altPressed || pad(1).altPressed, 'KeyP'),
  };
  // Player two picks their own team on their own pad, so the second grid reads slot 1.
  const p2 = pad(1);
  const keys2 = {
    left: edge('l2', p2.moveX < -0.5),
    right: edge('r2', p2.moveX > 0.5),
    up: edge('u2', p2.moveY > 0.5),
    down: edge('d2', p2.moveY < -0.5),
    confirm: p2.startPressed || p2.aPressed,
    random: false,
  };
  const back = wantsBack(p.bPressed, p2.bPressed);
  consumeEdges(p);
  consumeEdges(p2);
  // The last name has been picked and is being said. Any press gets on with it.
  const held = state.lockIn;
  if (held) {
    if (back && held.then) {
      state.lockIn = dropLockIn();
      state.select.done = false;
      if (state.pickingRun || (state.pickingCareerTeam && state.careerType !== 'rival')) state.select.side = 0;
      state.inputCooldown = 0.12;
      return;
    }
    const press = !!held.then && (keys.confirm || keys2.confirm || keys.blitz || !!consumeTap());
    if (!stepLockIn(held, dt, press)) return;
    if (held.then) { state.lockIn = null; held.then(); return; }
    if (held.over) state.lockIn = null;
  }
  if (back) {
    // One step at a time: un-pick the first team before leaving the screen.
    if (state.select.side === 1) {
      state.select.side = 0;
      state.select.cursor = state.select.picks[0];
      state.inputCooldown = 0.12;
      return;
    }
    state.pickingCareerTeam = false;
    state.careerMode = false;
    if (state.pickingRun) toArcade('gauntlet'); else setScreen('mode');
    return;
  }

  const was = state.select.side;
  const action = updateTeamSelect(state.select, p, keys, rand, keys2);
  // The first of two: his name goes up while the next one is being chosen.
  if (was === 0 && state.select.side === 1 && !state.pickingRun && !(state.pickingCareerTeam && state.careerType !== 'rival')) state.lockIn = createLockIn([state.select.picks[0]]);

  if (state.pickingRun) {
    if (state.select.side !== 1 && !action) return;
    const team = action?.type === 'blitz' ? randomTeam(rand) : state.select.picks[0];
    state.lockIn = createLockIn([team], () => { startGauntlet(team, state.arcadeUI.heat, undefined, state.select.mode !== 'solo'); toArcade('gauntlet'); });
    return;
  }

  // Starting a career picks franchises off the same grid an exhibition uses.
  //
  // A SOLO or CO-OP career needs one team, so it completes on the first pick. A RIVAL career needs
  // two — one each — so it uses both stages of the grid, with player two's pad driving the second
  // exactly as it does when choosing sides for an exhibition.
  if (state.pickingCareerTeam) {
    const wantTwo = state.careerType === 'rival';
    const done = wantTwo ? !!action : (state.select.side === 1 || action);
    if (done) {
      const first = action?.type === 'blitz' ? randomTeam(rand) : state.select.picks[0];
      let teams = [first];
      if (wantTwo) {
        let second = action?.type === 'blitz' ? randomTeam(rand, first) : state.select.picks[1];
        if (second === first) second = (second + 1) % TEAMS_ALL.length;
        teams = [first, second];
      }
      state.lockIn = createLockIn(teams, () => {
        state.mode.careers = false;
        state.pickingCareerTeam = false;
        season.begin(teams, undefined, state.careerType);
        setMatchup(teams[0], teams[1] ?? (teams[0] === 0 ? 1 : 0));
        state.seasonUI = createSeasonUI();
        setScreen('season');
        audio.blip(760, 0.12, 0.2);
        audio.roar(1.0);
      });
      return;
    }
  }

  if (!action) return;

  const blitz = action.type === 'blitz';
  const home = blitz ? randomTeam(rand) : state.select.picks[0];
  const away = blitz ? randomTeam(rand, home) : state.select.picks[1];
  state.lockIn = createLockIn([home, away], () => { setMatchup(home, away); startGame(state.select.mode); }, blitz);
}

/**
 * Start a game.
 *
 * `mode` is how many people are playing and on whose side:
 *   'solo'   — one seat.
 *   'versus' — a seat on each team. Head to head.
 *   'coop'   — BOTH seats on the same team, against the CPU.
 *
 * `side` is the team seat 0 drives — 0 for the home team, 1 for the away. An exhibition is always
 * 0 (you are the home team by convention). A league fixture uses whichever side the user's
 * franchise is on, because the schedule decides who hosts, not the player.
 */
function startGame(mode = 'solo', side = 0) {
  setScreen('game');
  state.postgame = null;
  Object.assign(state, { whistled: false, prizes: null, brokeRecord: false, goalsHit: new Set(), toasts: [], goalsPaid: null, kicks: [[], []], kickYear: [null, null] });
  heat.reset(state.entities);
  Object.assign(state.game, createGame(0));
  state.humanTeam = side;
  state.seatMode = mode;
  // In co-op seat 1 joins seat 0's team; in versus it takes the other one. Either way both seats
  // resolve to real teams, which is what makes every `seatFor(e)` lookup in the drive loop work.
  state.twoPlayer = mode !== 'solo';
  state.seats[0].team = side;
  state.seats[0].active = true;
  state.seats[1].team = mode === 'coop' ? side : 1 - side;
  state.seats[1].active = mode !== 'solo';
  for (const seat of state.seats) {
    seat.player = null;
    seat.call = null;
    seat.throwMode = false;
    seat.charge = 0;
    seat.chargeSlot = -1;
    seat.pitchLive = false;
    seat.pitchTarget = null;
  }
  state.hits = 0;
  state.bestHit = 0;
  state.combo = 0;
  state.spinBreaks = 0;
  state.lateHits = 0;
  state.coach = createCoach();
  state.crowd = createCrowd();
  audio.setCrowdVolume(crowdVolume());
  // Wipe the booth's memory of the LAST game, then tell it what this one is worth. A career
  // fixture gets the season's fact record; an exhibition gets null, so the booth in a quick game
  // says exactly what it always did rather than inheriting a title race it is not part of.
  const season_ = state.careerGame && season.active() ? season.broadcastContext(matchup[0], matchup[1]) : null;
  planBroadcast(season_);
  clearBooth();
  brain.reset();
  Object.assign(state, { lastDrive: null, tackler: null, nextChat: 0, spoke: false, longest: 0, nowTackler: null, broke: 0 });
  state.told.clear();
  state.tape.reset();
  rolling = false;
  brain.setSeason(season_);
  audio.blip(760, 0.12, 0.2);
  audio.roar(1.1);
  state.crowdFlash = 2;
  // Open with a kickoff TO the human's team, so a game starts the way a game starts. The argument
  // is who kicks, so it is the other side — which in a league fixture may be either of them.
  // Remembered so the SECOND half opens with the other team receiving, as it does in football.
  state.game.openingKicker = 1 - side;
  startKickoff(1 - side);
  // The kickoff is lined up and waits behind this. `state.quick` is a test that has no time for it.
  state.opening = createOpening({
    big: state.primetime ? (arcade.live?.last ? 'THE LEGENDS' : state.primetime.title) : null, head: arcade.live?.last ? 'THE LAST GAME' : null, tag: arcade.live?.title, sky: `${KICKOFFS[day.slot]},  ${skyWords(sky)}`, teams: state.teams, matchup: matchup.slice(),
    sides: [0, 1].map((i) => {
      const r = season_ && (i ? season_.away : season_.home);
      // Somebody the player will actually see do something.
      const men = rosterFor(matchup[i]).players.filter((p) => !['C', 'OL', 'G', 'T', 'K', 'P'].includes(p.role));
      const star = men.find((p) => p.star) || men.slice().sort((a, b) => b.overall - a.overall)[0];
      return { record: r ? `${r.record}${r.place ? `  |  ${ordinalOf(r.place)} IN CONFERENCE` : ''}` : `OVERALL ${rosterFor(matchup[i]).overall}`, star };
    }),
  });
  clearBooth();
  state.bannerT = 0;
  if (state.primetime) audio.fanfare();
}

const ordinalOf = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'TH' : { 1: 'ST', 2: 'ND', 3: 'RD' }[n % 10] || 'TH'}`;

/** The pregame. The game does not start until it is over or somebody has had enough of it. */
function updateOpening(dt) {
  const op = state.opening;
  if (!op.hello && op.all > (op.big ? 2.6 : 0.5)) {
    op.hello = true;
    converse(brain.chat(state.game, state.teams, op));
  }
  const done = stepOpening(op, dt);
  let go = done && (boothQuiet(0) || op.all > COMMENTARY.OPENING_MAX);
  // The same grace as halftime: the press that picked the team must not skip this too.
  if (op.all > RULES.HALFTIME_SKIP_GRACE) {
    if (consumeTap()) go = true;
    for (const s of activeSeats()) {
      const p = pad(s.slot);
      if (!(p.startPressed || p.aPressed || p.bPressed || p.cPressed)) continue;
      consumeEdges(p);
      go = true;
    }
  }
  if (!go) return;
  state.opening = null;
  wrapUp();
  say('KICKOFF!', 1.4);
  audio.whistle();
}

/** The post-game screen: who won, the numbers, the booth's last word, and what to do next. */
function startPostgame() {
  const g = state.game;
  const marks = [...g.quarters, g.score.slice()];
  const { facts, board, winner } = buildPostgame(brain.mem, state.teams, { score: g.score.slice(), ot: !!g.ot });
  state.postgame = {
    board, winner, facts, t: 0, index: 0, signed: false,
    label: g.ot ? 'FINAL IN OVERTIME' : 'FINAL',
    quarters: marks.map((m, i) => m.map((v, side) => v - (i ? marks[i - 1][side] : 0))),
    goals: state.goalsPaid, fresh: state.prizes?.fresh || [], streak: state.prizes?.streak || 0,
    buttons: arcade.live ? [{ id: 'run', label: 'CONTINUE' }] : state.careerGame ? [{ id: 'hub', label: 'CONTINUE' }]
      : [{ id: 'again', label: 'RUN IT BACK' }, { id: 'swap', label: 'SWITCH SIDES' }, { id: 'teams', label: 'PICK TEAMS' }],
  };
  killBall(state.ball);
  state.bannerT = 0;
  setTouchLayout('none');
}

function updatePostgame(dt) {
  const pg = state.postgame;
  pg.t += dt;
  if (!pg.signed && pg.t > 0.6 && (boothQuiet(0) || pg.t > 6)) {
    pg.signed = true;
    clearBooth();
    converse(brain.signOff(pg.facts));
  }
  let chose = null;
  const tap = consumeTap();
  if (typeof tap?.id === 'string' && tap.id.startsWith('post')) chose = pg.buttons[Number(tap.id.slice(4))];
  for (const s of activeSeats()) {
    const p = pad(s.slot);
    const n = pg.buttons.length;
    if (edge(`pgr${s.slot}`, p.moveX > 0.5 || (!s.slot && button(false, 'ArrowRight')))) pg.index = (pg.index + 1) % n;
    if (edge(`pgl${s.slot}`, p.moveX < -0.5 || (!s.slot && button(false, 'ArrowLeft')))) pg.index = (pg.index + n - 1) % n;
    if (p.startPressed || p.aPressed) chose ||= pg.buttons[pg.index];
    consumeEdges(p);
  }
  if (button(false, 'Enter')) chose ||= pg.buttons[pg.index];
  if (pg.t < RULES.POSTGAME_GRACE) return;
  if (!chose && autoplayOn() && pg.t > RULES.POSTGAME_AUTO) chose = pg.buttons[0];
  if (!chose) return;
  audio.blip(700, 0.08, 0.16);
  const [home, away] = matchup;
  if (chose.id === 'hub') finishSeasonGame();
  else if (chose.id === 'run') toArcade('gauntlet');
  else if (chose.id === 'teams') backToSelect();
  else {
    if (chose.id === 'swap') setMatchup(away, home);
    else setMatchup(home, away);
    startGame(state.seatMode, state.humanTeam);
  }
}


export function backToSelect() {
  state.postgame = null;
  setScreen('select');
  state.select = createSelectState();
  // The player count is a preference, not a per-game choice — carry it back to the menu.
  state.select.mode = state.seatMode;
  state.select.extra = unlockedGhosts();
  state.banner = '';
  state.bannerT = 0;
  killBall(state.ball);
  setTouchLayout('none');
  stopAnnouncer();
}

export function togglePause(v) {
  state.paused = v ?? !state.paused;
  // He does not keep talking over a paused game.
  if (state.paused) stopAnnouncer();
  if (state.paused) audio.blip(340, 0.08, 0.14);
  else audio.blip(560, 0.06, 0.12);
  return state.paused;
}

// ---------------------------------------------------------------------------------------------
// Roster construction. Entities are built ONCE and repositioned every play — creating fourteen
// new objects per snap would churn garbage for no benefit and invalidate every held reference.
// ---------------------------------------------------------------------------------------------

function buildTeams() {
  for (let i = 0; i < RULES.PER_SIDE; i++) {
    state.offense.push(makePlayer({ num: 10 + i, ai: makeBrain() }));
    state.defense.push(makePlayer({ num: 40 + i, ai: makeDefBrain() }));
  }
  state.entities = [...state.offense, ...state.defense];
  // Names come from the ROSTERS now, bound in paint() along with ratings — see data/roster.js.
  // `commentary/naming.js` keeps only the formatting side (full name, surname, nickname) plus a
  // fallback generator for any entity that somehow reaches the booth without a roster behind it.
}

/**
 * Put a team's identity AND a real player onto a shared entity.
 *
 * `state.offense` / `state.defense` are fixed pools of seven entities that get repainted to
 * whichever team currently has the ball — the same object is Buffalo's quarterback on one drive
 * and Miami's on the next. So a per-team roster has to bind HERE: slot `i` in the formation is
 * roster player `i`, and his name, number and ratings come along with the jersey colour.
 *
 * `applyRatings` is what turns the numbers into physics; see data/ratings.js.
 */
/**
 * Bind a roster player onto a field entity.
 *
 * `who` overrides the depth-chart lookup. Only the kick return uses it, to put a genuine return
 * specialist in the deep slot — he may be a corner or a safety, and there is no offensive depth
 * chart entry that would ever produce him.
 */
function paint(e, team, unit, slot, who) {
  if (unit != null) heat.leave(e);
  e.team = team;
  // Home colours or road whites — see data/teams.js kitFor.
  const kit = kitFor(team, TEAMS[0], TEAMS[1]);
  e.kit = kit;
  e.color = kit.jersey;
  e.colorDark = kit.dark;
  e.colorAccent = kit.number;
  // Which way he LOOKS standing still: the defense at the offense, the offense downfield. Purely
  // cosmetic, read only by the sprite — `e.facing` is what physics turns, and leaving every
  // defender reset to face downfield there is what keeps his first step into coverage honest.
  if (unit === 'defense') e.restFacing = Math.PI;
  else if (unit === 'offense') e.restFacing = 0;

  if (unit == null) return;
  // WHO IS IN, not who starts. The squad decides — a winded or hurt starter has a backup on the
  // field in his place, and that substitution has to reach the entity or nothing changes.
  const p = who
    || activePlayer(state.squad, team, unit, slot)
    || (unit === 'offense' ? rosterFor(matchup[team]).offense : rosterFor(matchup[team]).defense)[slot];
  if (!p) return;
  e.roster = p;
  e.name = p.name;
  e.num = p.num;
  e.ratings = p.ratings;
  e.traits = p.traits;
  e.overall = p.overall;
  // The body comes across too, or every man on the field is the league-average rectangle. Mass
  // follows weight, which is the one place a body reaches the physics.
  e.height = p.height;
  e.weight = p.weight;
  e.mass = massOf(p);
  // Mutators ride on the entity so core/ never has to know settings exist.
  e.headScale = headScale();
  heat.enter(e);
  if (everyoneOnFire()) e.onFire = true;
  applyRatings(e);

  // FATIGUE ON TOP OF RATINGS. Applied here, after applyRatings has written the rating-derived
  // scalars, so a tired player is a worse version of himself rather than a different player.
  const st = stateOf(state.squad, team, p);
  e.fatigue = st ? st.fatigue : SQUAD.MAX;
  e.injured = st ? st.injury : null;
  const fm = fatigueMult(e.fatigue);
  e.speedMult *= fm;
  e.accelMult *= fm;
  // Turbo economy suffers too — being winded shows up as less sprint, not only less top speed.
  e.turboMax *= fm;
}

/** Line everyone up for the current down. */
/**
 * Where a body BREAKS FROM. The offense huddles behind the ball, the defense stands in a loose
 * group on its own side, and both walk to their marks during presnap — see `lineupStep`.
 *
 * Spread around a ring rather than stacked on one point: fourteen bodies at identical coordinates
 * push each other apart through the collision solver, and the break reads as an explosion instead
 * of a huddle.
 */
function huddleSpot(i, count, cx, cy, radius) {
  const a = (i / Math.max(1, count)) * Math.PI * 2;
  return { x: clamp(cx + Math.cos(a) * radius, 3, FIELD.WIDTH - 3), y: cy + Math.sin(a) * radius * 0.55 };
}

/**
 * Put every seat on a body at the start of a play.
 *
 * `ballman` is the quarterback, or the kick returner. The FIRST seat on a team gets him and any
 * co-op partner gets somebody else — otherwise both seats are seeded onto the same man and the
 * tie is broken arbitrarily by whichever order `updateSeatTarget` happens to run in, which handed
 * player two the quarterback.
 */
function seedSeats(ballman, defensiveSide) {
  const claimed = new Set();
  for (const seat of activeSeats()) {
    seat.onDefense = defensiveSide(seat);
    if (seat.onDefense) {
      seat.player = nearestDefenderTo(seat);
    } else if (!claimed.has(seat.team)) {
      seat.player = ballman;
      claimed.add(seat.team);
    } else {
      seat.player = offensiveHelper(seat, ballman);
    }
  }
  state.onDefense = state.seats[0].onDefense;
  state.player = state.seats[0].player;
  state.cam.snapTo(state.player);
}

function setupPlay(oSet = OFFENSE_SET, dSet = DEFENSE_SET) {
  const g = state.game;
  const offTeam = g.possession;
  const defTeam = 1 - g.possession;

  // Send on whoever should be playing BEFORE the formation is built, so paint() picks up the
  // change. Both sides, every play — a defender rests while his offense is on the field too.
  const subs = [...chooseLineup(state.squad, offTeam), ...chooseLineup(state.squad, defTeam)];
  if (subs.length) announceSubs(subs);

  const oSpots = offenseSpots(g.losY, g.ballX, oSet);
  const dSpots = defenseSpots(g.losY, g.ballX, dSet);

  state.eligibles = [];

  // Bodies start in the HUDDLE and walk to homeX/homeY during presnap — see lineupStep(). The
  // marks themselves are unchanged; the only difference is where a body stands when the play
  // call ends.
  const oHud = { x: g.ballX, y: g.losY - PLAYAI.HUDDLE_DEPTH };
  const dHud = { x: g.ballX, y: g.losY + PLAYAI.HUDDLE_DEPTH };

  oSpots.forEach((s, i) => {
    const e = state.offense[i];
    const h = huddleSpot(i, oSpots.length, oHud.x, oHud.y, PLAYAI.HUDDLE_RADIUS);
    resetPlayer(e, h.x, h.y);
    e.role = s.role;
    e.eligible = !!s.eligible;
    e.homeX = s.x;
    e.homeY = s.y;
    e.assignment = s.role === 'QB' ? 'qb' : s.block ? 'block' : 'route';
    e.slotIdx = -1;
    e.route = null;
    e.routeStep = 0;
    e.slow = 1;
    e.ai.t = 0;
    // Special-teams jobs, set by the field-goal unit (formations.js FG_SET) and null otherwise.
    e.kickJob = s.hold ? 'holder' : s.kicker ? 'kicker' : null;
    // The holder kneels all the way down, whatever his position's usual stance is.
    e.stanceOverride = s.hold ? 1 : null;
    e.ai.decided = false;
    paint(e, offTeam, 'offense', i);
  });

  // Eligible order must match formations.js: 0 = RB, 1 = left WR, 2 = right WR.
  const rb = state.offense.find((e) => e.role === 'RB');
  const wrs = state.offense.filter((e) => e.role === 'WR').sort((a, b) => a.homeX - b.homeX);
  if (rb) {
    rb.slotIdx = 0;
    state.eligibles[0] = rb;
  }
  wrs.forEach((w, i) => {
    w.slotIdx = i + 1;
    state.eligibles[i + 1] = w;
  });

  dSpots.forEach((s, i) => {
    const e = state.defense[i];
    const h = huddleSpot(i, dSpots.length, dHud.x, dHud.y, PLAYAI.HUDDLE_RADIUS);
    resetPlayer(e, h.x, h.y);
    e.role = s.role;
    e.covers = s.covers;
    e.homeX = s.x;
    e.homeY = s.y;
    e.deep = s.role === 'S';
    e.assignment = 'zone';
    e.coverTarget = null;
    e.slow = 1;
    e.kickJob = s.leaper ? 'leaper' : null;
    e.stanceOverride = null;
    e.ai.t = 0;
    paint(e, defTeam, 'defense', i);
  });

  // Endzone colours follow possession: you're always driving at the defenders' paint.
  state.homeColor = TEAMS[offTeam].endzone;
  state.awayColor = TEAMS[defTeam].endzone;
  state.firstDownY = g.firstDownY;

  // THE CENTER HAS THE BALL until he snaps it. It sat with the quarterback from the moment the
  // formation was built, which meant nobody ever snapped anything — the ball simply started in
  // his hands. The centre holding it through the huddle break and the presnap is most of what
  // makes a snap look like a snap.
  //
  // It moves to the quarterback in `snap()` and not a moment before: a body holding the ball
  // counts as CARRYING it, and a live centre with the ball would collapse the whole defense onto
  // him the way it does a scrambling quarterback.
  const qb = state.offense.find((e) => e.role === 'QB');
  const centre = state.offense.find((e) => e.role === 'C') || qb;
  attachTo(state.ball, centre);
  state.ball.state = 'carried';
  // ...and it is DRAWN on the turf in front of him, not hanging off his hip where a carried ball
  // rides. Cosmetic only — see BALL.SPOT_AHEAD. `spotHolder` pins it to this centre, so nothing
  // that later hands the ball to somebody else can leave it painted on the ground at his feet.
  state.ball.spotted = true;
  state.ball.spotHolder = centre;
  state.ball.snapFx = null;
  state.ball.kickPose = null;
  for (const e of state.entities) e.isSet = false;
  state.flow = newFlow(g.losY);

  // Seed every seat: on offense you start on the quarterback, on defense on whoever is closest to
  // the ball. In two player that is one of each, because the seats are on opposite teams.
  seedSeats(qb, (s) => g.possession !== s.team);
}

function snap() {
  const g = state.game;
  // The clock restarts at the snap, whatever stopped it.
  g.clockStopped = false;
  // THE SNAP. The centre has been holding it since the formation was built — this is the moment
  // it reaches the quarterback, and the first frame the defense is allowed to react to a carrier.
  const qbNow = state.offense.find((e) => e.role === 'QB');
  if (qbNow) {
    // The quarterback owns it from this instant — the defense reacts to that and every balance
    // number assumes it. What is DRAWN is a short toss back from the spot, so the snap is a snap
    // rather than the ball teleporting a few yards. See `ballVisual`.
    const from = ballVisual(state.ball);
    attachTo(state.ball, qbNow);
    state.ball.state = 'carried';
    state.ball.snapFx = { t: 0, x: from.x, y: from.y, z: from.z };
  }
  state.ball.spotted = false;
  state.ball.spotHolder = null;
  for (const e of state.entities) e.isSet = false;
  assignRoutes(state.offense, g.playCall);
  assignDefense(state.defense, g.defCall, state.eligibles, rand);
  for (const e of state.offense) if (e.role === 'QB') e.assignment = 'qb';

  // On an option or a toss the designated back runs a PITCH RELATIONSHIP instead of a route —
  // outside and behind the quarterback, so a pitch is always a backwards toss to a man in stride.
  const k = g.playCall?.kind;
  if (k === 'option' || k === 'pitch') {
    const back = state.eligibles[g.playCall.pitchTo ?? 0];
    if (back) {
      back.assignment = 'pitchman';
      back.route = null;
    }
  }
  // A kneel or a spike is not a play so much as a transaction with the clock. Both go through the
  // normal snap so the formation, the huddle break and the booth all behave, then resolve
  // themselves in updateLive() with nobody moving.
  if (k === 'kneel' || k === 'spike') g.clockPlay = { kind: k, t: 0 };

  // Snapshot each body at the snap, so the whistle can bill him for the distance he actually
  // covered and the turbo he actually burned — see settleSquad().
  for (const e of state.entities) {
    e.snapX = e.x;
    e.snapY = e.y;
    e.snapTurbo = e.turbo;
  }

  // The booth starts watching. Everything observed between here and the whistle becomes one
  // play summary — see commentary/index.js.
  brain.beginPlay(g);

  g.phase = 'live';
  g.phaseT = 0;
  // The running call starts with the ball. A kneel or a spike is a transaction, not a play.
  wrapUp();
  state.told.clear();
  Object.assign(state, { tackler: null, lastTackler: state.nowTackler, nowTackler: null, broke: 0, caughtY: null });
  if (k !== 'kneel' && k !== 'spike' && Math.random() < COMMENTARY.SNAP_ODDS) narrate(k === 'pass' ? 'snapPass' : 'snapRun', facts(null, { brief: true }));
  audio.blip(420, 0.07, 0.14);
}

/**
 * Closest defender to the ball, on the side this seat is defending.
 *
 * `state.defense` holds whichever unit is NOT in possession, so in one-player it is always the
 * human's side when he is defending. In two-player both people are on the field at once and the
 * seat has to say which team it wants.
 */
function nearestDefenderTo(seat) {
  const b = state.ball;
  const mate = coopMate(seat);
  const pool = state.entities.filter((e) =>
    e.team === seat.team && state.defense.includes(e) && e !== mate?.player);
  let best = null;
  let bd = Infinity;
  for (const d of (pool.length ? pool : state.defense)) {
    const dist = Math.hypot(d.x - b.x, d.y - b.y);
    if (dist < bd) {
      bd = dist;
      best = d;
    }
  }
  return best;
}

function nearestDefender() {
  const b = state.ball;
  let best = null;
  let bd = Infinity;
  for (const d of state.defense) {
    const dist = Math.hypot(d.x - b.x, d.y - b.y);
    if (dist < bd) {
      bd = dist;
      best = d;
    }
  }
  return best;
}

/** Hand this seat the next defender round, nearest the ball first. */
function cycleDefenderFor(seat) {
  const cur = seat.player;
  // Skip whoever the co-op partner is already driving, or the switch button hands both players
  // the same defender and one controller goes dead.
  const mate = coopMate(seat);
  const list = state.defense.filter((d) => d.state === 'run' && d.team === seat.team && d !== mate?.player);
  if (!list.length) return;
  const b = state.ball;
  list.sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
  const i = list.indexOf(cur);
  seat.player = list[(i + 1) % list.length];
  audio.blip(660, 0.05, 0.1);
}

function cycleDefender() {
  cycleDefenderFor(state.seats[0]);
}

// ---------------------------------------------------------------------------------------------
// Play call
// ---------------------------------------------------------------------------------------------

/**
 * Run a quarter boundary that was deferred so a live play could finish.
 *
 * Called from the two places the game is about to run another snap — `beginPlayCall()` and
 * `startKickoff()`. Both are downstream of the score and extra-point sequences, so a touchdown
 * scored as the clock expired still gets its extra point before the quarter turns over.
 *
 * Returns true if the GAME ended, in which case the caller must not set up another play.
 */
function resolveQuarterBoundary() {
  const g = state.game;
  if (!quarterExpiring(g)) return false;

  const boundary = applyBoundary(g);
  if (boundary === 'overtime') {
    beginOvertime();
    return true;
  }
  if (boundary === 'final') {
    say('FINAL', 3);
    audio.whistle(true);
    if (g.score[0] !== g.score[1]) hear('won', g.score[0] > g.score[1] ? 0 : 1);
    return true;
  }
  audio.whistle(true);
  audio.roar(0.8);
  // The half is a SHOW, not a banner: the booth breaks the half down, then the second half
  // kicks off. Returning true stops whatever was about to happen next — the caller resumes nothing.
  if (boundary === 'half') {
    startHalftime();
    return true;
  }
  say('END OF QUARTER', 1.8);
  return false;
}

// ---------------------------------------------------------------------------------------------
// HALFTIME — the booth breaks the first half down. The script is commentary/halftime.js; this
// plays it through the two announcers, a line at a time, and then kicks off the second half.
// ---------------------------------------------------------------------------------------------

/** Level after four quarters. Toss the coin, put the rules up, then kick off. */
function beginOvertime() {
  const g = state.game;
  startOvertime(g, rand() < 0.5 ? 0 : 1);
  g.phase = 'overtime';
  g.phaseT = 0;
  killBall(state.ball);
  setTouchLayout('presnap');
  state.bannerT = 0;
  audio.whistle(true);
  audio.roar(1.4);
  state.crowdFlash = 2.6;
  call('overtime', null, { t: g.ot.ball });
}

function updateOvertimeCard(dt) {
  const g = state.game;
  updateLive(dt, true);
  let done = g.phaseT > RULES.OVERTIME_CARD;
  // The same grace as halftime: the press that ended the fourth quarter must not skip this too.
  if (g.phaseT > RULES.HALFTIME_SKIP_GRACE) {
    for (const s of activeSeats()) {
      const p = pad(s.slot);
      if (!(p.startPressed || p.aPressed || p.bPressed || p.cPressed)) continue;
      consumeEdges(p);
      done = true;
    }
  }
  if (done) startKickoff(1 - g.ot.ball);
}

/** End it if overtime is settled with `next` about to have the ball. True if that was the game. */
function overtimeSettled(next) {
  const g = state.game;
  if (!overtimeOver(g, next)) return false;
  const winner = g.score[0] > g.score[1] ? 0 : 1;
  g.phase = 'final';
  g.phaseT = 0;
  g.ot.toCall = winner;
  say(`${state.teams[winner].name.toUpperCase()} WIN IN OVERTIME!`, 4);
  audio.whistle(true);
  hear('overtimeWin', winner);
  return true;
}

function startHalftime() {
  const g = state.game;
  cutTape();
  // The team that kicked to open the game receives to open the second half.
  const receiving = g.openingKicker ?? 1 - g.possession;
  const { script, board } = buildHalftime(brain.mem, state.teams, {
    level: adultLevel(),
    receiving,
    // The GAME's scoreboard is the authority, not the booth's running tally of it.
    score: g.score.slice(),
    rnd: rand,
    // Only what can actually be shown: no 3D, no replays, and the script talks without them.
    reels: !!scene3d(),
    clips: scene3d() ? state.tape.clips.map((c) => ({ id: c.id, kind: c.kind, ...c.info })) : [],
  });
  // Film of the other games. Made here, not during the show: it is a few milliseconds each.
  const reels = [];
  const around = brain.mem.season?.around || [];
  for (const l of script) {
    if (!l.reel) continue;
    const id = `reel-${l.reel.join('-')}`;
    const x = around[l.reel[0]];
    const made = reels.find((c) => c.id === id) || makeReel({ home: x.home.idx, away: x.away.idx }, x.tds[l.reel[1]], id, rand);
    if (!made) continue;
    made.board = { score: [x.hs, x.as], label: x.label };
    if (!reels.includes(made)) reels.push(made);
    l.clip = id;
  }
  state.halftime = { script, board, reels, receiving, lineT: 0, speaking: false, i: -1, t: 0, next: RULES.HALFTIME_LEAD_IN, waited: 0 };
  g.phase = 'halftime';
  g.phaseT = 0;
  killBall(state.ball);
  // A button to tap, so a touch player can skip it too.
  setTouchLayout('presnap');
  say('HALFTIME', 2.2);
}

// ---------------------------------------------------------------------------------------------
// The tape. Rolls from the snap to the whistle; whatever was worth seeing twice is kept for the big
// screens and for halftime. See gl/replay.js.
// ---------------------------------------------------------------------------------------------

let rolling = false;
let tapeMeta = {};
const nameOf = (e) => (e?.name ? `${e.name.first} ${e.name.last}` : null);

function runTape(dt) {
  const g = state.game;
  const on = g.phase === 'live' || g.phase === 'dead' || g.phase === 'score';
  if (!on) { if (rolling) cutTape(); return; }
  if (!rolling) {
    if (g.phase !== 'live') return;
    rolling = true;
    state.tape.roll(state);
    tapeMeta = { losY: g.isKickoff ? null : g.losY, possession: g.possession, quarter: g.quarter, mood: state.day?.at };
  }
  state.tape.sample(state, dt);
}

function cutTape() {
  if (!rolling) return;
  rolling = false;
  state.tape.cut(tapeMeta);
}

/** How long a line needs before the next one may start. Generous: cutting a man off is worse. */
const lineTime = (text) => clamp(text.length * 0.066 + 0.6, 1.8, 7);

function updateHalftime(dt) {
  const ht = state.halftime;
  if (!ht) return;
  ht.t += dt;
  ht.lineT += dt;
  if (ht.wipe != null) ht.wipe += dt;
  ht.speaking = isSpeaking() || (announcerFeed.t > 0.35 && !!announcerFeed.text);

  // Any button skips it — after a beat, so the press that ended the half does not also end this.
  if (ht.t > RULES.HALFTIME_SKIP_GRACE) {
    for (const s of activeSeats()) {
      const p = pad(s.slot);
      if (p.startPressed || p.aPressed || p.bPressed || p.cPressed) {
        consumeEdges(p);
        endHalftime();
        return;
      }
    }
  }

  // With a real voice going, the next man comes in when this one stops, the way people do. The
  // estimate is only for a machine with no voice to wait for.
  if (isSpeaking()) {
    ht.voiced = true;
    if (ht.lineT < 18) return;
  }
  const finished = ht.voiced && ht.lineT > 0.9;
  // Let a replay get to the thing it is a replay of before cutting back to the desk.
  const now = ht.script[ht.i];
  const after = ht.script[ht.i + 1];
  if (now?.clip != null && after?.clip !== now.clip && studio && ht.lineT < RULES.HALFTIME_REPLAY_MAX && studio.replayLeft() > 0) return;
  if (ht.t < ht.next && !finished) return;
  // Let the man finish his sentence if the voice is running long — up to a point, so a missing
  // speech engine or a stalled clock can never hang the show.
  if (!finished && announcerFeed.t > 0 && ht.waited < RULES.HALFTIME_MAX_OVERRUN) {
    ht.waited += dt;
    return;
  }
  ht.waited = 0;
  ht.voiced = false;
  ht.lineT = 0;
  ht.i++;
  if (ht.i >= ht.script.length) {
    endHalftime();
    return;
  }
  const line = ht.script[ht.i];
  // Above every other priority: nothing in the game should talk over the halftime show.
  if (line.seat === 'pbp') speakLines(line.text, null, 9, 'halftime');
  else speakLines(null, line.text, 9, 'halftime');
  ht.next = ht.t + lineTime(line.text) + (ht.i === ht.script.length - 1 ? RULES.HALFTIME_TAIL : 0);
}

function endHalftime() {
  const ht = state.halftime;
  state.halftime = null;
  stopAnnouncer();
  startKickoff(1 - (ht?.receiving ?? 0));
}

/**
 * Play call, in two stages.
 *
 * STAGE 1 picks a category — RUN / PASS / SPECIAL. STAGE 2 cycles the full list of plays in
 * that category. This replaced a random three-card deal, which meant you could not call the
 * play you wanted: the play you were looking for simply might not have been dealt, and there
 * was no way to go and find it.
 *
 * On defense the same two stages run over the defensive play list, grouped the same way.
 */
/**
 * Open a seat's card reel.
 *
 * Each seat gets its OWN selection state, because in two-player both people are choosing at the
 * same moment — one an offense, one a defense — from their own pads. In one-player only seat 0
 * has a reel and the other side is called by `cpuPlay`/`cpuDefense` exactly as before.
 */
function openCall(seat) {
  const g = state.game;
  seat.onDefense = g.possession !== seat.team;
  const pages = callPages(seat);
  // THE COACH'S PICK: what the computer would call here. It is starred, the grid opens on its page,
  // and one button takes it — so nobody who does not want to read nine cards ever has to.
  const star = seat.onDefense ? cpuDefense() : cpuPlay();
  const page = Math.max(0, pages.findIndex((p) => p.cards.some((c) => c.id === star.id)));
  const at = Math.max(0, pages[page].cards.findIndex((c) => c.id === star.id));
  seat.call = { pages, page, row: Math.floor(at / 3), star, locked: false, pick: null, navLock: true, cards: pages[page].cards };
}

/** Everything this seat can call, nine to a page. A page never mixes runs with passes. */
function callPages(seat) {
  const out = [];
  const add = (title, list) => {
    const n = Math.ceil(list.length / 9);
    for (let i = 0; i < n; i++) out.push({ title: n > 1 ? `${title}  ${i + 1} OF ${n}` : title, cards: list.slice(i * 9, i * 9 + 9) });
  };
  if (seat.onDefense) {
    // One row to a kind, so the row you pick is already half the decision.
    add('PICK YOUR DEFENSE', DEF_CATEGORIES.flatMap((k) => defPlaysIn(k.id)));
  } else {
    for (const k of CATEGORIES) add(k.name, playsIn(k.id, matchup[seat.team]));
  }
  return out;
}

const rowsOn = (c) => Math.ceil(c.pages[c.page].cards.length / 3);

function turnPage(c, dir) {
  if (c.pages.length < 2) return;
  c.page = (c.page + dir + c.pages.length) % c.pages.length;
  c.cards = c.pages[c.page].cards;
  c.row = Math.min(c.row, rowsOn(c) - 1);
  audio.blip(520, 0.04, 0.09);
}

/**
 * The seats that OWN a play call — one per team.
 *
 * In co-op both seats are on the same team and there is only one call to make, so only the first
 * of them gets a reel. Both pads drive it (see `padsFor`), because two people arguing over one
 * cursor is how a couch works, and two identical reels that both have to be locked is a chore.
 */
const callingSeats = () => {
  const seen = new Set();
  return activeSeats().filter((s) => {
    if (seen.has(s.team)) return false;
    seen.add(s.team);
    return true;
  });
};

/** Every pad allowed to drive this seat's reel: its own, plus any co-op partner's. */
function padsFor(seat) {
  const out = [pad(seat.slot)];
  const mate = coopMate(seat);
  if (mate) out.push(pad(mate.slot));
  return out;
}

function beginPlayCall() {
  const g = state.game;
  // The huddle is charged BEFORE the boundary check, so a runoff that takes the clock to 0:00
  // ends the quarter here rather than a play later.
  chargeRunoff(g);
  if (resolveQuarterBoundary() || overtimeSettled(g.possession)) return;
  overtimeMove(g, g.possession);
  g.phase = 'playcall';
  g.phaseT = 0;
  g.playClock = RULES.PLAY_CLOCK;
  for (const seat of activeSeats()) seat.throwMode = false;
  for (const seat of callingSeats()) openCall(seat);
  // Seat 0's reel is mirrored onto the game object, because the HUD's single-reel path and the
  // touch tap-zones both read it.
  state.pickingDefense = state.seats[0].onDefense;
  syncSeatToGame(state.seats[0]);
  state.throwMode = false;
}

/** Mirror a seat's reel onto `g` for the one-reel HUD path and the touch zones. */
function syncSeatToGame(seat) {
  const g = state.game;
  if (!seat?.call) return;
  g.cards = seat.call.cards;
  g.cardIndex = seat.call.row * 3;
}





/**
 * What the CPU calls. Weighted by the team's play-style bias rather than uniform random, so
 * teams have tendencies — which is also what gives the announcer something real to notice.
 */
function cpuPlay() {
  const g = state.game;
  const bias = state.teams[g.possession]?.bias || 'BAL';
  const toGoNow = toGo(g);
  const special = playsIn('special');
  const byId = (id) => special.find((p) => p.id === id);

  // Clock plays. Without these the new rules are invisible in a CPU game — and a computer that
  // hands the ball back with a lead it could have knelt away is worse than one that never had
  // the option. Both are last-minute only, and neither ever gets called on fourth down.
  const lead = g.score[g.possession] - g.score[1 - g.possession];
  // The player's ★ comes from here as well, so it must not tell him to spike it at the end of the first.
  if (g.down < RULES.DOWNS && !g.clockStopped && clockMatters(g)) {
    if (lead > 0 && g.clock <= RULES.CPU_KNEEL_CLOCK) {
      const k = byId('kneel');
      if (k) return k;
    }
    if (lead <= 0 && g.clock <= RULES.CPU_SPIKE_CLOCK && g.clock > 0) {
      const s = byId('spike');
      if (s) return s;
    }
  }

  // Overtime has no clock: behind is the last chance there is, and level is no hurry at all.
  const secondsLeft = g.ot ? (lead < 0 ? 0 : 999) : g.quarter >= RULES.QUARTERS ? g.clock : 999;
  // Fourth and long from your own end: kick it away. Fourth and short, or nothing left to lose: go.
  if (g.down >= RULES.DOWNS && (nextScoreWins(g) || !state.coach.goForIt({ toGo: toGoNow, losY: g.losY, lead, secondsLeft }))) {
    // In range means THIS kicker's range, at the real distance: the hold is seven yards back and
    // the posts ten beyond the goal line.
    const distance = GOAL_Y - (g.losY - KICK.HOLD_DEPTH);
    const fgRange = distance <= rangeOf(kickerFor(matchup[g.possession])) - RULES.CPU_FG_MARGIN;
    const goFor = !fgRange && state.coach.goForIt({ toGo: toGoNow, losY: g.losY, lead, secondsLeft });
    const pick = !goFor && byId(fgRange ? 'fieldgoal' : 'punt');
    if (pick) return pick;
  }

  // The computer calls from the SAME book the player would — its own team's, not the whole pool.
  const runs = playsIn('run', matchup[g.possession]);
  const passes = playsIn('pass', matchup[g.possession]);
  // What to call is the coach's business — down, distance, score, clock, and what has been working.
  const sit = { team: g.possession, bias, toGo: toGoNow, downsLeft: RULES.DOWNS - g.down + 1, losY: g.losY, lead, secondsLeft };
  const pool = rand() < state.coach.passWeight(sit) ? passes : runs;
  return state.coach.pickPlay(pool, sit, rand) || PLAYS[0];
}

/**
 * What the CPU defense calls: its best guess at what is coming, from the down and from what you have
 * been calling. See game/coach.js.
 */
function cpuDefense() {
  const g = state.game;
  const toGoNow = toGo(g);
  const bias = state.teams[1 - g.possession]?.bias || 'BAL';

  const want = state.coach.pickScheme({
    team: 1 - g.possession, bias, toGo: toGoNow, downsLeft: RULES.DOWNS - g.down + 1,
  }, rand);
  const pool = defPlaysIn(want);
  return pool[Math.floor(rand() * pool.length)] || DEF_PLAYS[0];
}


// ---------------------------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------------------------

/**
 * The menus, driven ONCE PER DISPLAYED FRAME.
 *
 * They used to live inside `update()`, which the fixed-timestep loop runs one to eight times a
 * frame. Menus are not physics: they read one-shot edges, and an edge that is consumed on substep
 * one is simply gone by substep two, so whether a keypress registered depended on how many
 * substeps that frame happened to run. On the trade screen that showed up as "I press offer and
 * nothing happens" — roughly every other press did nothing at all.
 *
 * `createLoop`'s own header already says this: edge-triggered actions must be sampled per frame,
 * not per physics step. This is the other half of obeying it.
 */
function updateMenus(dt) {
  // The PAUSE menu is a menu too, and it runs while the game is frozen — that is the point of it.
  if (state.paused && state.screen === 'game') { updatePauseMenu(dt); return; }
  // SETTINGS is reachable FROM pause, so it has to keep running while the game is still frozen.
  // Returning early here left it drawn but dead: you could open it and never get back out.
  if (state.paused && state.screen !== 'settings' && state.screen !== 'controls') return;
  if (state.inputCooldown > 0) state.inputCooldown = Math.max(0, state.inputCooldown - dt);

  switch (state.screen) {
    case 'title': state.time += dt; updateTitleScreen(dt); break;
    case 'mode': state.time += dt; updateModeScreen(dt); break;
    case 'saves': state.time += dt; updateSavesScreen(dt); break;
    case 'select': state.time += dt; updateSelectScreen(dt); break;
    case 'arcade': state.time += dt; updateArcadeScreen(dt); break;
    case 'season': state.time += dt; updateSeasonScreen(dt); break;
    case 'settings': state.time += dt; updateSettingsScreen(dt); break;
    case 'controls': state.time += dt; updateControlsScreen(dt); break;
    default: break;
  }
}

function update(dt) {
  // Pause is checked before everything, including hitstop, so the on-screen button still
  // works while the game is frozen.
  if (consumePause() && state.screen === 'game') togglePause();
  if (state.paused) return;
  // Menus are stepped from `beforeSteps`, once a frame — see updateMenus().
  if (state.screen !== 'game') return;

  if (state.hitstop > 0) {
    state.hitstop -= dt;
    state.cam.updateShake(dt);
    decayFx(dt);
    return;
  }

  state.time += dt;
  decayFx(dt);
  // Not during a freeze or a pause, but through everything else: it does not stop raining for halftime.
  for (const k of stepSky(dt, gameGone())) { audio.thunder(k); state.cam.addShake(k * 2.5); }
  if (state.opening) { updateOpening(dt); return; }
  if (sky.news) {
    // It turns every minute or two. The first time and the big changes are news, the rest is weather.
    const big = ['fogIn', 'fogOut', 'pilingUp', 'mudBath', 'whiteout'].includes(sky.news);
    if (big || state.time - (state.newsAt ?? -999) > WEATHER.NEWS_GAP) { state.dayNews = sky.news; state.newsAt = state.time; }
    sky.news = null;
  }
  const turn = stepDay(dt, gameGone());
  if (turn) {
    // Said at the next quiet moment, and only outdoors: it is news, not a play.
    if (sky.kind !== 'dome') { state.dayNews = turn; state.newsAt = state.time; }
    else if (sky.out && turn === 'sunset' && sky.out.kind === 'clear') { state.dayNews = 'glassSunset'; state.newsAt = state.time; }
    if (turn === 'lampsOn' && sky.kind !== 'dome') audio.lampsOn();
  }
  onAir.night = isDark();

  const g = state.game;
  if (arcade.live?.kind === 'daily' && watchDaily(dt)) { if (state.screen === 'game') updateLive(dt, true); return; }
  g.phaseT += dt;
  tickClock(g, dt);

  switch (g.phase) {
    case 'playcall':
      updatePlayCall(dt);
      break;
    case 'presnap':
      updatePresnap(dt);
      break;
    case 'live':
      updateLive(dt);
      break;
    case 'dead':
      updateLive(dt, true);
      if (g.phaseT > RULES.DEAD_BALL_TIME + (g.deadExtra || 0)) advanceAfterPlay();
      break;
    case 'score':
      updateLive(dt, true);
      // A touchdown goes to the extra point; a safety just kicks off.
      // And not before the man has finished shouting about it.
      if (g.phaseT > RULES.SCORE_TIME && (boothQuiet() || g.phaseT > RULES.SCORE_TIME + COMMENTARY.SCORE_WAIT)) {
        // In overtime a touchdown can be the whole game, and then nobody lines up for the extra point.
        const ahead = g.score[g.possession] > g.score[1 - g.possession];
        if (g.lastResult === 'touchdown' && ahead && overtimeSettled(1 - g.possession)) break;
        if (g.lastResult === 'touchdown') startPat();
        else startKickoff(g.possession);
      }
      break;
    case 'pat':
      updatePat(dt);
      break;
    case 'halftime':
      updateHalftime(dt);
      break;
    case 'overtime':
      updateOvertimeCard(dt);
      break;
    case 'final':
      // The word FINAL for a beat, then the post-game screen, which stays until somebody leaves it.
      wholeGame();
      if (state.careerGame && !state.careerGame.filed) fileSeasonGame();
      updateLive(dt, true);
      // The booth finishes calling the play that won it, then calls the win.
      if (g.ot?.toCall != null && (announcerFeed.t <= 0 || g.phaseT > RULES.OVERTIME_WIN_WAIT)) {
        call('overtimeWin', null, { t: g.ot.toCall });
        g.ot.toCall = null;
      }
      if (state.postgame) updatePostgame(dt);
      else if (g.phaseT > (g.ot ? RULES.FINAL_HOLD_OT : RULES.FINAL_HOLD)) startPostgame();
      break;
  }

  if (state.autopilot || autoplayOn()) clearTip();
  else {
    updateTips({
      phase: g.phase, live: g.phase === 'live', t: g.phaseT, down: g.down,
      throwing: state.throwMode, carrying: !!state.player && state.ball.carrier === state.player && !state.throwMode,
      defending: state.onDefense && !g.isKickoff,
    }, dt);
  }

  updateHype(dt);

  state.cam.updateShake(dt);
  runTape(dt);
  // After the phase switch, so throwMode and onDefense are current, not a frame stale.
  updateTouchLayout(g);
}

/**
 * The touch button cluster is contextual — the same three buttons under your thumb mean
 * juke/dive/spin when you're carrying, A/B/C when you're throwing, and tackle/switch on
 * defense. Chosen here rather than in touch.js so it follows game state, not input state.
 */
function updateTouchLayout(g) {
  if (g.phase === 'playcall') setTouchLayout('none');
  else if (g.phase === 'halftime' || g.phase === 'overtime') setTouchLayout('presnap');
  // A SNAP button is for whoever has the ball to snap.
  else if (g.phase === 'pat') setTouchLayout(state.pat?.human && state.pat.slot === 0 && state.pat.stage !== 'flight' ? 'kick' : 'none');
  else if (g.phase === 'presnap') setTouchLayout(state.seats[0].team === g.possession ? 'presnap' : 'none');
  else if (state.throwMode) setTouchLayout('throw');
  else if (state.pitchLive) setTouchLayout('pitch');
  else if (state.onDefense) setTouchLayout('defense');
  else setTouchLayout('run');
}

/**
 * Drive every open reel, one per active seat, from that seat's own pad.
 *
 * Both players choose at the same time — nobody waits their turn and nobody sees the other's card
 * before the snap. The ball is snapped only once every active seat has locked in, or when the play
 * clock runs out and the stragglers get auto-called.
 */
function updatePlayCall(dt) {
  const g = state.game;
  const seats = callingSeats();
  if (!seats.length) return;

  // Touch is a single-pointer input, so taps drive seat 0's grid only.
  const tap = consumeTap();
  // The button that finished the last play is very often still going down as this opens.
  const armed = g.phaseT > RULES.CALL_ARM;
  if (tap?.id === 'nav-back') { togglePause(true); return; }

  for (const seat of seats) {
    const c = seat.call;
    if (!c || !c.pages || c.locked) continue;
    // In co-op the partner's pad drives this same grid — one call, two people who can reach it.
    const pads = padsFor(seat);
    const cards = () => c.pages[c.page].cards;

    if (seat.slot === 0 && tap) {
      if (tap.id === 'page-prev') turnPage(c, -1);
      else if (tap.id === 'page-next') turnPage(c, 1);
      else if (typeof tap.id === 'number' && cards()[tap.id]) { commitCall(seat, cards()[tap.id]); continue; }
    }

    // One move per push of the stick, whichever way it goes.
    const far = (k) => pads.reduce((m, q) => (Math.abs(q[k]) > Math.abs(m) ? q[k] : m), 0);
    const mx = far('moveX');
    const my = far('moveY');
    if (Math.max(Math.abs(mx), Math.abs(my)) < 0.4) c.navLock = false;
    else if (!c.navLock && Math.max(Math.abs(mx), Math.abs(my)) > 0.6) {
      c.navLock = true;
      if (Math.abs(mx) > Math.abs(my)) turnPage(c, Math.sign(mx));
      else {
        c.row = (c.row - Math.sign(my) + rowsOn(c)) % rowsOn(c);
        audio.blip(440, 0.03, 0.07);
      }
    }

    // SPACE is also the first button, so it is read before the buttons are: on this screen it is a
    // big obvious key that means "just go", the same as ENTER.
    const go = (seat.slot === 0 && keyPressed('Space')) || pads.some((q) => q.startPressed);
    // Keys run J K L. A controller's three buttons run X A B, the way they sit under the thumb.
    const colOf = (q) => (q.device === 'pad' ? [q.bPressed, q.aPressed, q.cPressed] : [q.aPressed, q.bPressed, q.cPressed]).indexOf(true);
    const col = go ? -1 : Math.max(...pads.map(colOf));
    let digit = null;
    if (seat.slot === 0) for (let i = 0; i < 9; i++) if (keyPressed(`Digit${i + 1}`)) digit = cards()[i];
    for (const q of pads) consumeEdges(q);
    if (!armed) continue;
    const card = go ? c.star : digit || (col >= 0 ? cards()[c.row * 3 + col] : null);
    if (card) commitCall(seat, card);
  }

  syncSeatToGame(state.seats[0]);

  // AUTOPLAY calls the play too. A short beat first so the cards are visibly considered rather
  // than blinking past — the point of the mode is that it looks like somebody is playing.
  if (autoplayOn() && g.phaseT > RULES.AUTOPLAY_CALL_BEAT) {
    for (const seat of seats) if (!seat.call.locked) autoCall(seat);
  }

  // Play clock expired. Auto-pick rather than hanging, so the game always moves on.
  chatter();
  if (tickPlayClock(g, dt)) {
    for (const seat of seats) if (!seat.call.locked) autoCall(seat);
  }

  if (seats.every((s) => s.call?.locked)) snapFromCalls();
}

/** A seat's confirm button: step into a category, or lock the play in. */
function commitCall(seat, card = seat.call?.star) {
  const c = seat.call;
  if (!c || c.locked || !card) return;
  c.pick = card;
  c.locked = true;
  audio.blip(600, 0.05, 0.1);
}

/** Nobody picked in time — take whatever the CPU would have called for that side. */
function autoCall(seat) {
  seat.call.pick = seat.onDefense ? cpuDefense() : cpuPlay();
  seat.call.locked = true;
}

/** Every seat is locked in. Fill the unmanned side from the CPU and snap. */
function snapFromCalls() {
  const g = state.game;
  let off = null;
  let def = null;
  for (const seat of activeSeats()) {
    if (!seat.call?.pick) continue;
    if (seat.onDefense) def = seat.call.pick;
    else off = seat.call.pick;
  }
  g.playCall = off || cpuPlay();
  g.defCall = def || cpuDefense();

  // Special teams skip the normal snap entirely.
  if (g.playCall?.kind === 'punt') return startPunt();
  if (g.playCall?.kind === 'fg') return startFieldGoal();

  setupPlay();
  // The story stops here, at the end of this line. The walk to the line is for finishing it.
  wrapUp();
  setTheScene();
  g.phase = 'presnap';
  g.phaseT = 0;
  g.setT = 0;
  audio.blip(520, 0.06, 0.12);
}

/** Legacy single-seat entry point, kept for the touch layer and the debug harness. */
function confirmPlay() {
  const seat = state.seats[0];
  if (!seat.call) return;
  commitCall(seat);
  if (callingSeats().every((s) => s.call?.locked)) snapFromCalls();
}

/**
 * Presnap: the huddle breaks and both units walk to their marks.
 *
 * The snap is gated on everyone being SET, plus a held beat, so the play never starts with half
 * the formation still jogging. Two escape hatches, both necessary: the snap button skips the wait
 * entirely (pillar 3 — never stand between a player and the next down), and `LINEUP_MAX` snaps
 * regardless, so one body wedged on a sideline can never hang the game.
 */
function updatePresnap(dt) {
  const g = state.game;
  // Only the side with the ball can call for it. When that is the computer nobody's button does: this used
  // to fall back to player one, who could snap the other team's ball from across the line.
  const callers = activeSeats().filter((s) => s.team === g.possession).map((s) => pad(s.slot));

  const allSet = simulateBodies(dt, true);
  if (allSet) g.setT = (g.setT || 0) + dt;
  else g.setT = 0;

  const set = g.setT >= PLAYAI.LINEUP_SET_BEAT || g.phaseT > PLAYAI.LINEUP_MAX;
  // Let the man finish his sentence, within reason. The snap button does not wait for anybody.
  g.setAt = set ? g.setAt ?? g.phaseT : null;
  const ready = set && (boothQuiet() || g.phaseT - g.setAt > COMMENTARY.SNAP_WAIT);
  if (ready || callers.some((p) => p.startPressed || p.aPressed)) {
    for (const p of callers) { p.startPressed = false; p.aPressed = false; }
    snap();
  }
}


/**
 * Run a kneel or a spike to its whistle. Returns true while it owns the frame.
 *
 * The bodies are stepped with no pad at all, so everyone settles where the formation put them
 * and the down reads as the deliberate non-play it is. The quarterback is the only one doing
 * anything: he goes down, or he puts it in the turf.
 */
function resolveClockPlay(dt) {
  const g = state.game;
  const cp = g.clockPlay;
  cp.t += dt;

  for (const e of state.entities) updatePlayer(e, NULL_PAD, dt);
  state.cam.follow(state.player, dt);

  const qb = state.ball.carrier || state.offense.find((e) => e.role === 'QB');
  if (cp.kind === 'kneel') {
    if (qb) qb.state = 'down';
    if (cp.t >= RULES.KNEEL_TIME) {
      say('HE TAKES A KNEE', 1.2);
      // A yard back, and the clock keeps running — `kneel` is deliberately not in STOPS_CLOCK.
      endPlay('kneel', Math.max(0.5, g.losY - 1), g.ballX);
    }
    return true;
  }

  // Spike. The throw is real — it just goes into the ground — so the incompletion travels the
  // same path every other incompletion does and needs no special case downstream.
  if (cp.t >= RULES.SPIKE_TIME) {
    say('SPIKED IT — CLOCK STOPS', 1.3);
    audio.blip(300, 0.05, 0.12);
    endPlay('incomplete', g.losY, g.ballX);
  }
  return true;
}

/** How hard each side is being helped back into it: [home, away], 0 for whoever is not behind. */
function catchUpFactors(g = state.game) {
  if (!catchUpOn()) return [0, 0];
  const late = g.quarter >= RULES.QUARTERS ? CATCHUP.LATE_MULT : 1;
  return [0, 1].map((t) => late
    * clamp((g.score[1 - t] - g.score[t] - CATCHUP.FREE_DEFICIT) / (CATCHUP.FULL_DEFICIT - CATCHUP.FREE_DEFICIT), 0, 1));
}

function updateLive(dt, frozen = false) {
  const g = state.game;
  const ball = state.ball;

  const behind = catchUpFactors();
  for (const e of state.entities) {
    beginStep(e);
    // `slow` is a transient per-frame multiplier, so a value above 1 is a boost.
    e.slow = (e.onFire ? FIRE.SPEED : 1) * perkSpeed(e.team);
    // CATCH-UP: the trailing side is a touch quicker. Kept on the body so the catch roll can read it.
    e.catchUp = behind[e.team] || 0;
    if (e.catchUp > 0) e.slow *= 1 + CATCHUP.SPEED * e.catchUp;
    // The catch burst — see PLAYAI.CATCH_BURST.
    if (e.burstT > 0) {
      e.slow *= PLAYAI.CATCH_BURST;
      e.burstT -= dt;
    }
    updateFireFx(e, dt);
    updateViewFx(e, dt);
  }
  // The drawn snap toss — cosmetic, see BALL.SNAP_TOSS.
  if (ball.snapFx) {
    ball.snapFx.t += dt;
    if (ball.snapFx.t >= BALL.SNAP_TOSS) ball.snapFx = null;
  }
  for (let i = state.bursts.length - 1; i >= 0; i--) {
    state.bursts[i].t += dt;
    if (state.bursts[i].t > CELEB.BURST_TIME) state.bursts.splice(i, 1);
  }

  // --- kneel / spike -----------------------------------------------------------------------
  // These resolve themselves. Nobody is driven, nobody rushes, and the only question is which
  // way the clock goes afterwards — which is the entire reason to call one.
  if (g.clockPlay && !frozen) {
    if (resolveClockPlay(dt)) return;
  }

  // A RETURN MAN IS BETTER AT RETURNING. The second hook for the `returns` rating: while he is
  // actually carrying a kick back, his rating is a small speed edge. Without this, `returns` would
  // only decide who stands there — a selection with no consequence, which is the definition of a
  // decorative rating this project has a rule against.
  //
  // Scoped to the kick itself: it is gone the moment the play is whistled dead, and it never
  // touches a scrimmage down.
  if (g.isKickoff && ball.state === 'carried' && ball.carrier) {
    ball.carrier.slow *= returnSpeedOf(ball.carrier);
  }

  // --- human control ---------------------------------------------------------------------
  updateHumanTarget();
  // Each seat resolves its own throw / handoff / pitch state. Only the seat whose team has the
  // ball can do anything here, but running both keeps the per-seat flags honest either way.
  for (const seat of activeSeats()) resolveThrowMode(pad(seat.slot), seat);

  // The exchange (handoff / toss / option pitch) happens ONCE per frame, driven by whichever
  // seat owns the ball — or by the CPU when no human does. Running it per seat would either
  // double-pitch or, worse, skip the CPU path entirely whenever the computer had possession.
  const owner = activeSeats().find((s) => s.team === g.possession) || null;
  updateBallExchange(dt, owner ? pad(owner.slot) : null, owner);
  // The HUD and touch layout read seat 0's view.
  state.throwMode = state.seats[0].throwMode;
  state.charge = state.seats[0].charge;
  state.chargeSlot = state.seats[0].chargeSlot;
  state.pitchLive = state.seats[0].pitchLive;
  state.pitchTarget = state.seats[0].pitchTarget;
  const hp = pad(0);

  const ctxOff = {
    ball,
    offense: state.offense,
    defense: state.defense,
    play: g.playCall,
    // Kickoff wedge blocking is deliberately weaker than pass protection — see blockPad.
    // NOTE: this constant lives in RULES, not PLAYAI. It read `PLAYAI.KICKOFF_BLOCK_SCALE`
    // (undefined -> full strength) which went unnoticed only because kickoff blocking was
    // switched off entirely at the time.
    blockScale: g.isKickoff ? RULES.KICKOFF_BLOCK_SCALE : 1,
    defPlay: g.defCall,
    game: g,
    dt,
    rand,
    requestHandoff: (to) => doHandoff(to),
    requestThrow: (target, charge) => doThrow(target, charge),
  };
  // Zone defenders need the receiver list to know who has entered their area — a zone that
  // only knows about a landmark is guarding grass.
  const ctxDef = { ...ctxOff, eligibles: state.eligibles };

  // `autopilot` hands the human's entity back to the AI. Needed for honest CPU-vs-CPU testing:
  // a neutral human pad means that team's quarterback stands still and is sacked every snap,
  // which silently poisons any measurement of the game as a whole.
  //
  // For a moment after the whistle the stick still works, because the late hit is part of the game.
  const lateWindow = frozen && (g.phase === 'dead' || g.phase === 'score') && g.phaseT < LATE.WINDOW;
  const humanDriven = (!frozen || lateWindow) && !state.autopilot;
  const drive = (e, seat, ai) => {
    if (!seat) return ai;
    const p = humanPad(pad(seat.slot), seat, ai);
    // He only counts as coming for somebody if you sent him.
    if (lateWindow && (p.bPressed || p.turbo)) e.late = true;
    return p;
  };

  // One coordinated pass over the whole line before anyone moves, so blockers don't all
  // converge on the same rusher and leave a free runner at the quarterback.
  const qbNow = state.offense.find((o) => o.role === 'QB');
  if (g.isKickoff) shedBlocks(state.defense, dt);
  assignBlocks(state.offense, state.defense, ball.carrier || (g.isKickoff ? UNDER_IT : qbNow) || { x: g.ballX, y: g.losY }, g.isKickoff);
  // The same one-coordinated-pass treatment for the secondary. Zone defenders choosing their
  // own man independently leaves receivers uncovered — see assignZones().
  assignZones(state.defense, state.eligibles, g, g.defCall);

  // EVERY SEAT DRIVES ITS OWN MAN. In one-player only seat 0 is active and this is exactly the
  // old behaviour; in two-player both people are on the field simultaneously, one on offense and
  // one on defense, and each reads its own pad.
  //
  // DIFFICULTY rides here, on the computer's men only. `e.cpu` is what marks them, and it is also
  // what `ball.js` reads for the catch bonus — the alternative was teaching the ball about seats.
  // Turning the slider must make the OPPOSITION better, never make the player worse.
  const cpuSpeed = cpuSpeedScale();
  for (const e of state.offense) {
    const seat = humanDriven ? seatFor(e) : null;
    e.cpu = !seat;
    if (e.cpu && cpuSpeed !== 1) e.slow *= cpuSpeed;
    // In AUTOPLAY the AI's pad is computed for the human's man too, and blended in humanPad().
    // Nor does anybody have to run to get under a kick himself, unless he wants to.
    const under = seat && ball.isKick && ball.intendedFor === e;
    const ai = seat && (autoplayOn() || under) ? driveOffense(e, ctxOff) : null;
    const p = seat ? drive(e, seat, ai) : e.lateAim && frozen ? badIntentions(e) : driveOffense(e, ctxOff);
    updatePlayer(e, p, dt);
    if (seat) consumeEdges(pad(seat.slot));
  }
  for (const e of state.defense) {
    const seat = humanDriven ? seatFor(e) : null;
    e.cpu = !seat;
    if (e.cpu && cpuSpeed !== 1) e.slow *= cpuSpeed;
    const ai = seat && autoplayOn() ? driveDefense(e, ctxDef) : null;
    const p = seat ? drive(e, seat, ai) : e.lateAim && frozen ? badIntentions(e) : driveDefense(e, ctxDef);
    updatePlayer(e, p, dt);
    if (seat) consumeEdges(pad(seat.slot));
  }

  // --- ball ------------------------------------------------------------------------------
  // Ball and contact events go into SEPARATE arrays. They used to share one, cleared between
  // the two passes, which meant ball outcomes were destroyed before anything could inspect
  // them — including the tuning measurements.
  state.ballEvents.length = 0;
  if (!frozen) updateBall(ball, dt, state.entities, rand, state.ballEvents);
  else if (ball.state === 'carried') updateBall(ball, dt, state.entities, rand, state.ballEvents);

  for (const ev of state.ballEvents) handleBallEvent(ev);

  // --- contact ---------------------------------------------------------------------------
  state.events.length = 0;
  resolveContacts(state.entities, state.events, {
    dt,
    // AFTER THE WHISTLE, NOBODY IS THE BALL CARRIER as far as contact is concerned. Bodies still
    // separate, but no hits are generated. Leaving the carrier live through the dead-ball window
    // let the pile-on re-hit him every CONTACT_CD — about 25 "big hits" per play — which drowned
    // every real hit in noise and reset players' on-fire streaks before they could ever reach 3.
    // (Milestone 3's deliberate late-hit window comes back through the `human` path.)
    carrier: !frozen && ball.state === 'carried' ? ball.carrier : null,
    human: humanDriven && !frozen ? state.player : null,
  });
  if (lateWindow) resolveLateHits(state.entities, state.events, rand);
  for (const ev of state.events) handleHitEvent(ev);

  if (state.godMode && state.player.state === 'down') {
    state.player.state = 'run';
    state.player.stateT = 0;
  }

  // --- camera ----------------------------------------------------------------------------
  const focus = ball.state === 'carried' && ball.carrier ? ball.carrier : ball.state !== 'flight' ? state.player : ball.isKick ? UNDER_IT : ball;
  state.cam.follow(focus, dt);

  if (!frozen) narratePlay();
  if (!frozen) checkPlayEnd();
}

/** Simulate bodies without the ball or play-end checks — used during presnap. */
/**
 * Step the bodies with no play running.
 *
 * With `lineup` set, everyone WALKS to his formation spot instead of appearing on it. That is the
 * whole of "getting into formation": `setupPlay` drops the two units in a huddle, this steers each
 * body to the mark it was assigned, and the snap waits until they are all set. Returns true once
 * every body has arrived and stopped.
 */
function simulateBodies(dt, lineup = false) {
  let set = 0;
  for (const e of state.entities) {
    beginStep(e);
    e.slow = 1;
    if (lineup) {
      // Arrived and stopped is SET — which is when a body settles into his stance.
      e.isSet = lineupStep(e, dt);
      if (e.isSet) set++;
    }
    updateViewFx(e, dt);
  }
  state.cam.follow(state.pat?.active && state.pat.boot ? state.pat.kicker : state.player, dt);
  return lineup ? set === state.entities.length : true;
}

/** A scratch pad for the walk-up. Reused rather than allocated fourteen times a frame. */
const LINEUP_PAD = { moveX: 0, moveY: 0, mag: 0, turbo: false, aPressed: false, bPressed: false, cPressed: false };

/** Steer one body to its formation mark. True once it is there and stopped. */
function lineupStep(e, dt) {
  const dx = e.homeX - e.x;
  const dy = e.homeY - e.y;
  const d = Math.hypot(dx, dy);

  if (d <= PLAYAI.LINEUP_SET_DIST) {
    // Arrived. Drive with a DEAD pad rather than steering at the mark — aiming an entity at a
    // point it has already reached is the jitter bug from `seek()`, and it never settles.
    updatePlayer(e, NULL_PAD, dt);
    return e.speed < PLAYAI.LINEUP_SET_SPEED;
  }

  LINEUP_PAD.moveX = dx / d;
  LINEUP_PAD.moveY = dy / d;
  LINEUP_PAD.mag = 1;
  // Jog in from distance, walk the last few yards, so nobody overshoots his own mark.
  LINEUP_PAD.turbo = false;
  e.slow = d > PLAYAI.LINEUP_JOG_DIST ? PLAYAI.LINEUP_JOG : PLAYAI.LINEUP_WALK;
  updatePlayer(e, LINEUP_PAD, dt);
  return false;
}

/** Every seat with a person in it. */
const activeSeats = () => state.seats.filter((s) => s.active);

/** The seat sitting on a given team, or null when the CPU has it. */
const seatOfTeam = (team) => state.seats.find((s) => s.active && s.team === team) || null;

/**
 * Somebody in the wrong shirt takes a run at the man on the ground. Picked at the whistle: near
 * enough to get there, on his feet, and in the mood.
 */
function maybeCheapShot(victim) {
  const g = state.game;
  g.deadExtra = 0;
  if (!victim || victim.state !== 'down' || rand() >= LATE.CHANCE) return;
  let who = null;
  let best = LATE.RANGE;
  for (const e of state.entities) {
    if (e.team === victim.team || e.state !== 'run' || (seatFor(e) && !state.autopilot)) continue;
    const d = Math.hypot(e.x - victim.x, e.y - victim.y);
    if (d > 2.4 && d < best) { best = d; who = e; }
  }
  if (!who) return;
  who.lateAim = victim;
  who.late = true;
  g.deadExtra = LATE.EXTRA;
}

const LATE_PAD = { moveX: 0, moveY: 0, mag: 1, turbo: true, aPressed: false, bPressed: false, cPressed: false };

function badIntentions(e) {
  const v = e.lateAim;
  const dx = v.x - e.x;
  const dy = v.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  LATE_PAD.moveX = dx / d;
  LATE_PAD.moveY = dy / d;
  LATE_PAD.mag = e.lateDone ? 0 : 1;
  LATE_PAD.turbo = !e.lateDone;
  LATE_PAD.bPressed = !e.lateDone && d < MOVES.DIVE_SPEED * MOVES.DIVE_TIME * 0.6;
  return LATE_PAD;
}

/** The seat driving this entity, if any. */
function seatFor(e) {
  for (const s of state.seats) if (s.active && s.player === e) return s;
  return null;
}

function updateHumanTarget() {
  for (const seat of activeSeats()) updateSeatTarget(seat);
  // `state.player` and `state.onDefense` stay as seat 0's view of the world, because the camera,
  // the HUD and the hit reactions all read them and none of them need to know about a second
  // person.
  state.player = state.seats[0].player;
  state.onDefense = state.seats[0].onDefense;
}

/**
 * Who this seat is driving, resolved every frame.
 *
 * CO-OP is the interesting case: two seats on the SAME team must never end up on the same body, or
 * both players push one man around and the second controller does nothing. The rule is possession
 * — whoever is carrying the ball belongs to the seat that already had him, and the other seat is
 * pushed onto somebody else. That is what makes "throw it to your mate and he runs it in" work:
 * the ball changes hands and so does the camera's idea of who matters.
 */
function updateSeatTarget(seat) {
  const g = state.game;
  const ball = state.ball;
  seat.onDefense = g.possession !== seat.team;
  const mate = coopMate(seat);

  if (!seat.onDefense) {
    const carrier = ball.state === 'carried' && ball.carrier?.team === seat.team ? ball.carrier : null;
    if (carrier) {
      // The carrier goes to whoever was already driving him. In solo and versus there is only one
      // seat on this team so this is always true and nothing changes.
      if (!mate || mate.player !== carrier) {
        seat.player = carrier;
        return;
      }
      // My partner has the ball — take somebody else and go block, or get open.
      if (!seat.player || seat.player === carrier || seat.player.team !== seat.team) {
        seat.player = offensiveHelper(seat, carrier);
      }
      offenceSwitch(seat, carrier);
      return;
    }
    if (!seat.player || seat.player.team !== seat.team || (mate && mate.player === seat.player)) {
      seat.player = seat.slot === 0
        ? state.offense.find((e) => e.role === 'QB')
        : offensiveHelper(seat, null);
    }
    offenceSwitch(seat, null);
    return;
  }

  // On defense, an interception hands you the returner.
  if (ball.state === 'carried' && ball.carrier && ball.carrier.team === seat.team) {
    if (!mate || mate.player !== ball.carrier) {
      seat.player = ball.carrier;
      return;
    }
  }
  if (!seat.player || seat.player.team === g.possession || (mate && mate.player === seat.player)) {
    seat.player = nearestDefenderTo(seat);
  }
  const p = pad(seat.slot);
  // Tab is slot 0's switch key; slot 1 uses its own pad's start button (numpad Enter / gamepad).
  const wantsSwitch = button(p.startPressed, ...(seat.slot === 0 ? ['Tab'] : []));
  if (wantsSwitch) {
    p.startPressed = false;
    cycleDefenderFor(seat);
  }
}

/** The other seat, when it is on the same team. Null in solo and in versus. */
function coopMate(seat) {
  for (const s of state.seats) {
    if (s !== seat && s.active && s.team === seat.team) return s;
  }
  return null;
}

/**
 * A body for the co-op partner who does NOT have the ball.
 *
 * Prefers an eligible receiver: being the target of your partner's pass is the whole appeal of
 * co-op offense, and standing on a guard is not. Falls back to anyone at all rather than returning
 * null, because a seat with no player is a controller that does nothing.
 */
function offensiveHelper(seat, avoid) {
  const mate = coopMate(seat);
  const taken = new Set([avoid, mate?.player].filter(Boolean));
  const eligible = state.eligibles.filter((e) => e && !taken.has(e));
  if (eligible.length) {
    // Nearest to the ball, so the second player starts somewhere the play is going.
    const b = state.ball;
    return eligible.slice().sort((a, c) =>
      Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0];
  }
  return state.offense.find((e) => !taken.has(e)) || null;
}

/** In co-op the off-ball player can cycle through his side's other men, same button as defense. */
function offenceSwitch(seat, carrier) {
  if (!coopMate(seat)) return;
  const p = pad(seat.slot);
  const wants = button(p.startPressed, ...(seat.slot === 0 ? ['Tab'] : []));
  if (!wants) return;
  p.startPressed = false;
  const mate = coopMate(seat);
  const taken = new Set([carrier, mate?.player].filter(Boolean));
  const list = state.offense.filter((e) => !taken.has(e));
  if (!list.length) return;
  const i = list.indexOf(seat.player);
  seat.player = list[(i + 1) % list.length];
  audio.blip(660, 0.05, 0.1);
}

/**
 * Throw mode: while a human QB has the ball behind the line on a pass play, A/B/C target the
 * three eligible receivers instead of triggering juke/dive/spin.
 */
function resolveThrowMode(p, seat) {
  const g = state.game;
  const ball = state.ball;
  const qb = seat.player;

  seat.throwMode =
    !seat.onDefense &&
    g.phase === 'live' &&
    g.playCall?.kind === 'pass' &&
    ball.state === 'carried' &&
    ball.carrier === qb &&
    qb.role === 'QB' &&
    qb.y < g.losY;

  if (!seat.throwMode) {
    seat.charge = 0;
    seat.chargeSlot = -1;
    return;
  }

  // Show the charge building while held.
  const held = [p.aHeldT, p.bHeldT, p.cHeldT];
  const down = [p.a, p.b, p.c];
  seat.chargeSlot = -1;
  seat.charge = 0;
  for (let i = 0; i < 3; i++) {
    if (down[i]) {
      seat.chargeSlot = i;
      seat.charge = chargeFrom(held[i]);
    }
  }

  const released = [p.aReleased, p.bReleased, p.cReleased];
  for (let i = 0; i < 3; i++) {
    if (!released[i]) continue;
    const target = state.eligibles[i];
    if (target) doThrow(target, chargeFrom(held[i]));
    p.aReleased = p.bReleased = p.cReleased = false;
    p.aHeldT = p.bHeldT = p.cHeldT = 0;
    return;
  }

  // Clicking or tapping a receiver's badge throws to him — click for a bullet, hold for a lob.
  const tap = consumeTap();
  if (tap && typeof tap.id === 'string' && tap.id.startsWith('recv')) {
    const idx = Number(tap.id.slice(4));
    const target = state.eligibles[idx];
    if (target) doThrow(target, chargeFrom(tap.heldT));
  }
}

function chargeFrom(heldT) {
  if (heldT <= BALL.TAP_TIME) return 0;
  return clamp((heldT - BALL.TAP_TIME) / (BALL.CHARGE_TIME - BALL.TAP_TIME), 0, 1);
}

/** The pad handed to the human's entity, with throw buttons filtered out of the move actions. */
const ctrlPad = {};
/**
 * The pad a human-driven player actually moves on.
 *
 * AUTOPLAY blends: the AI supplies the STICK and the person keeps every BUTTON. That is what makes
 * it feel like playing rather than watching — turbo, juke, dive and spin all still fire on your
 * man, and only the steering is taken off your hands. `ai` is the pad the AI would have used for
 * this same player, computed by the caller.
 */
function humanPad(p, seat, ai) {
  Object.assign(ctrlPad, p);
  if (ai && (autoplayOn() || p.mag < 0.2)) {
    ctrlPad.moveX = ai.moveX;
    ctrlPad.moveY = ai.moveY;
    ctrlPad.mag = ai.mag;
    // The AI's own turbo decision is a floor, not a ceiling — holding it still does something.
    ctrlPad.turbo = ctrlPad.turbo || ai.turbo;
  }
  // In throw mode the action buttons pick a receiver instead of juking, so they must not also
  // fire the evasive moves. Read from the SEAT, since two people can be in different modes.
  if (seat ? seat.throwMode : state.throwMode) {
    ctrlPad.aPressed = false;
    ctrlPad.bPressed = false;
    ctrlPad.cPressed = false;
  }
  return ctrlPad;
}

function consumeEdges(p) {
  p.aPressed = false;
  p.bPressed = false;
  p.cPressed = false;
  p.startPressed = false;
  p.altPressed = false;
  p.pausePressed = false;
}

// ---------------------------------------------------------------------------------------------
// Ball actions
// ---------------------------------------------------------------------------------------------

/**
 * Who ends up with the football on a run-family play.
 *
 * The handoff is AUTOMATIC and identical for a human and the CPU — on a called run the back
 * gets the ball, full stop. A quarterback who keeps it on a dive isn't running the play. The
 * only place a choice exists is the option, and there it is a real one: keep it, or pitch.
 */
function updateBallExchange(dt, hp, seat) {
  const g = state.game;
  const ball = state.ball;
  const play = g.playCall;

  if (seat) {
    seat.pitchLive = false;
    seat.pitchTarget = null;
  }

  if (!play || g.phase !== 'live' || ball.state !== 'carried' || !ball.carrier) return;
  const qb = ball.carrier;
  if (qb.role !== 'QB') return; // the exchange already happened

  const slot = play.pitchTo ?? play.handoffTo ?? 0;
  const back = state.eligibles[slot];
  if (!back || back.state !== 'run') return;

  if (play.kind === 'run') {
    if (Math.hypot(back.x - qb.x, back.y - qb.y) < BALL.HANDOFF_RADIUS) doHandoff(back);
    return;
  }

  if (play.kind === 'pitch') {
    // A toss goes immediately — just late enough to read as a toss and not a snap.
    if (g.phaseT > PLAYAI.TOSS_DELAY) doPitch(back);
    return;
  }

  if (play.kind !== 'option') return;

  // The pitch is only live while the play is still going sideways and hasn't crossed the line.
  const past = qb.y - g.losY;
  const live = g.phaseT < PLAYAI.PITCH_WINDOW && past < PLAYAI.PITCH_MAX_DOWNFIELD;
  if (seat) {
    seat.pitchLive = live;
    seat.pitchTarget = live ? back : null;
  }
  if (!live) return;

  // `seat` is null when the computer has the ball, which is also the only time the CPU branch
  // below should run.
  if (seat && hp && !state.autopilot) {
    // The human pitches with the spin button; spin is suppressed while the pitch is live so
    // one press can't do both.
    if (hp.cPressed) {
      hp.cPressed = false;
      doPitch(back);
    }
    return;
  }

  // CPU: keep it until the edge closes, then pitch.
  let pressure = Infinity;
  for (const d of state.defense) {
    if (d.state !== 'run') continue;
    pressure = Math.min(pressure, Math.hypot(d.x - qb.x, d.y - qb.y));
  }
  if (pressure < PLAYAI.OPTION_PITCH_PRESSURE) doPitch(back);
}

function doPitch(to) {
  const ball = state.ball;
  if (ball.state !== 'carried' || !ball.carrier || !to) return;
  const from = ball.carrier; // pitchTo clears the carrier, so grab him before the handoff
  pitchTo(ball, ball.carrier, to);
  state.pitchLive = false;
  state.pitchTarget = null;
  audio.whoosh(520, 900, 0.09, 0.14);
  say('PITCH!', 0.7);
  call('pitch', from);
}

/**
 * THE RUNNING CALL — the play narrated while it happens. See FLOW in game/announcer.js.
 *
 * Called every live frame. Each beat fires at most once a play (`state.flow`, reset in
 * setupPlay), and `narrate` itself skips anything that would talk over a real call — so this can
 * afford to ask freely and let the booth decide.
 */
function narratePlay() {
  const g = state.game;
  const f = state.flow;
  const ball = state.ball;
  if (!f || ball.state !== 'carried' || !ball.carrier) return;
  const c = ball.carrier;
  const C = COMMENTARY;
  // Any second now there will be something worth saying, and he should not be in the middle of something else.
  if (c.y > 100 - C.FLOW_HUSH) return;

  // The quarterback in the pocket: pressure first, because it is the more urgent thing to say.
  if (c.role === 'QB' && c.y < g.losY) {
    f.inPocket = true;
    if (!f.pressure && nearestFoe(c) < C.FLOW_PRESSURE_DIST) {
      f.pressure = true;
      narrate('pressure', facts(null, { qb: c, by: nearestOpponent(c), brief: true }));
    } else if (!f.pocket && g.phaseT > C.FLOW_POCKET_TIME) {
      f.pocket = true;
      narrate('pocket', facts(null, { qb: c, brief: true }));
    }
    return;
  }
  // He was dropping back and now he is over the line with it.
  if (c.role === 'QB' && f.inPocket && !f.scramble) {
    f.scramble = true;
    narrate('scramble', facts(null, { qb: c, brief: true }));
  }

  // A runner in the open, called off the yard markers as he passes them.
  const gained = c.y - g.losY;
  const mark = Math.floor(c.y / 10) * 10;
  if (gained > C.FLOW_MARK_AFTER && mark > f.lastMark && mark > 0 && mark < 100 && f.marks < C.FLOW_MAX_MARKS) {
    f.lastMark = mark;
    f.marks++;
    if (mark >= 80 && !f.redZone) {
      f.redZone = true;
      narrate('redZone', facts(c, { brief: true }));
    } else {
      narrate(mark === 50 ? 'midfield' : 'progress', facts(c, { brief: true, yard: mark < 50 ? mark : 100 - mark }));
    }
  }
  if (!f.daylight && gained > C.FLOW_DAYLIGHT_AFTER && nearestFoeAhead(c) > C.FLOW_DAYLIGHT_ROOM) {
    f.daylight = true;
    narrate('daylight', facts(c, { brief: true }));
  }
  // A juke that actually beat somebody — the cooldown jumping is the tell that one just happened.
  if (c.jukeCd > f.prevJuke + 0.01 && nearestFoe(c) < C.FLOW_JUKE_DIST && (f.jukes = (f.jukes || 0) + 1) <= 2) narrate('juke', facts(c, { brief: true }));
  f.prevJuke = c.jukeCd;
}

/** A fresh running call for a new play. `lastMark` starts at the line so the first call is the next marker. */
function newFlow(losY) {
  return {
    inPocket: false, pocket: false, pressure: false, scramble: false,
    lastMark: Math.floor(losY / 10) * 10, marks: 0, redZone: false, daylight: false, prevJuke: 0,
  };
}

/** Distance to the nearest opponent who is still on his feet. */
function nearestFoe(c) {
  let best = Infinity;
  for (const e of state.entities) {
    if (e.team === c.team || e.state === 'down') continue;
    best = Math.min(best, Math.hypot(e.x - c.x, e.y - c.y));
  }
  return best;
}

/** Nearest opponent who is not already beaten — anyone more than a yard behind him is chasing. */
function nearestFoeAhead(c) {
  let best = Infinity;
  for (const e of state.entities) {
    if (e.team === c.team || e.state === 'down' || e.y < c.y - 1) continue;
    best = Math.min(best, Math.hypot(e.x - c.x, e.y - c.y));
  }
  return best;
}

function doHandoff(to) {
  const ball = state.ball;
  if (ball.state !== 'carried' || !to) return;
  attachTo(ball, to);
  to.assignment = 'carry';
  narrate('handoff', facts(to, { brief: true }));
  audio.blip(300, 0.05, 0.1);
}

function doThrow(target, charge) {
  const ball = state.ball;
  const g = state.game;
  if (ball.state !== 'carried' || !ball.carrier) return;
  throwTo(ball, ball.carrier, target, charge, rand);
  state.charge = 0;
  state.chargeSlot = -1;
  audio.whoosh(700, 1500, 0.1, 0.18);
  state.thrownY = ball.thrownBy?.y ?? g.losY;
  brain.observeThrow(ball.thrownBy || state.offense.find((o) => o.role === 'QB'), target);
  // Deep or short is the depth of the target past the passer, which is what a viewer sees.
  narrate(target && target.y - (ball.thrownBy?.y ?? g.losY) > COMMENTARY.FLOW_DEEP ? 'throwDeep' : 'throwShort', facts(target, { qb: ball.thrownBy, brief: true }));
  g.passesThrown = (g.passesThrown || 0) + 1;
}

function handleBallEvent(ev) {
  const g = state.game;
  switch (ev.type) {
    case 'catch':
      audio.blip(760, 0.08, 0.16);
      say(ev.contested ? 'WHAT A GRAB!' : 'CAUGHT', 0.9);
      state.caughtY = ev.by.y;
      call(g.isKickoff ? 'fielded' : ev.contested ? 'contested' : 'caught', ev.by, { by: ev.contested ? nearestOpponent(ev.by) : null });
      brain.observeCatch(ev.by, ev.contested);
      ev.by.assignment = 'carry';
      ev.by.burstT = PLAYAI.CATCH_BURST_TIME;
      break;
    case 'drop':
      audio.blip(200, 0.12, 0.16);
      // A muffed kickoff is a live ball, not an incompletion.
      if (g.isKickoff) {
        say('MUFFED IT!', 1.2);
        shakeLoose(state.ball, ev.x, ev.y, 1.2, (rand() - 0.5) * 7, (rand() - 0.5) * 7, 5);
        break;
      }
      say('DROPPED IT!', 1.1);
      call('drop', ev.by);
      brain.observeDrop(ev.by);
      endPlay('incomplete');
      break;
    case 'incomplete':
      // A kickoff that hits the turf is NOT an incomplete pass. Routing it through the pass
      // rules increments the down on a drive that hasn't started and leaves isKickoff set,
      // which strands the play until the stall valve fires.
      if (g.isKickoff) {
        // A kickoff on the ground is anybody's. A punt nobody wanted is just down.
        if (g.kick === 'PUNT') { say('DOWNED', 1.1); endReturn(ev.y, ev.x); } else {
          say('IT IS A LIVE BALL!', 1.2);
          shakeLoose(state.ball, ev.x, ev.y, 0.2, (rand() - 0.5) * 6, -2 - rand() * 4, 6);
        }
        break;
      }
      say(ev.brokenUpBy ? 'BROKEN UP!' : 'INCOMPLETE', 1.0);
      call(ev.brokenUpBy ? 'brokenUp' : 'incomplete', ev.brokenUpBy || null, { t: ev.brokenUpBy ? null : g.possession });
      brain.observeIncomplete(ev.brokenUpBy);
      audio.blip(220, 0.1, 0.14);
      endPlay('incomplete');
      break;
    case 'intercept':
      say('INTERCEPTED!', 1.6);
      call('intercept', ev.by);
      brain.observeInterception(ev.by);
      state.tape.mark('int', { give: brain.mem.giveaways.length - 1, by: nameOf(ev.by) });
      creditBigPlay(ev.by, 'int');
      state.cam.addShake(9);
      state.flash = 0.14;
      ev.by.assignment = 'carry';
      g.pendingTurnover = true;
      ev.by.burstT = PLAYAI.CATCH_BURST_TIME;
      break;
    case 'pitchloose':
      // A pitch on the deck is a live ball, so the play keeps going — that is the risk you
      // take by pitching rather than keeping it.
      say(ev.muffed ? 'MUFFED THE PITCH!' : 'LOOSE BALL!', 1.4);
      call('pitchLoose');
      audio.blip(200, 0.14, 0.18);
      state.cam.addShake(7);
      break;
    case 'recover':
      say('RECOVERED!', 1.2);
      call('recover', ev.by);
      // WHOSE BALL IT IS NOW. This was missing: only an interception ever set the turnover, so a
      // defense that fell on a fumble was tackled with it and then handed it straight back.
      if (g.isKickoff && ev.by.team !== g.possession) g.isKickoff = false;
      g.pendingTurnover = ev.by.team !== g.possession;
      brain.observeRecovery(ev.by);
      // He is a runner now, whatever he was. A quarterback who falls on it does not get to throw it.
      ev.by.assignment = 'carry';
      break;
  }
}

/** After the whistle, and nobody is throwing a flag. */
function lateHit(ev) {
  const g = state.game;
  state.lateHits++;
  audio.thud(ev.force * 1.1);
  state.cam.addShake(ev.force * HIT.SHAKE_PER_FORCE * 0.8);
  state.hitstop = HIT.HITSTOP;
  state.flash = 0.1;
  state.bursts.push({ x: ev.x, y: ev.y, t: 0, force: 0.9 });
  ev.hitter.celebrateT = CELEB.POSE_TIME;
  say(pick(LATE_LINES), 1.5);
  call('lateHit', ev.hitter, { by: ev.victim });
  brain.observeLateHit(ev.hitter, ev.victim);
  state.tape.mark('latehit', { force: ev.force, by: nameOf(ev.hitter), victim: nameOf(ev.victim), team: ev.hitter.team });
  if (ev.victim.roster) {
    chargeWind(state.squad, ev.victim.team, ev.victim.roster, LATE.WIND);
    rollInjury(state.squad, ev.victim.team, ev.victim.roster, ev.force, rand);
  }
  // Stay and look at it.
  g.deadExtra = Math.max(g.deadExtra || 0, g.phaseT - RULES.DEAD_BALL_TIME + LATE.AFTER);
}

function handleHitEvent(ev) {
  if (ev.type === 'spinoff') {
    audio.thud(ev.force * 0.5);
    state.cam.addShake(ev.force * HIT.SHAKE_PER_FORCE * 0.45);
    if (ev.hitter === state.player) {
      state.spinBreaks++;
      state.combo++;
      state.comboT = 2.6;
      say(pick(SPIN_LINES), 1.0);
    }
    state.broke = (state.broke || 0) + 1;
    call('spinoff', ev.hitter, { by: ev.victim });
    brain.observeBrokenTackle(ev.hitter);
    return;
  }
  if (ev.type === 'late') { lateHit(ev); return; }
  if (ev.type !== 'hit') return;
  brain.observeHit(ev);

  // A heavy enough hit can hurt somebody. Rolled here rather than inside hits.js because that
  // file is PURE — it returns events and touches no game state, which is what lets DBG.feel()
  // re-run contact headless. Injuries are squad book-keeping, so they belong on this side.
  if (ev.victim?.roster) {
    rollInjury(state.squad, ev.victim.team, ev.victim.roster, ev.force, rand);
  }

  // Staggers are line play — a dozen of them happen every snap. Freezing the sim and shaking
  // the camera for each one turns the trenches into a stutter machine, so only real knockdowns
  // get the full treatment.
  if (!ev.knockdown) {
    audio.thud(ev.force * 0.35);
    state.cam.addShake(ev.force * HIT.SHAKE_PER_FORCE * 0.12);
    return;
  }

  audio.thud(ev.force);
  state.cam.addShake(ev.force * HIT.SHAKE_PER_FORCE);
  // Hitstop is reserved for HIGHLIGHTS, not every tackle. Freezing on all knockdowns ate 26%
  // of live time in a 24-play sample — with gang tackles that's several freezes a snap, which
  // reads as a stuttering game rather than as impact.
  if (ev.big) {
    state.hitstop = Math.min(HIT.HITSTOP * (ev.force / HIT.POP_REF), HIT.HITSTOP_MAX);
  }

  // Big hits on the ball carrier shake it loose.
  const ball = state.ball;
  if (ball.carrier === ev.victim && ev.hitter.team !== ev.victim.team) state.tackler = ev.hitter;
  if (ball.state === 'carried' && ball.carrier === ev.victim && !state.game.clockPlay) {
    if (rand() < fumbleChance(ev.victim, ev.force) * (state.game.isKickoff ? FUMBLE.KICK : 1)) {
      shakeLoose(ball, ev.victim.x, ev.victim.y, ev.victim.z + 1, ev.victim.vx * 0.4 + (rand() - 0.5) * 8, ev.victim.vy * 0.4 + (rand() - 0.5) * 8, 6);
      say('FUMBLE!', 1.6);
      call('fumble', ev.victim, { by: ev.hitter });
      brain.observeFumble(ev.victim, ev.hitter);
      state.tape.mark('fumble', { give: brain.mem.giveaways.length - 1, by: nameOf(ev.hitter), victim: nameOf(ev.victim), force: ev.force });
      state.flash = 0.16;
    }
  }

  // --- the celebration ---------------------------------------------------------------------
  if (ev.big) {
    ev.hitter.celebrateT = CELEB.POSE_TIME;
    // Called BEFORE creditBigPlay so that if this hit is the one that lights him up, the fire
    // line lands last and wins. Same priority band, and the later call takes the microphone.
    call(ev.monster ? 'monsterHit' : 'bigHit', ev.hitter, { by: ev.victim, y: ev.victim.y });
    creditBigPlay(ev.hitter, 'hit');
    state.tape.mark('hit', { force: ev.force, by: nameOf(ev.hitter), victim: nameOf(ev.victim), team: ev.hitter.team });
    state.bursts.push({ x: ev.x, y: ev.y, t: 0, force: clamp((ev.force || 20) / 34, 0.5, 1.8) });
    // A MONSTER hit earns the full treatment: the world drops into slow motion for a beat so
    // you actually watch the body land, instead of it happening between two frames.
    if (ev.monster && state.time - (state.lastSlowmo ?? -99) > CELEB.SLOWMO_COOLDOWN) {
      state.lastSlowmo = state.time;
      state.slowmoT = CELEB.SLOWMO_TIME;
      state.flash = 0.2;
      say(pick(MONSTER_LINES), 1.5);
    }
  }
  // NOTE: getting knocked down deliberately does NOT break a streak. That rule isn't in the
  // design — fire is "three consecutive big plays until the possession ends" — and adding it
  // made the streak unreachable: big hits are spread across fourteen players, so anyone who
  // earned one was flattened by somebody else long before he could earn a third.

  if (ev.hitter === state.player) {
    state.hits++;
    state.combo++;
    state.comboT = 2.6;
    state.bestHit = Math.max(state.bestHit, ev.force);
    if (ev.big && !ev.monster) {
      state.flash = 0.12;
      say(pick(BIG_HIT_LINES), 1.1);
    }
  } else if (ev.victim === state.player) {
    state.combo = 0;
    state.flash = 0.08;
  }
}

// ---------------------------------------------------------------------------------------------
// On fire
// ---------------------------------------------------------------------------------------------

const heat = createHeat();

/**
 * Credit a qualifying big play — a touchdown, a long gain, a big hit, a sack, or an interception. Three in a
 * row by the same player and he goes up.
 */
function creditBigPlay(e, kind) {
  if (!e) return;
  e.fireStreak++;
  if (e.onFire || e.fireStreak < perkStreak(e.team, FIRE.STREAK)) return;

  e.onFire = true;
  e.fireUnit = state.offense.includes(e) ? 'offense' : 'defense';
  e.fireT = 0;
  const mine = e === state.player;
  say(mine ? 'YOU ARE ON FIRE!' : `#${e.num} IS ON FIRE!`, 2.2);
  call('onFire', e);
  audio.whoosh(300, 1700, 0.16, 0.5);
  state.flash = 0.16;
  state.cam.addShake(9);
}


/** Nearest player from the other team — used to credit whoever made the sack. */
function nearestOpponent(e) {
  let best = null;
  let bd = Infinity;
  for (const o of state.entities) {
    if (o.team === e.team) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}

/** A long run or catch that did not go all the way is a big play too. */
function bigGain(c) {
  const g = state.game;
  if (c.team === g.possession && !g.isKickoff && c.y - g.losY >= FIRE.GAIN) creditBigPlay(c, 'gain');
}

/** One side of the ball gave it up, or gave up points, and its fires go out. See game/fire.js. */
function douse(team, unit) {
  const any = heat.douse(team, unit, state.entities);
  if (!any) return;
  audio.blip(180, 0.16, 0.14);
  // A score is news enough by itself.
  if (unit === 'defense') return;
  say('FIRE IS OUT', 1.0);
  if (any.name) call('fireOut', any);
}

// ---------------------------------------------------------------------------------------------
// Play end
// ---------------------------------------------------------------------------------------------

function checkPlayEnd() {
  const g = state.game;
  const ball = state.ball;

  if (ball.state === 'carried' && ball.carrier) {
    const c = ball.carrier;

    // Reached the endzone.
    if (c.team === g.possession && c.y >= 100) {
      touchdown();
      return;
    }
    // Interception returned all the way back.
    if (c.team !== g.possession && c.y <= 0) {
      const scoop = brain.mem.giveaways[brain.mem.giveaways.length - 1]?.kind === 'fumble';
      say(scoop ? 'SCOOP AND SCORE!' : 'PICK SIX!', 2.2);
      call(scoop ? 'scoopSix' : 'pickSix', c);
      brain.observeScore(c.team, RULES.TD_POINTS, 'td');
      state.tape.mark('sixed', { score: brain.mem.scores.length - 1, by: nameOf(c) });
      douse(g.possession, 'offense');
      turnover(g, 0, c.x);
      scoreTouchdown(g);
      closeOutPlay(0);
      state.flash = 0.2;
      state.cam.addShake(16);
      return;
    }
    // A kick return ends where he goes down: that spot becomes 1st and 30.
    if (g.isKickoff && (c.state === 'down' || c.x < 0.2 || c.x > FIELD.WIDTH - 0.2)) {
      const gain = c.y - g.fieldedY;
      if (gain >= RULES.BIG_RETURN) say(`${Math.round(gain)}-YARD RETURN!`, 1.5);
      call(gain >= RULES.BIG_RETURN ? 'bigreturn' : 'returned', c, { by: tacklerOf(c), gain });
      endReturn(c.y, c.x);
      return;
    }

    // Tackled.
    if (c.state === 'down') {
      // Behind your own goal line is a safety, not a normal spot. Without this the line of
      // scrimmage walks backwards past zero and jams against the field clamp.
      if (c.team === g.possession && c.y <= 0) {
        safety();
        return;
      }
      if (g.pendingTurnover) {
        call('pickReturn', c, { by: tacklerOf(c) });
        endPlay('intercept', c.y, c.x);
      } else {
        // A sack — the quarterback dropped behind the line — is a qualifying big play for
        // whoever brought him down.
        if (c.role === 'QB' && c.y < g.losY - 1) {
          const sacker = nearestOpponent(c);
          call('sack', sacker, { qb: c, y: c.y, gain: g.losY - c.y });
          brain.observeSack(sacker, c, c.y - g.losY);
          if (sacker) creditBigPlay(sacker, 'sack');
          if (sacker) state.tape.mark('sack', { by: nameOf(sacker), victim: nameOf(c), team: sacker.team });
          say('SACKED!', 1.3);
        } else if (c.y < g.losY - 0.5) {
          call('stuffed', c, { by: tacklerOf(c), gain: g.losY - c.y });
        } else {
          // The ordinary tackle. Nearly every play ends here, so without a call the booth is
          // silent for most of the game and only wakes up for scores.
          call('tackle', c, { by: tacklerOf(c) });
          bigGain(c);
        }
        endPlay('tackle', c.y, c.x);
      }
      return;
    }
    // Out of bounds.
    if (c.x < 0.2 || c.x > FIELD.WIDTH - 0.2) {
      if (c.team === g.possession && c.y > g.losY) { call('sideline', c); bigGain(c); }
      endPlay('oob', c.y, c.x);
      return;
    }
  }

  // A loose ball that stops moving with nobody on it.
  if (ball.state === 'loose' && ball.looseT > 3.5) {
    if (g.isKickoff) endReturn(ball.y, ball.x); else endPlay('fumble-dead', ball.y, ball.x);
  }

  // Safety valve. A play this long is a bug, so complain loudly rather than papering over it. A kick
  // return gets longer: a man can weave the length of the field, and used to be whistled dead running.
  if (g.phaseT > (g.isKickoff ? RULES.STALL_KICK : RULES.STALL)) {
    console.warn(`[stall] play ran ${g.phaseT.toFixed(1)}s`, {
      ball: ball.state,
      carrier: ball.carrier && `${ball.carrier.role}#${ball.carrier.num} team${ball.carrier.team}`,
      possession: g.possession,
      play: g.playCall && g.playCall.id,
    });
    if (g.isKickoff) endReturn(ball.y, ball.x); else endPlay('tackle', ball.y, ball.x);
  }
}

function safety() {
  const g = state.game;
  g.lastResult = 'safety';
  douse(g.possession, 'offense');
  g.clockStopped = true;
  say('SAFETY!', 2.0);
  call('safety', state.ball.carrier, { t: 1 - g.possession });
  audio.blip(160, 0.2, 0.2);
  state.cam.addShake(10);
  brain.observeScore(1 - g.possession, RULES.SAFETY_POINTS, 'safety');
  closeOutPlay(0);
  const scoring = scoreSafety(g);
  // The team that gave up the safety kicks off to the team that scored it.
  startKickoff(1 - scoring);
}

function touchdown() {
  const g = state.game;
  g.lastResult = 'touchdown';
  const scorer = state.ball.carrier;
  // Before he is given credit for it, so a man this one lights up has it all still to come.
  if (!g.isKickoff) heat.scored(g.possession, state.entities);
  if (scorer) creditBigPlay(scorer, 'td');
  if (!g.isKickoff) douse(1 - g.possession, 'defense');
  brain.observeRun(scorer);
  brain.observeScore(g.possession, RULES.TD_POINTS, 'td');
  state.tape.mark('td', { score: brain.mem.scores.length - 1, by: nameOf(scorer) });
  if (g.playCall && !g.isKickoff) state.coach.record(g.possession, g.playCall, g.defCall, 100 - g.losY);
  say('TOUCHDOWN!', 2.4);
  // After creditBigPlay, so the touchdown call beats an ignition line — a score outranks
  // everything, and this is the one place the ordering goes the other way.
  call('touchdown', scorer, { y: 100 });
  audio.blip(880, 0.16, 0.22);
  audio.whistle();
  state.cam.addShake(15);
  state.flash = 0.2;
  // Six points now; the extra point is a real kick you have to hit.
  scoreTouchdown(g);
  closeOutPlay(100);
}

// ---------------------------------------------------------------------------------------------
// THE FIELD GOAL — a lined-up play kicked at the real posts. The physics is game/kicking.js; the
// tuning, and the reasoning behind the gesture, is KICK in tuning.js.
// ---------------------------------------------------------------------------------------------

/** The extra point: the same play as a field goal, from a short fixed distance, dead centre. */
function startPat() {
  const g = state.game;
  g.losY = GOAL_Y - RULES.PAT_DISTANCE + KICK.HOLD_DEPTH;
  g.ballX = GOAL_X;
  beginKick('pat');
}

// ---------------------------------------------------------------------------------------------
// Special teams. The original design ruled out punts and field goals; the play-call menu asked
// for a third category, and an empty category is not a category. A field
// goal is the lined-up play in `beginKick`, and a punt or a kickoff the one in `beginBoot`.
// ---------------------------------------------------------------------------------------------

/** A field goal from wherever the drive stalled. The distance is honest: line, hold, end zone. */
function startFieldGoal() {
  beginKick('fg');
  say(`${Math.round(state.pat.plan.distance)}-YARD ATTEMPT`, 1.4);
}

/**
 * Line up a kick. Both units walk out of the huddle into the field-goal and block sets exactly as
 * they would for a scrimmage down, and the team's kicker is painted into the slot the running
 * back would have filled.
 *
 * Everything fixed about the attempt — distance, wind, how much ring it needs, how much the
 * target sways — is decided here, once, and drawn from for the rest of the play.
 */
function beginKick(kind) {
  const g = state.game;
  g.isKickoff = false;
  const team = g.possession;
  setupPlay(FG_SET, FG_BLOCK_SET);

  const kicker = state.offense.find((e) => e.kickJob === 'kicker');
  const holder = state.offense.find((e) => e.kickJob === 'holder');
  const spec = kickerFor(matchup[team]);
  if (kicker) {
    paint(kicker, team, 'offense', state.offense.indexOf(kicker), spec);
    kicker.role = 'K';
  }

  const holdX = g.ballX;
  const holdY = g.losY - KICK.HOLD_DEPTH;
  // A left-footed kicker approaches from the other side, and his holder kneels on the other side.
  if (spec.foot === 'L') for (const e of [kicker, holder]) if (e) e.homeX = 2 * holdX - e.homeX;

  const wind = rollWind(rand, windiness());
  const plan = planKick(spec, holdX, holdY, wind);
  const seat = seatOfTeam(team);
  state.pat = {
    active: true,
    kind,
    team,
    slot: seat ? seat.slot : -1,
    human: !!seat && !state.autopilot && !autoplayOn(),
    stage: 'lineup',
    t: 0,
    stageT: 0,
    setT: 0,
    spec,
    plan,
    wind,
    kicker,
    holder,
    losY: g.losY,
    holdX,
    holdY,
    // The target: where it has been steered, and where the sway has it right now.
    steer: 0,
    swayT: rand() * 10,
    aimX: GOAL_X,
    // The gesture.
    pressT: 0,
    fill: 0,
    released: null,
    aimAtRelease: GOAL_X,
    strikeAt: null,
    // A FRESH press is needed: the button that locked in the play call may still be held down.
    prevDown: true,
    cpu: null,
    // The flight.
    fb: null,
    hook: 0,
    crossed: false,
    verdict: null,
    verdictAt: 0,
    snapFrom: null,
  };
  if (kind === 'fg') jinx(state.pat);
  if (!state.pat.human) state.pat.cpu = cpuKick(state.pat.plan, wind, kickSkill(spec), rand);

  // The camera rides behind the kicker, and nobody drives a body during the kick.
  for (const s of state.seats) if (s.active && s.team === team && kicker) s.player = kicker;
  state.player = state.seats[0].player;
  g.phase = 'pat';
  g.phaseT = 0;
  consumeAimDrag();
}

/**
 * THE JINX. Now and then somebody in the booth says how good he has been, and that is that: the target swings wider and
 * the green gets smaller. It is only a jinx if the line gets out, muted or not: there is always the caption. A daily drive is the
 * same for everybody, so there are none there.
 */
function jinx(pk) {
  const g = state.game;
  const onTheLine = g.quarter >= 4 && Math.abs(g.score[0] - g.score[1]) <= 3;
  if (arcade.live?.kind === 'daily' || rand() >= (onTheLine ? KICK.JINX.LATE_ODDS : KICK.JINX.ODDS)) return;
  const t = pk.team;
  state.kickYear[t] ??= state.careerGame && season.active() ? season.kicksOf(matchup[t])
    : madeUpSeason(matchup[t], 5 + Math.floor(rand() * 9), Math.floor(rand() * 1e6));
  wrapUp();
  const claim = claimFor(state.kickYear[t], state.kicks[t], pk.plan.distance, rand);
  if (!claim || !call('jinx', pk.kicker, { t, claim })) return;
  pk.jinx = claim;
  pk.plan = jinxed(pk.plan);
}

/** How well the CPU strikes it: the kicker's own accuracy, nudged by the difficulty setting. */
function kickSkill(spec) {
  const acc = spec?.kicking?.accuracy ?? 70;
  const nerve = state.pat?.jinx ? KICK.JINX.CPU : 1;
  return clamp((0.3 + ((acc - 50) / 100) * 0.9) * cpuSpeedScale() * nerve, 0.15, 0.95);
}

const lerpN = (a, b, t) => a + (b - a) * t;

/** Move the ball and keep its previous position for the renderer's interpolation. */
function placeBall(x, y, z) {
  const b = state.ball;
  b.px = b.x;
  b.py = b.y;
  b.pz = b.z;
  b.x = x;
  b.y = y;
  b.z = z;
}

/** Steer one body toward a point at a fraction of his speed; stand still once he is there. */
function steerBody(e, tx, ty, dt, slow = 1, turbo = false) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.25) {
    updatePlayer(e, NULL_PAD, dt);
    return true;
  }
  LINEUP_PAD.moveX = dx / d;
  LINEUP_PAD.moveY = dy / d;
  LINEUP_PAD.mag = 1;
  LINEUP_PAD.turbo = turbo;
  e.slow = slow;
  updatePlayer(e, LINEUP_PAD, dt);
  return false;
}

/**
 * Run the kick, a stage at a time:
 *
 *   lineup   both units walk to their marks
 *   ready    set; the target sways and the stick leans on it; waiting on the press
 *   snap     PRESS snapped it. Holding fills the ring, RELEASING kicks — the ball travels to the
 *            holder, the kicker runs up, the rush comes. Still holding at BLOCK_TIME: blocked.
 *   flight   the ball flies as physics through the wind and is judged at the goal plane
 *   done     the verdict holds, then the kickoff or the turnover
 */
function updatePat(dt) {
  const pk = state.pat;
  pk.t += dt;
  pk.stageT += dt;

  // The gesture is read from the HELD state, not the press edges: a press and its release can be
  // a second apart across many substeps, and an edge would be consumed by the first of them.
  const p = pad(pk.slot >= 0 ? pk.slot : 0);
  const down = pk.human && (p.a || p.b || p.c || p.start);
  const pressed = down && !pk.prevDown;
  pk.prevDown = down;

  // The target sways from the moment the units are on the field, and the stick leans on it.
  if (pk.stage === 'lineup' || pk.stage === 'ready' || pk.stage === 'snap') {
    pk.swayT += dt;
    if (pk.human) {
      // A finger moves it as far as the finger moved, on the screen, at the posts.
      const drag = pk.slot === 0 ? consumeAimDrag() : 0;
      const yards = drag ? drag / ((pk.boot ? state.cam.project(pk.aimX, pk.landY) : state.cam.project(pk.aimX, GOAL_Y, STADIUM.CROSSBAR_Z)).s || 12) : 0;
      const [lo, hi] = pk.boot ? [-BOOT.EDGE - pk.holdX, FIELD.WIDTH + BOOT.EDGE - pk.holdX] : [-KICK.STEER_MAX, KICK.STEER_MAX];
      pk.steer = clamp(pk.steer + p.moveX * (pk.boot ? BOOT.STEER_SPEED : KICK.STEER_SPEED) * dt + yards, lo, hi);
    }
    pk.aimX = (pk.boot ? pk.holdX : GOAL_X) + pk.steer + swayAt(pk.plan, pk.swayT, pk.fill);
  }

  switch (pk.stage) {
    case 'lineup': {
      const allSet = simulateBodies(dt, true);
      pk.setT = allSet ? pk.setT + dt : 0;
      // Pressing early is the same as the snap button on a scrimmage down: it skips the wait.
      if (pressed) startKickSnap(pk);
      else if (pk.setT >= PLAYAI.LINEUP_SET_BEAT || pk.stageT > PLAYAI.LINEUP_MAX) toKickStage(pk, 'ready');
      return;
    }
    case 'ready': {
      simulateBodies(dt, false);
      if (pressed || (!pk.human && pk.stageT >= (pk.boot ? BOOT.READY_BEAT : KICK.READY_BEAT) && (!pk.jinx || boothQuiet(0) || pk.stageT > KICK.JINX.WAIT))) startKickSnap(pk);
      else if (pk.stageT > KICK.IDLE_LIMIT) {
        // Nobody pressed. The snap goes anyway, and the computer kicks it — a ring released the
        // instant it starts would be a dud the player never chose.
        pk.human = false;
        pk.cpu = pk.boot ? cpuBoot(pk.plan, kickSkill(pk.spec), rand) : cpuKick(pk.plan, pk.wind, kickSkill(pk.spec), rand);
        startKickSnap(pk);
      }
      return;
    }
    case 'snap':
      (pk.boot ? updateBootSnap : updateKickSnap)(pk, dt, down, pressed);
      return;
    case 'flight':
      (pk.boot ? updateBootFlight : updateKickFlight)(pk, dt);
      return;
  }
}

function toKickStage(pk, stage) {
  pk.stage = stage;
  pk.stageT = 0;
}

/** THE SNAP. The ball leaves the spot for the holder, and the ring starts to fill. */
function startKickSnap(pk) {
  toKickStage(pk, 'snap');
  pk.pressT = 0;
  const ball = state.ball;
  const from = ballVisual(ball);
  pk.snapFrom = { x: from.x, y: from.y, z: from.z };
  // Inert from here: no carrier and no physics of its own — the kick moves it.
  ball.state = 'kicked';
  ball.carrier = null;
  ball.spotted = false;
  ball.spotHolder = null;
  ball.snapFx = null;
  ball.kickPose = 'flight';
  ball.x = ball.px = from.x;
  ball.y = ball.py = from.y;
  ball.z = ball.pz = from.z;
  // Everybody comes up out of his stance at the snap — except the holder, who stays down.
  for (const e of state.entities) if (e !== pk.holder) e.isSet = false;
  audio.thud(3);
}

function updateKickSnap(pk, dt, down, pressed) {
  pk.pressT += dt;
  const t = pk.pressT;

  // The ring, and the release.
  if (pk.released == null) {
    pk.fill = Math.min(1, t / KICK.FILL_TIME);
    // Somebody who TAPS it has snapped the ball and wants to tap again to kick it. No kick is that short.
    if (pk.human && !down && pk.fill < KICK.TAP) pk.tapped = true;
    const letGo = !pk.human ? pk.fill >= pk.cpu.fill : pk.tapped ? pressed : !down;
    if (letGo) {
      pk.released = pk.fill;
      pk.aimAtRelease = pk.human ? pk.aimX : pk.cpu.aim;
      // He cannot strike it before it is down and he has got to it.
      pk.strikeAt = Math.max(t, KICK.APPROACH_TIME, KICK.SNAP_TIME + 0.06);
    }
  }

  // The ball: back to the holder, then held on the spot, end up.
  const ball = state.ball;
  if (t < KICK.SNAP_TIME) {
    const k = t / KICK.SNAP_TIME;
    const f = pk.snapFrom;
    placeBall(lerpN(f.x, pk.holdX, k), lerpN(f.y, pk.holdY, k),
      lerpN(f.z, KICK.TEE_Z, k) + Math.sin(Math.PI * k) * 0.35);
    ball.spin += dt * 30;
  } else {
    placeBall(pk.holdX, pk.holdY, KICK.TEE_Z);
    ball.kickPose = 'tee';
  }

  // The bodies. Everyone is stepped exactly once.
  const footSide = pk.spec.foot === 'L' ? 1 : -1;
  const lunge = !pk.strikeAt && t > KICK.BLOCK_TIME - 0.35;
  for (const e of state.entities) {
    beginStep(e);
    e.slow = 1;
    if (e === pk.kicker) {
      // A few strides in once the snap is on its way, then he plants beside the ball and waits.
      if (t > KICK.SNAP_TIME * 0.5) steerBody(e, pk.holdX + footSide * 0.55, pk.holdY - 0.45, dt, 0.68);
      else updatePlayer(e, NULL_PAD, dt);
    } else if (state.defense.includes(e)) {
      // The rush. The line meets the line and leans on it; the leaper comes up the middle; and if
      // the kick is still not away, the edge man on the kicking side comes clean.
      const edge = e.role === 'CB' && Math.sign(e.homeX - pk.holdX) === footSide;
      if (lunge && edge) steerBody(e, pk.holdX, pk.holdY + 0.4, dt, 1, true);
      else steerBody(e, lerpN(e.homeX, pk.holdX, 0.2), pk.losY + 0.25, dt, 0.55);
    } else {
      updatePlayer(e, NULL_PAD, dt);
    }
    updateViewFx(e, dt);
  }
  state.cam.follow(state.player, dt);

  if (pk.strikeAt != null && t >= pk.strikeAt) {
    kickIt(pk);
    return;
  }
  if (t >= KICK.BLOCK_TIME) blockIt(pk);
}

/** The strike. The ball leaves the tee as physics, and the leaper goes up for it. */
function kickIt(pk) {
  const { ball, hook } = strike(pk.plan, pk.aimAtRelease, pk.released);
  pk.fb = ball;
  pk.hook = hook;
  if (pk.kicker) pk.kicker.kickPoseT = SPRITE.KICK_POSE_TIME;
  state.ball.kickPose = 'flight';
  const leaper = state.defense.find((e) => e.kickJob === 'leaper');
  if (leaper && leaper.z <= 0.01) leaper.vz = KICK.LEAPER_JUMP;
  audio.thud(7);
  audio.whoosh(300, 780, 0.09, 0.35);
  toKickStage(pk, 'flight');
}

/** Too slow. Somebody gets a hand on it, and it goes nowhere. */
function blockIt(pk) {
  pk.fb = {
    x: pk.holdX, y: pk.holdY + 0.5, z: 0.9,
    vx: (rand() - 0.5) * 7, vy: -1.5 - rand() * 2.5, vz: 5.5 + rand() * 2,
  };
  pk.hook = 0;
  pk.crossed = true;
  pk.verdict = { result: false, reason: 'BLOCKED!', blocked: true };
  pk.verdictAt = pk.t;
  state.cam.addShake(9);
  audio.thud(10);
  toKickStage(pk, 'flight');
  announceKick(pk);
}

function updateKickFlight(pk, dt) {
  const b = pk.fb;
  const px = b.x;
  const py = b.y;
  const pz = b.z;
  // A blocked ball has no wind and no hook worth the name — it just falls.
  stepBall(b, dt, pk.verdict?.blocked ? { x: 0, y: 0 } : pk.wind, pk.hook);
  state.ball.spin += dt * 16;

  // THE GOAL PLANE.
  if (!pk.crossed && b.y >= GOAL_Y) {
    const k = (GOAL_Y - py) / (b.y - py || 1);
    const j = judgeCrossing(px + (b.x - px) * k, pz + (b.z - pz) * k);
    pk.crossed = true;
    pk.verdictAt = pk.t;
    if (j.doink) doink(pk, j.doink, b);
    else pk.verdict = j;
    announceKick(pk);
  }
  // Came down before it got there.
  if (!pk.crossed && b.z <= 0) {
    pk.crossed = true;
    pk.verdictAt = pk.t;
    pk.verdict = { result: false, reason: 'SHORT' };
    announceKick(pk);
  }
  // On the ground it bounces, end over end, and dies.
  if (b.z <= 0) {
    b.z = 0;
    b.vz = Math.abs(b.vz) * 0.35;
    b.vx *= 0.6;
    b.vy *= 0.6;
    if (b.vz < 0.8) b.vz = 0;
  }
  placeBall(b.x, b.y, Math.max(0, b.z));

  // Everybody stops to watch it.
  for (const e of state.entities) {
    beginStep(e);
    e.slow = 1;
    updatePlayer(e, NULL_PAD, dt);
    updateViewFx(e, dt);
  }
  // The camera goes WITH the ball toward the posts — the "is it good?" moment is at the goal, not
  // back at the hold — but never so far that the posts leave the frame.
  CAM_TARGET.x = lerpN(state.player?.x ?? b.x, b.x, 0.5);
  CAM_TARGET.y = Math.min(lerpN(state.player?.y ?? b.y, b.y, 0.6), GOAL_Y - KICK.CAM_GOAL_GAP);
  CAM_TARGET.vx = 0;
  CAM_TARGET.vy = 0;
  state.cam.follow(CAM_TARGET, dt);

  if (pk.crossed && pk.t - pk.verdictAt > KICK.RESULT_HOLD) finishKick(pk);
}

/** A point for the camera to track during the flight. Reused, not allocated per frame. */
const CAM_TARGET = { x: 0, y: 0, vx: 0, vy: 0, speed: 0, turboActive: false };

/**
 * DOINK. The ball hits the woodwork and the coin decides which way it goes — the one place the
 * game is allowed to be unfair, and the one everybody remembers.
 */
function doink(pk, where, b) {
  const good = rand() < 0.5;
  if (where === 'bar') {
    if (good) {
      b.vz = Math.abs(b.vz) * 0.4 + 2.2;
      b.vy *= 0.45;
    } else {
      b.y = GOAL_Y - 0.05;
      b.vy = -Math.abs(b.vy) * 0.35;
      b.vz = Math.abs(b.vz) * 0.3 + 1.6;
    }
  } else {
    // Off an upright: back across the goal mouth, or away outside it.
    const inward = Math.sign(GOAL_X - b.x) || 1;
    b.vx = (good ? inward : -inward) * (2.5 + rand() * 2);
    b.vy *= good ? 0.55 : 0.25;
  }
  pk.verdict = {
    result: good,
    doink: where,
    reason: good ? 'DOINK... AND IT IS GOOD!' : 'DOINK! NO GOOD!',
  };
  call('doink');
  audio.blip(1500, 0.07, 0.3);
  audio.blip(1180, 0.12, 0.2);
  state.cam.addShake(5);
}

/** Score it, say it, and let the booth react. */
function announceKick(pk) {
  const g = state.game;
  const isFg = pk.kind === 'fg';
  const v = pk.verdict;
  if (isFg) state.kicks[pk.team].push(Math.round(pk.plan.distance) * (v.result ? 1 : -1));
  if (v.result) {
    if (isFg) { heat.scored(pk.team, state.entities); douse(1 - pk.team, 'defense'); }
    g.score[pk.team] += isFg ? RULES.FG_POINTS : RULES.PAT_POINTS;
    if (isFg) brain.observeScore(pk.team, RULES.FG_POINTS, 'fg');
    else brain.observeExtraPoint(pk.team, RULES.PAT_POINTS);
    say(v.reason, 1.4);
    if (pk.jinx && !v.doink) call('jinxBeat', pk.kicker, { t: pk.team, kick: pk.plan.distance, heard: 'fgGood' });
    else if (!v.doink) call(isFg ? 'fgGood' : 'patGood', null, { t: pk.team, kick: pk.plan?.distance });
    audio.blip(980, 0.14, 0.2);
  } else {
    say(v.reason, 1.6);
    if (pk.jinx && !v.blocked) call('jinxed', pk.kicker, { t: pk.team, kick: pk.plan.distance, heard: 'fgMiss' });
    else if (v.blocked) call('fgBlocked');
    else if (!v.doink) call(isFg ? 'fgMiss' : 'patMiss', null, { t: pk.team, kick: pk.plan?.distance });
    if (isFg) brain.observeMissedKick(pk.team);
    audio.blip(180, 0.2, 0.18);
  }
}

/** A made field goal or any extra point kicks off; a missed field goal turns it over at the line. */
function finishKick(pk) {
  pk.active = false;
  killBall(state.ball);
  state.ball.kickPose = null;
  if (pk.kind === 'fg' && !pk.verdict?.result) {
    const g = state.game;
    turnover(g, pk.losY, g.ballX);
    douse(pk.team, 'offense');
    beginPlayCall();
    return;
  }
  startKickoff(pk.team);
}


// ---------------------------------------------------------------------------------------------
// KICKOFFS AND PUNTS. Kicked like a field goal, at a spot on the ground instead of at the posts, seen from behind the man
// kicking it; then the picture cuts to the man under it, the field turns round, and it is an ordinary live ball. The numbers
// are game/boot.js and BOOT. Both use the 'pat' phase and `state.pat`, with `pk.boot` set, so the HUD, the touch buttons,
// the crowd and the wind treat them as the kicks they are.
// ---------------------------------------------------------------------------------------------

/**
 * Positions a return man can come from.
 *
 * Skill spots only. A guard with a freak returns rating is a joke the game does not need, and a
 * lineman standing at the goal line waiting for a kickoff reads as a bug rather than a decision.
 */
const RETURN_ROLES = new Set(['RB', 'WR', 'CB', 'S']);

/** `kickingTeam` just scored; the other team returns it. */
function startKickoff(kickingTeam) {
  const g = state.game;
  if (resolveQuarterBoundary() || overtimeSettled(1 - kickingTeam)) return;
  overtimeMove(g, 1 - kickingTeam);
  newDrive(g, kickingTeam, BOOT.TEE);
  beginBoot('KICKOFF');
  audio.whistle();
}

function startPunt() {
  beginBoot('PUNT');
  call('punt', null, { t: state.game.possession });
}

/**
 * Who is out there on a kick. Coverage is the kicking side's defense and the return team is the other side's offense, but
 * for the two men it is about, and a quarterback, who has no business in front of eleven men with a running start.
 *
 * WHO FIELDS IT is a rating, not a position, picked from the WHOLE roster. The next `setupPlay()` repaints everybody from
 * the depth chart, so nothing leaks into scrimmage downs.
 */
function dressKick(team, kickers, receivers) {
  const other = 1 - team;
  kickers.forEach((e, i) => {
    paint(e, team, 'defense', i, i === KICK_SLOT ? kickerFor(matchup[team]) : undefined);
    e.role = i === KICK_SLOT ? 'K' : e.roster?.role || 'LB';
  });
  const squad = rosterFor(matchup[other]).players;
  receivers.forEach((e, i) => {
    if (i === KICK_SLOT) paint(e, other, 'offense', i, bestReturner(squad.filter((p) => RETURN_ROLES.has(p.role))) || undefined);
    else if (i === 3) paint(e, other, 'defense', 2);
    else paint(e, other, 'offense', i);
    e.role = e.roster?.role || 'WR';
  });
}

function beginBoot(kind) {
  const g = state.game;
  const team = g.possession;
  const kickoff = kind === 'KICKOFF';
  g.isKickoff = false;
  g.pendingTurnover = false;
  setupPlay(kickoff ? KICKOFF_SET : PUNT_SET, kickoff ? KICKOFF_RETURN_SET : PUNT_RETURN_SET);
  dressKick(team, state.offense, state.defense);
  for (const e of state.offense) e.restFacing = 0;
  for (const e of state.defense) e.restFacing = Math.PI;

  const kicker = state.offense[KICK_SLOT];
  const spec = kickerFor(matchup[team]);
  const holdX = g.ballX;
  const holdY = kickoff ? g.losY : Math.max(FIELD.Y_MIN + 2, g.losY - BOOT.DEPTH);
  if (kickoff) { if (spec.foot === 'L') kicker.homeX = 2 * holdX - kicker.homeX; } else kicker.homeY = holdY;
  const wind = rollWind(rand, windiness());
  const plan = planBoot(kind, spec, holdX, holdY, wind);
  // Deep enough for the best this man can do, and no deeper than the goal line.
  const deep = state.defense[KICK_SLOT];
  deep.homeY = Math.min(kickoff ? 95 : 93, landing(plan, holdX, BOOT.CLEAN).y - 2);

  const seat = seatOfTeam(team);
  state.pat = {
    active: true, boot: true, kind, team, slot: seat ? seat.slot : -1,
    human: !!seat && !state.autopilot && !autoplayOn(),
    stage: kickoff ? 'ready' : 'lineup', t: 0, stageT: 0, setT: 0,
    spec, plan, wind, kicker, holder: null, losY: g.losY, holdX, holdY,
    // The target: `aimX` across, and `landY` down the field, which is wherever the ring says.
    steer: 0, swayT: rand() * 10, aimX: holdX, landY: landing(plan, holdX, plan.need + plan.band / 2).y,
    pressT: 0, fill: 0, released: null, aimAtRelease: holdX, strikeAt: null, prevDown: true, cpu: null,
    fb: null, land: null, fate: null, flightT: 0, told: false, verdict: null, snapFrom: null,
  };
  if (!state.pat.human) state.pat.cpu = cpuBoot(plan, kickSkill(spec), rand);

  for (const s of state.seats) if (s.active && s.team === team) s.player = kicker;
  state.player = state.seats[0].player;
  // It is forty yards from the huddle to where he waits, so he did not go to the huddle.
  Object.assign(deep, { x: deep.homeX, px: deep.homeX, dx: deep.homeX, y: deep.homeY, py: deep.homeY, dy: deep.homeY });
  if (kickoff) {
    // Everybody is where he belongs already, and the ball is on the tee.
    for (const e of state.entities) {
      const x = e.homeX + (e === kicker || e === deep ? 0 : (rand() - 0.5) * 3);
      Object.assign(e, { x, px: x, dx: x, y: e.homeY, py: e.homeY, dy: e.homeY });
    }
    Object.assign(state.ball, { state: 'kicked', carrier: null, spotted: false, spotHolder: null, kickPose: 'tee' });
    for (let i = 0; i < 2; i++) placeBall(holdX, holdY, KICK.TEE_Z);
  }
  // Behind the kicker, whoever is watching.
  state.cam.snapTo(kickoff ? kicker : { x: kicker.homeX, y: kicker.homeY });
  g.phase = 'pat';
  g.phaseT = 0;
  consumeAimDrag();
}

/** From the press to the foot. */
function updateBootSnap(pk, dt, down, pressed) {
  pk.pressT += dt;
  const t = pk.pressT;
  const punt = pk.kind === 'PUNT';
  if (pk.released == null) {
    pk.fill = Math.min(1, t / BOOT.FILL_TIME);
    if (pk.human && !down && pk.fill < KICK.TAP) pk.tapped = true;
    const letGo = !pk.human ? pk.fill >= pk.cpu.fill : (pk.tapped ? pressed : !down) || (!punt && t >= BOOT.LATE);
    if (letGo) {
      pk.released = pk.fill;
      pk.aimAtRelease = pk.human ? pk.aimX : pk.cpu.aim;
      pk.strikeAt = Math.max(t, punt ? BOOT.PUNT_TIME : BOOT.RUN_UP);
    }
  }
  pk.landY = landing(pk.plan, pk.aimX, pk.released ?? pk.fill).y;

  const ball = state.ball;
  if (punt) {
    const k = Math.min(1, t / BOOT.SNAP_TIME);
    const f = pk.snapFrom;
    placeBall(lerpN(f.x, pk.holdX, k), lerpN(f.y, pk.holdY + 0.45, k), lerpN(f.z, 1.1, k) + Math.sin(Math.PI * k) * 0.8);
    if (k < 1) ball.spin += dt * 30;
    else ball.kickPose = null;
  } else {
    placeBall(pk.holdX, pk.holdY, KICK.TEE_Z);
    ball.kickPose = 'tee';
  }

  const foot = pk.spec.foot === 'L' ? 1 : -1;
  // When the foot will get there, or before he has let go, when it should.
  const strike = pk.strikeAt ?? Math.max(BOOT.RUN_UP, (pk.plan.need + pk.plan.band / 2) * BOOT.FILL_TIME);
  const lunge = punt && t > BOOT.BLOCK_TIME - 0.6;
  for (const e of state.entities) {
    beginStep(e);
    e.slow = 1;
    const i = (state.offense.includes(e) ? state.offense : state.defense).indexOf(e);
    if (e === pk.kicker) {
      if (!punt) steerBody(e, pk.holdX + foot * 0.5, pk.holdY - 0.45, dt, 0.62);
      else if (pk.strikeAt != null) steerBody(e, pk.holdX + foot * 0.3, pk.holdY + 0.4, dt, 0.4);
      else updatePlayer(e, NULL_PAD, dt);
    } else if (!punt && i !== 3 && state.offense.includes(e) && strike - t < BOOT.COVER_RUN) steerBody(e, e.x, Math.max(e.y, pk.holdY - 0.5), dt, 1, true);
    else if (!punt || i === KICK_SLOT) updatePlayer(e, NULL_PAD, dt);
    // The two wide men go at the snap, and the two across from them go with them.
    else if (i >= 5) steerBody(e, e.homeX, e.y + 12, dt, 0.45);
    else if (state.defense.includes(e)) {
      if (lunge && i === (foot < 0 ? 2 : 3)) steerBody(e, pk.holdX, pk.holdY + 0.6, dt, 1.25, true);
      else steerBody(e, lerpN(e.homeX, pk.holdX, 0.25), pk.losY + 0.2, dt, 0.5);
    } else updatePlayer(e, NULL_PAD, dt);
    updateViewFx(e, dt);
  }
  state.cam.follow(pk.kicker, dt);

  if (pk.strikeAt != null && t >= pk.strikeAt) { bootIt(pk); return; }
  if (punt && t >= BOOT.BLOCK_TIME) blockPunt(pk);
}

/** It is away. */
function bootIt(pk) {
  pk.land = landing(pk.plan, pk.aimAtRelease, pk.released);
  pk.fate = outcomeOf(pk.plan, pk.land, rand);
  if (pk.kicker) pk.kicker.kickPoseT = SPRITE.KICK_POSE_TIME;
  state.ball.kickPose = 'flight';
  // Whoever can get to it first, and it is the returner's if he is close.
  let bd = Infinity;
  state.defense.forEach((e, i) => {
    const d = Math.hypot(e.x - pk.land.x, e.y - pk.land.y) - (i === KICK_SLOT ? 12 : 0);
    if (d < bd) { bd = d; pk.fielder = i; }
  });
  audio.thud(8);
  audio.whoosh(300, 780, 0.09, 0.35);
  audio.swell(0.8);
  state.cam.addShake(3);
  const punt = pk.kind === 'PUNT';
  if (punt) { brain.observePunt(pk.team); douse(pk.team, 'offense'); }
  const kick = pk.land.carry - (punt ? BOOT.DEPTH : 0);
  if (pk.land.shank > 0.35) { say('SHANKED IT!', 1.4); call('shank', pk.kicker, { t: pk.team, kick }); } else if (punt) call('punted', null, { t: pk.team, kick });
  else call('kickoff', null, { t: 1 - pk.team });
  toKickStage(pk, 'flight');
}

/** He had it too long. */
function blockPunt(pk) {
  brain.observePunt(pk.team);
  douse(pk.team, 'offense');
  pk.fate = { what: 'blocked', at: clamp(100 - pk.holdY, 1, 99), x: pk.holdX, t: 0 };
  pk.fb = { x: pk.holdX, y: pk.holdY + 0.6, z: 1, vx: (rand() - 0.5) * 7, vy: -1 - rand() * 3, vz: 6 };
  state.ball.kickPose = 'flight';
  state.cam.addShake(9);
  audio.thud(10);
  toKickStage(pk, 'flight');
}

function updateBootFlight(pk, dt) {
  pk.flightT += dt;
  const t = pk.flightT;
  const { land, fate } = pk;
  state.ball.spin += dt * 16;
  if (fate.what === 'blocked') {
    const b = pk.fb;
    stepBall(b, dt);
    if (b.z < 0) { b.z = 0; b.vz = Math.abs(b.vz) * 0.4; b.vx *= 0.6; b.vy *= 0.6; }
    placeBall(b.x, b.y, b.z);
  } else if (t <= land.hang) {
    const p = bootAt(pk.plan, land, t);
    placeBall(p.x, p.y, p.z);
  } else {
    // On the ground: a hop or two and it is where it is going.
    const k = Math.min(1, (t - land.hang) / BOOT.ROLL_TIME);
    const on = fate.what === 'out' || !fate.y ? land.y + 4 : fate.what === 'touchback' && !fate.rolled ? land.y + 3 : fate.y;
    placeBall(land.x, lerpN(land.y, on, 1 - (1 - k) ** 2), Math.abs(Math.sin(k * Math.PI * 3)) * 1.3 * (1 - k));
  }

  // The coverage goes down the field, the wall drops back to where it will be wanted, and he goes and stands under it.
  for (const [i, e] of state.offense.entries()) {
    beginStep(e);
    if (e === pk.kicker || i === 3 || !land) steerBody(e, i === 3 ? pk.holdX : e.x, e.y + (land && t > 0.4 ? 9 : 0), dt, 0.7);
    else steerBody(e, land.x + (e.homeX - land.x) * 0.5, Math.min(e.y + 12, Math.max(land.y - PLAYAI.KICK_HALO, e.y)), dt, pk.kind === 'PUNT' ? 0.95 : 1, true);
    updateViewFx(e, dt);
  }
  for (const [i, e] of state.defense.entries()) {
    beginStep(e);
    const [ax, ahead] = RETURN_WALL[i];
    if (!land || fate.what !== 'live') updatePlayer(e, NULL_PAD, dt);
    else if (i === pk.fielder) { const d = Math.hypot(land.x - e.x, land.y - e.y); steerBody(e, land.x, land.y, dt, clamp(d / PLAYAI.SETTLE, 0.12, 1), d > PLAYAI.SETTLE); }
    else steerBody(e, clamp(land.x + ax, 2, FIELD.WIDTH - 2), land.y - ahead, dt, 1, true);
    updateViewFx(e, dt);
  }
  const b = state.ball;
  CAM_TARGET.x = lerpN(pk.holdX, b.x, 0.6);
  CAM_TARGET.y = Math.min(lerpN(pk.holdY, b.y, 0.72), 86);
  state.cam.follow(CAM_TARGET, dt);

  if (fate.what === 'live') {
    if (t >= land.hang * BOOT.CUT) cutToReturn(pk);
    return;
  }
  if (!pk.told && t >= fate.t) { pk.told = true; pk.verdictAt = pk.t; tellBoot(pk); }
  if (pk.told && pk.t - pk.verdictAt > BOOT.RESULT_HOLD) finishBoot(pk);
}

/** Nobody is bringing this one back. Say what happened to it. */
function tellBoot(pk) {
  const { what, at } = pk.fate;
  const punt = pk.kind === 'PUNT';
  const t = pk.team;
  const kick = pk.land ? pk.land.carry - (punt ? BOOT.DEPTH : 0) : 0;
  pk.verdict = { result: what === 'downed' || (punt && what === 'out' && at <= 15) };
  audio.whistle();
  // Yard lines in a call are from the side of whoever has the ball, and until this is over that is still the kicker.
  const o = { t, y: 100 - at, spotFor: t, kick };
  if (what === 'touchback') { say('TOUCHBACK', 1.4); call('touchback', null, o); }
  else if (what === 'blocked') { say('BLOCKED!', 1.8); call('puntBlocked', null, o); state.crowdFlash = 2; }
  else if (what === 'out' && !punt) { say('KICKED IT OUT OF BOUNDS', 1.6); call('kickOut', pk.kicker, o); }
  else if (at <= 10) { say(`${what === 'out' ? 'OUT' : 'DOWN'} AT THE ${Math.round(at)}!`, 1.8); call('pinned', pk.kicker, o); }
  else say(`${what === 'out' ? 'OUT OF BOUNDS' : 'DOWNED'} AT THE ${Math.round(at)}`, 1.4);
}

/** The other side's ball, where it lay. */
function finishBoot(pk) {
  const g = state.game;
  pk.active = false;
  killBall(state.ball);
  state.ball.kickPose = null;
  newDrive(g, 1 - pk.team, pk.fate.at);
  g.ballX = toHash(FIELD.WIDTH - pk.fate.x);
  g.lastResult = pk.kind === 'PUNT' ? 'punt' : 'kickoff';
  g.clockStopped = true;
  beginPlayCall();
}

/**
 * THE CUT. The ball is on its way down, and from here on it is the return: the receiving side has the ball, so the field
 * turns round and they are the ones going up the screen. Everybody keeps his place and his speed, seen from the other end.
 */
function cutToReturn(pk) {
  const g = state.game;
  const { land } = pk;
  const W = FIELD.WIDTH;
  const turn = (list) => list.map((e) => ({ x: W - e.x, y: 100 - e.y, vx: -e.vx, vy: -e.vy, speed: e.speed, facing: e.facing + Math.PI, animT: e.animT, homeX: W - e.homeX }));
  const cover = turn(state.offense);
  const back = turn(state.defense);
  const from = { x: W - state.ball.x, y: 100 - state.ball.y, z: state.ball.z };
  const spot = { x: W - land.x, y: 100 - land.y };
  const left = land.hang - pk.flightT;
  pk.active = false;

  newDrive(g, 1 - pk.team, clamp(spot.y, 1, 99));
  setupPlay();
  dressKick(pk.team, state.defense, state.offense);
  const place = (e, k) => { Object.assign(e, k); e.px = e.dx = e.x; e.py = e.dy = e.y; };
  state.offense.forEach((e, i) => {
    place(e, back[i]);
    const [ax, ahead] = RETURN_WALL[i];
    e.homeX = clamp(spot.x - ax, 2, W - 2);
    e.homeY = spot.y + ahead;
    Object.assign(e, { restFacing: 0, route: null, blockTarget: null, assignment: 'block', kickJob: null });
  });
  state.defense.forEach((e, i) => {
    place(e, cover[i]);
    // The kicker and the man in the middle are the last line.
    Object.assign(e, { restFacing: Math.PI, assignment: 'rush', rushDelay: 0, coverTarget: null, deep: false, blockedT: 0, last: i === KICK_SLOT ? -1 : i === 3 ? 1 : 0 });
  });
  const fielder = state.offense[pk.fielder ?? KICK_SLOT];
  fielder.eligible = true;
  fielder.assignment = 'carry';

  const pull = pullOf(land);
  Object.assign(state.ball, {
    state: 'flight', carrier: null, thrownBy: null, intendedFor: fielder, lateral: false, team: 1 - pk.team, isKick: true, pull,
    kickPose: null, spotted: false, spotHolder: null, flightT: 0, originX: from.x, originY: from.y,
    vx: (spot.x - from.x) / left, vy: (spot.y - from.y) / left, vz: (1.2 - from.z) / left + (pull * left) / 2,
  });
  for (let i = 0; i < 2; i++) placeBall(from.x, from.y, from.z);
  Object.assign(state.ball, { dx: from.x, dy: from.y, dz: from.z });

  g.isKickoff = true;
  g.kick = pk.kind;
  g.fieldedY = spot.y;
  g.clockStopped = false;
  g.phase = 'live';
  g.phaseT = 0;
  seedSeats(fielder, (s) => s.team === pk.team);
  UNDER_IT.x = spot.x;
  UNDER_IT.y = spot.y + 3;
  state.cam.snapTo(UNDER_IT);
}
/** Where the camera looks while a kick is coming down: at the man under it, not at the ball. */
const UNDER_IT = { x: 0, y: 0, vx: 0, vy: 0, speed: 0, turboActive: false };

/** A return is over, one way or another, and they start from here. */
function endReturn(y, x) {
  const g = state.game;
  if (g.phase !== 'live') return;
  g.phase = 'dead';
  g.phaseT = 0;
  g.lastResult = 'return';
  g.clockStopped = true;
  g.pendingEnd = { reason: 'return', endY: clamp(y, 1, 99), endX: x };
  audio.whistle();
  killBallSoon();
}

/**
 * The outcomes that stop the clock at the whistle. A tackle inbounds and a kneel are the ones
 * that do NOT — everything else here matches the real rule closely enough for an arcade game.
 */
const STOPS_CLOCK = new Set(['incomplete', 'oob', 'intercept', 'fumble-dead', 'touchdown', 'safety']);

/**
 * Whistle. `reason` decides both where the ball is spotted and whether the clock keeps running.
 *
 * A stopping outcome freezes the clock through the dead-ball beat AND skips the huddle runoff at
 * the next call. Everything else — a tackle in the field of play, a kneel — leaves it running.
 */
function endPlay(reason, endY, endX) {
  const g = state.game;
  if (g.phase !== 'live') return;
  // Whoever is holding it at the whistle is the man the play was about. Recorded HERE because
  // this is the last moment the carrier reference is still valid — killBallSoon() clears it, and
  // without this every non-scoring run reached the booth with no subject and printed "he".
  if (state.ball.carrier) brain.observeRun(state.ball.carrier);
  g.phase = 'dead';
  g.phaseT = 0;
  g.lastResult = reason;
  g.clockStopped = STOPS_CLOCK.has(reason) || g.pendingTurnover;
  g.clockPlay = null;
  audio.whistle();
  g.pendingEnd = { reason, endY, endX };
  maybeCheapShot(reason === 'tackle' || reason === 'intercept' ? state.ball.carrier : null);
  if (g.playCall && !g.isKickoff) {
    const spot = reason === 'incomplete' ? g.losY : endY;
    state.coach.record(g.possession, g.playCall, g.defCall, g.pendingTurnover ? -99 : (spot ?? g.losY) - g.losY);
  }
  killBallSoon();
}

function killBallSoon() {
  const ball = state.ball;
  if (ball.state === 'flight') killBall(ball);
}

/** Apply the result of the play that just ended, then set up the next one. */
function advanceAfterPlay() {
  const g = state.game;
  const pe = g.pendingEnd || { reason: 'tackle', endY: g.losY, endX: g.ballX };
  g.pendingEnd = null;
  const endY = pe.endY ?? g.losY;

  if (pe.reason === 'return') {
    g.isKickoff = false;
    newDrive(g, g.possession, endY);
    // On the hash, like every other spot.
    g.ballX = toHash(pe.endX ?? g.ballX);
    beginPlayCall();
    return;
  }

  if (pe.reason === 'intercept' || g.pendingTurnover) {
    g.pendingTurnover = false;
    douse(g.possession, 'offense');
    turnover(g, endY, pe.endX ?? g.ballX);
    say('TURNOVER', 1.4);
    closeOutPlay(endY);
    beginPlayCall();
    return;
  }

  // A ball nobody fell on stays with the side that had it, and is spotted like a tackle.

  if (pe.reason === 'incomplete') {
    g.down++;
    if (g.down > RULES.DOWNS) {
      say('TURNOVER ON DOWNS', 1.8);
      call('turnoverOnDowns', null, { t: g.possession, spotFor: 1 - g.possession, y: g.losY });
      brain.observeTurnoverOnDowns(g.possession);
      turnover(g, g.losY, g.ballX);
    }
    closeOutPlay(endY);
    beginPlayCall();
    return;
  }

  const res = spotBall(g, endY, pe.endX ?? g.ballX);
  if (res.result === 'first') {
    say('FIRST DOWN', 1.2);
    state.moved = g.possession;
    audio.blip(720, 0.1);
  } else if (res.result === 'downs') {
    say('TURNOVER ON DOWNS', 1.8);
    // The tackle that stopped them usually said so already.
    if (!state.told.has('tackle')) call('turnoverOnDowns', null, { t: g.possession, spotFor: 1 - g.possession, y: g.losY });
    brain.observeTurnoverOnDowns(g.possession);
    douse(g.possession, 'offense');
    turnover(g, g.losY, g.ballX);
  }
  closeOutPlay(endY);
  beginPlayCall();
}

/**
 * The whistle, as far as the booth is concerned. Runs the full commentary pipeline over
 * everything observed since the snap.
 *
 * Deliberately called AFTER the down, spot and possession have been resolved, so the summary
 * sees the real outcome — a first down, a turnover, a lead change — rather than a guess made
 * while the ball was still rolling. This is also the "post-play" half of the live/post-play
 * split: analysis, storylines and callbacks belong in the pause, not over the top of the play.
 *
 * If the brain decides nothing is worth saying — which is most plays — it says nothing, and
 * the idle chatter fills the gap only when the game itself is quiet too.
 */
function closeOutPlay(endY) {
  settleSquad();
  state.spoke = false;
  brain.endPlay(state.game, endY, state.teams);
  checkGoals();
  const mark = brain.takeRecord();
  if (mark) {
    if (!mark.round && mark.player.team === state.humanTeam) state.brokeRecord = true;
    const who = mark.name.toUpperCase();
    say(mark.round ? `${who}: ${mark.round.toLocaleString('en-US')} CAREER ${mark.say.toUpperCase()}`
      : `${mark.kind === 'game' ? 'SINGLE GAME' : mark.kind === 'season' ? 'SEASON' : 'ALL-TIME'} RECORD: ${who}`, 3);
    state.crowdFlash = 2;
  }
  // Most quiet moments are left for the conversation in the huddle (see `chatter`).
  if (!state.spoke && Math.random() < 0.35) idleChatter();
}

/**
 * The cost of the play just run: who tired, and by how much.
 *
 * Charged at the whistle rather than continuously, because fatigue is a between-plays currency —
 * see the note at the top of squad.js. Exertion is billed per player from the distance he
 * actually covered and the turbo he actually burned, so a lineman who held his ground and a back
 * who carried it forty yards do not come off equally tired.
 */
function settleSquad() {
  const g = state.game;
  const offTeam = g.possession;
  const defTeam = 1 - offTeam;

  const onField = [new Set(), new Set()];
  for (const e of state.entities) {
    if (!e.roster) continue;
    const team = e.team;
    onField[team].add(e.roster);
    const yards = Math.hypot(e.x - (e.snapX ?? e.x), e.y - (e.snapY ?? e.y));
    let turboUsed = Math.max(0, (e.snapTurbo ?? e.turbo) - e.turbo);
    // Emptying the meter costs extra wind on top of the turbo you actually burned. Running
    // yourself into the ground is exactly the thing that should put you on the bench next play,
    // which is what connects the sprint meter to the substitution loop.
    if (e.gassed) turboUsed += SQUAD.GASSED_COST;
    chargeExertion(state.squad, team, e.roster, yards, turboUsed);
  }
  // Which of each team's two units was the one working, so squad.js can tell a genuine bench
  // rest from merely standing on the sideline while the other unit plays.
  endOfPlay(state.squad, 0, onField[0], offTeam === 0 ? 'offense' : 'defense');
  endOfPlay(state.squad, 1, onField[1], offTeam === 1 ? 'offense' : 'defense');

  // Anything worth telling the crowd about.
  const evs = [...takeEvents(state.squad, offTeam), ...takeEvents(state.squad, defTeam)];
  for (const ev of evs) {
    if (ev.type !== 'injury') continue;
    say(ev.injury === 'out' ? 'HE IS NOT GETTING UP' : ev.injury === 'knocked' ? 'HE IS DOWN!' : 'SHAKEN UP', 1.8);
    // One card at a time, and the worst news wins it.
    if (!state.injuryCard || state.injuryCard.plays <= ev.plays) {
      state.injuryCard = { ...ev, next: nextManUp(state.squad, ev.team, ev.player), t: 6 };
    }
    brain.observeInjury(ev.player, ev.injury, ev.plays);
  }
}

/** Tell the booth about substitutions, so a fresh body arriving is something you hear about. */
function announceSubs(subs) {
  for (const s of subs) brain.observeSub(s.on, s.off, s.reason);
}

// ---------------------------------------------------------------------------------------------
// Presentation helpers
// ---------------------------------------------------------------------------------------------

const BIG_HIT_LINES = ['DE-CLEATED!', 'LIGHTS OUT!', 'BODY BAG!', 'SEE YA!', 'OFF THE PLANET!', 'STRETCHER TIME!'];
const LATE_LINES = ['LATE HIT!', 'EXTRACURRICULARS!', 'THE WHISTLE BLEW!', 'NO FLAG! NEVER A FLAG!', 'THAT WAS PERSONAL!', 'STAY DOWN!'];
const SPIN_LINES = ['SPUN HIM!', 'ANKLES GONE!', 'NOT EVEN CLOSE!', 'TOO SLOW!', 'WHIFFED IT!'];
const MONSTER_LINES = ['MONSTER HIT!', 'DECAPITATED!', 'CALL AN AMBULANCE!', 'HE IS FOLDED IN HALF!', 'GOODNIGHT!'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function say(text, seconds = 1.4) {
  state.banner = text;
  state.bannerT = seconds;
}

// ---------------------------------------------------------------------------------------------
// The announcer
// ---------------------------------------------------------------------------------------------

/** Nickname only — "the Stampede", not "the Buffalo Stampede". Shorter reads better out loud. */
const teamName = (i) => (state.teams[i] ? state.teams[i].name : 'offense');

/**
 * THE COMMENTARY BRAIN. Everything the booth knows about the game lives behind this.
 *
 * `main.js` feeds it observations at the existing event seams and it decides, per play, whether
 * anything is worth saying — the full pipeline is documented in `commentary/index.js`. The old
 * `call()` path below still exists for the immediate reflex calls that have to fire mid-play;
 * the brain owns everything that happens at the whistle.
 */
const brain = createCommentary((out) => {
  // The calls on the play itself are made where they happen, with names on them — see `call`.
  if (out.live) return;
  const { lines, importance } = out;
  // One play, one call. If it has already been told, the brain only adds what somebody thinks of it.
  const lead = [...state.told].some((k) => TELLS.has(k)) ? null : lines.lead?.text || null;
  if (speakLines(lead, lines.answer?.text || null, importance)) state.spoke = true;
});

/** Calls that already say how the play came out. */
const TELLS = new Set([
  'tackle', 'sideline', 'stuffed', 'sack', 'incomplete', 'brokenUp', 'drop', 'intercept', 'pickReturn', 'fumble', 'recover',
  'touchdown', 'pickSix', 'scoopSix', 'safety', 'fgGood', 'fgMiss', 'fgBlocked', 'jinxed', 'jinxBeat', 'doink', 'punt', 'turnoverOnDowns',
]);

/** A yard line the way it is said: "their own 34", "the Riptide 12", "midfield". */
function spotWords(y, t) {
  const g = state.game;
  const at = Math.round(clamp(t === g.possession ? y : 100 - y, 0, 100));
  if (at === 50) return 'midfield';
  if (at >= 99) return 'the goal line';
  return at < 50 ? `their own ${Math.max(1, at)}` : `the ${teamName(1 - t)} ${100 - at}`;
}

const ORDINAL = ['', 'first', 'second', 'third', 'fourth'];
const downWords = (down, g) => `${ORDINAL[down]} and ${g.firstDownY >= 100 ? 'goal' : numberWord(Math.max(1, Math.ceil(toGo(g))))}`;

/**
 * WHAT KIND OF NIGHT IT IS, decided once, before the kickoff: the light, who is in the booth, and
 * whether this is a PRIMETIME game with everything that goes with it.
 *
 * A career game earns primetime: any playoff game, two good teams late in the year, or an old
 * rivalry that has stayed close. A quick game gets it about one time in five.
 */
function planBroadcast(ctx) {
  const { crew, lights } = getSettings();
  let big = '';
  if (ctx) {
    const { home, away, h2h } = ctx;
    const good = (t) => t.w > t.l;
    if (ctx.round) big = ctx.round;
    else if (ctx.week >= ctx.weeks - 3 && good(home) && good(away)) big = 'PLAYOFF RACE';
    else if (h2h?.games >= 4 && Math.abs(h2h.homeWins - h2h.awayWins) <= 2) big = 'RIVALRY GAME';
    else if (ctx.week > 3 && home.place <= 2 && away.place <= 2) big = 'BATTLE OF THE BEST';
  } else if (arcade.live) big = arcade.live.last ? arcade.live.title : '';
  else if (Math.random() < 0.2) big = 'GAME OF THE WEEK';
  const primetime = lights === 'primetime' || (lights === 'auto' && !!big);
  state.primetime = primetime ? { title: big || 'GAME OF THE WEEK' } : null;
  state.venueMood = null;
  const slot = primetime || lights === 'night' ? 'night' : lights === 'day' ? 'early' : lights === 'late' ? 'late' : slotFor(matchup[0] * 7 + matchup[1] * 3 + (ctx?.week || 0));
  const others = CREWS.filter((c) => !c.elite && c.id !== state.lastCrew);
  const id = crew !== 'auto' ? crew : primetime ? 'elite' : others[Math.floor(Math.random() * others.length)].id;
  state.lastCrew = id;
  seatCrew(id);
  // A career week has the weather the hub said it would. A quick game is some week or other.
  const home = TEAMS_ALL[matchup[0]].abbr;
  const week = ctx ? ctx.skyWeek : Math.floor(Math.random() * (LAST_WEEK + 1));
  state.sky = setSky(ctx ? forecastFor(home, week, ctx.year, forcedSky()) : forecast(home, week, Math.random, forcedSky()));
  state.day = startDay(slot, week / LAST_WEEK);
  state.dayNews = null;
  state.newsAt = -999;
  onAir.day = day;
  onAir.sky = sky;
  const air = sky.out || sky;
  audio.setWeather(air.kind, air.amount, air.wind, !!sky.out);
  onAir.night = isDark();
}

/**
 * THE FACTS a line may use, and what kind of moment it is. The slots and tags are listed in
 * data/calls.js. Anything not known here is left out, and the booth then has no line about it.
 *
 * `o`: by (who hit or covered him), qb, t (whose side it is about), y and spotFor (where), gain,
 * kick (a field goal's distance), yard (a line he is crossing), brief (surnames only, mid-play).
 */
function facts(who, o = {}) {
  const g = state.game;
  const t = o.t ?? who?.team ?? g.possession;
  const name = (e) => (e?.name ? (o.brief ? e.name.last : () => brain.mention(e)) : null);
  const qb = o.qb || state.ball.thrownBy || (state.offense || []).find((e) => e.role === 'QB');
  const y = o.y ?? who?.y ?? g.losY;
  const gain = Math.round(o.gain ?? y - g.losY);
  const n = Math.abs(gain);
  const [a, b] = g.score;
  const lead = g.score[t] - g.score[1 - t];
  const left = toGo(g);
  const tags = new Set([`d${g.down}`]);
  const tag = (name, on) => { if (on) tags.add(name); };
  tag('none', gain <= 0); tag('short', gain > 0 && gain <= 3); tag('mid', gain > 3 && gain < 10);
  tag('long', gain >= 10 && gain < 25); tag('huge', gain >= 25);
  tag('first', y >= g.firstDownY && g.firstDownY < 100); tag('stop', g.down >= 3 && y < g.firstDownY);
  tag('pass', !!state.ball.thrownBy); tag('run', !state.ball.thrownBy);
  tag('redzone', y >= 80); tag('backed', y <= 8); tag('deep', left > FIELD.FIRST_DOWN);
  tag('close', Math.abs(a - b) <= 8); tag('blowout', Math.abs(a - b) >= 21);
  tag('ahead', lead > 0); tag('behind', lead < 0); tag('tied', !lead);
  tag('early', g.quarter === 1 && (g.playsRun || 0) < 3); tag('late', g.quarter >= 4 && (g.ot || g.clock < 90));
  tag('newdrive', o.newdrive);
  tag('rain', sky.kind === 'rain'); tag('snow', sky.kind === 'snow'); tag('fog', sky.kind === 'fog' && sky.amount > 0.35); tag('indoors', sky.kind === 'dome');
  tag('loud', g.possession === 1 && state.crowd.level > 0.72); tag('hush', g.possession === 1 && state.crowd.morale < -0.35);
  if (o.claim) tags.add(o.claim.tag);
  const more = o.brief ? {} : closerLook(who, o, gain, tag);
  return {
    tags,
    slots: {
      P: name(who), D: name(o.by), QB: qb && qb !== who ? name(qb) : null, N: who?.num ?? null,
      T: teamName(t), F: teamName(1 - t),
      G: n ? yardsWord(n) : null, GN: n ? numberWord(n) : null,
      SPOT: spotWords(y, o.spotFor ?? (o.t == null && who && who.team !== g.possession && o.y == null ? t : g.possession)),
      DD: downWords(Math.min(4, g.down), g), ND: g.down < 4 ? downWords(g.down + 1, g) : null,
      TOGO: g.firstDownY >= 100 ? 'goal' : numberWord(Math.max(1, Math.ceil(left))),
      SC: !a && !b ? 'scoreless' : a === b ? `${a} all` : `${Math.max(a, b)} to ${Math.min(a, b)}`,
      KD: o.kick ? yardsWord(Math.round(o.kick)) : null, YD: o.yard ?? null,
      JX: o.claim?.x ?? null, JN: o.claim?.n ? numberWord(o.claim.n) : null, JT: o.claim?.today ? numberWord(o.claim.today) : null,
      ...more,
    },
  };
}

/** Words for a carry's direction, from where the ball was snapped to where he ended up. */
function sideWords(x) {
  const g = state.game;
  if (x < 5) return 'down the left sideline';
  if (x > FIELD.WIDTH - 5) return 'down the right sideline';
  const d = x - g.ballX;
  const side = d < 0 ? 'left' : 'right';
  return Math.abs(d) < 4 ? 'up the middle' : Math.abs(d) < 11 ? `off the ${side} side` : `around the ${side} end`;
}

const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth'];

/** The things that make this eight-yard run a different one from the last. See data/morecalls.js. */
function closerLook(who, o, gain, tag) {
  const g = state.game;
  const out = {};
  const pass = !!state.ball.thrownBy;
  const d = brain.mem.drive;
  if (d && d.team === g.possession && d.plays >= 4) {
    tag('marching', d.yards >= 25);
    out.DP = `${numberWord(d.plays)} plays`;
    out.DY = d.yards >= 1 ? yardsWord(Math.round(d.yards)) : null;
  }
  const qb = brain.player(state.ball.thrownBy);
  tag('hotqb', qb?.consecutiveCompletions >= 4);
  tag('coldqb', qb?.consecutiveIncompletions >= 2);
  const p = who && who.team === g.possession && !g.isKickoff ? brain.player(who) : null;
  if (!p) return out;
  out.SIDE = sideWords(who.x);
  const touches = pass ? p.catches : p.carries + 1;
  const total = Math.round((pass ? p.recYards : p.rushYards) + gain);
  tag('busy', touches >= 4 && total > 0);
  tag('fresh', touches === 1 && p.carries + p.catches <= 1 && brain.mem.plays > 6);
  out.NTH = NTH[touches] ? `${NTH[touches]} ${pass ? 'catch' : 'carry'}` : null;
  out.TOT = total > 0 ? yardsWord(total) : null;
  if (state.broke >= 1) out.BT = numberWord(state.broke);
  tag('broke', state.broke >= 2);
  tag('clean', !state.broke && nearestFoe(who) > 2.2);
  if (pass && state.caughtY != null) {
    const yac = Math.round((o.y ?? who.y) - state.caughtY);
    const air = Math.round(state.caughtY - state.thrownY);
    if (yac >= 6) { out.YAC = yardsWord(yac); tag('yac', true); }
    if (air >= 24) { out.AIR = yardsWord(air); tag('bomb', true); }
  }
  tag('longest', gain >= 15 && gain > (state.longest || 0) && brain.mem.plays > 5);
  tag('again', o.by?.name && state.lastTackler === nameOf(o.by));
  return out;
}

/** Whoever put him down, or failing that whoever is standing over him. */
const tacklerOf = (c) => {
  const by = state.tackler && state.tackler.team !== c.team ? state.tackler : nearestOpponent(c);
  brain.observeTackle(by);
  state.nowTackler = nameOf(by);
  return by;
};

/** The crowd saw it too, and it is not neutral. `t` is whose doing it was. */
function hear(key, t, who = null, o = {}) {
  const g = state.game;
  const y = o.y ?? who?.y ?? g.losY;
  const noises = react(state.crowd, key, t, {
    gain: o.gain ?? y - g.losY, first: y >= g.firstDownY, down: g.isKickoff ? 1 : g.down,
    turnover: key === 'recover' && who?.team !== g.possession, level: adultLevel(),
  });
  for (const [name, k] of noises) audio.crowdSound(name, k);
  state.crowdFlash = Math.max(state.crowdFlash || 0, state.crowd.up);
}

/** Make a call about `who`, who may be nobody. `o` is as in `facts`. */
function call(key, who = null, o = {}) {
  hear(o.heard || key, o.t ?? who?.team ?? state.game.possession, who, o);
  const line = announce(key, facts(who, o));
  if (line) state.told.add(key);
  if (key === 'tackle' || key === 'touchdown') state.longest = Math.max(state.longest || 0, who ? who.y - state.game.losY : 0);
  return line;
}

/** Down and distance, before the snap. Always when it matters, now and then when it does not. */
function setTheScene() {
  const g = state.game;
  const newdrive = state.lastDrive !== g.possession;
  state.lastDrive = g.possession;
  if (!boothQuiet(0.2)) return;
  if (g.down >= 3 || newdrive || Math.random() < COMMENTARY.SETUP_ODDS) call('setup', null, { newdrive });
}

/** While the plays are being picked. Nobody watches a football game in silence. */
function chatter() {
  const g = state.game;
  // Old news is no news: by then it may have turned round again.
  if (state.dayNews && state.time - state.newsAt > 40) state.dayNews = null;
  if (state.dayNews && boothQuiet(0.3)) { const k = state.dayNews; state.dayNews = null; if (call(k)) return; }
  if (!boothQuiet(COMMENTARY.CHAT_QUIET) || g.playsRun === undefined || state.time < (state.nextChat || 0)) return;
  if (resumeTalk()) { state.nextChat = state.time + COMMENTARY.CHAT_AGAIN; return; }
  state.nextChat = state.time + (Math.random() < COMMENTARY.CHAT_ODDS ? COMMENTARY.CHAT_AGAIN : 3);
  if (state.nextChat - state.time > 3.5) converse(brain.chat(g, state.teams));
}

/**
 * Between-plays colour: he talks about whoever is getting beaten. Priority 0, so any live
 * event cuts him off mid-sentence, and a long cooldown keeps it occasional rather than a
 * running monologue.
 */
function idleChatter() {
  const g = state.game;
  const lead = g.score[0] - g.score[1];

  // Every so often Rex says something that does not survive a second reading. This gets first
  // refusal on the quiet moments BECAUSE they are quiet — a non-sequitur over a real football
  // moment is a broken announcer, not a funny one. Its own long cooldown does the rest.
  if (rand() < RULES.ODDITY_CHANCE && call('oddity')) return;

  if (Math.abs(lead) >= 14) {
    // Somebody is getting run off the field. Praise the winner or bury the loser, not both.
    const loser = lead > 0 ? 1 : 0;
    // The insults are all about defending, so they are only for a team that is.
    if (loser !== state.game.possession && rand() < 0.5) call('trash', null, { t: loser });
    else call('praise', null, { t: 1 - loser });
    return;
  }
  if (g.quarter >= 4 && g.clock < 45) {
    call(g.ot ? 'overtimeNerves' : 'clockLow');
    return;
  }
  if (Math.abs(lead) <= 7 && g.quarter >= 3) {
    call('closeGame');
    return;
  }
  // Down and distance he doesn't like.
  if (g.down >= 3) call('oddity');
}

/**
 * Crowd excitement. Rises with a close game, a late clock, and field position near either
 * endzone, and decays back down. Drives both the noise bed and the animation in the stands.
 */
/** How much of the game has been played, 0 to 1. */
const gameGone = () => { const g = state.game; return g.ot || g.phase === 'final' ? 1 : (g.quarter - clamp(g.clock / quarterSeconds(), 0, 1)) / 4; };

function updateHype(dt) {
  const g = state.game;
  setEvening(gameGone());
  const margin = Math.abs(g.score[0] - g.score[1]);
  const close = clamp(1 - margin / 21, 0, 1);
  const late = g.quarter >= 4 ? clamp(1 - g.clock / quarterSeconds(), 0, 1) : 0;
  const redzone = clamp((g.losY - 70) / 30, 0, 1);
  const target = clamp(0.22 + close * 0.35 + late * 0.3 + redzone * 0.25, 0, 1);

  state.hype += (target - state.hype) * Math.min(1, dt * 0.6);
  if (state.crowdFlash > 0) state.crowdFlash -= dt;

  // Re-tell the audio layer occasionally rather than every frame.
  state.hypeT = (state.hypeT || 0) + dt;
  if (state.hypeT > 0.5) {
    state.hypeT = 0;
    audio.setCrowdLevel(state.crowd.level);
    audio.duckCrowd(isSpeaking());
    const air = sky.out || sky;
    audio.weatherNow(air.amount, air.gust || 0, air.wind);
  }

  const lead = g.score[0] - g.score[1];
  const c = state.ball.carrier;
  const noises = stepCrowd(state.crowd, {
    phase: g.phase, down: g.isKickoff ? 1 : g.down, possession: g.possession, live: g.phase === 'live',
    gain: c && c.team === 0 ? (g.possession === 0 ? c.y - g.losY : 12) : 0, lead, late, hype: state.hype,
    kick: state.pat?.active && !state.pat.boot && !state.pat.verdict ? state.pat.team : null,
    fresh: state.moved === 0, roof: sky.kind === 'dome',
  }, dt);
  if (g.phase === 'live') state.moved = null;
  for (const [name, k] of noises) audio.crowdSound(name, k);
}

function decayFx(dt) {
  if (state.injuryCard && (state.injuryCard.t -= dt) <= 0) state.injuryCard = null;
  if (state.flash > 0) state.flash -= dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.comboT > 0) {
    state.comboT -= dt;
    if (state.comboT <= 0) state.combo = 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------------------------

let studio = null;
let lastPicture = 0;

function render(alpha) {
  if (canvas.clientWidth && Math.abs(canvas.clientWidth * (window.devicePixelRatio || 1) - canvas.width) > 2) fitCanvas();
  ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
  sizeScene(canvas.width, canvas.height);
  if (state.screen === 'title') {
    // The backdrop is the game's own field renderer — the title screen owns no art of its own.
    drawTitle(ctx, state.title, state, drawBackdrop);
    drawTouchControls(ctx);
    window.DBG?.drawOverlay(ctx);
    return;
  }

  if (state.screen === 'mode') {
    drawModeScreen(ctx);
    drawBack(ctx);
    drawTouchControls(ctx);
    window.DBG?.drawOverlay(ctx);
    return;
  }

  if (state.screen === 'saves') {
    drawSavesScreen(ctx);
    drawBack(ctx);
    drawTouchControls(ctx);
    window.DBG?.drawOverlay(ctx);
    return;
  }

  if (state.screen === 'season') {
    drawSeasonUI(ctx, state.seasonUI, season);
    drawBack(ctx);
    drawTouchControls(ctx);
    window.DBG?.drawOverlay(ctx);
    return;
  }

  if (state.screen === 'settings') {
    // Over the stadium when it was opened from a menu; over the frozen game when it was opened
    // from pause, so you can still see what you are about to go back to.
    drawSettingsUI(ctx, state.settings, state.settings.from === 'pause' ? null : drawTitleBackdrop);
    drawBack(ctx);
    drawTouchControls(ctx);
    window.DBG?.drawOverlay(ctx);
    return;
  }

  if (state.screen === 'controls') {
    drawControlsUI(ctx, state.controls, state.settings.from === 'pause' ? null : drawTitleBackdrop);
    drawBack(ctx);
    drawTouchControls(ctx);
    window.DBG?.drawOverlay(ctx);
    return;
  }

  if (state.screen === 'arcade') {
    drawArcade(ctx, state.arcadeUI, drawTitleBackdrop);
    drawBack(ctx);
    drawTouchControls(ctx);
    window.DBG?.drawOverlay(ctx);
    return;
  }

  if (state.screen === 'select') {
    drawTeamSelect(ctx, state.select, state.time, state.pickingCareerTeam, !!state.pickingRun);
    if (state.lockIn) drawLockIn(ctx, state.lockIn);
    drawBack(ctx);
    drawTouchControls(ctx);
    window.DBG?.drawOverlay(ctx);
    return;
  }

  for (const e of state.entities) syncDraw(e, alpha);
  syncBallDraw(state.ball, alpha);

  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const s3 = scene3d();
  if (s3) {
    // The shake is inside the 3D picture's own matrix, so it never drags a black edge into view.
    // The signs are repainted when this moves, so not while the ball is live.
    if (state.game.phase !== 'live' || state.screen !== 'game') state.crude = adultLevel();
    const now = performance.now() / 1000;
    const real = Math.min(0.1, now - lastPicture);
    lastPicture = now;
    if (state.game.phase === 'halftime' && state.halftime) {
      if (!studio || studio.scene !== s3) { studio = createStudio(s3); studio.scene = s3; }
      studio.draw(state, state.halftime, state.paused ? 0 : real, mouthOpen() || (isSpeaking() ? 0 : state.halftime.speaking ? Math.abs(Math.sin(now * 13)) : 0));
    } else if (state.opening) s3.draw(state, { cam: openingCam(state.opening), people: false });
    else if (state.postgame) s3.draw(state, { cam: postgameCam(state.postgame), people: false });
    else s3.draw(state, { alpha });
    ctx.drawImage(s3.canvas, 0, 0, VIEW_W, VIEW_H);
    if (state.game.phase !== 'halftime') drawLens(ctx, s3.canvas, sky, state.paused ? 0 : real);
  }

  ctx.save();
  ctx.translate(state.cam.shakeX, state.cam.shakeY);
  if (!s3) drawWorld2d();
  else if (state.pat?.active) drawWindRibbons(ctx, state.cam, state.pat.wind);

  if (!s3) drawFalling(ctx, sky, performance.now() / 1000);

  // Receiver badges sit above the world but inside the shake, so they track their man.
  // Whichever seat is throwing owns them — in head to head that is player two half the time.
  const thrower = state.seats.find((s) => s.active && s.throwMode) || null;
  if (thrower) {
    // The badge shows THE KEY YOU ACTUALLY PRESS. Labelling them A/B/C on a keyboard was the
    // whole problem: those are gamepad names, and the real bindings are J / K / L — or the
    // numpad row for player two.
    const labels = isTouchEnabled() ? ['A', 'B', 'C'] : ['a', 'b', 'c'].map((k) => labelFor(k, thrower.slot).replace('NUM', '').trim());
    const zones = [];
    state.eligibles.forEach((r, i) => {
      if (!r) return;
      const open = isOpen(r);
      drawReceiverIcon(ctx, state.cam, r, labels[i], thrower.chargeSlot === i ? thrower.charge : 0, open);
      // Badges are clickable too — click for a bullet, click-and-hold for a lob.
      const p = state.cam.project(r.dx, r.dy, r.dz + 2.9);
      if (p.visible) {
        const rad = clamp(0.55 * p.s, 11, 26) + 8;
        zones.push({ id: `recv${i}`, x: p.sx - rad, y: p.sy - rad, w: rad * 2, h: rad * 2 });
      }
    });
    // Registered AFTER drawHud below — the HUD clears tap zones when no cards are up, which
    // would otherwise wipe these the moment they were set.
    state.badgeZones = zones;
  } else {
    state.badgeZones = null;
  }

  ctx.restore();

  if (state.opening) {
    drawOpening(ctx, state.opening);
    drawBooth(ctx, state);
  } else if (state.postgame) {
    drawPostgame(ctx, state);
    drawBooth(ctx, state);
  } else drawHud(ctx, state);
  if (arcade.live?.over) drawVerdict(ctx, arcade.live);
  if (!state.postgame) drawToasts(ctx, state.toasts);
  if (state.badgeZones) registerTapZones(state.badgeZones);
  if (state.game.phase === 'playcall' && !state.paused) drawBack(ctx, '‹ MENU');
  drawTouchControls(ctx);

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${clamp(state.flash * 3.2, 0, 0.55)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Last, over everything: the frozen game is the pause menu's backdrop.
  if (state.paused) drawPauseMenu(ctx);

  window.DBG?.drawOverlay(ctx);
}

/** The whole field and everybody on it, as sprites. What CLASSIC 2D draws, and the fallback. */
function drawWorld2d() {
  drawField(ctx, state.cam, state);

  // THE PAINTER ORDER. Players, the ball and the goalposts are all sorted far to near together.
  //
  // The ball used to be drawn after every player, so it sat on top of anybody standing between
  // it and the camera — through a lineman's chest at the snap. A CARRIED ball goes straight after
  // its carrier, so it is in his hands and behind anyone nearer. Anything else that is not a body
  // is a PROP slotted in by how far downfield it is: the loose or flying ball, and the posts on
  // both end lines — so a field goal that clears the bar is behind the uprights, and a man in the
  // end zone is in front of the far post and behind the near one.
  const ball = state.ball;
  const bv = ballVisual(ball);
  const tiedTo = ball.state === 'carried' && bv.mode !== 'toss' ? ball.carrier : null;
  const gust = state.pat?.active ? state.pat.wind : null;
  const props = GOALPOST_YS.map((y) => ({ y, draw: () => drawGoalpost(ctx, state.cam, y, gust) }));
  if (ball.state !== 'dead' && !tiedTo) props.push({ y: bv.y, draw: () => drawBall(ctx, state.cam, ball) });
  props.sort((a, b) => b.y - a.y);
  let nextProp = 0;
  for (const e of sortForPainter(state.entities)) {
    while (nextProp < props.length && props[nextProp].y > e.dy) props[nextProp++].draw();
    drawShadow(ctx, state.cam, e);
    drawTrail(ctx, state.cam, e);
    // Flames go UNDER the body so a burning player is still a player you can aim.
    drawFire(ctx, state.cam, e, 'under');
    // HOLDING means the ball is in his arms — not on the spot at his feet, not still in the air.
    drawPlayer(ctx, state.cam, e, tiedTo === e && bv.mode === 'normal');
    drawFire(ctx, state.cam, e, 'over');
    if (tiedTo === e) drawBall(ctx, state.cam, ball);
  }
  while (nextProp < props.length) props[nextProp++].draw();
  for (const b of state.bursts) drawImpactBurst(ctx, state.cam, b);
}

function isOpen(r) {
  let near = Infinity;
  for (const d of state.defense) {
    if (d.state === 'down' || d.state === 'getup') continue;
    near = Math.min(near, Math.hypot(d.x - r.x, d.y - r.y));
  }
  return near < BALL.OPEN_TIGHT ? 0 : near < BALL.OPEN_WIDE ? 1 : 2;
}

// ---------------------------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------------------------

export function resetGame() {
  Object.assign(state.game, createGame(state.humanTeam));
  state.hits = 0;
  state.bestHit = 0;
  state.combo = 0;
  state.spinBreaks = 0;
  killBall(state.ball);
  beginPlayCall();
  audio.blip(520, 0.08);
}

// Settings first: createGame reads the quarter length, and paint() reads the mutators.
loadSettings();
loadBindings();
buildTeams();
beginPlayCall();
setupPlay();
attachInput(window);
attachTouch(canvas);

// Touch turns itself on the first time a real finger lands. `?touch=1` forces it on so the
// on-screen controls can be checked from a desktop browser.
if (new URLSearchParams(location.search).get('touch') === '1') setTouchEnabled(true);

// Pause. Hotkeys fire straight off keydown, so they work while the sim is frozen.
// Pause only means something in a game. Unguarded, ESC on the team-select screen froze the menu
// with no way back — and P now toggles the player count there, so it would have frozen on the way
// in. `update()` returns on `state.paused` before it ever reaches the select branch.
onHotkey('Escape', () => { if (state.screen === 'game') togglePause(); });
onHotkey('KeyP', () => { if (state.screen === 'game') togglePause(); });

// The booth. Speech voices load asynchronously, so this only kicks off the request — see
// pickVoices(). V mutes them without touching the rest of the mix.
initAnnouncer();
loadPhrases();
window.addEventListener('pagehide', savePhrases);
// ADULT MODE. Off by default, persisted per browser. The booth gets a lot more foul-mouthed.
onHotkey('KeyF', toggleFullscreen);
showFullscreenButton();
onHotkey('KeyM', () => {
  const on = setAdult();
  say(on ? `ADULT COMMENTARY ${adultLabel()}` : 'ADULT COMMENTARY OFF', 1.6);
  audio.blip(on ? 300 : 520, 0.08, 0.14);
});

onHotkey('KeyV', () => {
  const on = setAnnouncer();
  say(on ? 'ANNOUNCERS ON' : 'ANNOUNCERS MUTED', 1.1);
});

// Touch merges AFTER the keyboard/gamepad poll and only overrides what a finger is actually
// driving, so both can be live at once (useful on a laptop with a touchscreen).
/**
 * A controller's PAUSE button, and which meaning its other buttons have. In a game B spins; on a menu
 * it goes back. This is the one place that knows which of the two we are on.
 */
function routePads() {
  const p = pad(0);
  const p2 = pad(1);
  const pressedPause = p.pausePressed || p2.pausePressed;
  const inGame = state.screen === 'game';
  if (!inGame || state.paused) useMenuButtons();
  if (!inGame || !pressedPause) return;
  togglePause();
  consumeEdges(p);
  consumeEdges(p2);
}

const loop = createLoop(update, render, (dt) => {
  if (watchSpeed(dt)) say('GRAPHICS SET TO LOW', 1.6);
  setPadSplit(state.screen === 'game' ? state.twoPlayer : state.screen === 'select' && state.select.mode === 'versus');
  pollInput(dt);
  routePads();
  applyTouch(pad(0), dt);
  // ONCE per displayed frame, before the physics substeps. Menus read one-shot edges and must not
  // be run N times a frame — see updateMenus().
  updateMenus(dt);

  // Ticked here, on REAL seconds, not inside update(). Speech happens on wall time — running
  // the booth's cooldowns on the game clock would stretch every gap during slow motion and
  // freeze them completely while the sim is in hitstop.
  tickAnnouncer(dt);
  brain.tick(dt);
  if (!state.paused) stepToasts(state.toasts, dt);

  // Slow motion is counted in REAL seconds here, not game seconds. Decaying it inside update()
  // would stretch a 0.75s moment to over two seconds of wall time, because update runs on the
  // already-slowed clock.
  if (state.slowmoT > 0) {
    state.slowmoT -= dt;
    // Ease back to full speed over the last third rather than snapping out of it.
    const k = clamp(state.slowmoT / (CELEB.SLOWMO_TIME * 0.34), 0, 1);
    loop.timeScale = CELEB.SLOWMO_SCALE + (1 - CELEB.SLOWMO_SCALE) * (1 - k);
    if (state.slowmoT <= 0) loop.timeScale = 1;
  }
}, clearPressed);
// `menus` is handed over so DBG.step() can drive a WHOLE frame. Menus moved out of update() and
// into the loop's beforeSteps hook, which DBG.step does not call — so from that moment the harness
// could no longer press a button on the title screen, and every scripted walk into a game silently
// did nothing.
installDebug({ state, loop, ctx, update, render, menus: updateMenus, resetSandbox: resetGame, rnd });

loop.start();

const gate = document.getElementById('gate');
function start() {
  audio.unlock();
  gate?.classList.add('hidden');
  window.removeEventListener('keydown', start);
  window.removeEventListener('pointerdown', start);
}
window.addEventListener('keydown', start);
window.addEventListener('pointerdown', start);

// `setup` is exposed on state so DBG.situation() can re-align the formation after moving the
// line of scrimmage, without dbg.js needing to import from main and create a cycle.
state.setup = setupPlay;

// `pollInput`/`applyTouch` are exposed because DBG.step() deliberately bypasses beforeSteps —
// without them there is no way to exercise the touch path under automation.
window.GAME = {
  state, loop, audio, SIM, pad, canvas,
  snap, confirmPlay, beginPlayCall, setupPlay, startPat, startFieldGoal, startPunt,
  creditBigPlay, douse, startKickoff,
  pollInput, applyTouch,
  // Career entry points, exposed so a whole league fixture can be measured headlessly. The
  // season's own facts have their own suite; what needs driving through the REAL path is the
  // handoff — that `startSeasonGame` is what tells the booth the game is worth something, and
  // that an exhibition afterwards clears it again.
  startGame, startSeasonGame, catchUp: catchUpFactors,
  arcade: { toArcade, startDaily, live: () => arcade.live },
  // The booth, for verification: boothInfo() reports which system voices actually got assigned,
  // and announce() lets a line be fired without waiting for the play to produce it.
  // The commentary brain — memory, storylines, importance, and the per-play trace.
  // DBG.commentary(true) turns on the log; brain.trace() returns the last play's reasoning.
  brain,
  // `tick` is exposed because the booth runs on REAL seconds while DBG.fast() compresses whole
  // games into a moment and skips beforeSteps entirely. Without a manual tick every call after
  // the first is cooldown-suppressed and a coverage measurement reads as broken when it isn't.
  announcer: {
    info: boothInfo, say: announce, tick: tickAnnouncer, feed: announcerFeed,
    stats: announcerStats, resetStats: resetAnnouncerStats,
    resetSpokenHistory,
    on: isAnnouncerOn, set: setAnnouncer, stop: stopAnnouncer,
  },
};

/**
 * The mode menu. Deliberately three big buttons and nothing else — this is the screen between a
 * player and a game, so it has to be crossable in under a second.
 */
function drawModeScreen(ctx) {
  drawTitleBackdrop(ctx);

  boldText(ctx, 'GRIDIRON BLITZ', VIEW_W / 2, 112, 46, '#f5c518', 'center');
  const items = modeItems();
  const zones = [];
  const w = 620;
  const x = (VIEW_W - w) / 2;
  // It has to fit however many there are: with a career going there are six, and SETTINGS was off the
  // bottom of the screen.
  const y0 = 164;
  const step = Math.min(94, (VIEW_H - 66 - y0) / items.length);
  const h = step - 14;

  items.forEach((it, i) => {
    const y = y0 + i * step;
    const on = i === state.mode.index;
    ctx.fillStyle = on ? 'rgba(48,70,104,0.96)' : 'rgba(12,17,26,0.92)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = on ? '#ffd23f' : 'rgba(140,170,215,0.3)';
    ctx.lineWidth = on ? 4 : 2;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    boldText(ctx, it.label, x + 28, y + h / 2 - 2, 24, on ? '#ffd23f' : '#dfe6f0');
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(180,196,220,0.7)';
    ctx.textAlign = 'left';
    ctx.fillText(it.blurb, x + 28, y + h / 2 + 21);
    zones.push({ id: `mode${i}`, x, y, w, h });
  });

  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,204,224,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText(legend('UP / DOWN to choose   -   ENTER to start   -   BACKSPACE goes back   -   F full screen'), VIEW_W / 2, VIEW_H - 40);
  registerTapZones(zones);
}

/** The title screen's stadium shot, reused so the menus are not a black void. */
function drawTitleBackdrop(ctx) {
  drawBackdrop(ctx, state.cam, state);
  const scrim = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  scrim.addColorStop(0, 'rgba(4,7,13,0.86)');
  scrim.addColorStop(0.5, 'rgba(4,7,13,0.78)');
  scrim.addColorStop(1, 'rgba(4,7,13,0.9)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

/**
 * The save picker. One row per career, showing enough to tell them apart at a glance: who you own,
 * how far in you are, and how many Blitz Bowls it has produced.
 */
function drawSavesScreen(ctx) {
  drawTitleBackdrop(ctx);
  const slots = season.listSaves();
  const sv = state.saves;

  boldText(ctx, 'YOUR CAREERS', VIEW_W / 2, 84, 40, '#f5c518', 'center');
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(180,196,220,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText(`${slots.length} of ${SEASON.SAVE_SLOTS} slots used`, VIEW_W / 2, 110);

  const zones = [];
  const w = 900;
  const x = (VIEW_W - w) / 2;
  const y0 = 128;
  // Eight have to fit above the file buttons.
  const step = Math.min(72, (VIEW_H - 132 - y0) / Math.max(1, slots.length));
  const h = step - Math.min(10, step * 0.12);
  const mid = h / 2;

  if (!slots.length) {
    boldText(ctx, 'NO SAVED CAREERS', VIEW_W / 2, 260, 26, 'rgba(150,170,200,0.7)', 'center');
  }

  slots.forEach((meta, i) => {
    const y = y0 + i * step;
    const on = i === sv.index;
    const doomed = sv.confirmDelete === meta.slot;

    ctx.fillStyle = on ? 'rgba(48,70,104,0.96)' : 'rgba(12,17,26,0.92)';
    roundRect(ctx, x, y, w, h, 9);
    ctx.fill();
    ctx.strokeStyle = doomed ? '#ff6b4a' : on ? '#ffd23f' : 'rgba(140,170,215,0.3)';
    ctx.lineWidth = on || doomed ? 3 : 2;
    roundRect(ctx, x, y, w, h, 9);
    ctx.stroke();

    // The team colours, so a career is identifiable before you have read a word of it.
    meta.teams.forEach((t, k) => {
      ctx.fillStyle = TEAMS_ALL[t].color;
      roundRect(ctx, x + 46, y + mid - 20 + k * (meta.teams.length > 1 ? 22 : 0), 4, meta.teams.length > 1 ? 18 : 40, 2);
      ctx.fill();
    });

    // The slot number, because two careers with the same franchises are otherwise told apart only
    // by the week they are on.
    boldText(ctx, String(meta.slot), x + 28, y + mid + 9, 26, on ? 'rgba(255,210,63,0.9)' : 'rgba(120,140,170,0.7)', 'center');
    boldText(ctx, meta.names.join('  vs  '), x + 62, y + mid - 4, 19, on ? '#fff' : '#dfe6f0');
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(175,193,218,0.8)';
    ctx.textAlign = 'left';
    const where = meta.phase === 'offseason' ? `${meta.year} offseason`
      : meta.phase === 'playoffs' ? `${meta.year} playoffs`
        : `${meta.year} · week ${Math.min(meta.week + 1, SEASON.WEEKS)}`;
    const parts = [where];
    if (meta.teams.length === 1) parts.push(meta.record);
    if (meta.seasons) parts.push(`${meta.seasons} season${meta.seasons === 1 ? '' : 's'}`);
    ctx.fillText(parts.join('   ·   '), x + 62, y + mid + 16);

    boldText(ctx, season.MODE_LABEL[meta.careerMode] || 'SOLO', x + w - 20, y + mid - 5, 13,
      meta.careerMode === 'rival' ? '#8fd6a0' : meta.careerMode === 'coop' ? '#7fb6ff' : 'rgba(160,180,205,0.7)', 'right');
    if (meta.titles) {
      boldText(ctx, `${'★'.repeat(Math.min(5, meta.titles))}${meta.titles > 5 ? ` ${meta.titles}` : ''}`,
        x + w - 20, y + mid + 16, 15, '#ffd23f', 'right');
    }
    if (doomed) {
      boldText(ctx, 'PRESS DELETE AGAIN TO ERASE', VIEW_W / 2, y + mid + 5, 15, '#ff6b4a', 'center');
    }
    zones.push({ id: `slot${i}`, x, y, w, h });
  });

  if (sv.noteT > 0) boldText(ctx, sv.note, VIEW_W / 2, VIEW_H - 116, 15, sv.noteGood ? '#8fd6a0' : '#ff8a6b', 'center');
  const buttons = [
    slots.length && { id: 'tofile', label: 'SAVE TO A FILE', key: 'E' },
    { id: 'fromfile', label: 'LOAD FROM A FILE', key: 'L' },
    slots.length && { id: 'del', label: sv.confirmDelete >= 0 ? 'ERASE? SURE?' : 'ERASE', key: 'X' },
  ].filter(Boolean);
  buttons.forEach((b, i) => {
    const bw = 288;
    const bx = VIEW_W / 2 + (i - buttons.length / 2) * (bw + 18) + 9;
    const by = VIEW_H - 104;
    ctx.fillStyle = 'rgba(12,17,26,0.92)';
    roundRect(ctx, bx, by, bw, 40, 9);
    ctx.fill();
    ctx.strokeStyle = b.id === 'del' ? 'rgba(255,107,74,0.6)' : 'rgba(127,182,255,0.6)';
    ctx.lineWidth = 2;
    roundRect(ctx, bx, by, bw, 40, 9);
    ctx.stroke();
    boldText(ctx, `${b.label}  (${b.key})`, bx + bw / 2, by + 26, 16, '#dfe6f0', 'center');
    zones.push({ id: b.id, x: bx, y: by, w: bw, h: 40 });
  });

  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,204,224,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText(legend('UP / DOWN to choose   -   ENTER to play   -   DELETE or X to erase   -   BACKSPACE goes back'),
    VIEW_W / 2, VIEW_H - 32);
  registerTapZones(zones);
}
