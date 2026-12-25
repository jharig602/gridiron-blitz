import { clamp, lerp } from '../core/mathx.js';
import { DAY } from '../tuning.js';

/**
 * WHERE THE SUN IS. A game kicks off at one, at 4:25, or at night, and the light belongs to how much
 * of the game has gone. `day.at` is one number the whole picture reads (LIGHT_KEYS in gl/world.js):
 *
 *   -1  early afternoon      0  a 4:25 kickoff      0.5  the sun touches the rim of the world
 *   0.5 to 0.66  the lamps warm up, bank by bank     1  night
 *
 * It is only light. Nothing about the football changes with it.
 */
export const KICKOFFS = { early: '1:00 KICKOFF', late: '4:25 KICKOFF', night: '8:20 KICKOFF' };
export const day = { slot: 'night', at: 1, sunset: 0.5 };

/** Which slot a game with no special billing gets. Late in the afternoon is the most common one. */
export const slotFor = (n) => ['late', 'early', 'late', 'night', 'late', 'early'][((n % 6) + 6) % 6];

/** Where `day.at` belongs with `through` of the game gone. */
export function sunAt(through) {
  const k = clamp(through, 0, 1);
  if (day.slot === 'night') return 1;
  if (day.slot === 'early') return lerp(-1, -0.05, k);
  // Down in the first half of it, then dusk, then dark by the fourth quarter.
  return k < day.sunset ? 0.5 * (k / day.sunset) : 0.5 + 0.5 * clamp((k - day.sunset) / DAY.DARK_AFTER, 0, 1);
}

/** `late` is how far into the season it is, 0 to 1: in January the sun is in a hurry. */
export function startDay(slot, late = 0) {
  day.slot = slot;
  day.sunset = lerp(DAY.SUNSET[0], DAY.SUNSET[1], clamp(late, 0, 1));
  day.at = sunAt(0);
  return day;
}

/** Move the sun. The game clock jumps between plays and the sun does not. Says what just happened. */
export function stepDay(dt, through) {
  const was = day.at;
  const want = sunAt(through);
  day.at = Math.max(was, was + clamp(want - was, 0, dt * DAY.FASTEST));
  if (day.slot !== 'late') return null;
  if (was < DAY.GOLD && day.at >= DAY.GOLD) return 'golden';
  if (was < 0.47 && day.at >= 0.47) return 'sunset';
  if (was < 0.505 && day.at >= 0.505) return 'lampsOn';
  return null;
}
/** Dark enough that anybody would say "tonight". */
export const isDark = (at = day.at) => at > 0.62;
