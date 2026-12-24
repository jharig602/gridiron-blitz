import { OFFENSE_SET, DEFENSE_SET } from '../game/formations.js';
import { SEASON } from '../tuning.js';
import { rebuildRoster } from '../data/roster.js';
import { capUsed } from './league.js';

/** Moving bodies on and off a roster. Shared by the offseason and the draft. */

/** The first formation slot that plays a given role. */
export function slotForRole(role) {
  const o = OFFENSE_SET.findIndex((s) => s.role === role);
  if (o >= 0) return { unit: 'offense', slot: o };
  const d = DEFENSE_SET.findIndex((s) => s.role === role);
  if (d >= 0) return { unit: 'defense', slot: d };
  return { unit: 'offense', slot: 0 };
}

/**
 * Put a player on a roster and re-derive everything.
 *
 * He keeps his ROLE — a cornerback traded to a team does not become a guard because that is where
 * the hole was. `rebuildRoster` then sorts him into the depth chart on merit.
 */
export function adopt(roster, p) {
  const slot = slotForRole(p.role);
  p.unit = slot.unit;
  p.slot = slot.slot;
  roster.players.push(p);
  rebuildRoster(roster);
}

/** The starting slot a team is worst at — what a CPU team shops for. */
export function weakestSlot(roster) {
  let worst = null;
  const scan = (depth, unit) => depth.forEach((d, i) => {
    const starter = d[0];
    if (!starter) return;
    if (!worst || starter.overall < worst.overall) worst = { unit, slot: i, role: starter.role, overall: starter.overall };
  });
  scan(roster.offenseDepth, 'offense');
  scan(roster.defenseDepth, 'defense');
  return worst;
}

/** Who a team would rather keep: how good he is, and how good he might be. */
const keepValue = (p) => p.overall + (p.age <= 24 ? (24 - p.age + 1) * 2 * (SEASON.DEV[p.dev] ?? 1) : 0);

/**
 * Down to the limit before week one. Only the RESERVES can be cut, so nobody's depth chart breaks.
 * A CPU team over the cap keeps cutting until it is under. Returns who went.
 */
export function cutDown(league, roster, capToo) {
  const cut = [];
  for (;;) {
    const spare = roster.players.filter((p) => p.string > 3).sort((a, b) => keepValue(a) - keepValue(b));
    if (!spare.length) break;
    if (roster.players.length <= SEASON.ROSTER_MAX && !(capToo && capUsed(roster) > SEASON.CAP)) break;
    const p = spare[0];
    roster.players = roster.players.filter((x) => x !== p);
    p.team = null;
    p.years = 0;
    league.freeAgents.push(p);
    cut.push(p);
    rebuildRoster(roster);
  }
  return cut;
}
