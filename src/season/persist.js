import { RATING_KEYS } from '../data/ratings.js';
import { SEASON } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { expand, rebuildAll } from './league.js';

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
    draftClass: packBoard(league.draftClass),
    draft: packBoard(league.draft),
  };
}

/**
 * A browser gives a site about five million characters. Eight careers with every rating's name written
 * out seventeen hundred times is more than that, and a save that does not fit is a save that did not
 * happen. So the fourteen ratings go to disk as twenty-eight digits, in RATING_KEYS order, and
 * whatever is true of nearly everybody (no nickname, no traits, not a star) is left out and put back
 * by `unpack`. Older saves, with a list or the names written out, still load.
 */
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
  return out;
}
const packBoard = (b) => (b?.prospects ? { ...b, prospects: b.prospects.map(pack) } : b);

function unpack(league) {
  const men = [...league.rosters.flatMap((r) => r.players), ...(league.freeAgents || []),
    ...(league.draftClass?.prospects || []), ...(league.draft?.prospects || [])];
  for (const p of men) {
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
