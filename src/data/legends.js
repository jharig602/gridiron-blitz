import { TEAMS } from './teams.js';

/**
 * THE HISTORY OF THE LEAGUE, all of it made up: the clubs that folded, who won it every year since 1922,
 * and the men whose names are still in the record book when a career begins.
 *
 * NOBODY HERE IS OR WAS REAL, and no name may be a real player's. The totals were set against what a
 * career of simulated seasons produces (`DBG.careerSim`), so the marks can be reached but not every year. If
 * the numbers in BOOK move, these have to move with them. season/book.js puts them in the same lists as
 * everybody who has played since.
 */

export const FIRST_YEAR = 1922;
/** The final was only called this from here. Before that it was the league championship. */
export const FIRST_BOWL = 1961;

/** The ones that did not make it. */
export const OLD_CLUBS = [
  { abbr: 'AKR', est: 1922, gone: 1941, city: 'Akron', name: 'Blimps', color: '#8d99a6', accent: '#1f2a36',
    say: 'Champions of the very first season. Flew to away games until the one in 1941 when they did not land until Tuesday.' },
  { abbr: 'SCR', est: 1922, gone: 1953, city: 'Scranton', name: 'Lamplighters', color: '#d9a521', accent: '#2a2118',
    say: 'Three titles and the hardest men in football. The mine closed, the ground closed, and that was that.' },
  { abbr: 'BKN', est: 1924, gone: 1963, city: 'Brooklyn', name: 'Bridgemen', color: '#7a3b2e', accent: '#e9dcc3',
    say: 'Won it three times in seven years. Their field is a parking garage now. People still leave flowers on level two.' },
  { abbr: 'BTE', est: 1926, gone: 1935, city: 'Butte', name: 'Dynamiters', color: '#b0452a', accent: '#f1e4c4',
    say: 'Never won a thing. Insisted on real dynamite after touchdowns, and scored nine in their last game.' },
  { abbr: 'STL', est: 1934, gone: 1988, city: 'St. Louis', name: 'Steamboats', color: '#2f5d8a', accent: '#f4ead2',
    say: 'Four titles. The owner lost the club in a card game in 1988 and the man who won it did not like football.' },
];

/** Champion, runner-up and score, a year at a time from 1922. No club from abroad has ever played in one. */
const FINALS = `
  AKR GB 13-10, CHI NYE 21-6, CHI DET 13-0, CLE SCR 13-6, GB CLE 14-7,
  GB DET 10-6, GB BTE 10-7, SCR BKN 7-3, NYE WAS 10-7, CHI BTE 10-3,
  BUF SCR 14-6, SCR PIT 20-6, PIT CHI 13-10, BAL PHI 21-3, CHI BKN 20-10,
  DET CLE 14-7, GB CIN 10-3, CHI BUF 17-6, SCR PHI 10-7, PHI KC 7-6,
  PHI BUF 14-3, WAS BAL 14-6, CLE SCR 10-7, NYE CIN 21-20, CLE DET 31-7,
  GB STL 28-21, BKN GB 27-13, PIT NYS 34-24, SF CIN 28-24, CLE LAR 23-20,
  LAR PIT 31-13, BKN SF 35-24, BKN NYS 21-14, GB PIT 21-7, BAL DET 27-14,
  NYS DAL 42-24, KC DET 31-24, CHI NYS 28-14, DET PIT 21-13, DAL HOU 35-13,
  DAL CLE 24-17, STL MIA 42-13, MIN NYS 31-10, PIT PHI 27-24, STL MIA 34-17,
  HOU GB 27-21, KC ATL 42-21, STL LAV 38-10, NO BUF 28-24, DEN TB 31-24,
  DEN WAS 38-13, BUF LAR 42-7, SF BUF 35-20, LAR HOU 31-28, MIA CHI 35-17,
  PIT STL 28-24, MIA SF 31-28, MIA NO 24-20, WAS BAL 24-13, CHI CIN 42-21,
  LAV WAS 28-24, STL KC 27-24, SEA DEN 28-24, NYE MIA 42-20, CIN WAS 42-21,
  GB HOU 35-17, NYE NYS 27-20, MIN KC 35-13, BAL CHI 42-10, TB PIT 35-13,
  KC NYE 27-10, ATL HOU 38-28, NE DAL 38-17, NE WAS 35-17, NE PHI 23-20,
  PHI IND 42-20, IND GB 42-24, NO JAX 34-7, NYS CAR 24-17, SF HOU 42-20,
  TEN SF 42-28, HOU NO 27-20, DEN SEA 24-7, BUF CAR 23-20, CHI IND 27-13,
  SEA MIA 31-21, ATL DEN 31-14, DAL IND 28-27, CIN SEA 21-13, ARI NE 35-20,
  LAR CLE 24-14, WAS PIT 21-17, SEA BUF 21-14, BUF DET 27-10, CAR NE 31-7,
  KC GB 38-14, NO LAV 35-10, NYE KC 42-28, MIN NE 20-7, LV DET 27-13,
  IND LAR 27-24, PHI MIA 28-7, DAL NYS 21-14, BAL CAR 42-7`;
export const CHAMPIONS = FINALS.trim().split(/,\s*/).map((x, i) => {
  const [champion, runnerUp, score] = x.split(' ');
  return { year: FIRST_YEAR + i, champion, runnerUp, score };
});

/** A club from now or from then, by its three letters. */
export const clubOf = (abbr) => TEAMS.find((t) => t.abbr === abbr) || OLD_CLUBS.find((t) => t.abbr === abbr);
/** [first year, last year or null]. */
export const clubYears = (abbr) => { const c = clubOf(abbr); return [c.est, c.gone ?? null]; };
/** The years a club won it, before the career began. */
export const oldTitles = (abbr) => CHAMPIONS.filter((c) => c.champion === abbr).map((c) => c.year);

const man = (n, r, from, to, at, all, best, game, say) => ({
  n, r, from, to, at: at.split(' '), all, say,
  best: best.map(([y, club, s]) => ({ y, at: club, ...s })),
  game: game && { y: game[0], at: game[1], ...game[2] },
});

export const LEGENDS = [
  // --- quarterbacks ---------------------------------------------------------------------------------
  man('Whip Castellane', 'QB', 1969, 1986, 'STL SEA', { g: 262, py: 54880, pt: 512, int: 301, ry: 1904, rt: 31 },
    [[1975, 'STL', { py: 4112, pt: 46, int: 17 }], [1984, 'SEA', { py: 3990, pt: 43, int: 15 }]], [1975, 'STL', { pt: 8, py: 471 }],
    'Threw left-handed when his right got tired. Won titles seventeen years apart... all right, fifteen.'),
  man('Lonnie Tuttleby', 'QB', 1988, 2004, 'NE', { g: 250, py: 51240, pt: 478, int: 240, ry: 611, rt: 8 },
    [[1995, 'NE', { py: 4236, pt: 49, int: 11 }], [1996, 'NE', { py: 4071, pt: 44, int: 12 }]], [1996, 'NE', { pt: 7, py: 452 }],
    'Three straight championships. Drove the same rusty pickup to every one of them.'),
  man('Archer Quillfeather', 'QB', 1999, 2015, 'SEA', { g: 247, py: 49110, pt: 446, int: 233, ry: 2870, rt: 40 },
    [[2007, 'SEA', { py: 4418, pt: 42, int: 16 }], [2014, 'SEA', { py: 4015, pt: 41, int: 14 }]], [2007, 'SEA', { py: 512, pt: 6 }],
    'Five hundred and twelve yards in one night, in the rain, with the flu, and he complained about the catering.'),
  man('Bo Rademakker', 'QB', 1972, 1987, 'MIA', { g: 231, py: 44610, pt: 419, int: 262, ry: 940, rt: 14 },
    [[1978, 'MIA', { py: 3880, pt: 42, int: 19 }], [1979, 'MIA', { py: 3902, pt: 40, int: 20 }]], [1979, 'MIA', { py: 463 }],
    'Wore sunglasses under his helmet. Nobody could ever tell where he was looking, his receivers included.'),
  man('Marcellus Boone-Whitley', 'QB', 2008, 2023, 'KC', { g: 236, py: 44020, pt: 396, int: 215, ry: 4120, rt: 58 },
    [[2017, 'KC', { py: 4204, pt: 43, int: 13 }]], [2017, 'KC', { pt: 6, py: 448 }],
    'Got away from everybody for sixteen years, including the reporters. Nobody has seen him since.'),
  man('Cal Winterbourne', 'QB', 1958, 1973, 'DAL CHI', { g: 206, py: 38900, pt: 371, int: 288, ry: 1210, rt: 22 },
    [[1962, 'DAL', { py: 3610, pt: 41, int: 22 }]], [1961, 'DAL', { pt: 7 }],
    'Called every play himself. Once ran the same one eleven times in a row, and it worked nine of them.'),
  man('Teddy Marrowbone', 'QB', 1960, 1975, 'NO', { g: 211, py: 36400, pt: 352, int: 310, ry: 702, rt: 11 },
    [[1970, 'NO', { py: 3555, pt: 39, int: 24 }]], [1970, 'NO', { pt: 6 }],
    'The first man to throw three hundred interceptions, and the last who would have been proud of it.'),
  man('Dimitri Popovich-Banks', 'QB', 1976, 1990, 'LAV', { g: 208, py: 37700, pt: 330, int: 229, ry: 380, rt: 5 },
    [[1982, 'LAV', { py: 4088, pt: 38, int: 18 }]], [1983, 'LAV', { py: 466 }],
    'Never once handed the ball off without sighing.'),
  man('Hollis Draycott', 'QB', 2010, 2024, 'PHI', { g: 214, py: 39260, pt: 315, int: 201, ry: 2204, rt: 33 },
    [[2023, 'PHI', { py: 3944, pt: 40, int: 10 }]], null,
    'Won it all at thirty-six, on one leg, and proposed to his wife on the field. They had been married nine years.'),
  man('Spud Kilbride', 'QB', 1941, 1956, 'CLE', { g: 171, py: 28450, pt: 301, int: 276, ry: 2650, rt: 47 },
    [[1951, 'CLE', { py: 2870, pt: 36, int: 21 }]], [1946, 'CLE', { pt: 7 }],
    'Sold insurance in the off-season. Sold it during the season too, mostly to defensive linemen.'),
  man('Gus Applewhistle', 'QB', 1922, 1935, 'AKR CHI', { g: 139, py: 11200, pt: 118, int: 240, ry: 5010, rt: 71 },
    [[1931, 'CHI', { py: 1420, pt: 17, int: 20 }]], null,
    'Threw the first forward pass in league history. It was intercepted, and so was the second.'),

  // --- running backs --------------------------------------------------------------------------------
  man('Locomotive Pettibone', 'RB', 1961, 1975, 'STL', { g: 209, ry: 23114, rt: 238, rec: 402, cy: 5230, ct: 41 },
    [[1966, 'STL', { ry: 2104, rt: 24, ct: 3 }], [1969, 'STL', { ry: 1988, rt: 25, ct: 4 }]], [1966, 'STL', { ry: 341, rt: 5, td: 5 }],
    'Twenty-three thousand yards and he never learned to turn left.'),
  man('Ox Brannigan', 'RB', 1926, 1941, 'SCR', { g: 181, ry: 18240, rt: 271, rec: 60, cy: 702, ct: 7 },
    [[1933, 'SCR', { ry: 1702, rt: 27 }], [1929, 'SCR', { ry: 1640, rt: 26 }]], [1933, 'SCR', { rt: 6, ry: 288 }],
    'Never fair-caught, never sat out, never took off the hat. There was a hat under the helmet.'),
  man('Deacon Fontenelle', 'RB', 1965, 1979, 'NO', { g: 203, ry: 17020, rt: 176, rec: 871, cy: 11940, ct: 226 },
    [[1970, 'NO', { ry: 1405, rt: 17, rec: 84, cy: 1310, ct: 24 }], [1972, 'NO', { ry: 1390, rt: 16, rec: 80, cy: 1244, ct: 22 }]], [1970, 'NO', { rec: 13, td: 7, ct: 4 }],
    'The touchdown king, four hundred and two of them. Played the trombone at every practice.'),
  man('Moses Tillingsworth', 'RB', 1964, 1977, 'DEN', { g: 188, ry: 21020, rt: 196, rec: 310, cy: 3880, ct: 32 },
    [[1971, 'DEN', { ry: 2015, rt: 22, ct: 2 }]], [1972, 'DEN', { ry: 312 }],
    'Trained by chasing goats up a mountain. Claims he was never once outrun by one of them.'),
  man('Elroy Stampley', 'RB', 1970, 1983, 'BUF', { g: 190, ry: 19410, rt: 214, rec: 455, cy: 5560, ct: 57 },
    [[1973, 'BUF', { ry: 1966, rt: 26, ct: 5 }]], [1973, 'BUF', { rt: 5, ry: 304 }],
    'Ran for three hundred in a blizzard. The film is entirely white, but everybody swears by it.'),
  man('Rocket Sandoval-Reyes', 'RB', 1974, 1986, 'MIA', { g: 178, ry: 14110, rt: 131, rec: 942, cy: 12810, ct: 159 },
    [[1979, 'MIA', { ry: 1180, rt: 12, rec: 91, cy: 1377, ct: 21 }]], [1979, 'MIA', { rec: 15 }],
    'Caught fifteen passes in one game and lost his shoes on four of them.'),
  man('Buckets Hannigan', 'RB', 1994, 2007, 'TEN', { g: 194, ry: 18170, rt: 168, rec: 806, cy: 9870, ct: 70 },
    [[2002, 'TEN', { ry: 1872, rt: 20, rec: 66, cy: 840, ct: 5 }]], [2002, 'TEN', { rec: 12 }],
    'Was given the nickname by his mother. Nobody has got the reason out of either of them.'),
  man('Tug McAllenby', 'RB', 1947, 1960, 'CHI', { g: 158, ry: 16110, rt: 187, rec: 201, cy: 2450, ct: 24 },
    [[1959, 'CHI', { ry: 1610, rt: 21, ct: 2 }]], [1955, 'CHI', { rt: 5 }],
    'Retired, came back, retired, came back, and scored the winning touchdown of the 1959 final in borrowed trousers.'),
  man('Jericho Bogsworth', 'RB', 2005, 2018, 'WAS CAR', { g: 197, ry: 15480, rt: 160, rec: 740, cy: 9120, ct: 78 },
    [[2013, 'WAS', { ry: 1655, rt: 21, rec: 70, cy: 911, ct: 8 }]], null,
    'Won a ring in two different cities and lost both of the rings in the same lake.'),
  man('Thunderfoot Gentry', 'RB', 1923, 1934, 'GB BTE', { g: 119, ry: 11870, rt: 154, rec: 22, cy: 240, ct: 2 },
    [[1927, 'GB', { ry: 1388, rt: 22 }]], [1934, 'BTE', { rt: 6, td: 6 }],
    'Six touchdowns for Butte in a game nobody was paid for. They could hear the dynamite in Idaho.'),

  // --- receivers ------------------------------------------------------------------------------------
  man('Jubilee Crane', 'WR', 1985, 2001, 'ATL', { g: 249, rec: 1021, cy: 19870, ct: 214, ry: 120, rt: 1 },
    [[1993, 'ATL', { rec: 78, cy: 2188, ct: 27 }], [1990, 'ATL', { rec: 74, cy: 1904, ct: 22 }]], [1993, 'ATL', { cy: 318, ct: 5 }],
    'Caught more passes than any man who ever lived and spiked every single one, first downs included.'),
  man('Monty Spragueton', 'WR', 2001, 2016, 'SEA', { g: 238, rec: 702, cy: 18120, ct: 196, ry: 0, rt: 0 },
    [[2007, 'SEA', { rec: 66, cy: 2071, ct: 25 }]], [2007, 'SEA', { cy: 296 }],
    'He and Quillfeather did not speak for eleven years. It did not seem to matter.'),
  man('Slim Valentine', 'WR', 1949, 1964, 'LAR', { g: 196, rec: 588, cy: 16930, ct: 201, ry: 88, rt: 2 },
    [[1952, 'LAR', { rec: 52, cy: 1810, ct: 29 }]], [1952, 'LAR', { ct: 6, td: 6, cy: 281 }],
    'Six foot six and a hundred and sixty pounds. In the wind he had to be held on to.'),
  man('Sugar Delacroix', 'WR', 1966, 1980, 'NO', { g: 205, rec: 561, cy: 15840, ct: 181, ry: 310, rt: 4 },
    [[1970, 'NO', { rec: 55, cy: 1733, ct: 23 }]], [1974, 'NO', { ct: 5 }],
    'Signed autographs in the end zone, during the play.'),
  man('Whistler Boykins-Shaw', 'WR', 1991, 2005, 'IND', { g: 219, rec: 655, cy: 14980, ct: 152, ry: 0, rt: 0 },
    [[1998, 'IND', { rec: 64, cy: 1790, ct: 21 }]], [1998, 'IND', { rec: 12, cy: 274 }],
    'Whistled while he ran. Cornerbacks said that was the worst part.'),
  man('Zeke Larkspur', 'WR', 2004, 2018, 'DAL', { g: 221, rec: 671, cy: 14210, ct: 147, ry: 45, rt: 0 },
    [[2009, 'DAL', { rec: 62, cy: 1688, ct: 22 }]], null,
    'Dropped one pass in 2009 and wrote a letter of apology to the city.'),
  man('Cotton Ballantine', 'WR', 1984, 1998, 'TB', { g: 214, rec: 574, cy: 13560, ct: 143, ry: 0, rt: 0 },
    [[1991, 'TB', { rec: 57, cy: 1702, ct: 20 }]], [1991, 'TB', { rec: 11 }],
    'Could not see a thing without his glasses and would not wear his glasses.'),
  man('Fitz Lavenderry', 'WR', 1957, 1971, 'KC', { g: 192, rec: 503, cy: 12980, ct: 156, ry: 0, rt: 0 },
    [[1958, 'KC', { rec: 47, cy: 1570, ct: 23 }]], null,
    'Ran every route on his toes. He had wanted to be a dancer. He was a dancer.'),
  man('Hap Wendellson', 'WR', 1937, 1949, 'PHI', { g: 143, rec: 398, cy: 9110, ct: 128, ry: 0, rt: 0 },
    [[1942, 'PHI', { rec: 41, cy: 1322, ct: 22 }]], [1942, 'PHI', { ct: 5 }],
    'Did the milk round before home games. Philadelphia won twice and the milk was never late.'),

  // --- the ones who stopped them ----------------------------------------------------------------------
  man('Vernon Stoutheart', 'DL', 1979, 1995, 'MIN', { g: 258, tk: 398, sk: 139, ic: 22, ff: 41, dt: 4 },
    [[1989, 'MIN', { tk: 31, sk: 22, ic: 2 }], [1986, 'MIN', { tk: 28, sk: 19, ic: 1 }]], [1989, 'MIN', { sk: 6 }],
    'A hundred and thirty-nine sacks, and he helped every one of them up.'),
  man('Mountain Dobrowicz', 'DL', 1957, 1972, 'PIT', { g: 216, tk: 451, sk: 126, ic: 19, ff: 52, dt: 3 },
    [[1965, 'PIT', { tk: 36, sk: 20, ic: 1 }]], [1965, 'PIT', { sk: 5 }],
    'Broke the scale at the 1957 weigh-in. Then he broke the other scale.'),
  man('Reverend Cobbledick', 'DL', 1980, 1994, 'GB', { g: 226, tk: 377, sk: 117, ic: 30, ff: 33, dt: 5 },
    [[1987, 'GB', { tk: 30, sk: 19, ic: 3 }]], [1987, 'GB', { sk: 5 }],
    'Ordained. Performed two weddings and a great many last rites, all of them on quarterbacks.'),
  man('Tiny Applegarth', 'DL', 1949, 1963, 'BAL', { g: 181, tk: 420, sk: 104, ic: 17, ff: 44, dt: 2 },
    [[1956, 'BAL', { tk: 34, sk: 18, ic: 1 }]], [1956, 'BAL', { sk: 5 }],
    'Three hundred and forty pounds. Tiny was his actual given name, and the doctor has a lot to answer for.'),
  man('Butcher Molnarich', 'LB', 1952, 1966, 'DET', { g: 187, tk: 961, sk: 48, ic: 71, ff: 60, dt: 7 },
    [[1960, 'DET', { tk: 84, sk: 6, ic: 9 }], [1957, 'DET', { tk: 78, sk: 5, ic: 7 }]], [1960, 'DET', { tk: 17 }],
    'Seventeen tackles in the game that sent Detroit to the 1960 final. An actual butcher. It was not a metaphor.'),
  man('Dirk Hammersleigh', 'LB', 1975, 1990, 'CHI', { g: 238, tk: 902, sk: 62, ic: 88, ff: 57, dt: 9 },
    [[1981, 'CHI', { tk: 77, sk: 7, ic: 13 }]], [1981, 'CHI', { tk: 16, ic: 4 }],
    'Growled. That was it, that was the whole interview.'),
  man('Ronan Blackwood-Tate', 'LB', 1984, 1999, 'BAL', { g: 233, tk: 854, sk: 99, ic: 65, ff: 71, dt: 6 },
    [[1990, 'BAL', { tk: 75, sk: 14, ic: 6 }]], [1990, 'BAL', { tk: 15, sk: 4 }],
    'Read three books a week and hit people as though he had been interrupted.'),
  man('Cassius Overbrooke', 'LB', 2009, 2023, 'SEA LV', { g: 224, tk: 806, sk: 55, ic: 79, ff: 49, dt: 8 },
    [[2014, 'SEA', { tk: 74, sk: 6, ic: 12 }]], [2014, 'SEA', { tk: 15 }],
    'Predicted every play out loud before the snap. It did not help anybody.'),
  man('Anvil Kozlowicz', 'LB', 1932, 1947, 'SCR', { g: 176, tk: 760, sk: 31, ic: 58, ff: 80, dt: 4 },
    [[1940, 'SCR', { tk: 72, sk: 4, ic: 8 }]], [1940, 'SCR', { tk: 14 }],
    'Worked the night shift at the foundry and came to the game after.'),
  man('Fingers Malloyd', 'CB', 1945, 1960, 'BKN', { g: 192, tk: 604, sk: 2, ic: 126, ff: 20, dt: 19 },
    [[1953, 'BKN', { tk: 44, ic: 21, dt: 5 }], [1948, 'BKN', { tk: 41, ic: 17, dt: 3 }]], [1953, 'BKN', { ic: 6 }],
    'Took a hundred and twenty-six passes that did not belong to him. Also a referee\'s watch.'),
  man('Silk Deveraux-Hayes', 'CB', 1962, 1977, 'HOU', { g: 221, tk: 688, sk: 1, ic: 114, ff: 18, dt: 14 },
    [[1967, 'HOU', { tk: 51, ic: 18, dt: 3 }]], [1967, 'HOU', { ic: 5 }],
    'Wore a pocket square on his uniform. Never once got it dirty.'),
  man('Prentiss Goodnights', 'CB', 1979, 1994, 'NYE', { g: 235, tk: 715, sk: 4, ic: 103, ff: 26, dt: 11 },
    [[1988, 'NYE', { tk: 55, ic: 16, dt: 2 }]], [1985, 'NYE', { ic: 4 }],
    'Said good night to every receiver he covered. Before the snap.'),
  man('Ghost Whitlocke', 'S', 1970, 1985, 'WAS', { g: 229, tk: 641, sk: 9, ic: 97, ff: 38, dt: 10 },
    [[1980, 'WAS', { tk: 52, ic: 15, dt: 2 }]], [1980, 'WAS', { ic: 4 }],
    'There is not one photograph of him arriving at the ball. He is always just there.'),
  man('Preacher Dunmoore', 'S', 1943, 1956, 'CLE', { g: 164, tk: 590, sk: 5, ic: 90, ff: 41, dt: 9 },
    [[1944, 'CLE', { tk: 49, ic: 14, dt: 3 }]], null,
    'Talked from the first whistle to the last. Three men asked to be traded out of the division.'),
  man('Nate Ironwoode', 'S', 1998, 2012, 'DEN', { g: 218, tk: 672, sk: 14, ic: 85, ff: 45, dt: 8 },
    [[2004, 'DEN', { tk: 58, ic: 14, dt: 2 }]], [2004, 'DEN', { tk: 14 }],
    'Broke his nose nine times. Says he can smell things coming now.'),

  // --- and the ones nobody watched ----------------------------------------------------------------------
  man('Barn Ostranderson', 'C', 1930, 1947, 'GB', { g: 204 }, [], null,
    'Snapped the ball for eighteen seasons and fumbled it once. He would like you to stop bringing it up.'),
  man('Mose Underbridge', 'G', 1955, 1971, 'BKN NYS', { g: 231 }, [], null,
    'Opened every hole that Brooklyn ever ran through, then crossed the river and opened some more.'),
  man('Stump Fergusson', 'C', 1926, 1935, 'BTE', { g: 108 }, [], null,
    'Played every minute the Dynamiters ever played, and lit the fuse as well.'),
];
