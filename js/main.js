/* Feuerwehr-Simulator – Start, Schleife, Bedienplätze, Kameras, Menü und Anzeigen */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U, G = FW.Gfx, $ = (id) => document.getElementById(id);
  const canvas = $('gl');
  const showErr = (m) => { const e = $('err'); e.hidden = false; e.textContent = 'Da ist etwas schiefgegangen: ' + m; };
  addEventListener('error', (e) => { if (e.message) showErr(e.message + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')); });
  addEventListener('unhandledrejection', (e) => showErr(String((e.reason && e.reason.message) || e.reason)));

  const qs = new URLSearchParams(location.search);
  const opt = Object.assign({ sky: 'auto', q: 'auto', sound: true, job: 'einweisung', veh: 'lf' }, U.store.get('opt', {}));
  if (qs.get('q')) opt.q = qs.get('q');
  const best = U.store.get('best', {}), LIST = FW.Missions.LIST, STEP = 1 / 60;
  const SEATS = { drive: 'Fahrer', nozzle: 'Am Strahlrohr', monitor: 'Dachwerfer', ladder: 'Leiterkorb' };
  let renderer, scene, camera, post, C, W, T, Li, P, F, Wa, A, I, LF, DL, V, other, ctx, run = null, crew;
  let mode = 'boot', q = 1, skyP = null, seat = 'drive', camMode = 0, spray = false, used = false, helpFrom = null, time = 0, hydT = 0, hydPos = null, flowing = 0, statusN = 2, dest = null, hintKey = '';
  const save = () => U.store.set('opt', opt);
  let toastT = 0;
  function say(text, kind) { const t = $('toast'); t.textContent = text; t.className = 'show ' + (kind || ''); toastT = kind === 'bad' ? 5 : 4.2; }
  const logL = [];
  function radio(from, text) { logL.push([from, text, time]); if (logL.length > 3) logL.shift(); $('log').innerHTML = logL.map((l, i) => '<div class="' + (i < logL.length - 1 ? 'old' : '') + '"><b>' + U.esc(l[0]) + '</b>' + U.esc(l[1]) + '</div>').join(''); if (A) A.radio(); }

  // ---------- Grafikstufe ----------
  function resize() { const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post.setSize(); }
  function setQ(level) {
    q = level; const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(level <= 0 ? Math.min(dpr, 1) : level === 1 ? Math.min(dpr, 1.25) : Math.min(dpr, 1.5));
    W.setQuality(level); Li.setQuality(level); post.configure(level, level >= 2 ? 4 : level === 1 ? 2 : 0); P.scale = level >= 2 ? 1 : level === 1 ? 0.7 : 0.45; resize();
  }
  function applyQ() { setQ(opt.q === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 1 : 2) : +opt.q); slow = 0; settleT = 3; }
  let fAvg = 16, slow = 0, settleT = 3;
  function perf(dt) {
    fAvg += (dt * 1000 - fAvg) * 0.05;
    if (settleT > 0) { settleT -= dt; return; }
    if (opt.q !== 'auto' || q === 0 || document.hidden) return;
    slow = fAvg > 30 ? slow + dt : Math.max(0, slow - dt * 2);
    if (slow > 3) { setQ(q - 1); slow = 0; settleT = 4; }
  }
  function applySky(def) {
    const key = opt.sky === 'auto' || def.id === 'nacht' ? def.sky : opt.sky;
    skyP = W.setSky(key); post.look.exp = skyP.exp; post.look.bloom = 0.26 + skyP.night * 0.14; P.setLight(skyP, W.sky.sun);
    const on = skyP.night > 0.3; LF.lights = DL.lights = on;
  }

  // ---------- Bedienplätze ----------
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), jo = new THREE.Vector3(), jd = new THREE.Vector3();
  function setSeat(s) {
    seat = s; camMode = 0; cam.snap = true; cam.orb.az = 0; $('seatT').textContent = SEATS[s]; hintKey = '';
    crew.g.visible = s === 'nozzle';
    if (s === 'nozzle') {
      V.model.outlet.getWorldPosition(v1); V.fwd(v2);
      crew.x = v1.x - v2.x * 2.5 + v2.z * 1.2; crew.z = v1.z - v2.z * 2.5 - v2.x * 1.2; crew.pitch = 0.12;
      let bn = null, bd = 1e9; for (const n of F.nodes) { const d = Math.hypot(n.x - crew.x, n.z - crew.z); if (!n.out && d < bd) { bd = d; bn = n; } }
      crew.yaw = bn && bd < 90 ? Math.atan2(bn.x - crew.x, bn.z - crew.z) : V.yaw + Math.PI;
    } else Wa.hoseOff('att');
    setCamLook();
  }
  function nextSeat() {
    if (mode !== 'play') return;
    if (Math.abs(V.v) > 0.3) { say('Erst anhalten, dann den Platz wechseln.', ''); return; }
    const order = V.kind === 'dl' ? ['drive', 'ladder'] : ['drive', 'nozzle', 'monitor'];
    setSeat(order[(order.indexOf(seat) + 1) % order.length]);
    if (seat === 'ladder' && !V.ladderReady()) say('Die Leiter geht erst mit ausgefahrenen Stützen (O).', '');
    if ((seat === 'nozzle' || seat === 'monitor') && !V.pump.on) say('Die Pumpe ist noch aus. Einschalten mit P.', '');
    A.clunk();
  }
  function setCamLook() { V.model.cabin.visible = seat === 'drive' && camMode === 1; V.model.glass.opacity = seat === 'drive' && camMode === 1 ? 0.1 : 0.55; camera.near = (seat === 'drive' && camMode === 1) || seat === 'nozzle' ? 0.12 : 0.3; camera.updateProjectionMatrix(); }
  function nextCam() { if (mode !== 'play') return; camMode = (camMode + 1) % 2; cam.snap = true; setCamLook(); }

  function action(n) {
    if (n === 'pause') { if (mode === 'play') pause(true); else if (mode === 'pause') pause(false); else if (mode === 'help') closeHelp(); return; }
    if (n === 'mute') { toggleSound(); return; }
    if (mode !== 'play') { if (n === 'radio' && mode === 'result') return; return; }
    const Pm = V.pump;
    if (n === 'blue') { V.blue = !V.blue; if (!V.blue) V.siren = false; A.clunk(); }
    else if (n === 'siren') { V.siren = !V.siren; if (V.siren && !V.blue) V.blue = true; }
    else if (n === 'lights') { V.lights = !V.lights; }
    else if (n === 'cam') nextCam();
    else if (n === 'seat') nextSeat();
    else if (n === 'mode') { spray = !spray; say(spray ? 'Sprühstrahl: kurz und breit, kühlt stark.' : 'Vollstrahl: schmal und weit.', ''); }
    else if (n === 'pump') {
      if (Math.abs(V.v) > 0.3) say('Die Pumpe läuft nur im Stand.', '');
      else if (!V.pump.cap && !Pm.supply && !Pm.hyd) say('Die Drehleiter hat keinen Tank. Sie braucht Wasser vom Löschfahrzeug oder Hydranten (X).', '');
      else { Pm.on = !Pm.on; A.clunk(); say(Pm.on ? 'Pumpe läuft. Druck ' + Pm.set + ' bar.' : 'Pumpe aus.', ''); }
    } else if (n === 'more' || n === 'less') { Pm.set = U.clamp(Pm.set + (n === 'more' ? 1 : -1), 4, 12); say('Pumpendruck: ' + Pm.set + ' bar', ''); }
    else if (n === 'hydrant') hydrant();
    else if (n === 'jacks') {
      if (V.kind !== 'dl') return;
      if (Math.abs(V.v) > 0.2) { say('Erst anhalten.', ''); return; }
      V.lad.want = !V.lad.want; A.clunk(); say(V.lad.want ? 'Stützen fahren aus …' : 'Leiter und Stützen fahren ein …', '');
    } else if (n === 'radio') { if (!run.key('radio')) say('Gerade gibt es nichts zu melden.', ''); else syncAlarm(); }
    else if (n === 'ignite') run.ignite();
  }
  function hydrant() {
    const Pm = V.pump;
    if (Pm.hyd || hydT > 0) { Pm.hyd = null; hydT = 0; if (V.kind === 'dl') Pm.supply = run.def.site === 'wohnung'; Wa.hoseOff('hyd'); say('Hydrant abgekuppelt.', ''); return; }
    if (Math.abs(V.v) > 0.3) { say('Erst anhalten.', ''); return; }
    let b = null, bd = 1e9; for (const h of C.hyd) { const d = Math.hypot(h[0] - V.x, h[1] - V.z); if (d < bd) { bd = d; b = h; } }
    if (bd > 42) { say('Kein Hydrant in Reichweite (nächster: ' + Math.round(bd) + ' m, höchstens 40 m). Auf der Karte sind sie blau.', 'bad'); return; }
    hydPos = b; hydT = 4; say('Der Trupp verlegt die Leitung zum Hydranten (' + Math.round(bd) + ' m) …', '');
  }

  // ---------- Kameras ----------
  const cam = { head: 0, orb: { az: 0, el: 0.24, dist: 12.5 }, yaw: 0, pitch: -0.13, fov: 62, snap: true };
  const pos = new THREE.Vector3(), tgt = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function clearView(from, to) {            // Kamera nicht in Häuser stellen
    const bx = C.near(to.x, to.z, 30);
    for (let k = 10; k >= 1; k--) { const f = k / 10, x = from.x + (to.x - from.x) * f, y = from.y + (to.y - from.y) * f, z = from.z + (to.z - from.z) * f; let inside = false; for (const b of bx) if (x > b.x0 - 0.5 && x < b.x1 + 0.5 && z > b.z0 - 0.5 && z < b.z1 + 0.5 && y < b.h + 0.5) { inside = true; break; } if (!inside) { if (k < 10) to.set(x, y, z); return; } }
    to.lerpVectors(from, to, 0.08);
  }
  function updateCamera(dt) {
    const L = I.look, menu = mode === 'menu' || mode === 'boot'; let fov = 54, direct = false;
    if (menu) {
      cam.orb.az += dt * 0.04; const a = V.yaw + 0.9 + Math.sin(cam.orb.az) * 0.5;
      tgt.set(V.x, 1.9, V.z); v1.set(V.x + Math.sin(a) * 13, 2.6, V.z + Math.cos(a) * 13);
    } else if (seat === 'drive' && camMode === 1) {
      cam.yaw = U.clamp(cam.yaw - L.dx * 0.004, -2.2, 2.2); cam.pitch = U.clamp(cam.pitch - L.dy * 0.0035, -0.8, 0.5); if (Math.abs(V.v) > 3 && Math.abs(L.dx) < 0.5) cam.yaw = U.damp(cam.yaw, -V.steer * 0.5, 2, dt);
      V.model.eye.getWorldPosition(pos); V.model.body.getWorldQuaternion(qa); eul.set(cam.pitch, Math.PI + cam.yaw, 0); qb.setFromEuler(eul); camera.position.copy(pos); camera.quaternion.copy(qa).multiply(qb); fov = 70; direct = true;
    } else if (seat === 'nozzle') {
      const sy = Math.sin(crew.yaw), cy = Math.cos(crew.yaw), cp = Math.cos(crew.pitch), sp = Math.sin(crew.pitch);
      if (camMode === 1) { camera.position.set(crew.x + sy * 0.2, C.h(crew.x, crew.z) + 1.62, crew.z + cy * 0.2); eul.set(crew.pitch * 0.8 - 0.05, crew.yaw + Math.PI, 0); camera.quaternion.setFromEuler(eul); fov = 68; direct = true; }
      else { tgt.set(crew.x + sy * cp * 9, 1.4 + sp * 9, crew.z + cy * cp * 9); v1.set(crew.x - sy * 3.4 - cy * 0.9, 2.3 - sp * 1.2, crew.z - cy * 3.4 + sy * 0.9); v2.set(crew.x, 1.5, crew.z); clearView(v2, v1); fov = 60; cam.snap = true; }
    } else if (seat === 'monitor') {
      V.tip('mon', jo, jd); tgt.copy(jo).addScaledVector(jd, 14); v1.copy(jo).addScaledVector(jd, -3.6); v1.y += 1.3; cam.snap = true; fov = 60;
    } else if (seat === 'ladder' && camMode === 0) {
      V.model.ladder.eye.getWorldPosition(pos); V.tip('lad', jo, jd); camera.position.copy(pos); tgt.copy(jo).addScaledVector(jd, 12); camera.lookAt(tgt); fov = 72; direct = true;
    } else {
      const o = cam.orb, far = seat === 'ladder';
      o.az -= L.dx * 0.005; o.el = U.clamp(o.el + L.dy * 0.004, 0.04, 1.3); o.dist = U.clamp(o.dist * (1 + L.zoom * 0.09), 7, 60);
      const head = V.yaw; cam.head = cam.snap ? head : cam.head + U.wrapPi(head - cam.head) * (1 - Math.exp(-3 * dt));
      const a = cam.head + Math.PI + o.az, ce = Math.cos(o.el), d = o.dist * (far ? 2 : V.kind === 'dl' ? 1.2 : 1);
      if (far) V.model.ladder.basket.getWorldPosition(tgt).lerp(v3.set(V.x, 2, V.z), 0.5); else tgt.set(V.x + Math.sin(V.yaw) * 1.5, 2.3, V.z + Math.cos(V.yaw) * 1.5);
      v1.set(tgt.x + Math.sin(a) * ce * d, tgt.y + Math.sin(o.el) * d, tgt.z + Math.cos(a) * ce * d); clearView(tgt, v1);
    }
    if (!direct) { if (cam.snap) pos.copy(v1); else pos.lerp(v1, 1 - Math.exp(-8 * dt)); camera.position.copy(pos); camera.lookAt(tgt); }
    const asp = camera.aspect; if (asp < 1.3) fov = Math.min(95, fov * Math.pow(1.3 / asp, 0.7));
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    L.dx = L.dy = L.zoom = 0; cam.snap = false;
  }

  // ---------- Ein Rechenschritt ----------
  const ctrl = { drive: 0, steer: 0, park: false, lx: 0, ly: 0, le: 0 }, env = { boxes: [], cars: null }, idle = { drive: 0, steer: 0, park: true }, noEnv = { boxes: [] };
  let boxT = 0, ladMove = 0; const carsAll = [], lifeEnv = { cam: null, fire: null, V: null, hyd: null, time: 0 }, firePos = [0, 0];
  function step(dt) {
    time += dt; G.u.uTime.value = time; P.begin();
    I.update();
    const a = I.ax, play = mode === 'play', L = I.look;
    ctrl.drive = ctrl.steer = ctrl.lx = ctrl.ly = ctrl.le = 0; ctrl.park = !play || seat !== 'drive' || run.phase === 'alarm';
    if (play && seat === 'drive') { ctrl.drive = Math.abs(a.f) > Math.abs(a.au) ? a.f : a.au; ctrl.steer = Math.abs(a.s) > Math.abs(a.ar) ? a.s : a.ar; }
    if (play && seat === 'drive' && Math.abs(ctrl.drive) > 0.3 && Math.abs(V.v) < 0.1 && toastT <= 0 && run.phase !== 'alarm') { if (V.pump.on) say('Mit laufender Pumpe fährt das Fahrzeug nicht. Pumpe aus: P.', ''); else if (!V.stowed()) say(V.lad.want ? 'Erst Leiter und Stützen einfahren: O.' : 'Leiter und Stützen fahren noch ein …', ''); }
    boxT -= dt; if (boxT <= 0) { boxT = 0.3; env.boxes = C.near(V.x, V.z, 34).slice(); Wa.boxes = C.near(seat === 'nozzle' ? crew.x : V.x, seat === 'nozzle' ? crew.z : V.z, 70).slice(); }
    if (Li.active) { env.cars = carsAll; carsAll.length = 0; for (const c of T.cars) carsAll.push(c); for (const c of Li.cars) if (c.on) carsAll.push(c); } else env.cars = T.cars;
    // Wasser
    const Pm = V.pump; let K = 0, want = false; flowing = 0;
    if (play && seat === 'nozzle') {
      const sp = a.water ? 1.6 : 3.2, sy = Math.sin(crew.yaw), cy = Math.cos(crew.yaw);
      let nx = crew.x + (sy * a.f - cy * a.s) * sp * dt, nz = crew.z + (cy * a.f + sy * a.s) * sp * dt;
      V.model.outlet.getWorldPosition(v1); const dh = Math.hypot(nx - v1.x, nz - v1.z); if (dh > 60) { nx = v1.x + (nx - v1.x) * 60 / dh; nz = v1.z + (nz - v1.z) * 60 / dh; }
      for (const b of Wa.boxes) { const qx = U.clamp(nx, b.x0, b.x1), qz = U.clamp(nz, b.z0, b.z1), dx = nx - qx, dz = nz - qz, d = Math.hypot(dx, dz); if (d < 0.45) { if (d < 1e-4) { nx = crew.x; nz = crew.z; } else { nx = qx + dx / d * 0.45; nz = qz + dz / d * 0.45; } } }
      const dt2 = Math.hypot(nx - V.x, nz - V.z); if (dt2 < 2.2) { nx = V.x + (nx - V.x) * 2.2 / (dt2 || 1); nz = V.z + (nz - V.z) * 2.2 / (dt2 || 1); }
      crew.walk = Math.hypot(nx - crew.x, nz - crew.z) / dt; crew.x = nx; crew.z = nz;
      crew.yaw -= a.ar * 1.3 * dt + L.dx * 0.004; crew.pitch = U.clamp(crew.pitch + a.au * 0.8 * dt - L.dy * 0.003, -0.5, 1.15); L.dx = L.dy = 0;
      K = FW.Vehicle.K_HAND; want = a.water;
    } else if (play && seat === 'monitor') {
      V.mon.yaw -= (a.ar + a.s) * 0.9 * dt + L.dx * 0.003; V.mon.pitch = U.clamp(V.mon.pitch + (a.au + a.f) * 0.6 * dt - L.dy * 0.0025, -0.2, 1.2); L.dx = L.dy = 0;
      K = FW.Vehicle.K_MON; want = a.water;
    } else if (play && seat === 'ladder') {
      ctrl.lx = -a.s; ctrl.ly = a.f; ctrl.le = a.ext; ladMove = Math.abs(a.s) + Math.abs(a.f) + Math.abs(a.ext);
      V.lad.ny = U.clamp(V.lad.ny - a.ar * 0.9 * dt - (camMode === 0 ? L.dx * 0.003 : 0), -1.4, 1.4); V.lad.np = U.clamp(V.lad.np + a.au * 0.7 * dt - (camMode === 0 ? L.dy * 0.0025 : 0), -1.3, 0.8); if (camMode === 0) L.dx = L.dy = 0;
      K = FW.Vehicle.K_LAD; want = a.water;
    } else ladMove = 0;
    if (want) {
      if (!Pm.on) { if (toastT <= 0) say('Die Pumpe ist aus. Einschalten mit P.', ''); }
      else if (Pm.tank <= 0.5 && !Pm.supply) { if (toastT <= 0) say('Tank leer! Hydrant anschließen (X).', 'bad'); }
      else if (Pm.bar > 1.5) {
        const lpm = K * Math.sqrt(Pm.bar); Pm.demand = lpm / 60; flowing = lpm;
        const v0 = Math.min(27, 7.3 * Math.sqrt(Pm.bar)) * (spray ? 0.8 : 1) * (seat === 'nozzle' ? 1 : 1.12);
        if (seat === 'nozzle') { crew.P.hand.getWorldPosition(jo); const cp = Math.cos(crew.pitch); jd.set(Math.sin(crew.yaw) * cp, Math.sin(crew.pitch), Math.cos(crew.yaw) * cp); }
        else V.tip(seat === 'ladder' ? 'lad' : 'mon', jo, jd);
        Wa.emit(dt, jo.x, jo.y, jo.z, jd.x, jd.y, jd.z, lpm / 60, spray, v0);
      }
    }
    V.update(dt, ctrl, env); other.update(dt, idle, noEnv);
    // Trupp am Strahlrohr
    if (seat === 'nozzle') {
      const y = C.h(crew.x, crew.z); crew.wv = U.damp(crew.wv || 0, crew.walk || 0, 10, dt); crew.g.position.set(crew.x, y + crew.P.walk(crew.wv, dt, false), crew.z); crew.g.rotation.y = crew.yaw; crew.P.nozzle.rotation.x = -crew.pitch; crew.P.aim();
      crew.g.visible = camMode === 0; V.model.outlet.getWorldPosition(v1); Wa.hose('att', v1.x, v1.y, v1.z, crew.x - Math.sin(crew.yaw) * 0.25, y + 0.95, crew.z - Math.cos(crew.yaw) * 0.25);
    }
    // Hydrant
    if (hydT > 0) { hydT -= dt; if (Math.abs(V.v) > 0.3) hydT = 0; else if (hydT <= 0) { Pm.hyd = hydPos; if (V.kind === 'dl') Pm.supply = true; const o = V.model.inlet || V.model.root; o.getWorldPosition(v1); Wa.hose('hyd', hydPos[0], 0.7, hydPos[1], v1.x, v1.y < 0.3 ? 1 : v1.y, v1.z); A.clunk(); say('Wasser vom Hydranten steht.' + (V.kind === 'dl' ? '' : ' Der Tank wird nachgefüllt.'), 'good'); } }
    if (Pm.hyd && Math.abs(V.v) > 0.5) { Pm.hyd = null; if (V.kind === 'dl') Pm.supply = run.def.site === 'wohnung'; Wa.hoseOff('hyd'); say('Hydrant abgekuppelt (Fahrzeug bewegt).', ''); }
    // Drehleiter im Wohnungs-Einsatz: das Löschfahrzeug speist
    if (V.kind === 'dl' && run.def.site === 'wohnung') { const near = Math.hypot(V.x - other.x, V.z - other.z) < 70 && V.lad.jacks > 0.99; if (near && !Pm.supply) { Pm.supply = true; say('Wasserversorgung vom Löschfahrzeug steht. Pumpe mit P einschalten.', 'good'); } if (near) { other.model.outlet.getWorldPosition(v1); V.model.root.getWorldPosition(v2); V.fwd(v3); Wa.hose('sup', v1.x, v1.y, v1.z, v2.x - v3.x * 4.4, 1.0, v2.z - v3.z * 4.4); } else if (!Pm.hyd) { Pm.supply = false; Wa.hoseOff('sup'); } }
    if (play) T.update(dt, V); else T.update(dt, null);
    F.frozen = !play || run.phase === 'alarm'; F.update(dt, camera, time); Wa.update(dt);
    { let bn = null, bf = 0.12; for (const n of F.nodes) if (n.flame > bf) { bf = n.flame; bn = n; } if (bn) { firePos[0] = bn.x; firePos[1] = bn.z; } lifeEnv.cam = camera.position; lifeEnv.fire = bn && Math.abs(bn.x - camera.position.x) < 160 ? firePos : null; lifeEnv.V = V; lifeEnv.hyd = Pm.hyd || (hydT > 0 ? hydPos : null); lifeEnv.time = time; Li.update(dt, lifeEnv); }
    if (play) { run.update(dt); if (run.done && mode === 'play') showResult(); }
  }

  // ---------- Auftrag ----------
  function prepare(id) {
    if (run) run.dispose();
    const def = LIST.find((d) => d.id === id) || LIST[0], kind = def.free ? opt.veh : def.veh;
    V = kind === 'dl' ? DL : LF; other = kind === 'dl' ? LF : DL; ctx.V = V; ctx.other = other;
    V.setLamps(true); other.setLamps(def.site === 'wohnung');
    P.clear(); Wa.hoseOff('hyd'); Wa.hoseOff('sup'); hydT = 0; spray = false; logL.length = 0; $('log').innerHTML = '';
    applySky(def);
    run = FW.Missions.start(id, ctx); used = false; seat = 'drive'; crew.g.visible = false; setSeat('drive');
    V.onHit = (sp, car) => { A.thud(sp); run.hit(); say(car ? 'Zusammenstoß mit einem Auto!' : 'Angestoßen! Vorsicht mit dem schweren Fahrzeug.', 'bad'); if (car) A.honk(); };
    V.onHiss = () => A.hiss(); other.onHit = other.onHiss = null;
    cam.snap = true; hud();
  }
  function syncAlarm() {
    const al = mode === 'play' && run.phase === 'alarm'; $('alarm').hidden = !al;
    if (al) { const d = run.def; $('alStich').textContent = d.stich; $('alAdr').textContent = run.site.name; $('alVeh').textContent = V.kind === 'dl' ? 'Drehleiter 1/33' : 'Löschfahrzeug 1/44'; $('alMsg').textContent = d.brief; const n = new Date(); $('alTime').textContent = ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2) + ' Uhr'; }
  }
  function startGame() {
    A.start(); A.setOn(opt.sound); A.suspend(false);
    if (used) prepare(opt.job);
    used = true; mode = 'play'; I.enabled = true;
    for (const id of ['menu', 'pause', 'result', 'help']) $(id).hidden = true; $('hud').hidden = false;
    if (run.phase === 'alarm') { A.gong(); syncAlarm(); } else say(run.def.brief, '');
    labels(); canvas.focus();
  }
  function toMenu() { mode = 'menu'; I.enabled = false; for (const id of ['hud', 'pause', 'result', 'alarm', 'help']) $(id).hidden = true; $('menu').hidden = false; if (A) A.suspend(true); prepare(opt.job); drawMenu(); }
  function pause(on) {
    if (on && mode !== 'play') return; if (!on && mode !== 'pause') return;
    mode = on ? 'pause' : 'play'; I.enabled = !on; $('pause').hidden = !on; A.suspend(on); $('alarm').hidden = on || run.phase !== 'alarm';
    if (on) $('pauseX').textContent = run.def.name + ' · ' + U.fmtTime(run.t) + ' · ' + SEATS[seat];
  }
  function showResult() {
    const r = run.result, d = run.def; mode = 'result'; I.enabled = false; V.siren = false;
    $('resS').textContent = d.name; $('resT').textContent = d.tutorial ? 'Einweisung geschafft' : 'Einsatz beendet';
    $('resStars').innerHTML = '<b>' + '★'.repeat(r.stars) + '</b>' + '★'.repeat(3 - r.stars);
    $('resRows').innerHTML = r.rows.map((x) => '<tr><td>' + U.esc(x[0]) + '</td><td>' + U.esc(x[1]) + '</td></tr>').join('');
    $('resX').textContent = r.stars >= 3 ? 'Vorbildlich. Schnell, sicher und sauber gelöscht.' : r.stars === 2 ? 'Gut gemacht. Für den dritten Stern: schneller sein, weniger Verstöße, das Feuer nicht ausbreiten lassen.' : 'Geschafft! Mit etwas Übung geht es schneller und sicherer.';
    const i = LIST.indexOf(d); $('rNext').hidden = i < 0 || i >= LIST.length - 1;
    const b = best[d.id]; if (!b || r.stars > b.stars || (r.stars === b.stars && run.t < b.time)) { best[d.id] = { stars: r.stars, time: Math.round(run.t) }; U.store.set('best', best); }
    A.chime(true); $('result').hidden = false; $('alarm').hidden = true;
  }
  function toggleSound() { opt.sound = !opt.sound; if (A) A.setOn(opt.sound); $('bSnd').classList.toggle('on', opt.sound); $('oSnd').value = opt.sound ? '1' : '0'; save(); }
  function openHelp() { helpFrom = mode; if (mode === 'play') { mode = 'help'; I.enabled = false; } $('help').hidden = false; }
  function closeHelp() { $('help').hidden = true; if (helpFrom === 'play') { mode = 'play'; I.enabled = true; } }

  // ---------- Anzeigen ----------
  const HINTS = {
    drive: [['W S', 'Gas · Bremse'], ['A D', 'Lenken'], ['B', 'Blaulicht'], ['H', 'Horn'], ['P', 'Pumpe'], ['E', 'Platz wechseln'], ['X', 'Hydrant'], ['C', 'Kamera']],
    nozzle: [['W A S D', 'Laufen'], ['Pfeile / Maus', 'Zielen'], ['Leertaste', 'Wasser'], ['V', 'Strahlform'], [', .', 'Druck'], ['E', 'zum Werfer']],
    monitor: [['Pfeile / Maus', 'Zielen'], ['Leertaste', 'Wasser'], ['V', 'Strahlform'], [', .', 'Druck'], ['E', 'Fahrersitz']],
    ladder: [['O', 'Stützen'], ['A D', 'Drehen'], ['W S', 'Auf · Ab'], ['R F', 'Aus · Ein'], ['Pfeile', 'Rohr'], ['Leertaste', 'Wasser'], ['P', 'Pumpe'], ['E', 'Fahrersitz']],
  };
  function labels() {
    document.body.classList.toggle('touch', I.device === 'touch');
    const k = seat + (V.kind === 'dl' ? 'd' : 'l') + I.device; if (k === hintKey) return; hintKey = k;
    let h = HINTS[seat]; if (seat === 'drive' && V.kind === 'dl') h = h.filter((x) => x[0] !== 'P').concat([['O', 'Stützen']]);
    $('hint').innerHTML = I.device === 'pad' ? 'Gamepad: RT/LT fahren · A Wasser · B Platz · X Blaulicht · Y Kamera' : h.map((x) => '<kbd>' + x[0] + '</kbd>' + x[1]).join('');
    $('bJack').hidden = V.kind !== 'dl'; $('bExtM').hidden = $('bExtP').hidden = seat !== 'ladder'; $('bWater').hidden = seat === 'drive'; $('bIgn').hidden = !(run.def.free || run.def.tutorial);
  }
  let hudN = 0;
  function hud() {
    const s = run.s, Pm = V.pump;
    $('jobT').textContent = s.title; $('jobX').textContent = s.text; $('jobB').style.width = Math.round(U.clamp(s.prog, 0, 1) * 100) + '%'; $('jobTime').textContent = run.def.free ? '' : U.fmtTime(run.t);
    $('cSpd').textContent = Math.round(Math.abs(V.v) * 3.6); $('cRpm').textContent = Math.round(V.rpm / 10) * 10; $('cRpmB').style.width = Math.round(U.clamp((V.rpm - 500) / 1900, 0, 1) * 100) + '%';
    $('cTime').textContent = U.fmtTime(run.t);
    const tt = $('tTank');
    if (Pm.cap) { $('cTank').textContent = Math.round(Pm.tank); $('cTankB').style.width = Math.round((Pm.tank / Pm.cap) * 100) + '%'; tt.className = 'tile' + (Pm.tank < 1 ? ' bad' : Pm.tank < 500 ? ' warn' : ''); }
    else { $('cTank').textContent = Pm.supply ? 'ja' : '–'; $('cTankB').style.width = Pm.supply ? '100%' : '0'; tt.className = 'tile' + (Pm.supply ? '' : ' warn'); }
    tt.querySelector('small').textContent = Pm.cap ? 'Tank' : 'Wasser';
    $('cBar').textContent = U.fmtNum(Pm.bar, 1); $('cFlow').textContent = Math.round(Pm.flow * 60 / 10) * 10;
    $('iBlue').classList.toggle('on', V.blue); $('iHorn').classList.toggle('on', V.siren); $('iPump').classList.toggle('on', Pm.on); $('iHyd').classList.toggle('on', !!Pm.hyd || (hydT > 0 && Math.sin(time * 12) > 0));
    const im = $('iMode'); if (V.kind === 'dl') { im.textContent = 'Stützen'; im.classList.toggle('on', V.lad.jacks > 0.99); } else { im.textContent = spray ? 'Sprüh' : 'Voll'; im.classList.toggle('on', flowing > 0); }
    if (I.device === 'touch') { const tb = { blue: V.blue, siren: V.siren, pump: Pm.on, hydrant: !!Pm.hyd, jacks: V.kind === 'dl' && V.lad.jacks > 0.5, mode: spray }; document.querySelectorAll('#btns [data-act]').forEach((b) => b.classList.toggle('on', !!tb[b.dataset.act])); }
    $('statN').textContent = statusN; $('bSnd').classList.toggle('on', opt.sound);
    labels(); if (hudN++ % 3 === 0) drawMap();
  }
  function drawMap() {
    const cv = $('map'), g = cv.getContext('2d'), S = cv.width, k = 0.8, cx = S / 2, cy = S / 2, X = (x) => cx + (x - V.x) * k, Y = (z) => cy + (z - V.z) * k;
    g.fillStyle = '#14171b'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#23272d'; for (const B of C.blocks) { g.fillStyle = B.type === 'P' ? '#1f2c22' : B.station ? '#3a1d1f' : '#22262c'; g.fillRect(X(B.x0 - 3), Y(B.z0 - 3), (B.x1 - B.x0 + 6) * k, (B.z1 - B.z0 + 6) * k); }
    g.fillStyle = '#4d95ff'; for (const h of C.hyd) { const x = X(h[0]), y = Y(h[1]); if (x > 0 && x < S && y > 0 && y < S) g.fillRect(x - 2, y - 2, 4, 4); }
    for (const n of F.nodes) if (n.flame > 0.1) { g.fillStyle = 'rgba(255,120,30,.8)'; g.beginPath(); g.arc(X(n.x), Y(n.z), 5, 0, 6.3); g.fill(); }
    g.fillStyle = '#c9ccd0'; for (const c of T.cars) g.fillRect(X(c.x) - 2, Y(c.z) - 2, 4, 4);
    const st = C.station; g.fillStyle = '#e0252d'; g.fillRect(X(st.x0), Y(st.z0), (st.x1 - st.x0) * k, (st.z1 - st.z0) * k);
    if (dest) { let x = X(dest[0]), y = Y(dest[1]); const out = x < 12 || x > S - 12 || y < 12 || y > S - 12; x = U.clamp(x, 12, S - 12); y = U.clamp(y, 12, S - 12); const p = 7 + Math.sin(time * 5) * 2.5; g.strokeStyle = '#d9e21f'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, out ? 6 : p + 4, 0, 6.3); g.stroke(); g.fillStyle = '#d9e21f'; g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill(); }
    g.save(); g.translate(cx, cy); g.rotate(-V.yaw + Math.PI); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 5); g.lineTo(-8, 9); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#9aa3ad'; g.font = '600 20px "Barlow Condensed", Arial'; g.fillText('N', S - 22, 24);
  }
  function drawMenu() {
    $('jobs').innerHTML = LIST.map((d, i) => { const b = best[d.id]; return '<button data-id="' + d.id + '" class="' + (d.id === opt.job ? 'sel' : '') + '"><span class="no">' + (i + 1) + '</span><span class="nm">' + U.esc(d.name) + '</span><span class="ds">' + U.esc(d.short) + '</span><span class="st">' + (d.free ? '' : (b ? '<b>' + '★'.repeat(b.stars) + '</b>' + '★'.repeat(3 - b.stars) + '<small>' + U.fmtTime(b.time) + '</small>' : '★★★')) + '</span></button>'; }).join('');
    $('oVeh').value = opt.veh; $('oSky').value = opt.sky; $('oQ').value = opt.q; $('oSnd').value = opt.sound ? '1' : '0';
    $('mStart').textContent = (LIST.find((d) => d.id === opt.job) || LIST[0]).free ? 'Losfahren' : 'Einsatz starten';
  }

  // ---------- Start ----------
  function init() {
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { showErr('Dein Browser kann die 3D-Grafik (WebGL) nicht starten.'); return; }
    renderer.outputEncoding = THREE.sRGBEncoding; U.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(54, 1, 0.3, 3200);
    G.initMaterials(); C = FW.City.build(); W = FW.World.create(scene, renderer, C); post = FW.Post.create(renderer);
    P = FW.FX.create(scene); F = FW.Fire.create(scene, P, post); Wa = FW.Water.create(scene, P, F, C); T = FW.Traffic.create(scene, C); Li = FW.Life.create(scene, C);
    LF = FW.Vehicle.create(scene, 'lf', C); DL = FW.Vehicle.create(scene, 'dl', C); V = LF; other = DL;
    const cp = FW.Model.person('ff'); crew = { P: cp, g: cp.g, x: 0, z: 0, yaw: 0, pitch: 0.1, walk: 0 }; crew.g.visible = false; scene.add(crew.g);
    A = FW.Audio.create(); I = FW.Input.create(canvas); I.onAction = action;
    I.bind({ joyL: $('joyL'), joyR: $('joyR'), water: $('bWater'), extP: $('bExtP'), extM: $('bExtM') });
    F.onEvent = (n) => { if (n === 'glass') A.glass(); else if (n === 'ignite') A.whoosh(); };
    ctx = { scene, C, W, T, Li, F, P, Wa, A, V, other, say, radio, status: (n) => { statusN = n; }, dest: (d) => { dest = d; }, seat: () => seat };
    applyQ(); addEventListener('resize', resize);
    // Knöpfe
    document.querySelectorAll('#btns [data-act]').forEach((b) => b.addEventListener('click', () => action(b.dataset.act)));
    $('bPause').onclick = () => pause(true); $('bCam').onclick = nextCam; $('bSnd').onclick = toggleSound;
    $('jobs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; opt.job = b.dataset.id; save(); prepare(opt.job); drawMenu(); });
    $('oVeh').onchange = (e) => { opt.veh = e.target.value; save(); prepare(opt.job); }; $('oSky').onchange = (e) => { opt.sky = e.target.value; save(); applySky(run.def); };
    $('oQ').onchange = (e) => { opt.q = e.target.value; save(); applyQ(); }; $('oSnd').onchange = (e) => { opt.sound = e.target.value === '1'; save(); if (A) A.setOn(opt.sound); };
    $('mStart').onclick = startGame; $('mHelp').onclick = openHelp; $('pHelp').onclick = () => { $('help').hidden = false; helpFrom = 'pause'; }; $('hOk').onclick = closeHelp;
    $('alGo').onclick = () => action('radio'); $('pGo').onclick = () => pause(false); $('pMenu').onclick = toMenu; $('rMenu').onclick = toMenu;
    $('pRestart').onclick = () => { used = true; $('pause').hidden = true; startGame(); }; $('rAgain').onclick = () => { used = true; startGame(); };
    $('rNext').onclick = () => { const i = LIST.indexOf(run.def); opt.job = LIST[Math.min(LIST.length - 1, i + 1)].id; save(); used = true; startGame(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(true); });
    $('boot').hidden = true; toMenu();
    if (qs.get('job')) { opt.job = qs.get('job'); prepare(opt.job); }
    let last = performance.now(), acc = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      let dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (FW.dbg.manual) return;
      perf(dt);
      if (mode === 'pause' || mode === 'help') dt = 0;
      acc += dt; let n = 0; while (acc >= STEP && n < 4) { step(STEP); acc -= STEP; n++; } if (n === 4) acc = 0;
      draw(dt);
    }
    requestAnimationFrame(frame);
  }
  // Rückspiegel: echte zweite Ansicht nach hinten, abwechselnd links und rechts
  let mirN = 0; const mirCam = new THREE.PerspectiveCamera(30, 0.5, 0.4, 260), mirRT = [], mv = new THREE.Vector3(), mq = new THREE.Quaternion();
  function mirrors() {
    const ms = V.model.mirrors, on = q >= 1 && seat === 'drive' && camMode === 1 && mode === 'play';
    if (!on) { for (const m of ms) if (m.userData.std) { m.material = m.userData.std; m.userData.std = null; } return; }
    mirN++; if (mirN % 2) return; const k = (mirN / 2) % 2 | 0, m = ms[k];
    if (!mirRT[k]) mirRT[k] = { rt: new THREE.WebGLRenderTarget(160, 320, { type: THREE.HalfFloatType }), mat: null };
    const R = mirRT[k]; if (!R.mat) { R.rt.texture.wrapS = THREE.RepeatWrapping; R.rt.texture.repeat.x = -1; R.mat = new THREE.MeshBasicMaterial({ map: R.rt.texture, color: 0xd0d4d8 }); }
    m.getWorldPosition(mirCam.position); V.model.body.getWorldQuaternion(mq); mv.set(m.userData.s * 0.1, -0.07, -1).applyQuaternion(mq); mirCam.lookAt(mirCam.position.x + mv.x, mirCam.position.y + mv.y, mirCam.position.z + mv.z); mirCam.updateMatrixWorld();
    const sh = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; for (const x of ms) x.visible = false; V.model.cabin.visible = false;
    renderer.setRenderTarget(R.rt); renderer.render(scene, mirCam); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = sh; renderer.toneMapping = tm; for (const x of ms) x.visible = true; V.model.cabin.visible = true;
    if (!m.userData.std) m.userData.std = m.material; m.material = R.mat;
  }
  // Armaturenbrett: Drehzahl, Tempo, Kontrolllampen
  let dashT = 0;
  function dash(dt) {
    dashT -= dt; if (dashT > 0 || seat !== 'drive' || camMode !== 1) return; dashT = 0.08;
    const D = V.model.dash, g = D.g, dial = (x, f, max, txt, unit) => { g.strokeStyle = '#59636e'; g.lineWidth = 3; g.beginPath(); g.arc(x, 100, 74, 2.36, 7.07); g.stroke(); g.font = '600 15px Arial'; g.textAlign = 'center'; for (let i = 0; i <= max; i++) { const a = 2.36 + (i / max) * 4.71, c = Math.cos(a), s = Math.sin(a); g.strokeStyle = '#e8edf2'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + c * 72, 100 + s * 72); g.lineTo(x + c * 63, 100 + s * 63); g.stroke(); g.fillStyle = '#e8edf2'; g.fillText(String(i * (unit === 'km/h' ? 20 : 5)), x + c * 49, 105 + s * 49); } const a = 2.36 + U.clamp(f, 0, 1) * 4.71; g.strokeStyle = '#ff4a30'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 100); g.lineTo(x + Math.cos(a) * 60, 100 + Math.sin(a) * 60); g.stroke(); g.fillStyle = '#23282e'; g.beginPath(); g.arc(x, 100, 9, 0, 6.3); g.fill(); g.fillStyle = '#e8edf2'; g.font = '700 21px Arial'; g.fillText(txt, x, 152); g.font = '500 12px Arial'; g.fillStyle = '#9aa3ad'; g.fillText(unit, x, 168); };
    g.fillStyle = '#0a0c0f'; g.fillRect(0, 0, 512, 192); const k = Math.abs(V.v) * 3.6; dial(100, V.rpm / 2500, 5, String(Math.round(V.rpm / 100) / 10).replace('.', ','), 'x 100 1/min'); dial(412, k / 120, 6, String(Math.round(k)), 'km/h');
    const L = (y, on, c, t) => { g.fillStyle = on ? c : '#20252b'; g.fillRect(206, y, 100, 26); g.fillStyle = on ? '#0a0c0f' : '#69737e'; g.font = '700 14px Arial'; g.textAlign = 'center'; g.fillText(t, 256, y + 18); }; L(16, V.blue, '#5b9bff', 'BLAULICHT'); L(48, V.siren, '#e2e84a', 'HORN'); L(80, V.lights, '#7fe08c', 'LICHT'); L(112, V.bp > 0.1 || run.phase === 'alarm', '#ff5a48', 'BREMSE');
    g.fillStyle = '#e8edf2'; g.font = '700 20px Arial'; g.fillText(V.dir < 0 ? 'R' : 'D' + V.gear, 256, 168); D.t.needsUpdate = true; V.model.dashMat.color.setScalar(0.9 + W.night * 0.4);
  }
  function draw(dt) {
    updateCamera(dt || STEP); P.update(dt || 0, camera);
    W.update(dt || 0, T.time, seat === 'nozzle' ? v1.set(crew.x, 0, crew.z) : camera.position);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').className = ''; }
    if (mode === 'play' || mode === 'pause') hud();
    if (A && A.ready) { const d = Math.hypot(camera.position.x - V.x, camera.position.z - V.z); A.update({ rpm: V.rpm, load: V.thr, cab: seat === 'drive' && camMode === 1, far: d > 25, speed: Math.abs(V.v), siren: V.siren && mode === 'play', pump: V.pump.bar, flow: flowing ? Math.min(1, flowing / 600 + 0.35) : 0, splash: Wa.splash, steam: Wa.hitHot, fire: F.near * 0.25, hyd: ladMove + (V.kind === 'dl' && V.lad.jacks > 0 && V.lad.jacks < 1 ? 1 : 0), slip: V.slip }, dt || STEP); }
    dash(dt || 0); mirrors();
    post.render(scene, camera);
  }
  // Für Tests: Rechenschritte von außen auslösen
  FW.dbg = { manual: false, step(n, render) { for (let i = 0; i < (n || 1); i++) { step(STEP); if (render === false) P.update(STEP, camera); } if (render !== false) draw(STEP); }, draw: () => draw(STEP), get s() { return { mode, seat, phase: run && run.phase, t: run && run.t, x: V.x, z: V.z, yaw: V.yaw, v: V.v, burning: F.burning, active: F.active, tank: V.pump.tank, bar: V.pump.bar, flow: V.pump.flow, hits: V.hits, pen: run && run.pen, step: run && run.step, done: run && run.done, alive: P.alive, q }; },
    get o() { return { renderer, V, run, F, T, Li, C, W, I, crew, P, Wa, cam, camera, post, action, setSeat, startGame, prepare, opt, LF, DL }; } };
  FW.dbg.view = function (px, py, pz, tx, ty, tz, fov) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); P.update(0, camera); W.update(0, T.time, camera.position); post.render(scene, camera); };
  if (window.THREE) init(); else showErr('Die 3D-Bibliothek konnte nicht geladen werden. Bitte die Seite neu laden.');
})();
