/* Feuerwehr-Simulator – Wasser: Strahl als Wurfbahn aus vielen Tropfen, Aufprall, nasse Flecken, Schläuche */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U;
  const N = 520, ND = 220, rnd = Math.random, sr = () => rnd() * 2 - 1;

  function create(scene, P, F, C) {
    const W = { used: 0, boxes: [], hitHot: 0, hitAny: 0, splash: 0 };
    const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), age = new Float32Array(N), lit = new Float32Array(N), on = new Uint8Array(N), spr = new Uint8Array(N), sd = new Float32Array(N), drg = new Float32Array(N);
    let next = 0, acc = 0;
    // ---------- nasse Flecken ----------
    const [dc, dg] = U.canvas(64, 64), gr = dg.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.6, '#bbb'); gr.addColorStop(1, '#000'); dg.fillStyle = gr; dg.fillRect(0, 0, 64, 64);
    const dm = new THREE.MeshStandardMaterial({ color: 0x050505, transparent: true, opacity: 0.55, alphaMap: new THREE.CanvasTexture(dc), roughness: 0.03, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, envMapIntensity: 1.6 });
    const dec = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dm, ND); dec.frustumCulled = false; dec.renderOrder = 2; dec.receiveShadow = true; scene.add(dec);
    const D = { x: new Float32Array(ND), z: new Float32Array(ND), s: new Float32Array(ND) }, m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    let dN = 0, dCount = 0;
    for (let i = 0; i < ND; i++) dec.setMatrixAt(i, zero);
    function wet(x, z) {
      let best = -1;
      for (let k = 0; k < Math.min(dCount, 30); k++) { const i = U.mod(dN - 1 - k, ND); if (Math.abs(D.x[i] - x) < 1.3 && Math.abs(D.z[i] - z) < 1.3) { best = i; break; } }
      if (best < 0) { best = dN; dN = (dN + 1) % ND; dCount = Math.min(ND, dCount + 1); D.x[best] = x; D.z[best] = z; D.s[best] = 0.8; } else { if (D.s[best] >= 4.2) return; D.s[best] += 0.06; }
      m4.compose(v1.set(D.x[best], C.h(D.x[best], D.z[best]) + 0.022, D.z[best]), q0, v2.set(D.s[best], 1, D.s[best])); dec.setMatrixAt(best, m4); dec.instanceMatrix.needsUpdate = true;
    }
    // Strahl: Ursprung, Richtung (Einheitsvektor), Liter je Sekunde, Sprühstrahl?, Austrittstempo
    W.emit = function (dt, ox, oy, oz, dx, dy, dz, lps, spray, v0) {
      const rate = (spray ? 120 : 95) * Math.max(0.6, P.scale); acc += rate * dt; const n = acc | 0; acc -= n; if (!n) return;
      const per = (lps * dt) / n, sp = spray ? 0.2 : 0.016;
      W.used += lps * dt;
      for (let k = 0; k < n; k++) {
        let i = next, t = 0; while (on[i] && t++ < 30) i = (i + 1) % N; next = (i + 1) % N;
        const o = i * 3, f = rnd() * dt, vx = (dx + sr() * sp) * v0, vy = (dy + sr() * sp) * v0, vz = (dz + sr() * sp) * v0;
        pos[o] = ox + vx * f; pos[o + 1] = oy + vy * f; pos[o + 2] = oz + vz * f; vel[o] = vx; vel[o + 1] = vy; vel[o + 2] = vz;
        on[i] = 1; age[i] = f; lit[i] = per; spr[i] = spray ? 1 : 0; sd[i] = rnd(); drg[i] = spray ? 1.15 : 0.1;
      }
    };
    W.update = function (dt) {
      W.hitHot = Math.max(0, W.hitHot - dt * 3); W.hitAny = Math.max(0, W.hitAny - dt * 3); W.splash = Math.max(0, W.splash - dt * 3);
      const B = W.boxes;
      for (let i = 0; i < N; i++) {
        if (!on[i]) continue;
        const o = i * 3; age[i] += dt;
        vel[o + 1] -= 9.81 * dt; const d = Math.max(0, 1 - drg[i] * dt); vel[o] *= d; vel[o + 1] *= d; vel[o + 2] *= d;
        const x = (pos[o] += vel[o] * dt), y = (pos[o + 1] += vel[o + 1] * dt), z = (pos[o + 2] += vel[o + 2] * dt);
        let dead = age[i] > 5, mist = false, fire = 0;
        if (!dead) { fire = F.hit(x, y, z, lit[i], !!spr[i], vel[o], vel[o + 1], vel[o + 2]); if (fire) { dead = true; mist = fire === 1; if (fire === 2) W.hitHot = 1; W.hitAny = 1; } }
        if (!dead && y < C.h(x, z) + 0.04) { dead = true; mist = true; if (rnd() < 0.3) wet(x, z); }
        if (!dead) for (let k = 0; k < B.length; k++) { const b = B[k]; if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.h) { dead = true; mist = true; break; } }
        if (dead) { on[i] = 0; if (mist) { W.splash = 1; if (rnd() < 0.3) P.emit(2, x - vel[o] * dt, y - vel[o + 1] * dt + 0.1, z - vel[o + 2] * dt, sr() * 1.2 - vel[o] * 0.04, 0.6 + rnd() * 1.6, sr() * 1.2 - vel[o + 2] * 0.04, 0.5 + rnd() * 0.5, 0.35, 1.4, 0.2, 0.92, 0, 1.5, 1, 0); } continue; }
        const a = age[i], sp = Math.hypot(vel[o], vel[o + 1], vel[o + 2]) || 1, ux = vel[o] / sp, uy = vel[o + 1] / sp, uz = vel[o + 2] / sp, q = sd[i], q2 = (q * 7.31) % 1 - 0.5, q3 = (q * 13.7) % 1 - 0.5, q4 = (q * 29.3) % 1 - 0.5;
if (spr[i]) {
          // Sprühstrahl: feine Tropfen-Striche in einem Schleier
          const w = 0.12 + a * 1.3; P.draw(2, x, y, z, 0.3 + a * 2.2, 0.4, q, 0.075, 0.95, 0, 0, 0, 0);
          for (let k = 0; k < 3; k++) { const r1 = ((q2 + 0.5) * (k + 1) * 3.1) % 1 - 0.5, r2 = ((q3 + 0.5) * (k + 2) * 2.3) % 1 - 0.5, r3 = ((q4 + 0.5) * (k + 1) * 4.7) % 1 - 0.5; P.draw(4, x + r1 * w, y + r2 * w, z + r3 * w, 0.028 + 0.02 * q, 0, q, 0.6, 0, 0, ux * 9, uy * 9, uz * 9); }
        } else {
          // Vollstrahl: geschlossener Kern, der nach und nach in Strähnen und Tropfen zerfällt
          const w = 0.02 + a * 0.32, core = Math.max(0.16, 0.95 - a * 0.75);
          P.draw(4, x, y, z, 0.075 + a * 0.13, 0, q, core, 0, 0, ux * 11, uy * 11, uz * 11);
          P.draw(4, x + q2 * w * 2, y + q3 * w * 2, z + q4 * w * 2, 0.035 + a * 0.02, 0, (q * 3.3) % 1, 0.7, 0, 0, ux * 9, uy * 9, uz * 9);
          if (a > 0.25) P.draw(2, x, y, z, 0.2 + a * 0.9, 0.4, q, Math.min(0.09, (a - 0.25) * 0.14), 0.95, 0, 0, 0, 0);
        }
      }
    };
    W.clear = function () { on.fill(0); dCount = dN = 0; for (let i = 0; i < ND; i++) dec.setMatrixAt(i, zero); dec.instanceMatrix.needsUpdate = true; W.used = 0; for (const k in hoses) W.hoseOff(k); };

    // ---------- Schläuche ----------
    const hoses = {}, hm = new THREE.MeshStandardMaterial({ color: U.col(0xd8d0b0), roughness: 0.75 });
    W.hose = function (key, ax, ay, az, bx, by, bz, yb) {
      let h = hoses[key]; if (!h) { h = hoses[key] = { mesh: new THREE.Mesh(new THREE.BufferGeometry(), hm), a: new THREE.Vector3(1e9, 0, 0), b: new THREE.Vector3(1e9, 0, 0) }; h.mesh.castShadow = true; h.mesh.frustumCulled = false; scene.add(h.mesh); }
      if (Math.abs(h.a.x - ax) + Math.abs(h.a.z - az) + Math.abs(h.b.x - bx) + Math.abs(h.b.z - bz) + Math.abs(h.b.y - by) < 0.25) return;
      h.a.set(ax, ay, az); h.b.set(bx, by, bz);
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, px = -uz, pz = ux, sl = Math.min(2.2, len * 0.13), g = (x, z) => C.h(x, z) + 0.06, pts = [];
      const add = (x, y, z) => pts.push(new THREE.Vector3(x, y, z));
      add(ax, ay, az); const e = Math.min(1, len * 0.2); add(ax + ux * e, g(ax + ux * e, az + uz * e), az + uz * e);
      if (len > 3) { add(ax + dx * 0.33 + px * sl, g(ax + dx * 0.33 + px * sl, az + dz * 0.33 + pz * sl), az + dz * 0.33 + pz * sl); add(ax + dx * 0.66 - px * sl * 0.7, g(ax + dx * 0.66 - px * sl * 0.7, az + dz * 0.66 - pz * sl * 0.7), az + dz * 0.66 - pz * sl * 0.7); }
      if (by > 0.5) add(bx - ux * e * 0.8, yb == null ? g(bx - ux * e, bz - uz * e) : yb, bz - uz * e * 0.8);
      add(bx, by, bz);
      const cur = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), nP = Math.min(90, 14 + (len * 2.2 | 0)), sm = cur.getPoints(nP);
      for (const p of sm) p.y = Math.max(p.y, C.h(p.x, p.z) + 0.05);
      h.mesh.geometry.dispose(); h.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sm, false, 'centripetal'), nP + 6, 0.04, 8, false); h.mesh.visible = true;
    };
    W.hoseOff = function (key) { const h = hoses[key]; if (h) { h.mesh.visible = false; h.a.x = 1e9; } };
    return W;
  }
  FW.Water = { create };
})();
