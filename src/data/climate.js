/** The odds of a fog rolling in on a day when nothing is falling. Water, valleys, and London. */
export const FOG = { SF: 0.3, LDN: 0.26, VAN: 0.2, SEA: 0.16, MUN: 0.16, NE: 0.1, GB: 0.1, PIT: 0.08, TOR: 0.08, BUF: 0.08, CIN: 0.06, MAD: 0.06, BAL: 0.06, CLE: 0.06 };

/**
 * WHERE EACH TEAM PLAYS. The temperature at kickoff in September and in January (F), the odds of
 * something falling out of the sky in each, how windy the place is, and whether it has a roof.
 *
 * A roof means no weather on the field, ever. Some of them are GLASS, with a glass wall at the far end, and
 * there you can see what it is doing outside: those have a real climate. Rio is on the other side of the world: its January is summer.
 */
const c = (sept, jan, wetSept, wetJan, wind = 1) => ({ sept, jan, wetSept, wetJan, wind, roof: false });
const ROOF = { sept: 70, jan: 70, wetSept: 0, wetJan: 0, wind: 0, roof: true };

const GLASS = (...a) => ({ ...c(...a), roof: 'glass' });

export const CLIMATE = {
  // the Iron Conference
  BUF: c(68, 27, 0.3, 0.5, 1.4), CLE: c(72, 31, 0.3, 0.42, 1.3), PIT: c(74, 33, 0.3, 0.38), TOR: c(68, 26, 0.3, 0.4, 1.2),
  HOU: ROOF, JAX: c(88, 62, 0.4, 0.2), MIA: c(90, 74, 0.42, 0.16, 1.1), RIO: c(76, 90, 0.2, 0.34),
  BAL: c(78, 38, 0.24, 0.3), LDN: c(65, 42, 0.36, 0.46), NE: c(70, 31, 0.26, 0.38, 1.3), NYS: c(75, 35, 0.26, 0.34, 1.2),
  DEN: c(77, 33, 0.14, 0.32), LV: GLASS(95, 52, 0.05, 0.1, 1.1), LAV: c(82, 66, 0.03, 0.2, 0.7), TOK: GLASS(79, 43, 0.42, 0.18),
  CIN: c(79, 35, 0.24, 0.34), IND: GLASS(76, 31, 0.28, 0.4, 1.1), KC: c(80, 32, 0.26, 0.28, 1.2), TEN: c(84, 43, 0.26, 0.36, 0.8),
  // the Liberty Conference
  CHI: c(71, 26, 0.28, 0.4, 1.6), DET: GLASS(71, 28, 0.3, 0.44, 1.1), GB: c(68, 18, 0.28, 0.42, 1.1), MIN: GLASS(70, 16, 0.3, 0.42, 1.2),
  ATL: ROOF, CAR: c(82, 49, 0.28, 0.3, 0.8), TB: c(90, 67, 0.44, 0.18), WAS: c(79, 40, 0.26, 0.32),
  MAD: c(82, 45, 0.1, 0.22, 0.8), MUN: c(66, 31, 0.32, 0.42, 0.8), NYE: c(75, 35, 0.26, 0.34, 1.2), PHI: c(77, 37, 0.26, 0.32, 1.1),
  LAR: GLASS(80, 64, 0.03, 0.24, 0.8), SF: c(72, 55, 0.03, 0.34, 1.4), SEA: c(68, 44, 0.26, 0.6), VAN: c(64, 40, 0.34, 0.64),
  ARI: ROOF, DAL: ROOF, MEX: c(70, 68, 0.4, 0.04, 0.7), NO: ROOF,
};
