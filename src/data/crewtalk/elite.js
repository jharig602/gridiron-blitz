import { of, any } from './weigh.js';

/** STERLING VOSS says little, and makes you wait for it. WALT OKAFOR saw it on film on Tuesday. */
export default {
  tackle: {
    lines: [
      of('none', '{P}... and {D} was there. Of course he was.', 'Nothing.', '{P}... swallowed whole.', 'The line holds. {P} does not.', '{D}. Right man, right place.', 'Nowhere to go, and {P} goes there.', '{P} waits for the hole. The hole never comes.', 'And {D} closes the book on that one.'),
      of('short', '{P}. {GN}.', '{P}, into the teeth of it. {GN}.', 'Every yard is an argument tonight. {P} wins {GN}.', '{P}, straight ahead. {GN}. No poetry in it.', '{GN}. {D} makes him pay for each one.', 'A fistfight for {GN}. {P} walks away with it.', '{P} disappears into the pile... and comes out with {GN}.', 'It is {GN}. In a game like this, you keep it.'),
      of('mid', '{P}, patient... and there it is. {GN}.', '{P} finds {GN}, and you can feel it building.', 'Watch {P}. He makes {GN} look simple.', '{P}, one cut... {GN}.', 'There is a rhythm to this now. {P}. {GN}.', '{P} glides for {GN}.', '{GN} for {P}. {T} are starting to believe it.', 'A crease... {P}... {GN}. (Just like that|As simple as that|Nothing wasted).'),
      of('long', '{P}... and he is through... and he is GONE... until {D}, at {SPOT}!', 'You could feel that one coming. {P}, out to {SPOT}!', 'Wait for it... {P}... THERE he goes! {SPOT}!', 'And the whole evening turns on {P}! Out to {SPOT}!', '{P}, in the open field... and nobody breathes... to {SPOT}!'),
      of('d3 first', 'On third down... {P}. That is what the great ones do.', 'They needed it. {P} had it.'),
      of('first', 'First down. {T}, still coming.', 'And the chains move again.'),
    ],
    salty: [
      of('none', 'Not a goddamn thing.', '{D} knocked the hell out of him, and that is that.'),
      of('mid', '{P}. {GN}. My God, he is good.'),
      of('long', '{P}... oh, my God... he is GONE! {SPOT}! Holy shit.'),
    ],
    answer: [
      of('none', 'They ran that same front on Tuesday\'s film. {D} knew the answer before the question.', 'One gap, one man. He stayed home, and it was there for him.', 'The backside end squeezed it. That is a thankless job, done perfectly.', 'They pinched the (tackles|ends|front), and there was nothing to read.', 'That is a run into a loaded box. The count said check out of it.', 'He pressed the hole a half step early. {D} saw it.', 'Good eyes by {D}. He read the guard, not the ball.'),
      of('short', 'They will live with that. It keeps the linebackers honest for the pass.', 'He was supposed to bounce it. He saw daylight and got greedy.', 'That is a zone read, and the end made the right choice for once.', 'Watch how often they go to that on early downs. It is about two times in three.', 'The pad level was right. The angle was not.', 'They are buying something with that run. We will find out what in the (next series|second half|red zone).', 'That linebacker is playing a yard deeper than he did on film.'),
      of('mid', 'The tight end moved, and the whole front moved with him. That was the play.', 'Count the hats in the box. Six. You run it all day against six.', 'Same look they used on the first series. File that away.', 'He set that up with his eyes. The linebacker went with the eyes.', 'That is a trap, and they ran it at the best man on the field. Bold.', 'The motion told them man coverage, and they went right at it.', 'You want to know why that worked? Watch the backside guard.', 'They have been setting that up since the kickoff.'),
      of('long', 'The safety took a flat angle. Against that kind of speed, a flat angle is just a good seat.', 'That was set up a quarter ago. That is coaching.', 'One man lost contain. One. The other ten did their jobs.', 'I had that play circled in my notes. Twice.', 'They overpursued. He saw it before they did.', 'That is three weeks of practice for four seconds of football.'),
    ],
    saltyAnswer: [
      of('none', 'They ran it right into the teeth of it. That is a dumb-ass check, and he knows it.'),
      of('mid', 'That is a hell of a design. I am a little pissed off I never ran it.', 'He looked that linebacker clean out of his goddamn shoes.'),
      of('long', 'Somebody blew the hell out of that coverage, and I know exactly who.', 'That angle was horseshit, and he will hear about it on Monday.'),
    ],
  },
  caught: { lines: [
    any('{P}... has it.', '{QB}... to {P}. Perfect.', '{P}. Of course.', 'Into the smallest of windows... {P}.', '{QB} lets it go... {P} is there.', 'On time. In rhythm. {P}.', '{P}, with a man all over him... has it.', 'And {P} pulls it out of the (night|air|sky).'),
  ] },
  incomplete: {
    lines: [any('He had a man. He missed him. Those are the ones you remember.', 'Incomplete... and {QB} knows it before it lands.', '{QB}... long... too long.', 'It was there. And then it was not. {ND}.', 'Nobody there to meet it.', 'The throw is behind him, and so is the moment.')],
    answer: [any('His feet were not set. It always starts with the feet.', 'The receiver ran it at twelve yards. It is a fourteen-yard route.', 'He came off his first read a beat too soon. The first read was open.', 'That is a different coverage than they showed. He threw it against the picture, not the truth.', 'The corner had outside leverage. The ball has to go inside.', 'He felt the rush. It was not there. That is what the last two hits bought them.')],
    saltyAnswer: [any('That is a shit read, and I say that as a man who made it often.')],
  },
  stuffed: {
    lines: [any('{D}... in the backfield, before anybody had moved.', 'Backward. {D} would not allow it.', '{D}. A step ahead of everyone.')],
    answer: [any('He timed the snap count. He has been listening to it since the first series.', 'Run blitz. They called it at exactly the right moment.', 'The center tips it. His knuckles go white. I saw it on film, and so did {D}.', 'Nobody accounted for him. You always have to account for him.')],
  },
  sack: {
    lines: [any('{P}... is home. {QB} is down.', '{QB} looks... and looks... and {P} is there.', 'The pocket closes. {P}. Sack.', 'Time runs out on {QB}. It always does.')],
    answer: [any('That is a stunt. The tackle goes first, the end loops behind. Nobody passed it off.', 'He held it for three seconds. He gets two and a half.', 'They sent four and dropped seven, and four was enough.', 'He never felt it. That worries me more than the sack does.', 'The back has to pick that up. He looked, and he looked the wrong way.')],
  },
  bigHit: { lines: [any('{P}... and you felt that at home.', 'Oh... {D} never saw him.', '{P}, at full speed, with bad intentions.')], answer: [any('He took the proper angle, and then he took the man.', 'That receiver will hear footsteps for the rest of the night. That is what that hit is for.', 'He read the quarterback\'s eyes and left early. That is not luck.', 'Physically, that is impressive. Medically, I have questions.')] },
  brokenUp: { lines: [any('{P}... a hand... just enough.', '{P} erases it.')], answer: [any('He played the hands, not the ball. That is textbook.', 'He was beaten by a step, and he knew where the ball was going. Film.', 'That is a corner who trusts his safety.')] },
  drop: { lines: [any('It was perfect... and he let it go.', '{P} will see that one tonight, when he closes his eyes.')], answer: [any('He turned to run before he had it. It is always that.', 'Concentration. There is no drill for it.')] },
  fumble: { lines: [any('And the ball is out... and everything changes.', 'It is loose... and the whole season is lying on the grass!')], answer: [any('He carried it in the wrong arm. The defender knew it before he did.', 'They punch at it on every tackle. It is not an accident. It is a policy.', 'Three points of contact. He had two.')] },
  intercept: { lines: [any('{QB}... no. No! {P} has it!', 'He never saw {P}. {P} saw everything.', 'And there it is... the one he cannot take back. {P}.')], answer: [any('They showed him the same picture four times. That was the fifth, and it was a lie.', 'He threw it to a spot. {P} had read the same playbook.', 'Late over the middle. They print that on the wall.')] },
  punt: { lines: [any('They will punt, and they will wait.', 'Not yet, says the head coach. Not yet.', 'And they give it back... for now.')], answer: [any('Field position. Nobody cheers for it, and it wins (January|championships|close ones).', 'He trusts his defense. Tonight, I would too.', 'I went back and forth on that. The numbers say go. The scoreboard says punt.')] },
  fgGood: { lines: [any('Up... and through. {SC}.', 'From {KD}... never in doubt. {SC}.', 'Three points. {SC}. They all count the same tomorrow.')], answer: [any('Same number of steps, same breath, every time. That is a craft.', 'You take the points. You always take the points.')] },
  fgMiss: { lines: [any('It is up... and the silence tells you.', 'From {KD}... no. And he will not look up.')], answer: [any('The hold was late. A half a beat. That is all it takes.', 'He opened his hips early. Watch his plant foot.')] },
  sideline: { lines: [any('{P}, out at {SPOT}. He knows exactly what the clock says.')], answer: [any('That is a smart player. He gave up two yards to save eight seconds.')] },
  spinoff: { lines: [any('He had him... no, he did not.', '{P}... still up... STILL up!')], answer: [any('He put his foot in the ground and let the tackler solve it.', 'Balance. You cannot coach that. I have tried.')] },
  lateHit: { lines: [any('That was after the whistle, and everybody in this building knows it.')], answer: [any('There is a history there. Go back and look at the first quarter.')] },
  turnoverOnDowns: { lines: [any('They asked the question on fourth down... and the answer is no.')], answer: [any('I agree with the decision. I would have run something else.')] },
  setup: {
    lines: [
      of('d1', 'First down. {QB} looks it over.', '{SPOT}. First down. A long way to go, and time to get there.'),
      of('d2', '{DD}. {QB}, in no hurry at all.', 'Second down... and the chess goes on.'),
      of('d3', '{DD}. You can hear it from here.', 'Third down... and this is why you stayed up.', 'Everything narrows now. {DD}.'),
      of('d4', 'They are staying out there. Fourth down... and all of it.', '{DD}. No kick. No tomorrow.'),
    ],
    answer: [any('Two deep safeties. They want him to run it.', 'Watch the nickel. If he creeps, he is coming.', 'They are in the same personnel, and it is not going to be the same play.', 'He is going to check out of this. Watch his left hand. There it is.', 'I would throw it at the matchup on the left. All night, until they fix it.', 'They have shown pressure four times, and brought it once.')],
  },
  onFire: { lines: [any('{P} is ON FIRE... and there is nothing anybody can do about it.')], answer: [any('There is no coverage for that. You just wait for it to end.')] },
  recover: { lines: [any('Bodies everywhere... and {P} has it. {T} ball.')], answer: [any('Practice habits. He was the only one who did not try to pick it up.')] },
  closeGame: { lines: [any('{SC}. This is what the lights are for.')], answer: [any('One mistake decides this. Neither quarterback has made it yet.')] },
  golden: { lines: [any('The light goes long... and so do the shadows.')], answer: [any('Watch the receivers at that end. They are going to lose one in the sun.')] },
  sunset: { lines: [any('The sun goes down... and nobody in this building is looking at it.')], answer: [any('It drops eight degrees in the next half hour. The ball will feel different.')] },
  lampsOn: { lines: [any('And now... the lights.')], answer: [any('This is what they play for. You could see them stand up a little straighter.')] },
  // Voss does it as if reading it off a monument. Walt has seen what it does to people.
  jinx: { lines: [
    of('jUnder', 'From inside {JX} this season... {P} has not missed.', '{P}. Under {JX} yards. Not one miss... all year.'),
    of('jRow', '{JN} in a row... for {P}.', '{P} has made {JN} straight... and counting.'),
    of('jPerfect', '{JN} tries this season. {JN} makes. {P}... has been perfect.'),
    of('jToday', '{JT} for {JT} today... and here is {P} once more.'),
  ], answer: [any('I played eleven years, and I never once heard that end well.', 'Watch his shoulders. They just went up an inch. That was you, Sterling.', 'There is no science to it, Sterling. It just happens every single time.', 'His breathing changed. I would love to tell you that is a coincidence.', 'In our building, you got fined for saying that.')] },
  jinxed: { lines: [any('No good. And I will be... quiet for a moment.', 'He has missed. The words... were mine.')], answer: [any('His plant foot was perfect. The foot was fine. It was the sentence.', 'I would love to blame the hold. I cannot blame the hold.')] },
  jinxBeat: { lines: [any('And it is good. Some men... cannot be cursed. {SC}.', 'Through. {SC}. We will say no more about it.')], answer: [any('That is as mentally tough a kick as you will see. He had to beat you, too.', 'He shut it out. Most of them cannot do that.')] },
};
