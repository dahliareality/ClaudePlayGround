// The window onto it. This file only decides which moment you are looking at.

(function (Holm) {
  'use strict';
  const { MIN, HOUR, dayOf, minuteOf, at, dateOf, dayFrom, clock } = Holm;
  const $ = (id) => document.getElementById(id);
  const RUN = 900; // when time is let run: a quarter of an hour each second
  const EARLIEST = dayFrom(1800, 1, 1), LATEST = dayFrom(2400, 12, 31);

  // anchor + elapsed real time * speed. Live just means the anchor is the present.
  let anchor = Date.now(), since = anchor, speed = 1, live = true;
  const moment = () => (live ? Date.now() : anchor + (Date.now() - since) * speed);

  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (day) => { const d = dateOf(day); return `${d.year}-${pad(d.month)}-${pad(d.date)}`; };

  function go(t, { keepRunning = false } = {}) {
    anchor = Math.min(at(LATEST, 1439), Math.max(at(EARLIEST, 0), t));
    since = Date.now(); live = false;
    if (!keepRunning) speed = 1;
    remember(); refresh();
  }

  // The address holds the moment, which is all there is to save.
  let writing;
  function remember() {
    clearTimeout(writing);
    writing = setTimeout(() => {
      const t = moment();
      history.replaceState(null, '', live ? location.pathname + location.search : `#${isoDate(dayOf(t))}T${clock(t)}`);
    }, 250);
  }

  function readAddress() {
    const m = /^#(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?$/.exec(location.hash);
    if (!m) return false;
    go(at(dayFrom(+m[1], +m[2], +m[3]), m[4] ? +m[4] * 60 + +m[5] : 720));
    return true;
  }

  // ---- The page -----------------------------------------------------------

  function drawStrip(day) {
    const stops = [];
    for (let m = 0; m <= 1440; m += 20) {
      const light = Holm.clamp((Holm.sun(at(day, m)).altitude + 10) / 18);
      stops.push(`<stop offset="${(m / 1440).toFixed(4)}" stop-color="rgb(${[12, 28, 39].map((v, i) => Math.round(v + ([205, 217, 214][i] - v) * light))})"/>`);
    }
    let tide = '';
    for (let m = 0; m <= 1440; m += 15) tide += `${m ? 'L' : 'M'}${m} ${(30 - 24 * Holm.tide(at(day, m))).toFixed(1)}`;
    $('strip').innerHTML = `<defs><linearGradient id="light">${stops.join('')}</linearGradient></defs><rect width="1440" height="60" fill="url(#light)"/><path class="tide" d="${tide}"/>`;
  }

  function set(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }

  function fill(list, rows) {
    list.replaceChildren(...rows.map(([tag, text]) => Object.assign(document.createElement(tag), { textContent: text })));
  }

  const entryText = (day) => Object.assign(document.createElement('p'), { textContent: Holm.logEntry(day).sentences.join(' ') });

  let shownDay, shownWritten;
  function refresh() {
    const t = moment(), day = dayOf(t), minute = minuteOf(t), written = minute >= Holm.LOG_TIME;
    const line = Holm.nowLine(t);
    set('time', clock(t));
    set('doing', `${line.keeper} ${line.conditions}`);
    if (document.activeElement !== $('minute') || !dragging) $('minute').value = Math.floor(minute);
    $('minute').setAttribute('aria-valuetext', clock(t));
    $('now').disabled = live;
    $('fast').setAttribute('aria-pressed', String(speed !== 1));
    document.documentElement.classList.toggle('lamp-lit', Holm.lampLit(t));

    if (day === shownDay && written === shownWritten) return;
    if (day !== shownDay) {
      drawStrip(day);
      $('date').value = isoDate(day);
      const r = Holm.readings(day);
      fill($('readings'), [
        ['dt', 'Eight o’clock'], ['dd', r.morning],
        ['dt', 'Sun'], ['dd', `${r.sunrise} to ${r.sunset}`],
        ['dt', 'Lamp'], ['dd', `out ${r.lampOut}, lit ${r.lampLit}`],
        ['dt', 'High water'], ['dd', r.tides.filter((x) => x.high).map((x) => x.time).join(', ')],
        ['dt', 'Low water'], ['dd', r.tides.filter((x) => !x.high).map((x) => x.time).join(', ')],
        ['dt', 'Moon'], ['dd', r.moon],
        ...(r.snow > 0 ? [['dt', 'Snow lying'], ['dd', `${r.snow} cm`]] : []),
      ]);
    }
    // A find is only on the windowsill once the tide has gone out that day.
    const sill = Holm.windowsill(written ? day : day - 1);
    fill($('sill'), sill.length ? sill.map((i) => ['li', i.what]) : [['li', 'Nothing. A tidy sea.']]);

    set('heading', Holm.dateName(day));
    $('unwritten').hidden = written;
    if (written) $('entry').replaceChildren(entryText(day));
    else {
      set('unwritten', 'Not written yet. The keeper sits down to the log at ten.');
      const before = Object.assign(document.createElement('h2'), { textContent: Holm.dateName(day - 1) });
      $('entry').replaceChildren(before, entryText(day - 1));
    }
    shownDay = day; shownWritten = written;
  }

  // ---- Controls -----------------------------------------------------------

  let dragging = false;
  $('minute').addEventListener('pointerdown', () => { dragging = true; });
  addEventListener('pointerup', () => { dragging = false; });
  $('minute').addEventListener('input', (e) => go(at(dayOf(moment()), +e.target.value)));
  const step = (days) => go(moment() + days * 24 * HOUR, { keepRunning: true });
  $('back').addEventListener('click', () => step(-1));
  $('on').addEventListener('click', () => step(1));
  $('date').addEventListener('change', (e) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(e.target.value);
    if (m && +m[1] >= 1800 && +m[1] <= 2400) go(at(dayFrom(+m[1], +m[2], +m[3]), minuteOf(moment())));
  });
  $('now').addEventListener('click', () => { live = true; speed = 1; remember(); refresh(); });
  $('fast').addEventListener('click', () => {
    const t = moment(), next = speed === 1 ? RUN : 1;
    go(t); speed = next; remember(); refresh();
  });
  addEventListener('hashchange', readAddress);

  // ---- Sound: the sea, and the wind in the gallery rail --------------------

  let sound = null;
  function makeSound() {
    const ctx = new AudioContext(), length = ctx.sampleRate * 6;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate), data = buffer.getChannelData(0);
    let b = 0;
    for (let i = 0; i < length; i++) { b = 0.985 * b + 0.12 * (Math.random() * 2 - 1); data[i] = b; }
    for (let i = 0; i < 4000; i++) data[i] = data[i] * (i / 4000) + data[length - 4000 + i] * (1 - i / 4000); // hide the seam
    const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const voice = (type, frequency, q) => {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = buffer; source.loop = true; source.loopEnd = (length - 4000) / ctx.sampleRate;
      filter.type = type; filter.frequency.value = frequency; filter.Q.value = q; gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(master); source.start(0, Math.random() * 5);
      return { filter, gain };
    };
    return { ctx, master, sea: voice('lowpass', 420, 0.3), wash: voice('bandpass', 1500, 0.5), air: voice('bandpass', 420, 5) };
  }
  function tuneSound(t, beat) {
    if (!sound || sound.ctx.state !== 'running') return;
    const { wind } = Holm.weather(t), now = sound.ctx.currentTime, wave = (Math.sin(beat * 0.62) + Math.sin(beat * 0.41 + 1)) / 4 + 0.5;
    sound.sea.gain.gain.setTargetAtTime(0.22 + 0.022 * wind + 0.15 * wave, now, 0.4);
    sound.wash.gain.gain.setTargetAtTime((0.12 + 0.02 * wind) * wave * wave, now, 0.3);
    sound.air.gain.gain.setTargetAtTime(Math.max(0, wind - 5) * 0.03 * (0.7 + 0.3 * Math.sin(beat * 0.9)), now, 0.5);
    sound.air.filter.frequency.setTargetAtTime(300 + 22 * wind + 60 * Math.sin(beat * 0.53), now, 0.6);
  }
  $('sound').addEventListener('click', () => {
    const on = $('sound').getAttribute('aria-pressed') !== 'true';
    $('sound').setAttribute('aria-pressed', String(on));
    sound ??= makeSound();
    sound.ctx.resume();
    sound.master.gain.setTargetAtTime(on ? 0.8 : 0, sound.ctx.currentTime, 0.5);
  });

  // ---- Go -----------------------------------------------------------------

  const draw = Holm.createPlate($('plate'));
  if (!draw) { $('plate').hidden = true; $('no-plate').hidden = false; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  if (!readAddress()) refresh();

  let lastFrame = 0, lastText = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < (calm.matches && speed === 1 && !dragging ? 1000 : 30)) return;
    lastFrame = now;
    if (!live && speed !== 1 && moment() > at(LATEST, 1439)) go(at(LATEST, 1439));
    const t = moment();
    // Waves and wings follow the island's own clock, unless it is racing.
    const beat = calm.matches ? 0 : (speed === 1 ? t : Date.now()) / 1000 % 86400;
    if (draw) draw({ t, clock: beat, still: calm.matches });
    if (now - lastText > (speed === 1 ? 500 : 60)) { lastText = now; refresh(); tuneSound(t, beat); }
  }
  requestAnimationFrame(frame);
})(globalThis.Holm);
