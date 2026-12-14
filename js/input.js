/* Feuerwehr-Simulator – Eingabe: Tastatur, Gamepad und zwei Hebel auf dem Bildschirm */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U;
  // Achsen: f (vor/zurück), s (rechts/links), au (zielen hoch), ar (zielen rechts), ext (Leiter aus/ein)
  const KEYS = { KeyW: ['f', 1], KeyS: ['f', -1], KeyD: ['s', 1], KeyA: ['s', -1], ArrowUp: ['au', 1], ArrowDown: ['au', -1], ArrowRight: ['ar', 1], ArrowLeft: ['ar', -1], KeyR: ['ext', 1], KeyF: ['ext', -1] };
  const ACT = { KeyB: 'blue', KeyH: 'siren', KeyL: 'lights', KeyP: 'pump', KeyE: 'seat', KeyX: 'hydrant', KeyO: 'jacks', KeyV: 'mode', KeyT: 'radio', Enter: 'radio', KeyC: 'cam', KeyM: 'mute', Escape: 'pause', Comma: 'less', Period: 'more', KeyG: 'ignite' };
  const AX = ['f', 's', 'au', 'ar', 'ext'];

  function create(canvas) {
    const I = { ax: { f: 0, s: 0, au: 0, ar: 0, ext: 0, water: false }, device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'kbd', onAction: null, look: { dx: 0, dy: 0, zoom: 0 }, enabled: true, touchWater: false };
    const down = {}, tv = { f: 0, s: 0, au: 0, ar: 0, ext: 0 }, padBtn = {};
    const act = (n) => { if (I.onAction) I.onAction(n); };
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (I.enabled && (KEYS[e.code] || ACT[e.code] || e.code === 'Space') && e.code !== 'Escape') e.preventDefault();
      if (e.repeat) return;
      down[e.code] = true; I.device = 'kbd';
      if (ACT[e.code]) act(ACT[e.code]);
    });
    addEventListener('keyup', (e) => { down[e.code] = false; });
    addEventListener('blur', () => { for (const k in down) down[k] = false; });
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } });
    canvas.addEventListener('pointermove', (e) => { if (drag && drag.id === e.pointerId) { I.look.dx += e.clientX - drag.x; I.look.dy += e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; } });
    const end = (e) => { if (drag && drag.id === e.pointerId) drag = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => { I.look.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    const sticks = [];
    I.stick = function (el, fx, fy) {
      const knob = el.querySelector('i'), st = { el, knob, x: 0, y: 0, id: null };
      const move = (e) => { const r = el.getBoundingClientRect(), R = r.width / 2 - 8; let x = (e.clientX - (r.left + r.width / 2)) / R, y = (e.clientY - (r.top + r.height / 2)) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } st.x = x; st.y = y; fx(x); fy(-y); };
      el.addEventListener('pointerdown', (e) => { st.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } I.device = 'touch'; move(e); e.preventDefault(); });
      el.addEventListener('pointermove', (e) => { if (st.id === e.pointerId) move(e); });
      const up = (e) => { if (st.id === e.pointerId) { st.id = null; st.x = st.y = 0; fx(0); fy(0); } };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      sticks.push(st); return st;
    };
    I.bind = function (els) {
      I.stick(els.joyL, (x) => { tv.s = x; }, (y) => { tv.f = y; }); I.stick(els.joyR, (x) => { tv.ar = x; }, (y) => { tv.au = y; });
      const hold = (el, set) => { el.addEventListener('pointerdown', (e) => { set(true); I.device = 'touch'; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } }); const off = () => set(false); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); };
      hold(els.water, (v) => { I.touchWater = v; }); hold(els.extP, (v) => { tv.ext = v ? 1 : 0; }); hold(els.extM, (v) => { tv.ext = v ? -1 : 0; });
    };
    const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);
    I.update = function () {
      const a = I.ax; for (const k of AX) a[k] = 0;
      for (const c in KEYS) if (down[c]) a[KEYS[c][0]] += KEYS[c][1];
      for (const k of AX) { a[k] = U.clamp(a[k], -1, 1); if (Math.abs(tv[k]) > Math.abs(a[k])) a[k] = tv[k]; }
      a.water = !!down.Space || I.touchWater;
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) {
        if (!p || !p.connected || p.axes.length < 4) continue;
        const b = (i) => (p.buttons[i] ? p.buttons[i].value : 0);
        const g = { s: dz(p.axes[0]), f: Math.abs(b(7) - b(6)) > 0.05 ? b(7) - b(6) : -dz(p.axes[1]), ar: dz(p.axes[2]), au: -dz(p.axes[3]), ext: (b(5) > 0.5 ? 1 : 0) - (b(4) > 0.5 ? 1 : 0) };
        for (const k of AX) if (Math.abs(g[k]) > Math.abs(a[k])) { a[k] = g[k]; I.device = 'pad'; }
        if (b(0) > 0.5) { a.water = true; I.device = 'pad'; }
        for (const [i, n] of [[2, 'blue'], [12, 'siren'], [13, 'pump'], [1, 'seat'], [3, 'cam'], [9, 'pause'], [8, 'radio'], [14, 'hydrant'], [15, 'jacks'], [10, 'mode'], [11, 'lights']]) { const pr = b(i) > 0.5; if (pr && !padBtn[i]) act(n); padBtn[i] = pr; }
        break;
      }
      if (!I.enabled) { for (const k of AX) a[k] = 0; a.water = false; }
      const vals = [[a.s, -a.f], [a.ar, -a.au]];
      for (let i = 0; i < sticks.length; i++) { const st = sticks[i], x = st.id != null ? st.x : vals[i][0], y = st.id != null ? st.y : vals[i][1], R = st.el.clientWidth / 2 - 8; st.knob.style.transform = 'translate(' + (x * R).toFixed(1) + 'px,' + (y * R).toFixed(1) + 'px)'; }
    };
    return I;
  }
  FW.Input = { create };
})();
