import { forecastFor, skyWords } from '../game/weather.js';
import { forcedSky } from '../game/settings.js';
import { VIEW_W, VIEW_H, SEASON } from '../tuning.js';
import { boldText, roundRect } from '../core/draw.js';
import { registerTapZones, consumeTap } from '../core/touch.js';
import { legend } from '../core/input.js';
import { TEAMS, CONFERENCES, DIVISIONS, fullName, divisionName } from '../data/teams.js';
import { createList, navList, drawList, drawActions, drawFrame } from './listbox.js';
import { FIRST_BOWL } from '../data/legends.js';
import { drawPaper } from './paper.js';
import { OWNER, ownerWants, paceOf, trainCost, trainLeft } from '../season/club.js';
import { quarterSeconds } from '../game/settings.js';
import { drawPlayerCard, drawRatingStrip, rateColour, GROWTH_LABEL, RATING_LABEL } from './playercard.js';
import { capUsed, capRoom, salaryFor, PHASE, isUserTeam, userTeamsOf, teamsIn, divisionTable, seeding } from '../season/league.js';
import { ROUNDS, roundName } from '../season/playoffs.js';
import { teamBadge, onDark } from './badge.js';
import {
  championRows, clubRows, drawCareerCard, drawClubs, drawHall, drawRecords, drawRetired, nextCat, nextScope, recordRows, retiredRows, scopeLabel,
} from './records.js';
import { catOf, comma, hallOfFame, inReach, lineOf, careerOf, nth, seasonNumber } from '../season/book.js';
import { hurtOn } from '../season/injuries.js';
import {
  STAGE, askingPrice, resign, release, signFreeAgent, tradeValue,
  evaluateTrade, executeTrade, onTheClock,
} from '../season/offseason.js';
import {
  boardOf, classHeadline, classYear, combineDone, draftOffer, gradeDraft, intelOn, lookOverall, pickLabel, picksOf, pickValue, slotOf, surprise,
} from '../season/draft.js';

/**
 * Career mode's screens.
 *
 * One file, because they share a cursor, a message line and a back stack, and because seven files
 * that each import the other six is worse than one that reads top to bottom. Every screen is the
 * same shape — a frame, a list, a row of actions — via `ui/listbox.js`.
 *
 * This module is pure presentation plus input routing: it reads the league and calls the season's
 * own functions. It never edits league state itself. When something is not allowed, the season
 * layer says so and this prints the reason it gave.
 */

export const VIEW = {
  HUB: 'hub',
  STANDINGS: 'standings',
  ROSTER: 'roster',
  MARKET: 'market',
  DRAFT: 'draft',
  TRADE: 'trade',
  BRACKET: 'bracket',
  HISTORY: 'history',
  /** The morning after: every team's grade, and what each of its picks turned out to be. */
  CLASS: 'class',
  /** Old drafts, and where those men are now. */
  DRAFTS: 'drafts',
  /** The record book: any list, by season, career or game. */
  RECORDS: 'records',
  HALL: 'hall',
  /** Every club there has ever been, and when it began. */
  CLUBS: 'clubs',
  /** Who hung it up this spring. */
  RETIRED: 'retired',
  /** Last week, as your own town's paper saw it. */
  PAPER: 'paper',
};

export function createSeasonUI() {
  return {
    view: VIEW.HUB,
    list: createList(),
    list2: createList(),
    action: 0,
    message: '',
    messageT: 0,
    /** Trade screen: which of my players and which of theirs are on the table. */
    tradeTeam: 1,
    myOffer: [],
    theirOffer: [],
    tradeSide: 0,
    /** Which human franchise the management screens are showing. Always 0 outside a rival career. */
    focus: 0,
    /** Show one position only, on the market and the draft board. '' is everybody. */
    pos: '',
    /** The trade screen shows draft picks instead of players. */
    tradePicks: false,
    /** Counts down to the next computer pick on draft night. */
    draftT: SEASON.DRAFT_BEAT,
    /** Which list the record book is open at. */
    cat: 'td',
    scope: 'career',
    /** The card beside a list shows his seasons instead of his ratings. */
    career: false,
  };
}

const say = (ui, msg) => { ui.message = msg; ui.messageT = 3.5; };
const abbr = (i) => TEAMS[i].abbr;
const recLine = (r) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ''}`;

/**
 * Which franchise the management screens are showing.
 *
 * In a rival career two people each own a team and every roster, market, draft and trade screen
 * has to be able to show either one. `ui.focus` is which, and the hub has a button to flip it.
 */
const focusTeam = (ui, league) => userTeamsOf(league)[ui.focus] ?? league.userTeam;

// ---------------------------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------------------------

/**
 * Drive whichever screen is up.
 *
 * Returns an ACTION for `main.js` when the player asks for something only the game can do —
 * playing a real game, or leaving career mode. Everything else is handled here and in `season/`.
 */
export function updateSeasonUI(ui, season, keys, dt) {
  ui.messageT = Math.max(0, ui.messageT - dt);
  if (ui.messageT <= 0) ui.message = '';

  const league = season.current();
  if (!league) return { type: 'exit' };

  // DRAFT NIGHT. The picks come in one at a time while you watch, and stop dead when it is your turn.
  if (ui.view === VIEW.DRAFT && season.stage() === STAGE.DRAFT) {
    ui.draftT -= dt;
    if (ui.draftT <= 0) {
      ui.draftT = SEASON.DRAFT_BEAT;
      // The board shrinks under the cursor. It stays on the man you were reading about.
      const on = selectedRow(ui, season, league);
      if (season.draftTick()) {
        const rows = rowsFor(ui, season, league);
        const at = rows.indexOf(on);
        moveTo(ui, at >= 0 ? at : Math.min(ui.list.index, rows.length - 1));
      }
    }
  }

  const tap = consumeTap();
  if (tap && typeof tap.id === 'string') {
    const [kind, val] = tap.id.split(':');
    if (kind === 'row') { ui.list.index = Number(val); }
    else if (kind === 'row2') { ui.list2.index = Number(val); ui.tradeSide = 1; }
    else if (kind === 'act') return runAction(ui, season, league, val);
  }

  const acts = actionsFor(ui, season, league);
  if (keys.left) ui.action = (ui.action - 1 + acts.length) % acts.length;
  if (keys.right) ui.action = (ui.action + 1) % acts.length;
  ui.action = Math.min(ui.action, Math.max(0, acts.length - 1));

  navList(activeList(ui), rowsFor(ui, season, league).length, keys, dt, visibleRows(ui));

  if (keys.back) {
    if (ui.view === VIEW.HUB) return { type: 'exit' };
    ui.view = VIEW.HUB;
    ui.list = createList();
    ui.action = 0;
    return null;
  }
  if (keys.confirm) {
    const a = acts[ui.action];
    if (a && !a.disabled) return runAction(ui, season, league, a.id);
  }
  // Tab flips sides on the trade screen — the one screen with two tables.
  if (keys.tab && ui.view === VIEW.TRADE) ui.tradeSide = 1 - ui.tradeSide;
  return null;
}

const activeList = (ui) => (ui.view === VIEW.TRADE && ui.tradeSide === 1 ? ui.list2 : ui.list);
const visibleRows = (ui) => (ui.view === VIEW.TRADE ? 9 : ui.view === VIEW.HUB ? 8
  : CARDED.has(ui.view) ? 14 : 12);
/** Screens with a player card beside the list. */
const CARDED = new Set([VIEW.ROSTER, VIEW.MARKET, VIEW.DRAFT, VIEW.CLASS, VIEW.RECORDS, VIEW.HALL, VIEW.CLUBS, VIEW.RETIRED]);
/** Looking things up, as opposed to running the club. */
const BOOKISH = [VIEW.RECORDS, VIEW.HALL, VIEW.HISTORY, VIEW.CLUBS, VIEW.DRAFTS];

// ---------------------------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------------------------

function actionsFor(ui, season, league) {
  const off = league.phase === PHASE.OFFSEASON;
  const rival = league.careerMode === 'rival';
  // In a rival career every management screen belongs to one of the two franchises, so the hub
  // carries the switch. One button rather than two screens.
  const switcher = rival
    ? { id: 'switchFocus', label: `Managing: ${abbr(focusTeam(ui, league))}` }
    : null;

  if (ui.view === VIEW.HUB) {
    if (off) {
      const drafting = season.stage() === STAGE.DRAFT && onTheClock(league.draft) !== null;
      return [
        drafting ? { id: 'draft', label: 'Go to the draft' } : null,
        { id: 'nextStage', label: drafting ? 'Auto-draft the rest' : offseasonButton(season) },
        switcher,
        { id: 'roster', label: 'Roster' },
        { id: 'market', label: 'Free agents' },
        season.stage() === STAGE.CLASS ? { id: 'grades', label: 'Draft grades' } : drafting ? null : { id: 'draft', label: scoutingLabel(ui, league) },
        { id: 'trade', label: 'Trade' },
        season.stage() === STAGE.AGING ? { id: 'retired', label: 'Retirements' } : null,
        { id: 'records', label: 'Records' },
        { id: 'quit', label: 'Quit to menu' },
      ].filter(Boolean);
    }
    if (league.phase === PHASE.PLAYOFFS) {
      const mine = season.playoffGame();
      return [
        mine
          ? { id: 'play', label: season.isDerby(mine) ? 'Play — head to head' : 'Play playoff game' }
          : { id: 'simRound', label: season.userAlive() ? 'Advance round' : 'Sim round' },
        mine && !season.isDerby(mine) && season.careerMode() !== 'solo'
          ? { id: 'playFill', label: 'Play — P2 takes them' } : null,
        mine ? { id: 'simGame', label: 'Sim it' } : null,
        switcher,
        { id: 'bracket', label: 'Bracket' },
        { id: 'roster', label: 'Roster' },
        { id: 'draft', label: scoutingLabel(ui, league) },
        { id: 'records', label: 'Records' },
        { id: 'quit', label: 'Quit to menu' },
      ].filter(Boolean);
    }

    // Regular season. The fixture the buttons act on is the SELECTED one — with two franchises
    // there are two, and up/down moves between them.
    const fixtures = season.weekFixtures();
    const g = fixtures[Math.min(ui.list.index, fixtures.length - 1)] || null;
    const derby = season.isDerby(g);
    const canFill = g && !g.played && !derby && season.careerMode() !== 'solo';
    return [
      g && !g.played
        ? { id: 'play', label: derby ? 'Play — head to head' : season.careerMode() === 'coop' ? 'Play — together' : 'Play game' }
        : null,
      canFill ? { id: 'playFill', label: 'Play — P2 takes them' } : null,
      g && !g.played ? { id: 'simGame', label: 'Sim it' } : null,
      fixtures.every((x) => x.played) ? { id: 'nextWeek', label: 'Next week' } : null,
      switcher,
      { id: 'standings', label: 'Standings' },
      { id: 'roster', label: 'Roster' },
      { id: 'draft', label: scoutingLabel(ui, league) },
      { id: 'market', label: 'Free agents' },
      { id: 'trade', label: 'Trade' },
      { id: 'records', label: 'Records' },
      { id: 'quit', label: 'Quit' },
    ].filter(Boolean);
  }

  if (ui.view === VIEW.ROSTER) {
    const p = selectedRow(ui, season, league);
    const canSign = off && p && p.years <= 0;
    const team = focusTeam(ui, league);
    const left = p ? trainLeft(league, team, p) : 0;
    const practice = { id: 'train', label: p && left ? `Train him (${trainCost(p)})` : 'Train him', disabled: !left };
    const keep = { id: 'resign', label: canSign ? `Re-sign (${askingPrice(p)})` : 'Re-sign', disabled: !canSign };
    return [
      // Whichever of the two this screen is mostly for goes under the thumb.
      ...(season.stage() === STAGE.RESIGN ? [keep, practice] : [practice, keep]),
      { id: 'release', label: 'Release', disabled: !p },
      { id: 'career', label: ui.career ? 'Show ratings' : 'Show career' },
      { id: 'back', label: 'Back' },
    ];
  }
  if (ui.view === VIEW.MARKET) {
    const p = selectedRow(ui, season, league);
    return [
      { id: 'sign', label: p ? `Sign (${salaryFor(p)})` : 'Sign', disabled: !p },
      { id: 'career', label: ui.career ? 'Show ratings' : 'Show career' },
      { id: 'pos', label: `Position: ${ui.pos || 'all'}` },
      { id: 'back', label: 'Back' },
    ];
  }
  if (ui.view === VIEW.DRAFT) {
    const p = selectedRow(ui, season, league);
    const team = draftSeat(ui, league);
    const trips = league.scouting?.[team] || 0;
    const live = season.stage() === STAGE.DRAFT;
    const clock = live ? onTheClock(league.draft) : null;
    const mine = clock !== null && isUserTeam(league, clock);
    const offer = mine ? draftOffer(league) : null;
    return [
      mine ? { id: 'pick', label: 'Draft him', disabled: !p } : null,
      mine ? { id: 'autopick', label: 'Auto-pick' } : null,
      offer ? { id: 'offer', label: `Trade down with ${abbr(offer.team)}` } : null,
      live && !mine && clock !== null ? { id: 'skip', label: 'Skip to my pick' } : null,
      live && clock === null ? { id: 'nextStage', label: 'See the grades' } : null,
      season.stage() === STAGE.CLASS ? null
        : { id: 'scout', label: `Scout him (${trips} left)`, disabled: !p || trips < 1 || intelOn(p, team) >= 3 },
      { id: 'pos', label: `Position: ${ui.pos || 'all'}` },
      live ? { id: 'trade', label: 'Trade' } : null,
      { id: 'back', label: 'Back' },
    ].filter(Boolean);
  }
  if (ui.view === VIEW.PAPER) return [{ id: 'back', label: 'Turn the page' }];
  if (ui.view === VIEW.CLASS) {
    return [{ id: 'nextStage', label: 'Start next season' }, { id: 'back', label: 'Back' }];
  }
  if (BOOKISH.includes(ui.view)) {
    return [
      ...(ui.view === VIEW.RECORDS ? [{ id: 'cat', label: `Next: ${catOf(nextCat(ui)).label}` }, { id: 'scope', label: `Showing: ${scopeLabel(ui)}` }] : [{ id: 'records', label: 'Records' }]),
      ui.view === VIEW.HALL ? null : { id: 'hall', label: 'Hall of Fame' },
      ui.view === VIEW.HISTORY ? null : { id: 'history', label: 'Champions' },
      ui.view === VIEW.CLUBS ? null : { id: 'clubs', label: 'The clubs' },
      ui.view === VIEW.DRAFTS || !league.draftLog?.length ? null : { id: 'drafts', label: 'Past drafts' },
      { id: 'back', label: 'Back' },
    ].filter(Boolean);
  }
  if (ui.view === VIEW.TRADE) {
    return [
      { id: 'toggle', label: ui.tradeSide === 0 ? 'Offer this' : 'Ask for this' },
      { id: 'side', label: ui.tradeSide === 0 ? 'Go to theirs' : 'Go to mine' },
      { id: 'kind', label: ui.tradePicks ? 'Show players' : 'Show picks' },
      { id: 'otherTeam', label: `Team: ${abbr(ui.tradeTeam)}` },
      { id: 'propose', label: 'Propose' },
      { id: 'clearTrade', label: 'Clear' },
      { id: 'back', label: 'Back' },
    ];
  }
  return [{ id: 'back', label: 'Back' }];
}

function offseasonButton(season) {
  const s = season.stage();
  if (s === STAGE.RESULTS) return 'Age the league';
  if (s === STAGE.AGING) return 'Expire contracts';
  if (s === STAGE.RESIGN) return 'Open free agency';
  if (s === STAGE.FREE_AGENCY) return 'Hold the combine';
  if (s === STAGE.COMBINE) return 'Start the draft';
  if (s === STAGE.DRAFT) return 'See the grades';
  if (s === STAGE.CLASS) return 'Start next season';
  return 'Continue';
}

/** Whose draft room it is: the franchise on the clock if a person owns it, or the one being managed. */
function draftSeat(ui, league) {
  const clock = onTheClock(league.draft);
  return clock !== null && isUserTeam(league, clock) ? clock : focusTeam(ui, league);
}
const scoutingLabel = (ui, league) => `Scouting (${league.scouting?.[focusTeam(ui, league)] || 0})`;
const POSITIONS = ['', 'QB', 'RB', 'WR', 'C', 'G', 'DL', 'LB', 'CB', 'S'];

function runAction(ui, season, league, id) {
  const goto = (v) => { ui.view = v; ui.list = createList(); ui.list2 = createList(); ui.action = 0; };

  switch (id) {
    case 'play': return { type: 'play', game: selectedFixture(ui, season, league), fill: false };
    case 'playFill': return { type: 'play', game: selectedFixture(ui, season, league), fill: true };
    case 'switchFocus': {
      const n = userTeamsOf(league).length;
      ui.focus = (ui.focus + 1) % n;
      say(ui, `Now managing ${fullName(TEAMS[focusTeam(ui, league)]).toUpperCase()}`);
      ui.list = createList();
      ui.list2 = createList();
      // The trade screen's partner cannot be the team you just switched to.
      if (ui.tradeTeam === focusTeam(ui, league)) ui.tradeTeam = (ui.tradeTeam + 1) % teamsIn(league);
      return null;
    }
    case 'simGame': {
      const g = selectedFixture(ui, season, league);
      if (!g) return null;
      if (league.phase === PHASE.PLAYOFFS) {
        const r = season.simUserPlayoffGame();
        say(ui, r ? `${abbr(g.away)} ${g.as} at ${abbr(g.home)} ${g.hs}` : 'Nothing to sim.');
        if (r && season.paper(focusTeam(ui, league))) goto(VIEW.PAPER);
      } else {
        season.simFixture(g);
        say(ui, `${abbr(g.away)} ${g.as} at ${abbr(g.home)} ${g.hs}`);
      }
      season.persist();
      return null;
    }
    case 'nextWeek': {
      const r = season.advanceWeek();
      say(ui, r.type === 'playoffs' ? 'THE PLAYOFFS ARE SET' : `Week ${r.week + 1}`);
      if (season.paper(focusTeam(ui, league))) goto(VIEW.PAPER);
      return null;
    }
    case 'simRound': {
      const r = season.simPlayoffRound();
      if (r.type === 'champion') say(ui, `${fullName(TEAMS[r.champion]).toUpperCase()} WIN THE BLITZ BOWL`);
      else if (r.type === 'round') say(ui, `On to the ${r.name}`);
      if (season.paper(focusTeam(ui, league))) goto(VIEW.PAPER);
      return null;
    }
    case 'nextStage': {
      const r = season.advanceOffseason();
      if (!r) return null;
      if (r.stage === STAGE.DONE) {
        goto(VIEW.HUB);
        say(ui, `${r.year} SEASON — good luck${r.cut?.length ? `.  Cut to make room: ${r.cut.map((p) => p.name.last).join(', ')}` : ''}`);
      } else if (r.stage === STAGE.COMBINE) { say(ui, `THE COMBINE IS DONE. ${SEASON.SCOUT_COMBINE} more scouting trips`); goto(VIEW.DRAFT); }
      else if (r.stage === STAGE.CLASS) goto(VIEW.CLASS);
      else if (r.stage === STAGE.AGING) { say(ui, `${r.retired.length} players retired`); goto(VIEW.RETIRED); }
      else if (r.stage === STAGE.RESIGN) { say(ui, `${r.expiring.length} contracts are up`); goto(VIEW.ROSTER); }
      else if (r.stage === STAGE.FREE_AGENCY) { say(ui, `${league.freeAgents.length} on the market`); goto(VIEW.MARKET); }
      else if (r.stage === STAGE.DRAFT) goto(VIEW.DRAFT);
      return null;
    }

    case 'resign': {
      const p = selectedRow(ui, season, league);
      if (!p) return null;
      const r = resign(league, focusTeam(ui, league), p.id, 3);
      say(ui, r.ok ? `${p.name.last} re-signed for ${r.price}` : r.why);
      season.persist();
      return null;
    }
    case 'train': {
      const p = selectedRow(ui, season, league);
      if (!p) return null;
      const r = season.train(focusTeam(ui, league), p.id);
      say(ui, r.ok ? `${p.name.last.toUpperCase()} IS NOW A ${r.overall}:   ${Object.entries(r.up).map(([k, v]) => `${RATING_LABEL[k].toUpperCase()} +${v}`).join('   ')}` : r.why);
      // Getting better can move him up the table. The cursor goes with him.
      moveTo(ui, rowsFor(ui, season, league).indexOf(p));
      return null;
    }
    case 'release': {
      const p = selectedRow(ui, season, league);
      if (!p) return null;
      release(league, focusTeam(ui, league), p.id);
      say(ui, `${p.name.last} released`);
      season.persist();
      return null;
    }
    case 'sign': {
      const p = selectedRow(ui, season, league);
      if (!p) return null;
      const r = signFreeAgent(league, focusTeam(ui, league), p.id);
      say(ui, r.ok ? `${p.name.last} signed for ${r.price}` : r.why);
      season.persist();
      return null;
    }
    case 'pick': {
      const p = selectedRow(ui, season, league);
      if (!p) return null;
      const took = season.pickFor(p.id);
      say(ui, took ? revealed(took) : 'Not your pick.');
      return null;
    }
    case 'autopick': {
      const took = season.autoPickForUser();
      say(ui, took ? revealed(took) : 'Not your pick.');
      return null;
    }
    case 'skip': season.draftSkip(); return null;
    case 'offer': {
      const o = season.acceptOffer();
      if (o) say(ui, `Done. You move down and get ${o.get.map((k) => pickLabel(league, k)).join(' and ')}`);
      return null;
    }
    case 'scout': {
      const p = selectedRow(ui, season, league);
      if (!p) return null;
      const r = season.scout(draftSeat(ui, league), p.id);
      say(ui, !r.ok ? r.why : r.level >= 3 ? `You know everything about ${p.name.last}` : `A closer look at ${p.name.last}`);
      // He may have moved on a board sorted by what you think. The cursor stays on him.
      moveTo(ui, rowsFor(ui, season, league).indexOf(p));
      return null;
    }
    case 'pos': ui.pos = POSITIONS[(POSITIONS.indexOf(ui.pos) + 1) % POSITIONS.length]; moveTo(ui, 0); return null;
    case 'side': ui.tradeSide = 1 - ui.tradeSide; return null;
    case 'kind': ui.tradePicks = !ui.tradePicks; ui.list = createList(); ui.list2 = createList(); return null;

    case 'toggle': {
      const p = selectedRow(ui, season, league);
      if (!p) return null;
      const bag = ui.tradeSide === 0 ? ui.myOffer : ui.theirOffer;
      const at = bag.indexOf(p.id);
      if (at >= 0) bag.splice(at, 1);
      else bag.push(p.id);
      return null;
    }
    case 'otherTeam': {
      // A rival's team is a legal trade partner — trading with the other person is half the point.
      do { ui.tradeTeam = (ui.tradeTeam + 1) % teamsIn(league); } while (ui.tradeTeam === focusTeam(ui, league));
      ui.theirOffer = [];
      ui.list2 = createList();
      return null;
    }
    case 'clearTrade': { ui.myOffer = []; ui.theirOffer = []; return null; }
    case 'propose': {
      const r = executeTrade(league, focusTeam(ui, league), ui.myOffer, ui.tradeTeam, ui.theirOffer);
      if (r.ok) {
        say(ui, `Trade accepted — ${r.gave} out, ${r.got} in`);
        ui.myOffer = []; ui.theirOffer = [];
        season.persist();
      } else {
        say(ui, r.why + (r.need ? ` (${r.give} offered, ${r.need} wanted)` : ''));
      }
      return null;
    }

    case 'standings': goto(VIEW.STANDINGS); return null;
    case 'roster': goto(VIEW.ROSTER); return null;
    case 'market': goto(VIEW.MARKET); return null;
    case 'draft': goto(VIEW.DRAFT); return null;
    case 'grades': goto(VIEW.CLASS); return null;
    case 'drafts': goto(VIEW.DRAFTS); return null;
    case 'records': goto(VIEW.RECORDS); return null;
    case 'hall': goto(VIEW.HALL); return null;
    case 'clubs': goto(VIEW.CLUBS); return null;
    case 'retired': goto(VIEW.RETIRED); return null;
    // The button stays under the thumb, so pressing it again turns to the next list.
    case 'cat': ui.cat = nextCat(ui); ui.list = createList(); return null;
    case 'scope': ui.scope = nextScope(ui); ui.list = createList(); return null;
    case 'career': ui.career = !ui.career; return null;
    case 'trade': goto(VIEW.TRADE); ui.tradeSide = 0; return null;
    case 'bracket': goto(VIEW.BRACKET); return null;
    case 'history': goto(VIEW.HISTORY); return null;
    case 'back': goto(VIEW.HUB); return null;
    case 'quit': return { type: 'exit' };
    default: return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Row sources — one per screen, so the list widget stays generic
// ---------------------------------------------------------------------------------------------

const atPos = (ui, list) => (ui.pos ? list.filter((p) => p.role === ui.pos) : list);
const market = (ui, league) => atPos(ui, league.freeAgents).slice().sort((a, b) => b.overall - a.overall);
/** The board as YOUR scouts would rank it. It re-sorts as you learn. */
function draftBoard(ui, league) {
  const team = draftSeat(ui, league);
  return atPos(ui, boardOf(league)).slice().sort((a, b) => lookOverall(b, team) - lookOverall(a, team) || a.board - b.board);
}
const tradeRows = (ui, league, team) => (ui.tradePicks ? picksOf(league, team) : league.rosters[team].players);

function moveTo(ui, i) {
  ui.list.index = Math.max(0, i);
  ui.list.top = Math.max(0, Math.min(ui.list.top, ui.list.index));
  if (ui.list.index >= ui.list.top + visibleRows(ui)) ui.list.top = ui.list.index - visibleRows(ui) + 1;
}

/** The moment you find out. */
function revealed(p) {
  const how = surprise(p.overall, p.drafted.thought);
  const { thought } = p.drafted;
  return `${p.name.first} ${p.name.last}, ${p.role}. ${how > 0 ? `A STEAL: he is really a ${p.overall}` : how < 0 ? `Oh no. He is only a ${p.overall}`
    : p.overall === thought ? `He is a ${p.overall}, just as you thought` : `He is a ${p.overall}. You had him at ${thought}`}`;
}

function rowsFor(ui, season, league) {
  switch (ui.view) {
    case VIEW.STANDINGS: return [];                  // one page, nothing to scroll
    case VIEW.ROSTER: return league.rosters[focusTeam(ui, league)].players;
    case VIEW.MARKET: return market(ui, league);
    case VIEW.DRAFT: return draftBoard(ui, league);
    case VIEW.CLASS: return league.draft ? gradeDraft(league.draft) : [];
    case VIEW.DRAFTS: return pastPicks(league);
    case VIEW.TRADE:
      return tradeRows(ui, league, ui.tradeSide === 0 ? focusTeam(ui, league) : ui.tradeTeam);
    case VIEW.HISTORY: return championRows(league);
    case VIEW.RECORDS: return recordRows(ui, league);
    case VIEW.HALL: return hallOfFame(league);
    case VIEW.CLUBS: return clubRows(league);
    case VIEW.RETIRED: return retiredRows(league);
    case VIEW.BRACKET: return league.playoffs ? league.playoffs.games : [];
    // The HUB's rows are this week's human fixtures — one in a solo career, two when the rivals
    // are both playing. The cursor over them is what the play and sim buttons act on.
    default: return season.weekFixtures();
  }
}

/**
 * The fixture the hub's buttons act on.
 *
 * In a rival career the hub lists two and the cursor picks between them. In the playoffs only one
 * human game is ever live at a time, so the bracket's own lookup wins.
 */
function selectedFixture(ui, season, league) {
  if (league.phase === PHASE.PLAYOFFS) return season.playoffGame();
  const fixtures = season.weekFixtures();
  return fixtures[Math.min(ui.list.index, fixtures.length - 1)] || null;
}

const selectedRow = (ui, season, league) => rowsFor(ui, season, league)[activeList(ui).index] || null;

// ---------------------------------------------------------------------------------------------
// Draw
// ---------------------------------------------------------------------------------------------

export function drawSeasonUI(ctx, ui, season) {
  const league = season.current();
  if (!league) return;
  const zones = [];

  if (ui.view === VIEW.HUB) drawHub(ctx, ui, season, league, zones);
  else if (ui.view === VIEW.STANDINGS) drawStandings(ctx, league);
  else if (ui.view === VIEW.ROSTER) drawRoster(ctx, ui, season, league, zones);
  else if (ui.view === VIEW.MARKET) drawMarket(ctx, ui, league, zones);
  else if (ui.view === VIEW.DRAFT) drawDraft(ctx, ui, league, zones);
  else if (ui.view === VIEW.TRADE) drawTrade(ctx, ui, league, zones);
  else if (ui.view === VIEW.BRACKET) drawBracket(ctx, ui, league, zones);
  else if (ui.view === VIEW.HISTORY) drawHistory(ctx, ui, league, zones);
  else if (ui.view === VIEW.CLASS) drawClass(ctx, ui, league, zones);
  else if (ui.view === VIEW.DRAFTS) drawPastDrafts(ctx, ui, league, zones);
  else if (ui.view === VIEW.RECORDS) drawRecords(ctx, ui, league, zones, (e) => userTeamsOf(league).some((t) => league.rosters[t].players.includes(e.man)));
  else if (ui.view === VIEW.HALL) drawHall(ctx, ui, league, zones);
  else if (ui.view === VIEW.CLUBS) drawClubs(ctx, ui, league, zones, (t) => t != null && isUserTeam(league, t));
  else if (ui.view === VIEW.PAPER) drawPaper(ctx, season.paper(focusTeam(ui, league)), focusTeam(ui, league));
  else if (ui.view === VIEW.RETIRED) drawRetired(ctx, ui, league, zones, (t) => t != null && isUserTeam(league, t));

  const acts = actionsFor(ui, season, league);
  zones.push(...drawActions(ctx, acts, VIEW_H - 68, ui.action));

  if (season.saveFailed()) {
    boldText(ctx, 'THIS CAREER IS NOT SAVING. THE BROWSER IS FULL: ERASE AN OLD CAREER.', VIEW_W / 2, 92, 14, '#ff6b4a', 'center');
  }
  if (ui.message) {
    ctx.globalAlpha = Math.min(1, ui.messageT * 1.4);
    boldText(ctx, ui.message, VIEW_W / 2, VIEW_H - 78, 17, '#8fd6a0', 'center');
    ctx.globalAlpha = 1;
  }

  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(150,168,195,0.55)';
  ctx.textAlign = 'center';
  ctx.fillText(legend('ARROWS move   LEFT/RIGHT picks an action   ENTER confirms   BACKSPACE goes back'),
    VIEW_W / 2, VIEW_H - 11);

  registerTapZones(zones);
}

/**
 * The week view: who you are, how you are doing, and who is next.
 *
 * In a rival career this shows BOTH franchises — two record cards, two fixtures, and a cursor over
 * the fixtures because the play and sim buttons act on whichever one is selected. When the two
 * rivals are drawn against each other there is only one fixture and it is marked as the derby.
 */
/** The forecast for a home game this week. The game is played in exactly this. */
const skyAt = (season, league, home) => skyWords(forecastFor(TEAMS[home].abbr, season.skyWeek(), league.year, forcedSky()));

function drawHub(ctx, ui, season, league, zones) {
  const teams = userTeamsOf(league);
  const rival = league.careerMode === 'rival';
  const focus = focusTeam(ui, league);
  const phaseLabel = league.phase === PHASE.OFFSEASON
    ? `${league.year} OFFSEASON — ${stageLabel(season.stage())}`
    : league.phase === PHASE.PLAYOFFS
      ? `${league.year} ${roundName(league.playoffs.round)}`
      : `${league.year}  ·  WEEK ${Math.min(league.week + 1, SEASON.WEEKS)} OF ${SEASON.WEEKS}`;

  const title = rival
    ? `${TEAMS[teams[0]].name.toUpperCase()}   vs   ${TEAMS[teams[1]].name.toUpperCase()}`
    : fullName(TEAMS[teams[0]]).toUpperCase();
  drawFrame(ctx, title, phaseLabel + (league.careerMode === 'coop' ? '   ·   CO-OP' : ''));

  // One card per franchise, so a rival career shows both records side by side.
  if (rival) {
    teams.forEach((t, i) => {
      const rec = league.records[t];
      const r = league.rosters[t];
      const x = 90 + i * 560;
      card(ctx, x, 116, 260, 86, `P${i + 1}  ${TEAMS[t].abbr}`, recLine(rec), onDark(TEAMS[t]));
      card(ctx, x + 280, 116, 260, 86, 'RATING / CAP', `${r.overall} · ${capRoom(r)}`,
        t === focus ? '#ffd23f' : '#7fb6ff');
    });
  } else {
    const rec = league.records[teams[0]];
    const roster = league.rosters[teams[0]];
    card(ctx, 90, 116, 320, 86, 'RECORD', recLine(rec), onDark(TEAMS[teams[0]]));
    card(ctx, 480, 116, 320, 86, 'TEAM RATING', String(roster.overall), '#7fb6ff');
    card(ctx, 870, 116, 320, 86, 'CAP ROOM', String(capRoom(roster)),
      capRoom(roster) < 0 ? '#ff6b4a' : '#8fd6a0');
  }

  if (league.phase === PHASE.REGULAR) {
    const fixtures = season.weekFixtures();
    const sel = Math.min(ui.list.index, Math.max(0, fixtures.length - 1));
    boldText(ctx, fixtures.length > 1 ? 'THIS WEEK — UP/DOWN TO CHOOSE' : 'THIS WEEK',
      VIEW_W / 2, 224, 14, 'rgba(160,180,205,0.8)', 'center');

    fixtures.forEach((g, i) => {
      const y = 258 + i * 76;
      const on = i === sel && fixtures.length > 1;
      const derby = season.isDerby(g);
      const mineIdx = teams.indexOf(g.home) >= 0 ? teams.indexOf(g.home) : teams.indexOf(g.away);
      const me = teams[Math.max(0, mineIdx)];
      const opp = g.home === me ? g.away : g.home;

      if (on) {
        ctx.fillStyle = 'rgba(52,74,110,0.55)';
        roundRect(ctx, 300, y - 26, 680, 66, 8);
        ctx.fill();
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 2;
        roundRect(ctx, 300, y - 26, 680, 66, 8);
        ctx.stroke();
      }
      // The derby badge goes ABOVE the names, centred; the P1/P2 marker goes on the left where it
      // labels the row. Both at x=330 put the badge straight through the team names.
      if (derby) boldText(ctx, 'HEAD TO HEAD', VIEW_W / 2, y - 19, 12, '#ffd23f', 'center');
      else if (rival) boldText(ctx, `P${mineIdx + 1}`, 330, y + 4, 14, 'rgba(170,190,215,0.8)');
      const label = derby
        ? `${fullName(TEAMS[g.away]).toUpperCase()}  at  ${fullName(TEAMS[g.home]).toUpperCase()}`
        : `${g.home === me ? 'vs' : 'at'}  ${fullName(TEAMS[opp]).toUpperCase()}`;
      boldText(ctx, label, VIEW_W / 2, y + 6, derby ? 24 : 26, '#fff', 'center');
      const line = g.played
        ? `${abbr(g.away)} ${g.as}  —  ${abbr(g.home)} ${g.hs}`
        : `${recLine(league.records[opp])}   ·   RATING ${league.rosters[opp].overall}   ·   ${skyAt(season, league, g.home)}`;
      // Never the team's own colour: some of them are near-black, and the record has to be legible.
      const sub = g.played
        ? (won(g, me) ? '#8fd6a0' : '#ff8a6b')
        : '#cfe0f5';
      boldText(ctx, line, VIEW_W / 2, y + 30, 15, sub, 'center');
      zones.push({ id: `row:${i}`, x: 300, y: y - 26, w: 680, h: 66 });
    });

    // The rest of the league's week, so the hub is not just your own fixture.
    const top = 258 + fixtures.length * 76 + (fixtures.length > 1 ? 14 : 46);
    const others = (league.schedule[league.week] || []).filter((x) => !fixtures.includes(x));
    // Your division on the left, and everybody else's afternoon on the right.
    drawDivision(ctx, league, focus, 96, top + 8, 420);
    boldText(ctx, 'AROUND THE LEAGUE', 580, top + 8, 13, '#f5c518');
    others.slice(0, 20).forEach((x, i) => {
      const text = x.played ? `${abbr(x.away)} ${x.as}  ${abbr(x.home)} ${x.hs}` : `${abbr(x.away)} @ ${abbr(x.home)}`;
      boldText(ctx, text, 580 + (i % 5) * 124, top + 29 + Math.floor(i / 5) * 21, 13,
        x.played ? 'rgba(200,214,234,0.9)' : 'rgba(150,168,195,0.6)');
    });
    drawInjuryReport(ctx, league, focus, top + 122);
    // Two franchises leave room for the goals or the records, and there is something to do about the goals.
    if (!rival) drawRecordWatch(ctx, league, focus, top + 148);
    drawGoals(ctx, season, focus, 574);
  } else if (league.phase === PHASE.PLAYOFFS) {
    const mine = season.playoffGame();
    if (mine) {
      const me = teams.includes(mine.home) ? mine.home : mine.away;
      const opp = mine.home === me ? mine.away : mine.home;
      boldText(ctx, season.isDerby(mine) ? 'HEAD TO HEAD' : roundName(league.playoffs.round),
        VIEW_W / 2, 246, 15, season.isDerby(mine) ? '#ffd23f' : 'rgba(160,180,205,0.8)', 'center');
      boldText(ctx, `${mine.home === me ? 'vs' : 'at'}  ${fullName(TEAMS[opp]).toUpperCase()}`,
        VIEW_W / 2, 284, 32, '#fff', 'center');
      boldText(ctx, skyAt(season, league, mine.home), VIEW_W / 2, 312, 15, '#9fd2ff', 'center');
    } else if (season.userAlive()) {
      boldText(ctx, 'YOU HAVE ADVANCED', VIEW_W / 2, 274, 30, '#8fd6a0', 'center');
    } else {
      boldText(ctx, 'YOUR SEASON IS OVER', VIEW_W / 2, 274, 30, '#ff8a6b', 'center');
      boldText(ctx, 'Watch it out, or skip to the offseason', VIEW_W / 2, 306, 15, 'rgba(180,196,220,0.7)', 'center');
    }
    drawMiniBracket(ctx, league, 344);
    if (mine) drawGoals(ctx, season, focus, 590, true);
  } else {
    drawOffseasonPanel(ctx, season, league, focus);
  }
}
function stageLabel(s) {
  return ({
    [STAGE.RESULTS]: 'SEASON REVIEW',
    [STAGE.AGING]: 'RETIREMENTS',
    [STAGE.RESIGN]: 'RE-SIGNINGS',
    [STAGE.FREE_AGENCY]: 'FREE AGENCY',
    [STAGE.COMBINE]: 'THE COMBINE',
    [STAGE.DRAFT]: 'THE DRAFT',
    [STAGE.CLASS]: 'DRAFT GRADES',
  })[s] || 'OFFSEASON';
}

function drawOffseasonPanel(ctx, season, league, focus) {
  const last = league.history[league.history.length - 1];
  if (last) {
    boldText(ctx, `${last.year} BLITZ BOWL`, VIEW_W / 2, 258, 15, 'rgba(160,180,205,0.8)', 'center');
    boldText(ctx, fullName(TEAMS[last.champion]).toUpperCase(), VIEW_W / 2, 300, 34,
      last.userWon ? '#ffd23f' : '#fff', 'center');
    for (const x of [150, VIEW_W - 150]) teamBadge(ctx, last.champion, x, 304, 42);
    boldText(ctx, `beat ${fullName(TEAMS[last.runnerUp]).toUpperCase()}`, VIEW_W / 2, 330, 16,
      'rgba(180,196,220,0.75)', 'center');
    if (last.userWon) boldText(ctx, 'THAT IS YOU. CHAMPIONS.', VIEW_W / 2, 372, 26, '#ffd23f', 'center');
    else boldText(ctx, `You finished ${last.userRecord}`, VIEW_W / 2, 368, 18, 'rgba(200,214,234,0.85)', 'center');
  }
  if (last?.rookie) {
    boldText(ctx, `ROOKIE OF THE YEAR: ${last.rookie.name.toUpperCase()}, ${last.rookie.role}, ${abbr(last.rookie.team)}  (PICK ${last.rookie.pick})`,
      VIEW_W / 2, 404, 14, isUserTeam(league, last.rookie.team) ? '#ffd23f' : 'rgba(180,196,220,0.8)', 'center');
  }
  if (last?.mvp) {
    boldText(ctx, `MOST VALUABLE PLAYER: ${last.mvp.name.toUpperCase()}, ${last.mvp.role}, ${abbr(last.mvp.team)}`, VIEW_W / 2, last.rookie ? 226 : 404, 16,
      isUserTeam(league, last.mvp.team) ? '#ffd23f' : '#dfe6f0', 'center');
  }
  const s = season.stage();
  const steps = [STAGE.RESULTS, STAGE.AGING, STAGE.RESIGN, STAGE.FREE_AGENCY, STAGE.COMBINE, STAGE.DRAFT, STAGE.CLASS];
  const at = steps.indexOf(s);
  const w = 170;
  const x0 = (VIEW_W - (steps.length * w)) / 2;
  steps.forEach((st, i) => {
    const done = i < at;
    const now = i === at;
    ctx.fillStyle = now ? 'rgba(48,70,104,0.95)' : 'rgba(14,20,32,0.85)';
    roundRect(ctx, x0 + i * w + 6, 430, w - 12, 40, 6);
    ctx.fill();
    ctx.strokeStyle = now ? '#ffd23f' : done ? 'rgba(143,214,160,0.5)' : 'rgba(140,170,215,0.22)';
    ctx.lineWidth = now ? 3 : 2;
    roundRect(ctx, x0 + i * w + 6, 430, w - 12, 40, 6);
    ctx.stroke();
    boldText(ctx, stageLabel(st), x0 + i * w + w / 2, 456, 12,
      now ? '#ffd23f' : done ? '#8fd6a0' : 'rgba(150,168,195,0.55)', 'center');
  });
  stageNotes(season, league, s, focus).forEach((line, i) => boldText(ctx, line, VIEW_W / 2, 512 + i * 28, i ? 15 : 18,
    i ? 'rgba(196,210,232,0.9)' : '#ffffff', 'center'));
}

/** What this step of the spring means for YOU: what happened, and what there is to do about it. */
function stageNotes(season, league, stage, team) {
  const list = (men, n = 4) => men.slice(0, n).join('   ·   ') + (men.length > n ? `   +${men.length - n}` : '');
  const man = (p) => `${p.role} ${p.name.last} ${p.overall}`;
  const best = (men) => men.slice().sort((a, b) => b.overall - a.overall);
  switch (stage) {
    case STAGE.RESULTS: {
      const c = season.club(team);
      const o = OWNER.find((x) => x.id === c.owner?.id);
      return ['Everybody gets a year older. Some of them will call it a career.',
        ...(o ? [c.owner.met ? `The owner asked you to ${o.say.toLowerCase()}, and you did: +${o.pts} practice points` : `The owner asked you to ${o.say.toLowerCase()}. He is not pleased`] : []),
        `You have ${c.pts} practice points. Spend them on ROSTER`];
    }
    case STAGE.AGING: {
      const gone = season.retiredFrom(team).sort((a, b) => b.overall - a.overall);
      return [gone.length ? 'They have hung it up:' : 'Nobody on your team retired.', ...(gone.length ? [list(gone.map((r) => `${r.role} ${r.name.split(' ').pop()}, ${r.age}`))] : [])];
    }
    case STAGE.RESIGN: {
      const up = best(league.rosters[team].players.filter((p) => p.years <= 0));
      return up.length ? ['Out of contract. Open ROSTER and re-sign the ones you want, or they walk:', list(up.map(man))] : ['Everybody is signed.'];
    }
    case STAGE.FREE_AGENCY: return [`You have ${capRoom(league.rosters[team])} to spend. The best of what is out there:`, list(best(league.freeAgents).map(man))];
    case STAGE.COMBINE: return ['Everybody has been timed and measured. Spend your scouting trips now.', classHeadline(league)];
    case STAGE.DRAFT: {
      const mine = picksOf(league, team).filter((k) => k.year === classYear(league));
      return ['It is draft night.', mine.length ? `You pick ${list(mine.map((k) => `#${slotOf(league, k)}`), 6)}` : 'You have traded away every pick you had.'];
    }
    case STAGE.CLASS: {
      const got = league.draft?.taken.filter((t) => t.team === team) || [];
      const grade = league.draft && gradeDraft(league.draft).find((r) => r.team === team)?.grade;
      return [`The papers give your draft: ${grade || '-'}`, list(got.map((t) => `#${t.pick} ${t.role} ${t.name.split(' ').pop()}`), 6)];
    }
    default: return [];
  }
}

const gamesLeft = (p) => `${p.hurt.games} GAME${p.hurt.games === 1 ? '' : 'S'}`;

/** What to try and do this week, what it pays, and what the owner is after. */
function drawGoals(ctx, season, team, y, tight = false) {
  const c = season.club(team);
  const goals = c.last ? c.last.rows : season.goalsNow(team, null, paceOf(quarterSeconds()));
  const o = ownerWants(c);
  boldText(ctx, c.last ? `LAST GAME PAID ${c.last.earned}` : "THIS WEEK'S GOALS", 96, y, 13, '#f5c518');
  boldText(ctx, `PRACTICE POINTS: ${c.pts}`, VIEW_W - 96, y, 13, c.pts ? '#8fd6a0' : 'rgba(170,188,212,0.8)', 'right');
  if (o && !tight) boldText(ctx, `THE OWNER WANTS YOU TO ${o.say}  (+${o.pts})`, VIEW_W / 2, y, 13, 'rgba(214,226,242,0.9)', 'center');
  const w = 352;
  goals.forEach((g, i) => {
    const x = 96 + i * (w + 16);
    ctx.fillStyle = g.done ? 'rgba(30,62,42,0.95)' : 'rgba(14,20,32,0.95)';
    roundRect(ctx, x, y + 10, w, 38, 7);
    ctx.fill();
    ctx.strokeStyle = g.done ? '#8fd6a0' : 'rgba(140,170,215,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '900 13px "Arial Black", system-ui, sans-serif';
    const size = Math.min(13, (13 * (w - 66)) / ctx.measureText(g.text).width);
    boldText(ctx, g.text, x + 14, y + 34, size, c.last && !g.done ? 'rgba(170,186,210,0.6)' : '#ffffff');
    boldText(ctx, c.last ? (g.done ? `+${g.pts}` : '-') : `+${g.pts}`, x + w - 14, y + 34, 15, g.done || !c.last ? '#8fd6a0' : 'rgba(170,186,210,0.6)', 'right');
  });
}

/** The injury report: who your franchise is without, along the foot of the hub. */
function drawInjuryReport(ctx, league, team, y) {
  const out = hurtOn(league.rosters[team]);
  const text = out.length
    ? out.slice(0, 3).map((p) => `${p.role} ${p.name.last.toUpperCase()} (${p.hurt.what}, ${gamesLeft(p)})`).join('   ·   ')
      + (out.length > 3 ? `   +${out.length - 3}` : '')
    : 'EVERYBODY IS FIT';
  boldText(ctx, `INJURY REPORT — ${text}`, VIEW_W / 2, y, 13, out.length ? '#ff8a6b' : 'rgba(143,214,160,0.8)', 'center');
}

/** What somebody of yours could do this week that people would remember, and who is on his last lap. */
function drawRecordWatch(ctx, league, team, y) {
  const lines = inReach(league, team, 1.6).slice(0, 2).map((m) => {
    if (m.round) return `${m.role} ${m.last.toUpperCase()} NEEDS ${comma(m.need)} FOR ${comma(m.round)} CAREER ${m.say.toUpperCase()}`;
    const where = m.kind === 'season' ? 'THE SEASON RECORD' : m.rank === 1 ? 'THE ALL-TIME RECORD' : `${nth(m.rank)} ALL TIME`;
    return `${m.role} ${m.last.toUpperCase()} NEEDS ${comma(m.need)} ${(m.need === 1 ? m.one : m.say).toUpperCase()} TO PASS ${m.who.toUpperCase()} FOR ${where}`;
  });
  const last = league.rosters[team].players.filter((p) => p.last);
  if (last.length) lines.push(`LAST SEASON FOR ${last.map((p) => `${p.role} ${p.name.last.toUpperCase()}`).join(', ')}`);
  lines.slice(0, 2).forEach((l, i) => boldText(ctx, l, VIEW_W / 2, y + i * 19, 13, i ? 'rgba(255,210,63,0.75)' : '#ffd23f', 'center'));
}

const won = (g, team) => (g.home === team ? g.hs > g.as : g.as > g.hs);

function card(ctx, x, y, w, h, label, value, colour) {
  ctx.fillStyle = 'rgba(14,20,32,0.9)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,215,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 9);
  ctx.stroke();
  boldText(ctx, label, x + w / 2, y + 26, 13, 'rgba(150,170,200,0.8)', 'center');
  boldText(ctx, value, x + w / 2, y + 72, 38, colour, 'center');
}

/** One division: a heading and four rows. `w` wide enough for a name and a record, more with `full`. */
function drawDivision(ctx, league, of, x, y, w, full = false) {
  boldText(ctx, divisionName(TEAMS[of]).toUpperCase(), x, y, 13, '#f5c518');
  const cols = full ? [['W-L', w - 150], ['PF', w - 104], ['PA', w - 58], ['DIFF', w - 4]] : [['W-L', w - 4]];
  for (const [label, at] of cols) boldText(ctx, label, x + at, y, 11, 'rgba(150,170,200,0.7)', 'right');
  divisionTable(league, of).forEach((r, i) => {
    const ry = y + 21 + i * 21;
    const mine = isUserTeam(league, r.idx);
    if (mine) {
      ctx.fillStyle = 'rgba(255,210,63,0.13)';
      ctx.fillRect(x - 6, ry - 15, w + 8, 20);
    }
    const col = mine ? '#ffd23f' : i === 0 ? '#ffffff' : 'rgba(205,218,236,0.88)';
    teamBadge(ctx, r.idx, x + 8, ry - 5, 6);
    boldText(ctx, fullName(TEAMS[r.idx]), x + 24, ry, 14, col);
    const diff = r.pf - r.pa;
    const cells = full ? [recLine(r), r.pf, r.pa, diff > 0 ? `+${diff}` : diff] : [recLine(r)];
    cells.forEach((v, n) => boldText(ctx, v, x + cols[n][1], ry, 14,
      n === 3 ? (diff > 0 ? '#8fd6a0' : diff < 0 ? '#ff8a6b' : col) : col, 'right'));
  });
}

/** Both conferences, division by division. There is nothing to scroll, so nothing to miss. */
function drawStandings(ctx, league) {
  drawFrame(ctx, 'STANDINGS', `${league.year} — week ${Math.min(league.week + 1, SEASON.WEEKS)}`
    + (league.teamsNow ? `   ·   EIGHT NEW TEAMS JOIN IN ${league.year + 1}` : '   ·   WIN YOUR DIVISION AND YOU ARE IN'));
  CONFERENCES.forEach((_, conf) => DIVISIONS.forEach((div, i) => {
    const of = TEAMS.findIndex((t) => t.conf === conf && t.div === div);
    drawDivision(ctx, league, of, 100 + conf * 560, 122 + i * 106, 520, true);
  }));
}

function drawRoster(ctx, ui, season, league, zones) {
  const roster = league.rosters[focusTeam(ui, league)];
  drawFrame(ctx, `${TEAMS[focusTeam(ui, league)].name.toUpperCase()} ROSTER`,
    `RATING ${roster.overall}   ·   PAYROLL ${capUsed(roster)} / ${SEASON.CAP}   ·   ROOM ${capRoom(roster)}   ·   PRACTICE POINTS ${season.club(focusTeam(ui, league)).pts}`);
  zones.push(...drawList(ctx, ui.list, roster.players, playerCols(league), BESIDE_CARD));
  if (ui.career) drawCareerCard(ctx, roster.players[ui.list.index], league, undefined, TEAMS[focusTeam(ui, league)].abbr);
  else drawPlayerCard(ctx, roster.players[ui.list.index], ...CARD, { team: focusTeam(ui, league), year: league.year, league });
}

/** Where the list goes when there is a card, and where the card goes. */
const BESIDE_CARD = { x: 40, y: 130, w: 790, visible: 14, rowH: 32 };
const CARD = [850, 108, 392, 526];

function playerCols(league) {
  return [
    { label: 'Pos', w: 46, get: (p) => p.role },
    { label: 'No', w: 46, get: (p) => `#${p.num}` },
    { label: 'Name', w: 208, get: (p) => `${p.name.first} ${p.name.last}`,
      colour: (p) => (p.star ? '#ffd23f' : undefined) },
    { label: 'Age', w: 48, get: (p) => p.age, align: 'right' },
    // Seasons in the league, this one included.
    { label: 'Exp', w: 44, get: (p) => (seasonNumber(p, league.year) === 1 ? 'R' : seasonNumber(p, league.year)), align: 'right', colour: (p) => (p.last ? '#ffd23f' : undefined) },
    { label: 'OVR', w: 58, get: (p) => p.overall, align: 'right',
      colour: (p) => (p.overall >= 85 ? '#8fd6a0' : p.overall <= 60 ? '#ff8a6b' : undefined) },
    { label: 'Status', w: 184, pad: 12,
      get: (p) => (p.hurt ? `OUT ${gamesLeft(p)} · ${p.hurt.what}`
        : `${['', 'STARTER', '2ND', '3RD'][p.string] ?? 'RESERVE'}${p.drafted?.year === league.year ? '  ·  ROOKIE' : ''}`),
      colour: (p) => (p.hurt ? '#ff6b4a' : p.backup ? 'rgba(170,186,210,0.75)' : '#cfe0f5') },
    { label: 'Yrs', w: 82, get: (p) => (p.years > 0 ? p.years : 'EXPIRING'), align: 'right',
      colour: (p) => (p.years <= 0 ? '#ff8a6b' : undefined) },
    { label: 'Pay', w: 60, get: (p) => p.salary, align: 'right' },
  ];
}

function drawMarket(ctx, ui, league, zones) {
  const roster = league.rosters[focusTeam(ui, league)];
  drawFrame(ctx, 'FREE AGENTS', `CAP ROOM ${capRoom(roster)}   ·   ${league.freeAgents.length} available`);
  const rows = market(ui, league);
  const cols = [
    { label: 'Pos', w: 60, get: (p) => p.role },
    { label: 'Name', w: 240, get: (p) => `${p.name.first} ${p.name.last}` },
    { label: 'Age', w: 56, get: (p) => p.age, align: 'right' },
    { label: 'Exp', w: 50, get: (p) => (seasonNumber(p, league.year) === 1 ? 'R' : seasonNumber(p, league.year)), align: 'right' },
    { label: 'OVR', w: 70, get: (p) => p.overall, align: 'right',
      colour: (p) => (p.overall >= 82 ? '#8fd6a0' : undefined) },
    { label: 'Career', w: 236, pad: 12, get: (p) => (careerOf(p).g ? lineOf(p.role, careerOf(p)) : '') },
    { label: 'Asking', w: 74, get: (p) => salaryFor(p), align: 'right',
      colour: (p) => (salaryFor(p) > capRoom(roster) ? '#ff8a6b' : '#8fd6a0') },
  ];
  zones.push(...drawList(ctx, ui.list, rows, cols, { ...BESIDE_CARD, empty: 'NOBODY LIKE THAT IS LOOKING' }));
  if (ui.career && rows.length) drawCareerCard(ctx, rows[ui.list.index], league);
  else drawPlayerCard(ctx, rows[ui.list.index], ...CARD, { team: focusTeam(ui, league), year: league.year, league });
}

/**
 * The draft room, and for the rest of the year the scouting department. Same board, same card. What
 * changes is whether anybody is on the clock.
 */
function drawDraft(ctx, ui, league, zones) {
  const d = league.draft;
  const clock = onTheClock(d);
  const team = draftSeat(ui, league);
  const mine = clock !== null && isUserTeam(league, clock);
  // The draft is held in the offseason AFTER a season, so it belongs to the year about to START —
  // league.year does not tick over until startNextSeason().
  const title = `${classYear(league)} ${d ? 'DRAFT' : 'DRAFT CLASS'}`;
  drawFrame(ctx, title, !d ? `${classHeadline(league)}   ·   ${league.scouting?.[team] || 0} SCOUTING TRIPS   ·   ${combineDone(league) ? 'THE COMBINE IS DONE' : 'COMBINE AFTER THE SEASON'}`
    : clock === null ? 'THE DRAFT IS OVER'
      : `ROUND ${d.round}, PICK ${d.pick + 1}   ·   ${mine ? `${fullName(TEAMS[clock]).toUpperCase()}, YOU ARE ON THE CLOCK` : `ON THE CLOCK: ${fullName(TEAMS[clock]).toUpperCase()}`}`);

  const rows = draftBoard(ui, league);
  const cols = [
    { label: 'Pos', w: 54, get: (p) => p.role },
    { label: 'Name', w: 224, get: (p) => `${p.name.first} ${p.name.last}` },
    { label: 'College', w: 170, get: (p) => p.college },
    { label: 'Age', w: 48, get: (p) => p.age, align: 'right' },
    // What everybody says against what you think. The gap between these two is the whole game.
    { label: 'Media', w: 70, get: (p) => `#${p.board}`, align: 'right' },
    { label: 'Yours', w: 70, get: (p) => lookOverall(p, team), align: 'right', colour: (p) => rateColour(lookOverall(p, team)) },
    { label: 'Scouted', w: 84, get: (p) => '●'.repeat(intelOn(p, team)) + '○'.repeat(3 - intelOn(p, team)), align: 'right',
      colour: (p) => (intelOn(p, team) ? '#ffd23f' : 'rgba(150,170,200,0.45)') },
  ];
  // The last few names off the board, newest first, where the bottom of the list would be.
  const live = !!d?.taken.length;
  zones.push(...drawList(ctx, ui.list, rows, cols, { ...BESIDE_CARD, empty: 'NOBODY LEFT LIKE THAT' }));
  if (live) {
    const t = d.taken[d.taken.length - 1];
    boldText(ctx, `#${t.pick}  ${fullName(TEAMS[t.team]).toUpperCase()} TAKE ${t.name.toUpperCase()}, ${t.role}`, 40, 604, 14,
      isUserTeam(league, t.team) ? '#ffd23f' : '#cfe0f5');
  }
  const offer = mine ? draftOffer(league) : null;
  if (offer && !ui.message) {
    boldText(ctx, `${abbr(offer.team)} WANT THIS PICK.  THEY OFFER ${offer.get.map((k) => pickLabel(league, k)).join('  AND  ')}`, 40, 630, 13, '#8fd6a0');
  }
  drawPlayerCard(ctx, rows[ui.list.index], ...CARD, { team, year: league.year, timed: combineDone(league) });
}

const GRADE_COLOUR = { 'A+': '#8fd6a0', A: '#8fd6a0', B: '#cfe07a', C: '#e6edf6', D: '#ffb27a', F: '#ff6b4a' };

/** Everybody's report card. The panel on the right is the selected team's whole class, truth and all. */
function drawClass(ctx, ui, league, zones) {
  drawFrame(ctx, `${classYear(league)} DRAFT GRADES`, 'Marked on how good they really are, against where they were taken');
  const rows = league.draft ? gradeDraft(league.draft) : [];
  const cols = [
    { label: '#', w: 44, get: (r) => rows.indexOf(r) + 1 },
    { label: 'Team', w: 270, get: (r) => fullName(TEAMS[r.team]), colour: (r) => (isUserTeam(league, r.team) ? '#ffd23f' : undefined) },
    { label: 'Grade', w: 80, get: (r) => r.grade, colour: (r) => GRADE_COLOUR[r.grade] },
    { label: 'Picks', w: 380, get: (r) => r.picks.map((t) => `${t.role} ${t.name.split(' ').pop()}`).slice(0, 3).join(', ') + (r.picks.length > 3 ? ` +${r.picks.length - 3}` : '') },
  ];
  zones.push(...drawList(ctx, ui.list, rows, cols, BESIDE_CARD));

  const [x, y, w, h] = CARD;
  ctx.fillStyle = 'rgba(14,20,32,0.95)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  const r = rows[ui.list.index];
  if (!r) return;
  boldText(ctx, fullName(TEAMS[r.team]).toUpperCase(), x + 16, y + 32, 17, '#fff');
  boldText(ctx, r.grade, x + w - 16, y + 40, 34, GRADE_COLOUR[r.grade] || '#cfe0f5', 'right');
  if (!r.picks.length) boldText(ctx, 'TRADED ALL OF THEIRS AWAY', x + w / 2, y + 120, 14, 'rgba(170,188,212,0.7)', 'center');
  r.picks.slice(0, 7).forEach((t, i) => {
    const ry = y + 72 + i * 64;
    const how = surprise(t.overall, t.thought);
    boldText(ctx, `#${t.pick}  ${t.name}`, x + 16, ry, 15, '#ffffff');
    boldText(ctx, String(t.overall), x + w - 16, ry + 4, 22, rateColour(t.overall), 'right');
    ctx.textAlign = 'left';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(190,206,228,0.85)';
    ctx.fillText(`${t.role}, ${t.college}.  They thought ${t.thought}`, x + 16, ry + 18);
    ctx.fillStyle = how > 0 ? '#8fd6a0' : how < 0 ? '#ff8a6b' : 'rgba(170,188,212,0.7)';
    ctx.fillText(`${how > 0 ? 'STEAL' : how < 0 ? 'BUST' : 'ABOUT RIGHT'}   ·   GROWTH ${GROWTH_LABEL[t.dev] || 'STEADY'}`, x + 16, ry + 35);
  });
}

/** Every pick on file, with where he is today. Looked up rather than stored, so it is always true. */
function pastPicks(league) {
  const now = new Map();
  league.rosters.forEach((r) => r.players.forEach((p) => { if (p.drafted) now.set(p.id, { ovr: p.overall, at: abbr(r.teamIndex) }); }));
  league.freeAgents.forEach((p) => { if (p.drafted) now.set(p.id, { ovr: p.overall, at: 'FREE' }); });
  return (league.draftLog || []).flatMap((d) => d.picks.map((t) => ({ ...t, year: d.year, now: now.get(t.id) || null })));
}

function drawPastDrafts(ctx, ui, league, zones) {
  drawFrame(ctx, 'PAST DRAFTS', 'First rounds, and everybody you ever took');
  const cols = [
    { label: 'Year', w: 90, get: (t) => t.year },
    { label: 'Pick', w: 80, get: (t) => `#${t.pick}` },
    { label: 'Taken by', w: 280, get: (t) => fullName(TEAMS[t.team]), colour: (t) => (isUserTeam(league, t.team) ? '#ffd23f' : undefined) },
    { label: 'Pos', w: 70, get: (t) => t.role },
    { label: 'Name', w: 260, get: (t) => t.name },
    { label: 'Then', w: 80, get: (t) => t.overall, align: 'right' },
    { label: 'Now', w: 80, get: (t) => t.now?.ovr ?? '', align: 'right',
      colour: (t) => (t.now?.ovr > t.overall ? '#8fd6a0' : t.now?.ovr < t.overall ? '#ff8a6b' : undefined) },
    { label: 'Where', w: 140, get: (t) => t.now?.at ?? 'GONE', align: 'right' },
  ];
  zones.push(...drawList(ctx, ui.list, pastPicks(league), cols,
    { x: 90, y: 130, w: 1100, visible: 12, rowH: 32, empty: 'NO DRAFTS YET' }));
}

/**
 * The trade screen: two rosters, two cursors, one ledger.
 *
 * Both tables register tap zones under DIFFERENT ids, or a tap on the right-hand list moves the
 * left-hand cursor — which is the sort of bug that looks like the screen is possessed.
 */
function drawTrade(ctx, ui, league, zones) {
  const me = league.rosters[focusTeam(ui, league)];
  const them = league.rosters[ui.tradeTeam];
  drawFrame(ctx, 'TRADE', `${fullName(TEAMS[focusTeam(ui, league)]).toUpperCase()}   vs   ${fullName(TEAMS[ui.tradeTeam]).toUpperCase()}   ·   TAB switches side`);

  const cols = (offer) => (ui.tradePicks ? [
    { label: '', w: 26, get: (k) => (offer.includes(k.id) ? '✓' : ''), colour: () => '#8fd6a0' },
    { label: 'Draft pick', w: 350, get: (k) => pickLabel(league, k) },
    { label: 'Value', w: 100, get: (k) => pickValue(league, k), align: 'right' },
  ] : [
    { label: '', w: 26, get: (p) => (offer.includes(p.id) ? '✓' : ''), colour: () => '#8fd6a0' },
    { label: 'Pos', w: 60, get: (p) => p.role },
    { label: 'Name', w: 196, get: (p) => `${p.name.first[0]}. ${p.name.last}` },
    { label: 'Age', w: 56, get: (p) => p.age, align: 'right' },
    { label: 'OVR', w: 58, get: (p) => p.overall, align: 'right' },
    { label: 'Value', w: 76, get: (p) => tradeValue(p), align: 'right' },
  ]);

  const side = (label, active) => (active ? `▸ ${label}` : `  ${label}`);
  boldText(ctx, side(TEAMS[focusTeam(ui, league)].abbr, ui.tradeSide === 0), 90, 122, 15,
    ui.tradeSide === 0 ? '#ffd23f' : 'rgba(150,170,200,0.7)');
  boldText(ctx, side(TEAMS[ui.tradeTeam].abbr, ui.tradeSide === 1), 690, 122, 15,
    ui.tradeSide === 1 ? '#ffd23f' : 'rgba(150,170,200,0.7)');

  zones.push(...drawList(ctx, ui.list, tradeRows(ui, league, me.teamIndex), cols(ui.myOffer),
    { x: 90, y: 152, w: 486, visible: 9, rowH: 30, tapId: 'row', accent: ui.tradeSide === 0 ? '#ffd23f' : 'rgba(140,170,215,0.4)' }));
  zones.push(...drawList(ctx, ui.list2, tradeRows(ui, league, them.teamIndex), cols(ui.theirOffer),
    { x: 690, y: 152, w: 486, visible: 9, rowH: 30, tapId: 'row2', accent: ui.tradeSide === 1 ? '#ffd23f' : 'rgba(140,170,215,0.4)' }));

  if (!ui.tradePicks) {
    drawRatingStrip(ctx, me.players[ui.list.index], 90, 524, 486);
    drawRatingStrip(ctx, them.players[ui.list2.index], 690, 524, 486);
  }

  // The ledger — the only number that decides whether this goes through.
  const verdict = evaluateTrade(league, focusTeam(ui, league), ui.myOffer, ui.tradeTeam, ui.theirOffer);
  const y = 452;
  ctx.fillStyle = 'rgba(14,20,32,0.92)';
  roundRect(ctx, 340, y, 600, 62, 8);
  ctx.fill();
  ctx.strokeStyle = verdict.ok ? '#8fd6a0' : 'rgba(140,170,215,0.3)';
  ctx.lineWidth = 2;
  roundRect(ctx, 340, y, 600, 62, 8);
  ctx.stroke();
  boldText(ctx, `YOU GIVE ${verdict.give ?? 0}`, 440, y + 30, 17, '#ff8a6b', 'center');
  boldText(ctx, `YOU GET ${verdict.get ?? 0}`, 840, y + 30, 17, '#8fd6a0', 'center');
  boldText(ctx, verdict.ok ? 'THEY WOULD DO THIS' : (verdict.why || 'MAKE AN OFFER'),
    VIEW_W / 2, y + 52, 13, verdict.ok ? '#8fd6a0' : 'rgba(170,188,212,0.75)', 'center');
}

function drawBracket(ctx, ui, league, zones) {
  drawFrame(ctx, 'THE BRACKET', `${league.year} POSTSEASON`);
  if (league.playoffs) drawMiniBracket(ctx, league, 150, true);
  else drawPicture(ctx, league);
}

/** Before there is a bracket: who would be in it if the season ended today, and who is next out. */
function drawPicture(ctx, league) {
  const N = SEASON.PLAYOFF_SEEDS;
  boldText(ctx, 'IF THE SEASON ENDED TODAY', VIEW_W / 2, 136, 18, '#dfe6f0', 'center');
  CONFERENCES.forEach((name, conf) => {
    const x = conf === 0 ? 150 : 680;
    boldText(ctx, `${name.toUpperCase()} CONFERENCE`, x, 176, 18, '#ffd23f');
    seeding(league, conf).slice(0, N + 3).forEach((r, i) => {
      const inIt = i < N;
      const y = 210 + i * 32 + (inIt ? 0 : 14);
      if (i === N) {
        ctx.fillStyle = 'rgba(255,210,63,0.45)';
        ctx.fillRect(x, y - 27, 450, 2);
      }
      const mine = isUserTeam(league, r.idx);
      ctx.fillStyle = TEAMS[r.idx].color;
      ctx.fillRect(x, y - 15, 5, 20);
      const col = mine ? '#ffd23f' : inIt ? '#e6edf7' : 'rgba(170,186,210,0.75)';
      boldText(ctx, inIt ? String(i + 1) : '-', x + 32, y, 15, col, 'right');
      boldText(ctx, fullName(TEAMS[r.idx]), x + 48, y, 16, col);
      if (!league.teamsNow && i < DIVISIONS.length) boldText(ctx, `${TEAMS[r.idx].div.toUpperCase()} LEADER`, x + 390, y, 11, 'rgba(170,186,210,0.75)', 'right');
      boldText(ctx, recLine(r), x + 450, y, 16, col, 'right');
    });
  });
}

/**
 * The bracket: a conference down each side and the BLITZ BOWL in the middle. Rounds reseed, so the
 * columns are a list of that round's games rather than a tree with lines drawn between them.
 */
function drawMiniBracket(ctx, league, top, big = false) {
  const po = league.playoffs;
  if (!po) return;
  const all = [...(po.past || []), ...(po.round <= 3 ? [po.games] : [])];
  const h = big ? 58 : 44;
  const gap = big ? 22 : 9;
  const w = 164;
  const tall = 4 * h + 3 * gap;
  const xs = [28, 206, 384];
  const y0 = top + 18;
  for (let r = 0; r < 3; r++) {
    const n = 4 >> r;
    for (const conf of [0, 1]) {
      const x = conf ? VIEW_W - xs[r] - w : xs[r];
      boldText(ctx, ROUNDS[r], x + w / 2, top, 13, r === po.round ? '#ffd23f' : 'rgba(170,188,214,0.75)', 'center');
      const games = (all[r] || []).filter((g) => g.conf === conf);
      for (let i = 0; i < n; i++) {
        const y = y0 + (tall * (i + 0.5)) / n - h / 2;
        drawBracketGame(ctx, league, games[i], x, y, w, h);
      }
    }
  }
  const fw = 140;
  const fy = y0 + tall / 2 - h / 2;
  boldText(ctx, ROUNDS[3], VIEW_W / 2, fy - 14, 16, po.round >= 3 ? '#ffd23f' : 'rgba(170,188,214,0.75)', 'center');
  drawBracketGame(ctx, league, all[3]?.[0], VIEW_W / 2 - fw / 2, fy, fw, h);
  if (po.champion !== null) {
    boldText(ctx, `${fullName(TEAMS[po.champion]).toUpperCase()} WIN THE BLITZ BOWL`,
      VIEW_W / 2, y0 + tall + 40, 24, '#ffd23f', 'center');
  }
}

function drawBracketGame(ctx, league, g, x, y, w, h) {
  const mine = g && (isUserTeam(league, g.home) || isUserTeam(league, g.away));
  ctx.fillStyle = g ? 'rgba(20,29,45,0.95)' : 'rgba(20,29,45,0.4)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = mine ? '#ffd23f' : 'rgba(120,146,185,0.3)';
  ctx.lineWidth = mine ? 2 : 1;
  ctx.stroke();
  if (!g) return;
  const seeds = league.playoffs.seeds;
  [[g.away, g.as], [g.home, g.hs]].forEach(([t, pts], i) => {
    const half = h / 2;
    const cy = y + half * (i + 0.5);
    const lost = g.played && (i ? g.hs < g.as : g.as < g.hs);
    ctx.globalAlpha = lost ? 0.45 : 1;
    teamBadge(ctx, t, x + 17, cy, half * 0.42);
    const base = cy + 5;
    const col = isUserTeam(league, t) ? '#ffd23f' : '#e9eff8';
    boldText(ctx, TEAMS[t].abbr, x + 34, base, 15, col);
    boldText(ctx, `${seeds[TEAMS[t].conf].indexOf(t) + 1}`, x + 78, base, 11, 'rgba(160,180,208,0.8)');
    if (g.played) boldText(ctx, pts, x + w - 10, base, 16, col, 'right');
    ctx.globalAlpha = 1;
  });
}

function drawHistory(ctx, ui, league, zones) {
  const rows = championRows(league);
  drawFrame(ctx, 'CHAMPIONS', `EVERY YEAR SINCE 1922   ·   IT WAS NOT CALLED THE BLITZ BOWL UNTIL ${FIRST_BOWL}`);
  const cols = [
    { label: 'Year', w: 110, get: (r) => r.year },
    { label: 'Champion', w: 330, get: (r) => r.champion, colour: (r) => (r.h?.userWon ? '#ffd23f' : r.gone ? 'rgba(200,180,150,0.8)' : undefined) },
    { label: 'Score', w: 110, get: (r) => r.score || '' },
    { label: 'Beat', w: 290, get: (r) => r.runnerUp },
    // A rival career's history is a rivalry, so both records go in the same cell.
    { label: 'Your record', w: 240, align: 'right',
      get: (r) => (!r.h ? '' : r.h.records && r.h.records.length > 1
        ? r.h.records.map((k) => `${TEAMS[k.team].abbr} ${k.record}`).join('   ')
        : r.h.userRecord) },
  ];
  zones.push(...drawList(ctx, ui.list, rows, cols, { x: 90, y: 130, w: 1100, visible: 12, rowH: 32 }));
}
