/**
 * THE WORDS IN THE MORNING PAPER. season/paper.js picks and fills them. {T} is the paper's own team, {O} who they
 * played, {W} and {L} a winner and a loser, {score} "31-14", {n} a count, {C} the city. Adding a line is all it
 * takes to have it printed.
 */
export const MASTS = ['THE {C} WHISTLE', 'THE {C} MEGAPHONE', 'THE {C} BUGLER', 'THE {C} PIGSKIN', 'THE {C} TOWN CRIER', 'THE {C} GOALPOST', 'THE DAILY {C}'];

/** [headline, the line under it], by how the game went. */
export const HEADS = {
  win: [
    ['{T} get it done', 'They beat the {O} {score}, and nobody had to be carried home but the {O}.'],
    ['{O} sent packing', 'A {score} win, and the parking lot did not empty until midnight.'],
    ['{T} take care of business', 'It finished {score}. The coach smiled. Witnesses confirm it.'],
    ['That will do nicely', 'The {T} beat the {O} {score} and made it look like a job.'],
    ['{C} sleeps well', '{T} {hi}, {O} {lo}, and the whole town is in a good mood.'],
    ['{T} win, dry cleaners rejoice', 'It was {score}, and most of the field came home on their pants.'],
  ],
  rout: [
    ['No mercy', 'The {T} beat the {O} {score}. It was not as close as that.'],
    ['{O} flattened', 'It ended {score}. The mascot has asked for a transfer.'],
    ['Somebody call their mothers', 'The {T} did something to the {O} that ought to need a permit. It was {score}.'],
    ['{T} run up the score, and the stairs', 'A {score} win, with the band playing the last quarter.'],
    ['Was that legal?', '{T} {hi}, {O} {lo}. The scoreboard operator has a sore thumb.'],
  ],
  squeaker: [
    ['By a whisker', 'The {T} got past the {O} {score}, and took a year off everybody who watched.'],
    ['{C} breathes again', 'A {score} win that nobody enjoyed until it was over.'],
    ['Never in doubt', 'It was in doubt. It was in doubt the entire time. {T} {hi}, {O} {lo}.'],
    ['{T} survive', 'It finished {score}. Doctors report a busy evening.'],
  ],
  streak: [
    ['Make it {n}', 'That is {n} in a row for the {T}, who beat the {O} {score}.'],
    ['Who is going to stop them?', 'Not the {O}. It was {score}, and {n} straight.'],
    ['{n} and counting', 'The {T} do not remember how to lose. The {O} found out, {score}.'],
    ['{C} loses its mind', '{n} wins on the trot. Somebody has painted a cow.'],
  ],
  loss: [
    ['Not our day', 'The {O} beat the {T} {score}. There will be a meeting.'],
    ['{T} come up short', 'It was {score}, and a long walk to the bus.'],
    ['{O} spoil the party', 'A {score} loss. The cake had already been cut.'],
    ['Back to the drawing board', 'The {O} won {score}. The drawing board has been sent for.'],
    ['We have had better Sundays', '{O} {hi}, {T} {lo}. The coach took two questions and a deep breath.'],
  ],
  routed: [
    ['Let us never speak of it', 'The {O} won {score}. This paper was there and wishes it had not been.'],
    ['{T} steamrolled', 'It was {score}. A full search is under way for the defense.'],
    ['Ouch', '{O} {hi}, {T} {lo}. Children were taken home at the half.'],
    ['A bad day to own a television', 'The {T} lost {score}, and the {O} were being polite.'],
  ],
  heartbreak: [
    ['So close', 'The {T} lost to the {O} {score}, and the whole town heard the groan.'],
    ['Heartbreak', 'It was {score}. You already know. You did not sleep either.'],
    ['{O} steal one', 'A {score} loss that they will be arguing about in the barber shop until spring.'],
    ['One more minute', 'That is all the {T} needed. It finished {score}.'],
  ],
  slump: [
    ['{n} in a row, and not the good kind', 'The {T} have forgotten how it goes. The {O} beat them {score}.'],
    ['Help wanted', 'That is {n} straight losses. This one was {score}.'],
    ['How long can this go on?', '{n} games, so far. The {O} did it this time, {score}.'],
  ],
  tie: [['Nobody wins', 'It was {score}. Both teams shook hands and looked confused.']],
  advance: [
    ['Still standing', 'The {T} knocked out the {O} {score}, and the season goes on.'],
    ['Pack a bag', 'The {T} are through. It was {score}, and the {O} are going fishing.'],
    ['{T} march on', 'A {score} win, and one step nearer the Blitz Bowl.'],
  ],
  knockedOut: [
    ['It is over', 'The {O} ended the season for the {T}, {score}. Thank you for coming.'],
    ['Wait until next year', 'The {T} are out, {score}. The groundskeeper has turned off the lights.'],
  ],
  champions: [
    ['Champions', 'The {T} beat the {O} {score} to win the Blitz Bowl. There is no school tomorrow.'],
    ['We won the whole thing', '{T} {hi}, {O} {lo}. Keep this page. Frame it.'],
  ],
  runnersUp: [['So very close', 'The {O} won the Blitz Bowl {score}. {C} will be proud of this team in about a month.']],
  idle: [
    ['Quiet week in {C}', 'With no game to go to, people spoke to their families.'],
    ['{T} watch from the couch', 'Somebody else had to do the hitting this week.'],
  ],
};

export const NOTES = {
  hero: [
    '{who} did most of it: {line}.', 'Buy {last} a drink. He had {line}.', 'They could not lay a finger on {who}: {line}.', '{who} was the difference, with {line}.',
    'The game ball went to {who}, who had {line}.', 'Ask the other side about {last}. He had {line}.',
  ],
  lonely: ['{who} did what he could: {line}.', 'Do not blame {last}. He had {line}.', 'At least {who} turned up: {line}.'],
  upset: ['Nobody saw it coming: the {W} beat the {L}, {score}.', 'The {L} were supposed to win. Somebody forgot to tell the {W}, who took it {score}.', 'Shock of the week: {W} {hi}, {L} {lo}.', '{city} is dancing. The {W} knocked off the {L}, {score}.'],
  rout: ['The {W} put {hi} on the {L}, who managed {lo}.', '{L} fans left early. The {W} won {score}.', 'It was {score} to the {W}, and the {L} would like to stop talking about it.'],
  shootout: ['Defense was optional as the {W} beat the {L} {score}.', '{sum} points in one game: {W} {hi}, {L} {lo}. The cheerleaders need a week off.', 'The {W} and the {L} traded touchdowns all day. It ended {score}.'],
  close: ['The {W} beat the {L} {score}, and it took until the last breath.', 'A hair in it: {W} {hi}, {L} {lo}.'],
  tie: ['The {W} and the {L} could not settle it. {score}.'],
  bowl: ['The {W} are champions of the world. They beat the {L} {score} in the Blitz Bowl.', '{city} has a parade to plan: the {W} won the Blitz Bowl, {score} over the {L}.'],
  division: ['In the {D}, the {W} beat the {L} {score}.', 'Keep an eye on the {D}: {W} {hi}, {L} {lo}.'],
  hot: ['The {T} have won {n} straight, and are getting loud about it.', 'That is {n} in a row for the {T}. Nobody wants to be next.'],
  cold: ['The {T} have now lost {n} in a row. The bus driver has asked to be paid in advance.', '{n} straight losses for the {T}, whose fans have taken up bowling.'],
  monster: ['Game of the week: {who} of the {T}, with {line}.', 'Somebody has to stop {who}. He had {line} for the {T}.', '{who} did as he pleased for the {T}: {line}.'],
  onTop: ['The {T} lead the {D}. The {O} are right behind and can smell them.', 'Look who is on top of the {D}. It is the {T}.'],
  chase: ['Bring a camera: {who} is {need} {say} from {mark}.', 'History watch: {who} is {need} {say} from {mark}.'],
  hurt: ['{who} will miss {n} ({what}).', 'Get well soon, {who}: {what}, out {n}.'],
};

/** The bottom corner, and whatever is left when nothing much happened. */
export const CORNER = [
  'LOST: one mouthguard, sentimental value. Ask at the stadium.', 'Local man still upset about 1953.', 'Hot dogs up a quarter. Mustard still free.',
  'Mayor denies betting his hat. Is seen without hat.', 'Goat on the practice field for the third day. Nobody has asked it to leave.',
  'The marching band apologizes for Saturday. All of it.', 'FOR SALE: foam finger, used once, bitterly.', 'Weather: some. Bring a coat.',
  'Librarian ejected from stadium for being too loud.', 'Couple married at halftime, separated by the fourth quarter over a field goal.', 'WANTED: kicker. Must have own shoe.',
  'Science corner: why does the ball bounce like that? Nobody knows.', 'Stadium organist cleared of all charges.', 'Man who yells "run it" has now yelled it nine thousand times.',
  'Lineman eats entire display cake. Bakery flattered.', 'Dog runs on field, gains eleven yards, is offered a contract.', 'Retired referee admits he was guessing.',
  'Chili cook-off ends in a protest, then a rematch.', 'Boy, 7, explains the zone blitz to his grandmother. She corrects him.', 'Seat 14, row F, is sticky again.',
  'The scoreboard bulb has been replaced. It was the 8.', 'Coach says it is one game at a time. Mathematicians agree.', 'FOUND: a shoe. Just the one. Size 17.',
  'Opinion: the punt is a cry for help.', 'Woman catches fourth foul field goal of the season, opens museum.', 'Parking attendant named most feared man in football.',
  'Crossword: 6 letters, "drops it".', 'Turf reported to be tired.', 'Fan who left early to beat the traffic is still in the traffic.', 'Mascot head stolen. Mascot shaken but able to breathe.',
  'Tuba recovered from river. No questions asked.', 'Twins cheer for different teams, dinner canceled.', 'Peanut vendor clocks 61 miles an hour.', 'Horoscope: you will be tackled by a stranger.',
];
