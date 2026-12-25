import { boldText, roundRect } from '../core/draw.js';
import { heightLabel } from '../data/bodies.js';
import { RATING_KEYS, KEY_RATINGS, TRAITS } from '../data/ratings.js';
import { TEAMS } from '../data/teams.js';
import { nth, seasonNumber } from '../season/book.js';
import { careerLines } from './records.js';
import { look, lookOverall, growth, intelOn, isProspect, report } from '../season/draft.js';

/**
 * THE PLAYER CARD: every rating a man has, not just the one number.
 *
 * The gold ones are what his position is graded on. A prospect's are drawn as a RANGE, because that
 * is all anybody knows about him: the pale bar is where it might be, and it closes up as you scout.
 */
export const RATING_LABEL = {
  speed: 'SPEED', acceleration: 'BURST', agility: 'AGILITY', strength: 'STRENGTH', tackle: 'TACKLING',
  hands: 'HANDS', route: 'ROUTES', throwPower: 'ARM POWER', throwAccuracy: 'ACCURACY',
  awareness: 'AWARENESS', stamina: 'STAMINA', toughness: 'TOUGHNESS', showboat: 'SHOWBOAT', returns: 'RETURNS',
};
export const GROWTH_LABEL = { slow: 'SLOW', steady: 'STEADY', fast: 'FAST', star: 'SUPERSTAR' };

export const rateColour = (v) => (v >= 85 ? '#8fd6a0' : v >= 72 ? '#cfe07a' : v >= 60 ? '#e6edf6' : '#ff8a6b');
const LO = 40;
const HI = 99;

function small(ctx, text, x, y, colour = 'rgba(190,206,228,0.85)', align = 'left', size = 12) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

/** Text that shrinks rather than running off the card. */
function fit(ctx, text, x, y, w, size, colour) {
  let s = size;
  ctx.font = `900 ${s}px "Arial Black", system-ui, sans-serif`;
  while (s > 11 && ctx.measureText(text).width > w) { s--; ctx.font = `900 ${s}px "Arial Black", system-ui, sans-serif`; }
  boldText(ctx, text, x, y, s, colour);
}

/** `opts`: `team` is whose scouts are looking, `year` the season it is, `timed` whether there has been a combine. */
export function drawPlayerCard(ctx, p, x, y, w, h, opts = {}) {
  ctx.fillStyle = 'rgba(14,20,32,0.95)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,215,0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  if (!p?.ratings) {
    small(ctx, 'Pick somebody to see everything about them', x + w / 2, y + h / 2, 'rgba(170,188,212,0.6)', 'center', 14);
    return;
  }
  const raw = isProspect(p);
  const ovr = lookOverall(p, opts.team);
  const L = x + 16;
  const R = x + w - 16;

  // --- who he is
  boldText(ctx, String(ovr), R, y + 42, 38, rateColour(ovr), 'right');
  small(ctx, raw ? 'SCOUTED' : 'OVERALL', R, y + 58, 'rgba(160,180,205,0.75)', 'right', 11);
  fit(ctx, `${p.name.first} ${p.name.last}`.toUpperCase(), L, y + 30, w - 110, 20, p.star && !raw ? '#ffd23f' : '#ffffff');
  small(ctx, `${p.role}${raw ? '' : `  #${p.num}`}   ·   AGE ${p.age}${!raw && p.pro ? `, ${nth(seasonNumber(p, opts.year))} SEASON` : ''}   ·   ${heightLabel(p.height)}   ·   ${p.weight} LB`, L, y + 49);
  const from = p.drafted
    ? `${p.college}  ·  ${p.drafted.year} ROUND ${p.drafted.round}, #${p.drafted.pick} (${TEAMS[p.drafted.team].abbr})${p.drafted.year === opts.year ? '  ·  ROOKIE' : ''}`
    : raw ? `${p.college}  ·  ${p.board <= TEAMS.length ? 'FIRST ROUND TALK' : p.board <= TEAMS.length * 2 ? 'SECOND ROUND TALK' : p.board <= TEAMS.length * 3 ? 'LATE ROUND TALK' : 'MIGHT NOT GET PICKED'}`
      : p.college || '';
  small(ctx, from, L, y + 66, 'rgba(160,180,205,0.75)');

  // --- every rating, his position's own first
  const mine = KEY_RATINGS[p.role] || [];
  const keys = [...mine, ...RATING_KEYS.filter((k) => !mine.includes(k))];
  const top = y + 80;
  const rowH = raw ? 21.5 : 19.4;
  const bx = L + 96;
  const bw = R - bx - (raw ? 62 : 34);
  const at = (v) => ((v - LO) / (HI - LO)) * bw;
  keys.forEach((k, i) => {
    const ry = top + i * rowH;
    const key = i < mine.length;
    const v = look(p, k, opts.team);
    small(ctx, RATING_LABEL[k], L, ry + 14, key ? '#ffd23f' : 'rgba(190,206,228,0.8)', 'left', 12);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, bx, ry + 5, bw, 11, 5);
    ctx.fill();
    ctx.fillStyle = rateColour(v.mid);
    if (v.hi > v.lo) {
      ctx.globalAlpha = 0.42;
      roundRect(ctx, bx + at(v.lo), ry + 5, Math.max(6, at(v.hi) - at(v.lo)), 11, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
      small(ctx, `${v.lo}–${v.hi}`, R, ry + 15, rateColour(v.mid), 'right', 13);
    } else {
      roundRect(ctx, bx, ry + 5, Math.max(6, at(v.mid)), 11, 5);
      ctx.fill();
      boldText(ctx, String(v.mid), R, ry + 15, 14, rateColour(v.mid), 'right');
    }
  });

  // --- the rest of what is known
  let ty = top + keys.length * rowH + 16;
  const line = (label, text, colour) => {
    small(ctx, label, L, ty, 'rgba(150,170,200,0.75)', 'left', 11);
    small(ctx, text, L + 96, ty, colour || 'rgba(214,226,242,0.92)', 'left', 12);
    ty += 17;
  };
  if (!raw && opts.league) for (const [label, text] of careerLines(p, opts.league)) line(label, text, '#ffffff');
  if (p.combine && (opts.timed || !raw)) {
    const c = p.combine;
    line('COMBINE', `40 YD ${c.forty.toFixed(2)}   SHUTTLE ${c.shuttle.toFixed(2)}`);
    line('', `JUMP ${c.vertical}"   BENCH ${c.bench}   WITS ${c.wits}/50`);
  } else if (raw) line('COMBINE', 'After the season', 'rgba(170,188,212,0.6)');
  if (raw) {
    const r = report(p, opts.team);
    const fine = look(p, r.worst, opts.team).mid >= 75;
    line('SCOUTS SAY', `Like his ${RATING_LABEL[r.best].toLowerCase()}, ${fine ? 'cannot find a weakness' : `worried about his ${RATING_LABEL[r.worst].toLowerCase()}`}`);
  }
  const g = growth(p, opts.team);
  if (raw || p.age <= 27) {
    line('GROWTH', g ? GROWTH_LABEL[g] : `Scout him fully to know (${intelOn(p, opts.team)} of 3)`,
      g === 'star' ? '#ffd23f' : g === 'fast' ? '#8fd6a0' : g === 'slow' ? '#ff8a6b' : undefined);
  }
  if (p.drafted) {
    const { thought, was } = p.drafted;
    line('DRAFT DAY', `Looked like a ${thought}, was ${was === thought ? 'exactly that' : `really a ${was}`}`);
  }
  if (!raw && p.salary != null) line('CONTRACT', p.years > 0 ? `${p.years} year${p.years === 1 ? '' : 's'} at ${p.salary}` : 'None');
  for (const t of p.traits || []) line(t.toUpperCase(), TRAITS[t]?.blurb || '', '#cfe0f5');
}

/** The same numbers in a strip, for the trade screen, where there are two of everything. */
export function drawRatingStrip(ctx, p, x, y, w) {
  ctx.fillStyle = 'rgba(14,20,32,0.92)';
  roundRect(ctx, x, y, w, 94, 8);
  ctx.fill();
  if (!p?.ratings) return;
  const mine = KEY_RATINGS[p.role] || [];
  const keys = [...mine, ...RATING_KEYS.filter((k) => !mine.includes(k))];
  boldText(ctx, `${p.role}  ${p.name.first} ${p.name.last}`, x + 12, y + 21, 14, '#fff');
  small(ctx, `${heightLabel(p.height)}  ${p.weight} LB  ·  ${p.years > 0 ? `${p.years} YR` : 'EXPIRING'} AT ${p.salary}`, x + w - 12, y + 20, undefined, 'right');
  const cw = (w - 16) / 7;
  keys.forEach((k, i) => {
    const cx = x + 8 + (i % 7) * cw + cw / 2;
    const cy = y + 42 + Math.floor(i / 7) * 32;
    boldText(ctx, String(p.ratings[k]), cx, cy, 14, rateColour(p.ratings[k]), 'center');
    small(ctx, RATING_LABEL[k], cx, cy + 12, i < mine.length ? '#ffd23f' : 'rgba(150,170,200,0.7)', 'center', 9);
  });
}
