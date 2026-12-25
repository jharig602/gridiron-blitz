/**
 * THE JINX. A kicker lines one up and somebody in the booth says how good he has been lately, which is the worst
 * thing anybody can do to a kicker. What is said is always true: see `claimFor` in game/kicking.js. That it was
 * said makes the kick harder: see KICK.JINX.
 *
 * Shape and slots as data/calls.js, and three more: {JX} the distance he has not missed from inside, {JN} how many
 * in a row, or how many for how many, {JT} made today. TAGS: jUnder · jRow · jPerfect · jToday
 */
export const JINX_CALLS = {
  // --- before the kick ------------------------------------------------------------------------------------------
  jinx: {
    odds: 0.75,
    lines: [
      { when: 'jUnder', say: [
        '{P} has not missed from under {JX} all season.', 'Inside of {JX} this year, {P} has not missed one.', 'From under {JX}, {P} has been perfect this season.',
        'You get {P} inside {JX}, and it is automatic.', '{P} has yet to miss from inside {JX} this year.', 'Here is a number for you. Misses from under {JX} this season for {P}: zero.',
        'This is well inside {JX}, and {P} does not miss from there.', 'Nobody has seen {P} miss from under {JX} this year.', 'Under {JX} yards, {P} (is|has been) money in the bank.',
        'Put {P} inside {JX}, and you can start writing down the three.',
      ] },
      { when: 'jRow', say: [
        '{P} has made {JN} in a row.', '{JN} straight for {P} coming into this one.', '{P} has hit his last {JN}.', 'That is {JN} kicks in a row now for {P}. Here comes the next one.',
        '{P} is riding a streak of {JN} straight.', 'It has been a good long while since {P} missed. {JN} in a row.', '{P}, {JN} straight, and he looks (calm|cool|easy) as you please.',
      ] },
      { when: 'jPerfect', say: [
        '{P} is {JN} for {JN} this season.', 'He is perfect on the year. {JN} for {JN}, is {P}.', '{P} has not missed a field goal all year.', 'Every kick {P} has tried this season has gone through. All {JN} of them.',
        'There is one perfect man left on this field, and it is {P}. {JN} for {JN}.', 'Has {P} missed this season? He has not.', '{P} does not know what a miss looks like this year.',
      ] },
      { when: 'jToday', say: [
        '{P} already has {JT} today, and he has not missed.', '{JT} tries, {JT} makes today for {P}.', '{P} has been perfect today. {JT} for {JT}.',
        'He has made all {JT} he has tried today, {P}.', '{P} has had the good foot today. {JT} for {JT}.',
      ] },
    ],
    salty: [
      { when: 'jUnder', say: ['{P} does not miss from under {JX}. He just goddamn does not.', 'Under {JX}, this son of a bitch is automatic.', '{P} has not missed from inside {JX} all damn year.', 'From under {JX}? {P} could make this shit in his sleep.'] },
      { when: 'jRow', say: ['{JN} in a row for {P}. The bastard cannot miss.', '{P} has hit {JN} fucking straight.', '{JN} straight. {P} has ice water in his damn veins.'] },
      { when: 'jPerfect', say: ['{P} is {JN} for {JN}. Not one goddamn miss all year.', '{P} has not missed shit this season.', 'Perfect all year, this magnificent bastard. {JN} for {JN}.'] },
      { when: 'jToday', say: ['{JT} for {JT} today. {P} is kicking the shit out of it.', '{P} has not missed a damn thing today.'] },
    ],
    answer: [
      'Why would you SAY that?', 'Oh, {MATE}. Oh, no. What have you done?', 'Do not say that! Not out loud!', 'Take it back. Take it back right now.', 'Well, that is that, then. He is going to miss.',
      'You never, ever say that before the kick.', 'Knock on something, {MATE}. Knock on ANYTHING.', 'I am going to pretend I did not hear that.', 'His mother is watching, {MATE}, and she heard you.',
      'If he misses, I am telling everybody it was you.', 'There are rules, {MATE}. There are only about three, and that is one of them.', 'I just felt a cold wind come through here.',
      'And there goes his whole night.', 'You are a menace, you know that?', 'Somebody throw salt over something.', 'He heard you. Look at him. He HEARD you.', 'I would like it on the record that I said nothing.',
    ],
    saltyAnswer: [
      'Why the hell would you SAY that?', 'You just killed him. You killed that poor bastard.', 'Shut your damn mouth, {MATE}!', 'Oh, you jinxed the shit out of him.', 'Jesus, {MATE}, are you new? You do not SAY that!',
      'You dumbass. You beautiful dumbass.', 'What the fuck, {MATE}? He was fine! He was FINE!', 'If he shanks this, I am coming across this goddamn desk.',
    ],
  },
  // --- and he missed it -----------------------------------------------------------------------------------------
  jinxed: {
    odds: 1,
    lines: [[
      'No good! He MISSED it! I... oh, no.', 'It is no good! And I had just said it!', 'He missed! That one might be on me.', 'No good from {KD}! I should have kept my mouth shut.', 'NO GOOD! Well. I will not be saying that again.',
      'He missed it! Of all the times!', 'It is off, it is no good, and I owe {P} a letter.', 'No! From {KD}, no good! I am so sorry, {P}.', 'He has missed! And everybody in this building is looking at me.',
    ]],
    salty: [[
      'NO GOOD! Oh, shit. That was me.', 'He missed the son of a bitch! I did that!', 'No good! Me and my big fucking mouth!', 'He MISSED! God damn it, I just SAID it!',
    ]],
    answer: [
      'I TOLD you! I told you not to say it!', 'You did that. That was you. You own that.', 'And that, {MATE}, is why we do not say things.', 'Do not look at the kicker. Look in the mirror.', 'Three points. You cost them three points, from a chair.',
      'I hope you are proud of yourself.', 'They should put YOUR name on the stat sheet.', 'Lock the door. They are coming up here.', 'He was fine until you opened your mouth.', 'Find another way home tonight, {MATE}.',
      'It is the oldest rule in the book, and the book is very short.', 'You could have talked about the weather. You could have talked about ANYTHING.',
    ],
    saltyAnswer: [
      'You jinxed him! You goddamn JINXED him!', 'I told you to shut the hell up!', 'That is your fault, you jackass, and everybody knows it.', 'One sentence. You fucked up a man\'s whole season with one sentence.', 'Go down there and apologize to that poor son of a bitch.',
    ],
  },
  // --- and he made it anyway ------------------------------------------------------------------------------------
  jinxBeat: {
    odds: 0.9,
    lines: [[
      'It is GOOD! There is no such thing as a jinx!', 'He got it! And I can breathe again. {SC}.', 'Right through! You see? You SEE? {SC}!', 'It is good from {KD}! I never doubted it. I doubted it a little.', '{P} makes it anyway! {SC}!',
      'Good! {P} does not believe in jinxes, and neither do I. {SC}.', 'He splits them! I am off the hook! {SC}!', 'Up, and through! That is what I was trying to TELL you! {SC}!',
    ]],
    salty: [[
      'It is GOOD! Jinx THAT, you superstitious bastard!', 'He nailed the son of a bitch! {SC}! I am a free man!', 'Good! Oh, thank Christ. {SC}.', 'He made the goddamn thing! What jinx?! {SC}!',
    ]],
    answer: [
      'You got lucky. HE got lucky. Everybody got lucky.', 'Do not ever do that to me again.', 'I aged about four years there, {MATE}.', 'He made it in spite of you. Write that down.', 'Fine. But do not push it.',
      'That man just beat the wind, the rush, and you.', 'I am still not speaking to you.', 'Next time, just read the score.', 'I had my eyes closed. Did it go in?', 'Give that kicker a raise. He had you on his back.',
    ],
    saltyAnswer: [
      'You lucky son of a bitch.', 'I damn near had a heart attack, you ass.', 'He beat the curse. Tough little bastard.', 'Do that again and I am turning off your damn microphone.',
    ],
  },
};
