/* Feuerwehr-Simulator – Ton, vollständig im Browser erzeugt: Diesel, Martinshorn, Gong, Druckluft, Pumpe, Wasser, Feuer, Funk */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U;
  function create() {
    const A = { on: true, ready: false };
    let ctx = null, master, eng = null, sir = null; const N = {};
    const noiseBuf = (sec, brown) => { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } return b; };
    const loop = (buf, type, f, q) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(master); s.start(0, Math.random()); return { g, fl, s }; };
    A.start = function () {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { ctx = new AC(); } catch (e) { return; }
      master = ctx.createGain(); master.gain.value = A.on ? 0.8 : 0;
      const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      const white = noiseBuf(2, false), brown = noiseBuf(3, true); A.white = white; A.brown = brown;
      // Diesel: Zündfolge als Sägezahn mit Unterton, dazu Verbrennungsrauschen im Takt
      const eg = ctx.createGain(); eg.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.8; lp.connect(eg); eg.connect(master);
      const osc = [];
      for (const [mul, type, lvl] of [[1, 'sawtooth', 0.5], [0.5, 'square', 0.34], [2.01, 'sawtooth', 0.16], [1.5, 'triangle', 0.22]]) { const o = ctx.createOscillator(); o.type = type; const g = ctx.createGain(); g.gain.value = lvl; o.connect(g); g.connect(lp); o.start(); osc.push([o, mul]); }
      const cl = loop(white, 'bandpass', 1700, 0.7), am = ctx.createGain(); am.gain.value = 0; const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.connect(am); am.connect(cl.g.gain); lfo.start();
      eng = { eg, lp, osc, cl, lfo, am };
      // Martinshorn: zwei Druckluft-Fanfaren (435 und 580 Hz), reich an Obertönen
      const sg = ctx.createGain(); sg.gain.value = 0; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.6; bp.connect(sg); sg.connect(master);
      const so = []; for (const [type, mul, lvl] of [['sawtooth', 1, 0.5], ['square', 1.004, 0.3], ['sawtooth', 2.003, 0.2]]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = 435 * mul; const g = ctx.createGain(); g.gain.value = lvl; o.connect(g); g.connect(bp); o.start(); so.push([o, mul]); }
      sir = { sg, so, t: 0, hi: false };
      N.road = loop(brown, 'lowpass', 220, 0.7); N.wind = loop(brown, 'lowpass', 600, 0.3); N.wind.g.gain.value = 0.03;
      N.pump = loop(white, 'bandpass', 700, 5); N.jet = loop(white, 'highpass', 2600, 0.5); N.splash = loop(brown, 'bandpass', 900, 0.6); N.steam = loop(white, 'bandpass', 5200, 1.2);
      N.roar = loop(brown, 'lowpass', 320, 0.5); N.hyd = loop(white, 'bandpass', 950, 4); N.squeal = loop(white, 'bandpass', 2900, 9);
      A.ready = true;
    };
    const set = (p, v, t) => p.setTargetAtTime(v, ctx.currentTime, t || 0.06);
    const burst = (buf, type, f, q, vol, dur, f2) => {
      if (!A.ready) return;
      const s = ctx.createBufferSource(); s.buffer = buf; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(), t = ctx.currentTime;
      if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    };
    const tone = (type, f, vol, dur, at, decay) => {
      if (!A.ready) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + (at || 0); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015);
      if (decay) g.gain.exponentialRampToValueAtTime(0.0006, t + dur); else { g.gain.setValueAtTime(vol, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + dur); }
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    };
    let crack = 0;
    // st: rpm, load, cab, speed, siren, pump (bar), flow (0…1), splash, steam, fire (Nähe), hyd, slip
    A.update = function (st, dt) {
      if (!A.ready) return;
      const f = (st.rpm / 60) * 3, cab = st.cab ? 0.6 : 1;
      for (const [o, mul] of eng.osc) set(o.frequency, f * mul, 0.05);
      set(eng.lfo.frequency, f, 0.05);
      set(eng.eg.gain, (0.15 + 0.14 * st.load) * cab * (st.far ? 0.35 : 1), 0.08); set(eng.lp.frequency, (st.cab ? 260 : 400) + 500 * st.load, 0.1);
      set(eng.cl.g.gain, 0.01 * cab, 0.1); set(eng.am.gain, (0.02 + 0.04 * st.load) * cab * (st.far ? 0.35 : 1), 0.1);
      set(N.road.g.gain, Math.min(0.4, st.speed * 0.022) * cab, 0.1); set(N.road.fl.frequency, 160 + st.speed * 14, 0.2);
      // Folgetonhorn: tief – hoch im Wechsel
      if (st.siren) { sir.t -= dt; if (sir.t <= 0) { sir.hi = !sir.hi; sir.t = 0.72; for (const [o, mul] of sir.so) o.frequency.setValueAtTime((sir.hi ? 580 : 435) * mul, ctx.currentTime); } }
      set(sir.sg.gain, st.siren ? (st.cab ? 0.1 : 0.2) * (st.far ? 0.5 : 1) : 0, 0.03);
      set(N.pump.g.gain, Math.min(0.09, st.pump * 0.011) * (st.far ? 0.4 : 1), 0.1); set(N.pump.fl.frequency, 500 + st.pump * 60, 0.1);
      set(N.jet.g.gain, st.flow * 0.2, 0.05); set(N.splash.g.gain, st.splash * st.flow * 0.5, 0.08); set(N.steam.g.gain, st.steam * 0.12, 0.08);
      const fi = Math.min(1, st.fire);
      set(N.roar.g.gain, fi * 0.9, 0.2); set(N.roar.fl.frequency, 220 + fi * 380, 0.3);
      set(N.hyd.g.gain, Math.min(0.06, st.hyd * 0.07), 0.07); set(N.squeal.g.gain, Math.min(0.12, st.slip * 0.06), 0.05);
      // Knistern und Knacken
      crack -= dt; if (fi > 0.02 && crack <= 0) { crack = (0.03 + Math.random() * 0.22) / (0.3 + fi); burst(A.white, 'bandpass', 900 + Math.random() * 3500, 2 + Math.random() * 5, (0.05 + Math.random() * 0.25) * Math.min(1, fi * 2), 0.03 + Math.random() * 0.07); }
    };
    A.gong = function () { if (!A.ready) return; [659, 554, 440].forEach((f, i) => { for (const r of [0, 2.1]) { tone('sine', f, 0.2, 1.6, i * 0.55 + r, true); tone('sine', f * 2.01, 0.05, 1.0, i * 0.55 + r, true); tone('triangle', f * 3.0, 0.02, 0.5, i * 0.55 + r, true); } }); };
    A.radio = function () { if (!A.ready) return; burst(A.white, 'bandpass', 2000, 1, 0.08, 0.12); tone('square', 1320, 0.04, 0.08, 0.02); tone('square', 990, 0.04, 0.1, 0.12); };
    A.hiss = function () { burst(A.white, 'highpass', 2800, 0.6, 0.2, 0.8); };
    A.thud = function (v) { burst(A.brown, 'lowpass', 500, 0.8, Math.min(0.9, 0.3 + v * 0.1), 0.3); burst(A.white, 'bandpass', 1500, 6, 0.1, 0.25); };
    A.glass = function () { burst(A.white, 'highpass', 4200, 0.8, 0.45, 0.5); for (let i = 0; i < 7; i++) tone('sine', 2400 + Math.random() * 4200, 0.05, 0.25, 0.03 + Math.random() * 0.4, true); };
    A.whoosh = function () { burst(A.brown, 'lowpass', 300, 0.6, 0.8, 1.2, 900); };
    A.clunk = function () { burst(A.white, 'bandpass', 900, 4, 0.4, 0.2, 300); burst(A.brown, 'lowpass', 220, 1, 0.7, 0.25); };
    A.chime = function (good) { if (!A.ready) return; const n = good ? [523, 659, 784] : [440, 349]; n.forEach((f, i) => tone('sine', f, 0.08, 0.22, i * 0.13)); };
    A.honk = function () { if (!A.ready) return; for (const f of [392, 494]) { tone('sawtooth', f, 0.03, 0.4); } };
    A.setOn = function (on) { A.on = on; if (ctx) set(master.gain, on ? 0.8 : 0, 0.05); };
    A.suspend = function (p) { if (ctx) { if (p) ctx.suspend(); else ctx.resume(); } };
    return A;
  }
  FW.Audio = { create };
})();
