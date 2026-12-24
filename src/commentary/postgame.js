import { onAir } from '../data/crews.js';
import { buildBoard, impact, statLine, fullName } from './halftime.js';

/**
 * AFTER THE FINAL WHISTLE. The numbers for the screen, and the facts the booth signs off with.
 * Everything comes from the memory the game was called from, so nothing in it can be invented.
 *
 * @param {object} o { score, quarters: score at the end of each quarter, ot }
 */
export function buildPostgame(mem, teams, o) {
  const s = o.score;
  const w = s[0] >= s[1] ? 0 : 1;
  const l = 1 - w;
  // The best man on the field, with a thumb on the scale for the side that won.
  const worth = (p) => impact(p) + (p.team === w ? 5 : 0);
  const star = [...mem.players.values()].filter((p) => p.name && impact(p) >= 4).sort((a, b) => worth(b) - worth(a))[0] || null;
  const back = mem.teams[l].largestLead || 0;
  const by = s[w] - s[l];
  const kind = s[l] === 0 && by >= 10 ? 'finalShutout' : back >= 10 ? 'finalComeback' : by >= 21 ? 'finalBlowout'
    : by <= 4 || o.ot ? 'finalClose' : s[0] + s[1] >= 70 ? 'finalShootout' : s[0] + s[1] <= 24 ? 'finalSlog' : 'finalFair';
  const { crew } = onAir;
  return {
    winner: w,
    kind,
    board: buildBoard(mem, teams, s, star),
    facts: {
      kind, W: `the ${teams[w].name}`, L: `the ${teams[l].name}`, say: `${s[w]} to ${s[l]}`, n: back,
      starLost: !!star && star.team !== w,
      who: star ? fullName(star) : null, line: star ? statLine(star) : '', P: crew.pbp.call, P2: crew.color.call,
    },
  };
}
