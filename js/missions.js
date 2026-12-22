/* Feuerwehr-Simulator – Einsätze: Alarm, Ausrücken, Anfahrt, Löschen, Rückmeldung, Heimfahrt, Wertung */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U;
  const LIST = [
    { id: 'einweisung', name: 'Einweisung', short: 'Auf dem Übungshof: fahren, pumpen, löschen.', veh: 'lf', sky: 'tag', cars: 0, site: 'hof', tutorial: true, stich: 'Übung', brief: 'Du lernst das Löschfahrzeug kennen. Folge den Schritten oben links.' },
    { id: 'auto', name: 'Brennendes Auto', short: 'Pkw-Brand am Straßenrand.', veh: 'lf', sky: 'tag', cars: 22, site: 'auto', goal: 420, stich: 'B1 – Pkw-Brand', brief: 'Ein Auto brennt am Straßenrand. Fahre mit Blaulicht und Horn hin und lösche es.' },
    { id: 'wohnung', name: 'Wohnungsbrand', short: 'Person am Balkon – Rettung über die Drehleiter.', veh: 'dl', sky: 'abend', cars: 24, site: 'wohnung', goal: 540, stich: 'B3 – Wohnungsbrand, Menschenleben in Gefahr', brief: 'Im ersten Stock brennt eine Wohnung. Im dritten Stock steht eine Person auf dem Balkon. Rette sie mit dem Korb der Drehleiter und lösche von oben.' },
    { id: 'halle', name: 'Großbrand Lagerhalle', short: 'Viel Wasser nötig: Hydrant und Werfer.', veh: 'lf', sky: 'wolkig', cars: 18, site: 'halle', goal: 840, stich: 'B4 – Großbrand Lagerhalle', brief: 'Eine Lagerhalle brennt in voller Ausdehnung. Der Tank reicht nicht: Schließe den Hydranten an und nimm den Werfer auf dem Dach.' },
    { id: 'nacht', name: 'Nacht-Einsatz', short: 'Feuer im Laden, Wohnungen darüber.', veh: 'lf', sky: 'nacht', cars: 10, site: 'nacht', goal: 600, stich: 'B2 – Feuer im Gebäude', brief: 'Mitten in der Nacht brennt ein Müllbehälter an einer Hauswand. Das Feuer greift auf den Laden über. Lösche, bevor es die Wohnungen erreicht.' },
    { id: 'frei', name: 'Freie Fahrt', short: 'Stadt erkunden, auf dem Übungshof üben.', veh: 'lf', sky: 'tag', cars: 26, site: 'hof', free: true, stich: '', brief: 'Kein Auftrag, keine Zeit. Auf dem Übungshof kannst du mit G ein Übungsfeuer zünden.' },
  ];
  const STATUS = { 1: 'einsatzbereit über Funk', 2: 'einsatzbereit auf der Wache', 3: 'Einsatz übernommen', 4: 'am Einsatzort' };

  function start(id, ctx) {
    const def = LIST.find((d) => d.id === id) || LIST[0], C = ctx.C, F = ctx.F, V = ctx.V, ST = C.station, site = C.sites[def.site];
    const R = { def, s: { title: def.name, text: def.short, prog: 0 }, t: 0, tAlarm: 0, tOut: null, phase: def.free ? 'frei' : def.tutorial ? 'tut' : 'alarm', step: 0, done: false, result: null, pen: { red: 0, fast: 0, hit: 0 }, rescued: 0, persons: [], hurt: false, objs: [], site, total: 0, spread: 0, inX: false, hold: 0 };
    const add = (o) => { ctx.scene.add(o); R.objs.push(o); return o; };
    F.clear(); ctx.Li.reset(); ctx.Wa.clear(); ctx.T.reset(def.cars, [ST.home[0], ST.home[1]]);
    const call = V.kind === 'dl' ? 'Florian Auenbrück 1/33' : 'Florian Auenbrück 1/44';

    // ---------- Brandstelle aufbauen ----------
    function hof(lit) {
      const p = F.pallets(ST.fire[0], ST.fire[1], 7), p2 = F.pallets(ST.fire[0] + 1.5, ST.fire[1] + 0.4, 4);
      const a = F.add({ x: ST.fire[0], y: 0.9, z: ST.fire[1], size: 1.25, mass: 0.8, core: lit ? 1 : 0, flame: lit ? 0.6 : 0, prop: p, fuel: 600 }), b = F.add({ x: ST.fire[0] + 1.5, y: 0.6, z: ST.fire[1] + 0.4, size: 0.9, mass: 0.7, core: lit ? 0.8 : 0, prop: p2, fuel: 600 });
      F.link(a, b, 0.03);
    }
    if (def.site === 'hof') hof(def.tutorial);
    if (def.site === 'auto') {
      const [x, z] = site.pos, s = Math.sin(site.yaw), c = Math.cos(site.yaw), p = F.car(x, z, site.yaw, 0x8a9096);
      const n = [F.add({ x: x + s * 1.35, y: 0.95, z: z + c * 1.35, size: 1.2, mass: 1.7, core: 1, flame: 0.8, prop: p, fuel: 500 }), F.add({ x, y: 1.15, z, size: 1.25, mass: 1.7, core: 0.5, prop: p, fuel: 500 }), F.add({ x: x - s * 1.5, y: 0.9, z: z - c * 1.5, size: 1.0, mass: 1.7, core: 0, prop: p, fuel: 500 })];
      F.link(n[0], n[1], 0.012); F.link(n[1], n[2], 0.006);
      ctx.T.obstacles.push([x, z, 3]);
    }
    if (def.site === 'wohnung') {
      const b = site.b, grid = {};
      for (let fl = 0; fl < 5; fl++) for (let bay = 0; bay < 6; bay++) { if (fl === 3 && bay === 4) continue; if (fl < 1 || fl > 3 || bay < 1 || bay > 4) continue; const w = C.win(b, bay, fl), hot = fl === 1 && (bay === 2 || bay === 3); grid[fl + '_' + bay] = F.add({ x: w.x, y: w.y, z: w.z, n: [w.nx, 0, w.nz], kind: 'win', size: 1.25, core: hot ? 1 : 0, flame: hot ? 0.7 : 0, fuel: 700 }); }
      F.autoLink(4.4, 0.0013);
      // Balkon mit Person im dritten Stock
      const w = C.win(b, 4, 3), G = FW.Gfx.mat, bal = new THREE.Group();
      bal.add(U.mesh([U.tint(U.box(1.8, 0.12, 1.0, 0, -1.5, 0.5), 0x9a968e), U.tint(U.box(1.8, 0.05, 0.05, 0, -0.45, 0.98), 0x2a2c2f), U.tint(U.box(0.05, 0.05, 1.0, -0.88, -0.45, 0.5), 0x2a2c2f), U.tint(U.box(0.05, 0.05, 1.0, 0.88, -0.45, 0.5), 0x2a2c2f), U.tint(U.box(1.8, 0.95, 0.03, 0, -0.95, 0.98), 0x6d7075), U.tint(U.box(0.03, 0.95, 1.0, -0.88, -0.95, 0.5), 0x6d7075), U.tint(U.box(0.03, 0.95, 1.0, 0.88, -0.95, 0.5), 0x6d7075)], G.matte));
      bal.position.set(w.x, w.y, w.z); bal.rotation.y = Math.atan2(w.nx, w.nz); add(bal);
      const per = FW.Model.person('civil'); per.g.position.set(w.x + w.nx * 0.5, w.y - 1.44, w.z + w.nz * 0.5); per.g.rotation.y = Math.atan2(w.nx, w.nz); add(per.g);
      R.persons.push({ p: per, x: w.x + w.nx * 0.5, y: w.y - 0.4, z: w.z + w.nz * 0.5, state: 0, t: 0, near: [grid['2_4'], grid['3_3']] });
      // zweites Fahrzeug steht schon da und speist die Drehleiter
      ctx.other.place(b.x0 - 16, 55 + 2.5, Math.PI / 2); ctx.other.blue = true; ctx.other.setVisible(true); ctx.T.obstacles.push([b.x0 - 16, 57.5, 4.5]);
    }
    if (def.site === 'halle') {
      const b = site.b, gates = [-18, 0, 18].map((gz, k) => F.add({ x: b.x0, y: 2.5, z: gz, n: [-1, 0, 0], kind: 'gate', size: 2.5, mass: 2.2, w: 5.0, h: 4.9, core: k === 1 ? 1 : k === 0 ? 0.8 : 0.1, flame: k === 1 ? 0.8 : 0, fuel: 900, open: k < 2 }));
      void gates;
      for (const [x, z, c] of [[255, -15, 1], [258, 9, 0.9], [255, -4, 0.1], [255, 19, 0], [250, 25, 0], [249, 3, 0]]) F.add({ x, y: b.h + 0.3, z, kind: 'roof', size: 3.0, mass: 2.4, core: c, flame: c > 0.8 ? 0.7 : 0, fuel: 900 });
      F.autoLink(27, 0.0016);
    }
    if (def.site === 'nacht') {
      const b = site.b, zc = (b.z0 + b.z1) / 2, dp = F.dumpster(b.x0 - 0.75, zc - 1.2, Math.PI / 2);
      const d = F.add({ x: b.x0 - 0.75, y: 1.2, z: zc - 1.2, size: 1.1, mass: 1.6, core: 1, flame: 0.8, prop: dp, fuel: 500 });
      const shop = F.add({ x: b.x0, y: 1.7, z: zc - 1.5, n: [-1, 0, 0], kind: 'gate', size: 1.7, mass: 1.6, w: 3.4, h: 2.5, core: 0.25, fuel: 700 });
      F.link(d, shop, 0.03);
      for (let fl = 0; fl < 2; fl++) for (let bay = 1; bay < 5; bay++) { const w = C.win(b, bay, fl); F.add({ x: w.x, y: w.y, z: w.z, n: [w.nx, 0, w.nz], kind: 'win', size: 1.2, core: 0, fuel: 700 }); }
      F.autoLink(5.2, 0.0013);
    }
    R.total = F.nodes.length;

    // ---------- Fahrzeug aufstellen ----------
    V.reset(); ctx.other.reset();
    if (def.site !== 'wohnung') { const o = ctx.other.kind === 'dl' ? ST.spawn2 : ST.spawn; ctx.other.place(V.kind === 'dl' ? ST.spawn[0] : ST.spawn2[0], o[1], 0); ctx.other.blue = false; }
    const sp = V.kind === 'dl' ? ST.spawn2 : ST.spawn;
    if (def.tutorial || def.free) { V.place(-148, -84, Math.PI / 2 * 0 + Math.PI); for (const d of ctx.W.doors) { d.target = 0; d.open = 0; d.mesh.scale.y = 1; } }
    else { V.place(sp[0], sp[1], 0); for (const d of ctx.W.doors) { d.target = 0; d.open = 0; d.mesh.scale.y = 1; } }
    if (def.site === 'wohnung') { ctx.other.blue = true; ctx.other.lights = true; }
    R.bay = V.kind === 'dl' ? 0 : 1;
    ctx.dest(null); ctx.status(2);

    const TUT = [
      ['Losfahren', 'Fahre mit W (oder ↑) los, lenke mit A und D. Fahre zum Übungsfeuer auf dem Hof.', () => Math.hypot(V.x - ST.fire[0], V.z - ST.fire[1]) < 24],
      ['Anhalten', 'Halte mit S an, etwa 10 bis 20 Meter vor dem Feuer.', () => Math.abs(V.v) < 0.1 && Math.hypot(V.x - ST.fire[0], V.z - ST.fire[1]) < 30],
      ['Pumpe einschalten', 'Schalte die Pumpe mit P ein. Der Druck steigt auf 8 bar.', () => V.pump.on && V.pump.bar > 6],
      ['Absitzen', 'Wechsle mit E ans Strahlrohr. Du läufst mit W A S D und zielst mit den Pfeiltasten oder der Maus.', () => ctx.seat() === 'nozzle'],
      ['Löschen', 'Halte die Leertaste für Wasser. Ziele auf den Fuß der Flammen. Mit V wechselst du zwischen Vollstrahl und Sprühstrahl.', () => F.burning === 0],
      ['Glutnester', 'Die Flammen sind aus, aber die Glut ist noch heiß. Halte weiter drauf, bis nichts mehr raucht – sonst flammt es wieder auf.', () => F.active === 0],
      ['Hydrant', 'Der Tank hat nur 2000 Liter. Schließe mit X den Hydranten an (rot, am Hofrand – höchstens 40 Meter entfernt).', () => !!V.pump.hyd],
      ['Fertig', 'Sehr gut! Mit E geht es zurück auf den Fahrersitz. Gib mit T die Rückmeldung.', null],
    ];
    function say3(n) { ctx.status(n); ctx.radio(call, 'Status ' + n + ' – ' + STATUS[n]); }

    R.key = function (a) {
      if (a !== 'radio') return false;
      if (R.phase === 'alarm') { R.phase = 'anfahrt'; R.tOut = R.t; ctx.W.doors[R.bay].target = 1; say3(3); ctx.dest(site.park); ctx.say('Tor öffnet. Blaulicht (B) und Horn (H) einschalten und ausrücken!', ''); return true; }
      if (R.phase === 'aus') { R.phase = 'heim'; ctx.Li.leave(); ctx.radio(call, 'Feuer aus. Einsatzstelle unter Kontrolle.'); ctx.radio('Leitstelle', 'Verstanden. Rücken Sie ein.'); ctx.status(1); ctx.dest(ST.home); ctx.say('Zurück zur Wache. Ohne Blaulicht – die Ampeln gelten wieder.', ''); return true; }
      if (R.phase === 'tut' && R.step === TUT.length - 1) { finish(); return true; }
      return false;
    };
    function finish() {
      const p = R.pen, n = p.red + p.fast + p.hit, sp = R.total ? R.spread / R.total : 0;
      let stars = 1;
      if (def.tutorial) stars = 3; else { if (R.t <= def.goal * 1.5 && n <= 4 && !R.hurt) stars = 2; if (R.t <= def.goal && n <= 1 && !R.hurt && sp <= 0.7) stars = 3; }
      const rows = [['Einsatzzeit', U.fmtTime(R.t) + (def.goal ? ' (Ziel ' + U.fmtTime(def.goal) + ')' : '')]];
      if (R.tOut != null) rows.push(['Ausrückezeit', Math.round(R.tOut) + ' s']);
      rows.push(['Wasser verbraucht', Math.round(V.pump.used) + ' l']);
      if (R.total && !def.tutorial) rows.push(['Brand-Ausbreitung', R.spread + ' von ' + R.total + ' Stellen']);
      if (R.persons.length) rows.push(['Personen gerettet', R.rescued + ' von ' + R.persons.length + (R.hurt ? ' (verletzt)' : '')]);
      if (!def.tutorial) rows.push(['Rote Ampeln', p.red + p.fast + (p.fast ? ' (davon ' + p.fast + ' zu schnell)' : '')], ['Anstöße', String(p.hit)]);
      R.result = { stars, rows }; R.done = true; ctx.status(2);
    }

    const pv = new THREE.Vector3();
    R.update = function (dt) {
      const s = R.s; F.frozen = R.phase === 'alarm';
      if (R.phase !== 'alarm' && R.phase !== 'frei' && R.phase !== 'fertig') R.t += dt;
      R.spread = Math.max(R.spread, F.nodes.filter((n) => n.ever).length);
      // Ampeln: bei Rot nur mit Blaulicht und Horn – und dann langsam
      const i = C.nearest(C.XS, V.x), j = C.nearest(C.ZS, V.z), inX = Math.abs(V.x - C.XS[i]) < 6.5 && Math.abs(V.z - C.ZS[j]) < 6.5;
      if (inX && !R.inX && C.hasSignal(i, j) && !def.free && !def.tutorial && Math.abs(V.v) > 1) {
        const axis = Math.abs(Math.sin(V.yaw)) > Math.abs(Math.cos(V.yaw)) ? 1 : 0;
        if (C.signal(i, j, axis, ctx.T.time) === 2) {
          if (!(V.blue && V.siren)) { R.pen.red++; ctx.say('Rote Ampel überfahren! Das geht nur mit Blaulicht und Horn.', 'bad'); }
          else if (Math.abs(V.v) > 9.2) { R.pen.fast++; ctx.say('Zu schnell über Rot! Höchstens 30 km/h, auch mit Blaulicht.', 'bad'); }
        }
      }
      R.inX = inX;
      // Personen auf Balkonen: Korb heranfahren, einsteigen lassen, unten absetzen
      for (const q of R.persons) {
        if (q.state === 0) {
          q.p.aR.rotation.z = -2.4 + Math.sin(R.t * 7) * 0.4; q.p.aL.rotation.z = 2.4 - Math.sin(R.t * 7 + 1) * 0.4;
          if (q.near.some((n) => n && n.flame > 0.5)) { q.heat = (q.heat || 0) + dt; if (!q.warn) { q.warn = true; ctx.say('Das Feuer kommt dem Balkon nahe. Beeil dich!', 'bad'); } if (q.heat > 45 && !R.hurt) { ctx.say('Das Feuer hat den Balkon erreicht – die Person ist verletzt!', 'bad'); R.hurt = true; } }
          if (V.kind === 'dl') { V.model.ladder.seat.getWorldPosition(pv); pv.y += 0.9; const d = Math.hypot(pv.x - q.x, pv.z - q.z), dy = Math.abs(pv.y - q.y); if (d < 2.2 && dy < 1.2) { q.t += dt; if (q.t > 2) { q.state = 1; V.model.ladder.seat.add(q.p.g); q.p.g.position.set(0, 0, 0); q.p.g.rotation.set(0, Math.PI, 0); q.p.aR.rotation.z = q.p.aL.rotation.z = 0; ctx.A.chime(true); ctx.say('Person ist im Korb. Jetzt nach unten: Leiter zur Seite drehen und absenken.', 'good'); } } else q.t = 0; q.dist = d; q.dy = pv.y - q.y; }
        } else if (q.state === 1) {
          V.model.ladder.seat.getWorldPosition(pv);
          if (pv.y < 1.75) { q.state = 2; R.rescued++; ctx.scene.add(q.p.g); q.p.g.position.set(pv.x + 1.6, C.h(pv.x + 1.6, pv.z + 1.2), pv.z + 1.2); ctx.A.chime(true); ctx.radio(call, 'Person gerettet und an den Rettungsdienst übergeben.'); ctx.say('Person gerettet! Jetzt den Brand von oben löschen.', 'good'); }
        }
      }
      const dPark = site ? Math.hypot(V.x - site.park[0], V.z - site.park[1]) : 0;
      if (R.phase === 'alarm') {
        R.tAlarm += dt; s.title = 'Alarm!'; s.text = def.stich + ' · ' + site.name + '. Mit T (oder Enter) den Einsatz übernehmen.'; s.prog = 0;
      } else if (R.phase === 'anfahrt') {
        s.title = 'Einsatzfahrt'; s.text = 'Ziel: ' + site.name + ' · noch ' + Math.round(dPark) + ' m. ' + (V.blue && V.siren ? 'Autos machen Platz. Bei Rot langsam!' : 'Blaulicht (B) und Horn (H) einschalten!'); s.prog = 0.1;
        if (dPark < (def.site === 'halle' ? 32 : 40)) { R.phase = 'einsatz'; ctx.Li.arrive(site, V, ctx.T); R.arrT = R.t; say3(4); ctx.dest(null); ctx.say(V.kind === 'dl' ? 'Am Einsatzort. Anhalten, Horn aus, Stützen ausfahren (O), dann mit E in den Korb.' : 'Am Einsatzort. Anhalten, Horn aus, Pumpe an (P), mit E ans Strahlrohr.', ''); }
      } else if (R.phase === 'einsatz') {
        const left = R.persons.filter((q) => q.state < 2).length;
        s.title = left ? 'Menschenrettung' : 'Brand bekämpfen';
        if (left) { const q = R.persons.find((x) => x.state < 2); s.text = q.state === 0 ? 'Fahre den Korb an den Balkon im dritten Stock (rechts über dem Feuer).' + (q.dist != null && V.ladderReady() ? ' Abstand ' + U.fmtNum(q.dist, 1) + ' m, Höhe ' + (q.dy > 0 ? '+' : '−') + U.fmtNum(Math.abs(q.dy), 1) + ' m.' : '') : 'Person im Korb: Leiter zur Seite drehen und bis zum Boden absenken.'; }
        else s.text = F.burning ? 'Es brennt noch an ' + F.burning + (F.burning === 1 ? ' Stelle.' : ' Stellen.') + (F.embers ? ' Dazu ' + F.embers + ' Glutnester.' : '') : F.active ? 'Flammen aus – aber noch ' + F.active + (F.active === 1 ? ' Glutnest. ' : ' Glutnester. ') + 'Weiter kühlen, sonst flammt es wieder auf!' : '';
        if (!left && def.site === 'halle' && F.burning) s.text += ' Reicht der Strahl nicht bis aufs Dach: Druck erhöhen (Taste Punkt) oder näher heranfahren.';
        s.prog = 0.2 + 0.7 * (1 - F.active / Math.max(1, R.total)) * (left ? 0.5 : 1);
        if (F.active === 0 && !left) { R.hold += dt; if (R.hold > 1.5) { R.phase = 'aus'; ctx.A.chime(true); ctx.say('Feuer aus! Gib mit T die Rückmeldung an die Leitstelle.', 'good'); } } else R.hold = 0;
      } else if (R.phase === 'aus') { s.title = 'Feuer aus'; s.text = 'Gib mit T (oder Enter) die Rückmeldung an die Leitstelle.'; s.prog = 0.92; if (F.active > 0) { R.phase = 'einsatz'; ctx.say('Es ist wieder aufgeflammt!', 'bad'); } }
      else if (R.phase === 'heim') {
        const d = Math.hypot(V.x - ST.home[0], V.z - ST.home[1]);
        s.title = 'Rückfahrt'; s.text = 'Zurück zur Feuerwache in der ' + C.NZ[2] + ' · noch ' + Math.round(d) + ' m. ' + (ctx.seat() !== 'drive' ? 'Mit E auf den Fahrersitz.' : !V.stowed() ? 'Erst Leiter und Stützen einfahren (O).' : V.pump.on ? 'Erst die Pumpe ausschalten (P).' : 'Halte auf dem Vorplatz an.'); s.prog = 0.95;
        if (d < 14 && Math.abs(V.v) < 0.15) { R.phase = 'fertig'; finish(); }
      } else if (R.phase === 'tut') {
        const st = TUT[R.step]; s.title = (R.step + 1) + ' · ' + st[0]; s.text = st[1]; s.prog = R.step / (TUT.length - 1);
        if (st[2] && st[2]()) { R.step++; ctx.A.chime(true); }
      } else if (R.phase === 'frei') {
        s.title = 'Freie Fahrt'; s.text = C.street(V.x, V.z) + ' · Übungsfeuer auf dem Hof zünden: G' + (F.active ? ' · es brennt an ' + F.burning + ' Stellen' : ''); s.prog = 0;
      }
    };
    R.hit = function () { R.pen.hit++; };
    R.ignite = function () { if (!def.free && !def.tutorial) return; F.clear(); hof(true); R.total = F.nodes.length; ctx.say('Übungsfeuer gezündet.', ''); };
    R.dispose = function () { for (const o of R.objs) ctx.scene.remove(o); for (const q of R.persons) if (q.p.g.parent) q.p.g.parent.remove(q.p.g); F.clear(); ctx.Wa.clear(); };
    return R;
  }
  FW.Missions = { LIST, start, STATUS };
})();
