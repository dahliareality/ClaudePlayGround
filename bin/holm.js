#!/usr/bin/env node
// Read the logbook from a terminal.
//
//   holm                 the latest entry
//   holm 1969-07-20      one day
//   holm 2026-12-24 7    a week, starting there

const Holm = require('../src/index.js');

const [date, count = '1'] = process.argv.slice(2);
let day;
if (date) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date);
  day = m && Holm.dayFrom(+m[1], +m[2], +m[3]);
  const back = m && Holm.dateOf(day);
  if (!m || back.month !== +m[2] || back.date !== +m[3]) {
    console.error(`"${date}" isn't a date I can look up. Try 1969-07-20.`);
    process.exit(1);
  }
} else {
  const now = Date.now();
  day = Holm.dayOf(now) - (Holm.minuteOf(now) < Holm.LOG_TIME ? 1 : 0);
}

function wrap(text, width = 72) {
  return text.split(' ').reduce((lines, word) => {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length <= width) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
    return lines;
  }, []).map((line) => '  ' + line).join('\n');
}

for (let i = 0; i < Math.max(1, parseInt(count, 10) || 1); i++) {
  const r = Holm.readings(day + i);
  console.log(`\n${Holm.dateName(day + i)}`);
  console.log(`  ${r.morning}. Lamp out ${r.lampOut}, lit ${r.lampLit}. ${r.moon}.\n`);
  console.log(wrap(Holm.logEntry(day + i).sentences.join(' ')));
}
console.log();
