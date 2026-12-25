import { of, any } from './weigh.js';

/** DEE QUICK, short bursts, and a number for everything. TANK MOLINA, in love with the offensive line. */
export default {
  tackle: {
    lines: [
      of('none', 'Zero. Zip. {D} was waiting.', 'Handoff, wall, whistle. (Nothing|Zilch|Zero).', 'Nope! {D}! No gain! Next!', 'Two steps, one {D}, no yards.', '{P} left, {P} right, {P} down. Nothing.', 'That is a goose egg for {P}. Reload!', 'Stopped (cold|flat|short). {D}. Boom.', 'Nothing there. Nothing anywhere. {D}!'),
      of('short', '{GN} for {P}. Next!', 'Quick {GN}. {P}. Moving on.', '{P}, inside, {GN}, done.', 'Give him {GN}. Up, back, let us go.', '{P}, {GN}, {D} on the stop, clock is moving!', 'In, bump, down. {GN} for {P}.', '{P} squeezes out {GN}. (Hustle, hustle|Tempo, tempo|Go, go)!', 'Got {GN}, wanted more. {P}.'),
      of('mid', '{P} for {GN}! That is the number you want!', 'Boom, {GN}, get up, let us go!', '{GN} for {P}, and they are not waiting around!', '(Zip|Zoom|Whoosh)! {P}! {GN} before I could say it!', 'There it is! {P}, {GN}, tempo, tempo!', 'Cut, burst, {GN}! {P} has the good shoes on!', '{P} hits it quick! {GN}! Line up again!', 'Clean {GN} for {P}! Do that all day!', '{P}! Bounce, go, {GN}!'),
      of('long', 'Gone, gone, still going! {D} gets {P} at {SPOT}!', 'And {P} is flying! Out to {SPOT}! Catch your breath!', 'Whoosh! {P}! All the way to {SPOT}!', 'He is out! He is OUT! {P}! {SPOT}! Somebody time that!', 'Hit the gas, {P}! {SPOT}! That was (four|five) seconds! I counted!', 'Blink and it is {SPOT}! {P}! Wow!'),
      of('first', 'Sticks! New set! {P} moves the chains!', 'First down! Go, go, go!', 'Got it! Fresh four! {P}!'),
    ],
    salty: [
      of('none', 'Nothing! Not shit! Next!', 'Stopped his ass! {D}! Boom!'),
      of('mid', 'Damn, he is quick! {GN}! {P}!', '{P}! {GN}! Hot damn, line it up!'),
      of('long', 'Holy shit, he is gone! {P}! {SPOT}! Did you SEE that?'),
    ],
    answer: [
      of('none', 'Do not blame the line, Dee. Blame anybody else. Please.', 'Somebody missed a (down block|reach block|cut block), and I took it personally.', 'That was a good idea with bad footwork.', 'The guard slipped. He feels terrible. I feel terrible.', 'You have to stay on that block one more second. One. More. Second.', 'It is all right, fellas. Shake it off. I know they cannot hear me.', 'Low man wins. That was not our low man.'),
      of('short', 'Those are blue-collar yards. I am very proud of those yards.', 'Look at the push. LOOK at it, Dee.', 'That is a man moving another man against his will. (Beautiful|Gorgeous|I love it).', 'You lean, and you lean, and in the fourth quarter they fall over.', 'Hats on hats. That is all I ask.', 'He followed the big fella. Always follow the big fella.', 'That tackle has gorgeous hips. Technically speaking.', 'I would hang that block over my fireplace.'),
      of('mid', 'The (center|left guard|right tackle) made that. Nobody will ever know. I know.', 'That is five men moving as one. I need a minute.', 'You could drive my truck through there. I have a big truck.', 'Reach block! He REACHED him, Dee! Do you know how hard that is?', 'That is a combo block to the second level. I have chills. Look at my arm.', 'Somebody send that left side a fruit basket. A big one. With meat in it.', 'He finished! He finished the block! His mother should see that.', 'When the guard pulls like that, I hear (music|violins|church bells).', 'Watch the feet. Watch those big beautiful feet.'),
      of('long', 'You know who sprang that? A man whose name you have never said.', 'He is going to buy that whole line dinner. He had better.', 'Three pancakes! I counted three pancakes on that play!', 'The tackle is still blocking down there! The play is over, and he is STILL BLOCKING!', 'I am not crying. It is the (wind|dust|onions).', 'They should put linemen on the money.'),
    ],
    saltyAnswer: [
      of('none', 'That is a goddamn shame. That guard has a family.', 'Somebody whiffed his ass off on that block, and I will not say who. It was the tight end.'),
      of('mid', 'That is some grown-ass blocking, Dee!', 'He put that man on his ass! With his HANDS! Legally!'),
      of('long', 'Big uglies! Big goddamn beautiful uglies!', 'Kiss that left guard on the mouth! I mean it! Holy shit!'),
    ],
  },
  caught: { lines: [
    any('Snap, throw, caught! {P}!', 'Got it! {P}! Quick, quick, quick!', 'There is {P}! Clean!', '(Bang|Pop|Zing)! {P} has it!', 'Out fast, in tight, {P}!', 'Yes! {P}! Turn and go!', 'In the window! {P}! Shut the window!', '{P}! Snagged it!', 'Two seconds, one throw, {P}!'),
  ] },
  incomplete: {
    lines: [any('Down it goes. {ND}.', 'Nope! Too hot, too high, incomplete!', 'Incomplete. Shake it off. {ND}.', 'Missed him! {QB}! Quick, forget it!', 'On the ground. Stop the clock. {ND}.', 'Not close! Moving on!', 'Dirt ball! {QB} wants a do-over!')],
    answer: [any('He had all day back there. All DAY. You are welcome, says the line.', 'Hand it off. It is very hard to miss with a handoff.', 'Five men worked very hard on that, and he threw it in the grass.', 'You see that pocket? I would raise children in that pocket.', 'The tackle kick-slid like an angel, and for what?', 'The line gave him everything. Dinner, a coat, a ride home.', 'I am not mad at the quarterback. I am just very, very quiet.')],
    saltyAnswer: [any('Five guys bust their ass, and he throws it to a goddamn cheerleader.')],
  },
  stuffed: {
    lines: [any('Oh, that is backward! {D} got there first!', 'Loss! {D}! He was in there before the snap, I swear!', 'Wrong way! {P}! Loss of {GN}!', '{D}, in a flash! That is {GN} the wrong direction!')],
    answer: [any('I have to look away, Dee. That was somebody\'s block.', 'That is on the big fellas. I still say "us."', 'He came free. Nobody should ever come free. I am going to need some air.', 'Somebody is getting extra reps on Tuesday, and I would love to watch.', 'He crossed his feet. You do not cross your feet in this family.')],
  },
  sack: {
    lines: [any('Down! {QB} is down! {P}! That fast!', 'Three seconds! {P} needed two! SACK!', 'Bye! {P}! Sack! Loss of {GN}!', '{P} off the edge, WHAM, {QB} is flat!')],
    answer: [any('I am going to be sick. That was a bull rush, and nobody sat down on it.', 'Anchor! You have to ANCHOR! You are a (TREE|BARN|REFRIGERATOR)!', 'The poor kid got beat inside. He will see that in the shower for a month.', 'You never let them get your chest. Never. It is in my wedding vows.', 'Hands inside, Dee! Inside! I have a bumper sticker!', 'That is a hard day for a big man.')],
  },
  bigHit: { lines: [any('(Pow|Wham|Crunch)! {P}! {D} is horizontal!', 'OH! {P}! That was a truck, and {D} was a cone!', '{P} at full speed! {D} at no speed!')], answer: [any('Full extension through the hips. That is a TEACHING hit.', 'He ran his feet! He ran his FEET, Dee!', 'I felt that in my long underwear.', 'That is what a pancake sounds like. Did you hear the syrup?', 'He took a man and made him a rug.')] },
  brokenUp: { lines: [any('Hand in there! {P}! Swatted!', 'Slap! {P}! Get that out of here!', 'Oh, close! {P} got one finger on it! One!')], answer: [any('Good. Run it.', 'See, they never bat down a trap play.', 'Nice hands. He should play guard.')] },
  drop: { lines: [any('Dropped it! {P}! Right in the numbers!', 'Ah! Had it! Lost it! {P}!')], answer: [any('All that protection, and he drops it.', 'You know who has good hands? Centers. All day long. Nobody claps.', 'It is all right. We have all dropped things. I dropped a piano.')] },
  fumble: { lines: [any('Ball! Ball! Ball! It is OUT!', 'Loose! {D} punched it! Go, go, GO!')], answer: [any('A lineman would fall on it. A lineman ALWAYS falls on it.', 'That is a big man\'s one chance to touch it, Dee! His ONE chance!', 'I got a fumble once. I still have the grass from it.')] },
  intercept: { lines: [any('Picked! Just like that! {P}, the other way!', 'Uh-oh! {P}! That is a pick! That is a PICK!', 'Two-tenths late, and {P} has it!')], answer: [any('Now the linemen have to tackle. We hate that. We are not built for that.', 'Look at the right tackle chasing him. God bless him. He will get there Tuesday.', 'I threw one pass in my life. That is what happened.')] },
  punt: { lines: [any('Three things you can do on fourth down. This is the dull one.', 'Punt it! Quick! Next series!', 'Fourth down, punt team, hurry up, let us go.')], answer: [any('The long snapper, Dee. Say his name. He has a family.', 'Fourteen yards, backward, between his own legs. And nobody sends him flowers.', 'Everybody watches the ball. Watch the WALL.', 'You just hurt five men\'s feelings.')] },
  fgGood: { lines: [any('Up, good, three! {SC}!', 'Snap, hold, bang, {SC}! Done!', 'One point three seconds! Good! {SC}!')], answer: [any('Nice protection. Everybody will talk about the kicker, but nice protection.', 'Not one hand got through. Not one. That is brotherhood.')] },
  fgMiss: { lines: [any('Missed it! Hooked it! {SC}, still!', 'No! Wide! From {KD}! Ouch!')], answer: [any('The blocking was perfect. I want that on the record.', 'Everybody else did their job.')] },
  sideline: { lines: [any('Out at {SPOT}. Clock stops. Breathe.', 'Tap, tap, out! {P} at {SPOT}!')], answer: [any('Come back inside, son. There are blocks in here.')] },
  spinoff: { lines: [any('Spin! Still up! {P}! Still UP!', 'Missed him! {P}! Missed him again!')], answer: [any('He is making them miss. I would rather he made them LIE DOWN.', 'Somebody block for that poor man!')] },
  lateHit: { lines: [any('Whistle! Then THAT! {P}! Oh, boy!')], answer: [any('You do not do that to one of my guys. I will come down there.', 'Where is the left guard? He will handle this. There he is. He is handling it.')] },
  turnoverOnDowns: { lines: [any('Stopped! Fourth down! No! {F} ball! Everybody switch!')], answer: [any('Run it behind the center, and I will never ask you for anything again.')] },
  setup: {
    lines: [
      of('d1', 'First down. {SPOT}. Go!', 'New set. {QB}. Quick huddle. Here we go.', '{DD}. {SPOT}. Blink and you will miss it.'),
      of('d2', '{DD}. {QB} is in a hurry. I like him.', 'Second down. No-huddle face. You know the face.', '{DD}, and {QB} is clapping. Clap, clap, clap.'),
      of('d3', 'Third down! Big one! {DD}!', '{DD}! Can you hear me? I can hear me!', 'Third down. Heart rate, (one-forty|one-fifty|yes). Mine.'),
      of('d4', 'Fourth down! They are GOING! Oh, I love it!', 'No punter! No punter! {DD}!'),
    ],
    answer: [any('Look at the splits. They are pulling somebody. Oh, please be pulling somebody.', 'The right guard is up on his toes. That is a run. Do not tell anybody.', 'I want to see somebody move somebody.', 'That is a heavy front, and I am a happy man.', 'If I were still playing, I would be asking the referee about his kids right now.', 'They are going to double the nose. It is like Christmas.')],
  },
  onFire: { answer: [any('You know who is ON FIRE? The center. Nobody ever says it.')] },
  recover: { lines: [any('{P} has it! {T} ball! Whew!', 'Got it! {P}! Bottom of the pile!')], answer: [any('That is the warmest place on a football field, the bottom of a pile.')] },
  closeGame: { lines: [any('{SC}! I am talking faster! I did not know I could!')], answer: [any('These are the ones the line wins, Dee. Late. Tired. Leaning.')] },
  golden: { lines: [any('Sun is dropping! Shadows, sixty yards long! Tick, tick, tick!')], answer: [any('Look at the shadow on that left tackle. It goes all the way to the parking lot.')] },
  sunset: { lines: [any('Sun! Down! Gone! Pretty! Moving on!')], answer: [any('It is a big, wide, beautiful thing, Dee. It reminds me of a right guard.')] },
  lampsOn: { lines: [any('Lights! Bank one! Bank two! Bank three! Go!')], answer: [any('Somebody had to run all that cable. Big fella, I bet.')] },
  // Dee will say anything if there is a second to fill. Tank blames the line for nothing.
  jinx: { lines: [
    of('jUnder', '{P}! Under {JX}! This year! Zero misses! Zero!', 'Fast fact! Inside {JX}, {P} never misses! Never!'),
    of('jRow', '{JN} straight! {P}! {JN}! Do not blink!', 'Streak alert! {P}! {JN} in a row!'),
    of('jPerfect', '{P}! {JN} for {JN}! Perfect! All year!'),
    of('jToday', '{JT} for {JT} today! {P}! Bang, bang!'),
  ], answer: [any('Dee. Slow down. And then stop. Stop saying things.', 'Eleven men are blocking their hearts out, and you go and do THAT.', 'You can take a second, Dee. You could have taken THAT second.', 'The whole line just turned around and looked up here.', 'In my day the center would have come up and unplugged you.')] },
  jinxed: { lines: [any('Missed! No! Nothing! My fault! Next play!', 'No good! From {KD}! Did I do that?! I did that!')], answer: [any('Perfect snap. Perfect hold. Perfect blocking. And you.', 'I want it on the record that the line did its job. The booth did not.')] },
  jinxBeat: { lines: [any('GOOD! Ha! No jinx! {SC}! Go, go, go!', 'It is through! Jinx, busted! {SC}!')], answer: [any('The blocking beat the jinx. Write that down somewhere.', 'He had good men in front of him. And one bad one up here.')] },
};
