import { of, any } from './weigh.js';

/** GRADY BOONE, neighborly, front-porch comparisons. COUSIN EARL, tall tales, bad inventions, livestock. */
export default {
  tackle: {
    lines: [
      of('none', 'Well, he went to the well, neighbors, and there was no water in it.', '{P} got about as far as the (mailbox|porch swing|front gate).', 'Nothing there, neighbors. {D} already had the gate shut.', 'That one never got off the porch.', '{P} plowed right into {D}, and the plow broke.', 'No gain. {D} was leaning on the fence, just waiting for him.', 'He is no farther along than when he started, neighbors.', 'Bless his heart, {P} went nowhere.'),
      of('short', '{P} for {GN}. It is not much, but it is paid for.', 'A little {GN} there, neighbors.', '{P} scratches out {GN}, like a hen in the (yard|gravel|garden).', 'That is {GN} for {P}, and {D} saw him to the door.', '{GN}, neighbors. Every little bit helps when you are canning.', '{P} leans into it for {GN}. Slow and steady.', 'Put {GN} in the coffee can, neighbors.', 'It took some digging, but {P} found {GN}.'),
      of('mid', '{P} moseys on for {GN}.', 'That is a good {GN}, neighbors. That will feed a family.', '{P} for {GN}, and he wiped his feet on the way in.', 'Now that is a nice (straight furrow|clean row|tidy haircut) by {P}. {GN}.', '{P} went right through the garden for {GN}.', 'Well, that was smooth as a church fan. {GN} for {P}.', '{GN} for {P}, neighbors, and not a drop spilled.', '{P} takes the back road and gets {GN}.'),
      of('long', 'Well, look at {P}! Somebody left the gate open! He is out to {SPOT}!', '{P} is running like (supper is on the table|the barn is on fire|he heard the ice cream truck)! Out to {SPOT}!', 'Land sakes, neighbors! {P} is clear down to {SPOT}!', 'He is out in the open pasture now! {D} finally ropes him at {SPOT}!', 'Call the kids in here! {P} is loose, all the way to {SPOT}!'),
      of('first', 'That is a first down, neighbors. Pour yourself another glass of tea.', 'First down, {P}. Now they can sit a spell.', 'He has got enough for the first, and a little for the neighbors.'),
    ],
    salty: [
      of('none', 'Not a damn thing there, neighbors.', 'Well, shit. Excuse me. Nothing there at all.'),
      of('mid', 'That is a hell of a nice {GN} by {P}, neighbors.'),
      of('long', 'Well, I will be goddamned! {P} is all the way out to {SPOT}!'),
    ],
    answer: [
      of('none', 'I hit a fence post like that once. The fence post is fine.', 'He went nowhere, and he got there early.', 'That is like trying to give a cat a bath.', 'I have seen a (couch|dead tree|parked tractor) make more progress.', 'My truck did that this morning. Just that same noise.', 'You cannot go through a cow, son. You have to go around the cow.', 'I had a lawn mower that quit on me like that. I invented it.'),
      of('short', 'I have had haircuts that took longer.', 'That is about how far my truck goes on a tank.', 'I have pulled a calf farther than that, and he did not want to go either.', 'That is a two-biscuit gain. I am used to four.', 'He is stubborn. I like that in a mule, and I like it in him.', 'I had a rooster who would fight for less than that.', 'Slow, but you know what? So is a tractor, and look what it gets done.', 'That is progress. That is what the doctor told me too.'),
      of('mid', 'He runs like a hog that heard a cooler open.', 'I am working on a shoe for that. It has a small propeller.', 'I had a goat that moved like that. We never did find him.', 'He is slicker than a (pocketful of pudding|catfish in a bathtub|buttered doorknob).', 'I would not try to tackle that with a tractor.', 'He went through there like a raccoon through a screen porch.', 'That is how I left my second wedding.', 'I got a patent on something like that. It exploded, but only the once.'),
      of('long', 'Good night! He went through there like my uncle through a fence!', 'I clocked a turkey at that speed one time. Nobody believed me then either.', 'Somebody get a net! And a sandwich, in case he is hungry!', 'He is running like he owes somebody a boat!', 'I have only been that fast once, and there were bees.', 'You could put a saddle on that and win a county fair.'),
    ],
    saltyAnswer: [
      of('none', 'He ran into that like a dumb-ass cow into a new fence.', 'That was as useful as a trapdoor on a goddamn canoe.'),
      of('mid', 'He is slicker than snot on a doorknob, God damn.', 'He took off like a scalded-ass dog.'),
      of('long', 'Hot damn! He shit and got!', 'I have not seen anybody run like that since the still blew up.'),
    ],
  },
  caught: { lines: [
    any('{P} plucked that like a (peach|ripe tomato|low apple).', '{P} has it, neighbors, soft as biscuits.', 'Right in the bread box! {P} has it!', 'That one landed on {P} like a butterfly.', '{P} gathered that in like eggs.', 'He laid it right on the windowsill for {P}.', '{P} has got it, neighbors, and he said thank you.', 'Now that was pretty. {P} with the catch.'),
  ] },
  incomplete: {
    lines: [any('That one got away from him, neighbors.', 'He threw that one clear over the henhouse.', 'Well, that is in the creek.', 'Nobody home at that address, neighbors. {ND}.', '{QB} let that one go like a kite with no string.', 'It is down in the weeds. Incomplete.', 'That ball is going to need a ride home.')],
    answer: [any('I throw better than that when I am throwing something away.', 'I invented a football that comes back. It came back. I have a scar.', 'He was aiming at the water tower, and he got close.', 'My aunt throws horseshoes harder than that, and she is mad at everybody.', 'That was wobblier than my porch.', 'Nobody was open, and he found him.', 'A duck would be embarrassed to fly like that.')],
    saltyAnswer: [any('That was uglier than a possum\'s ass.', 'He threw that like it had shit on it.')],
  },
  stuffed: {
    lines: [any('{D} was sitting on the porch waiting for him.', 'Backward, neighbors. {D} caught him before he got his boots on.', '{D} came through there like a bull through wet laundry.', 'That is {GN} going the wrong way down a one-way road.')],
    answer: [any('That play had a flat tire before it left the driveway.', 'He got turned around like a dog in a car.', 'I backed a trailer up like that once. Into a pond.', 'That went south faster than my uncle when the sheriff came.', 'It is like I always say. I forget how it goes, but it applies.')],
  },
  sack: {
    lines: [any('Well, {P} just came through the screen door, and {QB} is down!', 'Timber! There goes {QB}! {P} had the axe!', '{P} got to him like a dog to a dropped pork chop!', 'They caught {QB} in the open field with no umbrella!')],
    answer: [any('He got rolled up like a (cheap rug|sleeping bag|biscuit).', 'I have been hit like that. It was a gate. Then it was the gate again.', 'You could put a scarecrow back there and lose fewer yards.', 'That is what happens when you stand still in a pasture.', 'I am building him a helmet with a mirror on it.', 'He is going to be picking grass out of there till Easter.')],
  },
  bigHit: { lines: [any('Oh, neighbors! {P} just put {D} in the root cellar!', '{D} got hit by the whole barn, and the barn is named {P}!', 'That shook the dishes, neighbors! {P}!')], answer: [any('That boy\'s ancestors felt that.', 'I saw a truck do that to a mailbox.', 'He knocked him so far back he can vote in the last election.', 'He is going to wake up speaking chicken.', 'I hope he left a forwarding address.')] },
  brokenUp: { lines: [any('{P} got a paw on it, neighbors!', '{P} shooed that away like a (fly|crow|traveling salesman)!')], answer: [any('He swatted that like it was after his potato salad.', 'That was a good shoo. I know a good shoo.')] },
  drop: { lines: [any('Oh, he had it, and he let the pie hit the floor.', 'Right through the fingers of {P}. Bless his heart.')], answer: [any('Slippery as a baby hog. I have dropped several.', 'I have a glove for that. You can never take it off, is the trouble.')] },
  fumble: { lines: [any('It is loose, neighbors! It is hopping around like a frog in a skillet!', 'The gate is open, and the chicken is out! Loose ball!')], answer: [any('I invented a sticky football once. We could not get it off my cousin.', 'Fall on it! Fall on it like it is the last biscuit!', 'It is jumping around like a cricket in a bucket!')] },
  intercept: { lines: [any('Oh, he threw that right over the fence to the neighbors! {P} has it!', 'Well, {QB} just gave away the good silver. {P} has it!', 'Wrong mailbox, neighbors! {P} picks it off!')], answer: [any('Never throw a thing you are not ready to lose. I learned that with a boat anchor.', 'He read that like a church bulletin.', 'That is like leaving a pie on the sill and going on vacation.')] },
  punt: { lines: [any('They will send it down the road, neighbors.', 'Time to kick it on over to the neighbors.', 'Fourth down, and they will put this one out to pasture.')], answer: [any('I punted a pumpkin forty yards once. Do not do that.', 'My granddad kicked a mule once. It was not forty yards, but he was.', 'That is the only thing I ever saw go up that my cousin did not shoot at.')] },
  fgGood: { lines: [any('Right through the barn doors! {SC}!', 'That is three more eggs in the basket, neighbors. {SC}.')], answer: [any('I could not have kicked that better, and I have never kicked one.', 'Straight as my sister.')] },
  fgMiss: { lines: [any('Oh, neighbors, it slid off the plate. No good.')], answer: [any('He pulled that like a calf out of a ditch.', 'The wind got it. There is no wind. The wind got HIM.')] },
  sideline: { lines: [any('{P} hops the fence at {SPOT}.', 'He stepped off the porch at {SPOT}, neighbors.')], answer: [any('He ran out of yard. Happens to my dog every day.')] },
  spinoff: { lines: [any('He is still going, neighbors! They had him by the overalls, and he left the overalls!')], answer: [any('It is like trying to hug a sprinkler.', 'You have got to grab a hog by the back legs. Same thing.')] },
  lateHit: { lines: [any('Now, neighbors, the dinner bell had already rung on that one.')], answer: [any('That is how the family reunion got canceled.', 'He is going to have to bring that boy\'s mother a casserole.', 'I got hit like that at a christening.')] },
  turnoverOnDowns: { lines: [any('They bet the farm, neighbors, and {F} have got the farm.')], answer: [any('I lost a boat that way.')] },
  setup: {
    lines: [
      of('d1', 'First down, neighbors, from {SPOT}. Let us see what is growing.', '{QB} has them gathered around like story time.', 'Fresh set of downs, and the evening is young.'),
      of('d2', '{DD}, neighbors. No hurry.', 'Second down. {QB} is looking it over like a used truck.', '{DD}. Somebody is fixing to do something.'),
      of('d3', '{DD}, neighbors. Put the knitting down for this one.', 'Third down. This is where the corn gets separated from the cob.', '{DD}. My coffee is getting cold, and I do not even care.'),
      of('d4', 'Well, neighbors, they are going to go for it. I would not have, but I am seventy-one.', 'Fourth down, and nobody told the punter.'),
    ],
    answer: [any('I have got a gadget in the truck that would tell us what play this is. It is a chicken.', 'My knee says pass. My other knee does not talk.', 'I would give it to the fast one.', 'That boy on the end looks like somebody who stole my canoe.', 'If they run left, I owe a man a goat.', 'I do not know what that formation is, but I have seen geese do it.')],
  },
  onFire: { answer: [any('Do not pour water on it, that is a grease fire!')] },
  recover: { lines: [any('{P} has got it, neighbors. Hugging it like a found dog.')], answer: [any('I was in a pile like that at a buffet once.')] },
  closeGame: { lines: [any('{SC}, neighbors. Go wake up Grandpa.')], answer: [any('I am so nervous I could invent something.')] },
  golden: { lines: [any('It is getting on toward porch time, neighbors.')], answer: [any('That is about when my chickens go in. The ones that come back.')] },
  sunset: { lines: [any('Well, there she goes, neighbors, down behind the hill. Pretty as a quilt.')], answer: [any('I tried to follow the sun home once. I ran out of gas in Ohio.')] },
  lampsOn: { lines: [any('Somebody found the porch light, neighbors.')], answer: [any('Every moth in the county just looked up.')] },
  // Grady is only being neighborly. Earl knows eleven kinds of bad luck and has had them all.
  jinx: { lines: [
    of('jUnder', 'Well, neighbors, {P} has not missed one from under {JX} all year long.', 'Inside of {JX}, neighbors, {P} is as sure as sunup.'),
    of('jRow', 'That is {JN} in a row for {P}, neighbors. Steady as a fence post.'),
    of('jPerfect', '{P} has not missed a one this year, neighbors. {JN} for {JN}.'),
    of('jToday', '{JT} for {JT} today, neighbors. {P} could kick one over the silo.'),
  ], answer: [any('Grady, my uncle said a thing like that once, and the barn fell on him.', 'Oh, now you have gone and done it. I had a goose go bad that way.', 'Turn around three times and spit, Grady. Not on me.', 'I knew a fella said his roof never leaked. He lives in a boat now.', 'You want to bury a potato at midnight to undo that one.')] },
  jinxed: { lines: [any('Oh, neighbors, he missed it. And I believe I am the reason.', 'No good, neighbors. I ought to have talked about the corn.')], answer: [any('I had a potato right here in my pocket, Grady. You only had to ask.', 'That is just what happened to the goose.')] },
  jinxBeat: { lines: [any('Well, how about that, neighbors! Good as gold! {SC}!', 'It went through, neighbors, and I can sleep tonight. {SC}.')], answer: [any('I had my fingers crossed, Grady. All nine of them.', 'That boy must have a rabbit in his shoe. A whole one.')] },
};
