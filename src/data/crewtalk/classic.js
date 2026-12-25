import { of, any } from './weigh.js';

/** CHIP STEELE, crisp and tidy, talks to "folks". BIG DADDY REX, hungry, and misses hitting people. */
export default {
  tackle: {
    lines: [
      of('none', 'No sale (there|today), folks. {D} shut the door.', 'Mark it down as nothing at all for {P}.', 'Nothing doing, folks. {D} had the welcome mat rolled up.', '{P} into a crowd, and the crowd wins.', 'Put a (zero|goose egg) in that box, folks.', 'Up the middle goes {P}, and up the middle he stays.', '{P} knocks. {D} does not answer.', 'No gain, folks, and {D} is the reason (why|for it).'),
      of('short', 'A (tough|gritty|hard) {GN} for {P}, and he earned every inch.', '(Chalk up|Mark down|Jot down) {GN} for {P}.', '{P} lowers the shoulder and gets {GN}, folks.', 'Call it {GN}. {D} (on the stop|makes the stop|brings him down).', 'A lunch-pail {GN} for {P}.', '{P} takes what is there, and what is there is {GN}.', 'Short and sweet, folks. {GN} for {P}.', '{D} wraps up {P} after {GN}. (Textbook|Just like they teach it).'),
      of('mid', 'A (tidy|handsome|healthy) {GN} for {P}.', '{P} picks up {GN}. Good, honest football, folks.', 'Put {GN} in the book for {P}.', '(Smartly|Nicely|Neatly) done by {P}, good for {GN}.', 'There is your bread and butter, folks. {P} for {GN}.', 'Pencil in {GN}, folks. Better yet, use a pen.', '{P} slides, cuts, and (collects|pockets) {GN}.', 'Folks, that is {GN}, and {P} made it look (easy|like a walk in the park).'),
      of('long', '{P} is off to the races, folks! {D} finally hauls him in at {SPOT}!', 'A big one for {P}! Mark it down at {SPOT}!', '(Hold the phone|Stop the presses|Hang on to your hats), folks! {P} is loose! He is all the way to {SPOT}!', 'My, oh my, what a run by {P}! They will spot it at {SPOT}!', 'Folks, if you went to the kitchen, you missed it! {P}, out to {SPOT}!'),
      of('first', 'Move the chains, folks. {P} has the first down.', 'That will do it. First down, {P}.', 'First down, folks, and {P} had (some|room) to spare.'),
    ],
    salty: [
      of('none', 'Not a goddamn inch, folks.', 'Well, that was a (load|bucket|pile) of nothing. Pardon me, folks. A shitload of nothing.'),
      of('mid', 'A damn fine {GN} for {P}, folks.', '{P} hauls ass for {GN}. Mark it down.'),
      of('long', 'Holy shit, folks! Mark THAT down! {P}, out to {SPOT}!'),
    ],
    answer: [
      of('none', 'He ran into {D} like I run into a buffet.', 'That hole was closed. (Permanently|For renovations|For the season).', 'That is what I call a (full plate|heaping helping) of nothing.', 'He got stood up like my prom date. I was the one who did not show.', 'That is a cold breakfast right there.', '{D} hit him so square I got jealous.', 'I would like that one (framed|bronzed|on a T-shirt).'),
      of('short', 'That was a snack. I want a meal, Chip.', 'You know what fixes that? (Hitting somebody|Violence|A bigger fullback).', 'That is a cracker with no cheese on it.', 'Lower the pads! Lower them! Get them down in the basement!', 'He got a bite. That is all. One bite.', 'I like it. It is ugly, and it hurt somebody.', 'I have gotten more yards going to the refrigerator.', 'My rookie year, that was a (big gain|highlight|parade).'),
      of('mid', 'Now we are cooking.', 'He is one missed tackle away from dessert.', 'I would have hit him sooner. And later.', 'Second helping! Go get a second helping!', 'He took that hit like a side of beef, and I mean that kindly.', 'I could eat that play with a spoon.', 'Somebody owes that man a (pork chop|steak|meat loaf).', 'That is the kind of run that makes a linebacker rethink his life.'),
      of('long', 'That defense left the refrigerator door wide open!', 'Somebody missed a tackle, and somebody is getting yelled at.', 'All you can eat, Chip! All you can EAT!', 'I count four men who should have hit him. I would have hit all four.', 'Oh, that is a whole Thanksgiving!', 'In my day somebody would have tripped him from the bench. It was me. I did that.'),
    ],
    saltyAnswer: [
      of('none', 'He got his ass handed to him on a dinner plate.', 'Right in the goddamn breadbasket. Beautiful.'),
      of('mid', 'That is a big-boy run. That is a grown-ass man run.', 'Who the hell is supposed to tackle him, my aunt?'),
      of('long', 'Tackle him! Somebody tackle the son of a bitch! Do I have to come down there?', 'That is some piss-poor tackling, and I am getting hungry just being mad about it.'),
    ],
  },
  caught: { lines: [
    any('Chalk up a catch for {P}!', '{P} has it, folks!', 'Right on the (button|money|numbers) to {P}!', 'Special delivery for {P}!', 'Signed, sealed, and caught by {P}!', 'Hits {P} right in stride, folks!', 'That is a strike to {P}!', '{P} hauls it in, neat as (you please|a pin)!', 'And there is {P}, right on time!'),
  ] },
  incomplete: {
    lines: [any('No good, folks. {QB} would like that one back.', 'Nobody home, and it falls incomplete.', 'Incomplete, folks, and it is {ND}.', '{QB} missed him by a (mile|country mile|city block).', 'That one sails into the cheap seats.', 'Off the mark from {QB}. Mark it down.', 'Right idea, wrong (zip code|address|street).')],
    answer: [any('I have thrown a sandwich better than that.', 'That is what you get for not running it down somebody\'s throat.', 'You know who never throws an incomplete? A fullback.', 'He threw that like it was hot.', 'I would have caught it. In my teeth.', 'Every one of those is a play where nobody got hit. Think about that.', 'The ball has a shape, Chip. Use the shape.', 'That pass had no (gravy|mustard|seasoning) on it.')],
    saltyAnswer: [any('My dog throws better than that, and he is dead, God damn it.', 'What the hell was he looking at, the hot dog man? So was I.')],
  },
  stuffed: {
    lines: [any('{D} says no, folks, and {P} is going backward.', 'That is a loss, folks. {D} got there with the mail.', '{D} meets him at the door and shows him the (street|curb|sidewalk).', 'Backward goes {P}. {D} would not hear of it.', 'You can give that one to {D}, folks. All of it.')],
    answer: [any('THAT is a man who skipped lunch and is mad about it.', 'Get in there, hit somebody, go home. That is the whole playbook.', 'I felt that in my good (hip|knee|ear).', 'That is how you ruin a man\'s supper.', 'He went through that line like I go through (ribs|a bag of chips|a wedding cake).', 'That one deserves a sauce.')],
    saltyAnswer: [any('He knocked the shit out of him, and it was only a handoff!')],
  },
  sack: {
    lines: [any('Down goes {QB}, folks! {P} with the sack!', 'Mark it down! That is a sack for {P}!', '{P} is in there like he had a key!', 'Folks, {QB} never saw {P}, and he may not see much for a minute!', 'Bring a stretcher and a sandwich! {P} got him!')],
    answer: [any('I can smell the turf from here. It smells like VICTORY and a little like onions.', 'He hit him like he owed him (lunch|money|a pickup truck).', 'You never forget your first one, Chip. Mine cried.', 'That is a full rack!', 'Wrap him up, and take him home in a box!', 'Oh, I miss that sound.')],
  },
  bigHit: { lines: [any('Folks, did you hear THAT? {P} on {D}!', 'Good night, nurse! {P} just flattened {D}!', '{P} rang the bell, folks, and {D} is the bell!', 'Mark that down in RED INK! {P}!')], answer: [any('That one goes on the refrigerator.', 'I have a tear in my eye, and it is not the onions.', 'Somebody check him for a pulse and a parking ticket.', 'Oh, that is well done. That is WELL done. Char on it and everything.', 'I hit a man like that once. We exchange (Christmas|birthday|sympathy) cards.')] },
  brokenUp: { lines: [any('{P} gets a mitt on it, folks!', 'Batted away by {P}, and good for him!', '{P} says not today, folks!')], answer: [any('Next time hit him AND the ball.', 'That is a waiter dropping the tray, and I could cry.', 'He slapped that thing like a mosquito.')] },
  drop: { lines: [any('Oh, folks, {P} had it, and then he did not.', 'In and out of the hands of {P}! Mark it down, sadly.')], answer: [any('You drop a plate in my house, you do not get another plate.', 'He took his eyes off the food, Chip. Never take your eyes off the food.', 'Hands like two canned hams.')] },
  fumble: { lines: [any('Loose ball, folks! Everybody in!', 'It is on the carpet! {D} jarred it out of there!')], answer: [any('Loose ball! That is a free turkey, Chip! You JUMP on a free turkey!', 'I am out of my chair! I am looking for a helmet!', 'Bite somebody! It is legal at the bottom!', 'You carry it like a sandwich, son, not like a purse!')] },
  intercept: { lines: [any('Picked off! {P} has it, folks, and {QB} has his head in his hands!', 'That is the wrong shirt, folks! {P} takes it away!', 'Stolen by {P}! Call the (authorities|sheriff|insurance man)!')], answer: [any('Thank you very much, says the defense! I will take that to go!', 'Now hit the quarterback! It is allowed! He is a tackler now!', 'He read that like a menu.', 'That is what happens when you skip breakfast. You make bad decisions.')] },
  punt: { lines: [any('Mark it down as a punt, folks.', 'Here comes the punter, folks. Stretch your legs.', '{T} will kick it, and live to fight another day.', 'Fourth down, folks, and the better part of valor.')], answer: [any('A punt is the (salad|boiled turnip|plain oatmeal) of football.', 'I am going to use this time to eat something.', 'I once blocked a punt with my face. Won the game. Lost the face.', 'Go for it! What are you saving it for?', 'Nobody ever built a statue of a punt, Chip.')] },
  fgGood: { lines: [any('Straight and true, folks! {SC}!', 'Right down Main Street from {KD}! {SC}!', 'Three more on the board, folks. {SC}.')], answer: [any('Three is an appetizer.', 'He gets to go home clean. It is not right.', 'I will take it, but I will not enjoy it.')] },
  fgMiss: { lines: [any('No good, folks! He left it out there!', 'Wide of the mark from {KD}, folks.')], answer: [any('This is why you should not let a man in one clean sock decide your evening.', 'One job! And it is not even a hard one! Nobody hits you!', 'Make him run laps. Make him run laps around ME.')] },
  sideline: { lines: [any('{P} takes the exit ramp at {SPOT}, folks.', 'Out of bounds goes {P}, at {SPOT}.')], answer: [any('Turn it up! There is a man right there to hit!', 'I never went out of bounds in my life. I did not know where it was.', 'He went out of there like the check was coming.')] },
  spinoff: { lines: [any('{P} is still on his feet, folks!', 'He had him, and then he had an armful of air!')], answer: [any('You do not hug him! You HIT him!', 'He came out of there like a greased ham.', 'Wrap UP! Like a burrito!')] },
  lateHit: { lines: [any('Well after the bell, folks, and nobody seems to mind!')], answer: [any('I am not saying it is right. I am saying I miss it.', 'That is just good manners where I come from.', 'He dropped something. He was helping him look for it.', 'Late? I call that thorough.')] },
  turnoverOnDowns: { lines: [any('They rolled the dice, folks, and the dice rolled off the table.')], answer: [any('I would go for it again. I would go for it from the parking lot.', 'Put a big fella in there, and give HIM the ball. Give it to me.')] },
  setup: {
    lines: [
      of('d1', 'First down, folks. {QB} surveys the scene.', '{QB} brings them up, folks. Fresh set.', 'Here we go, folks. {DD} at {SPOT}.'),
      of('d2', '{DD}, folks. Plenty of playbook left.', 'Second down, and {QB} is barking.', '{DD}, and {MATE} is unwrapping something.'),
      of('d3', 'Third down, folks. Money down.', '{DD}. (Lean in|Sit up|Hush now), folks.', 'Here it is, folks. {DD}, and it is a big one.'),
      of('d4', 'Fourth down, folks! They are leaving them out there!', 'Well, how about that. They are going for it, folks!'),
    ],
    answer: [any('Hit somebody. That is my analysis.', 'I smell a run. Or a hot dog. One of those.', 'Watch that linebacker. He has mean ankles.', 'If they throw it, I am going to be sick.', 'Somebody down there is about to get knocked loose from his shoes.', 'I have a feeling. It may be the (chili|nachos|third bratwurst).')],
  },
  onFire: { answer: [any('Do not put him out! Get marshmallows!', 'You could cook on him. I would.')] },
  recover: { lines: [any('{P} is on it, folks! {T} ball!', 'At the bottom of the pile, folks, it is {P}!')], answer: [any('I lost two teeth in a pile like that. I also found three.')] },
  closeGame: { lines: [any('{SC}, folks, and do not even think about warming up the car.')], answer: [any('I am so nervous I stopped eating. That is a lie. I am eating faster.')] },
  golden: { lines: [any('Golden hour, folks. Bring the kids to the window.')], answer: [any('The whole field looks like it was dipped in butter.')] },
  sunset: { lines: [any('The sun is down, folks, right on schedule. Mark it down.')], answer: [any('That sky is the color of a good ham.', 'It looks like a big sherbet, Chip.')] },
  lampsOn: { lines: [any('Up come the lights, folks, and good evening to you.')], answer: [any('That is how my refrigerator looks at midnight.')] },
  // Chip believes in statistics. Rex believes in gravy, and curses.
  jinx: { lines: [
    of('jUnder', 'Get your pencils out, folks. {P} has not missed from under {JX} all season.', 'Here is one for the scrapbook, folks. Inside {JX}, {P} has been perfect.'),
    of('jRow', 'Mark it down, folks. {JN} in a row for {P}.', 'That is {JN} straight for {P}, folks, neat as a pin.'),
    of('jPerfect', 'Folks, {P} is {JN} for {JN} this year. Not a blot in the book.'),
    of('jToday', '{JT} for {JT} today, folks. {P} is tidy as a sock drawer.'),
  ], answer: [any('Chip! You do not say that with food in the room!', 'I just lost my appetite. Do you know how serious that is?', 'You put a hex on him, Chip. That man was a good egg, and you cracked him.', 'My grandmother would have hit you with a ladle.', 'I dropped my sandwich. That is how you know it is bad.')] },
  jinxed: { lines: [any('No good, folks. And I am putting my pencil down for the night.', 'He missed it, folks. I would like to strike that last remark.')], answer: [any('You cooked him, Chip! You cooked him well done!', 'That is what you get for reading out loud!', 'You owe that boy a dinner. You owe ME a dinner.')] },
  jinxBeat: { lines: [any('It is good, folks! Facts are facts! {SC}!', 'Right through, folks, and my pencil is vindicated! {SC}!')], answer: [any('I ate four hot dogs during that kick. From nerves.', 'He has the stomach for it. I do not, and look at my stomach.')] },
};
