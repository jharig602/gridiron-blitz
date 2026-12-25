/**
 * WHAT THE BOOTH SAYS ABOUT A TEAM THAT SHOULD NOT BE THERE. The clubs that folded turn up in the gauntlet, and
 * nobody on the broadcast has been told why. `{T}` is the ghost ("the Blimps"), `{O}` whoever has to play them,
 * `{y}` the year they folded. Same line format as everywhere: 'p:', 'c:', <adult only>.
 */
export const GHOSTS_ANY = [
  ['p: I have it here that {T} folded in {y}.', 'c: Then who is that in the huddle?', 'p: I would rather not ask.'],
  ['c: I shook a man\'s hand down there before the game. Cold.', 'p: It is a cold night.', 'c: Not that kind of cold<, damn it>.'],
  ['p: {T} have not played a game since {y}.', 'c: They look rested.'],
  ['c: Did you see how they got here?', 'p: I did not see a bus.', 'c: Nobody saw a bus.'],
  ['p: Officially, {T} do not exist.', 'c: Somebody should tell {O}. They have the bruises.'],
  ['c: What do you win for beating a team that is not there?', 'p: I believe it counts.', 'c: It <damn well >should.'],
  ['p: We asked the league how {T} got on the schedule.', 'c: And?', 'p: They hung up.'],
  ['c: My grandfather hated {T}. Hated them.', 'p: He would have liked to see this.', 'c: He is probably in the good seats.'],
  ['p: The last man to score for {T} did it in {y}.', 'c: Until tonight, maybe.'],
  ['c: I am looking right at that lineman and I can read the scoreboard through him.', 'p: You need new glasses.', 'c: I need a <goddamn >priest.'],
  ['p: Nobody has sold a ticket to see {T} since {y}.', 'c: Somebody kept a few. Look at that end zone.'],
  ['c: You cannot scout them. There is no film. There is a painting.', 'p: Is it a good painting?', 'c: Good enough to blitz off.'],
];

export const GHOSTS_EACH = {
  AKR: [
    ['p: The Blimps won the very first championship there ever was.', 'c: And nobody has let me forget it since I sat down.'],
    ['p: In 1941 the Blimps flew to an away game and did not land until Tuesday.', 'c: What was the score?', 'p: They forfeited. From the air.'],
    ['c: Is that a blimp up there?', 'p: There is always a blimp up there.', 'c: That one has <a hell of a lot of >rust on it.'],
  ],
  SCR: [
    ['p: When the mine in Scranton closed, the ground closed with it.', 'c: Hard men. They practiced in the dark.', 'p: They had lamps.', 'c: Not at first.'],
    ['c: Three titles, and not one of them ever wore gloves.', 'p: It was a different time.', 'c: It was the same cold.'],
    ['p: A Lamplighter once played a whole half with a broken leg.', 'c: Whose?', 'p: His own, I think.'],
  ],
  BKN: [
    ['p: The old Bridgemen field is a parking garage now.', 'c: I parked there. Level two. There were flowers.'],
    ['c: Three titles in seven years, and then a garage.', 'p: That is Brooklyn.', 'c: That is real estate<, the bastards>.'],
    ['p: There is a man in Brooklyn who has not watched football since 1963.', 'c: Somebody call him. Tonight.'],
  ],
  BTE: [
    ['p: The Dynamiters used real dynamite after touchdowns.', 'c: How many did they score?', 'p: Nine, in the last game.', 'c: And how many people did they have left?'],
    ['c: If Butte gets in, I am getting under this desk.', 'p: It was a long time ago.', 'c: Dynamite does not know that.'],
    ['p: Butte never won a thing.', 'c: They were loud about it.'],
  ],
  STL: [
    ['p: The owner lost this club in a card game in 1988.', 'c: What did he have?', 'p: Two pair.', 'c: Two pair! For a football team! <Jesus.>'],
    ['p: Four titles, and then one bad hand of cards.', 'c: And the fellow who won it did not even like football.', 'p: He liked the boat.'],
    ['c: I saw the Steamboats when I was a kid. My dad cried when they folded.', 'p: And tonight they are back.', 'c: I am not calling him. He would drive here.'],
  ],
  LGD: [
    ['p: That is every great man who ever played, on one sideline.', 'c: I had half of these guys on my wall.', 'p: And the other half?', 'c: Before my time. My dad had them on his.'],
    ['c: How do you game plan for this?', 'p: What would you tell {O}?', 'c: I would tell them to get autographs early.'],
    ['p: Some of these men have been retired for sixty years.', 'c: Retired. That is a nice word for it.'],
    ['c: The one thing they have not got is a weakness.', 'p: Their knees?', 'c: They got new ones. They got new everything.'],
    ['p: If {O} pull this off, nobody will believe it.', 'c: I am watching it and I do not believe it.'],
    ['c: I have waited my whole life for this game and I have to work it.', 'p: You could go down and watch.', 'c: And miss the free food?'],
    ['p: Nobody has a losing record against the Legends.', 'c: Because nobody plays them twice. Not willingly.'],
    ['c: Look at the size of the bust on that guy.', 'p: He is in the Hall of Fame.', 'c: The bronze one, I mean. They brought them with them.'],
    ['p: Everybody on that team was the best there was.', 'c: And every one of them thinks he still is. That is a loud huddle.'],
    ['c: Whoever is running that huddle, I would pay to hear it.', 'p: Eleven men who are used to being in charge.', 'c: That is the only way to beat them. Let them argue.'],
  ],
};
/** Before kickoff. */
export const GHOSTS_HELLO = [
  ['p: And across from {O} tonight, {T}. Who folded in {y}.', 'c: Say that again.', 'p: I am only reading what they gave me.'],
  ['p: {O}, and {T}. That is what it says.', 'c: That is not possible.', 'p: And yet there they are, stretching.'],
];
export const LEGENDS_HELLO = [
  ['p: This is the one. {O} against the best who ever lived.', 'c: And a few who did not make it this far, medically speaking.'],
  ['p: {O}, tonight, against everybody whose number was ever retired.', 'c: They ran out of numbers, so some of them are sharing.'],
];
