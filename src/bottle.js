// A note in a bottle, thrown in by whoever is looking.
//
// This is the only way to touch the island, and it still isn't stored. A bottle is
// a few words and the minute they were thrown, both kept in the address of the
// page. Where the sea takes it is worked out from those, like everything else, so
// the same bottle always comes ashore on the same day.

(function (Holm) {
  'use strict';
  const { MIN, HOUR, chance, dayOf, dateOf, clamp, plan, keeper, find, dogOf } = Holm;
  const LONGEST = 140;
  const OUTBOUND = 90 * MIN; // how long it can be seen from the island after it is thrown

  // One line of plain text, without characters that could rearrange the rest of the page.
  const tidy = (note) => Array.from(String(note)
    .replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()).slice(0, LONGEST).join('').trim();

  // It comes in on a day when the keeper is on the shore at low water, and not called
  // away by the boat or the lamp, and when neither the tide nor the dog has already
  // given the keeper something else to write about.
  const welcome = (day) => {
    const { shore } = plan(day);
    return shore && keeper(shore.t).place === 'shore' && !find(day) && dogOf(day)?.leaves !== day;
  };

  function bottle(note, thrown) {
    note = tidy(note);
    thrown = Math.floor(thrown / MIN) * MIN;
    const adrift = chance(`bottle ${note}`, Math.floor(thrown / MIN));
    let day = dayOf(thrown) + 6 + Math.floor(110 * adrift * adrift);
    while (!welcome(day)) day++;
    return { note, thrown, day, lands: plan(day).shore.t };
  }

  // Where it is to be seen, if it is: going out from the jetty, or coming in at the
  // east end on the falling tide, where it lies until the keeper gets there.
  function bottleAt(t, b) {
    const gone = (t - b.thrown) / OUTBOUND, left = (b.lands - t) / HOUR;
    if (gone >= 0 && gone < 1) return { x: 440 - 470 * gone, leaving: gone };
    if (left > 0 && left < 4) return { x: 1412 + 190 * clamp((left - 1) / 3), leaving: null };
    return null;
  }

  // ---- What the keeper makes of it ----------------------------------------

  // People put all sorts of things in bottles. Whatever it says, the keeper is
  // glad of it, and never gives a yes or a no to a question that nobody here can hear.
  const ANSWERS = {
    question: ['I don’t know. I said so out loud, which felt a little like answering.', 'I have put the kettle on to think about it.', 'A good question to be asked. I took it up the tower with me and back down again.'],
    christmas: ['Wished them the same, out loud, toward the sea.', 'Lit a candle in the window for whoever it was, on top of the usual arrangements.'],
    hello: ['Said hello back from the end of the jetty, fairly loudly.', 'Waved, in all four directions, to be sure.'],
    short: ['Few words. I have read them more than once.', 'Not many words, but they had come a long way and I gave them the good chair.'],
    long: ['Read it twice, the second time sitting down.', 'Small writing, right out to the edges. I read all of it, and the edges.'],
    other: ['No name on it. I have written an answer and sent it out on the ebb.', 'Dried it by the stove and pinned it up beside the tide table.', 'I don’t know who it was meant for. It got me, and I am glad it did.', 'It is a strange thing to be written to by the sea. Left the lamp glass extra clean.'],
  };
  function kind(note) {
    if (note.includes('?')) return 'question';
    if (/(?<!\p{L})(christmas|xmas|jul|weihnachten|noël|navidad)(?!\p{L})/iu.test(note)) return 'christmas';
    if (/^(hello|hi|hey|hej|hallo|halló|dav|ahoy|moin|bonjour|hola|ciao)(?!\p{L})/iu.test(note)) return 'hello';
    const length = Array.from(note).length;
    return length <= 20 ? 'short' : length > 100 ? 'long' : 'other';
  }

  function bottleLines(day, b) {
    if (!b || b.day !== day) return [];
    if (!b.note) return ['Found on the shore: a bottle, well corked, with a sheet of paper in it and nothing on the paper. Somebody wanted to write and didn’t know what. I know the feeling. Kept it.'];
    const days = day - dayOf(b.thrown), { date, month, year } = dateOf(dayOf(b.thrown));
    const choices = ANSWERS[kind(b.note)];
    return [
      `Found on the shore: a bottle with a note in it, dry. “${b.note}”`,
      `Dated ${date} ${Holm.MONTHS[month - 1]} ${year}, so it was ${days} days finding me.`,
      choices[Math.floor(chance(`answer ${b.note}`, day) * choices.length)],
    ];
  }

  Object.assign(Holm, { bottle, bottleAt, bottleLines });
})(globalThis.Holm = globalThis.Holm || {});
