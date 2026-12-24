/**
 * THE PLAY POOL — every concept in the game, before any team gets hold of it.
 *
 * `assign` maps each eligible receiver index (0 = RB, 1 = left WR, 2 = right WR — the order they
 * appear in `OFFENSE_SET`) to a route name from `ROUTES`.
 *
 * `kind` decides who ends up with the football:
 *   'run'    — the quarterback hands to `handoffTo` at the mesh point. No decision.
 *   'option' — the quarterback keeps it and attacks the edge with a pitch man trailing. You
 *              choose: keep running, or pitch. The pitch is a live lateral.
 *   'pitch'  — an immediate toss at the snap. No decision.
 *   'pass'   — dropback.
 *
 * `runLane` shifts where the ball carrier aims relative to the quarterback: -1 left, 0 middle,
 * +1 right. `optionSide` is which way an option attacks, so the pitch man always trails outside
 * and behind and a pitch is always a real backwards toss.
 *
 * `handoffTo` and `pitchTo` are ELIGIBLE indices, not roles — which is what makes a jet sweep to
 * a receiver possible without any new machinery.
 *
 * `tags` are what `data/playbooks.js` selects on. Every team gets a book that can do everything;
 * the tags decide how MUCH of each thing a given team carries.
 */

export const RUN_PLAYS = [
  {
    id: 'dive', name: 'POWER DIVE', kind: 'run', blurb: 'Handoff up the gut',
    handoffTo: 0, runLane: 0, assign: ['flat', 'slant', 'slant'], tags: ['inside', 'power'],
  },
  {
    id: 'izone', name: 'INSIDE ZONE', kind: 'run', blurb: 'Take what the front gives you',
    handoffTo: 0, runLane: 0, assign: ['checkdown', 'slant', 'slant'], tags: ['inside', 'zone'],
  },
  {
    id: 'iso', name: 'ISO LEAD', kind: 'run', blurb: 'Straight at them, lead blocker first',
    handoffTo: 0, runLane: 0, assign: ['checkdown', 'hitch', 'hitch'], tags: ['inside', 'power'],
  },
  {
    id: 'trap', name: 'TRAP', kind: 'run', blurb: 'Let him through, then bury him',
    handoffTo: 0, runLane: 0, assign: ['angle', 'slant', 'drag'], tags: ['inside', 'misdirection'],
  },
  {
    id: 'draw', name: 'DRAW', kind: 'run', blurb: 'Show pass, hand it off late',
    handoffTo: 0, runLane: 0, assign: ['checkdown', 'go', 'go'], tags: ['inside', 'misdirection'],
  },
  {
    id: 'counter', name: 'COUNTER TREY', kind: 'run', blurb: 'One way, then back the other',
    handoffTo: 0, runLane: 1, assign: ['angle', 'drag', 'slant'], tags: ['inside', 'misdirection'],
  },
  {
    id: 'sweep', name: 'OUTSIDE SWEEP', kind: 'run', blurb: 'Handoff, get to the edge',
    handoffTo: 0, runLane: -1, assign: ['flat', 'go', 'drag'], tags: ['outside', 'speed'],
  },
  {
    id: 'stretch', name: 'STRETCH', kind: 'run', blurb: 'Run the edge and find the crease',
    handoffTo: 0, runLane: 1, assign: ['flat', 'drag', 'go'], tags: ['outside', 'zone'],
  },
  {
    id: 'toss', name: 'TOSS SWEEP', kind: 'pitch', blurb: 'Pitch it wide and let him run',
    pitchTo: 0, optionSide: -1, assign: ['swing', 'drag', 'go'], tags: ['outside', 'speed'],
  },
  {
    id: 'tossr', name: 'TOSS RIGHT', kind: 'pitch', blurb: 'The same thing, the other way',
    pitchTo: 0, optionSide: 1, assign: ['swing', 'go', 'drag'], tags: ['outside', 'speed'],
  },
  {
    id: 'jetl', name: 'JET SWEEP', kind: 'run', blurb: 'Receiver takes it across the formation',
    handoffTo: 1, runLane: -1, assign: ['flat', 'flat', 'go'], tags: ['outside', 'speed', 'gadget'],
  },
  {
    id: 'jetr', name: 'JET RIGHT', kind: 'run', blurb: 'Same jet, other receiver',
    handoffTo: 2, runLane: 1, assign: ['flat', 'go', 'flat'], tags: ['outside', 'speed', 'gadget'],
  },
  {
    id: 'speedopt', name: 'SPEED OPTION', kind: 'option', blurb: 'Attack the edge. Keep it or pitch it.',
    pitchTo: 0, optionSide: 1, assign: ['swing', 'go', 'drag'], tags: ['option', 'outside'],
  },
  {
    id: 'countopt', name: 'COUNTER OPTION', kind: 'option', blurb: 'Option back the other way',
    pitchTo: 0, optionSide: -1, assign: ['swing', 'drag', 'go'], tags: ['option', 'misdirection'],
  },
  {
    id: 'lateopt', name: 'LOAD OPTION', kind: 'option', blurb: 'Take the edge with a blocker ahead',
    pitchTo: 0, optionSide: 1, assign: ['swing', 'stick', 'go'], tags: ['option', 'power'],
  },
  {
    id: 'qbpower', name: 'QB POWER', kind: 'option', blurb: 'He is keeping it. Everybody knows.',
    pitchTo: 0, optionSide: -1, assign: ['angle', 'slant', 'slant'], tags: ['option', 'power'],
  },
  {
    id: 'delay', name: 'DELAY', kind: 'run', blurb: 'Wait for the rush to commit, then go',
    handoffTo: 0, runLane: 0, assign: ['checkdown', 'curl', 'curl'], tags: ['inside', 'misdirection'],
  },
  {
    id: 'wham', name: 'WHAM', kind: 'run', blurb: 'Kick the end out and run underneath it',
    handoffTo: 0, runLane: -1, assign: ['angle', 'hitch', 'drag'], tags: ['inside', 'power'],
  },
];

export const PASS_PLAYS = [
  {
    id: 'smash', name: 'SMASH', kind: 'pass', blurb: 'Slant and go, back to the flat',
    assign: ['flat', 'slant', 'go'], tags: ['short', 'timing'],
  },
  {
    id: 'slants', name: 'DOUBLE SLANTS', kind: 'pass', blurb: 'Quick game. Beats the blitz.',
    assign: ['flat', 'slant', 'slant'], tags: ['short', 'quick', 'antiblitz'],
  },
  {
    id: 'curls', name: 'CURL CITY', kind: 'pass', blurb: 'Short and safe, move the chains',
    assign: ['flat', 'curl', 'out'], tags: ['short', 'timing'],
  },
  {
    id: 'hitches', name: 'HITCHES', kind: 'pass', blurb: 'Take the cushion they are giving you',
    assign: ['checkdown', 'hitch', 'hitch'], tags: ['short', 'quick', 'antiblitz'],
  },
  {
    id: 'sticks', name: 'STICK', kind: 'pass', blurb: 'Sit down in the soft spot',
    assign: ['angle', 'stick', 'stick'], tags: ['short', 'timing'],
  },
  {
    id: 'bubbles', name: 'BUBBLE SCREEN', kind: 'pass', blurb: 'Get it out wide and block it up',
    assign: ['checkdown', 'bubble', 'go'], tags: ['short', 'screen', 'quick'],
  },
  {
    id: 'screen', name: 'BACK SCREEN', kind: 'pass', blurb: 'Let them come, then dump it off',
    assign: ['swing', 'drag', 'curl'], tags: ['short', 'screen', 'antiblitz'],
  },
  {
    id: 'checkdowns', name: 'CHECK IT DOWN', kind: 'pass', blurb: 'Nothing silly. Take the yards.',
    assign: ['checkdown', 'hitch', 'curl'], tags: ['short', 'safe'],
  },
  {
    id: 'drags', name: 'DRIVE', kind: 'pass', blurb: 'Two crossers, pick your man',
    assign: ['angle', 'drag', 'cross'], tags: ['medium', 'crossing'],
  },
  {
    id: 'mesh', name: 'MESH', kind: 'pass', blurb: 'Crossers underneath, rub them off',
    assign: ['flat', 'cross', 'drag'], tags: ['medium', 'crossing', 'antiblitz'],
  },
  {
    id: 'digs', name: 'DIG', kind: 'pass', blurb: 'Sit on the deep in-breaker',
    assign: ['checkdown', 'dig', 'go'], tags: ['medium', 'timing'],
  },
  {
    id: 'flood', name: 'FLOOD', kind: 'pass', blurb: 'Three levels down one sideline',
    assign: ['flat', 'out', 'post'], tags: ['medium', 'flood'],
  },
  {
    id: 'levels', name: 'LEVELS', kind: 'pass', blurb: 'High and low on the same defender',
    assign: ['stick', 'hitch', 'dig'], tags: ['medium', 'timing'],
  },
  {
    id: 'comebacks', name: 'COMEBACKS', kind: 'pass', blurb: 'Run them off, then break back',
    assign: ['checkdown', 'comeback', 'comeback'], tags: ['medium', 'timing'],
  },
  {
    id: 'outs', name: 'DOUBLE OUTS', kind: 'pass', blurb: 'Sideline throws, stop the clock',
    assign: ['checkdown', 'out', 'out'], tags: ['medium', 'sideline', 'twominute'],
  },
  {
    id: 'verts', name: 'FOUR VERTS', kind: 'pass', blurb: 'Everybody deep. Take a shot.',
    assign: ['wheel', 'go', 'go'], tags: ['deep', 'shot'],
  },
  {
    id: 'seams', name: 'SEAMS', kind: 'pass', blurb: 'Straight up the middle of it',
    assign: ['angle', 'seam', 'seam'], tags: ['deep', 'shot'],
  },
  {
    id: 'postwheel', name: 'POST-WHEEL', kind: 'pass', blurb: 'Cross them over and go',
    assign: ['wheel', 'post', 'go'], tags: ['deep', 'shot'],
  },
  {
    id: 'corners', name: 'DOUBLE CORNER', kind: 'pass', blurb: 'Both breaking for the pylon',
    assign: ['checkdown', 'corner', 'corner'], tags: ['deep', 'sideline'],
  },
  {
    id: 'fades', name: 'FADES', kind: 'pass', blurb: 'One on one down the sideline',
    assign: ['checkdown', 'fade', 'fade'], tags: ['deep', 'shot', 'redzone'],
  },
  {
    id: 'shotpost', name: 'DEEP POST', kind: 'pass', blurb: 'One shot at the middle of the field',
    assign: ['flat', 'post', 'drag'], tags: ['deep', 'shot'],
  },
  {
    id: 'wheels', name: 'WHEEL', kind: 'pass', blurb: 'Back up the sideline, nobody with him',
    assign: ['wheel', 'drag', 'dig'], tags: ['deep', 'crossing'],
  },
  {
    id: 'playaction', name: 'PLAY ACTION SHOT', kind: 'pass', blurb: 'Sell the run, throw it deep',
    assign: ['checkdown', 'post', 'go'], tags: ['deep', 'shot', 'playaction'],
  },
  {
    id: 'paboot', name: 'BOOTLEG', kind: 'pass', blurb: 'Fake it, roll out, throw on the move',
    assign: ['flat', 'drag', 'comeback'], tags: ['medium', 'playaction', 'rollout'],
  },
];
