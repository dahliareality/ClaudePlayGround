// The weather. Invented, but only once: ask about any hour and it has one answer.

(function (Holm) {
  'use strict';
  const { HOUR, MIN, drift, chance, memo, dayOf, at, minuteOf, dateOf, daylight } = Holm;

  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

  // Layered noise, stretched so it actually reaches its extremes.
  function swell(key, hours) {
    const n = 0.62 * drift(key, hours) + 0.27 * drift(key + "'", hours * 2.3) + 0.11 * drift(key + "''", hours * 5.1);
    return clamp((n - 0.5) * 1.35 + 0.5);
  }

  function weather(t) {
    const h = t / HOUR;
    const day = dayOf(t), { dayOfYear } = dateOf(day);
    const season = dayOfYear + minuteOf(t) / 1440;
    const winter = (1 + Math.cos((2 * Math.PI * (season - 20)) / 365.25)) / 2; // 1 in January, 0 in July

    const low = swell('low', h / 64); // how deep the passing depression is
    const wind = Math.max(0.3, 1.5 + (15 + 10 * winter) * Math.pow(low, 2.1) + 2.2 * (drift('gust', h / 1.7) - 0.5));
    const cloud = clamp(0.5 + (swell('cloud', h / 21) - 0.5) * 1.9 + (low - 0.45) * 0.8);

    const afternoon = Math.cos((2 * Math.PI * (minuteOf(t) - 870)) / 1440);
    const temperature = 8.6 - 7.4 * Math.cos((2 * Math.PI * (season - 40)) / 365.25)
      + 9 * (swell('air', h / 88) - 0.5) + (0.6 + 2.2 * (1 - winter)) * afternoon * (1 - 0.7 * cloud);

    const rain = Math.max(0, cloud - 0.7) * 9 * Math.max(0, swell('shower', h / 5) - 0.3);
    const fog = clamp((drift('fog', h / 17) - 0.8) * 7) * clamp((5.5 - wind) / 2.5);
    const from = (225 + 300 * (swell('vane', h / 70) - 0.5) + 720) % 360; // mostly south-westerly

    return { wind, cloud, temperature, rain, fog, from, snowing: rain > 0.05 && temperature < 1.2 };
  }

  const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const point = (deg) => POINTS[Math.round(deg / 45) % 8];

  const BEAUFORT = [[0.3, 'calm'], [1.6, 'light air'], [3.4, 'light breeze'], [5.5, 'gentle breeze'],
    [8, 'moderate breeze'], [10.8, 'fresh breeze'], [13.9, 'strong breeze'], [17.2, 'near gale'],
    [20.8, 'gale'], [24.5, 'strong gale'], [28.5, 'storm'], [Infinity, 'violent storm']];
  const beaufort = (wind) => BEAUFORT.findIndex(([top]) => wind < top);
  const windName = (wind) => BEAUFORT[beaufort(wind)][1];

  function skyName(w) {
    if (w.fog > 0.45) return 'fog';
    if (w.snowing) return w.rain > 0.7 ? 'heavy snow' : 'snow';
    if (w.rain > 0.05) return w.rain > 0.9 ? 'heavy rain' : w.rain > 0.3 ? 'rain' : 'drizzle';
    return w.cloud > 0.82 ? 'overcast' : w.cloud > 0.5 ? 'cloudy' : w.cloud > 0.22 ? 'some cloud' : 'clear';
  }

  // The day as a keeper would sum it up. Sampled every half hour.
  const dayWeather = memo((day) => {
    const { sunrise, sunset } = daylight(day);
    const s = { maxWind: 0, windiest: 0, rain: 0, snow: 0, high: -99, low: 99, fogHours: 0, cloud: 0, daylightCloud: 0, daylightRain: 0, nightCloud: 1 };
    let lit = 0;
    for (let m = 0; m < 1440; m += 30) {
      const t = at(day, m), w = weather(t);
      if (w.wind > s.maxWind) { s.maxWind = w.wind; s.windiest = t; s.from = w.from; }
      if (w.snowing) s.snow += w.rain / 2; else s.rain += w.rain / 2;
      s.high = Math.max(s.high, w.temperature);
      s.low = Math.min(s.low, w.temperature);
      if (w.fog > 0.45) s.fogHours += 0.5;
      s.cloud += w.cloud / 48;
      if (t > sunrise && t < sunset) { s.daylightCloud += w.cloud; s.daylightRain += w.rain / 2; lit++; }
      if (m >= 1140) s.nightCloud = Math.min(s.nightCloud, w.cloud);
    }
    s.daylightCloud /= lit;
    return s;
  });

  // Snow lying on the ground (cm) at the end of a day. Instead of keeping a running
  // total, look back three weeks and add it up again; nothing older has survived.
  const snowLying = memo((day) => {
    let depth = 0;
    for (let d = day - 21; d <= day; d++) {
      const w = dayWeather(d);
      depth += w.snow * 1.6;
      depth -= Math.max(0, (w.high + w.low) / 2 - 0.5) * 2.4 + w.rain * 0.8 + 0.1;
      depth = clamp(depth, 0, 60);
    }
    return depth;
  });

  // Northern lights: a clear, dark winter evening and a little luck.
  function aurora(t) {
    const night = dayOf(t - 12 * HOUR), { month } = dateOf(night);
    if (month > 4 && month < 9) return 0;
    if (chance('aurora', night) > 0.09) return 0;
    const peak = at(night, 1230 + 150 * chance('aurora-at', night));
    const w = weather(t);
    return clamp(1.3 - Math.abs(t - peak) / (100 * MIN)) * clamp((0.6 - w.cloud) * 3) * clamp((-Holm.sun(t).altitude - 9) / 4);
  }

  const auroraSeen = memo((day) => {
    for (let m = 1110; m < 1320; m += 15) if (aurora(at(day, m)) > 0.45) return at(day, m);
    return null;
  });

  Object.assign(Holm, { clamp, weather, point, beaufort, windName, skyName, dayWeather, snowLying, aurora, auroraSeen });
})(globalThis.Holm = globalThis.Holm || {});
