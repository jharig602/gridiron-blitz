import { TEAMS } from '../data/teams.js';
import { CLIMATE } from '../data/climate.js';
import { WEATHER_TALK, SKY_CALLS } from '../data/weathertalk.js';
import { SIM, WEATHER } from '../tuning.js';
import { makePlayer } from './entities.js';
import { updatePlayer } from './physics.js';
import { fumbleChance } from './ball.js';
import { rollWind } from './kicking.js';
import { FAIR, LAST_WEEK, sky, setSky, forecast, forecastFor, footing, cutting, slickBall, stepSky, looseBall, windiness } from './weather.js';
import { CREWS, onAir } from '../data/crews.js';
import { createTrust, TRUST } from './speech.js';
import { createCrowd, react, stepCrowd } from './crowd.js';
import { moodOf, MOODS, lightAt, lampAt } from '../gl/world.js';
import { day, startDay, stepDay, sunAt, isDark, KICKOFFS } from './daylight.js';
import { CROWD_SOUNDS, makeBowl } from '../core/crowdvoice.js';

/** The weather and the crowd. Weather is measured in what it does; the crowd in who it is for. */
export async function runAtmosphereTest() {
  const out = [];
  const ok = (name, pass, detail = '') => out.push({ name, pass: !!pass, detail: String(detail) });
  const was = sky;
  try {
    // --- the forecast ----------------------------------------------------------------------------
    ok('every team has a climate, and nobody else does', TEAMS.every((t) => CLIMATE[t.abbr]) && Object.keys(CLIMATE).length === TEAMS.length);
    const many = (abbr, week, n = 600) => Array.from({ length: n }, () => forecast(abbr, week));
    const roofs = TEAMS.filter((t) => CLIMATE[t.abbr].roof);
    ok('a roof keeps everything out, all year', roofs.length > 5 && roofs.every((t) => [0, 9, LAST_WEEK].every((w) => many(t.abbr, w, 40).every((x) => x.kind === 'dome' && x.wind === 0))), roofs.map((t) => t.abbr).join(' '));
    const share = (list, kind) => list.filter((x) => x.kind === kind).length / list.length;
    ok('it snows in Green Bay in January and not in September', share(many('GB', LAST_WEEK), 'snow') > 0.25 && share(many('GB', 0), 'snow') === 0, share(many('GB', LAST_WEEK), 'snow').toFixed(2));
    ok('it never snows in Miami', [0, 10, LAST_WEEK].every((w) => share(many('MIA', w), 'snow') === 0));
    ok('January is summer in Rio', forecastMean(many('RIO', LAST_WEEK)) > forecastMean(many('RIO', 0)) + 5);
    ok('snow only falls when it is cold enough', TEAMS.every((t) => many(t.abbr, 17, 60).every((x) => x.kind !== 'snow' || x.temp <= 34)));
    ok('the forecast is what gets played', JSON.stringify(forecastFor('CHI', 12, 2027)) === JSON.stringify(forecastFor('CHI', 12, 2027)));
    ok('and next week is different', new Set(Array.from({ length: 16 }, (_, w) => forecastFor('CHI', w, 2027).temp)).size > 6);
    ok('asking for snow gets snow, even under a roof', forecast('DET', 0, Math.random, 'snow').kind === 'snow');

    // --- what it does ----------------------------------------------------------------------------
    const slide = () => {
      const e = makePlayer({ x: 26, y: 0 });
      const pad = { moveX: 0, moveY: 1, mag: 1 };
      for (let i = 0; i < 2.5 / SIM.DT; i++) updatePlayer(e, pad, SIM.DT);
      const y = e.y;
      for (let i = 0; i < 4 / SIM.DT; i++) updatePlayer(e, { moveX: 0, moveY: 0, mag: 0 }, SIM.DT);
      return e.y - y;
    };
    const turn = () => {
      const e = makePlayer({ x: 26, y: 0 });
      for (let i = 0; i < 1.5 / SIM.DT; i++) updatePlayer(e, { moveX: 0, moveY: 1, mag: 1 }, SIM.DT);
      let t = 0;
      while (e.facing < 1.4 && t < 3) { updatePlayer(e, { moveX: 1, moveY: 0, mag: 1 }, SIM.DT); t += SIM.DT; }
      return t;
    };
    const rain = { kind: 'rain', amount: 1, temp: 50, wind: 1.4 };
    const snow = { kind: 'snow', amount: 1, temp: 22, wind: 1.4 };
    const at = (w) => { setSky(w); return { slide: slide(), turn: turn(), fumble: fumbleChance({}, 40), drop: slickBall() }; };
    const [f, r, s, d] = [at(FAIR), at(rain), at(snow), at({ kind: 'dome', amount: 0, temp: 70, wind: 0 })];
    setSky(FAIR);
    ok('fair weather changes nothing at all', footing() === 1 && cutting() === 1 && slickBall() === 0 && looseBall() === 1 && windiness() === 1);
    ok('and neither does a dome, but for the wind', d.slide === f.slide && d.turn === f.turn && d.drop === 0);
    ok('they slide further in the rain, and further again in snow', r.slide > f.slide * 1.2 && s.slide > r.slide, [f.slide, r.slide, s.slide].map((x) => x.toFixed(2)).join(' < '));
    ok('they cut a little slower', r.turn >= f.turn && s.turn > f.turn && s.turn < f.turn * 1.4, [f.turn, r.turn, s.turn].map((x) => x.toFixed(3)).join(' '));
    ok('a wet ball is easier to knock loose, and to drop', r.fumble > f.fumble && r.drop > 0.03, `${f.fumble.toFixed(3)} -> ${r.fumble.toFixed(3)}`);
    let k = 0;
    const seq = () => (k++ * 0.6180339 + 0.31) % 1;
    const blow = (m) => { k = 0; return Array.from({ length: 200 }, () => rollWind(seq, m).mph).reduce((a, b) => a + b, 0) / 200; };
    ok('no wind under a roof, more of it where it blows', blow(0) === 0 && blow(1.8) > blow(1) * 1.3, `${blow(0)} ${blow(1).toFixed(1)} ${blow(1.8).toFixed(1)}`);
    ok('there is something to say about all of it', ['rain', 'snow', 'cold', 'heat', 'clear', 'clouds', 'wind', 'dome', 'fog', 'storm', 'building', 'easing'].every((x) => WEATHER_TALK[x]?.length >= 3));

    // --- a storm, start to finish ----------------------------------------------------------------
    const storm = setSky({ kind: 'rain', amount: 1, temp: 60, wind: 1.3, storm: true });
    const seen = [];
    const flashes = [];
    let booms = 0;
    let soaked = 0;
    let dark = true;
    const mins = 14;
    for (let i = 0; i < mins * 60 * 30; i++) {
      booms += stepSky(1 / 30, i / (mins * 60 * 30)).length;
      soaked = Math.max(soaked, storm.wet);
      if (i % 900 === 0) seen.push(storm.amount);
      if (storm.flash > 0.12 && dark) flashes.push(i / 30);
      dark = storm.flash <= 0.12;
    }
    ok('a storm builds and lets up', Math.max(...seen) - Math.min(...seen) > 0.25, seen.map((x) => x.toFixed(2)).join(' '));
    // It may end in a light spell, and the ground dries a little in one, so ask how wet it got.
    ok('it leaves the ground wet and the men muddy', soaked > 0.6 && storm.wet > 0.25 && storm.mud > 0.3, `${soaked.toFixed(2)} ${storm.wet.toFixed(2)} ${storm.mud.toFixed(2)}`);
    const worst = Math.max(...flashes.map((t) => flashes.filter((u) => u >= t && u < t + 1).length));
    ok('there is lightning, and the thunder comes after it', booms > 5 && booms >= flashes.length / 2 - 1, `${booms} in ${mins} minutes`);
    ok('it is never a strobe: two flickers in a second at the most, and long gaps', worst <= 2 && flashes.every((t, i) => !i || t - flashes[i - 1] < 0.5 || t - flashes[i - 1] > 7), `${worst}`);
    // --- spells ------------------------------------------------------------------------------------
    // Eighteen minutes, which is about what a game takes, watched once a second.
    const play = (w) => { const s = setSky(w); const log = []; const news = []; for (let i = 0; i < 18 * 60 * 20; i++) { stepSky(0.05, i / 21600); if (s.news) { news.push(s.news); s.news = null; } if (i % 20 === 0) log.push({ ...s }); } return { log, news, end: s, start: log[0] }; };
    const swings = (log) => { let n = 0; let way = 0; let edge = log[0].amount; for (const { amount: a } of log) { if (way >= 0 && a < edge - 0.15) { n++; way = -1; edge = a; } else if (way <= 0 && a > edge + 0.15) { n++; way = 1; edge = a; } else edge = way >= 0 ? Math.max(edge, a) : Math.min(edge, a); } return n; };
    const [pour, spit] = [play({ kind: 'rain', amount: 1, temp: 60, wind: 1 }), play({ kind: 'rain', amount: 0.35, temp: 60, wind: 1 })];
    ok('rain slackens and comes back harder, several times a game', swings(pour.log) >= 5 && pour.news.includes('downpour') && pour.news.includes('slackens'), `${swings(pour.log)} swings`);
    ok('the field only ever gets muddier, and the more it rains the muddier it gets', pour.log.every((q, i) => !i || q.mud >= pour.log[i - 1].mud) && pour.start.mud < 0.02 && pour.end.mud > 0.6 && spit.end.mud < pour.end.mud * 0.75, `${spit.end.mud.toFixed(2)} < ${pour.end.mud.toFixed(2)}`);
    ok('and it is said once that it is a mud bath', pour.news.filter((n) => n === 'mudBath').length === 1);
    const lull = pour.log.reduce((a, b) => (b.amount < a.amount ? b : a));
    ok('in a lull the ground is still wet', lull.amount < 0.45 && lull.wet > lull.amount, `${lull.amount.toFixed(2)} ${lull.wet.toFixed(2)}`);
    const deep = play({ kind: 'snow', amount: 1, temp: 20, wind: 1 });
    ok('snow starts as a dusting and piles up', deep.start.lying < 0.2 && deep.end.lying > 0.75 && deep.log.every((q, i) => !i || q.lying >= deep.log[i - 1].lying), `${deep.start.lying.toFixed(2)} -> ${deep.end.lying.toFixed(2)}`);
    const whites = deep.log.filter((q) => q.white > 0.9).length;
    ok('a blizzard has whiteouts in it, and they pass', deep.news.filter((n) => n === 'whiteout').length >= 2 && whites > 15 && whites < deep.log.length * 0.25 && deep.log.some((q) => q.white === 0), `${whites} s of ${deep.log.length}`);
    ok('light snow and rain have none', [spit, pour, play({ kind: 'snow', amount: 0.4, temp: 20, wind: 1 })].every((r) => r.log.every((q) => !q.white)));
    const flakes = deep.log.map((q) => q.flake);
    ok('the flakes get bigger and smaller', Math.max(...flakes) - Math.min(...flakes) > 0.15, `${Math.min(...flakes).toFixed(2)} to ${Math.max(...flakes).toFixed(2)}`);
    ok('and you can still see thirty yards in the worst of it', Math.exp(-53 * WEATHER.WHITE_AIR) > 0.35, Math.exp(-53 * WEATHER.WHITE_AIR).toFixed(2));
    const bank = play({ kind: 'fog', amount: 0.9, temp: 50, wind: 0.4 });
    ok('fog thickens and thins', swings(bank.log) >= 3 && bank.end.kind === 'fog', `${swings(bank.log)} swings`);
    const lifts = play({ kind: 'fog', amount: 0.9, temp: 50, wind: 0.4, turns: 'out', turnAt: 0.4 });
    ok('it can lift for good', lifts.end.kind === 'clear' && lifts.news.at(-1) === 'fogOut' && lifts.news.filter((n) => n === 'fogOut').length === 1, lifts.news.join());
    const rolls = play({ kind: 'clouds', amount: 0.5, temp: 50, wind: 0.8, turns: 'in', turnAt: 0.4, turnBase: 0.9 });
    ok('and it can roll in on a game that started without any', rolls.start.kind === 'clouds' && rolls.end.kind === 'fog' && rolls.news[0] === 'fogIn' && Math.max(...rolls.log.map((q) => (q.kind === 'fog' ? q.amount : 0))) > 0.5);
    // Second to second, how thick the air is and how bright the sky is: it may never jump.
    const leap = (r) => Math.max(...r.log.slice(1).map((q, i) => { const [a, b] = [moodOf(-0.5, r.log[i]), moodOf(-0.5, q)]; return Math.max(Math.abs(a.fog[3] - b.fog[3]) * 40, Math.abs(a.sky[1] - b.sky[1]), Math.abs(a.low[2] - b.low[2]), Math.abs((a.cover || 0) - (b.cover || 0)), Math.abs(a.sunCol[1] - b.sunCol[1]) / 3); }));
    ok('and none of it ever happens in one go', leap(lifts) < 0.09 && leap(rolls) < 0.09 && leap(pour) < 0.09, [lifts, rolls, pour].map((r) => leap(r).toFixed(3)).join(' '));
    const kinds = many('SF', 8, 800);
    ok('some fog lifts, some rolls in, and asking for fog keeps it', kinds.some((x) => x.turns === 'out') && kinds.some((x) => x.turns === 'in') && many('SF', 8, 50).every(() => !forecast('SF', 8, Math.random, 'fog').turns));
    ok('the booth has something to say about each turn', [...pour.news, ...deep.news, ...bank.news, ...lifts.news, ...rolls.news].every((n) => SKY_CALLS[n]));
    // --- a window on it ------------------------------------------------------------------------------
    const glazed = TEAMS.filter((t) => CLIMATE[t.abbr].roof === 'glass');
    ok('some roofs are glass and some are not', glazed.length >= 4 && glazed.length < roofs.length, glazed.map((t) => t.abbr).join(' '));
    ok('only through glass is there anything to see', roofs.every((t) => many(t.abbr, 12, 30).every((x) => !!x.out === (CLIMATE[t.abbr].roof === 'glass'))));
    ok('it snows outside in Minnesota in January, and never on the field', many('MIN', LAST_WEEK, 300).some((x) => x.out.kind === 'snow') && many('MIN', LAST_WEEK, 300).every((x) => x.kind === 'dome'));
    const pane = play({ kind: 'dome', amount: 0, temp: 70, wind: 0, out: { kind: 'snow', amount: 1, temp: 20, wind: 1.3 } });
    ok('the storm goes on out there', pane.end.out.lying > 0.7 && pane.news.includes('glassSnow') && pane.news.every((n) => SKY_CALLS[n] && n.startsWith('glass')), [...new Set(pane.news)].join());
    ok('and none of it gets in', footing() === 1 && cutting() === 1 && slickBall() === 0 && looseBall() === 1 && windiness() === 0 && sky.amount === 0);
    ok('the daylight does', moodOf(-0.5, pane.end).sky[2] > moodOf(1, pane.end).sky[2] && moodOf(0.44, pane.end).through.t !== undefined);
    ok('there is something to say about all of it, too', ['glass', 'glassRain', 'glassSnow', 'glassFog', 'glassFair'].every((x) => WEATHER_TALK[x]?.length >= 3));
    setSky({ kind: 'dome', amount: 0, temp: 70, wind: 0 });
    ok('a dome never changes', stepSky(5, 0.5).length === 0 && sky.amount === 0);
    setSky(FAIR);
    // Whatever it is doing, a receiver thirty yards downfield (about 53 from the camera) can be seen.
    const through = (kind, gust = 0) => Math.min(...[...Object.keys(MOODS).filter((m) => m !== 'studio'), -1, 0, 0.3, 0.5, 0.6, 0.8, 1].map((m) => Math.exp(-53 * moodOf(m, { kind, amount: 1, temp: 20 }).fog[3] * (1 + 1.1 * gust))));
    const clearest = { rain: through('rain'), fog: through('fog'), snow: through('snow'), whiteout: through('snow', 1) };
    ok('you can always see the play', clearest.rain > 0.5 && clearest.fog > 0.35 && clearest.snow > 0.5 && clearest.whiteout > 0.35, JSON.stringify(clearest));
    // --- a 4:25 kickoff -----------------------------------------------------------------------------
    const held = { ...day };
    for (const late of [0, 1]) {
      startDay('late', late);
      const said = [];
      const at = [];
      // Twelve minutes of real time, which is a quick game.
      for (let i = 0; i <= 7200; i++) { const n = stepDay(0.1, i / 7200); if (n) said.push(n); at.push(day.at); }
      const when = (x) => at.findIndex((q) => q >= x) / 7200;
      ok(`the sun sets during a 4:25 game in ${late ? 'January' : 'September'}, and it ends in the dark`, at[0] === 0 && when(0.5) > 0.25 && when(0.5) < 0.7 && isDark(at.at(-1)) && at.at(-1) > 0.98, `sets at ${when(0.5).toFixed(2)}, ends ${at.at(-1).toFixed(2)}`);
      ok('gold, then sunset, then the lights, once each', said.join() === 'golden,sunset,lampsOn', said.join());
      ok('it never goes back up', at.every((q, i) => !i || q >= at[i - 1]));
    }
    const sets = [0, 1].map((l) => { startDay('late', l); return day.sunset; });
    ok('and it goes down sooner in January', sets[1] < sets[0], sets.join());
    startDay('early'); ok('a one o\'clock game never sees dusk', sunAt(0) === -1 && sunAt(1) < 0);
    startDay('night'); ok('a night game starts dark and stays dark', sunAt(0) === 1 && sunAt(1) === 1 && stepDay(1, 1) === null);
    ok('every slot has a kickoff time', ['early', 'late', 'night'].every((k) => KICKOFFS[k]));
    Object.assign(day, held);
    // What reaches a man standing in the shade, and the turf at his feet. Never too dark to play in.
    const glow = (t, w = null) => { const m = moodOf(t, w); const lamps = m.rim ? 0 : m.sunCol[1] * m.sun[2]; return m.sky[1] + m.fillCol[1] * 0.5 + lamps; };
    const steps = [...Array(401)].map((_, i) => -1 + i / 200);
    const skies = [null, { kind: 'clouds', amount: 1 }, { kind: 'rain', amount: 1 }, { kind: 'snow', amount: 1 }, { kind: 'fog', amount: 1 }];
    const dimmest = Math.min(...skies.flatMap((w) => steps.map((t) => glow(t, w))));
    ok('there is always enough light to play in, at any hour and in any weather', dimmest > 0.75, dimmest.toFixed(2));
    // Every hundredth of the way, the colour of things has hardly moved.
    const flat = (t) => { const m = lightAt(t); return [...m.sunCol.map((q) => q / 3), ...m.fillCol, ...m.sky, ...m.top, ...m.mid, ...m.low, ...m.crowd]; };
    let jump = 0;
    for (const t of steps) if (t > -0.99 && !(t > -0.06 && t < 0.01)) { const [p, q] = [flat(t - 0.002), flat(t)]; jump = Math.max(jump, ...q.map((v, i) => Math.abs(v - p[i]))); }
    ok('and it changes too slowly to catch it at it', jump < 0.04, jump.toFixed(3));
    const banks = [0, 5, 11, 40, 45, 50, 55];
    const lit = (t) => banks.filter((b) => lampAt(lightAt(t), b) > 0.5).length;
    ok('the lamps are off in daylight, come on a bank at a time, and are all on by night', lit(0.3) === 0 && lit(0.58) > 0 && lit(0.58) < banks.length && lit(0.8) === banks.length, [0.3, 0.56, 0.58, 0.6, 0.8].map(lit).join());
    ok('fog belongs to the coast and the valleys', share(many('SF', 3), 'fog') > 0.1 && share(many('DEN', 3), 'fog') < 0.08);

    // --- a browser whose voices are ready before the game is ---------------------------------------
    // Settings load before a crew is seated. That threw once, and all anybody saw was a black screen.
    // A second copy of the module, because the one in use was seated long ago.
    const say = (name, lang, localService) => ({ name, lang, localService });
    let offered = [say('Microsoft David', 'en-US', true), say('Microsoft Andrew Online (Natural)', 'en-US', false)];
    const chairs = [];
    const phones = { android: [], iphone: [] };
    const EDGE = ['Liam', 'Sonia', 'Ryan', 'Thomas', 'Ava Multilingual', 'Andrew Multilingual', 'Emma Multilingual', 'Brian Multilingual', 'Ava', 'Andrew', 'Emma', 'Brian', 'Jenny', 'Guy', 'Aria', 'Ana', 'Christopher', 'Eric', 'Michelle', 'Roger', 'Steffan'];
    const real = Object.getOwnPropertyDescriptor(window, 'speechSynthesis');
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => offered,
      cancel() {}, speak() {}, addEventListener() {},
    } });
    let cold = 'started';
    try {
      const booth = await import('./announcer.js?cold');
      booth.setNaturalVoices(false);
      booth.setNaturalVoices(true);
      // Then every crew in turn, out of the voices Edge really has.
      const was = onAir.crew.id;
      offered = EDGE.map((n) => say(`Microsoft ${n} Online (Natural)`, /Ryan|Sonia|Thomas/.test(n) ? 'en-GB' : /Liam/.test(n) ? 'en-CA' : 'en-US', false));
      for (const c of CREWS) { booth.seatCrew(c.id); chairs.push(booth.BOOTH.pbp.voice.name, booth.BOOTH.color.voice.name); }
      // A phone. Android calls a voice by its country and writes the tag its own way; an iPhone throws in the joke ones.
      booth.setNaturalVoices(false);
      const pair = () => [booth.BOOTH.pbp.voice, booth.BOOTH.color.voice].map((v) => v.name);
      offered = ['Australia,en_AU', 'India,en_IN', 'Nigeria,en_NG', 'United Kingdom,en_GB', 'United States,en_US'].map((x) => say(`English ${x.split(',')[0]}`, x.split(',')[1], true));
      for (const c of CREWS) { booth.seatCrew(c.id); phones.android.push(pair()); }
      offered = [say('Albert', 'en-US', true), say('Bad News', 'en-US', true), say('Bubbles', 'en-US', true), say('Rocko (English (US))', 'en-US', true), say('Samantha', 'en-US', true), say('Daniel', 'en-GB', true), say('Karen', 'en-AU', true), say('Aaron', 'en-US', true)];
      for (const c of CREWS) { booth.seatCrew(c.id); phones.iphone.push(pair()); }
      phones.list = booth.voiceChoices().map((v) => v.name);
      booth.setVoiceChoice('color', booth.voiceChoices().find((v) => /karen/i.test(v.name)).key);
      phones.asked = pair();
      booth.setVoiceChoice('color', 'something this phone has not got');
      phones.lost = pair();
      booth.seatCrew(was);
    } catch (e) { cold = e.message; } finally {
      delete window.speechSynthesis;
      if (real) Object.defineProperty(window, 'speechSynthesis', real);
    }
    ok('the game starts when the voices are ready first', cold === 'started' && !!window.speechSynthesis?.getVoices, cold);

    ok('ten announcers, ten different voices', chairs.length === CREWS.length * 2 && new Set(chairs).size === chairs.length, chairs.join(', '));

    ok('an Android phone gives every crew two voices, an American first unless he is not', phones.android.every(([a, b], i) => a !== b && (CREWS[i].pbp.accent ? /Kingdom/ : /States/).test(a) && !/India|Nigeria/.test(b)), phones.android.map((x) => x.join('+')).join(', '));
    ok('an iPhone never puts a novelty in the chair', phones.iphone.flat().every((n) => /Samantha|Daniel|Karen|Aaron/.test(n)) && phones.iphone.every(([a, b]) => a !== b) && phones.list.length === 5, phones.iphone.map((x) => x.join('+')).join(', '));
    ok('a voice you choose is the one you get, and one you have not got is no trouble', phones.asked?.[1] === 'Karen' && phones.asked[0] !== 'Karen' && !!phones.lost?.[1], `${phones.asked} / ${phones.lost}`);

    // --- voices from a server that are slow now and then ----------------------------------------------
    const trust = createTrust();
    let gaveUp = false;
    for (let i = 0; i < 40; i++) { if (i % 3 === 0) trust.hit(); else gaveUp = trust.miss(i) || gaveUp; }
    ok('a slow line now and then never costs the good voices', !gaveUp && !trust.resting(40));
    trust.hit();
    const third = [trust.miss(100), trust.miss(101), trust.miss(102)];
    ok('several in a row rest them, for a minute and no longer', third.join() === 'false,false,true' && trust.resting(103) && !trust.resting(102 + TRUST.REST), third.join());

    // --- the crowd -------------------------------------------------------------------------------
    const base = { phase: 'presnap', down: 1, possession: 1, live: false, gain: 0, lead: 0, late: 0, hype: 0.5, kick: null, fresh: false, roof: false };
    const loud = (o, morale = 0.15) => { const c = createCrowd(); c.wait = 99; for (let i = 0; i < 300; i++) { c.morale = morale; stepCrowd(c, { ...base, ...o }, 1 / 60); } return c.level; };
    ok('loud when the visitors have it, louder on third down', loud({ down: 3 }) > loud({}) + 0.15, `${loud({}).toFixed(2)} -> ${loud({ down: 3 }).toFixed(2)}`);
    ok('hushed for their own quarterback', loud({ possession: 0 }) < loud({}) * 0.5, loud({ possession: 0 }).toFixed(2));
    ok('louder under a roof', loud({ roof: true }) > loud({}));
    const drive = createCrowd();
    const before = loud({}, drive.morale);
    for (let i = 0; i < 4; i++) { drive.last = null; react(drive, 'tackle', 1, { gain: 14, first: true, down: 1 }); }
    ok('the visitors move the ball and the place goes quiet', loud({}, drive.morale) < before * 0.75, `${before.toFixed(2)} -> ${loud({}, drive.morale).toFixed(2)}`);
    drive.last = null;
    react(drive, 'sack', 0);
    ok('one sack and they are back in it', drive.morale > -0.6 && drive.up > 0);
    const says = (key, t, o, morale = 0.1) => { const c = createCrowd(); c.morale = morale; return react(c, key, t, o).map((x) => x[0]); };
    ok('a home touchdown: cheers, the horn, the organ', ['cheer', 'horn', 'organ'].every((x) => says('touchdown', 0).includes(x)), says('touchdown', 0).join());
    ok('a visitors\' touchdown: a groan, and one happy corner', says('touchdown', 1).join() === 'farcheer,groan', says('touchdown', 1).join());
    ok('their quarterback going down is good news, ours is not', says('sack', 0).includes('cheer') && !says('sack', 1).includes('cheer'));
    ok('they boo a cheap shot, and only from the visitors', says('lateHit', 1).includes('boo') && !says('lateHit', 0).includes('boo'));
    ok('a fed up crowd boos its own', says('drop', 0, {}, -0.6).includes('boo') && !says('drop', 0, {}, 0.3).includes('boo'));
    ok('the rude one is for adults', says('lateHit', 1, { level: 8 }).includes('rude') && !says('lateHit', 1, { level: 3 }).includes('rude'));
    const chants = (o) => { const c = createCrowd(); c.wait = 0; return stepCrowd(c, { ...base, ...o }, 1 / 60).map((x) => x[0]).join(); };
    ok('DE-FENSE on third down, for the defense', chants({ down: 3 }) === 'defense' && chants({ down: 3, possession: 0 }) !== 'defense');
    ok('LET\'S GO after a home first down', chants({ possession: 0, phase: 'playcall', fresh: true }) === 'letsgo');

    // --- the sounds themselves, rendered and measured ----------------------------------------------
    const heard = {};
    for (const name of Object.keys(CROWD_SOUNDS)) {
      const ctx = new OfflineAudioContext(1, 22050 * 10, 22050);
      const noise = ctx.createBuffer(1, 44100, 22050);
      const n = noise.getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
      const bowl = makeBowl(ctx);
      bowl.out.connect(ctx.destination);
      CROWD_SOUNDS[name]({ ctx, out: bowl.in, noise }, 0.02, 1);
      const d = (await ctx.startRendering()).getChannelData(0);
      let peak = 0; let sum = 0; let cross = 0; let last = 0;
      for (let i = 0; i < d.length; i++) {
        const v = Math.abs(d[i]);
        if (v > peak) peak = v;
        if (v > 0.002) last = i;
        sum += d[i] * d[i];
        if (i && d[i] * d[i - 1] < 0) cross++;
      }
      heard[name] = { peak: +peak.toFixed(2), rms: +Math.sqrt(sum / Math.max(1, last)).toFixed(3), len: +(last / 22050).toFixed(1), pitch: Math.round((cross / 2) / (d.length / 22050)) };
    }
    const list = Object.entries(heard);
    ok('every sound makes one', list.every(([, h]) => h.peak > 0.02 && h.len > 0.8), JSON.stringify(heard));
    ok('none of them clips', list.every(([, h]) => h.peak < 1.3), list.map(([a, h]) => `${a} ${h.peak}`).join(', '));
    ok('all of them end', list.every(([, h]) => h.len < 9.9), list.map(([a, h]) => `${a} ${h.len}`).join(', '));
    ok('a boo is lower than a cheer', heard.boo.pitch < heard.cheer.pitch, `${heard.boo.pitch} < ${heard.cheer.pitch}`);
    out.heard = heard;
  } finally {
    setSky(was);
  }
  const fails = out.filter((x) => !x.pass);
  if (fails.length) console.error('DBG.atmosphereTest FAILED', fails);
  return { pass: !fails.length, passed: out.length - fails.length, total: out.length, fails, heard: out.heard };
}
const forecastMean = (l) => l.reduce((a, x) => a + x.temp, 0) / l.length;
