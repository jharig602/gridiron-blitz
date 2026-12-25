import { BODY, TURBO, FIELD } from '../tuning.js';
import { lerp } from '../core/mathx.js';

/**
 * The player entity. One shape for humans, AI teammates, and defenders — control comes from
 * whichever pad drives it, never from a different data layout.
 *
 * Positions are yards. `p*` fields hold the previous physics state and `d*` the interpolated
 * draw state; renderers must read `d*` so motion stays smooth when the display refresh rate
 * doesn't divide evenly into the fixed timestep.
 */

let nextId = 1;

export const TEAM_COLORS = {
  // Milestone 1 placeholders. Real team palettes arrive with the data layer in M5.
  home: { color: '#f5c518', colorDark: '#1b1b22', colorAccent: '#1b1b22' },
  away: { color: '#b8232f', colorDark: '#16161c', colorAccent: '#f0e6d2' },
};

export function makePlayer(opts = {}) {
  const pal = opts.palette || TEAM_COLORS.home;
  return {
    id: nextId++,
    team: opts.team ?? 0,
    isHuman: opts.isHuman ?? false,
    slot: opts.slot ?? -1,

    x: opts.x ?? FIELD.WIDTH / 2,
    y: opts.y ?? 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,

    px: opts.x ?? FIELD.WIDTH / 2,
    py: opts.y ?? 0,
    pz: 0,
    dx: opts.x ?? FIELD.WIDTH / 2,
    dy: opts.y ?? 0,
    dz: 0,

    speed: 0,
    facing: 0, // radians; 0 = straight downfield (+y)
    animT: 0,

    turbo: TURBO.MAX,
    turboActive: false,
    turboLock: 0,
    turboJustEngaged: false,
    /** Seconds a defender has had hold of him. At HIT.WRAP_TIME he goes down. */
    wrapT: 0,
    /** Ran the meter to empty this play — no refill until the next snap. See physics.js. */
    gassed: false,

    /** 'run' | 'dive' | 'spin' | 'down' | 'getup' */
    state: 'run',
    stateT: 0,
    tumbleDir: 1,

    jukeCd: 0,
    diveCd: 0,
    diveT: 0,

    spinCd: 0,
    spinT: 0,
    spinPhase: 0, // radians of sprite rotation, drives the draw squash
    spinDir: 1,
    spinBreaks: 0, // tackles shrugged during the CURRENT spin
    spinJustStarted: false,

    hitFlash: 0,
    lastHitForce: 0,

    // Per-entity physics scalars. Milestone 5 drives these from ratings (speed -> speedMult,
    // agility -> turnMult, acceleration -> accelMult) so ratings land in physics, not in a menu.
    speedMult: opts.speedMult ?? 1,
    turnMult: opts.turnMult ?? 1,
    accelMult: opts.accelMult ?? 1,

    mass: opts.mass ?? BODY.MASS,
    num: opts.num ?? 1,
    color: pal.color,
    colorDark: pal.colorDark,
    colorAccent: pal.colorAccent,

    trail: [],
    trailT: 0,

    // --- Milestone 2: role and assignment -----------------------------------------------------
    /** 'QB'|'C'|'G'|'RB'|'WR' on offense, 'DL'|'LB'|'CB'|'S' on defense. */
    role: opts.role || 'WR',
    eligible: opts.eligible || false,
    /** Index into the eligible-receiver list (0 = RB, 1 = left WR, 2 = right WR). */
    slotIdx: opts.slotIdx ?? -1,
    /** 'block'|'rush'|'route'|'cover'|'zone'|'pursue'|'qb'|'carry' */
    assignment: 'route',
    route: null,
    routeStep: 0,
    coverTarget: null,
    blockTarget: null,
    homeX: opts.x ?? 0,
    homeY: opts.y ?? 0,
    rushDelay: 0,

    /**
     * Transient per-frame speed multiplier, reset to 1 at the top of every team update.
     * Blocking writes to this. Kept separate from speedMult so a block can never permanently
     * corrupt a player's rating-derived speed.
     */
    slow: 1,
    blockedT: 0,
    /** On a kick return: how long he has been held, and how long nobody may hold him again. */
    heldT: 0,
    freeT: 0,
    /** Covering a kick: one of the last two, and which side of the runner he keeps to. */
    last: 0,

    /** id -> seconds remaining before this pair may generate another hit. See HIT.CONTACT_CD. */
    hitCd: new Map(),

    // --- On fire, and celebrating ------------------------------------------------------------
    /** Consecutive qualifying big plays. At FIRE.STREAK he lights up. */
    fireStreak: 0,
    onFire: false,
    /** Which side of the ball he caught it on: 'offense' or 'defense'. See game/fire.js. */
    fireUnit: null,
    /** Cosmetic only: flame flicker phase and trailing embers. */
    fireT: 0,
    embers: [],
    emberT: 0,
    /** Seconds left of a post-hit celebration pose. */
    celebrateT: 0,

    /** AI scratch space; ignored for human-driven entities. */
    ai: opts.ai || null,

    /** Reserved for Milestone 5 — ratings must flow into physics, not sit in a menu. */
    ratings: null,
  };
}

/** Snapshot position before a physics step so the renderer has something to interpolate from. */
export function beginStep(e) {
  e.px = e.x;
  e.py = e.y;
  e.pz = e.z;
}

/** Write interpolated draw coordinates. Call once per frame, before rendering. */
export function syncDraw(e, alpha) {
  e.dx = lerp(e.px, e.x, alpha);
  e.dy = lerp(e.py, e.y, alpha);
  e.dz = lerp(e.pz, e.z, alpha);
}

export function isControllable(e) {
  return e.state === 'run';
}

export function resetPlayer(e, x, y) {
  e.x = e.px = e.dx = x;
  e.y = e.py = e.dy = y;
  e.z = e.pz = e.dz = 0;
  e.vx = e.vy = e.vz = 0;
  e.speed = 0;
  e.facing = 0;
  e.state = 'run';
  e.stateT = 0;
  e.turbo = TURBO.MAX;
  e.turboActive = false;
  e.turboLock = 0;
  e.gassed = false;
  e.jukeCd = 0;
  e.diveCd = 0;
  e.diveT = 0;
  e.spinCd = 0;
  e.spinT = 0;
  e.spinPhase = 0;
  e.spinBreaks = 0;
  e.hitFlash = 0;
  e.trail.length = 0;
  e.hitCd.clear();
  // Bulldozer is once PER PLAY, so it resets with everything else at the snap.
  e.bulldozedThisPlay = false;
  e.late = e.lateDone = e.wasDiving = false;
  e.lateHitBy = e.lateAim = null;
  e.wrapT = 0;
  e.heldT = e.freeT = 0;
  e.slow = 1;
  e.burstT = 0;
  // Celebrations are per-play; being ON FIRE deliberately is NOT — it survives the whistle and
  // only dies when the possession ends or the opponent scores.
  e.celebrateT = 0;
  e.embers.length = 0;
}

/**
 * Douse a player. When that happens is game/fire.js's business.
 *
 * A player who WAS lit has had his run, so his streak resets. A player who was merely part-way
 * there keeps his progress: a fire can END, but that does not wipe the hot streak of a man who
 * never had one. Resetting both made the
 * streak unreachable — possessions run about three plays and big hits are spread across
 * fourteen players, so nobody ever banked three.
 */
export function clearFire(e) {
  if (e.onFire) e.fireStreak = 0;
  e.onFire = false;
  e.fireUnit = null;
  e.embers.length = 0;
}
