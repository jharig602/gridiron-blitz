import { COMMENTARY } from '../tuning.js';
import { playerMem, situation } from './memory.js';

/**
 * NARRATIVE DETECTION — the storylines running through the game.
 *
 * This is the layer that makes a touchdown in the fourth quarter of a comeback sound different
 * from a touchdown in the first quarter of a blowout. Everything here answers one question:
 * *given everything that has happened so far, what is this game ABOUT right now?*
 *
 * Each detector is a pure function of memory and situation. They return tags, not sentences —
 * the planner decides which tag to lead with and the generator decides how to word it. Adding a
 * new storyline means adding a detector to `DETECTORS` and lines that key off its tag; nothing
 * else has to change.
 *
 * A detected story carries a `heat` (how strongly it applies, 0..1) so the planner can prefer
 * the storyline that is most alive rather than whichever happens to be first in the list.
 */

/** @typedef {{ tag: string, heat: number, team?: number, player?: Object, data?: Object }} Story */

const story = (tag, heat, extra = {}) => ({ tag, heat: Math.min(1, heat), ...extra });

/**
 * Stable identity for a player across entity recycling.
 *
 * `state.offense` / `state.defense` are fixed pools repainted to whichever team has the ball, so
 * one entity object is many different players over a session. Anything that needs to remember
 * "this particular man" must key on his name, never on the entity.
 */
export const nameKey = (e) => (e?.name ? `${e.name.first} ${e.name.last}` : null);

// ---------------------------------------------------------------------------------------------
// Game-shape detectors
// ---------------------------------------------------------------------------------------------

function comeback(mem, sit) {
  if (sit.leader == null && !sit.tied) return null;
  const out = [];
  for (let t = 0; t < 2; t++) {
    const me = mem.teams[t];
    const them = mem.teams[1 - t];
    const deficitNow = them.score - me.score;
    // How far down were they at the worst point?
    const worst = them.largestLead;
    if (worst < COMMENTARY.COMEBACK_DEFICIT) continue;
    if (deficitNow > worst - COMMENTARY.COMEBACK_PROGRESS) continue;
    // They were well behind and have closed most of it.
    const closed = (worst - Math.max(0, deficitNow)) / worst;
    out.push(story('comeback', closed, { team: t, data: { previousDeficit: worst, currentDeficit: deficitNow } }));
  }
  return out;
}

function collapse(mem) {
  const out = [];
  for (let t = 0; t < 2; t++) {
    const me = mem.teams[t];
    const them = mem.teams[1 - t];
    if (me.largestLead < COMMENTARY.COLLAPSE_LEAD) continue;
    const leadNow = me.score - them.score;
    const lost = me.largestLead - leadNow;
    if (lost < COMMENTARY.COLLAPSE_LOST) continue;
    out.push(story('collapse', lost / me.largestLead, { team: t, data: { had: me.largestLead, now: leadNow } }));
  }
  return out;
}

function scoreShape(mem, sit) {
  const out = [];
  if (sit.blowout) {
    out.push(story('blowout', Math.min(1, sit.margin / 35), { team: sit.leader }));
  }
  if (sit.oneScore && sit.quarter >= 3) {
    out.push(story('nailbiter', sit.lateGame ? 1 : 0.6));
  }
  if (sit.shootout) out.push(story('shootout', Math.min(1, sit.total / 70)));
  if (sit.defensiveBattle) out.push(story('defensiveBattle', 0.7));
  if (sit.finalMinute && sit.oneScore) out.push(story('lateDrama', 1));
  if (sit.overtime) out.push(story('overtime', 1));
  return out;
}

function momentum(mem) {
  const out = [];
  for (let t = 0; t < 2; t++) {
    const m = mem.teams[t].momentum;
    if (m >= COMMENTARY.MOMENTUM_STRONG) {
      out.push(story('surging', m / 100, { team: t }));
    }
    if (mem.teams[t].unanswered >= COMMENTARY.UNANSWERED_RUN) {
      out.push(story('scoringRun', Math.min(1, mem.teams[t].unanswered / 28), {
        team: t, data: { points: mem.teams[t].unanswered },
      }));
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Player-story detectors
// ---------------------------------------------------------------------------------------------

function quarterbackStories(mem) {
  const out = [];
  for (const p of mem.players.values()) {
    if (p.role !== 'QB' || p.attempts < 3) continue;

    const badly = p.interceptions >= 2 || p.sacksTaken >= 3
      || (p.attempts >= 6 && p.completions / p.attempts < 0.4);

    // REDEMPTION beats STRUGGLING: a quarterback who threw two picks and is now driving them
    // back is the single best story a football broadcast has, and it has to outrank the
    // detector that says he is having a bad day — because both are true at once.
    const redeemed = (p.interceptions >= 1 || p.sacksTaken >= 2)
      && p.consecutiveCompletions >= COMMENTARY.REDEMPTION_STREAK;
    if (redeemed) {
      out.push(story('qbRedemption', 0.9, { player: p.ref, team: p.team, data: { ints: p.interceptions } }));
      continue;
    }
    // Not straight after he has completed one.
    if (badly && !p.consecutiveCompletions) {
      out.push(story('qbStruggling', Math.min(1, (p.interceptions * 0.4) + (p.sacksTaken * 0.2)), {
        player: p.ref, team: p.team, data: { ints: p.interceptions, sacks: p.sacksTaken },
      }));
    }
    if (p.passTD >= 3 || (p.attempts >= 6 && p.completions / p.attempts > 0.8)) {
      out.push(story('qbHot', 0.75, { player: p.ref, team: p.team, data: { td: p.passTD } }));
    }
    if (p.interceptions >= 3) {
      out.push(story('turnoverDisaster', 1, { player: p.ref, team: p.team, data: { ints: p.interceptions } }));
    }
  }
  return out;
}

function receiverStories(mem) {
  const out = [];
  for (const p of mem.players.values()) {
    if (p.role !== 'WR' && p.role !== 'RB') continue;

    if (p.drops >= 1 && p.recTD >= 1 && p.lastMistake === 'drop') {
      out.push(story('receiverRedemption', 0.85, { player: p.ref, team: p.team, data: { drops: p.drops } }));
      continue;
    }
    if (p.drops >= 2) {
      out.push(story('receiverDrops', Math.min(1, p.drops / 3), { player: p.ref, team: p.team, data: { drops: p.drops } }));
    }
    if (p.targets >= COMMENTARY.TARGET_STREAK) {
      out.push(story('repeatedTargeting', Math.min(1, p.targets / 8), {
        player: p.ref, team: p.team, data: { targets: p.targets, catches: p.catches },
      }));
    }
    if (p.recYards >= 70 || p.recTD >= 2) {
      out.push(story('receiverBigDay', 0.7, { player: p.ref, team: p.team, data: { yards: p.recYards, td: p.recTD } }));
    }
  }
  return out;
}

function runnerStories(mem) {
  const out = [];
  for (const p of mem.players.values()) {
    if (p.carries < 3) continue;
    if (p.brokenTackles >= COMMENTARY.BROKEN_TACKLE_RUN) {
      out.push(story('runnerUnstoppable', Math.min(1, p.brokenTackles / 6), {
        player: p.ref, team: p.team, data: { broken: p.brokenTackles },
      }));
    }
    if (p.rushYards >= 80) {
      out.push(story('runnerBigDay', 0.7, { player: p.ref, team: p.team, data: { yards: p.rushYards } }));
    }
    if (p.fumbles >= 2) {
      out.push(story('ballSecurity', 0.8, { player: p.ref, team: p.team, data: { fumbles: p.fumbles } }));
    }
  }
  return out;
}

function defenderStories(mem) {
  const out = [];
  for (const p of mem.players.values()) {
    if (p.sacks >= COMMENTARY.SACK_DOMINANCE) {
      out.push(story('passRusherDominant', Math.min(1, p.sacks / 4), {
        player: p.ref, team: p.team, data: { sacks: p.sacks },
      }));
    }
    if (p.ints >= 2) {
      out.push(story('ballHawk', 0.85, { player: p.ref, team: p.team, data: { ints: p.ints } }));
    }
    if (p.bigHits >= 2) {
      out.push(story('enforcer', 0.7, { player: p.ref, team: p.team, data: { hits: p.bigHits } }));
    }
  }
  // Team-level defensive dominance.
  for (let t = 0; t < 2; t++) {
    const d = mem.teams[t];
    if (d.sacksMade + d.takeaways >= COMMENTARY.DEFENSE_DOMINANCE) {
      out.push(story('defensiveDominance', 0.8, {
        team: t, data: { sacks: d.sacksMade, takeaways: d.takeaways },
      }));
    }
    if (d.turnovers >= 3) {
      out.push(story('givingItAway', Math.min(1, d.turnovers / 4), { team: t, data: { giveaways: d.turnovers } }));
    }
    if (d.fourthDownAttempts >= 2) {
      out.push(story('fourthDownAggression', 0.6, {
        team: t, data: { att: d.fourthDownAttempts, conv: d.fourthDownConversions },
      }));
    }
  }
  return out;
}

/**
 * The name gag.
 *
 * Detected as a storyline like anything else, so it inherits the machinery that already exists:
 * the per-storyline cooldown, and the rule that a story about a person only airs when that
 * person was actually in the play.
 *
 * HIGH heat, not low. The instinct is to rank a joke below real football — but at heat 0.4 it
 * sorted under every other storyline and never aired once in a full game. Rarity is already
 * guaranteed by `namesRemarked` (once per player, and only ~34 players in the league have one of
 * these names), so the gag can afford to win the moment it is available.
 *
 * The player is marked as remarked only when the line ACTUALLY AIRS — see index.js. Consuming
 * the one-shot here would burn the joke on plays where the booth said something else instead.
 */
function nameGag(mem, sit, g, summary) {
  const who = summary?.receiver || summary?.runner || summary?.intercepter
    || summary?.sacker || summary?.passer;
  if (!who?.name?.silly) return null;
  if (!mem.namesRemarked) mem.namesRemarked = new Set();
  if (mem.namesRemarked.has(nameKey(who))) return null;
  return story(who.name.silly === 'plain' ? 'plainName' : 'sillyName', 0.9, {
    player: who, team: who.team,
  });
}

/**
 * Injuries and substitutions.
 *
 * Read off the play summary rather than from memory, because both are things that HAPPENED on
 * this play — a detector that scanned memory would keep re-reporting the same injury every snap
 * until the player came back.
 */
function squadStories(mem, sit, g, summary) {
  const evs = summary?.squadEvents;
  if (!evs?.length) return [];
  const out = [];

  // AT MOST ONE OF EACH. Rotation happens in batches — nine men can be spelled on the same
  // whistle — and emitting a story per substitution both spammed the list and inflated the
  // play's importance by +3.6 for what is entirely routine bookkeeping.
  const injury = evs.find((e) => e.kind === 'injury' && e.injury === 'out')
    || evs.find((e) => e.kind === 'injury' && e.injury === 'knocked')
    || evs.find((e) => e.kind === 'injury');
  if (injury) {
    const how = { out: 'injuryOut', knocked: 'injuryBad' }[injury.injury] || 'injuryMinor';
    out.push(story(how, 0.95, {
      player: injury.player, team: injury.player?.team, data: { plays: injury.plays },
      // A hurt man is relevant to the play he was hurt on by definition, but he is rarely the
      // passer or the runner — so he fails the ordinary "was he involved" test.
      alwaysRelevant: true,
    }));
  }

  // Only worth remarking on when somebody is being RESTED. An injury sub is already covered by
  // the injury line above, and saying both is saying the same thing twice.
  const winded = evs.find((e) => e.kind === 'sub' && e.reason === 'winded');
  if (winded) {
    out.push(story('blown', 0.5, {
      player: winded.off, team: winded.off?.team, alwaysRelevant: true,
    }));
  }
  return out;
}

/**
 * Storylines that come from the SEASON, not from this game.
 *
 * `season` is the plain fact record `season/index.js` hands over — see `broadcastContext`. It is
 * null in an exhibition, and every detector here returns nothing in that case, so the booth in a
 * one-off game says exactly what it always did.
 *
 * These are the lines a real broadcast opens with and keeps returning to: what the game is worth,
 * who is hot, who owns whom, and how long it has been. None of them are knowable from a single
 * play, which is why the booth could never say any of them before.
 */
function seasonStories(mem, sit, season) {
  if (!season || !season.active) return [];
  const out = [];
  // `mem.teams` is indexed 0/1 by SIDE; the record names them home and away, in that order.
  const sides = [{ side: 0, info: season.home }, { side: 1, info: season.away }];

  // THE BUILDUP. Every season story is scaled by how far into the year we are, so the same
  // four-game winning run is worth mentioning in October and worth leading with in December. The
  // playoffs start above where the regular season ended and climb round by round.
  //
  // A story that is already the biggest thing in the game — the Blitz Bowl — is not scaled: it is
  // at the top of the scale by definition, and heat is capped at 1 anyway.
  const S = COMMENTARY.STAKES;
  const progress = season.poRound != null
    ? 1
    : Math.min(1, Math.max(0, (season.week - 1) / Math.max(1, season.weeks - 1))) ** S.RAMP;
  // 0.7x in week one up to full weight in the last week, then the playoffs are all full weight.
  const heat = (h) => h * (S.STORY_FLOOR + (1 - S.STORY_FLOOR) * progress);

  // What the game is worth. The single most important thing the booth can know — and unlike the
  // rest of these, it grows with the ROUND rather than the week.
  if (season.stakes === 'blitzbowl') {
    out.push(story('blitzBowl', 1, { data: { year: season.year, round: season.round } }));
  } else if (season.poRound != null) {
    // Every surviving round is a bigger game than the one before it.
    const depth = (season.poRound + 1) / Math.max(1, season.poRounds);
    out.push(story('playoffGame', 0.6 + 0.35 * depth, { data: { round: season.round } }));
  } else if (season.week >= season.weeks - 1) {
    out.push(story('lastWeek', 0.7, { data: { week: season.week, weeks: season.weeks } }));
  }

  for (const { side, info } of sides) {
    // A run of form, either direction. Three is where it stops being noise.
    if (info.streak >= 3) {
      out.push(story('hotStreak', heat(Math.min(0.95, 0.45 + info.streak * 0.09)), {
        team: side, data: { streak: info.streak, record: info.record },
      }));
    } else if (info.streak <= -3) {
      out.push(story('coldStreak', heat(Math.min(0.9, 0.4 + Math.abs(info.streak) * 0.09)), {
        team: side, data: { streak: Math.abs(info.streak), record: info.record },
      }));
    }

    if (info.place === 1 && season.week > 3) {
      out.push(story('topOfTable', heat(0.7), { team: side, data: { record: info.record } }));
    }

    // ON THE BUBBLE, and only late. Sitting a game outside the cut is nothing in week two and is
    // the entire story in week fifteen — this is the buildup that a flat multiplier cannot give
    // you, because it does not exist at all until the games start running out.
    if (info.backFromCut != null && info.gamesLeft != null
      && info.gamesLeft <= 4 && Math.abs(info.backFromCut) <= 1.5) {
      out.push(story('onTheBubble', heat(0.85), {
        team: side,
        data: { games: info.gamesLeft, record: info.record },
      }));
    }

    // A drought only exists if there was ever a title. Never having won one is a different thing
    // and is deliberately not called a drought.
    if (info.drought != null && info.drought >= 4) {
      // Sixty years is a bigger story than six, but most clubs are waiting for something.
      out.push(story('titleDrought', heat(Math.min(0.75, 0.4 + info.drought * 0.007)), {
        team: side, data: { years: info.drought, lastTitle: info.lastTitle },
      }));
    }
    // Plenty of clubs have won it twice since the twenties. A dynasty is two of them you can remember.
    if ((info.lately ?? info.titles) >= 2) {
      out.push(story('dynasty', heat(0.55), { team: side, data: { titles: info.titles } }));
    }
  }

  // The rivalry. Only meaningful once they have actually met more than once.
  const h = season.h2h;
  if (h && h.games >= 2) {
    const homeAhead = h.homeWins - h.awayWins;
    if (Math.abs(homeAhead) >= 2) {
      out.push(story('ownsThem', heat(Math.min(0.8, 0.4 + Math.abs(homeAhead) * 0.1)), {
        team: homeAhead > 0 ? 0 : 1,
        data: { wins: Math.max(h.homeWins, h.awayWins), games: h.games },
      }));
    }
    if (h.homeDrought >= 2 || h.awayDrought >= 2) {
      const winless = h.homeDrought >= 2 ? 0 : 1;
      out.push(story('winlessInSeries', heat(0.7), {
        team: winless, data: { games: h.homeDrought >= 2 ? h.homeDrought : h.awayDrought },
      }));
    }
    if (h.lastYear != null && h.lastWinner != null) {
      out.push(story('lastMeeting', heat(0.4), {
        team: h.lastWinner === season.home.idx ? 0 : 1, data: { year: h.lastYear },
      }));
    }
  }

  return out;
}

/**
 * A first-round pick in his first year, on a play HE just made. Like the name gag it needs to know who
 * was involved, because "that is what they drafted him for" over somebody else's catch is worse than
 * nothing, and so is saying it over his interception. Not scaled up through the year: a rookie is biggest news in week one.
 */
function rookieStories(season, summary) {
  if (!season?.active || !summary) return [];
  const out = [];
  const won = summary.yards > 3 && !summary.turnover;
  const men = [summary.intercepter, summary.sacker, ...(won ? [summary.receiver, summary.runner, summary.passer] : [])].filter(Boolean);
  [season.home, season.away].forEach((info, side) => {
    for (const r of info.rookies || []) {
      const p = men.find((x) => x.team === side && x.name?.last === r.last && x.name?.first === r.first);
      if (p && !out.length) out.push(story('rookie', r.pick <= 10 ? 0.86 : 0.72, { player: p, team: side, data: { pick: r.pick, college: r.college } }));
    }
  });
  return out;
}

/**
 * The record book, and the old men in it. A mark falling comes from the brain, which has just seen it fall
 * (`checkMarks`); the rest is about whoever made this play.
 */
function bookStories(season, summary) {
  if (!season?.active || !summary) return [];
  const out = [];
  const m = summary.mark;
  if (m) {
    const data = { count: m.v, need: m.need, what: m.need === 1 ? m.one : m.say, who: m.who, year: m.since, place: m.rank, scope: { career: 'career', season: 'single-season', game: 'single-game' }[m.kind] };
    if (m.fell && m.round) out.push(story('milestone', 0.95, { player: m.player, team: m.player.team, data: { ...data, count: m.round, what: m.say } }));
    else if (m.fell && m.rank === 1) out.push(story('recordBroken', 1, { player: m.player, team: m.player.team, data }));
    else if (m.fell) out.push(story('recordClimb', 0.9, { player: m.player, team: m.player.team, data }));
    else out.push(story('recordWatch', 0.72, { player: m.player, team: m.player.team, data }));
  }
  if (summary.yards <= 3 && !summary.sacker && !summary.intercepter) return out;
  if (summary.turnover && !summary.intercepter) return out;
  const men = summary.intercepter ? [summary.intercepter] : summary.sacker ? [summary.sacker] : [summary.receiver, summary.runner, summary.passer].filter(Boolean);
  for (const p of men) {
    const h = (season[p.team ? 'away' : 'home'].hands || []).find((x) => x.last === p.name?.last && x.first === p.name?.first);
    if (!h) continue;
    out.push(story(h.leaving ? 'lastSeason' : 'veteran', h.leaving ? 0.7 : 0.5, { player: p, team: p.team, data: { seasons: h.seasons, age: h.age, line: h.line } }));
    break;
  }
  return out;
}

const DETECTORS = [
  comeback, collapse, scoreShape, momentum,
  quarterbackStories, receiverStories, runnerStories, defenderStories,
];

/**
 * Run every detector. Returns the active stories, hottest first.
 *
 * Called once per play rather than per frame — a storyline cannot change between two frames of
 * the same play, and this walks every tracked player.
 */
export function detectStories(mem, g, summary = null) {
  const sit = situation(mem, g);
  const out = [];
  for (const d of DETECTORS) {
    const r = d(mem, sit);
    if (!r) continue;
    if (Array.isArray(r)) out.push(...r.filter(Boolean));
    else out.push(r);
  }
  // The name gag needs to know WHO was involved in this play, so it runs outside the detector
  // loop — every other detector reads only memory and the situation.
  const gag = nameGag(mem, sit, g, summary);
  if (gag) out.push(gag);
  out.push(...squadStories(mem, sit, g, summary));
  // The season record is put on memory by `brain.setSeason()` and is null in an exhibition, so
  // this contributes nothing outside a career.
  out.push(...seasonStories(mem, sit, mem.season));
  out.push(...rookieStories(mem.season, summary));
  out.push(...bookStories(mem.season, summary));

  out.sort((a, b) => b.heat - a.heat);
  return out;
}

/** Does this set of stories contain `tag`? */
export const hasStory = (stories, tag) => stories.some((s) => s.tag === tag);
export const getStory = (stories, tag) => stories.find((s) => s.tag === tag) || null;
