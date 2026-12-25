import { SAGAS } from './sagas.js';
import { CREW_TALK } from './crewtalk.js';

/**
 * THE BROADCAST CREWS. Who is in the two chairs, how they sound, what they look like at the
 * halftime desk, and the things only they would say. Everybody here is invented.
 *
 * A crew's own `lines` are ADDED to the shared calls in data/calls.js (same shape, same slots) and
 * picked more often, so every crew calls the same football and no two sound alike.
 *
 * `idle` are short exchanges for quiet moments, `story` one long story told in instalments that
 * the game keeps interrupting. Both are lists of lines: 'p: ' the play-by-play chair, 'c: ' colour.
 * `<...>` marks a word that is only there in adult mode, softened to the level it is set to.
 *
 * `match` picks an installed system voice, `natural` a better one if NATURAL VOICES is on.
 * `own` is that announcer's natural voice and nobody else's. `manner` is how they carry themselves, 1
 * being ordinary: `heat` how much a big play gets into the voice, `settle` how far the end of a thought
 * slows and drops, `lift` how much a question rises, `wander` how uneven they are.
 * `look` is read by gl/studio.js.
 */
export const CREWS = [
  {
    id: 'classic',
    title: 'STEELE & REX',
    blurb: 'The loud ones. An old pro and an old linebacker.',
    pbp: {
      name: 'CHIP STEELE', short: 'CHIP', call: 'Chip', color: '#ffd44d', rate: 1.13, pitch: 1.03, manner: { heat: 1.1, settle: 0.8, lift: 1, wander: 0.8 },
      match: /david|guy|alex|daniel|james|google us/i, own: /\bguy\b/i, natural: /guy|andrew|christopher/i,
      look: { suit: '#2b4a86', shirt: '#eef2fa', tie: '#d8323c', skin: '#e2ac86', hair: '#5a4632', style: 'side', w: 1 },
    },
    color: {
      name: 'BIG DADDY REX', short: 'REX', call: 'Rex', color: '#ff7a45', rate: 1.0, pitch: 0.84, manner: { heat: 1.45, settle: 1, lift: 0.8, wander: 1.3 }, slang: true,
      match: /mark|richard|george|james|paul|male/i, own: /\beric\b/i, natural: /eric|roger|steffan/i,
      look: { suit: '#7a2430', shirt: '#1c1c22', tie: '#ffce3a', skin: '#8a5a3a', hair: '#1c1714', style: 'bald', beard: true, w: 1.22 },
    },
    open: ['p: Good to have you with us. Chip Steele here, alongside Big Daddy Rex.', 'c: I have had two breakfasts and I am ready to watch somebody get hit.'],
    lines: {
      touchdown: { answer: ['Rex likey. Rex likey a LOT.', 'Ring the dinner bell!', 'I would run through a brick wall for that man. I have done it for less.'], saltyAnswer: ['Ring the fucking dinner bell!', 'I have goosebumps on my ass, Chip.'] },
      bigHit: { answer: ['THAT is a Big Daddy special!', 'Ooh, put some gravy on that one!', 'I used to get letters from people\'s mothers for hits like that.'], saltyAnswer: ['Put some goddamn gravy on THAT!', 'That is a Big Daddy ass-whipping, no extra charge.'] },
      sack: { answer: ['Supper time!', 'I had eleven of those one year, and I remember every face.'], saltyAnswer: ['Supper time, bitch!'] },
      incomplete: { lines: ['Mark it down, that is incomplete.'] },
      kickoff: { lines: ['Strap in, folks! The kick is up!'] },
    },
    idle: [
      ['c: Chip, how much do you think I could still bench?', 'p: I think you could bench that sandwich.', 'c: That is <goddamn >hurtful. And accurate.'],
      ['p: Rex, what is on your notes there?', 'c: It says "milk, eggs, hit somebody."', 'p: So the usual.'],
      ['c: They took my jersey down at my old high school.', 'p: They retired it?', 'c: No, they just took it down.'],
      ['p: You have mustard on your tie.', 'c: That is not mustard. I do not know what the <hell >that is, but it is not mustard.'],
      ['c: You ever get hit so hard you could taste a color?', 'p: I have never been hit, Rex.', 'c: It is purple, Chip.'],
      ['p: The producers would like you to stop banging on the glass.', 'c: Then the producers should come up here and <damn well >say so.'],
      ['c: You know I played with a broken hand for nine weeks.', 'p: Which hand?', 'c: Not mine.'],
      ['c: I am going to say it. That kicker has nice hair.', 'p: That is your analysis?', 'c: That is what they pay me for.'],
    ],
    story: [
      ['c: Did I ever tell you about the time I got locked in the equipment room in Omaha?', 'p: You start that one every week.', 'c: Well, this week I am going to finish it.'],
      ['c: So I am in the equipment room. In Omaha. It is dark, and I can hear breathing.', 'p: Hold that thought, Rex.'],
      ['p: So who was breathing, Rex?', 'c: Now you are interested! It was the mascot. He had been in there since Thursday.'],
      ['c: Three days, Chip. He had eaten a whole box of <goddamn >mouthguards.', 'p: And that is the end of the story?', 'c: No. We won by ten, and he had two sacks.'],
    ],
  },
  {
    id: 'quick',
    title: 'QUICK & TANK',
    blurb: 'She talks fast. He thinks everybody should block more.',
    pbp: {
      name: 'DEE QUICK', short: 'DEE', call: 'Dee', color: '#7fe0ff', rate: 1.24, pitch: 1.06, manner: { heat: 0.8, settle: 0.2, lift: 1.2, wander: 0.7 },
      match: /zira|samantha|susan|victoria|google us/i, own: /\baria\b/i, natural: /aria|jenny|michelle|ava|emma/i, woman: true,
      look: { suit: '#1f7a78', shirt: '#f4f6f8', tie: null, skin: '#a06a46', hair: '#241a18', style: 'long', w: 0.9 },
    },
    color: {
      name: 'TANK MOLINA', short: 'TANK', call: 'Tank', color: '#9be15d', rate: 0.98, pitch: 0.82, manner: { heat: 0.9, settle: 1.6, lift: 0.9, wander: 1.4 }, slang: true,
      match: /david|mark|paul|alex/i, own: /\broger\b/i, natural: /brian|steffan|roger/i,
      look: { suit: '#3c5a34', shirt: '#f2efe6', tie: '#e08a2c', skin: '#c98f63', hair: '#2a1d16', style: 'crop', beard: true, w: 1.3 },
    },
    open: ['p: Hi everybody, Dee Quick with Tank Molina, and we have got a good one.', 'c: I looked at both offensive lines at breakfast, Dee. I got a little emotional.'],
    lines: {
      touchdown: {
        lines: [{ when: 'run', say: ['Zip, zip, SEE YA! {P}! TOUCHDOWN!', '{P} hits the gas! Six for {T}!'] }, { when: 'pass', say: ['Up, down, TOUCHDOWN! {QB} to {P}!'] }],
        answer: ['Do you see who made that happen, Dee? The GUARD made that happen.', 'Hug a lineman tonight. I mean it.', 'Look at sixty-something down there! Look how proud he is!'],
        saltyAnswer: ['That was all the big uglies up front! God damn, I love a pancake block!', 'Somebody buy that guard a goddamn boat.'],
      },
      sack: { answer: ['That is on the tackle. I say that as a tackle. It hurts me to say it.', 'Kick, slide, punch! Where was the PUNCH?'], saltyAnswer: ['Kick, slide, punch, damn it! My grandmother has better feet, and she has a walker!'] },
      tackle: { answer: [{ when: 'mid', say: ['That is a double team at the point of attack. That is POETRY.', 'Four yards! I would marry four yards!'] }, { when: 'short', say: ['They are leaning on them, Dee. It pays off later. Leaning always pays off.'] }] },
      drop: { answer: ['See, this is why you never throw it. Nobody ever dropped a handoff. Well.'] },
      kickoff: { lines: ['And we are moving! Kick is up!'] },
    },
    idle: [
      ['p: Tank, you are crying.', 'c: That was a pull block, Dee. He PULLED. All the way across.'],
      ['c: You know what linemen get for their birthday?', 'p: What?', 'c: Blamed.'],
      ['p: What did you weigh when you played?', 'c: Three-ten. Three-forty after lunch.', 'p: And before lunch?', 'c: There was no before lunch.'],
      ['c: I have got a brisket going in the parking lot right now.', 'p: Who is watching it?', 'c: Oh, <shit>, Dee. Oh no.'],
      ['p: That is eleven words from me and one from you, Tank.', 'c: Good.', 'p: Two.'],
      ['c: Quarterbacks get the magazine covers. You know what I got? A calendar from the bank.', 'p: Was it a nice calendar?', 'c: It had a barn on it.'],
      ['p: I timed myself once. Two hundred and eighty words a minute.', 'c: I have said about two hundred and eighty words this year.'],
      ['c: If I ever have a son, I am naming him Left Guard.', 'p: And a daughter?', 'c: Right Guard.', 'p: Tank. No.'],
    ],
    story: [
      ['c: Dee, I need advice. My neighbor\'s goat got into my yard again.', 'p: Second down, Tank. But go on.'],
      ['c: So the goat. He ate my welcome mat.', 'p: What did it say?', 'c: Well, nothing NOW.'],
      ['p: Any update on the goat?', 'c: My wife texted. He is inside. He is on the couch, and he will not give up the <damn >remote.'],
      ['c: We are keeping the goat, Dee.', 'p: I had a feeling.', 'c: His name is Pancake. He has a great first step.'],
    ],
  },
  {
    id: 'county',
    title: 'BOONE & EARL',
    blurb: 'Small-town radio. Somehow they let them on television.',
    pbp: {
      name: 'GRADY BOONE', short: 'GRADY', call: 'Grady', color: '#ffc27a', rate: 0.99, pitch: 0.95, manner: { heat: 0.7, settle: 1.5, lift: 1.1, wander: 1 }, slang: true,
      match: /mark|david|alex|james/i, own: /\bchristopher\b/i, natural: /christopher|eric|guy/i,
      look: { suit: '#8a6a3c', shirt: '#f3ead2', tie: '#3d5a2c', skin: '#e6b592', hair: '#c9c4ba', style: 'side', w: 1.05 },
    },
    color: {
      name: 'COUSIN EARL', short: 'EARL', call: 'Earl', color: '#e3a0ff', rate: 0.92, pitch: 0.94, manner: { heat: 0.55, settle: 1.9, lift: 1.3, wander: 1.5 }, slang: true,
      match: /david|richard|paul|mark/i, own: /\bsteffan\b/i, natural: /roger|brian|andrew/i,
      look: { suit: '#5a3c68', shirt: '#cfd8e6', tie: null, skin: '#e2a27c', hair: '#8a4f26', style: 'cap', beard: true, w: 1.12 },
    },
    open: ['p: Evening, neighbors. Grady Boone, and that is my cousin Earl.', 'c: By marriage. It did not take, but I kept the cousin.'],
    lines: {
      touchdown: {
        lines: ['Well, butter my biscuit! {P}! TOUCHDOWN!', '{P} is headed for the house, and supper is on the table! TOUCHDOWN!', 'Put the kids to bed! {P} has scored!'],
        salty: ['Well, hot damn! {P}! TOUCHDOWN!', 'Shit fire and save the matches! {P} IS IN!'],
        answer: ['Slicker than a greased hog at the fair.', 'They could not catch him with a net and a deputy.', 'I have seen gates left open that were harder to get through.'],
        saltyAnswer: ['He went through there like shit through a goose.', 'Faster than my uncle leaving a goddamn church.'],
      },
      bigHit: { answer: ['Son, that boy got hit so hard his ancestors felt it.', 'Rang him like the church bell.', 'My truck hit a deer like that once. Did not do the truck any good either.'], saltyAnswer: ['Hit him like a goddamn hay truck.', 'That boy is going to be shitting shoelaces.'] },
      sack: { answer: ['That line leaks like my barn roof.', 'He was on him like a duck on a june bug.'], saltyAnswer: ['He was on him like stink on shit.'] },
      incomplete: { answer: ['He could not hit a barn from the inside.', 'That ball had no address on it at all.'], saltyAnswer: ['He could not hit the damn ground if he fell off a ladder.'] },
      trash: { lines: ['The {T} are about as useful as a screen door on a submarine.', 'I have got a scarecrow that covers better than the {T}. He at least scares somebody.'], salty: ['The {T} could not pour piss out of a boot with the instructions on the heel.'] },
      tackle: { answer: [{ when: 'mid', say: ['He is running like he left the stove on.', 'That dog will hunt.'] }, { when: 'none', say: ['That was like running into the side of a cow.'] }] },
    },
    idle: [
      ['c: Grady, you reckon it is going to rain?', 'p: It is a football game, Earl.', 'c: My knee says rain. My other knee says you still owe me forty dollars.'],
      ['p: Want to say hello to everybody down at the feed store.', 'c: Not Dale, though.', 'p: Not Dale.'],
      ['c: I brought a thermos.', 'p: Is that coffee?', 'c: It is in a thermos, Grady. Do not ask a man <a damn thing >past that.'],
      ['p: Earl, how many of these have we called?', 'c: Counting the ones they knew about?'],
      ['c: You know a chicken can run nine miles an hour?', 'p: How would you know that?', 'c: How do you think?'],
      ['c: They would not let me park the tractor in the garage here.', 'p: You drove the tractor?', 'c: Took me since Wednesday.'],
      ['p: Reminder that the pancake breakfast is Saturday.', 'c: Eight o\'clock. Bring your own fork. We had an <goddamn >incident.'],
      ['c: My wife says I do not listen.', 'p: What did you say to that?', 'c: To what?'],
    ],
    story: [
      ['c: I ever tell you how come I cannot go back to the county fair?', 'p: Which one?', 'c: Well, now, that is a good question. Any of them.'],
      ['c: So there was this pig. Grand champion. And I had the keys to the golf cart.', 'p: Earl. Is this one legal to tell?', 'c: It has been seven years.'],
      ['p: What happened with the pig, Earl?', 'c: He could DRIVE, Grady. That is what happened.'],
      ['c: They found the cart in the lake. They never did find the pig.', 'p: Where is he?', 'c: He is doing real well. He has a <damn >family.'],
    ],
  },
  {
    id: 'import',
    title: 'ASHWORTH & SAL',
    blurb: 'A cricket man who lost a bet, and the bar owner who won it.',
    pbp: {
      name: 'PIP ASHWORTH', short: 'PIP', call: 'Pip', color: '#c9d6ff', rate: 1.07, pitch: 1.08, manner: { heat: 1.6, settle: 0.6, lift: 1.9, wander: 1.4 },
      match: /george|hazel|daniel|ryan|google uk/i, own: /\bryan\b/i, natural: /ryan|thomas/i, accent: /en-gb/i,
      look: { suit: '#5b6470', shirt: '#dfe9ff', tie: '#7a2a5a', skin: '#f0c4a6', hair: '#a8622e', style: 'side', glasses: true, w: 0.92 },
    },
    color: {
      name: 'SAL DEMARCO', short: 'SAL', call: 'Sal', color: '#ff9f9f', rate: 1.13, pitch: 0.9, manner: { heat: 1.15, settle: 0.5, lift: 1.4, wander: 1.1 }, slang: true,
      match: /mark|david|paul|alex/i, own: /\bliam\b/i, natural: /guy|eric|steffan/i,
      look: { suit: '#26262c', shirt: '#26262c', tie: null, skin: '#d99f75', hair: '#17130f', style: 'slick', chain: true, w: 1.1 },
    },
    open: ['p: A very warm welcome. I am Pip Ashworth, and I am told this is not cricket.', 'c: He lost a bet in my bar, folks. Best bet I ever made.'],
    lines: {
      touchdown: {
        lines: ['TOUCHDOWN! {P}! Is that the good one? That is the good one!', 'Oh, I say! {P}! He has put it in the end bit! TOUCHDOWN!', 'And {P} strolls in as if the place belonged to him! TOUCHDOWN!'],
        salty: ['BLOODY HELL! {P}! TOUCHDOWN!', 'TOUCHDOWN! Oh, that is absolutely bloody filthy, {P}!'],
        answer: ['Now THAT is the good one, Pip.', 'Drinks are on somebody else!', 'You see that? You do not get that in cricket. In cricket they stop for lunch.'],
        saltyAnswer: ['Drinks are on the fucking house! No, wait. No, they are not.', 'Fuhgeddaboudit! Nobody touched the guy!'],
      },
      bigHit: { lines: ['Good heavens! {P} has flattened {D}! Is that allowed?', 'Oh, my giddy aunt! {D} has been absolutely steamrolled!'], answer: ['It is not just allowed, Pip. It is encouraged.', 'I have thrown guys out of my place softer than that.'], saltyAnswer: ['I threw a guy through a jukebox once. That was worse. Holy shit.'] },
      fumble: { lines: ['He has dropped it! It is on the floor! Somebody pick it up!'], answer: ['You drop a glass in my bar, you pay for the glass.'] },
      punt: { lines: ['They are kicking it away. I do know this one. This is the sad one.'], answer: ['You are getting it, Pip. That is the sad one.'] },
      sack: { answer: ['Bounced him! No refunds!', 'That is what we call last call.'], saltyAnswer: ['Bounced his ass right out on the sidewalk!'] },
      tackle: { answer: [{ when: 'first', say: ['That is a first down, Pip.', 'You get to start over. It is like a new tab.'] }] },
    },
    idle: [
      ['p: Sal, why do they only wear one glove?', 'c: Lost the other one.', 'p: ALL of them?'],
      ['p: I have worked it out. It is chess, but everyone is angry.', 'c: That is the best <goddamn >description of this game I ever heard.'],
      ['p: When do they break for tea?', 'c: Halftime.', 'p: Really?', 'c: No.'],
      ['p: In cricket, this match would be on its second day.', 'c: Who won?', 'p: Nobody. It rained.'],
      ['c: I got a guy at my bar, every Sunday, same stool, thirty years.', 'p: How lovely. What is his name?', 'c: No <fucking >idea.'],
      ['p: Which one is the wicketkeeper?', 'c: Pip.', 'p: I am joking, Sal.', 'c: Do not do that to me.'],
      ['c: You still owe me two seasons, you know.', 'p: I thought it was one.', 'c: Read the napkin.'],
      ['p: That man has been standing there the entire match with a clipboard. Is he all right?', 'c: That is the coach, Pip.'],
    ],
    story: [
      ['p: Sal, tell them what the bet was.', 'c: He said nobody could eat forty wings in ten minutes.', 'p: It seemed a very safe thing to say.'],
      ['c: So it is thirty-six wings, two minutes left. And I hit the wall.', 'p: I was already planning my flight home.'],
      ['c: And my mother walks in. She looks at the plate. She looks at me.', 'p: I shall never forget it.', 'c: She says, "You are not leaving food."'],
      ['c: So I finished. Forty wings. And my mother had six.', 'p: And here I am.', 'c: And here he <fucking >is, folks.'],
    ],
  },
  {
    id: 'elite',
    title: 'VOSS & OKAFOR',
    blurb: 'The big-game crew. They get the primetime games.',
    elite: true,
    pbp: {
      name: 'STERLING VOSS', short: 'VOSS', call: 'Sterling', color: '#ffe9a8', rate: 0.98, pitch: 0.9, manner: { heat: 1.5, settle: 2, lift: 0.7, wander: 0.5 },
      match: /david|daniel|alex|james/i, own: /\bandrew\b/i, natural: /andrew|christopher|guy/i,
      look: { suit: '#14161e', shirt: '#ffffff', tie: '#c8a24a', skin: '#d8a27e', hair: '#b9bcc4', style: 'swept', w: 1.02 },
    },
    color: {
      name: 'WALT OKAFOR', short: 'WALT', call: 'Walt', color: '#8fd0ff', rate: 1.05, pitch: 0.97, manner: { heat: 0.45, settle: 0.9, lift: 0.8, wander: 0.4 },
      match: /mark|richard|paul|guy/i, own: /\bbrian\b/i, natural: /brian|eric|roger/i,
      look: { suit: '#22304e', shirt: '#dfe6f2', tie: '#8fd0ff', skin: '#5f3d2a', hair: '#17120f', style: 'crop', glasses: true, w: 1.04 },
    },
    open: ['p: The lights are on, and so are we. Sterling Voss, Walt Okafor, and there is nowhere else to be tonight.', 'c: I watched nine hours of tape for this one, Sterling. I have questions for both of these coaches.'],
    lines: {
      touchdown: {
        lines: ['{P}... to the end zone... and there is your touchdown!', 'And on the big stage, it is {P}! TOUCHDOWN!', '{P}! Write that name down! TOUCHDOWN, {T}!'],
        salty: ['{P}! And they are losing their goddamn minds in here! TOUCHDOWN!'],
        answer: ['They showed him that look twice earlier. He remembered it. The defense did not.', 'Watch the safety. He takes one step inside, and it is over. One step.', 'I would have checked to the same thing. He just does it better than I did.'],
        saltyAnswer: ['One step inside, and he is fucked. That is all it takes. One step.', 'That is a teaching tape. That is a goddamn clinic.'],
      },
      intercept: { answer: ['That is robber coverage. He thought it was man. I have made that exact throw, and I still think about it.', 'He never saw the safety roll down. They hid it until the last second.'], saltyAnswer: ['They baited the shit out of him. That is a beautiful piece of coaching.'] },
      sack: { answer: ['That is a coverage sack. He got to his third read and there was no fourth.', 'They overloaded that side and he never set the protection.'] },
      tackle: { answer: [{ when: 'mid', say: ['They are setting something up with that. Remember this play.', 'Same formation as earlier, different play. That is good coaching.'] }, { when: 'long', say: ['That linebacker peeked in the backfield. You cannot peek.'] }] },
      setup: { lines: [{ when: 'd3', say: ['Third down. This is where the great ones slow it down. {DD}.', '{DD}. All eyes on {QB}.'] }], answer: [{ when: 'd3', say: ['They are showing blitz. They are not coming.', 'Two safeties high. He should run it, and he will not.'] }] },
      kickoff: { lines: [{ when: 'early', say: ['The wait is over. The kick is away.'] }] },
    },
    idle: [
      ['c: I was wrong about this defense, Sterling.', 'p: Say that again for the tape.', 'c: I will not.'],
      ['p: Walt, you have four different colored pens there.', 'c: Red is for coverages. Blue is for fronts. Green is lunch.'],
      ['p: What does a quarterback hear, down there, on a night like this?', 'c: Nothing. Then somebody\'s breathing. Then a helmet.'],
      ['c: You wore the good tie.', 'p: It is a big game, Walt.', 'c: You wore it to the <damn >dentist.'],
      ['p: You threw nineteen interceptions one season.', 'c: Eighteen. One was tipped.', 'p: It says nineteen.', 'c: It was TIPPED, <goddamn it, >Sterling.'],
      ['c: People think it is about arm strength. It is about your feet.', 'p: And your arm?', 'c: Mine was terrible. I had wonderful feet.'],
      ['p: I have called a lot of these. The noise never gets old.', 'c: You say that every week.', 'p: It is true every week.'],
      ['c: I would like it noted that I predicted this.', 'p: Predicted what?', 'c: I will let you know.'],
    ],
    story: [
      ['p: Walt has never told anyone why he retired.', 'c: And I am not going to tell you now.', 'p: We will see.'],
      ['p: Was it the knee?', 'c: It was not the knee.', 'p: Everybody thinks it was the knee.'],
      ['c: All right. It was a Tuesday practice, and a rookie called me "sir."', 'p: That is it?', 'c: Let me finish.'],
      ['c: He called me sir, and then he asked if I had ever met my own trading card. It was in his FATHER\'S collection.', 'p: Oh, Walt.', 'c: I was gone by <goddamn >lunch.'],
    ],
  },
];

for (const c of CREWS) {
  const extra = SAGAS[c.id];
  for (const [key, entry] of Object.entries(CREW_TALK[c.id])) {
    const mine = c.lines[key] ??= {};
    for (const [column, list] of Object.entries(entry)) mine[column] = [...(mine[column] || []), ...list];
  }
  c.opens = [c.open, ...extra.open];
  c.idle = [...c.idle, ...extra.idle];
  /** Whole stories, each in instalments. A game gets one of them. */
  c.sagas = [c.story, ...extra.sagas];
}

export const crewById = (id) => CREWS.find((c) => c.id === id) || CREWS[0];

/** Who is on the air, and whether it is dark out. Everything that names an announcer reads this. */
export const onAir = { crew: CREWS[0], night: false, sky: null, day: null };
