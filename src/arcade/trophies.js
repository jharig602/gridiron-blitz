import { read, write } from './store.js';

/**
 * TROPHIES, and the player's own record across everything they play. A finished game is described once, by
 * `describe` in arcade/index.js, and each trophy is a question asked of that description and of the running
 * totals. `f` is the game, `p` is the profile with this game already counted.
 */
export const TROPHIES = [
  { id: 'first', name: 'ON THE BOARD', blurb: 'Win a game', test: (f) => f.won },
  { id: 'ten', name: 'REGULAR', blurb: 'Win 10 games', of: 10, at: (p) => p.wins },
  { id: 'fifty', name: 'LIFER', blurb: 'Win 50 games', of: 50, at: (p) => p.wins },
  { id: 'streak3', name: 'HEATING UP', blurb: 'Win 3 in a row', of: 3, at: (p) => p.best },
  { id: 'streak7', name: 'UNBEATABLE', blurb: 'Win 7 in a row', of: 7, at: (p) => p.best },
  { id: 'shutout', name: 'BRICKED UP', blurb: 'Win without giving up a point', test: (f) => f.won && f.them === 0 && f.whole },
  { id: 'rout', name: 'MERCY RULE', blurb: 'Win by 35', test: (f) => f.won && f.us - f.them >= 35 },
  { id: 'fifty5', name: 'BASKETBALL SCORE', blurb: 'Score 50 in a game', test: (f) => f.us >= 50 },
  { id: 'comeback', name: 'NEVER IN DOUBT', blurb: 'Win after trailing by 14', test: (f) => f.won && f.trailed >= 14 },
  { id: 'walkoff', name: 'CARDIAC KIDS', blurb: 'Take the lead for good in the last 10 seconds', test: (f) => f.won && f.late },
  { id: 'overtime', name: 'FREE FOOTBALL', blurb: 'Win in overtime', test: (f) => f.won && f.ot },
  { id: 'air', name: 'BOMBS AWAY', blurb: 'Throw for 400 yards in a game', test: (f) => f.team.py >= 400 },
  { id: 'fivetd', name: 'HAND FULL', blurb: 'Throw 5 touchdowns with one man', test: (f) => f.men.pt >= 5 },
  { id: 'ground', name: 'BUS ROUTE', blurb: 'Run for 200 yards in a game', test: (f) => f.team.ry >= 200 },
  { id: 'hat', name: 'HAT TRICK', blurb: 'One man, three touchdowns', test: (f) => f.men.td >= 3 },
  { id: 'long', name: 'GONE', blurb: 'Score from 80 yards out', test: (f) => f.longest >= 80 },
  { id: 'picks', name: 'LIGHT FINGERS', blurb: 'Intercept 4 in a game', test: (f) => f.team.ic >= 4 },
  { id: 'taken', name: 'THE OTHER WAY', blurb: 'Score a touchdown on defense', test: (f) => f.team.dt >= 1 },
  { id: 'sacks', name: 'GET OFF MY LAWN', blurb: 'Sack them 3 times in a game', test: (f) => f.team.sk >= 3 },
  { id: 'clean', name: 'GOOD HANDS', blurb: 'Win a full game with no turnovers', test: (f) => f.won && f.gave === 0 && f.whole },
  { id: 'storm', name: 'MUDDER', blurb: 'Win in a storm or the snow', test: (f) => f.won && ['storm', 'snow'].includes(f.sky) },
  { id: 'hard', name: 'IT IS NOT FAIR', blurb: 'Beat the computer on BLITZ', test: (f) => f.won && f.difficulty === 'blitz' && f.cpu },
  { id: 'bowl', name: 'THE BIG ONE', blurb: 'Win a Blitz Bowl in a career', test: (f) => f.won && f.bowl },
  { id: 'playoff', name: 'JANUARY', blurb: 'Win a playoff game in a career', test: (f) => f.won && f.playoff },
  { id: 'history', name: 'IN THE BOOK', blurb: 'Break a league record in a career', test: (f) => f.record },
  { id: 'half', name: 'HALFWAY UP', blurb: 'Win 4 games in one gauntlet', test: (f) => f.rung >= 4 },
  { id: 'ghost', name: 'GHOST STORY', blurb: 'Beat a club that no longer exists', test: (f) => f.won && f.ghost },
  { id: 'legends', name: 'BETTER THAN ALL OF THEM', blurb: 'Beat the Legends', test: (f) => f.won && f.legends },
  { id: 'unhurt', name: 'NOT A SCRATCH', blurb: 'Finish a gauntlet with all three lives', test: (f) => f.gauntletWon && f.lives >= 3 },
  { id: 'daily', name: 'THREE STARS', blurb: 'Win a daily drive on the first try', test: (f) => f.stars === 3 },
  { id: 'daily3', name: 'THREE DAYS', blurb: 'Win the daily drive 3 days in a row', of: 3, at: (p, f) => f.days || 0 },
  { id: 'daily7', name: 'ALL WEEK', blurb: 'Win the daily drive 7 days in a row', of: 7, at: (p, f) => f.days || 0 },
];

const BLANK = { games: 0, wins: 0, streak: 0, best: 0, points: 0, tds: 0, got: {} };
export const profile = () => read('profile', BLANK);
export const trophyCount = () => TROPHIES.filter((t) => profile().got[t.id]).length;
export const has = (id) => !!profile().got[id];

/** Count a game and hand back whatever it won. Daily tries are not games: they win trophies, not matches. */
export function report(f, when = Date.now()) {
  const p = profile();
  if (f.whole) {
    p.games++;
    if (f.won) p.wins++;
    p.streak = f.won ? p.streak + 1 : 0;
    p.best = Math.max(p.best, p.streak);
    p.points += f.us;
    p.tds += (f.team.pt || 0) + (f.team.rt || 0) + (f.team.dt || 0);
  }
  p.got = { ...p.got };
  const fresh = TROPHIES.filter((t) => !p.got[t.id] && (t.of ? t.at(p, f) >= t.of : t.test(f, p)));
  for (const t of fresh) p.got[t.id] = when;
  write('profile', p);
  return { fresh, streak: p.streak };
}
