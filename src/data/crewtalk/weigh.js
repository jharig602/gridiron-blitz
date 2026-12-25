/**
 * How often a crew's own words come up. They are SPRINKLED through everybody's: the more ways a crew
 * has to say a thing the oftener it says it, and a single good joke stays a treat instead of a tic.
 * Lines may hold swaps, `(gap|lane)`: see `vary` in data/phrasebook.js.
 */
const often = (n) => Math.min(1.3, 0.12 + n * 0.1);
/** Lines for when these tags hold. */
export const of = (when, ...say) => ({ when, weight: 1.5 * often(say.length), say });
/** Lines for any time at all. */
export const any = (...say) => ({ weight: often(say.length), say });
