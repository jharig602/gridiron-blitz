import { COACH, RULES } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { ROUTES } from './formations.js';
import { cpuWits } from './settings.js';

/**
 * THE COMPUTER'S SIDELINE — what to call, and why.
 *
 * It keeps a book on the game: what each play has gained, and what the other side keeps calling on
 * which kind of down. So a play that is working gets called again, one that is not gets dropped, and
 * a person who runs the same thing every first down will find somebody waiting for it. On ROOKIE it
 * mostly ignores its own notes.
 */
export function createCoach() {
  const book = [side(), side()];
  function side() { return { plays: new Map(), run: 0, pass: 0, kinds: { run: [0, 0], pass: [0, 0] }, last: [], allowed: new Map() }; }

  const depthOf = (p) => Math.max(...(p.assign || []).map((r) => Math.max(0, ...(ROUTES[r] || []).map((w) => w.y))), 0);
  const mean = (rec, prior, weight) => ((rec?.[1] || 0) + prior * weight) / ((rec?.[0] || 0) + weight);
  const bump = (map, key, yards) => { const r = map.get(key) || [0, 0]; r[0]++; r[1] += yards; map.set(key, r); };

  function draw(pool, weight, rand) {
    const w = pool.map(weight);
    let x = rand() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }

  return {
    book,

    /** One play in the notes. `yards` is what it gained; a turnover is written down as a disaster. */
    record(team, play, defPlay, yards) {
      if (!play || play.category === 'special') return;
      const b = book[team];
      const y = clamp(yards, COACH.WORST, COACH.BEST);
      const kind = play.category === 'pass' ? 'pass' : 'run';
      b[kind]++;
      b.kinds[kind][0]++;
      b.kinds[kind][1] += y;
      bump(b.plays, play.id, y);
      b.last.push(play.id);
      if (b.last.length > 3) b.last.shift();
      if (defPlay) bump(book[1 - team].allowed, defPlay.category, y);
    },

    /** How likely this team is to throw it, on this down, going by what it has done. */
    expectPass(team, toGo, downsLeft) {
      const b = book[team];
      const habit = (b.pass + 2) / (b.run + b.pass + 4);
      const need = clamp(toGo / Math.max(1, downsLeft) / 14, 0, 1);
      return clamp(habit * 0.62 + need * 0.42, 0.08, 0.92);
    },

    passWeight({ team, bias, toGo, downsLeft, lead, secondsLeft }) {
      const b = book[team];
      let w = clamp(0.3 + (toGo / Math.max(1, downsLeft)) / 28, 0.2, 0.8);
      if (bias === 'AIR') w += 0.16;
      if (bias === 'RUN') w -= 0.16;
      // What is working. Half a dozen plays in, this is the loudest voice in his ear.
      w += clamp((mean(b.kinds.pass, 7, 4) - mean(b.kinds.run, 7, 4)) * 0.022, -0.18, 0.18) * cpuWits();
      if (secondsLeft < COACH.HURRY) {
        if (lead < 0) w = Math.max(w, 0.86);
        else if (lead > 0) w = Math.min(w, 0.28);
      }
      return clamp(w, 0.08, 0.94);
    },

    pickPlay(pool, { team, toGo, downsLeft, losY }, rand) {
      const b = book[team];
      const need = toGo / Math.max(1, downsLeft);
      return draw(pool, (p) => {
        let w = Math.exp((mean(b.plays.get(p.id), 7, 2.5) - 7) / COACH.TRUST) ** Math.min(1.3, cpuWits());
        if (p.category === 'pass') {
          const d = depthOf(p);
          if (need > 11 && d < 12) w *= 0.35;       // a checkdown does not get you there
          if (100 - losY < 14 && d > 22) w *= 0.3;  // and there is no room for a bomb down here
        }
        if (b.last.includes(p.id)) w *= COACH.REPEAT;
        return w;
      }, rand);
    },

    /** Which kind of defense: guess the call, then play what stops it — unless it has been getting burned. */
    pickScheme({ team, bias, toGo, downsLeft }, rand) {
      const pass = this.expectPass(1 - team, toGo, downsLeft);
      const mine = book[team].allowed;
      const cost = (cat) => Math.exp((8 - mean(mine.get(cat), 8, 3)) / COACH.TRUST);
      const w = {
        zone: (0.25 + pass * 0.95) * cost('zone'),
        man: 0.55 * cost('man'),
        blitz: (0.25 + (1 - pass) * 0.75) * cost('blitz') * (bias === 'BLITZ' ? 1.7 : 1),
      };
      return draw(['zone', 'man', 'blitz'], (k) => w[k], rand);
    },

    /** Fourth down. True to go for it. */
    goForIt({ toGo, losY, lead, secondsLeft }) {
      if (toGo <= RULES.CPU_GO_FOR_IT) return true;
      if (lead < 0 && secondsLeft < COACH.DESPERATE) return !(lead >= -3 && losY > 60);
      return losY > 55 && toGo <= COACH.NO_MANS_LAND;
    },
  };
}
