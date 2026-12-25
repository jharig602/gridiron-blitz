/**
 * GRIDIRON BLITZ — every tuneable number lives here.
 *
 * If you are about to type a number into a file in core/ or game/, it belongs in this file
 * instead. Units are YARDS and SECONDS unless the name says otherwise. Nothing is in pixels
 * until camera.project() runs.
 */

// ---------------------------------------------------------------------------
// Viewport — fixed internal resolution, CSS-scaled to the window.
// Fixed so that tuning values and DBG.feel() baselines stay meaningful.
// ---------------------------------------------------------------------------
export const VIEW_W = 1280;
export const VIEW_H = 720;

// ---------------------------------------------------------------------------
// Field geometry. x = across (0 = left sideline), y = downfield, z = up.
// ---------------------------------------------------------------------------
export const FIELD = {
  WIDTH: 53.33,        // sideline to sideline
  ENDZONE: 10,         // depth of each endzone
  Y_MIN: -10,          // back of near endzone
  Y_MAX: 110,          // back of far endzone
  // Hash marks, and therefore the widest the ball is ever spotted — the ball is placed ON the
  // near hash whenever a play ends outside it, so these two numbers ARE the left and right
  // limits of every line of scrimmage.
  //
  // Deliberately far wider than the real 18'6" (which would be 23.58/29.75, near enough the
  // middle of the field to make hash position meaningless). At roughly the field thirds a
  // snap from the left hash is a genuinely different play from one on the right: the short
  // side is cramped and the wide side has room, so field position reads at a glance.
  HASH_L: 17.8,        // left hash mark
  HASH_R: 35.53,       // right hash mark
  FIRST_DOWN: 30,      // yards to gain — the single biggest source of arcade feel
};

// ---------------------------------------------------------------------------
// Camera. The projection is a pinhole against the ground plane; see core/camera.js.
//   d  = (y - camY) + BACK
//   s  = FOCAL / d
//   sx = W/2 + (x - camX) * s
//   sy = HORIZON + (HEIGHT * FOCAL) / d - z * s
// ---------------------------------------------------------------------------
// These four are interlocked — changing one alone will wreck the framing. Derivation:
//   we want the carrier ~110px tall and standing at screen y ~600, with the horizon at 216.
//   s = FOCAL/BACK = 1200/22 = 54.5 px/yd  ->  2.02yd body = 110px tall
//   sy = HORIZON + HEIGHT*FOCAL/BACK = 216 + 7*54.5 = 598
// BACK is deliberately large (22, not 9): scale is 1/d, so a camera parked close to the
// carrier makes every small lookahead shift balloon the sprite. 22 keeps scale stable while
// the lookahead push still reads.
export const CAM = {
  FOCAL: 1200,             // px per yard at 1 yard of depth
  HEIGHT: 7.0,             // yards above the turf
  BACK: 22.0,              // yards behind the tracked entity
  HORIZON: VIEW_H * 0.30,  // screen y that infinite depth converges to
  NEAR: 5.0,               // cull closer than this (a body at d=5 fills the screen — intended)
  // Cull past this. Far enough to reach the back of the far STANDS from inside your own end zone
  // — they are built in the world now, and at 120 the whole end stand vanished whenever you were
  // backed up, which is exactly when a crowd should look biggest.
  FAR: 200,

  LEAD_T: 0.22,            // seconds of velocity lookahead
  LEAD_TURBO_MULT: 1.4,    // lookahead grows on turbo so you see what you're running into
  LEAD_MAX: 6.0,           // hard cap in yards — must stay well under BACK or d goes negative
  SMOOTH_Y: 0.16,          // smooth-damp time, downfield
  SMOOTH_X: 0.24,          // smooth-damp time, across (looser — gives the sidelines weight)
  X_CLAMP: 10.0,           // camX can't get closer than this to a sideline
  Y_CLAMP_LO: -8,
  Y_CLAMP_HI: 108,

  SHAKE_DECAY: 4.2,        // per second
  SHAKE_MAX: 26,           // px
};

// ---------------------------------------------------------------------------
// Movement. Arcade: snappy accel, and turning at speed COSTS you speed.
// ---------------------------------------------------------------------------
export const MOVE = {
  SPEED_BASE: 9.5,         // yd/s — fast, but leaves headroom for turbo to feel like an event
  SPEED_TURBO: 15.0,       // ~1.6x base; the gap IS the feel
  ACCEL: 42,               // yd/s^2
  DECEL: 55,               // yd/s^2 when slowing or releasing turbo
  FRICTION: 30,            // yd/s^2 with no input

  TURN_RATE: 9.0,           // rad/s at a standstill
  TURN_SPEED_PENALTY: 0.62, // fraction of turn rate lost at full turbo speed
  // Hard cuts must COST you. Bleed is per-radian-turned, so a moderate 45-degree cut is nearly
  // free (accel covers it) while a full reversal at turbo strips your speed to nothing.
  TURN_BLEED: 9.0,          // yd/s of speed lost per radian actually turned
  TURN_ACCEL_PENALTY: 0.85, // fraction of accel lost when steering a full 180
  AIR_CONTROL: 0.3,         // steering authority while off the ground
  AIR_ACCEL: 0.25,

  STEAM_ECHO_MS: 120,     // a key this soon after a Steam Controller button is Steam typing it too
  DEADZONE: 0.22,
  GRAVITY: 34,             // yd/s^2 — heavy, so knockback arcs read fast
};

// ---------------------------------------------------------------------------
// Turbo meter.
// ---------------------------------------------------------------------------
export const TURBO = {
  MAX: 100,
  DRAIN: 45,               // per second held  -> ~2.2s of turbo
  REFILL: 22,              // per second       -> ~4.5s to refill
  REFILL_DELAY: 0.55,      // punishes mashing, rewards timing
  MIN_TO_ENGAGE: 8,        // can't re-engage off an almost-empty meter
};

// ---------------------------------------------------------------------------
// Juke and dive.
// ---------------------------------------------------------------------------
export const MOVES = {
  JUKE_IMPULSE: 7.5,       // lateral yd/s
  JUKE_COOLDOWN: 0.7,
  JUKE_COST: 12,           // turbo units

  DIVE_SPEED: 16.0,        // yd/s forward lunge
  DIVE_TIME: 0.42,
  DIVE_COOLDOWN: 0.85,
  DIVE_Z: 0.9,             // how far off the ground a dive gets
  DIVE_HIT_MULT: 1.45,     // knockback bonus for connecting on a dive

  // Spin. The three evasive moves must not overlap:
  //   juke  - instant, lateral, cheap, no immunity. Small adjustments.
  //   dive  - committed forward lunge, big hit bonus, getup if you whiff.
  //   spin  - committed, expensive, and SHRUGS OFF ONE TACKLE. Busts through contact.
  // Spin's whole reason to exist is the tackle break, so it costs the most and can only
  // break one tackle per use (SPIN_BREAK_LIMIT) — otherwise one spin plows a whole defense.
  SPIN_TIME: 0.5,
  SPIN_COOLDOWN: 1.15,
  SPIN_COST: 28,           // turbo units — the most expensive move
  SPIN_MIN_SPEED: 4.5,     // no spinning from a standstill; it'd be a free immunity button
  SPIN_SPEED_KEEP: 0.94,   // fraction of speed carried into the spin
  SPIN_TURNS: 1,           // full rotations of the sprite
  SPIN_CURVE: 0.5,         // radians the heading arcs over the spin, toward the stick
  SPIN_DRAG: 0.25,         // fraction of normal friction while spinning

  SPIN_BREAK_LIMIT: 1,     // tackles shrugged per spin
  SPIN_BREAK_COST: 3.5,    // yd/s the spinner loses shrugging one off
  // Deliberately well short of a real hit (13.7yd / 1.25yd peak): being spun off is a stumble,
  // not a truck stick. But 11.0 only threw the tackler 2yd, which didn't read on screen at all
  // for a move the announcer shouts about. Measured by DBG.feel() -> spinTacklerFlungDist.
  SPIN_BREAK_KNOCK: 15.0,  // yd/s the would-be tackler gets flung
  SPIN_BREAK_POP: 6.5,     // vertical launch on the tackler
  SPIN_BREAK_ANGLE: 1.05,  // radians the tackler is flung off the spinner's line
};

// ---------------------------------------------------------------------------
// Contact. Rough first pass — real hit tuning is Milestone 3's job.
// ---------------------------------------------------------------------------
export const HIT = {
  RADIUS: 0.85,            // yards, per body
  Z_TOLERANCE: 1.6,        // vertical overlap needed to connect

  MIN_FORCE: 5.0,          // below this it's a shove, not a hit
  // Between MIN_FORCE and KNOCKDOWN_FORCE a hit STAGGERS: speed loss and a shove, but the
  // victim stays on his feet. Without this tier, linemen pancake each other on every routine
  // block, the pass rush never arrives, and — because hitstop fired on all of it — the whole
  // simulation stuttered several times a snap.
  KNOCKDOWN_FORCE: 9.5,
  STAGGER_SPEED: 0.4,      // fraction of speed kept through a stagger
  STAGGER_PUSH: 2.5,       // yd/s of shove
  // At/above this a hit is a HIGHLIGHT — banner line, screen flash, hitstop. Raised from 15
  // once real 7v7 measurements landed: a turbo defender meeting a turbo carrier head-on runs
  // 20-40 force, so 15 marked ~92% of all tackles as highlights and the banner never shut up.
  // Down from 30 for the Blitz pass: it was four or five a game, and hits are the point.
  BIG_FORCE: 26.0,
  // Over that line he is not tackled, he is LAUNCHED: extra height and distance on top of the
  // ordinary curve. Applied only above BIG_FORCE so the everyday tackle — and every number
  // DBG.feel() records — stays exactly where it was.
  BIG_POP: 1.4,
  BIG_KNOCK: 1.25,

  // Knockback velocity = KNOCK_MIN + force * KNOCK_BASE, in yd/s.
  // The flat KNOCK_MIN term matters: a purely proportional curve makes a just-over-threshold
  // hit barely nudge the victim, so contact feels inconsistent right at the boundary. With
  // DOWN_FRICTION at 30, this lands a standard hit around 2.5yd of travel and a full turbo
  // hit around 5yd. Measured by DBG.feel() -> knockbackDist.
  KNOCK_MIN: 5.0,
  // ROCKET HITS multiplies the whole knockback. Big enough to be obviously a cheat mode.
  ROCKET_SCALE: 2.1,
  KNOCK_BASE: 0.5,
  KNOCK_TURBO_MULT: 1.7,   // turbo multiplies hit power
  // Vertical launch VELOCITY in yd/s (not a height), scaled by force / POP_REF. Peak height is
  // vz^2/(2*GRAVITY), so 9.4 yd/s clears about 1.3 yards. Bodies must visibly leave the
  // ground — that reads as impact far more than horizontal distance does.
  POP_Z: 5.5,
  // Reference force for pop scaling. Deliberately SEPARATE from BIG_FORCE: these are unrelated
  // ideas (how high a body flies vs. what counts as a highlight), and sharing one constant meant
  // retuning the banner threshold silently flattened every knockback in the game.
  POP_REF: 15.0,
  SPIN: 7.0,               // rad/s of tumble on a big hit

  HITTER_SLOWDOWN: 0.45,   // fraction of speed the hitter keeps on contact

  HITSTOP: 0.09,           // seconds of frozen sim, scaled by force
  HITSTOP_MAX: 0.16,
  SHAKE_PER_FORCE: 0.95,   // px of shake per unit force

  DOWN_TIME: 0.85,         // seconds flat on the turf
  GETUP_TIME: 0.45,        // seconds standing up, no control
  DOWN_FRICTION: 30,       // yd/s^2 while sliding on the ground
  BOUNCE: 0.32,            // vertical restitution when a body lands

  SHOVE: 6.0,              // separation force for sub-threshold contact

  // After any hit, that PAIR can't generate another for this long. Two opposing players in
  // sustained contact (a blocker riding a rusher, a corner running with a receiver) otherwise
  // re-trigger a hit on every physics step — ~84 events per play, most of them meaningless.
  CONTACT_CD: 0.4,

  // THE WRAP-UP. Sustained contact with the ball carrier becomes a tackle after this long,
  // regardless of closing speed.
  //
  // Without it, collision-only tackling deadlocks: a defender arrives, the hit is a stagger,
  // applyStagger bleeds BOTH players' speed, and neither can then generate the closing speed for
  // a knockdown. They stay welded together at exactly one contact radius — measured at a constant
  // 1.7 yards for seconds — until the 12-second stall valve fires. This was the real cause of
  // long plays, not fatigue or turbo or pursuit speed.
  WRAP_TIME: 0.55,        // seconds of sustained contact before he goes down
  WRAP_DECAY: 1.5,        // how fast the timer bleeds off once he breaks free
  WRAP_FORCE: 11,         // nominal — a wrap tackle is a bring-down, never a highlight

};

// ---------------------------------------------------------------------------
// The ball coming out. One curve: nothing below FROM, then more the harder he was hit.
// ---------------------------------------------------------------------------
/**
 * WEATHER. Every number is what a downpour or a blizzard does; a drizzle does less. Both teams play
 * in it. All of it is nothing at all in fair weather and under a roof.
 */
export const WEATHER = {
  STORM_FROM: 0.62,       // rain this heavy, and warm enough, has thunder in it
  STORM_TEMP: 48,
  FLASH_GAP: 8,           // seconds between lightning, at the very least: it must never be a strobe
  FLASH_ODDS: 0.1,        // per second after that, at the height of the storm
  GUST_EVERY: 9,          // seconds between gusts, about
  SPELL: [45, 115],       // seconds a heavy or a light spell lasts; fog takes half as long again
  HEAVY: [1, 1.35],       // what a heavy spell does to how hard it is coming down
  LIGHT: [0.16, 0.5],     // and a light one
  TURN: 0.09,             // per second, how fast one becomes the other
  FOG_TURN: 0.04,
  FOG_LATER: 0.04,        // the odds of fog rolling in during a dry game, on top of what the city has
  FOG_LIFTS: 0.5,         // and of a foggy one clearing up for good
  NEWS_GAP: 150,          // seconds before the booth mentions it slackening or picking up again
  WHITE_FROM: 0.55,       // snow this heavy has whiteouts in it
  WHITE_EVERY: [80, 190], // seconds between them
  WHITE_LASTS: [13, 24],
  WHITE_AIR: 0.0185,      // how thick the air gets at the worst of one: you can still see a man 30 yards out
  DROP_WHITE: 0.06,       // off a catch in the middle of one
  PILE: 0.0017,           // per second of the heaviest snow, how much more of the ground it covers
  CHURN: 0.0021,          // per second on soaked ground, how much of it turns to mud
  SOAK: 0.012,            // per second of play, how fast the ground and the men take it on
  DROP_FOG: 0.02,
  TEMP_SPREAD: 13,        // degrees either side of normal for the week
  SNOW_BELOW: 34,         // anything falling at or under this is snow
  SLIDE_RAIN: 0.4,        // friction lost: how far he slides on when he lets go of the stick
  SLIDE_SNOW: 0.55,
  CUT_RAIN: 0.07,         // turn rate lost: small, because this is every step he takes
  CUT_SNOW: 0.12,
  DROP_RAIN: 0.07,        // off every catch
  DROP_SNOW: 0.04,
  FUMBLE_RAIN: 0.4,       // on top of the odds a hit jars it loose
  FUMBLE_SNOW: 0.3,
};

/** THE SUN, in a game that kicks off at 4:25. See game/daylight.js. */
export const DAY = {
  SUNSET: [0.56, 0.4],    // how much of the game has gone when it sets, in September and in January
  DARK_AFTER: 0.3,        // and how much more of it before it is properly dark
  FASTEST: 0.012,         // per second: the clock can jump, the sun cannot
  GOLD: 0.27,
};

/** THE CROWD. How loud, 0 to 1, by what is going on. They are for the home side. See game/crowd.js. */
export const CROWD = {
  MURMUR: 0.3,
  HUSH: 0.12,             // their own quarterback is at the line
  THEIR_BALL: 0.62,       // the visitors are
  THIRD: 1,               // on third or fourth down, or lining up a kick
  ROOF: 1.15,             // the noise has nowhere to go
  MORALE_STEP: 0.16,      // what one good thing does for them, or one bad thing to them
  MORALE_FADE: 0.012,     // per second, back toward hopeful
  BOO_BELOW: -0.3,        // this fed up, they boo their own
  RUDE_FROM: 6,           // adult commentary level at which they say what they think of a cheap shot
};

export const FUMBLE = {
  FROM: 17,
  BASE: 0.025,
  PER_FORCE: 0.009,       // chance per unit of force past FROM
  MAX: 0.42,
  GRIP: [1.5, 0.65],      // `hands` on the chance: ball security is a hands job
  KICK: 0.22,             // on a return: everybody who hits him has had forty yards to get up to speed
  DIVE_REACH: 1.4,        // a man diving for the goal line has it out in front of him
  RECOVER_RADIUS: 1.5,    // tighter than a catch, so a loose ball is a scramble and not a formality
};

// ---------------------------------------------------------------------------
// LATE HITS. After the whistle, legal, encouraged. No flags in this league.
// ---------------------------------------------------------------------------
export const LATE = {
  CHANCE: 0.17,           // a tackle that draws a CPU cheap shot
  RANGE: 11,              // how far away the man with bad intentions can start
  WINDOW: 1.5,            // seconds after the whistle anybody can still be hit
  EXTRA: 0.4,             // dead-ball time added when somebody is on his way in
  AFTER: 0.7,             // and how long we stay to look at it once it lands
  SPEED: 9,               // a hit needs a run-up; brushing past a man on the floor is not one
  REACH: 0.35,            // added to body contact — he is lying down, so there is more of him
  FORCE: 27,
  FORCE_JITTER: 9,
  POP: 6.2,               // vertical launch, yd/s. Off the turf like he was wired to it
  SLIDE: 7.5,
  WIND: 9,                // fatigue the victim pays: you feel it next play
};

// ---------------------------------------------------------------------------
// Bodies.
// ---------------------------------------------------------------------------
export const BODY = {
  // The LEAGUE-AVERAGE body. Individual players get their own height and weight in data/bodies.js;
  // this is the fallback for an entity with no roster behind it, which is what DBG.feel() measures.
  HEIGHT: 2.02,            // yards (~6'1") — sprite draw height
  MASS: 1.0,
  MASS_HEAVY: 1.45,
  MASS_LIGHT: 0.8,

  // --- individual bodies ---------------------------------------------------------------------
  // How much being elite buys a skill player out of the height-versus-speed trade. At 0 every fast
  // receiver is short and the tall ones are all plodders; at 0.9 the best of them are tall AND
  // fast, which is the player everybody remembers.
  ELITE_HEIGHT_BONUS: 0.9,
  // Sprite width multiplier across the league's weight range, absolute rather than per position —
  // a 330lb guard has to LOOK enormous next to a 180lb corner.
  GIRTH_MIN_LB: 170,
  GIRTH_MAX_LB: 340,
  GIRTH_MIN: 0.84,
  GIRTH_MAX: 1.34,
  // Extra vertical catch range per yard of height above average. Amplified well past the raw
  // height difference: six inches of reach matters far more on a jump ball than six inches of
  // standing height does, and without the gain a tall receiver is decoration.
  REACH_GAIN: 2.6,
  // How much the SPRITE exaggerates a height difference. Real heights span 17% top to bottom,
  // which on screen reads as everybody being the same size. Picture only — reach uses the real
  // number, because a rule that runs on an exaggerated value is a lie.
  HEIGHT_GAIN: 2.1,
};

// ---------------------------------------------------------------------------
// CATCH-UP. Whoever is BEHIND gets a little quicker and a little surer handed. It never slows the
// leader — see `catchUpOn` in game/settings.js. Strength runs 0..1 with the deficit.
// ---------------------------------------------------------------------------
export const CATCHUP = {
  FREE_DEFICIT: 3,         // a field goal down is a football game, not a rescue
  FULL_DEFICIT: 17,        // full strength from here
  SPEED: 0.05,             // fraction of top speed at full strength
  CATCH: 0.07,             // added to the catch chance at full strength
  LATE_MULT: 1.35,         // and more of both in the fourth quarter
};

// ---------------------------------------------------------------------------
// The player SPRITE. Presentation only — nothing here reaches the simulation, which is why the
// facing a body is DRAWN with is a separate number from the facing physics turns him with.
// ---------------------------------------------------------------------------
export const SPRITE = {
  // Below this height in pixels a body is a silhouette: no shading, stripes, gloves or facemask.
  // At 40 yards a player is ~40px and those details are noise, and they cost real draw calls.
  DETAIL_PX: 30,
  // Facemask bars and the helmet decal need a little more room than the rest of the detail.
  MASK_PX: 34,
  // The jersey number, as before: below this it is an unreadable smear.
  NUMBER_PX: 44,
  // Slower than this and a body turns to face the way his side of the ball faces. A defender
  // standing still looks at the offense, not at the end zone behind him.
  TURN_SPEED: 1.4,         // yd/s
  TURN_RATE: 9,            // how fast the drawn facing catches up, per second
  // Getting into a stance once set, and out of it at the snap.
  CROUCH_RATE: 7,          // per second, in and out
  // How far down each position sets. Linemen go all the way to a hand on the turf; everybody
  // else bends at the knee. 0 is standing up.
  STANCE: { C: 1, G: 1, DL: 1, LB: 0.35, S: 0.25, CB: 0.3, RB: 0.3, WR: 0.25, QB: 0.12 },
  // How long the kicker's leg is up after he strikes it.
  KICK_POSE_TIME: 0.45,
};

// ---------------------------------------------------------------------------
// The stadium, built in the WORLD. Yards, like everything else that goes through project().
// One cross-section — wall, lower bowl, facade, upper deck, roof — swept along both sidelines and
// across the far end, so the bowl is one shape and the stands sit at a real distance from play.
// ---------------------------------------------------------------------------
export const STADIUM = {
  SIDE_GAP: 7,             // sideline to the front wall of the side stands — the bench area
  END_GAP: 7,              // end line to the front wall of the end stand
  NEAR_Y: -40,             // how far behind the near end zone the side stands run
  WALL_H: 1.4,             // padded wall at field level
  LOWER_ROWS: 24,
  LOWER_RUN: 0.95,         // per row, outward
  LOWER_RISE: 0.55,        // per row, up — about a 30 degree rake
  FACADE_H: 3.2,           // the ring of lit boxes between the decks
  UPPER_ROWS: 18,
  UPPER_RUN: 0.9,
  UPPER_RISE: 0.72,        // steeper, as upper decks are
  ROOF_H: 1.6,
  // Texture resolution. Fans are generated once into these and never boil between frames.
  PX_PER_YARD: 8,
  LOWER_ROW_PX: 14,
  UPPER_ROW_PX: 12,
  OCCUPANCY: 0.88,         // fraction of seats with somebody in them
  // Side stands are drawn in depth slices, each a little longer than the last. Thin enough that
  // the affine approximation of a perspective quad never shows a seam.
  SLICE_RATIO: 1.07,
  LIGHT_SPACING_SIDE: 28,  // yards between light towers along a sideline roof
  LIGHT_SPACING_END: 32,

  // --- the goalposts, on both end lines ----------------------------------------------------
  POST_WIDTH: 6.17,        // 18'6" between the uprights
  CROSSBAR_Z: 3.33,        // ten feet
  UPRIGHT_H: 10,           // yards above the crossbar — taller than real, it is a landmark
  POST_THICK: 0.14,
  SUPPORT_THICK: 0.3,
  GOOSENECK_BACK: 1.1,     // how far behind the end line the support stands
  // A goalpost between the camera and the play is a ghost rather than a wall across the
  // screen. Faint while nearer than the play, solid by this depth behind it.
  POST_FADE_FAR: 32,
  // Nearer to the lens than this it is not drawn at all in 3D.
  POST_GONE: 11,
  POST_MIN_ALPHA: 0.2,
};

// ---------------------------------------------------------------------------
// Rules. Blitz-style, not real football — see CLAUDE.md.
// ---------------------------------------------------------------------------
export const RULES = {
  PER_SIDE: 7,
  DOWNS: 4,
  TD_POINTS: 6,
  PAT_POINTS: 1,          // awarded by the timing kick, not automatically
  SAFETY_POINTS: 2,
  QUARTERS: 4,
  QUARTER_SECONDS: 120,   // 2-minute quarters, adjustable
  // Game-clock seconds burned per real second while the ball is live or dead. Arcade football
  // has always run a fast clock; at 1:1 a "2-minute" quarter fits ~29 plays, which is why
  // games were finishing north of 110 points a side. Play selection is still free — burning
  // clock on a menu would fight pillar 3.
  // 3.0 -> 2.2 for the Blitz pass, with the runoff below 6 -> 3: 36 plays a game became 54, and
  // scoring went 15.6 -> ~38 points a game. Plays were already explosive (runs averaging 11.6
  // yards, completions 22); what capped scoring was how few of them fit in a game.
  CLOCK_SCALE: 2.2,
  // The huddle, charged once per play in beginPlayCall() and skipped whenever the clock is
  // stopped. A FIXED cost rather than running the clock through the play call: the game spends
  // time between snaps (without which no stoppage could be worth anything) but the person
  // reading his cards is never on a timer, which is what pillar 3 actually protects.
  RUNOFF_SECONDS: 3,
  // How long AUTOPLAY looks at the cards before choosing. Long enough to read as a decision.
  AUTOPLAY_CALL_BEAT: 0.9,
  PLAY_CLOCK: 8,          // short, per pillar 3 (fast in, fast out)
  // The halftime show. Skippable with any button; the second half kicks off when it ends.
  HALFTIME_LEAD_IN: 1.6,      // the HALFTIME banner and the whistle, before the first word
  HALFTIME_SKIP_GRACE: 1.0,   // the press that ended the half must not also skip the show
  HALFTIME_MAX_OVERRUN: 2.5,  // longest a line may run past its estimate before the next one goes
  HALFTIME_REPLAY_MAX: 9,     // longest a line may be held up by the replay it is talking over
  STALL: 12,                  // a play still going after this long is whistled dead
  STALL_KICK: 16,             // and a kick return
  FINAL_HOLD: 2.6,            // seconds on the field with the word FINAL before the post-game screen
  FINAL_HOLD_OT: 7,           // longer after overtime, for the winning play and then the winner
  POSTGAME_GRACE: 0.8,        // and this long before a button works there: the last play had buttons in it
  POSTGAME_AUTO: 16,          // with AUTOPLAY on, nobody has to press anything to get another game
  OVERTIME_WIN_WAIT: 4,       // longest the call of the winning play may hold up the call of the win
  OVERTIME_CARD: 7,           // seconds the coin toss and the rules stay up. Any button skips it
  HALFTIME_TAIL: 1.2,         // a beat after the last line before the kickoff
  DRIVE_START_Y: 20,      // take over at your own 20; no kickoffs
  // An extra point is a real kick, not a freebie — the same lineup and the same gesture as a
  // field goal, from a short fixed distance. See KICK.
  PAT_DISTANCE: 20,       // yards from the hold to the posts

  // --- special teams ---------------------------------------------------------------------
  // Punts and field goals exist because the play-call menu has a SPECIAL category and an empty
  // category is not a category. A punt stays one button; a field goal is a lined-up play kicked
  // at the real posts — see KICK.
  FG_POINTS: 3,
  // The CPU only tries one this far inside its kicker's range. A kick at the very edge of a
  // man's leg needs a perfect strike, and the computer is not that sure of itself.
  CPU_FG_MARGIN: 4,
  // Wedge blocking strength vs normal pass protection. Five blockers against a seven-man
  // coverage unit is a lot of leverage, so this has to be much weaker than it looks like it
  // should be. Swept over 30 kickoffs per setting:
  //   0.30 -> median 47yd return, 9 stalls   (coverage neutralised, returns never end)
  //   0.22 -> median 32yd, 3 stalls
  //   0.15 -> median 23yd, p90 44yd, 2 stalls, zero return touchdowns  <- here
  KICKOFF_BLOCK_SCALE: 0.15,
  // And nobody is blocked for ever. A man held this long gets loose, and is not blocked again for a while. Without it the
  // wall leaned on all seven at once and the whole crowd slid from one sideline to the other: one return in twenty ran
  // past nine seconds, and some to the limit.
  KICK_SHED: 1.1,
  KICK_FREE: 2.2,
  BIG_RETURN: 32,          // yards that make a return a big one
  // How often the booth reaches for a non-sequitur when the game has given it nothing. Gated
  // again by the oddity cooldown in announcer.js, so this is an upper bound, not a rate.
  ODDITY_CHANCE: 0.35,
  KNEEL_TIME: 0.9,        // how long the victory formation takes to whistle dead
  SPIKE_TIME: 0.55,       // quarterback catches it and puts it straight in the turf
  // Game-clock seconds left at which the CPU starts kneeling out a lead / spiking to save time.
  CPU_GO_FOR_IT: 8,       // fourth and this or less, it always goes
  CPU_KNEEL_CLOCK: 22,
  CPU_SPIKE_CLOCK: 12,
  CALL_ARM: 0.22,         // seconds the play grid ignores buttons as it opens
  DEAD_BALL_TIME: 2.0,    // how long the whistle lingers: long enough to see what happened and who is lying down
  DEAD_CLOCK: 1.0,        // and how much of that the game clock runs for
  SCORE_TIME: 2.6,        // and after a score, before the extra point
  LATE_HIT_WINDOW: 0.9,   // hits stay legal this long after the whistle
};

// ---------------------------------------------------------------------------
// The ball.
// ---------------------------------------------------------------------------
export const BALL = {
  RADIUS: 0.36,
  CARRY_Z: 1.15,          // height it rides at while carried
  CARRY_OUT: 0.42,        // how far off the carrier's centre

  // THE SNAP, as DRAWN. The quarterback owns the ball logically from the instant of the snap —
  // the defense reacts to that, and so does every balance number in PROGRESS.md — so none of
  // these move the simulation. They decide where the ball is PAINTED: on the turf in front of the
  // centre until the snap, then a short toss back to the quarterback instead of a teleport.
  SPOT_AHEAD: 0.5,        // yards in front of the centre's feet it rests on the ball
  SPOT_Z: 0.12,           // resting on the turf
  SNAP_TOSS: 0.22,        // seconds the toss takes to reach the quarterback's hands
  SNAP_ARC: 0.35,         // yards of loft at the top of it

  // A throw is a plain parabola from hand to target. Charge picks the HORIZONTAL speed, and
  // the arc follows from that: a slow ball is in the air longer, so it climbs higher on its
  // own. No separate "arc" parameter to keep in sync with the speed.
  BULLET_SPEED: 33,       // yd/s — a tap
  // Must stay comfortably faster than a receiver sprinting on turbo (MOVE.SPEED_TURBO, 15).
  // At 17 the intercept solve produced 7-second, 127-yard bombs, because a ball only 2 yd/s
  // quicker than the man it is chasing takes forever to catch him.
  LOB_SPEED: 24,
  TAP_TIME: 0.16,         // held under this is a pure bullet
  CHARGE_TIME: 0.55,      // held this long is a full lob
  MIN_FLIGHT: 0.18,       // floor on flight time so point-blank throws still arc
  MAX_FLIGHT: 2.2,        // and a ceiling: no throw is a five-second moon shot
  GRAVITY: 30,

  // A pass is not catchable until it has travelled this far from the passer's hand. Without it
  // a rusher standing on top of the quarterback simply plucks the ball out of the air a frame
  // after release — every throw under pressure died within 0.08s. Balls can still be batted
  // down further out; this only protects the release point itself.
  RELEASE_CLEAR: 3.0,
  PITCH_CLEAR: 1.0,       // a pitch is a short toss; it is catchable almost immediately
  PITCH_SPEED: 22,        // yd/s, flat and quick

  // Receivers are led by the solved flight time (see ball.js). This only biases that: below 1
  // under-leads, above 1 over-leads.
  LEAD_SCALE: 1.0,
  // Release height. A quarterback throws overhand at roughly six feet, not from the hip where
  // the ball is carried — a hip-height release put every bullet straight into the pass rush.
  RELEASE_Z: 2.0,
  // Widened from 1.7: with both the receiver and the defence now converging on the landing
  // spot, a slightly generous catch radius is what turns "nearly there" into a play.
  // 2.1 -> 2.2 for the Blitz pass: any wider and the defenders reach more balls too, which turned
  // completions into interceptions rather than catches (measured: 9% picked at 2.5).
  CATCH_RADIUS: 2.2,      // horizontal
  // A defender anywhere inside the same radius used to end the play, by picking it or by knocking it down, so a
  // contested catch hardly ever happened: two throws in a hundred. Now he has to get to it.
  DEFEND_RADIUS: 1.3,
  // Standing catch reach. Was 3.4 (over ten feet), which let linemen pluck down throws that
  // should sail over them; a ball above this clears the rush.
  CATCH_Z: 2.4,
  // BLITZ HANDS. A receiver who is open catches it; the drama is the contest and the hit after.
  // A QUARTER of catchable balls were going down — 17% of all attempts dropped — and it was not
  // the open-field chance at all: defenders converge on the landing spot, so at a 2.4-yard contest
  // radius a man five yards open at the throw was usually "contested" on arrival, at a flat 45%.
  // Tighter radius, fairer contest: drops 17% -> 6% of attempts, completions about 62%.
  // THE BADGE over a receiver, by how far off his nearest man is. Out of 4,888 throws: under 2 yards 46% were caught,
  // 2 to 4 60%, and 4 or more 70%.
  OPEN_TIGHT: 2,
  OPEN_WIDE: 4,
  KICK_CATCH: [0.99, 0.965], // of catching a kick, alone and with somebody on him
  CATCH_BASE: 0.97,       // base catch chance in the clear, before the depth penalty
  CATCH_CONTESTED: 0.6,   // when a defender is inside contest range
  CONTEST_RADIUS: 1.7,
  // Catch chance lost per second of flight time. Keeps short throws to an open man reliable
  // while making deep shots a real gamble.
  // Deliberately GENTLE. At 0.16 it clawed open-receiver completions back down to 65%, which
  // defeats the point of fixing placement in the first place; deep should be a slight tax, not
  // a different game.
  CATCH_DEPTH_PENALTY: 0.035,
  INT_BASE: 0.5,         // and once he is there, his chance to pick it instead of breaking it up

  HANDOFF_RADIUS: 2.6,
  LOOSE_FRICTION: 16,
  LOOSE_BOUNCE: 0.42,
  LOOSE_LIVE_DELAY: 0.25, // grace before a loose ball can be recovered
};

// ---------------------------------------------------------------------------
// Team AI.
// ---------------------------------------------------------------------------
export const PLAYAI = {
  BLOCK_ENGAGE: 3.2,      // yards at which a blocker picks up a rusher
  BLOCK_HOLD: 1.3,        // how close a blocker tries to stay
  // One-to-one assignment (offense.js assignBlocks) does the real work now, so each individual
  // block can be weaker. At 0.55 with coordinated assignment the pocket became airtight —
  // 30 pass plays, zero sacks — and pressure stopped existing as a mechanic.
  BLOCK_STRENGTH: 0.33,

  RUSH_DELAY: [0.0, 0.35], // stagger so the rush doesn't arrive as one wall
  // PURSUIT IS AN ANGLE. A chaser runs to where the two of them will meet, which is further ahead
  // the further away he is. One fixed lead had the safety running at a man's hip from thirty yards.
  PURSUIT_LEAD: 0.42,    // the least he leads by
  PURSUIT_LEAD_MAX: 0.8,
  PURSUIT_CLOSING: 17,   // yd/s the two of them are assumed to close at

  // DIVING TACKLES. The AI used to run into people and hope. Now a chaser in range lays out.
  DIVE_RANGE: [1.9, 3.7],
  DIVE_ODDS: 0.6,        // per second he spends in range, times his tackle rating
  DIVE_AIM: 0.3,         // radians off line he will still go

  // BALL CARRIERS HAVE MOVES. Per second with a man closing in front of him, times agility.
  MOVE_RANGE: 3.6,
  MOVE_ODDS: 3.0,
  MOVE_SPIN: 0.38,       // of those, this share are spins and the rest are jukes
  GOAL_DIVE: 2.6,        // yards out at which he leaves his feet for it
  // He looks for the lane: seven headings, scored on ground gained against who is standing in it.
  LANE_LOOK: 9,          // yards ahead he looks
  LANE_FEAR: 1.7,        // how much a body in the way is worth
  LANE_WIDTH: 3.4,
  // NARROW. At a sixty degree fan he danced along the line looking for a better one and rushing fell
  // from 185 yards a game to eleven.
  LANE_FAN: [-0.45, -0.22, 0, 0.22, 0.45],

  // THE QUARTERBACK READS. He throws when somebody is open enough, and what is "enough" comes
  // down as the play goes on. It used to be a dice roll for the time and whoever was best then.
  READ_START: 6.2,       // yards of separation he wants at the first look
  READ_DECAY: 1.7,       // and how much less he will take each second
  READ_FLOOR: 1.6,
  MISREAD: 9,            // how many yards wrong he can be about who is open. A person has only the badges to go on
  LANE_BLOCKED: 1.5,     // a defender this close to the line of the throw is in the way
  DEEP_WORTH: 0.14,      // yards of separation a yard of depth is worth

  // After the throw: only this many defenders go to the ball. The rest go to the MAN, so a catch
  // is met by somebody instead of seven people having jumped for it.
  HAWKS: 2,
  KICK_LANE: 0.55,          // how much of his width a man covering a kick keeps while it is in the air
  KICK_BACK: 28,            // and the last two men this far, in case he gets past everybody else
  SETTLE: 6,                // yards out, the man under a kick starts to slow down for it
  KICK_HALO: 7,             // and he pulls up this far short of the man under it until he has it
  KICK_COMMIT: 7,           // ...which is when he is this close
  KICK_SPLIT: 4,            // and they keep this far either side of him
  KICK_LAST: 14,            // the last two men stay this far in front of the runner until he gets to them
  LEAD_LOOK: 9,             // yards a lead blocker on a kick return looks round for somebody to hit
  BACK_LINE: 2.5,        // how far from the back of the endzone a receiver turns along it
  BALL_SPEED: 1.16,      // a receiver going to get a ball that is his
  BALL_REACT: 0.25,      // seconds before a defender turns to a throw
  CLOSING: 14,           // yd/s he covers ground at once he has, for working out who is open
  // A quarterback this far from the snap sideways, or this close to the line and coming, has left the pocket.
  POCKET_WIDE: 5.5,
  POCKET_FRONT: 2.5,
  POCKET_STEP: 3,
  MEETING: 24,           // yd/s two men running at each other close at. At 28 a scramble is worth 4 yards, at 16 it is 18
  CONTAIN: 2,            // yards past the line they wait at while he is still running sideways
  SPIES: 2,              // and this many men underneath come up to meet him
  EVADE_RANGE: 2.6,      // how close a threat must be before the CPU carrier bails sideways
  EVADE_SLIDE: 3.0,      // and how far sideways he goes
  // Pursuers get a small speed edge over the ball carrier. With identical top speeds nobody
  // chasing from behind can EVER close, so carriers ran free until the stall valve fired and
  // games finished around 110 points a side. Plays have to be able to end.
  // Left at 1.16. It was briefly raised to 1.20 to compensate for long plays, on a theory that
  // turned out to be wrong — the real causes were sustained contact never resolving into a
  // tackle (HIT.WRAP_TIME) and the option quarterback freezing on a fixed target point. With
  // both fixed, 1.16 measures as good or better, so the compensation was removed rather than
  // left in to quietly distort pursuit for no reason.
  PURSUIT_SPEED: 1.16,
  // THE CATCH BURST. A receiver who has just caught it — or a defender who has just picked it —
  // gets a short kick of speed, the way Blitz receivers explode upfield. Without it the pursuit
  // edge above meant the nearest defender was usually on him before he got going, and a catch
  // rarely became more than the yards it was thrown for.
  CATCH_BURST: 1.27,
  CATCH_BURST_TIME: 1.2,   // seconds
  COVER_TRAIL: 0.6,      // yards a DB sits upfield of his man
  // SHORT on purpose. Long lookahead asks the corner to reach a point ten yards ahead of his
  // man, which is a footrace he starts behind rather than coverage. Enough to jump a break.
  COVER_PREDICT: 0.35,
  COVER_SPEED: 1.14,     // reaction edge for a man-coverage defender
  COVER_JUMP: 2.4,       // distance at which a DB breaks on the ball
  BALL_HAWK_RANGE: 14,   // how far a defender will chase a ball's landing spot
  ZONE_DEPTH: 9,          // how deep a zone defender drops (fallback when a play names no zone)
  // How far from his landmark a zone defender will chase somebody who enters his area. Small
  // enough that he does not abandon the zone and follow a receiver across the field — that is
  // man coverage, and it opens the hole he was standing in.
  // How far past the line of scrimmage a quarterback must get before the defense stops playing
  // pass and starts chasing him as a runner. Slightly positive so stepping up in the pocket does
  // not break coverage, but a genuine scramble does.
  SCRAMBLE_LINE: 1.0,
  // Turbo the AI will not spend on POSITIONING. Since the meter no longer refills mid-play, an AI
  // holding the button permanently gasses itself and has nothing left for the chase. Pursuit is
  // allowed to spend it — that is what it was being saved for. Humans have no such governor:
  // burning the whole meter is a decision available to a player, and living with it is the point.
  TURBO_RESERVE: 22,

  // --- breaking the huddle ------------------------------------------------------------------
  // Players walk into their formation instead of appearing in it. Cosmetic, but it is most of
  // what makes a snap feel like football rather than a chess move, and it costs the game clock
  // nothing — the clock does not run while the cards are up.
  HUDDLE_DEPTH: 5,        // yards behind (offense) / ahead of (defense) the ball they gather
  HUDDLE_RADIUS: 3.2,     // ring the bodies stand on, so the collision solver doesn't scatter them
  LINEUP_JOG: 1.8,        // speed multiplier while still far from the mark — they hustle to the line
  LINEUP_WALK: 0.7,       // and for the last few yards, so nobody overshoots his own spot
  LINEUP_JOG_DIST: 4,     // where jog becomes walk
  LINEUP_SET_DIST: 0.5,   // close enough to call it his spot
  LINEUP_SET_SPEED: 0.6,  // and slow enough to call him set
  LINEUP_MAX: 1.9,        // hard cap: snap anyway rather than ever hanging on a stuck body
  LINEUP_SET_BEAT: 0.2,   // a held breath once everyone is set, before the snap is allowed
  ZONE_CLAIM: 9.0,
  // How far a zone defender will travel from his landmark to stay with a man he was handed.
  // Wider than ZONE_CLAIM on purpose: the claim radius decides WHO he takes, the leash decides
  // how far he may follow. Equal values left receivers permanently a step outside his reach.
  ZONE_LEASH: 14.0,

  // If the quarterback still has the ball this long after the snap on a designed RUN, the
  // handoff did not happen and he must stop riding the mesh point and take off — otherwise he
  // stands on a fixed spot holding the ball until the stall valve fires.
  QB_KEEP_AFTER: 1.1,
  QB_DROP: 5.0,           // yards the QB drops back
  QB_SCRAMBLE_PRESSURE: 3.4, // rusher within this makes the CPU QB run
  CPU_THROW_MIN: 0.6,     // CPU won't throw before this much time has passed
  CPU_THROW_MAX: 2.6,     // and will let one go by then
  // Chance a pressured CPU quarterback forces it into coverage rather than taking the best
  // read. This is the ONLY way a human on defense gets a realistic shot at an interception.
  QB_FORCE_THROW: 0.45,
  QB_BAIL: 3.3,           // seconds with nobody open before he gives up on it and runs

  // Option and pitch plays.
  PITCH_LATERAL: 5.5,     // how far outside the QB the pitch man runs
  PITCH_TRAIL: 2.5,       // and how far behind — a pitch must go backwards
  PITCH_WINDOW: 2.2,      // seconds after the snap the pitch stays available
  PITCH_MAX_DOWNFIELD: 2, // and it dies once the QB crosses the line
  OPTION_PITCH_PRESSURE: 3.4, // CPU pitches when a defender gets this close
  TOSS_DELAY: 0.18,       // beat before an automatic toss, so it reads as a toss
};

/** The CPU sideline — see game/coach.js. */
export const COACH = {
  WORST: -12,          // no single play is worse, or better, than this in the notes
  BEST: 30,
  TRUST: 9,            // yards of difference that make a call about 2.7x as likely
  REPEAT: 0.4,         // on a play called within the last three
  HURRY: 45,           // seconds left in the game at which the score starts calling the plays
  DESPERATE: 60,
  NO_MANS_LAND: 14,    // too close to punt, too far to kick: this much to go is worth a try
};

// ---------------------------------------------------------------------------
// Milestone 1 sandbox — defenders that chase you so running has a point.
// ---------------------------------------------------------------------------
export const SANDBOX = {
  DEFENDERS: 5,
  AI_SPEED: 8.6,           // slower than your base speed: turbo always escapes
  AI_ACCEL: 30,
  AI_TURN: 6.0,
  AI_LEAD_T: 0.35,         // how far ahead of you they aim
  AI_WANDER: 1.1,          // yd/s of drift so they don't move in lockstep
  AI_RESPAWN_DIST: 42,     // yards behind you before they re-enter ahead
  AI_SPAWN_AHEAD: [18, 40],
  AI_SPAWN_SPREAD: 20,
};

// ---------------------------------------------------------------------------
// Simulation.
// ---------------------------------------------------------------------------
export const SIM = {
  DT: 1 / 120,             // fixed physics step
  MAX_FRAME: 0.25,         // clamp to avoid the spiral of death after a tab stall
  SLOWMO: 0.25,            // F2 multiplier
};

// ---------------------------------------------------------------------------
// ON FIRE. Three consecutive big plays by the same player lights him up until his
// own side of the ball lets him down: see game/fire.js. Per the design pillars this is meant to be
// absurd and very visible — a boost you can see coming from across the field.
// ---------------------------------------------------------------------------
export const FIRE = {
  STREAK: 3,            // qualifying plays needed (TD, long gain, big hit, sack, INT)
  GAIN: 15,             // yards that make a gain a long one
  SCORES: 1,            // times his offense may score with him burning before he is burned out
  SPEED: 1.18,          // transient speed multiplier while lit
  ACCEL: 1.25,
  HIT_MULT: 1.5,        // knockback he delivers
  TURBO_DRAIN: 0.55,    // fraction of normal turbo burn
  EMBER_RATE: 46,       // embers per second trailing behind him
  TRAIL_LIFE: 0.45,
};

// ---------------------------------------------------------------------------
// Big-hit celebrations. Hitstop is the freeze; this is everything after it.
// ---------------------------------------------------------------------------
export const CELEB = {
  // Above this force a hit is a MONSTER hit and earns the full treatment: slow motion,
  // a shockwave, and the hitter standing over him. BIG_FORCE (30) is the banner threshold;
  // this is deliberately rarer still.
  // Measured: at 38 this fired ~28 times a game — nearly once per play — so the world was in
  // slow motion almost constantly. A monster hit has to be rare to land.
  MONSTER_FORCE: 41,
  SLOWMO_SCALE: 0.32,
  SLOWMO_TIME: 0.75,    // REAL seconds, not game seconds
  POSE_TIME: 1.25,      // how long the hitter celebrates
  BURST_TIME: 0.5,      // shockwave ring at the point of impact
  TAUNT_TIME: 1.0,
  // Monster hits cluster, because at this force they are mostly what an ON-FIRE player
  // delivers — one lit defender produced 21 in a single game. Without a cooldown that is
  // near-constant slow motion.
  SLOWMO_COOLDOWN: 5.0,
};

// ---------------------------------------------------------------------------
// The commentary system. See src/commentary/ — the announcers' memory,
// storyline detection, importance scoring, and repetition control.
//
// NOTHING IN GAME/ MAY READ THESE. Momentum in particular is a reading of the
// game for the booth's benefit and must never feed back into the simulation;
// DBG.validate() asserts it.
// ---------------------------------------------------------------------------
export const COMMENTARY = {
  // --- silence ---------------------------------------------------------------
  // Most plays get no line at all. An announcer who reacts to every three-yard
  // run has nothing left for the play that matters. Measured budget is roughly
  // one line every five seconds; this floor is the main lever on that.
  SILENCE_FLOOR: 3.2,
  COLOUR_FLOOR: 5.0,        // below this, Rex stays out of it entirely
  STORY_MIN_SCORE: 4.5,     // below this, no storyline analysis
  CALLBACK_MIN_SCORE: 5.5,  // below this, no reaching back into the game

  // --- memory ----------------------------------------------------------------
  MOMENT_LOG: 40,           // notable moments kept
  CALLBACK_DECAY: 0.88,     // per play — old moments fade out of contention
  CALLBACK_FLOOR: 0.45,     // a moment must still score above this to be used
  // Delivered lines remembered. Deliberately LARGE and deliberately NOT cleared between games:
  // the goal is several games without hearing a repeat, and a history that resets at kickoff can
  // only ever promise freshness within one game.
  HISTORY: 600,
  TEMPLATE_WINDOW: 6,       // plays before a template family may repeat

  /**
   * THE ADULT COMMENTARY SLIDER, 0 to 10. `lead` is how often a crude line is preferred over its clean
   * equivalent, `cap` the strongest word allowed (1 damn, 2 shit, 3 fuck; anything
   * stronger is said more politely) and `reach` how many crude
   * lines the booth thinks of before saying the worst one. See data/salt.js.
   *
   * 8 is exactly what the old on/off switch did when it was on. Only 10 leads every time: the game
   * still has to be CALLED between the swearing, and a booth that curses on every single line stops
   * sounding like a person. Somebody who asks for a ten has asked for that.
   */
  SALT: [
    { lead: 0, cap: 0, reach: 1, word: 'Clean. Fine with the family in the room' },
    { lead: 0.2, cap: 1, reach: 1, word: 'The odd damn slips out' },
    { lead: 0.4, cap: 1, reach: 1, word: 'A few damns and hells' },
    { lead: 0.65, cap: 1, reach: 1, word: 'Rough around the edges' },
    { lead: 0.5, cap: 2, reach: 1, word: 'Two beers in' },
    { lead: 0.65, cap: 2, reach: 1, word: 'Like watching it in a bar' },
    { lead: 0.8, cap: 2, reach: 1, word: 'Late, in that same bar' },
    { lead: 0.75, cap: 3, reach: 1, word: 'Nothing is off the table' },
    { lead: 0.9, cap: 3, reach: 1, word: 'Foul-mouthed' },
    { lead: 0.95, cap: 3, reach: 2, word: 'They should be fired for this' },
    { lead: 1, cap: 3, reach: 4, word: 'Absolutely filthy' },
  ],
  SALT_DEFAULT: 8,
  /** On bar night the booth reaches 10 when this much of the game has gone. */
  BAR_FULL: 0.88,
  /** A live call this big gets the microphone at the end of the SENTENCE; anything smaller, at the end of the line. */
  CUT_IN: 5,
  /** Seconds a waiting line stays worth saying, and a big one. */
  HOLD_LINE: 3,
  HOLD_BIG: 7,
  /** Longest the snap waits for the booth to finish its sentence, and the extra point for the touchdown call. */
  SNAP_WAIT: 1.8,
  SCORE_WAIT: 3,
  /** This close to the goal line nobody starts a remark: he is about to have something to say. Yards. */
  FLOW_HUSH: 8,
  /** How much harder a crew leans on its own lines than on the ones everybody shares. */
  CREW_LEAN: 2.2,
  /** Between plays: seconds of quiet before somebody makes conversation, how often they do, and the wait before the next. */
  CHAT_QUIET: 0.8,
  CHAT_ODDS: 0.6,
  CHAT_AGAIN: 8,
  // The longest the pregame waits for the booth to finish saying hello.
  OPENING_MAX: 15,
  // Seconds an interrupted story can wait to be picked up again.
  CHAT_KEEPS: 40,
  /** Chance the down and distance is read out before an ordinary snap. Third and fourth always are. */
  SETUP_ODDS: 0.42,
  /** Chance an ordinary snap is called at all. The play is the news; the snap is not. */
  SNAP_ODDS: 0.4,

  // --- the running call, while the ball is live (FLOW in game/announcer.js) ----------------
  FLOW_POCKET_TIME: 0.9,    // seconds in the pocket before "looking... looking..."
  FLOW_PRESSURE_DIST: 2.6,  // yards — a rusher this close to the passer is pressure
  FLOW_DEEP: 16,            // yards past the passer that makes it a deep throw
  FLOW_MARK_AFTER: 6,       // yards past the line before the yard markers get called
  FLOW_MAX_MARKS: 3,        // at most this many marker calls a play: "the 40... the 45... midfield"
  FLOW_DAYLIGHT_AFTER: 10,  // yards past the line before "he has got daylight" can be true
  FLOW_DAYLIGHT_ROOM: 6,    // and nobody ahead of him within this many yards
  FLOW_JUKE_DIST: 3.5,      // a juke only counts with a defender this close
  OPENER_WINDOW: 8,         // plays before a sentence SHAPE may repeat
  // How many assemblies to try from a segmented template before giving up and reusing one. The
  // space is large enough that a fresh draw almost always lands on the first or second attempt.
  ASSEMBLE_ATTEMPTS: 24,
  // Colour lines before the SAME STORYLINE may be aired again. Wording variety is not enough on
  // its own: repeatedTargeting took six consecutive calls in a measured game using six DIFFERENT
  // sentences, which is the same monopoly wearing a disguise.
  STORY_COOLDOWN: 3,

  // --- momentum (commentary only) ---------------------------------------------
  MOMENTUM_DECAY: 2.2,      // points per second back toward neutral
  MOMENTUM_STRONG: 42,      // above this a team is visibly "surging"
  UNANSWERED_RUN: 14,       // unanswered points that count as a run

  // --- storyline thresholds ----------------------------------------------------
  COMEBACK_DEFICIT: 14,     // must have been down at least this much
  COMEBACK_PROGRESS: 8,     // and have closed at least this much of it
  COLLAPSE_LEAD: 14,
  COLLAPSE_LOST: 11,
  BLOWOUT_MARGIN: 21,
  SHOOTOUT_TOTAL: 56,
  LOW_SCORING_TOTAL: 20,
  LATE_CLOCK: 90,
  REDEMPTION_STREAK: 3,     // consecutive completions that count as turning it around
  TARGET_STREAK: 4,         // targets before "they keep going to him"
  BROKEN_TACKLE_RUN: 3,
  SACK_DOMINANCE: 2,
  DEFENSE_DOMINANCE: 4,     // sacks + takeaways
  BIG_HIT_FORCE: 30,        // matches HIT.BIG_FORCE

  // How much each storyline adds to a play's importance when the play belongs
  // to it. This is what makes the same touchdown a bigger deal inside a
  // comeback than inside a blowout.
  STORY_WEIGHT: {
    comeback: 2.5,
    collapse: 2.0,
    lateDrama: 2.5,
    overtime: 2.5,
    nailbiter: 1.2,
    qbRedemption: 2.2,
    receiverRedemption: 2.0,
    turnoverDisaster: 1.8,
    defensiveDominance: 1.2,
    runnerUnstoppable: 1.2,
    passRusherDominant: 1.2,
    scoringRun: 1.0,
    repeatedTargeting: 0.6,
    shootout: 0.5,
    blowout: -1.0,
    // The name gag is a garnish. It must never make a play seem more important than it was.
    injuryOut: 4.5,
    injuryBad: 3.0,
    injuryMinor: 1.5,
    blown: 0.8,
    sillyName: 0,
    plainName: 0,
    // SEASON storylines. Small on purpose: a title drought is context for the game, not a reason
    // to call a two-yard run like a touchdown. What the game is WORTH is handled by STAKES_LIFT
    // instead, and the three stakes tags are deliberately absent from this table so they cannot
    // add to every snap.
    hotStreak: 0.5,
    coldStreak: 0.5,
    topOfTable: 0.4,
    rookie: 0.5,
    titleDrought: 0.5,
    dynasty: 0.3,
    ownsThem: 0.5,
    winlessInSeries: 0.5,
    // The bubble is the one season storyline that is genuinely about THIS game's result, so it
    // carries more than the rest of them.
    onTheBubble: 0.9,
    // The record book. A mark falling is the biggest thing that can happen to one man.
    recordBroken: 5,
    recordClimb: 1.6,
    recordWatch: 0.8,
    milestone: 1.8,
    lastSeason: 0.4,
    veteran: 0.2,
    lastMeeting: 0.2,
  },

  /**
   * How much the STAKES of a game multiply a play's importance — a CURVE across the year, not a
   * flag. This is the season buildup: week one is called flat and a Blitz Bowl is called like the
   * last game anybody will ever play, and every week in between sits somewhere on the way there.
   *
   * A multiplier, never a bonus — see the block in `importance.js`. Exhibition play never touches
   * any of it, so every baseline in PROGRESS.md still describes the default game.
   */
  STAKES: {
    /** Week one. Exactly neutral: the first game of a career is just a football game. */
    OPENING: 1.0,
    /** The last week of the regular season, reached smoothly from OPENING. */
    FINALE: 1.18,
    /**
     * The curve between them. Above 1 it is slow early and steep late — September is September
     * however good you are, and the year should tighten rather than creep.
     */
    RAMP: 1.5,
    /**
     * Each playoff round in order; the last is the Blitz Bowl. It restarts ABOVE where the regular
     * season finished and climbs every round, so surviving is itself an escalation.
     */
    ROUNDS: [1.22, 1.3, 1.4, 1.55],
    /**
     * A game between teams playing for nothing, late. Pulls back DOWN — week fifteen between two
     * eliminated teams is a smaller game than week five between two contenders, and without this
     * the booth would only ever get louder because the calendar moved. Applies at full strength
     * when both sides are out and half when one is.
     */
    DEAD_RUBBER: 0.82,
    /** How far back of the cut, in games, counts as out of it with the games left. */
    ELIMINATED_MARGIN: 1.0,
    /**
     * The floor a SEASON STORYLINE's heat is scaled to in week one, climbing to full weight by
     * the last week along the same RAMP. Deliberately not zero: a six-game winning run in
     * September is still worth a sentence, it is just not yet the story of the year.
     */
    STORY_FLOOR: 0.7,
  },

  // --- live calls ---------------------------------------------------------------
  // Fired the instant something happens, not after the whistle. These are the
  // moments where waiting for the play to end would mean describing the past.
  LIVE_PRIORITY: {
    intercept: 10,
    fumble: 9.5,
    touchdown: 10,
    monsterHit: 9,
    bigHit: 7,
    sack: 6.5,
    breakaway: 8.5,
    pickSix: 11,
  },
};

// ---------------------------------------------------------------------------
// Player ratings, 40-99, and where each one lands in the simulation.
//
// THE RULE FROM DESIGN.md: "Ratings must visibly change play — if a rating
// can't be felt on the field, it shouldn't exist." Every entry below names the
// system it feeds. A rating with no hook here is decoration and does not
// belong in the model.
//
// Each pair is [effect at rating 40, effect at rating 99]. Ranges are
// deliberately narrow-ish: a 99 speed back should be clearly faster than a 40
// lineman, but not so much faster that the 40 cannot play at all — every
// player still has to be drivable.
// ---------------------------------------------------------------------------
export const RATINGS = {
  MIN: 40,
  MAX: 99,

  // physics.js — top speed, burst, and turning
  SPEED_MULT: [0.86, 1.12],
  ACCEL_MULT: [0.82, 1.15],
  TURN_MULT: [0.85, 1.15],

  // hits.js — strength drives mass, which is both knockback delivered AND resisted
  MASS: [0.86, 1.2],
  // tackle rating: multiplier on force delivered when you are the hitter
  HIT_MULT: [0.82, 1.22],

  // ball.js — hands, throwing
  CATCH_BONUS: [-0.14, 0.12],      // added to catch chance
  CONTESTED_BONUS: [-0.10, 0.16],  // added again on a contested catch
  THROW_SPEED_MULT: [0.88, 1.12],  // throwPower on ball velocity
  // throwAccuracy: yards of placement error at the catch point. This is the
  // single most felt passing rating — a 40 quarterback misses by a body width.
  ACCURACY_ERROR: [3.4, 0.35],
  INT_MULT: [0.7, 1.45],           // awareness on a defender's pick chance

  // physics.js — stamina on the turbo economy
  TURBO_MAX: [78, 120],
  TURBO_REFILL_MULT: [0.8, 1.25],

  // offense.js — strength on blocking, route on separation
  BLOCK_MULT: [0.78, 1.22],
  ROUTE_SPEED: [0.94, 1.06],       // a crisp route-runner gets a small edge at the break
  // A return man's edge while he is actually bringing one back. Deliberately bigger than the route
  // bonus — returning IS his job, and a specialist has to be visibly better at it than the back.
  RETURN_SPEED: [0.88, 1.01],

  // Roster generation
  STARS_PER_TEAM: [1, 2],
  STAR_FLOOR: 88,                  // a "star" has his key ratings at least here
  LIABILITY_CEIL: 62,              // and every team carries a couple of these
  TRAITS_PER_PLAYER: [0, 2],
  TRAIT_ODDS: 0.55,                // chance a player gets any trait at all
  // How much worse a backup is than the starter he spells. A backup as good as
  // the starter makes resting free, and the whole point is that it costs you.
  BACKUP_DROP: 13,
  THIRD_DROP: 20,         // and the man behind HIM is there because somebody has to be
  BACKUP_GAP: 7,          // a backup is at least this far behind the man he backs up
  THIRD_GAP: 3,
  // Ridiculous names, in the televised-introductions register. The RATE is the joke: at 50%
  // it stops being funny and just becomes the setting. Roughly one player in twelve, plus a
  // rare deadpan-ordinary one whose whole gag is standing next to the others.
  SILLY_NAME_ODDS: 0.085,
  PLAIN_GAG_ODDS: 0.012,
};

// ---------------------------------------------------------------------------
// Fatigue, injuries and substitutions. See game/squad.js.
//
// FATIGUE IS NOT TURBO. Turbo is a per-play burst meter that refills inside
// the same snap. This is cross-play endurance that only comes back by sitting
// out — a cost you carry between plays rather than a decision you make during
// one. Keeping them separate is what lets a player be full of turbo and still
// need a rest.
// ---------------------------------------------------------------------------
export const SQUAD = {
  MAX: 100,

  // A starter should need a breather roughly every 6-8 snaps of ordinary work,
  // sooner if he is carrying the ball and burning turbo.
  DRAIN_PER_SNAP: 8.5,
  DRAIN_PER_YARD: 0.10,     // extra per yard actually travelled
  DRAIN_PER_TURBO: 0.09,    // extra per unit of turbo burned
  REST_PER_SNAP: 26,        // recovery for a play spent BENCHED while your unit plays
  // Your unit being off the field is not a rest — you are standing on the sideline in pads.
  // Treating it as one meant recovery outran drain every cycle and nobody ever tired: a measured
  // game bottomed out at 60 wind with zero substitutions.
  SIDELINE_REST: 0.36,

  // stamina rating scales both: [effect at 40, effect at 99].
  DRAIN_SCALE: [1.25, 0.72],
  REST_SCALE: [0.8, 1.3],

  // Performance cost. Deliberately zero until he is genuinely winded — a
  // penalty that starts immediately just feels like the game getting worse.
  FRESH_UNTIL: 55,          // above this, no penalty at all
  // At zero wind, this much off speed and burst. Kept modest on purpose: pursuit already needs
  // a speed edge to catch a carrier at all, so a heavy fatigue penalty on the DEFENSE means
  // nobody can make a tackle and plays run to the stall valve. 0.22 pushed stalls from ~1 to
  // 1.8 a game.
  MAX_PENALTY: 0.14,

  // Substitution. SUB_MARGIN stops a pointless swap: trading a tired starter
  // for a barely-fresher backup gives up quality and buys nothing.
  SUB_AT: 34,               // consider resting him below this
  SUB_MARGIN: 18,           // and only if the backup is this much fresher
  // Extra wind charged for running the sprint meter all the way to empty, on top of the turbo
  // actually burned. Emptying it should be what puts you on the bench next play.
  GASSED_COST: 45,
  RETURN_FATIGUE: 62,       // how recovered a player is when an injury clears

  // Injuries. Most cost a play or two; a rare one ends his day, which is what the bench is for.
  INJURY_FORCE: 30,         // hits below this never hurt anybody. Above HIT.BIG_FORCE on purpose
  INJURY_BASE: 0.18,
  INJURY_CAP: 0.42,
  TOUGH_SCALE: [0.75, 1.5], // toughness divides the chance
  TIRED_INJURY_BONUS: 0.6,  // fully winded players are 60% easier to hurt
  OUT_SHARE: 0.16,          // of injuries, done for the day — and in a career, for weeks
  OUT_GAMES: 5,             // the most games such a man then misses
  KNOCKED_SHARE: 0.32,      // and this share are several plays rather than one or two
  DEPTH: 3,                 // men in every slot
  RETURN_AT: 80,            // a starter this fresh takes his job back from the man spelling him
  SHAKEN_PLAYS: [1, 2],
  KNOCKED_PLAYS: [3, 6],
};

/**
 * Season / career mode.
 *
 * A career is 40 teams, a 16-week schedule, an 8-per-conference playoff and the BLITZ BOWL, then
 * an offseason that ages everyone, expires contracts, runs free agency and holds a draft. The
 * numbers here decide whether that loop feels like a league or like a spreadsheet.
 */
/**
 * THE RECORD BOOK (season/book.js). What an ordinary simulated game puts in the box score, set from whole
 * computer games played by the real engine, so a season you play and a season you skip look alike.
 */
export const BOOK = {
  TOP: 10,                 // how long the lists are
  // A career number people stop the game for: every fifty touchdowns, every five thousand yards.
  ROUND: { td: 50, pt: 50, py: 5000, ry: 2500, rec: 100, cy: 2500, ic: 25, sk: 25, tk: 100 },
  GAMES: 5,                // and the list of single games
  PAR: 76,                 // an ordinary starter
  PAR_TEAM: 78,
  PASS: [110, 33],         // yards, and more for each touchdown thrown
  RUN: [58, 24],
  RUSH: [0.86, 0.14],      // first back, second back
  CATCH: { RB: [0.4, 0.06], WR: [0.22, 0.05] },
  PER_CATCH: 24.5, CMP: 0.59, PER_CARRY: 10.6,
  INTS: 1.4, SACKS: 0.7, PICK_SIX: 0.08,
  TACKLES: { DL: 0.95, LB: 1.75, CB: 2.6, S: 2.1 },
  SACK_BY: { DL: 4, LB: 1.6, S: 0.4, CB: 0.15 },
  PICK_BY: { DL: 0.5, LB: 1.5, CB: 1.1, S: 1.5 },
  SCORES: { QB: 0.12, RB: 1.35, WR: 0.95 }, // who gets into the end zone
  BENCH: [1, 0.22, 0.03],
  BACK_AIR: 0.38,          // a back's touchdowns that were passes
  // A starter's ordinary game, for the seasons a man played before the career began.
  TYPICAL: {
    QB: { att: 12, cmp: 7, py: 170, pt: 1.6, int: 1.4, car: 1, ry: 5, rt: 0.1 },
    RB: { car: 7, ry: 75, rt: 0.8, rec: 3, cy: 40, ct: 0.45 },
    WR: { car: 0, ry: 0, rt: 0, rec: 1.7, cy: 47, ct: 0.5 },
    DL: { tk: 0.95, sk: 0.25, ic: 0.08, ff: 0.05, dt: 0.006 },
    LB: { tk: 1.75, sk: 0.1, ic: 0.24, ff: 0.1, dt: 0.02 },
    CB: { tk: 2.6, sk: 0.01, ic: 0.17, ff: 0.13, dt: 0.014 },
    S: { tk: 2.1, sk: 0.03, ic: 0.24, ff: 0.1, dt: 0.02 },
  },
  GREW: 2,                 // overall a man put on each year on the way up
  FADED: 1.4,              // and lost each year on the way down
  PRIME: 92,               // nobody's remembered best is better than this
  LIFT: { QB: 0.013, RB: 0.016, WR: 0.026, DL: 0.05, LB: 0.03, CB: 0.03, S: 0.03 },
  STARTS: 70,              // about good enough to have started
  HALL: { pt: 370, py: 40000, ry: 14500, cy: 13000, td: 190, sk: 80, ic: 80, tk: 600 },
  HALL_LINE: [205, 91],    // a lineman gets in on games played and how good he ever was
  OLD_HAND: 9,             // seasons before the booth calls a man a veteran
  KNOWN: 0.4,              // and the fame it takes for them to bring it up
  LAST_LAP: 0.5,           // fame it takes for anybody to care that this is his last year
  LAST_LAP_AGE: 34,
  LAST_LAP_ODDS: 0.4,
};

/** Weekly goals, the practice points they pay, and what a point buys. See season/club.js. */
export const CLUB = {
  START: 3,                // points a franchise begins with, so there is something to try the first day
  WIN: 1,
  GOAL: 1,
  MAN: 2,                  // the one about a particular player is harder to arrange
  // How often one man can be trained in a year. A point is worth one of overall, and better men cost more.
  TIMES: { slow: 2, steady: 3, fast: 4, star: 5 },
  OLD: 30,                 // from here, once
  TOAST: 3.2,              // seconds "goal!" stays up during a game
};

export const SEASON = {
  SAVE_VERSION: 1,
  // How many careers can be kept at once. This is nearly all a browser has room for; seasonTest
  // checks that they still fit.
  SAVE_SLOTS: 8,
  START_YEAR: 2026,
  WEEKS: 16,
  PLAYOFF_SEEDS: 8,        // per conference — a clean 4-round bracket ending in the Blitz Bowl
  ROSTER_SIZE: 42,         // 14 slots, three deep
  ROSTER_MAX: 48,          // and six reserves, which is where a young man waits his turn
  INJURY_ODDS: 0.22,       // per team, per week it did not play a real game
  INJURY_GAMES: 6,         // the most a man can miss; most miss one or two

  // --- contracts ----------------------------------------------------------------------------

  // Calibrated against the real generated league, whose payrolls run 271-654 under the salary
  // formula in league.js. At 680 every team starts legal, the cheapest has ~400 to spend and the
  // most expensive has 26 — which is the whole point: a stacked roster cannot also go shopping.
  // Up 40 with the third string, which is fourteen more minimum contracts a team.
  CAP: 680,
  MAX_CONTRACT: 4,         // years
  // What a player will accept to re-sign. Above 1.0 because the open market is always a threat,
  // and a re-signing that costs the same as the old deal is not a decision.
  RESIGN_PREMIUM: 1.15,
  // How much a team over the cap is willing to eat before it starts cutting. Zero: the cap is hard.
  CAP_SLACK: 0,

  // --- ageing -------------------------------------------------------------------------------
  PEAK_AGE: 27,
  DECLINE_AGE: 30,
  RETIRE_AGE: 36,          // past this, retirement odds climb fast
  // Growth and decline have to BALANCE over a career or the league inflates. A player grows for
  // roughly seven years (21-27) and declines for about five before retiring, so neutral is
  // GROWTH/DECLINE around 0.7. At 2.4/2.2 it was 1.0 and league overall climbed 77 -> 83 in ten
  // seasons, on its way to a league of 99s.
  YOUNG_GROWTH: 1.0,       // average rating points a sub-peak player gains a year
  DECLINE_RATE: 3.2,       // and loses a year once past DECLINE_AGE

  // --- draft --------------------------------------------------------------------------------
  DRAFT_ROUNDS: 3,
  PROSPECT_POOL: 150,      // deep enough that the board still has talent in round three
  CLASS_CENTRE: -6,        // raise or lower every class. This is the league's inflation valve.
  CLASS_SWING: 0.09,       // extra share of a class at the position it is deep at
  CLASS_LIFT: 3,           // and how much better they are. The thin position loses the same.
  UNDRAFTED: 10,           // how many of the ones nobody took join the market
  DRAFT_BEAT: 0.42,        // seconds between computer picks on draft night
  DRAFT_LOG: 12,           // years of past drafts to remember
  ROOKIE_TOP: 12,          // the first pick's wage. The last one's is 1.
  STEAL: 4,                // this much better than you thought is a steal
  BUST: 6,                 // and this much worse is a bust
  OFFER_ODDS: 0.4,         // chance somebody rings wanting your pick

  // --- scouting -----------------------------------------------------------------------------
  SCOUT_START: 4,
  SCOUT_WEEK: 4,           // trips earned a week; three trips is everything about one man
  SCOUT_COMBINE: 10,
  SCOUT_BAND: [13, 8, 4, 0],     // half the width of what you know about each rating, by trips made
  SCOUT_BLUR: [1, 0.55, 0.2, 0], // how much of the consensus's mistake you still believe
  CPU_LEAN: 4,             // how far two computer teams can disagree about one man
  CPU_NEED: 0.3,           // points of preference per point he beats their worst starter

  // --- how fast a man improves ----------------------------------------------------------------
  // Multiplies YOUNG_GROWTH. The odds and the numbers average 1.0, or the league inflates.
  DEV: { slow: 0.3, steady: 1, fast: 1.5, star: 2.2 },
  DEV_ODDS: { slow: 0.25, steady: 0.5, fast: 0.18, star: 0.07 },
  DEV_WORTH: 4,            // points of overall that one whole step of growth is worth on draft day

  // --- what a pick is worth in a trade --------------------------------------------------------
  // Fitted to `tradeValue` of the nth best man in a class.
  PICK_BODY: [800, 105],   // [value, how many picks until it has faded]
  PICK_TOP: [1250, 6],     // the extra for the very top of a draft
  PICK_WAIT: 0.7,          // a pick two drafts away
  MARKET_MAX: 60,          // the best of the unsigned stay in the game; the rest get real jobs
  OPENING_FREE_AGENTS: 24, // unsigned veterans on day one, so the market is never bare
  // Draft order is worst-first. A prospect's true rating is hidden behind a SCOUTED range, so a
  // pick is a judgement rather than a lookup.
  SCOUT_FUZZ: 7,

  // --- the fast result model ------------------------------------------------------------------
  // Simulated (non-user) games. A full engine game is ~450ms headless; 15 a week for 16 weeks is
  // nearly two minutes of staring at a spinner, so other teams' games use a statistical model.
  SIM_HOME_EDGE: 2.6,      // points
  SIM_RATING_SCALE: 0.32,  // points per point of team-overall difference
  SIM_BASE_SCORE: 21,
  // Swept against a 30-point mismatch — the extreme case. At 0.32/13 the huge favourite wins
  // 94%, so the worst team in the league beats the best about one time in sixteen. At the 0.62/9
  // this started on it won 400 of 400, which makes a season a sorted list of team overalls.
  SIM_SPREAD: 13,          // random noise, points
};

/**
 * THE FIELD GOAL. A real lineup, a real ball, and the real posts at the back of the end zone.
 *
 * ONE GESTURE: press to snap, HOLD to wind up, RELEASE to kick. The power ring fills while you
 * hold, and its sweet band is wherever this distance and this wind put it. Meanwhile a target
 * sways across the actual goal mouth and you steer it with the stick against the sway. The two
 * pull against each other — holding longer means more leg and a shakier target — and the rush is
 * coming: still holding at BLOCK_TIME and the kick is blocked.
 *
 * The ball then flies as physics, through wind, and is judged where it crosses the goal plane.
 * Catch an upright or the crossbar and it DOINKS, and caroms in or out.
 *
 * Distances are honest: the hold is 7 yards behind the line and the posts are 10 yards behind the
 * goal line, so a kick from the opposing 30 is a 47-yarder.
 */
export const KICK = {
  // --- the ball in flight ------------------------------------------------------------------
  GRAVITY: 22,              // yd/s^2 — arcade-heavy, so a 50-yarder is in the air ~1.8s, not 2.6
  LAUNCH_ANGLE: 0.62,       // radians, about 35 degrees off the tee
  TEE_Z: 0.25,              // height the holder has it at
  CLEAR_MARGIN: 0.35,       // "clears the bar" means by this much, not by a whisker

  // --- the kicker's leg --------------------------------------------------------------------
  // The distance a perfectly struck ball, full power, no wind, just clears the bar from. The
  // kicker's POWER rating places him in this span — that is his range, and it is real.
  RANGE_MIN: 50,
  RANGE_MAX: 66,
  // How much the ACCURACY rating calms the sway, at the top of the scale.
  ACCURACY_STEADY: 0.55,

  // --- the power ring ----------------------------------------------------------------------
  FILL_TIME: 1.15,          // seconds from the snap to a full ring
  TAP: 0.16,                // let go before this and it was a tap: the ring runs on until the next one
  BAND_NEAR: 0.22,          // width of the sweet band, as a fraction of the ring, short kicks
  BAND_FAR: 0.12,           // and at long range — 140ms of a 1.15s fill: tight, not a reflex test
  NEAR_DIST: 20,
  FAR_DIST: 55,
  HOOK_ACCEL: 60,           // yd/s^2 of hook per unit of ring past the sweet band

  // --- the target ----------------------------------------------------------------------------
  SWAY_BASE: 0.5,           // yards of sway at no distance
  SWAY_PER_YD: 0.055,       // and per yard of attempt
  SWAY_PERIOD_NEAR: 2.6,    // seconds per sweep, short kicks
  SWAY_PERIOD_FAR: 1.7,     // and long ones — faster as well as wider
  HOLD_SHAKE: 0.45,         // extra sway at a full ring: nerves
  STEER_SPEED: 5,           // yd/s the stick moves the target
  STEER_MAX: 7,             // and how far it can be pushed off the middle

  // --- wind ----------------------------------------------------------------------------------
  WIND_MAX: 3.4,            // yd/s^2 of crosswind at its strongest — about four yards of drift at 45
  WIND_ALONG_MAX: 2.6,      // head- or tailwind
  WIND_CALM_ODDS: 0.25,     // fraction of kicks with no wind at all
  MPH_PER_ACCEL: 7,         // for the readout only

  // --- the play ------------------------------------------------------------------------------
  HOLD_DEPTH: 7,            // the holder is this far behind the line
  SNAP_TIME: 0.32,          // snapper to holder
  APPROACH_TIME: 0.62,      // the kicker's run-up
  BLOCK_TIME: 1.5,          // still holding the button now, and they get a hand on it
  READY_BEAT: 0.8,          // the CPU's pause once set, before it calls for the ball
  LEAPER_JUMP: 7.5,         // yd/s — the block unit's man in the middle goes up as it is struck
  // In flight the camera follows the ball toward the posts, but stops this far short of them so
  // they never leave the frame.
  CAM_GOAL_GAP: 18,
  IDLE_LIMIT: 6,            // nobody pressed: the snap goes anyway

  // --- hitting the woodwork -------------------------------------------------------------------
  POST_HIT: 0.32,           // yards either side of an upright that counts as hitting it
  BAR_HIT: 0.28,            // and above or below the crossbar
  RESULT_HOLD: 1.6,         // seconds the verdict stays up once the ball is done

  // --- the CPU kicker ---------------------------------------------------------------------------
  // Swept against all 32 kickers, 960 kicks a distance: 97% from 30, 86% from 40, 73% from 47,
  // 64% from 52, under half from 56 — about where real kickers are. At the first guess (2.6 and
  // 0.12) the computer made 99% from 47 and every kick it tried went down the middle.
  CPU_AIM_ERR: 7,           // yards at no skill, for a 40-yarder — it scales with distance
  CPU_POWER_ERR: 0.18,      // of the ring, at no skill

  // --- THE JINX -----------------------------------------------------------------------------------
  // Somebody in the booth says how good he has been, and now it is harder. Only when there is something
  // true to say, so a good kicker is jinxed more often than a bad one.
  JINX: {
    ODDS: 0.35,             // of saying it, when there is something to say
    LATE_ODDS: 0.6,         // and with the game on the line, because of course they do
    SWAY: 1.45,             // the target swings this much wider
    BAND: 0.72,             // the green part of the ring shrinks to this
    CPU: 0.75,              // the computer keeps this much of its skill
    WAIT: 5,                // seconds the computer will stand there and listen to it
    SAMPLE: 4,              // kicks before anybody calls it a habit
    FROM: [55, 50, 45, 40, 35, 30],
  },
};

/**
 * KICKOFFS AND PUNTS. The same gesture as a field goal, aimed at a spot on the ground. See game/boot.js for what the numbers
 * do; the wind, the sway and the tap-or-hold rules are KICK's.
 */
export const BOOT = {
  TEE: 40,                  // a kickoff is from here
  // GREEN is the part of the field that is worth hitting, in yards short of the goal line, from and to.
  // LET_GO: nobody tries to field one that comes down closer to the goal line than this.
  KICKOFF: { REACH: [54, 70], HANG: 2.6, GREEN: [11, 1], TOUCHBACK: 30, OUT: 40, LET_GO: 0 },
  PUNT: { REACH: [52, 68], HANG: 2.45, GREEN: [13, 4], TOUCHBACK: 20, OUT: null, LET_GO: 9 },
  DEPTH: 13,                // the punter stands this far behind the line

  FILL_TIME: 1.3,           // seconds to a full ring
  CLEAN: 0.88,              // past this much of it he has swung too hard
  SHORTEST: 0.18,           // of his reach, with next to nothing on the ring
  BAND_MIN: 0.11,           // the green is never smaller than this
  BAND_FULL: 0.16,          // and this when it is only "as far as you can"
  SHANK_LOSS: 0.4,          // of the distance and the height, for the worst one there is
  HOOK: 24,                 // and yards it goes sideways

  HANG_MIN: 0.9,
  HANG_CURVE: 2.4,          // a short one is a low one, so it gets there before the men covering it do
  SHANK_HANG: 0.6,
  APEX: 13,                 // yards up. Higher goes out of the top of the picture
  APEX_MIN: 2,
  WIND: 0.5,                // how much of KICK's wind it feels: it is up there longer
  ROLL: [-3, 9],            // yards a punt nobody touches goes on after it lands
  ROLL_TIME: 1.0,

  SWAY: 3.4,                // yards either side
  SWAY_PERIOD: 2.5,
  STEER_SPEED: 17,          // yd/s the stick moves the target
  EDGE: 1.5,                // and it stops this far outside the field

  READY_BEAT: 0.7,          // the computer's pause before it goes
  COVER_RUN: 0.55,          // the men covering a kickoff start running this long before the foot gets there
  RUN_UP: 0.95,             // seconds from the press to the ball
  SNAP_TIME: 0.5,           // back to the punter
  PUNT_TIME: 0.8,           // the soonest he can get it away
  BLOCK_TIME: 2.3,          // still holding it now, and they are on him
  LATE: 1.9,                // a kickoff goes by itself now
  CUT: 0.45,                // of the way through the flight, the picture goes to the man under it
  RESULT_HOLD: 1.5,

  CPU_POWER_ERR: 0.13,      // of the ring, at no skill
  CPU_AIM_ERR: 7,
  CPU_SPREAD: 12,
  CPU_CORNER: 7,            // yards in from the sideline it aims, going for the corner
};

/**
 * Per-team playbooks.
 *
 * Sized so a book is deep enough to feel like a real one and short enough to CYCLE. The play-call
 * reel steps one card at a time, so twenty runs behind one button would be a chore rather than a
 * choice — nine and eleven is about as far as a person will happily scroll under a play clock.
 */
/** What one level of each perk is worth. See game/perks.js. */
export const PERK = {
  MAX: 3,
  WHEELS: 0.035,           // on top speed
  HAMMER: 0.2,             // on hit force
  GLUE: 0.06,              // on the chance of a catch
  HAWKS: 0.3,              // on a defender holding on to one he has reached
  VICE: 0.32, POCKETS: 0.6,
  TANK: 0.2,
  CHAINS: 6,               // yards
  WALL: 0.12,
};

/** The gauntlet: eight games, three lives, and what each rung is like. See arcade/gauntlet.js. */
export const GAUNTLET = {
  RUNGS: 8,
  LIVES: 3,
  QUARTER: 60,
  LEVELS: ['rookie', 'rookie', 'normal', 'normal', 'veteran', 'veteran', 'blitz', 'blitz'],
  EDGES: [0, 0, 1, 1, 1, 2, 2, 2],     // levels of perk the other side has
  GHOSTS: [3, 6],          // the rungs where a club that no longer exists turns up
  GHOST_RATING: 79,
  LEGENDS_RATING: 90,
  HEATS: 5,                // times round it gets harder
  HEAT_EDGE: 1,            // more levels for them each time
  CHOICES: 3,
};

/** Picking a team: how long its name stays up, and how long a game will wait for the voice to finish. */
export const LOCKIN = { STRIP: 2.4, VOICE_AT: 0.22, LEAST: 1.3, MOST: 4.4, MOST_BOTH: 6.2, GRACE: 0.3 };

/** The daily drive. */
export const DAILY = { TRIES: 3, HOLD: 1.4, MOST: 6 };   // how long the verdict must be looked at, and may be

export const PLAYBOOK = {
  RUNS_PER_TEAM: 9,
  PASSES_PER_TEAM: 11,
};

/** The newcomer's tips. See ui/tips.js. Seconds. */
export const TIPS = {
  TIMES: 2,          // how often each one is ever said
  SHORTEST: 3.2,     // long enough to read, whatever has happened since
  LONGEST: 7,
};
