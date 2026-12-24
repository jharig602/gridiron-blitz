import { BODY, RATINGS } from '../tuning.js';
import { clamp } from '../core/mathx.js';

/**
 * How big a player is, and what that costs him.
 *
 * Every body on the field used to be the same 6'1" rectangle, which made a guard and a corner the
 * same silhouette and threw away the most legible thing football has: you can tell what somebody
 * plays by looking at him.
 *
 * Height and weight are generated per POSITION, then bent by the player's own ratings. The
 * interesting rule is the one for skill positions:
 *
 *   HEIGHT TRADES AGAINST SPEED — unless you are good enough to have both.
 *
 * A fast receiver is usually short and a tall one is usually slower, because that is the trade
 * ordinary athletes make. An ELITE receiver breaks the trade and is tall AND fast, which is
 * exactly why that player is rare and worth so much. The `elite` term below is that exception,
 * and it is the whole point of the model.
 */

const FT = (feet, inches = 0) => (feet * 12 + inches) / 36; // → yards

/**
 * Per-position ranges. `h` in yards, `w` in pounds, `trade` marks the positions where height and
 * speed compete — the skill spots, where being small is a real athletic choice rather than just
 * being worse.
 */
export const BODY_SPEC = {
  C: { h: [FT(6, 1), FT(6, 5)], w: [290, 335], trade: false },
  G: { h: [FT(6, 2), FT(6, 6)], w: [295, 345], trade: false },
  QB: { h: [FT(6, 0), FT(6, 6)], w: [205, 245], trade: false },
  RB: { h: [FT(5, 7), FT(6, 1)], w: [195, 240], trade: true },
  WR: { h: [FT(5, 8), FT(6, 5)], w: [170, 230], trade: true },
  DL: { h: [FT(6, 2), FT(6, 6)], w: [275, 325], trade: false },
  LB: { h: [FT(6, 0), FT(6, 4)], w: [230, 265], trade: false },
  CB: { h: [FT(5, 9), FT(6, 2)], w: [175, 205], trade: true },
  S: { h: [FT(5, 11), FT(6, 3)], w: [190, 220], trade: true },
  // Kickers: the smallest men on the field, and they look it.
  K: { h: [FT(5, 9), FT(6, 2)], w: [175, 205], trade: false },
};

const DEFAULT_SPEC = { h: [FT(5, 11), FT(6, 3)], w: [200, 240], trade: false };
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Give a generated player a body. Called once, at generation, from `roster.js`.
 *
 * Reads `ratings` and `overall`, so it must run AFTER those are set — a player whose height is
 * decided before his speed is just a random height.
 */
export function assignBody(rnd, p) {
  const spec = BODY_SPEC[p.role] || DEFAULT_SPEC;

  // Where in his position's height range he falls, 0 = shortest.
  let t = rnd.next();

  if (spec.trade) {
    const speed = p.ratings?.speed ?? 70;
    const speedN = clamp((speed - 58) / 36, 0, 1);
    // How far above a good starter he is. This is what buys a player out of the trade-off.
    const elite = clamp((p.overall - 74) / 20, 0, 1);
    t = clamp((1 - speedN) + elite * BODY.ELITE_HEIGHT_BONUS + (rnd.next() - 0.5) * 0.45, 0, 1);
  }

  p.height = +lerp(spec.h[0], spec.h[1], t).toFixed(3);

  // Weight follows height and strength, with a little noise so two men the same height are not
  // the same man.
  const strengthN = clamp(((p.ratings?.strength ?? 70) - 55) / 40, 0, 1);
  const wT = clamp(t * 0.5 + strengthN * 0.35 + rnd.next() * 0.15, 0, 1);
  p.weight = Math.round(lerp(spec.w[0], spec.w[1], wT));

  return p;
}

/** Feet-and-inches, for the roster screens. A height in yards means nothing to anybody. */
export function heightLabel(yards) {
  const inches = Math.round((yards || BODY.HEIGHT) * 36);
  return `${Math.floor(inches / 12)}'${String(inches % 12).padStart(2, '0')}"`;
}

// ---------------------------------------------------------------------------------------------
// Where a body reaches the simulation
// ---------------------------------------------------------------------------------------------

/**
 * Draw height in yards. The ONLY place the sprite's size comes from.
 *
 * Falls back to `BODY.HEIGHT` for an unrated entity, exactly like every ratings accessor — which
 * is what keeps `DBG.feel()`'s bare-entity baselines meaningful.
 */
export const heightOf = (e) => e?.height ?? BODY.HEIGHT;

/**
 * How wide to draw him, as a multiplier on the body proportions.
 *
 * Deliberately mapped against an ABSOLUTE weight range rather than each position's own range: the
 * point is that a 330-pound guard looks enormous standing next to a 180-pound corner, and
 * normalising per position would make every position's heaviest man look equally heavy.
 */
export function girthOf(e) {
  const w = e?.weight;
  if (w == null) return 1;
  const t = clamp((w - BODY.GIRTH_MIN_LB) / (BODY.GIRTH_MAX_LB - BODY.GIRTH_MIN_LB), 0, 1);
  return lerp(BODY.GIRTH_MIN, BODY.GIRTH_MAX, t);
}

/**
 * How high above his own feet a player can catch a ball.
 *
 * THIS is what makes a tall receiver worth drafting rather than worth looking at. The vertical
 * catch gate in `ball.js` used one constant for everybody, so a 6'5" receiver and a 5'8" one had
 * identical range on a high throw. Amplified past the raw height difference — six inches of reach
 * is a much bigger advantage on a jump ball than six inches of height suggests.
 */
export function reachOf(e, base) {
  const h = heightOf(e);
  return base + (h - BODY.HEIGHT) * BODY.REACH_GAIN;
}

/**
 * Mass from weight. A heavier man is harder to move and hits harder.
 *
 * Clamped hard at both ends: this multiplies into the knockback solver, and the whole hit system
 * is tuned around a mass near 1. Letting a 335-pound guard run at 1.9 turned every line collision
 * into a launch.
 */
export function massOf(e) {
  const w = e?.weight;
  if (w == null) return BODY.MASS;
  const t = clamp((w - BODY.GIRTH_MIN_LB) / (BODY.GIRTH_MAX_LB - BODY.GIRTH_MIN_LB), 0, 1);
  return clamp(lerp(BODY.MASS_LIGHT, BODY.MASS_HEAVY, t), BODY.MASS_LIGHT, BODY.MASS_HEAVY);
}

/**
 * The height the SPRITE is drawn at — deviation from the league average, exaggerated.
 *
 * Real football heights span about 5'8" to 6'6", which is a 17% range and reads on screen as
 * "everyone is the same size, maybe". The game's fifth pillar is that absurdity is a feature and
 * the art is already exaggerated (big heads, oversized shoulder pads), so the silhouette follows:
 * amplifying the deviation turns that 17% into something you can actually pick out of a formation.
 *
 * Deliberately NOT used for `reachOf` — how high a man can catch a ball is a rule, and a rule that
 * runs on an exaggerated number is a lie. Reach uses the real height; only the picture is stretched.
 */
export const drawHeightOf = (e) => BODY.HEIGHT + (heightOf(e) - BODY.HEIGHT) * BODY.HEIGHT_GAIN;
