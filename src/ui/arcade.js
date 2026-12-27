import { clamp } from '../core/mathx.js';
import { modeArt } from './art.js';
import { VIEW_W, VIEW_H, GAUNTLET, DAILY } from '../tuning.js';
import { boldText, roundRect, setFont } from '../core/draw.js';
import { registerTapZones, consumeTap } from '../core/touch.js';
import { legend } from '../core/input.js';
import { TEAMS } from '../data/teams.js';
import { LEGENDS_TEAM, isGhost } from '../data/ghosts.js';
import { rosterFor } from '../data/roster.js';
import { perkOf, maxOf } from '../game/perks.js';
import { DIFFICULTIES } from '../game/settings.js';
import { teamName } from '../arcade/index.js';
import * as gauntlet from '../arcade/gauntlet.js';
import * as daily from '../arcade/daily.js';
import { TROPHIES, profile, trophyCount } from '../arcade/trophies.js';
import { teamBadge, onDark } from './badge.js';

/**
 * THE ARCADE'S PAGES: the gauntlet's ladder, the pick of three, the daily drive's card and the trophy case. Every page
 * is a picture and a row of buttons. `updateArcade` hands back the id of a button that main.js has to act on.
 */
const GOLD = '#ffd23f';
const DIM = '#9fb2cc';
const PANEL = 'rgba(8,12,20,0.9)';

/** `view` is 'gauntlet', 'daily' or 'trophies'. */
export const createArcadeUI = (view) => ({ view, index: 0, heat: gauntlet.heatsOpen() - 1, sure: false, note: '', noteT: 0, t: 0, fresh: [] });

/** What there is to press, left to right. */
function buttons(ui) {
  if (ui.view === 'trophies') return [];
  if (ui.view === 'daily') {
    const t = daily.today();
    return [{ id: 'play', label: t.stars == null ? (t.tries ? 'TRY AGAIN' : 'PLAY') : 'PLAY IT FOR FUN' }, ...(t.stars == null ? [] : [{ id: 'copy', label: 'COPY RESULT' }])];
  }
  const run = gauntlet.current();
  if (!run) return [{ id: 'pick', label: 'PICK A TEAM' }, ...(gauntlet.heatsOpen() > 1 ? [{ id: 'heat', label: `HEAT ${ui.heat}` }] : [])];
  if (run.choice) return run.choice.map((id) => ({ id: `take-${id}` }));
  if (run.over) return [{ id: 'new', label: 'NEW RUN' }];
  return [
    { id: 'play', label: `PLAY GAME ${run.rung + 1}` },
    { id: 'friend', label: run.friend ? '2 PLAYERS, SAME TEAM' : '1 PLAYER' },
    { id: 'end', label: ui.sure ? 'SURE? PRESS AGAIN' : 'END THIS RUN' },
  ];
}

export function updateArcade(ui, keys, dt) {
  ui.t += dt;
  ui.noteT = Math.max(0, ui.noteT - dt);
  const list = buttons(ui);
  ui.index = Math.min(ui.index, Math.max(0, list.length - 1));
  let chose = null;
  const tap = consumeTap();
  if (typeof tap?.id === 'string' && tap.id.startsWith('arc')) { ui.index = Number(tap.id.slice(3)); chose = list[ui.index]; }
  const by = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (by && list.length) { ui.index = (ui.index + by + list.length) % list.length; ui.sure = false; }
  if (keys.confirm) chose ||= list[ui.index];
  if (!chose) return null;

  const run = gauntlet.current();
  if (chose.id.startsWith('take-')) { gauntlet.take(run, chose.id.slice(5)); ui.index = 0; ui.t = 0; return { id: 'took' }; }
  if (chose.id === 'heat') { ui.heat = (ui.heat + 1) % gauntlet.heatsOpen(); return { id: 'blip' }; }
  if (chose.id === 'friend') { gauntlet.setFriend(run, !run.friend); return { id: 'blip' }; }
  if (chose.id === 'end' && !ui.sure) { ui.sure = true; return { id: 'blip' }; }
  if (chose.id === 'end' || chose.id === 'new') { gauntlet.abandon(); ui.sure = false; ui.index = 0; return { id: 'blip' }; }
  return { id: chose.id };
}

// ---------------------------------------------------------------------------------------------------------------

const text = (ctx, str, x, y, px, color = DIM, align = 'left') => {
  ctx.font = `600 ${px}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
};
function panel(ctx, x, y, w, h, on = false) {
  ctx.fillStyle = on ? 'rgba(48,70,104,0.96)' : PANEL;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = on ? GOLD : 'rgba(140,170,215,0.28)';
  ctx.lineWidth = on ? 4 : 2;
  ctx.stroke();
}
function fit(ctx, str, w, px) { setFont(ctx, px); return Math.min(px, Math.floor((px * w) / Math.max(1, ctx.measureText(str).width))); }

function star(ctx, x, y, r, color, hollow = false) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const k = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k); }
  ctx.closePath();
  if (hollow) { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); }
}
/** A life is a football. */
function life(ctx, x, y, r, have) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = have ? '#9c5527' : 'rgba(120,140,170,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  if (have) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r * 0.4, 0); ctx.lineTo(r * 0.4, 0); for (const k of [-0.25, 0, 0.25]) { ctx.moveTo(r * k, -r * 0.16); ctx.lineTo(r * k, r * 0.16); } ctx.stroke(); }
  ctx.restore();
}

function row(ctx, ui, y, w = 330, h = 56) {
  const list = buttons(ui);
  const gap = 18;
  const x0 = (VIEW_W - list.length * w - (list.length - 1) * gap) / 2;
  return list.map((b, i) => {
    const r = { id: `arc${i}`, x: x0 + i * (w + gap), y, w, h };
    panel(ctx, r.x, r.y, w, h, i === ui.index);
    boldText(ctx, b.label, r.x + w / 2, y + h / 2 + 8, fit(ctx, b.label, w - 30, 22), i === ui.index ? GOLD : '#dfe6f0', 'center');
    return r;
  });
}

const edgeWords = (edge) => Object.entries(edge).map(([id, n]) => `${perkOf(id).name}${n > 1 ? ` x${n}` : ''}`).join(',  ');

/** The eight of them, left to right. Nobody is told who is next but one. */
function ladder(ctx, ui, run, y) {
  const w = 138;
  const gap = 10;
  const x0 = (VIEW_W - GAUNTLET.RUNGS * w - (GAUNTLET.RUNGS - 1) * gap) / 2;
  for (let r = 0; r < GAUNTLET.RUNGS; r++) {
    const x = x0 + r * (w + gap);
    const foe = run?.foes[r];
    const beat = !!run && r < run.rung;
    const now = !!run && r === run.rung && !run.over;
    const last = r === GAUNTLET.RUNGS - 1;
    const seen = !!run && (r <= run.rung || run.over);
    panel(ctx, x, y, w, 172, now);
    boldText(ctx, last ? 'LAST' : `GAME ${r + 1}`, x + w / 2, y + 26, 14, now ? GOLD : DIM, 'center');
    const cy = y + 80;
    if (seen && foe) {
      ctx.globalAlpha = beat ? 0.45 : 1;
      teamBadge(ctx, foe.t, x + w / 2, cy, 29);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = 'rgba(120,140,170,0.14)';
      ctx.beginPath(); ctx.arc(x + w / 2, cy, 38, 0, Math.PI * 2); ctx.fill();
      boldText(ctx, last ? '★' : '?', x + w / 2, cy + 14, 38, last ? GOLD : 'rgba(170,188,212,0.55)', 'center');
    }
    const won = beat && run.results.find((x2) => x2.rung === r && x2.us > x2.them);
    const label = won ? `${won.us}-${won.them}` : seen && foe ? TEAMS[foe.t].name.toUpperCase() : last ? 'THE LEGENDS' : '';
    boldText(ctx, label, x + w / 2, y + 144, fit(ctx, label || ' ', w - 14, won ? 20 : 14), won ? '#8fd6a0' : '#dfe6f0', 'center');
    if (won) text(ctx, TEAMS[foe.t].name.toUpperCase(), x + w / 2, y + 162, 11, DIM, 'center');
    else if (seen && foe && isGhost(foe.t) && foe.t !== LEGENDS_TEAM) text(ctx, `FOLDED ${TEAMS[foe.t].folded}`, x + w / 2, y + 162, 11, DIM, 'center');
  }
}

function drawGauntlet(ctx, ui) {
  const run = gauntlet.current();
  const rec = gauntlet.record();
  boldText(ctx, 'THE GAUNTLET', VIEW_W / 2, 66, 46, GOLD, 'center');
  if (run?.choice) return drawChoice(ctx, ui, run);
  const heat = run ? run.heat : ui.heat;
  const line = run?.over === 'won' ? 'YOU BEAT EVERY ONE OF THEM' : run?.over ? 'THE RUN IS OVER'
    : run ? (heat ? `HEAT ${heat}` : '') : 'EIGHT GAMES.  EACH ONE HARDER.  THREE LIVES.';
  boldText(ctx, line, VIEW_W / 2, 100, 20, run?.over === 'won' ? '#8fd6a0' : '#dfe6f0', 'center');
  ladder(ctx, ui, run, 126);

  const y = 322;
  if (!run) {
    panel(ctx, 190, y, 900, 212);
    const how = ['Win, and pick one of three power-ups for the rest of the run.', 'Lose, and it costs a life. Then you play them again.', 'Two of the eight are clubs that no longer exist. Beat one and you can play as them in an exhibition.',
      'The last game is against the best man who ever played at every position.'];
    how.forEach((s, i) => { star(ctx, 226, y + 32 + i * 30, 8, GOLD); text(ctx, s, 248, y + 38 + i * 30, 17, '#dfe6f0'); });
    const best = rec.runs ? `RUNS ${rec.runs}     BEST ${rec.best} OF ${GAUNTLET.RUNGS}     CLEARED ${rec.wins}` : 'YOU HAVE NOT TRIED IT YET';
    boldText(ctx, best, VIEW_W / 2, y + 172, 18, GOLD, 'center');
    text(ctx, gauntlet.heatsOpen() > 1 ? `Every heat gives them another power-up. The hardest open to you is ${gauntlet.heatsOpen() - 1}.` : 'Beat the Legends and it can be played again, hotter.', VIEW_W / 2, y + 197, 14, DIM, 'center');
  } else {
    // Yours on the left, theirs on the right.
    panel(ctx, 60, y, 560, 212);
    teamBadge(ctx, run.team, 108, y + 48, 25);
    boldText(ctx, teamName(run.team), 156, y + 42, fit(ctx, teamName(run.team), 290, 22), onDark(TEAMS[run.team]));
    text(ctx, run.over === 'won' ? `${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left` : 'What you have picked up', 156, y + 64, 14);
    for (let i = 0; i < GAUNTLET.LIVES; i++) life(ctx, 488 + i * 44, y + 44, 18, i < run.lives);
    const mine = Object.entries(run.perks);
    if (!mine.length) text(ctx, 'Nothing yet. Win one.', 84, y + 112, 16, '#dfe6f0');
    mine.forEach(([id, n], i) => { const px = 84 + (i % 2) * 264; const py = y + 104 + Math.floor(i / 2) * 26; pips(ctx, px, py - 6, n, maxOf(id)); boldText(ctx, perkOf(id).name, px + 46, py, 15, '#ffffff'); });

    panel(ctx, 660, y, 560, 212);
    if (run.over) {
      boldText(ctx, run.over === 'won' ? 'CHAMPION OF EVERYBODY, EVER' : `OUT IN GAME ${run.rung + 1}`, 940, y + 62, 24, run.over === 'won' ? GOLD : '#ff8a6b', 'center');
      const pts = run.results.reduce((a, r) => a + r.us, 0);
      text(ctx, `${run.results.filter((r) => r.us > r.them).length} won, ${run.results.filter((r) => r.us <= r.them).length} lost, ${pts} points scored`, 940, y + 98, 17, '#dfe6f0', 'center');
      text(ctx, run.over === 'won' ? (run.heat < GAUNTLET.HEATS ? `Heat ${run.heat + 1} is open.` : 'There is nothing hotter than that.') : `Best so far: ${rec.best} of ${GAUNTLET.RUNGS}`, 940, y + 130, 16, DIM, 'center');
    } else {
      const foe = run.foes[run.rung];
      const t = TEAMS[foe.t];
      teamBadge(ctx, foe.t, 708, y + 48, 25);
      boldText(ctx, teamName(foe.t), 756, y + 42, fit(ctx, teamName(foe.t), 430, 22), onDark(t));
      const f = gauntlet.fixture(run);
      text(ctx, `Overall ${rosterFor(foe.t).overall}     ${run.rung % 2 ? 'At their place' : 'At your place'}     ${DIFFICULTIES.find((d) => d.id === f.rules.difficulty).name}`, 756, y + 64, 14);
      const say = t.say ? wrap(ctx, t.say, 510, 15) : [];
      say.slice(0, 3).forEach((s, i) => text(ctx, s, 684, y + 100 + i * 21, 15, '#dfe6f0'));
      const has = edgeWords(foe.edge);
      boldText(ctx, 'THEY HAVE', 684, y + 172, 13, '#ff8a6b');
      wrap(ctx, has || 'Nothing but themselves', 510, 14).slice(0, 2).forEach((s, i) => text(ctx, s, 684, y + 190 + i * 16 - (i || wrap(ctx, has, 510, 14).length > 1 ? 1 : 0), 14, '#dfe6f0'));
    }
  }
  return row(ctx, ui, 556);
}

function pips(ctx, x, y, n, max) {
  for (let i = 0; i < max; i++) { ctx.fillStyle = i < n ? GOLD : 'rgba(150,170,205,0.25)'; ctx.fillRect(x + i * 13, y - 5, 10, 11); }
}

function wrap(ctx, str, w, px) {
  ctx.font = `600 ${px}px system-ui, sans-serif`;
  const out = [''];
  for (const word of str.split(' ')) {
    const next = `${out[out.length - 1]} ${word}`.trim();
    if (ctx.measureText(next).width > w && out[out.length - 1]) out.push(word); else out[out.length - 1] = next;
  }
  return out;
}

function drawChoice(ctx, ui, run) {
  const won = run.results[run.results.length - 1];
  boldText(ctx, `${won.us}-${won.them}.  PICK ONE FOR THE REST OF THE RUN.`, VIEW_W / 2, 112, 22, '#dfe6f0', 'center');
  const w = 350;
  const h = 330;
  const gap = 28;
  const x0 = (VIEW_W - run.choice.length * w - (run.choice.length - 1) * gap) / 2;
  return run.choice.map((id, i) => {
    // They land one after another.
    const k = 1 - (1 - Math.min(1, Math.max(0, (ui.t - i * 0.12) / 0.25))) ** 3;
    const r = { id: `arc${i}`, x: x0 + i * (w + gap), y: 170 + (1 - k) * 60, w, h };
    ctx.globalAlpha = k;
    const on = i === ui.index;
    panel(ctx, r.x, r.y, w, h, on);
    const cx = r.x + w / 2;
    glyph(ctx, id, cx, r.y + 100, 54, on ? GOLD : '#dfe6f0');
    const p = perkOf(id);
    const name = p?.name || 'ANOTHER LIFE';
    boldText(ctx, name, cx, r.y + 204, fit(ctx, name, w - 40, 28), on ? GOLD : '#ffffff', 'center');
    wrap(ctx, p?.blurb || `One back. You have ${run.lives}`, w - 50, 17).forEach((s, j) => text(ctx, s, cx, r.y + 236 + j * 23, 17, '#dfe6f0', 'center'));
    if (p && maxOf(id) > 1) pips(ctx, cx - (maxOf(id) * 13 - 3) / 2, r.y + 300, (run.perks[id] || 0) + 1, maxOf(id));
    ctx.globalAlpha = 1;
    return r;
  });
}

/** One picture for each. */
function glyph(ctx, id, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  Object.assign(ctx, { fillStyle: color, strokeStyle: color, lineWidth: 0.14, lineCap: 'round', lineJoin: 'round' });
  const line = (...p) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke(); };
  const dot = (px, py, q) => { ctx.beginPath(); ctx.arc(px, py, q, 0, 7); ctx.fill(); };
  const oval = (px, py, a, b, rot = 0) => { ctx.beginPath(); ctx.ellipse(px, py, a, b, rot, 0, 7); };
  const draw = {
    wheels: () => { for (const q of [-0.7, -0.1, 0.5]) line(q - 0.2, -0.6, q + 0.35, 0, q - 0.2, 0.6); },
    hammer: () => { ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; const k = i % 2 ? 0.45 : 1; ctx.lineTo(Math.sin(a) * k, -Math.cos(a) * k); } ctx.closePath(); ctx.fill(); },
    glue: () => { oval(0.25, -0.35, 0.5, 0.3, -0.5); ctx.fill(); line(-0.8, 0.8, -0.5, 0.2, 0.1, 0.35, 0.7, 0.1); line(-0.5, 0.2, -0.35, -0.3); line(-0.1, 0.8, 0.75, 0.5); },
    hawks: () => { line(-1, -0.35, -0.4, -0.5, 0, 0.1, 0.4, -0.5, 1, -0.35); line(0, 0.1, 0, 0.6); oval(0, 0.75, 0.32, 0.2); ctx.fill(); },
    vice: () => { oval(0, 0, 0.55, 0.34, -0.5); ctx.fill(); line(-0.95, -0.7, -0.95, 0.8, 0.95, 0.8, 0.95, -0.7); },
    pockets: () => { oval(0.45, -0.6, 0.4, 0.25, -0.5); ctx.fill(); line(-0.8, 0.8, -0.1, 0.05); line(-0.1, 0.05, 0.15, 0.3); line(-0.1, 0.05, -0.4, -0.15); line(-0.1, 0.05, 0.1, -0.15); },
    tank: () => { line(0.1, -1, -0.5, 0.15, 0.05, 0.15, -0.15, 1, 0.55, -0.2, 0, -0.2, 0.1, -1); },
    chains: () => { line(-0.8, -0.8, -0.8, 0.9); line(0.8, -0.8, 0.8, 0.9); dot(-0.8, -0.8, 0.2); dot(0.8, -0.8, 0.2); ctx.setLineDash([0.12, 0.22]); line(-0.6, 0.1, 0, 0.35, 0.6, 0.1); ctx.setLineDash([]); },
    temper: () => { ctx.fill(new Path2D('M0 1C-.75.85-.75.2-.4-.2C-.35.05-.2.1-.1.05C-.3-.45.05-.8.3-1C.25-.6.75-.2.6.4C.5.8.3.95 0 1Z')); },
    wall: () => { for (let q = 0; q < 3; q++) for (let c = 0; c < 3; c++) { const bx = -0.95 + c * 0.66 - (q % 2 ? 0.16 : 0); ctx.fillRect(bx, -0.75 + q * 0.52, 0.58, 0.42); } },
    life: () => { oval(0, 0, 0.95, 0.58, -0.5); ctx.fill(); ctx.strokeStyle = '#0c111a'; line(0, -0.28, 0, 0.28); line(-0.28, 0, 0.28, 0); },
  }[id];
  draw?.();
  ctx.restore();
}

function drawDaily(ctx, ui) {
  const key = daily.dayKey();
  const c = daily.challengeFor(key);
  const t = daily.today(key);
  boldText(ctx, 'DAILY DRIVE', VIEW_W / 2, 66, 46, GOLD, 'center');
  const [y, m, d] = key.split('-').map(Number);
  text(ctx, new Date(y, m - 1, d, 12).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), VIEW_W / 2, 96, 17, '#dfe6f0', 'center');

  panel(ctx, 160, 122, 960, 262);
  boldText(ctx, c.name, VIEW_W / 2, 168, 34, '#ffffff', 'center');
  text(ctx, c.tell, VIEW_W / 2, 196, 18, '#dfe6f0', 'center');
  for (const [i, who, x, s] of [[c.you, 'YOU', 300, c.score[0]], [c.them, 'THEM', 980, c.score[1]]]) {
    teamBadge(ctx, i, x, 272, 34);
    boldText(ctx, TEAMS[i].name.toUpperCase(), x, 346, 20, onDark(TEAMS[i]), 'center');
    text(ctx, who, x, 366, 13, DIM, 'center');
    boldText(ctx, s, x + (x < 640 ? 118 : -118), 290, 54, '#ffffff', 'center');
  }
  const mmss = `${Math.floor(c.clock / 60)}:${String(c.clock % 60).padStart(2, '0')}`;
  boldText(ctx, `${mmss} LEFT`, VIEW_W / 2, 262, 26, GOLD, 'center');
  const spot = c.at <= 50 ? (c.ball ? `YOUR ${c.at}` : `THEIR ${c.at}`) : c.ball ? `THEIR ${100 - c.at}` : `YOUR ${100 - c.at}`;
  boldText(ctx, `${c.ball ? 'YOUR BALL' : 'THEIR BALL'}, ON ${spot}`, VIEW_W / 2, 292, 17, '#dfe6f0', 'center');
  boldText(ctx, c.down === 4 ? `FOURTH AND ${c.toGo}` : 'FIRST DOWN', VIEW_W / 2, 318, 17, c.down === 4 ? '#ff8a6b' : '#dfe6f0', 'center');

  // Today, then the fortnight.
  for (let i = 0; i < DAILY.TRIES; i++) star(ctx, VIEW_W / 2 - 66 + i * 66, 428, 26, i < (t.stars || 0) ? GOLD : 'rgba(150,170,205,0.4)', i >= (t.stars || 0));
  const word = t.stars == null ? `${DAILY.TRIES - t.tries} ${DAILY.TRIES - t.tries === 1 ? 'TRY' : 'TRIES'} LEFT.  FIRST TRY IS WORTH THREE STARS.`
    : t.stars ? 'DONE FOR TODAY.  THERE IS A NEW ONE TOMORROW.' : 'NOT TODAY.  THERE IS A NEW ONE TOMORROW.';
  boldText(ctx, word, VIEW_W / 2, 478, 17, '#dfe6f0', 'center');
  const days = daily.calendar(14, key);
  days.forEach((q, i) => {
    const x = VIEW_W / 2 - 13 * 21 + i * 42;
    ctx.fillStyle = q.stars ? `rgba(255,210,63,${0.35 + q.stars * 0.2})` : q.stars === 0 ? 'rgba(255,110,80,0.4)' : 'rgba(150,170,205,0.14)';
    roundRect(ctx, x - 17, 498, 34, 30, 5);
    ctx.fill();
    boldText(ctx, q.stars ? q.stars : String(Number(q.key.slice(8))), x, 519, 14, q.stars ? '#1a1406' : 'rgba(190,204,224,0.6)', 'center');
  });
  const st = daily.streak(key);
  text(ctx, `${st ? `${st} ${st === 1 ? 'day' : 'days'} in a row` : 'No streak going'}${daily.log().best > 1 ? `     Best ${daily.log().best}` : ''}`, VIEW_W / 2, 552, 15, DIM, 'center');
  const z = row(ctx, ui, 572);
  if (ui.noteT > 0) boldText(ctx, ui.note, VIEW_W / 2, 654, 17, '#8fd6a0', 'center');
  return z;
}

function drawTrophies(ctx) {
  const p = profile();
  boldText(ctx, 'TROPHIES', VIEW_W / 2, 58, 42, GOLD, 'center');
  boldText(ctx, `${trophyCount()} OF ${TROPHIES.length}     GAMES ${p.games}     WON ${p.wins}     STREAK ${p.streak}     BEST ${p.best}     TOUCHDOWNS ${p.tds}`, VIEW_W / 2, 88, 16, '#dfe6f0', 'center');
  const w = 292;
  const h = 66;
  TROPHIES.forEach((t, i) => {
    const x = 38 + (i % 4) * (w + 12);
    const y = 106 + Math.floor(i / 4) * (h + 6);
    const got = !!p.got[t.id];
    ctx.fillStyle = got ? 'rgba(62,50,14,0.95)' : PANEL;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = got ? 'rgba(255,210,63,0.75)' : 'rgba(140,170,215,0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();
    cup(ctx, x + 32, y + 33, 19, got ? GOLD : '#697d9c');
    if (t.of && !got) {
      const f = clamp(t.at(p, { days: daily.streak() }) / t.of, 0, 1);
      ctx.fillStyle = '#31415c';
      ctx.fillRect(x + 62, y + 57, w - 78, 3);
      ctx.fillStyle = GOLD;
      ctx.fillRect(x + 62, y + 57, (w - 78) * f, 3);
    }
    boldText(ctx, t.name, x + 62, y + 28, fit(ctx, t.name, w - 74, 15), got ? GOLD : '#c3cfdf');
    const at = t.of && !got ? Math.min(t.of, t.at(p, { days: daily.streak() })) : null;
    text(ctx, at != null ? `${t.blurb}  (${at}/${t.of})` : t.blurb, x + 62, y + 48, 12, got ? '#e9dcae' : DIM);
  });
  return [];
}
function cup(ctx, x, y, r, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(r, r);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 0.18;
  ctx.fill(new Path2D('M-.6-1H.6C.6-.1.35.25.12.35V.65H.5V.95H-.5V.65H-.12V.35C-.35.25-.6-.1-.6-1Z'));
  ctx.beginPath(); ctx.arc(-0.62, -0.55, 0.28, 1.3, 5); ctx.stroke();
  ctx.beginPath(); ctx.arc(0.62, -0.55, 0.28, -1.9, 1.8); ctx.stroke();
  ctx.restore();
}

export function drawArcade(ctx, ui, backdrop) {
  backdrop(ctx);
  const art = ui.view === 'trophies' ? 4 : ui.view === 'daily' ? 3 : 2;
  modeArt(ctx, art, 0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#030b1bd8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const zones = ui.view === 'trophies' ? drawTrophies(ctx) : ui.view === 'daily' ? drawDaily(ctx, ui) : drawGauntlet(ctx, ui);
  if (ui.view !== 'trophies') text(ctx, legend(buttons(ui).length > 1 ? 'LEFT / RIGHT to choose   -   ENTER   -   BACKSPACE goes back' : 'ENTER   -   BACKSPACE goes back'), VIEW_W / 2, VIEW_H - 22, 14, 'rgba(190,204,224,0.65)', 'center');
  registerTapZones(zones);
}

/** Trophies just won, under the numbers on the post-game screen or over a daily drive. */
export function drawFresh(ctx, fresh, y, t) {
  const items = fresh.slice(0, 3);
  const w = 380;
  const x0 = (VIEW_W - items.length * w - (items.length - 1) * 14) / 2;
  items.forEach((f, i) => {
    const k = Math.min(1, Math.max(0, (t - 0.5 - i * 0.25) / 0.3));
    if (!k) return;
    ctx.globalAlpha = k;
    const x = x0 + i * (w + 14);
    ctx.fillStyle = 'rgba(62,50,14,0.97)';
    roundRect(ctx, x, y, w, 54, 9);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.stroke();
    cup(ctx, x + 32, y + 27, 17, GOLD);
    // Everything he has just won, if it was more than there is room for.
    if (i === 2 && fresh.length > 3) boldText(ctx, `+${fresh.length - 3}`, x + w - 14, y + 44, 15, GOLD, 'right');
    boldText(ctx, `TROPHY: ${f.name}`, x + 62, y + 24, fit(ctx, `TROPHY: ${f.name}`, w - 76, 17), GOLD);
    text(ctx, f.blurb, x + 62, y + 43, 13, '#e9dcae');
    ctx.globalAlpha = 1;
  });
}

/** How a daily drive came out, over the field it happened on. */
export function drawVerdict(ctx, live) {
  const o = live.over;
  const k = Math.min(1, o.t / 0.2);
  ctx.fillStyle = `rgba(4,7,13,${0.6 * k})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  boldText(ctx, o.won ? 'YOU DID IT' : o.left > 0 && live.counts ? 'NOT THIS TIME' : 'NO GOOD', VIEW_W / 2, 330, 76 * (1.5 - 0.5 * k), o.won ? GOLD : '#ff8a6b', 'center');
  if (o.won && live.counts) for (let i = 0; i < DAILY.TRIES; i++) star(ctx, VIEW_W / 2 - 80 + i * 80, 400, 32, GOLD, i >= o.stars);
  else if (live.counts) boldText(ctx, o.left ? `${o.left} ${o.left === 1 ? 'TRY' : 'TRIES'} LEFT` : 'THERE IS A NEW ONE TOMORROW', VIEW_W / 2, 392, 24, '#dfe6f0', 'center');
  drawFresh(ctx, o.fresh, 450, o.t);
}

