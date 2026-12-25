import { BOOT_CALLS } from './boottalk.js';
import { JINX_CALLS } from './jinxtalk.js';
import { MORE, MORE_FLOW } from './morecalls.js';
import { MANY, MANY_FLOW } from './manycalls.js';
import { WEATHER_CALLS, DAY_CALLS, SKY_CALLS } from './weathertalk.js';
import { CROWD_CALLS } from './crowdcalls.js';

/**
 * WHAT THE BOOTH SAYS WHILE THE GAME IS HAPPENING. Data, not code: `game/announcer.js` picks from it.
 *
 * A call is `{ by, lines, salty, odds, answer, saltyAnswer }`. `lines` is a list of VARIANTS:
 *   'a sentence'                       said as written
 *   [[...], [...]]                     SEGMENTS, one alternative from each, joined
 *   { when: 'long pass', say: <either> }  only when all those tags are true ('!late' = not late)
 *
 * SLOTS, filled from what really happened. An alternative whose slot has no fact behind it is never
 * picked, so nobody can say "him" to a name that is not there, and no line needs a fallback:
 *   {P} the man it is about   {D} who hit or covered him   {QB} the passer   {N} his number
 *   {T} his team   {F} the other team   {G} "six yards"   {GN} "six"   {SPOT} "the 34", "midfield"
 *   {DD} "second and four"   {TOGO} "four"   {SC} "14 to 7"   {YD} a yard line he is crossing
 *   {MATE} whoever is in the other chair, by the name his partner uses
 *
 * TAGS: loss none short mid long huge (the gain) · first stop (the sticks) · run pass kick ·
 *   rain snow indoors (the weather) · loud hush (the crowd) · d1 d2 d3 d4 · close blowout late early ahead behind tied · redzone backed · sideline · named
 *
 * WRITING ONE: every combination has to be a sentence. Say it out loud. American, never British.
 * Salty lines are written at full strength; `tone()` in data/salt.js softens them for lower levels.
 * Profanity yes, slurs never, in either column.
 */
export const CALLS = {
  // --- kicking off -----------------------------------------------------------------------------
  kickoff: {
    lines: [
      [['Here we go! ', 'And away we go! ', '', ''], ['{F} to kick, {T} to receive.', '{T} are back deep to return it.', 'Kick is up, and {T} will bring it out.', 'It is a high one. {T} are waiting on it.']],
      { when: 'early', say: ['We are underway!', 'Toe meets leather, and we have got a football game!', 'There is the kick, and we are off and running!'] },
      { when: 'close late', say: ['Every one of these matters now. Here is the kick.', 'The kick is away, and nobody in here is sitting down.'] },
      { when: 'blowout', say: ['Another kickoff. That leg is getting a workout.', 'They will kick it again. We are wearing a groove in that tee.'] },
      { when: '!early', say: ['{SC}, and here comes the kick.', 'So it is {SC}. {F} kick it away.'] },
    ],
    salty: [
      ['Here we fucking go!', 'Boot the fucking thing!', 'Kick it to the moon, you beautiful bastard!', 'Somebody hit somebody! Here is the kick!', 'Let us have some goddamn football!'],
      { when: '!early', say: ['{SC}. Kick the goddamn ball.', 'Here we go again. {SC}, and I need another beer.'] },
    ],
  },
  fielded: {
    lines: [
      ['{P} has it, and here he comes.', '{P} takes it on the run.', 'Fielded by {P}.', '{P} will bring it out.', '{P} looks for a seam.', 'Here comes {P}.'],
    ],
    salty: [['{P} has it. Run, you bastard!', '{P} brings the damn thing out.', 'Here comes {P}, and he is pissed off about something.']],
  },
  returned: {
    lines: [
      [['{P} brings it out to {SPOT}', '{P} gets it to {SPOT}', 'Returned to {SPOT}', '{D} gets {P} down at {SPOT}', '{D} makes the stop at {SPOT}'], ['.', '.', ', and {T} go to work from there.', '. {T} will start there.']],
      { when: 'long', say: ['A good one from {P}. {T} set up shop at {SPOT}.', '{P} gives them a short field. They start at {SPOT}.'] },
    ],
    salty: [['{D} finally puts {P} on his ass at {SPOT}.', '{P} gets lit up at {SPOT}. {T} ball.', 'All the way out to {SPOT}, and the coverage team is a goddamn mess.']],
  },
  bigreturn: {
    lines: [
      [['Look at {P} go! ', '{P} found a crease! ', 'Oh, he has some room! '], ['All the way out to {SPOT}!', 'He flips the field!', 'They finally get him at {SPOT}!', 'What a return!']],
    ],
    salty: [[['Look at that son of a bitch go! ', 'Holy shit, {P}! ', '{P} ran through the whole fucking unit! '], ['All the way to {SPOT}!', 'Where the fuck was the coverage?!', 'Somebody tackle him, for God\'s sake!']]],
    odds: 0.6,
    answer: ['Stay in your lane. That is the first thing they teach you, and nobody listens.', 'That coverage team is going to be running laps on Tuesday.', 'Somebody got nosy and left the back door open.'],
    saltyAnswer: ['They had one job. One fucking job.', 'Cut the whole goddamn coverage team. Leave them at the airport.'],
  },

  // --- scores ----------------------------------------------------------------------------------
  touchdown: {
    lines: [
      { when: 'run', say: [['TOUCHDOWN, {T}! ', '{P} is IN! TOUCHDOWN! ', '{P} takes it in! TOUCHDOWN! '], ['{G}, and six points!', 'He just would not be denied!', '{P}, from {GN} out!', 'They blocked it up, and he did the rest!', '{F} never got him on the ground!']] },
      { when: 'pass', say: [['TOUCHDOWN! ', 'TOUCHDOWN, {T}! ', 'That is SIX! '], ['{QB} to {P}!', '{QB} finds {P}, and {P} does the rest!', '{P} hauls it in and takes it home!', '{QB} put it right where he wanted it!', '{G}, {QB} to {P}!']] },
      { when: 'huge', say: [['He is GONE! ', 'Nobody is going to catch {P}! ', 'Say goodnight! '], ['TOUCHDOWN! {G}!', '{G} for the score!', 'All the way! TOUCHDOWN, {T}!']] },
      { when: 'redzone short', say: ['{P} punches it in! TOUCHDOWN!', 'They pound it in from right there! {P} with the score!', 'Tough yards, and {P} got every one of them! TOUCHDOWN!'] },
      { when: 'late close', say: ['TOUCHDOWN, {T}! {P}! With the game on the line!', '{P} is in the end zone, and this place has lost its mind!', 'OH, WHAT A TIME TO DO IT! TOUCHDOWN, {P}!'] },
      { when: 'blowout ahead', say: ['And {P} piles on! TOUCHDOWN, {T}!', 'Another one! {P}! They just keep coming!'] },
      { when: 'blowout behind', say: ['{P} gets one back for {T}! TOUCHDOWN!', 'TOUCHDOWN, {P}! It is a start.'] },
    ],
    salty: [
      [['TOUCHDOWN, MOTHERFUCKER! ', 'FUCKING TOUCHDOWN! ', 'HOLY SHIT, {P} IS IN! ', 'SIX FUCKING POINTS! ', 'TOUCHDOWN, {P}, YOU BEAUTIFUL BASTARD! '], ['Nobody laid a fucking finger on him!', 'Right through the middle of those clowns!', 'Put that on the goddamn poster!', '{T} are taking their lunch money!', '{F} can kiss his ass!']],
      { when: 'pass', say: [['OH, THAT IS FUCKING BEAUTIFUL! ', 'ARE YOU SHITTING ME?! '], ['{QB} to {P} for six!', '{QB} dropped it in his goddamn lap! Touchdown!', '{P} was so open it was embarrassing!']] },
      { when: 'huge', say: ['{P} IS FUCKING GONE! {G}! TOUCHDOWN!', '{G}! {P} left the whole goddamn defense in his exhaust! TOUCHDOWN!'] },
    ],
    odds: 0.85,
    answer: [
      ['The {F} could not guard a parking space.', 'Put that man in a museum.', 'That was rude, and I loved it.', 'I have seen tackling dummies put up more fight.', 'Somebody was supposed to have him. I would love to know who.', 'You draw that up on a napkin and it never works. It just worked.', 'They saw it coming and it did not matter.'],
      { when: 'pass', say: ['{MATE}, that corner is still looking for him.', 'That throw had a zip code on it.', '{QB} looked the safety off. That is the whole play, right there.', 'You cannot let {P} get behind you. That is page one.'] },
      { when: 'run', say: ['Go buy that offensive line a steak.', 'He ran through three arm tackles, {MATE}. Arm tackles are just hugs.', 'That hole was so big I could have scored.', 'Watch the left side of that line. They moved people against their will.'] },
      { when: 'huge', say: ['He is still running, {MATE}. He is in the parking lot.', 'I got winded watching that.', 'One man out of position, and that is what it costs you.'] },
      { when: 'late', say: ['That one is going to leave a mark. They feel that on the other sideline.', 'You find out who wants it. {P} wants it.'] },
    ],
    saltyAnswer: [
      ['The {F} could not guard a fucking parking space.', 'I have seen traffic cones with more fight in them.', 'Somebody is getting their ass chewed for that.', 'That was fucking filthy, and I loved it.', 'Fire the defensive coordinator. Into the sun.', 'They just stood there with their thumbs up their asses.', 'My bartender could have covered him, and my bartender has one good knee.'],
      { when: 'run', say: ['They ran it right up their ass, {MATE}.', 'That line just bullied the shit out of grown men.'] },
      { when: 'pass', say: ['That corner got absolutely fucking cooked.', '{P} left that poor bastard in a different zip code.'] },
    ],
  },
  pickSix: {
    lines: [['PICK SIX! {P} takes it all the way back!', '{P} has it, and {P} is GONE! PICK SIX!', 'He caught it on the run and nobody is there! TOUCHDOWN, {T}! The other way!']],
    salty: [['PICK SIX! Holy shit, {P} took it all the fucking way!', '{P} stole it and kept running, the son of a bitch! SIX!', 'PICK SIX! {QB} should be fucking ashamed of himself!']],
    odds: 0.9,
    answer: ['That is a fourteen-point swing, {MATE}. He might as well have mailed it.', 'Oh, that is the long walk back to the bench.', 'Throw it to your own team, son.', '{P} was standing there like he was waiting on a bus.'],
    saltyAnswer: ['Bench him. Bench his ass right now.', 'Throw it to your own fucking team, son.', 'He gift-wrapped that piece of shit and put a bow on it.'],
  },
  scoopSix: {
    lines: [['SCOOP AND SCORE! {P} picks it up and he is GONE!', '{P} scoops it, and there is nobody home! TOUCHDOWN!', 'It is six the other way! {P} never broke stride!']],
    salty: [['SCOOP AND FUCKING SCORE! {P}!', '{P} PICKED THAT SHIT UP AND HE IS GONE! TOUCHDOWN!', 'FUMBLE, AND IT IS SIX THE OTHER FUCKING WAY!']],
    odds: 0.8,
    answer: ['One bad bounce, and there goes your whole afternoon.', 'You had one job, and it was holding a football.', 'That is what falling on it does not get you. Good for {P}.'],
    saltyAnswer: ['He handed them six points like a dumbass.', 'Cut him. Cut him at the fucking bus.'],
  },
  safety: {
    lines: [['SAFETY! They got him in the end zone!', 'He is down in his own end zone! That is two points!', 'SAFETY! Two points, and they get the ball back!']],
    salty: [['SAFETY! Oh, what a fucking disaster!', 'They got his ass in the end zone! SAFETY!', 'SAFETY! How the fuck does that happen?!']],
    odds: 0.75,
    answer: ['You get backed up like that, you get the ball OUT.', 'Two points and the ball. That is the worst trade in football.', 'I have been tackled in my own end zone. You do not come back to the same locker room.'],
    saltyAnswer: ['You cannot do that shit back there.', 'He had the whole goddamn field in front of him, and he went backwards.'],
  },
  fgGood: {
    lines: [[['It is up, and it is GOOD! ', 'He got all of it! It is GOOD! ', 'Right down the middle! ', 'Good from {KD}! '], ['Three for {T}.', '{SC} now.', 'Put three on the board.', 'That makes it {SC}.']],
      { when: 'late close', say: ['IT IS GOOD! Oh, he has ice water in his veins! {SC}!', 'He NAILS it! With everybody in the building standing! {SC}!'] }],
    salty: [[['IT IS GOOD! ', 'Right through the fucking uprights! ', 'He drills the shit out of it! '], ['{SC}!', 'Never in fucking doubt!', 'Three points for {T}!']]],
    odds: 0.45,
    answer: ['Money.', 'Take the points. You never apologize for points.', 'You stall out down there, you at least walk away with something.', 'Kickers are strange people. That one is good at it.'],
    saltyAnswer: ['Money. Fucking money.', 'Three points and nobody got hit. What a waste of a play.', 'Hell, I will take a kicker who makes them. Most of them cry.'],
  },
  fgMiss: {
    lines: [[['NO GOOD! ', 'He missed it! ', 'It is WIDE! '], ['It never had a chance from {KD}.', 'He pushed it, and he knew it right away.', '{T} come away with nothing.', 'And it stays {SC}.']]],
    salty: [[['NO GOOD! ', 'He shanked the fucking thing! ', 'WIDE, for fuck\'s sake! '], ['That is his only goddamn job!', 'He hooked that like a drunk at a driving range!', '{T} get jack shit!']]],
    odds: 0.7,
    answer: ['My grandmother makes that. In slippers.', 'All that work to get down there, and that is what you get.', 'That is a lonely walk to the bench. Nobody is going to sit next to him.'],
    saltyAnswer: ['My dead grandmother makes that.', 'Leave his ass at the airport.', 'Kickers are fucking useless, and I will say it to their faces.'],
  },
  fgBlocked: {
    lines: [['BLOCKED! They got a hand on it!', 'It is BLOCKED! He took too long with it!', 'Swatted out of the air! That never got to the line!']],
    salty: [['BLOCKED! Swatted that shit out of the sky!', 'Got a fucking hand on it! BLOCKED!']],
    odds: 0.6,
    answer: ['You cannot stand there admiring it.', 'Somebody up front decided he was done blocking.', 'I love a blocked kick. It is like finding twenty dollars.'],
    saltyAnswer: ['Kick the fucking ball, man. They are not going to wait on you.', 'Somebody got shoved right on his ass up front.'],
  },
  doink: {
    lines: [['DOINK! Off the upright!', 'Oh! He hit the post!', 'CLANG! Which way does it go?!', 'It is off the iron!']],
    salty: [['DOINK! Off the fucking post!', 'CLANG! Oh, shit, which way does it go?!']],
    odds: 0.4,
    answer: ['You could hear that in the parking lot.', 'You could not hit that post if you were trying.'],
    saltyAnswer: ['They heard that in the next fucking county.'],
  },
  patGood: {
    lines: [['The kick is good.', 'Extra point is good. {SC}.', 'Tack on one. {SC}.', 'Right down the middle. It is {SC}.', 'He adds the extra point.', 'And that makes it {SC}.']],
    salty: [['It is good. {SC}. Big deal.', 'Extra point is good, hooray for the goddamn kicker.', '{SC}. Somebody get him a sticker.']],
  },
  patMiss: {
    lines: [['He MISSED the extra point! Oh my!', 'NO GOOD! He missed the easy one! It stays {SC}.']],
    salty: [['He missed a fucking extra point!', 'NO GOOD! From THERE! Jesus Christ!']],
    odds: 0.8,
    answer: ['Remember that one. That is going to come back around.', 'The holder is not even making eye contact.'],
    saltyAnswer: ['How the fuck do you miss that?', 'He is walking home. I would make him walk home.'],
  },

  // --- the ordinary whistle: who, how far, who stopped him, what that makes it ----------------
  tackle: {
    lines: [
      { when: 'none', say: ['{D} is right there. No gain.', 'Nothing doing. {D} makes the stop.', '{P} gets back to the line and that is about it.', 'No room at all for {P}.', '{D} plugs it up. Nothing there.', 'They call it no gain.'] },
      { when: 'short', say: [['{P} for {GN}. ', 'A gain of {GN}. ', '{P} grinds out {GN}. ', 'Maybe {GN} for {P}. '], ['{D} on the tackle.', '{D} there to meet him.', '', '', '{D} had him the whole way.']] },
      { when: 'mid', say: [['{P} picks up {GN}', '{P} gets {GN}', 'A nice little gain of {GN} for {P}', '{GN} more for {P}', 'Good for {G}'], [' before {D} gets him down.', ' out to {SPOT}.', '.', ', and {D} makes the tackle.', '. They will take that all day.']] },
      { when: 'long', say: [['{G} for {P}', '{P} rips off {G}', '{P} gets out to {SPOT}', 'A big gain of {GN}', '{D} finally drags {P} down after {G}'], ['!', '!', ', and that defense is on its heels!']] },
      { when: 'huge', say: [['{G}! ', 'All the way to {SPOT}! ', 'What a play! '], ['{D} saves a touchdown!', '{P} flips the field!', '{P} almost took that to the house!', 'They needed somebody to make a play, and {P} made one!']] },
      { when: 'first !long !huge', say: [['{P} moves the chains', '{P} gets enough for the first down', 'First down, {P}', '{P} has the first', 'That is a first down for {T}'], [', out to {SPOT}.', '.', '. {G} on the play.']] },
      { when: 'first d3', say: ['{P} gets it! They convert on third down!', 'Third down, and {P} keeps the drive alive!', 'They needed {TOGO} and {P} got {GN}. First down!'] },
      { when: 'first d4', say: ['THEY GOT IT! {P} converts on fourth down!', 'Fourth down, and {P} moves the chains! What a call!'] },
      { when: 'stop d3', say: ['{D} stops him short! That brings up fourth down.', '{P} is short of the sticks. {D} was not having it.', 'They needed {TOGO}. They got {GN}. Fourth down.'] },
      { when: 'stop d4', say: ['STOPPED! {D} gets him short, and it goes over on downs!', 'He did NOT get there! {F} ball!'] },
      { when: 'pass mid', say: ['{QB} to {P} for {GN}.', 'Complete to {P}, {G}, and {D} is there on the tackle.', '{QB} takes what they give him. {G}.', 'That is {GN} on the catch by {P}.'] },
      { when: 'pass short', say: ['A little dump-off to {P}, good for {GN}.', '{P} makes the catch, and {D} is right on him.', 'Short one to {P}. {G}.'] },
      { when: 'pass long', say: ['{QB} hits {P} for {GN}!', '{P} makes the grab and picks up {G}!', '{QB} and {P}, connecting for {G}!'] },
      { when: 'redzone !stop', say: ['{P} is down at {SPOT}. They are knocking on the door.', 'Down to {SPOT}. {F} had better dig in.'] },
    ],
    salty: [
      { when: 'none', say: ['{D} buried his ass. No gain.', '{P} got jack shit.', 'No gain, and {D} let him know about it.'] },
      { when: 'short', say: [['{P} gets {GN}', '{GN} for {P}', '{P} scrapes out {GN}'], [' and a mouthful of dirt.', ' before {D} drags his ass down.', ', and {D} made him pay for every damn inch.', '. Hell of an effort for not much.']] },
      { when: 'mid', say: [['{P} takes {GN} right down their throat.', '{G}, and it took half the goddamn defense to stop him.', '{D} finally gets the son of a bitch down after {GN}.', '{P} for {GN}. That will do, damn it.']] },
      { when: 'long', say: ['{G}! Tackle the bastard already!', '{P} for {GN}, and nobody could get a fucking hand on him!', 'Holy shit, {G} before {D} caught up with him!'] },
      { when: 'huge', say: ['{G}! {P} is a goddamn freight train!', 'Holy shit, {P}! {G}, and {D} saved their asses!'] },
      { when: 'first', say: ['{P} moves the fucking chains!', 'First down, {T}. {F} cannot stop a goddamn thing.', 'That is a first down, and {P} earned that shit.'] },
      { when: 'stop', say: ['{D} says no fucking way! Short!', '{P} came up short. Shit!', 'Not enough! {D} stuffed him like a goddamn turkey!'] },
    ],
    odds: 0.32,
    answer: [
      { when: 'none', say: ['{D} read that before they broke the huddle.', 'You cannot run at {D}. They ran at {D}.', 'Nobody moved anybody up front.'] },
      { when: 'short', say: ['That is a tough way to make a living.', '{D} is going to be sore tomorrow. So is he.', 'Three yards and a cloud of dust, minus some of the yards.', 'Good stick by {D}.'] },
      { when: 'mid', say: ['Keep doing that, and you keep the ball.', 'You get that on first down, the whole playbook is open.', 'That is winning football. Nobody makes a poster of it.', 'He got north and south. I love a man who gets north and south.'] },
      { when: 'long', say: ['Somebody took a bad angle on that.', 'That is a missed tackle, and then it is another missed tackle.', '{P} saw that before it opened up, {MATE}.'] },
      { when: 'huge', say: ['Where was the safety? Seriously. Where was he?', 'That is how you wake up a sideline.', 'One missed tackle, and there goes the neighborhood.'] },
      { when: 'first', say: ['Every time you think you have them stopped.', 'That defense wanted off the field. They are not getting off the field.', 'They needed that one. You could feel it.'] },
      { when: 'stop', say: ['He was a yard short, and I bet he knows which yard.', 'That is a big-time stop. {D} just earned his supper.', 'You run your route past the sticks. PAST the sticks.'] },
      { when: 'pass', say: ['Nice ball. He put it where only his guy could get it.', 'They are playing way off him. He will take that every time.'] },
    ],
    saltyAnswer: [
      { when: 'none', say: ['That line got its ass kicked.', 'What a shit call that was.'] },
      { when: 'short', say: ['{D} hits like he is mad at his landlord. God damn.', 'That had to hurt like hell for almost nothing.'] },
      { when: 'long', say: ['Wrap up! Jesus Christ, wrap UP!', 'They tackled that man like they owed him money.'] },
      { when: 'first', say: ['Get off the goddamn field, {F}!', 'That defense is gassed. They look like shit.'] },
      { when: 'stop', say: ['Hell yes! That is defense!', 'That is a grown-ass man making a play.'] },
    ],
  },
  sideline: {
    lines: [[['{P} steps out at {SPOT}', '{P} gets out of bounds', 'Out of bounds at {SPOT}', '{P} runs out of room at {SPOT}'], ['. Gain of {GN}.', ', and that stops the clock.', '.']],
      { when: 'first', say: ['{P} gets the first down and steps out of bounds.', '{P} is out at {SPOT}, with enough for the first.'] }],
    salty: [['{P} steps out. Take the damn hit, son!', '{P} gets his ass out of bounds at {SPOT}.']],
    odds: 0.2,
    answer: ['Smart. There is no trophy for getting hit.', 'I never ran out of bounds in my life. That is why I walk like this.'],
    saltyAnswer: ['Turn it upfield and hit somebody! Hell!'],
  },
  stuffed: {
    lines: [[['{D} blows it up! ', '{D} is in the backfield! ', 'They swallow up {P}! ', '{P} never got started! '], ['Loss of {GN}.', 'That goes backwards.', '{D} knew that play better than they did.', 'That is going to cost them {GN}.']]],
    salty: [[['{D} STUFFED his ass! ', '{P} got buried! ', 'Dead on fucking arrival! '], ['Loss of {GN}!', 'What a shit call that was!', '{D} knew it was coming. Everybody in the damn building knew!']]],
    odds: 0.5,
    answer: ['That play was doomed at the snap.', '{D} beat his man before the ball got there.', 'Whoever called that needs to go stand in the corner.', 'You leave {D} unblocked, that is what you get.'],
    saltyAnswer: ['Burn that page. Burn the whole fucking playbook.', 'Somebody missed his block so bad he should have to pay for a ticket.'],
  },
  sack: {
    lines: [[['{P} gets him! SACK! ', 'SACKED! {P} brings down {QB}! ', '{P} is home! ', '{QB} goes down! {P} got there! ', 'Down goes {QB}! '], ['Loss of {GN}.', 'He never saw him coming.', 'The pocket just caved in.', 'That is a loss of {GN}, back at {SPOT}.', '{QB} held it too long.']],
      { when: 'd3', say: ['{P} with the sack, on THIRD DOWN! What a time for it!', 'SACK! {P} ends the drive all by himself!'] }],
    salty: [[['SACKED! {P} put {QB} in the goddamn dirt! ', 'OH, {P} KILLED HIM! ', '{P} BURIED {QB}! ', '{QB} IS ON HIS ASS! '], ['Nobody blocked a fucking soul!', 'That line is a turnstile!', 'Loss of {GN}!', 'He got planted like a fucking tree!']]],
    odds: 0.6,
    answer: ['Nobody blocked ANYBODY.', '{P} was in the backfield before {QB} was.', 'That tackle is going to see {P} in his sleep.', 'Throw it away! Live to see another down!', '{QB} has to feel that. You get a clock in your head.', 'I have not seen protection that bad since my high school prom.'],
    saltyAnswer: ['Block somebody. Anybody. Fuck.', 'That offensive line is a goddamn disgrace.', '{QB} is going to be counting stars all night.', '{P} ate his lunch and then hit him with the tray.'],
  },
  incomplete: {
    lines: [['Incomplete. {QB} misses him.', '{QB} throws it away.', 'Too tall. Nobody was getting that one.', '{QB} had him and missed him.', 'That one hits the turf.', 'Incomplete, and {QB} wants that one back.', 'Off target. Bring up {ND}.', 'It falls incomplete, and it is {ND}.'],
      { when: 'd3', say: ['Incomplete, and that is fourth down.', 'He could not connect on third down.'] }],
    salty: [['What the fuck was that? Incomplete.', '{QB} threw that into the goddamn seats.', 'Nobody within ten yards of it. Jesus.', 'Miles off. {QB} needs his eyes checked, damn it.', 'Incomplete. That was a piece of shit, {QB}.']],
    odds: 0.35,
    answer: ['Row twelve had a shot at it.', 'He had a man open underneath, too.', 'Set your feet. SET YOUR FEET.', 'Two different routes and one ball. Somebody ran the wrong one.', '{QB} is throwing off his back foot, {MATE}. That is what that is.'],
    saltyAnswer: ['A hot dog vendor caught that. Give HIM the damn jersey.', 'I could have thrown that, and I have a beer in my hand.', 'Set your goddamn feet!'],
  },
  brokenUp: {
    lines: [[['Broken up by {P}! ', '{P} gets a hand on it! ', '{P} knocks it down! ', 'Batted away by {P}! '], ['', 'Great coverage.', 'He was in his hip pocket.', 'And that brings up {ND}.', 'He nearly had it himself.']]],
    salty: [['{P} says not today, motherfucker!', '{P} swatted the shit out of it!', 'Get that weak shit out of here! {P}!', '{P} knocks it down. Great goddamn coverage.']],
    odds: 0.45,
    answer: ['{P} got his head around. Half of them never get their head around.', 'He baited that throw. He wanted it.', 'That is as good as you can play it.'],
    saltyAnswer: ['Do not throw at {P}. Dumbasses keep throwing at {P}.', 'That boy is wearing him like a cheap suit. Hell of a play.'],
  },
  drop: {
    lines: [[['{P} DROPPED it! ', 'Right through {P}\'s hands! ', '{P} cannot hang on! ', 'Oh, {P} had it! '], ['That is a perfect ball from {QB}.', 'He was looking upfield before he had it.', 'He has to make that catch.', '{QB} cannot believe it.']]],
    salty: [[['CATCH THE FUCKING BALL, {P}! ', '{P} dropped the goddamn thing! ', 'Are you shitting me, {P}?! '], ['It hit him right in the hands!', 'Hands of goddamn stone!', '{QB} put it right on the money!', 'They pay him for that shit!']]],
    odds: 0.65,
    answer: ['Catch the ball. That is the whole job.', 'He is going to see that one tonight when he closes his eyes.', 'You catch it, THEN you run. In that order.', '{QB} is being very polite about that.', 'I have seen better hands on a clock.'],
    saltyAnswer: ['My grandmother catches that, and she is dead.', 'Hands like feet. Goddamn feet.', 'Cut him. Leave his bags on the curb.'],
  },
  caught: {
    lines: [['{P} has it!', 'Caught by {P}!', 'Complete to {P}!', '{P} makes the catch!', '{P} pulls it in!', 'Got it! {P}!', '{P} with the grab!', 'There is {P}!'],
      { when: 'long', say: ['{P} HAS it! Deep!', 'He hit {P} in stride!', '{P} runs under it! Caught!', 'OH, what a throw! {P}!'] }],
    salty: [['{P} hauls that fucker in!', '{P} snags the damn thing!', '{P} caught it! Go, you bastard!'],
      { when: 'long', say: ['HOLY SHIT, {P} caught it!', '{P}! Deep! Son of a bitch!'] }],
  },
  contested: {
    lines: [[['WHAT A CATCH by {P}! ', '{P} went up and TOOK it! ', '{P} rips it away! ', 'Are you kidding me?! {P}! '], ['With a man all over him!', '{D} was right there!', 'How did he hang on to that?!', 'In traffic!', '']]],
    salty: [[['HOLY SHIT, {P}! ', '{P} ripped it right out of his fucking hands! ', '{P} put his ass on a poster! '], ['That is a grown-ass man catch!', '{D} got robbed in broad goddamn daylight!', 'He wanted that shit more!']]],
    odds: 0.65,
    answer: ['{D} did everything right and still lost. That is the worst feeling in football.', 'That is not a catch, that is a robbery.', 'Fifty-fifty ball? Not when {P} is out there.', 'Strong hands. You cannot coach that.'],
    saltyAnswer: ['He took that poor bastard\'s lunch, his wallet, and his car keys.', 'That was disrespectful as hell. Show it to me again.'],
  },

  // --- hitting ----------------------------------------------------------------------------------
  bigHit: {
    lines: [[['OH! ', 'OOH! ', 'WOW! ', ''], ['{P} lays the wood', '{P} just leveled {D}', '{P} brought the hammer', '{D} got lit up by {P}', '{P} ran right through {D}', '{P} knocked {D} into next week'], ['!', '!', '! You could hear that one up here!', '! Clean as a whistle!']]],
    salty: [[['OH SHIT! ', 'JESUS CHRIST! ', 'HOLY SHIT! ', ''], ['{P} knocked the shit out of {D}', '{D} got his ass handed to him', '{P} folded {D} like a lawn chair', '{P} put {D} in the goddamn dirt', '{P} hit {D} so hard I spilled my beer'], ['!', '! You could hear that in the fucking parking lot!', '! {D} does not know what year it is!']]],
    odds: 0.6,
    answer: ['I felt that up here in the booth.', 'That is a receipt. Somebody owed him one.', '{D} is going to be a half inch shorter tomorrow.', 'Beautiful. Just beautiful.', 'That is the sound of a bad decision.', 'They are going to be icing that until Thursday.', 'You remember a hit like that. {D} will not, but you will.', '{D} is going to need a minute, and maybe a map.'],
    saltyAnswer: ['I felt that in my fucking teeth.', 'He is going to be pissing blood on Tuesday.', '{P} is an animal. Somebody check his goddamn paperwork.', 'That is what you get, dumbass.', 'Beautiful. Fucking beautiful. I may cry.'],
  },
  monsterHit: {
    lines: [[['OH MY GOODNESS! ', 'GOODNIGHT! ', 'GOOD GRIEF! ', 'CALL SOMEBODY! '], ['{P} just erased {D}!', '{P} sent {D} to another zip code!', '{D} got absolutely demolished by {P}!', '{P} hit {D} so hard the scoreboard flickered!', 'Is {D} all right?!', 'That is the hit of the year!']]],
    salty: [[['GOODNIGHT, MOTHERFUCKER! ', 'JESUS H. CHRIST! ', 'HOLY SHIT! ', 'CALL A FUCKING AMBULANCE! '], ['{P} killed him! He fucking killed him!', '{P} knocked {D} clean out of his goddamn socks!', '{D} is in a different fucking zip code!', '{P} just turned {D} into a stain!']]],
    odds: 0.95,
    answer: ['{MATE}, I think he left his soul at {SPOT}.', 'His whole family felt that one.', 'That is going on my wall. Framed.', 'That is why I retired.', 'Somebody go get his helmet. It is over there. And over there.', 'I have been in car wrecks with better manners.'],
    saltyAnswer: ['I think I just watched a man die, and I would like to see it again.', 'That was assault. That was fucking assault and I want more.', 'His mama felt that one. HER mama felt that one.', 'They are going to have to bury him in two different counties. God damn.'],
  },
  lateHit: {
    lines: [[['Oh, that was LATE! ', 'After the whistle! ', 'Hey, the play is OVER! ', 'Way after the whistle! '], ['{P} just decided he was not done!', 'And there are no flags in this league!', '{D} was already on the ground!', '{P} did not care one bit!', 'The official is looking the other way!']]],
    salty: [[['Oh, that was late as SHIT! ', 'The fucking whistle blew! ', '{P}, you ASSHOLE! '], ['He did not give a damn!', '{D} was already on his ass!', 'And there is no goddamn flag!', 'He took a free run at the poor son of a bitch!']]],
    odds: 0.85,
    answer: ['I loved every bit of it.', 'That is called finishing, {MATE}.', '{D} is going to remember that number.', 'Legal. Encouraged, even.', 'You heard a whistle. {P} heard a suggestion.', 'In some states that is a felony. Not this one.'],
    saltyAnswer: ['Fuck him. He was there.', 'He heard the whistle. He just did not give a fuck.', 'That is how you make a friend for life, asshole.', 'I would have paid the fine for that shit. Twice.'],
  },
  spinoff: {
    lines: [['{P} spins right out of it!', '{P} will not go down!', '{P} shakes him off!', 'He had him! {P} got away!', '{P} breaks the tackle!', 'Spin move! {P} is still up!']],
    salty: [['{P} spun that dumbass right around!', '{P} breaks his fucking ankles!', 'Oh, filthy! {P}!', 'He is grabbing air! {P} is still up, the slippery bastard!']],
    odds: 0.25,
    answer: ['Somebody help that man up.', 'He tackled the spot where {P} used to be.', 'Wrap UP. Your arms go AROUND him.'],
    saltyAnswer: ['He got juked out of his jock. It is still out there at {SPOT}.', 'That poor bastard needs a map.'],
  },
  fumble: {
    lines: [[['FUMBLE! ', 'THE BALL IS OUT! ', 'IT IS LOOSE! ', 'HE LOST IT! '], ['{D} knocked it loose from {P}!', '{P} coughed it up!', 'Who has it?!', '{P} never had two hands on it!', 'Everybody is diving for it!']]],
    salty: [[['FUMBLE! ', 'THE BALL IS OUT! ', 'OH, FOR FUCK\'S SAKE! ', 'SHIT! '], ['{P} dropped the goddamn ball!', '{D} knocked the shit out of him!', 'Get on the fucking ball!', 'Two hands, {P}, you dumbass!']]],
    odds: 0.7,
    answer: ['High and tight! You learn that when you are eight!', '{P} was carrying that like a loaf of bread.', 'That is the hit, {MATE}. {D} put his helmet right on the ball.', 'You do not sleep after one of those.'],
    saltyAnswer: ['Hold on to the fucking ball. It is the whole job.', 'He carries it like a goddamn lunch box.', 'Sit his ass down next to the water cooler.'],
  },
  recover: {
    lines: [[['{P} falls on it! ', '{P} has it! ', '{P} comes up with the football! ', 'It is {P} at the bottom of that pile! '], ['', '{T} ball!', '{T} have it!']]],
    salty: [[['{P} jumped on the fucker! ', '{P} came out of that pile with it! '], ['{T} ball, baby!', 'What a goddamn scramble!', 'You do not want to know what goes on in that pile!']]],
    odds: 0.3,
    answer: ['You do not want to know what goes on at the bottom of that pile.', 'I lost a contact lens and a tooth in a pile like that.'],
    saltyAnswer: ['I have been bitten in a pile like that. On the ass.'],
  },
  intercept: {
    lines: [[['INTERCEPTED! ', 'PICKED OFF! ', 'It is INTERCEPTED! ', 'OH, HE THREW IT RIGHT TO HIM! '], ['{P} has it!', '{P} jumped the route!', '{P} read {QB} the whole way!', '{P}! And {QB} cannot believe it!', '{T} have the football, and it is {P}!']]],
    salty: [[['PICKED OFF! ', 'INTERCEPTED! ', 'OH, WHAT THE FUCK, {QB}! ', 'HE THREW IT RIGHT TO THE BASTARD! '], ['{P} has it!', 'What a shit throw! {P} says thank you!', '{P} was standing right fucking there!', '{P} stole it! Son of a bitch!']]],
    odds: 0.8,
    answer: ['{QB} stared him down. Everybody in the stadium knew where that was going.', 'That is not a pass, that is a donation.', '{P} was reading his mail.', 'Eat it! Take the sack! Anything but that!', 'He never saw {P}. I saw {P}. You saw {P}.'],
    saltyAnswer: ['Throw it to your own fucking team.', 'I could have caught that, and I am drunk.', 'Sit his ass down.', '{QB} just shit the bed, {MATE}. No nicer way to put it.'],
  },
  pickReturn: {
    lines: [['{D} gets him down, and {T} take over at {SPOT}.', '{P} brings it back to {SPOT}. {T} ball.', '{T} will take over at {SPOT}.']],
    salty: [['{T} ball at {SPOT}, and {F} want to throw up.', '{D} finally gets him down. {T} ball. What a mess.']],
  },
  onFire: {
    lines: [['{P} is ON FIRE!', 'That is three in a row! {P} is ON FIRE!', 'Somebody call the fire department! {P} is lit up!', 'You cannot stop {P} right now! He is ON FIRE!']],
    salty: [['{P} is ON FUCKING FIRE!', 'Somebody get a goddamn extinguisher! {P} is ON FIRE!', 'LIGHT THAT MOTHERFUCKER UP! {P} is ON FIRE!']],
    odds: 0.75,
    answer: ['Do not throw at him. Do not run at him. Do not even look at him.', '{P} is cooking out there. I can smell it.', 'I had a day like that once. In a dream.'],
    saltyAnswer: ['Get the hell out of his way.', 'He is cooking, and {F} are the goddamn groceries.'],
  },
  fireOut: {
    lines: [['And that cools {P} off.', 'That puts the fire out on {P}.', '{P} had it going there for a while.']],
    salty: [['Well, shit. {P} is back to normal.', 'Somebody pissed on that fire. {P} is back to being ordinary.']],
  },

  // --- odds and ends ----------------------------------------------------------------------------
  pitch: {
    lines: [['{P} pitches it!', 'He flips it back!', 'A pitch! They are getting creative!', '{P} gets rid of it!']],
    salty: [['{P} pitches the fucking thing!', 'He flips it! You mad bastard!']],
  },
  pitchLoose: {
    lines: [['The pitch is on the ground!', 'That pitch is loose! Anybody\'s ball!', 'Nobody caught it! It is rolling around out there!']],
    salty: [['The pitch is LOOSE! Oh, fuck!', 'He botched the goddamn pitch!']],
    odds: 0.6,
    answer: ['Who was that for? NOBODY!', 'You get cute, you get punished.'],
    saltyAnswer: ['Who the fuck was that for?'],
  },
  punt: {
    lines: [['{T} will punt it away.', '{T} send out the punt team.', 'They have seen enough. {T} to kick it.', '{T} will play for field position.', 'Fourth down, and discretion wins.']],
    salty: [['Punt. Booooring. God damn it, {T}.', '{T} punt. Grow a pair!', 'They kick it away like a bunch of damn cowards.']],
    odds: 0.45,
    answer: ['I never saw a punt I liked.', 'The punter gets paid too, I guess.', 'You know who never got a parade? The punt team.'],
    saltyAnswer: ['Punting is quitting. I will die on that hill, damn it.', 'Nobody ever got laid because of a punt.'],
  },
  turnoverOnDowns: {
    lines: [['Turnover on downs! {F} take over at {SPOT}.', 'They went for it, and they come up empty. {F} ball.', 'It goes over on downs, and that defense is fired up!']],
    salty: [['Turnover on downs! {T} got jack shit!', 'They went for it and got a big handful of nothing. {F} ball, damn it!']],
    odds: 0.6,
    answer: ['I like the guts. I did not care for the play.', 'You go for it, you live with it.', 'Four downs and nothing to show for it but grass stains.'],
    saltyAnswer: ['Whose bright fucking idea was that?', 'Big balls. Small brain.'],
  },
  trash: {
    by: 'color',
    lines: [['{MATE}, the {T} defense is a rumor at this point.', 'I have seen better tackling at a family picnic than what {T} are doing.', 'The {T} are getting pushed around out there like shopping carts.', 'Somebody get the {T} a map. They cannot find the football.', 'I have cousins who hit harder than the {T}. One of them is a librarian.', 'The {T} fans are beating the traffic, {MATE}. In the first half they were beating the traffic.', 'You ever watch somebody parallel park for ten minutes? That is the {T} defense.', 'The {T} are tackling like the ball carrier is wet paint.']],
    salty: [['The {T} could not tackle a fucking cold.', 'The {T} look like they met in the goddamn parking lot.', '{MATE}, that {T} defense is a piece of shit, and I say that with love.', 'Somebody on the {T} sideline needs a boot up the ass.', 'The {T} are playing like a beer league. After the beer.', 'I have scraped better defenses off my goddamn windshield.']],
  },
  praise: {
    by: 'color',
    lines: [['The {T} are rolling, {MATE}.', 'I do not see how you stop the {T} right now.', 'The {T} are playing a different sport than the other guys.', 'Whatever the {T} had for breakfast, I want two of them.', 'The {T} have got them talking to themselves.', 'Everything the {T} touch is turning into yards.']],
    salty: [['The {T} are kicking the shit out of these guys.', 'The {T} are a goddamn problem.', 'That is an old-fashioned ass-whipping by the {T}.', 'The {T} are beating them like a rented mule. Hell.']],
  },
  /**
   * THE ODD ONES. A tautology delivered as insight, with total conviction. Quiet moments only: a
   * non-sequitur over a touchdown is a broken announcer, not a funny one.
   */
  oddity: {
    by: 'color',
    lines: [[
      'If they get this into the end zone, {MATE}, that is going to be points.',
      'You cannot win a football game without outscoring the other football team.',
      'He is the quickest man on this field, and nobody out there is faster than him.',
      'They are undefeated in games they have not lost.',
      'That defense is a brick wall with the door left open.',
      'He runs like a man being chased. Which he is.',
      'I have said it before and I will say it again: that is a lot of grass.',
      'My wife\'s brother drove a truck for eleven years. Anyway. {DD}.',
      'You know what they do not have out there? Chairs.',
      'He has wonderful hands. Both of them.',
      'You cannot teach that. Well, you could. Somebody must have.',
      'That is football, {MATE}. Other times it is not.',
      'A good big man beats a good little man, unless the little man gets there first, and he usually does.',
      'Nobody ever won a game in the first quarter. You win it later on, and then it is over.',
      'Sometimes the best play is the one you do not call. That was not one of those.',
      'I asked a lineman what he weighs, and he said, "When?"',
      'You take away their yards and their points, and they are not doing much.',
      'Half this game is ninety percent effort, {MATE}. The other half is parking.',
      'He is playing with a lot of heart, and also a knee brace.',
      'If you are just joining us, you have missed all of it up to now.',
      'That coach has forgotten more football than I have forgotten.',
      'I do not know who is going to win this. But I know it will be one of them.',
    ]],
    salty: [[
      'I have no idea what the fuck I am watching, {MATE}, and I am having a wonderful time.',
      'Football is a goddamn weird sport. Who thought of this?',
      'I had a dream like this once. There was a horse in it. Hell of a horse.',
      'If you are drinking every time they miss a tackle, call somebody. You are in deep shit.',
      'I have three ex-wives and I have never been hit like that. Well, damn. Once.',
      'I just found a french fry in my jacket. I am going to eat the son of a bitch.',
      'My doctor told me to cut back on the excitement. I got a new fucking doctor.',
      'You know what this game needs? A bar. Down there. On the goddamn field.',
    ]],
  },
  closeGame: {
    lines: [['{SC}. This one is going down to the wire!', 'It is {SC}, and neither one of them will go away.', 'You could not slide a credit card between these two. {SC}.', 'Next big play might win it. {SC}.', 'Nobody leaving early tonight. It is {SC}.']],
    salty: [['{SC}, and my heart cannot take this shit.', 'This is a goddamn ball game! {SC}!', '{SC}. I am sweating like a sinner in church, {MATE}. God damn.', '{SC}! Nobody can put this son of a bitch away!']],
    odds: 0.6,
    answer: ['I am not blinking. You blink, {MATE}.', 'I bit through my pencil. That is my third pencil.', 'This is what you play for. This right here.', 'Somebody is going to make a mistake. That is all this is now.'],
    saltyAnswer: ['I need a cigarette, and I do not even smoke.', 'I have not been this nervous since the goddamn vasectomy.'],
  },
  overtime: {
    lines: [[['We are going to OVERTIME! ', 'Four quarters was not enough! ', 'All tied up, and we play on! '], ['The {T} get it first!', 'The {T} win the toss!', 'It is {T} ball to start!']]],
    salty: [[['We are going to fucking OVERTIME! ', 'Holy shit, we are playing on! '], ['The {T} get it first!', 'The {T} win the toss!', 'It is {T} ball to start!']]],
    odds: 0.9,
    answer: ['Cancel your plans, {MATE}.', 'Free football! Best kind there is!', 'I did not bring enough snacks for this.'],
    saltyAnswer: ['Free fucking football!', 'Somebody get me another goddamn beer.', 'I had a dinner reservation, you selfish pricks.'],
  },
  overtimeWin: {
    lines: [[['IT IS OVER! ', 'THAT IS THE BALL GAME! ', 'THAT WINS IT! '], ['The {T} win it in overtime!', 'The {T} have done it in overtime!', 'The {T} take it, and what a game!']]],
    salty: [[['IT IS FUCKING OVER! ', 'HOLY SHIT, THAT IS THE BALL GAME! '], ['The {T} win it in overtime!', 'The {T} have done it, the magnificent bastards!', 'The {T} take it, and what a goddamn game!']]],
    odds: 0.9,
    answer: ['I need to lie down.', 'Somebody had to lose that, and it is a crying shame.', 'Best game I have seen all year, {MATE}.', 'I aged ten years and I would do it again tomorrow.'],
    saltyAnswer: ['I need a drink and a new pair of pants.', 'I would fight every man in this building right now. I love everybody.', 'Best goddamn game I have ever seen sober.'],
  },
  overtimeNerves: {
    lines: [['Still nothing settled in overtime.', 'One play could end this.', 'Everybody in the building is on their feet.', 'Overtime. You can feel it from up here.']],
    salty: [['One play ends this. Holy shit.', 'My heart cannot take overtime, damn it.', 'Somebody win this goddamn thing before I pass out.']],
    odds: 0.5,
    answer: ['I cannot feel my hands, {MATE}.', 'I am going to need somebody to hold my hot dog.'],
  },
  clockLow: {
    lines: [['Clock is running, and it is {SC}.', 'Under a minute to go. {SC}.', 'They are running out of time here.', 'Watch that clock. It is {SC}, and it is moving.']],
    salty: [['Tick tock, damn it! {SC}!', 'Hurry the hell up! They are out of time!', '{SC}, and the goddamn clock is dying!']],
    odds: 0.4,
    answer: ['Get out of bounds! Somebody tell him about the sideline!', 'No panic. That is easy for me to say. I am sitting down.', 'This is where the quarterback earns the big check.'],
    saltyAnswer: ['Move your asses!', 'I would be throwing up right now. I did, once. On a guard.'],
  },

  // --- before the snap: where we are, and what it means ------------------------------------------
  setup: {
    lines: [
      { when: 'newdrive', say: ['{T} take over at {SPOT}.', '{T} will start this one from {SPOT}.', '{DD} for {T}, from {SPOT}.', '{QB} brings them out at {SPOT}.', 'Here come {T}. It is {SC}.'] },
      { when: 'd1 !newdrive', say: ['First down at {SPOT}.', 'New set of downs for {QB}.', 'First and {TOGO}, {T}.', '{T} on the move. First down at {SPOT}.'] },
      { when: 'd2', say: ['{DD}, at {SPOT}.', '{DD} for {T}.', 'That brings up {DD}.', '{DD}. {QB} looks it over.'] },
      { when: 'd3', say: ['{DD}. Big one here.', 'Third down, and they need {TOGO}.', '{DD} at {SPOT}.', 'It is third down. {QB} has to find {TOGO}.', 'Here is the down that decides things. {DD}.'] },
      { when: 'd4', say: ['Fourth down, and they are GOING for it!', 'They are leaving the offense out there! {DD}!', '{DD}, and nobody is punting!', 'This is the drive, right here. {DD}.'] },
      { when: 'd2 deep', say: ['{DD}. They are behind the sticks.', '{DD}. That is a lot of real estate.'] },
      { when: 'redzone', say: ['{T} knocking on the door at {SPOT}.', '{DD}, at {SPOT}. It gets tight down here.', 'They are in scoring range. {DD}.'] },
      { when: 'backed', say: ['{T} are backed up at {SPOT}. Careful here.', '{QB} is standing in his own end zone.'] },
      { when: 'late close', say: ['{DD}. {SC}. Here we go.', '{SC} with the clock winding down. {DD}.'] },
    ],
    salty: [
      { when: 'd3', say: ['{DD}. Do not screw this up.', 'Third down. Nut up, {QB}.', '{DD}. Time to earn your goddamn paycheck.'] },
      { when: 'd4', say: ['They are GOING for it! Hell yes!', 'Fourth down! Punting is for cowards! {DD}!', '{DD}, and they said to hell with it!'] },
      { when: 'redzone', say: ['{T} at {SPOT}. Punch the damn thing in.', '{DD} at {SPOT}. Somebody is about to get his ass run over.'] },
      { when: 'newdrive', say: ['{T} at {SPOT}. Let us see some damn football.', 'Here come {T}. Try not to embarrass yourselves.'] },
    ],
    odds: 0.22,
    answer: [
      { when: 'd3', say: ['Watch {QB}\'s eyes. He knows where he wants to go.', 'If I am the defense, I am coming after him.', 'Everybody in the building knows it is a pass. So run it.'] },
      { when: 'd4', say: ['Oh, I love it. I LOVE it.', 'That is a coach with nothing to lose, or no sense.'] },
      { when: 'redzone', say: ['No room down here. Somebody has to win a one-on-one.', 'Give it to the big fella. Every time.', 'I would run it right here. I would always run it right here.'] },
      { when: 'd2 deep', say: ['Get half of it back. Do not be a hero.', 'Screen pass. Watch for the screen.'] },
      { when: 'newdrive', say: ['Get a first down. One. Just get yourself comfortable.', 'Let us see if they learned anything from the last one.'] },
    ],
    saltyAnswer: [
      { when: 'd3', say: ['Blitz his ass. Send everybody. Send the water boy.'] },
      { when: 'd4', say: ['Big brass ones on that coach.', 'If this works he is a genius. If it does not, he is selling cars, damn it.'] },
      { when: 'redzone', say: ['Hand it to the fat guy. For the love of God, hand it to the fat guy.'] },
    ],
  },
};

/**
 * THE RUNNING CALL, while the ball is live. Short: a play is two or three seconds, and a line that
 * takes two to say is describing the past by the time it is finished.
 */
export const FLOW = {
  snapRun: { lines: [['{QB} takes the snap.', 'Here is the snap.', '{QB} turns to hand it off.', 'They will keep it on the ground.']] , salty: [['Snap. Here we go, boys.', 'Run it down their damn throat.']] },
  snapPass: { lines: [['{QB} drops back.', '{QB} back to throw.', '{QB} looks it over.', '{QB}, from the pocket.', 'Play fake? No. {QB} sets up.', '{QB} looks left.', '{QB} scans the field.']], salty: [['{QB} drops back. Do not screw this up.', '{QB} looks. Find somebody, damn it.']] },
  handoff: { lines: [['{P} has it.', 'Hands to {P}.', '{P}, up the middle.', 'Give to {P}.', '{P} looking for a hole.', '{P}, behind his blockers.', 'Here is {P}.', '{P} gets the call.']], salty: [['{P} has it. Go, you bastard!', '{P}, right into the teeth of it. Damn!', 'Give to {P}. Hit somebody!']] },
  pocket: { lines: [['Plenty of time...', 'Still looking...', '{QB} has all day.', 'Nobody open yet...', '{QB} waits... waits...', 'Good protection.']], salty: [['Throw the fucking thing!', 'He has all goddamn day!', 'Somebody get open, for fuck\'s sake!']] },
  pressure: { lines: [['Here comes the rush!', 'Pressure!', '{QB} is in trouble!', '{D} is coming!', 'Get rid of it!', 'He has company!']], salty: [['Oh, shit, here they come!', '{QB} is in deep shit!', 'Block that bastard!', 'Get rid of the damn ball!']] },
  scramble: { lines: [['{QB} takes off!', '{QB} is on the run!', 'He is going to run it himself!', '{QB} tucks it and goes!', 'Out of the pocket!']], salty: [['{QB} says to hell with it! He is running!', 'Run, you crazy bastard!', 'Scrambling like his ass is on fire!']] },
  throwShort: { lines: [['Quick one to {P}...', 'Over the middle...', 'Fires for {P}...', 'Looking for {P}...', 'Throws...', 'Out to {P}...', 'Underneath to {P}...']], salty: [['Fires it at {P}...', 'Looking for {P}. Catch it, damn it...']] },
  throwDeep: { lines: [['Goes DEEP!', '{QB} lets it fly!', 'Way downfield for {P}!', 'He is taking a shot!', 'Airs it out for {P}!', 'Up for grabs!']], salty: [['{QB} chucks the son of a bitch!', 'Deep for {P}! Go get that bastard!', 'Holy shit, he is going deep!']] },
  progress: { lines: [['The {YD}!', 'To the {YD}!', 'He is at the {YD}!', 'Across the {YD}!', 'Still going! The {YD}!']], salty: [['The {YD}! Tackle somebody!', 'Past the {YD}! Holy hell!']] },
  midfield: { lines: [['Midfield!', 'He crosses midfield!', 'Into {F} territory!']], salty: [['Midfield! Somebody hit him, damn it!']] },
  redZone: { lines: [['Inside the twenty!', 'He can smell the end zone!', 'He is closing in!']], salty: [['Inside the twenty! Go, you bastard!']] },
  daylight: { lines: [['Open field!', 'Nobody in front of him!', '{P} has daylight!', '{P} is loose!', 'Look out! {P} is in the clear!', 'He has got room to run!']], salty: [['{P} is fucking LOOSE!', 'Nobody near him! Bye-bye, assholes!', 'Oh, shit, {P} is gone!']] },
  juke: { lines: [['Makes a man miss!', '{P} shakes one!', 'Oh, what a move!', '{P} leaves him grabbing air!', 'Cuts it back!', '{P} is not done!', 'Side step by {P}!']], salty: [['Broke his damn ankles!', '{P} left that dumbass standing there!', 'Oh, filthy! {P}!']] },
};

// The second volume goes into the same pools.
const sayOf = (v) => (v.when ? v.say : v);
const flat = (say) => Array.isArray(say) && say.every((x) => typeof x === 'string');
Object.assign(CALLS, DAY_CALLS, SKY_CALLS, JINX_CALLS, BOOT_CALLS);
for (const [book, more] of [[CALLS, MORE], [FLOW, MORE_FLOW], [CALLS, MANY], [FLOW, MANY_FLOW], [CALLS, WEATHER_CALLS], [CALLS, CROWD_CALLS]]) {
  for (const [key, columns] of Object.entries(more)) {
    for (const [column, lines] of Object.entries(columns)) {
      const pool = (book[key][column] ||= []);
      // Into the same drawer where there is one, or five old lines get as many turns as twenty new ones.
      for (const v of lines) {
        const say = sayOf(v);
        const same = flat(say) && pool.find((q) => q.when === v.when && flat(sayOf(q)));
        if (same) sayOf(same).push(...say); else pool.push(v);
      }
    }
  }
}
