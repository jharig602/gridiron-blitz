/**
 * TEMPLATE BANK.
 *
 * Data, not code. Adding commentary means adding entries here and nothing else.
 *
 * TWO TEMPLATE FORMS:
 *
 *   `lines`  — a list of finished sentences. Used where the wording is a specific joke and
 *              recombining it would break the timing.
 *   `parts`  — a list of SEGMENTS, each an array of interchangeable alternatives. The generator
 *              picks one from each and concatenates. An empty string means "leave it out".
 *
 * `parts` is what makes several games without a repeat possible. Literal strings cap out at a
 * few hundred lines across the whole bank; five segments of five alternatives is three thousand
 * variants from a single entry. Every family below that fires often is segmented, and the rare
 * ones stay literal.
 *
 * WRITING SEGMENTS: every combination has to be a grammatical sentence, because nothing checks.
 * Keep tense and subject consistent down a column, put the spaces in deliberately, and read a
 * few random combinations out loud before committing.
 *
 * Slots, filled after assembly:
 *   {P}    the focus player, named the way `mention()` decides
 *   {P2}   the secondary player (the passer on a catch, the victim of a hit)
 *   {T}    the focus team's nickname     {T2}  the other team
 *   {YDS}  yards on the play             {DIST} yards that were needed
 *   {N}    a number from the storyline (drops, sacks, interceptions…)
 *
 * ALL WORDING IS ORIGINAL. Nothing here is transcribed from any real broadcast, and none of it
 * reproduces any commentator's catchphrases.
 */

// --- shared vocabulary ------------------------------------------------------------------------
// Reused across families so a change of register propagates everywhere at once.

// Openers are mostly NOTHING on purpose. An exclamation on every second line stops registering
// as excitement and starts registering as a tic — the loud ones only work because they are rare.
const OPEN = ['', '', '', '', 'Oh, ', 'And ', 'Well, '];
const OPEN_LOUD = [
  '', '', '', '', '', '',
  'Oh! ', 'OH! ', 'Look out — ', 'Oh, man — ', 'Would you look at this — ', 'Watch this — ',
];
const GAIN_VERB = ['picks up', 'gets', 'gains', 'moves it', 'grinds out', 'takes it for', 'is good for'];
const BIG_REACT = [
  'He is GONE!', 'Nobody is catching him!', 'Nothing but grass!', 'He is off to the races!',
  'Turn out the lights!', 'Forget about it!', 'He has got a convoy!', 'This is over!',
];
const DOWN_VERB = [
  'brings him down', 'wraps him up', 'drags him down', 'gets him', 'hauls him down',
  'puts him on the ground', 'squeezes him down', 'ties him up',
];
const NOTHING = [
  'Not much there.', 'Nowhere to go.', 'They meet him at the line.', 'No room at all.',
  'That is a wall.', 'He had nothing.', 'Stonewalled.', 'Bottled up.',
];

export const PLAY_BY_PLAY = [
  // --- touchdowns -----------------------------------------------------------------------------
  { id: 'td_run', when: ['result:touchdown', 'type:run'], parts: [
    OPEN_LOUD,
    ['{P} '],
    ['takes it in', 'walks it in', 'gets in', 'strolls in', 'powers through', 'bursts in',
      'dives in', 'carries it in', 'gets to the pylon', 'crosses the goal line'],
    [' from {YDS}', '', ' untouched', ' and nobody gets a hand on him', ' with room to spare',
      ' standing up', ' on his own'],
    ['!', '! TOUCHDOWN!', '! Six points!', '! That is six!', '! Touchdown {T}!', '! And it counts!'],
  ] },

  { id: 'td_pass', when: ['result:touchdown', 'type:pass'], parts: [
    OPEN_LOUD,
    ['{P2} '],
    ['finds', 'hits', 'lofts it to', 'fires it to', 'drops it in to', 'connects with',
      'goes to', 'throws it up for', 'puts it on the hands of'],
    [' {P}'],
    [' — TOUCHDOWN!', ' and he is IN! Six!', ' in the end zone! Touchdown!',
      ' for {YDS} and a score!', ' — and that is six!', '! Touchdown {T}!',
      ' — he walked in with it!'],
  ] },

  { id: 'td_long', when: ['result:touchdown', 'huge_gain'], parts: [
    ['{P} '],
    ['from {YDS} yards out', 'goes {YDS}', 'takes it {YDS} yards', 'goes the distance from {YDS}'],
    ['! ', '! '],
    BIG_REACT,
  ] },

  { id: 'td_lead_change', when: ['result:touchdown', 'lead_change'], parts: [
    ['TOUCHDOWN! ', 'And that is six! ', '{P} scores! '],
    ['And just like that ', 'And with it ', 'And now '],
    ['the lead belongs to the {T}!', 'the {T} are in front!', 'it is the {T} on top!',
      'we have a new leader!'],
  ] },

  { id: 'td_late', when: ['result:touchdown', 'final_minute'], parts: [
    ['TOUCHDOWN! ', '{P} scores! ', 'He is IN! '],
    ['With the clock bleeding out!', 'Look at the clock!', 'And there is barely time left!',
      'Late! So late!'],
    [' ', ' '],
    ['We have a brand new ballgame!', 'Everything has changed!', 'You could not write this!',
      'Unbelievable timing!'],
  ] },

  { id: 'td_fourth', when: ['result:touchdown', 'fourth_down'], parts: [
    ['On fourth down! ', 'Fourth down — and ', 'They went for it — and '],
    ['{P} scores!', '{P} takes it in!', 'they get it!', 'it is a touchdown!'],
    [' ', ' '],
    ['They went for everything and got it!', 'What a call!', 'No hesitation at all!',
      'That takes nerve.'],
  ] },

  // --- turnovers ------------------------------------------------------------------------------
  { id: 'int', when: ['result:interception'], parts: [
    ['PICKED OFF! ', 'INTERCEPTED! ', 'He threw it away! ', 'OH, that is trouble! ', 'Stolen! '],
    ['{P} '],
    ['steps in front of it', 'reads it the whole way', 'takes it away', 'jumps the route',
      'was waiting on it', 'picks it clean', 'cuts underneath and has it'],
    ['!', '!', ' — and he has room!', ' — {T} ball!'],
  ] },

  { id: 'fumble', when: ['result:fumble'], parts: [
    ['THE BALL IS OUT! ', 'FUMBLE! ', 'He coughed it up! ', 'It is LOOSE! ', 'He lost it! '],
    ['', '{P} put it on the turf! ', 'Somebody get on it! ', 'Scramble for it! ',
      'There is a pile on it! '],
  ] },

  { id: 'downs', when: ['result:turnover_on_downs'], parts: [
    ['They came up short.', 'No good.', 'That is not enough.', 'They could not get there.',
      'Turnover on downs.'],
    [' ', ' '],
    ['{T2} take over.', 'They hand it over.', 'They needed {DIST} and got nowhere near it.',
      'Four downs, nothing to show for it.', 'And that is a wasted drive.'],
  ] },

  // --- sacks and losses -----------------------------------------------------------------------
  { id: 'sack', when: ['result:sack'], parts: [
    OPEN_LOUD,
    ['{P} '],
    ['gets home', 'gets there', 'buries him', 'runs him down', 'drops him', 'is all over him',
      'comes free and takes him down'],
    ['! ', '! '],
    ['{P2} is down for a loss!', 'Nowhere to go!', 'He never had a chance!',
      'That is {YDS} the wrong way!', 'No time at all!', 'The pocket collapsed on him!'],
  ] },

  { id: 'stuff', when: ['big_loss', 'type:run'], parts: [
    ['They stuff him!', 'Blown up in the backfield!', 'Dead on arrival!', 'They got him early!',
      'No chance at all!'],
    [' ', ' '],
    ['{YDS} yards the wrong way.', 'That is a loss.', 'They were waiting on it.',
      'Somebody read that perfectly.'],
  ] },

  // --- passing --------------------------------------------------------------------------------
  { id: 'completion', when: ['type:pass', 'first_down'], parts: [
    OPEN,
    ['{P2} to {P}', '{P2} finds {P}', '{P} hauls it in', '{P} gathers it in', 'Caught by {P}'],
    [' for {YDS}', ' — {YDS} yards', ''],
    // Each option carries its OWN connector, so casing always agrees. A shared ['. ', ' and ']
    // segment in front of capitalised clauses produced "32 yards and They keep it alive".
    ['. That will move the chains.', '. Fresh set of downs.', '. First down.',
      ' and they keep it alive.', ' and that is enough for the marker.',
      '. Chains move.', ' and the drive stays alive.'],
  ] },

  { id: 'completion_long', when: ['type:pass', 'long_gain'], parts: [
    ['{P2} goes deep — ', '{P2} lets it go — ', 'He airs it out — ', '{P2} takes a shot — ',
      'Down the field — '],
    ['{P} HAS IT!', '{P} comes down with it!', '{P} runs under it!', 'and {P} is there!'],
    [' {YDS} yards!', ' That is {YDS}!', ' Huge play!', ' They are in business!'],
  ] },

  { id: 'contested', when: ['contested'], parts: [
    ['WHAT A CATCH! ', 'Are you kidding me?! ', 'He TOOK that! ', 'Unbelievable! '],
    ['{P} '],
    ['took it away from him', 'went up and got it', 'got it in traffic', 'won that one',
      'plucked it out of the air', 'came down with it over the top'],
    ['!', '!', ' — and he held on!'],
  ] },

  { id: 'incomplete', when: ['result:incomplete'], parts: [
    ['Incomplete.', 'Off the mark.', 'Nobody home.', 'No good.', 'Wide of him.',
      'That one sailed.', 'He missed him.'],
    ['', '', ' {P2} misses him.', ' Nowhere near.', ' Second look needed there.',
      ' He had a man and could not find him.'],
  ] },

  { id: 'dropped', when: ['drop'], parts: [
    OPEN_LOUD,
    ['{P} '],
    ['drops it', 'lets it slip', 'cannot hang on', 'puts it on the ground',
      'has it go straight through his hands'],
    ['! ', '! '],
    ['That was right in his hands!', 'Hands of stone!', 'He has to catch that!',
      'Perfect throw, too.', 'You cannot drop those.'],
  ] },

  // --- running --------------------------------------------------------------------------------
  { id: 'run_gain', when: ['type:run', 'first_down'], parts: [
    ['{P} '],
    GAIN_VERB,
    [' {YDS}'],
    ['. First down.', '. That moves the sticks.', '. He got to the marker.', '. Fresh downs.',
      ' and they keep the drive going.', ' and that is a new set of downs.',
      '. Enough for the marker.'],
  ] },

  { id: 'run_big', when: ['type:run', 'long_gain'], parts: [
    OPEN_LOUD,
    ['{P} '],
    ['breaks free', 'finds the lane', 'gets to the edge', 'bursts through', 'is into open space',
      'slips the first wave'],
    [' for {YDS}!', '! {YDS} yards!', ' — and he is still going!', '! Look at him go!'],
  ] },

  // Segmented rather than a flat list because this fires on every stuffed run — a small family
  // that fires often exhausts its variants and then goes SILENT, since every option has already
  // been used. Low-variant families do not repeat themselves; they disappear.
  { id: 'run_none', when: ['type:run', 'no_gain'], parts: [
    NOTHING,
    ['', '', '', ' {P} had nowhere to put his foot.', ' They were sitting on that.',
      ' There was nothing to run to.', ' He got what was there, and it was nothing.',
      ' That front is not moving.', ' Second and long coming up.'],
  ] },

  { id: 'broken_tackles', when: ['broken_tackles'], parts: [
    ['{P} will NOT go down! ', 'Somebody bring {P} down! ', 'He is still up! ',
      'They cannot get him on the ground! '],
    ['He broke {N} of them!', 'He shrugged off {N}!', '{N} men had a hand on him!',
      'They are bouncing off him!'],
  ] },

  // --- special teams ---------------------------------------------------------------------------
  { id: 'fg_good', when: ['result:field_goal'], parts: [
    ['It is up — ', 'The snap, the hold — ', 'Away it goes — ', ''],
    ['and it is GOOD!', 'right down the middle!', 'straight through!', 'no doubt about it!',
      'he drills it!'],
    [' Three for the {T}.', ' Three points.', '', ' He never looked worried.'],
  ] },

  { id: 'fg_miss', when: ['result:missed_field_goal'], parts: [
    ['NO GOOD! ', 'He misses it! ', 'Wide! ', 'Off the mark! '],
    ['He pushed it.', 'It never had the line.', 'Nothing to show for that drive.',
      'He will hear about that one.', 'He knew it as soon as he hit it.'],
  ] },

  { id: 'safety', when: ['result:safety'], parts: [
    ['SAFETY! ', 'They got him in his own end zone! ', 'Two points! '],
    ['Two points and they get the ball back!', 'That is a safety.', 'You cannot do that back there.',
      'The worst thing that can happen back there.'],
  ] },
];

/**
 * COLOUR COMMENTARY — Rex. Storyline-driven, and the layer that sounds like somebody who has
 * been watching. These fire as the follow-up beat, after the play has been called.
 */
export const COLOUR = [
  { id: 'comeback', tags: ['comeback'], parts: [
    ['Where did THIS team come from? ', 'Nobody gave the {T} a prayer earlier. ',
      'This is a completely different football team. ', 'Somebody flipped a switch. ', ''],
    ['They were down {N} and they are right back in it.',
      'Twenty minutes ago this was over.',
      'You would not know it was the same afternoon.',
      'I had written them off. I was wrong.',
      'That is the most alive they have looked all day.'],
  ] },

  { id: 'collapse', tags: ['collapse'], parts: [
    ['The {T} had this in a box. ', 'They had a {N}-point lead. ', 'This was comfortable. ', ''],
    ['Now look at it.', 'And they have thrown it all away.',
      'Somebody on that sideline needs to call a timeout.',
      'They have stopped playing and started hoping.',
      'You can see it in how they are standing.'],
  ] },

  { id: 'qbRedemption', tags: ['qbRedemption'], parts: [
    ['{P} threw {N} to the other team early. ', 'Whatever they said to {P} at the break, bottle it. ',
      'That is a quarterback who has forgotten his own first quarter. ', ''],
    ['He has been perfect since.', 'Good for him.', 'You would never know it now.',
      'He has not missed in a while.', 'That takes a short memory.'],
  ] },

  { id: 'qbStruggling', tags: ['qbStruggling'], parts: [
    ['{P} cannot find anybody in the same color jersey. ',
      'That is {N} picks now for {P}. ', 'It is not his afternoon. ',
      'At some point you have to stop throwing it to the other team. ', ''],
    ['It is not his afternoon.', 'He is seeing ghosts out there.',
      'They have to give him something easy.', 'He is pressing, and it shows.',
      'Somebody get him a completion.'],
  ] },

  { id: 'turnoverDisaster', tags: ['turnoverDisaster'], parts: [
    ['{N} interceptions. {N}! ', 'That is {N} now. ', '{N} of them. ', ''],
    ['Take the ball off him!', 'I have run out of ways to describe this.',
      'That is not a bad day, that is {N} bad decisions.',
      'They may want to look at the other quarterback.',
      'Somebody take him aside.', 'He is throwing to the wrong color.',
      'You cannot keep handing it over like that.'],
  ] },
  { id: 'receiverRedemption_catch', tags: ['receiverRedemption'], when: ['caught'], parts: [
    ['Well. ', 'There it is. ', 'Finally. ', ''],
    ['Apparently {P} found his hands.', 'He dropped {N} earlier and then catches THAT one.',
      'That is the catch of a man who has been hearing about it all afternoon.',
      '{P} needed that more than the team did.'],
  ] },

  { id: 'receiverRedemption', tags: ['receiverRedemption'], parts: [
    ['{P} has had a rough afternoon ', 'Say what you like about {P}, ', '{P} keeps asking for it, '],
    ['and he is still asking for it.', 'he has not hidden.', 'which is more than most would do.',
      'and you have to respect that.'],
  ] },

  { id: 'receiverDrops', tags: ['receiverDrops'], parts: [
    ['That is {N} drops for {P}. ', '{P} again. ', 'Same man, same problem. ', ''],
    ['They are catchable, son.', 'Somebody get him a pair of gloves.',
      'He is going to be thinking about that all week.', 'You cannot keep doing that.',
      'That is the third thing he has put on the floor today.'],
  ] },

  { id: 'repeatedTargeting', tags: ['repeatedTargeting'], parts: [
    ['They have gone to {P} {N} times now. ', 'It is {P} again. ', 'Same read, same man. ', ''],
    ['It is not exactly a secret any more.',
      'Everybody in the building knows where that ball is going.',
      'The defense has to have noticed by now.',
      'At some point somebody has to take that away.',
      'You could set your watch by it.'],
  ] },

  { id: 'runnerUnstoppable', tags: ['runnerUnstoppable'], parts: [
    ['{P} has broken {N} tackles today. ', 'Nobody wants to tackle {P} any more. ',
      'They are bouncing off him. ', ''],
    ['You have to WRAP UP.', 'That is arm tackling, and it does not work.',
      'Somebody has to put a shoulder into him.',
      'He is running angry.', 'They are tackling him like he is on fire.'],
  ] },

  { id: 'passRusherDominant', tags: ['passRusherDominant'], parts: [
    ['That is {N} sacks for {P}. ', '{P} is living in that backfield. ',
      'The line has no answer for him. ', ''],
    ['Somebody has to block him.', 'They need to put two men on him.',
      'He has not been touched all afternoon.', 'That is a one-man pass rush.'],
  ] },

  { id: 'defensiveDominance', tags: ['defensiveDominance'], parts: [
    ['The {T} defense has taken this game over. ', 'They are getting home on every snap. ',
      'This is a defensive performance. ', ''],
    ['The {T2} know it, too.', 'Nobody on that side has an answer.',
      'They are playing downhill.', 'It is starting to look inevitable.'],
  ] },

  { id: 'givingItAway', tags: ['givingItAway'], parts: [
    ['You cannot hand it over {N} times. ', 'The {T} keep gift-wrapping it. ',
      'That is {N} giveaways. ', ''],
    ['Not and expect to win a football game.',
      'They are beating themselves.', 'Nobody needs to take it off them.',
      'That is generosity, not football.'],
  ] },

  { id: 'blowout', tags: ['blowout'], parts: [
    ['This is getting ugly.', 'You can hear the car doors slamming from up here.',
      'The {T} are running it up now.', 'This stopped being a contest a while ago.',
      'They are just going through it now.'],
    ['', '', ' And honestly? Good.', ' Somebody call it.',
      ' There are seats opening up all over this place.'],
  ] },

  { id: 'nailbiter', tags: ['nailbiter'], parts: [
    ['I am not blinking. ', 'Whoever has it last wins this. ', 'Nobody can breathe out here. ', ''],
    ['This is going to the end.', 'Neither one of them will lie down.',
      'One play decides it.', 'I would not want to be a coach right now.'],
  ] },

  { id: 'shootout', tags: ['shootout'], parts: [
    ['Does either one of these teams intend to play defense? ',
      'Whoever gets a stop wins. ', 'Nobody can stop anybody. ', ''],
    ['Somebody. Anybody.', 'I have lost count.', 'The scoreboard operator needs a rest.',
      'This is not football, it is a track meet.'],
  ] },

  { id: 'defensiveBattle', tags: ['defensiveBattle'], parts: [
    ['Nobody can move the football out here. ', 'This is a rock fight. ',
      'Both defenses are winning. ', ''],
    ['Field position is the whole game now.',
      'The first team to make a play takes it.', 'It is going to stay ugly.',
      'Somebody has to break the ice.'],
  ] },

  { id: 'scoringRun', tags: ['scoringRun'], parts: [
    ['{N} unanswered for the {T}. ', 'The {T2} have not answered in a long while. ',
      'That is a run. ', ''],
    ['This has completely turned.', 'The whole shape of it has changed.',
      'You can feel where this is going.', 'Somebody has to stop the bleeding.'],
  ] },

  { id: 'lateDrama', tags: ['lateDrama'], parts: [
    ['Everything comes down to this.', 'Whatever happens now decides it.',
      'This is the ballgame.', 'One snap. That is all that is left.',
      'Whatever they have got, it goes here.', 'It all lands on the next one.',
      'Nobody gets another go at this.', 'This is what they came for.'],
    ['', '', '', ' No second chances.', ' Whatever happens, happens here.',
      ' You can hear a pin drop.', ' Somebody is going home sick.'],
  ] },

  { id: 'overtime', tags: ['overtime'], parts: [
    ['Free football. ', 'Four quarters could not settle it. ', 'Everybody out there is exhausted. ',
      'This is overtime, partner. ', 'Nobody in this building is sitting down. ', ''],
    ['One mistake and you are on the bus home.', 'Somebody has to be the one who makes the play.',
      'I would not want to be holding the ball right now.', 'You find out who people are in overtime.',
      'Every snap could be the last one.', 'They will be talking about this one all week.'],
  ] },

  { id: 'fourthDownAggression', tags: ['fourthDownAggression'], parts: [
    ['They are going for it AGAIN. ', 'That is {N} fourth downs now. ',
      'No respect for the punt team whatsoever. ', ''],
    ['Somebody hide the kicking tee.', 'They came here to play.',
      'I admire it and I could not watch it.', 'That coach does not own a calculator.'],
  ] },

  { id: 'enforcer', tags: ['enforcer'], parts: [
    ['{P} is handing out receipts. ', 'Receivers have started hearing footsteps. ',
      '{P} has been doing that all day. ', ''],
    ['They know exactly where he is.', 'That changes how you run a route.',
      'Somebody is going to stay down eventually.', 'You can see them checking for him.'],
  ] },

  { id: 'injuryOut', tags: ['injuryOut'], parts: [
    ['They have the cart out for {P}. ', '{P} is headed to the tunnel. ', 'That is it for {P}. ', 'Oh no. {P} is down, and he is staying down. '],
    ['He is done for the day.', 'He will not be back in this one.', 'Somebody off that bench just got a job.',
      'Next man up, and he is not the same player.', 'You find out about your depth right now.'],
  ] },

  { id: 'injuryBad', tags: ['injuryBad'], parts: [
    ['{P} is not getting up. ', 'They are helping {P} off. ', 'You hate to see it. ', ''],
    ['He will need more than a play or two.', 'He is going to miss some snaps.', 'He is done for now.',
      'They will take a long look at him over there.'],
  ] },

  { id: 'injuryMinor', tags: ['injuryMinor'], parts: [
    ['{P} is slow getting up. ', 'He got the wind knocked out of him. ',
      '{P} is walking that one off. ', ''],
    ['He will need a play or two.', 'He is going to sit one.',
      'Nothing serious, but he needs a minute.', 'He will be back.'],
  ] },

  { id: 'blown', tags: ['blown'], parts: [
    ['{P} is blowing hard out there. ', 'Look at {P}. ', 'They are spelling {P}. ', ''],
    ['They have to give him a rest.', 'He has got nothing left in the tank.',
      'About time — he has been out there all drive.', 'He is running on fumes.'],
  ] },

  // --- the name gag ----------------------------------------------------------------------------
  // Literal, not segmented: these are written jokes and recombining them kills the timing.
  { id: 'sillyName', tags: ['sillyName'], lines: [
    'I have been practicing that name all week and I still got it wrong.',
    'Whoever fills in the roster sheet for them deserves a raise.',
    'That is a full sentence, not a name.',
    'Say that one three times fast. Actually, do not.',
    'I am told that is spelled exactly how it sounds. I do not believe them.',
    'There is a hyphen in there doing an enormous amount of work.',
    'I want to meet whoever filled in that birth certificate.',
    'They put that on the back of a jersey. Somebody had to.',
    'I have been calling him something else for two quarters.',
  ] },
  { id: 'plainName', tags: ['plainName'], lines: [
    'And after all that, this one is just called {P}.',
    'Refreshingly, that is the whole name.',
    'Somebody on that roster had a normal week.',
    '{P}. That is it. That is the entire name.',
  ] },

  // -------------------------------------------------------------------------------------------
  // THE SEASON. Only reachable in a career — the detectors that raise these tags return nothing
  // in an exhibition, so a quick game never hears any of it.
  //
  // These are colour, not play-by-play, on purpose. What a game is worth is the analyst's job;
  // the man calling the action is describing the football in front of him either way.
  // -------------------------------------------------------------------------------------------
  { id: 'blitzBowl', tags: ['blitzBowl'], parts: [
    ['This is the one. ', 'Everything all year has been for this. ', 'The Blitz Bowl. ',
      'Nobody plays again after tonight. ', ''],
    ['Whoever wins this gets to keep it forever.',
      'One of these two goes home and one of them gets a ring.',
      'You do not get many of these in a career.',
      'There is no next week. This is the whole thing.',
      'A season each, and it comes down to sixty minutes.'],
  ] },

  { id: 'playoffGame', tags: ['playoffGame'], parts: [
    ['{ROUND}. ', 'This is win or go home now. ', 'No second chances from here. ', ''],
    ['The loser cleans out their locker tomorrow.',
      'Everything they did all year was to get into this building.',
      'You can play badly in September. You cannot play badly today.',
      'One of these teams is finished in about two hours.',
      'The margin for error just went to nothing.'],
  ] },

  { id: 'lastWeek', tags: ['lastWeek'], parts: [
    ['Last week of the year. ', 'This is the end of the regular season. ', ''],
    ['Some of these results decide who is still playing next month.',
      'A lot of teams find out today whether their season meant anything.',
      'You can feel that this one is worth something.',
      'The standings sort themselves out this afternoon.'],
  ] },

  { id: 'hotStreak', tags: ['hotStreak'], parts: [
    ['{N} in a row for the {T}. ', 'The {T} have not lost in {N} games. ',
      'Nobody wants to see the {T} right now. ', 'They are {REC} and playing like it. ', ''],
    ['They have found something.',
      'Whatever it is, it is working.',
      'This is the best they have looked all year.',
      'A month ago nobody was talking about them.',
      'That is a team that believes it.'],
  ] },

  { id: 'coldStreak', tags: ['coldStreak'], parts: [
    ['{N} straight losses for the {T}. ', 'The {T} have dropped {N} in a row. ',
      'It has been a miserable stretch for the {T}. ', 'They come in at {REC}. ', ''],
    ['They need this one badly.',
      'You wonder how much of that is in their heads by now.',
      'Somebody has to stop the bleeding.',
      'Losing gets to be a habit. They are in it.',
      'This has stopped being a slump and started being a problem.'],
  ] },

  { id: 'topOfTable', tags: ['topOfTable'], parts: [
    ['The {T} sit top of the conference at {REC}. ', 'Best record in the conference, the {T}. ',
      'Everybody is chasing the {T}. ', ''],
    ['And they have looked the part.',
      'They have earned every bit of that.',
      'That is a target on their back and they know it.',
      'Nobody has knocked them off it yet.'],
  ] },

  { id: 'rookie', tags: ['rookie'], parts: [
    ['{P} was playing for {COLLEGE} this time last year. ', 'Remember, {P} is a rookie. ',
      'That is what they drafted {P} for. ', 'First-year man, {P}. Pick number {N}. '],
    ['You would never know it to watch him.',
      'Welcome to the big league, son.',
      'Somebody in that draft room is feeling very clever tonight.',
      'Plenty of teams had a chance at him and thought about it too long.'],
  ] },

  // --- the record book -------------------------------------------------------------------------------
  { id: 'recordBroken', tags: ['recordBroken'], parts: [
    ['THAT IS THE RECORD! ', 'WRITE IT DOWN! ', 'HISTORY! ', 'NOBODY HAS EVER DONE THAT! '],
    ['{P} has broken the {SCOPE} mark for {WHAT}. ', '{P} goes past {WHO} for the {SCOPE} record in {WHAT}. ',
      'The {SCOPE} record for {WHAT} belongs to {P} now. '],
    ['That is {COUNT}, and nobody has ever had more.', '{WHO} held it. Not anymore.',
      'Somebody stop the game and give the man the ball.', 'You will tell people you saw this.',
      '{COUNT} of them. The book needs a new page.'],
  ] },
  { id: 'recordClimb', tags: ['recordClimb'], parts: [
    ['{P} just passed {WHO} on the all-time list. ', 'That moves {P} past {WHO}. ', 'Move over, {WHO}. '],
    ['{COUNT} career {WHAT}, and that is {PLACE} all time.', 'That is {PLACE} in the history of this league for {WHAT}.',
      '{PLACE} all time in {WHAT}, and still going.', 'Only the very best are left in front of him. That is {PLACE} all time.'],
  ] },
  { id: 'milestone', tags: ['milestone'], parts: [
    ['Take a second for this one. ', 'Hold on, that is a big one. ', 'There it is! ', 'Tip your hat. '],
    ['That is {COUNT} career {WHAT} for {P}. ', '{P} has just reached {COUNT} career {WHAT}. ',
      '{P} came in chasing {COUNT} career {WHAT}, and there it is. '],
    ['Even the other bench is clapping.', 'That ball is going on a shelf.', 'Not many men ever get there.',
      'The whole building knows it, too.', 'You do that one Sunday at a time.'],
  ] },
  { id: 'recordWatch', tags: ['recordWatch'], parts: [
    ['{P} is {NEED} {WHAT} from passing {WHO}. ', 'Keep an eye on {P}. {NEED} more {WHAT} and he goes past {WHO}. ',
      'They have the record book open upstairs. {P} needs {NEED} {WHAT} to catch and pass {WHO}. '],
    ['You could see it happen today.', 'He knows exactly how many. They always know.',
      'He says he has not thought about it. He has thought about it.', ''],
  ] },
  { id: 'lastSeason', tags: ['lastSeason'], parts: [
    ['{P} says this is his last season. ', 'Enjoy {P} while you can. He is hanging it up after this year. ',
      'This is the farewell tour for {P}. '],
    ['{SEASONS} seasons, and he can still do that.', '{LINE}, and there will be a few more before he goes.',
      'They are going to miss him, and so am I.', 'At {AGE} years old. I cannot get out of a chair like that.'],
  ] },
  { id: 'veteran', tags: ['veteran'], parts: [
    ['{SEASONS} years in this league for {P}. ', 'That is a veteran play from {P}. ', '{P} has {LINE}. ',
      'He is {AGE} years old, {P}. '],
    ['He has seen everything there is to see.', 'You do not last that long by accident.',
      'He was doing that when some of these kids were in grade school.', 'There is no substitute for having done it a thousand times.'],
  ] },

  { id: 'titleDrought', tags: ['titleDrought'], parts: [
    ['The {T} have not won it since {YR}. ', '{N} years without a title for the {T}. ',
      'It has been {N} years. ', ''],
    ['That is a long time in this town.',
      'There are people in that crowd who were kids last time.',
      'They have been waiting a while for a season like this one.',
      'You can hear how much they want it.'],
  ] },

  { id: 'dynasty', tags: ['dynasty'], parts: [
    ['{N} titles for this franchise. ', 'The {T} have won it {N} times. ',
      'This is a team with a trophy case. ', ''],
    ['They have been here before, and it shows.',
      'That kind of thing does not happen by accident.',
      'You do not rattle a team that has won it {N} times.',
      'Experience is not nothing in a game like this.'],
  ] },

  { id: 'ownsThem', tags: ['ownsThem'], parts: [
    ['The {T} have won {N} of these. ', 'This has been a one-sided rivalry. ',
      'The {T} own this matchup. ', ''],
    ['At some point that gets into your head.',
      'The {T2} have to be sick of the sight of them.',
      'History says one thing. Today might say another.',
      'You cannot keep losing to the same team forever. Or you can.'],
  ] },

  { id: 'winlessInSeries', tags: ['winlessInSeries'], parts: [
    ['The {T} have not beaten these people in {N} tries. ',
      '{N} meetings, {N} defeats for the {T}. ', ''],
    ['They would love to get that one back today.',
      'This is the one they circle on the calendar.',
      'Sooner or later that has to end.',
      'There is more than a win riding on this for them.'],
  ] },

  { id: 'onTheBubble', tags: ['onTheBubble'], parts: [
    ['The {T} are right on the cut line. ', '{N} games left and the {T} are on the bubble. ',
      'The {T} are playing for their season here. ', 'At {REC}, they cannot afford this. ', ''],
    ['Win and they control it. Lose and they are looking at other results.',
      'This is the sort of afternoon a season turns on.',
      'They have run out of road to make it up later.',
      'Nobody in that building is thinking about next year yet.',
      'Every one of these is a playoff game to them now.'],
  ] },

  { id: 'lastMeeting', tags: ['lastMeeting'], parts: [
    ['The {T} took the last one, back in {YR}. ', 'These two met in {YR}. ', ''],
    ['The {T2} have not forgotten it.',
      'That one is still sore.',
      'Different team now, mostly.',
      'They have been waiting a year for this.'],
  ] },
];

/**
 * CALLBACK templates — the booth reaching back to something it saw earlier.
 * Segmented like the rest, because these fire often and are the most noticeable when repeated.
 */
export const CALLBACKS = {
  drop: [
    'And that is the same {P} who put one on the turf earlier.',
    'Remember that drop? He does.',
    'He owed himself that one after the earlier drop.',
    'Quite a change from the one he let go of before.',
    'That is the hands we were promised.',
  ],
  interception: [
    'That is more like it after the one he threw away earlier.',
    'He owed them that one.',
    'A lot better than his last decision.',
    'He has been waiting all day to make up for that pick.',
  ],
  bigHit: [
    '{P} has been doing that all afternoon.',
    'That is the second time he has left somebody on the ground.',
    'He has got a taste for it now.',
    'Somebody should have warned him about {P}.',
  ],
  fumble: [
    'He has put it on the ground before today. They will be nervous.',
    'That is not the first time he has lost it.',
    'They have to be thinking about the last one.',
  ],
  missedKick: [
    'After the one he missed earlier, he needed that.',
    'That will settle him down after the miss.',
    'He has been thinking about the last one since it happened.',
  ],
  leadChange: [
    'That is the lead changing hands again. Nobody can hold onto it.',
    'How many times has it turned over now?',
    'Neither one of them wants to be in front.',
  ],
  sack: [
    'They have not blocked him once today.',
    'Same man, same result.',
    'He has lived back there all afternoon.',
  ],
  touchdown: [
    'That is his second of the afternoon.',
    'He is making a habit of it.',
    'Two now. They cannot handle him.',
  ],
  injury: [
    'And he is only just back from the last one.',
    'That is the same man they helped off earlier.',
  ],
  contested: [
    'He has won every one of those today.',
    'That is twice he has taken one away.',
  ],
};

/**
 * CALLBACKS, adult register.
 *
 * A separate bank because callbacks are looked up by kind rather than matched by facts, so they
 * never passed through the family selection that the `a_` prefix biases. They fire often — the
 * booth reaching back to an earlier mistake is most of what makes it sound like it was watching —
 * and with no crude version they were a steady supply of clean lines in a mode the player had
 * deliberately turned on.
 *
 * Same rule as the rest: profanity yes, slurs never.
 */
export const ADULT_CALLBACKS = {
  drop: [
    'And that is the same {P} who put one on the fucking turf earlier.',
    'Remember that drop? He sure as hell does.',
    'He owed himself that after the one he dropped before.',
    'Different hands to the ones he had earlier, apparently.',
    'That is the first thing he has caught all day.',
  ],
  interception: [
    'That is more like it after the garbage he threw earlier.',
    'He owed them that one after that pick.',
    'A hell of a lot better than his last decision.',
    'He has been waiting all day to make up for that horror show.',
  ],
  bigHit: [
    '{P} has been doing that to people all fucking afternoon.',
    'That is twice he has left somebody flat on the turf.',
    'He has got a taste for it now, the animal.',
    'Somebody should have damn well warned him about {P}.',
    'That poor bastard will feel that one tomorrow.',
  ],
  fumble: [
    'He has put it on the ground before today. They must be terrified.',
    'That is not the first time he has lost the fucking thing.',
    'They have to be thinking about the last one he coughed up.',
  ],
  missedKick: [
    'After the one he shanked earlier, he needed that badly.',
    'That will settle him down after that miss.',
    'He has been thinking about that miss since it happened, poor bastard.',
  ],
  leadChange: [
    'The lead is changing hands again. Neither of them wants the fucking thing.',
    'How many times has it turned over now?',
    'Somebody hold onto the lead for five goddamn minutes.',
  ],
  sack: [
    'They have not blocked him once all fucking day.',
    'Same man, same result. Somebody do something.',
    'He has lived back there all afternoon and nobody has noticed.',
  ],
  touchdown: [
    'That is his second of the afternoon. They cannot handle him.',
    'He is making a goddamn habit of this.',
    'Two now, and they still have not worked out how to stop him.',
  ],
  injury: [
    'And he is only just back from the last one, poor bastard.',
    'That is the same man they helped off earlier.',
  ],
  contested: [
    'He has won every fucking one of those today.',
    'That is twice he has taken one clean off somebody.',
  ],
};

// ==============================================================================================
// ADULT MODE
// ==============================================================================================
/**
 * The bar version. Off by default; the player turns it on.
 *
 * REGISTER: this is not the same lines with swearing bolted on. It is a different man watching
 * the same game — invested, exasperated, shouting at a screen, taking every mistake personally.
 * The profanity is how that person actually talks, which is why it lands; sprinkled on for effect
 * it would just read as a filter.
 *
 * These are ADDED to the clean bank rather than replacing it, so the game still gets called
 * properly and the crude stuff arrives as the reaction. An adult family with the same `when` tags
 * competes on equal specificity and wins roughly half the time, so turning it on makes the booth
 * rowdier rather than replacing the programme.
 *
 * ONE THING STAYS OUT: slurs. Not squeamishness — they target real groups of people and they are
 * not what bar talk means. Everything else is open.
 */
export const ADULT_PBP = [
  { id: 'a_td_run', when: ['result:touchdown', 'type:run'], parts: [
    ['HOLY SHIT — ', 'Oh, fuck yes — ', 'Get IN there — ', 'Are you KIDDING me — ',
      'Oh, that is filthy — ', 'Well, shit — '],
    ['{P} '],
    ['walks in untouched', 'takes it to the fucking house', 'strolls in like he owns the place',
      'shoves it down their throats', 'runs through the whole fucking defense',
      'runs straight through those poor bastards', 'makes every one of them look like an idiot',
      'goes untouched, and they should be embarrassed'],
    ['! Touchdown!', '! Nobody laid a goddamn finger on him!', '! That is six, and they earned it!',
      '! Christ almighty!', '! Put that shit on a poster!',
      '! Somebody had to tackle him. Nobody damn well did.'],
  ] },

  { id: 'a_td_pass', when: ['result:touchdown', 'type:pass'], parts: [
    ['Oh my God — ', 'Are you kidding me — ', 'Oh, that is BEAUTIFUL — ', 'Holy fuck — ',
      'Would you look at this shit — '],
    ['{P2} drops it right on {P}', '{P2} finds {P} wide open',
      '{P2} throws an absolute dime to {P}', '{P2} hangs it up and {P} goes and gets the fucking thing',
      '{P2} picks that secondary apart and finds {P}'],
    ['! TOUCHDOWN!', '! And the secondary is standing there like a pack of idiots!',
      '! Six! Where the fuck was the coverage?!', '! They got their asses beat on that one!',
      '! That is embarrassing for somebody back there!',
      '! Somebody on that defense is getting screamed at tonight!'],
  ] },

  { id: 'a_int', when: ['result:interception'], parts: [
    ['Oh, that is TERRIBLE! ', 'What the fuck was that?! ', 'He threw it right to the bastard! ',
      'PICKED! ', 'Oh, you idiot! ', 'What in the fuck is he doing?! ', 'Oh, that is horseshit! '],
    ['{P} '],
    ['takes it away', 'picks it clean', 'was standing right fucking there',
      'did not even have to move for it', 'thanks him very much for that one'],
    ['! What a horrible throw!', '! {P2} just handed it over!',
      '! He might as well have mailed the fucking thing to him!',
      '! That is the worst throw I have seen all year!',
      '! {P2} wants to sit down and think about what he has done!'],
  ] },

  { id: 'a_fumble', when: ['result:fumble'], parts: [
    ['OH FOR — ', 'THE BALL IS OUT! ', 'He dropped the fucking thing! ', 'BUTTERFINGERS! ',
      'Oh, you have got to be SHITTING me! ', 'He put it on the turf! '],
    ['Somebody fall on it!', 'Get on the fucking ball!', 'That is inexcusable.',
      'Hold onto it, for the love of God!', 'You cannot do that. You just goddamn cannot.',
      'Two hands! TWO HANDS! It is not complicated!',
      'That is going to cost somebody their fucking job.'],
  ] },

  { id: 'a_sack', when: ['result:sack'], parts: [
    ['Oh, they BURIED him! ', 'He got planted! ', 'Oh, that is a hell of a hit! ',
      'They folded him in half! '],
    ['{P} '],
    ['puts him in the dirt', 'destroys him', 'wipes him out', 'flattens his ass',
      'gets there completely unblocked', 'absolutely murders him back there',
      'walks through that line like it is not even fucking there'],
    ['! Where was the fucking line?!', '! Nobody blocked ANYBODY!',
      '! {P2} never had a prayer!', '! That is a hell of a rush.',
      '! Somebody up front is getting an earful for that shit.',
      '! He has been back there all fucking day!'],
  ] },

  { id: 'a_dropped', when: ['drop'], parts: [
    ['CATCH THE FUCKING BALL! ', 'Oh, come ON! ', 'Are you kidding me?! ',
      'That hit him right in the fucking hands! ', 'You have GOT to be joking. ',
      'Oh, for God\'s sake! ', 'That is horseshit! '],
    ['{P} drops it.', '{P} again.', 'That is a professional football player, apparently.',
      '{P} had that and put it on the ground.', 'My grandmother catches that one.',
      'They pay him for that.', 'Hands like fucking oven mitts.'],
  ] },

  { id: 'a_incomplete', when: ['result:incomplete'], parts: [
    ['Nowhere near.', 'That was awful.', 'Terrible fucking throw.', 'Not even close.',
      'He threw that into the third row.', 'What the fuck was he even looking at?',
      'That is garbage.', 'Miles off.'],
    [' Hell of a read there, genius.', ' Somebody get him a goddamn map.',
      ' That is semi-professional.', ' He is throwing it to the crowd now.',
      ' What in God\'s name was that?', ' Christ.'],
  ] },

  { id: 'a_run_none', when: ['type:run', 'no_gain'], parts: [
    ['Nothing.', 'Zero.', 'Dead on arrival.', 'They stuffed his ass.',
      'That went absolutely nowhere.', 'Not a goddamn inch.', 'Buried him.'],
    [' What the fuck was that supposed to be?', ' Terrible call.',
      ' They knew fucking well it was coming.', ' That is a wasted down.',
      ' Somebody upstairs needs a new idea.', ' Whose bright goddamn idea was that?'],
  ] },

  { id: 'a_run_big', when: ['type:run', 'long_gain'], parts: [
    ['{P} is GONE!', 'Look at him go!', '{P} breaks the fucking thing!', 'Nobody can catch him!',
      '{P} is off to the races!'],
    [' {YDS} yards and they could not lay a hand on him!',
      ' That is {YDS}, and it should have been stopped three fucking times!',
      ' {YDS}! They tackled nothing but air!',
      ' {YDS} yards. That defense wants to be ashamed of itself.',
      ' {YDS}! Somebody make a goddamn tackle!'],
  ] },

  // ---------------------------------------------------------------------------------------------
  // COVERAGE. The nine families above reached about a third of the plays in a game, so the clean
  // bank called everything else and adult mode read as barely switched on. Ordinary downs are most
  // of a game and therefore most of the register — if the crude voice only shows up on touchdowns
  // and picks, it is a garnish rather than a different man in the booth.
  // ---------------------------------------------------------------------------------------------
  // Every alternative in the first segment ends UNPUNCTUATED and every one in the second supplies
  // its own terminator, so the two always join into one sentence. Mixing the two conventions in
  // one family is what produced "the sticks move Finally, somebody does something."
  { id: 'a_first_down', when: ['first_down'], parts: [
    ['{P} moves the fucking chains', '{P} gets it and then some', '{P} gets there the hard way',
      '{P} picks up {YDS} and the sticks move', '{P} drags them to the marker'],
    ['. About fucking time.', ', and they needed that badly.', '. Finally, somebody does something.',
      '. Somebody had to.', '. That is more like it, for God\'s sake.',
      ', and that is the first honest thing they have done all drive.'],
  ] },

  { id: 'a_catch', when: ['type:pass', 'caught'], parts: [
    ['{P2} hits {P}', '{P} hauls it in', '{P2} finds {P} again', '{P} goes up and takes it'],
    [' for {YDS} — and that corner is still turned around.',
      ' for {YDS} and the coverage was goddamn nowhere.', ' for {YDS}. Nice fucking throw.',
      ' for {YDS}. That corner got absolutely cooked.',
      ' for {YDS}. Somebody back there missed the fucking memo.',
      ' for {YDS}, and it was far too easy.'],
  ] },

  { id: 'a_catch_deep', when: ['type:pass', 'caught', 'long_gain'], parts: [
    ['Oh, he AIRED it out — ', 'Deep — ', 'He let it rip — ', 'Down the fucking field — '],
    ['{P} comes down with it', '{P} runs under it', '{P} goes and gets it over the top'],
    ['! {YDS} yards!', '! {YDS}! The safety is still running!',
      '! That is {YDS} and somebody blew their fucking assignment!',
      '! {YDS}! Where the fuck was the help?!'],
  ] },

  { id: 'a_loss', when: ['loss'], parts: [
    ['They drop him for a loss.', 'Backwards.', 'They meet him in the fucking backfield.',
      'That is a loss, and it was never going anywhere.'],
    [' Blown up before it started.', ' Somebody missed a block. Badly.',
      ' That is a hell of a defensive play.', ' They read that like a goddamn book.',
      ' Whoever called that one wants it back.'],
  ] },

  { id: 'a_fourth_stop', when: ['result:turnover_on_downs'], parts: [
    ['THEY HOLD! ', 'That is it — turnover on downs! ', 'Nothing doing! ', 'They STONED them! '],
    ['They went for it and got absolutely nothing.',
      'Gutsy call, terrible goddamn execution.',
      'And that is a hell of a stand.',
      'They wanted it and the defense said no.',
      'Bad fucking decision, and it just cost them.'],
  ] },

  { id: 'a_fg_good', when: ['result:field_goal'], parts: [
    ['It is good.', 'Right down the middle.', 'Straight through.', 'He drills it.'],
    [' Three points and nobody in here cares.', ' They will take it, I suppose.',
      ' That is what he is fucking well paid for.', ' Not exactly thrilling, but it counts.',
      ' Three. Hell of a way to waste a drive.'],
  ] },

  { id: 'a_fg_miss', when: ['result:missed_field_goal'], parts: [
    ['NO GOOD! ', 'He shanks it! ', 'Wide! ', 'Oh, he pulled that one badly! '],
    ['That is his fucking job!', 'You have ONE job, son.',
      'He has kicked that about forty yards left.',
      'They pay him to make those. He did not.',
      'Somebody is going to have a long goddamn flight home.'],
  ] },

  { id: 'a_safety', when: ['result:safety'], parts: [
    ['SAFETY! ', 'They get him in the endzone! ', 'Oh, that is a disaster — safety! '],
    ['Two points, and how the fuck does that happen?',
      'That is about as bad as it fucking well gets.',
      'You cannot take a snap that deep and do that.',
      'Somebody explain to me what in the fuck that was.'],
  ] },

  { id: 'a_big_hit', when: ['big_hit'], parts: [
    ['OH! ', 'OH, HE KILLED HIM! ', 'Good GOD! ', 'Holy shit! ', 'He DEMOLISHED him! '],
    ['{P} absolutely flattens him', '{P} puts him on his ass',
      '{P} lays him out cold', '{P} runs straight through his fucking chest'],
    ['!', ' Get the goddamn stretcher!', ' That is going to hurt in the morning!',
      ' He did not see a goddamn thing coming!', ' That was legal and it was brutal.'],
  ] },
];

/**
 * The colour man, with the gloves off.
 *
 * Same rule as the play-by-play bank: these are ADDED, and they carry the storyline tags rather
 * than play facts, so they arrive as the reaction to what the game is doing rather than as a
 * description of it.
 */
export const ADULT_COLOUR = [
  { id: 'a_qbStruggling', tags: ['qbStruggling'], parts: [
    ['He is throwing it to the wrong fucking team. ', 'Get him off the field. ',
      'That is {N} of them now. {N}! ', 'He has completely lost the plot. ',
      'Somebody take the ball off him. '],
    ['I have seen enough of this.', 'They have a backup for a reason.',
      'He is costing them the goddamn game.', 'That is not a bad day, that is {N} bad decisions.',
      'Every time he drops back I want to look away.',
      'He could not hit water falling out of a goddamn boat.'],
  ] },

  { id: 'a_receiverDrops', tags: ['receiverRedemption', 'receiverDrops'], parts: [
    ['{N} drops. ', 'That is {N} for {P}. ', '{P} again. ', 'Hands of fucking stone. '],
    ['Catch the ball. That is the whole job.',
      'They pay him a fortune to do one thing.',
      'I could catch that, and I am up here holding a hot dog.',
      'That is embarrassing for a grown man.',
      'Somebody put some goddamn glue on his hands.'],
  ] },

  { id: 'a_blowout', tags: ['blowout'], parts: [
    ['This is over. ', 'Turn it off. ', 'This has stopped being a contest. ',
      'This is a goddamn massacre. ', 'Somebody call it. '],
    ['They have quit. Look at them.',
      'I would want my money back.',
      'That is professional football, apparently.',
      'Get the buses running.',
      'Whoever is in charge over there is having a rotten afternoon.',
      'This is the worst fucking thing I have watched all season.'],
  ] },

  { id: 'a_defensiveDominance', tags: ['defensiveDominance'], parts: [
    ['That defense is eating them alive. ', 'They cannot block anybody. ',
      'This is getting nasty. ', 'They are being physically bullied. '],
    ['Somebody is going to get hurt out there.',
      'That offensive line is a goddamn turnstile.',
      'They have no answer. None.',
      'It is men against boys and it is not close.',
      'I almost feel sorry for the poor bastards.'],
  ] },

  { id: 'a_givingItAway', tags: ['turnoverDisaster', 'givingItAway'], parts: [
    ['{N} giveaways. ', 'They keep handing it over. ', 'That is {N} now. ',
      'They are giving the fucking thing away. '],
    ['You cannot win a game doing that.',
      'It is like they are trying to lose.',
      'That is not football, that is charity.',
      'Somebody in that huddle has to say something.',
      'Hold onto the goddamn ball. It is not complicated.'],
  ] },

  { id: 'a_comeback', tags: ['comeback'], parts: [
    ['Where the fuck did THIS come from? ', 'Nobody gave them a goddamn prayer. ',
      'This is a completely different football team. ', 'Somebody flipped a switch. '],
    ['Twenty minutes ago this was finished.',
      'I had written them off. I was wrong, and I am happy about it.',
      'You would not know it was the same goddamn afternoon.',
      'This place has gone absolutely nuts.',
      'They were dead and buried and now look at it.'],
  ] },

  { id: 'a_collapse', tags: ['collapse'], parts: [
    ['They had this in a goddamn box. ', 'They had a {N}-point lead! ', 'This was comfortable! ',
      'How the fuck do you lose this? '],
    ['And they have thrown it all away.',
      'Somebody on that sideline needs to do something.',
      'They have stopped playing and started praying.',
      'This is a choke, and everybody watching knows it.',
      'That is going to haunt them all goddamn winter.'],
  ] },

  { id: 'a_nailbiter', tags: ['nailbiter', 'lateDrama'], parts: [
    ['I cannot watch this. ', 'My heart cannot take this. ', 'This is unbearable. ',
      'Oh, this is torture. '],
    ['One play. One fucking play decides it.',
      'Somebody is going to be a hero and somebody is going to be sick.',
      'I have aged ten years in this quarter.',
      'Whoever loses this does not sleep tonight.',
      'This is why we put up with all the other crap.'],
  ] },

  { id: 'a_overtime', tags: ['overtime'], parts: [
    ['Overtime, baby. ', 'Free fucking football. ', 'Nobody is going home yet. ', 'My bladder was not ready for this. '],
    ['One fuck-up and it is over.', 'Somebody is about to be a hero or a goddamn punchline.',
      'I have never been this stressed and I have been divorced twice.',
      'Whoever blows this is never buying a beer in this town again.',
      'Every snap could be the last one, and I am shitting myself.'],
  ] },

  { id: 'a_enforcer', tags: ['enforcer', 'bigHitter'], parts: [
    ['{P} is out there hunting. ', '{P} has hurt somebody today. ',
      'Somebody warn them about {P}. '],
    ['He is not tackling people, he is punishing them.',
      'Every one of those hurt like hell.',
      'They are starting to hear fucking footsteps.',
      'I would not go across the middle for a pension.',
      'That poor bastard did not deserve that.'],
  ] },

  { id: 'a_fourthDown', tags: ['fourthDownAggression'], parts: [
    ['They are going for it! ', 'Balls of steel on that sideline. ',
      'No punt team. They want it. '],
    ['I love it. Absolutely love it.',
      'That is either genius or he is out of a goddamn job.',
      'You do not win anything punting.',
      'Somebody in that booth has some nerve.'],
  ] },

  // Season storylines, in the same register. These only reach a career game.
  { id: 'a_blitzBowl', tags: ['blitzBowl'], parts: [
    ['This is the one. ', 'Everything all fucking year has been for this. ',
      'Nobody plays again after tonight. '],
    ['One of these two goes home with nothing at all.',
      'A whole goddamn season, and it comes down to this.',
      'Whoever loses this thinks about it for the rest of their life.',
      'You do not get many of these. Do not waste it.'],
  ] },

  { id: 'a_playoffGame', tags: ['playoffGame'], parts: [
    ['Win or go home now. ', 'No second chances. ', 'One of these teams is finished tonight. '],
    ['The loser cleans out their fucking locker tomorrow.',
      'You can play badly in September. Not today.',
      'Everything they did all year was to get in this building.',
      'Somebody is getting their season ended in about two hours.'],
  ] },

  { id: 'a_coldStreak', tags: ['coldStreak'], parts: [
    ['{N} straight defeats. ', 'They cannot buy a goddamn win. ', 'They come in at {REC}. '],
    ['Somebody has to stop the bleeding.',
      'Losing gets to be a habit and they are deep in it.',
      'That locker room must be a miserable goddamn place.',
      'This has stopped being a slump and started being a problem.'],
  ] },

  { id: 'a_recordBroken', tags: ['recordBroken'], parts: [
    ['HOLY SHIT, THAT IS THE RECORD! ', 'ARE YOU FUCKING KIDDING ME! ', 'HISTORY, GODDAMN IT! '],
    ['{P} has the {SCOPE} record for {WHAT}. ', '{P} just kicked {WHO} out of the {SCOPE} record for {WHAT}. '],
    ['{COUNT} of the fucking things. Nobody has ever had more.', '{WHO} can kiss that one goodbye.',
      'Buy that man every damn drink in this city.', 'I have goosebumps on my ass.'],
  ] },
  { id: 'a_milestone', tags: ['milestone'], parts: [
    ['Hell yes! ', 'Give the man a damn drink! ', 'How about that shit! '],
    ['{COUNT} career {WHAT} for {P}. ', '{P} just hit {COUNT} career {WHAT}. '],
    ['I have not done {COUNT} of any goddamn thing.', 'And he is still pissed off about the ones he missed.',
      'Somebody steal that ball for him before the referee does something stupid with it.'],
  ] },
  { id: 'a_recordClimb', tags: ['recordClimb'], parts: [
    ['{P} just went right the hell past {WHO}. ', 'Get out of the damn way, {WHO}. '],
    ['That is {PLACE} all time in {WHAT}. All fucking time.', '{COUNT} career {WHAT}. {PLACE} on the whole goddamn list.'],
  ] },
  { id: 'a_lastSeason', tags: ['lastSeason', 'veteran'], parts: [
    ['{P} is {AGE} goddamn years old. ', '{SEASONS} years of this shit for {P}. '],
    ['And he is still kicking the crap out of children.', 'My knees hurt just watching the old bastard.',
      'I have boots younger than him and the boots are fucked.'],
  ] },

  { id: 'a_rookie', tags: ['rookie'], parts: [
    ['{P} is a goddamn rookie. ', 'This time last year {P} was eating dorm food at {COLLEGE}. ',
      'Pick number {N} in the draft, {P}. '],
    ['Nobody told him he is supposed to be shit at this for a year.',
      'And every team that passed on him looks like a pack of assholes.',
      'The kid has balls, I will give him that.',
      'Welcome to the league, kid. It fucking hurts here.'],
  ] },

  { id: 'a_onTheBubble', tags: ['onTheBubble'], parts: [
    ['They are playing for their fucking season here. ', '{N} games left and they are on the bubble. ',
      'At {REC}, they cannot afford this. '],
    ['Lose this and they can start booking their holidays.',
      'This is the sort of afternoon a season dies on.',
      'They have run out of road to make it up later.',
      'Every one of these is a playoff game to them now.'],
  ] },

  { id: 'a_hotStreak', tags: ['hotStreak'], parts: [
    ['{N} in a row. ', 'Nobody wants to see these bastards right now. ',
      'They are {REC} and playing like it. '],
    ['They have found something and it is goddamn frightening.',
      'A month ago nobody was talking about them.',
      'That is a team that believes it.',
      'Whatever they are doing, it is working.'],
  ] },

  { id: 'a_qbRedemption', tags: ['qbRedemption'], parts: [
    ['Whatever they said to him at the break, bottle the fucking stuff. ',
      'He threw {N} to the other team early and you would never know. ',
      'That is a quarterback who has forgotten his own first quarter. '],
    ['He has not missed since.',
      'Good for him. He was getting slaughtered out there.',
      'That takes a short memory and a thick fucking skin.',
      'An hour ago they wanted him benched.'],
  ] },

  { id: 'a_repeatedTargeting', tags: ['repeatedTargeting'], parts: [
    ['It is {P} again. ', 'That is {N} times to {P} now. ', 'They keep going back to {P}. ',
      'Same man, same fucking result. '],
    ['That defense has to have noticed by now, surely.',
      'Somebody put a body on him, for God\'s sake.',
      'They are not even hiding it any more.',
      'You could set your watch by this and they still cannot stop it.',
      'It is the same goddamn play and it keeps working.'],
  ] },

  { id: 'a_runnerUnstoppable', tags: ['runnerUnstoppable'], parts: [
    ['They cannot get {P} on the ground. ', '{P} is running through them. ',
      'Nobody wants to tackle {P}. '],
    ['They are bouncing off him like children.',
      'That is a hell of a runner having a hell of a day.',
      'Somebody has to wrap him up. Nobody fucking well will.',
      'He is running angry and they have no answer.'],
  ] },

  { id: 'a_passRusherDominant', tags: ['passRusherDominant'], parts: [
    ['{P} has lived in that backfield all day. ', 'That is {N} for {P}. ',
      'They still have not blocked {P}. '],
    ['Somebody put a hand on him, for the love of God.',
      'He is walking through that line like it is a turnstile.',
      'That poor quarterback is going to feel this tomorrow.',
      'It is the same fucking thing every snap.'],
  ] },

  { id: 'a_injuryOut', tags: ['injuryOut'], parts: [
    ['Oh shit. {P} is not walking off. ', 'Fuck me, that is {P} on the cart. ', 'Jesus Christ, look at {P}. '],
    ['He is done for the day.', 'That poor son of a bitch is finished.', 'Now the backup plays, and the backup is ass.',
      'Somebody on that bench just shit himself, because he is in.'],
  ] },

  { id: 'a_injuryBad', tags: ['injuryBad'], parts: [
    ['Oh, that looks bad. ', 'He is not getting up. ', 'That is a nasty one. '],
    ['Poor bastard. That is his day finished.',
      'You never want to see that, whoever it is.',
      'That is a hell of a way to lose somebody.',
      'They are going to miss him badly.'],
  ] },

  { id: 'a_lastWeek', tags: ['lastWeek', 'topOfTable', 'titleDrought', 'ownsThem'], parts: [
    ['This is worth something. ', 'Do not let anybody tell you this is a dead game. ',
      'There is a hell of a lot riding on this. '],
    ['Somebody is going home very unhappy.',
      'You can feel it in this place.',
      'This is the sort of afternoon people remember.',
      'A whole fucking season leans on games like this.'],
  ] },

  { id: 'a_general', tags: ['shootout', 'defensiveBattle', 'scoringRun', 'surging'], parts: [
    ['Well, ', 'Right, ', 'Honestly, ', 'I tell you what, '],
    ['this is a hell of a football game.',
      'somebody has to make a goddamn play here.',
      'I do not know what I am watching any more.',
      'both of these teams are giving me a headache.',
      'that is the kind of football that gets people fired.',
      'this is the best goddamn thing on television right now.'],
  ] },
];
