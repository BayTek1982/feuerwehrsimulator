/* Feuerwehr-Simulator – Stadtverkehr: Autos fahren rechts, halten an roten Ampeln, bilden bei Blaulicht und Horn eine Gasse */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U, G = FW.Gfx;
  const MAX = 36, LANE = 2.0, EDGE = 9, STOP = 11.4;
  const COLORS = [0xd8dadc, 0x1c1e22, 0x8a9096, 0x2b3f5c, 0x7a1f1f, 0xb9b3a4, 0x35506e, 0x4a4d52, 0xe8e6e0, 0x5a6b4c, 0x9a4a22, 0x23272c];
  // Umriss von der Seite (x = Länge, y = Höhe), Dach-Umriss für die Scheiben
  const STYLES = [
    { len: 4.4, w: 1.74, hull: [[-2.15, 0.28], [2.12, 0.28], [2.2, 0.6], [1.95, 0.8], [1.35, 0.86], [-1.5, 0.9], [-2.2, 0.86], [-2.24, 0.5]], top: [[1.3, 0.86], [0.55, 1.36], [-0.75, 1.38], [-1.55, 0.9]], roof: [0.55, -0.75, 1.38] },
    { len: 4.3, w: 1.8, hull: [[-2.1, 0.32], [2.08, 0.32], [2.15, 0.7], [1.9, 0.95], [1.25, 1.0], [-2.05, 1.02], [-2.14, 0.6]], top: [[1.2, 1.0], [0.6, 1.56], [-1.75, 1.58], [-2.02, 1.02]], roof: [0.6, -1.75, 1.58] },
    { len: 5.0, w: 1.9, hull: [[-2.45, 0.34], [2.4, 0.34], [2.48, 0.8], [2.3, 1.1], [1.75, 1.16], [-2.42, 1.16], [-2.48, 0.6]], top: [[1.7, 1.16], [1.3, 1.9], [-2.38, 1.92], [-2.42, 1.16]], roof: [1.3, -2.38, 1.92], van: true },
  ];
  const toZ = (g) => g.rotateY(-Math.PI / 2);
  let GEO = null;
  function geos() {
    if (GEO) return GEO;
    GEO = STYLES.map((S) => {
      const w = S.w, hull = [toZ(U.extrude(S.hull, w, 0.1, 2))], rest = [], lamps = [];
      const [rf, rr, ry] = S.roof;
      hull.push(U.box(w - 0.14, 0.06, rf - rr + 0.1, 0, ry, (rf + rr) / 2));
      for (const s of [-1, 1]) {
        const t = S.top, x = s * (w / 2 - 0.09);
        hull.push(U.beam(x, t[0][1], t[0][0], x, t[1][1], t[1][0], 0.07), U.beam(x, t[2][1], t[2][0], x, t[3][1], t[3][0], 0.08));
        if (!S.van) hull.push(U.box(0.07, ry - t[0][1], 0.09, x, (ry + t[0][1]) / 2, (rf + rr) / 2 - 0.1));
        else hull.push(U.box(0.05, ry - t[0][1], rf - rr - 1.3, x, (ry + t[0][1]) / 2, (rr + rf) / 2 - 0.62));
        for (const z of [S.len / 2 - 0.85, -S.len / 2 + 0.8]) rest.push(U.tint(U.cyl(0.33, 0.22, s * (w / 2 - 0.1), 0.33, z, 'x', 16), 0x0c0d0e), U.tint(U.cyl(0.19, 0.24, s * (w / 2 - 0.1), 0.33, z, 'x', 12), 0x8a8f95));
        lamps.push(U.tint(U.box(0.34, 0.12, 0.05, s * (w / 2 - 0.3), 0.66, S.len / 2 - 0.03), 0xfff0d0), U.tint(U.box(0.3, 0.11, 0.05, s * (w / 2 - 0.28), S.van ? 0.95 : 0.76, -S.len / 2 - 0.0), 0xff1505));
        lamps[lamps.length - 1].userData.col = new THREE.Color(1, 0.05, 0.02); lamps[lamps.length - 2].userData.col = new THREE.Color(1, 0.92, 0.75);
      }
      rest.push(U.tint(toZ(U.extrude(S.top.map((p) => [p[0], p[1] + 0.004]), w - 0.1, 0.02, 1)), 0x0b1016));
      rest.push(U.tint(U.box(w - 0.3, 0.14, 0.06, 0, 0.42, S.len / 2 + 0.0), 0x101113), U.tint(U.box(w - 0.2, 0.16, 0.3, 0, 0.3, 0), 0x0c0d0e));
      return { hull: U.merge(hull.map((g) => U.crease(g, 35))), rest: U.merge(rest.map((g) => U.crease(g, 40)), true), lamps: U.merge(lamps, true), S };
    });
    return GEO;
  }
  let restMat = null, lampMat = null;
  function mats() {
    if (!restMat) { restMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.3, envMapIntensity: 1.3 }); lampMat = new THREE.MeshBasicMaterial({ vertexColors: true }); }
  }
  // ausgebranntes / brennendes Auto als Gegenstand
  function wreck(color) {
    mats(); const g = geos()[0], pm = G.mat.carPaint.clone(), rm = restMat.clone(); pm.color = U.col(color);
    const o = new THREE.Group(), a = new THREE.Mesh(g.hull, pm), b = new THREE.Mesh(g.rest, rm); a.castShadow = b.castShadow = true; o.add(a, b);
    return { obj: o, mats: [pm, rm] };
  }

  function create(scene, C) {
    mats();
    const T = { cars: [], obstacles: [], time: 0, honk: null }, XS = C.XS, ZS = C.ZS, gs = geos();
    const meshes = gs.map((g) => { const pm = G.mat.carPaint.clone(); const a = new THREE.InstancedMesh(g.hull, pm, MAX), b = new THREE.InstancedMesh(g.rest, restMat, MAX), c = new THREE.InstancedMesh(g.lamps, lampMat, MAX); for (const m of [a, b, c]) { m.frustumCulled = false; m.count = 0; scene.add(m); } a.castShadow = b.castShadow = true; a.receiveShadow = true; return [a, b, c]; });
    const exists = (i, j) => i >= 0 && i < 7 && j >= 0 && j < 6;
    function pickNext(c) {
      const di = c.i1 - c.i0, dj = c.j1 - c.j0, opts = [];
      const st = [c.i1 + di, c.j1 + dj], rt = [c.i1 - dj, c.j1 + di], lt = [c.i1 + dj, c.j1 - di];        // rechts von (di,dj) ist (−dj, di)
      if (exists(st[0], st[1])) opts.push(st, st, st); if (exists(rt[0], rt[1])) opts.push(rt, rt);
      if (!opts.length && exists(lt[0], lt[1])) opts.push(lt);
      if (!opts.length) opts.push([c.i0, c.j0]);
      const o = opts[(Math.random() * opts.length) | 0]; c.ni = o[0]; c.nj = o[1];
    }
    function setEdge(c, i0, j0, i1, j1) {
      c.i0 = i0; c.j0 = j0; c.i1 = i1; c.j1 = j1; c.ax = XS[i0]; c.az = ZS[j0]; c.dx = Math.sign(i1 - i0); c.dz = Math.sign(j1 - j0); c.len = Math.abs(XS[i1] - XS[i0]) + Math.abs(ZS[j1] - ZS[j0]);
      c.sig = C.hasSignal(i1, j1); c.axis = c.dz !== 0 ? 0 : 1; pickNext(c);
    }
    function place(c) { const rx = -c.dz, rz = c.dx; c.x = c.ax + c.dx * c.s + rx * c.lat; c.z = c.az + c.dz * c.s + rz * c.lat; c.yaw = Math.atan2(c.dx, c.dz); }
    T.reset = function (n, avoid) {
      T.cars.length = 0; T.obstacles.length = 0; for (const m of meshes) for (const x of m) x.count = 0;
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
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    // truck: Fahrzeug des Spielers (oder null)
    T.update = function (dt, truck) {
      T.time += dt; const t = T.time, cars = T.cars;
      lampMat.color.setScalar(0.5 + G.u.uNight.value * 3.5);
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
        const yl = c.yieldT > 0; c.latT = yl ? 3.45 : LANE; if (yl) gap = Math.min(gap, c.mode === 0 ? 0 : 1e9);
        c.lat = U.damp(c.lat, c.latT, yl ? 2.5 : 1.2, dt);
        const vt = Math.min(c.mode === 1 ? 5.5 : 12.5, gap < 1e8 ? Math.sqrt(Math.max(0, 2 * 2.6 * (gap - 2.5))) : 99);
        c.v += U.clamp(vt - c.v, -7 * dt, 1.9 * dt); if (c.v < 0.02 && vt === 0) c.v = 0;
        if (c.mode === 0) {
          c.s += c.v * dt;
          if (c.s >= c.len - EDGE) {
            // Bogen über die Kreuzung zur nächsten Strecke
            const rx = -c.dz, rz = c.dx; c.p0x = c.ax + c.dx * (c.len - EDGE) + rx * LANE; c.p0z = c.az + c.dz * (c.len - EDGE) + rz * LANE;
            const d0x = c.dx, d0z = c.dz, fi = c.i0, fj = c.j0; setEdge(c, c.i1, c.j1, c.ni, c.nj); c.fi = fi; c.fj = fj;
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
        const ms = meshes[c.style]; ms[0].setMatrixAt(c.idx, m4); ms[1].setMatrixAt(c.idx, m4); ms[2].setMatrixAt(c.idx, m4);
      }
      for (const ms of meshes) for (const x of ms) if (x.count) x.instanceMatrix.needsUpdate = true;
    };
    return T;
  }
  FW.Traffic = { create, wreck };
})();
