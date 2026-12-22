/* Feuerwehr-Simulator – Stadtverkehr: Autos fahren rechts, halten an roten Ampeln, bilden bei Blaulicht und Horn eine Gasse */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U, G = FW.Gfx;
  const MAX = 36, LANE = 2.0, EDGE = 9, STOP = 11.4;
  const COLORS = [0xd8dadc, 0x1c1e22, 0x8a9096, 0x2b3f5c, 0x7a1f1f, 0xb9b3a4, 0x35506e, 0x4a4d52, 0xe8e6e0, 0x5a6b4c, 0x9a4a22, 0x23272c];
  // Formen: Kurven über die Länge z (hinten → vorne): halbe Breite, Unterkante, Gürtellinie, Dachlinie
  const STYLES = [
    { len: 4.5, w: 1.8, deck: [[-2.25, 0.74], [-2.15, 0.93], [-1.5, 0.98], [0.9, 0.93], [1.5, 0.86], [2.0, 0.74], [2.25, 0.6]], roof: [[-1.95, 0.96], [-1.15, 1.34], [-0.4, 1.45], [0.25, 1.43], [1.25, 0.92]], ax: [-1.35, 1.38], c: [-1.75, -1.05], b: -0.12 },
    { len: 4.25, w: 1.82, deck: [[-2.12, 0.78], [-2.05, 1.0], [-1.4, 1.03], [0.8, 0.98], [1.45, 0.92], [1.9, 0.8], [2.12, 0.62]], roof: [[-2.02, 1.02], [-1.75, 1.42], [-0.9, 1.57], [0.1, 1.56], [1.2, 0.98]], ax: [-1.28, 1.32], c: [-1.95, -1.35], b: -0.15 },
    { len: 5.2, w: 1.96, deck: [[-2.6, 0.9], [-2.52, 1.1], [1.4, 1.12], [2.0, 1.06], [2.4, 0.86], [2.6, 0.66]], roof: [[-2.56, 1.12], [-2.45, 1.88], [-2.1, 1.98], [0.9, 1.97], [2.05, 1.08]], ax: [-1.65, 1.68], c: [-2.6, 0.05], b: 0.1, van: true },
  ];
  const curve = (pts) => (z) => {
    const n = pts.length; if (z <= pts[0][0]) return pts[0][1]; if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (pts[i + 1][0] < z) i++;
    const sl = (k) => { if (k <= 0 || k >= n - 1) return 0; const l = (pts[k][1] - pts[k - 1][1]) / (pts[k][0] - pts[k - 1][0]), r = (pts[k + 1][1] - pts[k][1]) / (pts[k + 1][0] - pts[k][0]); return l * r <= 0 ? 0 : (2 * l * r) / (l + r); };
    const h = pts[i + 1][0] - pts[i][0], t = (z - pts[i][0]) / h, m0 = i === 0 ? (pts[1][1] - pts[0][1]) / h : sl(i), m1 = i + 1 === n - 1 ? (pts[n - 1][1] - pts[n - 2][1]) / h : sl(i + 1), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m1;
  };
  // Haut aus Ringen: rings[k] = Liste von [x, y, z]; Ringe laufen von hinten nach vorne
  function skin(rings, caps) {
    const p = [], tri = (a, b, c) => p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i + 1 < rings[k].length; i++) { const a = rings[k][i], b = rings[k + 1][i], c = rings[k + 1][i + 1], d = rings[k][i + 1]; tri(a, d, b); tri(d, c, b); }
    if (caps) for (const [R, f] of [[rings[0], false], [rings[rings.length - 1], true]]) { const m = [0, 0, 0]; for (const q of R) { m[0] += q[0] / R.length; m[1] += q[1] / R.length; m[2] += q[2] / R.length; } for (let i = 0; i + 1 < R.length; i++) if (f) tri(R[i], R[i + 1], m); else tri(R[i + 1], R[i], m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return U.crease(g, 48);
  }
  const mirror = (h) => h.concat(h.slice(0, -1).reverse().map((q) => [-q[0], q[1], q[2]]));
  let GEO = null;
  function geos() {
    if (GEO) return GEO;
    GEO = STYLES.map((S) => {
      const L = S.len / 2, hw = S.w / 2, deck = curve(S.deck), roof = curve(S.roof), hull = [], rest = [], lamps = [], brake = [], blL = [], blR = [];
      const wid = (z) => { const e = Math.max(0, Math.abs(z) - (L - 0.55)) / 0.55; return hw * (1 - 0.2 * e * e * e - 0.02 * Math.abs(z / L)); }, bot = (z) => 0.24 + 0.14 * Math.pow(Math.max(0, (Math.abs(z) - L + 0.6) / 0.6), 2);
      const zs = []; for (let k = 0; k <= 22; k++) { const t = k / 11 - 1; zs.push(L * Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.35))); }
      hull.push(skin(zs.map((z) => { const w = wid(z), y0 = bot(z), y1 = deck(z), H = y1 - y0; return mirror([[0, y0, z], [w * 0.8, y0, z], [w * 0.95, y0 + 0.05, z], [w * 0.99, y0 + H * 0.28, z], [w, y0 + H * 0.55, z], [w * 0.985, y0 + H * 0.78, z], [w * 0.94, y1 - 0.045, z], [w * 0.84, y1 - 0.005, z], [w * 0.5, y1 + 0.02, z], [0, y1 + 0.03, z]]); }), true));
      // Glashaus
      const rz0 = S.roof[0][0], rz1 = S.roof[S.roof.length - 1][0], sec = (z, o) => { const y0 = deck(z) - 0.03, y1 = Math.max(roof(z), y0 + 0.02), k = U.clamp((y1 - y0) / (S.van ? 0.8 : 0.48), 0, 1), wb = wid(z) * 0.93 + o, wr = U.lerp(wb, hw * (S.van ? 0.86 : 0.7), k) + o; return [[wb, y0, z], [U.lerp(wb, wr, 0.5) + 0.02 * k, U.lerp(y0, y1, 0.5), z], [wr, y1 - 0.075 * k + o, z], [wr * 0.9, y1 - 0.02 * k + o, z], [wr * 0.55, y1 + 0.008 + o, z], [0, y1 + 0.015 + o, z]]; };
      const gz = []; for (let k = 0; k <= 16; k++) gz.push(U.lerp(rz0, rz1, k / 16));
      const glass = skin(gz.map((z) => mirror(sec(z, 0))), false); rest.push(U.tint(glass, 0x0a0f14));
      const part = (za, zb, i0, i1, n) => { const R = []; for (let k = 0; k <= n; k++) { const z = U.lerp(za, zb, k / n); R.push(sec(z, 0.008).slice(i0, i1)); } hull.push(skin(R, false)); hull.push(skin(R.map((r) => r.map((q) => [-q[0], q[1], q[2]]).reverse()), false)); };
      const rA = S.roof[1][0] - 0.05, rB = S.roof[S.roof.length - 2][0] + 0.08;
      part(rA, rB, 2, 6, 14);                                   // Dach
      part(S.c[0], S.c[1], 0, 3, 6);                             // C-Säule bzw. Kastenwand
      if (!S.van) part(S.b - 0.035, S.b + 0.035, 0, 3, 2);
      for (const s of [-1, 1]) { const A = sec(rz1 - 0.02, 0.0), B = sec(rB, 0.0), M = sec((rz1 + rB) / 2, 0.0); hull.push(U.beam(s * A[0][0], A[0][1] + 0.01, rz1 - 0.02, s * M[2][0], M[2][1] + 0.02, (rz1 + rB) / 2, 0.06), U.beam(s * M[2][0], M[2][1] + 0.02, (rz1 + rB) / 2, s * B[2][0], B[2][1] + 0.02, rB, 0.06)); }
      for (const s of [-1, 1]) {
        for (const z of S.ax) {
          const x = s * (wid(z) + 0.004); rest.push(U.tint(U.cyl(0.385, 0.012, x, 0.36, z, 'x', 18), 0x050506));
          rest.push(U.tint(U.cyl(0.325, 0.21, s * (hw - 0.085), 0.325, z, 'x', 16), 0x0c0d0e), U.tint(U.cyl(0.215, 0.215, s * (hw - 0.085), 0.325, z, 'x', 12), 0x15171a));
          for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; rest.push(U.tint(U.xf(new THREE.BoxGeometry(0.02, 0.2, 0.055), s * (hw + 0.024), 0.325 + Math.cos(a) * 0.105, z + Math.sin(a) * 0.105, a, 0, 0), 0x8d9298)); }
          rest.push(U.tint(U.cyl(0.05, 0.02, s * (hw + 0.026), 0.325, z, 'x', 10), 0xb4b9be), U.tint(new THREE.TorusGeometry(0.212, 0.014, 4, 14).rotateY(Math.PI / 2).translate(s * (hw + 0.022), 0.325, z), 0xb4b9be));
        }
        // Türfugen, Griffe, Spiegel, Schwellerleiste
        const W = hw * 0.985; for (const z of S.van ? [0.15, 1.15] : [S.b, S.b - 0.98, S.b + 1.0]) rest.push(U.tint(U.box(0.02, deck(z) - 0.42, 0.012, s * (W - 0.002), (deck(z) + 0.4) / 2, z), 0x08090a));
        for (const z of S.van ? [0.3] : [S.b - 0.86, S.b + 0.14]) rest.push(U.tint(U.box(0.03, 0.03, 0.16, s * (W + 0.008), deck(z) - 0.12, z + 0.08), 0x6a6f75));
        hull.push(U.xf(new THREE.SphereGeometry(1, 8, 6), s * (hw + 0.08), deck(0.8) + 0.12, S.van ? 1.55 : 0.78, 0, 0, 0, 0.115, 0.075, 0.06));
        rest.push(U.tint(U.box(0.03, 0.09, S.len - 1.9, s * (hw * 0.985), 0.3, 0), 0x121315));
        const zf = L - 0.13, zr = -L + 0.1, wf = wid(zf), wr = wid(zr), el = (x, y, z, a2, b2, c2) => U.xf(new THREE.SphereGeometry(1, 12, 8), x, y, z, 0, -s * 0.35 * Math.sign(z), 0, a2, b2, c2), yf = deck(zf) - 0.1, yr = S.van ? 1.0 : deck(zr) - 0.09;
        const h = el(s * (wf - 0.19), yf + 0.01, zf - 0.03, 0.21, 0.052, 0.14), t = el(s * (wr - 0.16), yr, zr + 0.02, 0.17, S.van ? 0.17 : 0.075, 0.1); h.userData.col = new THREE.Color(1, 0.94, 0.82); t.userData.col = new THREE.Color(0.5, 0.015, 0.01); lamps.push(h, t);
        brake.push(el(s * (wr - 0.17), yr, zr + 0.012, 0.14, 0.055, 0.1));
        const B = s > 0 ? blL : blR; B.push(el(s * (wf - 0.04), yf - 0.02, zf - 0.09, 0.06, 0.04, 0.09), el(s * (wr - 0.035), yr - 0.02, zr + 0.07, 0.055, 0.04, 0.09));
      }
      // Front und Heck: Grill, Kennzeichen, Stoßfänger-Einsätze
      const plate = (z, y) => { rest.push(U.tint(U.box(0.52, 0.11, 0.02, 0, y, z), 0xe8e8e2), U.tint(U.box(0.045, 0.108, 0.022, 0.236 * Math.sign(z), y, z), 0x1c3f9a)); };
      rest.push(U.tint(U.box(hw * 1.05, 0.13, 0.05, 0, deck(L - 0.1) - 0.16, L - 0.005), 0x0b0c0d), U.tint(U.box(hw * 1.35, 0.12, 0.06, 0, 0.38, L - 0.02), 0x0e0f11), U.tint(U.box(hw * 1.4, 0.13, 0.06, 0, 0.38, -L + 0.02), 0x0e0f11));
      plate(L + 0.025, 0.46); plate(-L - 0.012, S.van ? 0.72 : 0.62);
      return { hull: U.merge(hull), rest: U.merge(rest.map((g) => (g === glass ? g : U.crease(g, 40))), true), lamps: U.merge(lamps, true), brake: U.merge(brake), blL: U.merge(blL), blR: U.merge(blR), S };
    });
    return GEO;
  }
  let restMat = null, lampMat = null, beamMat = null;
  function mats() {
    if (restMat) return;
    restMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.25, envMapIntensity: 1.3 }); lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const [c, g] = U.canvas(64, 128), gr = g.createRadialGradient(32, 118, 2, 32, 90, 88); gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(0.35, 'rgba(255,236,200,.45)'); gr.addColorStop(1, 'rgba(255,230,190,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(22, 128); g.lineTo(42, 128); g.lineTo(64, 0); g.lineTo(0, 0); g.fill();
    beamMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  }
  // einzelnes Auto (brennend oder als Polizei / Rettungswagen)
  function wreck(color, style) {
    mats(); const g = geos()[style || 0], pm = G.mat.carPaint.clone(), rm = restMat.clone(); pm.color = U.col(color);
    const o = new THREE.Group(), a = new THREE.Mesh(g.hull, pm), b = new THREE.Mesh(g.rest, rm); a.castShadow = b.castShadow = a.receiveShadow = true; o.add(a, b);
    return { obj: o, mats: [pm, rm], geo: g };
  }
  // geparkte Autos: list = [{x, z, yaw, style, color}]
  function parked(scene, C, list) {
    mats(); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), out = [];
    geos().forEach((g, k) => { const l = list.filter((c) => c.style === k); if (!l.length) return; const a = new THREE.InstancedMesh(g.hull, G.mat.carPaint, l.length), b = new THREE.InstancedMesh(g.rest, restMat, l.length), d = new THREE.InstancedMesh(g.lamps, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, envMapIntensity: 1.4 }), l.length);
      l.forEach((c, i) => { e.set(0, c.yaw, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(c.x, C.h(c.x, c.z), c.z), q, one); for (const m of [a, b, d]) m.setMatrixAt(i, m4); a.setColorAt(i, U.col(COLORS[c.color % COLORS.length])); });
      a.castShadow = b.castShadow = a.receiveShadow = true; for (const m of [a, b, d]) { m.frustumCulled = false; scene.add(m); out.push(m); } });
    return out;
  }

  function create(scene, C) {
    mats();
    const T = { cars: [], obstacles: [], closed: null, time: 0, honk: null }, XS = C.XS, ZS = C.ZS, gs = geos();
    const sigMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), beamGeo = new THREE.PlaneGeometry(5.5, 15).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.04, 9.4);
    const meshes = gs.map((g) => { const pm = G.mat.carPaint.clone(), l = [new THREE.InstancedMesh(g.hull, pm, MAX), new THREE.InstancedMesh(g.rest, restMat, MAX), new THREE.InstancedMesh(g.lamps, lampMat, MAX), new THREE.InstancedMesh(g.brake, sigMat, MAX), new THREE.InstancedMesh(g.blL, sigMat, MAX), new THREE.InstancedMesh(g.blR, sigMat, MAX), new THREE.InstancedMesh(beamGeo, beamMat, MAX)]; for (const m of [l[0], l[3], l[4], l[5]]) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(0.05), 3); for (const m of l) { m.frustumCulled = false; m.count = 0; scene.add(m); } l[0].castShadow = l[1].castShadow = true; l[0].receiveShadow = true; l[6].renderOrder = 2; return l; });
    const BR = [new THREE.Color(0.16, 0.006, 0.004), new THREE.Color(5, 0.18, 0.08)], BL = [new THREE.Color(0.16, 0.07, 0.01), new THREE.Color(5, 1.9, 0.1)];
    const exists = (i, j) => i >= 0 && i < 7 && j >= 0 && j < 6;
    const isClosed = (a, b, c, d) => { const k = T.closed; return !!k && ((k[0] === a && k[1] === b && k[2] === c && k[3] === d) || (k[0] === c && k[1] === d && k[2] === a && k[3] === b)); };
    function pickNext(c) {
      const di = c.i1 - c.i0, dj = c.j1 - c.j0, opts = [];
      const st = [c.i1 + di, c.j1 + dj], rt = [c.i1 - dj, c.j1 + di], lt = [c.i1 + dj, c.j1 - di];        // rechts von (di,dj) ist (−dj, di)
      if (exists(st[0], st[1])) opts.push(st, st, st); if (exists(rt[0], rt[1])) opts.push(rt, rt);
      if (exists(lt[0], lt[1])) opts.push(lt);
      for (let k = opts.length - 1; k >= 0; k--) if (isClosed(c.i1, c.j1, opts[k][0], opts[k][1])) opts.splice(k, 1);
      if (!opts.length) opts.push([c.i0, c.j0]);
      const o = opts[(Math.random() * opts.length) | 0]; c.ni = o[0]; c.nj = o[1]; c.turn = o === st ? 0 : o === rt ? -1 : o === lt ? 1 : 0;
    }
    function setEdge(c, i0, j0, i1, j1) {
      c.i0 = i0; c.j0 = j0; c.i1 = i1; c.j1 = j1; c.ax = XS[i0]; c.az = ZS[j0]; c.dx = Math.sign(i1 - i0); c.dz = Math.sign(j1 - j0); c.len = Math.abs(XS[i1] - XS[i0]) + Math.abs(ZS[j1] - ZS[j0]);
      c.sig = C.hasSignal(i1, j1); c.axis = c.dz !== 0 ? 0 : 1; pickNext(c);
    }
    function place(c) { const rx = -c.dz, rz = c.dx; c.x = c.ax + c.dx * c.s + rx * c.lat; c.z = c.az + c.dz * c.s + rz * c.lat; c.yaw = Math.atan2(c.dx, c.dz); }
    T.reset = function (n, avoid) {
      T.cars.length = 0; T.obstacles.length = 0; T.closed = null; for (const m of meshes) for (const x of m) x.count = 0;
      const col = new THREE.Color(), cnt = [0, 0, 0];
      let guard = 0;
      while (T.cars.length < Math.min(n, MAX) && guard++ < 2000) {
        const hor = Math.random() < 0.5, i0 = (Math.random() * (hor ? 6 : 7)) | 0, j0 = (Math.random() * (hor ? 6 : 5)) | 0, fw = Math.random() < 0.5;
        const a = hor ? [i0, j0, i0 + 1, j0] : [i0, j0, i0, j0 + 1], e = fw ? a : [a[2], a[3], a[0], a[1]];
        const c = { on: true, mode: 0, v: 0, lat: LANE, latT: LANE, s: 0, yieldT: 0, bumped: 0, style: Math.random() < 0.5 ? 0 : Math.random() < 0.7 ? 1 : 2, tt: 0, r: 1.05 };
        setEdge(c, e[0], e[1], e[2], e[3]); c.s = 14 + Math.random() * (c.len - 30); place(c);
        if (avoid && Math.hypot(c.x - avoid[0], c.z - avoid[1]) < 55) continue;
        if (T.cars.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 13)) continue;
        c.v = 8 + Math.random() * 4; c.idx = cnt[c.style]++; col.copy(U.col(COLORS[(Math.random() * COLORS.length) | 0])); meshes[c.style][0].setColorAt(c.idx, col);
        T.cars.push(c);
      }
      for (let k = 0; k < 3; k++) { for (const x of meshes[k]) x.count = cnt[k]; if (meshes[k][0].instanceColor) meshes[k][0].instanceColor.needsUpdate = true; }
    };
    T.close = function (i0, j0, i1, j1) { T.closed = [i0, j0, i1, j1]; for (const c of T.cars) if (!isClosed(c.i0, c.j0, c.i1, c.j1) && isClosed(c.i1, c.j1, c.ni, c.nj)) pickNext(c); };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    // truck: Fahrzeug des Spielers (oder null)
    T.update = function (dt, truck) {
      T.time += dt; const t = T.time, cars = T.cars;
      lampMat.color.setScalar(0.85 + G.u.uNight.value * 3.5); beamMat.opacity = G.u.uNight.value * 0.16; for (const ms of meshes) ms[6].visible = G.u.uNight.value > 0.2;
      const emg = truck && truck.blue && truck.siren, tx = truck ? truck.x : 0, tz = truck ? truck.z : 0, ts = truck ? Math.sin(truck.yaw) : 0, tc = truck ? Math.cos(truck.yaw) : 1, tsp = truck ? Math.abs(truck.v) : 0;
      for (const c of cars) {
        if (c.bumped > 0) { c.bumped -= dt; c.v = 0; }
        let gap = 1e9, yieldNow = false;
        if (c.mode === 0) {
          const rem = c.len - STOP - c.s;
          // Ampel
          if (c.sig && rem > -1) { const st = C.signal(c.i1, c.j1, c.axis, t); if (st === 2 || (st === 1 && rem > 7)) gap = Math.min(gap, rem + 2.5); }
          // Vordermann auf derselben Strecke oder gerade beim Abbiegen
          for (const o of cars) {
            if (o === c) continue;
            if (o.mode === 0 && o.i0 === c.i0 && o.j0 === c.j0 && o.i1 === c.i1 && o.j1 === c.j1 && o.s > c.s) gap = Math.min(gap, o.s - c.s - 5.2);
            else if (o.mode === 1 && o.fi === c.i0 && o.fj === c.j0 && o.i0 === c.i1 && o.j0 === c.j1) gap = Math.min(gap, c.len - EDGE - c.s + o.tt * 8 - 5.2);
            else if (o.mode === 0 && o.i0 === c.i1 && o.j0 === c.j1 && o.i1 === c.ni && o.j1 === c.nj && o.s < 17) gap = Math.min(gap, c.len - c.s + o.s - 5.5 + 4);
          }
          // Linksabbieger lassen den Gegenverkehr durch
          if (c.turn === 1 && rem < 8 && rem > -1.5) for (const o of cars) { if (o === c || o.turn === 1) continue; if ((o.mode === 0 && o.i1 === c.i1 && o.j1 === c.j1 && o.dx === -c.dx && o.dz === -c.dz && o.len - o.s < 34 && !(o.v < 0.3 && o.len - o.s > STOP - 1)) || (o.mode === 1 && o.i0 === c.i1 && o.j0 === c.j1 && (o.fi !== c.i0 || o.fj !== c.j0))) { gap = Math.min(gap, Math.max(0, rem) + 2.5); break; } }
          // Hindernisse auf der eigenen Spur: Einsatzfahrzeug, Unfallstelle
          const ob = (ox, oz, rad) => { const ah = (ox - c.x) * c.dx + (oz - c.z) * c.dz, side = Math.abs((ox - c.x) * -c.dz + (oz - c.z) * c.dx); if (ah > 0 && ah < 40 && side < rad + 1.0) gap = Math.min(gap, ah - rad - 3.2); };
          if (truck && (tsp < 2 || !emg)) ob(tx, tz, 3.6);
          for (const o of T.obstacles) ob(o[0], o[1], o[2]);
          if (emg) {
            const rx = c.x - tx, rz = c.z - tz, ah = rx * ts + rz * tc, side = Math.abs(rx * tc - rz * ts), par = Math.abs(c.dx * ts + c.dz * tc);
            if (par > 0.7) { if (ah > -8 && ah < 75 && side < 10) yieldNow = true; }
            else { const nx = XS[c.i1] - tx, nz = ZS[c.j1] - tz, na = nx * ts + nz * tc; if (na > -6 && na < 60 && Math.abs(nx * tc - nz * ts) < 12 && rem > -1) gap = Math.min(gap, rem + 2.5); }
          }
        }
        if (yieldNow) c.yieldT = 2.2; else c.yieldT -= dt;
        const yl = c.yieldT > 0; c.latT = yl ? 3.1 : LANE; if (yl) gap = Math.min(gap, c.mode === 0 ? 0 : 1e9);
        c.lat = U.damp(c.lat, c.latT, yl ? 2.5 : 1.2, dt);
        const vt = Math.min(c.mode === 1 ? 5.5 : 12.5, gap < 1e8 ? Math.sqrt(Math.max(0, 2 * 2.6 * (gap - 2.5))) : 99);
        c.v += U.clamp(vt - c.v, -7 * dt, 1.9 * dt); if (c.v < 0.02 && vt === 0) c.v = 0;
        if (c.mode === 0) {
          c.s += c.v * dt;
          if (c.s >= c.len - EDGE) {
            // Bogen über die Kreuzung zur nächsten Strecke
            const rx = -c.dz, rz = c.dx; c.p0x = c.ax + c.dx * (c.len - EDGE) + rx * LANE; c.p0z = c.az + c.dz * (c.len - EDGE) + rz * LANE;
            const d0x = c.dx, d0z = c.dz, fi = c.i0, fj = c.j0; c.lturn = c.turn; setEdge(c, c.i1, c.j1, c.ni, c.nj); c.fi = fi; c.fj = fj;
            const r2x = -c.dz, r2z = c.dx; c.p2x = c.ax + c.dx * EDGE + r2x * LANE; c.p2z = c.az + c.dz * EDGE + r2z * LANE;
            const k = (c.p2x - c.p0x) * d0x + (c.p2z - c.p0z) * d0z, straight = d0x === c.dx && d0z === c.dz;
            c.p1x = c.p0x + d0x * (straight ? k / 2 : k); c.p1z = c.p0z + d0z * (straight ? k / 2 : k);
            c.tl = Math.hypot(c.p1x - c.p0x, c.p1z - c.p0z) + Math.hypot(c.p2x - c.p1x, c.p2z - c.p1z); c.tt = 0; c.mode = 1; c.lat = LANE;
          } else place(c);
        }
        if (c.mode === 1) {
          c.tt += (c.v * dt) / c.tl; const u = Math.min(1, c.tt), a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u;
          c.x = a * c.p0x + b * c.p1x + d * c.p2x; c.z = a * c.p0z + b * c.p1z + d * c.p2z;
          const gx = 2 * (1 - u) * (c.p1x - c.p0x) + 2 * u * (c.p2x - c.p1x), gz = 2 * (1 - u) * (c.p1z - c.p0z) + 2 * u * (c.p2z - c.p1z); c.yaw = Math.atan2(gx, gz);
          if (u >= 1) { c.mode = 0; c.s = EDGE; c.lat = LANE; place(c); }
        }
        e.set(0, c.yaw, 0); q.setFromEuler(e); m4.compose(p.set(c.x, C.h(c.x, c.z), c.z), q, one);
        const ms = meshes[c.style]; for (const x of ms) x.setMatrixAt(c.idx, m4);
        const dv = (c.v - (c.pv == null ? c.v : c.pv)) / dt; c.pv = c.v; c.bk = dv < -0.6 || c.v < 0.15 ? 0.25 : (c.bk || 0) - dt; const tn = c.mode === 1 ? c.lturn : c.len - c.s < 34 ? c.turn : 0, on = (t + c.idx * 0.13) % 0.8 < 0.42; if (c.mode === 0) c.lturn = c.turn;
        ms[3].setColorAt(c.idx, BR[c.bk > 0 ? 1 : 0]); ms[4].setColorAt(c.idx, BL[(tn > 0 || c.yieldT > 0 && false) && on ? 1 : 0]); ms[5].setColorAt(c.idx, BL[(tn < 0 || c.yieldT > 0) && on ? 1 : 0]);
      }
      for (const ms of meshes) for (const x of ms) if (x.count) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor && x !== ms[0]) x.instanceColor.needsUpdate = true; }
    };
    return T;
  }
  FW.Traffic = { create, wreck, parked };
})();
