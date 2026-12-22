/* Feuerwehr-Simulator – Leben in der Stadt: Fassaden-Teile, Straßen-Details, Markt, Fußgänger, eigene Kollegen, Polizei und Rettungswagen, Absperrung */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U, G = FW.Gfx, T = (g, c) => U.tint(g, c);
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.85 }, o));

  // Fernes weglassen: hält je Teil nur die Stücke in Kamera-Nähe in der Zeichenliste
  const cull = [];
  function nearOnly(m, dist, minD) { const n = m.count, src = m.instanceMatrix.array.slice(), sc = m.instanceColor ? m.instanceColor.array.slice() : null; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cull.push({ m, n, src, sc, d2: dist * dist, m2: (minD || 0) * (minD || 0) }); return m; }
  let cX = 1e9, cZ = 1e9;
  function cullUpdate(x, z) {
    if (Math.hypot(x - cX, z - cZ) < 5) return; cX = x; cZ = z;
    for (const c of cull) { const A = c.m.instanceMatrix.array, B = c.sc ? c.m.instanceColor.array : null; let k = 0; for (let i = 0; i < c.n; i++) { const o = i * 16, dx = c.src[o + 12] - x, dz = c.src[o + 14] - z, d = dx * dx + dz * dz; if (d > c.d2 || d < c.m2) continue; for (let j = 0; j < 16; j++) A[k * 16 + j] = c.src[o + j]; if (B) { B[k * 3] = c.sc[i * 3]; B[k * 3 + 1] = c.sc[i * 3 + 1]; B[k * 3 + 2] = c.sc[i * 3 + 2]; } k++; } c.m.count = k; c.m.instanceMatrix.needsUpdate = true; if (B) c.m.instanceColor.needsUpdate = true; }
  }
  // ---------- feste Einzelteile (je ein Zeichenaufruf) ----------
  function city(root, C, D) {
    const out = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color(), r = U.rng(12);
    function inst(geo, mat, list, o) {
      o = o || {}; if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = !!o.cast; m.receiveShadow = true; m.frustumCulled = false; if (o.order) m.renderOrder = o.order;
      list.forEach((l, i) => { e.set(0, l[3] || 0, 0); q.setFromEuler(e); m4.compose(p.set(l[0], l[1], l[2]), q, one); m.setMatrixAt(i, m4); if (o.color) m.setColorAt(i, o.color(l, col)); });
      root.add(m); out.push({ mesh: m, min: o.min || 0 }); nearOnly(m, o.far || 170); return m;
    }
    // Fensterrahmen: Bank, Sturz, Laibung – stehen vor, dadurch wirkt die Scheibe vertieft (Außenseite = +z)
    inst(U.merge([U.box(1.56, 0.07, 0.24, 0, -0.875, 0.1), U.box(1.44, 0.13, 0.13, 0, 0.885, 0.05), U.box(0.1, 1.7, 0.11, -0.67, 0, 0.045), U.box(0.1, 1.7, 0.11, 0.67, 0, 0.045)]), new THREE.MeshStandardMaterial({ roughness: 0.85 }), D.trims, { min: 1, far: 105, color: (l, c) => c.setRGB(l[4][0], l[4][1], l[4][2]) });
    // Balkone mit Geländer
    const bp = [T(U.box(2.5, 0.14, 1.25, 0, -1.5, 0.62), 0xb9b5ac), T(U.box(2.5, 0.05, 0.06, 0, -0.42, 1.2), 0x3a3e43), T(U.box(0.05, 0.05, 1.2, -1.22, -0.42, 0.6), 0x3a3e43), T(U.box(0.05, 0.05, 1.2, 1.22, -0.42, 0.6), 0x3a3e43)];
    for (let k = 0; k <= 16; k++) bp.push(T(U.box(0.022, 1.0, 0.022, -1.22 + k * 0.1525, -0.93, 1.2), 0x3a3e43)); for (const s of [-1.22, 1.22]) for (let k = 1; k < 8; k++) bp.push(T(U.box(0.022, 1.0, 0.022, s, -0.93, k * 0.15), 0x3a3e43));
    bp.push(T(U.rbox(0.9, 0.2, 0.2, 0.03, -0.6, -0.52, 1.3), 0x7a4a34)); for (let k = 0; k < 7; k++) bp.push(T(U.xf(new THREE.IcosahedronGeometry(0.12, 0), -0.95 + k * 0.12, -0.36 + (k % 2) * 0.05, 1.3), k % 3 ? 0x4a7a34 : 0xc23a4a));
    inst(U.merge(bp, true), std(), D.balc, { cast: true });
    // Haustür mit Stufe, Vordach, Klingelbrett
    const dT = G.label(128, 256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#e8e8e8'; g.fillRect(8, 60, 112, 190); g.fillStyle = '#1b242c'; g.fillRect(12, 8, 104, 40); g.fillRect(28, 76, 72, 88); g.fillStyle = '#c8c8c8'; g.fillRect(24, 180, 80, 58); g.fillStyle = '#d8b050'; g.fillRect(102, 156, 8, 26); });
    inst(new THREE.BoxGeometry(1.42, 2.85, 0.1).translate(0, 1.55, 0.06), new THREE.MeshStandardMaterial({ map: dT, roughness: 0.55 }), D.doors, { color: (l, c) => c.copy(U.col([0x6b3a24, 0x2c4a3a, 0x2f3d55, 0x8a8478][(l[4] * 4) | 0])) });
    inst(U.merge([T(U.box(1.9, 0.16, 0.7, 0, 0.16, 0.35), 0xa8a49b), T(U.box(2.0, 0.1, 1.0, 0, 3.1, 0.5), 0x54585d), T(U.box(0.18, 0.3, 0.04, 0.92, 1.5, 0.03), 0xb9bdc2), T(U.box(0.14, 2.95, 0.14, -0.8, 1.5, 0.05), 0xd8d4cb), T(U.box(0.14, 2.95, 0.14, 0.8, 1.5, 0.05), 0xd8d4cb)], true), std(), D.doors, {});
    // Markisen und Blumenkästen
    const aT = G.label(256, 64, (g) => { for (let x = 0; x < 256; x += 32) { g.fillStyle = x % 64 ? '#f1ede4' : '#ffffff'; g.fillRect(x, 0, 32, 64); if (!(x % 64)) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x, 0, 32, 64); } } });
    inst(U.merge([U.xf(new THREE.BoxGeometry(5.5, 0.03, 1.5), 0, -0.24, 0.7, 0.34, 0, 0), U.box(5.5, 0.2, 0.02, 0, -0.58, 1.4)]), new THREE.MeshStandardMaterial({ map: aT, roughness: 0.9, side: THREE.DoubleSide }), D.awn, { cast: true, color: (l, c) => c.copy(U.col([0xb8443a, 0x3a6a4a, 0x3a5a86, 0xc09040][(l[4] * 4) | 0])) });
    const fp = [T(U.box(1.1, 0.16, 0.2, 0, 0, 0), 0x6a4a36)]; for (let k = 0; k < 9; k++) fp.push(T(U.xf(new THREE.IcosahedronGeometry(0.1, 0), -0.48 + k * 0.12, 0.12 + (k % 2) * 0.05, 0), k % 3 ? 0x4a7a34 : [0xc23a4a, 0xe0b030, 0xd070a0][(k / 3) | 0])); inst(U.merge(fp, true), std(), D.flow, { min: 1, far: 80 });

    // ---------- Fahrbahn: Gullydeckel, Flicken, Risse, Pfeile ----------
    const flat = (tex, w, h, list, o) => inst(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial(Object.assign({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, o)), list, { order: 1 });
    const spots = (n, lat, turn) => { const l = []; for (let k = 0; k < n; k++) { const hor = r() < 0.5, i = (r() * (hor ? 6 : 7)) | 0, j = (r() * (hor ? 6 : 5)) | 0, t = 0.14 + r() * 0.72, o = lat(); l.push(hor ? [U.lerp(C.XS[i], C.XS[i + 1], t), 0.008, C.ZS[j] + o, turn + Math.PI / 2] : [C.XS[i] + o, 0.008, U.lerp(C.ZS[j], C.ZS[j + 1], t), turn]); } return l; };
    flat(G.label(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#26282b'; g.beginPath(); g.arc(64, 64, 62, 0, 6.3); g.fill(); g.fillStyle = '#55585c'; g.beginPath(); g.arc(64, 64, 55, 0, 6.3); g.fill(); g.fillStyle = '#3a3d40'; for (let y = 18; y < 116; y += 13) for (let x = 18; x < 116; x += 13) if (Math.hypot(x - 60, y - 60) < 44) g.fillRect(x, y, 7, 7); }, true), 0.75, 0.75, spots(95, () => (r() < 0.5 ? 1.9 : -1.9), 0), { roughness: 0.5, metalness: 0.5 });
    flat(G.label(128, 256, (g) => { g.clearRect(0, 0, 128, 256); g.fillStyle = 'rgba(38,38,41,.72)'; g.fillRect(6, 6, 116, 244); g.strokeStyle = 'rgba(14,14,15,.95)'; g.lineWidth = 5; g.strokeRect(6, 6, 116, 244); }, true), 1.7, 4.2, spots(70, () => (r() < 0.5 ? 1.8 : -1.8), 0));
    flat(G.label(256, 256, (g) => { g.clearRect(0, 0, 256, 256); const q2 = U.rng(4); g.lineCap = 'round'; for (let k = 0; k < 5; k++) { let x = q2() * 256, y = 0; g.strokeStyle = 'rgba(16,16,17,.85)'; g.lineWidth = 2 + q2() * 4; g.beginPath(); g.moveTo(x, y); while (y < 256) { y += 8 + q2() * 14; x += (q2() - 0.5) * 26; g.lineTo(x, y); } g.stroke(); } }, true), 3.4, 6.5, spots(80, () => (r() - 0.5) * 3, 0));
    const gl = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) for (const s of [-1, 1]) gl.push([C.XS[i] + s * 3.72, 0.009, U.lerp(C.ZS[j], C.ZS[j + 1], 0.3 + 0.2 * s), 0]); for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) gl.push([U.lerp(C.XS[i], C.XS[i + 1], 0.3 + 0.2 * s), 0.009, C.ZS[j] + s * 3.72, Math.PI / 2]);
    flat(G.label(64, 96, (g) => { g.fillStyle = '#2c2f32'; g.fillRect(0, 0, 64, 96); for (let y = 8; y < 92; y += 12) { g.fillStyle = '#060607'; g.fillRect(8, y, 48, 6); } }), 0.42, 0.6, gl, { transparent: false, roughness: 0.5, metalness: 0.5 });
    const ar = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) if (C.hasSignal(i, j)) { if (j > 0) ar.push([C.XS[i] - 2, 0.013, C.ZS[j] - 17, Math.PI]); if (j < 5) ar.push([C.XS[i] + 2, 0.013, C.ZS[j] + 17, 0]); if (i > 0) ar.push([C.XS[i] - 17, 0.013, C.ZS[j] + 2, -Math.PI / 2]); if (i < 6) ar.push([C.XS[i] + 17, 0.013, C.ZS[j] - 2, Math.PI / 2]); }
    flat(G.label(128, 384, (g) => { g.clearRect(0, 0, 128, 384); g.fillStyle = '#e6e6e0'; g.fillRect(56, 90, 16, 290); g.beginPath(); g.moveTo(64, 4); g.lineTo(88, 100); g.lineTo(40, 100); g.fill(); g.fillRect(64, 220, 34, 14); g.beginPath(); g.moveTo(126, 227); g.lineTo(94, 200); g.lineTo(94, 254); g.fill(); }, true), 1.1, 3.6, ar, { roughness: 0.7 });

    // ---------- Schilder: Straßennamen, Vorfahrt / Parken ----------
    const names = C.NX.concat(C.NZ), NT = G.label(512, 64 * names.length, (g, w) => { names.forEach((n, i) => { const y = i * 64; g.fillStyle = '#1e4a94'; g.fillRect(0, y, w, 64); g.strokeStyle = '#f2f2ee'; g.lineWidth = 4; g.strokeRect(5, y + 5, w - 10, 54); g.fillStyle = '#f7f7f3'; g.font = '700 36px "Barlow Condensed", "Arial Narrow", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, y + 34); }); });
    const B = new FW.World.Batch(), post = [], nq = (x, z, ax, idx, y) => { const v1 = 1 - idx / names.length, v0 = 1 - (idx + 1) / names.length, h = 0.62; if (ax) { B.quad(x - h, y, z + 0.012, x + h, y, z + 0.012, x + h, y + 0.2, z + 0.012, x - h, y + 0.2, z + 0.012, 0, v0, 1, v1); B.quad(x + h, y, z - 0.012, x - h, y, z - 0.012, x - h, y + 0.2, z - 0.012, x + h, y + 0.2, z - 0.012, 0, v0, 1, v1); } else { B.quad(x + 0.012, y, z + h, x + 0.012, y, z - h, x + 0.012, y + 0.2, z - h, x + 0.012, y + 0.2, z + h, 0, v0, 1, v1); B.quad(x - 0.012, y, z - h, x - 0.012, y, z + h, x - 0.012, y + 0.2, z + h, x - 0.012, y + 0.2, z - h, 0, v0, 1, v1); } };
    for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) { const x = C.XS[i] + 6.7, z = C.ZS[j] + 6.7; post.push([x, 0.12, z, 0]); nq(x, z, true, 7 + j, 2.75); nq(x, z, false, i, 2.52); }
    root.add(B.mesh(new THREE.MeshStandardMaterial({ map: NT, roughness: 0.4 }), { cast: false })); inst(U.cyl(0.035, 2.95, 0, 1.45, 0, 'y', 8), new THREE.MeshStandardMaterial({ color: U.col(0x8b9096), roughness: 0.4, metalness: 0.7 }), post, { cast: true });

    // ---------- Bänke, Marktstände, Brunnen, Hof ----------
    const be = []; for (const x of [-0.7, 0.7]) be.push(T(U.box(0.06, 0.44, 0.42, x, 0.22, 0), 0x2c3034), T(U.box(0.06, 0.45, 0.05, x, 0.65, -0.2), 0x2c3034)); for (let k = 0; k < 4; k++) be.push(T(U.box(1.7, 0.035, 0.09, 0, 0.46, -0.15 + k * 0.11), 0x9a6a3c)); for (let k = 0; k < 3; k++) be.push(T(U.box(1.7, 0.09, 0.03, 0, 0.6 + k * 0.12, -0.2 - k * 0.012), 0x9a6a3c));
    inst(U.merge(be, true), std(), C.benches.map((b) => [b[0], 0.13, b[1], b[2]]), { cast: true });
    const st = [T(U.box(2.6, 0.9, 1.1, 0, 0.45, 0.5), 0x8a6a46), T(U.box(2.7, 0.05, 1.25, 0, 0.93, 0.5), 0xc8b48a)]; for (const x of [-1.3, 1.3]) for (const z of [-1.1, 1.2]) st.push(T(U.box(0.06, 2.4, 0.06, x, 1.2, z), 0xb9bdc2)); const fr = [0xc83a2a, 0xe08a20, 0x6a9a3a, 0xe0c040, 0x7a3a6a]; for (let k = 0; k < 40; k++) st.push(T(U.xf(new THREE.IcosahedronGeometry(0.075, 0), -1.15 + (k % 10) * 0.255, 1.02 + (k % 3) * 0.02, 0.1 + ((k / 10) | 0) * 0.26), fr[((k % 10) / 2) | 0]));
    const sl = C.stalls.map((s) => [s[0], 0.12, s[1], Math.atan2(s[0] + 55, s[1]) + Math.PI, s[2]]); inst(U.merge(st, true), std(), sl, { cast: true });
    inst(U.merge([U.xf(new THREE.BoxGeometry(3.1, 0.04, 1.75), 0, 2.62, 0.78, 0.3, 0, 0), U.xf(new THREE.BoxGeometry(3.1, 0.04, 1.75), 0, 2.62, -0.78, -0.3, 0, 0)]), new THREE.MeshStandardMaterial({ map: aT, roughness: 0.9 }), sl, { cast: true, color: (l, c) => c.copy(U.col([0xc0443a, 0x3a7a4a, 0x3a5a96, 0xd0a040, 0xd8d4c8][l[4] % 5])) });
    const fo = U.mesh([T(new THREE.LatheGeometry([[0.01, 0.05], [3.0, 0.05], [3.0, 0.45], [3.05, 0.55], [3.35, 0.55], [3.4, 0.4], [3.4, 0]].reverse().map((v) => new THREE.Vector2(v[0], v[1])), 36), 0xb0aca2), T(new THREE.LatheGeometry([[0.3, 0], [0.22, 0.8], [0.2, 1.5], [1.0, 1.75], [1.05, 1.85], [0.01, 1.8]].map((v) => new THREE.Vector2(v[0], v[1])), 24), 0xb0aca2)], G.mat.concrete); fo.position.set(C.fountain[0], 0.12, C.fountain[1]); root.add(fo);
    const wa = new THREE.Mesh(new THREE.CircleGeometry(3.0, 36).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c1c22, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.6 })); wa.position.set(C.fountain[0], 0.55, C.fountain[1]); root.add(wa);
    for (const [y, c] of [[1.42, 0x3a6a8a], [4.02, 0xa0483a]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(6.1, 2.55, 2.45), new THREE.MeshStandardMaterial({ map: G.tSheet(), color: U.col(c), roughness: 0.6, metalness: 0.3 })); m.position.set(-164, y, -138); m.castShadow = m.receiveShadow = true; root.add(m); }
    for (const m of FW.Traffic.parked(root, C, C.parked)) { out.push({ mesh: m, min: 0 }); nearOnly(m, 130); }
    return out;
  }

  // ---------- bewegliches Leben ----------
  function create(scene, C) {
    const L = { cars: [], active: false, peds: [], helpers: [] }, N = 46, NST = 16, rnd = Math.random;
    // Fußgänger: ein Körper aus sechs Teilen, jedes Teil ein Zeichenaufruf
    const R = FW.Model.bodyParts(false, 0xffffff, 0xffffff, 0xffffff, 0x4a3420, true), mat = std({ roughness: 0.85 }), mg = (l) => U.merge(l.map((g) => U.crease(g, 70)), true), fore = U.merge(R.fore.map((g) => U.crease(g, 70)), true); fore.rotateX(-0.35).translate(0, -0.29, 0);
    const armG = U.merge([mg(R.arm), fore], true), parts = [mg(R.torso), mg(R.head), mg(R.leg), mg(R.leg), armG, armG].map((g) => { const m = new THREE.InstancedMesh(g, mat, N); m.castShadow = g !== null; m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3); scene.add(m); return m; });
    const CL = [0x2f4a68, 0x8a3a34, 0x3f5a44, 0xb0a894, 0x23262b, 0xc0a040, 0x6a4a6a, 0xd8d6d0, 0x4a6a8a], LG = [0x23272e, 0x2c3a52, 0x5a5246, 0x17191c], SK = [0xe0b494, 0xc99872, 0x8a5e40, 0xd8a888], c3 = (h) => U.col(h);
    let maxP = N;
    function pathPos(P) { // Rundweg um einen Häuserblock
      const B = P.B, x0 = B.x0 - 0.45 - P.off, x1 = B.x1 + 0.45 + P.off, z0 = B.z0 - 0.45 - P.off, z1 = B.z1 + 0.45 + P.off, a = x1 - x0, b = z1 - z0, per = 2 * (a + b); let s = U.mod(P.s, per);
      if (s < a) { P.x = x0 + s; P.z = z0; P.yaw = Math.PI / 2; } else if ((s -= a) < b) { P.x = x1; P.z = z0 + s; P.yaw = 0; } else if ((s -= b) < a) { P.x = x1 - s; P.z = z1; P.yaw = -Math.PI / 2; } else { s -= a; P.x = x0; P.z = z1 - s; P.yaw = Math.PI; }
      if (P.dir < 0) P.yaw += Math.PI;
    }
    function spawn(P, cx, cz, min) { for (let t = 0; t < 25; t++) { P.B = C.blocks[(rnd() * C.blocks.length) | 0]; P.s = rnd() * 400; P.dir = rnd() < 0.5 ? 1 : -1; P.off = rnd() * 0.25; pathPos(P); const d = Math.hypot(P.x - cx, P.z - cz); if (d > min && d < 130 && !(P.B.station && P.z > -70)) break; } P.v = 1.05 + rnd() * 0.5; P.ph = rnd() * 6; P.stop = 0; P.fy = null; }
    for (let i = 0; i < N; i++) { const P = { still: i < NST }; if (P.still) { const s = C.stalls[i % C.stalls.length], a = Math.atan2(s[1], s[0] + 55) + (i % 2 ? 0.09 : -0.07), d = 17.2 + rnd() * 1.2; P.x = -55 + Math.cos(a) * d; P.z = Math.sin(a) * d; P.yaw = Math.atan2(s[0] - P.x, s[1] - P.z); P.ph = rnd() * 6; P.v = 0; } else spawn(P, -150, -60, 0); L.peds.push(P); const cl = c3(CL[(rnd() * CL.length) | 0]), lg = c3(LG[(rnd() * 4) | 0]), sk = c3(SK[(rnd() * 4) | 0]); parts[0].setColorAt(i, cl); parts[4].setColorAt(i, cl); parts[5].setColorAt(i, cl); parts[1].setColorAt(i, sk); parts[2].setColorAt(i, lg); parts[3].setColorAt(i, lg); P.k = 0.94 + rnd() * 0.12; }
    const mB = new THREE.Matrix4(), mL = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    function limb(m, i, x, y, rx) { mL.makeRotationX(rx); mL.setPosition(x, y, 0); mL.premultiply(mB); m.setMatrixAt(i, mL); }
    L.setQuality = (q) => { maxP = q >= 2 ? N : q === 1 ? 32 : 18; for (const p of parts) p.count = maxP; };

    // ---------- Polizei, Rettungswagen, Absperrung ----------
    const blue = [], mkCar = (style, color, txt, stripe, scale) => {
      const w = FW.Traffic.wreck(color, style), g = new THREE.Group(); g.add(w.obj); if (scale) w.obj.scale.set(1.08, 1.18, 1.12); const S = w.geo.S, hw = S.w / 2 * (scale ? 1.08 : 1) + 0.012, y = scale ? 1.1 : 0.7;
      for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(S.len * 0.56, 0.2), new THREE.MeshStandardMaterial({ color: U.col(stripe), roughness: 0.4 })); b.position.set(s * hw, y, -0.05); b.rotation.y = s * Math.PI / 2; g.add(b); const t = FW.Model.textDecal(txt, scale ? 2.3 : 1.3, 0.26, stripe === 0xd9e21f ? '#b0121a' : '#f5f5f0'); t.position.set(s * (hw + 0.012), scale ? 1.42 : y, scale ? -0.9 : -0.05); t.rotation.y = s * Math.PI / 2; g.add(t); }
      const lm = new THREE.Mesh(w.geo.lamps, new THREE.MeshBasicMaterial({ vertexColors: true })); if (scale) lm.scale.copy(w.obj.scale); g.add(lm);
      const ry = Math.max.apply(null, S.roof.map((p) => p[1])) * (scale ? 1.18 : 1), bm = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]; for (const s of [-1, 1]) { const b = new THREE.Mesh(U.rbox(0.5, 0.12, 0.26, 0.04, s * 0.3, ry + 0.08, scale ? 1.0 : -0.3), bm[s < 0 ? 0 : 1]); g.add(b); }
      g.visible = false; scene.add(g); g.traverse((x) => { if (x.isMesh && x.material !== bm[0]) x.castShadow = true; }); const c = { g, bm, on: false, x: 0, z: 0, yaw: 0, v: 0, u: 0, len: S.len }; L.cars.push(c); return c;
    };
    const pol = mkCar(1, 0xd8dce0, 'POLIZEI', 0x1f4fa8), rtw = mkCar(2, 0xf4f3ee, 'RETTUNGSDIENST', 0xd9e21f, true);
    const cone = U.merge([T(U.cyl(0.16, 0.62, 0, 0.35, 0, 'y', 14, 0.025), 0xe8531a), T(U.cyl(0.126, 0.13, 0, 0.36, 0, 'y', 14, 0.098), 0xf0f0ea), T(U.box(0.42, 0.04, 0.42, 0, 0.02, 0), 0x1a1c1e)], true), cones = new THREE.InstancedMesh(cone, std({ roughness: 0.6 }), 12); cones.castShadow = true; cones.frustumCulled = false; cones.visible = false; scene.add(cones);
    const cop = FW.Model.person('police'), hA = FW.Model.person('helper'), hB = FW.Model.person('helper'), medic = FW.Model.person('medic'); for (const p of [cop, hA, hB, medic]) { p.g.visible = false; scene.add(p.g); }
    L.helpers = [{ P: hA, x: 0, z: 0, yaw: 0, on: false }, { P: hB, x: 0, z: 0, yaw: 0, on: false }];
    let sc0 = null, T0 = null;
    // Ankunft: Kollegen steigen aus, Straße wird gesperrt, Polizei und Rettungswagen kommen von der anderen Seite
    L.arrive = function (site, V, TR) {
      const p = site.park, i = C.nearest(C.XS, p[0]), j = C.nearest(C.ZS, p[1]), dx = Math.abs(p[0] - C.XS[i]), dz = Math.abs(p[1] - C.ZS[j]), hor = dz < dx; T0 = TR;
      const c = hor ? C.ZS[j] : C.XS[i], at = hor ? site.pos[0] : site.pos[1], me = hor ? V.x : V.z, sg = me <= at ? 1 : -1, arr = hor ? C.XS : C.ZS; let far = 0, bd = 1e9; for (const a of arr) { const d = (a - at) * sg; if (d > 0 && d < bd) { bd = d; far = a; } }
      let k = 0; while (k < arr.length - 1 && !(arr[k] <= at && arr[k + 1] >= at)) k++;
      if (hor) TR.close(k, j, k + 1, j); else TR.close(i, k, i, k + 1);
      sc0 = { hor, c, at, sg, far, t: 0, leave: false, pt: at + sg * Math.min(32, bd - 14), rt: at + sg * Math.min(21, bd - 24) }; L.active = true;
      for (const [q, d] of [[pol, 0], [rtw, 26]]) { q.on = true; q.g.visible = true; q.u = far + sg * (6 + d); q.v = 9; }
      cones.visible = false;
      const s = Math.sin(V.yaw), co = Math.cos(V.yaw); L.helpers.forEach((h, n) => { const sd = n ? 1 : -1; h.on = true; h.x = V.x + s * 1.2 + co * 1.9 * sd; h.z = V.z + co * 1.2 - s * 1.9 * sd; h.yaw = V.yaw; h.P.g.visible = true; h.sd = sd; });
    };
    L.leave = function () { if (!sc0) return; sc0.leave = true; cones.visible = false; cop.g.visible = medic.g.visible = false; if (T0) T0.closed = null; for (const h of L.helpers) { h.on = false; h.P.g.visible = false; } };
    L.reset = function () { sc0 = null; L.active = false; for (const c of L.cars) { c.on = false; c.g.visible = false; } cones.visible = false; for (const p of [cop, medic, hA, hB]) p.g.visible = false; for (const h of L.helpers) h.on = false; };
    const goTo = (h, x, z, dt, look) => { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); let vv = 0; if (d > 0.25) { vv = Math.min(2.6, d * 2); h.x += (dx / d) * vv * dt; h.z += (dz / d) * vv * dt; h.yaw += U.wrapPi(Math.atan2(dx, dz) - h.yaw) * Math.min(1, 8 * dt); } else if (look) h.yaw += U.wrapPi(Math.atan2(look[0] - h.x, look[1] - h.z) - h.yaw) * Math.min(1, 4 * dt); const b = h.P.walk(vv, dt, true); h.P.g.position.set(h.x, C.h(h.x, h.z) + b, h.z); h.P.g.rotation.y = h.yaw; };
    const ON = new THREE.Color(0.3, 0.8, 9), OFF = new THREE.Color(0.02, 0.05, 0.3);
    // env: cam (Position), fire: [x, z] oder null, V, hyd: Hydrant oder null, time
    L.update = function (dt, env) {
      const cx = env.cam.x, cz = env.cam.z, f = env.fire;
      for (let i = 0; i < maxP; i++) {
        const P = L.peds[i]; let sp = P.v;
        if (!P.still) {
          if (Math.hypot(P.x - cx, P.z - cz) > 140) spawn(P, cx, cz, 70);
          if (f) { const d = Math.hypot(P.x - f[0], P.z - f[1]); if (d < 34) { if (d > 19) { sp = 0; P.fy = Math.atan2(f[0] - P.x, f[1] - P.z); } else { P.fy = null; const x = P.x, z = P.z, s0 = P.s; P.s += P.dir; pathPos(P); if (Math.hypot(P.x - f[0], P.z - f[1]) < d) P.dir *= -1; P.s = s0; P.x = x; P.z = z; sp = 2.2; } } else P.fy = null; } else P.fy = null;
          if (sp) { P.s += P.dir * sp * dt; pathPos(P); }
        }
        P.ph += sp * dt * 4.3; const a = sp ? Math.min(0.6, sp * 0.36) : 0, s = Math.sin(P.ph), idle = sp ? 0 : Math.sin(env.time * 0.9 + P.ph) * 0.03, tgt = P.fy != null && !sp ? P.fy : P.yaw; P.ry = P.ry == null ? tgt : P.ry + U.wrapPi(tgt - P.ry) * Math.min(1, 6 * dt);
        eu.set(0, P.ry, idle * 0.4); qt.setFromEuler(eu); mB.compose(v.set(P.x, C.h(P.x, P.z) + Math.abs(Math.cos(P.ph)) * a * 0.045, P.z), qt, sc.setScalar(P.k)); parts[0].setMatrixAt(i, mB); parts[1].setMatrixAt(i, mB);
        limb(parts[2], i, -0.1, 0.9, s * a); limb(parts[3], i, 0.1, 0.9, -s * a); const film = P.fy != null && !sp && i % 3 === 0; limb(parts[4], i, -0.215, 1.4, film ? -1.5 : -s * a * 0.8 + idle); limb(parts[5], i, 0.215, 1.4, film ? -1.5 : s * a * 0.8 - idle);
      }
      for (const p of parts) p.instanceMatrix.needsUpdate = true;
      if (!sc0) return; const S = sc0; S.t += dt;
      const put = (q, target, lat, ty) => {
        const dir = S.leave ? S.sg : -S.sg; let gap = S.leave ? 99 : (q.u - target) * S.sg; const vt = gap <= 0.05 ? 0 : Math.min(11, Math.sqrt(2 * 2.4 * gap)); q.v += U.clamp(vt - q.v, -6 * dt, 2.5 * dt); q.u += dir * q.v * dt;
        const n = S.leave ? 1 : U.clamp((q.u - target) * S.sg / 9, 0, 1), la = U.lerp(lat, 2 * (S.leave ? -1 : 1), n), base = S.hor ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI, rx = S.hor ? 0 : -dir, rz = S.hor ? dir : 0;
        q.x = S.hor ? q.u : S.c + rx * la; q.z = S.hor ? S.c + rz * la : q.u; q.yaw = base + ty * (1 - n) * (S.leave ? 0 : 1); q.g.position.set(q.x, C.h(q.x, q.z), q.z); q.g.rotation.y = q.yaw; if (S.leave && Math.abs(q.u - S.far) > 130) { q.on = false; q.g.visible = false; }
        const t = (env.time * 2 + (q === pol ? 0.3 : 0)) % 1, k = t < 0.1 || (t > 0.2 && t < 0.3) ? 0 : (t > 0.5 && t < 0.6) || (t > 0.7 && t < 0.8) ? 1 : -1; q.bm[0].color.copy(k === 0 && !S.leave ? ON : OFF); q.bm[1].color.copy(k === 1 && !S.leave ? ON : OFF); return !S.leave && q.v < 0.05 && gap < 0.5;
      };
      const a = put(pol, S.pt, 0.3, 0.85), b = put(rtw, S.rt, 2.3, 0);
      const at = (u, l) => (S.hor ? [u, S.c + l] : [S.c + l, u]);
      if (a && !cones.visible) { cones.visible = true; for (let i = 0; i < 12; i++) { const w = at(S.pt + S.sg * (4.5 + (i % 2) * 0.4), -3.6 + (i % 6) * 1.44), w2 = at(S.at - S.sg * 999, 0), u = i < 6 ? w : w2; mB.makeTranslation(u[0], C.h(u[0], u[1]), u[1]); cones.setMatrixAt(i, mB); } cones.instanceMatrix.needsUpdate = true; const k = at(S.pt + S.sg * 3.4, -3); cop.g.visible = true; cop.g.position.set(k[0], C.h(k[0], k[1]), k[1]); cop.g.rotation.y = S.hor ? (S.sg > 0 ? Math.PI / 2 : -Math.PI / 2) : S.sg > 0 ? 0 : Math.PI; }
      if (b && !medic.g.visible) { const k = at(S.rt - S.sg * 3.6, 1.2); medic.g.visible = true; medic.g.position.set(k[0], C.h(k[0], k[1]), k[1]); medic.g.rotation.y = Math.atan2(S.hor ? S.at - k[0] : 0, S.hor ? 0 : S.at - k[1]); }
      if (cop.g.visible) cop.aR.rotation.x = -1.2 - Math.sin(env.time * 2.5) * 0.5;
      // Kollegen: Maschinist am Pumpenstand, Wassertrupp am Hydranten oder am Verteiler
      const V = env.V, h0 = L.helpers[0], h1 = L.helpers[1], s = Math.sin(V.yaw), c = Math.cos(V.yaw), D = V.model.dims, wp = (h, along, side) => [V.x + s * along + c * side * h.sd, V.z + c * along - s * side * h.sd];
      if (h0.on) { const back = wp(h0, D.rear - 1.0, 0.7), way = (h0.x - V.x) * s + (h0.z - V.z) * c > D.rear - 0.4 ? wp(h0, D.rear - 0.9, 1.9) : back; goTo(h0, way[0], way[1], dt, [V.x, V.z]); }
      if (h1.on) { const H = env.hyd; let tx, tz, lk; if (H) { tx = H[0] + 0.7; tz = H[1] + 0.3; lk = H; } else { const w = wp(h1, D.rear - 2.4, 2.3); tx = w[0]; tz = w[1]; lk = f; } goTo(h1, tx, tz, dt, lk); }
    };
    return L;
  }
  FW.Life = { city, create, nearOnly, cullUpdate };
})();
