/**
 * THE LONG STORIES, and the other things each pair says that nobody else would. A game gets one
 * saga, told in instalments between plays; the booth picks the one it told longest ago. Format as in
 * data/bartalk.js. Instalments are told in order, and any of them may be the last a game has time for.
 */
export const SAGAS = {
  classic: {
    open: [
      ['p: Hello again, everybody. Chip Steele with you, and next to me, taking up most of the booth, Big Daddy Rex.', 'c: They gave me the wide chair, Chip. I feel respected.'],
      ['p: Welcome in, folks. Chip Steele and Big Daddy Rex, and there is nowhere I would rather be.', 'c: I would rather be DOWN there. But they took my pads.'],
      ['p: It is football time. I am Chip Steele, he is Big Daddy Rex.', 'c: And that smell is the sausage cart. Let us get this thing going.'],
      ['p: Good to be back with you. Chip and Rex here.', 'c: I have a good feeling about today, Chip. Somebody is losing a shoe.'],
      ['p: From high above the field, Chip Steele and Big Daddy Rex.', 'c: I took the stairs. Do not talk to me for a minute.'],
    ],
    idle: [
      ['c: I wore number sixty-six. You know why?', 'p: Why?', 'c: It was the biggest shirt.'],
      ['p: Rex, your tie is in your soup.', 'c: That is where I keep it.'],
      ['c: You ever been hit, Chip? Really hit?', 'p: I was in a fender bender.', 'c: That is adorable.'],
      ['c: They asked me to do a cooking show.', 'p: What did you make?', 'c: A mess, and then a phone call.'],
      ['p: You have been awfully quiet, Rex.', 'c: I was chewing.'],
    ],
    sagas: [
      [
        ['c: Chip, I think my barbecue is haunted.', 'p: Your barbecue.', 'c: It lights itself. Every Tuesday.'],
        ['p: Rex, back to the haunted barbecue for a second.', 'c: So I sat up with it. All night. Lawn chair, flashlight, coleslaw.'],
        ['c: Three in the morning, the lid opens. By itself, Chip.', 'p: What did you do?', 'c: I put a rib on it. I am not made of stone.'],
        ['p: So who was lighting the barbecue?', 'c: It was my neighbor. He has been cooking on it for six years.', 'p: Were you angry?', 'c: Chip, his brisket is <goddamn >outstanding.'],
      ],
      [
        ['c: I entered a dance contest.', 'p: You did not.', 'c: My wife signed me up. Ballroom. I own a cummerbund now.'],
        ['p: How did the dance contest go?', 'c: Round one, I dipped her. Round two, I dropped her.', 'p: Oh, Rex.', 'c: She bounced right up. That is why I married her.'],
        ['c: So we are in the finals. It is us and two eighty-year-olds from Tampa.', 'p: That does not sound so bad.', 'c: Chip, they were ANIMALS.'],
        ['p: Did you win the dance contest or not?', 'c: Second place. I lost to a man with a new hip.', 'p: That is nothing to be ashamed of.', 'c: He did the splits, Chip. He did the <damn >splits.'],
      ],
      [
        ['c: I got a letter from a fella who says he is me.', 'p: What do you mean?', 'c: He signs it Big Daddy Rex. He does birthday parties.'],
        ['c: So I hired him. The other me.', 'p: You hired your own impersonator?', 'c: For my own birthday. I wanted to see.'],
        ['p: Well? Was he any good?', 'c: He was better, Chip. The kids liked him better. My MOTHER liked him better.'],
        ['p: Whatever became of the other Rex?', 'c: We split it up. He does weddings, I do football.', 'p: So which one are you?', 'c: Look at the size of this sandwich and ask me again.'],
      ],
    ],
  },
  quick: {
    open: [
      ['p: We are live and we are loud! Dee Quick, Tank Molina, let us GO!', 'c: I am ready, Dee. I did my stretches. I pulled something.'],
      ['p: Hey, hey, hey! Dee Quick here with the big man, Tank Molina.', 'c: Watch the trenches today, everybody. Do it for me.'],
      ['p: Buckle up! It is Dee and Tank, and these two teams do not like each other.', 'c: I love everybody out there, Dee. Especially the guards.'],
      ['p: Dee Quick on the call, Tank Molina on his third breakfast.', 'c: Fourth. You stepped out.'],
    ],
    idle: [
      ['c: A center touches the ball on every play, Dee. EVERY play. Nobody asks for his autograph.', 'p: Did you ever ask for one?', 'c: I have eleven of them. Framed.'],
      ['p: Tank, are you hugging the monitor?', 'c: Did you see that combo block?'],
      ['p: I had two coffees and a soda.', 'c: I can tell. You just called that last play before it happened.'],
      ['c: You know what a good stance looks like? It looks like a man about to lift a piano.', 'p: Have you lifted a piano?', 'c: It was in my way.'],
      ['c: I wrote a poem about the offensive line.', 'p: Let us hear it.', 'c: "Big men. Small thanks." That is the poem.'],
    ],
    sagas: [
      [
        ['c: My daughter wants me to coach her soccer team, Dee.', 'p: You do not know anything about soccer.', 'c: I know. I taught them a three-point stance.'],
        ['p: How is the soccer team, Tank?', 'c: We had our first game. Nobody got past us. Nobody got NEAR us.', 'p: How many whistles?', 'c: All of them.'],
        ['c: So the league had a meeting. About me.', 'p: What did they say?', 'c: They said six-year-olds cannot pancake each other. I said, clearly, they CAN.'],
        ['p: Did you finish the soccer season?', 'c: Undefeated, untied, and uninvited.', 'p: And your daughter?', 'c: She has scholarship offers from two wrestling programs. I am so <damn >proud.'],
      ],
      [
        ['c: I am on a diet, Dee.', 'p: Good for you! What kind?', 'c: I do not know. I ate the pamphlet.'],
        ['p: Still on the diet, Tank?', 'c: They give you a little bag of nuts. For the day. I had it in the elevator.'],
        ['c: The diet lady called.', 'p: What did she say?', 'c: She said to write down everything I eat. I am going to need a bigger truck.'],
        ['p: Final update on the diet?', 'c: I lost four pounds.', 'p: Tank, that is great!', 'c: And then I found them. They were at the <goddamn >buffet.'],
      ],
      [
        ['c: I bought a tiny car, Dee.', 'p: How tiny?', 'c: I do not get in it. I put it on.'],
        ['c: So I got stuck in the tiny car.', 'p: Where?', 'c: The drive-through. I was there so long they gave me a name tag.'],
        ['p: How did you get out of the car, Tank?', 'c: Four firemen and a stick of butter.', 'p: And then you sold it?', 'c: No, then I ate the butter.'],
        ['p: So what happened to the tiny car?', 'c: My old line coach took it.', 'p: He is bigger than you!', 'c: He wears it better.'],
      ],
    ],
  },
  county: {
    open: [
      ['p: Howdy, folks. Grady Boone up here with Earl, and it is a fine day for it.', 'c: I parked on the grass, Grady. If you hear a tow truck, holler.'],
      ['p: Pull up a chair, neighbors. Grady and Earl have got you.', 'c: I brought my own chair. It is a bucket.'],
      ['p: Well, here we are again. Grady Boone, and my cousin Earl, who promised to behave.', 'c: I had my fingers crossed.'],
      ['p: Welcome to it, everybody. Grady and Earl, and a cooler we do not discuss.', 'c: Do not discuss it, Grady!'],
    ],
    idle: [
      ['c: That fella is quicker than a cat in a room full of rocking chairs.', 'p: That is pretty quick, Earl.'],
      ['p: They have got a lot of buttons up here, Earl.', 'c: I pressed the red one.', 'p: What did it do?', 'c: We will find out.'],
      ['c: Grady, what is that fella on the sideline doing?', 'p: That is yoga, Earl.', 'c: Should we call somebody?'],
      ['c: My rooster is a <mean little >fan of the visiting team.', 'p: How can you tell?', 'c: He just looks at me.'],
      ['c: I grew a tomato that looks like the governor.', 'p: What did you do with it?', 'c: Voted against it.'],
    ],
    sagas: [
      [
        ['c: Grady, I bought a boat off a fella at a yard sale.', 'p: What did you pay?', 'c: Two hens and an apology.'],
        ['p: How is that boat, Earl?', 'c: Well, it floats. It just does not like to do it on top.'],
        ['c: So the boat is on the bottom of the pond, and I am sitting in it.', 'p: Were you all right?', 'c: Water was up to my hat. I kept fishing.'],
        ['p: You ever get that boat up?', 'c: Did not need to. The catfish moved in. I charge them rent.', 'p: You do not.', 'c: I get it one <damn >fillet at a time.'],
      ],
      [
        ['c: My mama is feuding with the church organist.', 'p: Over what?', 'c: Potato salad. It has gotten ugly.'],
        ['p: Any word on the potato salad war?', 'c: Somebody switched the sugar and the salt at the picnic. The preacher cried.'],
        ['c: So now they have got sides, Grady. Mustard people and mayonnaise people. My own uncle will not wave at me.', 'p: Which side are you on?', 'c: I am a coleslaw man. I am in hiding.'],
        ['p: Did they ever settle the potato salad business?', 'c: They found out it was the same recipe.', 'p: No!', 'c: Same grandmother. They are cousins. Everybody is <goddamn >cousins, Grady.'],
      ],
      [
        ['c: There is something living under my porch.', 'p: What kind of something?', 'c: The kind that hums.'],
        ['p: What about that thing under the porch, Earl?', 'c: I put out a plate. The plate came back WASHED.'],
        ['c: So I crawled under there with a flashlight.', 'p: And?', 'c: He has got a rug, Grady. He has got a LAMP.'],
        ['p: Earl. Who is under the porch?', 'c: It is Dale. From the feed store. His wife threw him out in March.', 'p: Is that why you do not say hello to Dale?', 'c: I say hello to him every <damn >morning. Through the floor.'],
      ],
    ],
  },
  import: {
    open: [
      ['p: Hello and welcome. Pip Ashworth here, and I have finally learned what a down is.', 'c: He has not. Sal DeMarco, folks. Sit down, order something.'],
      ['p: Good day to you all. Pip Ashworth, alongside Mister Sal DeMarco.', 'c: Mister! You hear that? Get this guy a drink.'],
      ['p: Pip Ashworth with you. I have brought a flask of tea.', 'c: And I fixed it for him. You are welcome, Pip.'],
      ['p: Welcome, everyone. I am Pip, this is Sal, and the men down there are extremely cross with each other.', 'c: That is the best preview I have heard all year.'],
    ],
    idle: [
      ['p: Sal, why is it called a football if they hardly ever kick it?', 'c: Why is it called a sofa bed if you cannot do either one?'],
      ['p: That gentleman is wearing cheese.', 'c: That is formal wear, Pip.'],
      ['p: At home we would sing something at a moment like this.', 'c: Go ahead.', 'p: I shall not.', 'c: Coward.'],
      ['c: My cousin Vinnie says this game is fixed.', 'p: Is it?', 'c: Vinnie says everything is fixed. Vinnie has a broken car.'],
      ['p: I have grown rather fond of the punter.', 'c: Of course you have.'],
    ],
    sagas: [
      [
        ['p: Sal, I have been driving on the wrong side of the road.', 'c: How long?', 'p: Since Tuesday.'],
        ['c: Finish the car thing. You were on the wrong side.', 'p: I was, and a policeman pulled me over. He was charming. He asked me to say "schedule."'],
        ['p: So now I am at the station, saying "schedule" to eleven officers.', 'c: Did they charge you?', 'p: They bought me lunch.'],
        ['c: So how does the police thing end?', 'p: I am reading at the chief\'s wedding.', 'c: Get out of here.', 'p: Saturday. I am <bloody >terrified.'],
      ],
      [
        ['c: The health inspector is coming to my place on Monday.', 'p: Is that a problem?', 'c: There is a guy living in the walk-in, Pip.'],
        ['p: The man in your refrigerator, Sal. Is he a friend?', 'c: He is a pastry chef. He says it is good for the butter.'],
        ['c: So the inspector opens the walk-in. There is my guy. In a scarf.', 'p: Oh, no.', 'c: He hands her a cannoli.'],
        ['p: Did you pass the inspection?', 'c: Pass? She MARRIED him.', 'p: No!', 'c: June wedding. In the <goddamn >walk-in. Everybody wore coats.'],
      ],
      [
        ['p: Sal has entered me in a hot dog contest.', 'c: He has got a gift, folks. He does not know it yet.'],
        ['c: Tell them about the practice, Pip.', 'p: I had one. With a knife and fork. It took forty minutes.', 'c: He asked for a NAPKIN.'],
        ['p: So there I was, on the stage, in a bib.', 'c: Guy next to him is named The Furnace.', 'p: Lovely man. Two children.'],
        ['c: Tell them how you did.', 'p: I ate one and a half.', 'c: But he got a standing ovation.', 'p: I had said "pardon me" after each bite. They found it <bloody >moving.'],
      ],
    ],
  },
  elite: {
    open: [
      ['p: This is the one everybody has been waiting for. I am Sterling Voss. With me, as always, Walt Okafor.', 'c: I could not sleep last night, Sterling. I kept seeing that weak-side blitz.'],
      ['p: Good evening, and welcome to the big one. Sterling Voss and Walt Okafor.', 'c: Listen to that crowd. You feel that in the desk.'],
      ['p: The whole league is watching tonight. So are we. Sterling Voss, Walt Okafor.', 'c: Somebody makes a name for himself on a night like this. I have seen it happen.'],
      ['p: Two teams. One night. No place to hide. I am Sterling Voss, he is Walt Okafor.', 'c: Did you practice that in the car?', 'p: I did.'],
    ],
    idle: [
      ['c: I counted eleven different fronts on tape. ELEVEN.', 'p: And how many have we seen?', 'c: Two. I want my weekend back.'],
      ['p: Walt, you are drawing on the desk.', 'c: That is cover three. It wipes off.', 'p: It did not last week.'],
      ['p: The lights, the crowd, the cold air. You do not get this on a Tuesday.', 'c: You should see my Tuesdays.'],
      ['c: You ever notice the great ones never look at the clock?', 'p: What do they look at?', 'c: The other fella\'s feet.'],
      ['p: I am told that suit has its own insurance, Walt.', 'c: It has its own seat on the plane.'],
    ],
    sagas: [
      [
        ['p: Walt and I are not speaking about the chess game.', 'c: He moved a piece while I was in the restroom.', 'p: I did not.'],
        ['c: I had him in four moves, Sterling. FOUR.', 'p: You had a cough drop where your bishop used to be.'],
        ['p: We have asked for the hotel security tape.', 'c: And we are going to WATCH it. With the sound on.'],
        ['p: All right, Walt. Tell them who moved the piece.', 'c: It was the maid.', 'p: And?', 'c: It was a better move than either one of us had. She has us both in <damn >check.'],
      ],
      [
        ['p: Walt has written a novel.', 'c: I told you that in confidence.', 'p: You told me in a hotel lobby.'],
        ['p: What is the novel about, Walt?', 'c: A quarterback who solves crimes.', 'p: Is he a good quarterback?', 'c: He is a GREAT quarterback.'],
        ['p: I have read the first chapter. He is six foot five.', 'c: It is fiction, Sterling.', 'p: He has your exact mustache.'],
        ['p: Walt, who did it? In the novel.', 'c: The announcer.', 'p: Which announcer?', 'c: Tall fella. Silver hair. Talks too <goddamn >much.'],
      ],
      [
        ['c: Sterling will not tell anybody his real first name.', 'p: It is Sterling.', 'c: I have seen the luggage tag.'],
        ['c: It starts with an M, folks.', 'p: Walt.', 'c: I am a patient man. I have three more quarters.'],
        ['p: I will give you a hundred dollars to stop.', 'c: His mother told me. I called his MOTHER.'],
        ['p: Go ahead, then. Say it.', 'c: No. A man\'s name is his own business.', 'p: Thank you, Walt.', 'c: Good night, Melvin.'],
      ],
    ],
  },
};
