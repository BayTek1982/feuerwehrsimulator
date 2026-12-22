/* Feuerwehr-Simulator – Stadtplan von Auenbrück: Straßennetz, Häuserblöcke, Ampeln, Hydranten, Einsatzorte */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U;
  const XS = [-320, -210, -110, 0, 100, 210, 320], ZS = [-255, -155, -55, 55, 155, 255];
  const HW = 4, SW = 3, IN = HW + SW, KERB = 0.12, CYC = 34;
  const NX = ['Lindenallee', 'Wachstraße', 'Bahnhofstraße', 'Marktstraße', 'Schillerstraße', 'Hafenstraße', 'Industriestraße'];
  const NZ = ['Nordring', 'Parkstraße', 'Florianstraße', 'Brunnenstraße', 'Südtor', 'Werkstraße'];
  // R Wohnhäuser, O Büros, P Park, S Feuerwache, Z Marktplatz, I Gewerbe, W Lagerhalle
  const TYPES = ['RROPRI', 'RSROPI', 'PRZRRW', 'RRRORI', 'RRPRII'];
  const TINTS = [[0.93, 0.88, 0.78], [0.86, 0.8, 0.7], [0.92, 0.92, 0.9], [0.8, 0.72, 0.6], [0.9, 0.82, 0.74], [0.78, 0.82, 0.84], [0.95, 0.9, 0.7], [0.84, 0.74, 0.68]];
  const BRICK = [[0.62, 0.3, 0.2], [0.55, 0.27, 0.2], [0.7, 0.42, 0.26], [0.5, 0.36, 0.3]];

  function build() {
    const C = { XS, ZS, HW, SW, IN, KERB, blocks: [], boxes: [], trees: [], hyd: [], lamps: [], sites: {}, min: [XS[0] - 30, ZS[0] - 30], max: [XS[6] + 30, ZS[5] + 30] };
    const r = U.rng(2024);
    const site = {};
    // feste Häuser für die Einsätze: Block (Spalte, Zeile), Seite, von–bis entlang der Seite
    const FIX = { '4,3': [{ side: 'N', a0: 140, a1: 158, floors: 5, style: 0, shop: false, tint: [0.9, 0.84, 0.72], id: 'wohnung' }], '2,3': [{ side: 'W', a0: 90, a1: 108, floors: 4, style: 0, shop: true, tint: [0.84, 0.8, 0.74], id: 'nacht' }] };
    function bld(x0, z0, x1, z1, o) {
      const b = Object.assign({ x0, z0, x1, z1, floors: 4, style: 0, shop: false, tint: TINTS[0], su: (r() * 4) | 0, sv: (r() * 4) | 0, kind: 'house' }, o);
      b.y0 = b.kind === 'house' ? (b.shop ? 3.6 : 0.6) : 0;
      b.h = b.kind === 'house' ? b.y0 + b.floors * 3 + 0.5 : b.h;
      return b;
    }
    function row(list, side, a0, a1, c0, D, fix, opt) {
      const segs = [];
      const fx = (fix || []).filter((f) => f.side === side).sort((p, q) => p.a0 - q.a0);
      let a = a0;
      const fill = (to) => {
        while (to - a >= 12) {
          let w = 6 * (2 + ((r() * 3) | 0)); if (to - a - w < 12) w = Math.floor((to - a) / 6) * 6;
          if (r() < 0.12 && to - a - w > 15) { a += 3; continue; }
          segs.push([a, a + w, null]); a += w;
        }
      };
      for (const f of fx) { fill(f.a0); a = f.a0; segs.push([f.a0, f.a1, f]); a = f.a1; }
      fill(a1);
      for (const [s0, s1, f] of segs) {
        const st = opt.style != null ? opt.style : r() < 0.3 ? 1 : 0;
        const o = f ? { floors: f.floors, style: f.style, shop: f.shop, tint: f.tint, id: f.id, su: 0, sv: 0 } : { floors: opt.fl0 + ((r() * opt.fl1) | 0), style: st, shop: opt.shop && r() < 0.55, tint: st === 1 ? BRICK[(r() * 4) | 0] : st === 2 ? [0.8, 0.84, 0.88] : TINTS[(r() * 8) | 0] };
        o.side = side;
        const b = side === 'N' ? bld(s0, c0, s1, c0 + D, o) : side === 'S' ? bld(s0, c0 - D, s1, c0, o) : side === 'W' ? bld(c0, s0, c0 + D, s1, o) : bld(c0 - D, s0, c0, s1, o);
        list.push(b); if (f) site[f.id] = b;
      }
    }
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) {
      const t = TYPES[j][i], x0 = XS[i] + IN, x1 = XS[i + 1] - IN, z0 = ZS[j] + IN, z1 = ZS[j + 1] - IN;
      const B = { i, j, type: t, x0, z0, x1, z1, bld: [], grass: [], conc: [] }, fix = FIX[i + ',' + j];
      const e = 0.6;
      if (t === 'R') {
        const o = { fl0: 3, fl1: 3, shop: true };
        row(B.bld, 'N', x0 + e, x1 - e, z0 + e, 11, fix, o); row(B.bld, 'S', x0 + e, x1 - e, z1 - e, 11, fix, o);
        row(B.bld, 'W', z0 + 14, z1 - 14, x0 + e, 11, fix, o); row(B.bld, 'E', z0 + 14, z1 - 14, x1 - e, 11, fix, o);
        B.grass.push([x0 + 14, z0 + 14, x1 - 14, z1 - 14]);
        for (let k = 0; k < 7; k++) C.trees.push([U.lerp(x0 + 18, x1 - 18, r()), U.lerp(z0 + 18, z1 - 18, r()), 7 + r() * 5]);
      } else if (t === 'O') {
        const o = { fl0: 7, fl1: 6, shop: false, style: 2 };
        row(B.bld, 'N', x0 + 4, x1 - 4, z0 + 4, 20, null, o); row(B.bld, 'S', x0 + 4, x1 - 4, z1 - 4, 20, null, o);
        B.conc.push([x0, z0, x1, z1]);
        for (let k = 0; k < 4; k++) C.trees.push([U.lerp(x0 + 8, x1 - 8, (k + 0.5) / 4), (z0 + z1) / 2, 8 + r() * 3]);
      } else if (t === 'P' || t === 'Z') {
        if (t === 'P') { B.grass.push([x0 + 1.5, z0 + 1.5, x1 - 1.5, z1 - 1.5]); B.park = true; }
        const n = t === 'P' ? 34 : 8;
        for (let k = 0; k < n; k++) { const tx = U.lerp(x0 + 5, x1 - 5, r()), tz = U.lerp(z0 + 5, z1 - 5, r()); if (t === 'P' && Math.abs(tz - (z0 + z1) / 2) < 3) continue; C.trees.push([tx, tz, 8 + r() * 7]); }
      } else if (t === 'I') {
        B.conc.push([x0, z0, x1, z1]);
        const hw = (x1 - x0) / 2 - 8;
        for (const [hx, hz] of [[x0 + 5, z0 + 5], [x0 + 11 + hw, z0 + 5], [x0 + 5, (z0 + z1) / 2 + 6]]) if (r() < 0.85) B.bld.push(bld(hx, hz, hx + hw, hz + 30, { kind: 'hall', h: 7 + r() * 4, tint: [[0.75, 0.78, 0.8], [0.6, 0.68, 0.76], [0.8, 0.76, 0.66]][(r() * 3) | 0] }));
      } else if (t === 'W') {
        B.conc.push([x0, z0, x1, z1]);
        const b = bld(244, -30, 300, 30, { kind: 'hall', h: 10, tint: [0.7, 0.75, 0.8], id: 'halle', gates: true }); B.bld.push(b); site.halle = b;
        B.bld.push(bld(226, 36, 250, 46, { kind: 'hall', h: 5, tint: [0.8, 0.76, 0.66] }));
      } else if (t === 'S') {
        B.conc.push([x0, z0, x1, z1]); B.station = true;
        B.bld.push(bld(-199, -104, -175, -90, { floors: 2, style: 1, tint: BRICK[0], su: 1, sv: 2 }));
      }
      C.blocks.push(B);
      for (const b of B.bld) C.boxes.push(b);
    }
    // Feuerwache: Fahrzeughalle mit drei Toren nach Süden, Schlauchturm, Übungshof
    const ST = (C.station = { x0: -199, x1: -175, z0: -90, z1: -74, h: 6.4, bays: [-194.5, -187, -179.5], doorW: 5, doorH: 4.6, spawn: [-187, -82, 0], spawn2: [-194.5, -82, 0], yard: [-168, -144, -121, -66], home: [-187, -68], fire: [-146, -112], hydYard: [-166, -72] });
    for (const w of [[ST.x0, ST.z0, ST.x0 + 0.4, ST.z1], [ST.x1 - 0.4, ST.z0, ST.x1, ST.z1], [ST.x0, ST.z0, ST.x1, ST.z0 + 0.4], [-191.9, ST.z1 - 0.5, -189.6, ST.z1], [-184.4, ST.z1 - 0.5, -182.1, ST.z1], [ST.x0, ST.z1 - 0.5, -197.1, ST.z1], [-176.9, ST.z1 - 0.5, ST.x1, ST.z1]]) C.boxes.push({ x0: w[0], z0: w[1], x1: w[2], z1: w[3], h: ST.h, kind: 'wall' });
    C.boxes.push({ x0: -175, z0: -90, x1: -171, z1: -86, h: 16, kind: 'tower' });
    // Hydranten an jeder Kreuzung (zwei Ecken) und an den Einsatzorten
    for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) { C.hyd.push([XS[i] + 5.6, ZS[j] - 5.6]); C.hyd.push([XS[i] - 5.6, ZS[j] + 5.6]); }
    C.hyd.push(ST.hydYard, [219, 40], [219, -40]);
    // Straßenlaternen und Straßenbäume
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) for (let k = 1; k <= 3; k++) { const x = U.lerp(XS[i], XS[i + 1], k / 4 + 0.0); C.lamps.push([x, ZS[j] + (k % 2 ? 5 : -5), k % 2 ? Math.PI : 0]); }
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) for (let k = 1; k <= 3; k++) { const z = U.lerp(ZS[j], ZS[j + 1], k / 4); C.lamps.push([XS[i] + (k % 2 ? 5 : -5), z, k % 2 ? -Math.PI / 2 : Math.PI / 2]); }
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { if (j === 2 && i === 1) continue; for (let k = 0; k < 4; k++) { const x = U.lerp(XS[i] + 16, XS[i + 1] - 16, (k + 0.5) / 4) + (r() - 0.5) * 4; if (r() < 0.7) C.trees.push([x, ZS[j] + (r() < 0.5 ? 5.6 : -5.6), 6.5 + r() * 3, 1]); } }

    // ---------- Einsatzorte ----------
    const wB = site.wohnung, nB = site.nacht;
    C.sites = {
      hof: { name: 'Übungshof der Feuerwache', pos: ST.fire, park: [ST.fire[0], ST.fire[1] + 16] },
      auto: { name: NZ[3] + ', Höhe Hausnummer 14', pos: [48, 55 + 2.7], yaw: Math.PI / 2, park: [30, 55] },
      wohnung: { name: NZ[3] + ' 27', b: wB, pos: [(wB.x0 + wB.x1) / 2, wB.z0], n: [0, -1], park: [(wB.x0 + wB.x1) / 2, 55] },
      halle: { name: NX[5] + ' 5, Lagerhalle Nordkai', b: site.halle, pos: [244, 0], n: [-1, 0], park: [226, 0] },
      nacht: { name: NX[2] + ' 31', b: nB, pos: [nB.x0, (nB.z0 + nB.z1) / 2], n: [-1, 0], park: [-110, (nB.z0 + nB.z1) / 2] },
    };

    // Markt mit Ständen und Brunnen, geparkte Autos am Straßenrand (halb auf dem Gehweg)
    C.stalls = []; C.benches = []; C.fountain = [-55, 0]; C.parked = []; const r2 = U.rng(99), box = (x, z, a, b, h, kind) => C.boxes.push({ x0: x - a, x1: x + a, z0: z - b, z1: z + b, h, kind });
    C.trees = C.trees.filter((t) => !(t[0] > -103 && t[0] < -7 && t[1] > -48 && t[1] < 48 && Math.hypot(t[0] + 55, t[1]) < 30));
    for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283 + 0.3, x = -55 + Math.cos(a) * 20, z = Math.sin(a) * 20; C.stalls.push([x, z, k]); box(x, z, 1.4, 1.4, 2.4, 'stall'); }
    box(-55, 0, 3.4, 3.4, 0.7, 'stall');
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283, x = -55 + Math.cos(a) * 8, z = Math.sin(a) * 8; C.benches.push([x, z, Math.atan2(-Math.cos(a), -Math.sin(a))]); }
    for (const B of C.blocks) if (B.park) for (let k = 0; k < 6; k++) C.benches.push([U.lerp(B.x0 + 8, B.x1 - 8, (k + 0.5) / 6), (B.z0 + B.z1) / 2 + (k % 2 ? 2.2 : -2.2), k % 2 ? Math.PI : 0]);
    const free = (x, z) => { for (const l of C.lamps) if (Math.abs(l[0] - x) < 3.2 && Math.abs(l[1] - z) < 3.2) return false; for (const t of C.trees) if (Math.abs(t[0] - x) < 3.1 && Math.abs(t[1] - z) < 3.1) return false; for (const h of C.hyd) if (Math.hypot(h[0] - x, h[1] - z) < 5) return false; for (const k in C.sites) { const q = C.sites[k]; if (Math.hypot(q.park[0] - x, q.park[1] - z) < 42) return false; } return !(x > -210 && x < -115 && Math.abs(z + 55) < 9); };
    const park = (x, z, yaw, ax) => { if (C.parked.length > 95 || !free(x, z)) return; const st = r2() < 0.5 ? 0 : r2() < 0.75 ? 1 : 2; C.parked.push({ x, z, yaw, style: st, color: (r2() * 12) | 0 }); box(x, z, ax ? 2.3 : 0.92, ax ? 0.92 : 2.3, 1.5, 'car'); };
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) for (let x = XS[i] + 23; x < XS[i + 1] - 22; x += 6.1) if (r2() < 0.32) park(x, ZS[j] + s * 5.0, s > 0 ? Math.PI / 2 : -Math.PI / 2, true);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) for (const s of [-1, 1]) for (let z = ZS[j] + 23; z < ZS[j + 1] - 22; z += 6.1) if (r2() < 0.32) park(XS[i] + s * 5.0, z, s > 0 ? Math.PI : 0, false);
    for (let k = 0; k < 6; k++) { C.parked.push({ x: -124.5, z: -138 + k * 2.9, yaw: -Math.PI / 2, style: k % 3 === 2 ? 1 : k % 2, color: k * 5 + 1 }); box(-124.5, -138 + k * 2.9, 2.3, 0.92, 1.5, 'car'); }
    box(-164, -138, 3.1, 1.3, 5.2, 'wall');

    // ---------- Abfragen ----------
    const CELL = 40, grid = new Map(), key = (a, b) => a * 1000 + b;
    for (const b of C.boxes) for (let a = Math.floor(b.x0 / CELL); a <= Math.floor(b.x1 / CELL); a++) for (let c = Math.floor(b.z0 / CELL); c <= Math.floor(b.z1 / CELL); c++) { const k = key(a, c); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(b); }
    const out = [];
    C.near = function (x, z, rad) {
      out.length = 0;
      for (let a = Math.floor((x - rad) / CELL); a <= Math.floor((x + rad) / CELL); a++) for (let c = Math.floor((z - rad) / CELL); c <= Math.floor((z + rad) / CELL); c++) { const l = grid.get(key(a, c)); if (l) for (const b of l) if (out.indexOf(b) < 0) out.push(b); }
      return out;
    };
    // Abstand zur nächsten Straßenachse; liefert auch, ob der Punkt auf der Fahrbahn liegt
    const nearest = (arr, v) => { let b = 0, d = 1e9; for (let i = 0; i < arr.length; i++) { const q = Math.abs(arr[i] - v); if (q < d) { d = q; b = i; } } return b; };
    C.nearest = nearest;
    C.onRoad = function (x, z) { const i = nearest(XS, x), j = nearest(ZS, z); return Math.abs(x - XS[i]) < HW || Math.abs(z - ZS[j]) < HW; };
    C.h = function (x, z) {
      const dx = Math.abs(x - XS[nearest(XS, x)]), dz = Math.abs(z - ZS[nearest(ZS, z)]), d = Math.min(dx, dz);
      if (x < XS[0] - HW || x > XS[6] + HW || z < ZS[0] - HW || z > ZS[5] + HW) return KERB * U.smooth(0, 0.5, Math.max(XS[0] - HW - x, x - XS[6] - HW, ZS[0] - HW - z, z - ZS[5] - HW));
      return KERB * U.smooth(HW - 0.25, HW + 0.25, d);
    };
    C.street = function (x, z) { const i = nearest(XS, x), j = nearest(ZS, z); return Math.abs(x - XS[i]) < Math.abs(z - ZS[j]) ? NX[i] : NZ[j]; };
    // Ampel: axis 0 = Fahrt in Nord-Süd-Richtung, 1 = Ost-West. Ergebnis 0 grün, 1 gelb, 2 rot
    C.hasSignal = (i, j) => (i > 0 && i < 6 ? 1 : 0) + (j > 0 && j < 5 ? 1 : 0) >= 1 && !((i === 0 || i === 6) && (j === 0 || j === 5));
    C.signal = function (i, j, axis, t) {
      const ph = U.mod(t + U.hash2(i * 7 + 3, j * 13 + 1) * CYC, CYC), q = axis === 0 ? ph : U.mod(ph + CYC / 2, CYC);
      return q < 12.5 ? 0 : q < 15 ? 1 : 2;
    };
    // Fenster eines Hauses: Achse «bay» (ab Wandanfang), Stockwerk «fl» → Mitte der Scheibe und Blickrichtung nach außen
    C.win = function (b, bay, fl) {
      const y = b.y0 + fl * 3 + 1.56;
      if (b.side === 'N') return { x: b.x1 - (bay + 0.5) * 3, y, z: b.z0, nx: 0, nz: -1 };
      if (b.side === 'S') return { x: b.x0 + (bay + 0.5) * 3, y, z: b.z1, nx: 0, nz: 1 };
      if (b.side === 'W') return { x: b.x0, y, z: b.z0 + (bay + 0.5) * 3, nx: -1, nz: 0 };
      return { x: b.x1, y, z: b.z1 - (bay + 0.5) * 3, nx: 1, nz: 0 };
    };
    C.clampWorld = function (p) { p.x = U.clamp(p.x, C.min[0], C.max[0]); p.z = U.clamp(p.z, C.min[1], C.max[1]); };
    C.NX = NX; C.NZ = NZ;
    return C;
  }
  FW.City = { build };
})();
