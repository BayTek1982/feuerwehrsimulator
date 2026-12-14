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
    paint.push(T(U.rbox(2 * hw, ch - 0.95, cz1 - cz0, 0.16, 0, (ch + 0.95) / 2, (cz0 + cz1) / 2), RED));
    matte.push(T(U.rbox(2 * hw + 0.06, 0.4, 0.3, 0.08, 0, 0.72, cz1 - 0.08), 0x25272a));                             // Stoßstange
    matte.push(T(U.box(1.5, 0.42, 0.04, 0, 1.2, cz1 + 0.012), 0x101112));                                              // Kühlergrill
    for (let k = 0; k < 5; k++) steel.push(T(U.box(1.42, 0.02, 0.03, 0, 1.04 + k * 0.08, cz1 + 0.03), 0x9aa0a6));
    for (const s of [-1, 1]) {
      matte.push(T(U.box(0.34, 0.2, 0.04, s * 0.98, 1.16, cz1 + 0.012), 0x0c0d0e));
      matte.push(T(U.box(0.05, 0.5, 0.05, s * (hw + 0.16), 2.25, cz1 - 0.3), DARK), T(U.box(0.26, 0.05, 0.05, s * (hw + 0.08), 2.45, cz1 - 0.3), DARK), T(U.rbox(0.06, 0.46, 0.22, 0.02, s * (hw + 0.2), 2.22, cz1 - 0.34), 0x151617));   // Spiegel
      matte.push(T(U.box(0.34, 0.05, 0.8, s * (hw - 0.1), 0.56, cz1 - 1.0), 0x303236), T(U.rbox(0.4, 0.07, 1.35, 0.03, s * 1.05, 1.1, o.axF), 0x18191b));                                                             // Tritt, Radlauf
      // Tür-Fugen und Griffe
      for (const dz of o.doors) { matte.push(T(U.box(0.012, ch - 1.25, 0.02, s * (hw + 0.002), (ch + 0.95) / 2 - 0.05, dz), 0x4a0a0e)); steel.push(T(U.box(0.03, 0.04, 0.16, s * (hw + 0.012), 1.6, dz + 0.14), 0xc9ccd0)); }
      // Leuchtstreifen
      paint.push(T(U.box(0.014, 0.2, o.front - o.rear - 0.25, s * (hw + 0.006), 1.22, (o.front + o.rear) / 2), YEL));
      paint.push(T(U.box(0.014, 0.05, cz1 - cz0 - 0.25, s * (hw + 0.006), 1.4, (cz0 + cz1) / 2), WHITE));
    }
    // Scheiben (innen dunkel hinterlegt)
    const glass = new THREE.Group(), gm = G.mat.glass.clone();
    const pane = (w, h, x, y, z, ry, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); glass.add(m); };
    pane(2.2, 0.95, 0, ch - 0.7, cz1 + 0.012, 0);
    for (const s of [-1, 1]) for (let k = 0; k < o.doors.length; k++) { const z0 = o.doors[k] + 0.12, z1 = k + 1 < o.doors.length ? o.doors[k + 1] - 0.1 : cz1 - 0.22; pane(z1 - z0, 0.72, s * (hw + 0.012), ch - 0.68, (z0 + z1) / 2, s * Math.PI / 2);
      matte.push(T(U.xf(new THREE.PlaneGeometry(z1 - z0 + 0.08, 0.8), s * (hw + 0.005), ch - 0.68, (z0 + z1) / 2, 0, s * Math.PI / 2), 0x07080a)); }
    matte.push(T(U.xf(new THREE.PlaneGeometry(2.3, 1.05), 0, ch - 0.7, cz1 + 0.005), 0x07080a));
    // Schürzen zwischen und hinter den Achsen
    for (const s of [-1, 1]) for (const [a, b] of [[o.axF + 0.72, o.front - 0.1], [o.axR + 0.74, o.axF - 0.72], [o.rear + 0.05, o.axR - 0.74]]) if (b - a > 0.2) paint.push(T(U.box(0.05, 0.5, b - a, s * (hw - 0.03), 0.72, (a + b) / 2), a > o.cab0 - 0.5 ? RED : 0x24262a));
    body.add(glass); M.glass = gm;
    // Innenraum für die Kabinen-Sicht
    const cabin = new THREE.Group(), ip = [];
    ip.push(T(U.rbox(2.3, 0.34, 0.5, 0.1, 0, ch - 1.36, cz1 - 0.42), 0x1c1e21), T(U.box(0.42, 0.2, 0.06, -0.55, ch - 1.13, cz1 - 0.6, -0.5), 0x08090a), T(U.box(2.3, 0.12, 0.1, 0, ch - 0.14, cz1 - 0.05), 0x1c1e21));
    for (const s of [-1, 1]) ip.push(T(U.box(0.07, 1.1, 0.07, s * 1.18, ch - 0.7, cz1 - 0.04), 0x1c1e21));
    const sw = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 24), G.mat.rubber); sw.position.set(-0.55, ch - 1.12, cz1 - 0.86); sw.rotation.x = -1.05; cabin.add(sw); M.steerWheel = sw;
    cabin.add(U.mesh(ip, G.mat.matte)); cabin.visible = false; body.add(cabin); M.cabin = cabin;
    M.eye = new THREE.Object3D(); M.eye.position.set(-0.55, ch - 0.62, cz1 - 1.25); body.add(M.eye);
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
      const d = textDecal('FEUERWEHR', 1.5, 0.3, '#f3f1ea'); d.position.set(s * (hw + 0.013), 1.72, cz1 - 1.15); d.rotation.y = s * Math.PI / 2; body.add(d);
      const e = textDecal('112', 0.5, 0.3, '#f3f1ea'); e.position.set(s * (hw + 0.013), 1.72, cz0 + 0.55); e.rotation.y = s * Math.PI / 2; body.add(e);
    }
    const br = textDecal('KOMPASS', 0.8, 0.14, '#d9dce0'); br.position.set(0, 1.52, cz1 + 0.02); body.add(br);
    const pl = textDecal('AUB FW 112', 0.52, 0.11, '#111', '600 44px Arial', '#f4f4f0'); pl.position.set(0, 0.74, cz1 + 0.08); body.add(pl);
    const pr = textDecal('AUB FW 112', 0.52, 0.11, '#111', '600 44px Arial', '#f4f4f0'); pr.position.set(0, 0.8, o.rear - 0.02); pr.rotation.y = Math.PI; body.add(pr);
    const cv = chevrons(2.3, 0.4); cv.position.set(0, 1.12, o.rear - 0.016); cv.rotation.y = Math.PI; body.add(cv);
    // Räder
    for (const [z, front] of [[o.axF, true], [o.axR, false]]) for (const s of [-1, 1]) {
      const w = wheel(!front), piv = new THREE.Group(); piv.position.set(s * (front ? 1.06 : 0.93), 0.52, z); piv.add(w); root.add(piv);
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
  function person(kind) {
    const g = new THREE.Group(), ff = kind !== 'civil';
    const gear = ff ? 0x1d2433 : [0x35506e, 0x7a3b32, 0x3f5a44][(Math.random() * 3) | 0], legs = ff ? 0x1d2433 : 0x2a2d33, skin = 0xd3a587;
    const p = [T(U.cyl(0.085, 0.82, -0.1, 0.43, 0, 'y', 8, 0.07), legs), T(U.cyl(0.085, 0.82, 0.1, 0.43, 0, 'y', 8, 0.07), legs), T(U.rbox(0.42, 0.62, 0.25, 0.09, 0, 1.15, 0), gear),
      T(new THREE.SphereGeometry(0.105, 12, 10).translate(0, 1.63, 0), skin), T(U.box(0.2, 0.1, 0.3, -0.1, 0.05, 0.04), 0x111214), T(U.box(0.2, 0.1, 0.3, 0.1, 0.05, 0.04), 0x111214)];
    if (ff) {
      p.push(T(new THREE.SphereGeometry(0.13, 14, 8, 0, 6.3, 0, 1.75).translate(0, 1.66, 0), YEL), T(U.cyl(0.15, 0.03, 0, 1.63, -0.02, 'y', 14), YEL), T(U.box(0.44, 0.05, 0.27, 0, 1.02, 0), YEL), T(U.box(0.44, 0.05, 0.27, 0, 1.3, 0), 0xc9ccd0),
        T(U.box(0.19, 0.05, 0.19, -0.1, 0.3, 0), YEL), T(U.box(0.19, 0.05, 0.19, 0.1, 0.3, 0), YEL), T(U.rbox(0.26, 0.42, 0.14, 0.05, 0, 1.2, -0.19), 0xc9a21a));
    } else p.push(T(new THREE.SphereGeometry(0.11, 12, 8, 0, 6.3, 0, 1.5).translate(0, 1.65, -0.01), 0x3a2a1e));
    g.add(U.mesh(p, G.mat.matte, { crease: 60 }));
    const arm = (s) => { const a = new THREE.Group(); a.position.set(s * 0.26, 1.38, 0); a.add(U.mesh([T(U.cyl(0.06, 0.6, 0, -0.3, 0, 'y', 8, 0.05), gear), T(new THREE.SphereGeometry(0.06, 8, 6).translate(0, -0.62, 0), ff ? 0x2a2c2f : skin)], G.mat.matte)); g.add(a); return a; };
    const aL = arm(-1), aR = arm(1);
    if (ff) { aL.rotation.x = -1.15; aR.rotation.x = -0.9; aL.rotation.z = 0.25; aR.rotation.z = -0.3; }
    const P = { g, aL, aR, hand: new THREE.Object3D() };
    if (ff) {
      const nz = new THREE.Group(); nz.position.set(0.12, 1.12, 0.42); g.add(nz);
      nz.add(U.mesh([T(U.cyl(0.03, 0.42, 0, 0, 0.1, 'z', 8, 0.022), 0xc4c8cc), T(U.cyl(0.04, 0.1, 0, 0, -0.14, 'z', 8), 0xb0121a)], G.mat.steel));
      P.hand.position.set(0, 0, 0.34); nz.add(P.hand); P.nozzle = nz;
    }
    g.traverse((x) => { if (x.isMesh) x.castShadow = true; });
    return P;
  }
  FW.Model = { lf, dl, person, textDecal };
})();
