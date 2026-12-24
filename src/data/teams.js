/**
 * The 40 teams. Real cities, entirely invented identities — no real league's names, marks,
 * or colours appear anywhere in this file. See DESIGN.md for the source table.
 *
 * Two conferences of five divisions of four, by where people live. The last eight teams are the ones
 * from abroad.
 *
 * A TEAM IS ITS PLACE IN THIS LIST. Saved careers, draft picks and head-to-head records all say "21"
 * and mean Detroit, so never reorder it and only ever add to the end.
 *
 * `color` is the jersey, `dark` the pants/helmet, `accent` the numbers, `endzone` the painted
 * endzone. `bias` is the play-style lean the CPU will use once Milestone 5 wires ratings in:
 *   RUN | AIR | BLITZ | BAL
 */

export const CONFERENCES = ['Iron', 'Liberty'];
export const DIVISIONS = ['North', 'South', 'East', 'West', 'Central'];

export const TEAMS = [
  { abbr: 'BUF', city: 'Buffalo', name: 'Stampede', conf: 0, div: 'North', bias: 'RUN', color: '#c8402f', dark: '#2b2620', accent: '#f0e6d2', endzone: '#7a1f18' },
  { abbr: 'MIA', city: 'Miami', name: 'Riptide', conf: 0, div: 'South', bias: 'AIR', color: '#2fc4bd', dark: '#123038', accent: '#ff7f5c', endzone: '#0e4c56' },
  { abbr: 'NE', city: 'New England', name: 'Muskets', conf: 0, div: 'East', bias: 'BAL', color: '#5b7fa6', dark: '#232a33', accent: '#f2f4f7', endzone: '#2c3f57' },
  { abbr: 'NYS', city: 'New York', name: 'Sentinels', conf: 0, div: 'East', bias: 'BLITZ', color: '#1e2a44', dark: '#11162a', accent: '#e0b64a', endzone: '#161d33' },
  { abbr: 'BAL', city: 'Baltimore', name: 'Ironworks', conf: 0, div: 'East', bias: 'BLITZ', color: '#6b4a8f', dark: '#1b1720', accent: '#c9ccd1', endzone: '#3b2b52' },
  { abbr: 'CIN', city: 'Cincinnati', name: 'Prowlers', conf: 0, div: 'Central', bias: 'AIR', color: '#e0742a', dark: '#17161a', accent: '#d8d3c8', endzone: '#7a3d12' },
  { abbr: 'CLE', city: 'Cleveland', name: 'Foundry', conf: 0, div: 'North', bias: 'RUN', color: '#e2681f', dark: '#4a2c17', accent: '#ffd9a8', endzone: '#5c2f10' },
  { abbr: 'PIT', city: 'Pittsburgh', name: 'Forge', conf: 0, div: 'North', bias: 'RUN', color: '#1c1c1c', dark: '#0d0d0d', accent: '#f2c53d', endzone: '#2a2a2a' },
  { abbr: 'HOU', city: 'Houston', name: 'Wildcatters', conf: 0, div: 'South', bias: 'AIR', color: '#1f2f4d', dark: '#101722', accent: '#f07a26', endzone: '#16233b' },
  { abbr: 'IND', city: 'Indianapolis', name: 'Pacesetters', conf: 0, div: 'Central', bias: 'BAL', color: '#e8eaee', dark: '#1e2c47', accent: '#2b6fd4', endzone: '#25406e' },
  { abbr: 'JAX', city: 'Jacksonville', name: 'Marauders', conf: 0, div: 'South', bias: 'BLITZ', color: '#0f7a75', dark: '#121417', accent: '#d4a83a', endzone: '#0b4f4c' },
  { abbr: 'TEN', city: 'Tennessee', name: 'Drifters', conf: 0, div: 'Central', bias: 'BAL', color: '#3f7fb5', dark: '#2b3138', accent: '#e8a33d', endzone: '#294f70' },
  { abbr: 'DEN', city: 'Denver', name: 'Altitude', conf: 0, div: 'West', bias: 'AIR', color: '#1d3557', dark: '#121d2e', accent: '#f2762e', endzone: '#16283f' },
  { abbr: 'KC', city: 'Kansas City', name: 'Drovers', conf: 0, div: 'Central', bias: 'RUN', color: '#b3232c', dark: '#2e2116', accent: '#e0b24a', endzone: '#6e161c' },
  { abbr: 'LV', city: 'Las Vegas', name: 'Highrollers', conf: 0, div: 'West', bias: 'AIR', color: '#141414', dark: '#0a0a0a', accent: '#e8c33c', endzone: '#241f0e' },
  { abbr: 'LAV', city: 'Los Angeles', name: 'Voltage', conf: 0, div: 'West', bias: 'AIR', color: '#1e8fd4', dark: '#14283a', accent: '#f2e14a', endzone: '#155a86' },
  { abbr: 'DAL', city: 'Dallas', name: 'Lonestars', conf: 1, div: 'Central', bias: 'BAL', color: '#1b2540', dark: '#11172a', accent: '#c9ced8', endzone: '#141c33' },
  { abbr: 'NYE', city: 'New York', name: 'Empire', conf: 1, div: 'East', bias: 'AIR', color: '#16233f', dark: '#0e1526', accent: '#c9a24a', endzone: '#101a2e' },
  { abbr: 'PHI', city: 'Philadelphia', name: 'Liberty', conf: 1, div: 'East', bias: 'BLITZ', color: '#126b52', dark: '#0d1f19', accent: '#efe6cf', endzone: '#0c4536' },
  { abbr: 'WAS', city: 'Washington', name: 'Monuments', conf: 1, div: 'South', bias: 'RUN', color: '#6e7377', dark: '#2b2e30', accent: '#7a1f2b', endzone: '#4a4e51' },
  { abbr: 'CHI', city: 'Chicago', name: 'Ironside', conf: 1, div: 'North', bias: 'RUN', color: '#4a5259', dark: '#22262a', accent: '#c0562c', endzone: '#333a40' },
  { abbr: 'DET', city: 'Detroit', name: 'Motors', conf: 1, div: 'North', bias: 'BAL', color: '#2f6ea8', dark: '#1a2731', accent: '#d8dde2', endzone: '#1f4a70' },
  { abbr: 'GB', city: 'Green Bay', name: 'Loggers', conf: 1, div: 'North', bias: 'RUN', color: '#1f5c37', dark: '#3d2a1c', accent: '#d6cdb8', endzone: '#153f26' },
  { abbr: 'MIN', city: 'Minnesota', name: 'Northmen', conf: 1, div: 'North', bias: 'BLITZ', color: '#7b5fb0', dark: '#2a2733', accent: '#e6e9ee', endzone: '#4b3a6e' },
  { abbr: 'ATL', city: 'Atlanta', name: 'Firebirds', conf: 1, div: 'South', bias: 'AIR', color: '#c4342a', dark: '#1a1513', accent: '#e8b23c', endzone: '#742019' },
  { abbr: 'CAR', city: 'Carolina', name: 'Cougars', conf: 1, div: 'South', bias: 'BAL', color: '#4aa3d8', dark: '#15191c', accent: '#c9ced3', endzone: '#2c6a8e' },
  { abbr: 'NO', city: 'New Orleans', name: 'Brass', conf: 1, div: 'Central', bias: 'AIR', color: '#c9a13c', dark: '#241c33', accent: '#efe4c4', endzone: '#3b2d52' },
  { abbr: 'TB', city: 'Tampa Bay', name: 'Cutthroats', conf: 1, div: 'South', bias: 'BLITZ', color: '#a01f26', dark: '#141213', accent: '#e2dccc', endzone: '#5e1216' },
  { abbr: 'ARI', city: 'Arizona', name: 'Scorpions', conf: 1, div: 'Central', bias: 'BLITZ', color: '#9c3a2e', dark: '#20180f', accent: '#8fd44a', endzone: '#5e231b' },
  { abbr: 'LAR', city: 'Los Angeles', name: 'Rampage', conf: 1, div: 'West', bias: 'RUN', color: '#d9a531', dark: '#1e2f52', accent: '#f0f2f5', endzone: '#26406e' },
  { abbr: 'SF', city: 'San Francisco', name: 'Prospectors', conf: 1, div: 'West', bias: 'BAL', color: '#c9a03c', dark: '#3d2320', accent: '#f0e8d4', endzone: '#6b3a2a' },
  { abbr: 'SEA', city: 'Seattle', name: 'Tempest', conf: 1, div: 'West', bias: 'AIR', color: '#2fb3a6', dark: '#16262e', accent: '#b6e84a', endzone: '#12545a' },
  // --- From abroad, 32 to 39 ---------------------------------------------------------------
  { abbr: 'TOR', city: 'Toronto', name: 'Icebreakers', conf: 0, div: 'North', from: 'Canada', bias: 'RUN', color: '#8fc3dc', dark: '#16283c', accent: '#d8323a', endzone: '#2f5f7c' },
  { abbr: 'LDN', city: 'London', name: 'Redcoats', conf: 0, div: 'East', from: 'England', bias: 'BAL', color: '#d3202c', dark: '#14141a', accent: '#ecc95a', endzone: '#7c121b' },
  { abbr: 'RIO', city: 'Rio', name: 'Carnival', conf: 0, div: 'South', from: 'Brazil', bias: 'AIR', color: '#159a4c', dark: '#123a8a', accent: '#ffdc3a', endzone: '#0c5f34' },
  { abbr: 'TOK', city: 'Tokyo', name: 'Kaiju', conf: 0, div: 'West', from: 'Japan', bias: 'AIR', color: '#3d2c86', dark: '#150f30', accent: '#ff5fa6', endzone: '#281c5c' },
  { abbr: 'VAN', city: 'Vancouver', name: 'Sasquatch', conf: 1, div: 'West', from: 'Canada', bias: 'BLITZ', color: '#64472f', dark: '#1d2a20', accent: '#b4da7c', endzone: '#3a2a1c' },
  { abbr: 'MEX', city: 'Mexico City', name: 'Luchadores', conf: 1, div: 'Central', from: 'Mexico', bias: 'BLITZ', color: '#c21f7c', dark: '#1a1430', accent: '#4fe0d0', endzone: '#74124a' },
  { abbr: 'MAD', city: 'Madrid', name: 'Matadors', conf: 1, div: 'East', from: 'Spain', bias: 'BAL', color: '#741238', dark: '#1c0d14', accent: '#f0bd3e', endzone: '#470a22' },
  { abbr: 'MUN', city: 'Munich', name: 'Brewmasters', conf: 1, div: 'East', from: 'Germany', bias: 'RUN', color: '#b8741c', dark: '#2a1b10', accent: '#fff2d2', endzone: '#6d430f' },
];

export const fullName = (t) => `${t.city} ${t.name}`;
/** "IRON NORTH" */
export const divisionName = (t) => `${CONFERENCES[t.conf]} ${t.div}`;
/** Two teams that see each other twice a year. */
export const sameDivision = (a, b) => TEAMS[a].conf === TEAMS[b].conf && TEAMS[a].div === TEAMS[b].div;

export function teamByAbbr(abbr) {
  return TEAMS.find((t) => t.abbr === abbr) || TEAMS[0];
}

/** A random team, optionally excluding one so a matchup never faces itself. */
export function randomTeam(rand, excludeIndex = -1) {
  let i = Math.floor(rand() * TEAMS.length);
  if (i === excludeIndex) i = (i + 1 + Math.floor(rand() * (TEAMS.length - 1))) % TEAMS.length;
  return i;
}

const lum = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

/** The road white. Not pure white: under the stadium lights pure white glares. */
export const ROAD_WHITE = '#f1f1ec';

/**
 * HOME AND AWAY. The home team wears its colours and the visitors wear WHITE, as in the real
 * game — which is what keeps two teams apart on the field. Before this every team always wore
 * its own colour, so a red team against an orange one was fourteen near-identical bodies.
 *
 * One exception: if the home jersey is itself near-white, the visitors wear their colours, or
 * both sides would be in white.
 *
 * The helmet, the helmet stripe and the socks stay the team's own whichever jersey is on; a road
 * uniform also takes the team colour onto the numbers and the pants, so it reads as THIS team's
 * road kit rather than a blank one.
 *
 * `side` is 0 for the home team and 1 for the visitors.
 */
export function kitFor(side, home, away) {
  const t = side === 0 ? home : away;
  const road = side === 1 && lum(home.color) < 0.7;
  if (!road) {
    return {
      id: `${t.abbr}-home`, jersey: t.color, dark: t.dark, number: t.accent,
      helmet: t.color, stripe: t.accent, socks: t.color, pants: null,
    };
  }
  // Team-colour numbers on white, unless the colour is too pale to read there.
  const number = lum(t.color) > 0.6 ? t.dark : t.color;
  return {
    id: `${t.abbr}-road`, jersey: ROAD_WHITE, dark: t.dark, number,
    helmet: t.color, stripe: t.accent, socks: t.color, pants: lum(t.color) > 0.6 ? null : t.color,
  };
}
