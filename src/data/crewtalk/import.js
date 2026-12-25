import { of, any } from './weigh.js';

/** PIP ASHWORTH, polite, delighted, not certain of the rules. SAL DEMARCO, it is all a bar, a tab or a bet. */
export default {
  tackle: {
    lines: [
      of('none', 'He appears to have gone nowhere at all. Is that (all right|allowed|the plan)?', 'Oh, bad luck, {P}. Straight into {D}.', 'A great deal of effort there from {P}, and no actual movement.', 'He ran, he met {D}, and that was rather the end of it.', 'Nothing gained. A quiet moment for everyone.', '{P} asked very politely, and {D} said no.', 'Hm. I believe the idea is to go forward.', 'Well, he is certainly lying down now.'),
      of('short', '{P} with {GN}. Modest, but terribly brave.', 'A small advance for {P}. {GN}, I make it.', '{GN} there. One does not like to be greedy.', '{P} nips through for {GN} before {D} has a word.', 'Only {GN}, but the attitude was first-rate.', 'He has {GN}, and a man sitting on his head.', 'A sensible {GN} from {P}. My mother would approve.', 'Ooh, that looked sore. {GN} for {P}.'),
      of('mid', 'That is rather good! {GN} for {P}!', '{P} trots along for {GN}. Lovely stuff.', 'And {P} takes {GN}, thank you very much.', 'Oh, nicely done! {P}, {GN}, and barely a hair out of place!', 'Look at {P} go! {GN}! I am getting the hang of this!', 'He has gone round the (houses|corner|back) for {GN}. Splendid.', '{GN}! That is a proper bit of running by {P}!', 'I have written down {GN}. I have also drawn a little star.'),
      of('long', 'I say, he is AWAY! {P}! Somebody ought to stop him! Ah, they have, at {SPOT}!', 'Marvelous running from {P}! All the way to {SPOT}! I am standing up!', 'Oh, run, you magnificent man! {P}! To {SPOT}!', 'Good Lord! {P} has simply left! He is at {SPOT}!', 'I have spilled my tea! {P} is at {SPOT}, and I have spilled my tea!'),
      of('first', 'That is a first down! I am nearly certain that is a first down!', 'And they get to start again! How generous!', 'First down! I do love it when the little chains move.'),
    ],
    salty: [
      of('none', 'Well, that was bloody pointless.', 'Absolutely bugger all there for {P}.'),
      of('mid', 'Bloody marvelous! {GN} for {P}!'),
      of('long', 'Bloody hell, he is off! {P}! {SPOT}! BLOODY HELL!'),
    ],
    answer: [
      of('none', 'He tried the door, Pip. The door was locked.', 'That is a no from {D}.', 'You are not on the list, pal.', 'That is a guy ordering at two in the morning. Kitchen is closed.', 'He got carded.', '{D} is working the door tonight.', 'Zero. You know what zero pays? Zero.'),
      of('short', 'That is a short pour.', 'That does not even cover the tip.', 'It is something. You put it in the jar.', 'I got regulars who move faster than that toward the bathroom.', 'He paid for that one. Cash.', 'You take the small ones, you do it all night, you own the building.', 'Eh. I have seen better, I have seen worse, I have seen worse today.', 'That is a well drink. It gets the job done.'),
      of('mid', 'Put it on his tab.', 'I got (ten|twenty|fifty) bucks says they run that again.', 'That is a regular, right there. He knows where he is going.', 'That is top shelf.', 'Give that man a round on the house. Not my house.', 'He slid through there like a guy ducking his ex-wife.', 'The over is looking very good, Pip. I will explain it later.', 'See, that is how you walk through a crowd without spilling.'),
      of('long', 'That guy ran out on the check!', 'He went through there like it was last call!', 'Somebody stop that guy! He has my umbrella!', 'I got a bouncer who runs like that. Away from things.', 'Pay the man! PAY the man!', 'I got a cousin in Jersey who just threw his shoe at the TV.'),
    ],
    saltyAnswer: [
      of('none', 'Get the fuck outta here with that.', 'He got tossed out on his ass, and he forgot his coat.'),
      of('mid', 'That is a big set of balls on that kid.', 'Look at this fucking guy! I love this fucking guy!'),
      of('long', 'Where the fuck is everybody? Is the whole defense in the bathroom?', 'Holy shit, that covers my rent!'),
    ],
  },
  caught: { lines: [
    any('Caught! {P}! Oh, well held!', 'Splendid hands from {P}!', '{P} has it! Both hands and everything!', 'Taken by {P}! In cricket he would be OUT, and here he is delighted!', 'Oh, that is a peach of a catch by {P}!', 'He threw it, and {P} caught it! It is a wonderfully simple game!', '{P}, snaffled that!', 'And it drops into the arms of {P}! How lovely!'),
  ] },
  incomplete: {
    lines: [any('Dropped to the ground, and I gather that does not count.', 'Ah. Nobody was standing there. One feels somebody ought to have been.', 'It has bounced. Bouncing is bad.', 'Rather a long way from anybody, that. {ND}.', 'Not {QB}\'s finest. {ND}, they tell me.', 'He has thrown it at the grass, and hit it.', 'Oh, unlucky. Or possibly just wrong.')],
    answer: [any('He threw that one to the parking lot.', 'I got a guy at the dartboard with better aim, and he has one eye.', 'That is a bad beat.', 'You throw like that in my place, you are paying for the window.', 'He had nobody. He was like me at my cousin\'s wedding.', 'Forget it. Next hand.', 'I would not bet on that arm with your money, Pip.')],
    saltyAnswer: [any('Who the fuck was that to? The guy selling peanuts?', 'I have seen drunks hit the toilet better than that.')],
  },
  stuffed: {
    lines: [any('Oh dear. That is the wrong direction, {P}.', '{D} has simply walked in and taken him home.', 'He is now behind where he began. I sympathize.', 'That is a loss of {GN}, and I should think some dignity.')],
    answer: [any('He got bounced before he got his coat off.', 'That is negative. You owe the house.', '{D} read him like a fake ID.', 'I threw a guy out backward like that once. Same face.', 'You cannot come in through the kitchen, pal.')],
  },
  sack: {
    lines: [any('He has caught the man with the ball! Before he could throw it! Is that rude? It looked rude!', '{QB} is on his back! {P} did that! I saw him!', 'Oh, my! {P} arrived without an appointment!', '{P} has sat on {QB}! That is a sack! I know that one!')],
    answer: [any('He never saw the tab coming.', 'That is a guy who said something about my mother.', 'Two bouncers, one loudmouth, same result.', 'He hung around too long. I tell people. I flick the lights.', 'Somebody call him a cab.', 'That is why you sit facing the door.')],
  },
  bigHit: { lines: [any('Crikey! {D} has been posted back to his family!', 'I felt that in my waistcoat! {P} on {D}!', 'Is there a doctor? Is there a PRIEST? {P}!')], answer: [any('He is going to need a steak. Not to eat.', 'I heard that, and I am on the other side of glass.', 'That was a car door.', 'He hit him into next week\'s specials.', 'They would close me down for that.')] },
  brokenUp: { lines: [any('Denied! {P} had a jolly good reach there!', '{P} gets a hand to it! Like a keeper! Marvelous!')], answer: [any('Hands off the merchandise.', 'He cut that guy off. Good bartending.')] },
  drop: { lines: [any('Oh, butterfingers! He will be so cross with himself!', 'He had it! It was in his actual hands!')], answer: [any('You break it, you bought it.', 'I fired a busboy for less than that.')] },
  fumble: { lines: [any('He has let go of it! Everybody, he has let GO of it!', 'It is rolling about! Pick it up! Any of you!')], answer: [any('You drop a glass in my bar, you pay for the glass.', 'Finders keepers! That is the law!', 'It is like when somebody drops a twenty!')] },
  intercept: { lines: [any('Hang on, that is the other chap! {P} has it! He is not on their side at all!', '{P} has intercepted it! What a thoroughly rude and wonderful thing to do!', 'He has thrown it to the wrong gentleman!')], answer: [any('You hand me your wallet, I am keeping the wallet.', 'That is what we call a tip.', 'He telegraphed that. He might as well have mailed me a key.')] },
  punt: { lines: [any('They are giving it back on purpose. I have asked, and it is on purpose.', 'Off it goes. A sad little boot.', 'And here is the kicking chap. He has been so patient.')], answer: [any('That is a guy going home early.', 'You know when you fold a pair of fours? That.', 'Smart. You never chase your losses.')] },
  fgGood: { lines: [any('Over the bar and through the sticks! That one I do know!', 'A lovely clean strike! Three points! {SC}!')], answer: [any('Three. It is not a party, but it is a start.', 'Small bills. I take small bills.')] },
  fgMiss: { lines: [any('Oh, hard lines! It has gone past the outside!')], answer: [any('I had money on that. Forget I said that.', 'My guy is going to be calling me. Do not answer it.')] },
  sideline: { lines: [any('He has popped out for some air at {SPOT}.', '{P} has left the field at {SPOT}. I believe he may come back.')], answer: [any('He took it outside. Good. Always take it outside.')] },
  spinoff: { lines: [any('He has wriggled free! Oh, you slippery thing, {P}!')], answer: [any('Like a guy with a tab. You turn around, he is gone.')] },
  lateHit: { lines: [any('But the whistle went! I distinctly heard a whistle!')], answer: [any('That one is getting settled out back, by the dumpster.', 'Hey, I did not see anything. You did not see anything.', 'That is how I met my brother-in-law.')] },
  turnoverOnDowns: { lines: [any('And they have to hand it over. Everybody is being very grown-up about it.')], answer: [any('All in on a pair of threes. I respect it. I will take the chips.')] },
  setup: {
    lines: [
      of('d1', 'A fresh start for {T}. Isn\'t that nice?', 'First down, at {SPOT}. I have a chart now.', 'They are having a little chat about it. Good to talk.'),
      of('d2', '{DD}. I am told that is a matter of opinion.', 'Second go. Everybody deserves a second go.', '{DD}, and {QB} is shouting numbers again. Not in order.'),
      of('d3', 'Third down! People have stood up! Should I stand up?', '{DD}. This is the important one. Or is that the next one?', 'Third time lucky! Do they say that here?'),
      of('d4', 'They are having one more go! Oh, how thrilling!', 'Fourth down, and nobody has fetched the kicking chap!'),
    ],
    answer: [any('Watch the big guy. The big guy always knows.', 'I got a feeling, and I got ten bucks.', 'It is going left. I heard it from a guy.', 'You see that safety? He is cheating. Good for him.', 'Everybody sit down, you are blocking the TV.', 'Whatever happens, Pip, tip your bartender.')],
  },
  onFire: { answer: [any('Somebody check my sprinklers.')] },
  recover: { lines: [any('{P} has it! He is underneath, bless him, but he has it!')], answer: [any('I found a watch in a pile like that. It was mine.')] },
  closeGame: { lines: [any('{SC}! I do not entirely follow it, and I cannot breathe!')], answer: [any('Nobody is leaving. You know what I would sell right now?')] },
  golden: { lines: [any('What a perfectly lovely evening. I feel I should be holding a small sandwich.')], answer: [any('This is happy hour, Pip. This is what it looks like from outside.')] },
  sunset: { lines: [any('Oh, do look at the sky! It is showing off!')], answer: [any('That is my place. That is when I turn the sign on.')] },
  lampsOn: { lines: [any('Somebody has put the big lights on! How exciting!')], answer: [any('When I do that, it means go home.')] },
  // Pip has read the statistics and has no idea what they do. Sal had money on it.
  jinx: { lines: [
    of('jUnder', 'I have a lovely little fact here! {P} has not missed from under {JX} all year!', 'It says here that inside {JX}, {P} simply does not miss! Marvelous!'),
    of('jRow', '{JN} in a row, it says! Isn\'t {P} splendid!'),
    of('jPerfect', '{P} has not missed one all year! {JN} for {JN}! How tidy!'),
    of('jToday', '{JT} for {JT} today! {P} is having a super time!'),
  ], answer: [any('Pip! What are you doing? I got money on this guy!', 'Take the paper away from him. Somebody take the paper away from him.', 'You know what we do in my neighborhood to a guy who says that? We move away from him.', 'Hold on. Hold on. I got to make a phone call before he kicks this.', 'I had a guy say that to me about a horse. The horse sat down.')] },
  jinxed: { lines: [any('Oh, no! It has not gone in! Was that something I said?', 'It has missed! Oh, I do feel dreadful!')], answer: [any('Was it something you SAID? It was EVERYTHING you said!', 'That is my rent, Pip! That was my rent, up there, not going in!')] },
  jinxBeat: { lines: [any('It is through! There we are! I knew my paper would not lie! {SC}!', 'Good! Oh, what a relief! {SC}!')], answer: [any('Okay. Okay. My guy is off the hook. I am off the hook. Never again.', 'I just made forty dollars, and I lost ten years.')] },
};
