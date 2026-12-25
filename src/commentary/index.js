import { numbers } from './postgame.js';
import { COMMENTARY, HIT } from '../tuning.js';
import {
  createMemory, playerMem, remember, useCallback, shiftMomentum, decayMomentum,
  updateScoring, situation,
} from './memory.js';
import { beginSummary, finishSummary, describeSummary } from './events.js';
import { detectStories, nameKey } from './narrative.js';
import { scorePlay } from './importance.js';
import { planPostPlay, planLive } from './planner.js';
import { generate, describeIntent, resetHistory, adultLevel } from './generator.js';
import { createBanter } from './banter.js';
import { nameRoster, tickNaming, resetNaming, mention } from './naming.js';

/**
 * THE COMMENTARY MANAGER — the one thing the game talks to.
 *
 * The pipeline, in order:
 *
 *   game events -> observer -> memory -> narrative -> importance -> planner -> generator -> booth
 *
 * `main.js` only ever calls the observe* functions below and `endPlay()`. It never reaches into
 * memory or the detectors, and nothing in here ever writes to game state. That separation is the
 * design rule: the engine decides what happened, this decides what is interesting about it, and
 * the generator decides how to say it.
 *
 * Two output paths, deliberately different:
 *   - LIVE calls fire mid-play, the instant something happens. Short, loud, no analysis.
 *   - POST-PLAY commentary runs at the whistle, with the full pipeline behind it.
 */

export function createCommentary(speak) {
  const mem = createMemory();
  const banter = createBanter(mem);
  let summary = null;
  let plays = 0;
  let lastStories = [];
  let debug = false;
  const log = [];

  /** Everything the debug panel wants to know about the most recent play. */
  const lastTrace = { text: null };

  /** Injuries and substitutions waiting to be worked into the next post-play call. */
  const pendingSquad = [];

  function reset() {
    const fresh = createMemory();
    Object.assign(mem, fresh);
    mem.players = fresh.players;
    mem.moments = fresh.moments;
    mem.recent = fresh.recent;
    summary = null;
    plays = 0;
    lastStories = [];
    log.length = 0;
    banter.reset();
    // NOTE: the delivered-line history is deliberately NOT reset. The goal is several games
    // without hearing a repeat, and clearing it at kickoff can only ever promise freshness
    // within one game. `resetHistory()` exists for tests that need a clean slate.
    resetNaming();
  }

  /**
   * Tell the booth what this game is worth in the wider story.
   *
   * `ctx` is the plain record from `season/broadcastContext()`, or null for an exhibition. Call it
   * AFTER `reset()` — the reset deliberately clears it, so a career game followed by a quick game
   * cannot leave the booth talking about a title race that this game has nothing to do with.
   */
  function setSeason(ctx) {
    mem.season = ctx && ctx.active ? ctx : null;
    return mem.season;
  }

  // -------------------------------------------------------------------------------------------
  // Observation. Called from main.js at the existing event seams.
  // -------------------------------------------------------------------------------------------

  /** A play is about to run. */
  function beginPlay(g) {
    plays++;
    mem.plays = plays;
    mem.quarter = g.quarter;
    mem.clock = g.clock;
    if (mem.drive?.team !== g.possession) mem.drive = { team: g.possession, plays: 0, yards: 0, start: g.losY };
    summary = beginSummary(g, plays);
    summary.playType = kindOf(g.playCall);
    return summary;
  }

  const kindOf = (play) => {
    if (!play) return 'other';
    if (play.kind === 'pass') return 'pass';
    if (play.kind === 'punt') return 'punt';
    if (play.kind === 'fg') return 'kick';
    return 'run';
  };

  /** The quarterback let go of it. */
  function observeThrow(passer, target) {
    if (!summary) return;
    summary.playType = 'pass';
    summary.passer = passer;
    summary.receiver = target;
    const p = playerMem(mem, passer);
    if (p) p.attempts++;
    const r = playerMem(mem, target);
    if (r) r.targets++;
  }

  function observeCatch(by, contested) {
    if (!summary) return;
    summary.receiver = by;
    summary.contested = !!contested;
    const r = playerMem(mem, by);
    if (r) r.catches++;
    const p = summary.passer && playerMem(mem, summary.passer);
    if (p) {
      p.completions++;
      p.consecutiveCompletions++;
      p.consecutiveIncompletions = 0;
    }
    if (contested) remember(mem, 'contested', { player: by, team: by.team, weight: 1.5 });
  }

  function observeDrop(by) {
    if (!summary) return;
    summary.dropped = true;
    summary.receiver = by;
    summary.result = 'incomplete';
    const r = playerMem(mem, by);
    if (r) {
      r.drops++;
      r.lastMistake = 'drop';
      r.lastMistakeAt = plays;
    }
    remember(mem, 'drop', { player: by, team: by.team, weight: 2.2 });
    incomplete();
  }

  function observeIncomplete(brokenUpBy) {
    if (!summary) return;
    summary.result = 'incomplete';
    summary.brokenUpBy = brokenUpBy || null;
    incomplete();
    if (brokenUpBy) shiftMomentum(mem, brokenUpBy.team, 3);
  }

  function incomplete() {
    const p = summary.passer && playerMem(mem, summary.passer);
    if (p) {
      p.consecutiveIncompletions++;
      p.consecutiveCompletions = 0;
    }
  }

  function observeInterception(by) {
    if (!summary) return;
    summary.result = 'interception';
    summary.turnover = true;
    summary.intercepter = by;
    const d = playerMem(mem, by);
    if (d) d.ints++;
    const p = summary.passer && playerMem(mem, summary.passer);
    if (p) {
      p.interceptions++;
      p.consecutiveCompletions = 0;
      p.lastMistake = 'interception';
      p.lastMistakeAt = plays;
    }
    mem.giveaways.push({ kind: 'int', team: 1 - by.team, by: d, from: p || null, quarter: mem.quarter });
    mem.teams[by.team].takeaways++;
    mem.teams[1 - by.team].turnovers++;
    shiftMomentum(mem, by.team, 20);
    remember(mem, 'interception', { player: summary.passer, team: by.team, weight: 3 });
    live('intercept', { player: by, team: by.team });
  }

  function observeFumble(by, forcedBy) {
    if (!summary) return;
    summary.result = 'fumble';
    summary.fumbler = by;
    const r = playerMem(mem, by);
    if (r) {
      r.fumbles++;
      r.lastMistake = 'fumble';
      r.lastMistakeAt = plays;
    }
    if (forcedBy) {
      const f = playerMem(mem, forcedBy);
      if (f) f.forcedFumbles++;
      shiftMomentum(mem, forcedBy.team, 14);
    }
    mem.giveaways.push({ kind: 'fumble', lost: false, team: by.team, by: forcedBy ? playerMem(mem, forcedBy) : null, from: r, quarter: mem.quarter });
    remember(mem, 'fumble', { player: by, team: by.team, weight: 2.6 });
    live('fumble', { player: by, team: by.team });
  }

  /** Who came out of the pile with it. Only a ball the OTHER side falls on is a turnover. */
  function observeRecovery(by) {
    const last = mem.giveaways[mem.giveaways.length - 1];
    if (!summary || !last || last.kind !== 'fumble' || last.team === by.team || last.lost) return;
    last.lost = true;
    summary.turnover = true;
    mem.teams[by.team].takeaways++;
    mem.teams[1 - by.team].turnovers++;
    shiftMomentum(mem, by.team, 12);
  }

  /** A shot after the whistle. Costs nothing, helps nobody, remembered by everybody. */
  function observeLateHit(by, on) {
    const h = playerMem(mem, by);
    if (h) h.lateHits = (h.lateHits || 0) + 1;
    remember(mem, 'lateHit', { player: by, team: by.team, weight: 1.8, on });
  }

  function observeSack(sacker, qb, yards) {
    if (!summary) return;
    summary.result = 'sack';
    summary.sacker = sacker;
    summary.passer = summary.passer || qb;
    summary.yards = yards ?? summary.yards;
    if (sacker) {
      const d = playerMem(mem, sacker);
      if (d) d.sacks++;
      mem.teams[sacker.team].sacksMade++;
      shiftMomentum(mem, sacker.team, 7);
      remember(mem, 'sack', { player: sacker, team: sacker.team, weight: 1.8 });
    }
    if (qb) {
      const p = playerMem(mem, qb);
      if (p) p.sacksTaken++;
      mem.teams[qb.team].sacksAllowed++;
    }
    live('sack', { player: sacker, team: sacker?.team });
  }

  /**
   * Who was carrying it. Called at the whistle with the ball carrier, so a run always has a
   * subject — and on a completed pass the receiver keeps the credit rather than being
   * overwritten by the fact that he then ran with it.
   */
  function observeRun(runner) {
    if (!summary || !runner) return;
    // A quarterback who never threw it is a runner, and those are rushing yards.
    if (summary.playType === 'pass' && (summary.passer || summary.receiver)) {
      summary.receiver = summary.receiver || runner;
      return;
    }
    summary.playType = 'run';
    summary.runner = summary.runner || runner;
  }

  function observeHit(ev) {
    if (!summary) return;
    if (ev.force > summary.biggestHit) {
      summary.biggestHit = ev.force;
      summary.bigHitBy = ev.hitter;
    }
    if (ev.big && ev.hitter) {
      const h = playerMem(mem, ev.hitter);
      if (h) h.bigHits++;
      mem.teams[ev.hitter.team].bigHits++;
      remember(mem, 'bigHit', { player: ev.hitter, team: ev.hitter.team, weight: ev.monster ? 2.4 : 1.6 });
      live(ev.monster ? 'monsterHit' : 'bigHit', { player: ev.hitter, team: ev.hitter.team });
    }
  }

  function observeBrokenTackle(runner) {
    if (!summary) return;
    summary.brokenTackles++;
    const r = playerMem(mem, runner);
    if (r) r.brokenTackles++;
  }

  /**
   * Somebody got hurt. Remembered with real weight — an injury is the kind of thing a booth
   * refers back to for the rest of the afternoon.
   */
  function observeInjury(player, injury, plays) {
    pendingSquad.push({ kind: 'injury', player, injury, plays });
    remember(mem, 'injury', {
      player, team: player?.team, weight: injury === 'out' ? 5 : injury === 'knocked' ? 3 : 1.8,
    });
    if (player?.team != null) shiftMomentum(mem, 1 - player.team, injury === 'out' ? 9 : injury === 'knocked' ? 6 : 3);
  }

  /** A fresh body coming on. */
  function observeSub(on, off, reason) {
    pendingSquad.push({ kind: 'sub', on, off, reason });
  }

  function observeTackle(tackler) {
    if (!summary || !tackler) return;
    summary.tacklers.push(tackler);
    const d = playerMem(mem, tackler);
    if (d) d.tackles++;
  }

  function observeScore(team, points, kind) {
    updateScoring(mem, team, points);
    logScore(team, points, kind);
    const t = mem.teams[team];
    if (kind === 'td') t.touchdowns++;
    if (kind === 'fg') t.fieldGoals++;
    shiftMomentum(mem, team, kind === 'td' ? 25 : 12);
    if (summary) {
      summary.scoringPlay = true;
      if (kind === 'td') summary.result = 'touchdown';
      if (kind === 'fg') summary.result = 'field_goal';
      if (kind === 'safety') summary.result = 'safety';
    }
    remember(mem, 'touchdown', { team, player: summary?.runner || summary?.receiver, weight: 2 });
    if (kind === 'td') live('touchdown', { team });
  }

  /** The scoring summary: one line per score, with names copied off the bodies while they are still his. */
  function logScore(team, points, kind) {
    const s = summary;
    const def = s && team !== s.offense;
    const scorer = !s || kind !== 'td' ? null : def ? s.intercepter : s.playType === 'pass' ? s.receiver : s.runner;
    mem.scores.push({
      team, kind, points, quarter: mem.quarter, clock: Math.round(mem.clock),
      scorer: scorer ? playerMem(mem, scorer) : null,
      passer: s && kind === 'td' && !def && s.playType === 'pass' && s.passer ? playerMem(mem, s.passer) : null,
      how: kind !== 'td' ? kind : def ? 'return' : s?.playType === 'pass' ? 'pass' : 'run',
      yards: s && !def ? Math.max(1, Math.round(100 - s.yardLine)) : 0,
      after: [mem.teams[0].score, mem.teams[1].score],
    });
  }

  /**
   * An extra point. Points only — no momentum swing, no remembered moment, no play summary: it is
   * the end of the touchdown, not an event of its own. It used to go unobserved entirely, so the
   * booth's running score lagged the real one by a point a touchdown and every tie and lead change
   * it detected was off by the kicks.
   */
  function observeExtraPoint(team, points) {
    updateScoring(mem, team, points);
    const last = mem.scores[mem.scores.length - 1];
    if (last && last.team === team) last.after = [mem.teams[0].score, mem.teams[1].score];
  }

  function observeMissedKick(team) {
    if (summary) summary.result = 'missed_field_goal';
    remember(mem, 'missedKick', { team, weight: 2 });
    shiftMomentum(mem, 1 - team, 8);
  }

  function observePunt(team) {
    if (summary) {
      summary.result = 'punt';
      summary.playType = 'punt';
    }
    mem.teams[team].punts++;
  }

  function observeTurnoverOnDowns(team) {
    if (summary) {
      summary.result = 'turnover_on_downs';
      summary.turnover = true;
    }
    mem.teams[team].turnovers++;
    shiftMomentum(mem, 1 - team, 15);
  }

  function observeFourthDown(team, converted) {
    mem.teams[team].fourthDownAttempts++;
    if (converted) {
      mem.teams[team].fourthDownConversions++;
      shiftMomentum(mem, team, 10);
    }
  }

  // -------------------------------------------------------------------------------------------
  // Output
  // -------------------------------------------------------------------------------------------

  /** An immediate call, mid-play. Short, loud, no analysis — the whistle hasn't blown yet. */
  function live(kind, ctx = {}) {
    const intent = planLive(kind, ctx);
    speak({ live: true, kind, intent, importance: intent.importance });
  }

  /**
   * The whistle. Runs the full pipeline and delivers whatever it decides is worth saying,
   * or nothing at all.
   */
  function endPlay(g, endY, teams) {
    if (!summary) return null;
    finishSummary(summary, g, endY);

    // Yardage into the season totals, once, from the authoritative number.
    const t = mem.teams[summary.offense];
    if (summary.playType === 'run') t.rushYards += summary.yards;
    if (summary.playType === 'pass' && summary.result !== 'incomplete') t.passYards += summary.yards;
    creditYards(summary);
    if (summary.playType === 'run') t.runs++;
    if (summary.playType === 'pass' || summary.result === 'sack') t.passes++;
    if (mem.drive?.team === summary.offense) {
      mem.drive.plays++;
      if (summary.result !== 'incomplete' && !summary.turnover) mem.drive.yards += summary.yards;
    }
    banter.settle(summary);

    if (summary.wasFourthDown) observeFourthDown(summary.offense, summary.convertedFirstDown);
    if (summary.convertedFirstDown && summary.yards >= 20) {
      shiftMomentum(mem, summary.offense, 6);
    } else if (summary.convertedFirstDown) {
      shiftMomentum(mem, summary.offense, 2);
    }

    // Fold anything the squad reported into the summary, so the pipeline treats an injury or a
    // substitution as part of the play rather than as a separate announcement bolted on.
    if (pendingSquad.length) {
      summary.squadEvents = pendingSquad.slice();
      pendingSquad.length = 0;
    }

    summary.mark = checkMarks(summary);

    const sit = situation(mem, g);
    const stories = detectStories(mem, g, summary);
    lastStories = stories;
    const { score, factors } = scorePlay(summary, mem, stories, sit);

    const intent = planPostPlay(summary, mem, stories, sit, score);
    let out = null;
    if (intent) {
      out = generate(intent, teams);
      if (intent.callback) useCallback(mem, intent.callback);
      // The name gag is one-shot per player, and the shot is spent only when it actually airs.
      // Marking it in the detector burned the joke on plays where the booth said something else.
      const airedId = out?.answer?.id;
      if (airedId === 'sillyName' || airedId === 'plainName') {
        const s = stories.find((x) => x.tag === airedId);
        if (s?.player) {
          if (!mem.namesRemarked) mem.namesRemarked = new Set();
          mem.namesRemarked.add(nameKey(s.player));
        }
      }
      if (out) speak({ live: false, intent, importance: score, lines: out });
    }

    // Debug record. Written whether or not anything was said — WHY the booth stayed quiet is
    // as useful as what it chose to say.
    const trace = {
      play: describeSummary(summary),
      importance: score,
      factors,
      stories: stories.map((s) => `${s.tag}(${s.heat.toFixed(2)})`),
      momentum: [Math.round(mem.teams[0].momentum), Math.round(mem.teams[1].momentum)],
      intent: intent ? `${intent.category} / ${intent.emotion} / lead=${intent.leadStory || '-'}` : null,
      said: out ? [out.lead?.text, out.answer?.text].filter(Boolean) : null,
      skipped: intent ? null : `importance ${score} below floor ${COMMENTARY.SILENCE_FLOOR}`,
      facts: debug && intent ? describeIntent(intent, teams) : undefined,
    };
    lastTrace.text = trace;
    log.push(trace);
    if (log.length > 60) log.shift();
    if (debug) console.log('[commentary]', trace);

    mem.recent.push({ importance: score, result: summary.result, offense: summary.offense });
    if (mem.recent.length > 12) mem.recent.shift();

    summary = null;
    return out;
  }

  let fell = null;

  /**
   * Did anybody on this play just pass somebody in the record book? Each mark falls once. The best of them is
   * what the play is about; an outright record is also handed to the game, to put on the screen.
   */
  function checkMarks(s) {
    const c = mem.season;
    if (!c) return null;
    mem.marks ??= new Set();
    let best = null;
    for (const e of new Set([s.passer, s.receiver, s.runner, s.sacker, s.intercepter, ...s.tacklers])) {
      const p = e?.name && playerMem(mem, e);
      if (!p) continue;
      const did = numbers(p);
      const his = (c[e.team ? 'away' : 'home'].reach || []).filter((m) => m.last === e.name.last && m.first === e.name.first);
      for (const m of [...his, ...(c.gameRecords || [])]) {
        const v = Math.round(m.have + (did[m.cat] || 0));
        const key = `${e.team}-${e.name.last}-${m.kind}-${m.cat}`;
        if (v <= m.goal) {
          if (m.kind !== 'game' && m.kind !== 'round' && !best && m.goal + 1 - v <= (/yards/.test(m.say) ? 45 : 1)) best = { ...m, v, need: m.goal + 1 - v, player: e, fell: false };
          continue;
        }
        if (mem.marks.has(key)) continue;
        mem.marks.add(key);
        const mark = { ...m, v, player: e, fell: true, name: `${e.name.first} ${e.name.last}` };
        if (!best?.fell || size(mark) > size(best)) best = mark;
      }
    }
    if (best?.fell && (best.rank === 1 || best.round)) fell = best;
    if (best?.fell && best.rank === 1) { remember(mem, 'record', { player: best.player, team: best.player.team, weight: 5 }); }
    return best;
  }
  const size = (m) => (m.rank === 1 ? 10 : 0) + { career: 3, season: 2, game: 1, round: 5 }[m.kind] - m.rank / 20;
  /** The record that has just fallen, once. */
  const takeRecord = () => { const m = fell; fell = null; return m; };

  function creditYards(s) {
    if (s.result === 'incomplete' || s.turnover) return;
    if (s.playType === 'run' && s.runner) {
      const r = playerMem(mem, s.runner);
      if (r) {
        r.carries++;
        r.rushYards += s.yards;
        r.longestRun = Math.max(r.longestRun, s.yards);
        if (s.result === 'touchdown') r.rushTD++;
      }
    }
    if (s.playType === 'pass' && s.receiver) {
      const r = playerMem(mem, s.receiver);
      if (r) {
        r.recYards += s.yards;
        r.longestCatch = Math.max(r.longestCatch, s.yards);
        if (s.result === 'touchdown') r.recTD++;
      }
      const p = s.passer && playerMem(mem, s.passer);
      if (p) {
        p.passYards += s.yards;
        if (s.result === 'touchdown') p.passTD++;
      }
    }
  }

  /** Something to talk about while nothing is happening, or null: [{ seat, text }, ...]. */
  const chat = (g, teams, opening) => banter.next(g, teams, adultLevel(), opening);

  /** The two of them signing off. `facts` comes from postgame.js. */
  const signOff = (facts) => banter.wrap(facts, adultLevel());

  function tick(dt) {
    decayMomentum(mem, dt);
    tickNaming(dt);
  }

  return {
    mem,
    reset,
    setSeason,
    season: () => mem.season,
    takeRecord,
    /** A game picked up near its end: the score is already this. */
    catchUp(score) { score.forEach((n, i) => { mem.teams[i].score = n; }); mem.leader = score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1; mem.quarter = 4; },
    checkMarks,
    beginPlay,
    endPlay,
    chat,
    signOff,
    /** What he has done today, for a call that wants to say so. */
    player: (e) => (e?.name ? playerMem(mem, e) : null),
    tick,
    nameRoster,
    observeThrow, observeCatch, observeDrop, observeIncomplete, observeInterception,
    observeFumble, observeRecovery, observeLateHit, observeSack, observeRun, observeHit, observeBrokenTackle, observeTackle,
    observeScore, observeExtraPoint, observeMissedKick, observePunt, observeTurnoverOnDowns,
    observeInjury, observeSub,
    live,
    stories: () => lastStories,
    trace: () => lastTrace.text,
    history: () => log.slice(),
    // Tests need a clean line history; normal play deliberately keeps it across games.
    resetLineHistory: resetHistory,
    setDebug: (v) => { debug = v ?? !debug; return debug; },
    isDebug: () => debug,
    mention,
  };
}
