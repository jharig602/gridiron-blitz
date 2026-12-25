import classic from './crewtalk/classic.js';
import quick from './crewtalk/quick.js';
import county from './crewtalk/county.js';
import imported from './crewtalk/import.js';
import elite from './crewtalk/elite.js';

/**
 * WHO THEY ARE ON AN ORDINARY PLAY. Touchdowns and big hits had their own lines from the start, but it
 * is the four-yard run you hear forty times a game, and that is where a personality lives. A hundred
 * and more each, added to a crew's `lines` by data/crews.js; same shape and slots as data/calls.js.
 */
export const CREW_TALK = { classic, quick, county, import: imported, elite };
