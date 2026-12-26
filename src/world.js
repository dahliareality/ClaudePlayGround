// Who lives on Holm and what they are doing.
//
// Nobody here is simulated forward. To find out where the keeper is at 16:20 on
// some afternoon, you work out what sort of day it was and read off 16:20.

(function (Holm) {
  'use strict';
  const { MIN, HOUR, chance, drift, rota, memo, dayOf, at, minuteOf, dateOf, dayFrom,
    sun, daylight, tide, tides, weather, dayWeather, snowLying, clamp } = Holm;

  // Places along the island, in the units the picture is drawn in.
  const PLACES = { jetty: 492, boathouse: 640, garden: 752, house: 868, yard: 930, bench: 985, tower: 1096, point: 1262, shore: 1345 };
  const INDOORS = new Set(['boathouse', 'house', 'tower']);
  const PACE = 60; // units per minute

  // ---- The supply boat ----------------------------------------------------

  // It means to come on Tuesday. If the sea is wrong it tries Wednesday, and so on
  // to Sunday. Some weeks it doesn't come.
  const weekOf = (day) => Math.floor((day + 3) / 7); // weeks begin on Monday
  const landable = (day) => { const w = weather(at(day, 660)); return w.wind < 9.5 && w.fog < 0.5; };
  const boatOfWeek = memo((week) => {
    for (let i = 1; i < 7; i++) if (landable(week * 7 - 3 + i)) return week * 7 - 3 + i;
    return null;
  });
  const boatDue = (day) => (day + 3) % 7 >= 1 && (boatOfWeek(weekOf(day)) ?? Infinity) >= day;
  const boatComes = (day) => boatOfWeek(weekOf(day)) === day;
  const nextBoat = (day) => { while (!boatComes(day)) day++; return day; };
  const lastBoat = (day) => { do day--; while (!boatComes(day)); return day; };

  // Where the boat is: x position, or null when it isn't about.
  function boat(t) {
    if (!boatComes(dayOf(t))) return null;
    const m = minuteOf(t);
    if (m < 620 || m > 730) return null;
    const ease = (p) => p * p * (3 - 2 * p);
    if (m < 655) return { x: -140 + 520 * ease((m - 620) / 35), heading: 1, moored: false };
    if (m < 695) return { x: 380, heading: 1, moored: true };
    return { x: 380 - 520 * ease((m - 695) / 35), heading: -1, moored: false };
  }

  // ---- Keepers and dogs ---------------------------------------------------

  const KEEPERS = ['Anders Holt', 'Marie Lund', 'Jens Brandt', 'Karen Friis', 'Olaf Riis', 'Ellen Krog', 'Peder Vang', 'Signe Dahl', 'Aksel Thorup', 'Johanne Bek', 'Niels Skov', 'Agnes Munk'];
  const SIBLINGS = ['Inger', 'Thomas', 'Astrid', 'Viggo', 'Kirsten', 'Emil', 'Ruth', 'Asger', 'Lise', 'Knud', 'Gerda', 'Valdemar'];
  const keeperStart = memo((i) => nextBoat(dayFrom(1903 + 28 * i, 5, 2)));
  function keeperOf(day) {
    let i = Math.floor((dateOf(day).year - 1903) / 28);
    if (keeperStart(i) > day) i--;
    const nth = (list, j) => list[((j % list.length) + list.length) % list.length];
    return { name: nth(KEEPERS, i), before: nth(KEEPERS, i - 1), sibling: nth(SIBLINGS, i), since: keeperStart(i), index: i };
  }

  const DOGS = ['Pilot', 'Sild', 'Tove', 'Bosun', 'Skipper', 'Mussel', 'Trine', 'Kelp', 'Rasmus', 'Biscuit', 'Fender', 'Pepper'];
  const dogLife = memo((i) => {
    const arrives = nextBoat(dayFrom(1908 + 14 * i, 4, 1) + Math.floor(chance('dog-born', i) * 60));
    return { arrives, leaves: arrives + Math.floor(365.25 * (12.2 + 1.2 * chance('dog-years', i))) };
  });
  // Returns null in the months between dogs.
  function dogOf(day) {
    let i = Math.floor((dateOf(day).year - 1908) / 14);
    if (dogLife(i).arrives > day) i--;
    const { arrives, leaves } = dogLife(i);
    if (day > leaves) return null;
    const age = (day - arrives) / 365.25 + 0.2;
    const she = chance('dog-she', i) < 0.5;
    return {
      name: DOGS[((i % DOGS.length) + DOGS.length) % DOGS.length], age, arrives, leaves,
      stage: age < 0.9 ? 'puppy' : age > 10.5 ? 'old' : 'grown',
      they: she ? 'she' : 'he', them: she ? 'her' : 'him', their: she ? 'her' : 'his',
    };
  }

  // ---- The keeper's day ---------------------------------------------------

  // [place, what the keeper is doing, when it makes sense]
  const TASKS = [
    ['garden', 'digging the garden', (c) => c.fine && (c.month === 4 || c.month === 10)],
    ['garden', 'planting potatoes', (c) => c.fine && (c.month === 4 || c.month === 5)],
    ['garden', 'weeding', (c) => c.fine && c.month > 5 && c.month < 9],
    ['garden', 'lifting potatoes', (c) => c.fine && (c.month === 8 || c.month === 9)],
    ['garden', 'hanging out the washing', (c) => c.fine && c.w.wind > 2 && c.w.wind < 9 && c.w.temperature > 4],
    ['jetty', 'fishing off the jetty', (c) => c.fine && c.w.wind < 8],
    ['jetty', 'scrubbing weed off the jetty steps', (c) => c.fine && c.w.wind < 8 && c.month > 3 && c.month < 11],
    ['yard', 'splitting driftwood', (c) => c.fine],
    ['yard', 'mending the hen-house roof, though there have been no hens for years', (c) => c.fine && c.month > 3 && c.month < 11],
    ['bench', 'shovelling the path to the tower', (c) => c.light && c.snow > 4],
    ['bench', 'oiling the bench', (c) => c.fine && c.month > 4 && c.month < 9],
    ['point', 'counting birds at the point', (c) => c.fine],
    ['point', 'walking the length of the island and back', (c) => c.light && c.w.wind < 15 && c.w.rain < 0.6],
    ['tower', 'polishing the lens', () => true],
    ['tower', 'painting the tower stairs', (c) => c.month > 3 && c.month < 10],
    ['tower', 'oiling the clockwork', () => true],
    ['house', 'baking bread', () => true],
    ['house', 'mending a net', (c) => !c.fine],
    ['house', 'reading by the stove', (c) => !c.fine],
    ['house', 'darning socks', (c) => !c.fine && (c.month < 5 || c.month > 9)],
    ['house', 'taking the radio apart', (c) => !c.fine],
    ['house', 'putting the radio back together', (c) => !c.fine],
    ['boathouse', 'at the workbench', () => true],
    ['boathouse', 'caulking the dinghy', (c) => c.month > 2 && c.month < 6],
    ['boathouse', 'sorting rope by length', (c) => !c.fine],
    ['boathouse', 'sorting nails into jars', (c) => !c.fine],
  ];

  const plan = memo((day) => {
    const { month, date } = dateOf(day), { sunrise, sunset } = daylight(day);
    const up = (sunrise - at(day, 0)) / MIN, down = (sunset - at(day, 0)) / MIN;
    let blocks = [{ from: 0, to: 1440, place: 'house', doing: 'asleep' }];

    // Lay a block over whatever was there.
    const put = (from, to, place, doing) => {
      blocks = blocks.flatMap((b) => {
        if (b.to <= from || b.from >= to) return [b];
        const kept = [];
        if (b.from < from) kept.push({ ...b, to: from });
        if (b.to > to) kept.push({ ...b, from: to });
        return kept;
      });
      blocks.push({ from, to, place, doing });
      blocks.sort((a, b) => a.from - b.from);
    };

    const wake = Math.min(370 + Math.floor(chance('wake', day) * 25), up - 25);
    put(wake, 1365, 'house', 'pottering about the kitchen');
    put(Math.max(wake + 10, 420), 450, 'house', 'having breakfast');
    put(480, 495, 'house', 'reading the barometer');

    // Four stretches of work, whatever the season and the weather allow.
    const worked = [];
    [[510, 610], [620, 725], [800, 900], [990, 1090]].forEach(([from, to], i) => {
      const mid = at(day, (from + to) / 2), w = weather(mid);
      const light = from > up && to < down;
      const c = { month, light, w, snow: snowLying(day), fine: light && w.rain < 0.15 && w.wind < 12 && w.fog < 0.6 };
      const open = TASKS.filter(([, doing, when]) => when(c) && !worked.some((b) => b.doing === doing));
      const [place, doing] = open[Math.floor(chance('task', day, i) * open.length)];
      worked.push({ place, doing });
      put(from, to, place, doing);
    });

    put(735, 785, 'house', 'having dinner');
    const coffee = weather(at(day, 940));
    const bench = coffee.rain < 0.05 && coffee.wind < 9 && coffee.temperature > 7 && down > 980;
    put(925, 970, bench ? 'bench' : 'house', bench ? 'having coffee on the bench' : 'having coffee');
    put(1110, 1160, 'house', 'having supper');
    put(1170, 1300, 'house', ['reading', 'listening to the radio', 'playing patience', 'whittling', 'reading an old almanac'][Math.floor(chance('evening', day) * 5)]);

    // Low water in daylight is for walking the shore.
    const low = tides(day).find((x) => !x.high && x.t > at(day, 500) && x.t > sunrise && x.t < Math.min(sunset - 40 * MIN, at(day, 1080)));
    let shore = null;
    if (low) {
      const m = (low.t - at(day, 0)) / MIN, w = weather(low.t);
      if (w.wind < 14 && w.rain < 0.6 && w.fog < 0.7) {
        shore = low;
        put(Math.round(m - 25), Math.round(m + 25), 'shore', 'walking the shore at low water');
      }
    }

    if (boatComes(day)) put(640, 712, 'jetty', 'down at the jetty with the boat');

    // The parts that are not optional.
    const lampOff = up + 4, lampOn = down - 6;
    put(up - 14, up + 14, 'tower', 'putting out the lamp');
    put(down - 22, down + 12, 'tower', 'lighting the lamp');
    put(1320, 1345, 'house', 'writing up the log');
    if (month === 12 && date === 24) put(1120, 1315, 'house', 'keeping Christmas');
    if (month === 6 && date === 23 && weather(at(day, 1330)).wind < 14) put(1346, 1410, 'point', 'minding the midsummer fire');

    blocks = blocks.filter((b) => b.to > b.from);
    // Where each block finds the keeper: not always where the last one was meant to
    // be, since a short errand can end before the walk to it does.
    let x = PLACES.house;
    for (const b of blocks) {
      b.start = x;
      const way = PLACES[b.place] - x;
      x += Math.sign(way) * Math.min(Math.abs(way), (b.to - b.from) * PACE);
    }
    return { blocks, worked, shore, bench, wake, lampOff: at(day, lampOff), lampOn: at(day, lampOn) };
  });

  const lampLit = (t) => { const p = plan(dayOf(t)); return t < p.lampOff || t > p.lampOn; };

  function keeper(t) {
    const { blocks } = plan(dayOf(t)), m = minuteOf(t);
    const b = blocks.find((each) => m < each.to), from = b.start, to = PLACES[b.place];
    const walk = Math.abs(to - from) / PACE, gone = m - b.from;
    const walking = gone < walk;
    return {
      x: walking ? from + (to - from) * (gone / walk) : to,
      facing: to === from ? 1 : Math.sign(to - from),
      walking, place: b.place, doing: b.doing,
      outside: walking || !INDOORS.has(b.place),
    };
  }

  function dog(t) {
    const who = dogOf(dayOf(t)), k = keeper(t);
    if (!who || !k.outside) return null;
    const w = weather(t);
    if (w.rain > 1.2 || (who.stage === 'old' && (w.wind > 11 || w.rain > 0.2))) return null;
    const roam = who.stage === 'puppy' ? 110 : who.stage === 'old' ? 30 : 70;
    const wander = (s) => (drift('dog', s / (0.7 * MIN)) - 0.5) * roam;
    const x = keeper(t - 0.35 * MIN).x + wander(t) + (k.walking ? -14 * k.facing : 16);
    return { x: clamp(x, 470, 1370), facing: wander(t + 2000) >= wander(t) ? 1 : -1, stage: who.stage };
  }

  // ---- Passers-by ---------------------------------------------------------

  // Ships on the horizon. Each four-hour slot may launch one, and it takes about
  // three hours to cross, so looking back one slot is enough.
  function ships(t) {
    const slot = Math.floor(t / (4 * HOUR)), out = [];
    for (let s = slot - 1; s <= slot; s++) {
      if (chance('ship', s) > 0.42) continue;
      const p = (t - s * 4 * HOUR - chance('ship-at', s) * 2 * HOUR) / (3.2 * HOUR);
      if (p < 0 || p > 1) continue;
      const dir = chance('ship-dir', s) < 0.5 ? 1 : -1;
      out.push({ x: dir > 0 ? -90 + p * 1780 : 1690 - p * 1780, dir, kind: Math.floor(chance('ship-kind', s) * 3) });
    }
    return out;
  }

  function seals(t) {
    const day = dayOf(t);
    if (chance('seals', day) > 0.45) return 0;
    if (tide(t) > -0.12 || sun(t).altitude < 2 || weather(t).wind > 9) return 0;
    return 1 + Math.floor(chance('seal-count', day) * 5);
  }
  const sealsSeen = memo((day) => {
    let most = 0;
    for (let m = 240; m < 1320; m += 20) most = Math.max(most, seals(at(day, m)));
    return most;
  });

  // The terns come in May and go in August, near enough.
  const ternsArrive = (year) => dayFrom(year, 5, 4) + Math.floor(chance('terns-in', year) * 10);
  const ternsLeave = (year) => dayFrom(year, 8, 6) + Math.floor(chance('terns-out', year) * 12);
  const geesePass = (year) => dayFrom(year, 10, 2) + Math.floor(chance('geese', year) * 20);
  function terns(day) { const { year } = dateOf(day); return day >= ternsArrive(year) && day <= ternsLeave(year); }

  // ---- What the sea leaves ------------------------------------------------

  const FINDS = ['a green glass float', 'one oar', 'a boot, left', 'a boot, right, but not the pair of the other one',
    'a bottle with a message too wet to read', 'a chess bishop', 'a wooden spoon', 'a tin of peaches, no label, so I am only guessing',
    'a doll’s arm', 'a brass button with an anchor on it', 'a crate marked THIS WAY UP, upside down', 'half a chart of somewhere else',
    'a fishing float with a face drawn on it', 'a whale’s ear bone', 'a cork as big as a fist', 'a rubber duck, bleached white',
    'a violin peg', 'a piece of amber the size of a pea', 'a door', 'a length of very good rope', 'a shuttlecock',
    'a spectacle lens, about my strength', 'a birdcage', 'a hat', 'a sea bean from the wrong side of the Atlantic',
    'a clay pipe stem', 'a sign that says NO MOORING', 'a jar of marbles, sealed', 'a ship’s biscuit, or a tile',
    'a tin whistle that still works', 'a clock face without hands', 'an unbroken light bulb'];

  const find = memo((day) => {
    if (!plan(day).shore) return null;
    const rough = Math.max(dayWeather(day - 1).maxWind, dayWeather(day - 2).maxWind) > 15;
    return chance('find', day) < (rough ? 0.5 : 0.14) ? rota('find-what', Math.floor(day / 3), FINDS) : null;
  });

  // The windowsill has no memory of its own. To see what is on it, walk back
  // through the days and pick everything up again.
  function windowsill(day, bottle = null, room = 5) {
    const items = [];
    for (let d = day; d > day - 150 && items.length < room; d--) {
      const what = bottle?.day === d ? 'a bottle, and the note that was in it' : find(d);
      if (what && !items.some((i) => i.what === what)) items.push({ what, day: d });
    }
    return items;
  }

  Object.assign(Holm, { PLACES, boat, boatDue, boatComes, lastBoat, weekOf, keeperOf, dogOf, plan, lampLit, keeper, dog, ships, seals, sealsSeen, terns, ternsArrive, ternsLeave, geesePass, find, windowsill });
})(globalThis.Holm = globalThis.Holm || {});
