/**
 * KICKOFFS AND PUNTS, once they are in the air and after they come down. Same shape and rules as data/calls.js, which adds
 * these to its pools. {T} kicked it, {F} are getting it, {KD} is how far it went, {SPOT} where it finished.
 */
export const BOOT_CALLS = {
  punted: {
    lines: [
      [['(There it goes|It is away|Off his foot)', '(Up and away|Way up there)', '{T} (kick it away|boot it|send it back)', '(High and deep|A high one|Good hang time)'], ['.', ', and {F} have a man under it.', ', and {F} (wait for it|will bring it back|go and get it).', '. (Here comes the coverage|Everybody is running).']],
      [['(He got all of that|That is a big leg|What a boot)', '(He crushed it|He hit that one on the button)'], ['.', '! {KD}!', ', and {F} are (backing up|going back for it).', '. It (just keeps going|is still going).']],
      'The punt is away.', 'It is a boomer. {F} will go get it.', 'It is up in the lights.', 'End over end, and down it comes.', 'Off the foot, and {F} have to find it.',
    ],
    salty: [['(Get down there and hit somebody|Go break something|Run, you lazy bastards)!', 'He kicked the (shit|hell|crap) out of that.', '{KD}! (Damn|Hell), that is a leg.', 'There it goes. (Good riddance|Take the damn thing).', 'He (murdered|killed) that football.']],
    odds: 0.3,
    answer: ['Now go and (cover it|tackle somebody).', 'Punters are (people|athletes) too. (Mostly|So they tell me).', 'I (like|love) a good punt. (Do not tell anybody|Sue me).', 'Whoever is under that had better have (good hands|insurance).', 'That ball is going to come down with (snow|frost) on it.', 'He practiced that in his (yard|driveway) as a kid. The neighbors (hated|loved) him.'],
    saltyAnswer: ['Whoever is under that is about to get (his ass kicked|knocked into next week).', 'Somebody is going to get (killed|his bell rung), and I (cannot wait|have got a beer for it).'],
  },
  touchback: {
    lines: [
      [['(Into the end zone|Through the end zone|Too much on it)', '(Nobody is bringing that one out|No return)', 'That is a touchback'], ['.', ', and {F} start from {SPOT}.', '. {F} (take over|will have it) at {SPOT}.', '. {F} (get a free ride|do not have to run).']],
      '{F} will take the touchback.', 'He put too much leg into it, and it is a touchback.', 'It rolls into the end zone. Touchback.',
    ],
    salty: [['Touchback. (Boring as hell|What a damn waste|Somebody hit somebody).', 'Too (damn|goddamn) far. {F} get it at {SPOT} for (nothing|free).']],
    odds: 0.3,
    answer: ['Take a little (off|something off) it next time.', 'Big leg, small (brain|plan).', 'Sometimes less is more. (Ask my barber|Not at the buffet, but sometimes).', 'I came to see a (return|collision).'],
    saltyAnswer: ['Congratulations, you kicked it to (nobody|the damn mascot).', 'I sat here for THAT? (Hell|Damn).'],
  },
  pinned: {
    lines: [
      [['(What a kick|Oh, what a punt|Look at that)! ', '(Perfect|Beautiful|Gorgeous)! ', 'He (dropped|put|placed) it right where he wanted it! '], ['{F} are (backed up|buried|stuck) at {SPOT}!', 'It is dead at {SPOT}!', '{F} have to start from {SPOT}!', '{F} can (smell|touch) their own goal line!']],
      '{P} pins them deep, at {SPOT}!', 'You could not (walk|carry) it down there any better. {SPOT}!',
    ],
    salty: [['What a (fucking|goddamn) kick! {F} are (screwed|buried) at {SPOT}!', 'Right in the (damn|goddamn) corner! {F} are in deep shit!']],
    odds: 0.7,
    answer: ['That is a (weapon|work of art).', 'Buy that man (dinner|a steak|a drink).', 'You want to know how you win (field position|a game like this)? (Like that|Right there).', '{F} just got (mugged|robbed) and nobody touched them.', 'That is as good as a (sack|turnover).', 'Put that one in a (museum|frame).'],
    saltyAnswer: ['That punter has got (balls|ice water for blood).', 'One bad snap and it is a safety. I am (giddy|so damn happy).'],
  },
  kickOut: {
    lines: [['(Out of bounds|It goes out of bounds|He kicked it out)! ', 'Oh no, that is (out|over the sideline)! '], ['{F} get it at {SPOT}.', '{F} will take that all day. {SPOT}.', 'That is a gift for {F}.']],
    salty: [['He kicked it out of (fucking|goddamn) bounds! It is a HUGE field!', 'Out of bounds! (Jesus|Hell), you had fifty yards to aim at!']],
    odds: 0.7,
    answer: ['You had the whole (field|state) to aim at.', 'He is not going to enjoy the walk back to (the bench|that sideline).', 'One job. (One|That is it, one).', 'I have seen better aim at a (carnival|wedding).'],
    saltyAnswer: ['One (damn|goddamn) job!', 'My mailman could keep that in, and he drinks.'],
  },
  shank: {
    lines: ['Oh, he SHANKED it!', '(Oh no|Uh-oh), that came off the side of his foot!', '{P} did not get all of that. He got (hardly any|about half) of it.', 'That is a (wobbler|duck|wounded duck) from {P}!', 'He swung (too hard|for the moon), and he (missed it|barely touched it)!'],
    salty: ['He shanked the (shit|hell) out of it!', 'What the (fuck|hell) was that, {P}?', 'That is a (shitty|lousy) kick, and he knows it!'],
    odds: 0.7,
    answer: ['He tried to kill it.', 'Easy does it, (big fella|slugger).', 'He will be seeing that one in his (sleep|nightmares).', 'That went about as far as my (retirement plan|last diet).', 'They heard the coach on that one (without the headset|from up here).'],
    saltyAnswer: ['I have seen better kicks from a (dead mule|drunk).', 'Somebody check if that man is wearing the right (damn|goddamn) shoes.'],
  },
  puntBlocked: {
    lines: [['(BLOCKED|IT IS BLOCKED|THEY GOT TO IT)! ', '(He held it too long|He never got it off)! '], ['{F} have the ball at {SPOT}!', '{F} take over at {SPOT}!', 'What a disaster for {T}!', '{F} ball!']],
    salty: [['BLOCKED! Holy (shit|hell)! ', 'They ate that punter ALIVE! '], ['{F} ball at {SPOT}!', '{T} are (fucked|screwed)!']],
    odds: 0.8,
    answer: ['You have to get rid of it! It is not a (puppy|baby)!', 'He was admiring the (view|scenery).', 'Somebody came through there like a (freight train|wrecking ball).', 'That is the worst thing that can happen to a punter. Well, (second worst|top three).'],
    saltyAnswer: ['Kick the (damn|goddamn) ball!', 'He stood there like it was a (fucking|goddamn) bus stop!'],
  },
};
