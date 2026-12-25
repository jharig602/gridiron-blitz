import { LEGENDS, OLD_CLUBS, clubOf, oldTitles } from '../data/legends.js';
import { CREWS, onAir } from '../data/crews.js';
import { TALK, MIXES, WORDS } from '../data/bartalk.js';
import { GAME_TALK, MORE_STAKES } from '../data/gametalk.js';
import { WEATHER_TALK } from '../data/weathertalk.js';
import { ABROAD, VISITORS, RIVALS } from '../data/abroad.js';
import { GHOSTS_ANY, GHOSTS_EACH, GHOSTS_HELLO, LEGENDS_HELLO } from '../data/ghosttalk.js';
import { markSaid, lastSaidAt, fillSlots, numberWord, spice } from '../data/phrasebook.js';

/**
 * THE TALK BETWEEN PLAYS. Two people who have been watching this game: what the numbers say, who is
 * having a day, what just happened to somebody, and an argument about it. Plus everything that has
 * nothing to do with football, which is most of what a booth sounds like.
 *
 * Every topic looks at the game's memory and either has something true to say or returns null. The
 * line format is the crews' own: 'p: ...' play-by-play, 'c: ...' colour, <word> adult mode only.
 *
 * TWO THINGS HERE REMEMBER WHAT THEY SAID, which is what makes it a conversation:
 *  - a CALLED SHOT: he says what is coming, and on the next play he is right or he hears about it.
 *  - a BET: they put something silly on who scores next, and somebody pays.
 */

const pick = (a) => {
  // The one heard longest ago, never heard first.
  const fresh = a.filter((x) => lastSaidAt(key(x)) == null);
  const from = fresh.length ? fresh : a.slice().sort((x, y) => lastSaidAt(key(x)) - lastSaidAt(key(y))).slice(0, Math.ceil(a.length / 3));
  return from[Math.floor(Math.random() * from.length)];
};
/** What makes an exchange the same exchange next week: the words, not whose name and numbers are in it. */
const COUNTS = /\b(\d+|[A-Z][\w'-]+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g;
const key = (x) => (Array.isArray(x) ? x.flat().map((l) => l.replace(COUNTS, '')).join('|') : String(x));
/** The rest of what there is to say about a situation, with this game's facts in it. */
const put = (sets, f) => sets.map((lines) => lines.map((l) => l.replace(/\{(\w+)\}/g, (m, k) => f[k] ?? m)));
const more = (id, f) => put(GAME_TALK[id], f);
const n = (x) => numberWord(Math.round(x));
const s = (x, one, many = `${one}s`) => `${n(x)} ${Math.round(x) === 1 ? one : many}`;
const times = (x) => (x === 1 ? 'once' : x === 2 ? 'twice' : `${n(x)} times`);
const yds = (x) => s(x, 'yard');

/** Fill the holes in a MIX. The same name twice in one exchange is the same word twice. */
function mix(lines) {
  const drawn = {};
  return lines.map((l) => l.replace(/\[([A-Z]+)\]/g, (m, name) => {
    if (!drawn[name]) { drawn[name] = pick(WORDS[name]); markSaid(drawn[name]); }
    return drawn[name];
  }));
}

const ghostFacts = (x, i) => ({ T: x.team(i), O: x.team(1 - i), y: x.teams[i].folded });

/** Everything he might bring up. Returns [weight, lines] or null; `x` is the state of the game. */
const TOPICS = {
  passer(x) {
    const p = x.top((q) => q.attempts, 4);
    if (!p || !p.name) return null;
    const line = `${p.completions} of ${p.attempts} for ${yds(p.passYards)}`;
    const good = p.completions / p.attempts;
    const tds = p.passTD ? `, with ${s(p.passTD, 'touchdown')}` : '';
    const f = { who: p.name.last, full: x.full(p), line, tds, n: n(p.interceptions) };
    if (p.interceptions >= 2) return [3, pick([...more('passerPicks', f),
      [`p: ${x.full(p)} is ${line}, and ${n(p.interceptions)} of the ones that got away went to the other team.`, 'c: So he is completing more than we thought. Just not to his friends.'],
      [`c: ${p.name.last} has thrown ${n(p.interceptions)} picks. At some point you hand it off and go stand somewhere else.`, 'p: He still has the arm.', 'c: So does a slot machine<, damn it>.'],
    ])];
    if (good >= 0.65) return [2, pick([...more('passerHot', f),
      [`p: ${x.full(p)}, ${line}${tds}.`, 'c: He is just playing catch out there. Get a hand in his face!'],
      [`p: ${p.name.last} is ${line}${tds}. He is seeing the whole field.`, 'c: You would too, with that much time. I could do my taxes back there.'],
      [`c: ${p.name.last} is hot, ${x.P}. He is <damn >hot.`, `p: ${line}, if you are keeping score at home.`],
    ])];
    if (good <= 0.42) return [2, pick([...more('passerCold', f),
      [`p: It has been a grind for ${x.full(p)}. ${line}.`, 'c: He is aiming it. Do not aim it. Throw it.'],
      [`p: ${p.name.last}, just ${line}.`, 'c: That is not all on him. But it is mostly on him.', 'p: That is fair.'],
    ])];
    return [1, pick([...more('passerFair', f), [`p: ${x.full(p)} is ${line}${tds}.`, 'c: He is fine. Nobody ever wrote a song about fine.'], [`p: ${p.name.last}, ${line}${tds} so far.`, 'c: Steady. I will take steady.']])];
  },
  runner(x) {
    const p = x.top((q) => q.carries, 4);
    if (!p || !p.name) return null;
    const avg = p.rushYards / p.carries;
    const line = `${s(p.carries, 'carry', 'carries')} for ${yds(Math.max(0, p.rushYards))}`;
    const f = { who: p.name.last, full: x.full(p), line, T: x.team(p.team) };
    if (avg >= 5) return [2.4, pick([...more('runnerHot', f),
      [`p: ${x.full(p)} has ${line}.`, 'c: And he is getting stronger. That is the scary part.'],
      [`c: How many has ${p.name.last} got?`, `p: ${line}.`, 'c: Give it to him again. Give it to him until his arms fall off.'],
      [`p: That is ${line} for ${p.name.last}.`, 'c: They are not tackling him, they are riding him.'],
    ])];
    if (avg < 2.5) return [1.6, pick([...more('runnerCold', f),
      [`p: ${x.full(p)}, ${line}. Nowhere to run.`, 'c: He is hitting the hole. There is a large man in the hole.'],
      [`c: They keep running ${p.name.last} into a wall.`, `p: ${line}.`, 'c: The wall is winning.'],
    ])];
    return [1, pick([[`p: ${p.name.last} with ${line}.`, 'c: Honest work.'], ...more('runnerFair', f)])];
  },
  receiver(x) {
    const p = x.top((q) => q.catches, 3);
    if (!p || !p.name) return null;
    const f = { who: p.name.last, full: x.full(p), it: s(p.catches, 'catch', 'catches'), yds: yds(Math.max(0, p.recYards)) };
    if (p.recYards < p.catches * 4) return [1.6, pick(more('receiverShort', f))];
    return [1.8, pick([...more('receiver', f),
      [`p: ${x.full(p)} has ${s(p.catches, 'catch', 'catches')} for ${yds(p.recYards)}.`, 'c: Somebody might want to stand near him.'],
      [`c: Who is supposed to be covering ${p.name.last}?`, `p: I am not sure. He has ${n(p.catches)} for ${yds(p.recYards)}.`, 'c: I do not think THEY are sure.'],
      [`p: ${p.name.last} again, that is ${s(p.catches, 'catch', 'catches')} now.`, 'c: That is his favorite target. That is his blankie.'],
      [`p: ${n(p.catches)} catches for ${p.name.last}, ${yds(p.recYards)}.`, 'c: He runs that route like he is late for something.'],
    ])];
  },
  drops(x) {
    const p = x.top((q) => q.drops, 2);
    if (!p || !p.name) return null;
    return [2.2, pick([...more('drops', { who: p.name.last, n: n(p.drops) }), [`c: ${p.name.last} has dropped ${n(p.drops)}.`, 'p: He will want to forget this one.', 'c: He forgot his hands already.'], [`p: That is ${s(p.drops, 'drop')} for ${x.full(p)}.`, 'c: I have been to buffets with better hands.']])];
  },
  defender(x) {
    const sk = x.top((q) => q.sacks, 2);
    const f = (p, count, noun) => ({ who: p.name.last, full: x.full(p), n: n(count), it: s(count, noun) });
    if (sk?.name) return [2.6, pick([...more('sacker', f(sk, sk.sacks, 'sack')),
      [`p: ${x.full(sk)} has ${s(sk.sacks, 'sack')} already.`, 'c: They have to put two men on him. Two men and a dog.'],
      [`c: I would not want to be the man across from ${sk.name.last} tonight.`, `p: ${s(sk.sacks, 'sack')}.`, 'c: I would have a tummy ache.'],
    ])];
    const h = x.top((q) => q.bigHits, 3);
    if (h?.name) return [2.2, pick([...more('hitter', f(h, h.bigHits, 'hit')),
      [`c: ${h.name.last} has laid out ${n(h.bigHits)} people tonight.`, 'p: You are counting?', 'c: I have a <goddamn >scorecard.'],
      [`p: ${x.full(h)} is all over the field.`, `c: ${n(h.bigHits)} big ones! I would like to buy that man a steak.`],
    ])];
    const t = x.top((q) => q.tackles, 5);
    if (t?.name) return [1.2, pick([...more('tackler', f(t, t.tackles, 'tackle')), [`p: ${x.full(t)} is in on everything. ${s(t.tackles, 'tackle')}.`, 'c: Always around the ball. Some people just have a nose for it.']])];
    return null;
  },
  score(x) {
    const [a, b] = x.score;
    const d = Math.abs(a - b);
    if (!a && !b) return x.plays > 8 ? [2, pick([...more('scoreless', {}),
      ['p: Still looking for our first points.', 'c: It is a chess match. I hate chess.'],
      ['c: Somebody want to score a point? Any point?', 'p: Patience.', 'c: I have never had any.'],
    ])] : null;
    const L = x.team(a > b ? 0 : 1);
    const W = x.team(a > b ? 1 : 0);
    const say = `${Math.max(a, b)} to ${Math.min(a, b)}`;
    const f = { T: L, O: W, n: n(d), say: d ? say : `${a} all`, P: x.P };
    if (d === 0) return [2.2, pick([...more('tied', f),
      [`p: All square at ${a}.`, 'c: Nobody wants to be the one who blinks.'],
      [`p: ${a} apiece. You like anybody?`, 'c: I like whoever gets the next stop.', 'p: Very brave.'],
    ])];
    if (d >= 21) return [2, pick([...more('rout', f),
      [`p: It is ${say}, ${L}.`, `c: ${x.P}, I have seen fairer fights at a petting zoo.`],
      [`p: ${W} have to do something different.`, 'c: Different? They have to do ANYTHING.'],
      [`c: If you are a ${x.bare(a > b ? 1 : 0)} fan, now is a good time to go get nachos.`, 'p: You have been recommending nachos all night.', 'c: They are good <damn >nachos.'],
    ])];
    if (d <= 8) return [2, pick([...more('tight', f),
      [`p: ${say}, ${L} in front.`, 'c: One play. That is all that is.'],
      [`p: It is a one-score game. ${say}.`, 'c: That is not a lead, that is a rumor.'],
      [`c: ${L} have the lead and I do not trust it.`, 'p: Why not?', 'c: I have met leads before.'],
    ])];
    return [1.4, pick([...more('leading', f),
      [`p: ${say}, ${L}.`, `c: ${W} are two plays from being right back in it. Two GOOD plays. They have not had two good plays.`],
      [`p: ${L} up ${n(d)}.`, 'c: That is the kind of lead that puts you to sleep. Do not go to sleep.'],
    ])];
  },
  leads(x) {
    if (x.mem.leadChanges < 2) return null;
    return [2, pick([...more('leads', { n: n(x.mem.leadChanges), it: s(x.mem.leadChanges, 'lead change') }), [`p: That is ${s(x.mem.leadChanges, 'lead change')} in this one.`, 'c: It is like watching two people fight over a check.'], [`c: How many times has the lead changed hands?`, `p: ${n(x.mem.leadChanges)}.`, 'c: Somebody hold on to the <damn >thing.']])];
  },
  run(x) {
    const i = x.mem.teams[0].unanswered >= 14 ? 0 : x.mem.teams[1].unanswered >= 14 ? 1 : -1;
    if (i < 0) return null;
    return [2.4, pick([...more('unanswered', { n: n(x.mem.teams[i].unanswered), T: x.team(i), O: x.team(1 - i) }), [`p: ${n(x.mem.teams[i].unanswered)} straight points for ${x.team(i)}.`, pick([`c: ${x.team(1 - i)} need a timeout, a nap, and a new idea.`, 'c: That is what you call an avalanche.', 'c: Somebody on that other sideline needs to throw a chair.'])]])];
  },
  drive(x) {
    const d = x.mem.drive;
    if (!d || d.plays < 4 || d.team !== x.off) return null;
    const f = { T: x.team(d.team), it: s(d.plays, 'play'), yds: yds(Math.max(0, d.yards)) };
    if (d.yards >= 30) return [2.6, pick([...more('driveGood', f),
      [`p: ${s(d.plays, 'play')} on this drive, ${yds(d.yards)}.`, 'c: That defense has its hands on its hips. That is the international sign for help.'],
      [`p: ${x.team(d.team)} have gone ${yds(d.yards)} on this drive.`, 'c: They are just walking it down there. Whistling.'],
    ])];
    return [1.4, pick([...more('driveSlow', f), [`p: ${s(d.plays, 'play')} into this drive, and only ${yds(Math.max(0, d.yards))} to show for it.`, pick(['c: That is a lot of work for a little <damn >scenery.', 'c: It is a drive in the same way my car is a car.'])]])];
  },
  balance(x) {
    const t = x.mem.teams[x.off];
    if (t.runs + t.passes < 8) return null;
    if (t.passes > t.runs * 2.2) return [1.8, pick([...more('allPass', { T: x.team(x.off) }),
      [`p: ${x.team(x.off)} have thrown it ${times(t.passes)} and run it ${times(t.runs)}.`, 'c: Run the ball! They still let you run the ball!', 'p: It has been working.', 'c: So does a leaf blower. I still own a rake.'],
      [`c: ${n(t.passes)} passes! ${n(t.runs)} runs! What did the running back do to these people?`, 'p: It is a passing league.', 'c: It is a cowardly league<, damn it>.'],
    ])];
    if (t.runs > t.passes * 2.2) return [1.8, pick([...more('allRun', { T: x.team(x.off) }), [`p: ${n(t.runs)} runs, ${n(t.passes)} passes for ${x.team(x.off)}.`, 'c: Now THAT is a playbook. My grandfather is smiling somewhere.', 'p: You do not think they should mix it up?', 'c: They can run left. That is mixing it up.']])];
    return null;
  },
  giveaways(x) {
    const g = x.mem.teams.map((t) => t.turnovers);
    if (Math.max(...g) < 2) return null;
    const i = g[0] > g[1] ? 0 : 1;
    return [1.8, pick([...more('giveaways', { T: x.team(i), n: n(g[i]), it: s(g[i], 'turnover') }), [`p: That is ${s(g[i], 'turnover')} for ${x.team(i)}.`, 'c: They are handing it out like Halloween candy.'], [`c: ${x.team(i)} have turned it over ${times(g[i])}. You know what beats you? That beats you.`, `p: And the score says ${Math.max(...x.score)} to ${Math.min(...x.score)}.`]])];
  },
  recall(x) {
    const m = x.mem.moments.filter((q) => q.player && q.name && ['bigHit', 'contested', 'lateHit', 'interception'].includes(q.kind) && x.plays - q.at > 3 && x.plays - q.at < 40 && !q.recalled).pop();
    if (!m) return null;
    m.recalled = true;
    const who = m.name;
    const also = m.kind === 'contested' ? [] : more(m.kind, { who });
    if (also.length && Math.random() < 0.6) return [2.4, pick(also)];
    return [2.4, {
      bigHit: pick([[`c: I am still thinking about that hit ${who} put on him.`, 'p: You have been quiet since then.', 'c: I was having a moment.'], [`c: You think they are still finding pieces from that ${who} hit?`, 'p: I think he is back in the game, actually.', 'c: Then he is dumber than I was.']]),
      contested: pick([[`c: I am still not over that catch by ${who}.`, 'p: It was something.', 'c: I already called my kids about it.'], [`p: We should have another look at that ${who} catch.`, 'c: I have looked at it nine times. He still catches it.']]),
      lateHit: pick([[`p: They have not forgotten that late hit by ${who}.`, 'c: Good. That is what it was for.'], [`c: ${who} is going to be getting it back all night for that late one.`, 'p: As he should.', 'c: Oh, absolutely. That is the <damn >system.']]),
      interception: [`p: You have to wonder if ${who} is still thinking about that interception.`, 'c: He should be. I am.'],
    }[m.kind]];
  },
  /** Where we are, when that is somewhere they had to take a passport. Or where the visitors are from. */
  abroad(x) {
    const [h, a] = x.teams;
    const f = { T: x.team(0), O: x.team(1), P: x.P, from: a.from };
    const here = ABROAD[h.abbr];
    // Nobody remarks on a visitor from down the road.
    const far = a.from && a.from !== h.from;
    if (here && (!far || Math.random() < 0.75)) return [2.2, pick(put(here, f))];
    return far ? [1.1, pick(put(VISITORS, f))] : null;
  },
  /** One of these teams has not existed for a while. */
  ghosts(x) {
    const i = x.teams.findIndex((t) => GHOSTS_EACH[t.abbr]);
    if (i < 0) return null;
    const t = x.teams[i];
    return [3.4, pick(put(t.folded && Math.random() < 0.6 ? GHOSTS_ANY : GHOSTS_EACH[t.abbr], ghostFacts(x, i)))];
  },
  /** What it is doing outside. Early on it is the first thing anybody would mention. */
  weather(x) {
    const w = onAir.sky;
    if (!w) return null;
    // Thin fog is not worth pretending about, and a drizzle is not a downpour.
    const pools = [w.kind === 'fog' && w.amount < 0.35 ? 'clouds' : w.kind === 'rain' && w.amount < 0.3 ? 'drizzle' : w.kind];
    // Under glass you can see it all, and none of it matters.
    if (w.out) pools.splice(0, 1, 'glass', { rain: 'glassRain', snow: 'glassSnow', fog: 'glassFog' }[w.out.kind] || 'glassFair');
    if (w.kind !== 'dome') {
      if (w.temp <= 36) pools.push('cold');
      if (w.temp >= 85 && w.kind !== 'rain') pools.push('heat');
      if (w.wind >= 1.5) pools.push('wind');
      if (w.storm) pools.push('storm', 'storm');
      if (w.kind === 'rain' || w.kind === 'snow') { if (w.trend > 0 && x.plays > 5) pools.push('building'); if (w.trend < 0) pools.push('easing'); }
    }
    // Ordinary weather is only worth so much talk; a blizzard is the story of the day.
    const plain = ['clear', 'clouds', 'dome'].includes(w.kind) && pools.length === 1;
    const lines = pools.flatMap((k) => WEATHER_TALK[k] || []);
    return [plain ? 0.8 : x.plays < 8 ? 3.4 : 2, pick(put(lines, { P: x.P, W: String((w.out || w).temp) }))];
  },
  /** The division: that it is a rivalry, and who is winning it. */
  division(x) {
    const c = x.mem.season;
    if (!c || c.poRound != null) return null;
    const lead = [c.home, c.away].filter((t) => t.divPlace === 1 && t.w + t.l >= 5);
    if (lead.length && Math.random() < 0.5) {
      const t = lead[0];
      return [1.4, pick([
        [`p: The ${t.name} lead the ${t.div} at ${t.record}.`, 'c: Finish first and you are in. Nobody has to do you any favors.'],
        [`p: First place in the ${t.div} belongs to the ${t.name}.`, 'c: For now. I have been in first place in things. It is slippery.'],
        [`c: Who is winning the ${t.div}?`, `p: The ${t.name}, at ${t.record}.`, 'c: Then everybody else in it is mad at them. Good. I like it when they are mad.'],
      ])];
    }
    return c.division ? [1.6, pick(put(RIVALS, { T: x.team(0), O: x.team(1), P: x.P, D: `The ${c.division}` }))] : null;
  },
  /** Somebody out there is close to somebody in the book. */
  chase(x) {
    const c = x.mem.season;
    const all = [...(c?.home.reach || []), ...(c?.away.reach || [])].filter((m) => !x.mem.marks || ![...x.mem.marks].some((k) => k.includes(`-${m.last}-${m.kind}-${m.cat}`)));
    if (!all.length) return null;
    const m = all[Math.floor(Math.random() * Math.min(3, all.length))];
    if (m.round) {
      const mark = String(m.round).replace(/\B(?=(\d{3})+$)/g, ',');
      return [1.5, pick([
        [`p: ${m.first} ${m.last} started today ${Math.round(m.need)} short of ${mark} career ${m.say}.`, 'c: They will stop the game for that one. They should.'],
        [`c: Is ${m.last} going to get there today?`, `p: To ${mark} career ${m.say}? He came in needing ${Math.round(m.need)}.`, 'c: His mother is here. He is getting there.'],
      ])];
    }
    const what = m.kind === 'season' ? 'for the season record' : m.rank === 1 ? 'for the all-time record' : `for number ${n(m.rank)} all time`;
    const need = `${Math.round(m.need)} ${m.need === 1 ? m.one : m.say}`;
    return [m.rank === 1 ? 3 : 1.8, pick([
      [`p: ${m.first} ${m.last} came in needing ${need} to pass ${m.who} ${what}.`, m.tale ? `c: ${m.who}! ${m.tale}` : 'c: That is good company to be in.'],
      [`c: What does ${m.last} need today?`, `p: He started the day ${need} away from passing ${m.who} ${what}.`, 'c: Then somebody give him the ball.'],
      [`p: One to watch: ${m.first} ${m.last} started today ${need} behind ${m.who}, ${what}.`, 'c: He will tell you he does not know that. He knows that.'],
    ])];
  },
  /** A man in his last year, or one who has been here for ever. */
  oldHand(x) {
    const c = x.mem.season;
    const all = [...(c?.home.hands || []), ...(c?.away.hands || [])];
    if (!all.length) return null;
    const h = all.find((m) => m.leaving) || all[Math.floor(Math.random() * all.length)];
    const who = `${h.first} ${h.last}`;
    return [h.leaving ? 2.2 : 1.1, pick(h.leaving ? [
      [`p: ${who} has said this is it. ${n(h.seasons)} seasons and he is done at the end of this one.`, `c: ${h.line}. That is a life well spent.`],
      [`p: A last season for ${who}, at ${h.age}.`, 'c: He says that now. Wait until September.', 'p: He sounds pretty sure.', 'c: So did I. Look at me.'],
    ] : [
      [`p: Season number ${n(h.seasons)} for ${who}.`, `c: ${h.line}, and every one of them is somewhere in his knees.`],
      [`c: How old is ${h.last} now?`, `p: He is ${h.age}.`, 'c: I have a truck that age. It does not run like that.'],
    ])];
  },
  /** The clubs themselves: how old they are, how long it has been, and the men who used to wear the shirt. */
  heritage(x) {
    const i = Math.random() < 0.5 ? 0 : 1;
    const t = x.teams[i];
    const club = clubOf(t.abbr);
    if (!club) return null;
    const told = x.mem.season?.[i ? 'away' : 'home'];
    const est = told?.est ?? club.est;
    const last = told ? told.lastTitle : oldTitles(t.abbr).pop();
    const old = LEGENDS.filter((l) => l.at.includes(t.abbr));
    const lines = [];
    for (const l of old) lines.push([`p: Best player ever to wear this uniform for ${t.city}? I say ${l.n}.`, `c: ${l.n}! ${l.say}`], [`c: You know who I think about at a ${t.name} game? ${l.n}.`, `p: ${l.from} to ${l.to}.`, `c: ${l.say}`]);
    if (est < 1940) lines.push([`p: The ${t.name} go all the way back to ${est}.`, 'c: And I believe that is when they last painted the visitors\' locker room.']);
    if (est > 1990) lines.push([`p: The ${t.name} have only been around since ${est}.`, 'c: I have leftovers older than this franchise.']);
    if (last && last < 1990) lines.push([`p: The last time the ${t.name} won it all was ${last}.`, 'c: There are grandfathers in this crowd who have only heard about it.']);
    if (!last) lines.push([`p: The ${t.name} have never won a championship.`, 'c: Somebody has to be the ones who have not.']);
    const o = OLD_CLUBS[Math.floor(Math.random() * OLD_CLUBS.length)];
    lines.push([`c: You remember the ${o.city} ${o.name}?`, `p: Before my time. They folded in ${o.gone}.`, `c: ${o.say}`]);
    return [1.1, pick(lines)];
  },
  season(x) {
    const c = x.mem.season;
    if (!c) return null;
    const [h, a] = [c.home, c.away];
    const hot = [h, a].find((t) => t.streak >= 3);
    const cold = [h, a].find((t) => t.streak <= -3);
    if (hot && Math.random() < 0.5) return [1.6, [`p: The ${hot.name} have won ${n(hot.streak)} in a row.`, pick(['c: Nobody wants any part of them right now.', 'c: You can tell. They walk different.'])]];
    if (cold && Math.random() < 0.5) return [1.6, [`p: ${n(-cold.streak)} straight losses for the ${cold.name} coming in.`, pick(['c: That is a long bus ride every single week.', 'c: At some point you change your socks. You change something.'])]];
    if (h.w + h.l < 2) return null;
    return [1, pick([[`p: ${h.city} came in at ${h.record}, ${a.city} at ${a.record}.`, 'c: Records do not hit anybody. People hit people.'], [`p: ${h.record} for ${h.city}, ${a.record} for ${a.city}.`, h.place <= 3 || a.place <= 3 ? 'c: One of these teams thinks it is a contender. We are about to find out.' : 'c: Somebody has to finish in the middle.']])];
  },
};

const PREDICT = {
  run: ['c: Watch the run here. They are going to run it.', 'c: Here comes the run. Bet your lunch on it.', 'c: He is handing this one off. I can smell it.'],
  pass: ['c: They are throwing it. Look at his feet. They are throwing it.', 'c: Pass. This is a pass. I would put my truck on it.', 'c: He is going to air it out right here. Watch.'],
};
const RIGHT = [['c: What did I tell you?', 'p: You did say it.'], ['c: Called it! Did I not call it?', 'p: You called it.'], ['p: And you had that one.', 'c: It is a gift. It is a <damn >curse, but it is a gift.'], ['c: Write it down! That is one for me!', 'p: I am writing it down.']];
const WRONG = {
  run: [['p: You said run.', 'c: I said run and they SHOULD have run.'], ['p: That was not a run.', 'c: Hush.'], ['c: Nobody heard me say run.', 'p: It is on tape.']],
  pass: [['p: You said pass.', 'c: They changed it because they heard me.'], ['p: That was a run, partner.', 'c: I was being <a goddamn >decoy.'], ['p: So, not a pass.', 'c: It was a pass in my heart.']],
};
const STAKES = ['a cheeseburger', 'a steak dinner', 'the good parking spot', 'five bucks', 'the last doughnut', 'first pick of the pizza', 'a haircut', 'carrying the bags to the airport'];

export function createBanter(mem) {
  let used = new Map();
  let shot = null;
  let bet = null;
  let owed = null;
  let story = 0;
  let saga = null;
  let last = null;
  let opened = false;

  const reset = () => { used = new Map(); shot = null; bet = null; owed = null; story = 0; saga = null; last = null; opened = false; };

  /** Turn 'p: ...' lines into what the microphone wants, with the names and the mood put in. */
  function voice(lines, level) {
    markSaid(key(lines));
    const { crew } = onAir;
    return lines.map((l) => {
      const seat = l[0] === 'p' ? 'pbp' : 'color';
      const text = l.slice(3).replace(/\bpartner\b/g, crew[seat === 'pbp' ? 'color' : 'pbp'].call);
      return { seat, text: fillSlots(spice(text, level), {}) };
    });
  }

  /** What there is to say right now, or null. `g` is the live game, `teams` the two of them. */
  function next(g, teams, level = 0, opening = null) {
    const { crew } = onAir;
    const x = {
      mem, g, teams, plays: mem.plays, score: g.score, off: g.possession, P: crew.pbp.call,
      team: (i) => `the ${teams[i].name}`, bare: (i) => teams[i].name,
      full: (p) => `${p.name.first} ${p.name.last}`,
      top: (of, min) => { let b = null; for (const p of mem.players.values()) if (of(p) >= min && (!b || of(p) > of(b))) b = p; return b; },
    };
    if (!opened) {
      opened = true;
      if (mem.plays < 2 && g.quarter === 1) {
        const hello = pick(crew.opens);
        const [star, star2] = opening ? opening.sides.map((o) => o.star?.name.last) : [];
        if (!star || !star2) return voice(hello, level);
        const ghost = teams.findIndex((t) => GHOSTS_EACH[t.abbr]);
        const preview = ghost >= 0 ? pick(put(teams[ghost].folded ? GHOSTS_HELLO : LEGENDS_HELLO, ghostFacts(x, ghost))) : pick(more('preview', { T: x.team(0), O: x.team(1), star, star2 }));
        markSaid(key(preview));
        return voice([...hello, ...preview], level);
      }
    }
    if (owed) { const o = owed; owed = null; return voice(o, level); }

    const late = g.quarter >= 4 && g.clock < 60 && Math.abs(g.score[0] - g.score[1]) <= 8;
    const choices = [];
    for (const [id, topic] of Object.entries(TOPICS)) {
      // A number that has not changed much is not news.
      if (mem.plays - (used.get(id) ?? -99) < 14) continue;
      const got = topic(x);
      if (got) choices.push([id, ...got]);
    }
    if (!late) {
      const rest = (id, gap) => mem.plays - (used.get(id) ?? -99) >= gap;
      if (rest('shot', 9) && mem.plays > 3 && !g.isKickoff && g.down < 4) {
        const guess = Math.random() < (g.firstDownY - g.losY > 12 ? 0.7 : 0.4) ? 'pass' : 'run';
        choices.push(['shot', 1.6, pick([...PREDICT[guess].map((l) => [l]), ...more(guess === 'run' ? 'predictRun' : 'predictPass', {})]), () => { shot = { guess, at: mem.plays }; }]);
      }
      if (!bet && rest('bet', 30) && mem.plays > 5) {
        const i = Math.random() < 0.5 ? 0 : 1;
        const stake = pick([...STAKES, ...MORE_STAKES]);
        markSaid(stake);
        choices.push(['bet', 1.5, pick([
          [`c: ${x.team(i)} score next. ${stake} says so.`, `p: You are on. I will take ${x.team(1 - i)}.`],
          [`c: ${stake} says ${x.team(i)} score next.`, 'p: I should not encourage this. Fine.'],
          [`c: I have got a feeling about ${x.team(i)}. Next score. ${stake} on it?`, 'p: You had a feeling about the shrimp, too. You are on.'],
          [`p: Who scores next?`, `c: ${x.team(i)}. And I will bet you ${stake}.`, 'p: Done.'],
        ]), () => { bet = { i, stake, scores: mem.scores.length }; }]);
      }
      if (rest('idle', 5)) {
        const what = Math.random();
        const line = pick(what < 0.5 ? MIXES : what < 0.75 ? TALK : crew.idle);
        choices.push(['idle', 2.6, what < 0.5 ? mix(line) : line, () => markSaid(key(line))]);
      }
      // One instalment at a time, with some football in between.
      saga ||= pick(crew.sagas);
      if (story < saga.length && rest('story', 13) && mem.plays > 6 + story * 8) {
        const k = story;
        choices.push(['story', 2.8, saga[k], () => { story = k + 1; markSaid(key(saga)); }]);
      }
    }
    const fresh = choices.filter((c) => c[0] !== last);
    const from = fresh.length ? fresh : choices;
    if (!from.length) return null;
    let at = Math.random() * from.reduce((t, c) => t + c[1], 0);
    const [id, , lines, then] = from.find((c) => (at -= c[1]) <= 0) || from[from.length - 1];
    used.set(id, mem.plays);
    last = id;
    then?.();
    // Small talk keeps: if a play interrupts it, they can pick it up again afterwards.
    return Object.assign(voice(lines, level), { keeps: id === 'idle' || id === 'story' });
  }

  /** The whistle has gone. What it was, who did it, and good night. `x` is the facts, by slot. */
  const wrap = (x, level) => voice([
    ...pick(more(x.kind, x)),
    ...(x.who ? pick(more(x.starLost ? 'finalStarLost' : 'finalStar', x)) : []),
    ...pick(more('finalBye', x)),
  ], level);

  /** A play just finished. Was he right, and does anybody owe anybody a sandwich? */
  function settle(summary) {
    if (shot && mem.plays > shot.at) {
      const kind = summary.playType === 'pass' || summary.result === 'sack' ? 'pass' : summary.playType === 'run' ? 'run' : null;
      if (kind) owed = pick(kind === shot.guess ? [...RIGHT, ...more('right', { P: onAir.crew.pbp.call })] : [...WRONG[shot.guess], ...more('wrong', {})]);
      shot = null;
    }
    if (bet && mem.scores.length > bet.scores) {
      const won = mem.scores[bet.scores].team === bet.i;
      owed = won
        ? pick([[`c: That is ${bet.stake} you owe me.`, 'p: Put it on the list.'], [`p: Well, I believe that is ${bet.stake}.`, 'c: I accept cash<, and I accept tears>.']])
        : pick([[`p: That is ${bet.stake}, please.`, 'c: Double or nothing.', 'p: No.'], ['c: I was never any good at this.', `p: ${bet.stake}. I have a good memory.`]]);
      bet = null;
    }
  }

  return { reset, next, settle, wrap };
}

const FAKE = { who: 'Rivers', full: 'Al Rivers', line: '8 of 11 for 97 yards', tds: '', n: 'three', it: 'three catches', yds: '40 yards', T: 'the Stampede', O: 'the Riptide', say: '14 to 7', P: 'Chip', star: 'Rivers', star2: 'Hayes', W: 'the Stampede', L: 'the Riptide', P2: 'Big Daddy Rex' };

/** Every line there is, for the grammar and language tests. */
export const TALK_LINES = () => [...TALK, ...CREWS.flatMap((c) => [...c.opens, ...c.idle, ...c.sagas.flat()]), ...Array.from({ length: 400 }, () => mix(MIXES[Math.floor(Math.random() * MIXES.length)])), ...Object.values(PREDICT).map((l) => l), ...RIGHT, ...Object.values(WRONG).flat(),
  ...put([...GHOSTS_ANY, ...Object.values(GHOSTS_EACH).flat(), ...GHOSTS_HELLO, ...LEGENDS_HELLO], { ...FAKE, y: '1941' }),
  ...put([...Object.values(ABROAD).flat(), ...VISITORS, ...RIVALS], { ...FAKE, from: 'Spain', D: 'The Iron North' }),
  ...Object.values(GAME_TALK).flat().map((x) => x.map((l) => l.replace(/\{(\w+)\}/g, (m, k) => FAKE[k] ?? m)))];
