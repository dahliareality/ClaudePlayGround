// The engraving.
//
// Two steps. First the scene is painted on an ordinary canvas that nobody sees, in
// colours that aren't colours:
//
//   red    how much light there is        (0 solid ink, 1 bare paper)
//   green  which way the lines should run (0 sky, 1 sea, between: an angle)
//   blue   how much of the light is lamp or low sun, and so warm
//
// Then a shader cuts it into lines, thick where it is dark and thin where it is
// light, the way an engraver would, but sixty times faster and with less swearing.

(function (Holm) {
  'use strict';
  const { chance, clamp, PLACES } = Holm;

  const W = 1600, H = 900, HORIZON = 560;
  const LAMP = { x: PLACES.tower, y: 233 };
  const TAU = Math.PI * 2;

  const SKY = 0, SEA = 1;
  const line = (turn) => 0.1 + 0.8 * (((turn % 1) + 1) % 1); // half-turns to green channel
  const byte = (x) => Math.round(255 * clamp(x));
  const mark = (light, lines, warm = 0) => `rgb(${byte(light)},${byte(lines)},${byte(warm)})`;
  const mix = (a, b, p) => a + (b - a) * p;
  const smooth = (a, b, x) => { const p = clamp((x - a) / (b - a)); return p * p * (3 - 2 * p); };

  // ---- Stars: right ascension (hours), declination (degrees), magnitude ----
  const STARS = [
    [6.752, -16.72, -1.4], [14.261, 19.18, 0], [18.616, 38.78, 0], [5.278, 46.0, 0.1], [5.242, -8.2, 0.1], [7.655, 5.22, 0.4],
    [5.919, 7.41, 0.5], [19.846, 8.87, 0.8], [4.599, 16.51, 0.9], [13.42, -11.16, 1], [16.49, -26.43, 1], [7.755, 28.03, 1.1],
    [22.961, -29.62, 1.2], [20.69, 45.28, 1.3], [10.139, 11.97, 1.4], [7.577, 31.89, 1.6], [5.418, 6.35, 1.6], [5.438, 28.61, 1.7],
    [5.604, -1.2, 1.7], [5.679, -1.94, 1.8], [5.533, -0.3, 2.2], [5.796, -9.67, 2.1], [5.585, -5.91, 2.8], [11.062, 61.75, 1.8],
    [11.031, 56.38, 2.4], [11.897, 53.69, 2.4], [12.257, 57.03, 3.3], [12.9, 55.96, 1.8], [13.399, 54.93, 2.2], [13.792, 49.31, 1.9],
    [0.675, 56.54, 2.2], [0.153, 59.15, 2.3], [0.945, 60.72, 2.4], [1.43, 60.24, 2.7], [1.907, 63.67, 3.4], [3.405, 49.86, 1.8],
    [3.136, 40.96, 2.1], [3.791, 24.1, 2.9], [3.77, 24.12, 3.7], [3.82, 24.05, 3.6], [2.12, 23.46, 2], [1.911, 20.81, 2.6],
    [0.14, 29.09, 2.1], [1.162, 35.62, 2.1], [2.065, 42.33, 2.2], [23.079, 15.21, 2.5], [23.063, 28.08, 2.4], [0.22, 15.18, 2.8],
    [21.736, 9.88, 2.4], [0.726, -17.99, 2], [3.038, 4.09, 2.5], [6.629, 16.4, 1.9], [6.383, 22.51, 2.9], [6.732, 25.13, 3],
    [6.378, -17.96, 2], [7.14, -26.39, 1.8], [6.977, -28.97, 1.5], [7.402, -29.3, 2.4], [9.46, -8.66, 2], [11.818, 14.57, 2.1],
    [11.235, 20.52, 2.6], [10.333, 19.84, 2.3], [15.578, 26.71, 2.2], [14.75, 27.07, 2.4], [17.582, 12.56, 2.1], [15.738, 6.43, 2.6],
    [16.006, -22.62, 2.3], [16.091, -19.81, 2.6], [15.283, -9.38, 2.6], [14.848, -16.04, 2.7], [19.771, 10.61, 2.7], [19.512, 27.96, 3.1],
    [20.371, 40.26, 2.2], [20.77, 33.97, 2.5], [19.75, 45.13, 2.9], [18.983, 32.69, 3.2], [18.835, 33.36, 3.5], [18.921, -26.3, 2],
    [18.403, -34.38, 1.8], [19.044, -29.88, 2.6], [5.627, 21.14, 3], [5.992, 44.95, 1.9], [5.995, 37.21, 2.6], [4.95, 33.17, 2.7],
    [8.275, 9.19, 3.5], [21.309, 62.59, 2.5], [17.507, 52.3, 2.8], [17.943, 51.49, 2.2], [12.694, -1.45, 2.7], [13.036, 10.96, 2.8],
  ];
  for (let i = 0; i < 260; i++) {
    STARS.push([24 * chance('star-ra', i), Math.asin(-0.5 + 1.5 * chance('star-dec', i)) * 57.3 || 0, 3.8 + 1.2 * chance('star-mag', i)]);
  }

  // The window looks south: east at the left edge, west at the right.
  const skyX = (azimuth) => ((azimuth - 90) / 180) * W;
  const skyY = (altitude) => HORIZON - (altitude / 64) * 530;

  // ---- The lie of the land -------------------------------------------------

  const RIDGE = [[545, 735], [572, 692], [590, 673], [610, 660], [680, 654], [715, 628], [760, 602], [800, 584], [920, 574], [985, 556], [1040, 526], [1068, 519], [1126, 519],
    [1160, 534], [1205, 556], [1262, 572], [1300, 604], [1345, 660], [1385, 690], [1420, 740]];
  function ridge(x) {
    for (let i = 1; i < RIDGE.length; i++) {
      const [x1, y1] = RIDGE[i];
      if (x <= x1) { const [x0, y0] = RIDGE[i - 1]; return mix(y0, y1, clamp((x - x0) / (x1 - x0))); }
    }
    return 740;
  }
  const footing = (x) => (x < 592 ? 673 : ridge(x)); // the jetty is level

  function paint(g, view) {
    const { t, clock } = view; // t: the moment. clock: seconds, for things that flutter.
    const w = Holm.weather(t), day = Holm.dayOf(t), date = Holm.dateOf(day);
    const sun = Holm.sun(t), moon = Holm.moon(t), lit = Holm.lampLit(t);
    const snow = Holm.snowLying(day), water = 706 - Holm.tide(t) * 24;

    const daylight = smooth(-11, 9, sun.altitude) * (1 - 0.3 * w.cloud);
    const moonlight = 0.2 * moon.lit * smooth(-2, 18, moon.altitude) * (1 - 0.85 * w.cloud) * (1 - daylight);
    const bright = clamp(0.13 + 0.87 * daylight + moonlight);
    const dusk = Math.exp(-(((sun.altitude + 1) / 6.5) ** 2)) * (1 - 0.75 * w.cloud);
    const night = 1 - smooth(-9, 0, sun.altitude);
    const shade = (tone) => tone * bright;
    const ink = (tone, turn, warm) => mark(shade(tone), line(turn), warm);
    const poly = (points, fill) => {
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath(); g.fillStyle = fill; g.fill();
    };
    const box = (x, y, bw, bh, fill) => { g.fillStyle = fill; g.fillRect(x, y, bw, bh); };
    const disc = (x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
    const glow = (x, y, r, light, warm, squash = 1) => {
      if (light <= 0 && warm <= 0) return;
      g.save(); g.globalCompositeOperation = 'lighter';
      g.translate(x, y); g.scale(1, squash);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
      f.addColorStop(0, `rgb(${byte(light)},0,${byte(warm)})`);
      f.addColorStop(0.4, `rgb(${byte(light * 0.35)},0,${byte(warm * 0.38)})`);
      f.addColorStop(1, 'rgb(0,0,0)');
      g.fillStyle = f; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
    };

    // Sky
    const top = mix(0.07, mix(0.6, 0.7, w.cloud), daylight) + moonlight * 0.3;
    const low = mix(0.15, 0.93, Math.max(daylight, dusk * 0.6)) + moonlight * 0.4;
    const air = g.createLinearGradient(0, 0, 0, HORIZON);
    air.addColorStop(0, mark(top, SKY)); air.addColorStop(1, mark(Math.min(low, 0.95), SKY));
    g.fillStyle = air; g.fillRect(-W, -H, 3 * W, H + HORIZON);

    const sx = skyX(sun.azimuth), sy = skyY(sun.altitude);
    if (sun.altitude > -14) glow(sx, Math.min(sy, HORIZON), 760, 0.45 * dusk + 0.08 * daylight, 0.95 * dusk, 0.5);

    // Stars, where they really are
    const dark = (1 - smooth(-12, -5, sun.altitude)) * (1 - 0.6 * moonlight / 0.2);
    if (dark > 0.02) {
      STARS.forEach(([ra, dec, mag], i) => {
        const p = Holm.horizontal(t, ra * 15, dec);
        if (p.altitude < 1.5 || p.azimuth < 88 || p.azimuth > 272) return;
        const twinkle = 0.85 + 0.15 * Math.sin(clock * (2 + chance('tw', i)) + i);
        const r = (3.1 - 0.46 * mag) * twinkle * dark * smooth(0, 9, p.altitude);
        if (r > 0.3) disc(skyX(p.azimuth), skyY(p.altitude), r, mark(1, SKY));
      });
    }

    // Northern lights, strong enough tonight to come right overhead
    const aurora = Holm.aurora(t);
    if (aurora > 0) {
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let x = -40; x < W + 40; x += 7) {
        const fold = Math.sin(x / 170 + clock * 0.05) + 0.6 * Math.sin(x / 71 - clock * 0.08);
        const y = 215 + 55 * fold, tall = 170 + 60 * Math.sin(x / 53 + clock * 0.11);
        const a = aurora * (0.17 + 0.13 * Math.sin(x / 23 + clock * 0.3) * Math.sin(x / 97 - clock * 0.13));
        const f = g.createLinearGradient(0, y - tall, 0, y + 24);
        f.addColorStop(0, 'rgb(0,0,0)'); f.addColorStop(0.85, `rgb(${byte(a * 1.5)},0,0)`); f.addColorStop(1, 'rgb(0,0,0)');
        g.fillStyle = f; g.fillRect(x, y - tall, 7.5, tall + 24);
      }
      g.restore();
    }

    if (sun.altitude > -1.5) {
      glow(sx, sy, 170, 0.3, 0.35 * dusk);
      disc(sx, sy, 25, mark(1, SKY, 0.75 * dusk));
    }
    if (moon.altitude > -2) {
      const mx = skyX(moon.azimuth), my = skyY(moon.altitude), r = 23;
      glow(mx, my, 150, 0.32 * moon.lit * (1 - daylight), 0);
      disc(mx, my, r, mark(mix(0.13, low * 0.9, daylight), SKY));
      // The lit part: half a disc, plus or minus half an ellipse.
      const waxing = moon.age < 180, k = Math.cos((moon.age * Math.PI) / 180);
      g.save(); g.translate(mx, my); g.rotate(-0.35 * Math.cos(((moon.azimuth - 90) * Math.PI) / 180)); g.scale(waxing ? 1 : -1, 1);
      g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
      g.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
      g.fillStyle = mark(1, SKY); g.fill(); g.restore();
    }

    // Sea
    const rough = clamp(w.wind / 22);
    const deep = g.createLinearGradient(0, HORIZON, 0, H);
    deep.addColorStop(0, mark(mix(0.14, 0.74 - 0.2 * rough, daylight) + 0.12 * dusk + moonlight * 0.4, SEA, 0.3 * dusk));
    deep.addColorStop(0.35, mark(mix(0.1, 0.58 - 0.16 * rough, daylight) + 0.05 * dusk + moonlight * 0.3, SEA, 0.1 * dusk));
    deep.addColorStop(1, mark(mix(0.06, 0.4 - 0.1 * rough, daylight) + moonlight * 0.2, SEA));
    g.fillStyle = deep; g.fillRect(-W, HORIZON, 3 * W, H);

    // The road of light under whatever is up there
    const road = (x, strength, warm) => {
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let y = HORIZON; y < H; y += 6) {
        const p = (y - HORIZON) / (H - HORIZON), half = 26 + 120 * p;
        const f = g.createLinearGradient(x - half, 0, x + half, 0), a = strength * (1 - 0.65 * p);
        f.addColorStop(0, 'rgb(0,0,0)'); f.addColorStop(0.5, `rgb(${byte(a)},0,${byte(warm * a)})`); f.addColorStop(1, 'rgb(0,0,0)');
        g.fillStyle = f; g.fillRect(x - half, y, half * 2, 6);
      }
      g.restore();
    };
    if (moon.altitude > 0) road(skyX(moon.azimuth), 0.62 * moon.lit * (1 - daylight) * (1 - 0.9 * w.cloud) * smooth(0, 8, moon.altitude), 0);
    if (sun.altitude > -1) road(sx, 0.42 * (1 - w.cloud) * smooth(-1, 4, sun.altitude), dusk * 1.3);

    // Ships on the horizon
    for (const s of Holm.ships(t)) {
      g.save(); g.translate(s.x, HORIZON + 2); g.scale(s.dir, 1);
      const hull = mark(shade(0.16), line(0));
      poly([[-26, -7], [27, -8], [22, 0], [-23, 0]], hull);
      if (s.kind === 0) { box(-18, -17, 11, 11, hull); box(-14, -23, 4, 7, hull); }
      if (s.kind === 1) { box(-20, -18, 8, 12, hull); [-6, 2, 10].forEach((x) => box(x, -12, 7, 5, hull)); }
      if (s.kind === 2) { poly([[-2, -9], [-2, -42], [-22, -10]], hull); poly([[1, -9], [1, -38], [20, -10]], hull); }
      if (night > 0.4) { glow(-12, -16, 13, 0.6, 0.6); disc(-12, -16, 1.9, mark(1, SKY, 1)); }
      g.restore();
    }

    // Skerry, and who is on it
    g.save();
    const reef = 656 - Holm.tide(t) * 15;
    g.beginPath(); g.rect(0, 0, 500, reef); g.clip();
    poly([[120, 690], [150, 655], [182, 640], [214, 645], [246, 634], [286, 642], [318, 656], [350, 690]], ink(0.34, 0.6));
    poly([[182, 640], [214, 645], [204, 690], [160, 690]], ink(0.55, 0.42));
    poly([[246, 634], [286, 642], [270, 690], [236, 690]], ink(0.5, 0.5));
    g.restore();
    for (let i = 0, n = Holm.seals(t); i < n; i++) {
      const x = 172 + i * 27 + 8 * chance('seal-x', day, i), y = 644 - (i === 2 || i === 3 ? 6 : 0);
      const up = 2 * Math.sin(clock * 0.4 + i * 2) ;
      g.beginPath(); g.moveTo(x - 13, y + 2); g.quadraticCurveTo(x - 2, y - 9, x + 7, y - 10 - up);
      g.quadraticCurveTo(x + 13, y - 11 - up, x + 11, y - 5 - up); g.quadraticCurveTo(x + 8, y + 3, x - 13, y + 2);
      g.fillStyle = mark(0.02, line(0.5)); g.fill();
    }

    // ---- The island, down to wherever the water is
    g.save();
    g.beginPath(); g.moveTo(400, 0);
    g.lineTo(400, water);
    for (let x = 400; x <= 1560; x += 10) g.lineTo(x, water + (1.2 + 3.4 * rough) * Math.sin(x / 19 + clock * 1.1) + (0.8 + 2 * rough) * Math.sin(x / 7.3 - clock * 0.7));
    g.lineTo(1560, 0); g.closePath(); g.clip();

    const edge = []; for (let x = 545; x <= 1420; x += 7) edge.push([x, ridge(x) + 3 * (chance('crag', x) - 0.5)]);
    poly([...edge, [1420, 780], [545, 780]], ink(0.42, 0.62));
    const fromLeft = sun.azimuth < 180;
    // Broken rock: a jittered net thrown over the slope, each face catching its own light
    const cols = 25, rows = 5, net = (c, r) => {
      const x = mix(548, 1418, c / cols) + (r ? 24 * (chance('net-x', c, r) - 0.5) : 0), y0 = ridge(x) + 2;
      return [x, r === 0 ? y0 : y0 + (790 - y0) * Math.pow(r / rows, 1.25) + 20 * (chance('net-y', c, r) - 0.5)];
    };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const corners = [net(c, r), net(c + 1, r), net(c + 1, r + 1), net(c, r + 1)], lean = chance('lean', c, r) < 0.5;
      const faces = lean ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
      faces.forEach((f, i) => {
        const slope = chance('face', c * 9 + r, i), side = (c / cols - 0.5) * (fromLeft ? -0.3 : 0.3);
        poly(f.map((n) => corners[n]), ink(clamp(0.32 + side + 0.42 * (slope - 0.4) + (i === (lean ? 1 : 0) ? 0.12 : 0) - 0.03 * r, 0.1, 0.8), 0.5 + 0.34 * (slope - 0.5) + (i ? 0.1 : -0.1)));
      });
    }
    // Weed, up to where the highest tides reach
    const weed = []; for (let x = 545; x <= 1420; x += 9) weed.push([x, Math.max(ridge(x) + 1, 688 + 5 * chance('weed', x))]);
    poly([...weed, [1420, 790], [545, 790]], ink(0.17, 0.52));
    for (let i = 0; i < 30; i++) {
      const x = 566 + 832 * chance('stone', i), r = 7 + 13 * chance('stone-r', i), y = Math.max(ridge(x) + 8, 703 + 24 * chance('stone-y', i));
      poly([[x - r, y + r], [x - r * 0.75, y], [x - r * 0.1, y - r * 0.5], [x + r * 0.7, y - r * 0.15], [x + r, y + r]], ink(0.2 + 0.26 * chance('stone-t', i), 0.35 + 0.3 * chance('stone-a', i)));
    }

    // Turf, or snow
    const cap = []; for (let x = 606; x <= 1318; x += 7) cap.push([x, ridge(x) - 1]);
    const under = cap.map(([x, y]) => [x, y + 11 + 12 * chance('turf', x)]).reverse();
    const green = date.month > 4 && date.month < 10;
    poly([...cap, ...under], snow > 0.6 ? ink(0.97, 0.45) : ink(green ? 0.58 : 0.7, 0.42));
    if (snow > 4) for (let i = 0; i < 26; i++) { const x = 590 + 800 * chance('drift', i), y = ridge(x) + 20 + 80 * chance('drift-y', i); g.beginPath(); g.ellipse(x, y, 16 + 20 * chance('drift-r', i), 4 + snow / 8, 0.2, 0, TAU); g.fillStyle = ink(0.96, 0.4); g.fill(); }

    // Path from the jetty up to the tower
    g.strokeStyle = ink(snow > 4 ? 0.55 : 0.93, 0); g.lineWidth = 5; g.beginPath();
    for (let x = 600; x <= 1262; x += 9) g.lineTo(x, ridge(x) + 6 + 2 * Math.sin(x / 31)); g.stroke();

    // Jetty
    for (let x = 474; x < 600; x += 23) box(x, 676, 5, 80, ink(0.08, 0.5));
    box(466, 672, 140, 6, ink(0.72, 0)); box(466, 678, 140, 3, ink(0.1, 0));
    g.restore();

    // Dark water in the lee of the rock
    g.save(); g.globalCompositeOperation = 'multiply';
    const lee = g.createLinearGradient(0, water, 0, water + 90);
    lee.addColorStop(0, 'rgb(120,255,255)'); lee.addColorStop(1, 'rgb(255,255,255)');
    poly([[560, water + 3], [1402, water + 3], [1330, water + 90], [640, water + 90]], lee);
    g.restore();

    const winterRoof = snow > 0.6;
    const pane = (x, y, pw, ph, glowing) => {
      box(x - 1.5, y - 1.5, pw + 3, ph + 3, ink(0.1, 0.5));
      box(x, y, pw, ph, glowing ? mark(1, line(0), 1) : ink(0.22, 0.3));
      if (glowing) { box(x + pw / 2 - 0.7, y, 1.4, ph, mark(0.2, line(0), 1)); if (night > 0.1) glow(x + pw / 2, y + ph / 2, 46, 0.35 * night, 0.75 * night); }
    };

    // Boathouse
    const by = 657; const k = Holm.keeper(t);
    const inside = (place) => !k.outside && k.place === place, gloom = daylight < 0.42;
    box(602, by - 40, 78, 42, ink(0.4, 0.5)); box(602, by - 40, 78, 4, ink(0.12, 0));
    poly([[594, by - 38], [612, by - 66], [672, by - 66], [688, by - 38]], ink(winterRoof ? 0.96 : 0.28, 0.12));
    box(610, by - 28, 24, 30, ink(0.1, 0.5)); pane(650, by - 28, 15, 12, inside('boathouse') && gloom);

    // Garden
    if (!winterRoof) for (let i = 0; i < 6; i++) { const x = 716 + i * 12; g.strokeStyle = ink(0.15, 0.4); g.lineWidth = green ? 4 : 2; g.beginPath(); g.moveTo(x, ridge(x) + 3); g.lineTo(x + 3, ridge(x) - (green ? 7 : 2)); g.stroke(); }
    g.strokeStyle = ink(0.06, 0.5); g.lineWidth = 1.8;
    for (let x = 704; x <= 790; x += 14) { g.beginPath(); g.moveTo(x, ridge(x) + 2); g.lineTo(x, ridge(x) - 13); g.stroke(); }
    g.beginPath(); for (let x = 704; x <= 790; x += 14) g.lineTo(x, ridge(x) - 10); g.stroke();

    // House
    const hy = 580, asleep = k.doing === 'asleep', home = inside('house') && !asleep;
    const christmas = (date.month === 12 && date.date >= 23) || (date.month === 1 && date.date <= 6);
    box(888, hy - 98, 12, 30, ink(0.45, 0)); box(886, hy - 100, 16, 4, ink(0.12, 0));
    box(812, hy - 46, 112, 48, ink(0.93, 0.5)); box(fromLeft ? 896 : 812, hy - 46, 28, 48, ink(0.7, 0.42));
    poly([[803, hy - 44], [823, hy - 82], [913, hy - 82], [933, hy - 44]], ink(winterRoof ? 0.97 : 0.3, 0.88));
    box(803, hy - 45, 130, 3, ink(0.06, 0));
    const windows = home && gloom;
    pane(824, hy - 32, 16, 15, windows); pane(884, hy - 32, 16, 15, windows || (christmas && night > 0.5));
    box(858, hy - 34, 14, 36, ink(0.14, 0.5));
    if (christmas && night > 0.5) for (let i = 0; i < 4; i++) disc(886 + i * 4, hy - 19 - (i % 2), 1, mark(0, line(0), 1));
    // Smoke, whenever someone is up to feed the stove
    if (!asleep && w.temperature < 14) {
      const lean = (w.from > 180 ? -1 : 1) * Math.min(w.wind, 14);
      for (let i = 0; i < 15; i++) {
        const p = (i + (clock * 0.32) % 1) / 15;
        g.globalAlpha = 0.5 * (1 - p); disc(894 + lean * 13 * p * p + 5 * p * Math.sin(clock * 0.6 + i), hy - 102 - 105 * p * (1 - w.wind / 40), 4 + 13 * p, mark(clamp(low * 0.8 + 0.14), SKY)); g.globalAlpha = 1;
      }
    }
    if (christmas) {
      const tx = 782, ty = ridge(782) + 2;
      for (let i = 0; i < 4; i++) poly([[tx - 17 + i * 3.6, ty - 6 - i * 11], [tx + 17 - i * 3.6, ty - 6 - i * 11], [tx, ty - 28 - i * 11]], ink(0.13, 0.25 + i * 0.1));
      box(tx - 2, ty - 7, 4, 8, ink(0.05, 0.5));
      if (gloom) {
        glow(tx, ty - 28, 62, 0.22, 0.75);
        for (let i = 0; i < 13; i++) { const up = i / 13; disc(tx + (chance('bauble', i) - 0.5) * 27 * (1 - up), ty - 9 - up * 44, 1.9, mark(1, line(0), 0.85 + 0.15 * Math.sin(clock * 1.5 + i))); }
        disc(tx, ty - 63, 3.2, mark(1, line(0), 0.7));
      }
    }

    // Flag
    const blow = clamp(w.wind / 12), fly = w.from > 180 ? -1 : 1, fx = 944, fy = ridge(944);
    box(fx - 1.2, fy - 92, 2.4, 94, ink(0.08, 0.5));
    if (sun.altitude > 0) {
      g.beginPath(); g.moveTo(fx, fy - 91);
      for (let i = 0; i <= 8; i++) { const p = i / 8; g.lineTo(fx + fly * p * mix(7, 36, blow), fy - 91 + (1 - blow) * 24 * p + 3 * p * Math.sin(clock * (2 + 5 * blow) - i)); }
      for (let i = 8; i >= 0; i--) { const p = i / 8; g.lineTo(fx + fly * p * mix(7, 36, blow), fy - 72 + (1 - blow) * 24 * p + 3 * p * Math.sin(clock * (2 + 5 * blow) - i)); }
      g.closePath(); g.fillStyle = ink(0.18, 0.5); g.fill();
    }

    // Bench
    const bx = PLACES.bench, bench = ridge(bx);
    box(bx - 17, bench - 11, 34, 3, ink(0.05, 0)); box(bx - 15, bench - 11, 3, 13, ink(0.05, 0.5)); box(bx + 12, bench - 11, 3, 13, ink(0.05, 0.5)); box(bx - 17, bench - 20, 34, 3, ink(0.05, 0));

    // Tower, in vertical slices so that it is round
    const tx = LAMP.x, foot = 523, head = 262;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 - 1, b = ((i + 1) / 12) * 2 - 1, mid = (a + b) / 2;
      const facing = clamp(0.66 - 0.36 * mid * (fromLeft ? 1 : -1) + 0.12 * Math.sqrt(1 - mid * mid));
      const slice = (y0, y1, tone) => { const r = (y) => mix(21, 33, (y - head) / (foot - head)); poly([[tx + a * r(y0), y0], [tx + b * r(y0) + 0.6, y0], [tx + b * r(y1) + 0.6, y1], [tx + a * r(y1), y1]], ink(tone, 0.5)); };
      slice(head, foot, facing + 0.08); slice(338, 398, facing * 0.3);
    }
    pane(tx - 4, 306, 8, 13, false); pane(tx - 4, 424, 8, 13, inside('tower') && night > 0.3 && k.walking === false);
    box(tx - 8, foot - 31, 16, 31, ink(0.1, 0.5));
    box(tx - 31, head - 5, 62, 6, ink(0.12, 0));
    g.strokeStyle = ink(0.06, 0.5); g.lineWidth = 1.5;
    for (let x = -30; x <= 30; x += 7.5) { g.beginPath(); g.moveTo(tx + x, head - 4); g.lineTo(tx + x, head - 19); g.stroke(); }
    box(tx - 31, head - 20, 62, 2, ink(0.06, 0));
    box(tx - 15, head - 46, 30, 42, lit ? mark(1, line(0), 0.9) : ink(0.75, 0.3));
    [-15, -5.6, 4, 13.4].forEach((x) => box(tx + x, head - 46, 1.8, 42, ink(0.05, 0.5)));
    poly([[tx - 19, head - 45], [tx - 13, head - 57], [tx, head - 65], [tx + 13, head - 57], [tx + 19, head - 45]], ink(0.13, 0.15));
    box(tx - 1, head - 78, 2, 15, ink(0.05, 0.5)); disc(tx, head - 66, 3, ink(0.05, 0));

    // Boat
    const boat = Holm.boat(t);
    if (boat) {
      const y = water + 6 + 2.2 * (0.4 + rough) * Math.sin(clock * 0.9);
      g.save(); g.translate(boat.x, y); g.scale(boat.heading * 1.15, 1.15); g.rotate(0.03 * (0.5 + rough) * Math.sin(clock * 0.7));
      box(-26, -34, 28, 22, ink(0.9, 0.5)); box(-29, -37, 34, 4, ink(0.1, 0)); box(-22, -30, 7, 8, ink(0.12, 0)); box(-11, -30, 7, 8, ink(0.12, 0));
      box(17, -66, 2.5, 56, ink(0.06, 0.5)); g.strokeStyle = ink(0.06, 0.5); g.lineWidth = 1.2; g.beginPath(); g.moveTo(18, -65); g.lineTo(58, -17); g.moveTo(18, -65); g.lineTo(-28, -36); g.stroke();
      poly([[-46, -14], [62, -18], [47, 5], [-40, 5]], ink(0.2, 0.05)); poly([[-46, -14], [62, -18], [60, -14], [-45, -10]], ink(0.92, 0));
      g.restore();
    }

    // Somebody's bottle, shrinking as it goes out, or lying where the tide left it
    const adrift = view.bottle && Holm.bottleAt(t, view.bottle);
    if (adrift) {
      const away = adrift.leaving ?? 0, resting = ridge(1412) + 3;
      const afloat = water + 12 - 60 * away + 2 * (0.5 + rough) * Math.sin(clock * 1.3), aground = adrift.leaving === null && afloat > resting;
      const size = 1.25 - 0.7 * away;
      g.save(); g.translate(adrift.x, aground ? resting : afloat); g.scale(size, size); g.rotate(aground ? -0.15 : -0.45 + 0.16 * Math.sin(clock * 0.9));
      g.beginPath(); g.moveTo(-11, -4.5); g.lineTo(3, -4.5); g.quadraticCurveTo(6, -4, 7, -1.8); g.lineTo(14, -1.8); g.lineTo(14, 1.8); g.lineTo(7, 1.8); g.quadraticCurveTo(6, 4, 3, 4.5); g.lineTo(-11, 4.5); g.closePath();
      g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = mark(clamp(shade(0.95) + 0.12), SKY); g.stroke();
      g.fillStyle = mark(0.02, line(0.5)); g.fill();
      box(-8, -2.2, 10, 4.4, mark(1, line(0))); // the note
      g.restore();
    }

    // Keeper and dog. A pale edge keeps them legible against the rock.
    const edgeLight = mark(clamp(shade(0.95) + 0.12), SKY);
    const figure = (draw) => { g.lineJoin = 'round'; g.strokeStyle = edgeLight; g.lineWidth = 4; draw(true); g.fillStyle = mark(0.02, line(0.5)); draw(false); };
    if (k.outside) {
      const y = footing(k.x) + 2, stride = k.walking ? Math.sin(clock * 5) * 4.5 : 1.5;
      const sitting = k.place === 'bench' && !k.walking && k.doing.includes('coffee');
      figure((halo) => {
        g.save(); g.translate(k.x, y - (sitting ? -3 : 0)); g.scale(k.facing, 1);
        const shapes = [
          () => { g.moveTo(-5, -14); g.lineTo(5, -14); g.lineTo(3 + stride, 0); g.lineTo(-0.5 + stride, 0); g.lineTo(0, -9); g.lineTo(0.5 - stride, 0); g.lineTo(-3 - stride, 0); },
          () => { g.moveTo(-4, -30); g.lineTo(4, -30); g.lineTo(7.5, -11); g.lineTo(-7, -11); },
          () => { g.arc(0.8, -34, 4.4, 0, TAU); },
          () => { g.moveTo(-5, -36); g.lineTo(7.5, -36); g.lineTo(5, -38); g.lineTo(3.5, -41); g.lineTo(-3.5, -41); },
        ];
        for (const s of shapes) { g.beginPath(); s(); g.closePath(); if (halo) g.stroke(); else g.fill(); }
        if (!halo && k.doing.startsWith('fishing') && !k.walking) { g.strokeStyle = ink(0.02, 0.3); g.lineWidth = 1.4; g.beginPath(); g.moveTo(4, -22); g.lineTo(-34, -48); g.lineTo(-36, 34); g.stroke(); }
        g.restore();
      });
      if (night > 0.35) { glow(k.x + 9 * k.facing, y - 13, 74, 0.45 * night, 0.95 * night); disc(k.x + 9 * k.facing, y - 13, 2.8, mark(1, line(0), 0.8)); }
      const dog = Holm.dog(t);
      if (dog) {
        const s = dog.stage === 'puppy' ? 0.7 : 1, trot = Math.sin(clock * 9) * (dog.stage === 'old' ? 0.6 : 2);
        figure((halo) => {
          g.save(); g.translate(dog.x, footing(dog.x) + 2); g.scale(dog.facing * s, s);
          const shapes = [
            () => { g.ellipse(0, -9, 9, 4, 0, 0, TAU); },
            () => { g.ellipse(9.5, -14, 4.2, 3.4, 0.3, 0, TAU); },
            () => { g.moveTo(-8, -10); g.lineTo(-14, -16 + trot); g.lineTo(-7, -7); },
            ...[-6, -3.5, 4, 6.5].map((x, i) => () => { const d = i % 2 ? trot : -trot; g.moveTo(x - 1, -8); g.lineTo(x + 1.4, -8); g.lineTo(x + 1 + d * 0.6, 0); g.lineTo(x - 0.8 + d * 0.6, 0); }),
          ];
          for (const f of shapes) { g.beginPath(); f(); g.closePath(); if (halo) g.stroke(); else g.fill(); }
          g.restore();
        });
      }
    }
    if (k.doing === 'minding the midsummer fire' && !k.walking) {
      const x = PLACES.point + 34, y = ridge(x) + 2;
      glow(x, y - 20, 210, 0.7, 1);
      for (let i = 0; i < 7; i++) { const h = 22 + 22 * Math.abs(Math.sin(clock * (2 + i * 0.37) + i)); poly([[x - 17 + i * 5, y], [x - 9 + i * 5, y], [x - 13 + i * 5 + 4 * Math.sin(clock * 3 + i), y - h]], mark(1, line(0), 1)); }
    }

    // Birds
    if (sun.altitude > -2 && w.wind < 18 && w.fog < 0.5) {
      const terns = Holm.terns(day), n = (terns ? 9 : 4) + Math.floor(4 * chance('gulls', day));
      g.strokeStyle = ink(0.03, 0.5); g.lineWidth = 2; g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const near = boat && i < 4, r = 60 + 170 * chance('gull-r', i), a = clock * (0.1 + 0.12 * chance('gull-v', i)) * (i % 2 ? 1 : -1) + i * 2.1;
        const x = (near ? boat.x : 760 + 480 * chance('gull-x', i)) + r * Math.cos(a), y = (near ? 600 : 300 + 190 * chance('gull-y', i)) + r * 0.28 * Math.sin(a * 1.3);
        const s = terns && i > 3 ? 6 : 9, flap = 3.2 * Math.sin(clock * (terns && i > 3 ? 9 : 4) * (Math.sin(clock * 0.3 + i) > 0 ? 1 : 0.15) + i);
        g.beginPath(); g.moveTo(x - s, y - 2 - flap); g.quadraticCurveTo(x - s * 0.4, y - 3 - flap * 0.4, x, y); g.quadraticCurveTo(x + s * 0.4, y - 3 - flap * 0.4, x + s, y - 2 - flap); g.stroke();
      }
    }

    // Weather in the air
    if (w.fog > 0.02) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const f = g.createLinearGradient(0, 150, 0, H), a = w.fog * (0.06 + 0.5 * daylight);
      f.addColorStop(0, `rgb(${byte(a * 0.4)},0,0)`); f.addColorStop(0.5, `rgb(${byte(a)},0,0)`); f.addColorStop(1, `rgb(${byte(a * 0.5)},0,0)`);
      g.fillStyle = f; g.fillRect(-W, -H, 3 * W, 3 * H); g.restore();
    }

    // The lamp itself
    if (lit) {
      const power = 0.35 + 0.65 * night, thick = 1 + 1.2 * w.fog + (w.rain > 0.2 ? 0.4 : 0);
      if (!view.still) for (const half of [0, Math.PI]) {
        const a = (clock * TAU) / 14 + half, side = Math.sin(a), toward = Math.cos(a), reach = 1500 * side;
        g.save(); g.globalCompositeOperation = 'lighter';
        const f = g.createLinearGradient(LAMP.x, 0, LAMP.x + reach, 0), v = 0.36 * power * thick * (0.55 + 0.45 * toward);
        f.addColorStop(0, `rgb(${byte(v)},0,${byte(v * 2)})`); f.addColorStop(0.35, `rgb(${byte(v * 0.42)},0,${byte(v * 0.9)})`); f.addColorStop(1, 'rgb(0,0,0)');
        const wide = 62 + 60 * toward; g.fillStyle = f; g.beginPath(); g.moveTo(LAMP.x, LAMP.y - 6); g.lineTo(LAMP.x + reach, LAMP.y - wide); g.lineTo(LAMP.x + reach, LAMP.y + wide * 1.3); g.lineTo(LAMP.x, LAMP.y + 6); g.fill();
        g.restore();
        if (toward > 0.93) glow(LAMP.x, LAMP.y, 330 * thick, 0.9 * power * smooth(0.93, 1, toward), 0.9 * power * smooth(0.93, 1, toward));
      }
      glow(LAMP.x, LAMP.y, 120, 0.3 * power, 0.8 * power);
    }

    if (w.rain > 0.05) {
      const slant = (w.from > 180 ? -1 : 1) * w.wind;
      if (w.snowing) {
        for (let i = 0, n = 150 + 380 * Math.min(w.rain, 1.2); i < n; i++) {
          const size = 1.5 + 3 * chance('flake-s', i), fall = 26 + 24 * size;
          const x = (((chance('flake', i) * W * 1.2 + clock * slant * 7 + 14 * Math.sin(clock * 0.8 + i)) % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1;
          disc(x, (chance('flake-y', i) * H + clock * fall) % H, size, mark(1, SKY));
        }
      } else {
        g.save(); g.globalCompositeOperation = daylight > 0.35 ? 'multiply' : 'lighter';
        g.strokeStyle = daylight > 0.35 ? 'rgb(120,255,255)' : 'rgb(46,0,0)'; g.lineWidth = 1.3; g.beginPath();
        for (let i = 0, n = 110 + 420 * Math.min(w.rain, 1.2); i < n; i++) {
          const x = (((chance('drop', i) * W * 1.3 + clock * slant * 40) % (W * 1.3)) + W * 1.3) % (W * 1.3) - W * 0.15, y = (chance('drop-y', i) * H * 1.1 + clock * (760 + 200 * chance('drop-v', i))) % (H * 1.1);
          g.moveTo(x, y); g.lineTo(x - slant * 1.1, y - 27);
        }
        g.stroke(); g.restore();
      }
    }

    return { cloud: w.cloud * (1 - w.fog), wind: w.wind, daylight, dusk, night };
  }

  // ---- Cutting the plate ---------------------------------------------------

  const VERT = `#version 300 es
  in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

  const FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D scene; uniform vec2 size; uniform vec3 view; // scale, offset
  uniform float gauge, clock, drift, cloud, wind, daylight, night;
  uniform vec3 ink, paper, warm;
  out vec4 color;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }

  // Ink where the distance from the middle of a line is less than its half-width.
  float cut(float u, float coverage) {
    float v = abs(fract(u) - .5) * 2., aa = max(fwidth(u) * 2., .02);
    return smoothstep(-aa * .5, aa * .5, coverage - v) * smoothstep(.02, .09, coverage);
  }

  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
    vec3 s = texture(scene, px / size).rgb;
    vec2 at = (px - view.yz) / view.x; // in island units
    float light = s.r, bare = smoothstep(.975, .995, s.r), dark = 0.;
    float burr = (noise(px / gauge * vec2(.16, .5)) - .5) * .1;

    if (s.g < .05) { // sky
      vec2 q = vec2(at.x + drift, at.y * 2.5) / 330.;
      float n = fbm(q), up = fbm(q - vec2(.02, .13));
      float edge = mix(.8, .26, cloud), body = smoothstep(edge, edge + .17, n) * smoothstep(-.1, .25, cloud);
      float relief = clamp((n - up) * 3.2 + .5, 0., 1.);
      float lit = mix(light * .55, min(light * 1.35, .97), relief) - .12 * smoothstep(.75, 1., cloud) * daylight;
      light = mix(light, lit, body * .85);
      bare *= 1. - smoothstep(.1, .7, body);
      dark = cut((at.y + (n - .5) * 95. * body) * view.x / gauge, 1. - light + burr * .45);
    } else if (s.g > .95) { // sea
      float y = max(at.y - 560., 0.), near = y / 340.;
      float swell = (.6 + wind * .15) * (.25 + 2.4 * near), far = mix(.075, .018, sqrt(near));
      float a = sin(at.x * far + clock * .74 + sin(y * .05) * 3.), b = sin(at.x * far * 2.3 - clock * 1.03 + y * .11);
      float c = noise(vec2(at.x * far * 1.6 + clock * .16, y * .09 - clock * .12));
      y += swell * (a * .55 + b * .3 + (c - .5) * 2.2);
      light *= 1. + (.18 + wind * .017) * (a * .4 + b * .3 + (c - .5) * 1.6);
      float crest = smoothstep(.83 - wind * .009, .9, noise(vec2(at.x * far * 3.4 + clock * .3, y * .17)) * .75 + c * .3) * smoothstep(6., 14., wind);
      light = mix(light, min(1., light * 1.2 + .3 * daylight + .1), crest);
      bare = 0.;
      dark = cut(log(1. + max(y, 0.) * .0034) / .0034 / 4.4 * min(1., view.x * 4.4 / gauge), 1. - light + burr);
    } else { // anything solid
      float turn = (s.g - .1) / .8 * 3.14159, more = 1. - light + burr;
      vec2 n = vec2(sin(turn), cos(turn)), m = vec2(sin(turn + 1.1), cos(turn + 1.1));
      dark = cut(dot(px, n) / (gauge * .86), more * mix(1., .86, smoothstep(.5, .9, more)));
      dark = max(dark, cut(dot(px, m) / (gauge * .86), (more - .5) * 1.25));
      dark = max(dark, smoothstep(.93, .97, more));
    }
    dark *= 1. - bare;

    vec3 ground = mix(paper, warm, clamp(s.b, 0., 1.));
    ground *= 1. - .035 * noise(px / gauge * 1.7);
    color = vec4(mix(ground, ink, dark * (.97 - .05 * noise(px * .4))), 1.);
  }`;

  function createPlate(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
    const at = {}, uniform = (name) => (at[name] ??= gl.getUniformLocation(program, name));

    const hidden = document.createElement('canvas'), g = hidden.getContext('2d', { alpha: false });
    const blend = (a, b, x) => a.map((v, i) => mix(v, b[i], x));

    return function draw(view) {
      const wide = canvas.clientWidth, tall = canvas.clientHeight;
      if (!wide || !tall) return;
      let ratio = Math.min(devicePixelRatio || 1, 2);
      ratio *= Math.min(1, Math.sqrt(2.6e6 / (wide * tall * ratio * ratio)));
      const w = Math.round(wide * ratio), h = Math.round(tall * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = hidden.width = w; canvas.height = hidden.height = h; }

      // Fill the frame; on a narrow one, keep the island in it and lose the sea.
      const scale = Math.max(w / W, h / H);
      const x = clamp(w / 2 - 930 * scale, w - W * scale, 0), y = (h - H * scale) * 0.5;
      g.setTransform(scale, 0, 0, scale, x, y);
      const sky = paint(g, view);

      gl.viewport(0, 0, w, h);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, hidden);
      gl.uniform2f(uniform('size'), w, h);
      gl.uniform3f(uniform('view'), scale, x, y);
      gl.uniform1f(uniform('gauge'), Math.max(3.3, 4.7 * Math.min(1, wide / 1100 + 0.25)) * ratio);
      gl.uniform1f(uniform('clock'), view.clock % 5000);
      gl.uniform1f(uniform('drift'), (view.t / 1000) * 0.9 % 60000);
      for (const name of ['cloud', 'wind', 'daylight', 'night']) gl.uniform1f(uniform(name), sky[name]);
      const lightness = clamp(sky.daylight * 1.4);
      gl.uniform3fv(uniform('ink'), blend([0.03, 0.065, 0.105], [0.06, 0.165, 0.21], lightness));
      gl.uniform3fv(uniform('paper'), blend(blend([0.62, 0.74, 0.83], [0.895, 0.925, 0.91], lightness), [0.93, 0.83, 0.77], sky.dusk * 0.55));
      gl.uniform3fv(uniform('warm'), blend([1, 0.79, 0.4], [0.98, 0.66, 0.42], sky.dusk * 0.8));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return sky;
    };
  }

  Object.assign(Holm, { createPlate });
})(globalThis.Holm = globalThis.Holm || {});
