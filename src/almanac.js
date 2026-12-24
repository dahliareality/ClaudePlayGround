// The dice and the sky.
//
// Everything on Holm is computed from a moment in time. This file supplies the
// two raw materials: chance that always falls the same way (a hash, not a random
// number generator, so there is no sequence to be in the middle of), and the real
// positions of the sun and moon.

(function (Holm) {
  'use strict';

  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const RAD = Math.PI / 180;

  // Out in the North Sea. Don't look for it.
  const LAT = 57.4, LON = 7.2;

  // The island keeps UTC+1 all year. It was told about summer time and declined.
  const OFFSET = HOUR;

  // ---- Chance -------------------------------------------------------------

  const keyCache = new Map();
  function keyHash(key) {
    let h = keyCache.get(key);
    if (h === undefined) {
      h = 2166136261;
      for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
      keyCache.set(key, h);
    }
    return h;
  }

  // chance('gull', 12) is a number in [0, 1), and always the same one.
  function chance(key, n = 0, m = 0) {
    let h = keyHash(key) ^ Math.imul(n | 0, 0x9e3779b1) ^ Math.imul(m | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
    h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }

  // Smooth one-dimensional noise in [0, 1].
  function drift(key, x) {
    const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
    return chance(key, i) * (1 - s) + chance(key, i + 1) * s;
  }

  // Go through a list in shuffled order, reshuffling each time round, so things
  // vary without repeating too soon, and without remembering what came before.
  function rota(key, n, list) {
    const len = list.length, round = Math.floor(n / len);
    const order = list.map((_, i) => i);
    for (let i = len - 1; i > 0; i--) {
      const j = Math.floor(chance(key, round, i) * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return list[order[n - round * len]];
  }

  // For functions of a whole day. Forgetting an answer never changes it.
  function memo(fn, limit = 800) {
    const cache = new Map();
    return (n) => {
      if (!cache.has(n)) {
        if (cache.size >= limit) cache.clear();
        cache.set(n, fn(n));
      }
      return cache.get(n);
    };
  }

  // ---- The calendar -------------------------------------------------------

  const dayOf = (t) => Math.floor((t + OFFSET) / DAY);
  const midnight = (day) => day * DAY - OFFSET;
  const at = (day, minutes) => midnight(day) + minutes * MIN;
  const minuteOf = (t) => (t - midnight(dayOf(t))) / MIN;

  function dateOf(day) {
    const d = new Date(day * DAY);
    const year = d.getUTCFullYear();
    return {
      year, month: d.getUTCMonth() + 1, date: d.getUTCDate(), weekday: d.getUTCDay(),
      dayOfYear: Math.round((day * DAY - Date.UTC(year, 0, 1)) / DAY),
    };
  }

  const dayFrom = (year, month, date) => Math.round(Date.UTC(year, month - 1, date) / DAY);

  function clock(t) {
    const m = Math.floor(minuteOf(t) + 1e-6);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  // ---- The sky ------------------------------------------------------------

  const sin = (d) => Math.sin(d * RAD), cos = (d) => Math.cos(d * RAD);
  const wrap = (d) => ((d % 360) + 360) % 360;
  const j2000 = (t) => t / DAY - 10957.5;
  const sidereal = (t) => wrap(280.46062 + 360.98564737 * j2000(t) + LON);

  // Right ascension and declination (degrees) to a place in Holm's sky.
  function horizontal(t, ra, dec) {
    const h = sidereal(t) - ra;
    const altitude = Math.asin(sin(LAT) * sin(dec) + cos(LAT) * cos(dec) * cos(h)) / RAD;
    const south = Math.atan2(sin(h), cos(h) * sin(LAT) - Math.tan(dec * RAD) * cos(LAT)) / RAD;
    return { altitude, azimuth: wrap(south + 180), hourAngle: h };
  }

  function equatorial(lon, lat) {
    const tilt = 23.4393;
    return {
      ra: Math.atan2(sin(lon) * cos(tilt) - Math.tan(lat * RAD) * sin(tilt), cos(lon)) / RAD,
      dec: Math.asin(sin(lat) * cos(tilt) + cos(lat) * sin(tilt) * sin(lon)) / RAD,
    };
  }

  function sunLongitude(d) {
    const m = 357.5291 + 0.98560028 * d;
    return m + 1.9148 * sin(m) + 0.02 * sin(2 * m) + 282.9372;
  }

  function sun(t) {
    const lon = sunLongitude(j2000(t));
    const { ra, dec } = equatorial(lon, 0);
    return { ...horizontal(t, ra, dec), lon };
  }

  function moonLongitude(d) {
    const m = 134.963 + 13.064993 * d, elong = 297.85 + 12.190749 * d;
    return 218.316 + 13.176396 * d + 6.289 * sin(m) + 1.274 * sin(2 * elong - m)
      + 0.658 * sin(2 * elong) - 0.186 * sin(357.5291 + 0.98560028 * d);
  }

  function moon(t) {
    const d = j2000(t);
    const lon = moonLongitude(d), lat = 5.128 * sin(93.272 + 13.22935 * d);
    const { ra, dec } = equatorial(lon, lat);
    const age = wrap(lon - sunLongitude(d)); // 0 new, 90 first quarter, 180 full
    return { ...horizontal(t, ra, dec), age, lit: (1 - cos(age)) / 2 };
  }

  function moonName(age) {
    const names = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous',
      'full moon', 'waning gibbous', 'last quarter', 'waning crescent'];
    // The four principal phases are moments, so give them only the evening either side.
    const quarter = Math.round(age / 90), off = Math.abs(age - quarter * 90);
    return off < 12 ? names[(quarter % 4) * 2] : names[Math.floor(age / 90) * 2 + 1];
  }

  // Bisect for the moment the sun crosses an altitude between two times.
  function crossing(from, to, altitude) {
    const rising = sun(to).altitude > sun(from).altitude;
    for (let i = 0; i < 24; i++) {
      const mid = (from + to) / 2;
      if (sun(mid).altitude > altitude === rising) to = mid; else from = mid;
    }
    return (from + to) / 2;
  }

  // At this latitude the sun always rises and always sets, which simplifies things
  // for the code and, in December, not much for the keeper.
  const daylight = memo((day) => {
    const noon = at(day, 751);
    const sunrise = crossing(noon - 12 * HOUR, noon, -0.833);
    const sunset = crossing(noon, noon + 12 * HOUR, -0.833);
    return { sunrise, sunset, length: sunset - sunrise };
  });

  // ---- The tide -----------------------------------------------------------

  // Two bulges of water, one following the moon and a smaller one following the
  // sun. Springs and neaps are not written down anywhere; they are what happens
  // when these two agree or don't. Metres above mean level.
  function tide(t) {
    return 0.58 * Math.cos(2 * (moon(t).hourAngle - 65) * RAD)
      + 0.22 * Math.cos(2 * (sun(t).hourAngle - 65) * RAD);
  }

  const tides = memo((day) => {
    const turns = [], step = 6 * MIN;
    let a = tide(at(day, 0) - step), b = tide(at(day, 0));
    for (let t = at(day, 0); t < at(day, 1440); t += step) {
      const c = tide(t + step);
      if ((b >= a && b > c) || (b <= a && b < c)) turns.push({ t, height: b, high: b > c });
      a = b; b = c;
    }
    return turns;
  });

  Object.assign(Holm, {
    MIN, HOUR, DAY, LAT, LON,
    chance, drift, rota, memo,
    dayOf, midnight, at, minuteOf, dateOf, dayFrom, clock,
    sun, moon, moonName, horizontal, daylight, tide, tides,
  });
})(globalThis.Holm = globalThis.Holm || {});
