/* Feuerwehr-Simulator – Fahrzeug: schweres Fahrgefühl, Druckluftbremse, Pumpe und Tank, Werfer, Drehleiter mit Stützen, Blaulicht */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U;
  const GEARS = [3.5, 7, 11, 15.5, 20, 30];
  const K_HAND = 71, K_MON = 283, K_LAD = 212;                // Durchfluss in l/min = K · Wurzel(bar)

  function create(scene, kind, C) {
    const M = kind === 'dl' ? FW.Model.dl() : FW.Model.lf(), D = M.dims; scene.add(M.root);
    const V = { kind, model: M, x: 0, z: 0, y: 0, yaw: 0, v: 0, dir: 1, steer: 0, rpm: 650, gear: 1, thr: 0, bp: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, acc: 0, slip: 0, blue: false, siren: false, lights: false, hits: 0, hitCool: 0, onHit: null, onHiss: null, dist: 0,
      pump: { on: false, bar: 0, set: 8, flow: 0, demand: 0, tank: kind === 'lf' ? 2000 : 0, cap: kind === 'lf' ? 2000 : 0, hyd: null, supply: false, used: 0 },
      mon: { yaw: 0, pitch: 0.25 }, lad: { yaw: 0, elev: 0, ext: 0, jacks: 0, want: false, vy: 0, ve: 0, vx: 0, ny: 0, np: -0.2, stowing: false, pen: 0 }, blueT: 0, K_HAND, K_MON, K_LAD };
    const bl = [new THREE.PointLight(0x2a62ff, 0, 55, 1.5), new THREE.PointLight(0x2a62ff, 0, 55, 1.5)];
    bl[0].position.set(0, D.cabH + 0.6, D.front - 0.6); bl[1].position.set(0, D.topRear + 0.7, D.rear - 0.3); M.root.add(bl[0], bl[1]);
    const head = new THREE.SpotLight(0xfff0dc, 0, 80, 0.55, 0.7, 1.1); head.position.set(0, 1.3, D.front); head.target.position.set(0, 0.2, D.front + 22); M.root.add(head, head.target);
    const ON = new THREE.Color(0.3, 0.8, 9), OFF = new THREE.Color(0.02, 0.05, 0.3);
    const v1 = new THREE.Vector3(), q1 = new THREE.Quaternion();

    V.place = function (x, z, yaw) { V.x = x; V.z = z; V.yaw = yaw; V.v = 0; V.steer = 0; V.roll = V.pitch = V.rollV = V.pitchV = 0; V.dir = 1; sync(0); };
    V.reset = function () {
      Object.assign(V.pump, { on: false, bar: 0, flow: 0, demand: 0, tank: V.pump.cap, hyd: null, supply: false, used: 0 });
      Object.assign(V.lad, { yaw: 0, elev: 0, ext: 0, jacks: 0, want: false, vy: 0, ve: 0, vx: 0, ny: 0, np: -0.2, stowing: false, pen: 0 }); V.mon.yaw = 0; V.mon.pitch = 0.25; V.blue = V.siren = false; V.hits = 0; V.dist = 0;
    };
    V.stowed = () => V.kind !== 'dl' || (V.lad.jacks < 0.01 && V.lad.elev < 0.01);
    V.ladderReady = () => V.kind === 'dl' && V.lad.jacks > 0.99;
    V.fwd = (out) => out.set(Math.sin(V.yaw), 0, Math.cos(V.yaw));

    function sync(dt) {
      const s = Math.sin(V.yaw), c = Math.cos(V.yaw);
      // Höhe und Neigung aus dem Boden unter den Achsen
      const hf = C.h(V.x + s * D.axF, V.z + c * D.axF), hr = C.h(V.x + s * D.axR, V.z + c * D.axR), hl = C.h(V.x + c, V.z - s), hR = C.h(V.x - c, V.z + s);
      V.y = (hf + hr) / 2 + (V.kind === 'dl' ? U.smooth(0.6, 1, V.lad.jacks) * 0.05 : 0);
      M.root.position.set(V.x, V.y, V.z); M.root.rotation.set(Math.atan2(hr - hf, D.wb), V.yaw, 0, 'YXZ');
      M.body.rotation.set(V.pitch, 0, V.roll + Math.atan2(hR - hl, 2) * 0.6);
      for (const w of M.wheels) { w.mesh.rotation.x += (V.v * dt) / 0.52; if (w.front) w.piv.rotation.y = -V.steer; }
      if (M.steerWheel) M.steerWheel.rotation.z = V.steer * 6;
      if (M.monitor) { M.monitor.yaw.rotation.y = V.mon.yaw; M.monitor.pitch.rotation.x = -V.mon.pitch; }
      if (M.ladder) {
        const L = M.ladder, l = V.lad;
        L.turret.rotation.y = l.yaw; L.boom.rotation.x = -l.elev; for (let k = 1; k < 4; k++) L.sec[k].position.z = l.ext * 6.3; L.basket.rotation.x = l.elev;
        L.nozzleYaw.rotation.y = l.ny; L.nozzlePitch.rotation.x = -l.np;
        M.ram.rotation.x = -l.elev * 0.75 - 0.1; M.ram.scale.z = 1.1 + l.elev * 0.5;
        for (const j of M.jacks) { const a = U.clamp(l.jacks / 0.6, 0, 1), b = U.clamp((l.jacks - 0.6) / 0.4, 0, 1); j.g.position.x = j.s * 0.85 * a; j.foot.position.y = 0.2 - 0.7 * b; }
      }
    }
    // ctrl: drive (−1…1), steer (−1…1, + = rechts), park (Feststellbremse)
    V.update = function (dt, ctrl, env) {
      const P = V.pump, L = V.lad, locked = ctrl.park || !V.stowed() || P.on;
      let d = locked ? 0 : ctrl.drive;
      if (Math.abs(V.v) < 0.4 && Math.abs(d) > 0.1) V.dir = Math.sign(d);
      const thr = Math.max(0, d * V.dir), brk = locked ? 1 : Math.max(0, -d * V.dir);
      V.thr = thr;
      const bp0 = V.bp; V.bp += U.clamp(brk - V.bp, -5 * dt, 3.2 * dt);
      if (bp0 > 0.45 && V.bp <= 0.45 && brk < 0.2 && V.onHiss) V.onHiss();
      const sp = Math.abs(V.v), aMax = V.dir > 0 ? 1.85 : 1.2, vMax = V.dir > 0 ? 27.8 : 5.5;
      let a = sp < vMax ? thr * Math.min(aMax, 262000 / (16000 * Math.max(sp, 1.5))) * V.dir : 0;
      const res = 0.1 + 0.00062 * sp * sp + V.bp * 6.2 + (thr < 0.02 && sp < 3 ? 0.25 : 0);
      let nv = V.v + a * dt; const dv = res * dt; nv = Math.abs(nv) <= dv && thr < 0.02 ? 0 : nv - Math.sign(nv || V.v) * Math.min(dv, Math.abs(nv) + (thr > 0 ? 0 : 0));
      if (thr < 0.02 && nv * V.v < 0) nv = 0;
      V.acc = (nv - V.v) / Math.max(dt, 1e-4); V.v = nv;
      // Lenkung: schwer, bei Tempo kleinerer Einschlag
      const maxA = 0.66 / (1 + (V.v * V.v) / 110), tgt = U.clamp(ctrl.steer, -1, 1) * maxA; V.steer += U.clamp(tgt - V.steer, -1.15 * dt, 1.15 * dt);
      let yr = (-V.v * Math.tan(V.steer)) / D.wb; const aLat = Math.abs(V.v * yr); V.slip = Math.max(0, aLat - 5.2);
      if (aLat > 5.2) yr *= 5.2 / aLat;
      const s0 = Math.sin(V.yaw), c0 = Math.cos(V.yaw); let rx = V.x + s0 * D.axR + s0 * V.v * dt, rz = V.z + c0 * D.axR + c0 * V.v * dt;
      V.yaw += yr * dt; const s = Math.sin(V.yaw), c = Math.cos(V.yaw); V.x = rx - s * D.axR; V.z = rz - c * D.axR; V.dist += Math.abs(V.v) * dt;
      // Wanken und Nicken als gedämpfte Feder
      const rT = U.clamp(V.v * yr * 0.011, -0.09, 0.09), pT = U.clamp(-V.acc * 0.0075, -0.05, 0.06);
      V.rollV += (-(V.roll - rT) * 34 - V.rollV * 5.5) * dt; V.roll += V.rollV * dt; V.pitchV += (-(V.pitch - pT) * 40 - V.pitchV * 7) * dt; V.pitch += V.pitchV * dt;
      // Anstoßen: Häuser und Autos
      V.hitCool -= dt;
      const boxes = env.boxes;
      for (const off of [D.front - 1.25, (D.front + D.rear) / 2, D.rear + 1.25]) {
        const px = V.x + s * off, pz = V.z + c * off, r = 1.28;
        for (let k = 0; k < boxes.length; k++) {
          const b = boxes[k], qx = U.clamp(px, b.x0, b.x1), qz = U.clamp(pz, b.z0, b.z1); let dx = px - qx, dz = pz - qz, dd = dx * dx + dz * dz; if (dd >= r * r) continue;
          let dist = Math.sqrt(dd);
          if (dist < 1e-4) { const e = [px - b.x0, b.x1 - px, pz - b.z0, b.z1 - pz], m = Math.min(e[0], e[1], e[2], e[3]); dx = m === e[0] ? -1 : m === e[1] ? 1 : 0; dz = m === e[2] ? -1 : m === e[3] ? 1 : 0; dist = -m; } else { dx /= dist; dz /= dist; }
          V.x += dx * (r - dist); V.z += dz * (r - dist); bump(dx, dz, s, c, null);
        }
        if (env.cars) for (const car of env.cars) { if (!car.on) continue; const dx = px - car.x, dz = pz - car.z, dd = dx * dx + dz * dz, rr = r + 1.05; if (dd < rr * rr) { const dist = Math.sqrt(dd) || 0.01; V.x += (dx / dist) * (rr - dist) * 0.8; V.z += (dz / dist) * (rr - dist) * 0.8; car.bumped = 2; bump(dx / dist, dz / dist, s, c, car); } }
      }
      V.x = U.clamp(V.x, C.min[0], C.max[0]); V.z = U.clamp(V.z, C.min[1], C.max[1]);
      // Motor: Automatik mit sechs Gängen, im Stand treibt er die Pumpe
      let g = 0; while (g < 5 && sp > GEARS[g]) g++; V.gear = g + 1;
      const lo = g ? GEARS[g - 1] * 0.82 : 0, rT2 = P.on ? 1050 + P.bar * 95 : sp < 0.5 ? 650 + thr * 900 : 950 + ((sp - lo) / (GEARS[g] - lo)) * 1150 + thr * 150;
      V.rpm = U.damp(V.rpm, rT2, sp < 0.5 ? 3 : 7, dt);
      // Pumpe und Tank
      if (sp > 0.3) P.on = false;
      const water = P.tank > 0.5 || P.supply;
      P.bar = U.damp(P.bar, P.on && water ? P.set : 0, 2.2, dt);
      P.flow = P.bar > 0.5 ? P.demand : 0; P.demand = 0;
      if (!P.supply) P.tank = Math.max(0, P.tank - P.flow * dt);
      if (P.hyd && P.cap) P.tank = Math.min(P.cap, P.tank + 20 * dt);
      P.used += P.flow * dt;
      // Drehleiter
      if (V.kind === 'dl') {
        const jt = L.want ? 1 : 0;
        if (!L.want && (L.elev > 0.005 || L.ext > 0.005 || Math.abs(L.yaw) > 0.005)) { L.stowing = true; ctrl = Object.assign({}, ctrl, { lx: 0, ly: 0, le: 0 }); if (L.ext > 0.004) ctrl.le = -1; else if (Math.abs(U.wrapPi(L.yaw)) > 0.004) { L.yaw = U.wrapPi(L.yaw); if (L.elev < 0.16) ctrl.ly = 1; else ctrl.lx = L.yaw > 0 ? -1 : 1; } else ctrl.ly = -1; }
        else { L.stowing = false; if (L.jacks !== jt && sp < 0.2) L.jacks = U.clamp(L.jacks + Math.sign(jt - L.jacks) * dt / 3.5, 0, 1); }
        const ok = L.jacks > 0.99, lx = ok ? ctrl.lx || 0 : 0, ly = ok ? ctrl.ly || 0 : 0, le = ok ? ctrl.le || 0 : 0;
        L.vy = U.damp(L.vy, lx * 0.24 / (1 + L.ext * 1.2), 4, dt); L.ve = U.damp(L.ve, ly * 0.13, 4, dt); L.vx = U.damp(L.vx, le * 0.13, 4, dt);
        // jede Achse einzeln bewegen und prüfen: der Korb darf nicht in Häuser oder den Boden, sich aber immer wieder frei fahren
        const high = L.elev > 0.15, home = Math.abs(U.wrapPi(L.yaw)) < 0.012 && L.ext < 0.012, sideNow = Math.abs(U.wrapPi(L.yaw)) > 0.62, free = L.stowing || home;
        const tryAxis = (key, val) => { const old = L[key]; if (val === old) return; L[key] = val; if (free) return; sync(0); const p = ladPen(boxes); if (p > 0 && p > L.pen + 1e-5) { L[key] = old; L['v' + (key === 'yaw' ? 'y' : key === 'elev' ? 'e' : 'x')] = 0; V.ladBlocked = 0.5; } else L.pen = p; };
        if (!free) { sync(0); L.pen = ladPen(boxes); }
        if (high || L.stowing || sideNow) {
          let ny = L.yaw + L.vy * dt; if (!L.stowing && L.elev < 0.15 && Math.abs(U.wrapPi(ny)) <= 0.62) ny = L.yaw;
          tryAxis('yaw', ny); tryAxis('ext', U.clamp(L.ext + L.vx * dt, 0, 1));
        }
        if (L.stowing && Math.abs(U.wrapPi(L.yaw)) < 0.006) L.yaw = 0;
        const side = Math.abs(U.wrapPi(L.yaw)) > 0.62;
        tryAxis('elev', U.clamp(L.elev + L.ve * dt, home ? 0 : side && !L.stowing ? -0.26 : Math.min(0.15, Math.max(L.elev, -0.26)), 1.31));
        V.ladBlocked = Math.max(0, (V.ladBlocked || 0) - dt);
      }
      // Blaulicht
      V.blueT = (V.blueT + dt) % 0.5; const t = V.blueT, fa = V.blue && (t < 0.05 || (t > 0.1 && t < 0.15)), fb = V.blue && ((t > 0.25 && t < 0.3) || (t > 0.35 && t < 0.4));
      M.blueA.color.copy(fa ? ON : OFF); M.blueB.color.copy(fb ? ON : OFF);
      const night = FW.Gfx.u.uNight.value, bi = 1.3 + night * 0.9; bl[0].intensity = fa ? bi : fb ? bi * 0.5 : 0; bl[1].intensity = fb ? bi : fa ? bi * 0.5 : 0;
      head.intensity = V.lights ? 1.1 + night * 0.7 : 0; M.lamp.emissiveIntensity = V.lights ? 4 : 0.2; M.tail.emissiveIntensity = (V.lights ? 1.2 : 0.3) + (V.bp > 0.1 ? 3 : 0);
      sync(dt);
    };
    function ladPen(boxes) {
      M.root.updateMatrixWorld(true); M.ladder.seat.getWorldPosition(v1);
      let p = Math.max(0, 1.3 - v1.y);
      for (let k = 0; k < boxes.length; k++) { const b = boxes[k], m = 0.85, d = Math.min(v1.x - (b.x0 - m), b.x1 + m - v1.x, v1.z - (b.z0 - m), b.z1 + m - v1.z, b.h + 1.1 - v1.y); if (d > p) p = d; }
      return p;
    }
    function bump(nx, nz, s, c, car) {
      const into = -(nx * s + nz * c) * Math.sign(V.v || 1), sp = Math.abs(V.v);
      if (into > 0.25) { if (sp > 1.2 && V.hitCool <= 0) { V.hits++; V.hitCool = 1.2; if (V.onHit) V.onHit(sp, car); } V.v *= car ? 0.9 : 0.6; if (sp < 1.5 && !car) V.v = 0; }
    }
    // Strahlrohr-Mündung: which = 'mon' (Dachwerfer) oder 'lad' (Wenderohr am Korb)
    V.tip = function (which, pos, dir) {
      const o = which === 'lad' ? M.ladder.tip : M.monitor.tip; o.getWorldPosition(pos); o.getWorldQuaternion(q1); dir.set(0, 0, 1).applyQuaternion(q1);
    };
    V.world = function (obj, out) { return obj.getWorldPosition(out); };
    V.dispose = function () { scene.remove(M.root); };
    V.setVisible = (on) => { M.root.visible = on; };
    // Lichtquellen des abgestellten Fahrzeugs ganz abschalten (spart Rechenzeit)
    V.setLamps = (on) => { bl[0].visible = bl[1].visible = head.visible = on; };
    sync(0);
    return V;
  }
  FW.Vehicle = { create, K_HAND, K_MON, K_LAD };
})();
