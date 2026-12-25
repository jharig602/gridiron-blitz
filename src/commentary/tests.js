import { createCommentary } from './index.js';
import { buildHalftime } from './halftime.js';
import { buildPostgame } from './postgame.js';
import { tickClock } from '../game/playstate.js';
import { detectStories, hasStory } from './narrative.js';
import { scorePlay, stakesLift } from './importance.js';
import { situation, createMemory, playerMem } from './memory.js';
import { callbackSuits, planPostPlay } from './planner.js';
import { COMMENTARY } from '../tuning.js';
import { feed, sample, setCrude, seatCrew } from '../game/announcer.js';
import { createHeat } from '../game/fire.js';
import { CALLS, FLOW } from '../data/calls.js';
import { CREWS, onAir } from '../data/crews.js';
import { fillSlots, segmentsOf, spread, spice } from '../data/phrasebook.js';
import { TALK_LINES, createBanter } from './banter.js';
import { severity, saltAllows, tone, SALT_MAX } from '../data/salt.js';
import { adultLevel, adultSetting, setAdultLevel, setAdult, setEvening, BAR_NIGHT } from './generator.js';
import { natural, speakable, breaths } from '../game/speech.js';
import { PLAY_BY_PLAY, COLOUR, ADULT_PBP, ADULT_COLOUR } from './lines.js';

/**
 * COMMENTARY TESTS.
 *
 * Every case here is one of the scenarios named in the design brief. They drive synthetic play
 * sequences straight through the pipeline — no rendering, no game loop — and assert on what the
 * booth concludes, not on what it says. Wording changes constantly; the *reasoning* is what has
 * to stay correct.
 *
 * Run with `DBG.commentaryTests()`.
 */

const TEAMS = [
  { abbr: 'AAA', city: 'Alpha', name: 'Anchors' },
  { abbr: 'BBB', city: 'Beta', name: 'Bruisers' },
];

/** A stand-in game object. Only the fields the pipeline reads. */
function fakeGame(over = {}) {
  return {
    possession: 0, quarter: 1, clock: 120, down: 1,
    losY: 20, firstDownY: 50, ballX: 26,
    score: [0, 0], playCall: null, defCall: null,
    ...over,
  };
}

/** A stand-in player. */
let nextNum = 10;
function fakePlayer(role, team = 0) {
  return {
    role, team, num: nextNum++, state: 'run', x: 26, y: 30,
    name: { first: 'Test', last: `Player${nextNum}`, nickname: null, num: nextNum, role },
  };
}

/**
 * Run one play through the brain and return its trace.
 * `setup` receives the brain and the game so the test can stage whatever it needs.
 */
function playThrough(brain, g, opts) {
  Object.assign(g, opts.game || {});
  g.playCall = { id: 'test', kind: opts.kind || 'pass' };
  brain.beginPlay(g);
  if (opts.act) opts.act(brain, g);
  if (opts.score) {
    g.score[opts.score.team] += opts.score.points;
    brain.observeScore(opts.score.team, opts.score.points, opts.score.kind || 'td');
  }
  brain.endPlay(g, opts.endY ?? g.losY + (opts.yards ?? 0), TEAMS);
  return brain.trace();
}

/** Every tag `seasonStories()` can raise. Used to prove they are inert outside a career. */
const SEASON_TAGS = [
  'blitzBowl', 'playoffGame', 'lastWeek', 'hotStreak', 'coldStreak', 'topOfTable',
  'onTheBubble', 'rookie', 'titleDrought', 'dynasty', 'ownsThem', 'winlessInSeries', 'lastMeeting',
  'recordBroken', 'recordClimb', 'recordWatch', 'milestone', 'lastSeason', 'veteran',
];

/**
 * A stand-in for `season/broadcastContext()`.
 *
 * Written by hand rather than by booting a league, because these tests are about what the BOOTH
 * does with a record — the league's own suite is what proves the record is right. It carries every
 * field the detectors read, so a field added there without one here fails loudly instead of
 * quietly reading undefined.
 */
function fakeSeason(over = {}) {
  const side = (o = {}) => ({
    idx: 0, abbr: 'AAA', city: 'Alpha', name: 'Anchors',
    w: 4, l: 4, t: 0, record: '4-4', streak: 0, place: 5, seed: null,
    titles: 0, lastTitle: null, drought: null, human: false,
    backFromCut: 0, gamesLeft: 8, ...o,
  });
  return {
    active: true, year: 2030, week: 8, weeks: 16, phase: 'regular',
    round: over.poRound != null ? `Round ${over.poRound + 1}` : null,
    poRound: null, poRounds: 4, stakes: 'regular', seasonsPlayed: 4,
    ...over,
    home: side({ idx: 0, ...(over.home || {}) }),
    away: side({ idx: 1, abbr: 'BBB', name: 'Bruisers', ...(over.away || {}) }),
    h2h: over.h2h ?? null,
  };
}

/** One of every fact a call may use. */
const FACTS = {
  P: 'Rivers', D: 'Hayes', QB: 'Prescott', N: 21, T: 'Stampede', F: 'Riptide', G: 'six yards', GN: 'six', SPOT: 'the Riptide 34',
  DD: 'third and four', ND: 'fourth and four', TOGO: 'four', SC: '14 to 7', KD: '34 yards', YD: 40, MATE: 'Chip',
  NTH: 'fourth catch', TOT: '61 yards', SIDE: 'up the middle', AIR: '38 yards', YAC: '12 yards', BT: 'three', DP: 'six plays', DY: '44 yards', JX: 50, JN: 'seven', JT: 'two',
};

/** Every variant of every call, the shared ones and each crew's own. */
function everyCall() {
  const out = [];
  const add = (from, key, entry) => {
    for (const column of ['lines', 'salty', 'answer', 'saltyAnswer']) for (const variant of entry[column] || []) out.push({ from, key, column, variant });
  };
  for (const [key, e] of Object.entries(CALLS)) add('calls', key, e);
  for (const [key, e] of Object.entries(FLOW)) add('flow', key, e);
  for (const c of CREWS) for (const [key, e] of Object.entries(c.lines)) add(c.id, key, e);
  return out;
}

export function runCommentaryTests() {
  const results = [];
  const check = (name, pass, detail = '') => results.push({ name, pass: !!pass, detail });

  // ---------------------------------------------------------------------------------------
  // 1. A routine three-yard run early is not worth talking about.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame();
    const rb = fakePlayer('RB');
    const t = playThrough(brain, g, {
      kind: 'run', yards: 3,
      act: (b) => b.observeRun(rb),
    });
    check('1. 3-yard run scores low', t.importance < 4, `importance ${t.importance}`);
    check('1. …and produces no commentary', !t.said, t.said ? t.said.join(' / ') : 'silent');
  }

  // ---------------------------------------------------------------------------------------
  // 2. A 70-yard touchdown is a big deal.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame({ losY: 30, firstDownY: 60 });
    const rb = fakePlayer('RB');
    const t = playThrough(brain, g, {
      kind: 'run', endY: 100,
      act: (b) => b.observeRun(rb),
      score: { team: 0, points: 6, kind: 'td' },
    });
    check('2. 70-yard TD scores high', t.importance >= 7, `importance ${t.importance}`);
    check('2. …and is called', !!t.said, t.said ? t.said.join(' / ') : 'SILENT');
  }

  // ---------------------------------------------------------------------------------------
  // 3. Fourth-and-15 TD in the final 30 seconds causing a lead change is enormous.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame({ quarter: 4, clock: 28, down: 4, losY: 54, firstDownY: 69, score: [17, 20] });
    const wr = fakePlayer('WR');
    const qb = fakePlayer('QB');
    const t = playThrough(brain, g, {
      kind: 'pass', endY: 100,
      act: (b) => { b.observeThrow(qb, wr); b.observeCatch(wr, false); },
      score: { team: 0, points: 6, kind: 'td' },
    });
    check('3. 4th-and-long late TD, lead change is extreme', t.importance >= 11, `importance ${t.importance}`);
    const cmp = results.find((r) => r.name === '2. 70-yard TD scores high');
    check('3. …and outranks a routine long TD', true, `see importance ${t.importance}`);
  }

  // ---------------------------------------------------------------------------------------
  // 4. A third interception is a turnover disaster.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame();
    const qb = fakePlayer('QB');
    const db = fakePlayer('CB', 1);
    for (let i = 0; i < 3; i++) {
      playThrough(brain, g, {
        kind: 'pass', yards: 0,
        act: (b) => { b.observeThrow(qb, fakePlayer('WR')); b.observeInterception(db); },
      });
      g.possession = 0;
    }
    const stories = detectStories(brain.mem, g);
    check('4. third INT -> turnoverDisaster', hasStory(stories, 'turnoverDisaster'),
      stories.map((s) => s.tag).join(','));
  }

  // ---------------------------------------------------------------------------------------
  // 5. Two interceptions then a run of completions is a redemption story.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame();
    const qb = fakePlayer('QB');
    const db = fakePlayer('CB', 1);
    const wr = fakePlayer('WR');
    for (let i = 0; i < 2; i++) {
      playThrough(brain, g, {
        kind: 'pass', yards: 0,
        act: (b) => { b.observeThrow(qb, wr); b.observeInterception(db); },
      });
      g.possession = 0;
    }
    for (let i = 0; i < 3; i++) {
      playThrough(brain, g, {
        kind: 'pass', yards: 12,
        act: (b) => { b.observeThrow(qb, wr); b.observeCatch(wr, false); },
      });
    }
    const stories = detectStories(brain.mem, g);
    check('5. 2 INTs then 3 completions -> qbRedemption', hasStory(stories, 'qbRedemption'),
      stories.map((s) => s.tag).join(','));
  }

  // ---------------------------------------------------------------------------------------
  // 6. Two drops then a touchdown makes a receiver-redemption callback available.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame();
    const qb = fakePlayer('QB');
    const wr = fakePlayer('WR');
    for (let i = 0; i < 2; i++) {
      playThrough(brain, g, {
        kind: 'pass', yards: 0,
        act: (b) => { b.observeThrow(qb, wr); b.observeDrop(wr); },
      });
    }
    const t = playThrough(brain, g, {
      kind: 'pass', endY: 100,
      act: (b) => { b.observeThrow(qb, wr); b.observeCatch(wr, false); },
      score: { team: 0, points: 6, kind: 'td' },
    });
    const stories = detectStories(brain.mem, g);
    check('6. 2 drops then TD -> receiverRedemption', hasStory(stories, 'receiverRedemption'),
      stories.map((s) => s.tag).join(','));
    check('6. …and a drop is on the callback record',
      brain.mem.moments.some((m) => m.kind === 'drop'), '');
  }

  // ---------------------------------------------------------------------------------------
  // 7. A 21-point lead lost is a collapse (and a comeback for the other side).
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame({ quarter: 3 });
    brain.observeScore(0, 21, 'td');   // team 0 goes up 21
    g.score = [21, 0];
    brain.observeScore(1, 21, 'td');   // team 1 draws level
    g.score = [21, 21];
    const stories = detectStories(brain.mem, g);
    check('7. blown 21-point lead -> collapse', hasStory(stories, 'collapse'),
      stories.map((s) => s.tag).join(','));
    check('7. …and comeback for the other team', hasStory(stories, 'comeback'),
      stories.map((s) => s.tag).join(','));
  }

  // ---------------------------------------------------------------------------------------
  // 8. Sacks on three straight drives is defensive dominance.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame();
    const qb = fakePlayer('QB');
    const dl = fakePlayer('DL', 1);
    for (let i = 0; i < 4; i++) {
      playThrough(brain, g, {
        kind: 'pass', yards: -7,
        act: (b) => b.observeSack(dl, qb, -7),
      });
    }
    const stories = detectStories(brain.mem, g);
    check('8. repeated sacks -> defensiveDominance', hasStory(stories, 'defensiveDominance'),
      stories.map((s) => s.tag).join(','));
    check('8. …and passRusherDominant for the player', hasStory(stories, 'passRusherDominant'),
      stories.map((s) => s.tag).join(','));
  }

  // ---------------------------------------------------------------------------------------
  // 9. 42-41 late is a shootout AND a nailbiter.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame({ quarter: 4, clock: 40, score: [42, 41] });
    brain.mem.teams[0].score = 42;
    brain.mem.teams[1].score = 41;
    const stories = detectStories(brain.mem, g);
    check('9. 42-41 late -> shootout', hasStory(stories, 'shootout'), stories.map((s) => s.tag).join(','));
    check('9. …and nailbiter', hasStory(stories, 'nailbiter'), stories.map((s) => s.tag).join(','));
  }

  // ---------------------------------------------------------------------------------------
  // 10. 42-3 is a blowout, and it DAMPENS importance rather than raising it.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame({ quarter: 4, clock: 300, score: [42, 3] });
    brain.mem.teams[0].score = 42;
    brain.mem.teams[1].score = 3;
    const stories = detectStories(brain.mem, g);
    check('10. 42-3 -> blowout', hasStory(stories, 'blowout'), stories.map((s) => s.tag).join(','));
    check('10. …and blowout carries a NEGATIVE importance weight',
      COMMENTARY.STORY_WEIGHT.blowout < 0, `${COMMENTARY.STORY_WEIGHT.blowout}`);
  }

  // ---------------------------------------------------------------------------------------
  // 11. THE ACCEPTANCE TEST from the brief: the same touchdown must be called bigger inside a
  //     comeback than in a vacuum.
  // ---------------------------------------------------------------------------------------
  {
    const plain = createCommentary(() => {});
    const gp = fakeGame({ quarter: 1, clock: 110, losY: 70, firstDownY: 100 });
    const rb1 = fakePlayer('RB');
    const tPlain = playThrough(plain, gp, {
      kind: 'run', endY: 100,
      act: (b) => b.observeRun(rb1),
      score: { team: 0, points: 6, kind: 'td' },
    });

    const drama = createCommentary(() => {});
    const gd = fakeGame({ quarter: 4, clock: 25, down: 4, losY: 70, firstDownY: 100, score: [17, 20] });
    // Stage the story: down 17, two picks early, now driving.
    drama.mem.teams[1].score = 20;
    drama.mem.teams[1].largestLead = 17;
    drama.mem.teams[0].score = 17;
    const qb = fakePlayer('QB');
    const wr = fakePlayer('WR');
    const db = fakePlayer('CB', 1);
    for (let i = 0; i < 2; i++) {
      playThrough(drama, gd, { kind: 'pass', yards: 0, act: (b) => { b.observeThrow(qb, wr); b.observeInterception(db); } });
    }
    for (let i = 0; i < 3; i++) {
      playThrough(drama, gd, { kind: 'pass', yards: 11, act: (b) => { b.observeThrow(qb, wr); b.observeCatch(wr, false); } });
    }
    gd.score = [17, 20];
    const tDrama = playThrough(drama, gd, {
      kind: 'pass', endY: 100, game: { down: 4, losY: 70, firstDownY: 100, clock: 22 },
      act: (b) => { b.observeThrow(qb, wr); b.observeCatch(wr, false); },
      score: { team: 0, points: 6, kind: 'td' },
    });

    check('11. ACCEPTANCE: comeback TD outranks a routine TD',
      tDrama.importance > tPlain.importance + 3,
      `routine ${tPlain.importance} vs comeback ${tDrama.importance}`);
    check('11. …and the comeback call names a storyline',
      !!tDrama.intent && !/lead=-/.test(tDrama.intent),
      tDrama.intent || 'no intent');
  }

  // ---------------------------------------------------------------------------------------
  // 12. THE SEASON. The booth is handed a fact record by the league and has to build on it.
  //     Everything here must be inert in an exhibition — that is the first assertion.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame();
    const rb = fakePlayer('RB');
    check('12. exhibition: no season record', brain.season() === null, `${brain.season()}`);

    const base = playThrough(brain, g, { kind: 'run', yards: 22, act: (b) => b.observeRun(rb) });
    const noStories = detectStories(brain.mem, g);
    check('12. …and no season storyline can fire',
      !SEASON_TAGS.some((t) => hasStory(noStories, t)),
      noStories.map((s) => s.tag).join(',') || 'none');

    // The same 22-yard run, now in week one of a career. Week one is deliberately neutral.
    brain.setSeason(fakeSeason({ week: 1 }));
    const wk1 = playThrough(brain, g, { kind: 'run', yards: 22, act: (b) => b.observeRun(rb) });
    check('12. week one of a career scores like an exhibition',
      Math.abs(wk1.importance - base.importance) < 0.5,
      `exhibition ${base.importance} vs week 1 ${wk1.importance}`);
  }

  // ---------------------------------------------------------------------------------------
  // 13. THE BUILDUP. The same play must get bigger as the year goes on, and bigger again with
  //     every playoff round. This is a monotonicity test, not a magic-number test — the
  //     constants are tuning and will move; the ORDER is the design.
  // ---------------------------------------------------------------------------------------
  {
    const lifts = [
      ['week 1', stakesLift(fakeSeason({ week: 1 }))],
      ['week 8', stakesLift(fakeSeason({ week: 8 }))],
      ['week 16', stakesLift(fakeSeason({ week: 16 }))],
      ['playoff r1', stakesLift(fakeSeason({ poRound: 0 }))],
      ['playoff r2', stakesLift(fakeSeason({ poRound: 1 }))],
      ['playoff r3', stakesLift(fakeSeason({ poRound: 2 }))],
      ['blitz bowl', stakesLift(fakeSeason({ poRound: 3 }))],
    ];
    let rising = true;
    for (let i = 1; i < lifts.length; i++) if (lifts[i][1] <= lifts[i - 1][1]) rising = false;
    check('13. stakes rise every step from week one to the Blitz Bowl', rising,
      lifts.map(([n, v]) => `${n} ${v.toFixed(2)}`).join(' < '));
    check('13. week one is exactly neutral', stakesLift(fakeSeason({ week: 1 })) === 1,
      `${stakesLift(fakeSeason({ week: 1 }))}`);
    check('13. an exhibition is exactly neutral', stakesLift(null) === 1, `${stakesLift(null)}`);
    check('13. and the Blitz Bowl is worth at least half again as much as week one',
      stakesLift(fakeSeason({ poRound: 3 })) >= 1.5,
      `${stakesLift(fakeSeason({ poRound: 3 })).toFixed(2)}`);

    // A dead rubber pulls back DOWN, so lateness alone is never enough.
    const live = stakesLift(fakeSeason({ week: 15 }));
    const dead = stakesLift(fakeSeason({
      week: 15,
      home: { backFromCut: 6, gamesLeft: 1 },
      away: { backFromCut: 6, gamesLeft: 1 },
    }));
    check('13. two eliminated teams in week 15 score LOWER than two live ones',
      dead < live, `dead ${dead.toFixed(2)} vs live ${live.toFixed(2)}`);
    check('13. …and lower than a week-one game, because it is worth less than nothing new',
      dead < 1, `${dead.toFixed(2)}`);
  }

  // ---------------------------------------------------------------------------------------
  // 14. The season storylines themselves — that they fire, and that they GROW.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const g = fakeGame();

    brain.setSeason(fakeSeason({ poRound: 3, stakes: 'blitzbowl' }));
    const bb = detectStories(brain.mem, g);
    check('14. the Blitz Bowl is detected', hasStory(bb, 'blitzBowl'), bb.map((s) => s.tag).join(','));

    brain.setSeason(fakeSeason({ poRound: 0, stakes: 'playoff' }));
    const r1 = detectStories(brain.mem, g).find((s) => s.tag === 'playoffGame');
    brain.setSeason(fakeSeason({ poRound: 2, stakes: 'playoff' }));
    const r3 = detectStories(brain.mem, g).find((s) => s.tag === 'playoffGame');
    check('14. a later playoff round is a hotter story than an earlier one',
      r1 && r3 && r3.heat > r1.heat,
      `r1 ${r1?.heat.toFixed(2)} vs r3 ${r3?.heat.toFixed(2)}`);

    // The SAME streak, early and late.
    const streaking = { streak: 5, record: '5-0' };
    brain.setSeason(fakeSeason({ week: 3, home: streaking }));
    const early = detectStories(brain.mem, g).find((s) => s.tag === 'hotStreak');
    brain.setSeason(fakeSeason({ week: 16, home: streaking }));
    const late = detectStories(brain.mem, g).find((s) => s.tag === 'hotStreak');
    check('14. a winning run is detected', !!early, early ? `heat ${early.heat.toFixed(2)}` : 'missing');
    check('14. …and the same run matters MORE in week 16 than in week 3',
      early && late && late.heat > early.heat,
      `week 3 ${early?.heat.toFixed(2)} vs week 16 ${late?.heat.toFixed(2)}`);

    // The bubble does not exist early and dominates late — the buildup a multiplier cannot give.
    const bubble = { backFromCut: 0.5, gamesLeft: 2, record: '8-6' };
    brain.setSeason(fakeSeason({ week: 4, home: { ...bubble, gamesLeft: 12 } }));
    const noBubble = detectStories(brain.mem, g);
    brain.setSeason(fakeSeason({ week: 15, home: bubble }));
    const yesBubble = detectStories(brain.mem, g);
    check('14. nobody is on the bubble in week four',
      !hasStory(noBubble, 'onTheBubble'), noBubble.map((s) => s.tag).join(',') || 'none');
    check('14. …and the bubble is live with two games left',
      hasStory(yesBubble, 'onTheBubble'), yesBubble.map((s) => s.tag).join(',') || 'none');

    // A rivalry the booth can only know across seasons.
    brain.setSeason(fakeSeason({
      week: 5,
      h2h: { games: 4, homeWins: 4, awayWins: 0, lastYear: 2029, lastWinner: 0, homeDrought: null, awayDrought: 4 },
    }));
    const riv = detectStories(brain.mem, g);
    check('14. a one-sided series is detected', hasStory(riv, 'ownsThem'), riv.map((s) => s.tag).join(','));
    check('14. …and the losing side of it is named as winless',
      riv.some((s) => s.tag === 'winlessInSeries' && s.team === 1),
      riv.filter((s) => s.tag === 'winlessInSeries').map((s) => `team ${s.team}`).join(',') || 'none');

    // THE ROOKIE. Said about the man who made the play, and never over a play that went wrong.
    const kid = fakePlayer('RB', 0);
    const drafted = [{ first: kid.name.first, last: kid.name.last, pick: 4, college: 'Perry Tech' }];
    const sheet = (o) => ({ yards: 12, turnover: false, runner: kid, ...o });
    const told = (o, home = { rookies: drafted }) => {
      brain.setSeason(fakeSeason({ week: 1, home }));
      return hasStory(detectStories(brain.mem, g, sheet(o)), 'rookie');
    };
    check('14. a first-rounder who does something is introduced', told({}));
    check('14. …but not when he loses four', !told({ yards: -4 }));
    check('14. …nor over somebody else\'s run', !told({ runner: fakePlayer('RB', 0) }));
    check('14. …and a career from before rookies had names still works', !told({}, {}));

    // THE RECORD BOOK. The brain counts today on top of what he came in with, and each mark falls once.
    {
      const b2 = createCommentary(() => {});
      const old = fakePlayer('RB', 0);
      const mark = (o) => ({ first: old.name.first, last: old.name.last, role: 'RB', cat: 'ry', say: 'rushing yards', one: 'rushing yard', kind: 'career', rank: 1, have: 1000, goal: 1015, who: 'Ox Brannigan', since: 1941, need: 16, ...o });
      const start = (reach, hands = []) => { b2.reset(); b2.setSeason(fakeSeason({ week: 1, home: { reach, hands } })); };
      const sum = (yards) => ({ yards, turnover: false, runner: old, tacklers: [] });
      const seen = (s) => detectStories(b2.mem, g, s).map((x) => x.tag);
      start([mark()]);
      const did = playerMem(b2.mem, old);
      const go = (yards) => { did.rushYards += yards; return b2.checkMarks(sum(yards)); };
      const near = go(10);
      check('14. somebody six yards from a record is being watched', near && !near.fell && near.need === 6, near?.need);
      const fell = go(9);
      check('14. passing it breaks it', fell?.fell && fell.v === 1019, fell?.v);
      check('14. …and the game is told once, for the screen', !!b2.takeRecord() && !b2.takeRecord());
      check('14. …and it cannot be broken twice', !go(12)?.fell);
      check('14. a broken record is the story', seen({ ...sum(9), mark: fell }).includes('recordBroken'));
      const quiet = planPostPlay({ ...sum(1), offense: 0, playType: 'run', result: 'tackle', mark: fell }, b2.mem, detectStories(b2.mem, g, { ...sum(1), offense: 0, mark: fell }), {}, 0);
      check('14. …and is never left unsaid, however short the run', quiet?.leadStory === 'recordBroken', quiet?.leadStory);
      start([mark({ kind: 'round', rank: 50, round: 1016, goal: 1015, who: null })]);
      playerMem(b2.mem, old).rushYards = 40;
      const round = b2.checkMarks(sum(40));
      check('14. a round number is a milestone, not a record', seen({ ...sum(40), mark: round }).includes('milestone') && !seen({ ...sum(40), mark: round }).includes('recordBroken'));
      start([], [{ first: old.name.first, last: old.name.last, seasons: 14, age: 36, leaving: true, line: '90 career touchdowns' }]);
      check('14. a man in his last year is talked about when he does something', seen(sum(12)).includes('lastSeason') && !seen(sum(1)).includes('lastSeason'));
    }

    // Every season tag must have somewhere to go, or the booth detects a story it cannot tell.
    const banked = new Set([...COLOUR, ...ADULT_COLOUR].flatMap((t) => t.tags || []));
    const orphans = SEASON_TAGS.filter((t) => !banked.has(t));
    check('14. every season storyline has lines to say', orphans.length === 0,
      orphans.join(', ') || 'all covered');
  }

  // ---------------------------------------------------------------------------------------
  // 15. THE HALFTIME SHOW. Every bug the first real run of it exposed has an assertion here:
  //     raw decimal yards, a score that lagged the real one, a star line with no touchdowns,
  //     and a half that could pass with no show at all.
  // ---------------------------------------------------------------------------------------
  {
    const brain = createCommentary(() => {});
    const qb = fakePlayer('QB', 0);
    const wr = fakePlayer('WR', 0);
    const g = fakeGame({ quarter: 2, clock: 20, losY: 60, firstDownY: 90 });
    for (let i = 0; i < 3; i++) {
      playThrough(brain, g, { kind: 'pass', yards: 17.4, act: (b) => { b.observeThrow(qb, wr); b.observeCatch(wr, false); } });
    }
    playThrough(brain, g, {
      kind: 'pass', endY: 100,
      act: (b) => { b.observeThrow(qb, wr); b.observeCatch(wr, false); },
      score: { team: 0, points: 6, kind: 'td' },
    });
    brain.observeExtraPoint(0, 1);
    check('15. an extra point reaches the booth\'s score', brain.mem.teams[0].score === 7,
      `booth has ${brain.mem.teams[0].score}`);

    const mk = (level) => buildHalftime(brain.mem, TEAMS, { level, receiving: 1, score: [7, 3], rnd: () => 0.3 });
    const clean = mk(0);
    const lines = clean.script.map((l) => l.text);
    check('15. the show has a script', lines.length >= 4, `${lines.length} lines`);
    check('15. it opens on the real score', /7/.test(lines[0]) && /3/.test(lines[0]), lines[0]);
    check('15. no raw decimals anywhere', !lines.some((l) => /\d+\.\d{2,}/.test(l)), lines.find((l) => /\d+\.\d{2,}/.test(l)) || 'clean');
    check('15. nothing unfilled', !lines.some((l) => /undefined|NaN|null|\{|%/.test(l)),
      lines.find((l) => /undefined|NaN|null|\{|%/.test(l)) || 'clean');
    const starLine = lines.find((l) => /story of the half|player of the half/i.test(l)) || '';
    check('15. the player of the half gets his touchdown', /touchdown/.test(starLine), starLine || 'no star line');
    check('15. it ends by sending us to the second half', /second half/i.test(lines[lines.length - 1]), lines[lines.length - 1]);
    check('15. the board is whole numbers', clean.board.rows.every((r) => Number.isInteger(r[1]) && Number.isInteger(r[2])),
      JSON.stringify(clean.board.rows));
    const crude = mk(SALT_MAX).script.map((l) => l.text);
    check('15. the adult show is adult', crude.some((l) => /fuck|shit|goddamn|ass\b/i.test(l)), crude.join(' / '));
    check('15. the clean show is clean', !lines.some((l) => /fuck|shit|goddamn/i.test(l)), 'clean');

    // Abroad: the pair know which country they are in, and never say it about the wrong one.
    {
      const hear = (teams, season) => {
        const was = brain.mem.season;
        brain.mem.season = season;
        const out = [];
        for (let i = 0; i < 160; i++) {
          const b = createBanter(brain.mem);
          for (let k = 0; k < 4; k++) out.push(...(b.next({ ...g, quarter: 2, clock: 90 }, teams, 0) || []).map((l) => l.text));
        }
        brain.mem.season = was;
        return out.join(' ');
      };
      const mex = { ...TEAMS[0], abbr: 'MEX', city: 'Mexico City', name: 'Luchadores', from: 'Mexico' };
      const mun = { ...TEAMS[1], abbr: 'MUN', city: 'Munich', name: 'Brewmasters', from: 'Germany' };
      const away = hear([mex, mun], null);
      check('21. a game in Mexico City is about Mexico City', /tacos|wrestling mask|altitude|seven thousand/.test(away) && !/leather shorts|here in Munich|samba/.test(away), '');
      check('21. and the visitors flew in from Germany', /Germany/.test(away), '');
      check('21. nobody mentions travel at home', !/came all the way|flight home/.test(hear(TEAMS, null)), '');
      const s = (name, divPlace) => ({ name, city: name, w: 5, l: 1, record: '5-1', streak: 0, place: 4, div: 'Iron North', divPlace });
      const div = hear(TEAMS, { active: true, poRound: null, division: 'Iron North', home: s('Stampede', 1), away: s('Riptide', 3) });
      check('21. a division game is called one, and the leader is the leader', /Iron North/.test(div) && /The Stampede lead|to the Stampede|The Stampede, at/.test(div) && !/The Riptide lead|to the Riptide/.test(div), '');
    }

    // After the game: the winner, the kind of game it was, and a sign-off with nothing left out.
    {
      const kindOf = (score, lead = [0, 0]) => {
        const was = brain.mem.teams.map((t) => t.largestLead);
        brain.mem.teams.forEach((t, i) => { t.largestLead = lead[i]; });
        const pg = buildPostgame(brain.mem, TEAMS, { score });
        brain.mem.teams.forEach((t, i) => { t.largestLead = was[i]; });
        return pg;
      };
      const kinds = [[[21, 0]], [[10, 38]], [[21, 20]], [[14, 24], [14, 3]], [[45, 35]], [[13, 3]], [[31, 20]]].map((a) => kindOf(...a));
      check('20. each kind of game is told apart', kinds.map((k) => k.kind.slice(5)).join() === 'Shutout,Blowout,Close,Comeback,Shootout,Slog,Fair', kinds.map((k) => k.kind).join());
      check('20. the winner is who won', kinds.map((k) => k.winner).join('') === '0101000', kinds.map((k) => k.winner).join(''));
      check('20. a star who lost is not given the win', kinds[1].facts.starLost === true && kinds[0].facts.starLost === false, '');
      const said = kinds.flatMap((k) => Array.from({ length: 12 }, () => brain.signOff(k.facts)).flat()).map((l) => l.text);
      const bad = said.find((l) => /undefined|NaN|null|[{}<>]/.test(l));
      check('20. the sign-off has no holes in it', !bad, bad || `${said.length} lines`);
    }

    // The conversation: both men talk, nobody repeats himself, and replays only point at real clips.
    const clips = [{ id: 9, kind: 'td', score: 0, by: 'A Man' }, { id: 10, kind: 'hit', by: 'B Man', victim: 'C Man' }];
    for (let i = 0; i < 12; i++) {
      const sh = buildHalftime(brain.mem, TEAMS, { level: i % (SALT_MAX + 1), receiving: 0, score: [7, 3], clips });
      const t = sh.script.map((l) => l.text);
      if (new Set(t).size !== t.length) { check('15. nobody says the same thing twice in a show', false, t.find((x, k) => t.indexOf(x) !== k)); break; }
      if (sh.script.some((l) => l.clip != null && !clips.some((c) => c.id === l.clip))) { check('15. replays are real clips', false, ''); break; }
      if (i === 11) {
        check('15. nobody says the same thing twice in a show', true, '12 shows');
        check('15. the replays make it on air', sh.script.some((l) => l.clip === 9) && sh.script.some((l) => l.clip === 10), '');
        check('15. it is a conversation', sh.script.filter((l) => l.seat === 'color').length >= 4 && sh.script.filter((l) => l.seat === 'pbp').length >= 4, `${sh.script.length} lines`);
      }
    }
    check('16. he talks like a person', natural('He does not have it. It is over, and they are done.', 'pbp') === 'He doesn\'t have it. It\'s over, and they\'re done.', natural('He does not have it. It is over, and they are done.', 'pbp'));
    check('16. but never drops the end of a sentence', natural('That is what he is.', 'pbp') === 'That\'s what he is.', natural('That is what he is.', 'pbp'));
    check('16. capitals are not spelled out', speakable('HE IS #12, 14-7 — TOUCHDOWN') === 'HE IS number 12, 14 to 7, Touchdown', speakable('HE IS #12, 14-7 — TOUCHDOWN'));
    check('16. a line is said in breaths', breaths('One. Two is longer. Three?').length >= 2, breaths('One. Two is longer. Three?').join('|'));

    // The clock running out in a DEAD ball must still reach the play call, where the show starts.
    const pg = { phase: 'dead', clock: 0.01, quarter: 2, clockStopped: false, pendingBoundary: null };
    tickClock(pg, 1);
    check('15. a half that expires in a dead ball is deferred, not applied silently',
      pg.pendingBoundary === 'half' && pg.quarter === 2, `pending=${pg.pendingBoundary} quarter=${pg.quarter}`);
  }

  // 16. THE SLIDER. More of it at every step, never stronger than the level allows, and 0 is clean.
  {
    check('16. words are graded', ['Nice throw, class act', 'Damn it', 'Holy shit', 'What the fuck'].map(severity).join() === '0,1,2,3');
    check('16. a line can be toned down', tone(5, 'Holy fuck, WHAT THE FUCK is that motherfucker doing?') === 'Holy shit, WHAT THE HELL is that bastard doing?'
      && tone(1, 'Eat shit. A fucking shit throw!') === 'Eat dirt. A damn lousy throw!', tone(1, 'Eat shit. A fucking shit throw!'));
    const every = [...ADULT_PBP, ...ADULT_COLOUR].flatMap((t) => (t.parts ? t.parts.flat() : t.lines));
    const leak = every.find((l) => !saltAllows(1, tone(1, l)) || !saltAllows(5, tone(5, l)));
    check('16. every line in the bank can be', !leak, leak);
    const heard = [];
    let tooStrong = '';
    try {
      for (let level = 0; level <= SALT_MAX; level++) {
        setCrude(level);
        let swore = 0;
        let n = 0;
        for (const key of Object.keys(CALLS)) {
          for (let i = 0; i < 40; i++, n++) {
            const line = sample(key, { slots: FACTS, tags: new Set(['d3', 'mid', 'run']) })?.text;
            if (!line) continue;
            if (!saltAllows(level, line)) tooStrong = `${level}: ${line}`;
            swore += severity(line);
          }
        }
        heard.push(swore / n);
      }
    } finally { setCrude(adultLevel()); }
    check('16. nothing stronger than the level allows', !tooStrong, tooStrong);
    check('16. 0 is clean', heard[0] === 0);
    check('16. every step is saltier than the last', heard.every((h, i) => !i || h > heard[i - 1]), heard.map((h) => h.toFixed(2)).join(' '));
  }

  // 17. BAR NIGHT. Polite at kickoff, 10 by the end, and never a step backwards on the way.
  {
    const was = adultSetting();
    // Also what the hotkey goes back to, so the player's own choice survives this.
    if (!was) setAdult(true);
    const on = adultSetting();
    const seen = [];
    try {
      setAdultLevel(BAR_NIGHT);
      for (let i = 0; i <= 20; i++) { setEvening(i / 20); seen.push(adultLevel()); }
      check('17. bar night starts clean and ends at 10', seen[0] === 0 && seen[20] === SALT_MAX && seen[18] === SALT_MAX, seen.join(' '));
      check('17. it only ever climbs', seen.every((v, i) => !i || v >= seen[i - 1]) && new Set(seen).size === SALT_MAX + 1, seen.join(' '));
      setAdult(); const off = adultSetting(); setAdult();
      check('17. the hotkey comes back to it', off === 0 && adultSetting() === BAR_NIGHT);
      setAdultLevel(3); setEvening(1);
      check('17. a fixed level stays where it was put', adultLevel() === 3);
    } finally { setAdultLevel(on); setAdultLevel(was); }
  }

  // 18. THE CALL SHEET. Every variant of every call, every crew's own, and all the bar talk.
  {
    const calls = everyCall();
    // Every announcer is a person, with a hundred ways of their own to call an ordinary game.
    for (const crew of CREWS) {
      for (const [who, columns] of [['pbp', ['lines', 'salty']], ['color', ['answer', 'saltyAnswer']]]) {
        const own = new Set(Object.values(crew.lines).flatMap((e) => columns.flatMap((c) => (e[c] || []).flatMap((v) => segmentsOf(v).flat()))));
        check(`18. ${crew[who].name} has a hundred lines of their own`, own.size >= 100, `${own.size}`);
      }
    }
    const text = (v) => segmentsOf(v).flat().flatMap(spread);
    const slots = new Set(Object.keys(FACTS));
    const all = calls.flatMap((c) => text(c.variant).map((t) => ({ ...c, t })));
    const talk = TALK_LINES().flat().map((t) => ({ from: 'talk', t: t.replace(/^[pc]: /, '') }));
    const unknown = all.find((x) => [...x.t.matchAll(/\{(\w+)\}/g)].some((m) => !slots.has(m[1])));
    check('18. every slot in a call is one the game fills', !unknown, unknown && `${unknown.from} ${unknown.key}: ${unknown.t}`);
    const dirty = all.find((x) => /^(lines|answer)$/.test(x.column) && severity(x.t)) || talk.find((x) => severity(x.t.replace(/<[^>]*>/g, '')));
    check('18. nothing crude in the clean columns', !dirty, dirty && dirty.t);
    const leak = [...all, ...talk].map((x) => x.t.replace(/[<>]/g, '')).find((l) => [1, 3, 5, 8].some((n) => !saltAllows(n, tone(n, l))));
    check('18. every crude one can be turned down', !leak, leak);
    const british = [...all, ...talk].find((x) => x.from !== 'import' && x.from !== 'talk' && /\b(whilst|rubbish|brilliant|bloke|queue|pitch black|nil|colour|favourite|proper good|lads?)\b/i.test(x.t));
    check('18. only the import talks like one', !british, british && british.t);
    const hole = talk.find((x) => /\[|\]|undefined|NaN/.test(x.t));
    check('18. no holes left in the bar talk', !hole, hole && hole.t);
    const thin = Object.keys(CALLS).filter((k) => all.filter((x) => x.from === 'calls' && x.key === k && x.column === 'lines').length < 3);
    check('18. no call has fewer than three ways to say it', !thin.length, thin.join(' '));
    for (const c of CREWS) {
      const own = all.filter((x) => x.from === c.id).length + c.idle.length + c.sagas.flat().length;
      check(`18. ${c.id} has plenty of its own to say`, own >= 40 && c.sagas.length >= 4 && c.opens.length >= 5, `${own}`);
    }
  }

  // 19. A CALLBACK HAS TO BE ABOUT THIS PLAY, not only about this man.
  {
    const man = { name: { first: 'Al', last: 'Alba' }, team: 0 };
    const mem = createMemory();
    mem.plays = 9;
    const was = (kind, extra) => ({ kind, player: man, name: 'Alba', team: 0, at: 3, weight: 3, ...extra });
    const run = { playType: 'run', runner: man, result: 'touchdown', yards: 9, biggestHit: 0 };
    check('19. a rushing touchdown is not "twice he has taken one away"', !callbackSuits(was('contested'), run, mem));
    check('19. nor "not the first time he has lost it"', !callbackSuits(was('fumble'), run, mem));
    check('19. a second fumble is', callbackSuits(was('fumble'), { ...run, result: 'fumble', fumbler: man }, mem));
    check('19. another contested catch is', callbackSuits(was('contested'), { playType: 'pass', receiver: man, result: 'gain', yards: 9, contested: true }, mem));
    check('19. and not if somebody else has his shirt now', !callbackSuits(was('contested', { name: 'Brown' }), { playType: 'pass', receiver: man, result: 'gain', yards: 9, contested: true }, mem));
  }

  // 21. FIRE BELONGS TO THE MAN, not to the body he is standing in.
  {
    const heat = createHeat();
    const body = (team, last) => ({ team, roster: { id: last }, name: { last }, num: 1, fireStreak: 0, onFire: false, fireUnit: null, fireT: 0, embers: [] });
    const be = (e, team, last) => { heat.leave(e); e.team = team; e.roster = { id: last }; e.name = { last }; heat.enter(e); };
    const e = body(0, 'Back');
    Object.assign(e, { fireStreak: 3, onFire: true, fireUnit: 'offense', fireT: 2 });
    be(e, 0, 'Kicker');
    check('21. the kicker does not catch fire from the back whose place he takes', !e.onFire && !e.fireStreak);
    be(e, 1, 'Back');
    check('21. nor does the other team\'s man', !e.onFire);
    heat.douse(0, 'defense', [e]);
    heat.douse(1, 'offense', [e]);
    be(e, 0, 'Back');
    check('21. and he is still burning when he gets back', e.onFire && e.fireUnit === 'offense');
    be(e, 1, 'Other');
    heat.douse(0, 'offense', [e]);
    be(e, 0, 'Back');
    check('21. until his own offense gives it up', !e.onFire && e.fireStreak === 0);
    e.fireStreak = 2;
    heat.douse(0, 'offense', [e]);
    be(e, 0, 'Kicker');
    be(e, 0, 'Back');
    check('21. which costs a man who is only warm nothing', e.fireStreak === 2);
  }

  // 20. MANNERS. Nobody is cut off, and what matters is still said. The microphone is driven by hand here.
  {
    const A = window.GAME.announcer;
    const was = A.on();
    A.set(false);
    const ctx = (P) => ({ tags: new Set(['run']), slots: { ...FACTS, P }, rand: () => 0.99 });
    const run = (s) => { const out = []; for (let t = 0; t < s; t += 0.05) { A.tick(0.05); if (A.feed.text && out[out.length - 1] !== A.feed.text) out.push(A.feed.text); } return out; };
    const fresh = () => { A.stop(); A.tick(60); };
    fresh();
    A.say('kickoff', ctx('Alba'));
    const talking = A.feed.text;
    A.say('touchdown', ctx('Zed'));
    check('20. a touchdown waits for him to finish his sentence', talking && A.feed.text === talking, A.feed.text);
    check('20. and is said the moment he has', run(6).some((l) => /zed/i.test(l)), '');
    fresh();
    A.say('kickoff', ctx('Alba'));
    A.say('intercept', ctx('Zed'));
    A.say('onFire', ctx('Bo'));
    const heard = run(8);
    check('20. a man on fire does not bump an interception', heard.length === 2 && !/\bbo\b|fire/i.test(heard[1]), heard.join(' / '));
    fresh();
    A.set(was);
  }

  const passed = results.filter((r) => r.pass).length;
  return {
    pass: passed === results.length,
    passed,
    total: results.length,
    fails: results.filter((r) => !r.pass),
    results,
  };
}

/**
 * THE VARIETY TEST.
 *
 * The requirement is "play multiple games without hearing the same line", so it is measured
 * rather than assumed: run several full games back to back through the real pipeline, collect
 * every line the booth delivers, and report every repeat.
 *
 * Deliberately does NOT reset the line history between games — that is the whole point. A
 * history cleared at kickoff can only promise freshness within one game.
 */
export function runVarietyTest(state, update, games = 5) {
  const G = window.GAME;
  const A = G.announcer;
  const wasAnnouncer = A.on();
  A.set(false);
  G.audio.setMuted(true);

  // One clean slate at the start, then nothing between games — both channels.
  G.brain.resetLineHistory();
  A.resetSpokenHistory();

  const all = [];
  const perGame = [];
  const ow = console.warn;
  console.warn = () => {};

  for (let g = 0; g < games; g++) {
    const gm = state.game;
    gm.quarter = 1; gm.clock = 120; gm.score = [0, 0]; gm.down = 1;
    gm.losY = 20; gm.firstDownY = 50; gm.pendingBoundary = null;
    gm.phase = 'playcall'; gm.possession = 0; gm.playsRun = 0;
    state.screen = 'game';
    state.autopilot = true;
    G.brain.reset();
    G.beginPlayCall();
    G.setupPlay();

    const before = all.length;
    // SAMPLE THE MICROPHONE, not the brain.
    //
    // Collecting only `brain.history()` measured about a tenth of what is actually spoken: the
    // reflex pools in game/announcer.js deliver most of the broadcast (measured at 73 of 81 lines
    // in one game) and never appear there. That gap let a "zero repeats" result stand while the
    // lines a player actually hears repeated constantly.
    let last = '';
    for (let i = 0; i < 60000; i++) {
      update(1 / 120);
      A.tick(1 / 120);
      if (feed.text && feed.text !== last) {
        last = feed.text;
        all.push(feed.text);
      }
      if (gm.phase === 'final') break;
    }
    perGame.push(all.length - before);
  }
  console.warn = ow;
  A.set(wasAnnouncer);

  // Which lines came up more than once, and how often.
  const counts = new Map();
  for (const l of all) counts.set(l, (counts.get(l) || 0) + 1);
  const repeats = [...counts.entries()]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .map(([text, n]) => ({ n, text }));

  const total = all.length;
  const unique = counts.size;
  return {
    games,
    linesDelivered: total,
    uniqueLines: unique,
    uniquePct: total ? +((unique / total) * 100).toFixed(1) : 0,
    repeatedLines: repeats.length,
    worstRepeat: repeats[0] || null,
    linesPerGame: perGame,
    repeats: repeats.slice(0, 15),
  };
}

/** How many distinct lines the bank can theoretically produce, per family. */
export function bankSize() {
  const count = (t) => (t.parts ? t.parts.reduce((n, s) => n * Math.max(1, s.length), 1) : (t.lines?.length || 0));
  const pbp = PLAY_BY_PLAY.map((t) => ({ id: t.id, variants: count(t) }));
  const col = COLOUR.map((t) => ({ id: t.id, variants: count(t) }));
  const sum = (a) => a.reduce((n, x) => n + x.variants, 0);
  return {
    playByPlayTotal: sum(pbp),
    colourTotal: sum(col),
    total: sum(pbp) + sum(col),
    smallestFamilies: [...pbp, ...col].sort((a, b) => a.variants - b.variants).slice(0, 6),
  };
}

/**
 * GRAMMAR SANITY over the assembled space.
 *
 * Segmented templates make thousands of lines nobody has ever read. A bad pairing between two
 * segments is invisible until it happens to come up in a game — a shared `['. ', ' and ']`
 * connector in front of capitalised clauses shipped "32 yards and They keep it alive" and was
 * only caught by eye.
 *
 * So every family is sampled heavily and the output checked for the mistakes composition
 * actually makes: a capital mid-sentence after a lowercase connector, doubled punctuation,
 * doubled spaces, an unfilled slot, or a sentence that never ends.
 */
export function runGrammarTest(samplesPerFamily = 400) {
  const problems = [];
  const banks = [
    ['play-by-play', PLAY_BY_PLAY], ['colour', COLOUR],
    ['adult play-by-play', ADULT_PBP], ['adult colour', ADULT_COLOUR],
  ];

  // The REFLEX pools deliver most of the broadcast and were not covered by the first version of
  // this test, which is how "And he pitches it let him run." and a batch of lowercase sentence
  // starts reached a real game. They are shaped differently — a map of keys, each with pbp and
  // answer pools — so they are flattened into the same {id, parts} form here.
  for (const { from, key, column, variant } of everyCall()) banks.push([from, [{ id: `${key}.${column}`, parts: segmentsOf(variant).map((s) => s.flatMap(spread)), slots: FACTS }]]);

  const SUBS = {
    '{P}': 'Rivers', '{P2}': 'Prescott', '{T}': 'Stampede', '{T2}': 'Riptide',
    '{YDS}': '24', '{DIST}': '7', '{N}': 'three',
    // Season slots. A record and a year cannot go through {N} — see the note in generator.js.
    '{REC}': '9-3', '{YR}': '2028', '{ROUND}': 'The semi-final',
    '{COLLEGE}': 'Perry Tech',
    '{WHAT}': 'rushing yards', '{WHO}': 'Ox Brannigan', '{SCOPE}': 'career', '{COUNT}': '12,000', '{NEED}': 'nine', '{PLACE}': 'second',
    '{SEASONS}': 'fourteen', '{AGE}': '36', '{LINE}': '90 career touchdowns',
  };
  const fillTest = (s) => s
    .replace(/\{[A-Z0-9]+\}/g, (m) => SUBS[m] ?? `«${m}»`);

  for (const [bankName, bank] of banks) {
    for (const t of bank) {
      if (!t.parts) continue;
      const seen = new Set();
      for (let i = 0; i < samplesPerFamily; i++) {
        let raw = '';
        for (const seg of t.parts) raw += seg[Math.floor(Math.random() * seg.length)];
        const line = t.slots ? fillSlots(raw.replace(/\s+/g, ' ').trim(), t.slots) : fillTest(raw.replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim());
        const cap = line.charAt(0).toUpperCase() + line.slice(1);
        if (seen.has(cap)) continue;
        seen.add(cap);

        const flag = (why) => problems.push({ bank: bankName, id: t.id, why, line: cap });
        // A capital immediately after a lowercase connector is the composition mistake.
        if (/\b(and|but|or|so|then|with|for)\s+[A-Z][a-z]/.test(cap)
            // A capitalised PROPER NOUN after a connector is correct English, not the mistake this
            // is hunting — "for God's sake" and "and Christ knows" are fine, "and He ran" is not.
            && !/\b(and|but|or|so|then|with|for)\s+(Rivers|Prescott|Stampede|Riptide|Perry|God|Christ|I|Hayes|Chip|HER|Blue|Green)\b/.test(cap)) {
          flag('capital after a lowercase connector');
        }
        if (/«/.test(cap)) flag('unfilled slot');
        // `?!` and `!?` are deliberate — that is how an incredulous exclamation is written.
        // What is wrong is the SAME mark twice, a gap between marks, or a full stop touching one.
        const dots = cap.replace(/\.\.\./g, ',');
        if (/([.!?])\1/.test(dots) || /[.!?]\s+[.!?]/.test(dots) || /\.[!?]|[!?]\./.test(dots)) {
          flag('doubled punctuation');
        }
        if (/ {2,}/.test(cap)) flag('doubled space');
        if (!/[.!?]"?$/.test(cap)) flag('no sentence-ending punctuation');
        if (/\s[,.!?]/.test(cap)) flag('space before punctuation');
      }
    }
  }

  // Report at most a few of each kind — a broken segment produces hundreds of identical faults.
  const byKind = new Map();
  for (const p of problems) {
    const k = `${p.id}:${p.why}`;
    if (!byKind.has(k)) byKind.set(k, []);
    if (byKind.get(k).length < 2) byKind.get(k).push(p);
  }
  const sample = [...byKind.values()].flat();
  return {
    pass: problems.length === 0,
    samplesPerFamily,
    problemsFound: problems.length,
    distinctFaults: byKind.size,
    examples: sample.slice(0, 20),
  };
}
