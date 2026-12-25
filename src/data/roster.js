import { RATINGS, SQUAD } from '../tuning.js';
import { stream } from '../core/rng.js';
import { clamp } from '../core/mathx.js';
import { TEAMS } from './teams.js';
import { OFFENSE_SET, DEFENSE_SET } from '../game/formations.js';
import { RATING_KEYS, KEY_RATINGS, TRAITS, overallOf, teamOverallOf } from './ratings.js';
import { assignBody } from './bodies.js';

/**
 * ROSTER GENERATION.
 *
 * Fourteen players per team — the seven who line up on offense and the seven on defense, in the
 * same order as `OFFENSE_SET` / `DEFENSE_SET`, so slot `i` on the field is always roster player
 * `i`. That indexing is what lets `paint()` swap a whole identity onto a shared entity.
 *
 * Everything is generated from a SEEDED stream keyed on the team, so a roster is identical every
 * session with nothing stored. The Buffalo quarterback is the same man tomorrow.
 *
 * DESIGN.md: *"Every team gets 1–2 genuine stars, a few solid starters, and some liabilities. No
 * two teams are identical in strength."* A flat random roll produces neither — everybody lands
 * near the middle and every team feels the same. So stars and liabilities are placed
 * deliberately, and the team's play-style `bias` decides which positions get the good players.
 */

// Deliberately large pools: 40 teams x 14 is 560 starters, and a small pool makes the whole
// league sound like six families.
const FIRST = [
  'Marcus', 'Dante', 'Tyrell', 'Cole', 'Rashad', 'Bo', 'Jax', 'Cyrus', 'Deion', 'Elias',
  'Rocco', 'Malik', 'Vance', 'Otis', 'Kade', 'Silas', 'Ronan', 'Trey', 'Zane', 'Amos',
  'Bruno', 'Deshawn', 'Emmitt', 'Ford', 'Gunnar', 'Hollis', 'Isaiah', 'Jericho', 'Knox', 'Lonzo',
  'Moses', 'Nico', 'Orion', 'Pierce', 'Quincy', 'Reggie', 'Solomon', 'Tank', 'Ulysses', 'Wendell',
  'Abel', 'Boyd', 'Caleb', 'Dax', 'Ezra', 'Flynn', 'Griffin', 'Hank', 'Ike', 'Jonah',
  'Kwame', 'Levi', 'Micah', 'Nash', 'Omar', 'Paxton', 'Rafe', 'Sterling', 'Titus', 'Vaughn',
  'Wilder', 'Xavier', 'Yusuf', 'Zeke', 'Angus', 'Brix', 'Cormac', 'Duke', 'Enzo', 'Fitz',
];

const LAST = [
  'King', 'Cole', 'Vance', 'Boone', 'Rivers', 'Stone', 'Marsh', 'Locke', 'Bruno', 'Whitlock',
  'Hayes', 'Dupree', 'Salazar', 'Okafor', 'Bianchi', 'Novak', 'Castille', 'Ramsey', 'Ellery',
  'Fontaine', 'Grimes', 'Holloway', 'Ivers', 'Jessup', 'Kowalski', 'Lindqvist', 'Mancini',
  'Nakamura', 'Oyelaran', 'Prescott', 'Quintero', 'Rasmussen', 'Sandoval', 'Thibodeaux',
  'Ueda', 'Valdez', 'Whitfield', 'Xiong', 'Yarborough', 'Zaragoza', 'Abernathy', 'Bellweather',
  'Cardoza', 'Doyle', 'Ekwueme', 'Falk', 'Guerrero', 'Hollis', 'Ironside', 'Janssen',
  'Kimura', 'Lafleur', 'Mbeki', 'Nystrom', 'Ortega', 'Pemberton', 'Quaid', 'Roux',
  'Stavros', 'Tremblay', 'Ulrich', 'Vasquez', 'Waddell', 'Yates', 'Zielinski', 'Ashford',
  'Blackwood', 'Cassidy', 'Delacroix', 'Eastwood', 'Farrow', 'Goodnight', 'Hargrove',
];

/**
 * THE RIDICULOUS ONES.
 *
 * DESIGN.md asks for "a few deliberately ridiculous per league", in the register of the
 * televised-introductions gag: gloriously overbuilt syllables, invented prefixes, surnames that
 * sound like a small hotel. All original — the joke is the *form*, and the form is public
 * property; the specific names from any particular sketch are not, so none are reused here.
 *
 * Everything stays pronounceable on purpose. The announcers speak these through the system voice,
 * and an unpronounceable name comes out as silence or spelling rather than as a joke. Length and
 * syllable count carry the humour; punctuation does not survive text-to-speech.
 */
const SILLY_FIRST = [
  'Quandarious', 'Thunderius', 'Lamontavious', 'Bartholomule', 'Javarious', 'Hercumules',
  'Jermajesty', 'Doverius', 'Vontavious', 'Marmaduke', 'Squanchimus', 'Fernandimus',
  'Torpedius', 'Craverius', 'Dontavion', 'Wafflemius', 'Ghislain', 'Bronzarius',
  'Xzavionne', 'Rutherfordo', 'Chandelius', 'Trebuchet', 'Sirloin', 'Montavious',
  'Grandmaster', 'Ozymandias', 'Fitzwilliam', 'Delarious',
];

const SILLY_LAST = [
  'Quackenbush-Fothergill', 'McCrimmonwhistle', 'Hufflebottom', 'Snickerdoodleman',
  'Wafflethorpe', 'Grimblesnatch', 'Thundercrackle', 'Vandersnoot', 'Picklesworth',
  'Schnitzelbaum', 'Krunklehorn', 'McSpindleforth', 'Chunderwick', 'Flapjackson',
  'Snorkelbottom', 'Dinglebury', 'Frumplebottom', 'Bonanzaburger', 'Mumblesworth',
  'Crumplehorn', 'Fitzwibble', 'Pumpernickelson', 'Bafflegarten', 'Wobblethwaite',
  'Higgenbotham-Sneed', 'Von Trapezoid', 'Cornsilk-Bandersnatch', 'McTumbleweed',
  'Slaughterthorne', 'Pennywhistle', 'Bumbershoot', 'Marmaladeus',
];

/**
 * And the deadpan. One aggressively ordinary man standing in the middle of all that is the oldest
 * beat in the routine, and it only works BECAUSE the rest are absurd — so these are drawn from
 * the same roll rather than being their own thing.
 */
const PLAIN_GAG = [
  { first: 'Dave', last: 'Smith' },
  { first: 'Greg', last: 'Jones' },
  { first: 'Steve', last: 'Brown' },
  { first: 'Paul', last: 'Davis' },
];

const NICKNAMES = [
  'The Cannon', 'Freight Train', 'Sticky', 'The Vacuum', 'Hot Sauce', 'Big Country',
  'The Eraser', 'Sunday Money', 'Concrete', 'The Ghost', 'Mailman', 'Deep Fryer',
  'The Lawnmower', 'Bad News', 'Wheels', 'The Hammer', 'Cactus', 'The Undertaker',
  'Sandman', 'Doctor Pain', 'Two-Step', 'The Fridge', 'Lights Out', 'Boomtown',
];

export const COLLEGES = [
  'Braxton State', 'Fort Kelso', 'Maribel A&M', 'North Aldritch', 'Perry Tech',
  'Saint Verity', 'Old Dominion Valley', 'Cedar Bluff', 'Halloway College', 'Ironwood State',
  'Pinnacle A&M', 'Lake Chandler', 'Westmark', 'Duncan Polytechnic', 'Sable Ridge',
];

/**
 * A team abroad signs people from round the corner. About half of each squad: [first names, surnames].
 * They still go through the ordinary draft afterwards, so a career mixes them up over the years.
 */
const LOCAL = {
  Canada: ['Gord Wes Darcy Lorne Mathieu Etienne Luc Tristan Brody Callum Arjun Marcel', 'Gagnon Pelletier Fraser Charbonneau MacLeod Kowalchuk Leclair Dhaliwal Morrissette Sinclair Beaudoin Petryshyn Lapointe McAuley Tran Bouchard Fontenot Whitecloud'],
  England: ['Alfie Barnaby Nigel Reece Clive Rupert Tariq Jamal Desmond Archie Winston Percy', 'Thistlewood Bramley Pickering Hargreaves Clutterbuck Ainsworth Braithwaite Okoro Cartwright Dunstable Featherstone Gunnersby Hathaway Lockwood Mountford Ogden Rahman Wainwright'],
  Brazil: ['Thiago Caio Rafael Joaquim Otavio Davi Renan Vitor Mateus Murilo Ronaldo Danilo', 'Ferraz Cardoso Barbosa Teixeira Monteiro Nogueira Azevedo Batista Carvalho Rezende Moreira Peixoto Siqueira Tavares Guimaraes Bittencourt Fonseca Amaral'],
  Mexico: ['Memo Chuy Octavio Rodrigo Ignacio Emiliano Beto Ramiro Santiago Leonel Hector Joaquin', 'Zavala Montoya Barragan Cisneros Escamilla Figueroa Galindo Huerta Ibarra Jaramillo Ledesma Maldonado Olvera Palomares Quiroga Renteria Tejeda Villalobos'],
  Spain: ['Iker Gonzalo Borja Alvaro Nacho Curro Joan Unai Lorenzo Marcos Adrian Pau', 'Echeverria Iglesias Lozano Belmonte Carrasco Doncel Espinosa Garmendia Herranz Larraz Mendizabal Ochoa Pallares Requena Sepulveda Ugarte Valdivia Zubiri'],
  Germany: ['Dieter Klaus Jurgen Matthias Florian Anton Bastian Lukas Emre Holger Rolf Wolfgang', 'Bauer Eberstark Dietrich Hoffmeister Kessler Lindemann Obermeier Pfeiffer Reinhardt Steinbrecher Tischler Vogelsang Weissmann Yilmaz Zuckermann Hartwig Kranz Baumgartner'],
  Japan: ['Kenji Daichi Haruto Ryo Takeshi Sho Masaru Hiro Jiro Kaito Goro Tetsuo', 'Fujimoto Hayashi Ishikawa Kobayashi Matsuda Nishimura Okada Sakamoto Takahashi Uchida Watanabe Yoshida Kuroda Morimoto Shimizu Arakawa Hasegawa Ogawa'],
};
for (const k of Object.keys(LOCAL)) LOCAL[k] = LOCAL[k].map((x) => x.split(' '));

function localNames(team, players) {
  const pools = LOCAL[team.from];
  if (!pools) return;
  // Its own stream, like the third string, so nobody else's roster moved when this was added.
  const rnd = stream(`local-${team.abbr}`);
  for (const p of players) {
    if (p.name.silly || rnd.next() > 0.55) continue;
    p.name.first = pick(rnd, pools[0]);
    p.name.last = pick(rnd, pools[1]);
  }
}

/** More surnames, for draft classes: a hundred and twenty men a year who may not repeat each other. */
const ROOKIE_LAST = `Abara Adeyemi Alcott Amaro Ansah Arceneaux Ashworth Ayodele Babineaux Bakshi Balogun Barrow
Beaumont Benavides Bergstrom Blackshear Bledsoe Boudreau Brackett Bramwell Brisket Broussard Burchett Caldera
Calloway Camarena Carmody Castellano Cavanaugh Chukwu Claxton Coleridge Corrigan Crowder Culpepper Dabrowski
Dandridge Darrow Debose Delgadillo Desrosiers Dimaggio Drummond Duquesne Eberhart Edgecombe Elkins Escobedo
Etienne Fairweather Falana Fenwick Ferreira Finnegan Foxworth Frazier Fuimaono Gallardo Garrity Gastineau
Gilchrist Glasgow Goodwin Granger Greenlee Guidry Hackett Halvorsen Hampton Harkness Hatcher Hightower
Hinojosa Holcomb Huckaby Ibarra Igwe Isley Jankowski Jefferies Jorgensen Kahale Kanu Keating Kilgore Kincaid
Koroma Krause Lachance Langford Lavigne Leavitt Lockhart Lombardi Maddox Magana Makoa Malone Marchetti
Mayweather McAllister McBride McCord McDuffie McTavish Merriweather Mireles Montague Mosley Mukasa Nakoa
Navarro Nwosu Obafemi Odom Oglesby Okonkwo Olander Orozco Osei Overstreet Pacheco Palakiko Partridge Paulsen
Penhall Petrovic Pickett Pontoon Quarles Rademacher Ravenell Redmond Renfroe Ridley Rockwell Rosado Rutledge
Salcedo Santangelo Sauvage Schroeder Seabrook Sefo Shackleford Sorrell Spivey Stallworth Sterling Stokes
Strickland Swann Talavera Tanaka Tarkanian Thackeray Tillery Toussaint Trufant Tuiasosopo Uchenna Underhill
Vandermeer Varga Villanueva Waldrop Walkowiak Weatherby Wexler Whitaker Winfrey Woodard Yamada Yeboah
Youngblood Zamora Zimmerman`.split(/\s+/);

/** Give a prospect a surname nobody in `taken` has. The ridiculous ones keep theirs if they can. */
export function rookieName(rnd, p, taken) {
  if (!p.name.silly) p.name.last = pick(rnd, ROOKIE_LAST);
  const pool = p.name.silly === true ? SILLY_LAST : ROOKIE_LAST;
  let i = Math.max(0, pool.indexOf(p.name.last));
  for (let n = 0; n < pool.length && taken.has(p.name.last); n++) p.name.last = pool[i = (i + 1) % pool.length];
  taken.add(p.name.last);
}

/** Jersey numbers by role, roughly the way real numbering blocks work. */
const NUMBERS = {
  QB: [1, 19], RB: [20, 39], WR: [80, 89],
  C: [50, 59], G: [60, 79],
  DL: [90, 99], LB: [40, 59], CB: [20, 39], S: [20, 39],
};

/** Which positions a team's play-style bias invests in. */
const BIAS_FOCUS = {
  RUN: ['RB', 'C', 'G'],
  AIR: ['QB', 'WR'],
  BLITZ: ['DL', 'LB', 'S'],
  BAL: ['QB', 'RB', 'CB'],
};

function pick(rnd, arr) {
  return arr[Math.floor(rnd.next() * arr.length)];
}

/** A rating roll around a centre, clamped to the legal band. */
function roll(rnd, centre, spread = 12) {
  const v = centre + (rnd.next() + rnd.next() - 1) * spread;
  return Math.round(clamp(v, RATINGS.MIN, RATINGS.MAX));
}

export function makePlayer(rnd, role, slot, opts = {}) {
  const ratings = {};
  // Everybody is average-ish by default; position keys and star/liability status move them.
  for (const k of RATING_KEYS) ratings[k] = roll(rnd, opts.centre ?? 66, 11);

  // A position's key ratings are what that player is actually FOR, so they get the real spread.
  for (const k of KEY_RATINGS[role] || []) {
    ratings[k] = roll(rnd, (opts.centre ?? 66) + (opts.keyBonus ?? 6), 10);
  }

  if (opts.star) {
    for (const k of KEY_RATINGS[role] || []) {
      ratings[k] = Math.max(ratings[k], roll(rnd, RATINGS.STAR_FLOOR + 5, 5));
    }
  }
  if (opts.liability) {
    for (const k of KEY_RATINGS[role] || []) {
      ratings[k] = Math.min(ratings[k], roll(rnd, RATINGS.LIABILITY_CEIL - 6, 7));
    }
  }

  // Linemen are heavy and slow regardless of anything else — a 99-speed guard would be nonsense.
  if (role === 'C' || role === 'G' || role === 'DL') {
    ratings.speed = Math.min(ratings.speed, roll(rnd, 55, 7));
    ratings.strength = Math.max(ratings.strength, roll(rnd, 78, 8));
  }

  const [nlo, nhi] = NUMBERS[role] || [1, 99];

  // Roughly one player in twelve is a ridiculous one, and one in a hundred is the deadpan.
  // The rate is the whole joke: at 50% it stops being funny and becomes the setting, and the
  // absurd names only land against a roster of ordinary ones.
  const dice = rnd.next();
  let first;
  let last;
  let silly = false;
  if (dice < RATINGS.PLAIN_GAG_ODDS) {
    const g = pick(rnd, PLAIN_GAG);
    first = g.first;
    last = g.last;
    silly = 'plain';
  } else if (dice < RATINGS.SILLY_NAME_ODDS) {
    first = pick(rnd, SILLY_FIRST);
    last = pick(rnd, SILLY_LAST);
    silly = true;
  } else {
    first = pick(rnd, FIRST);
    last = pick(rnd, LAST);
  }

  const player = {
    role,
    slot,
    num: Math.floor(nlo + rnd.next() * (nhi - nlo)),
    name: {
      first,
      last,
      // A ridiculous name is its own nickname; piling one on top buries the joke.
      nickname: !silly && rnd.next() < 0.16 ? pick(rnd, NICKNAMES) : null,
      silly,
    },
    age: 21 + Math.floor(rnd.next() * 17),
    college: pick(rnd, COLLEGES),
    ratings,
    traits: rollTraits(rnd, role, opts.star),
    star: !!opts.star,
  };
  player.name.num = player.num;
  player.name.role = role;
  player.overall = overallOf(player);
  // AFTER overall and ratings: a skill player's height is decided by his speed and by how good he
  // is, so deciding it earlier would just be a random height. See data/bodies.js.
  assignBody(rnd, player);
  return player;
}

function rollTraits(rnd, role, isStar) {
  if (rnd.next() > (isStar ? 0.85 : RATINGS.TRAIT_ODDS)) return [];
  const eligible = Object.entries(TRAITS)
    .filter(([, t]) => t.roles.includes(role))
    .map(([name]) => name);
  if (!eligible.length) return [];
  const first = pick(rnd, eligible);
  // A second trait is rare, and stars get the better shot at one.
  if (rnd.next() < (isStar ? 0.3 : 0.1)) {
    const second = pick(rnd, eligible.filter((n) => n !== first));
    if (second) return [first, second];
  }
  return [first];
}

/**
 * Build one team's roster. Deterministic for a given team index.
 */
export function generateRoster(teamIndex) {
  const team = TEAMS[teamIndex];
  const rnd = stream(`roster-${team.abbr}-${teamIndex}`);

  const focus = BIAS_FOCUS[team.bias] || BIAS_FOCUS.BAL;
  // How good this team is overall — some teams are simply better, which is the point.
  const teamCentre = 60 + Math.round(rnd.next() * 14);

  const offRoles = OFFENSE_SET.map((s) => s.role);
  const defRoles = DEFENSE_SET.map((s) => s.role);
  const all = [...offRoles.map((r, i) => ({ r, i, unit: 'offense' })),
    ...defRoles.map((r, i) => ({ r, i, unit: 'defense' }))];

  // Stars go to the positions this team's style is built around.
  const starCount = RATINGS.STARS_PER_TEAM[0]
    + Math.floor(rnd.next() * (RATINGS.STARS_PER_TEAM[1] - RATINGS.STARS_PER_TEAM[0] + 1));
  const starCandidates = all.filter((s) => focus.includes(s.r));
  const stars = new Set();
  for (let i = 0; i < starCount && starCandidates.length; i++) {
    const c = starCandidates.splice(Math.floor(rnd.next() * starCandidates.length), 1)[0];
    stars.add(`${c.unit}${c.i}`);
  }

  // And a couple of genuine weak links, never on a position the team is built around.
  const liabilityCandidates = all.filter((s) => !focus.includes(s.r) && !stars.has(`${s.unit}${s.i}`));
  const liabilities = new Set();
  for (let i = 0; i < 2 && liabilityCandidates.length; i++) {
    const c = liabilityCandidates.splice(Math.floor(rnd.next() * liabilityCandidates.length), 1)[0];
    liabilities.add(`${c.unit}${c.i}`);
  }

  /**
   * Build a DEPTH CHART per slot rather than a single starter.
   *
   * Every slot is two deep, so there is always somebody to send on when a starter is winded or
   * hurt. Backups are generated at a lower centre — a backup who is as good as the starter makes
   * substitution free, and the whole point is that resting a man costs you something.
   */
  const build = (roles, unit) => roles.map((role, i) => {
    const id = `${unit}${i}`;
    const starter = makePlayer(rnd, role, i, {
      centre: teamCentre + (focus.includes(role) ? 5 : 0),
      keyBonus: focus.includes(role) ? 8 : 5,
      star: stars.has(id),
      liability: liabilities.has(id),
    });
    const backup = makePlayer(rnd, role, i, {
      centre: teamCentre - RATINGS.BACKUP_DROP,
      keyBonus: 3,
    });
    // 'unit' is what lets a roster be REBUILT after a trade or a draft pick — see rebuildRoster().
    // Without it a player knows his slot but not which side of the ball it is on.
    starter.unit = unit;
    backup.unit = unit;
    backup.backup = true;
    stepDown(backup, starter, RATINGS.BACKUP_GAP);
    return [starter, backup];
  });

  const offenseDepth = build(offRoles, 'offense');
  const defenseDepth = build(defRoles, 'defense');
  const firstTwo = [...offenseDepth.flat(), ...defenseDepth.flat()];

  // THE THIRD STRING, off its own stream so that adding it did not re-roll every name in the league.
  const deep = stream(`third-${team.abbr}-${teamIndex}`);
  const third = (depth, roles, unit) => roles.map((role, i) => {
    const p = makePlayer(deep, role, i, { centre: teamCentre - RATINGS.THIRD_DROP, keyBonus: 2 });
    p.unit = unit;
    p.backup = true;
    stepDown(p, depth[i][1], RATINGS.THIRD_GAP);
    depth[i].push(p);
    return p;
  });
  const thirds = [...third(offenseDepth, offRoles, 'offense'), ...third(defenseDepth, defRoles, 'defense')];
  // `offense` / `defense` stay the STARTERS, so everything that just wants "who lines up here"
  // keeps working. Live substitution reads the depth charts through game/squad.js.
  const offense = offenseDepth.map((d) => d[0]);
  const defense = defenseDepth.map((d) => d[0]);
  const players = [...offenseDepth.flat(), ...defenseDepth.flat()];

  localNames(team, players);
  // First two strings first, so it is always the third-stringer who has to change his name.
  dedupe([...firstTwo, ...thirds], rnd);
  fixNumbers([...firstTwo, ...thirds], rnd);

  return {
    teamIndex,
    abbr: team.abbr,
    city: team.city,
    name: team.name,
    bias: team.bias,
    offense,
    defense,
    offenseDepth,
    defenseDepth,
    players,
    // Overall is the STARTERS' strength — a deep bench is a different virtue and should not
    // make a team look better on the select screen than it plays on first down.
    overall: teamOverallOf([...offense, ...defense]),
  };
}

/**
 * No two players on a roster may share a SURNAME.
 *
 * Not cosmetic. The announcers shorten to the surname once a player has been introduced, so a
 * duplicate makes two men the same word and silently corrupts who a line is about — a bug this
 * project has already been bitten by once.
 */
function dedupe(players, rnd) {
  const taken = new Set();
  for (const p of players) {
    if (!taken.has(p.name.last)) {
      taken.add(p.name.last);
      continue;
    }
    // Replace from the SAME pool the name came from, or a collision quietly turns a ridiculous
    // player into an ordinary one and the joke evaporates on a coin flip.
    const pool = p.name.silly === true ? SILLY_LAST : LAST;
    const start = pool.indexOf(p.name.last);
    for (let i = 1; i <= pool.length; i++) {
      const cand = pool[(start + i) % pool.length];
      if (taken.has(cand)) continue;
      p.name.last = cand;
      taken.add(cand);
      break;
    }
  }
}

/** And no two may share a jersey number, for the same reason. */
function fixNumbers(players, rnd) {
  const taken = new Set();
  for (const p of players) {
    let n = p.num;
    let guard = 0;
    while (taken.has(n) && guard++ < 120) n = 1 + ((n + 1) % 99);
    p.num = n;
    p.name.num = n;
    taken.add(n);
  }
}

/**
 * Every roster in the league, built once and cached.
 *
 * A SEASON OVERRIDES THIS. Career play has to draft, trade, age and retire players, which is
 * exactly what "rosters are static and cached" forbids — and that invariant is worth keeping,
 * because a stray write here leaves a team exhausted or gutted three exhibitions later.
 *
 * So the season does not mutate the cache. It installs a PROVIDER: its own league of 40 rosters,
 * owned and persisted by `season/`, handed to the game through the same `rosterFor()` every
 * consumer already calls. Exhibition play clears the provider and gets the pristine generated
 * league back, unchanged and still cached. One seam, no branches anywhere else.
 */
const cache = new Map();
let provider = null;

/**
 * Install a season's league. Pass null to go back to the generated one.
 *
 * RETURNS THE PREVIOUS PROVIDER, so a caller that needs to borrow the seam can put it back.
 * DBG.seasonTest() asserts on this seam, and without a way to restore it silently unhooked the
 * career the player was in the middle of.
 */
export function setRosterProvider(fn) {
  const was = provider;
  provider = fn;
  return was;
}

/** Put a team's roster in by hand. Only for teams outside the league: see data/ghosts.js. */
export const seatRoster = (teamIndex, roster) => cache.set(teamIndex, roster);

export function rosterFor(teamIndex) {
  if (provider) {
    const r = provider(teamIndex);
    if (r) return r;
  }
  if (!cache.has(teamIndex)) cache.set(teamIndex, generateRoster(teamIndex));
  return cache.get(teamIndex);
}

/** League-wide table, for the team-select screen and for balance checks. */
export function leagueOveralls() {
  return TEAMS.map((t, i) => ({ abbr: t.abbr, name: t.name, bias: t.bias, overall: rosterFor(i).overall }));
}


/**
 * Rebuild a roster's derived views after its player list changes.
 *
 * A trade, a draft pick or a retirement rewrites `players`; everything else on a roster — the
 * depth charts, the starters, the team overall — is a VIEW of that list and has to be recomputed
 * or the game keeps fielding the man who left. Slot order is preserved from `OFFENSE_SET` /
 * `DEFENSE_SET`, because formation slot `i` looks up roster player `i` and always must.
 *
 * Within a POSITION the better players start. That is the whole of depth-chart management, and it is
 * deliberately automatic: picking your own starters is a menu, not a game.
 */
export function rebuildRoster(roster) {
  const reserves = [];
  const fill = (set, unit) => {
    const depth = set.map(() => []);
    for (const role of new Set(set.map((x) => x.role))) {
      const slots = set.map((x, i) => (x.role === role ? i : -1)).filter((i) => i >= 0);
      const men = roster.players
        .filter((p) => p.role === role)
        // The hurt go to the back. That is the entire mechanism by which a career's injuries reach
        // the lineup, the team rating and every simulated score — see season/injuries.js.
        .sort((x, y) => (x.hurt ? 1 : 0) - (y.hurt ? 1 : 0) || y.overall - x.overall);
      // A slot must never be empty. Both men at a position can retire in the same offseason, so the
      // replacement is built from the SLOT — role, unit, index — never cloned from an incumbent who
      // might not exist. A save from before there was a third string comes through here too.
      const want = slots.length * SQUAD.DEPTH;
      while (men.length < want) men.push(emergencyPlayer(roster, role, unit, slots[men.length % slots.length], Math.floor(men.length / slots.length)));
      // Dealt out across the slots, so the two best receivers are the two starters whichever side
      // each of them was signed to play.
      men.forEach((p, n) => {
        const string = Math.floor(n / slots.length);
        p.unit = unit;
        p.slot = slots[n % slots.length];
        p.string = string + 1;
        p.backup = string > 0;
        if (string < SQUAD.DEPTH) depth[p.slot].push(p);
        // Everybody past the third string is a RESERVE. He is on the team and off the field. The men
        // who were only ever there to fill a hole go home instead.
        else if (!String(p.id).startsWith('emg-')) reserves.push(p);
      });
    }
    return depth;
  };

  roster.offenseDepth = fill(OFFENSE_SET, 'offense');
  roster.defenseDepth = fill(DEFENSE_SET, 'defense');
  roster.offense = roster.offenseDepth.map((d) => d[0]);
  roster.defense = roster.defenseDepth.map((d) => d[0]);
  // Keep `players` canonical, so saves and screens read the same way every time.
  roster.players = [...roster.offenseDepth.flat(), ...roster.defenseDepth.flat(), ...reserves];
  roster.overall = teamOverallOf([...roster.offense, ...roster.defense]);
  // When two men share a surname or a number, the better one keeps it.
  const byRank = roster.players.slice().sort((x, y) => y.overall - x.overall);
  dedupe(byRank);
  fixNumbers(byRank);
  return roster;
}

/**
 * A body for a slot that would otherwise be empty. Deliberately poor: this is the practice-squad
 * signing a team makes when everyone at a position retires at once, not a free replacement.
 */
let emergencyCount = 0;

/**
 * Make sure the man behind is worse than the man in front. The dice alone left one backup in ten
 * within five points of the starter and a few of them better, and then losing the starter costs
 * nothing. Every rating comes down together, so he keeps his shape.
 */
function stepDown(p, above, gap) {
  for (let i = 0; i < 8 && p.overall > above.overall - gap; i++) {
    const by = Math.max(1, p.overall - (above.overall - gap));
    for (const k of RATING_KEYS) p.ratings[k] = Math.max(RATINGS.MIN ?? 25, p.ratings[k] - by);
    p.overall = overallOf(p);
  }
}

function emergencyPlayer(roster, role, unit, slot, depth) {
  const rnd = stream(`emergency-${roster.abbr}-${unit}${slot}-${depth}-${emergencyCount++}`);
  const p = makePlayer(rnd, role, slot, { centre: depth > 1 ? 47 : 50, keyBonus: 3 });
  p.unit = unit;
  p.slot = slot;
  p.backup = depth > 0;
  p.age = 22 + Math.floor(rnd.next() * 4);
  p.years = 1;
  p.salary = 1;
  p.id = `emg-${roster.abbr}-${unit}${slot}-${emergencyCount}`;
  return p;
}
