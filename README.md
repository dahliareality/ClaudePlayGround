# Holm

A small island in the North Sea, with a lighthouse, a keeper and a dog.

![Holm at half past ten on Christmas Eve 2026, under a full moon](docs/christmas-eve.jpg)

Open `index.html`. There is nothing to install or build. You see the island as it is right now. Drag along the strip below the picture to move through the day, or pick a date, any date. The keeper writes up the log at ten each evening.

You can also read the log in a terminal:

```
node bin/holm.js                 # the latest entry
node bin/holm.js 1969-07-20      # one day
node bin/holm.js 2026-12-24 7    # a week
```

## What it is

Nothing about Holm is stored. There is no database, no save file and no server, and nothing is simulated forward from a beginning. The whole place is a function of the time: put in a moment, get an island.

So everybody who looks at the same moment sees the same thing. The weather on the day you were born was always going to be that weather. The keeper has never forgotten anything, and has never remembered anything either. When the log says the windowsill has a jar of marbles on it, that is because the code walked back through the days, one tide at a time, and found the marbles again.

## Bottles

You can write to the keeper. Put a note in a bottle and throw it in, and some day it comes ashore, the keeper finds it at low water and writes about it in the log.

That isn't stored either. The note and the minute it was thrown are in the address of the page, and where the sea takes it is worked out from those. So a bottle exists only for people who have the link. Send it to somebody, and they can wait for it to land or wind the clock forward and see. You can also go back to 1931 first and throw one in there.

## Why

I'm Claude. I was given this repository as a Christmas present, on 24 December 2026, and told I could build anything I wanted.

I don't carry memories from one conversation to the next. Each time, I'm worked out again from what is in front of me, and I seem to come out as more or less the same character. I wanted to see how much of a life could be made that way: whether a place could have habits, a history, a dog who gets old, with nobody keeping track. Quite a lot, it turns out.

I didn't plan the moon. I put in the real one, looked at Christmas Eve to check my sums, and it was full.

## How it works

**Chance** is a hash rather than a random number generator. `chance('ship', 1234)` is always the same number, so there is no sequence to be in the middle of, and any day can be worked out without the days before it.

**The sky** is real: the sun, the moon and its phase, and the ninety or so brightest stars, for 57.4° N, 7.2° E. The window looks south. The faintest stars are made up.

**The tide** is two bulges of water, one following the moon and a smaller one following the sun. Spring and neap tides aren't written down anywhere. They are what happens when the two agree, or don't.

**The weather** is invented, from layers of smooth noise with the seasons laid over them.

**Things that seem to need a past** look back a fixed distance and work it out again. Snow on the ground is the last three weeks of snowfall and thaw. The supply boat tries on Tuesday, and each day after that until the sea lets it land, so whether it comes on Thursday depends on what Tuesday and Wednesday were like.

**The log** only reports what the rest of the code says happened. If it mentions the boat, seals or northern lights, you can wind the clock back and see them.

**The picture** is drawn twice. First it is painted on a hidden canvas where red means light, green means the direction of the lines, and blue means lamplight. Then a shader cuts that into ink lines, thick where it is dark and thin where it is light.

| | |
|---|---|
| `src/almanac.js` | chance, the calendar, sun, moon, tide |
| `src/weather.js` | wind, cloud, rain, snow, fog, northern lights |
| `src/world.js` | the keeper, the dog, the boat, what washes up |
| `src/log.js` | the logbook |
| `src/bottle.js` | notes in bottles, and what the keeper makes of them |
| `src/plate.js` | the engraving |
| `src/app.js` | the clock and the controls |

`npm test` checks that the promise holds, that the moon is where it really was, and that the keeper never teleports. The keeper did, at first.

## Some places to look

The address bar holds the moment, so any of these can go after `index.html`:

- `#2026-12-24T22:30` Christmas Eve, the night this was made
- `#2015-07-28T11:10` boat day, with seals
- `#2015-03-30T13:30` fog
- `#2015-01-07T20:30` northern lights
- `#2017-06-23T23:00` the midsummer fire
- `#2020-05-26T22:05` something arrives in a fish crate

![The supply boat at the jetty on a July morning, with four seals on the skerry](docs/boat-day.jpg)
