import { RATING_KEYS } from '../data/ratings.js';
import { SEASON } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { expand, rebuildAll } from './league.js';
import { FIELDS } from './book.js';
import { COLLEGES } from '../data/roster.js';

/**
 * Saving careers to localStorage.
 *
 * SEVERAL SLOTS, each holding one league. A career is about half a megabyte — 40 rosters of 42
 * players with full ratings, and next year's draft class — and a browser gives a site about five
 * million characters, so eight is close to all there is room for. See `pack`.
 *
 * **The slot list must never parse the saves.** Reading eight half-megabyte blobs to draw a menu
 * is four megabytes of JSON per frame. Each slot therefore writes a tiny META record beside its
 * league, and the picker reads only those. Meta and league are written together and deleted
 * together, so a slot is either wholly there or wholly gone.
 *
 * Everything still has to survive a `JSON` round trip, which is why the league holds no class
 * instances and stores each player exactly once. The derived views — depth charts, starters, team
 * overall — are deliberately NOT saved: they are recomputed by `rebuildAll` on load, because a
 * stale depth chart in a save file is a bug that only shows up as the wrong man taking the snap.
 */

const PREFIX = 'gridiron-blitz-career';
const LEGACY_KEY = 'gridiron-blitz-career';
const keyFor = (slot) => `${PREFIX}-${slot}`;
const metaFor = (slot) => `${PREFIX}-${slot}-meta`;

/** localStorage throws in private mode and in some embedded contexts. Never let that kill a game. */
let pretend = null;

function storage() {
  if (pretend) return pretend;
  try {
    const s = window.localStorage;
    s.getItem(PREFIX);
    return s;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Slots
// ---------------------------------------------------------------------------------------------

/**
 * Every occupied slot, newest first, as `{ slot, ...meta }`.
 *
 * Enumerated from the meta keys rather than from an index record. An index is a second thing that
 * can disagree with the first; scanning cannot desync with what is actually stored.
 */
export function listSlots() {
  const s = storage();
  if (!s) return [];
  migrateLegacy();

  const out = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (!k || !k.startsWith(PREFIX) || !k.endsWith('-meta')) continue;
    const slot = Number(k.slice(PREFIX.length + 1, -'-meta'.length));
    if (!Number.isFinite(slot)) continue;
    try {
      const meta = JSON.parse(s.getItem(k));
      if (meta && meta.version === SEASON.SAVE_VERSION) out.push({ slot, ...meta });
    } catch { /* a torn meta record is just a slot we cannot describe */ }
  }
  return out.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
}

export const hasSave = () => listSlots().length > 0;

/** The lowest unused slot number, or null when they are all taken. */
export function nextFreeSlot() {
  const used = new Set(listSlots().map((x) => x.slot));
  for (let i = 1; i <= SEASON.SAVE_SLOTS; i++) if (!used.has(i)) return i;
  return null;
}

export const slotsFull = () => nextFreeSlot() === null;

// ---------------------------------------------------------------------------------------------
// Reading and writing
// ---------------------------------------------------------------------------------------------

/** Did the last save not fit? The career screens say so, because nothing else would. */
let failed = false;
export const saveFailed = () => failed;

export function save(league) {
  const s = storage();
  if (!s || !league) return false;
  const slot = league.slot || nextFreeSlot() || 1;
  league.slot = slot;
  try {
    s.setItem(keyFor(slot), JSON.stringify(strip(league)));
    s.setItem(metaFor(slot), JSON.stringify(metaOf(league)));
    failed = false;
    return true;
  } catch (e) {
    // Quota, most likely. A career that cannot save is still a career worth finishing.
    console.warn('[season] save failed', e?.message);
    failed = true;
    return false;
  }
}

export function load(slot) {
  const s = storage();
  if (!s) return null;
  migrateLegacy();
  const target = slot ?? listSlots()[0]?.slot;
  if (target == null) return null;
  try {
    const raw = s.getItem(keyFor(target));
    if (!raw) return null;
    const l = JSON.parse(raw);
    if (!l || l.version !== SEASON.SAVE_VERSION) return null;
    l.slot = target;
    return unpack(l);
  } catch {
    return null;
  }
}

/** Remove one career. Meta goes with it, so a half-deleted slot cannot appear in the picker. */
export function deleteSlot(slot) {
  const s = storage();
  if (!s) return false;
  try {
    s.removeItem(keyFor(slot));
    s.removeItem(metaFor(slot));
    return true;
  } catch {
    return false;
  }
}

/** Every career, gone. Used by the debug harness and by nothing else. */
export function clearSave() {
  for (const { slot } of listSlots()) deleteSlot(slot);
  const s = storage();
  if (s) { try { s.removeItem(LEGACY_KEY); } catch { /* nothing to do */ } }
}

// ---------------------------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------------------------

const FILE_KIND = 'gridiron-blitz-career';

/** One career as the text of a file, and a name to call it. The slot's own text, untouched. */
export function exportCareer(slot) {
  const raw = rawSlot(slot);
  const meta = listSlots().find((m) => m.slot === slot);
  if (!raw || !meta) return null;
  const who = meta.names.join(' and ').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const when = meta.phase === 'regular' ? `${meta.year}-week-${meta.week + 1}` : `${meta.year}-${meta.phase}`;
  return { name: `gridiron-blitz-${who}-${when}.json`, text: `{"kind":"${FILE_KIND}","career":${raw}}` };
}

/**
 * A career out of a file, into the first free slot. NEVER OVER ANOTHER ONE.
 *
 * The file can be anything at all, so it is opened, unpacked and rebuilt here, exactly as loading it
 * would, before a byte is stored: a file that is not a career must not become a slot that will not
 * load.
 */
export function importCareer(text) {
  const no = (why) => ({ ok: false, why });
  if (!storage()) return no('THIS BROWSER IS NOT KEEPING SAVES');
  let league;
  try {
    const f = JSON.parse(text);
    if (f?.kind !== FILE_KIND) return no('THAT IS NOT A GRIDIRON BLITZ CAREER');
    if (f.career?.version !== SEASON.SAVE_VERSION) return no('THAT CAREER IS FROM A DIFFERENT VERSION');
    // Rebuilding moves men about, so it is tried on one copy and the other is what gets kept.
    const trial = unpack(f.career);
    if (!sound(trial)) return no('THAT FILE IS DAMAGED');
    rebuildAll(trial);
    league = unpack(JSON.parse(text).career);
  } catch {
    return no('THAT FILE IS DAMAGED');
  }
  const slot = nextFreeSlot();
  if (slot == null) return no('ALL EIGHT SLOTS ARE FULL. ERASE ONE FIRST');
  const before = failed;
  league.slot = slot;
  if (!save(league)) {
    // This career did not fit. The ones already here are fine, so do not say they are not saving.
    failed = before;
    deleteSlot(slot);
    return no('NO ROOM LEFT FOR ANOTHER CAREER');
  }
  return { ok: true, slot };
}

/** Is this a league the game could actually play? */
function sound(l) {
  const team = (i) => Number.isInteger(i) && i >= 0 && i < TEAMS.length;
  return l.rosters.length === TEAMS.length && l.records.length === TEAMS.length
    && Array.isArray(l.schedule) && Array.isArray(l.freeAgents)
    && Number.isInteger(l.year) && Number.isInteger(l.week) && l.week >= 0
    && ['regular', 'playoffs', 'offseason'].includes(l.phase)
    && team(l.userTeam) && (l.userTeams || [l.userTeam]).every(team)
    && l.rosters.every((r, i) => r.teamIndex === i && r.players.length > 0
      && r.players.every((p) => p.role && p.name && RATING_KEYS.every((k) => Number.isFinite(p.ratings[k]))));
}

// ---------------------------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------------------------

/**
 * The small record the slot picker reads. Everything it shows lives in here, so drawing the menu
 * never touches a league.
 */
function metaOf(league) {
  const owned = league.userTeams || [league.userTeam];
  const rec = league.records?.[owned[0]];
  return {
    version: SEASON.SAVE_VERSION,
    savedAt: Date.now(),
    year: league.year,
    week: league.week,
    phase: league.phase,
    careerMode: league.careerMode || 'solo',
    teams: owned.slice(),
    names: owned.map((i) => `${TEAMS[i].city} ${TEAMS[i].name}`),
    abbrs: owned.map((i) => TEAMS[i].abbr),
    record: rec ? `${rec.w}-${rec.l}${rec.t ? `-${rec.t}` : ''}` : '0-0',
    seasons: (league.history || []).length,
    titles: (league.history || []).filter((h) => h.userWon).length,
  };
}

/**
 * Move a pre-slots save into slot 1.
 *
 * Anyone who was already playing a career had it under a single unnumbered key. Dropping it would
 * be losing somebody's league to a feature that was supposed to let them keep more of them.
 */
function migrateLegacy() {
  const s = storage();
  if (!s) return;
  let raw;
  try {
    raw = s.getItem(LEGACY_KEY);
  } catch {
    return;
  }
  if (!raw) return;
  try {
    const l = JSON.parse(raw);
    s.removeItem(LEGACY_KEY);
    if (!l || l.version !== SEASON.SAVE_VERSION) return;
    l.slot = 1;
    s.setItem(keyFor(1), JSON.stringify(l));
    s.setItem(metaFor(1), JSON.stringify(metaOf(l)));
  } catch {
    try { s.removeItem(LEGACY_KEY); } catch { /* nothing to do */ }
  }
}

/**
 * Drop the derived views before writing.
 *
 * `offense`, `defense`, `offenseDepth` and `defenseDepth` are all arrays of REFERENCES into
 * `players`. `JSON.stringify` does not preserve references — it would write the same player five
 * times and read him back as five different objects, so a trade would move one copy and leave the
 * other four on the field. Saving `players` alone and rebuilding is both smaller and correct.
 */
function strip(league) {
  return {
    ...league,
    rosters: league.rosters.map((r) => ({
      teamIndex: r.teamIndex,
      abbr: r.abbr,
      city: r.city,
      name: r.name,
      bias: r.bias,
      players: r.players.map(pack),
    })),
    freeAgents: league.freeAgents.map(pack),
    ...(league.past ? { past: league.past.map(packPast) } : {}),
    ...(league.gone ? { gone: league.gone.map(packPast) } : {}),
    draftClass: packBoard(league.draftClass),
    draft: packBoard(league.draft),
    ...(league.h2h ? { h2h: packMet(league.h2h) } : {}),
    ...(league.picks ? { picks: league.picks.map((k) => PICK.map((f) => k[f])) } : {}),
    ...(league.draftLog ? { draftLog: league.draftLog.map((d) => ({ ...d, picks: d.picks.map((t) => TAKEN.map((f) => t[f])) })) } : {}),
  };
}

/**
 * A browser gives a site about five million characters. Eight careers with every rating's name written
 * out seventeen hundred times is more than that, and a save that does not fit is a save that did not
 * happen. So the fourteen ratings go to disk as twenty-eight digits, in RATING_KEYS order, and
 * whatever is true of nearly everybody (no nickname, no traits, not a star) is left out and put back
 * by `unpack`. Older saves, with a list or the names written out, still load.
 *
 * And the man himself is a LIST, in FRONT order, with the odd things about him in an object on the end.
 * Writing "college" and "salary" out seventeen hundred times cost more room than everybody's statistics.
 */
const SLIP = ['year', 'round', 'pick', 'team', 'thought', 'was'];
const DRILLS = ['forty', 'shuttle', 'vertical', 'bench', 'wits'];
const UNITS = ['offense', 'defense'];
const named = (keys, list) => (Array.isArray(list) ? Object.fromEntries(keys.map((k, i) => [k, list[i]])) : list);
const FRONT = ['role', 'slot', 'num', 'age', 'college', 'ratings', 'overall', 'height', 'weight', 'unit', 'id', 'years', 'salary'];

function pack({ string, backup, ...p }) {
  const list = RATING_KEYS.map((k) => p.ratings[k]);
  const { num, role, nickname, silly, ...name } = p.name;
  if (nickname) name.nickname = nickname;
  if (silly) name.silly = silly;
  if (num !== p.num) name.num = num;
  if (role !== p.role) name.role = role;
  const out = { ...p, name, ratings: list.every((v) => Number.isInteger(v) && v > 9 && v < 100) ? list.join('') : list };
  if (!p.star) delete out.star;
  if (!p.traits?.length) delete out.traits;
  if (p.log) out.log = packLog(p.log, p.role);
  // What the scouts thought is of no interest to anybody once he is on a team: see `isProspect`.
  if (p.drafted || p.known) { delete out.scouted; delete out.board; delete out.intel; }
  if (p.drafted) out.drafted = SLIP.map((k) => p.drafted[k]);
  if (p.combine) out.combine = DRILLS.map((k) => p.combine[k]);
  if (COLLEGES.includes(p.college)) out.college = COLLEGES.indexOf(p.college);
  if (UNITS.includes(p.unit)) out.unit = UNITS.indexOf(p.unit);
  const { first, last, ...odd } = name;
  delete out.name;
  if (Object.keys(odd).length) out.nm = odd;
  const row = [first, last];
  for (const k of FRONT) { row.push(out[k] === undefined ? null : out[k]); delete out[k]; }
  if (Object.keys(out).length) row.push(out);
  return row;
}

function open(list) {
  if (!Array.isArray(list)) return list;                 // from before
  const [first, last, ...rest] = list;
  const { nm, ...odd } = rest[FRONT.length] || {};
  const p = { name: { first, last, ...nm } };
  FRONT.forEach((k, i) => { if (rest[i] !== null) p[k] = rest[i]; });
  Object.assign(p, odd);
  if (p.drafted) p.drafted = named(SLIP, p.drafted);
  if (p.combine) p.combine = named(DRILLS, p.combine);
  if (Number.isInteger(p.college)) p.college = COLLEGES[p.college];
  p.unit = UNITS[p.unit] ?? p.unit;
  return p;
}

/**
 * SEASONS AS TEXT. One man's year is ten to eighteen characters: the year, the club and the games, a
 * character each, then his position's own numbers in FIELDS order, one to three characters apiece. Written
 * out as numbers it was the biggest thing in the save by a distance.
 */
const DIGITS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== '\\').join('');
const BASE = DIGITS.length;
const WIDE = { py: 3, int: 1, sk: 1, ic: 1, ff: 1, dt: 1 };          // everything else is two
const LOW = 200;                                                      // a quarterback can finish a year going backwards
const put = (n, w) => {
  let v = Math.max(0, Math.min(BASE ** w - 1, Math.round(n) || 0));
  let out = '';
  for (let i = 0; i < w; i++) { out = DIGITS[v % BASE] + out; v = Math.floor(v / BASE); }
  return out;
};
const get = (s) => [...s].reduce((n, c) => n * BASE + DIGITS.indexOf(c), 0);
export const packLog = (log, role) => log.map((r) => put(r.y % BASE, 1) + put(r.t, 1) + put(r.g, 1)
  + (FIELDS[role] || []).map((f) => put((r[f] || 0) + (f === 'ry' ? LOW : 0), WIDE[f] || 2)).join('')).join('');
export function openLog(text, role, pro) {
  if (typeof text !== 'string') return text;
  const out = [];
  for (let i = 0; i < text.length;) {
    const take = (w) => get(text.slice(i, i += w));
    // The year is kept without its century, so it is the first one that fits after he turned pro.
    const y = take(1);
    const r = { y: pro + ((((y - pro) % BASE) + BASE) % BASE), t: take(1), g: take(1) };
    for (const f of FIELDS[role] || []) r[f] = take(WIDE[f] || 2) - (f === 'ry' ? LOW : 0);
    out.push(r);
  }
  return out;
}
const PAST = ['id', 'n', 'r', 'num', 'pro', 'to', 'age', 't', 'log', 'last', 'peak', 'hall'];
const packPast = (m) => PAST.map((k) => (k === 'log' ? packLog(m.log, m.r) : m[k] ?? null));
function openPast(list) {
  const m = named(PAST, list);
  if (!m.hall) delete m.hall;
  m.log = openLog(m.log, m.r, m.pro);
  return m;
}

/** The bulk of what is left: who has beaten whom, next year's picks, and drafts gone by. */
const packMet = (met) => Object.fromEntries(Object.entries(met).map(([k, m]) => {
  const [a, b] = k.split('-');
  return [k, [m.games, m.wins[a] || 0, m.wins[b] || 0, m.lastYear, m.lastWinner, ...(m.lastScore || [])]];
}));
const openMet = (met) => Object.fromEntries(Object.entries(met).map(([k, m]) => {
  if (!Array.isArray(m)) return [k, m];
  const [a, b] = k.split('-');
  const [games, x, y, lastYear, lastWinner, ...lastScore] = m;
  return [k, { games, wins: { ...(x ? { [a]: x } : {}), ...(y ? { [b]: y } : {}) }, lastYear, lastWinner, lastScore }];
}));
const PICK = ['id', 'year', 'round', 'from', 'owner'];
const TAKEN = ['team', 'round', 'pick', 'id', 'name', 'role', 'board', 'thought', 'overall'];
const packBoard = (b) => (b?.prospects ? { ...b, prospects: b.prospects.map(pack) } : b);

function unpack(league) {
  league.rosters.forEach((r) => { r.players = r.players.map(open); });
  league.freeAgents = (league.freeAgents || []).map(open);
  for (const b of [league.draftClass, league.draft]) if (b?.prospects) b.prospects = b.prospects.map(open);
  for (const k of ['past', 'gone']) if (league[k]) league[k] = league[k].map(openPast);
  if (league.h2h) league.h2h = openMet(league.h2h);
  if (league.picks) league.picks = league.picks.map((k) => named(PICK, k));
  for (const d of league.draftLog || []) d.picks = d.picks.map((t) => named(TAKEN, t));
  const men = [...league.rosters.flatMap((r) => r.players), ...(league.freeAgents || []),
    ...(league.draftClass?.prospects || []), ...(league.draft?.prospects || [])];
  for (const p of men) {
    if (p.log) p.log = openLog(p.log, p.role, p.pro);
    if (typeof p.ratings === 'string') p.ratings = p.ratings.match(/\d\d/g).map(Number);
    p.name = { num: p.num, role: p.role, nickname: null, silly: false, ...p.name };
    p.star ??= false;
    p.traits ??= [];
    if (Array.isArray(p.ratings)) p.ratings = Object.fromEntries(RATING_KEYS.map((k, i) => [k, p.ratings[i]]));
  }
  return expand(league);
}

// ---------------------------------------------------------------------------------------------
// Raw access, for the test suite only
// ---------------------------------------------------------------------------------------------

/**
 * THE TESTS NEVER TOUCH A REAL SAVE. They used to clear the player's careers and put them back
 * afterwards, which is one thrown error or one closed tab away from losing them. Now the suite
 * runs on a store that lives in memory: `pretendStorage()` swaps it in, `realStorage()` out.
 */
export function pretendStorage() {
  const m = new Map();
  pretend = {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}
export const realStorage = () => { pretend = null; };

export const rawSlot = (slot) => { const s = storage(); return s ? s.getItem(keyFor(slot)) : null; };
export const rawMeta = (slot) => { const s = storage(); return s ? s.getItem(metaFor(slot)) : null; };
