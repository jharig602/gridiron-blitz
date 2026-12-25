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
  drizzle: [
    ['p: It has backed off to a drizzle.', 'c: This is the kind that gets down your neck.'],
    ['c: Is it even raining?', 'p: Put your hand out.', 'c: I had a sandwich in it. Now I have a wet sandwich.'],
    ['p: It is only spitting now, but that field is not going to dry out.', 'c: The sky quit. The mud did not.'],
    ['c: I took my hood down, and the sky was WAITING for that.'],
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
  glass: [
    ['c: I like this place. You get all of the outdoors and none of it touches you.', 'p: That is the idea of a window, yes.'],
    ['p: That is a lot of glass at the far end.', 'c: Who washes it?', 'p: Somebody with a very long ladder.', 'c: Give that man a raise and a rope.'],
    ['c: Has a kicker ever put one through that glass?', 'p: Not yet.', 'c: I have twenty dollars for the first one.'],
    ['p: You can see the whole city from up here.', 'c: The city can see us, too. Wave.'],
    ['p: Dry field, no wind, and a view.', 'c: This is how rich people watch football.'],
  ],
  glassRain: [
    ['p: You can hear the rain on that glass roof.', 'c: That is the best sound there is, when it is not landing on you.'],
    ['p: It is pouring out there, and not a drop on the field.', 'c: My car windows are down. I just thought of that.'],
    ['c: Look at it running down that glass. I feel dry just watching it.', 'p: You are dry.', 'c: And I FEEL it.'],
    ['p: Nobody is in any hurry to get back to the parking lot.', 'c: I am staying. I live here now.'],
  ],
  glassSnow: [
    ['p: It is {W} degrees out there and snowing, and they are in short sleeves in here.', 'c: It is like watching a snow globe from the wrong side.'],
    ['c: I want to go out in it.', 'p: You have a job.', 'c: I could call it from out there. I would knock on the glass.'],
    ['p: The snow is starting to sit on the roof.', 'c: That is holding, right? Somebody did the math on that?'],
    ['c: All that lovely snow, and they are playing on a carpet. It is a <damn >crime.'],
  ],
  glassFog: [
    ['p: You cannot see the skyline any more. It is all fog past that glass.', 'c: We could be anywhere. We could be at sea.'],
    ['c: Did somebody move the city?', 'p: It is behind the fog.', 'c: That is what they WANT you to think.'],
    ['p: Fog right up against the glass out there.', 'c: If a face comes out of that, I am going home.'],
  ],
  glassFair: [
    ['p: A fine one out there, {W} degrees.', 'c: And we are inside. Who is in charge of this?'],
    ['c: It is a nice day out. I can see it. I can see it RIGHT THERE.', 'p: You hate the outdoors.', 'c: I hate being told I cannot have it.'],
    ['p: Plenty of light coming in through that glass.', 'c: It is good for the plants. I do not see any plants.'],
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

/** What gets said when the light changes, in a game that kicked off at 4:25. Once each, between plays. */
export const DAY_CALLS = {
  golden: { odds: 0.8, lines: [[
    'The shadow of the roof is most of the way across the field now.', 'Half the crowd is in the sun, and the other half is hunting for a jacket.', 'Beautiful light out there now. Everything has gone gold.',
    'The sun is getting (low|down there) behind the far corner.', 'You can see the shadows stretching out now. It is getting late in the day.', 'Look at that light on the upper deck.',
  ]], answer: ['Somebody up there is getting a sunburn on one side.', 'I would not want to look for a (football|punt) in that.', 'This is when I look my best. Get a camera over here.', 'If you are facing that end, you are catching it with your eyes shut.', 'My mother would make us all stand there for a picture.'] },
  sunset: { odds: 0.85, lines: [[
    'And there goes the sun, down behind the stadium.', 'Would you look at that sky. Orange, pink, all of it.', 'The sun is down, and we have got plenty of football left.', 'What a sunset over this place. Take a second and look at that.', 'The last of the sun is slipping off the upper deck.',
  ]], answer: ['It is like a painting. It is like a painting of a man getting tackled.', 'Twenty bucks says somebody is getting proposed to up there.', 'Pretty. Now somebody hit somebody.', 'You cannot get that from the couch. Well. You can. Stay there.', 'I am not crying. That is mustard.'],
  saltyAnswer: ['Holy shit, that is pretty. Do not tell anybody I said that.', 'God damn, look at that sky. I almost missed a play.'] },
  lampsOn: { odds: 0.8, lines: [[
    'And here come the lights.', 'They have turned the lights on, bank by bank.', 'Lights are coming up all the way around the stadium. This is a night game now.', 'There go the lights. It feels like a different game all of a sudden.', 'The lamps are warming up. It has gone dark in a hurry.',
  ]], answer: ['About time. I was calling this by smell.', 'That is somebody\'s whole electric bill.', 'Now it is football.', 'Everybody hits harder under the lights. That is science.', 'I felt that hum in my fillings.'],
  saltyAnswer: ['Finally! I could not see a damn thing!', 'Lights on, baby! Now somebody get their ass knocked off!'] },
};

/** What gets said when the weather turns: `sky.news` in game/weather.js. Between plays, and only when it happens. */
export const SKY_CALLS = {
  fogIn: { odds: 0.95, lines: [[
    'Look out past the open end. There is fog (rolling|creeping|coming) in.', 'Here comes the fog, folks, right over the (wall|back of the stands).', 'We had a clear look at everything a minute ago. Now there is fog moving in.',
    'The skyline is starting to disappear. That is fog.', 'Something is rolling in off the parking lot, and it is not the tailgate smoke.', 'The far end of the field is getting (soft|hazy|hard to make out). We have fog.',
  ]], answer: ['I do not like it. That is how pirates get you.', 'Nobody ordered that.', 'I left my car out there. I may never see it again.', 'Well, there goes the blimp shot.', 'If I hear a foghorn I am leaving.'],
  saltyAnswer: ['Oh, hell no. I have seen this movie.', 'Great. Now I cannot see shit from TWO directions.'] },
  fogBack: { odds: 0.75, lines: [[
    'The fog is thickening up again.', 'And here comes another bank of it.', 'It is closing back in down there.', 'I had the far goalposts a minute ago. (Now they are gone|They have gone again).', 'That fog is sitting right back down on the field.',
    'It has come in thicker this time.',
  ]], answer: ['It went out for a smoke and came back.', 'I can see my hand. I would not swear to whose hand it is.', 'Somebody shut a window.', 'Just tell me when there is a touchdown.', 'I am calling the rest of this by ear.'],
  saltyAnswer: ['Oh, come on. I had JUST found the damn field.', 'I have no idea what the hell is going on down there.'] },
  fogThins: { odds: 0.75, lines: [[
    'The fog is thinning out a little.', 'You can see the far end zone again.', 'It is lifting some. There are the (goalposts|people in the far seats).', 'That is better. We have got most of the field back.', 'A little breeze, and the fog is starting to break up.',
    'It is opening up down there. (For now, anyway|Enjoy it while it lasts).',
  ]], answer: ['Oh, look. There WAS a game going on.', 'There are more people here than I thought.', 'I liked it better when I could not see their faces.', 'I have been waving at a trash can for an hour.', 'So that is what the score is.'],
  saltyAnswer: ['There it is! There is the damn field!', 'Well, shit, there are a lot of people in here.'] },
  fogOut: { odds: 0.95, lines: [[
    'And just like that, the fog has cleared (up|out).', 'The fog has burned off. You can see all the way out to the skyline.', 'We have come out of the fog. What a difference.', 'That fog has gone, and it is a whole new (view|ball game) from up here.', 'Clear as a bell out there now. The fog is gone.',
    'The last of the fog is blowing out over the open end.',
  ]], answer: ['Now they have no excuses. Neither do I.', 'So THAT is where we are.', 'I had my eyes closed. What did I miss?', 'Hello, city. You look terrible.', 'Somebody find my car.'],
  saltyAnswer: ['Thank God. I have been making shit up for an hour.', 'I can see! I can see every dumb son of a bitch in here!'] },
  downpour: { odds: 0.8, lines: [[
    'And here it comes again, (harder|heavier) this time.', 'Oh, the sky has opened up now.', 'It is (hammering|pouring|bucketing) down out there.', 'The rain has really picked up.', 'Listen to that on the roof of the booth. That is a downpour.', 'You can see it coming across the field in sheets.',
    'If you thought it was wet before, (look at this|here you go).',
  ]], answer: ['Somebody up there pulled the plug.', 'I have taken showers with less water in them.', 'Build a boat. I mean it.', 'That is not rain. That is a car wash.', 'Every hot dog bun in this stadium is ruined.', 'Good. Wash the rust off them.'],
  saltyAnswer: ['Holy shit, it is coming down sideways.', 'It is pissing down out there.'] },
  slackens: { odds: 0.75, lines: [[
    'The rain is letting up a little.', 'It has slowed down to a (drizzle|sprinkle).', 'We are getting a break in the rain here.', 'That has eased off. The field has not dried any, though.', 'It is not coming down like it was.', 'A few hoods are coming down around the stadium. The rain has backed off.',
  ]], answer: ['It is reloading.', 'Do not put that umbrella away.', 'The sky is taking a time out.', 'The damage is done. Look at that grass. What grass?', 'My shoes are still squeaking.'],
  saltyAnswer: ['About damn time.', 'It is just catching its breath, the bastard.'] },
  squall: { odds: 0.8, lines: [[
    'Here comes another burst of snow.', 'It is really snowing now.', 'The snow has picked up again. (Big|Fat|Heavy) flakes, too.', 'That is a proper squall blowing through.', 'It is coming down thick now. You can hardly see the numbers.', 'And the snow is coming down (harder|heavier) than it has all day.',
  ]], answer: ['I am going to go lie down in it.', 'School is cancelled.', 'It is like living inside a pillow fight.', 'Somebody shake this thing again!', 'I want a sled and I want it now.'],
  saltyAnswer: ['Holy shit, it is a snow globe!', 'My ass is frozen to this chair.'] },
  snowEases: { odds: 0.7, lines: [[
    'The snow is easing up a bit.', 'Just a few flakes now.', 'We have a break in the snow, and the crew is running for the shovels.', 'It has let up. What is on the ground is staying there, though.', 'The snow has slowed down for the moment.',
  ]], answer: ['Boo. Bring it back.', 'Quick, somebody find the fifty.', 'That is just the sky getting its breath.', 'Good. I can feel one of my ears.', 'There is a man out there with a leaf blower. That is my hero.'],
  saltyAnswer: ['Good. I cannot feel my damn face.', 'Shovel faster, you beautiful bastards!'] },
  whiteout: { odds: 0.95, lines: [[
    'Whiteout! We have a whiteout down there!', 'I have lost the far side of the field completely.', 'That is a total whiteout. You cannot see the (crowd|stands|scoreboard).', 'The wind has got hold of it now, and everything has gone white.', 'Folks at home, your set is fine. That is the snow.',
    'Everything past the thirty has (vanished|just gone).',
  ]], answer: ['Is anybody down there? Hello?', 'I am looking at a blank sheet of paper.', 'Throw a flare up!', 'I hope they are still playing. I would have no idea.', 'This is what the inside of a marshmallow looks like.', 'Tie a rope around the kicker.'],
  saltyAnswer: ['I cannot see a goddamn thing!', 'What the hell happened to the football game?'] },
  whiteOver: { odds: 0.8, lines: [[
    'All right, we can see the field again.', 'That gust has blown itself out. There they are.', 'And the picture comes back. Everybody still there?', 'That one has blown through. More where it came from, I would think.', 'We have our football field back.',
  ]], answer: ['Count them. Make sure we did not lose one.', 'I was just getting used to it.', 'Oh good. I still work here.', 'There is a guy facing the wrong way.', 'I thought I had died. It was very peaceful.'],
  saltyAnswer: ['Jesus, there they are.', 'Well, damn. I had a nap going.'] },
  pilingUp: { odds: 0.9, lines: [[
    'The snow is starting to pile up on that field.', 'There is more white than green down there now.', 'It was a dusting at the kickoff. (Look at it now|It is not a dusting any more).', 'You can see every footprint out there. The snow is getting deep.', 'The grass has just about disappeared.',
  ]], answer: ['There is a linebacker out there somewhere. We will find him in April.', 'You could lose a kicker in that.', 'You can see who has been running and who has been standing around.', 'I would pay for one snowball. One.', 'They are not lines any more. They are rumors.'],
  saltyAnswer: ['That is up to their ass out there!', 'Nobody knows where the hell the goal line is.'] },
  mudBath: { odds: 0.9, lines: [[
    'That field is turning into a (swamp|mud pit|pig pen).', 'There is not much grass left in the middle of that field.', 'All this rain has chewed that field right up.', 'It is a mud bath down there now.', 'You cannot tell (the teams|their numbers) apart, they are so muddy.', 'Every step they take, that field gets a little worse.',
  ]], answer: ['Now THAT is a football field.', 'Somebody is going to lose a shoe. Somebody is going to lose a leg.', 'You could plant corn in it.', 'The laundry crew just quit.', 'I would like to be buried in that. Not soon.', 'There are pigs that would turn that down.'],
  saltyAnswer: ['Look at that slop! God damn, that is beautiful!', 'That is not a field. That is shit soup.'] },
};

/** And when it turns on the far side of the glass, in a stadium with a window. */
Object.assign(SKY_CALLS, {
  glassRain: { odds: 0.8, lines: [[
    'Listen to the rain on that roof! It is (hammering|bucketing) down out there.', 'It has opened up outside. Look at it (running|streaming) down the glass.', 'That is a downpour out there, and it is bone dry in here.', 'You can hardly see the city for the rain on that glass.', 'The heavens have opened outside. In here, nobody is even damp.',
  ]], answer: ['Best seat in the house: inside it.', 'Somebody out there is very sad about his hot dog.', 'I take back everything I said about roofs.', 'I hope that glass is thick.', 'Do not open a window.'],
  saltyAnswer: ['Ha! Look at those poor bastards in the parking lot!', 'It is pissing down out there and I am in my socks.'] },
  glassSnow: { odds: 0.8, lines: [[
    'Look out of that end! The snow is (really coming down|blowing sideways) out there.', 'You can barely see the skyline. That is a proper snowstorm outside.', 'It is a blizzard on that side of the glass and seventy degrees on this one.', 'More snow outside, and it is starting to (pile up|gather) on the roof.', 'What a picture that is, through the glass. Snow (everywhere|as far as you can see).',
  ]], answer: ['I should have worn boots for the walk out.', 'Somebody is going to have to dig out my car.', 'It is so pretty. Keep it out there.', 'I am pressing my nose on the glass at halftime.', 'Imagine being good at football and ALSO warm.'],
  saltyAnswer: ['Hell of a night to be on this side of it.', 'We are never getting home. Damn. Order more wings.'] },
  glassFog: { odds: 0.8, lines: [[
    'The skyline has (gone|disappeared). That is fog, right up against the glass.', 'Fog coming in outside. The city is just about gone.', 'You had a nice view out of that end. You do not now. That is fog.', 'It is getting (thick|gray) out there past the glass.',
  ]], answer: ['It cannot get in. Right? It cannot get in?', 'Somebody turn the city back on.', 'It is like being inside a ping pong ball.', 'I never trusted that skyline.'],
  saltyAnswer: ['Where the hell did the city go?', 'Creepy as hell, and I love it.'] },
  glassSunset: { odds: 0.95, lines: [[
    'Take a look out of that end. The sun is going down behind the (city|skyline).', 'What a sunset that is, through all of that glass.', 'The whole building has gone (orange|gold). Look at that sky.', 'There goes the sun, and every bit of it is coming in through that wall.',
  ]], answer: ['Whoever thought of that window, I would like to buy you a beer.', 'It is like church, with tackling.', 'I am not crying. It is the glare.', 'Somebody drop back and look at it. Not you, quarterback.'],
  saltyAnswer: ['God damn, that is pretty. All right, hit somebody.', 'Well, shit. That is better than the game.'] },
});
