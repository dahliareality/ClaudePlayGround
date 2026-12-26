const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const Holm = require('../src/index.js');

const { MIN, HOUR, DAY, dayFrom, at, clock } = Holm;
const near = (t, iso, minutes) => Math.abs(t - Date.parse(iso)) <= minutes * MIN;

// ---- The promise -----------------------------------------------------------

const everything = (day) => JSON.stringify([
  Holm.logEntry(day), Holm.readings(day), Holm.windowsill(day),
  [3, 9, 11, 15, 21].map((h) => { const t = at(day, h * 60 + 7); return [Holm.weather(t), Holm.keeper(t), Holm.dog(t), Holm.boat(t), Holm.ships(t), Holm.nowLine(t)]; }),
]);

test('a day is the same whatever you looked at before it', () => {
  const days = [dayFrom(1969, 7, 20), dayFrom(2026, 12, 24), dayFrom(2033, 9, 20), dayFrom(1901, 1, 1), dayFrom(2150, 6, 23)];
  const first = days.map(everything);
  for (let d = 0; d < 1500; d++) Holm.logEntry(dayFrom(1980, 1, 1) + d); // push it all out of the caches
  assert.deepEqual(days.reverse().map(everything).reverse(), first);
});

test('a day is the same in a process that has seen nothing else', () => {
  const day = dayFrom(2026, 12, 24);
  const out = execFileSync(process.execPath, ['-e',
    `const H = require(${JSON.stringify(path.join(__dirname, '../src/index.js'))}); process.stdout.write(H.logEntry(${day}).sentences.join(' '))`,
  ], { encoding: 'utf8' });
  assert.equal(out, Holm.logEntry(day).sentences.join(' '));
});

// ---- The sky is the real one ------------------------------------------------

test('new moons and full moons fall when they really did', () => {
  const age = (iso) => Holm.moon(Date.parse(iso)).age;
  const off = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  assert.ok(off(age('2024-04-08T18:21Z'), 0) < 1.5, 'the eclipse of April 2024');
  assert.ok(off(age('2000-01-06T18:14Z'), 0) < 1.5);
  assert.ok(off(age('2026-12-24T01:28Z'), 180) < 1.5, 'Christmas Eve 2026');
});

test('the sun keeps the seasons', () => {
  const june = Holm.daylight(dayFrom(2026, 6, 21)), december = Holm.daylight(dayFrom(2026, 12, 21)), march = Holm.daylight(dayFrom(2026, 3, 20));
  assert.ok(june.length > 17.5 * HOUR && june.length < 18.5 * HOUR);
  assert.ok(december.length > 6 * HOUR && december.length < 7 * HOUR);
  assert.ok(Math.abs(march.length - 12 * HOUR) < 20 * MIN);
  assert.ok(near(Holm.at(dayFrom(2026, 1, 1), 60), '2026-01-01T00:00Z', 0), 'the island is an hour ahead of Greenwich');
});

test('spring tides come with new and full moons', () => {
  const range = (day) => { const h = Holm.tides(day).map((x) => x.height); return Math.max(...h) - Math.min(...h); };
  assert.ok(range(dayFrom(2026, 12, 24)) > 1.5 * range(dayFrom(2026, 12, 17)));
});

// ---- Nobody teleports ---------------------------------------------------------

test('the keeper walks everywhere, all year, including over midnight', () => {
  const start = dayFrom(2026, 1, 1);
  let last = Holm.keeper(at(start, 0) - MIN / 2).x;
  for (let t = at(start, 0); t < at(start + 366, 0); t += MIN / 2) {
    const { x } = Holm.keeper(t);
    assert.ok(Math.abs(x - last) <= 31, `jumped ${Math.round(x - last)} at ${new Date(t).toISOString()}`);
    last = x;
  }
});

test('the lamp is lit whenever the sun is properly down', () => {
  for (let day = dayFrom(2026, 1, 1); day < dayFrom(2027, 1, 1); day++) {
    for (let m = 0; m < 1440; m += 15) if (Holm.sun(at(day, m)).altitude < -2) assert.ok(Holm.lampLit(at(day, m)), `${Holm.dateName(day)} ${clock(at(day, m))}`);
  }
});

// ---- The log tells the truth ----------------------------------------------------

test('forty years of the log are complete and agree with the island', () => {
  for (let day = dayFrom(2000, 1, 1); day < dayFrom(2040, 1, 1); day++) {
    const text = Holm.logEntry(day).sentences.join(' '), where = Holm.dateName(day);
    assert.ok(text.length > 3, where);
    assert.doesNotMatch(text, /undefined|null|NaN|\[object/, where);
    if (/(^|\. )Boat came/.test(text)) assert.ok(Holm.boat(at(day, 670))?.moored, where);
    if (/Northern lights/.test(text)) assert.ok(Holm.auroraSeen(day), where);
    if (/seals? on the skerry/i.test(text)) assert.ok(Holm.sealsSeen(day) > 0, where);
  }
});

test('dogs arrive by boat, live long, and are missed for a while', () => {
  const { arrives, leaves, name } = Holm.dogOf(dayFrom(2026, 12, 24));
  assert.ok(Holm.boatComes(arrives));
  assert.ok(leaves - arrives > 12 * 365);
  assert.match(Holm.logEntry(arrives).sentences.join(' '), new RegExp(`puppy.*${name}`));
  assert.equal(Holm.logEntry(leaves).sentences.length, 1);
  assert.equal(Holm.dogOf(leaves + 1), null);
  assert.notEqual(Holm.dogOf(leaves + 3 * 365), null);
});

// ---- Bottles --------------------------------------------------------------------

test('a bottle comes ashore, is found once, and reads the same every time', () => {
  for (let i = 0; i < 300; i++) {
    const thrown = at(dayFrom(1950, 1, 1) + i * 97, (i * 37) % 1440), note = `note number ${i}.`;
    const b = Holm.bottle(note, thrown), days = b.day - Holm.dayOf(thrown);
    assert.deepEqual(Holm.bottle(note, thrown + 20000), b, 'the seconds don’t matter');
    assert.ok(days >= 6 && days < 200, `${days} days`);
    assert.equal(Holm.keeper(b.lands).place, 'shore', Holm.dateName(b.day));
    const written = (day) => Holm.logEntry(day, b).sentences.join(' ').includes(note);
    assert.deepEqual([b.day - 1, b.day, b.day + 1].map(written), [false, true, false]);
    assert.ok(Holm.windowsill(b.day, b).some((x) => x.what.includes('and the note')));
    assert.ok(Holm.bottleAt(b.lands - HOUR / 2, b) && !Holm.bottleAt(b.lands, b), 'there until it is picked up');
  }
});

test('a bottle changes nothing except the day it is found', () => {
  const b = Holm.bottle('hello', at(dayFrom(2026, 12, 26), 600));
  for (let day = b.day - 120; day < b.day + 120; day++) if (day !== b.day) assert.deepEqual(Holm.logEntry(day, b), Holm.logEntry(day));
});

test('notes are one tidy line, and may be blank', () => {
  const t = at(dayFrom(2026, 12, 26), 600), note = (s) => Holm.bottle(s, t).note;
  assert.equal(note('  two\n\nlines\t\u202Eand a trick '), 'two lines and a trick');
  assert.equal(note('🐕'.repeat(200)), '🐕'.repeat(140));
  const blank = Holm.bottle('   ', t);
  assert.match(Holm.logEntry(blank.day, blank).sentences.join(' '), /nothing on the paper/);
});

test('chance is even-handed', () => {
  let sum = 0; for (let i = 0; i < 20000; i++) sum += Holm.chance('coin', i);
  assert.ok(Math.abs(sum / 20000 - 0.5) < 0.01);
  assert.equal(DAY, 24 * HOUR);
});
