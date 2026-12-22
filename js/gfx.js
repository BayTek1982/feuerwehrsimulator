/* Feuerwehr-Simulator – Grafik-Bausteine: erzeugte Texturen, Materialien, Himmel (auch Nacht) */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U;
  const TX = {};
  const G = (FW.Gfx = { u: { uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 } } });

  // ---------- kachelbares Rauschen ----------
  function tn(x, y, p) {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = U.mod(xi, p), x1 = (x0 + 1) % p, y0 = U.mod(yi, p), y1 = (y0 + 1) % p;
    const a = U.hash2(x0, y0), b = U.hash2(x1, y0), c = U.hash2(x0, y1), d = U.hash2(x1, y1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function tfbm(u, v, p, oct, seed) {
    let s = 0, a = 0.5, n = 0;
    for (let i = 0; i < oct; i++) { s += a * tn(u * p + seed * 31, v * p + seed * 57, p); n += a; a *= 0.5; p *= 2; }
    return s / n;
  }
  const _w = [0, 0];
  function worley(u, v, cells, seed) {
    const x = u * cells, y = v * cells, xi = Math.floor(x), yi = Math.floor(y);
    let best = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = xi + dx, cy = yi + dy, wx = U.mod(cx, cells) + seed * 101, wy = U.mod(cy, cells) + seed * 53;
      const px = cx + 0.15 + 0.7 * U.hash2(wx, wy), py = cy + 0.15 + 0.7 * U.hash2(wy + 19, wx + 7), d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < best) { best = d; id = U.hash2(wx + 3, wy + 11); }
    }
    _w[0] = Math.sqrt(best); _w[1] = id;
    return _w;
  }
  function dataTex(size, fn, srgb) {
    const [c, g] = U.canvas(size, size), im = g.createImageData(size, size), d = im.data, o = [0, 0, 0];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      fn(x / size, y / size, o, x, y);
      const q = (y * size + x) * 4;
      d[q] = U.clamp(o[0], 0, 1) * 255; d[q + 1] = U.clamp(o[1], 0, 1) * 255; d[q + 2] = U.clamp(o[2], 0, 1) * 255; d[q + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return U.tex(c, { repeat: true, linear: !srgb });
  }
  function normalTex(size, hf, str) {
    const H = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = hf(x / size, y / size);
    const at = (x, y) => H[U.mod(y, size) * size + U.mod(x, size)];
    return dataTex(size, (u, v, o, x, y) => {
      const nx = (at(x - 1, y) - at(x + 1, y)) * str, ny = (at(x, y - 1) - at(x, y + 1)) * str, l = 1 / Math.hypot(nx, ny, 1);
      o[0] = nx * l * 0.5 + 0.5; o[1] = ny * l * 0.5 + 0.5; o[2] = l * 0.5 + 0.5;
    });
  }
  const lazy = (k, fn) => () => TX[k] || (TX[k] = fn());
  G.dataTex = dataTex;

  // ---------- Flächen ----------
  const grit = (u, v) => { const w = worley(u, v, 90, 3); return U.smooth(0.6, 0.1, w[0]) * (0.4 + 0.6 * w[1]); };
  const chip = (u, v) => { const w = worley(u, v, 150, 3); return [U.smooth(0.55, 0.12, w[0]), w[1]]; };
  G.tAsphalt = lazy('asph', () => dataTex(1024, (u, v, o) => {
    const c = chip(u, v), f = tfbm(u, v, 5, 5, 4), k = 0.24 + c[0] * (0.02 + 0.13 * c[1]) + (f - 0.5) * 0.09 + (tn(u * 512, v * 512, 512) - 0.5) * 0.09;
    o[0] = k * 1.02; o[1] = k * 1.005; o[2] = k * 1.0;
  }, true));
  G.tAsphaltN = lazy('asphN', () => normalTex(1024, (u, v) => { const c = chip(u, v); return c[0] * (0.3 + 0.7 * c[1]) * 0.35 + tn(u * 512, v * 512, 512) * 0.25; }, 1.1));
  // Gehweg: Betonplatten 40 cm mit Fugen
  G.tPave = lazy('pave', () => dataTex(512, (u, v, o) => {
    const n = 8, cx = u * n, cy = v * n + (Math.floor(cx) % 2) * 0.5, fx = cx - Math.floor(cx), fy = cy - Math.floor(cy), id = U.hash2(Math.floor(cx), Math.floor(cy) % n);
    const joint = Math.min(fx, 1 - fx, fy, 1 - fy) < 0.03 ? 0.6 : 1, f = tfbm(u, v, 8, 4, 9);
    const k = (0.3 + (id - 0.5) * 0.07 + (f - 0.5) * 0.12 + (tn(u * 256, v * 256, 256) - 0.5) * 0.06) * joint;
    o[0] = k * 1.03; o[1] = k; o[2] = k * 0.95;
  }, true));
  G.tConcrete = lazy('conc', () => dataTex(256, (u, v, o) => {
    const f = tfbm(u, v, 5, 5, 13), k = 0.6 + (f - 0.5) * 0.3 + (tn(u * 128, v * 128, 128) - 0.5) * 0.08; o[0] = k * 1.02; o[1] = k; o[2] = k * 0.96;
  }, true));
  G.tPlaster = lazy('plaster', () => dataTex(256, (u, v, o) => { const f = tfbm(u, v, 4, 5, 17), k = 0.86 + (f - 0.5) * 0.16 + (tn(u * 128, v * 128, 128) - 0.5) * 0.05; o[0] = k; o[1] = k * 0.99; o[2] = k * 0.97; }, true));
  G.tGrass = lazy('grass', () => dataTex(512, (u, v, o) => {
    const f = tfbm(u, v, 8, 4, 21), blade = tn(u * 256, v * 90 + f * 6, 256) * 0.55 + tn(u * 120 + 40, v * 256, 256) * 0.45, dry = U.smooth(0.55, 0.8, tfbm(u, v, 5, 3, 23));
    const l = 0.1 + blade * 0.2 + (f - 0.5) * 0.12;
    o[0] = l * (0.6 + dry * 0.5); o[1] = l * (1.0 + dry * 0.1); o[2] = l * (0.25 + dry * 0.12);
  }, true));
  // Abnutzung für Lack und Stahl (Rauheit im Grün-Kanal)
  G.tWear = lazy('wear', () => {
    const [c, g] = U.canvas(512, 512), r = U.rng(77), im = g.createImageData(512, 512), d = im.data;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const u = x / 512, v = y / 512, f = tfbm(u, v, 5, 5, 31), f2 = tfbm(u, v, 24, 3, 37), q = (y * 512 + x) * 4;
      d[q] = 255; d[q + 1] = 255 * U.clamp(0.62 + (f - 0.5) * 0.5 + (f2 - 0.5) * 0.3, 0, 1); d[q + 2] = 255; d[q + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 160; i++) {
      const x = r() * 512, y = r() * 512, a = r() * 6.28, l = 6 + r() * 50;
      g.strokeStyle = 'rgba(255,' + (210 + r() * 45 | 0) + ',255,' + (0.1 + r() * 0.3) + ')'; g.lineWidth = 0.6 + r();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    return U.tex(c, { repeat: true, linear: true });
  });
  // Rauschen für Himmel, Feuer und Rauch (drei unabhängige Kanäle)
  G.tNoise = lazy('noise', () => { const t = dataTex(256, (u, v, o) => { o[0] = tfbm(u, v, 4, 5, 1); o[1] = tfbm(u, v, 4, 5, 2); o[2] = tfbm(u, v, 4, 5, 3); }); t.anisotropy = 1; return t; });

  // ---------- Fassaden: 4 × 4 verschiedene Fenster je Bild, eine Zelle = 3 m breit, ein Stockwerk hoch ----------
  function grain(g, w, h, r, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '0,0,0' : '255,255,255') + ',' + r() * a + ')'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }
  function facade(kind) {
    const S = 1024, C = 256, [c, g] = U.canvas(S, S), [ce, ge] = U.canvas(S, S), [cr, gr] = U.canvas(S, S), r = U.rng(kind * 17 + 5);
    ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S); gr.fillStyle = '#e6e6e6'; gr.fillRect(0, 0, S, S);
    if (kind === 1) {                                              // Klinker
      g.fillStyle = '#b8b2ac'; g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 8) for (let x = -16; x < S; x += 32) { const k = 0.62 + r() * 0.3; g.fillStyle = 'rgb(' + (255 * k | 0) + ',' + (250 * k | 0) + ',' + (246 * k | 0) + ')'; g.fillRect(x + ((y / 8) % 2) * 16 + 1, y + 1, 30, 6); }
    } else if (kind === 2) { g.fillStyle = '#c9ccd0'; g.fillRect(0, 0, S, S); }
    else { g.fillStyle = '#e4e1db'; g.fillRect(0, 0, S, S); }
    grain(g, S, S, r, 9000, 0.05);
    for (let i = 0; i < 40; i++) { const x = r() * S, w = 2 + r() * 8, gr2 = g.createLinearGradient(0, 0, 0, S); gr2.addColorStop(0, 'rgba(60,55,45,' + r() * 0.1 + ')'); gr2.addColorStop(1, 'rgba(60,55,45,0)'); g.fillStyle = gr2; g.fillRect(x, 0, w, S); }
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
      const x0 = cx * C, y0 = cy * C;
      let wx, wy, ww, wh;
      if (kind === 2) { wx = x0 + 6; wy = y0 + 40; ww = C - 12; wh = 150; } else { ww = 104 + (kind === 1 ? 10 : 0); wh = 138; wx = x0 + (C - ww) / 2; wy = y0 + 54; }
      // Laibung und Rahmen
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(wx - 9, wy - 9, ww + 18, wh + 18);
      g.fillStyle = kind === 2 ? '#3c4046' : '#f4f3ef'; g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      // Glas: spiegelt den Himmel, innen dunkel
      const gl = g.createLinearGradient(0, wy, 0, wy + wh), t = r();
      gl.addColorStop(0, 'rgb(' + (58 + t * 30 | 0) + ',' + (78 + t * 30 | 0) + ',' + (98 + t * 30 | 0) + ')'); gl.addColorStop(1, 'rgb(20,26,32)');
      g.fillStyle = gl; g.fillRect(wx, wy, ww, wh);
      gr.fillStyle = '#1c1c1c'; gr.fillRect(wx, wy, ww, wh);
      const lit = r() < 0.42, warm = r();
      if (lit) { const le = ge.createLinearGradient(0, wy, 0, wy + wh); const cA = warm < 0.7 ? '255,196,120' : '190,215,255'; le.addColorStop(0, 'rgba(' + cA + ',1)'); le.addColorStop(1, 'rgba(' + cA + ',.55)'); ge.fillStyle = le; ge.fillRect(wx, wy, ww, wh); }
      // Vorhang, Rollo oder Pflanze
      const v = r();
      if (v < 0.35) { const cw = ww * (0.18 + r() * 0.2); g.fillStyle = 'rgba(232,226,214,.85)'; g.fillRect(wx, wy, cw, wh); g.fillRect(wx + ww - cw, wy, cw, wh); if (lit) { ge.fillStyle = 'rgba(0,0,0,.35)'; ge.fillRect(wx, wy, cw, wh); ge.fillRect(wx + ww - cw, wy, cw, wh); } }
      else if (v < 0.55) { const bh = wh * (0.25 + r() * 0.5); g.fillStyle = 'rgba(214,214,208,.95)'; g.fillRect(wx, wy, ww, bh); for (let y = wy; y < wy + bh; y += 6) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(wx, y, ww, 1); } ge.fillStyle = 'rgba(0,0,0,.8)'; ge.fillRect(wx, wy, ww, bh); gr.fillStyle = '#b0b0b0'; gr.fillRect(wx, wy, ww, bh); }
      else if (v < 0.7) { g.fillStyle = 'rgba(52,84,40,.9)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(wx + ww * (0.2 + r() * 0.6), wy + wh - 6 - r() * 26, 9, 14, r() * 3, 0, 6.3); g.fill(); } }
      // Sprossen
      g.fillStyle = kind === 2 ? '#30343a' : '#f4f3ef';
      if (kind === 2) { for (let i = 1; i < 3; i++) g.fillRect(wx + (ww * i) / 3 - 2, wy, 4, wh); } else { g.fillRect(wx + ww / 2 - 2.5, wy, 5, wh); if (r() < 0.6) g.fillRect(wx, wy + wh * 0.3, ww, 4); }
      ge.fillStyle = '#000'; if (kind === 2) { for (let i = 1; i < 3; i++) ge.fillRect(wx + (ww * i) / 3 - 2, wy, 4, wh); } else ge.fillRect(wx + ww / 2 - 2.5, wy, 5, wh);
      // Fensterbank mit Schatten, Schmutzfahne darunter
      if (kind !== 2) { g.fillStyle = '#d2d0ca'; g.fillRect(wx - 12, wy + wh + 6, ww + 24, 7); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(wx - 12, wy + wh + 13, ww + 24, 5);
        const st = g.createLinearGradient(0, wy + wh + 14, 0, wy + wh + 60); st.addColorStop(0, 'rgba(70,64,52,.2)'); st.addColorStop(1, 'rgba(70,64,52,0)'); g.fillStyle = st; g.fillRect(wx - 8 + r() * 20, wy + wh + 14, 14 + r() * 30, 46); }
      else { g.fillStyle = '#8d9298'; g.fillRect(x0, y0 + 200, C, 5); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x0, y0 + 205, C, 3); }
      const sh = g.createLinearGradient(0, wy, 0, wy + 26); sh.addColorStop(0, 'rgba(0,0,0,.42)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(wx, wy, ww, 26);
    }
    const t = U.tex(c, { repeat: true }), te = U.tex(ce, { repeat: true }), trr = U.tex(cr, { repeat: true, linear: true });
    return { map: t, emissive: te, rough: trr };
  }
  G.tFacade = (k) => TX['fac' + k] || (TX['fac' + k] = facade(k));
  // Erdgeschoss: Läden und Haustüren, 4 Zellen nebeneinander (je 6 m breit, 3,6 m hoch)
  G.tShops = lazy('shops', () => {
    const W = 2048, H = 256, [c, g] = U.canvas(W, H), [ce, ge] = U.canvas(W, H), r = U.rng(41);
    g.fillStyle = '#8f8a84'; g.fillRect(0, 0, W, H); grain(g, W, H, r, 4000, 0.06); ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
    const sign = ['#27455e', '#6b2a22', '#2d5a3a', '#4a4038', '#5b6b3a', '#30323a', '#7a5a22', '#4b2f52'], names = ['BÄCKEREI', 'KIOSK', 'APOTHEKE', 'CAFÉ', 'BLUMEN', 'FRISEUR', 'PIZZERIA', 'BÜCHER'];
    for (let i = 0; i < 8; i++) {
      const x = i * 256;
      g.fillStyle = sign[i]; g.fillRect(x + 8, 22, 240, 40); g.fillStyle = '#f2efe6'; g.font = '700 26px Arial'; g.textAlign = 'center'; g.fillText(names[i], x + 128, 51);
      ge.fillStyle = 'rgba(255,240,210,.12)'; ge.fillRect(x + 8, 22, 240, 40);
      g.fillStyle = '#22262b'; g.fillRect(x + 8, 70, 240, 172);
      const gl = g.createLinearGradient(0, 74, 0, 240); gl.addColorStop(0, '#4d6072'); gl.addColorStop(0.5, '#1d252d'); gl.addColorStop(1, '#2a2520');
      g.fillStyle = gl; g.fillRect(x + 14, 76, 150, 150); g.fillRect(x + 176, 76, 66, 166);
      ge.fillStyle = 'rgba(255,214,150,.5)'; ge.fillRect(x + 14, 76, 150, 150); ge.fillStyle = 'rgba(255,214,150,.35)'; ge.fillRect(x + 176, 76, 66, 166);
      // Auslage: Regalböden mit kleinen Waren, davor eine Spiegelung
      for (const sy of [128, 166, 204]) { g.fillStyle = 'rgba(190,170,140,.55)'; g.fillRect(x + 18, sy, 142, 3); for (let k = 0; k < 11; k++) { const w = 6 + r() * 8, h = 8 + r() * 16; g.fillStyle = 'hsla(' + (20 + r() * 40 | 0) + ',' + (15 + r() * 30 | 0) + '%,' + (28 + r() * 34 | 0) + '%,.85)'; g.fillRect(x + 20 + k * 12.6 + r() * 3, sy - h, w, h); } }
      const rf = g.createLinearGradient(x + 14, 76, x + 120, 226); rf.addColorStop(0, 'rgba(150,175,200,.28)'); rf.addColorStop(0.5, 'rgba(150,175,200,.04)'); rf.addColorStop(1, 'rgba(150,175,200,.16)'); g.fillStyle = rf; g.fillRect(x + 14, 76, 150, 150); g.fillRect(x + 176, 76, 66, 166);
      g.fillStyle = '#c9c9c9'; g.fillRect(x + 236, 150, 3, 26);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 242, 256, 14);
    }
    return { map: U.tex(c, { repeat: true }), emissive: U.tex(ce, { repeat: true }) };
  });
  // Trapezblech (Hallen) und Rolltor
  G.tSheet = lazy('sheet', () => {
    const [c, g] = U.canvas(256, 256), r = U.rng(3);
    for (let x = 0; x < 256; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#9aa0a6'); gr.addColorStop(0.35, '#d4d8dc'); gr.addColorStop(0.6, '#b4b9be'); gr.addColorStop(1, '#8a9096'); g.fillStyle = gr; g.fillRect(x, 0, 16, 256); }
    grain(g, 256, 256, r, 1500, 0.05);
    for (let i = 0; i < 18; i++) { const x = r() * 256, gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(80,60,40,' + r() * 0.25 + ')'); gr.addColorStop(1, 'rgba(80,60,40,0)'); g.fillStyle = gr; g.fillRect(x, r() * 100, 3 + r() * 5, 256); }
    return U.tex(c, { repeat: true });
  });
  G.tShutter = lazy('shut', () => {
    const [c, g] = U.canvas(64, 256);
    for (let y = 0; y < 256; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#e9ebee'); gr.addColorStop(0.7, '#b9bdc2'); gr.addColorStop(0.9, '#6a6e74'); gr.addColorStop(1, '#d0d3d6'); g.fillStyle = gr; g.fillRect(0, y, 64, 16); }
    return U.tex(c, { repeat: true });
  });
  G.tBrick = lazy('brick', () => { const [c, g] = U.canvas(512, 512), r = U.rng(8); g.fillStyle = '#b8b2ac'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 8) for (let x = -16; x < 512; x += 32) { const k = 0.62 + r() * 0.3; g.fillStyle = 'rgb(' + (255 * k | 0) + ',' + (250 * k | 0) + ',' + (246 * k | 0) + ')'; g.fillRect(x + ((y / 8) % 2) * 16 + 1, y + 1, 30, 6); } grain(g, 512, 512, r, 3000, 0.07); return U.tex(c, { repeat: true }); });
  G.tTiles = lazy('tiles', () => { const [c, g] = U.canvas(512, 512), r = U.rng(6); g.fillStyle = '#3a2018'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 32) for (let x = 0; x < 512; x += 26) { const k = 0.6 + r() * 0.4, gr = g.createLinearGradient(x, 0, x + 26, 0); gr.addColorStop(0, 'rgb(' + (120 * k | 0) + ',' + (112 * k | 0) + ',' + (108 * k | 0) + ')'); gr.addColorStop(0.4, 'rgb(' + (235 * k | 0) + ',' + (222 * k | 0) + ',' + (214 * k | 0) + ')'); gr.addColorStop(1, 'rgb(' + (105 * k | 0) + ',' + (98 * k | 0) + ',' + (94 * k | 0) + ')'); g.fillStyle = gr; g.fillRect(x, y, 25, 30); } return U.tex(c, { repeat: true }); });
  G.tRoof = lazy('roof', () => dataTex(256, (u, v, o) => { const w = worley(u, v, 40, 2), k = 0.16 + U.smooth(0.6, 0.2, w[0]) * 0.1 * w[1] + (tfbm(u, v, 4, 4, 8) - 0.5) * 0.1; o[0] = k * 1.05; o[1] = k; o[2] = k * 0.96; }, true));

  // ---------- Bilder mit durchsichtigen Stellen ----------
  function cut(c) {
    const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4);
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < w * h; i++) if (src[i * 4 + 3] > 180) { r += src[i * 4]; g += src[i * 4 + 1]; b += src[i * 4 + 2]; n++; }
    n = n || 1; r /= n; g /= n; b /= n;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = ((h - 1 - y) * w + x) * 4, q = (y * w + x) * 4, a = src[s + 3], k = a / 255;
      d[q] = a > 8 ? src[s] * k + r * (1 - k) : r; d[q + 1] = a > 8 ? src[s + 1] * k + g * (1 - k) : g; d[q + 2] = a > 8 ? src[s + 2] * k + b * (1 - k) : b; d[q + 3] = a;
    }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    t.encoding = THREE.sRGBEncoding; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = U.maxAniso || 4; t.needsUpdate = true;
    return t;
  }
  function leafBlobs(g, r, lobes, n, hue, sat, lo, hi, sz, cy) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const L = lobes[(r() * lobes.length) | 0], a = r() * 6.283, rad = Math.sqrt(r()) * L[2], x = L[0] + Math.cos(a) * rad, y = L[1] + Math.sin(a) * rad * 0.9;
      list.push([U.clamp(0.5 - (y - cy) / 190 - (x - 128) / 420 + (r() - 0.5) * 0.5, 0, 1), x, y]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [lit, x, y] of list) {
      g.fillStyle = 'hsl(' + (hue + r() * 26 - lit * 14) + ',' + (sat + r() * 14) + '%,' + (lo + lit * (hi - lo)) + '%)';
      g.beginPath(); g.ellipse(x, y, sz * (0.7 + r()), sz * (0.4 + r() * 0.5), r() * 3.14, 0, 6.283); g.fill();
    }
  }
  G.tTree = lazy('tree', () => {
    const [c, g] = U.canvas(512, 512), r = U.rng(31);
    g.scale(2, 2); g.lineCap = 'round'; g.strokeStyle = '#2a2018';
    g.lineWidth = 10; g.beginPath(); g.moveTo(128, 256); g.lineTo(127, 150); g.stroke();
    for (const [x, y, w] of [[78, 96, 6], [176, 104, 6], [128, 70, 7], [100, 130, 4], [160, 134, 4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(128, 168); g.quadraticCurveTo(128, 130, x, y); g.stroke(); }
    leafBlobs(g, r, [[128, 88, 60], [80, 114, 44], [178, 116, 44], [110, 56, 38], [154, 60, 38], [128, 134, 50], [60, 140, 26], [196, 142, 26]], 9000, 84, 30, 5, 27, 2.3, 100);
    return cut(c);
  });
  G.tLeaf = lazy('leaf', () => {
    const [c, g] = U.canvas(256, 256), r = U.rng(53); g.lineCap = 'round';
    g.strokeStyle = '#3a3020'; for (let i = 0; i < 9; i++) { const a = r() * 6.28, l = 60 + r() * 50; g.lineWidth = 2.2; g.beginPath(); g.moveTo(128, 128); g.quadraticCurveTo(128 + Math.cos(a + 0.4) * l * 0.5, 128 + Math.sin(a + 0.4) * l * 0.5, 128 + Math.cos(a) * l, 128 + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 230; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, t = r() * 6.28, w = 5 + r() * 4, l = 9 + r() * 7, L = 20 + r() * 20;
      g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = 'hsl(' + (76 + r() * 24 | 0) + ',' + (30 + r() * 16 | 0) + '%,' + (L | 0) + '%)';
      g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w, l, 0); g.quadraticCurveTo(0, w, -l, 0); g.fill(); g.strokeStyle = 'rgba(210,225,150,.25)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
    }
    return cut(c);
  });
  G.label = function (w, h, draw, alpha) {
    const [c, g] = U.canvas(w, h);
    if (!alpha) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
    draw(g, w, h);
    return alpha ? cut(c) : U.tex(c);
  };
  G.decal = function (tex, w, h, o) {
    o = o || {};
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: !!o.alpha, alphaTest: o.alpha ? 0.02 : 0, roughness: o.rough == null ? 0.5 : o.rough, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
    if (o.glow) { m.material.emissiveMap = tex; m.material.emissive = new THREE.Color(1, 1, 1); m.material.emissiveIntensity = o.glow; }
    m.receiveShadow = true;
    return m;
  };

  // ---------- Materialien ----------
  const M = (G.mat = {});
  // Nässe: glattere, dunklere Fläche (Straße bei Nacht und nach dem Löschen)
  function wet(mat, amount) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWet = G.u.uWet; sh.uniforms.tWN = { value: G.tNoise() };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uWet; uniform sampler2D tWN;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n  vec3 wn = texture2D(tWN, vWP.xz * 0.013).rgb; float big = texture2D(tWN, vWP.xz * 0.0031 + 0.37).g; diffuseColor.rgb *= 0.78 + 0.5 * big;\n  float wetK = clamp(uWet * ' + amount.toFixed(2) + ' * smoothstep(0.32, 0.6, wn.r + (big - 0.5) * 0.5 + uWet * 0.25), 0.0, 1.0); diffuseColor.rgb *= 1.0 - 0.45 * wetK;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.2, wetK);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(mix(normal, normalize(vNormal), wetK * 0.8));')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  { vec3 ds = reflectedLight.directSpecular; float m = max(ds.r, max(ds.g, ds.b)); reflectedLight.directSpecular = ds / (1.0 + m * 1.6); }');
    };
    return mat;
  }
  G.initMaterials = function () {
    const wear = G.tWear();
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o));
    M.paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, roughnessMap: wear, clearcoat: 0.8, clearcoatRoughness: 0.16, envMapIntensity: 1 });
    M.carPaint = new THREE.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.14 });
    M.matte = std({ roughness: 0.88, metalness: 0, roughnessMap: wear });
    M.steel = std({ roughness: 0.5, metalness: 0.8, roughnessMap: wear });
    M.alu = new THREE.MeshStandardMaterial({ map: G.tShutter(), roughness: 0.38, metalness: 0.75 });
    M.chrome = std({ roughness: 0.12, metalness: 1, vertexColors: false, color: 0xe8ecf0, envMapIntensity: 1.3 });
    M.glass = new THREE.MeshPhysicalMaterial({ color: U.col(0x18222a), roughness: 0.06, metalness: 0, reflectivity: 0.4, transparent: true, opacity: 0.55, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
    M.carGlass = new THREE.MeshStandardMaterial({ color: U.col(0x10161c), roughness: 0.08, metalness: 0.2, envMapIntensity: 1.5 });
    M.concrete = std({ map: G.tConcrete(), roughness: 0.94, metalness: 0 });
    M.plain = std({ map: G.tPlaster(), roughness: 0.93, metalness: 0 });
    M.brick = std({ map: G.tBrick(), roughness: 0.92, metalness: 0 });
    M.tiles = std({ map: G.tTiles(), roughness: 0.85, metalness: 0 });
    M.rubber = new THREE.MeshStandardMaterial({ color: U.col(0x17181a), roughness: 0.9 });
    for (const k of ['paint', 'matte']) M[k].onBeforeCompile = (sh) => {
      sh.uniforms.tDN = { value: G.tNoise() };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDW = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW; uniform sampler2D tDN;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  { float dn = texture2D(tDN, vec2(vDW.x + vDW.z, vDW.y) * 0.45).r + texture2D(tDN, vec2(vDW.x - vDW.z, vDW.y * 1.4) * 1.9).g * 0.6; float du = clamp(smoothstep(1.7, 0.25, vDW.y) * (dn * 1.25 - 0.38), 0.0, 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.15, 0.125), du); roughnessFactor = mix(roughnessFactor, 0.95, du); }');
    };
    const rp = [1, 1];
    M.road = wet(new THREE.MeshStandardMaterial({ map: G.tAsphalt(), normalMap: G.tAsphaltN(), normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.94, metalness: 0 }), 1); void rp;
    M.pave = wet(new THREE.MeshStandardMaterial({ map: G.tPave(), roughness: 0.9, metalness: 0, vertexColors: true }), 0.75);
    M.grass = new THREE.MeshStandardMaterial({ map: G.tGrass(), roughness: 1, metalness: 0 });
    M.roof = new THREE.MeshStandardMaterial({ map: G.tRoof(), roughness: 0.95, vertexColors: true });
    M.sheet = new THREE.MeshStandardMaterial({ map: G.tSheet(), roughness: 0.5, metalness: 0.55, vertexColors: true });
    M.mark = new THREE.MeshStandardMaterial({ color: U.col(0xd9d9d2), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    M.fac = [0, 1, 2].map((k) => { const f = G.tFacade(k); return new THREE.MeshStandardMaterial({ map: f.map, roughnessMap: f.rough, emissiveMap: f.emissive, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, roughness: 1, metalness: 0, vertexColors: true, envMapIntensity: 1.2 }); });
    const sp = G.tShops(); M.shops = new THREE.MeshStandardMaterial({ map: sp.map, emissiveMap: sp.emissive, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, roughness: 0.55, metalness: 0 });
    return M;
  };

  // ---------- Himmel ----------
  const SKY_VS = 'varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }';
  const SKY_FS = [
    'uniform vec3 uSun, uSunCol, uZen, uHor, uGnd, uCloudLit, uCloudDark; uniform float uCover, uTime, uEnv, uStars, uDisc; uniform sampler2D tN; varying vec3 vDir;',
    'float fbm(vec2 p){ return texture2D(tN, p).r * 0.55 + texture2D(tN, p * 3.07 + 0.31).g * 0.3 + texture2D(tN, p * 9.1 + 0.57).b * 0.15; }',
    'void main(){',
    '  vec3 d = normalize(vDir); float mu = dot(d, uSun), h = d.y, t = pow(clamp(h, 0.0, 1.0), 0.45);',
    '  vec3 col = mix(uHor, uZen, t);',
    '  col += uSunCol * (0.05 * pow(max(mu, 0.0), 5.0) + 0.3 * pow(max(mu, 0.0), 80.0)) * (1.0 - 0.6 * t);',
    '  float dn = 0.0;',
    '  if (h > 0.002) {',
    '    vec2 p = d.xz / (h + 0.12); float fade = smoothstep(0.0, 0.2, h);',
    '    vec2 q = p * 0.032 + vec2(uTime * 0.0011, uTime * 0.0004);',
    '    float n = fbm(q); dn = smoothstep(1.0 - uCover, 1.0 - uCover + 0.22, n);',
    '    float n2 = fbm(q + uSun.xz * 0.012), lit = clamp(0.55 + (n2 - n) * 9.0, 0.0, 1.0);',
    '    vec3 cc = mix(uCloudDark, uCloudLit, lit * (1.0 - dn * 0.5)) + uSunCol * pow(max(mu, 0.0), 14.0) * 0.22 * (1.0 - dn);',
    '    if (uStars > 0.0) { vec3 sd = d * 190.0; vec3 c = floor(sd); float hs = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);',
    '      col += uStars * step(0.994, hs) * smoothstep(0.45, 0.05, length(fract(sd) - 0.5)) * (0.4 + fract(hs * 91.7) * 1.6) * fade * (1.0 - uEnv); }',
    '    col = mix(col, cc, dn * fade); dn *= fade;',
    '  }',
    '  col += uSunCol * smoothstep(uDisc, uDisc + 0.00004, mu) * 40.0 * (1.0 - uEnv) * (1.0 - dn);',
    '  col = mix(col, uGnd, smoothstep(0.0, -0.05, h));',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '}'].join('\n');
  const v3 = (a, s) => new THREE.Vector3(a[0], a[1], a[2]).multiplyScalar(s == null ? 1 : s);
  G.SKIES = {
    tag: { name: 'Tag', el: 48, az: 38, sunI: 3.4, sunC: [1, 0.955, 0.88], zen: [0.08, 0.22, 0.62], hor: [0.4, 0.58, 0.84], lit: [1.7, 1.68, 1.64], dark: [0.42, 0.48, 0.6], cover: 0.48, fog: 0.0011, exp: 0.47, hemi: 1.25, night: 0, wet: 0 },
    abend: { name: 'Abend', el: 9, az: 292, sunI: 2.6, sunC: [1, 0.58, 0.28], zen: [0.1, 0.18, 0.42], hor: [0.9, 0.56, 0.33], lit: [1.8, 1.05, 0.56], dark: [0.28, 0.26, 0.36], cover: 0.5, fog: 0.0016, exp: 0.62, hemi: 0.85, night: 0.45, wet: 0 },
    wolkig: { name: 'Regenwetter', el: 50, az: 30, sunI: 0.5, sunC: [1, 0.98, 0.95], zen: [0.5, 0.56, 0.64], hor: [0.68, 0.72, 0.77], lit: [1.05, 1.06, 1.08], dark: [0.5, 0.53, 0.58], cover: 0.97, fog: 0.0028, exp: 0.66, hemi: 0.75, night: 0, wet: 0.8 },
    nacht: { name: 'Nacht', el: 34, az: 330, sunI: 0.16, sunC: [0.62, 0.74, 1], zen: [0.004, 0.007, 0.018], hor: [0.035, 0.03, 0.034], lit: [0.07, 0.075, 0.1], dark: [0.012, 0.014, 0.022], cover: 0.42, fog: 0.0022, exp: 1.05, hemi: 0.3, night: 1, wet: 0.7, stars: 1.4, disc: 0.99982 },
  };
  G.createSky = function () {
    const un = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Vector3() }, uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uGnd: { value: new THREE.Vector3() },
      uCloudLit: { value: new THREE.Vector3() }, uCloudDark: { value: new THREE.Vector3() }, uCover: { value: 0.4 }, uTime: G.u.uTime, tN: { value: G.tNoise() }, uStars: { value: 0 }, uDisc: { value: 0.99994 } };
    const geo = new THREE.SphereGeometry(1, 48, 24);
    const mk = (env) => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: Object.assign({ uEnv: { value: env } }, un), vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
      m.frustumCulled = false; m.renderOrder = -10; m.scale.setScalar(1800); return m;
    };
    const S = { mesh: mk(0), envMesh: mk(1), sun: un.uSun.value, preset: null };
    S.set = function (key) {
      const p = (S.preset = G.SKIES[key] || G.SKIES.tag), el = U.rad(p.el), az = U.rad(p.az);
      S.sun.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
      un.uSunCol.value.copy(v3(p.sunC, p.sunI)); un.uZen.value.copy(v3(p.zen)); un.uHor.value.copy(v3(p.hor));
      un.uCloudLit.value.copy(v3(p.lit)); un.uCloudDark.value.copy(v3(p.dark)); un.uCover.value = p.cover; un.uStars.value = p.stars || 0; un.uDisc.value = p.disc || 0.99994;
      S.fogColor = new THREE.Color(p.hor[0] * 0.93, p.hor[1] * 0.93, p.hor[2] * 0.93);
      un.uGnd.value.set(S.fogColor.r, S.fogColor.g, S.fogColor.b);
      return p;
    };
    S.env = function (renderer) {
      const pm = new THREE.PMREMGenerator(renderer), sc = new THREE.Scene(), p = S.preset, k = (p.sunI * Math.sin(U.rad(p.el)) + 0.5) * 0.11 + p.night * 0.004;
      sc.add(S.envMesh);
      const gnd = new THREE.Mesh(new THREE.CircleGeometry(1700, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(k * p.sunC[0], k * 0.97 * p.sunC[1], k * 0.92 * p.sunC[2]) }));
      gnd.position.y = -3; sc.add(gnd);
      const rt = pm.fromScene(sc, 0.03, 1, 4000); pm.dispose(); gnd.geometry.dispose();
      return rt.texture;
    };
    return S;
  };
})();
