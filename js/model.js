/* Feuerwehr-Simulator – Modelle: Löschfahrzeug (LF), Drehleiter (DL), Feuerwehrleute. Erfundene Marke «KOMPASS». Vorne ist +Z. */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U, G = FW.Gfx;
  const RED = 0xb0121a, YEL = 0xd9e21f, WHITE = 0xecebe6, DARK = 0x1b1d20, GREY = 0x5a5e63;
  const T = (g, c) => U.tint(g, c);

  function textDecal(txt, w, h, col, font, bg) {
    const tex = G.label(512, Math.round(512 * h / w), (g, W, H) => { g.clearRect(0, 0, W, H); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.fillStyle = col; g.font = font || ('700 ' + Math.round(H * 0.8) + 'px "Barlow Condensed", "Arial Narrow", Arial'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W / 2, H / 2 + H * 0.05); }, !bg);
    return G.decal(tex, w, h, { alpha: !bg, rough: 0.4 });
  }
  function chevrons(w, h) {
    const tex = G.label(256, 128, (g) => { g.fillStyle = '#d9e21f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#b0121a'; for (let x = -128; x < 400; x += 64) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 32, 128); g.lineTo(x + 160, 0); g.lineTo(x + 128, 0); g.fill(); } });
    return G.decal(tex, w, h, { rough: 0.35 });
  }
  function wheel(dual) {
    const w = dual ? 0.6 : 0.32, parts = [T(U.cyl(0.52, w, 0, 0, 0, 'x', 28), 0x121314), T(U.cyl(0.5, w + 0.02, 0, 0, 0, 'x', 28, 0.5), 0x18191b), T(U.cyl(0.29, w + 0.03, 0, 0, 0, 'x', 20), 0x8e9399), T(U.cyl(0.12, w + 0.09, 0, 0, 0, 'x', 12), 0x3a3d41)];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; parts.push(T(U.cyl(0.022, w + 0.06, 0, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 'x', 6), 0x2a2c2f)); }
    const m = U.mesh(parts, G.mat.matte, { crease: 50 }); return m;
  }
  const mkBlue = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.08, 0.4) });

  function common(o) {
    // o: front, rear (z), cab0 (Rückwand Kabine), cabH, axF, axR
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const paint = [], matte = [], steel = [], M = { root, body, wheels: [], blueA: mkBlue(), blueB: mkBlue(), dims: o };
    const hw = 1.25, cz0 = o.cab0, cz1 = o.front, ch = o.cabH;
    // Rahmen, Achsen, Tank
    matte.push(T(U.box(0.95, 0.26, o.front - o.rear - 0.3, 0, 0.82, (o.front + o.rear) / 2), DARK), T(U.cyl(0.09, 2.2, 0, 0.52, o.axF, 'x', 10), 0x222426), T(U.cyl(0.11, 2.1, 0, 0.52, o.axR, 'x', 10), 0x222426));
    matte.push(T(U.rbox(0.5, 0.45, 1.1, 0.08, -1.0, 0.72, (o.axF + o.axR) / 2 + 0.5), 0x2a2c2f), T(U.rbox(0.5, 0.4, 0.8, 0.08, 1.0, 0.72, (o.axF + o.axR) / 2 + 0.3), 0x8e9399));
    // Kabine
    // Kabine als Profil: Front unten senkrecht, Windschutzscheibe schräg, Dachkante rund
    const frontZ = (y) => { const P2 = [[0.95, -0.03], [1.12, 0], [1.75, 0], [2.0, -0.035], [ch - 0.18, -0.2], [ch - 0.05, -0.29], [ch, -0.42]]; let i = 0; while (i < P2.length - 2 && P2[i + 1][0] < y) i++; const a = P2[i], b = P2[i + 1]; return cz1 + U.lerp(a[1], b[1], U.clamp((y - a[0]) / (b[0] - a[0]), 0, 1)); };
    paint.push(T(U.extrude([[cz0, 0.95], [cz1 - 0.03, 0.95], [cz1, 1.12], [cz1, 1.75], [cz1 - 0.035, 2.0], [cz1 - 0.2, ch - 0.18], [cz1 - 0.29, ch - 0.05], [cz1 - 0.42, ch], [cz0, ch]], 2 * hw, 0.085, 3).rotateY(-Math.PI / 2), RED));
    matte.push(T(U.rbox(2 * hw + 0.06, 0.4, 0.3, 0.08, 0, 0.72, cz1 - 0.08), 0x25272a));                             // Stoßstange
    matte.push(T(U.box(1.5, 0.42, 0.04, 0, 1.2, cz1 + 0.012), 0x101112));                                              // Kühlergrill
    for (let k = 0; k < 5; k++) steel.push(T(U.box(1.42, 0.02, 0.03, 0, 1.04 + k * 0.08, cz1 + 0.03), 0x9aa0a6));
    for (const s of [-1, 1]) {
      matte.push(T(U.box(0.34, 0.2, 0.04, s * 0.98, 1.16, cz1 + 0.012), 0x0c0d0e));
      matte.push(T(U.box(0.05, 0.5, 0.05, s * (hw + 0.16), 2.25, cz1 - 0.3), DARK), T(U.box(0.26, 0.05, 0.05, s * (hw + 0.08), 2.45, cz1 - 0.3), DARK), T(U.rbox(0.06, 0.46, 0.22, 0.02, s * (hw + 0.2), 2.22, cz1 - 0.34), 0x151617));   // Spiegel
      { const z0 = Math.max(cz0 + 0.05, o.axF - 2.0), z1 = o.axF - 0.68; if (z1 - z0 > 0.2) for (const [y, x] of [[0.5, 0.04], [0.78, 0.12]]) matte.push(T(U.box(0.3, 0.04, z1 - z0, s * (hw - x - 0.08), y, (z0 + z1) / 2), 0x303236)); }
      matte.push(T(U.box(0.02, 0.02, 0.02, 0, 0.8, 0), 0x303236), T(U.rbox(0.4, 0.07, 1.35, 0.03, s * 1.05, 1.1, o.axF), 0x18191b));                                                             // Tritt, Radlauf
      for (const ax of [o.axF, o.axR]) { matte.push(T(new THREE.TorusGeometry(0.615, 0.04, 6, 22, Math.PI).rotateY(Math.PI / 2).translate(s * (hw + 0.004), 0.5, ax), 0x111214), T(new THREE.CylinderGeometry(0.61, 0.61, 0.012, 26, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(s * (hw + 0.004), 0.5, ax), 0x050506)); matte.push(T(U.box(0.05, 0.42, 0.55, s * (hw - 0.12), 0.42, ax - 0.75), 0x141517)); }
      for (let z = o.rear + 0.5; z < o.front - 0.6; z += 1.45) steel.push(T(U.rbox(0.02, 0.05, 0.11, 0.008, s * (hw + 0.012), 1.06, z), 0xd8780c));
      // Tür-Fugen und Griffe
      for (const dz of o.doors) { matte.push(T(U.box(0.012, ch - 1.25, 0.02, s * (hw + 0.002), (ch + 0.95) / 2 - 0.05, dz), 0x4a0a0e)); steel.push(T(U.box(0.03, 0.04, 0.16, s * (hw + 0.012), 1.6, dz + 0.14), 0xc9ccd0)); }
      // Leuchtstreifen
      paint.push(T(U.box(0.014, 0.2, o.front - o.rear - 0.25, s * (hw + 0.006), 1.22, (o.front + o.rear) / 2), YEL));
      paint.push(T(U.box(0.014, 0.05, cz1 - cz0 - 0.25, s * (hw + 0.006), 1.4, (cz0 + cz1) / 2), WHITE));
    }
    // Scheiben (innen dunkel hinterlegt)
    const glass = new THREE.Group(), gm = G.mat.glass.clone();
    const pane = (w, h, x, y, z, ry, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); glass.add(m); };
    const shield = (off, w, y0, y1) => { const g = new THREE.PlaneGeometry(1, 1, 16, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, y = U.lerp(y0, y1, p.getY(i) + 0.5); p.setXYZ(i, u * w, y, frontZ(y) + off + 0.055 * (1 - u * u)); } g.computeVertexNormals(); return g; };
    { const m = new THREE.Mesh(shield(0.012, 1.13, ch - 1.2, ch - 0.2), gm); glass.add(m); }
    matte.push(T(shield(0.003, 1.17, ch - 1.24, ch - 0.16), 0x07080a));
    // Scheibenwischer
    for (const x of [0.75, -0.05]) { const y0 = ch - 1.22, y1 = ch - 0.72, bz = (x2) => 0.055 * (1 - (x2 / 1.13) ** 2) + 0.03; matte.push(T(U.beam(x, y0, frontZ(y0) + bz(x), x - 0.42, y1, frontZ(y1) + bz(x - 0.42), 0.018), 0x0b0c0d), T(U.beam(x - 0.12, y0 + 0.02, frontZ(y0) + bz(x) + 0.004, x - 0.62, y0 + 0.62, frontZ(y0 + 0.62) + bz(x - 0.6) + 0.004, 0.022), 0x0b0c0d)); }
    for (const s of [-1, 1]) for (let k = 0; k < o.doors.length; k++) { const z0 = o.doors[k] + 0.12, z1 = k + 1 < o.doors.length ? o.doors[k + 1] - 0.1 : cz1 - 0.36; pane(z1 - z0, 0.72, s * (hw + 0.012), ch - 0.68, (z0 + z1) / 2, s * Math.PI / 2);
      matte.push(T(U.xf(new THREE.PlaneGeometry(z1 - z0 + 0.08, 0.8), s * (hw + 0.005), ch - 0.68, (z0 + z1) / 2, 0, s * Math.PI / 2), 0x07080a)); }
    // Schürzen zwischen und hinter den Achsen
    for (const s of [-1, 1]) for (const [a, b] of [[o.axF + 0.72, o.front - 0.1], [o.axR + 0.74, o.axF - 0.72], [o.rear + 0.05, o.axR - 0.74]]) if (b - a > 0.2) paint.push(T(U.box(0.05, 0.5, b - a, s * (hw - 0.03), 0.72, (a + b) / 2), a > o.cab0 - 0.5 ? RED : 0x24262a));
    body.add(glass); M.glass = gm;
    // Innenraum für die Kabinen-Sicht
    const cabin = new THREE.Group(), ip = [];
    const cabMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: new THREE.Color(0.035, 0.034, 0.033), envMapIntensity: 1.6 }), DX = 0.55, D1 = 0x7a7f85, D2 = 0x4d5157;
    ip.push(T(U.rbox(2.3, 0.3, 0.5, 0.09, 0, ch - 1.33, cz1 - 0.42), D2), T(U.rbox(2.28, 0.05, 0.46, 0.02, 0, ch - 1.165, cz1 - 0.42), D1), T(U.rbox(0.64, 0.3, 0.1, 0.04, DX, ch - 1.05, cz1 - 0.58), D2), T(U.box(2.2, 0.16, 0.12, 0, ch - 0.13, cz1 - 0.36), D1), T(U.rbox(0.5, 0.34, 0.12, 0.03, -0.12, ch - 1.24, cz1 - 0.64), D2));
    for (const s of [-1, 1]) { ip.push(T(U.beam(s * 1.17, ch - 1.24, cz1 - 0.05, s * 1.13, ch - 0.12, cz1 - 0.27, 0.075, 0.1), D1), T(U.box(0.05, 0.35, cz1 - cz0 - 0.1, s * 1.2, ch - 1.25, (cz0 + cz1) / 2), D2), T(U.box(0.05, 0.08, 1.6, s * 1.19, ch - 1.05, cz1 - 1.1), D1));
      ip.push(T(U.rbox(0.52, 0.14, 0.5, 0.05, s * DX, ch - 1.55, cz1 - 1.32), 0x23262b), T(U.rbox(0.5, 0.78, 0.14, 0.05, s * DX, ch - 1.12, cz1 - 1.66), 0x23262b), T(U.rbox(0.28, 0.2, 0.1, 0.04, s * DX, ch - 0.64, cz1 - 1.68), 0x23262b)); }
    ip.push(T(U.beam(DX, ch - 1.12, cz1 - 0.83, DX, ch - 1.36, cz1 - 0.66, 0.07), D2), T(U.box(2.3, 0.04, cz1 - cz0 - 0.5, 0, ch - 0.06, (cz0 + cz1) / 2 - 0.2), D1));
    const sw = new THREE.Group(); { const w = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.02, 10, 32), G.mat.rubber), h = U.mesh([T(U.cyl(0.055, 0.04, 0, 0, 0, 'z', 16), 0x1b1d20), T(U.box(0.4, 0.035, 0.018, 0, 0, 0), 0x2a2d31), T(U.box(0.035, 0.2, 0.018, 0, -0.1, 0), 0x2a2d31)], cabMat); sw.add(w, h); }
    const swp = new THREE.Group(); swp.position.set(DX, ch - 1.09, cz1 - 0.87); swp.rotation.set(0.95, Math.PI, 0, 'YXZ'); swp.add(sw); cabin.add(swp); M.steerWheel = sw;
    // Instrumente und Funkgerät: leuchtende Bildflächen, werden im Spiel aktualisiert
    const [ic, ig] = U.canvas(512, 192), it = new THREE.CanvasTexture(ic); it.encoding = THREE.sRGBEncoding; M.dash = { c: ic, g: ig, t: it };
    const im = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.21), new THREE.MeshBasicMaterial({ map: it, color: 0xffffff })); im.position.set(DX, ch - 1.02, cz1 - 0.64); im.rotation.set(-0.12, Math.PI, 0, 'YXZ'); cabin.add(im); M.dashMat = im.material;
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.MeshBasicMaterial({ map: G.label(256, 150, (g, W, H) => { g.fillStyle = '#0b0d10'; g.fillRect(0, 0, W, H); g.fillStyle = '#8fd0a0'; g.fillRect(12, 12, 150, 62); g.fillStyle = '#0c2414'; g.font = '700 24px Arial'; g.fillText('AUB 1', 22, 38); g.font = '500 18px Arial'; g.fillText('Status-Funk', 22, 62); for (let i = 0; i < 9; i++) { g.fillStyle = '#3b424b'; g.fillRect(178 + (i % 3) * 24, 14 + ((i / 3) | 0) * 24, 19, 19); g.fillStyle = '#dfe5ea'; g.font = '600 13px Arial'; g.fillText(String(i + 1), 184 + (i % 3) * 24, 29 + ((i / 3) | 0) * 24); } const cs = ['#3f86ff', '#ffd23a', '#e8e8e8', '#e0252d', '#46c06a']; cs.forEach((c, i) => { g.fillStyle = c; g.fillRect(12 + i * 48, 98, 38, 34); }); }), color: 0xb0b0b0 })); rd.position.set(-0.12, ch - 1.22, cz1 - 0.705); rd.rotation.set(-0.12, Math.PI, 0, 'YXZ'); cabin.add(rd);
    cabin.add(U.mesh(ip, cabMat)); cabin.visible = false; body.add(cabin); M.cabin = cabin;
    M.eye = new THREE.Object3D(); M.eye.position.set(DX, ch - 0.66, cz1 - 1.42); body.add(M.eye);
    // Außenspiegel: spiegelnde Flächen
    M.mirrors = []; for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.4), new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.04, metalness: 1 })); m.position.set(s * (hw + 0.2), 2.22, cz1 - 0.454); m.rotation.y = Math.PI; body.add(m); m.userData.s = s; M.mirrors.push(m); }
    // Lampen
    const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(1, 0.93, 0.8), emissiveIntensity: 0.25, roughness: 0.2 });
    const tail = new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: new THREE.Color(1, 0.04, 0.02), emissiveIntensity: 0.4, roughness: 0.3 });
    const lg = [], tg = [];
    for (const s of [-1, 1]) { lg.push(U.box(0.26, 0.13, 0.03, s * 0.98, 1.16, cz1 + 0.03)); tg.push(U.box(0.14, 0.3, 0.03, s * 1.05, 1.25, o.rear - 0.012)); }
    const lm = new THREE.Mesh(U.merge(lg, false), lamp), tm = new THREE.Mesh(U.merge(tg, false), tail); body.add(lm, tm); M.lamp = lamp; M.tail = tail;
    // Blaulicht: Balken auf dem Dach, Frontblitzer, Heckblitzer
    const bA = [], bB = [];
    matte.push(T(U.rbox(1.7, 0.06, 0.34, 0.02, 0, ch + 0.03, cz1 - 0.75), 0x101112));
    bA.push(U.rbox(0.78, 0.13, 0.3, 0.05, -0.44, ch + 0.12, cz1 - 0.75)); bB.push(U.rbox(0.78, 0.13, 0.3, 0.05, 0.44, ch + 0.12, cz1 - 0.75));
    bA.push(U.box(0.16, 0.07, 0.02, 0.4, 1.32, cz1 + 0.035)); bB.push(U.box(0.16, 0.07, 0.02, -0.4, 1.32, cz1 + 0.035));
    bA.push(U.rbox(0.2, 0.12, 0.12, 0.04, 1.05, o.topRear + 0.07, o.rear + 0.12)); bB.push(U.rbox(0.2, 0.12, 0.12, 0.04, -1.05, o.topRear + 0.07, o.rear + 0.12));
    body.add(new THREE.Mesh(U.merge(bA, false), M.blueA), new THREE.Mesh(U.merge(bB, false), M.blueB));
    // Schriftzüge
    for (const s of [-1, 1]) {
      const d = textDecal('FEUERWEHR', 1.5, 0.3, '#f3f1ea'); d.position.set(s * (hw + 0.013), 1.72, cz1 - 1.05); d.rotation.y = s * Math.PI / 2; body.add(d);
      if (cz1 - cz0 > 3) { const e = textDecal('112', 0.5, 0.3, '#f3f1ea'); e.position.set(s * (hw + 0.013), 1.72, cz0 + 0.55); e.rotation.y = s * Math.PI / 2; body.add(e); }
    }
    const br = textDecal('KOMPASS', 0.8, 0.14, '#d9dce0'); br.position.set(0, 1.52, cz1 + 0.02); body.add(br);
    const pl = textDecal('AUB FW 112', 0.52, 0.11, '#111', '600 44px Arial', '#f4f4f0'); pl.position.set(0, 0.74, cz1 + 0.08); body.add(pl);
    const pr = textDecal('AUB FW 112', 0.52, 0.11, '#111', '600 44px Arial', '#f4f4f0'); pr.position.set(0, 0.8, o.rear - 0.02); pr.rotation.y = Math.PI; body.add(pr);
    const cv = chevrons(2.3, 0.4); cv.position.set(0, 1.12, o.rear - 0.016); cv.rotation.y = Math.PI; body.add(cv);
    // Räder
    for (const [z, front] of [[o.axF, true], [o.axR, false]]) for (const s of [-1, 1]) {
      const w = wheel(!front), piv = new THREE.Group(); piv.position.set(s * (front ? 1.1 : 0.965), 0.52, z); piv.add(w); root.add(piv);
      M.wheels.push({ piv, mesh: w, front });
    }
    M._p = { paint, matte, steel };
    M.finish = function () {
      body.add(U.mesh(paint, G.mat.paint), U.mesh(matte, G.mat.matte), U.mesh(steel, G.mat.steel));
      root.traverse((x) => { if (x.isMesh && x.material !== gm) { x.castShadow = true; x.receiveShadow = true; } });
      delete M._p; delete M.finish; return M;
    };
    return M;
  }
  const shutter = (w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h / 1.1); return new THREE.Mesh(g, G.mat.alu); };

  // ---------- Löschfahrzeug ----------
  function lf() {
    const o = { front: 3.85, rear: -3.75, cab0: 0.35, cabH: 3.0, axF: 2.7, axR: -1.6, doors: [0.5, 2.05], topRear: 3.1, L: 7.6, wb: 4.3 };
    const M = common(o), { paint, matte, steel } = M._p, hw = 1.25;
    paint.push(T(U.rbox(2 * hw, 2.15, 4.05, 0.1, 0, 2.03, -1.72), RED));
    matte.push(T(U.box(2 * hw - 0.1, 0.3, 4.0, 0, 0.98, -1.72), 0x18191b));
    for (const s of [-1, 1]) for (const [z, w] of [[-3.05, 1.2], [-1.75, 1.2], [-0.42, 1.25]]) { const m = shutter(w, 1.72); m.position.set(s * (hw + 0.008), 2.02, z); m.rotation.y = s * Math.PI / 2; M.body.add(m); steel.push(T(U.box(0.02, 0.03, w - 0.2, s * (hw + 0.02), 1.2, z), 0xb9bdc2)); }
    const rs = shutter(2.0, 1.25); rs.position.set(0, 2.3, o.rear - 0.008); rs.rotation.y = Math.PI; M.body.add(rs);
    // Pumpenstand am Heck
    const pt = G.label(512, 128, (g) => { g.fillStyle = '#17191c'; g.fillRect(0, 0, 512, 128); for (const [x, c] of [[70, '#e8e8e8'], [170, '#e8e8e8'], [270, '#e8e8e8']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 62, 36, 0, 6.3); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 62); g.lineTo(x + 22, 40); g.stroke(); } g.fillStyle = '#b0121a'; g.fillRect(340, 34, 40, 60); g.fillStyle = '#2c8a3c'; g.fillRect(400, 34, 40, 60); g.fillStyle = '#d9e21f'; g.fillRect(460, 34, 30, 60); });
    const pp = G.decal(pt, 2.0, 0.34, { rough: 0.5 }); pp.position.set(0, 1.5, o.rear - 0.01); pp.rotation.y = Math.PI; M.body.add(pp);
    for (const x of [-0.7, 0.7]) steel.push(T(U.cyl(0.07, 0.16, x, 0.98, o.rear - 0.06, 'z', 12), 0xc4c8cc));
    M.outlet = new THREE.Object3D(); M.outlet.position.set(0.7, 0.98, o.rear - 0.15); M.body.add(M.outlet);
    M.inlet = new THREE.Object3D(); M.inlet.position.set(-0.7, 0.98, o.rear - 0.15); M.body.add(M.inlet);
    // Dach: Leiter, Saugschläuche, Werfer
    for (const x of [0.55, 0.95]) steel.push(T(U.box(0.04, 0.07, 3.6, x, 3.18, -1.7), 0xb9bdc2));
    for (let k = 0; k < 12; k++) steel.push(T(U.box(0.4, 0.03, 0.03, 0.75, 3.18, -3.35 + k * 0.3), 0xb9bdc2));
    for (const x of [-0.95, -0.7]) matte.push(T(U.cyl(0.065, 3.4, x, 3.18, -1.7, 'z', 10), 0x111213));
    matte.push(T(U.box(2.3, 0.05, 3.9, 0, 3.12, -1.72), 0x3a3d41));
    const mon = new THREE.Group(); mon.position.set(-0.1, 3.14, -0.45); M.body.add(mon);
    mon.add(U.mesh([T(U.cyl(0.13, 0.3, 0, 0.15, 0, 'y', 14), RED), T(U.cyl(0.17, 0.05, 0, 0.02, 0, 'y', 14), 0x2a2c2f)], G.mat.paint));
    const mp = new THREE.Group(); mp.position.y = 0.36; mon.add(mp);
    mp.add(U.mesh([T(U.cyl(0.07, 0.85, 0, 0, 0.3, 'z', 12, 0.05), RED), T(U.cyl(0.055, 0.14, 0, 0, 0.78, 'z', 12), 0xc4c8cc), T(U.cyl(0.1, 0.2, 0, 0, -0.05, 'x', 12), 0x2a2c2f)], G.mat.paint));
    const tip = new THREE.Object3D(); tip.position.set(0, 0, 0.88); mp.add(tip);
    M.monitor = { yaw: mon, pitch: mp, tip };
    const rt = textDecal('1 · 44', 1.6, 0.6, '#f3f1ea'); rt.rotation.x = -Math.PI / 2; rt.position.set(0, 3.02, 1.6); M.body.add(rt);
    M.kind = 'lf'; return M.finish();
  }

  // ---------- Drehleiter ----------
  function ladderSection(w, len, h, col) {
    const p = [], x = w / 2;
    for (const s of [-1, 1]) { p.push(T(U.box(0.06, 0.07, len, s * x, 0, len / 2), col), T(U.box(0.045, 0.045, len, s * x, h, len / 2), col)); for (let z = 0; z < len - 0.4; z += 0.9) { p.push(T(U.beam(s * x, 0, z, s * x, h, z + 0.45, 0.03), col), T(U.beam(s * x, h, z + 0.45, s * x, 0, z + 0.9, 0.03), col)); } }
    for (let z = 0.15; z < len; z += 0.3) p.push(T(U.box(w, 0.03, 0.035, 0, 0, z), col));
    return U.mesh(p, G.mat.steel, { crease: false });
  }
  function dl() {
    const o = { front: 4.65, rear: -4.7, cab0: 2.45, cabH: 2.78, axF: 3.45, axR: -2.5, doors: [2.6], topRear: 1.8, L: 9.35, wb: 5.95 };
    const M = common(o), { paint, matte, steel } = M._p, hw = 1.25;
    paint.push(T(U.rbox(2 * hw, 0.85, 7.1, 0.07, 0, 1.38, -1.15), RED));
    matte.push(T(U.box(2 * hw - 0.1, 0.3, 7.0, 0, 0.98, -1.15), 0x18191b));
    for (const s of [-1, 1]) for (const z of [-4.0, -1.0, 0.3, 1.6]) { const m = shutter(1.15, 0.6); m.position.set(s * (hw + 0.008), 1.38, z); m.rotation.y = s * Math.PI / 2; M.body.add(m); }
    steel.push(T(U.box(2.3, 0.03, 7.0, 0, 1.82, -1.15), 0x9a9ea3));
    // Stützen
    M.jacks = [];
    for (const z of [-3.55, 1.0]) for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(0, 0.95, z);
      g.add(U.mesh([T(U.box(1.3, 0.16, 0.2, s * 0.55, 0, 0), 0x2a2c2f), T(U.box(0.2, 0.3, 0.24, s * 1.15, -0.02, 0), 0xb0121a)], G.mat.paint));
      const foot = U.mesh([T(U.cyl(0.05, 0.9, 0, 0, 0, 'y', 8), 0xc4c8cc), T(U.box(0.42, 0.05, 0.42, 0, -0.45, 0), 0x2a2c2f)], G.mat.steel); foot.position.set(s * 1.15, 0.2, 0); g.add(foot);
      M.body.add(g); M.jacks.push({ g, foot, s });
    }
    // Drehkranz, Turm, Leitersatz
    matte.push(T(U.cyl(0.95, 0.2, 0, 1.92, o.axR, 'y', 28), 0x2a2c2f));
    const turret = new THREE.Group(); turret.position.set(0, 2.02, o.axR); M.body.add(turret);
    turret.add(U.mesh([T(U.rbox(1.0, 0.95, 1.1, 0.06, 0, 0.5, -0.2), RED), T(U.box(0.5, 0.5, 0.5, -0.85, 0.5, -0.1), 0x2a2c2f), T(U.box(0.4, 0.05, 0.4, -0.85, 0.2, 0.1), 0x18191b)], G.mat.paint));
    const boom = new THREE.Group(); boom.position.set(0, 1.08, -0.35); turret.add(boom);
    const sec = [];
    for (let k = 0; k < 4; k++) { const s = ladderSection(1.02 - k * 0.13, 7.3, 0.4 - k * 0.04, [0xb8bcc1, 0xc4c8cc, 0xb8bcc1, 0xc4c8cc][k]); s.position.set(0, k * 0.055, 0); (k ? sec[k - 1] : boom).add(s); sec.push(s); }
    // Hubzylinder
    const ram = U.mesh([T(U.cyl(0.07, 1, 0, 0, 0.5, 'z', 10), 0xc4c8cc)], G.mat.steel); ram.position.set(0, 0.35, 0.3); turret.add(ram); M.ram = ram;
    // Korb
    const basket = new THREE.Group(); basket.position.set(0, 0.05, 7.3); sec[3].add(basket);
    const bp = [T(U.box(1.2, 0.05, 0.95, 0, -0.5, 0.55), 0x3a3d41)];
    for (const [x, z] of [[-0.6, 0.08], [0.6, 0.08], [-0.6, 1.02], [0.6, 1.02]]) bp.push(T(U.box(0.045, 1.15, 0.045, x, 0.05, z), RED));
    for (const y of [0.05, 0.6]) { bp.push(T(U.box(1.2, 0.04, 0.04, 0, y, 1.02), RED), T(U.box(0.04, 0.04, 0.95, -0.6, y, 0.55), RED), T(U.box(0.04, 0.04, 0.95, 0.6, y, 0.55), RED)); }
    bp.push(T(U.box(1.2, 0.5, 0.02, 0, -0.24, 1.03), RED), T(U.box(0.02, 0.5, 0.95, -0.61, -0.24, 0.55), RED), T(U.box(0.02, 0.5, 0.95, 0.61, -0.24, 0.55), RED));
    basket.add(U.mesh(bp, G.mat.paint));
    const ny = new THREE.Group(); ny.position.set(0, 0.72, 1.02); basket.add(ny);
    const np = new THREE.Group(); ny.add(np);
    np.add(U.mesh([T(U.cyl(0.05, 0.7, 0, 0, 0.25, 'z', 10, 0.035), RED), T(U.cyl(0.04, 0.1, 0, 0, 0.62, 'z', 10), 0xc4c8cc)], G.mat.paint));
    const tip = new THREE.Object3D(); tip.position.set(0, 0, 0.7); np.add(tip);
    const beye = new THREE.Object3D(); beye.position.set(0, 1.25, 0.35); basket.add(beye);
    const seat = new THREE.Object3D(); seat.position.set(0.25, -0.47, 0.5); basket.add(seat);
    M.ladder = { turret, boom, sec, basket, nozzleYaw: ny, nozzlePitch: np, tip, eye: beye, seat, len: 7.3 };
    M.kind = 'dl'; return M.finish();
  }

  // ---------- Menschen ----------
  // runder Körperteil: Kapsel entlang −y, oben Radius r0, unten r1
  let LO = false;          // vereinfachte Körper für die Fußgänger
  const SG = (a, b) => (LO ? Math.max(5, Math.round(a * 0.55)) : a);
  function cap(r0, r1, len, seg) { seg = SG(seg || 12); const nr = LO ? 2 : 4; const p = []; for (let i = 0; i <= nr; i++) { const a = (i / nr) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(0.0005, Math.sin(a) * r1), -len - Math.cos(a) * r1 * 0.6)); } for (let i = 0; i <= nr; i++) { const a = (i / nr) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * r0), Math.sin(a) * r0 * 0.6)); } return new THREE.LatheGeometry(p, seg); }
  const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), SG(seg || 16));
  // Bauteile einer Person; cloth/legs = Farben, ff = Feuerwehr
  function bodyParts(ff, cloth, legs, skin, hair, lo) { LO = !!lo; try { return bodyParts0(ff, cloth, legs, skin, hair); } finally { LO = false; } }
  function bodyParts0(ff, cloth, legs, skin, hair) {
    const R = { torso: [], head: [], leg: [], arm: [], fore: [] }, YB = 0xe6ea3a, SIL = 0xc9ccd0;
    R.torso.push(T(U.xf(lathe([[0.001, 0.8], [0.15, 0.81], [0.17, 0.9], [0.158, 1.04], [0.18, 1.24], [0.185, 1.36], [0.13, 1.46], [0.065, 1.5], [0.001, 1.5]], 18), 0, 0, 0, 0, 0, 0, ff ? 1.22 : 1.12, 1, ff ? 0.86 : 0.72), cloth));
    if (ff) {
      R.torso.push(T(U.xf(lathe([[0.174, 0.86], [0.18, 0.86], [0.18, 0.92], [0.174, 0.92]], 18), 0, 0, 0, 0, 0, 0, 1.24, 1, 0.89), YB), T(U.xf(lathe([[0.183, 1.2], [0.19, 1.2], [0.19, 1.225], [0.183, 1.225]], 18), 0, 0, 0, 0, 0, 0, 1.23, 1, 0.88), SIL), T(U.xf(lathe([[0.184, 1.226], [0.191, 1.226], [0.191, 1.265], [0.184, 1.265]], 18), 0, 0, 0, 0, 0, 0, 1.23, 1, 0.88), YB));
      // Atemschutzgerät: Flasche, Trage, Gurte, Schlauch zur Maske
      R.torso.push(T(U.xf(cap(0.075, 0.075, 0.38, 14), 0, 1.37, -0.225), 0xc8a21c), T(U.cyl(0.03, 0.08, 0, 0.9, -0.225, 'y', 8), 0x8e9399), T(U.rbox(0.25, 0.5, 0.04, 0.02, 0, 1.15, -0.155), 0x15171a));
      for (const s of [-1, 1]) R.torso.push(T(U.beam(s * 0.11, 1.46, -0.1, s * 0.12, 1.42, 0.12, 0.045, 0.012), 0x15171a), T(U.beam(s * 0.12, 1.42, 0.13, s * 0.15, 1.05, 0.155, 0.045, 0.012), 0x15171a));
      R.torso.push(T(U.box(0.09, 0.12, 0.04, -0.13, 1.3, 0.165), 0x101214), T(U.cyl(0.006, 0.12, -0.16, 1.4, 0.165, 'y', 5), 0x101214));
    } else R.torso.push(T(U.box(0.012, 0.5, 0.012, 0, 1.14, 0.128), 0x202326));
    // Kopf
    const face = U.xf(new THREE.SphereGeometry(1, 16, 14), 0, 1.655, 0.005, 0, 0, 0, 0.078, 0.108, 0.095); R.head.push(T(face, skin), T(U.cyl(0.05, 0.12, 0, 1.52, -0.005, 'y', 10), skin), T(U.xf(new THREE.SphereGeometry(1, 8, 6), 0, 1.645, 0.1, 0, 0, 0, 0.013, 0.02, 0.016), skin));
    for (const s of [-1, 1]) R.head.push(T(U.xf(new THREE.SphereGeometry(1, 6, 6), s * 0.079, 1.65, 0, 0, 0, 0, 0.012, 0.028, 0.018), skin), T(U.xf(new THREE.SphereGeometry(1, 8, 6), s * 0.03, 1.672, 0.09, 0, 0, 0, 0.013, 0.008, 0.008), 0x15120f));
    R.head.push(T(U.xf(new THREE.SphereGeometry(1, 8, 6), 0, 1.6, 0.09, 0, 0, 0, 0.026, 0.006, 0.008), 0x8a4a42));
    if (ff) {
      // Maske mit Scheibe, Helm mit Nackenschutz, Visier und Streifen
      R.head.push(T(U.xf(new THREE.SphereGeometry(1, 16, 12), 0, 1.635, 0.03, 0, 0, 0, 0.084, 0.1, 0.092), 0x121417), T(U.xf(new THREE.SphereGeometry(1, 14, 8, 0.5, 2.14, 1.0, 0.95), 0, 1.65, 0.034, 0, 0, 0, 0.09, 0.105, 0.097), 0x5f7d8c), T(U.cyl(0.032, 0.06, 0, 1.575, 0.125, 'z', 12), 0x23262a));
      R.head.push(T(U.xf(lathe([[0.12, -0.02], [0.155, -0.02], [0.155, -0.012], [0.13, 0.0], [0.122, 0.055], [0.095, 0.115], [0.05, 0.146], [0.001, 0.15]], 22), 0, 1.7, -0.005, 0, 0, 0, 0.93, 1, 1.1), 0xd6dc2a), T(U.xf(new THREE.SphereGeometry(1, 14, 5, 3.4, 2.6, 1.55, 0.75), 0, 1.7, -0.01, 0, 0, 0, 0.125, 0.16, 0.14), 0x1a1d22), T(U.xf(lathe([[0.1265, 0.02], [0.1305, 0.02], [0.1285, 0.045], [0.1245, 0.045]], 22), 0, 1.7, -0.005, 0, 0, 0, 0.94, 1, 1.11), 0xd8262c), T(U.rbox(0.03, 0.13, 0.17, 0.012, 0, 1.79, 0.0), 0xd6dc2a));
      R.head.push(T(U.cyl(0.018, 0.09, 0.125, 1.71, 0.06, 'z', 8), 0x111316));
    } else R.head.push(T(U.xf(new THREE.SphereGeometry(1, 14, 8, 0, 6.3, 0, 1.55), 0, 1.675, -0.012, -0.25, 0, 0, 0.088, 0.1, 0.104), hair));
    // Bein (Hüfte im Ursprung), Arm (Schulter im Ursprung), Unterarm (Ellbogen im Ursprung)
    const g = ff ? 1.18 : 1; R.leg.push(T(cap(0.092 * g, 0.066 * g, 0.42), legs), T(U.xf(cap(0.066 * g, 0.052 * g, 0.36), 0, -0.42, -0.005), legs), T(U.xf(cap(0.05, 0.045, 0.1), 0, -0.76, 0.0), 0x111214), T(LO ? U.box(0.1, 0.075, 0.27, 0, -0.86, 0.045) : U.rbox(0.1, 0.075, 0.27, 0.035, 0, -0.86, 0.045), 0x111214));
    if (ff) R.leg.push(T(U.cyl(0.074, 0.045, 0, -0.62, -0.005, 'y', 12), YB), T(U.cyl(0.0745, 0.02, 0, -0.6, -0.005, 'y', 12), SIL));
    R.arm.push(T(cap(0.066 * g, 0.05 * g, 0.28), cloth)); if (ff) R.arm.push(T(U.cyl(0.067, 0.04, 0, -0.17, 0, 'y', 12), YB));
    R.fore.push(T(cap(0.05 * g, 0.04 * g, 0.24), cloth), T(U.xf(cap(0.04, 0.032, 0.07), 0, -0.27, 0, 0, 0, 0, 1, 1, 0.75), ff ? 0x24272b : skin)); if (ff) R.fore.push(T(U.cyl(0.055, 0.035, 0, -0.17, 0, 'y', 12), YB));
    return R;
  }
  let skinMat = null;
  function person(kind) {
    if (!skinMat) skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
    const g = new THREE.Group(), ff = kind === 'ff' || kind === 'helper', r = Math.random, cloth = ff ? 0x1f2836 : kind === 'police' ? 0x1c2c4a : kind === 'medic' ? 0xc23a1c : [0x35506e, 0x7a3b32, 0x3f5a44, 0x8a8478][(r() * 4) | 0];
    const R = bodyParts(ff, cloth, ff ? 0x1c2431 : 0x2a2d33, [0xd3a587, 0xc08a68, 0x8a5a3c][(r() * 3) | 0], [0x3a2a1e, 0x15110d, 0x6a5030][(r() * 3) | 0]);
    if (kind === 'police' || kind === 'medic') {
      const vest = (a, b, c) => T(U.xf(lathe([[0.176, a], [0.19, a], [0.192, b], [0.178, b]], 18), 0, 0, 0, 0, 0, 0, 1.15, 1, 0.76), c); if (kind === 'police') R.torso.push(T(U.xf(lathe([[0.17, 0.86], [0.166, 1.04], [0.186, 1.24], [0.19, 1.36], [0.14, 1.45]], 18), 0, 0, 0, 0, 0, 0, 1.14, 1, 0.75), 0xd8e23a)); R.torso.push(vest(1.0, 1.05, 0xc9ccd0), vest(1.18, 1.23, 0xc9ccd0));
      if (kind === 'police') R.head.push(T(U.xf(lathe([[0.1, 0], [0.105, 0.03], [0.125, 0.07], [0.001, 0.085]], 18), 0, 1.71, -0.005), 0x16223a), T(U.xf(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 16, 1, false, -1.2, 2.4), 0, 1.712, 0.045, 0.15), 0x0c1018));
    }
    const mk = (l) => { const m = U.mesh(l, skinMat, { crease: 70 }); return m; };
    g.add(mk(R.torso.concat(R.head)));
    const leg = (s) => { const h = new THREE.Group(); h.position.set(s * 0.1, 0.9, 0); h.add(mk(R.leg)); g.add(h); return h; };
    const arm = (s) => { const a = new THREE.Group(), e = new THREE.Group(); a.position.set(s * (ff ? 0.235 : 0.215), 1.4, 0); a.add(mk(R.arm)); e.position.y = -0.29; e.add(mk(R.fore)); a.add(e); g.add(a); a.userData.e = e; return a; };
    const P = { g, lL: leg(-1), lR: leg(1), aL: arm(-1), aR: arm(1), hand: new THREE.Object3D(), ph: 0, nozzle: null };
    P.aL.rotation.z = -0.1; P.aR.rotation.z = 0.1;
    // Hand zu einem Punkt führen (Zwei-Gelenk-Arm, Ellbogen nach unten außen)
    const dn = new THREE.Vector3(0, -1, 0), d = new THREE.Vector3(), pole = new THREE.Vector3(), el = new THREE.Vector3(), q = new THREE.Quaternion();
    P.reach = function (A, x, y, z) {
      const s = Math.sign(A.position.x), L1 = 0.29, L2 = 0.29; d.set(x, y, z).sub(A.position); const len = Math.min(d.length(), L1 + L2 - 0.01); d.normalize();
      const c = (L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), h = Math.sqrt(Math.max(0, 1 - c * c)) * L1; pole.set(s * 0.6, -1, -0.2); pole.addScaledVector(d, -pole.dot(d)).normalize();
      el.copy(d).multiplyScalar(c * L1).addScaledVector(pole, h); A.quaternion.setFromUnitVectors(dn, el.clone().normalize());
      const f = d.clone().multiplyScalar(len).sub(el).normalize().applyQuaternion(q.copy(A.quaternion).invert()); A.userData.e.quaternion.setFromUnitVectors(dn, f);
    };
    // Schritt: v = Tempo in m/s
    P.walk = function (v, dt, swing) { P.ph += v * dt * 4.3; const a = Math.min(0.62, v * 0.36), s = Math.sin(P.ph); P.lL.rotation.x = s * a; P.lR.rotation.x = -s * a; if (swing) { P.aL.rotation.x = -s * a * 0.8; P.aR.rotation.x = s * a * 0.8; P.aL.userData.e.rotation.x = P.aR.userData.e.rotation.x = -0.25 - a * 0.5; } return Math.abs(Math.cos(P.ph)) * a * 0.045; };
    if (ff) {
      const nz = new THREE.Group(); nz.position.set(0.1, 1.13, 0.4); g.add(nz);
      nz.add(U.mesh([T(U.cyl(0.028, 0.26, 0, 0, 0.1, 'z', 12, 0.024), 0xb9bdc2), T(U.cyl(0.04, 0.09, 0, 0, 0.26, 'z', 14, 0.045), 0x15171a), T(U.cyl(0.036, 0.1, 0, 0, -0.08, 'z', 12), 0xb0121a), T(U.beam(0, -0.02, 0.1, 0, -0.14, 0.07, 0.03), 0x15171a), T(U.beam(0, 0.03, 0.02, 0, 0.09, 0.08, 0.022), 0xb0121a)], G.mat.steel));
      P.hand.position.set(0, 0, 0.32); nz.add(P.hand); P.nozzle = nz; nz.visible = kind !== 'helper';
      const v = new THREE.Vector3(); P.aim = function () { nz.updateMatrix(); v.set(0, -0.12, 0.08).applyMatrix4(nz.matrix); P.reach(P.aR, v.x + 0.02, v.y + 0.02, v.z - 0.05); v.set(-0.02, -0.03, 0.18).applyMatrix4(nz.matrix); P.reach(P.aL, v.x - 0.03, v.y, v.z - 0.05); };
      if (kind !== 'helper') P.aim();
    }
    g.traverse((x) => { if (x.isMesh) x.castShadow = true; });
    return P;
  }
  FW.Model = { lf, dl, person, bodyParts, textDecal };
})();
