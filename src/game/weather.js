import { CLIMATE, FOG } from '../data/climate.js';
import { WEATHER } from '../tuning.js';
import { clamp, lerp } from '../core/mathx.js';
import { stream } from '../core/rng.js';

/**
 * WHAT IT IS LIKE OUT THERE, decided once, before the kickoff: from the home city, how late in the
 * season it is, and whether there is a roof. `sky` is the game's weather; everybody reads it.
 *
 *   kind    'clear' | 'clouds' | 'fog' | 'rain' | 'snow' | 'dome'
 *   amount  0..1, how much of it RIGHT NOW. It builds, peaks and lets up over the game.
 *   storm   there is thunder in it
 *   temp    degrees F
 *   wind    scales the wind on every kick. 1 is what a kick has always had; a roof makes it 0.
 *
 * Both sides play in it, so it never favors anybody. Every effect is one function below with one
 * hook, and in fair weather each of them is exactly nothing: DBG.feel() is measured in fair weather.
 */
export const FAIR = Object.freeze({ kind: 'clear', amount: 0, temp: 68, wind: 1 });

export let sky = FAIR;
/**
 * Start a game's weather. What comes back is live: `stepSky` moves it. `wet`, `lying` and `mud` are
 * what it has left behind so far, on the ground and on the people; `gust` and `flash` are this instant.
 */
export function setSky(w) {
  if (!w) { sky = FAIR; return sky; }
  const wet = w.kind === 'rain';
  sky = {
    ...w, base: w.amount, gust: 0, blow: w.wind, drift: 0, flash: 0, trend: 0, t: 0, gustT: 3, since: 0, thunder: [],
    wet: wet ? 0.35 + 0.4 * w.amount : 0, lying: w.kind === 'snow' ? 0.5 * w.amount + 0.12 : 0, mud: 0,
    // When the worst of it comes through.
    peak: 0.2 + 0.65 * (((w.temp * 7 + w.amount * 1000) % 97) / 97),
  };
  return sky;
}

/**
 * Move it along. `through` is how much of the game has gone, 0 to 1. Returns the thunder that is
 * heard this tick, as strengths: the light always gets here first.
 */
export function stepSky(dt, through) {
  const s = sky;
  if (s === FAIR || s.kind === 'dome') return [];
  s.t += dt;
  // Gusts: up fast, away slowly, and never quite when you expect one.
  s.gustT -= dt;
  if (s.gustT <= 0) { s.gustT = WEATHER.GUST_EVERY * (0.5 + Math.random()) / Math.max(0.6, s.wind); s.gustTo = (0.4 + 0.6 * Math.random()) * Math.min(1, s.wind / 1.3); }
  s.gustTo = Math.max(0, (s.gustTo || 0) - dt * 0.28);
  s.gust += (s.gustTo - s.gust) * Math.min(1, dt * 1.6);
  s.blow = s.wind * (0.7 + 2.1 * s.gust);
  s.drift += s.blow * dt;
  if (s.kind === 'clear') return [];

  // The front: it comes in, it does its worst, and it moves on.
  const d = (through - s.peak) / 0.3;
  const want = s.base * (0.42 + 0.58 * Math.exp(-d * d)) * (0.94 + 0.12 * s.gust);
  s.amount += (want - s.amount) * Math.min(1, dt * 0.08);
  s.trend = d < -0.55 ? 1 : d > 0.7 ? -1 : 0;
  if (s.kind === 'rain') { s.wet = clamp(s.wet + dt * WEATHER.SOAK * (s.amount * 1.3 - s.wet), 0, 1); s.mud = clamp(s.mud + dt * 0.0026 * s.wet, 0, 0.85); }
  if (s.kind === 'snow') { s.lying = clamp(s.lying + dt * 0.0011 * s.amount, 0, 1); s.mud = clamp(s.mud + dt * 0.0012, 0, 0.5); }

  // Lightning. One soft double flicker, then nothing for a good while.
  s.since += dt;
  s.flash = 0;
  if (s.storm) {
    if (s.since > WEATHER.FLASH_GAP && Math.random() < dt * WEATHER.FLASH_ODDS * s.amount) { s.since = 0; s.near = 0.35 + 0.65 * Math.random(); s.where = Math.random() * 6.28; s.thunder.push({ in: 0.3 + (1 - s.near) * 3.4, k: s.near }); }
    const f = s.since;
    if (s.near && f < 0.8) s.flash = s.near * (Math.min(1, f / 0.05) * Math.exp(-Math.max(0, f - 0.05) * 9) + 0.55 * Math.exp(-(((f - 0.24) / 0.07) ** 2)));
  }
  const heard = [];
  for (const b of s.thunder) if ((b.in -= dt) <= 0) heard.push(b.k);
  if (heard.length) s.thunder = s.thunder.filter((b) => b.in > 0);
  return heard;
}

/** How many game weeks a season runs, playoffs included: week 0 is September, the last is January. */
export const LAST_WEEK = 19;

/**
 * The weather at `abbr` in `week`. `rnd` is 0..1 random numbers. `forced` is a kind of weather the
 * player asked for in the settings, and it gets through any roof.
 */
export function forecast(abbr, week, rnd = Math.random, forced = null) {
  const at = CLIMATE[abbr] || CLIMATE.PHI;
  const k = clamp(week / LAST_WEEK, 0, 1);
  const roll = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
  if (at.roof && !forced) return { kind: 'dome', amount: 0, temp: 70, wind: 0 };
  let temp = Math.round(lerp(at.sept, at.jan, k) + (roll[0] + roll[1] - 1) * WEATHER.TEMP_SPREAD);
  const wet = lerp(at.wetSept, at.wetJan, k);
  let kind = roll[2] < wet ? (temp <= WEATHER.SNOW_BELOW ? 'snow' : 'rain') : roll[2] < wet + 0.3 ? 'clouds' : 'clear';
  if (!forced && (kind === 'clear' || kind === 'clouds') && roll[5] < (FOG[abbr] || 0.02)) kind = 'fog';
  if (forced) {
    kind = forced === 'storm' ? 'rain' : forced;
    if (forced === 'storm') temp = Math.max(temp, 58);
    if (kind === 'snow') temp = Math.min(temp, 30);
    if (kind === 'rain') temp = Math.max(temp, 38);
  }
  const amount = kind === 'clear' ? 0 : forced === 'storm' ? 1 : lerp(0.35, 1, roll[3]);
  const wind = (at.wind || 1) * lerp(0.5, 1.5, roll[4]) * (kind === 'rain' || kind === 'snow' ? 1.15 : kind === 'fog' ? 0.4 : 1);
  return { kind, amount, temp, wind, storm: kind === 'rain' && amount >= WEATHER.STORM_FROM && temp >= WEATHER.STORM_TEMP };
}

/** The same week in the same city is the same weather, however often you look at it. */
export const forecastFor = (abbr, week, year, forced = null) => forecast(abbr, week, stream(`sky-${year}-${week}-${abbr}`).next, forced);

/** "SNOW, 24°", "INDOORS". */
export function skyWords(w) {
  if (w.kind === 'dome') return 'INDOORS';
  const much = (w.base ?? w.amount) > 0.7;
  const what = { clear: w.temp >= 85 ? 'HOT AND SUNNY' : 'CLEAR', clouds: 'CLOUDY', fog: much ? 'THICK FOG' : 'FOG', rain: w.storm ? 'THUNDERSTORMS' : much ? 'HEAVY RAIN' : 'RAIN', snow: much ? (w.wind >= 1.3 ? 'BLIZZARD' : 'HEAVY SNOW') : 'SNOW' }[w.kind];
  return `${what}, ${w.temp}°${w.wind >= 1.6 ? ', WINDY' : ''}`;
}

const much = (kind) => (sky.kind === kind ? sky.amount : 0);

/** How fast a man who lets go of the stick stops. physics.js friction. */
export const footing = () => 1 - WEATHER.SLIDE_RAIN * much('rain') - WEATHER.SLIDE_SNOW * much('snow');
/** How sharply he can cut. physics.js turn rate. */
export const cutting = () => 1 - WEATHER.CUT_RAIN * much('rain') - WEATHER.CUT_SNOW * much('snow');
/** Taken off every catch. ball.js. */
export const slickBall = () => WEATHER.DROP_RAIN * much('rain') + WEATHER.DROP_SNOW * much('snow') + WEATHER.DROP_FOG * much('fog');
/** How much likelier a hit is to jar it loose. ball.js. */
export const looseBall = () => 1 + WEATHER.FUMBLE_RAIN * much('rain') + WEATHER.FUMBLE_SNOW * much('snow');
/** Scales the wind on a kick. kicking.js. */
export const windiness = () => sky.wind;
