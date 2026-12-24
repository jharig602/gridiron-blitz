import { onAir } from '../data/crews.js';
import { saltLead, saltReach, tone, heat } from '../data/salt.js';

/**
 * THE HALFTIME SHOW — the crew at the desk, breaking down the first half.
 *
 * Built from the same memory the in-game commentary reads (see memory.js), so nothing here is
 * invented: every name, number and claim is something the booth actually watched happen. That is
 * the rule the generator lives by too — the game decides what happened, the commentary decides
 * what is interesting about it.
 *
 * Returns a SCRIPT and a BOARD. The script is a conversation: an ordered list of
 *   { seat: 'pbp'|'color', text, show?, clip? }
 * where `show` names the graphic to put up while it is said and `clip` the replay to roll under it.
 * The board is the numbers those graphics are drawn from. main.js plays the script; ui/hud.js draws
 * the graphics; gl/studio.js draws the two men. None of them needs to know how this works.
 *
 * Every segment is optional. A half with no turnovers has no turnover segment, a half with nobody
 * struggling has no struggler, and an exhibition has no other games to go round. Silence about a
 * thing that did not happen is better than a template filled with zeros.
 */

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (n) => (n >= 0 && n < SMALL.length ? SMALL[n] : String(n));
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const yd = (v) => `${Math.round(v)} yard${Math.round(v) === 1 ? '' : 's'}`;
const plural = (n, one, many = `${one}s`) => `${word(n)} ${n === 1 ? one : many}`;
export const surname = (p) => p?.name?.last || `number ${p?.num ?? '?'}`;
export const fullName = (p) => (p?.name ? `${p.name.first} ${p.name.last}` : surname(p));

/** Lines used in recent shows, so the third halftime of an evening is not the first one again. */
const used = [];
function pick(rnd, arr) {
  const fresh = arr.filter((x) => !used.includes(x));
  const from = fresh.length ? fresh : arr;
  const x = from[Math.floor(rnd() * from.length)];
  used.push(x);
  if (used.length > 90) used.shift();
  return x;
}

/** How much a player did, for picking the player of the half. Touchdowns and turnovers dominate. */
export function impact(p) {
  return p.passYards * 0.04 + p.passTD * 6 - p.interceptions * 5
    + p.rushYards * 0.1 + p.rushTD * 6 + p.recYards * 0.1 + p.recTD * 6
    + (p.sacks || 0) * 4 + (p.ints || 0) * 6 + (p.bigHits || 0) * 1.5 + (p.defTD || 0) * 8;
}

/**
 * The one line a viewer would want under a player's name: his main job in numbers, and then
 * every touchdown he scored however he scored it — a return or a defensive score is still the
 * reason he is the player of the half, and a line that left it off would be lying by omission.
 */
export function statLine(p) {
  const y = (n) => Math.round(n);
  let main;
  if (p.attempts >= 3 && p.passYards >= p.rushYards) main = `${p.completions} of ${p.attempts} for ${yd(p.passYards)}`;
  else if (p.recYards > p.rushYards && p.catches > 0) main = `${plural(p.catches, 'catch', 'catches')} for ${yd(p.recYards)}`;
  else if (p.carries > 0 && p.rushYards > 0) main = `${plural(p.carries, 'carry', 'carries')} for ${yd(p.rushYards)}`;
  else if ((p.ints || 0) > 0) main = plural(p.ints, 'interception');
  else if ((p.sacks || 0) > 0) main = plural(p.sacks, 'sack');
  else if ((p.bigHits || 0) > 0) main = `${plural(p.bigHits, 'big hit')}, and they all hurt`;
  else main = 'a lot of the football';
  const tds = (p.passTD || 0) + (p.rushTD || 0) + (p.recTD || 0) + (p.defTD || 0);
  return tds ? `${main}, and ${plural(tds, 'touchdown')}` : main;
}

const QTR = ['', 'first', 'second', 'third', 'fourth'];

/** What the two at the desk call each other, and how they are introduced. */
let CH = '';
let RX = '';
let ON = '';

/**
 * @param {object} mem       the brain's memory
 * @param {Array} teams      [home, away] team records ({ name, city })
 * @param {object} opts      { level (0-10, see data/salt.js), receiving (team index starting the second half with the ball), rnd,
 *                             score, clips: [{ id, kind, score?, give?, by?, victim?, team }],
 *                             reels: can we show the other games? A line that wants one carries
 *                             reel: [which of `around`, which of its touchdowns] }
 */
export function buildHalftime(mem, teams, opts = {}) {
  const nice = (n) => n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace('Demarco', 'DeMarco');
  CH = onAir.crew.pbp.call;
  RX = onAir.crew.color.call;
  ON = `${nice(onAir.crew.pbp.name)}, ${nice(onAir.crew.color.name)}`;
  const rnd = opts.rnd || Math.random;
  const level = opts.level || 0;
  /** Say the crude one? Asked per line, so a low level mixes them. */
  const rude = (crude, clean) => (level > 0 && rnd() < saltLead(level) ? tone(level, crude) : clean);
  const T = (i) => `the ${teams[i]?.name || (i ? 'visitors' : 'home team')}`;
  const Tc = (i) => cap(T(i));
  const city = (i) => teams[i]?.city || (i ? 'the visitors' : 'the home side');
  // The game's own scoreboard when it is given — the booth's running tally is a reading of it.
  const s = opts.score || [mem.teams[0].score, mem.teams[1].score];
  const lead = s[0] === s[1] ? null : s[0] > s[1] ? 0 : 1;
  const trail = lead == null ? null : 1 - lead;
  const margin = Math.abs(s[0] - s[1]);
  const total = s[0] + s[1];
  const script = [];
  /** One line. Pools are { c: clean[], a: adult[] }; the level decides which. */
  const said = new Set();
  const add = (seat, pool, o = {}) => {
    let from = typeof pool === 'string' || Array.isArray(pool) ? pool : pool.c;
    if (from !== pool && level && rnd() < saltLead(level)) {
      const mean = (pool.a || []).map((t) => tone(level, t)).filter((t) => !said.has(t));
      if (saltReach(level) > 1) mean.sort((p, q) => heat(q) - heat(p)).splice(2);
      if (mean.length) from = mean;
    }
    if (!from) return;
    let text = from;
    if (typeof from !== 'string') {
      // Never the same line twice in one show. A pool that has run dry keeps quiet, unless the
      // line is the only thing that would put a graphic or a replay on the screen.
      const left = from.filter((t) => !said.has(t));
      if (!left.length && seat === 'color') return;
      text = pick(rnd, left.length ? left : from);
    }
    said.add(text);
    script.push({ seat, text, ...o });
  };
  const chip = (pool, o) => add('pbp', pool, o);
  const rex = (pool, o) => add('color', pool, o);
  const clips = opts.clips || [];
  const rolled = new Set();
  const clipFor = (fn) => {
    const c = clips.find((q) => !rolled.has(q.id) && fn(q));
    if (c) rolled.add(c.id);
    return c;
  };
  const players = [...mem.players.values()].filter((p) => p.name);
  const ta = mem.teams[0];
  const tb = mem.teams[1];

  // --- 1. good evening, and the score ----------------------------------------------------------
  const tally = lead == null
    ? (total === 0 ? ['nothing on the board for either side.', 'no score, zero to zero.'] : [`and we are all square, ${s[0]} apiece.`, `it is all tied up at ${s[0]}.`])
    : [`${T(lead)} ${s[lead]}, ${T(trail)} ${s[trail]}.`, `and it is ${T(lead)} on top, ${s[lead]} to ${s[trail]}.`, `and ${T(lead)} lead this one ${s[lead]} to ${s[trail]}.`];
  chip([
    `Welcome to the halftime show. ${ON}, ${pick(rnd, tally)}`,
    `Hello again, everybody. That is halftime, ${pick(rnd, tally)}`,
    `Down here on the field at the half: ${pick(rnd, tally)}`,
  ], { show: 'score' });

  // --- 2. the shape of it ------------------------------------------------------------------------
  const blewIt = trail != null && mem.teams[trail].largestLead >= margin + 10;
  if (blewIt) {
    const n = mem.teams[trail].largestLead;
    rex({
      c: [`${Tc(trail)} had a lead of ${n}, ${CH}. ${n}! And they have let all of it go.`, `You know what bothers me? ${Tc(trail)} were up ${n}. That should have been the ball game.`],
      a: [`${Tc(trail)} were up ${n}, ${CH}. ${cap(word(n))} goddamn points. They pissed it all away.`, `They had it won. Up ${n}! And they shit the bed. I have no other way to say it.`],
    });
    chip([`It has been a complete turnaround.`, `And now they are chasing it.`]);
  } else if (margin >= 17) {
    rex({
      c: [`Oh, this one is getting away from them. ${Tc(trail)} have been run off the field.`, `${CH}, I have seen closer car wrecks. ${Tc(trail)} have not shown up.`],
      a: [`${CH}, ${T(trail)} are getting their asses kicked. Plain and simple.`, `This is a fucking beatdown. Somebody call their mothers.`, `Oh, it is a goddamn massacre. I have seen fairer fights at a petting zoo.`],
    });
    chip([`It does not get better the more you look at it, no.`, `We should say there are two quarters left.`, `Is there a way back from here?`]);
    rex({
      c: [`There is always a way back. You just have to want to hit somebody.`, `Two scores in five minutes and that building gets real quiet. I have seen it.`],
      a: [`There is always a way back. But first you have to stop playing like horseshit.`, `Sure there is. Hit somebody in the damn mouth and see what happens.`],
    });
  } else if (total >= 35) {
    rex({
      c: [`Nobody out there is playing any defense, ${CH}. None. And I love it.`, `I have lost count of the points, and I took my shoes off to help.`],
      a: [`Nobody has played a lick of fucking defense, ${CH}, and I am having the time of my life.`, `It is a shootout. Those two secondaries could not cover a goddamn bed.`],
    });
    chip([`The scoreboard operator is asking for overtime.`, `Defensive coordinators everywhere are covering their eyes.`]);
  } else if (total <= 10) {
    rex({
      c: [`Points have been hard to come by. But the hitting? Oh, the hitting has been beautiful.`, `If you like offense, I am sorry. If you like bruises, pull up a chair.`],
      a: [`Points have been harder to find than a clean bathroom at a gas station. But holy shit, the hitting.`, `Neither offense could find its own ass with a map, ${CH}. The hitting is lovely, though.`],
    });
    chip([`It has been a defensive struggle, to put it politely.`, `One big play could decide it.`]);
  } else if (margin <= 3) {
    rex({
      c: [`This is anybody's game, ${CH}. Anybody's. Whoever blinks first is going home sad.`, `You could not slide a playing card between these two.`],
      a: [`This is anybody's goddamn game, ${CH}. I am sweating through my good jacket.`, `Two teams that hate each other and neither one will back down. Fuck, I love this.`],
    });
    chip([`Exactly what you want at the half.`, `As close as it looks.`]);
  } else {
    rex({
      c: [`${Tc(lead)} have been the better side. But one bounce, one hit, and it is a new game.`, `It feels bigger than ${margin}, and it also feels like nothing is settled. Does that make sense?`],
      a: [`${Tc(lead)} have been better, no question. But this is not fucking over.`, `${Tc(lead)} have been kicking ass in stretches. In stretches! Finish the damn job.`],
    });
    chip([`Plenty of football left.`, `Let us look at how we got here.`]);
  }

  // --- 3. how we got here: every score, on tape where we have it -----------------------------------
  const scores = mem.scores || [];
  const pickScores = scores.length <= 4 ? scores.map((x, i) => i)
    : scores.map((x, i) => i).filter((i) => i === 0 || i === scores.length - 1 || scores[i].how === 'return' || clips.some((c) => c.score === i)).slice(0, 5);
  pickScores.forEach((i, k) => {
    const x = scores[i];
    const c = clipFor((q) => q.score === i);
    const who = x.scorer ? fullName(x.scorer) : null;
    const start = k === 0
      ? pick(rnd, ['It starts', 'We go back', 'Roll the tape. It starts'])
      : k === pickScores.length - 1 && k > 1 ? pick(rnd, ['And then, late,', 'And the last word of the half:'])
        : pick(rnd, ['Then', 'From there,', 'Next one:', 'Now watch this:']);
    const when = k === 0 ? ` in the ${QTR[x.quarter] || 'second'} quarter:` : '';
    const o = { show: 'scores', upto: i, clip: c?.id };
    const long = x.yards >= 40;
    const tied = x.after[0] === x.after[1];
    const tail = tied ? pick(rnd, [`That ties it at ${x.after[0]}.`, `And we are level.`])
      : pick(rnd, [`${Tc(x.team)} ${x.after[x.team]}, ${T(1 - x.team)} ${x.after[1 - x.team]}.`, `That makes it ${x.after[x.team]} to ${x.after[1 - x.team]}.`, '']);
    let line;
    if (x.how === 'pass' && who && x.passer) line = pick(rnd, [`${fullName(x.passer)} to ${who}, ${yd(x.yards)}.`, `${surname(x.passer)} finds ${who} for the touchdown.`]);
    else if (x.how === 'return' && who) line = pick(rnd, [`${who} picks it off and takes it all the way back.`, `the interception, and ${who} goes the distance.`]);
    else if (x.how === 'run' && who) line = pick(rnd, [`${who} takes it in from ${x.yards}.`, `${who} on the ground, touchdown.`]);
    else if (x.how === 'fg') line = pick(rnd, [`a field goal for ${T(x.team)}.`, `${T(x.team)} settle for three.`]);
    else if (x.how === 'safety') line = `a safety. Two points, ${T(x.team)}.`;
    else line = `${T(x.team)} get in the end zone.`;
    chip(`${start}${when} ${line} ${tail}`.replace(/\s+/g, ' ').trim().replace(/([.!?:]) ([a-z])/g, (m, a, b) => (a === ':' ? m : `${a} ${b.toUpperCase()}`)), o);
    // Rex on the tape. Not on every one — two men who comment on everything say nothing.
    if (k < 3 || c || x.how === 'return') {
      if (x.how === 'fg' || x.how === 'safety') {
        rex(x.how === 'fg'
          ? { c: ['Three points. Fine. But you want seven down there.', 'Take the points, I guess.'], a: ['Three points. Whoop-de-fucking-do.', 'You get that close, you punch the damn thing in.'] }
          : { c: ['A safety! You never want to be the reason for one of those.'], a: ['A safety! How the hell do you let that happen?'] }, { show: 'scores', upto: i, clip: c?.id });
      } else if (x.how === 'return') {
        rex({
          c: ['He read it the whole way. Look at him. He knew before the quarterback did.', 'That is a gift with a bow on it. Thank you very much!'],
          a: ['He gift-wrapped it! What the fuck was he looking at?', 'Read it like a goddamn billboard. Bye-bye.'],
        }, { show: 'scores', upto: i, clip: c?.id });
      } else if (x.how === 'pass') {
        rex(long
          ? { c: [`Look at the separation. You cannot let ${surname(x.scorer)} run free like that.`, 'Behind everybody! Somebody lost their man and he knows who he is.', 'That ball was in the air for a week, and nobody got there.'], a: [`Where the hell is the coverage? ${surname(x.scorer)} is so open he could do his taxes.`, 'Behind every single one of them. Somebody blew it, and somebody is getting an ass-chewing right now.', 'That ball hung up there for a goddamn week, and nobody got to it.'] }
          : { c: ['Great throw, better hands. That is pitch and catch.', 'Watch the hands. Strong all the way through it. Beautiful.', 'He put it where only one man could get it.', 'That is timing. The ball is out before he even turns around.', 'You cannot defend a throw like that. You can only be sad about it.'], a: ['Right in the bread basket. That is a hell of a throw.', 'Look at that. Fucking gorgeous.', 'He is covered, and it does not matter worth a damn.', 'What are you supposed to do about that? Not a damn thing.', 'He dropped that in there like a goddamn letter in a mailbox.'] },
        { show: 'scores', upto: i, clip: c?.id });
      } else {
        rex(long
          ? { c: ['One cut and he is gone. Nobody lays a hand on him!', 'See that hole? I could have run through that hole. Today.', 'Watch the safety. Wrong angle, and that is all it takes.', 'Look at him go! They needed a map and a bus to catch him.'], a: ['One cut and see you later, suckers. Nobody touched his ass.', 'Look at that hole! My fat ass could have scored on that one.', 'Watch the safety. He takes the worst goddamn angle in the history of geometry.', 'Look at him go! Nobody is catching that son of a bitch.'] }
          : { c: ['Watch the line. They just move people. That is grown man football.', 'He wanted it more. It really is that simple down there.', 'Everybody in the building knew who was getting it, and they still could not stop it.', 'Low man wins. They teach you that on day one.', 'He smelled it. You get a big back that close and he smells it.'], a: ['They knocked those poor bastards five yards backwards.', 'Lower the shoulder and tell them to get the fuck out of the way.', 'Everybody in the damn building knew he was getting it. Did not matter one bit.', 'Low man wins, and they got their asses pushed into the end zone.', 'You are not stopping him from there. Not with that sorry-ass front.'] },
        { show: 'scores', upto: i, clip: c?.id });
      }
    }
  });
  if (!scores.length) {
    chip([`We would normally show you the scoring plays here.`], { show: 'scores', upto: 0 });
    rex({ c: [`There are not any, ${CH}.`, 'Slow news day.'], a: [`There are not any, ${CH}. Not one goddamn point.`, 'Show them what? The punts?'] });
  }

  // --- 4. hit of the half -----------------------------------------------------------------------
  const hit = clipFor((q) => q.kind === 'hit' || q.kind === 'latehit' || q.kind === 'sack' || (q.kind === 'fumble' && q.by));
  if (hit) {
    chip([
      `And we have to show you this one.${hit.by ? ` ${hit.by}.` : ''}`,
      `Our hit of the half.${hit.by ? ` It belongs to ${hit.by}.` : ''}`,
      `All right, ${RX}. This is the one you have been asking for.`,
    ], { clip: hit.id });
    rex({
      c: [`Oh! ${hit.victim || 'That man'} is going to feel that on Thursday!`, 'Boom! Run it back! Run it back again!', `He got every bit of him. ${hit.victim ? `${hit.victim} left his shoes there.` : 'I felt that from up here.'}`],
      a: [`Oh, shit! ${hit.victim || 'That poor bastard'} got absolutely destroyed!`, 'Boom! Get the fuck up! No? Okay, stay down there.', `Jesus Christ! He hit him into next fucking week!`, `That is not a tackle, that is a goddamn felony. Run it again!`],
    }, { clip: hit.id });
  }

  // --- 5. the turnovers -----------------------------------------------------------------------------
  const gives = (mem.giveaways || []).filter((x) => x.lost !== false);
  if (gives.length) {
    // A clip points at the FULL list, not the one with the recovered fumbles taken out.
    const at = (x) => mem.giveaways.indexOf(x);
    const g = gives.slice().reverse().find((x) => clips.some((c) => c.give === at(x) && !rolled.has(c.id)));
    const c = g && clipFor((q) => q.give === at(g));
    if (g && c) {
      chip(g.kind === 'int'
        ? [`Here is a big one. ${surname(g.from)} throws it, and ${fullName(g.by)} is waiting.`]
        : [`And this one hurt. ${fullName(g.from)} puts it on the ground.`], { clip: c.id });
      rex(g.kind === 'int'
        ? { c: ['You cannot make that throw. You cannot make it in the backyard.', 'He never saw him. And that is the scary part.'], a: ['What the fuck is that throw? Who is that to?', 'Straight to the wrong guy. My blind uncle completes that one.'] }
        : { c: ['High and tight! They teach you that when you are six years old.', `Ball security is job security, ${CH}.`], a: ['Hold on to the goddamn ball! It is the only thing they pay you to do!', 'He is carrying it like a loaf of bread. Dumbass.'] }, { clip: c.id });
    }
    if (gives.length >= 3) {
      chip([`That is ${plural(gives.length, 'turnover')} already between these two.`, `${cap(plural(gives.length, 'giveaway'))} in one half.`], { show: 'stats' });
      rex({ c: ['The ball is having a rough night. Everybody keeps dropping it.', 'Somebody put some glue on their gloves.'], a: ['It is like they greased the fucking thing.', 'Butterfingers, every damn one of them.'] });
    }
  }

  // --- 6. the player of the half -----------------------------------------------------------------
  const star = players.slice().sort((a, b) => impact(b) - impact(a))[0];
  const starred = star && impact(star) >= 4;
  if (starred) {
    chip([
      `${fullName(star)} has been the story of the half: ${statLine(star)}.`,
      `Our player of the half is ${fullName(star)}: ${statLine(star)}.`,
    ], { show: 'star' });
    rex({
      c: [`They have had no answer for ${surname(star)}. None.`, `${surname(star)} has been the best player on the field, and it is not close.`, `If I am ${T(1 - star.team)}, somebody follows ${surname(star)} everywhere. To the bathroom, if necessary.`],
      a: [`${surname(star)} has been a fucking problem all day.`, `They have no goddamn answer for ${surname(star)}.`, `Somebody put a body on ${surname(star)}, for Christ's sake.`, `${surname(star)} is out there making grown men look like shit.`],
    }, { show: 'star' });
  }

  // --- 7. the man who wants the half back ----------------------------------------------------------
  const picks = players.filter((p) => p.interceptions >= 1).sort((a, b) => b.interceptions - a.interceptions)[0];
  const drops = players.filter((p) => p.drops >= 2).sort((a, b) => b.drops - a.drops)[0];
  const fumbler = players.filter((p) => p.fumbles >= 1).sort((a, b) => b.fumbles - a.fumbles)[0];
  const goat = picks || drops || fumbler;
  if (goat && goat !== star) {
    const what = goat === picks ? plural(goat.interceptions, 'interception')
      : goat === drops ? plural(goat.drops, 'dropped pass', 'dropped passes')
        : plural(goat.fumbles, 'fumble');
    rex({
      c: [`I will tell you who wants that half back. ${surname(goat)}. ${cap(what)}.`, `It has been a rough one for ${surname(goat)}: ${what}.`],
      a: [`And ${surname(goat)} has stunk the damn place out. ${cap(what)}.`, `${surname(goat)} has been a piece of shit out there. ${cap(what)}.`],
    });
    chip([`He gets another chance in a few minutes.`, `That is a little harsh, ${RX}.`, `You said it, not me.`]);
    if (/harsh/.test(script[script.length - 1].text)) rex({ c: ['It is a harsh game!', 'So is the film session.'], a: ['Harsh? I was being fucking nice.', 'Good. He can use it.'] });
  }

  // --- 8. the number that decided it ---------------------------------------------------------------
  const gaps = [
    { k: 'ground', a: ta.rushYards, b: tb.rushYards, unit: 'on the ground' },
    { k: 'air', a: ta.passYards, b: tb.passYards, unit: 'through the air' },
    { k: 'turnovers', a: tb.turnovers, b: ta.turnovers },
    { k: 'sacks', a: ta.sacksMade, b: tb.sacksMade },
  ].map((x) => ({ ...x, gap: x.k === 'turnovers' || x.k === 'sacks' ? (x.a - x.b) * 40 : x.a - x.b }));
  const decider = gaps.sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap))[0];
  if (decider && Math.abs(decider.gap) >= 30) {
    const ahead = decider.gap > 0 ? 0 : 1;
    const hi = Math.round(Math.max(decider.a, decider.b));
    const lo = Math.round(Math.min(decider.a, decider.b));
    chip(decider.k === 'turnovers'
      ? [`The number that matters: ${T(ahead)} are plus ${word(hi - lo)} in turnovers.`]
      : decider.k === 'sacks'
        ? [`Look at the pass rush. ${Tc(ahead)} have ${plural(hi, 'sack')} to ${word(lo)}.`]
        : [`Look at this number. ${Tc(ahead)} have out-gained ${T(1 - ahead)} ${hi} to ${Math.max(0, lo)} ${decider.unit}.`], { show: 'stats' });
    rex(ahead === trail
      ? { c: ['And they are losing! Explain that to me.', 'And somehow they are behind. This game makes no sense.'], a: ['And they are still losing! How in the hell?', 'And they are fucking behind! You could not make it up.'] }
      : decider.k === 'sacks'
        ? { c: ['That quarterback has seen more grass than a lawnmower.'], a: ['That quarterback has been on his ass more than his feet.'] }
        : { c: ['That is the whole story right there. Game over, go home.', 'That is not a stat, that is a warning.'], a: ['There it is. That is the whole goddamn story.', 'That is getting your lunch money taken, right there.'] }, { show: 'stats' });
  }

  // --- 9. around the league ----------------------------------------------------------------------------
  const ss = mem.season;
  if (ss && ss.active) aroundTheLeague();

  // --- 10. what the season says ---------------------------------------------------------------------
  if (ss && ss.active) {
    if (ss.stakes === 'blitzbowl') rex({ c: [`Two more quarters, ${CH}. Two more quarters from a championship.`], a: [`Two more quarters from a fucking ring, ${CH}. I have goosebumps on my goosebumps.`] });
    else if (ss.stakes === 'playoff') rex({ c: ['And remember, somebody\'s season ends tonight.'], a: ['And somebody\'s season is fucking over in half an hour. Think about that.'] });
    else if (ss.week >= ss.weeks - 2) rex(['This late in the year, every half matters.', 'You do not get many of these left. Every snap from here counts.']);
  }

  // --- 11. what has to change, and an argument about it ---------------------------------------------
  const behind = trail ?? (rnd() < 0.5 ? 0 : 1);
  const them = mem.teams[behind];
  const theyFace = mem.teams[1 - behind];
  let fix;
  if (them.turnovers >= 2) fix = rude('stop giving the fucking ball away', 'stop giving the ball away');
  else if (them.sacksAllowed >= 2) fix = rude('block somebody, for fuck\'s sake', 'protect the quarterback');
  else if (theyFace.rushYards > theyFace.passYards) fix = rude('stop getting run the hell over', 'stop the run');
  else fix = rude('get some goddamn pressure on the quarterback', 'get some pressure on the quarterback');
  chip([`So if you are ${T(behind)}, what are you saying in that locker room?`, `What has to change for ${city(behind)}, ${RX}?`, `Put yourself in the coach's shoes. ${Tc(behind)}. What now?`]);
  rex({
    c: [`Simple. You ${fix}. Everything else takes care of itself.`, `I am throwing a chair, ${CH}. And then I am telling them to ${fix}.`],
    a: [`I am throwing a fucking chair, ${CH}. And then I am telling them to ${fix}.`, `You ${fix}. That is it. That is the whole goddamn speech.`],
  });
  const call = lead == null ? (rnd() < 0.5 ? 0 : 1) : margin >= 17 || rnd() < 0.6 ? lead : trail;
  chip([`Give me a winner.`, `All right. Who takes it?`]);
  rex(call === lead || lead == null
    ? { c: [`${Tc(call)}. Write it down.`, `Give me ${T(call)}. Do not make me say why.`], a: [`${Tc(call)}. Write it the hell down.`, `${Tc(call)}, and if I am wrong I will eat this fucking tie.`] }
    : { c: [`${Tc(call)}. I know, I know. They are coming back. I can smell it.`], a: [`${Tc(call)}. Yeah, I said it. They are coming back, damn it.`] });

  // --- 12. back to the game -------------------------------------------------------------------------
  const recv = opts.receiving ?? 0;
  chip([
    `You heard it here. ${Tc(recv)} get the ball to start the second half. Do not go anywhere.`,
    `The teams are coming back out. ${Tc(recv)} will receive. The second half is next.`,
    `Back to the field we go, with ${T(recv)} receiving. Second half, coming up.`,
  ], { show: 'score' });

  /** The other games. The booth picks the ones worth a sentence; the ticker shows them all. */
  function aroundTheLeague() {
    const games = ss.around || [];
    if (!games.length) return;
    const wk = [ss.home, ss.away];
    const mine = wk.filter((x) => x?.human);
    const care = mine.length ? mine : wk;
    const rated = games.map((g) => {
      const d = Math.abs(g.hs - g.as);
      const up = g.hs >= g.as ? 'home' : 'away';
      const winner = g[up];
      const loser = g[up === 'home' ? 'away' : 'home'];
      const upset = d > 0 && loser.w - winner.w >= 3;
      const rival = care.some((c) => [g.home, g.away].some((t) => t.conf === c.conf && t.idx !== c.idx && Math.abs(t.place - c.place) <= 2 && t.place <= 10));
      const back = Math.max(...g.comeback);
      return { g, d, up, winner, loser, upset, rival, back,
        score: (upset ? 4 : 0) + (g.star?.n >= 3 ? 3.5 : g.star?.n === 2 ? 1 : 0) + (d <= 3 && g.quarter === 4 && !g.final ? 4 : 0) + (rival ? 2.5 : 0) + (d >= 24 ? 2 : 0) + (g.home.human || g.away.human ? 6 : 0) + rnd() * 1.2 };
    }).sort((a, b) => b.score - a.score);
    const show = rated.slice(0, 3);
    chip([`Let us take a look around the league.`, `Plenty going on elsewhere. Around the league we go.`, ss.round ? `Around the rest of the ${ss.round.toLowerCase()} round.` : `Week ${ss.week} rolls on. Here is what else is happening.`], { show: 'league', focus: -1 });
    show.forEach((r, n) => {
      const { g, d, winner, loser } = r;
      const hi = Math.max(g.hs, g.as);
      const lo = Math.min(g.hs, g.as);
      const when = ['', 'in the first', 'in the second', 'in the third', 'in the fourth'][g.quarter];
      const o = { show: 'league', focus: games.indexOf(g) };
      const line = g.final
        ? (d === 0 ? `${g.home.city} and ${g.away.city} finish level at ${hi}.` : pick(rnd, [`That one is final: ${winner.city} ${hi}, ${loser.city} ${lo}.`, `${winner.city} get it done, ${hi} to ${lo} over ${loser.city}.`, `It is over in ${g.home.city}. ${cap(`the ${winner.name}`)} win it ${hi} to ${lo}.`]))
        : d === 0 ? (hi === 0 ? `Still scoreless ${when} between ${g.home.city} and ${g.away.city}.` : `${g.home.city} and ${g.away.city} are tied at ${hi} ${when}.`)
          : pick(rnd, [`${winner.city} lead ${loser.city} ${hi} to ${lo} ${when}.`, `In ${g.home.city}, it is ${T2(winner)} ${hi}, ${T2(loser)} ${lo}, ${when}.`]);
      const starLine = g.star && g.star.n >= 2 ? ` ${g.star.name} has ${word(g.star.n)} touchdowns.` : g.star && g.star.long >= 45 && rnd() < 0.7 ? ` ${g.star.name} had a ${g.star.long} yard touchdown.` : '';
      // The one worth showing: his longest, if he is the story, or the longest of the day.
      const best = opts.reels ? (g.tds || []).map((t, k) => ({ t, k, w: t.yards + (t.name === g.star?.name ? 30 : 0) })).sort((a, b) => b.w - a.w)[0] : null;
      chip(line + (best ? '' : starLine), o);
      if (best) {
        const t = best.t;
        const film = { ...o, reel: [games.indexOf(g), best.k] };
        const of = g[t.side ? 'away' : 'home'];
        const from = t.yards >= 40 ? `${yd(t.yards)}` : `from ${t.yards} out`;
        chip(t.passer
          ? [`Here is ${t.passer} to ${t.name}, ${yd(t.yards)}.`, `Watch ${t.name} here for ${T2(of)}. ${t.passer} finds him, ${yd(t.yards)}.`, `${t.passer} looking, and there is ${t.last}. ${cap(from)}, touchdown ${of.city}.`]
          : t.pos === 'QB' ? [`${t.name} keeps it himself, ${from}.`, `Nobody open, so ${t.name} says fine, I will do it. ${cap(from)}.`]
            : [`Here is ${t.name}, ${from}.`, `Give it to ${t.last} and get out of the way. ${cap(from)}.`, `${cap(T2(of))} hand it to ${t.name}, ${from}, and nobody gets him.`], film);
        const n = g.star?.name === t.name ? g.star.n : 1;
        rex(n >= 3
          ? { c: [`That is one of ${word(n)} today! Somebody should probably cover ${t.last}.`, `${cap(word(n))} of those he has got. ${cap(word(n))}! Double him. Triple him.`], a: [`${cap(word(n))} of those today! Is anybody going to cover ${t.last}, or are they just going to fucking watch?`, `That is one of ${word(n)}. ${t.last} is out there committing goddamn robbery.`] }
          : t.yards >= 40
            ? { c: ['Go on, get out of here. Nobody is catching that man.', 'Oh, look at him run away from people. That is just rude.', 'Somebody get him a taxi. He is in another zip code.', 'He had time to wave.'], a: ['Holy shit, look at him go. Nobody even got a finger on his ass.', 'He left the whole damn defense eating grass.', 'He could have stopped for a beer and still scored.', 'Goodbye! Kiss my ass! He is gone.'] }
            : t.yards >= 12
              ? { c: ['Pretty. That is how you draw it up on the napkin.', 'Watch the man miss the tackle. There. Right there. Oh, that hurts.', 'Nobody home in the middle of the field.'], a: ['Look at this poor bastard miss the tackle. Look at him. That is going on his tombstone.', `That is some pretty shit right there, ${CH}.`, 'Where the hell is everybody? Was there a fire drill?'] }
              : { c: ['Short and sweet. They all count for six.', 'That close, you just have to want it.', 'Easy money. I could have made that one. In my day.'], a: ['Short and ugly, like my first wife. Still counts.', 'From there, my drunk uncle scores.', 'Punched it right down their damn throats.'] }, film);
        // The numbers he deserves, back at the desk, if there is more to him than that one.
        if (n === 2 && rnd() < 0.45) chip(g.final ? [`${t.last} finished with two of them.`, `He had another one, too. Two scores for ${t.last}.`] : [`That is two for ${t.last} already.`, `He has another one besides that, and there is plenty of time left.`], o);
      }
      // One thought from Rex on each, about whatever makes it interesting.
      if (r.upset) rex({ c: [`${loser.city} are ${loser.w} and ${loser.l}! What is going on over there?`, `Nobody saw that coming. ${cap(T2(winner))}!`], a: [`${loser.city} are ${loser.w} and ${loser.l} and they are losing to those guys? Holy shit.`, `You have got to be shitting me. ${cap(T2(winner))}?`] }, o);
      else if (g.star?.n >= 3 && !best) rex({ c: [`${cap(word(g.star.n))}! Somebody should probably cover ${g.star.last}.`], a: [`${cap(word(g.star.n))}! Is anybody going to cover ${g.star.last}, or are they just going to fucking watch?`] }, o);
      else if (r.rival && d > 0) {
        const c = care.find((q) => [winner, loser].some((t) => t.conf === q.conf)) || care[0];
        const good = loser.conf === c.conf && Math.abs(loser.place - c.place) <= 2;
        rex(good
          ? { c: [`${cap(T2(c))} will be watching that one. That helps them.`, `Somebody tell ${T2(c)}. They will like that score.`], a: [`${cap(T2(c))} are going to love that shit. That helps them in the standings.`, `Good news for ${T2(c)}, if they can get their heads out of their asses and win this one.`] }
          : { c: [`That is not what ${T2(c)} wanted to see. ${winner.city} are right there with them.`], a: [`${cap(T2(c))} do not want to hear that. ${winner.city} are breathing down their damn necks.`] }, o);
      } else if (!g.final && g.quarter === 4 && d <= 3) rex({ c: ['Oh, I want to see the end of that one. Can we get that on the monitor?'], a: ['Get that on the goddamn monitor! Why am I looking at you?'] }, o);
      else if (d >= 24) rex({ c: ['Yikes. Turn that one off.', 'That is not a game, that is a mugging.'], a: ['Jesus. Somebody stop the damn fight.', 'That is just cruel. Funny as hell, though.'] }, o);
      else if (r.back >= 10 && g.final && d > 0) rex({ c: ['They were down double digits, too. Never leave early.'], a: ['They were down double digits, too. Never leave early, you quitters.'] }, o);
      else if (!best && n < 2 && rnd() < 0.5) rex({ c: ['Good, honest football.', 'I had that one wrong on my card. Do not tell anybody.'], a: ['I had money on that. Do not tell my damn wife.', 'Good for them. I do not give a shit, but good for them.'] }, o);
    });
  }

  return { script, board: buildBoard(mem, teams, s, starred ? star : null) };
}

/** The numbers behind the graphics, at the half and after the game. */
export function buildBoard(mem, teams, s, star) {
  const players = [...mem.players.values()].filter((p) => p.name);
  const [ta, tb] = mem.teams;
  const scores = mem.scores || [];
  const ss = mem.season;
  const best = (stat) => players.filter((p) => p[stat] > 0).sort((a, b) => b[stat] - a[stat])[0] || null;
  const leader = (stat, label) => {
    const p = best(stat);
    return p ? { label, name: fullName(p), team: p.team, value: `${Math.round(p[stat])} YDS` } : null;
  };
  return {
    score: s,
    rows: [
      ['PASS YDS', Math.round(ta.passYards), Math.round(tb.passYards)],
      ['RUSH YDS', Math.round(ta.rushYards), Math.round(tb.rushYards)],
      ['TURNOVERS', ta.turnovers, tb.turnovers],
      ['SACKS', ta.sacksMade, tb.sacksMade],
      ['BIG HITS', ta.bigHits, tb.bigHits],
    ],
    leaders: [leader('passYards', 'PASSING'), leader('rushYards', 'RUSHING'), leader('recYards', 'RECEIVING')].filter(Boolean),
    star: star ? { name: fullName(star), line: statLine(star), team: star.team, num: star.num, role: star.role, ref: star.ref } : null,
    scores: scores.map((x) => ({
      team: x.team, quarter: x.quarter, after: x.after, clock: x.clock,
      text: x.how === 'pass' && x.scorer ? `${surname(x.scorer)}, ${x.yards} yd pass${x.passer ? ` from ${surname(x.passer)}` : ''}`
        : x.how === 'run' && x.scorer ? `${surname(x.scorer)}, ${x.yards} yd run`
          : x.how === 'return' ? `${x.scorer ? surname(x.scorer) : ''} interception return`.trim()
            : x.how === 'fg' ? 'Field goal' : x.how === 'safety' ? 'Safety' : 'Touchdown',
    })),
    league: (ss?.around || []).map((g) => ({ home: g.home.abbr, away: g.away.abbr, hi: g.home.idx, ai: g.away.idx, hs: g.hs, as: g.as, label: g.label, final: g.final })),
    leagueTitle: ss?.active ? (ss.round || `WEEK ${ss.week}`) : null,
  };
}

const T2 = (t) => `the ${t.name}`;
