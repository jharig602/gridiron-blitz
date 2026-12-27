import { currentTip, drawTip } from './tips.js';
import { onAir } from '../data/crews.js';
import { VIEW_W, VIEW_H, TURBO, MOVES, RULES, KICK, BOOT, FIELD, STADIUM } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { boldText, roundRect, setFont } from '../core/draw.js';
import { registerTapZones, isTouchEnabled, touchButton } from '../core/touch.js';
import { onPad, labelFor } from '../core/input.js';
import { nextScoreWins, downLabel, clockLabel, quarterLabel, toGo } from '../game/playstate.js';
import { feed as boothFeed } from '../game/announcer.js';
import { scene3d } from '../gl/index.js';
import { onDark, teamBadge } from './badge.js';
import { drawPlayGrid } from './playgrid.js';
import { TEAMS } from '../data/teams.js';

/**
 * The HUD. Bold, chunky, loud, fast — no slow fades, per the presentation pillar.
 *
 * Everything here is read-only over game state; the HUD never mutates anything.
 */

const PANEL = 'rgba(6,9,15,0.82)';

export function drawHud(ctx, state) {
  const g = state.game;
  const picking = g.phase === 'playcall';
  drawScoreBar(ctx, state, g);
  // The turbo/spin meters are meaningless while cards are up, and they sit exactly where the
  // card panel goes — so they're hidden rather than drawn underneath it. Same on a kick: nobody
  // is running anywhere.
  if (!picking && g.phase !== 'pat' && g.phase !== 'halftime' && g.phase !== 'overtime') {
    // Two meters in head to head, anchored in opposite corners; one on the left otherwise.
    const seats = state.seats.filter((s) => s.active && s.player);
    for (const s of seats) drawMeters(ctx, state, s, seats.length > 1 && s.slot === 1);
  }
  // Under the booth caption, so the man talking is always readable over the board.
  if (g.phase === 'halftime') drawHalftime(ctx, state);
  if (g.phase === 'overtime') drawOvertime(ctx, state);
  drawBanner(ctx, state);
  drawBooth(ctx, state);
  if (picking) drawPlayGrid(ctx, state, g);
  else registerTapZones([]);
  if (g.phase !== 'halftime') drawInjury(ctx, state, picking);
  if (g.phase === 'pat') drawPatMeter(ctx, state);
  if (!currentTip()) drawControls(ctx, state);
  drawTip(ctx);
}

/**
 * THE HALFTIME GRAPHICS. The desk and the replays are 3D pictures drawn underneath; this is what a
 * broadcast puts over the top of them — the score, whose name that is, and the numbers being talked
 * about, always on the side of the picture the speaker is not sitting on.
 *
 * Everything here comes from the commentary memory via main.js, so the board and the booth can
 * never disagree.
 */
function drawHalftime(ctx, state) {
  const ht = state.halftime;
  if (!ht) return;
  const line = ht.script[ht.i];
  const staged = scene3d();
  ctx.save();
  if (!staged) {
    ctx.fillStyle = 'rgba(4,7,13,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (ht.replay) {
    // --- over a replay ---
    ctx.fillStyle = '#c21f2c';
    roundRect(ctx, 40, 92, 158, 40, 6);
    ctx.fill();
    boldText(ctx, ht.replay.away ? 'ELSEWHERE' : 'REPLAY', 119, 120, ht.replay.away ? 20 : 24, '#ffffff', 'center');
    if (ht.replay.slow) boldText(ctx, 'SLOW MOTION', 212, 119, 15, '#ffd23f', 'left');
    if (ht.replay.away) otherGame(ctx, ht.replay.away);
    if (line?.show === 'scores' && ht.board.scores[line.upto]) {
      const x = ht.board.scores[line.upto];
      const t = state.teams[x.team];
      ctx.fillStyle = 'rgba(8,12,20,0.86)';
      roundRect(ctx, 40, VIEW_H - 236, 470, 56, 8);
      ctx.fill();
      ctx.fillStyle = t.color;
      ctx.fillRect(40, VIEW_H - 236, 10, 56);
      boldText(ctx, x.text, 66, VIEW_H - 212, 20, '#ffffff', 'left');
      boldText(ctx, `${ordinal(x.quarter)}   ${state.teams[0].abbr} ${x.after[0]}   ${state.teams[1].abbr} ${x.after[1]}`, 66, VIEW_H - 189, 14, '#ffd23f', 'left');
    }
  } else {
    // Which side is free: he sits left, so the graphic goes right.
    const left = line?.seat === 'color';
    const px = staged ? (left ? 54 : VIEW_W - 54 - 520) : (VIEW_W - 520) / 2;
    if (line?.show && line.show !== 'score') panel(ctx, state, ht, line, px, 104);
    // Name straps, the first time each man speaks and now and then after that.
    const first = ht.script.findIndex((l) => l.seat === line?.seat) === ht.i;
    if (staged && line && first && ht.lineT < 4.5) {
      const slide = clamp(ht.lineT * 4, 0, 1) * clamp((4.5 - ht.lineT) * 4, 0, 1);
      const w = 380;
      const x = left ? VIEW_W - 60 - w + (1 - slide) * 460 : 60 - (1 - slide) * 460;
      ctx.fillStyle = 'rgba(8,12,20,0.9)';
      roundRect(ctx, x, VIEW_H - 252, w, 62, 6);
      ctx.fill();
      ctx.fillStyle = onAir.crew[line.seat].color;
      ctx.fillRect(x, VIEW_H - 252, 8, 62);
      boldText(ctx, onAir.crew[line.seat].name, x + 24, VIEW_H - 222, 25, '#ffffff', 'left');
      boldText(ctx, left ? 'COLOR ANALYST' : 'PLAY-BY-PLAY', x + 24, VIEW_H - 201, 13, '#9fb2cc', 'left');
    }
  }

  // The cut between the desk and the tape: a bar in the home colours across the picture.
  if (ht.wipe != null && ht.wipe < 0.5) {
    const k = ht.wipe / 0.5;
    const x = VIEW_W * (1 - k * 2.4) + VIEW_W * 0.2;
    ctx.save();
    ctx.transform(1, 0, -0.35, 1, 0, 0);
    ctx.fillStyle = state.teams[0].color;
    ctx.fillRect(x, 0, VIEW_W * 0.85, VIEW_H);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(x - 26, 0, 26, VIEW_H);
    ctx.fillStyle = state.teams[1].color;
    ctx.fillRect(x + VIEW_W * 0.85, 0, VIEW_W * 0.12, VIEW_H);
    ctx.restore();
  }
  ctx.restore();

  const skip = isTouchEnabled() ? 'TAP TO SKIP TO THE SECOND HALF' : 'PRESS ANY BUTTON TO SKIP TO THE SECOND HALF';
  boldText(ctx, skip, VIEW_W / 2, VIEW_H - 28, 13, 'rgba(205,216,234,0.7)', 'center');
}

/** The score of the game this film is from, both teams in their own colours. */
function otherGame(ctx, clip) {
  const y = VIEW_H - 252;
  ctx.fillStyle = 'rgba(8,12,20,0.9)';
  roundRect(ctx, 40, y, 372, 84, 8);
  ctx.fill();
  [1, 0].forEach((side, row) => {
    const t = TEAMS[clip.matchup[side]];
    const at = y + row * 42;
    ctx.fillStyle = t.color;
    ctx.fillRect(40, at + 3, 10, 36);
    boldText(ctx, `${t.city} ${t.name}`.toUpperCase(), 64, at + 28, 17, '#ffffff', 'left');
    boldText(ctx, String(clip.board.score[side]), 326, at + 30, 23, '#ffffff', 'right');
  });
  boldText(ctx, clip.board.label, 402, y + 48, 14, '#ffd23f', 'right');
}

/** One graphic: whatever the man is talking about. */
function panel(ctx, state, ht, line, x, y) {
  const b = ht.board;
  const teams = state.teams;
  const w = 520;
  const a = clamp(ht.lineT * 5, 0, 1);
  const league = line.show === 'league';
  const games = league ? b.league : [];
  const h = line.show === 'stats' ? 350 : line.show === 'scores' ? 82 + Math.max(1, Math.min(8, b.scores.length)) * 46
    : line.show === 'star' ? 210 : 78 + Math.ceil(games.length / 2) * 46 + 8;
  ctx.save();
  // Only slides in when the graphic changes, not on every sentence.
  const prev = ht.script[ht.i - 1];
  const fresh = !prev || prev.show !== line.show || prev.seat !== line.seat;
  if (fresh) { ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 14); }
  ctx.fillStyle = 'rgba(8,12,20,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(x + 22, y + 50, w - 44, 2);
  const title = { stats: 'FIRST HALF', scores: 'SCORING SUMMARY', star: 'PLAYER OF THE HALF', league: `AROUND THE LEAGUE${b.leagueTitle ? `  |  ${b.leagueTitle}` : ''}` }[line.show];
  boldText(ctx, title, x + 24, y + 38, 22, '#ffd23f', 'left');

  if (line.show === 'stats') {
    const colL = x + 82;
    const colR = x + w - 82;
    boldText(ctx, teams[0].abbr, colL, y + 82, 20, '#ffffff', 'center');
    boldText(ctx, teams[1].abbr, colR, y + 82, 20, '#ffffff', 'center');
    let ry = y + 124;
    for (const [label, p, q] of b.rows) {
      // Turnovers are the one row where more is worse.
      const better = p === q ? -1 : (label === 'TURNOVERS') === (p > q) ? 1 : 0;
      boldText(ctx, String(p), colL, ry, 26, better === 0 ? '#8fffb0' : '#e6edf6', 'center');
      boldText(ctx, label, x + w / 2, ry - 6, 15, '#9fb2cc', 'center');
      boldText(ctx, String(q), colR, ry, 26, better === 1 ? '#8fffb0' : '#e6edf6', 'center');
      if (p > 0 || q > 0) {
      const tot = Math.max(1, Math.max(0, p) + Math.max(0, q));
      const bw = 200;
      ctx.fillStyle = teams[0].color;
      ctx.fillRect(x + w / 2 - bw / 2, ry + 5, (bw * Math.max(0, p)) / tot - 1, 5);
      ctx.fillStyle = teams[1].color;
      ctx.fillRect(x + w / 2 - bw / 2 + (bw * Math.max(0, p)) / tot + 1, ry + 5, (bw * Math.max(0, q)) / tot - 1, 5);
      }
      ry += 46;
    }
  } else if (line.show === 'scores') {
    let ry = y + 84;
    const list = b.scores.slice(-8);
    const off = b.scores.length - list.length;
    if (!list.length) boldText(ctx, 'No scoring in the first half', x + w / 2, ry, 18, '#9fb2cc', 'center');
    list.forEach((q, i) => {
      const on = i + off === line.upto;
      if (on) { ctx.fillStyle = 'rgba(255,210,63,0.14)'; ctx.fillRect(x + 12, ry - 28, w - 24, 42); }
      ctx.fillStyle = teams[q.team].color;
      roundRect(ctx, x + 24, ry - 20, 58, 26, 5);
      ctx.fill();
      boldText(ctx, teams[q.team].abbr, x + 53, ry - 1, 15, '#ffffff', 'center');
      boldText(ctx, q.text, x + 96, ry, 16, on ? '#ffffff' : '#c3cfdf', 'left');
      boldText(ctx, `${q.after[0]}-${q.after[1]}`, x + w - 26, ry, 19, on ? '#ffd23f' : '#c3cfdf', 'right');
      ry += 46;
    });
  } else if (line.show === 'star' && b.star) {
    const t = teams[b.star.team];
    ctx.fillStyle = t.color;
    roundRect(ctx, x + 24, y + 72, 108, 108, 10);
    ctx.fill();
    boldText(ctx, `${b.star.num ?? ''}`, x + 78, y + 146, 56, '#ffffff', 'center');
    boldText(ctx, b.star.name.toUpperCase(), x + 152, y + 102, 25, '#ffffff', 'left');
    boldText(ctx, `${b.star.role || ''}  ${t.city.toUpperCase()} ${t.name.toUpperCase()}`, x + 152, y + 126, 14, '#9fb2cc', 'left');
    wrap(ctx, cap(b.star.line), 340, 18).forEach((l, i) => boldText(ctx, l, x + 152, y + 156 + i * 24, 18, '#ffd23f', 'left'));
  } else if (league) {
    games.forEach((g, i) => {
      const gx = x + 20 + (i % 2) * 244;
      const gy = y + 64 + Math.floor(i / 2) * 46;
      const on = i === line.focus;
      ctx.fillStyle = on ? 'rgba(255,210,63,0.24)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, gx, gy, 236, 40, 6);
      ctx.fill();
      if (on) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke(); }
      const up = g.hs > g.as;
      boldText(ctx, g.away, gx + 12, gy + 17, 14, !up && g.as !== g.hs ? '#ffffff' : '#a9b6c9', 'left');
      boldText(ctx, String(g.as), gx + 92, gy + 17, 15, !up && g.as !== g.hs ? '#ffd23f' : '#a9b6c9', 'right');
      boldText(ctx, g.home, gx + 12, gy + 34, 14, up ? '#ffffff' : '#a9b6c9', 'left');
      boldText(ctx, String(g.hs), gx + 92, gy + 34, 15, up ? '#ffd23f' : '#a9b6c9', 'right');
      boldText(ctx, g.label, gx + 224, gy + 26, 14, g.final ? '#9fb2cc' : '#8fffb0', 'right');
    });
  }
  ctx.restore();
}

/** The coin toss, and the rules, because nobody should have to guess how to win. */
function drawOvertime(ctx, state) {
  const g = state.game;
  const t = state.teams[g.ot.ball];
  const w = 640;
  const h = 250;
  const x = (VIEW_W - w) / 2;
  const y = 180;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  boldText(ctx, 'OVERTIME', VIEW_W / 2, y + 66, 54, '#fff36b', 'center');
  boldText(ctx, `${t.city.toUpperCase()} WINS THE TOSS AND GETS IT FIRST`, VIEW_W / 2, y + 112, 20, onDark(t), 'center');
  boldText(ctx, 'Both teams get the ball. After that, the next score wins.', VIEW_W / 2, y + 156, 19, '#ffffff', 'center');
  boldText(ctx, 'If the defense scores, it is over. There is no clock.', VIEW_W / 2, y + 184, 16, '#9fb2cc', 'center');
  boldText(ctx, 'PRESS ANY BUTTON', VIEW_W / 2, y + 226, 14, '#8fd6a0', 'center');
}

const ordinal = (q) => ['', '1ST QUARTER', '2ND QUARTER', '3RD QUARTER', '4TH QUARTER'][q] || 'OVERTIME';
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Break text into lines no wider than `w` at `size`. */
function wrap(ctx, text, w, size) {
  setFont(ctx, size);
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > w) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/**
 * THE KICK, ON SCREEN — see KICK in tuning.js for the gesture.
 *
 * Three things, each where it belongs:
 *   - the TARGET is drawn in the world, on the goal plane, over the real posts — it is the read,
 *     and its distance from the uprights is the distance that matters;
 *   - the POWER RING sits low in the middle, with its sweet band marked, filling as you hold;
 *   - the WIND, by the ribbons on the posts and spelled out at the top.
 */
function drawPatMeter(ctx, state) {
  const pk = state.pat;
  if (!pk || !pk.active) return;
  const cam = state.cam;
  const touch = isTouchEnabled();

  // --- the target, in the world ---------------------------------------------------------------
  if (pk.boot && pk.stage !== 'flight') {
    // ...which for a kickoff or a punt is flat on the grass, where it would come down with no wind.
    const x = pk.released != null ? pk.aimAtRelease : pk.aimX;
    const p = cam.project(x, pk.landY);
    if (p.visible) {
      const f = pk.released ?? pk.fill;
      const good = x > 0 && x < FIELD.WIDTH && (pk.stage !== 'snap' || (f >= pk.plan.need && f <= pk.plan.need + pk.plan.band));
      const r = Math.max(16, 2.4 * p.s);
      ctx.save();
      ctx.strokeStyle = ctx.shadowColor = x < 0 || x > FIELD.WIDTH ? '#ff7a5c' : good ? '#7dffa8' : '#ffd23f';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      for (const k of [1, 0.45]) { ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r * k, r * k * 0.34, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.globalAlpha = 0.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy);
      ctx.lineTo(p.sx, p.sy - Math.max(34, 3.4 * p.s));
      ctx.stroke();
      ctx.restore();
    }
  } else if (!pk.boot && (pk.stage === 'lineup' || pk.stage === 'ready' || pk.stage === 'snap')) {
    const aim = pk.released != null ? pk.aimAtRelease : pk.aimX;
    const top = cam.project(aim, FIELD.Y_MAX, STADIUM.CROSSBAR_Z + STADIUM.UPRIGHT_H * 0.55);
    const bot = cam.project(aim, FIELD.Y_MAX, STADIUM.CROSSBAR_Z);
    const ring = cam.project(aim, FIELD.Y_MAX, STADIUM.CROSSBAR_Z + 2.6);
    if (top.visible && bot.visible && ring.visible) {
      const inside = Math.abs(aim - FIELD.WIDTH / 2) < STADIUM.POST_WIDTH / 2;
      const col = inside ? '#7dffa8' : '#ff7a5c';
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(top.sx, top.sy);
      ctx.lineTo(bot.sx, bot.sy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3;
      const r = Math.max(9, 0.75 * ring.s);
      ctx.beginPath();
      ctx.arc(ring.sx, ring.sy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ring.sx - r * 1.5, ring.sy);
      ctx.lineTo(ring.sx - r * 0.5, ring.sy);
      ctx.moveTo(ring.sx + r * 0.5, ring.sy);
      ctx.lineTo(ring.sx + r * 1.5, ring.sy);
      ctx.stroke();
      ctx.restore();
    }
  }

  // --- the panel: distance, kicker, wind -------------------------------------------------------
  const k = pk.spec;
  const title = pk.boot ? (pk.kind === 'PUNT' ? 'PUNT' : 'KICKOFF') + (pk.plan.pin && pk.kind === 'PUNT' ? ': PIN THEM DEEP' : '') : `${Math.round(pk.plan.distance)} YD ${pk.kind === 'pat' ? 'EXTRA POINT' : 'FIELD GOAL'}`;
  boldText(ctx, title, VIEW_W / 2, 132, 26, '#ffd23f', 'center');
  const who = `#${k.num} ${String(k.name.last).toUpperCase()}   LEG ${k.kicking.power}   ACC ${k.kicking.accuracy}`;
  boldText(ctx, who, VIEW_W / 2, 156, 13, '#cfd8e6', 'center');

  const w = pk.wind;
  let windText = state.sky?.kind === 'dome' ? 'INDOORS, NO WIND' : 'NO WIND';
  if (w.mph > 0) {
    const across = Math.abs(w.x) > 0.35 ? (w.x < 0 ? '◀◀ ' : '') : '';
    const acrossR = Math.abs(w.x) > 0.35 && w.x > 0 ? ' ▶▶' : '';
    const along = Math.abs(w.y) > 0.6 ? (w.y < 0 ? '  INTO HIS FACE' : '  AT HIS BACK') : '';
    windText = `${across}WIND ${w.mph} MPH${acrossR}${along}`;
  }
  boldText(ctx, windText, VIEW_W / 2, 178, 15, w.mph >= 18 ? '#ff9a6b' : '#9fd2ff', 'center');

  // Somebody had to say it. Purple, so it is not mistaken for the wind.
  if (pk.jinx && pk.stage !== 'flight') boldText(ctx, 'JINXED BY THE ANNOUNCERS!', VIEW_W / 2, 202, 17, Math.sin(pk.t * 7) > -0.3 ? '#e08bff' : '#9a5cc0', 'center');

  // --- the power ring ----------------------------------------------------------------------------
  // Bottom right: the booth caption owns the bottom centre and the meters the bottom left.
  // On a touchscreen it goes round the KICK button, outside the thumb that is on it.
  const thumb = touch && pk.human && pk.slot === 0 && pk.stage !== 'flight' ? touchButton('kick') : null;
  const cx = thumb ? thumb.x : VIEW_W - 118;
  const cy = thumb ? thumb.y : VIEW_H - 150;
  const R = thumb ? thumb.r + 24 : 46;
  const a0 = -Math.PI / 2;
  const at = (f) => a0 + Math.PI * 2 * Math.min(1, Math.max(0, f));
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.fillStyle = 'rgba(6,10,18,0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, R + 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = thumb ? 20 : 12;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  // The sweet band. If the kick needs more than a full ring it is out of his range, and the band
  // simply is not on it — which is the honest way to say so.
  const lo = pk.plan.need;
  const hi = pk.plan.need + pk.plan.band;
  if (lo < 1) {
    ctx.strokeStyle = 'rgba(125,255,168,0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, R, at(lo), at(hi));
    ctx.stroke();
  }
  // Past here on a kickoff or a punt he has swung too hard.
  if (pk.boot) {
    ctx.strokeStyle = 'rgba(255,90,70,0.6)';
    ctx.beginPath();
    ctx.arc(cx, cy, R, at(BOOT.CLEAN), at(1));
    ctx.stroke();
  }
  // The fill.
  const f = pk.released ?? pk.fill;
  const late = pk.stage === 'snap' && pk.released == null && pk.pressT > (!pk.boot ? KICK.BLOCK_TIME : pk.kind === 'PUNT' ? BOOT.BLOCK_TIME : BOOT.LATE) - 0.45;
  ctx.lineWidth = thumb ? 12 : 7;
  ctx.strokeStyle = late ? (Math.floor(state.time * 14) % 2 ? '#ff4a3a' : '#ffd23f')
    : f < lo ? '#ffd23f' : f <= hi ? '#7dffa8' : '#ff7a5c';
  if (f > 0.001) {
    ctx.beginPath();
    ctx.arc(cx, cy, R, a0, at(f));
    ctx.stroke();
  }
  ctx.restore();

  const centre = pk.stage === 'flight' ? '' : pk.boot && f > 0 ? `${Math.round(pk.landY - (pk.kind === 'PUNT' ? pk.losY : pk.holdY))} YD` : lo >= 1 ? 'OUT OF RANGE' : `${Math.round(f * 100)}%`;
  boldText(ctx, centre, cx, thumb ? cy - R - 24 : cy + 6, thumb ? 20 : lo >= 1 ? 11 : 18, lo >= 1 ? '#ff9a6b' : '#ffffff', 'center');

  // --- what to do ------------------------------------------------------------------------------
  let msg = '';
  if (!pk.human) msg = pk.stage === 'flight' ? '' : 'THE KICKER IS SET';
  else if (pk.stage === 'lineup' || pk.stage === 'ready') {
    msg = touch ? 'DRAG ANYWHERE TO AIM  •  HOLD KICK  •  LET GO IN THE GREEN'
      : onPad(pk.slot > 0 ? 1 : 0) ? `HOLD ${labelFor('a', pk.slot > 0 ? 1 : 0)} TO ${pk.kind === 'KICKOFF' ? 'RUN UP' : 'SNAP'}  •  LET GO IN THE GREEN  •  STICK AIMS`
        : `HOLD SPACE TO ${pk.kind === 'KICKOFF' ? 'RUN UP' : 'SNAP'}  •  LET GO IN THE GREEN  •  ARROWS AIM`;
  } else if (pk.stage === 'snap' && pk.released == null) {
    msg = late ? 'KICK IT!' : f < lo ? (pk.tapped ? 'WAIT FOR THE GREEN…' : 'KEEP HOLDING…') : f <= hi ? 'NOW!' : pk.tapped ? 'TOO MUCH — KICK IT!' : 'TOO MUCH — LET GO!';
  }
  if (msg) boldText(ctx, msg, VIEW_W / 2, VIEW_H - 36, msg === 'NOW!' || msg === 'KICK IT!' ? 24 : 15,
    msg === 'KICK IT!' ? '#ff6a4a' : '#e6edf6', 'center');
}

function drawScoreBar(ctx, state, g) {
  const mid = VIEW_W / 2;
  const half = g.phase === 'halftime';
  const inPlay = !half && g.phase !== 'overtime' && g.phase !== 'final';
  const stopped = inPlay && g.clockStopped && g.phase !== 'live' && !g.ot;
  const gold = '#ffd133';
  ctx.save();
  ctx.translate(mid, 12);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Mirrored bevels keep the scores next to the clock, with the crests at the ends.
  const plate = (a, b, h, bevel, fill) => {
    ctx.beginPath();
    ctx.moveTo(-a, b);
    ctx.lineTo(a, b);
    ctx.lineTo(a - bevel, b + h);
    ctx.lineTo(bevel - a, b + h);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  plate(319, 3, 59, 16, '#010714aa');
  plate(318, 0, 58, 16, '#071228');
  for (let i = 0; i < 2; i++) {
    const t = state.teams[i];
    const dir = i ? 1 : -1;
    ctx.save();
    ctx.scale(dir, 1);
    ctx.beginPath();
    ctx.moveTo(149, 2);
    ctx.lineTo(315, 2);
    ctx.lineTo(300, 56);
    ctx.lineTo(135, 56);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = t.color;
    ctx.fillRect(134, 0, 185, 58);
    const shadow = ctx.createLinearGradient(148, 0, 297, 0);
    shadow.addColorStop(0, '#030918c9');
    shadow.addColorStop(0.54, '#03091888');
    shadow.addColorStop(1, '#03091815');
    ctx.fillStyle = shadow;
    ctx.fillRect(134, 0, 185, 58);
    ctx.fillStyle = t.accent;
    ctx.fillRect(134, 52, 185, 4);
    ctx.restore();
    teamBadge(ctx, state.matchup[i], dir * 269, 28, 17);
    ctx.font = 'italic 900 24px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(t.abbr, dir * 199, 29, 78);
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText(String(g.score[i]), dir * 107, 28, 58);
    if (inPlay && g.possession === i) {
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(dir * 156, 20);
      ctx.lineTo(dir * 145, 28);
      ctx.lineTo(dir * 156, 36);
      ctx.fill();
    }
  }
  plate(78, 2, 54, 8, '#182b4a');
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillStyle = stopped ? '#fff' : gold;
  ctx.fillText(half ? 'HALFTIME' : clockLabel(g), 0, half ? 29 : 20, 130);
  if (!half) {
    ctx.fillStyle = stopped ? '#84f1cd' : nextScoreWins(g) ? '#ff9a6b' : '#c6dbff';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(quarterLabel(g) + (stopped ? '  •  CLOCK STOPPED' : ''), 0, 44, 128);
  }
  if (inPlay && !(state.pat?.active && state.pat.kind === 'KICKOFF')) {
    const what = g.isKickoff ? (g.kick === 'PUNT' ? 'PUNT RETURN' : 'KICKOFF RETURN') : downLabel(g);
    plate(113, 58, 31, 10, gold);
    ctx.font = 'italic 900 19px system-ui, sans-serif';
    ctx.fillStyle = '#071228';
    ctx.fillText(what, 0, 74, 193);
  }
  ctx.restore();
}

/**
 * The turbo / wind / identity block for one seat.
 *
 * In head to head there are two of these, one anchored in each bottom corner, because each person
 * needs to see their OWN turbo and their own man — a shared meter would be worse than none.
 */
function drawMeters(ctx, state, seat, right) {
  const p = seat.player;
  if (!p) return;
  const bw = right ? 190 : 204;
  const bh = 15;
  const left = right ? VIEW_W - 356 : 18;
  const bx = left + 70, by = VIEW_H - 46;
  const sideX = bx + bw + 10, sideAlign = 'left';
  const frac = p.turbo / TURBO.MAX;
  const club = state.matchup[seat.team];
  ctx.save();
  ctx.translate(left, by);
  const wash = ctx.createLinearGradient(0, 0, 333, 0);
  wash.addColorStop(0, TEAMS[club]?.endzone || '#21355e');
  wash.addColorStop(0.29, '#071329f7');
  wash.addColorStop(1, '#040c1eee');
  ctx.fillStyle = wash;
  ctx.fill(new Path2D('M0 -47H339L329 31H0Z'));
  ctx.fillStyle = p.turboActive ? '#51f4ff' : '#ffd436';
  ctx.fillRect(0, -49, 339, 3);
  teamBadge(ctx, club, 33, -7, 21);
  ctx.textAlign = 'left';
  ctx.font = 'italic 900 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const tag = state.twoPlayer ? 'P' + (seat.slot + 1) + '  ' : '';
  ctx.fillText(tag + '#' + p.num + '  ' + (p.name?.last || '').toUpperCase() + '  ' + p.role, 70, -26, 184);
  ctx.fillStyle = '#bce8ff';
  ctx.fillText(p.overall != null ? 'OVR ' + p.overall : '', 261, -26, 64);
  ctx.fillStyle = p.gassed ? '#ff7047' : '#ffdc55';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText(p.gassed ? 'GASSED' : 'TURBO', 70, -8);
  ctx.fillStyle = '#bad3ed';
  ctx.fillText(p.traits?.join(' · ').toUpperCase() || '', 138, -8, 181);
  ctx.restore();

  ctx.save();
  ctx.translate(bx, by);
  ctx.transform(1, 0, -0.24, 1, 3, 0);
  ctx.fillStyle = '#040e21ed';
  ctx.fillRect(-4, -4, bw + 8, bh + 8);
  ctx.fillStyle = '#25344a';
  ctx.fillRect(0, 0, bw, bh);
  const empty = p.turbo < TURBO.MIN_TO_ENGAGE;
  const pulse = empty ? 0.55 + 0.45 * Math.sin(state.time * 14) : 1;
  const gas = ctx.createLinearGradient(0, 0, bw, 0);
  gas.addColorStop(0, p.turboActive ? '#26adff' : '#ff841e');
  gas.addColorStop(1, p.turboActive ? '#a0ffff' : '#ffdf2b');
  ctx.fillStyle = empty ? `rgba(240,60,50,${pulse})` : gas;
  ctx.fillRect(0, 0, bw * clamp(frac, 0, 1), bh);
  ctx.fillStyle = '#061226a8';
  for (let i = 1; i < 15; i++) ctx.fillRect(bw * i / 15 - 1, 0, 2, bh);
  ctx.fillStyle = '#ffffff44';
  ctx.fillRect(0, 0, bw, 3);

  // Cost ticks, so affordability is readable rather than learned by failure.
  ctx.save();
  for (const [cost, col] of [
    [MOVES.JUKE_COST, '#8fd6a0'],
    [MOVES.SPIN_COST, '#7fb6ff'],
  ]) {
    const tx = bw * (cost / TURBO.MAX);
    ctx.strokeStyle = p.turbo >= cost ? col : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, 0);
    ctx.lineTo(tx, bh);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, bw, bh);
  ctx.restore();
  const spinReady = p.spinCd <= 0 && p.turbo >= MOVES.SPIN_COST;
  boldText(ctx, 'SPIN', sideX, by + bh - 2, 13, spinReady ? '#7fb6ff' : '#53657a', sideAlign);

  // FATIGUE, under the turbo meter and visibly different from it. Turbo is the burst you spend
  // during a play; this is the wind you lose between them, and a player who runs out has to come
  // off. Drawn thinner and duller so it never gets mistaken for the meter that matters moment
  // to moment.
  if (p.fatigue != null) {
    const fy = by + bh + 5;
    const f = clamp(p.fatigue / 100, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(bx, fy, bw, 5);
    ctx.fillStyle = f > 0.55 ? '#6fae7f' : f > 0.3 ? '#e0b64a' : '#ff6b4a';
    ctx.fillRect(bx, fy, bw * f, 5);
    boldText(ctx, 'WIND', sideX, fy + 6, 11,
      f > 0.3 ? 'rgba(160,180,205,0.75)' : '#ff8a6b', sideAlign);
  }
}

/** Who is hurt, how badly, and who is coming on for him. */
function drawInjury(ctx, state, picking) {
  const c = state.injuryCard;
  if (!c) return;
  const w = 330;
  const x = VIEW_W - w - 20;
  const y = picking ? 116 : 190;
  const tint = c.injury === 'out' ? '#ff5a4a' : c.injury === 'knocked' ? '#ff9a4a' : '#ffd23f';
  ctx.save();
  ctx.globalAlpha = clamp(Math.min(c.t * 2, (6 - c.t) * 5), 0, 1);
  ctx.fillStyle = 'rgba(10,14,22,0.9)';
  roundRect(ctx, x, y, w, 88, 9);
  ctx.fill();
  ctx.fillStyle = tint;
  ctx.fillRect(x, y + 9, 5, 70);
  const name = (p) => `${p.role} #${p.num} ${p.name.last.toUpperCase()}`;
  const how = c.injury === 'out' ? 'OUT FOR THE GAME' : `OUT ${c.plays} PLAY${c.plays === 1 ? '' : 'S'}`;
  boldText(ctx, `INJURY  ·  ${c.what}`, x + 18, y + 24, 13, tint);
  boldText(ctx, name(c.player), x + 18, y + 47, 19, '#fff');
  boldText(ctx, how, x + w - 14, y + 24, 13, tint, 'right');
  if (c.next) boldText(ctx, `IN: ${name(c.next)}   ${c.player.overall} → ${c.next.overall} OVR`, x + 18, y + 72, 13, '#b9c8de');
  ctx.restore();
}

function drawBanner(ctx, state) {
  if (state.bannerT <= 0 || state.paused) return;
  ctx.save();
  ctx.globalAlpha = clamp(state.bannerT * 1.6, 0, 1);
  boldText(ctx, state.banner, VIEW_W / 2, 190, 58, '#fff36b', 'center');
  ctx.restore();
}

/**
 * The commentary line, captioned with whoever is on the microphone.
 *
 * This is not decoration: the speech voices are whatever the machine happens to have installed,
 * so on a box with a bad voice — or none at all — the caption is what actually carries the
 * booth. The line moves below the action while a result banner is up.
 */
export function drawBooth(ctx, state) {
  if (boothFeed.t <= 0 || !boothFeed.text) return;
  const seat = boothFeed.who;
  // Keep captions above the play during a drive, below the score and down.
  // While the cards are up it goes above them, where the banner has just been.
  const y = state.game.phase === 'halftime' ? VIEW_H - 68 : state.opening ? VIEW_H - 86 : state.postgame ? 594 : state.game.phase === 'playcall' ? 240 : VIEW_H - 150;
  ctx.save();
  ctx.globalAlpha = clamp(boothFeed.t * 2.2, 0, 1) * 0.95;

  setFont(ctx, 19);
  const tag = seat ? `${seat.short}:` : '';
  const tagW = tag ? ctx.measureText(tag).width + 9 : 0;
  const lines = wrap(ctx, boothFeed.text, 900, 19);
  const lineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const total = tagW + lineW;
  const x = VIEW_W / 2 - total / 2;
  const inPlay = !state.opening && !state.postgame && ['live', 'presnap'].includes(state.game.phase);
  const top = inPlay && state.bannerT <= 0 ? 139 : y - (lines.length - 1) * 25;

  ctx.fillStyle = 'rgba(6,9,15,0.76)';
  roundRect(ctx, x - 14, top - 21, total + 28, 32 + (lines.length - 1) * 25, 7);
  ctx.fill();

  if (tag) boldText(ctx, tag, x, top, 19, seat.color);
  lines.forEach((l, i) => boldText(ctx, l, x + tagW, top + i * 25, 19, '#e8eef7'));
  ctx.restore();
}


/** The legend for somebody holding a controller, in that controller's own words. */
function padLine(slot, throwing, defending, offBall, pitch) {
  const b = (k) => labelFor(k, slot);
  if (throwing) return `${b('a')} / ${b('b')} / ${b('c')} throws to that receiver   -   TAP for a bullet, HOLD for a lob`;
  if (pitch) return `${b('c')} PITCHES IT   -   or keep running   -   ${b('turbo')} turbo   ${b('a')} juke`;
  if (offBall) return `${b('turbo')} turbo   ${b('start')} switches man   -   get open`;
  if (defending) return `${b('turbo')} turbo   ${b('b')} dive tackle   ${b('start')} switch player   ${b('pause')} pause`;
  return `${b('turbo')} turbo   ${b('a')} juke   ${b('b')} dive   ${b('c')} spin   ${b('pause')} pause`;
}

function drawControls(ctx, state) {
  const g = state.game;
  // On touch the on-screen buttons are self-documenting; a keyboard legend is just clutter.
  if (isTouchEnabled()) return;
  // Nothing in the movement legend applies while a card is up or a kick is being lined up.
  if (g.phase === 'playcall' || g.phase === 'pat' || g.phase === 'halftime' || g.phase === 'overtime') return;

  // Two seats get a two-line legend, one each, because the bindings differ — and in co-op the
  // off-ball player needs telling he can switch men, which is the thing nobody guesses.
  if (state.twoPlayer) {
    const seats = state.seats.filter((s) => s.active && s.player);
    const carrier = state.ball?.carrier;
    seats.forEach((s, i) => {
      const p2 = s.slot === 1;
      const offBall = state.seatMode === 'coop' && !s.onDefense && s.player !== carrier;
      const line = onPad(s.slot) ? `P${s.slot + 1}  ${padLine(s.slot, s.throwMode, s.onDefense, offBall)}` : s.onDefense
        ? (p2
          ? 'P2  NUMPAD 8456 move   R-SHIFT turbo   NUM1 dive   NUM-ENTER switch'
          : 'P1  WASD move   SHIFT turbo   K dive tackle   TAB switch player')
        : offBall
          ? (p2
            ? 'P2  NUMPAD 8456 move   R-SHIFT turbo   NUM-ENTER switches man   -   get open'
            : 'P1  WASD move   SHIFT turbo   TAB switches man   -   get open')
          : s.throwMode
            ? (p2
              ? 'P2  NUM 0 / 1 / 2 throws to that receiver   -   TAP for a bullet, HOLD for a lob'
              : 'P1  J / K / L throws to that receiver   -   TAP for a bullet, HOLD for a lob')
            : (p2
              ? 'P2  NUMPAD 8456 move   R-SHIFT turbo   NUM0 juke   NUM2 spin'
              : 'P1  WASD move   SHIFT turbo   SPACE juke   K dive   L spin');
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillStyle = i === 0 ? 'rgba(200,215,235,0.72)' : 'rgba(190,225,200,0.72)';
      ctx.textAlign = 'center';
      ctx.fillText(line, VIEW_W / 2, VIEW_H - 122 + i * 20);
    });
    return;
  }

  let hint;
  if (onPad()) hint = padLine(0, state.throwMode, state.onDefense, false, state.pitchLive);
  else if (state.throwMode)
    // The badge over each receiver shows the same letter, so this reads as one instruction.
    hint = 'J / K / L throws to that receiver   -   TAP the key for a bullet, HOLD it to lob   -   or click his badge';
  else if (state.pitchLive)
    hint = 'L PITCHES IT   -   or keep running   -   WASD move   SHIFT turbo   SPACE juke';
  else if (state.onDefense) hint = 'WASD move   SHIFT turbo   K dive tackle   TAB switch player   ESC pause';
  else hint = 'WASD move   SHIFT turbo   SPACE juke   K dive   L spin   ESC pause';
  if (!hint) return;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,212,228,0.62)';
  ctx.textAlign = 'left';
  // Above the "#num ROLE" label that drawMeters puts at VIEW_H-100.
  ctx.fillText(hint, 34, VIEW_H - 120);
}

