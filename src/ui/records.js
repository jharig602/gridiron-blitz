import { boldText, roundRect } from '../core/draw.js';
import { TEAMS, fullName, divisionName } from '../data/teams.js';
import { OLD_CLUBS, LEGENDS, CHAMPIONS, clubOf, oldTitles } from '../data/legends.js';
import { CATS, SCOPES, amount, careerOf, catOf, clubsOf, comma, foundedIn, greatness, hallOfFame, lineOf, lists, nth, placesOf, seasonNumber, seasonsOf } from '../season/book.js';
import { drawFrame, drawList } from './listbox.js';
import { teamBadge } from './badge.js';

/**
 * THE RECORD BOOK, the Hall of Fame, the clubs, and who has just retired. Every one of them is a list on
 * the left and a man (or a club) on the right. The numbers are season/book.js's; this only prints them.
 */

const GOLD = '#ffd23f';
const PALE = 'rgba(160,180,205,0.8)';
const list = { x: 40, y: 130, w: 790, visible: 14, rowH: 32 };
const CARD = [850, 108, 392, 526];

function small(ctx, text, x, y, colour = 'rgba(200,214,234,0.9)', align = 'left', size = 12, weight = 600) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}
function fit(ctx, text, x, y, w, size, colour) {
  let s = size;
  do { ctx.font = `900 ${s}px "Arial Black", system-ui, sans-serif`; } while (ctx.measureText(text).width > w && --s > 11);
  boldText(ctx, text, x, y, s, colour);
}
function wrap(ctx, text, x, y, w, colour, step = 17) {
  ctx.font = '600 13px system-ui, sans-serif';
  let line = '';
  for (const word of `${text} `.split(' ')) {
    if (ctx.measureText(`${line} ${word}`).width > w && line) { small(ctx, line, x, y, colour, 'left', 13); y += step; line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line.trim()) small(ctx, line, x, y, colour, 'left', 13);
  return y + step;
}
function panel(ctx, [x, y, w, h]) {
  ctx.fillStyle = 'rgba(14,20,32,0.95)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,215,0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
}

/** What a season looks like in the table, by position: [heading, right edge, value]. */
const TD = (s) => (s.rt || 0) + (s.ct || 0);
const TABLE = {
  QB: [['G', 128, (s) => s.g], ['CMP', 178, (s) => s.cmp ?? '-'], ['YDS', 240, (s) => comma(s.py || 0)], ['TD', 288, (s) => s.pt || 0], ['INT', 330, (s) => s.int || 0], ['RUN', 376, (s) => comma(s.ry || 0)]],
  RB: [['G', 128, (s) => s.g], ['RUSH', 190, (s) => comma(s.ry || 0)], ['REC', 238, (s) => s.rec || 0], ['YDS', 304, (s) => comma(s.cy || 0)], ['TD', 376, TD]],
  WR: [['G', 128, (s) => s.g], ['REC', 190, (s) => s.rec || 0], ['YDS', 270, (s) => comma(s.cy || 0)], ['TD', 376, TD]],
  DEF: [['G', 128, (s) => s.g], ['TKL', 184, (s) => s.tk || 0], ['SACK', 238, (s) => s.sk || 0], ['INT', 286, (s) => s.ic || 0], ['FF', 330, (s) => s.ff || 0], ['TD', 376, (s) => s.dt || 0]],
  LINE: [['GAMES', 176, (s) => s.g]],
};
const tableFor = (role) => TABLE[role] || (role === 'C' || role === 'G' ? TABLE.LINE : TABLE.DEF);

/**
 * A man's whole career on one card: every season, what they come to, and where that puts him. Takes a player
 * on a roster, a man who has retired, or one of the old-timers in data/legends.js.
 */
export function drawCareerCard(ctx, m, league, card = CARD, club = 'FREE AGENT') {
  const [x, y, w] = card;
  panel(ctx, card);
  if (!m) { small(ctx, 'His name is all that is left of him', x + w / 2, y + 240, PALE, 'center', 14); return; }
  const old = !!m.all;                                    // an old-timer
  const done = !old && !m.name;                           // retired since
  const role = m.role || m.r;
  const L = x + 16;
  const total = old ? m.all : careerOf(m);
  const years = old ? `${m.from}–${m.to}` : done ? `${m.pro}–${m.to}` : `SINCE ${m.pro}`;
  fit(ctx, (m.name ? `${m.name.first} ${m.name.last}` : m.n).toUpperCase(), L, y + 32, w - 32, 20, old || m.hall ? GOLD : '#ffffff');
  small(ctx, `${role}${m.num != null ? `  #${m.num}` : ''}   ·   ${clubsOf(m).join(', ') || club}   ·   ${years}`, L, y + 52);
  const note = old ? 'HALL OF FAME' : m.hall ? `HALL OF FAME, ${m.hall}` : done ? `RETIRED AT ${m.age}` : `AGE ${m.age}   ·   ${nth(seasonNumber(m, league.year))} SEASON${m.last ? '   ·   HIS LAST' : ''}`;
  small(ctx, note, L, y + 70, old || m.hall || m.last ? GOLD : PALE, 'left', 12, 800);

  const cols = tableFor(role);
  let ty = y + 98;
  small(ctx, old ? 'BEST' : 'YEAR', L, ty, 'rgba(150,170,200,0.7)', 'left', 11);
  for (const [head, at] of cols) small(ctx, head, x + at, ty, 'rgba(150,170,200,0.7)', 'right', 11);
  const line = (label, s, colour, weight) => {
    small(ctx, label, L, ty, colour, 'left', 13, weight);
    for (const [, at, get] of cols) small(ctx, String(get(s)), x + at, ty, colour, 'right', 13, weight);
  };
  const rows = old ? m.best.map((s) => ({ ...s, g: '-' })) : seasonsOf(m).slice(-17);
  if (!rows.length) small(ctx, 'Has not played a game yet.', L, ty += 17, PALE, 'left', 13);
  const top = old || !rows.length ? null : rows.reduce((a, b) => (worthOf(role, b) > worthOf(role, a) ? b : a));
  for (const s of rows) {
    ty += 17;
    line(`${s.y}  ${typeof s.t === 'number' ? TEAMS[s.t].abbr : s.at}`, s, s === top ? '#8fd6a0' : 'rgba(214,226,242,0.92)', 600);
  }
  ty += 8;
  ctx.fillStyle = 'rgba(140,170,215,0.3)';
  ctx.fillRect(L, ty, w - 32, 1);
  ty += 18;
  line('CAREER', total, GOLD, 800);
  ty += 24;
  if (old) {
    if (m.game) {
      const did = CATS.filter((c) => m.game[c.id]).map((c) => `${m.game[c.id]} ${c.say}`).slice(0, 2).join(' and ');
      ty = wrap(ctx, `Best day: ${did}, ${m.game.y}.`, L, ty, w - 32, PALE) + 4;
    }
    ty = wrap(ctx, m.say, L, ty, w - 32, 'rgba(230,237,246,0.95)', 19);
  }
  const places = old ? CATS.flatMap((c) => { const i = lists(league)[c.id].career.findIndex((e) => e.man === m); return i < 0 ? [] : [{ cat: c, rank: i + 1 }]; }).sort((a, b) => a.rank - b.rank) : placesOf(league, m);
  places.slice(0, 4).forEach((p) => {
    small(ctx, p.rank === 1 ? `THE ALL-TIME LEADER IN ${p.cat.label}` : `${nth(p.rank)} ALL TIME IN ${p.cat.label}`, L, ty + 4, p.rank === 1 ? GOLD : '#8fd6a0', 'left', 12, 800);
    ty += 18;
  });
}
const worthOf = (role, s) => (role === 'QB' ? (s.pt || 0) : role === 'RB' || role === 'WR' ? (s.ry || 0) + (s.cy || 0) + TD(s) * 40 : role === 'C' || role === 'G' ? s.g : (s.tk || 0) + (s.sk || 0) * 5 + (s.ic || 0) * 6);

/** Two lines for the bottom of the ordinary card. */
export function careerLines(p, league) {
  const now = seasonsOf(p).find((s) => s.y === league.year);
  const all = careerOf(p);
  return [now?.g ? ['THIS YEAR', lineOf(p.role, now)] : null, all.g && seasonNumber(p, league.year) > 1 ? ['CAREER', lineOf(p.role, all)] : null].filter(Boolean);
}

// ---------------------------------------------------------------------------------------------
// The lists
// ---------------------------------------------------------------------------------------------

export const recordRows = (ui, league) => lists(league)[ui.cat][ui.scope];
export const nextCat = (ui, by = 1) => CATS[(CATS.findIndex((c) => c.id === ui.cat) + by + CATS.length) % CATS.length].id;
export const nextScope = (ui) => SCOPES[(SCOPES.findIndex((s) => s.id === ui.scope) + 1) % SCOPES.length].id;
export const scopeLabel = (ui) => SCOPES.find((s) => s.id === ui.scope).label;

export function drawRecords(ctx, ui, league, zones, mine) {
  const cat = catOf(ui.cat);
  drawFrame(ctx, cat.label, `${scopeLabel(ui)}   ·   ${ui.scope === 'year' ? `${league.year}, REGULAR SEASON` : 'GREEN IS STILL PLAYING   ·   REGULAR SEASON GAMES ONLY'}`);
  const rows = recordRows(ui, league);
  const colour = (e) => (mine(e) ? GOLD : e.active && ui.scope !== 'year' ? '#8fd6a0' : undefined);
  const cols = [
    { label: '#', w: 44, get: (e) => rows.indexOf(e) + 1, colour },
    { label: 'Name', w: 262, get: (e) => e.n, colour },
    { label: 'Pos', w: 60, get: (e) => e.r },
    { label: ui.scope === 'career' ? 'Clubs' : 'Club', w: 176, get: (e) => e.clubs },
    { label: 'When', w: 130, get: (e) => e.when },
    { label: { td: 'TD', pt: 'TD', py: 'Yards', ry: 'Yards', rt: 'TD', rec: 'Catches', cy: 'Yards', ct: 'TD', ic: 'INT', sk: 'Sacks', tk: 'Tackles' }[cat.id], w: 96, get: (e) => comma(e.v), colour: (e) => colour(e) || '#ffffff', align: 'right' },
  ];
  zones.push(...drawList(ctx, ui.list, rows, cols, { ...list, empty: league.week ? 'NOBODY HAS ONE YET' : 'THE SEASON HAS NOT STARTED' }));
  drawCareerCard(ctx, rows[ui.list.index]?.man, league);
}

export function drawHall(ctx, ui, league, zones) {
  const rows = hallOfFame(league);
  drawFrame(ctx, 'HALL OF FAME', `${rows.length} MEN   ·   PUT UP THE NUMBERS AND YOU GO IN THE DAY YOU RETIRE`);
  const cols = [
    { label: 'Pos', w: 54, get: (m) => m.r },
    { label: 'Name', w: 230, get: (m) => m.n, colour: (m) => (m.all ? undefined : GOLD) },
    { label: 'Clubs', w: 130, get: (m) => clubsOf(m).join(', ') },
    { label: 'Years', w: 106, get: (m) => (m.all ? `${m.from}–${m.to}` : `${m.pro}–${m.to}`) },
    { label: 'Career', w: 258, get: (m) => lineOf(m.r, m.all || careerOf(m)) },
  ];
  zones.push(...drawList(ctx, ui.list, rows, cols, list));
  drawCareerCard(ctx, rows[ui.list.index], league);
}

/** This spring's leavers, the biggest careers first. */
export const retiredRows = (league) => (league.gone || []).slice().sort((a, b) => greatness(b) - greatness(a) || b.age - a.age);
export function drawRetired(ctx, ui, league, zones, mine) {
  const rows = retiredRows(league);
  const inHall = rows.filter((m) => m.hall).length;
  drawFrame(ctx, 'RETIREMENTS', rows.length ? `${rows.length} MEN HAVE HUNG IT UP   ·   ${inHall ? `${inHall} GOING TO THE HALL OF FAME` : 'NOBODY FOR THE HALL OF FAME'}` : 'NOBODY HAS GONE YET THIS YEAR');
  const cols = [
    { label: 'Pos', w: 50, get: (m) => m.r },
    { label: 'Name', w: 214, get: (m) => m.n, colour: (m) => (m.hall ? GOLD : mine(m.t) ? '#9fd2ff' : undefined) },
    { label: 'Age', w: 48, get: (m) => m.age, align: 'right' },
    { label: 'Seasons', w: 74, get: (m) => Math.max(1, m.to - m.pro + 1), align: 'right' },
    { label: 'Club', w: 66, get: (m) => (m.t != null ? TEAMS[m.t].abbr : ''), colour: (m) => (mine(m.t) ? '#9fd2ff' : undefined) },
    { label: 'Career', w: 256, get: (m) => lineOf(m.r, careerOf(m)) },
    { label: '', w: 66, get: (m) => (m.hall ? '★ HALL' : ''), colour: () => GOLD },
  ];
  zones.push(...drawList(ctx, ui.list, rows, cols, { ...list, empty: 'NOBODY YET' }));
  drawCareerCard(ctx, rows[ui.list.index], league);
}

// ---------------------------------------------------------------------------------------------
// The clubs
// ---------------------------------------------------------------------------------------------

/** Every year a club has won it: before the career, and in it. */
export const titlesOf = (league, abbr) => [...oldTitles(abbr), ...(league.history || []).filter((h) => TEAMS[h.champion].abbr === abbr).map((h) => h.year)];
export const clubRows = (league) => [
  ...TEAMS.map((t, i) => ({ t, i, est: foundedIn(league, i), titles: titlesOf(league, t.abbr) })),
  ...OLD_CLUBS.map((t) => ({ t, i: null, est: t.est, titles: titlesOf(league, t.abbr) })),
].sort((a, b) => a.est - b.est || (a.t.city < b.t.city ? -1 : 1));

export function drawClubs(ctx, ui, league, zones, mine) {
  const rows = clubRows(league);
  drawFrame(ctx, 'THE CLUBS', `THE LEAGUE BEGAN IN 1922   ·   ${OLD_CLUBS.length} OF THEM DID NOT MAKE IT`);
  const cols = [
    { label: 'Club', w: 290, get: (r) => `${r.t.city} ${r.t.name}`, colour: (r) => (mine(r.i) ? GOLD : r.i == null ? 'rgba(170,186,210,0.6)' : undefined) },
    { label: 'Est.', w: 80, get: (r) => r.est },
    { label: '', w: 130, get: (r) => (r.t.gone ? `FOLDED ${r.t.gone}` : ''), colour: () => '#ff8a6b' },
    { label: 'Titles', w: 90, get: (r) => r.titles.length || '–', align: 'right' },
    { label: 'Last one', w: 110, get: (r) => r.titles[r.titles.length - 1] || 'NEVER', align: 'right', colour: (r) => (r.titles.length ? undefined : 'rgba(170,186,210,0.55)') },
  ];
  zones.push(...drawList(ctx, ui.list, rows, cols, list));
  const r = rows[ui.list.index];
  if (!r) return;
  const [x, y, w] = CARD;
  panel(ctx, CARD);
  const L = x + 16;
  if (r.i != null) teamBadge(ctx, r.i, x + w - 48, y + 46, 28);
  else { ctx.fillStyle = r.t.color; ctx.beginPath(); ctx.arc(x + w - 48, y + 46, 28, 0, 7); ctx.fill(); boldText(ctx, r.t.abbr, x + w - 48, y + 52, 15, r.t.accent, 'center'); }
  small(ctx, r.t.city.toUpperCase(), L, y + 32, PALE, 'left', 14, 800);
  fit(ctx, r.t.name.toUpperCase(), L, y + 60, w - 120, 24, '#ffffff');
  small(ctx, r.t.gone ? `${r.est}–${r.t.gone}` : `EST. ${r.est}   ·   ${divisionName(r.t).toUpperCase()}`, L, y + 82, GOLD, 'left', 13, 800);
  let ty = y + 116;
  small(ctx, 'CHAMPIONS', L, ty, PALE, 'left', 11, 800);
  ty = wrap(ctx, r.titles.length ? r.titles.join(', ') : 'Not yet.', L, ty + 19, w - 32, '#e6edf6') + 12;
  if (r.t.say) ty = wrap(ctx, r.t.say, L, ty, w - 32, '#e6edf6', 19) + 10;
  const greats = [...(league.past || []).filter((m) => m.hall && clubsOf(m).includes(r.t.abbr)), ...LEGENDS.filter((l) => l.at.includes(r.t.abbr))];
  small(ctx, 'HALL OF FAMERS', L, ty, PALE, 'left', 11, 800);
  ty += 20;
  if (!greats.length) small(ctx, 'Nobody yet.', L, ty, '#e6edf6', 'left', 13);
  greats.slice(0, Math.floor((y + 510 - ty) / 34) + 1).forEach((m) => {
    small(ctx, `${m.r}  ${m.n}`, L, ty, '#ffffff', 'left', 14, 800);
    small(ctx, `${m.all ? `${m.from}–${m.to}` : `${m.pro}–${m.to}`}   ${lineOf(m.r, m.all || careerOf(m))}`, L, ty + 15, PALE, 'left', 11);
    ty += 34;
  });
}

/** Everybody who ever won it, the newest first. */
export const championRows = (league) => [
  ...league.history.map((h) => ({ year: h.year, champion: fullName(TEAMS[h.champion]), runnerUp: fullName(TEAMS[h.runnerUp]), score: h.score, h })).reverse(),
  ...CHAMPIONS.slice().reverse().map((c) => ({ year: c.year, champion: nameOf(c.champion), runnerUp: nameOf(c.runnerUp), score: c.score, gone: !!clubOf(c.champion).gone })),
];
const nameOf = (abbr) => { const c = clubOf(abbr); return `${c.city} ${c.name}`; };
export const amountOf = amount;
