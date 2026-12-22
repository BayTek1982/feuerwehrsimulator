/* Feuerwehr-Simulator – die sichtbare Stadt: Boden, Häuser, Feuerwache, Ampeln, Laternen, Bäume, Himmel und Licht */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U, G = FW.Gfx;

  // ---------- Sammel-Geometrie ----------
  function Batch() { this.p = []; this.n = []; this.u = []; this.c = []; }
  Batch.prototype.quad = function (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0, v0, u1, v1, col) {
    const ex = bx - ax, ey = by - ay, ez = bz - az, fx = dx - ax, fy = dy - ay, fz = dz - az;
    let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz);
    this.u.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    const c = col || [1, 1, 1];
    for (let i = 0; i < 6; i++) { this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); }
  };
  // senkrechte Wand von (x0,z0) nach (x1,z1); die Außenseite liegt rechts der Laufrichtung
  Batch.prototype.wall = function (x0, z0, x1, z1, y0, y1, u0, v0, u1, v1, col) { this.quad(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0, u0, v0, u1, v1, col); };
  Batch.prototype.top = function (x0, z0, x1, z1, y, s, col) { this.quad(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0, x0 / s, -z1 / s, x1 / s, -z0 / s, col); };
  Batch.prototype.box = function (x0, y0, z0, x1, y1, z1, col, s, noTop) {
    s = s || 4;
    this.wall(x1, z0, x0, z0, y0, y1, 0, y0 / s, (x1 - x0) / s, y1 / s, col); this.wall(x0, z1, x1, z1, y0, y1, 0, y0 / s, (x1 - x0) / s, y1 / s, col);
    this.wall(x0, z0, x0, z1, y0, y1, 0, y0 / s, (z1 - z0) / s, y1 / s, col); this.wall(x1, z1, x1, z0, y0, y1, 0, y0 / s, (z1 - z0) / s, y1 / s, col);
    if (!noTop) this.top(x0, z0, x1, z1, y1, s, col);
  };
  Batch.prototype.mesh = function (mat, o) {
    o = o || {};
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, mat); m.castShadow = o.cast !== false; m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  };
  const L = (c) => { const k = U.col(new THREE.Color(c[0], c[1], c[2]).getHex()); return [k.r, k.g, k.b]; };
  const HX = (h) => { const k = U.col(h); return [k.r, k.g, k.b]; };

  function create(scene, renderer, C) {
    const W = { doors: [], night: 0 }, M = G.mat, XS = C.XS, ZS = C.ZS, HW = C.HW, K = C.KERB;
    const root = new THREE.Group(); scene.add(root);
    const r = U.rng(77);

    // ---------- Boden ----------
    const X0 = XS[0], X1 = XS[6], Z0 = ZS[0], Z1 = ZS[5];
    const road = new Batch(), pave = new Batch(), kerb = new Batch(), grass = new Batch(), conc = new Batch(), mark = new Batch();
    road.top(X0 - 40, Z0 - 40, X1 + 40, Z1 + 40, 0, 4.5);
    const cPave = [0.95, 0.95, 0.95], cConc = HX(0xb9b6ae), cKerb = HX(0x9a9892);
    for (const B of C.blocks) {
      const x0 = B.x0 - C.SW, x1 = B.x1 + C.SW, z0 = B.z0 - C.SW, z1 = B.z1 + C.SW;
      pave.top(x0, z0, x1, z1, K, 3.2, cPave);
      kerb.box(x0, -0.05, z0, x1, K - 0.004, z1, cKerb, 2, true);
      for (const g of B.grass) grass.top(g[0], g[1], g[2], g[3], K + 0.03, 5);
      for (const g of B.conc) conc.top(g[0], g[1], g[2], g[3], K + 0.012, 6, cConc);
      if (B.park) { const zm = (B.z0 + B.z1) / 2; conc.top(B.x0, zm - 1.6, B.x1, zm + 1.6, K + 0.045, 6, HX(0xc9bfa8)); }
    }
    // Außenring: Wiese bis zum Horizont
    grass.top(X0 - 700, Z0 - 700, X1 + 700, Z0 - 40, 0.02, 5); grass.top(X0 - 700, Z1 + 40, X1 + 700, Z1 + 700, 0.02, 5); grass.top(X0 - 700, Z0 - 40, X0 - 40, Z1 + 40, 0.02, 5); grass.top(X1 + 40, Z0 - 40, X1 + 700, Z1 + 40, 0.02, 5);
    pave.top(X0 - 40, Z0 - 40, X1 + 40, Z0 - HW, K, 3.2, cPave); pave.top(X0 - 40, Z1 + HW, X1 + 40, Z1 + 40, K, 3.2, cPave); pave.top(X0 - 40, Z0 - HW, X0 - HW, Z1 + HW, K, 3.2, cPave); pave.top(X1 + HW, Z0 - HW, X1 + 40, Z1 + HW, K, 3.2, cPave);
    kerb.box(X0 - 40, -0.05, Z0 - 40, X1 + 40, K - 0.004, Z0 - HW, cKerb, 2, true); kerb.box(X0 - 40, -0.05, Z1 + HW, X1 + 40, K - 0.004, Z1 + 40, cKerb, 2, true);
    kerb.box(X0 - 40, -0.05, Z0 - HW, X0 - HW, K - 0.004, Z1 + HW, cKerb, 2, true); kerb.box(X1 + HW, -0.05, Z0 - HW, X1 + 40, K - 0.004, Z1 + HW, cKerb, 2, true);
    // Markierungen: Mittellinie, Haltelinien, Zebrastreifen
    const my = 0.012;
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) for (let x = XS[i] + 13; x < XS[i + 1] - 15; x += 9) mark.top(x, ZS[j] - 0.07, x + 4, ZS[j] + 0.07, my, 1);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) for (let z = ZS[j] + 13; z < ZS[j + 1] - 15; z += 9) mark.top(XS[i] - 0.07, z, XS[i] + 0.07, z + 4, my, 1);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
      const x = XS[i], z = ZS[j], sig = C.hasSignal(i, j);
      const arm = [j > 0, i < 6, j < 5, i > 0];
      if (arm[0]) { mark.top(x - HW + 0.2, z - 10.9, x - 0.1, z - 10.5, my, 1); if (sig) for (let k = 0; k < 7; k++) mark.top(x - HW + 0.5 + k * 1.1, z - 9.9, x - HW + 1.0 + k * 1.1, z - 7.2, my, 1); }
      if (arm[2]) { mark.top(x + 0.1, z + 10.5, x + HW - 0.2, z + 10.9, my, 1); if (sig) for (let k = 0; k < 7; k++) mark.top(x - HW + 0.5 + k * 1.1, z + 7.2, x - HW + 1.0 + k * 1.1, z + 9.9, my, 1); }
      if (arm[1]) { mark.top(x + 10.5, z - HW + 0.2, x + 10.9, z - 0.1, my, 1); if (sig) for (let k = 0; k < 7; k++) mark.top(x + 7.2, z - HW + 0.5 + k * 1.1, x + 9.9, z - HW + 1.0 + k * 1.1, my, 1); }
      if (arm[3]) { mark.top(x - 10.9, z + 0.1, x - 10.5, z + HW - 0.2, my, 1); if (sig) for (let k = 0; k < 7; k++) mark.top(x - 9.9, z - HW + 0.5 + k * 1.1, x - 7.2, z - HW + 1.0 + k * 1.1, my, 1); }
    }
    root.add(road.mesh(M.road, { cast: false }), pave.mesh(M.pave, { cast: false }), kerb.mesh(M.concrete, { cast: false }), grass.mesh(M.grass, { cast: false }), conc.mesh(M.concrete, { cast: false }), mark.mesh(M.mark, { cast: false }));

    // ---------- Häuser ----------
    const fac = [new Batch(), new Batch(), new Batch()], shops = new Batch(), roof = new Batch(), plain = new Batch(), sheet = new Batch(), alu = new Batch(), brick = new Batch(), tiles = new Batch(), trims = [], balc = [], doors = [], awn = [], flow = [];
    const TC = [0xa0553c, 0x8a4a38, 0x6b6f76, 0x7c4334].map(HX);
    // Einzelteile der Fassade: Fensterrahmen, Balkone, Haustüren, Markisen, Fallrohre, Dächer
    function detail(b, t) {
      const ns = b.side === 'N' || b.side === 'S', len = ns ? b.x1 - b.x0 : b.z1 - b.z0, n = Math.floor(len / 3 + 0.01), y1 = b.y0 + b.floors * 3, yaw = { N: Math.PI, S: 0, W: -Math.PI / 2, E: Math.PI / 2 }[b.side];
      if (b.style === 2) { for (let f = 0; f <= b.floors; f++) { const y = b.y0 + f * 3 - 0.09; plain.box(b.x0 - 0.22, y, b.z0 - 0.22, b.x1 + 0.22, y + 0.15, b.z1 + 0.22, [t[0] * 0.8, t[1] * 0.8, t[2] * 0.8], 5); } return; }
      const door = b.shop ? -1 : 1 + ((r() * (n - 2)) | 0), bc = !b.id && b.style === 0 && r() < 0.55 ? 1 + ((r() * (n - 2)) | 0) : -1, bc2 = bc >= 0 && n > 5 && r() < 0.6 ? n - 1 - bc : -1, tr = [Math.min(1, t[0] * 1.25 + 0.12), Math.min(1, t[1] * 1.25 + 0.12), Math.min(1, t[2] * 1.25 + 0.12)];
      for (let f = 0; f < b.floors; f++) for (let k = 0; k < n; k++) {
        const w = C.win(b, k, f);
        if (f === 0 && k === door) { doors.push([w.x, 0, w.z, yaw, r()]); continue; }
        trims.push([w.x, w.y, w.z, yaw, tr]);
        if (f > 0 && (k === bc || k === bc2)) balc.push([w.x, w.y, w.z, yaw, r()]); else if (!b.id && r() < 0.13) flow.push([w.x + w.nx * 0.16, w.y - 0.76, w.z + w.nz * 0.16, yaw, r()]);
      }
      if (b.shop && !b.id) for (let k = 0; k * 2 + 1 < n; k++) if (r() < 0.36) { const a = C.win(b, k * 2, 0), c = C.win(b, k * 2 + 1, 0); awn.push([(a.x + c.x) / 2, 2.72, (a.z + c.z) / 2, yaw, r()]); }
      // Fallrohr und Gesims
      const p0 = C.win(b, -0.42, 0), q = 0.05; plain.box(p0.x - q + p0.nx * 0.07, 0, p0.z - q + p0.nz * 0.07, p0.x + q + p0.nx * 0.07, y1, p0.z + q + p0.nz * 0.07, HX(0x5d6166), 5, true);
      if (b.shop) { const c0 = C.win(b, 0, 0); if (ns) plain.box(b.x0, b.y0 - 0.02, c0.z - 0.14, b.x1, b.y0 + 0.13, c0.z + 0.14, tr, 5); else plain.box(c0.x - 0.14, b.y0 - 0.02, b.z0, c0.x + 0.14, b.y0 + 0.13, b.z1, tr, 5); }
    }
    function pitched(b, t) {
      const y = b.y0 + b.floors * 3 + 0.22, ns = b.side === 'N' || b.side === 'S', e = 0.45, x0 = b.x0 - (ns ? 0.1 : e), x1 = b.x1 + (ns ? 0.1 : e), z0 = b.z0 - (ns ? e : 0.1), z1 = b.z1 + (ns ? e : 0.1), rise = (ns ? z1 - z0 : x1 - x0) * 0.36, yr = y + rise, c = TC[(r() * 4) | 0], G2 = b.style === 1 ? brick : plain, L2 = ns ? (x1 - x0) / 4 : (z1 - z0) / 4, S2 = Math.hypot(rise, (ns ? z1 - z0 : x1 - x0) / 2) / 4;
      if (ns) { const m = (z0 + z1) / 2; tiles.quad(x0, y, z1, x1, y, z1, x1, yr, m, x0, yr, m, 0, 0, L2, S2, c); tiles.quad(x1, y, z0, x0, y, z0, x0, yr, m, x1, yr, m, 0, 0, L2, S2, c); G2.quad(b.x0, y - 0.3, b.z0, b.x0, y - 0.3, b.z1, b.x0, yr - 0.1, m, b.x0, yr - 0.1, m - 0.01, 0, 0, 2, 1, t); G2.quad(b.x1, y - 0.3, b.z1, b.x1, y - 0.3, b.z0, b.x1, yr - 0.1, m, b.x1, yr - 0.1, m + 0.01, 0, 0, 2, 1, t); plain.box(x0, y - 0.16, z0 - 0.1, x1, y + 0.02, z0 + 0.04, HX(0x5d6166), 5); plain.box(x0, y - 0.16, z1 - 0.04, x1, y + 0.02, z1 + 0.1, HX(0x5d6166), 5); }
      else { const m = (x0 + x1) / 2; tiles.quad(x0, y, z0, x0, y, z1, m, yr, z1, m, yr, z0, 0, 0, L2, S2, c); tiles.quad(x1, y, z1, x1, y, z0, m, yr, z0, m, yr, z1, 0, 0, L2, S2, c); G2.quad(b.x1, y - 0.3, b.z0, b.x0, y - 0.3, b.z0, m, yr - 0.1, b.z0, m + 0.01, yr - 0.1, b.z0, 0, 0, 2, 1, t); G2.quad(b.x0, y - 0.3, b.z1, b.x1, y - 0.3, b.z1, m, yr - 0.1, b.z1, m - 0.01, yr - 0.1, b.z1, 0, 0, 2, 1, t); plain.box(x0 - 0.1, y - 0.16, z0, x0 + 0.04, y + 0.02, z1, HX(0x5d6166), 5); plain.box(x1 - 0.04, y - 0.16, z0, x1 + 0.1, y + 0.02, z1, HX(0x5d6166), 5); }
      const cx = U.lerp(b.x0 + 2, b.x1 - 2, r()), cz = U.lerp(b.z0 + 2, b.z1 - 2, r()); brick.box(cx, y, cz, cx + 0.8, yr + 0.9, cz + 0.8, HX(0x9a5a46), 5); b.h += rise * 0.6;
    }
    function house(b) {
      const F = fac[b.style], y0 = b.y0, y1 = y0 + b.floors * 3, t = L(b.tint), su = b.su / 4, sv = b.sv / 4, dark = [t[0] * 0.5, t[1] * 0.5, t[2] * 0.5], gab = b.style === 1 ? brick : plain, pit = b.style !== 2 && !b.id && b.floors < 6 && r() < 0.62;
      detail(b, t);
      const lx = b.x1 - b.x0, lz = b.z1 - b.z0, v1 = sv + b.floors / 4;
      const ns = b.side === 'N' || b.side === 'S';
      // lange Seiten mit Fenstern, Giebelseiten glatt
      if (ns) {
        F.wall(b.x1, b.z0, b.x0, b.z0, y0, y1, su, sv, su + lx / 12, v1, t); F.wall(b.x0, b.z1, b.x1, b.z1, y0, y1, su, sv, su + lx / 12, v1, t);
        gab.wall(b.x0, b.z0, b.x0, b.z1, 0, y1, 0, 0, lz / 5, y1 / 5, t); gab.wall(b.x1, b.z1, b.x1, b.z0, 0, y1, 0, 0, lz / 5, y1 / 5, t);
      } else {
        F.wall(b.x0, b.z0, b.x0, b.z1, y0, y1, su, sv, su + lz / 12, v1, t); F.wall(b.x1, b.z1, b.x1, b.z0, y0, y1, su, sv, su + lz / 12, v1, t);
        gab.wall(b.x1, b.z0, b.x0, b.z0, 0, y1, 0, 0, lx / 5, y1 / 5, t); gab.wall(b.x0, b.z1, b.x1, b.z1, 0, y1, 0, 0, lx / 5, y1 / 5, t);
      }
      // Erdgeschoss: Laden zur Straße, sonst Sockel
      const front = (S, u0, u1, yb, yt, col) => {
        if (b.side === 'N') S.wall(b.x1, b.z0, b.x0, b.z0, yb, yt, u0, 0, u1, 1, col); else if (b.side === 'S') S.wall(b.x0, b.z1, b.x1, b.z1, yb, yt, u0, 0, u1, 1, col);
        else if (b.side === 'W') S.wall(b.x0, b.z0, b.x0, b.z1, yb, yt, u0, 0, u1, 1, col); else S.wall(b.x1, b.z1, b.x1, b.z0, yb, yt, u0, 0, u1, 1, col);
      };
      const back = (S, yb, yt, col) => {
        if (b.side === 'S') S.wall(b.x1, b.z0, b.x0, b.z0, yb, yt, 0, 0, lx / 5, yt / 5, col); else if (b.side === 'N') S.wall(b.x0, b.z1, b.x1, b.z1, yb, yt, 0, 0, lx / 5, yt / 5, col);
        else if (b.side === 'E') S.wall(b.x0, b.z0, b.x0, b.z1, yb, yt, 0, 0, lz / 5, yt / 5, col); else S.wall(b.x1, b.z1, b.x1, b.z0, yb, yt, 0, 0, lz / 5, yt / 5, col);
      };
      const len = ns ? lx : lz;
      if (b.shop) { const o = ((b.su * 3 + b.sv * 5 + (b.x0 | 0)) & 7) / 8; front(shops, o, o + len / 48, 0, y0); back(plain, 0, y0, dark); }
      else { front(plain, 0, len / 5, 0, y0, dark); back(plain, 0, y0, dark); }
      if (pit) { pitched(b, t); return; }
      // Dachrand und Dach
      const e = 0.25, yr = y1 + 0.5, cr = [t[0] * 0.7, t[1] * 0.7, t[2] * 0.7];
      plain.box(b.x0 - e, y1, b.z0 - e, b.x1 + e, yr, b.z1 + e, cr, 5, true);
      plain.top(b.x0 - e, b.z0 - e, b.x1 + e, b.z0 + 0.3, yr, 5, cr); plain.top(b.x0 - e, b.z1 - 0.3, b.x1 + e, b.z1 + e, yr, 5, cr); plain.top(b.x0 - e, b.z0, b.x0 + 0.3, b.z1, yr, 5, cr); plain.top(b.x1 - 0.3, b.z0, b.x1 + e, b.z1, yr, 5, cr);
      roof.top(b.x0, b.z0, b.x1, b.z1, y1 + 0.12, 4, [0.9, 0.9, 0.9]);
      if (r() < 0.7) { const cx = U.lerp(b.x0 + 2, b.x1 - 4, r()), cz = U.lerp(b.z0 + 2, b.z1 - 4, r()); plain.box(cx, y1, cz, cx + 2.2, y1 + 2.1, cz + 2.4, HX(0x8d8a84), 5); }
      if (r() < 0.6) { const cx = U.lerp(b.x0 + 1, b.x1 - 2, r()), cz = U.lerp(b.z0 + 1, b.z1 - 2, r()); plain.box(cx, y1, cz, cx + 0.7, y1 + 1.7, cz + 0.7, HX(0x7a4a3a), 5); }
    }
    function hall(b) {
      const t = L(b.tint), s = 4;
      sheet.box(b.x0, 0, b.z0, b.x1, b.h, b.z1, t, s, true);
      roof.top(b.x0, b.z0, b.x1, b.z1, b.h, 4, [0.75, 0.78, 0.8]);
      plain.box(b.x0 - 0.1, 0, b.z0 - 0.1, b.x1 + 0.1, 0.5, b.z1 + 0.1, HX(0x8a8780), 5, true);
      if (b.gates) for (const gz of [-18, 0, 18]) { alu.wall(b.x0 - 0.06, gz - 2.6, b.x0 - 0.06, gz + 2.6, 0, 5, 0, 0, 2, 5 / 1.2); plain.box(b.x0 - 0.2, 5, gz - 2.9, b.x0, 5.3, gz + 2.9, HX(0x43474c), 5); }
      else if (b.x1 - b.x0 > 12) { const gx = (b.x0 + b.x1) / 2; alu.wall(gx - 2.2, b.z1 + 0.06, gx + 2.2, b.z1 + 0.06, 0, 4.2, 0, 0, 2, 3.5); }
    }
    for (const b of C.boxes) { if (b.kind === 'house') house(b); else if (b.kind === 'hall') hall(b); }

    // ---------- Feuerwache ----------
    const ST = C.station, red = HX(0xb3121a), white = HX(0xe9e7e2), grey = HX(0x6d7075);
    {
      const { x0, x1, z0, z1, h } = ST;
      plain.box(x0, 0, z0, x0 + 0.4, h, z1, white, 5); plain.box(x1 - 0.4, 0, z0, x1, h, z1, white, 5); plain.box(x0, 0, z0, x1, h, z0 + 0.4, white, 5);
      for (const [a, b] of [[x0, -197.1], [-191.9, -189.6], [-184.4, -182.1], [-176.9, x1]]) plain.box(a, 0, z1 - 0.5, b, ST.doorH, z1, white, 5);
      plain.box(x0 - 0.15, ST.doorH, z1 - 0.6, x1 + 0.15, h + 0.5, z1 + 0.12, red, 5);
      plain.box(x0 - 0.15, h - 0.5, z0 - 0.15, x1 + 0.15, h + 0.5, z1 - 0.6, grey, 5, true);
      roof.top(x0, z0, x1, z1, h + 0.3, 4, [0.8, 0.8, 0.8]);
      // Innenraum: heller Boden, Decke, Rückwand nach innen
      conc.top(x0, z0, x1, z1 + 12, K + 0.02, 6, HX(0xcfccc4));
      plain.quad(x0, h - 0.6, z0, x1, h - 0.6, z0, x1, h - 0.6, z1, x0, h - 0.6, z1, 0, 0, 5, 3, HX(0xd9d7d2));
      plain.wall(x0 + 0.4, z0 + 0.4, x1 - 0.4, z0 + 0.4, 0, h, 0, 0, 5, 1.3, white); plain.wall(x0 + 0.4, z1, x0 + 0.4, z0, 0, h, 0, 0, 3, 1.3, white); plain.wall(x1 - 0.4, z0, x1 - 0.4, z1, 0, h, 0, 0, 3, 1.3, white);
      plain.box(-175, 0, -90, -171, 16, -86, HX(0x8f3a2c), 5); plain.box(-175.2, 16, -90.2, -170.8, 16.4, -85.8, grey, 5);
      // Schriftzug
      const sg = G.decal(G.label(1024, 96, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.fillStyle = '#f5f3ee'; g.font = '700 62px "Barlow Condensed", "Arial Narrow", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FEUERWACHE  AUENBRÜCK', w / 2, hh / 2 + 4); }, true), 15, 1.4, { alpha: true });
      sg.position.set((x0 + x1) / 2, ST.doorH + 1.15, z1 + 0.14); root.add(sg);
      // Tore (rollen nach oben weg)
      const dt = G.label(256, 256, (g) => { g.fillStyle = '#a3141b'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 42) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, 256, 3); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 3, 256, 2); } g.fillStyle = '#1b2733'; for (let x = 14; x < 256; x += 62) g.fillRect(x, 92, 44, 28); });
      const dm = new THREE.MeshStandardMaterial({ map: dt, roughness: 0.45, metalness: 0.2 });
      ST.bays.forEach((bx, k) => {
        const g = new THREE.PlaneGeometry(ST.doorW + 0.2, ST.doorH).translate(0, -ST.doorH / 2, 0), m = new THREE.Mesh(g, dm);
        m.position.set(bx, ST.doorH, z1 - 0.2); m.castShadow = true; root.add(m);
        W.doors.push({ mesh: m, open: 0, target: 0 });
      });
      // Deckenlicht in der Halle
      const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.3, 2.1) });
      for (const bx of ST.bays) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 10), lm); s.position.set(bx, h - 0.68, (z0 + z1) / 2); root.add(s); }
      W.hallLight = new THREE.PointLight(0xfff1dc, 0.9, 30, 1.6); W.hallLight.position.set((x0 + x1) / 2, h - 1.4, (z0 + z1) / 2); root.add(W.hallLight);
      // Übungshof: Markierungen, Paletten-Lager, Brandwanne
      const y = ST.yard;
      const ym = new Batch(); for (const [a, b, c, d] of [[y[0] + 2, y[1] + 2, y[2] - 2, y[1] + 2.15], [y[0] + 2, y[3] - 2.15, y[2] - 2, y[3] - 2], [y[0] + 2, y[1] + 2, y[0] + 2.15, y[3] - 2], [y[2] - 2.15, y[1] + 2, y[2] - 2, y[3] - 2]]) ym.top(a, b, c, d, K + 0.02, 1, HX(0xe0c020));
      const fp = ST.fire; ym.top(fp[0] - 3, fp[1] - 3, fp[0] + 3, fp[1] + 3, K + 0.018, 1, HX(0x2b2b2b));
      root.add(ym.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { cast: false }));
    }
    root.add(fac[0].mesh(M.fac[0]), fac[1].mesh(M.fac[1]), fac[2].mesh(M.fac[2]), shops.mesh(M.shops), roof.mesh(M.roof), plain.mesh(M.plain), sheet.mesh(M.sheet), alu.mesh(M.alu), brick.mesh(M.brick), tiles.mesh(M.tiles));
    W.detail = FW.Life.city(root, C, { trims, balc, doors, awn, flow });

    // ---------- Bäume: Stamm, Äste und eine Krone aus vielen kleinen Zweigen mit einzelnen Blättern ----------
    {
      const tt = G.tLeaf(), n = C.trees.length, rr = U.rng(5), parts = [], lob = [[0, 0.68, 0, 0.27], [0.17, 0.6, 0.05, 0.17], [-0.15, 0.62, 0.1, 0.18], [0.03, 0.6, -0.18, 0.17], [-0.05, 0.84, 0.02, 0.15], [0.1, 0.77, -0.08, 0.16]];
      for (let k = 0; k < 120; k++) {
        const l = lob[k % 6], a = rr() * 6.283, c = rr() * 2 - 1, q = Math.sqrt(1 - c * c), d = l[3] * (0.55 + 0.45 * Math.sqrt(rr())), dx = Math.cos(a) * q, dy = c * 0.85, dz = Math.sin(a) * q, s = 0.15 + rr() * 0.09, x = l[0] + dx * d, y = l[1] + dy * d, z = l[2] + dz * d;
        const g = U.xf(new THREE.PlaneGeometry(s, s), x, y, z, rr() * 3, rr() * 6, rr() * 6).toNonIndexed(), N = g.attributes.normal, nv = new THREE.Vector3(x * 1.2, (y - 0.6) * 1.3 + 0.12, z * 1.2).normalize().multiplyScalar(0.6).add(new THREE.Vector3(dx, dy, dz).multiplyScalar(0.5)).normalize();
        for (let i = 0; i < N.count; i++) N.setXYZ(i, nv.x, nv.y, nv.z);
        const sh = U.clamp(0.42 + d / l[3] * 0.35 + (y - 0.5) * 0.7, 0.35, 1.15); g.userData.col = new THREE.Color(sh, sh, sh * 0.92); parts.push(g);
      }
      const tm = new THREE.MeshStandardMaterial({ map: tt, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, metalness: 0, envMapIntensity: 0.5, vertexColors: true });
      tm.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;'); };
      const im = new THREE.InstancedMesh(U.merge(parts, true), tm, n); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tt, alphaTest: 0.4 });
      const tp = [U.cyl(0.024, 0.5, 0, 0.25, 0, 'y', 9, 0.015)]; for (const l of lob) tp.push(U.tube(0, 0.36 + rr() * 0.12, 0, l[0] * 0.9, l[1], l[2] * 0.9, 0.008, 5));
      const tr = new THREE.InstancedMesh(U.merge(tp, false), new THREE.MeshStandardMaterial({ map: G.tConcrete(), color: U.col(0x6b5a48), roughness: 1 }), n); tr.castShadow = true; tr.receiveShadow = true; tr.frustumCulled = false;
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
      C.trees.forEach((t, i) => { e.set(0, r() * 6.28, 0); q.setFromEuler(e); const s = t[2]; m4.compose(new THREE.Vector3(t[0], K, t[1]), q, new THREE.Vector3(s * (0.95 + r() * 0.2), s, s * (0.95 + r() * 0.2))); im.setMatrixAt(i, m4); tr.setMatrixAt(i, m4); const k = 0.8 + r() * 0.35; im.setColorAt(i, col.setRGB(k * (0.9 + r() * 0.25), k, k * 0.85)); });
      root.add(im, tr);
      // ferne Bäume: weniger, dafür größere Zweige
      const far = new THREE.InstancedMesh(U.merge(parts.filter((g, i) => i % 4 === 0).map((g) => { const h = g.clone(); h.userData.col = g.userData.col; h.computeBoundingBox(); const c = h.boundingBox.getCenter(new THREE.Vector3()); return h.translate(-c.x, -c.y, -c.z).scale(1.75, 1.75, 1.75).translate(c.x, c.y, c.z); }), true), tm, n); far.instanceMatrix.array.set(im.instanceMatrix.array); far.instanceColor = new THREE.InstancedBufferAttribute(im.instanceColor.array.slice(), 3); far.frustumCulled = false; root.add(far);
      FW.Life.nearOnly(im, 85); FW.Life.nearOnly(far, 900, 85); FW.Life.nearOnly(tr, 260);
    }
    // ---------- Laternen, Hydranten ----------
    const lampMat = new THREE.MeshBasicMaterial({ color: 0x222222 }), poolMat = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    {
      const pole = U.merge([U.cyl(0.07, 7.2, 0, 3.6, 0, 'y', 8, 0.05), U.tube(0, 7.2, 0, 0, 7.5, 1.6, 0.045, 6), U.box(0.22, 0.09, 0.7, 0, 7.5, 1.75)], false);
      const pm = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({ color: U.col(0x4a4e52), roughness: 0.5, metalness: 0.7 }), C.lamps.length); pm.castShadow = true;
      const hm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.03, 0.6).translate(0, 7.44, 1.75), lampMat, C.lamps.length);
      const [pc, pgx] = U.canvas(128, 128), gr = pgx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,205,140,.8)'); gr.addColorStop(0.3, 'rgba(255,190,120,.3)'); gr.addColorStop(1, 'rgba(255,180,110,0)'); pgx.fillStyle = gr; pgx.fillRect(0, 0, 128, 128);
      poolMat.map = new THREE.CanvasTexture(pc);
      const pl = new THREE.InstancedMesh(new THREE.PlaneGeometry(22, 22).rotateX(-Math.PI / 2).translate(0, K + 0.03, 1.8), poolMat, C.lamps.length); pl.renderOrder = 1;
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
      C.lamps.forEach((l, i) => { e.set(0, l[2], 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(l[0], 0, l[1]), q, one); pm.setMatrixAt(i, m4); hm.setMatrixAt(i, m4); pl.setMatrixAt(i, m4); });
      pl.frustumCulled = hm.frustumCulled = pm.frustumCulled = false; root.add(pm, hm, pl); W.pools = pl;
      const hg = U.merge([U.cyl(0.11, 0.7, 0, 0.35, 0, 'y', 10), U.cyl(0.13, 0.1, 0, 0.74, 0, 'y', 10, 0.06), U.cyl(0.055, 0.42, 0, 0.5, 0, 'x', 8), U.cyl(0.07, 0.16, 0, 0.5, 0.1, 'z', 8), U.cyl(0.15, 0.05, 0, 0.03, 0, 'y', 10)], false);
      const hy = new THREE.InstancedMesh(hg, new THREE.MeshStandardMaterial({ color: U.col(0xb5161c), roughness: 0.45, metalness: 0.1 }), C.hyd.length); hy.castShadow = true; hy.frustumCulled = false;
      C.hyd.forEach((p, i) => { m4.compose(new THREE.Vector3(p[0], K, p[1]), q.identity(), one); hy.setMatrixAt(i, m4); });
      root.add(hy);
    }
    // ---------- Ampeln ----------
    const sig = [], DIR = [[0, 1], [-1, 0], [0, -1], [1, 0]];           // Fahrtrichtung: nach Süden, Westen, Norden, Osten
    {
      const list = [];
      for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) if (C.hasSignal(i, j)) {
        const arm = [j > 0, i < 6, j < 5, i > 0];                           // woher die Fahrzeuge kommen: Nord, Ost, Süd, West
        for (let a = 0; a < 4; a++) if (arm[a]) { const d = DIR[a]; list.push({ i, j, axis: a % 2, x: XS[i] - d[0] * 5.6 - d[1] * 5.4, z: ZS[j] - d[1] * 5.6 + d[0] * 5.4, yaw: Math.atan2(-d[0], -d[1]) }); }
      }
      const pg = U.merge([U.cyl(0.06, 3.4, 0, 1.7, 0, 'y', 8), U.box(0.3, 0.95, 0.24, 0, 3.0, 0.04), U.box(0.42, 0.04, 0.3, 0, 3.5, 0.1)], false);
      const pm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: U.col(0x22262a), roughness: 0.6, metalness: 0.4 }), list.length); pm.castShadow = true; pm.frustumCulled = false;
      const lm = new THREE.InstancedMesh(new THREE.CircleGeometry(0.095, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }), list.length * 3); lm.frustumCulled = false;
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      list.forEach((s, n) => {
        e.set(0, s.yaw, 0); q.setFromEuler(e); m4.compose(v.set(s.x, K, s.z), q, one); pm.setMatrixAt(n, m4);
        for (let k = 0; k < 3; k++) { v.set(0, 3.3 - k * 0.3, 0.17).applyQuaternion(q); v.x += s.x; v.y += K; v.z += s.z; m4.compose(v, q, one); lm.setMatrixAt(n * 3 + k, m4); }
        s.state = -1; sig.push(s);
      });
      root.add(pm, lm); W.sigLamps = lm;
    }
    const ON = [new THREE.Color(5, 0.25, 0.15), new THREE.Color(5, 2.6, 0.2), new THREE.Color(0.2, 4.5, 1.2)], OFF = [new THREE.Color(0.1, 0.01, 0.01), new THREE.Color(0.09, 0.06, 0.01), new THREE.Color(0.01, 0.08, 0.03)];
    function signals(t) {
      let ch = false;
      for (let n = 0; n < sig.length; n++) { const s = sig[n], st = C.signal(s.i, s.j, s.axis, t); if (st !== s.state) { s.state = st; ch = true; W.sigLamps.setColorAt(n * 3, st === 2 ? ON[0] : OFF[0]); W.sigLamps.setColorAt(n * 3 + 1, st === 1 ? ON[1] : OFF[1]); W.sigLamps.setColorAt(n * 3 + 2, st === 0 ? ON[2] : OFF[2]); } }
      if (ch) W.sigLamps.instanceColor.needsUpdate = true;
    }

    // ---------- Himmel und Licht ----------
    const sky = G.createSky(); scene.add(sky.mesh);
    const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
    scene.add(sun, sun.target);
    const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x6a6258, 0.3); scene.add(hemi);
    scene.fog = new THREE.FogExp2(0x9ab0c8, 0.0012);
    let shSize = 2048, shRange = 75;
    W.setQuality = function (q) {
      for (const d of W.detail) d.mesh.visible = q >= d.min;
      shSize = q >= 2 ? 2048 : q === 1 ? 1536 : 1024; shRange = q >= 2 ? 80 : 60;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = q >= 1 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
      sun.shadow.mapSize.set(shSize, shSize); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      const c = sun.shadow.camera; c.left = c.bottom = -shRange; c.right = c.top = shRange; c.near = 10; c.far = 420; c.updateProjectionMatrix();
      sun.shadow.radius = q >= 2 ? 2.2 : 1.4;
    };
    W.setSky = function (key) {
      const p = sky.set(key);
      sun.color.setRGB(p.sunC[0], p.sunC[1], p.sunC[2]); sun.intensity = p.sunI;
      hemi.intensity = p.hemi; hemi.color.setRGB(p.zen[0] * 2 + p.hor[0], p.zen[1] * 2 + p.hor[1], p.zen[2] * 2 + p.hor[2]).multiplyScalar(p.night > 0.9 ? 6 : 0.8); { const g = (hemi.color.r + hemi.color.g + hemi.color.b) / 3; hemi.color.lerp(new THREE.Color(g, g, g), 0.45); } hemi.groundColor.setRGB(0.42, 0.38, 0.34).multiplyScalar(p.night > 0.9 ? 0.12 : 1);
      scene.fog.color.copy(sky.fogColor); scene.fog.density = p.fog;
      if (W.envTex) W.envTex.dispose();
      scene.environment = W.envTex = sky.env(renderer);
      const n = (W.night = p.night); G.u.uNight.value = n; G.u.uWet.value = p.wet;
      for (const m of M.fac) m.emissiveIntensity = n * 1.5; M.shops.emissiveIntensity = n * 0.75;
      lampMat.color.setRGB(0.1 + n * 9, 0.1 + n * 7, 0.1 + n * 4.4); poolMat.opacity = n > 0.9 ? 0.3 : n * 0.2; W.pools.visible = n > 0.2;
      W.hallLight.intensity = 0.5 + n * 0.9;
      W.preset = p; return p;
    };
    const sv = new THREE.Vector3();
    W.update = function (dt, t, focus) {
      FW.Life.cullUpdate(focus.x, focus.z);
      // Schatten folgen der Kamera, auf Rasterpunkte gerundet (sonst flimmern die Kanten)
      const tex = (shRange * 2) / shSize; sv.set(Math.round(focus.x / tex) * tex, 0, Math.round(focus.z / tex) * tex);
      sun.target.position.copy(sv); sun.position.copy(sv).addScaledVector(sky.sun, 200); sun.target.updateMatrixWorld();
      sky.mesh.position.set(focus.x, 0, focus.z);
      signals(t);
      for (const d of W.doors) { if (d.open !== d.target) { d.open = U.clamp(d.open + Math.sign(d.target - d.open) * dt / 3.2, 0, 1); d.mesh.scale.y = 1 - 0.96 * U.smooth(0, 1, d.open); } }
    };
    W.sky = sky; W.sun = sun; W.root = root;
    signals(0);
    return W;
  }
  FW.World = { create, Batch };
})();
