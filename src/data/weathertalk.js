/**
 * WHAT THE BOOTH SAYS ABOUT THE WEATHER. Same format as data/bartalk.js: 'p: ' play-by-play, 'c: '
 * color, <adult only>. {W} is the temperature as a number. Kept by what it is doing out there, so
 * nobody ever complains about rain in a building with a roof.
 */
export const WEATHER_TALK = {
  rain: [
    ['p: It is really coming down now.', 'c: Good. Football was invented by people standing in mud.'],
    ['c: My socks are wet, {P}.', 'p: We are indoors.', 'c: I know. I have been trying to work it out for an hour.'],
    ['p: That ball has to be like a bar of soap.', 'c: I have dropped soap. Nobody ever landed on me for it.'],
    ['c: This is a running game now. Put the ball in two arms and go north.', 'p: And if you are behind?', 'c: Then you throw it and you say something nice to the ball.'],
    ['p: The equipment guys are going through every towel they have.', 'c: I took one. Do not tell them. It is a good towel.'],
    ['c: You know who loves the rain? Big slow linemen. For one day everybody is slow.'],
    ['p: Nobody in this crowd is leaving.', 'c: They paid for parking. You could drop <goddamn >frogs on them and they would stay.'],
    ['p: Watch the footing. A couple of men have gone down with nobody near them.', 'c: The field got credit for a tackle.'],
    ['c: I like a muddy uniform. It means you were there.', 'p: And a clean one?', 'c: That is a man I want to talk to on Monday.'],
    ['p: Rain like this, the kicker has to think about where he plants his foot.', 'c: I do not like it when kickers think.'],
    ['c: A poncho is just a trash bag with confidence.', 'p: You are wearing one.', 'c: And I feel great<, damn it>.'],
    ['p: They say it might let up by the end of the game.', 'c: They said that about my first marriage.'],
  ],
  storm: [
    ['p: Did you see that one light up the whole bowl?', 'c: I saw it with my eyes SHUT, {P}.'],
    ['c: That thunder just set off every car alarm in the lot.', 'p: One of those is yours.', 'c: One of those is a rental.'],
    ['p: The storm is right on top of us now.', 'c: I unplugged my microphone. Then I plugged it back in. I am a professional.'],
    ['c: My grandfather said thunder was just the angels bowling.', 'p: And?', 'c: Somebody up there needs <damn >lessons.'],
    ['p: Everybody all right down there? That was close.', 'c: The left tackle jumped. That is a three hundred pound man, and he JUMPED.'],
  ],
  building: [
    ['p: This is getting worse, not better.', 'c: Look at that sky. That is a sky with a grudge.'],
    ['p: The radar says the heavy stuff is still on its way.', 'c: What do you call THIS stuff?'],
    ['c: Here it comes. You can hear it hitting the upper deck first.'],
  ],
  easing: [
    ['c: Hey. HEY. I can see the other sideline again.', 'p: Anybody you know?', 'c: Nobody I like.'],
    ['p: I think we have come out the other side of it.', 'c: Do not wave at it. It will come back.'],
    ['p: It looks like the worst of it has gone through.', 'c: Now they tell me. I am wearing a garbage bag.'],
    ['p: It is letting up some.', 'c: The field is not. That field is soup until Tuesday.'],
  ],
  fog: [
    ['p: You can barely make out the far end zone.', 'c: I am taking it on faith that there is one.'],
    ['c: Who is that over there?', 'p: Number eighty, I think.', 'c: I think it is a pole.'],
    ['p: They cannot see this one from the top row.', 'c: Tell them it is going great.'],
    ['c: A deep ball in this is a rumor.', 'p: Until it lands.', 'c: Until it lands on somebody.'],
    ['p: The fog has come right down onto the field now.', 'c: I grew up on ghost stories, {P}. This is how all of them <damn well >start.'],
    ['c: The blimp called. They want to know who is winning.'],
  ],
  snow: [
    ['p: You can see the crew out there shoveling off the yard lines.', 'c: Give the man with the shovel a game ball. He has more yards than anybody.'],
    ['c: Snow! Look at it! This is the best thing that has ever happened!', 'p: You said that about the nachos.', 'c: And now I have both.'],
    ['p: It is {W} degrees and snowing sideways.', 'c: I can see my words. Look. There goes one now.'],
    ['c: As a kid I would have paid money to play in this.', 'p: And now?', 'c: Now I would pay money to watch it from in here.'],
    ['p: The receivers are having trouble picking the ball up out of the snow.', 'c: Everything up there is white. Throw the brown one.'],
    ['c: Somebody in the end zone section built a snowman.', 'p: He has a ticket?', 'c: He has a better seat than my <damn >brother-in-law.'],
    ['p: That sideline has heaters, benches, blankets, everything.', 'c: And there is still one fella in short sleeves. There is always one.'],
    ['c: You cannot cut on this. You can suggest a cut, and then you find out.'],
    ['p: How do you hold on to the ball with frozen hands?', 'c: You hug it. You hug it like it owes you money and you like it anyway.'],
    ['c: I left a beer on the ledge at kickoff. It is a popsicle now.', 'p: Are you going to eat it?', 'c: I already <goddamn >did.'],
    ['p: They will be telling people about this one.', 'c: Forty thousand people here, and in ten years half a million of them will say they were.'],
  ],
  cold: [
    ['p: {W} degrees at the kickoff.', 'c: I am wearing everything I packed. I am wearing tomorrow.'],
    ['c: You get hit on a day like this, it rings. You hear it in your teeth.'],
    ['p: You can see the breath coming off that line.', 'c: Looks like a freight train having an argument.'],
    ['c: Cold ball is like a brick. Kicking one is like kicking a mailbox.', 'p: You have kicked a mailbox?', 'c: It started it.'],
    ['p: Hand warmers all over the building tonight.', 'c: I put soup in my pockets. It was a mistake, but it was a warm one.'],
    ['c: My coffee went cold on the way to my mouth.', 'p: It is {W} out there.', 'c: It is not much more in <damn >here.'],
  ],
  heat: [
    ['p: {W} degrees on the field, and there is no shade down there.', 'c: Those big fellas are going to melt. Get a bucket.'],
    ['c: Keep your eye on who has his hands on his knees. That is who you run at.'],
    ['p: The training staff is handing out water as fast as it can.', 'c: I am sweating and all I have lifted today is a hot dog.'],
    ['c: The third quarter is where the heat gets you. Your legs go, and then your manners go.'],
    ['p: That sun is right in the eyes at that end.', 'c: I dropped a pop fly that way in fourth grade. I still say it was the <damn >sun.'],
  ],
  clear: [
    ['p: You could not ask for a better one for football.', 'c: No excuses out there. I hate that. I love excuses.'],
    ['p: Not a cloud anywhere. {W} degrees.', 'c: I should be fishing.', 'p: You are working.', 'c: I can be sad about it.'],
    ['c: Nice night like this, a man could get used to it.', 'p: We are only here till the final gun.', 'c: Do not rush me.'],
  ],
  clouds: [
    ['p: It is gray up there, but it is holding off.', 'c: Do not say that. You never say that out loud.'],
    ['c: I like a gray sky for football. Football should look like it has a cold.'],
    ['p: No sun to worry about. Nobody can blame the light.', 'c: They will find something. They always do.'],
  ],
  wind: [
    ['p: Look at those flags on the uprights.', 'c: That wind is the best defender on the field.'],
    ['c: A hot dog wrapper just went by us. We are on the TOP FLOOR.'],
    ['p: That wind is going to matter on any kick today.', 'c: Aim at the parking lot and pray.'],
    ['p: You can see the ball moving around up there.', 'c: So keep it down here where it belongs. In somebody\'s arms.'],
  ],
  dome: [
    ['p: No weather to worry about in here.', 'c: Seventy degrees and no wind. It is like playing football in a mall.'],
    ['c: You know the trouble with a roof? The noise has nowhere to go.', 'p: It is loud.', 'c: It is in my <damn >fillings.'],
    ['p: Fast track in here tonight.', 'c: Dry, flat, and nobody can say he slipped.'],
    ['c: What do you suppose it is doing outside?', 'p: I have no idea.', 'c: Could be raining cows. We would never know.'],
    ['p: Kickers love it in this building.', 'c: Then they have run out of things to blame.'],
  ],
};

/** More to shout, by situation, when it is raining or snowing. Merged into data/calls.js by key. */
export const WEATHER_CALLS = {
  drop: { answer: [
    { when: 'rain', say: ['That ball is wet, but so is everybody\'s. Squeeze it.', 'Slicker than a fish in a bathtub out there.', 'You want a towel? Somebody get him a towel.'] },
    { when: 'snow', say: ['His hands are frozen. They are just two mittens full of nothing.', 'He never saw it. White sky, white field, and here comes a rock.'] },
  ] },
  caught: { lines: [
    { when: 'fog', say: ['Out of the fog, and {P} has it!', '{P} found it in the soup.'] },
    { when: 'rain', say: ['{P} hangs on to a wet one.', '{P} hugs it in the rain.'] },
  ] },
  fumble: { answer: [
    { when: 'rain', say: ['Wet ball! Two hands! It is not complicated!', 'It squirted out of there like a watermelon seed!'] },
    { when: 'snow', say: ['It is in the snow! Go dig for it!', 'Cold ball, cold hands, and a warm welcome.'] },
  ] },
  fgMiss: { answer: [
    { when: 'rain', say: ['His plant foot went one way and he went the other.', 'That was like kicking a wet couch.'] },
    { when: 'snow', say: ['It is like kicking a frozen turkey. I feel for him. A little.'] },
    { when: '!indoors', say: ['You can blame the wind. You can blame the hold. He is going to try both.', 'The wind grabbed it and took it somewhere nice.'] },
    { when: 'indoors', say: ['No wind in here. No sun. No rain. That one is all his.'] },
  ] },
  tackle: { lines: [
    { when: 'rain', say: ['{D} slides in and takes {P} down at {SPOT}. That will need a wash.', '{P} goes down in a splash at {SPOT}.', '{D} and {P} go skidding to {SPOT}.'] },
    { when: 'snow', say: ['{P} goes down in a cloud of snow at {SPOT}.', '{D} plants {P} in the white stuff at {SPOT}.', '{P} leaves a dent in the snow at {SPOT}.'] },
  ] },
};
