/* Feuerwehr-Simulator – Brand-Logik: Brandherde mit Flamme, Glut, Brennstoff und Nässe; Ausbreitung, Wiederaufflammen, Scheiben, Ruß, Flackerlicht */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U, G = FW.Gfx;
  const rnd = Math.random, sr = () => rnd() * 2 - 1;

  let sootTex = null, glowTex = null, scorchTex = null, pitTex = null;
  function textures() {
    if (sootTex) return;
    sootTex = G.label(128, 256, (g) => {
      g.clearRect(0, 0, 128, 256); const r = U.rng(9);
      for (let i = 0; i < 260; i++) { const x = 64 + (r() + r() + r() - 1.5) * 60, y = 256 - r() * r() * 250, rad = 10 + r() * 26, k = (y / 256); const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(8,7,6,' + 0.16 * k + ')'); gr.addColorStop(1, 'rgba(8,7,6,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    }, true);
    const [c, g] = U.canvas(64, 64), gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, '#ffd28a'); gr.addColorStop(0.4, '#ff7a1c'); gr.addColorStop(1, '#5a1200'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const r = U.rng(4); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '255,220,150' : '60,10,0') + ',' + r() * 0.35 + ')'; g.beginPath(); g.ellipse(r() * 64, r() * 64, 3 + r() * 9, 6 + r() * 14, 0, 0, 6.3); g.fill(); }
    glowTex = new THREE.CanvasTexture(c);
    pitTex = G.label(256, 256, (g2) => { g2.clearRect(0, 0, 256, 256); const q = U.rng(21), pts = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, d = 72 + q() * 34; pts.push([128 + Math.cos(a) * d, 128 + Math.sin(a) * d]); } const path = (k) => { g2.beginPath(); pts.forEach((p, i) => { const x = 128 + (p[0] - 128) * k, y = 128 + (p[1] - 128) * k; if (i) g2.lineTo(x, y); else g2.moveTo(x, y); }); g2.closePath(); }; g2.filter = 'blur(6px)'; g2.fillStyle = 'rgba(12,8,6,.85)'; path(1.12); g2.fill(); g2.filter = 'none'; g2.fillStyle = '#ff7a20'; path(1); g2.fill(); g2.fillStyle = '#c23a08'; path(0.93); g2.fill(); g2.fillStyle = '#1a0a05'; path(0.86); g2.fill(); g2.lineWidth = 3; for (let i = 0; i < 9; i++) { g2.strokeStyle = i % 2 ? '#e8641a' : '#4a1a0a'; g2.beginPath(); const y = 60 + i * 17; g2.moveTo(50 + q() * 20, y); g2.lineTo(190 + q() * 20, y + q() * 14 - 7); g2.stroke(); } }, true);
    scorchTex = G.label(128, 128, (g2) => { g2.clearRect(0, 0, 128, 128); const q = U.rng(3); for (let i = 0; i < 70; i++) { const a = q() * 6.28, d = q() * q() * 46, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, R = 8 + q() * 20, z = g2.createRadialGradient(x, y, 0, x, y, R); z.addColorStop(0, 'rgba(8,7,6,.2)'); z.addColorStop(1, 'rgba(8,7,6,0)'); g2.fillStyle = z; g2.fillRect(0, 0, 128, 128); } }, true);
  }

  function create(scene, P, post) {
    textures();
    const F = { nodes: [], props: [], intensity: 0, active: 0, burning: 0, embers: 0, peak: 0, onEvent: null, near: 0, frozen: false, steamT: 0 };
    const root = new THREE.Group(); scene.add(root);
    const lights = [];
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xff6418, 0, 60, 1.7); l.userData = { node: null, k: 0 }; scene.add(l); lights.push(l); }
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x020202 });
    const ev = (n, a) => { if (F.onEvent) F.onEvent(n, a); };

    // o: x,y,z, n:[nx,ny,nz], size, mass, kind ('win','gate','obj','roof'), flame, core, fuel, w,h (Öffnung), prop
    F.add = function (o) {
      const n = { x: o.x, y: o.y, z: o.z, nx: o.n ? o.n[0] : 0, ny: o.n ? o.n[1] : 1, nz: o.n ? o.n[2] : 0, size: o.size || 1, mass: o.mass || 1, kind: o.kind || 'obj', flame: o.flame || 0, core: o.core || 0, fuel: o.fuel || 260,
        wet: 0, out: false, ever: (o.core || 0) > 0.3, burst: (o.kind !== 'win' && o.kind !== 'gate') || !!o.open, burnT: 0, tHot: 0, neigh: [], aF: 0, aS: 0, aK: 0, seed: rnd(), prop: o.prop || null, w: o.w || 1.22, h: o.h || 1.62, fl: 0, steam: 0, person: !!o.person };
      if (n.kind === 'win' || n.kind === 'gate') {
        const yaw = Math.atan2(n.nx, n.nz);
        const gm = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
        n.glow = new THREE.Mesh(new THREE.PlaneGeometry(n.w, n.h), gm); n.glow.position.set(n.x + n.nx * 0.03, n.y, n.z + n.nz * 0.03); n.glow.rotation.y = yaw; n.glow.renderOrder = 3;
        n.hole = new THREE.Mesh(new THREE.PlaneGeometry(n.w, n.h), holeMat); n.hole.position.set(n.x + n.nx * 0.02, n.y, n.z + n.nz * 0.02); n.hole.rotation.y = yaw; n.hole.visible = false;
        const sm = new THREE.MeshBasicMaterial({ map: sootTex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        n.soot = new THREE.Mesh(new THREE.PlaneGeometry(n.w * 1.7, n.h * 2.1), sm); n.soot.position.set(n.x + n.nx * 0.025, n.y + n.h * 1.2, n.z + n.nz * 0.025); n.soot.rotation.y = yaw; n.soot.renderOrder = 2;
        root.add(n.hole, n.soot, n.glow); n.hole.visible = n.burst;
      }
      if (n.kind === 'roof') { n.pit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: pitTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); n.pit.position.set(n.x, n.y - 0.24, n.z); n.pit.rotation.y = n.seed * 6; n.pit.visible = false; n.pit.renderOrder = 2; root.add(n.pit); }
      F.nodes.push(n); return n;
    };
    F.link = function (a, b, k) { a.neigh.push([b, k]); b.neigh.push([a, k]); };
    // verbindet nahe Brandherde; nach oben greift Feuer schneller über
    F.autoLink = function (maxD, k) {
      const N = F.nodes;
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
        const a = N[i], b = N[j], d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); if (d > maxD) continue;
        const base = k * (1 - 0.5 * d / maxD), up = b.y - a.y;
        a.neigh.push([b, base * (up > 0.5 ? 1.7 : up < -0.5 ? 0.45 : 1)]); b.neigh.push([a, base * (up < -0.5 ? 1.7 : up > 0.5 ? 0.45 : 1)]);
      }
    };
    F.ignite = function (n, core) { n.core = Math.max(n.core, core == null ? 0.7 : core); n.out = false; n.ever = true; n.wet = 0; };
    F.clear = function () {
      for (const n of F.nodes) for (const m of [n.glow, n.hole, n.soot, n.pit]) if (m) { root.remove(m); m.geometry.dispose(); if (m.material !== holeMat) m.material.dispose(); }
      for (const p of F.props) { scene.remove(p.obj); if (p.scorch) scene.remove(p.scorch); }
      F.nodes.length = 0; F.props.length = 0; F.intensity = F.active = F.burning = F.embers = F.peak = 0;
      for (const l of lights) { l.intensity = 0; l.userData.node = null; }
      if (post && post.heat) for (const h of post.heat) h.w = 0;
    };
    // Wasser trifft bei (x,y,z): Liter, Sprühstrahl? → 0 daneben, 1 Brandherd getroffen (kalt), 2 heiß getroffen
    F.hit = function (x, y, z, liters, spray, vx, vy, vz) {
      let hot = 0;
      // Der Tropfen fliegt weiter, bis er einem Brandherd am nächsten ist (oder die Wand erreicht) – erst dann wirkt er auf alles in Reichweite
      for (const n of F.nodes) {
        const R = n.size * 0.85 + (spray ? 1.9 : 1.1), dx = x - n.x, dy = y - n.y, dz = z - n.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R) continue;
        if (n.flame < 0.04 && n.core < 0.1) continue;                    // Kaltes hält den Strahl nicht auf
        if (n.ny < 0.5 ? dx * n.nx + dz * n.nz < 0.45 : dx * vx + dy * vy + dz * vz > 0 || d2 < n.size * n.size * 0.16) { hot = 1; break; }
      }
      if (!hot) return 0;
      for (const n of F.nodes) {
        const R = n.size * 0.85 + (spray ? 1.9 : 1.1), dx = x - n.x, dy = y - n.y, dz = z - n.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R) continue;
        const w = 1 - 0.6 * d2 / (R * R), eff = (liters * w * (spray ? 1.5 : 1)) / n.mass;
        if (n.flame > 0.05 || n.core > 0.12) { hot = 2; n.steam += eff; }
        n.flame = Math.max(0, n.flame - eff * 0.055); n.core = Math.max(0, n.core - eff * 0.0095); n.wet = Math.min(1.6, n.wet + eff * 0.055);
      }
      return hot;
    };
    function burst(n) {
      n.burst = true; n.hole.visible = true; ev('glass', n);
      const big = n.kind === 'gate' ? 2 : 1;
      for (let i = 0; i < 26 * big; i++) P.emit(5, n.x + n.nx * 0.2 + n.nz * sr() * n.w * 0.5, n.y + sr() * n.h * 0.5, n.z + n.nz * 0.2 + n.nx * sr() * n.w * 0.5, n.nx * (2 + rnd() * 4) + sr() * 1.5, rnd() * 2.5, n.nz * (2 + rnd() * 4) + sr() * 1.5, 1.6 + rnd(), 0.07 + rnd() * 0.12, 0.05, 1, 0, 0, 9.8, 0.1, 0);
      for (let i = 0; i < 8; i++) P.emit(0, n.x + n.nx * 0.4, n.y + sr() * 0.4, n.z + n.nz * 0.4, n.nx * (3 + rnd() * 3), 1 + rnd() * 2, n.nz * (3 + rnd() * 3), 0.5 + rnd() * 0.3, n.size * 1.4, n.size * 0.5, 1, 1.2, 0, 0, 0.5, 1.6);
    }

    let lt = 0;
    const v = new THREE.Vector3();
    F.update = function (dt, cam, time) {
      let sum = 0, act = 0, burn = 0, emb = 0, near = 0;
      const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, Q = P.scale;
      for (const n of F.nodes) {
        // ---------- Logik ----------
        const burnt = n.fuel <= 0;
        if (F.frozen) { /* Brand steht still, bis der Einsatz übernommen ist */ } else if (!n.out) {
          const canBurn = n.core > 0.3 && n.wet < 0.75 && !burnt;
          if (canBurn) n.flame = Math.min(1, n.flame + dt * (0.1 + 0.22 * n.core) * (1 - n.wet * 0.9));
          else if (n.core > 0.2 && n.wet < 0.35 && !burnt) n.flame = Math.min(0.35, n.flame + dt * 0.03 * n.core);       // Glutnest glimmt wieder auf
          else n.flame = Math.max(0, n.flame - dt * 0.5);
          if (n.flame > 0.12) { n.core = Math.min(1, n.core + dt * 0.07 * n.flame); n.fuel -= dt * n.flame; n.burnT += dt * n.flame; n.ever = true; if (!n.ignT) { n.ignT = time; ev('ignite', n); } }
          else n.core = Math.max(0, n.core - dt * (burnt ? 0.06 : n.core > 0.3 ? 0.004 : n.ever ? 0.012 : 0.0008));
          if (n.ever && n.core < 0.08 && n.flame < 0.02) { n.out = true; n.flame = 0; }
          for (const [m, k] of n.neigh) if (m.fuel > 0 && n.flame > 0.3) { m.core = Math.min(1, m.core + n.flame * k * dt * Math.max(0, 1 - m.wet * 1.4) * (m.out ? 0.3 : 1)); if (m.out && m.core > 0.3) { m.out = false; } }
        } else if (n.core > 0.3 && n.wet < 0.5) n.out = false;
        n.wet = Math.max(0, n.wet - dt * (0.012 + 0.05 * n.core));
        if (!n.burst && (n.kind === 'win' || n.kind === 'gate')) { if (n.flame > 0.55) n.tHot += dt; if (n.tHot > (n.kind === 'gate' ? 9 : 4.5)) burst(n); }
        if (n.kind === 'win' && n.person && n.flame > 0.3) n.personHot = true;
        // ---------- Bild ----------
        const fl = n.flame * (n.burst ? 1 : 0.22);                   // hinter der Scheibe kommt wenig nach außen
        const flick = 0.75 + 0.25 * Math.sin(time * 11 + n.seed * 40) * Math.sin(time * 6.3 + n.seed * 17) + 0.12 * Math.sin(time * 23 + n.seed * 9);
        n.fl = fl * flick;
        if (n.glow) { const g = (n.flame * 1.0 + n.core * 0.25) * flick * (n.burst ? 0.7 : 1) * (n.out ? 0 : 1) * (P.gain || 1) * (n.kind === 'gate' ? 0.6 : 1); n.glow.material.color.setRGB(g, g * 0.7, g * 0.4); n.glow.visible = g > 0.01; n.soot.material.opacity = Math.min(0.92, n.burnT / 28); }
        if (n.pit) { const g = Math.min(1, n.burnT / 40); n.pit.visible = g > 0.05; n.pit.scale.setScalar(n.size * (0.8 + 2.4 * g)); const h = 0.12 + 1.5 * Math.max(n.flame, n.core * 0.4) * flick; n.pit.material.color.setRGB(h, h, h); }
        if (n.prop) n.prop.burn = Math.max(n.prop.burn, Math.min(1, n.burnT / 22));
        const live = !n.out && (n.ever || n.core > 0.1); if (live) act++; if (n.flame > 0.12) burn++; else if (live) emb++;
        sum += n.flame * n.size;
        const dx = n.x - cx, dy = n.y - cy, dz = n.z - cz, d = Math.hypot(dx, dy, dz);
        near += (n.flame * n.size) / (1 + d * d * 0.004);
        if (d > 420) continue;
        const lod = (d < 60 ? 1 : d < 140 ? 0.65 : 0.4) * Q, s = n.size, tx = n.nz, tz = -n.nx, wall = n.ny < 0.5;
        if (fl > 0.03) {
          // stehende Flammen: mehrere züngelnde Flächen nebeneinander und hintereinander
          const span = wall ? n.w * 0.74 : s * 0.9, ns = Math.max(2, Math.min(7, Math.round((span / (s * 0.42) + 1) * Math.min(1, lod + 0.25)))), by = n.y - (wall ? n.h * 0.42 : 0.5 * s);
          for (let j = 0; j < ns; j++) {
            const u = ns > 1 ? j / (ns - 1) - 0.5 : 0, sd = (n.seed + j * 0.377) % 1, pulse = 0.82 + 0.18 * Math.sin(time * (5 + sd * 4) + sd * 30), mid = 1 - Math.abs(u) * 0.7, w = s * (1.05 + 0.45 * sd), hgt = (1.5 + 0.95 * mid) * pulse * (0.45 + 0.55 * fl), dep = wall ? 0.12 + 0.3 * sd : (sd - 0.5) * s * 0.7;
            P.draw(6, n.x + tx * u * span + n.nx * dep + (wall ? 0 : sd - 0.5) * 0.5 * s, by + w * hgt * 0.5, n.z + tz * u * span + n.nz * dep + (wall ? 0 : (sd * 3.7 % 1) - 0.5) * 0.9 * s, w, 0.1, sd, Math.min(1, fl * 1.5) * 0.85, 0.8 + 0.4 * fl, 0, n.nx * hgt * 0.28 + P.wind.x * 0.12, hgt, n.nz * hgt * 0.28 + P.wind.z * 0.12);
          }
          n.aF += dt * 3.2 * fl * (0.6 + 0.4 * s) * lod;
          while (n.aF >= 1) {
            n.aF -= 1; const a = sr() * (wall ? n.w * 0.42 : s * 0.5), b = wall ? sr() * n.h * 0.3 : 0, o = 0.15 + rnd() * 0.3 * s, up = (2.0 + rnd() * 2.4) * Math.sqrt(s);
            P.emit(0, n.x + tx * a + n.nx * o + (wall ? 0 : sr() * s * 0.5 * (1 - Math.abs(n.nx))), n.y + b + (wall ? 0.1 : rnd() * 0.3), n.z + tz * a + n.nz * o + (wall ? 0 : sr() * s * 0.5 * (1 - Math.abs(n.nz))),
              n.nx * (0.5 + rnd() * 1.2) + P.wind.x * 0.25, up, n.nz * (0.5 + rnd() * 1.2) + P.wind.z * 0.25, (0.4 + rnd() * 0.4) * Math.sqrt(s), s * (0.4 + rnd() * 0.35), s * 0.2, 0.7, 0.6 + 0.4 * rnd() * fl, 0, 0, 0.4, 1.9);
          }
          n.aK += dt * 5 * fl * s * lod;
          while (n.aK >= 1) { n.aK -= 1; P.emit(3, n.x + n.nx * 0.4 + sr() * s * 0.4, n.y + rnd() * s, n.z + n.nz * 0.4 + sr() * s * 0.4, n.nx * 1.5 + sr() * 1.8 + P.wind.x, 2.5 + rnd() * 4.5, n.nz * 1.5 + sr() * 1.8 + P.wind.z, 0.8 + rnd() * 1.4, 0.07 + rnd() * 0.06, 0.03, 1, 0, 0, 1.6, 0.35, 2.4); }
        }
        // Rauch: dunkel und dick bei offener Flamme, dünn und hell über Glut und nassem Brandgut
        const smk = n.out ? 0 : fl * (1.6 + 0.5 * s) + (n.core > 0.1 ? 0.3 + n.flame * 0.9 : 0);
        if (smk > 0) {
          n.aS += dt * smk * lod * 1.7;
          while (n.aS >= 1) {
            n.aS -= 1; const big = fl > 0.2, o = wall ? 0.5 + rnd() * 0.5 : 0;
            P.emit(1, n.x + n.nx * o + sr() * s * 0.4, n.y + (wall ? n.h * 0.45 : s * 1.3) + rnd() * 0.5, n.z + n.nz * o + sr() * s * 0.4, n.nx * (0.5 + rnd() * 0.6) + sr() * 0.3, (3.2 + rnd() * 1.6) * (big ? 1 : 0.4), n.nz * (0.5 + rnd() * 0.6) + sr() * 0.3,
              (big ? 13 + rnd() * 7 : 4 + rnd() * 3), s * (big ? 1.0 : 0.5), (big ? 4 + s * 3.2 + rnd() * 5 : s * 2.4), big ? 0.6 + 0.25 * fl : 0.2, Math.min(0.85, 0.02 + rnd() * 0.09 + n.wet * 0.4 + (big ? 0 : 0.35)), fl * 0.8, big ? -0.3 : -0.2, big ? 0.11 : 0.3, 0);
          }
        }
        // Dampf, wenn Wasser auf Heißes trifft
        if (n.steam > 0) { let k = Math.min(3, n.steam * 3 * lod + 0.3); n.steam = 0; while (k > 0 && rnd() < k--) P.emit(2, n.x + n.nx * 0.5 + sr() * s * 0.5, n.y + sr() * 0.5, n.z + n.nz * 0.5 + sr() * s * 0.5, n.nx * 1.2 + sr(), 1.5 + rnd() * 2, n.nz * 1.2 + sr(), 2 + rnd() * 2, s * 0.8, s * 3.2, 0.3, 0.95, 0, -0.3, 0.6, 0); }
      }
      for (const p of F.props) if (p.burn > p.shown + 0.02) { p.shown = p.burn; for (const m of p.mats) { m.m.color.copy(m.c).lerp(m.k, Math.min(1, p.burn * 1.15) * 0.96); if (m.r == null) m.r = m.m.roughness; m.m.roughness = U.lerp(m.r, 0.97, p.burn); m.m.metalness *= 0.97; if (m.m.clearcoat != null) m.m.clearcoat = 0.8 * Math.max(0, 1 - p.burn * 1.6); m.m.envMapIntensity = U.lerp(1.2, 0.35, p.burn); } if (p.scorch) p.scorch.material.opacity = p.burn * 0.8; }
      F.intensity = sum; F.active = act; F.burning = burn; F.embers = emb; F.near = near; F.peak = Math.max(F.peak, burn);
      // ---------- Flackerlicht: die drei stärksten Brandherde nahe der Kamera ----------
      lt -= dt;
      if (lt <= 0) {
        lt = 0.25; const cand = F.nodes.filter((n) => n.fl > 0.04).map((n) => [n, (n.fl * n.size) / (1 + Math.hypot(n.x - cx, n.z - cz) / 50)]).sort((a, b) => b[1] - a[1]);
        const pick = [];
        for (const c of cand) { if (pick.length >= 3) break; if (pick.every((p) => Math.hypot(p.x - c[0].x, p.y - c[0].y, p.z - c[0].z) > 3.5)) pick.push(c[0]); }
        for (let i = 0; i < 3; i++) { const l = lights[i], want = pick[i] || null; if (l.userData.node !== want && (l.userData.k < 0.05 || !want || pick.indexOf(l.userData.node) < 0)) { l.userData.node = want; } }
      }
      const night = G.u.uNight.value;
      for (const l of lights) {
        const n = l.userData.node, tgt = n ? n.fl * Math.sqrt(n.size) : 0; l.userData.k = U.damp(l.userData.k, tgt, 6, dt);
        if (n) l.position.set(n.x + n.nx * (1.2 + n.size * 0.5), n.y + 0.6 + n.ny * n.size, n.z + n.nz * (1.2 + n.size * 0.5));
        l.intensity = l.userData.k * (2.0 - night * 0.5) * (0.85 + 0.15 * Math.sin(time * 31 + l.id)); l.distance = 34 + (n ? n.size * 14 : 0);
      }
      // ---------- Hitzeflimmern ----------
      if (post && post.heat) {
        const hs = F.nodes.filter((n) => n.fl > 0.15).sort((a, b) => b.fl * b.size - a.fl * a.size).slice(0, 4);
        for (let i = 0; i < 4; i++) {
          const h = post.heat[i], n = hs[i]; h.w = 0; if (!n) continue;
          v.set(n.x, n.y + n.size * 1.6, n.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 1.4 || Math.abs(v.y) > 1.6) continue;
          const d = Math.hypot(n.x - cx, n.y - cy, n.z - cz); if (d > 90) continue;
          h.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, Math.min(0.22, (n.size * 0.9 + 0.3) / d * cam.projectionMatrix.elements[5] * 0.5), Math.min(1, n.fl * 1.3) * U.smooth(90, 50, d));
        }
      }
    };

    // ---------- Brennbare Gegenstände ----------
    function prop(obj, mats) { const p = { obj, mats: mats.map((m) => ({ m, c: m.color.clone(), k: new THREE.Color(0.034, 0.027, 0.023) })), burn: 0, shown: 0 }; scene.add(obj);
      // Brandfleck auf dem Boden
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); sc.position.set(obj.position.x, obj.position.y + 0.025, obj.position.z); sc.renderOrder = 2; scene.add(sc); p.scorch = sc; F.props.push(p); return p; }
    F.pallets = function (x, z, n) {
      const mat = new THREE.MeshStandardMaterial({ color: U.col(0xb08a55), roughness: 0.9 }), parts = [], r = U.rng((x * 7 + z) | 0);
      for (let k = 0; k < (n || 6); k++) { const y = 0.14 + k * 0.15; for (let i = 0; i < 5; i++) parts.push(U.box(1.2, 0.022, 0.1, 0, y + 0.06, -0.35 + i * 0.175, 0, (r() - 0.5) * 0.02)); for (const bx of [-0.5, 0, 0.5]) parts.push(U.box(0.1, 0.1, 0.8, bx, y, 0)); }
      const m = new THREE.Mesh(U.merge(parts, false), mat); m.position.set(x, 0.12, z); m.rotation.y = r() * 0.5; m.castShadow = m.receiveShadow = true;
      return prop(m, [mat]);
    };
    F.dumpster = function (x, z, yaw) {
      const mat = new THREE.MeshStandardMaterial({ color: U.col(0x2e5a3a), roughness: 0.6 }), mat2 = new THREE.MeshStandardMaterial({ color: U.col(0x1a1c1e), roughness: 0.8 });
      const g = new THREE.Group(), a = new THREE.Mesh(U.merge([U.box(1.3, 1.0, 0.9, 0, 0.68, 0), U.box(1.36, 0.06, 0.96, 0, 1.2, 0, 0.1)], false), mat), b = new THREE.Mesh(U.merge([U.cyl(0.1, 0.06, -0.5, 0.1, 0.35, 'x', 10), U.cyl(0.1, 0.06, 0.5, 0.1, 0.35, 'x', 10), U.cyl(0.1, 0.06, -0.5, 0.1, -0.35, 'x', 10), U.cyl(0.1, 0.06, 0.5, 0.1, -0.35, 'x', 10)], false), mat2);
      a.castShadow = b.castShadow = true; g.add(a, b); g.position.set(x, 0.12, z); g.rotation.y = yaw || 0;
      return prop(g, [mat]);
    };
    F.car = function (x, z, yaw, color) {
      const c = FW.Traffic.wreck(color == null ? 0x7a8894 : color); c.obj.position.set(x, 0, z); c.obj.rotation.y = yaw;
      return prop(c.obj, c.mats);
    };
    return F;
  }
  FW.Fire = { create };
})();
