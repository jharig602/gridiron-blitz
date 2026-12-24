/**
 * TALK ABOUT THIS GAME, by situation. `commentary/banter.js` decides which situation is true and
 * supplies the facts; these are the ways to bring it up. Same format as data/bartalk.js.
 *
 *   {who} his last name   {full} both names   {line} his numbers, "8 of 11 for 97 yards"
 *   {n} the count that matters, in words   {it} that count with its noun, "three catches"
 *   {yds} yards   {T} the team, with "the"   {O} the other one   {say} the score, big number first
 *   {P} what colour calls the other man
 */
export const GAME_TALK = {
  // --- after the final whistle. {W} won, {L} did not. {n} is how far back they had been ---------
  finalBlowout: [
    ['p: It is over, and it has been over for a while. {say}, {W}.', 'c: I started packing my bag in the third quarter.'],
    ['p: {say}. {W} never let up.', 'c: That was not a game<, that was a goddamn eviction>. Somebody check on {L}.'],
    ['p: {W} win it going away, {say}.', 'c: {L} should burn the film<. And the building>.'],
    ['p: That is the final, {say}. Not much suspense.', 'c: I had plenty. I did not know if I was going to finish this sandwich.'],
    ['c: Is it over? Can I look?', 'p: It is over. {say}, {W}.', 'c: That was <some real >ugly<-ass football>.'],
    ['p: So that is that. {W}, {say}.', 'c: {L} got beat in every way there is, and then they invented one.'],
  ],
  finalShutout: [
    ['p: A shutout! {W} win it {say}.', 'c: Zero. You know how hard that is? You have to be <goddamn >awful for a whole hour.'],
    ['p: {L} go home without a single point.', 'c: They had two hours to score ONE. My sister could have kicked something.'],
    ['p: {say}, the final. They put up a big round zero.', 'c: Frame it. Hang it on the wall. Think about what you did.'],
  ],
  finalComeback: [
    ['p: They were down {n}! {W} come all the way back to win it, {say}!', 'c: Never leave early. I have been saying it for years, and today I <damn >near left early.'],
    ['p: From {n} behind, {W} have won this game.', 'c: {L} had it in the bag. Then they set the bag on fire.'],
    ['p: What a comeback! {say}!', 'c: That is heart, {P}. That is heart, and the other fellas falling <the hell >apart.'],
    ['c: They were dead! I said they were dead!', 'p: They were down {n}.', 'c: I had the eulogy written and everything<, for Christ\'s sake>.'],
  ],
  finalClose: [
    ['p: {say}, and it took every second of it. {W} hang on.', 'c: I have no fingernails left. I started on yours.'],
    ['p: {W} by a whisker, {say}.', 'c: One bounce. One <lousy >bounce and we are saying the other name.'],
    ['p: You could not have asked for a better finish. {say}.', 'c: I could have asked for a <damn >chair with arms on it.'],
    ['p: {W} survive it, {say}.', 'c: Nobody lost that. Well, {L} did. But you know what I mean.'],
    ['p: What a ball game. {say}, your final.', 'c: My heart is going like a <goddamn >washing machine with a boot in it.'],
    ['c: Somebody hold my hand.', 'p: It is over. {W}, {say}.', 'c: Hold it anyway.'],
  ],
  finalShootout: [
    ['p: They ran out of time before they ran out of points. {say}.', 'c: Did either of these teams bring a defense, or was that extra?'],
    ['p: {say}, if you can believe it. {W} win the shootout.', 'c: The fella who runs the scoreboard needs an ice pack.'],
    ['p: {W} outlast them, {say}.', 'c: I have seen more tackling at a <damn >wedding.'],
  ],
  finalSlog: [
    ['p: It was not pretty, but {W} will take it. {say}.', 'c: It was BEAUTIFUL, {P}. You have to like bruises.'],
    ['p: {say}. Every yard was earned today.', 'c: Those boys are going to need help with their <goddamn >shoelaces tomorrow.'],
    ['p: Your final, {say}. The defenses had their say.', 'c: And what they said was no.'],
  ],
  finalFair: [
    ['p: That is your final. {W} win it, {say}.', 'c: Better team won. It happens more than you would think.'],
    ['p: {W} finish the job, {say}.', 'c: They did what they came for. Now somebody feed me.'],
    ['p: There is the whistle! {say}, {W}.', 'c: Shake hands, boys. No, shake HANDS. There you go.'],
    ['p: And that will do it. {W}, {say}.', 'c: {L} will want that one back. You do not get them back. I have asked.'],
    ['p: {say}, the final score. A good win for {W}.', 'c: They are all good wins<. Losing is the one that is shit>.'],
  ],
  finalStar: [
    ['p: The player of the game has to be {who}: {line}.', 'c: Give the man a trophy. Give him mine. It is for bowling.'],
    ['p: {who} is our player of the game. {line}.', 'c: They will be seeing {who} in their sleep.'],
    ['c: You know who won that? {who} won that.', 'p: {line}.', 'c: And he will pretend it was the whole team<, the modest son of a bitch>.'],
    ['p: Hard to pick anybody but {who}. {line}.', 'c: I tried. I wanted to give it to a guard. They would not let me.'],
    ['p: {line} for {who}, the best player on the field today.', 'c: If I had a daughter, he could drive her to the airport.'],
    ['p: And the player of the game: {who}. {line}.', 'c: They had an hour to figure him out<, and they did not figure out a damn thing>.'],
  ],
  // The best man on the field, and his side lost.
  finalStarLost: [
    ['p: You have to feel for {who}. {line}, and nothing to show for it.', 'c: He should ask for a ride home on the other bus.'],
    ['p: In a losing effort, {who}: {line}.', 'c: One man cannot do it alone. I have tried. I was benched.'],
    ['c: Best player out there lost the game.', 'p: {who}. {line}.', 'c: Life is not fair<, and neither is this goddamn sport>.'],
    ['p: {line} for {who}, and {L} still come up short.', 'c: He carried them. Turns out they were heavy.'],
  ],
  finalBye: [
    ['p: For {P2}, good night, everybody.', 'c: Drive safe. Tip your parking man.'],
    ['p: That is all from us. Thank you for watching.', 'c: Do it again tomorrow? I have got nowhere to be.'],
    ['p: So long, everybody.', 'c: Somebody help me find my other shoe.'],
    ['p: From all of us up here, thanks for joining us.', 'c: There are two of us, {P}.', 'p: It feels like more.'],
    ['c: Are you going to eat that?', 'p: And on that note, good night.'],
    ['p: Thanks for spending it with us.', 'c: Same time next week. Bring pie.'],
    ['p: We will see you next time.', 'c: If they let me back in the building<. I broke a sink>.'],
  ],
  // {T} is at home, {O} is visiting, {star} and {star2} are the men to watch for each.
  preview: [
    ['p: {O} are in town to play {T}. Who are you watching?', 'c: {star}. Everybody should be watching {star}. The other team, especially.'],
    ['p: It is {O} at {T}.', 'c: Give me {star2} against {star}, and you can have the other twenty.'],
    ['p: {T} are at home, and this crowd is ready.', 'c: This crowd was ready at breakfast.'],
    ['p: So how do {O} win this one?', 'c: Get the ball to {star2}. Then get out of the way of {star2}.'],
    ['p: {T}, {O}, and not a friendly face out there.', 'c: I saw two of them arguing over a towel already.'],
    ['p: What is the key today?', 'c: Score more. And tackle {star}. If you can only do one, tackle {star}.'],
    ['c: I talked to {star} before the game.', 'p: What did he say?', 'c: He said, "Who let you in here?"'],
    ['p: They tell me {star2} did not sleep last night.', 'c: Good. I like them cranky.'],
    ['c: I have got a feeling about {star} today.', 'p: Good or bad?', 'c: Depends which side you are on.'],
    ['p: {O} have come a long way for this.', 'c: Be a shame to go home empty. Somebody is going to, though.'],
  ],
  passerPicks: [
    ['p: {n} interceptions now for {who}.', 'c: He has a favorite receiver. Sadly, he plays for the other team.'],
    ['c: Can I say something about {who}?', 'p: Is it kind?', 'c: Never mind, then.'],
    ['p: {who} is {line}, with {n} picked off.', 'c: Every time he lets go of it, I grab the armrest.'],
    ['c: {who} throws it like he is getting rid of evidence.', 'p: {n} of them have been intercepted.', 'c: See? Evidence.'],
    ['p: What do you tell {who} right now?', 'c: I tell him his mother called, and she wants him to run it.'],
  ],
  passerHot: [
    ['p: {full} has been sharp. {line}.', 'c: You could shave with him.'],
    ['c: What is {who} at now?', 'p: {line}.', 'c: Somebody break his concentration! Tell him his car is being towed!'],
    ['p: {line} for {who}.', 'c: He is reading that defense like a menu, and he is ordering everything.'],
    ['c: {who} is not even sweating.', 'p: {line}.', 'c: I am sweating, and I have been sitting down since noon.'],
    ['p: {who} has completed nearly everything he has thrown. {line}.', 'c: He could hit a mosquito with that thing. In the dark. In a different town.'],
  ],
  passerCold: [
    ['p: {line} for {who}. That is not what they had in mind.', 'c: The ball is going everywhere except to people.'],
    ['c: {who} is throwing it like the ball is wet.', 'p: It is dry out there.', 'c: Then I am out of ideas.'],
    ['p: {who} is still looking for a rhythm. {line}.', 'c: He has got a rhythm. It is a polka.'],
    ['c: I would get {who} an easy one. A little dump-off. Build the man up.', 'p: He is {line}.', 'c: Build him up a LOT.'],
  ],
  passerFair: [
    ['p: {who} at {line}{tds}.', 'c: He is keeping the lights on. That is all you ask.'],
    ['p: Checking in on {full}: {line}{tds}.', 'c: I have had worse days. I have had worse days TODAY.'],
    ['c: {who} has not done anything dumb yet.', 'p: High praise.', 'c: You have no idea how high.'],
  ],
  runnerHot: [
    ['p: {line} for {full}.', 'c: You know what stops that? Nothing. A fence, maybe. A good one.'],
    ['c: {who} is running like the bus is leaving.', 'p: {line} so far.'],
    ['p: {who} is over five yards a carry. {line}.', 'c: At that rate you do not need a passing game. You do not need shoes.'],
    ['c: If I am {T} I would hand it to {who} until somebody files a complaint.', 'p: {line}. Nobody has filed one yet.'],
    ['p: That defense has seen a lot of the back of the {who} jersey.', 'c: It is a nice jersey. They should be able to describe it to the police.'],
  ],
  runnerCold: [
    ['p: {line} for {who}. It is tough in there.', 'c: That is not a running lane, that is an elevator full of furniture.'],
    ['c: Poor {who}. Every time he gets it, he gets it.', 'p: {line}.'],
    ['p: They have not been able to spring {who}. {line}.', 'c: Run it AROUND the big fellas. I should not have to say that.'],
  ],
  runnerFair: [
    ['p: {who}, {line}.', 'c: Three yards and a bruise. That is a living.'],
    ['p: {full} has {line}.', 'c: He is softening them up. Give it until the fourth quarter.'],
    ['c: I like how {who} runs. He runs like he is mad at the grass.', 'p: {line}.'],
  ],
  receiver: [
    ['p: {it} for {who}, and {yds}.', 'c: You would think somebody would introduce himself.'],
    ['c: {who} is open again.', 'p: He has been open all day. {it}.', 'c: Do they not SEE him? He is wearing a number!'],
    ['p: {full} is up to {it}.', 'c: There are mittens that catch less than that fella.'],
    ['c: You could throw a refrigerator at {who} and he would come down with it.', 'p: {it} for {yds}.'],
    ['p: {who} now with {yds} on {it}.', 'c: Put two men on him. Put three. Put the mascot on him.'],
  ],
  receiverShort: [
    ['p: {it} for {who}, but only {yds} out of it.', 'c: All that catching and nowhere to go. I have had vacations like that.'],
    ['c: They keep throwing {who} those little short ones.', 'p: {it}, {yds}.', 'c: That is not an offense. That is a handshake.'],
  ],
  drops: [
    ['p: {who} has put {n} on the ground.', 'c: The ball is not hot. I touched one before the game. It is room temperature.'],
    ['c: You know what I would do with {who}? Stickum. Head to toe.', 'p: That is against the rules.', 'c: We do not have rules! Look around!'],
  ],
  sacker: [
    ['p: {who} has {it}.', 'c: He should be paying rent in that backfield.'],
    ['c: Has anybody tried BLOCKING {who}?', 'p: {it} says no.', 'c: It is only a suggestion.'],
    ['p: That is {it} for {full}.', 'c: He is going to need his own parking spot back there.'],
  ],
  hitter: [
    ['p: {who} has been handing out the punishment.', 'c: That is {n} by my count. I have been keeping them on a napkin.'],
    ['c: When {who} hits you, you stay introduced.', 'p: He has had {n} big ones.'],
    ['c: I would cross the street if I saw {who} coming.', 'p: He seems like a nice young man.', 'c: They always say that. After.'],
  ],
  tackler: [
    ['p: {it} for {who}, and there is a lot of football left.', 'c: He is like a bad smell. Everywhere you go, there he is.'],
    ['c: I keep writing down the same name.', 'p: {who}?', 'c: {who}! {it}! I am running out of pencil.'],
    ['p: {full} leads everybody with {it}.', 'c: Good motor. Bad attitude. That is the recipe.'],
  ],
  scoreless: [
    ['p: No score yet.', 'c: That board operator is getting paid the same either way.'],
    ['c: I have seen more scoring at a church picnic.', 'p: What kind of church?', 'c: Lively.'],
    ['p: Both defenses have come to play.', 'c: One of these offenses is going to have to join them.'],
  ],
  tied: [
    ['p: {say}. We are right back where we started.', 'c: Good. I was not paying attention at the start.'],
    ['c: Tie game. You know what a tie is like?', 'p: Kissing your sister?', 'c: I was going to say a necktie. What is wrong with you?'],
    ['p: Dead even at {say}.', 'c: Next mistake loses. I have a feeling about who. I am keeping it to myself.'],
  ],
  rout: [
    ['p: {say}. This one has gotten away from {O}.', 'c: It did not get away. It was escorted out.'],
    ['c: You could turn this off and go to dinner.', 'p: Please do not turn this off.', 'c: Right. Dinner is overrated.'],
    ['p: {T} in complete control, {say}.', 'c: I have seen hostage situations with more give and take.'],
    ['c: What do you say to {O} in the huddle right now?', 'p: What would you say?', 'c: "Who has gum?"'],
  ],
  tight: [
    ['p: {T} by {n}.', 'c: That is one bad snap. I would not get comfortable.'],
    ['c: Do you feel that? That is a close football game.', 'p: {say}.', 'c: It is making my knee itch.'],
    ['p: {say}, and it could go either way.', 'c: It could go BOTH ways. I have seen it.'],
    ['p: {T} hold a slim lead, {say}.', 'c: Slim. I remember slim.'],
  ],
  leading: [
    ['p: {T} still out in front, {say}.', 'c: They need one more. One more and I will loosen my belt.'],
    ['c: {O} are not out of it.', 'p: It is {say}.', 'c: I did not say they were IN it.'],
    ['p: {say} is our score.', 'c: That is a two-score game. Or one score and a miracle.'],
  ],
  leads: [
    ['p: {it} already.', 'c: Pass it around! Everybody gets a turn!'],
    ['c: I have changed my mind about who wins this about {n} times.', 'p: That is how often the lead has changed.', 'c: Then I am right on schedule.'],
  ],
  unanswered: [
    ['p: {n} unanswered by {T}.', 'c: The phone is ringing over there, and nobody on the other side is picking up.'],
    ['c: When did {O} last score?', 'p: It has been a while. That is {n} in a row the other way.', 'c: I had hair then.'],
    ['p: {T} have scored the last {n}.', 'c: At some point {O} have to throw a punch back.'],
  ],
  driveGood: [
    ['p: {it} on this drive, and {yds}.', 'c: They look like they are walking to the mailbox.'],
    ['c: This is how you do it. A little here, a little there, and then you own the house.', 'p: {yds} on the drive so far.'],
    ['p: {T} have put together {it} here.', 'c: Look at the big fellas on defense. They are breathing through their EARS.'],
  ],
  driveSlow: [
    ['p: {it}, and they have gone {yds}.', 'c: I have had longer trips to the refrigerator.'],
    ['c: Are they going anywhere?', 'p: {yds} in {it}.', 'c: So, no.'],
  ],
  allPass: [
    ['p: It has been nearly all passes from {T}.', 'c: That running back has got a book over there.'],
    ['c: I do not think {T} know you are allowed to hand it off.', 'p: Somebody may have told them.', 'c: Somebody should tell them LOUDER.'],
  ],
  allRun: [
    ['p: {T} have barely thrown it.', 'c: Do not wake the quarterback. He looks peaceful.'],
    ['c: Run, run, run. I could kiss that coach.', 'p: On the headset?', 'c: On the mouth.'],
  ],
  giveaways: [
    ['p: {it} for {T}.', 'c: They hold on to the ball like it is somebody else\'s baby.'],
    ['c: If {T} want to give it away that bad, I would take one.', 'p: They have already given away {n}.'],
    ['p: The story for {T} has been turnovers. {n} of them.', 'c: You cannot win if the other team has your football. That is in the book. Page one.'],
    ['c: I have seen better ball security in a kennel.', 'p: {it} for {T} now.'],
  ],
  bigHit: [
    ['p: {who} and that hit. They will be showing that one for a while.', 'c: I have already asked for a copy. I want it at my funeral.'],
    ['c: Do you think the fella that {who} hit knows what day it is?', 'p: I hope so.', 'c: I do not. I would let him have a nice surprise.'],
    ['c: I can still hear that hit by {who}.', 'p: I think that is the air conditioning.', 'c: It has the same ring to it.'],
  ],
  lateHit: [
    ['c: You see them staring at {who}? They remember.', 'p: That late hit.', 'c: You put that in your pocket, and you give it back in the fourth quarter.'],
    ['p: {who} is not making any friends down there.', 'c: He has got friends. They are all named after knuckles.'],
  ],
  interception: [
    ['p: {who} threw a bad one earlier. How do you shake that off?', 'c: You do not. You just get older.'],
    ['c: I bet {who} sees that interception when he blinks.', 'p: You have to have a short memory.', 'c: I had one. I forget where I left it.'],
  ],
  predictRun: [
    ['c: Run. I would bet the truck on a run.'], ['c: Look at the left guard. He is leaning. This is a run.'], ['c: They are going to pound it. My knee is telling me.'],
    ['c: Watch this. Right up the gut.', 'p: You think so?', 'c: I KNOW so.'],
  ],
  predictPass: [
    ['c: Here comes a pass. The quarterback licked his fingers.'], ['c: They are going up top. I can see it in his eyebrows.'], ['c: He is throwing it. Watch his hands.'],
    ['c: Pass play. Write it down.', 'p: I am writing it down.', 'c: Good. Use ink.'],
  ],
  right: [
    ['c: AND WHAT DID I SAY?', 'p: Yes, yes.', 'c: I would like it read back to me.'], ['p: You nailed that one.', 'c: I am going to go buy a lottery ticket.'],
    ['c: I should be down there with a headset.', 'p: One for one.', 'c: That is one hundred percent, {P}.'], ['c: Boom. Told you.'],
  ],
  wrong: [
    ['p: Your call was a little off there.', 'c: The call was good. The football was wrong.'], ['p: That was the other thing.', 'c: I know what it was!'],
    ['c: I am blaming the headset.', 'p: You are not wearing it.', 'c: Exactly.'], ['p: Oh for one.', 'c: The night is young.'],
  ],
};

export const MORE_STAKES = [
  'a bucket of wings', 'the window seat on the plane', 'one foot rub', 'your good umbrella', 'a round of golf', 'a tank of gas', 'two weeks of coffee', 'my second-best hat',
  'the good chair', 'a car wash', 'a lobster', 'the aisle armrest', 'your half of the nachos', 'a birthday song, in public', 'a week without the kazoo',
];
