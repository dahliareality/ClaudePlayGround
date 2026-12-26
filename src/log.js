// The logbook, written at ten each evening.
//
// The keeper only ever reports what the rest of the code says happened, so any
// entry can be checked by winding the clock back and looking out of the window.

(function (Holm) {
  'use strict';
  const { MIN, chance, rota, dayOf, at, minuteOf, dateOf, clock, daylight, moon, moonName, tides, weather,
    dayWeather, snowLying, auroraSeen, beaufort, windName, point, skyName, boatDue, boatComes, lastBoat,
    keeperOf, dogOf, plan, sealsSeen, ternsArrive, ternsLeave, geesePass, find } = Holm;

  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
  const LOG_TIME = 1320;

  function dateName(day) {
    const d = dateOf(day);
    return `${WEEKDAYS[d.weekday]} ${d.date} ${MONTHS[d.month - 1]} ${d.year}`;
  }

  // ---- Things that take a year --------------------------------------------

  // One project a year, told in the days on which it gets anywhere.
  const PROJECTS = [
    ['Cleared the workbench. This year I am building a boat. A small one.', 'Drew the boat on the back of a chart. It looks like a boat.', 'Laid the keel. It is straighter than I am.', 'Ribs in. She looks like something the gulls have finished with.', 'First planks on. Steamed them over the kettle.', 'Planked to the waterline. Ran out of the good nails and used the others.', 'Turned her over. Found out how heavy she is.', 'Caulked and tarred her. Also myself.', 'Launched her. She leaks, but evenly.', 'She has stopped leaking. I had nothing to do with it.', 'Hauled the boat out for the winter. Still haven’t named her.'],
    ['Found an accordion under the stairs. It is not mine.', 'The accordion has two notes that stick. I have been avoiding them.', 'Can play the first half of a tune.', 'Can play the second half of the tune. Not yet on the same evening.', 'Played the whole tune through. Nobody to tell, so I am telling you.', 'Learning a waltz. My left hand has not been informed.', 'Played on the bench. A seal came up, listened, and went down again.', 'Took the accordion to pieces and unstuck the two notes. Now I miss them.', 'The waltz is coming on.', 'Played the waltz for the crew of the boat. One of them danced with a sack of flour.'],
    ['Have decided to measure the island properly.', 'Paced the island end to end. 214 paces.', 'Paced it again. 209. Either it is shrinking or I am more confident.', 'Made a measuring chain from old rigging.', 'The chain says 171 metres. It said 168 on the way back.', 'Started drawing the map. North is at the top, out of politeness.', 'Named the rocks at the east point. There were nineteen and I ran out of relatives.', 'Inked the coastline. It is out of date twice a day.', 'Finished the map. Put a small cross where I was standing.', 'Hung the map in the kitchen. I find I look at it to see where the kitchen is.'],
    ['Resolved to write down every bird. Began with gull.', 'Forty species in the bird book. Thirty-one of them are gull, on review.', 'Drew an oystercatcher. It has come out looking pleased.', 'The ink froze, so did today’s bird in pencil.', 'Wrote a page on terns. They read it over my shoulder and attacked.', 'Saw a bird I can’t name. Left a blank page for it.', 'Something small and yellow on the washing line, a very long way from wherever it lives.', 'It is on page sixty of the bird book that I have started to like the gulls.', 'The bird I couldn’t name came back. Still can’t. Wished it good evening.', 'Finished the bird book. The last page is gull again.'],
    ['Took down the kitchen clock, which has never been right.', 'The clock is in forty-one pieces. It had been in forty, by the diagram.', 'Cleaned every wheel of the clock. Found a dead moth in the escapement and felt I understood it.', 'Put the clock together. It runs backwards.', 'The clock runs forwards. It gains an hour a day, which at least shows willing.', 'Got the clock to within ten minutes.', 'Clock and tide table agree. Shook hands with myself.', 'The clock stopped. So did I, for a while, to listen.', 'Clock going again. It was the piece I had left over.', 'Someone on the boat asked the time and I was able to say.'],
    ['Reading the encyclopaedia this year, in order. A.', 'Encyclopaedia: Bees. We have none. I would have liked to know sooner what we were missing.', 'Encyclopaedia: finished D. Dew is more complicated than it looks.', 'Encyclopaedia: read about Gravity and then dropped the book.', 'Encyclopaedia: Islands. Rather general, I thought.', 'Encyclopaedia: Lighthouses. Four mistakes. Have written to them.', 'Encyclopaedia: volume M to O is missing. I shall have to work out the Moon for myself.', 'Encyclopaedia: they have written back about the lighthouses. They concede two.', 'Encyclopaedia: Silence. A short article.', 'Encyclopaedia: finished. The last entry is Zygote, which seems like the wrong way round.'],
  ];

  // Letters, one on the first boat of each month. S is the keeper's sibling.
  const LETTERS = [
    ['S has bought a piano. S does not play the piano.', 'S’s piano does not fit through the door.', 'The piano is in S’s garden under a sail.', 'S has started lessons, outdoors.', 'S writes that a blackbird is nesting in the piano, so lessons are off.', 'The eggs in S’s piano have hatched. All four.', 'S’s blackbirds have flown. Lessons are on again.', 'S has taken out a window to get the piano in.', 'S’s piano is indoors. The window is not back.', 'S can play something slow. It gets quite cold in there, S says.', 'The window is back in at S’s.', 'S is giving a small concert at Christmas and has saved me a chair, and says to look at it as a chair, not a reproach.'],
    ['S has entered the town’s marrow competition, which is in September. It is January.', 'S has sent away for seed.', 'S has opinions about soil now.', 'S’s seeds are in.', 'S has a shoot. There was a drawing of it, life size.', 'S sings to the marrow. I am asked not to repeat this.', 'S’s neighbour also has a marrow. Relations are cool.', 'S has slept in the garden twice, on guard.', 'S came second. The neighbour was third. S considers this a victory.', 'S has eaten nothing but marrow for a month.', 'S and the neighbour have been seen having coffee.', 'S is spending Christmas with the neighbour. The marrow was not mentioned.'],
    ['S has got a post at the school, teaching geography.', 'S’s class wants to know if I am real.', 'S’s class has sent thirty questions. Number one: do I have a television.', 'Answered the questions. Number nineteen, am I lonely, took two evenings.', 'S’s class was satisfied with my answers, except number nineteen, which they would like me to look at again.', 'S’s class has drawn the lighthouse. In every one of them I am waving.', 'The school is closed for summer. S has been sleeping.', 'S writes from a tent.', 'S has a new class. They also want to know if I am real.', 'S’s class is putting on a play about the lighthouse. A boy called Otto is to be the lamp.', 'Otto has a cold. There is concern about the lamp.', 'S says the play went well. Otto stood on a chair and turned round slowly for forty minutes.'],
    ['S has a cough and says it’s nothing.', 'S’s cough is still nothing.', 'S has been to the doctor, about something else, S says.', 'S is in bed and bored, and writes six pages.', 'S has read everything in the house and has begun on the jam labels.', 'S was allowed out to the gate.', 'S walked to the harbour and looked in my direction. Couldn’t see me. Waved regardless.', 'S has put on weight and is proud of it.', 'S has been dancing. The doctor was there too and pretended not to see.', 'S has taken up swimming, in October.', 'S has made the doctor take up swimming.', 'S is well. I have read that letter several times.'],
    ['S has inherited a boat from someone S can’t place.', 'S has been to see the boat. It is under a tarpaulin and so far that is the best of it.', 'S has lifted the tarpaulin.', 'S has put the tarpaulin back.', 'S has decided to do the thing properly and has bought a hat.', 'S’s boat floats, on one side.', 'S has sailed to the harbour wall. It came as a surprise to both.', 'S has been as far as the lightship and was given soup.', 'S means to sail out here. I have written back about the currents, at length.', 'S has thought about the currents.', 'S has sold the boat and kept the hat.', 'S sent me the hat. It fits.'],
  ];

  // A new keeper has no half-finished business until their first new year.
  const settlingIn = (day) => dateOf(day).year === dateOf(keeperOf(day).since).year;
  const yearly = (key, year, list) => rota(key, year, list);

  function projectStep(day) {
    const { year, dayOfYear } = dateOf(day), steps = yearly('project', year, PROJECTS);
    const span = 340 / steps.length, step = (d) => Math.floor((d - 9) / span);
    return !settlingIn(day) && dayOfYear >= 9 && step(dayOfYear) !== step(dayOfYear - 1) ? steps[step(dayOfYear)] ?? null : null;
  }

  function letter(day) {
    if (!boatComes(day) || settlingIn(day)) return null;
    const { year, month } = dateOf(day);
    if (dateOf(lastBoat(day)).month === month) return null;
    return yearly('letters', year, LETTERS)[month - 1].replace(/\bS\b/g, keeperOf(day).sibling);
  }

  // ---- Fixed points -------------------------------------------------------

  function occasion(day) {
    const { month, date, year } = dateOf(day), w = dayWeather(day), dog = dogOf(day);
    const on = (m, d) => month === m && date === d;
    if (on(1, 1)) return `A new year. Wrote ${year} at the top of the page and got it right first time.`;
    if (on(2, 29)) return 'The 29th of February. An extra day. Used it like the others.';
    if (on(6, 23) && plan(day).blocks.some((b) => b.place === 'point' && b.from >= 1346)) return 'Midsummer Eve. The fire is built out at the point and I shall light it when I’ve blotted this.';
    if (on(6, 23)) return 'Midsummer Eve, and too much wind for a fire. The driftwood will keep.';
    if (on(12, 21)) return 'About the shortest day. From here on it is all uphill, in the good sense.';
    if (on(12, 24)) {
      const full = moonName(moon(at(day, LOG_TIME)).age) === 'full moon';
      return rota('christmas', year, [
        'Christmas Eve. Candles in the window, though there is a perfectly good light upstairs.',
        'Christmas Eve. Walked round the tree and sang. One voice, but I know all the verses.',
        'Christmas Eve. Rice pudding with one almond in it. I won.',
        'Christmas Eve. Laid a second place, the way my mother did, for whoever might be out in it.',
      ]) + (full ? ` A full moon ${weather(at(day, 1260)).cloud < 0.6 ? 'over the water, as if somebody had arranged it' : 'too, somewhere behind the cloud'}.` : '')
        + (dog ? ` ${dog.name} had the ham bone.` : '');
    }
    if (on(12, 25)) return 'Christmas Day. Stayed in my socks until noon, apart from the lamp.';
    if (on(12, 31)) return 'Last page of the book. At midnight the ships in the roads sound their horns, if there are any. I say it aloud in case there aren’t.';
    return null;
  }

  // ---- The entry ----------------------------------------------------------

  const say = (key, day, list) => rota(key, day, list);

  // Occasional things get one chosen day in every few, and move on to the next
  // line each time, so the keeper doesn't tell you the same story twice in a week.
  const turn = (key, day, every) => {
    const n = Math.floor(day / every);
    return day - n * every === Math.floor(chance(key, n) * every) ? n : null;
  };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  function weatherLine(day) {
    const w = dayWeather(day), y = dayWeather(day - 1), wet = w.rain + w.snow, force = beaufort(w.maxWind);
    if (force >= 10) return say('w-storm', day, ['Storm. The whole house hummed on one note.', 'Storm. Spray over the tower. Tied the door shut and then had to untie it to do the lamp.', 'Storm. Crossed to the tower on my hands and knees, which is not in the regulations but not against them.']);
    if (force >= 8) return say('w-gale', day, [`Gale from the ${point(w.from)}.`, `Gale, ${point(w.from)}. Conversation with the roof slates.`, `A ${windName(w.maxWind)} by ${clock(w.windiest)}. The bench has moved again.`, `Blowing hard from the ${point(w.from)}. Leaned on it going out and fell over when it stopped.`]);
    if (w.snow > 4) return say('w-snow', day, ['Snow. The island has lost its corners.', 'Snow all round. It stops exactly where the sea starts.', 'Snowed. Very quiet, even for here.']);
    if (w.snow > 0.5) return say('w-snow-little', day, ['A little snow, in no hurry.', 'Some snow. It thought better of it.', 'Snow showers coming across the water in columns.']);
    if (w.fogHours > 4) return say('w-fog', day, ['Fog. Rang the bell every quarter of an hour at nothing.', 'Fog. Had the island to myself, and could not see that either.', 'Thick fog. Heard somebody’s engine a long way off, and then not.']);
    if (y.maxWind > 17.2 && w.maxWind < 11) return say('w-after', day, ['The wind has gone and left everything somewhere else.', 'Quiet after the gale. Went round picking things up.', 'Calmer. My ears are still leaning.']);
    if (wet > 9) return say('w-wet', day, ['Rain from end to end.', 'Rained as if it had been saving up.', 'Rain, all of it.', 'Poured. The path has become a stream and seems happier.', 'Rain on the roof all day, like being thought about.', 'Wet. The water butt is full and so are my boots.', 'Rain. Counted three drips, one new.']);
    if (wet > 2) return say('w-rain', day, ['Rain on and off.', `Showers from the ${point(w.from)}.`, 'Some rain. Some not rain.', 'Damp. Nothing you could complain about, though I did.', 'Rained while I was out and stopped when I came in.', 'Rain in the morning or in the afternoon, whichever I was out in.', 'Drizzle. The sort you notice only by being wet.']);
    if (w.high > 20) return say('w-warm', day, ['Hot, for us. Rolled up both sleeves.', 'Warm enough to sit on the rocks. Sat on the rocks.', 'Warm. Swam round the jetty and told nobody.']);
    if (w.low < -3) return say('w-frost', day, ['Hard frost. Broke the ice on the butt with the good ladle.', 'Bitter. The pump had to be spoken to.', 'Cold enough that the gulls stood on one leg at a time.']);
    if (w.daylightCloud < 0.3) return say('w-fine', day, ['Clear all day. You could see the curve of it.', 'Bright. Every rock had its own shadow.', 'Fine and clear. Could count the ships, so did.', 'A blue day, washed and put out to dry.', 'Blue above, blue below. The island looked like a mistake.', 'Sun all day. Opened every window and one that isn’t meant to.', 'Clear. Saw a sail go over the edge.', 'So clear that I cleaned the lamp glass twice, out of respect.', 'Hardly a cloud until it was too late to matter.']);
    if (force <= 3) return say('w-calm', day, ['Calm. Sea like a table.', 'Hardly a breath. Could hear the tide turn.', 'Still. Smoke went straight up.', 'Calm all day. The flag gave up.', 'Flat calm. Threw a stone in, to see something happen.', 'So still that I lowered my voice.']);
    if (w.daylightCloud > 0.8) return say('w-grey', day, ['Grey.', 'Grey all day, but several kinds.', 'Overcast. The sky sat on the tower.', 'Low cloud. A day with its hat on.', 'Grey above, grey below, and a line between them, just.', 'Grey, dry, nothing to report from upstairs.']);
    if (force >= 6) return say('w-fresh', day, [`Fresh. ${cap(point(w.from))}, ${force} at the most.`, 'Wind enough to dry anything and lose half of it.', `White horses all the way out, from the ${point(w.from)}.`, 'Blowy. Held my hat on, then left it at home.', 'A shoving sort of wind, but dry.']);
    return say('w-fair', day, [`Fair. A ${windName(w.maxWind)} at most, ${point(w.from)}.`, 'Cloud and sun, turn about.', 'A decent sort of day.', 'Fair, with big clouds going somewhere else.', `Wind ${point(w.from)}, nothing in it.`, 'Usual sky, well done.', 'Mixed. The sea changed colour four times before dinner.', 'Some sun. It found me twice.', 'Dry, and mild for the time of year, or what I remember of it.', 'Sky open at one end.', 'Nothing wrong with today.']);
  }

  function boatLine(day) {
    const { weekday } = dateOf(day);
    if (boatComes(day)) {
      const late = weekday === 0 ? 5 : weekday - 2;
      if (late >= 3) return say('b-late', day, [`The boat got in at last, ${NUMBERS[late]} days late. Coffee, flour, paraffin, apologies.`, `Boat, finally. We had got down to the tinned peas.`]);
      const stock = say('b-stock', Holm.weekOf(day), ['Paraffin, flour, a sack of onions', 'Coffee, thank God', 'Oil for the lamp and none of the wicks I asked for', 'Newspapers, all of them a week old and new to me', 'Potatoes, though I grow potatoes', 'Coal, and black hands all evening', 'Tinned milk, string, and somebody else’s hat', 'Tea, soap, and a cheese I had not ordered and have not sent back', 'Lamp glass, well packed, and the packing was the newspaper I had asked for', 'Rice, matches, a new broom', 'Flour, and a cake from the skipper’s wife, who has never met me']);
      return `${late > 0 ? 'Boat came, ' + (late === 1 ? 'a day late' : 'two days late') : 'Boat came'}. ${stock}.`;
    }
    if (weekday === 0 && boatDue(day)) return 'No boat at all this week. They will have looked at the sea and gone home, and I would have too.';
    if (boatDue(day) && !boatComes(day)) return say('b-none', day, ['No boat. Too much sea.', 'Boat did not come. Did not expect it. Put the kettle on for two, from habit.', 'No boat today. Still a little coffee.', 'Watched for the boat until I’d stopped watching for it.']);
    return null;
  }

  function dogLine(day) {
    const d = dogOf(day);
    if (!d) {
      const gone = dogOf(day - 1);
      if (gone) return null;
      const last = [7, 30, 75].find((n) => dogOf(day - n) && !dogOf(day - n + 1));
      if (last === 7) return 'Still stepping over the place by the stove.';
      if (last === 30) return 'Took the dish in from the step.';
      if (last === 75) return 'Mentioned to the boat that I might consider a dog. No hurry, I said.';
      return null;
    }
    if (day === d.arrives) return `And on the boat, in a fish crate, a puppy. ${cap(d.they)} is called ${d.name}, because ${d.they} answered to it, or to something. Has been sick on the log.`;
    if (day === d.leaves) return `${d.name} died this morning, by the stove, asleep. Old, and in the warm. I dug the place at the point, where ${d.they} liked to shout at the ships. I don’t have anything else for today.`;
    const birthday = dateOf(day).month === dateOf(d.arrives).month && dateOf(day).date === dateOf(d.arrives).date;
    if (birthday) return `${d.name} came ${Math.round(d.age) === 1 ? 'a year' : Math.round(d.age) + ' years'} ago today. Had an egg on account of it.`;
    const n = turn('dog-line', day, d.stage === 'puppy' ? 2 : 4);
    if (n === null) return null;
    const N = d.name, w = dayWeather(day);
    if (d.stage === 'puppy') return say('d-pup', n, [`${N} has eaten a glove.`, `${N} met a crab. The crab won.`, `${N} is afraid of the foghorn, the broom and one particular gull.`, `${N} fell asleep in the coal scuttle and came out a different dog.`, `Taught ${N} to sit. ${cap(d.they)} has taught me to get up.`, `${N} barked at the lamp until it went round.`, `${N} has grown again. ${cap(d.their)} ears got there first.`]);
    if (d.stage === 'old') return say('d-old', n, [`${N} slept by the stove most of the day.`, `${N} came as far as the bench. We sat.`, `Carried ${N} up the last bit of the path. We didn’t discuss it.`, `${N} is deaf to the foghorn now, and to me, but not to the bread tin.`, `${N} ran a few steps on the shore, and looked round to see if I’d seen.`]);
    if (w.maxWind > 17) return say('d-wind', n, [`${N} wouldn’t go out, and looked at me as if I had made it.`, `${N} went out, turned round twice and came back in.`]);
    return say('d-grown', n, [`${N} barked at a ship until it left.`, `${N} brought me a fish. Not a fresh one.`, `${N} rolled in something at the point and has been asked to sleep in the boathouse.`, `${N} stood on the jetty all afternoon, looking down at another dog.`, `${N} and the gulls have reached an understanding. It won’t last.`, `Shared my dinner with ${N}. It wasn’t put to a vote.`, `${N} dug up a potato and buried it again somewhere better.`, `${N} swam after a seal. Neither of them knew what came next.`]);
  }

  function natureLine(day) {
    const { year, month } = dateOf(day), w = dayWeather(day);
    if (day === ternsArrive(year)) return 'The terns are back. All the way from the other end of the world, and shouting about it. Wore the bucket to fetch water.';
    if (day === ternsLeave(year)) return 'The terns have gone. Nobody says goodbye like a tern: you look up, and it’s quiet.';
    if (day === geesePass(year)) return 'Geese over, going south, high up and very sure of themselves. Counted a hundred and forty and then just watched.';
    const n = sealsSeen(day), sighting = turn('seal-line', day, 3);
    if (n && sighting !== null) return say('n-seal', sighting, [`${cap(NUMBERS[n])} seal${n > 1 ? 's' : ''} on the skerry at low water.`, n > 1 ? `${cap(NUMBERS[n])} seals on the skerry, arranged by size.` : 'One seal on the skerry, doing nothing with great skill.', n > 2 ? `Seals on the skerry. ${cap(NUMBERS[n])}, unless the end one was a rock.` : 'A seal watched me from the skerry. I watched back. It has more patience.', 'Seal on the skerry. Sang to it. It left.']);
    const k = turn('nature', day, 5);
    if (k === null) return null;
    if (month >= 5 && month <= 7) return say('n-summer', k, ['Thrift out all along the south side, pink as anything.', 'Eider ducklings in the lee of the jetty, bobbing like corks with opinions.', 'It didn’t really get dark last night. Lit the lamp for the principle of it.', 'A bumblebee, out here. Gave it some sugar water and directions.', 'Hit on the head by a tern. Apologised.']);
    if (month >= 8 && month <= 10) return say('n-autumn', k, ['The sea has kept the summer. Put a hand in: warmer than the air.', 'A tired robin in the boathouse. Left the door ajar.', 'Mushrooms by the privy. Admired them only.', 'First evening I have wanted the stove.', 'Starlings came over in one piece, thought about it, and turned.']);
    if (month >= 11 || month <= 2) return say('n-winter', k, ['A little auk blown into the yard. Put it back in the sea, where it swore at me and dived.', 'Long-tailed ducks off the point, yodelling.', 'The sun got up, had a look and went back.', 'An otter’s prints at the water’s edge, going both ways.']);
    return w.maxWind < 14 ? say('n-spring', k, ['Oystercatchers on the shore, arguing about which stone.', 'First green in the garden. It may be a weed. I was glad of it.', 'The light has changed. It comes in at the side window now.', 'A pair of eiders inspecting the place by the jetty where they nested before.']) : null;
  }

  const DONE = {
    'digging the garden': 'dug the garden', 'planting potatoes': 'planted potatoes', weeding: 'weeded', 'lifting potatoes': 'lifted potatoes',
    'hanging out the washing': 'did the washing', 'scrubbing weed off the jetty steps': 'scrubbed the jetty steps', 'splitting driftwood': 'split driftwood',
    'mending the hen-house roof, though there have been no hens for years': 'mended the hen-house roof', 'shovelling the path to the tower': 'shovelled the path to the tower',
    'oiling the bench': 'oiled the bench', 'counting birds at the point': 'counted birds at the point', 'walking the length of the island and back': 'walked the length of the island and back',
    'polishing the lens': 'polished the lens', 'painting the tower stairs': 'painted some of the tower stairs', 'oiling the clockwork': 'oiled the clockwork', 'baking bread': 'baked',
    'mending a net': 'mended a net', 'reading by the stove': 'read by the stove', 'darning socks': 'darned socks', 'taking the radio apart': 'took the radio apart',
    'putting the radio back together': 'put the radio back together', 'caulking the dinghy': 'caulked the dinghy', 'sorting rope by length': 'sorted the rope by length', 'sorting nails into jars': 'sorted nails into jars',
  };

  function workLine(day) {
    const { blocks } = plan(day);
    // Only what there was really time for, once the tide and the boat had had their share.
    const did = plan(day).worked.map((b) => b.doing).filter((doing) =>
      blocks.filter((b) => b.doing === doing).reduce((sum, b) => sum + b.to - b.from, 0) >= 45);
    if (did.includes('fishing off the jetty')) {
      const n = Math.floor(chance('fish', day) * 6);
      return n ? `Fished off the jetty. ${cap(NUMBERS[n])} mackerel${n === 1 ? ', which I shared with nobody' : ''}.`.replace('mackerel', [6, 7, 8, 9].includes(dateOf(day).month) ? 'mackerel' : 'codling')
        : say('fish-none', day, ['Fished off the jetty. The fish were informed.', 'Fished off the jetty and caught the jetty.', 'Fished. Nothing, but it was good to be asked nothing for an hour.']);
    }
    const done = did.map((d) => DONE[d]).filter(Boolean);
    if (!done.length) return null;
    const both = done.length > 1 && chance('both', day) < 0.6 && !done[0].includes(',');
    return cap(both ? `${done[0]} and ${done[1]}` : done[0]) + '.';
  }

  function nightLine(day) {
    const m = moon(at(day, LOG_TIME)), up = m.altitude > 5, clear = weather(at(day, LOG_TIME - 20)).cloud < 0.4;
    const seen = auroraSeen(day), { month, date } = dateOf(day);
    if (seen) return say('aurora-line', day, [`Northern lights from about ${clock(seen)}. Stood in the yard until my feet objected.`, 'Northern lights tonight, green, over the whole of the north. Turned my back on my own lamp to see them.', 'Northern lights. There isn’t a column for them in the book, so I am putting them here.']);
    if (month === 8 && date >= 11 && date <= 13 && clear) return 'Shooting stars. Stopped counting at thirty, having run out of things to want.';
    if (month === 12 && (date === 13 || date === 14) && clear) return 'Shooting stars, slow and bright. Too cold to stay for all of them.';
    if (moonName(m.age) === 'full moon' && up && clear) return say('full', day, ['Full moon. The lamp looks a little foolish.', 'Full moon, and a road of light across to it. High water nearly at the boathouse door.', 'Full moon. Could read the barometer without a candle.']);
    if (m.lit < 0.04 && clear) return say('new', day, ['No moon. More stars than there is really room for.', 'Dark of the moon and clear. The Milky Way right down to the sea.']);
    return null;
  }

  function logEntry(day, bottle = null) {
    const keeper = keeperOf(day), dog = dogOf(day);
    if (dog && day === dog.leaves) return { day, sentences: [dogLine(day)] };

    const lines = [];
    if (day === keeper.since) lines.push(`Took over the light today from ${keeper.before}, who showed me the stairs, the lamp and the good chair, in that order, and went down to the boat without looking back until quite far out. My name is ${keeper.name}. I shall try to keep this book as it has been kept.`);
    else if (day === keeperStartAfter(day)) lines.push('My last evening. Everything is polished. The book goes to the next one tomorrow, with the good chair.');

    const special = occasion(day);
    lines.push(weatherLine(day));
    if (special) lines.push(special);
    lines.push(boatLine(day));
    const post = letter(day);
    if (post) lines.push(`Letter. ${post}`);
    lines.push(...Holm.bottleLines(day, bottle));

    // The rest competes for what is left of the page.
    const rest = [dogLine(day), find(day) && foundLine(day), projectStep(day), nightLine(day), natureLine(day), workLine(day)].filter(Boolean);
    const room = Math.max(1, 5 - lines.filter(Boolean).length);
    const urgent = dog && day === dog.arrives ? 1 : 0;
    lines.push(...rest.slice(0, Math.max(room, urgent)));
    return { day, sentences: lines.filter(Boolean) };
  }

  // If the keeper changes tomorrow, tonight is somebody's last page.
  const keeperStartAfter = (day) => (keeperOf(day + 1).since === day + 1 ? day : null);

  function foundLine(day) {
    const what = find(day);
    if (/crate|door|oar|birdcage|chart/.test(what)) return say('found-big', day, [`Found on the shore: ${what}. Leaned it against the boathouse.`, `The tide left ${what}. It is in the boathouse until one of us thinks of a use for it.`]);
    return say('found', day, [`Found on the shore: ${what}.`, `The tide left ${what}.`, `At low water, ${what}.`, `Washed up: ${what}. Put it on the windowsill to think about.`]);
  }

  // ---- The columns --------------------------------------------------------

  function readings(day) {
    const { sunrise, sunset } = daylight(day), p = plan(day), w = weather(at(day, 490));
    return {
      sunrise: clock(sunrise), sunset: clock(sunset), lampOut: clock(p.lampOff), lampLit: clock(p.lampOn),
      moon: moonName(moon(at(day, LOG_TIME)).age),
      tides: tides(day).map((x) => ({ time: clock(x.t), high: x.high, height: x.height })),
      morning: `${point(w.from)} ${beaufort(w.wind)}, ${skyName(w)}, ${Math.round(w.temperature)}°`,
      snow: Math.round(snowLying(day)),
    };
  }

  // A line about this very moment.
  function nowLine(t) {
    const k = Holm.keeper(t), w = weather(t), rising = Holm.tide(t + 5 * MIN) > Holm.tide(t);
    const going = { jetty: 'the jetty', boathouse: 'the boathouse', garden: 'the garden', house: 'the house', yard: 'the yard', bench: 'the bench', tower: 'the tower', point: 'the point', shore: 'the shore' };
    const doing = k.walking ? `walking to ${going[k.place]}`
      : k.place === 'boathouse' ? `in the boathouse, ${k.doing}` : k.doing;
    return {
      keeper: `The keeper is ${doing}.`,
      conditions: `${cap(windName(w.wind))}, ${point(w.from)}. ${cap(skyName(w))}, ${Math.round(w.temperature)}°. Tide ${rising ? 'rising' : 'falling'}.`,
    };
  }

  Object.assign(Holm, { LOG_TIME, WEEKDAYS, MONTHS, dateName, logEntry, readings, nowLine });
})(globalThis.Holm = globalThis.Holm || {});
