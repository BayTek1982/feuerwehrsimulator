/* Feuerwehr-Simulator – Teilchen: Flammen, Rauch, Dampf, Funken, Wasser. Ein gemeinsamer, nach Tiefe sortierter Topf. */
(function () {
  'use strict';
  const FW = window.FW, U = FW.U, G = FW.Gfx;
  const NS = 3000, NT = 2600, N = NS + NT;
  // Arten: 0 Flamme, 1 Rauch, 2 Dampf/Gischt, 3 Funke, 4 Wasser, 5 Splitter
  const VS = [
    'attribute vec3 iPos; attribute vec4 iA; attribute vec4 iB; attribute vec3 iAxis;',
    'varying vec2 vUv; varying vec4 vA; varying vec3 vB; varying float vY; varying vec3 vSunV;',
    'uniform vec3 uSunDir;',
    'void main(){',
    '  vec4 mv = viewMatrix * vec4(iPos, 1.0); vec2 q = position.xy; vec2 off; float al = dot(iAxis, iAxis);',
    '  if (al > 0.0001) { vec3 av = (viewMatrix * vec4(iAxis, 0.0)).xyz; vec2 d = normalize(av.xy + vec2(0.0, 1e-5)); float len = max(1.0, sqrt(al) * (0.35 + 0.65 * length(av.xy) / sqrt(al))); off = d * q.y * iA.x * len + vec2(d.y, -d.x) * q.x * iA.x; }',
    '  else { float c = cos(iA.y), s = sin(iA.y); off = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * iA.x; }',
    '  mv.xy += off; gl_Position = projectionMatrix * mv;',
    '  vUv = q + 0.5; vA = vec4(iA.z, iA.w, iB.x, iB.y); vB = vec3(iB.z, iB.w, iA.x); vY = iPos.y + off.y; vSunV = (viewMatrix * vec4(uSunDir, 0.0)).xyz;',
    '}'].join('\n');
  const FS = [
    'uniform sampler2D tN; uniform float uTime, uGain; uniform vec3 uSunCol, uAmb, uFireCol;',
    'varying vec2 vUv; varying vec4 vA; varying vec3 vB; varying float vY; varying vec3 vSunV;',
    'void main(){',
    '  vec2 p = vUv * 2.0 - 1.0; float r2 = dot(p, p); if (r2 > 1.0 && vA.z < 5.5) discard;',
    '  float life = vA.x, seed = vA.y, kind = vA.z, alpha = vA.w, heat = vB.x, glow = vB.y, size = vB.z;',
    '  vec2 nu = vUv * 0.33 + vec2(seed * 7.13, seed * 3.71); vec4 o;',
    '  if (kind > 5.5) {',                                             // zusammenhängende, züngelnde Flamme
    '    float y = vUv.y, x = p.x, sd = seed * 7.0, t = uTime * (0.9 + 0.25 * fract(seed * 5.7));',
    '    float a = texture2D(tN, vec2(x * 0.13 + sd, y * 0.30 - t * 0.46)).r - 0.5, b = texture2D(tN, vec2(x * 0.36 + sd * 1.7, y * 0.62 - t * 0.92)).g - 0.5, d = texture2D(tN, vec2(x * 0.95 + sd * 2.3, y * 1.25 - t * 1.65)).b - 0.5;',
    '    x += (a * 2.3 + b * 1.1) * y;',
    '    float w = mix(0.66, 0.1, pow(y, 0.8)) * (0.75 + 0.25 * smoothstep(0.0, 0.2, y));',
    '    float f = (1.0 - abs(x) / w) * 0.75 + b * 3.0 * (0.25 + y) + d * 1.9 * (0.3 + y) + a * 2.2 * y - y * 0.55 + 0.12;',
    '    float I = smoothstep(0.0, 0.5, f) * smoothstep(0.0, 0.07, y) * smoothstep(1.0, 0.8, y) * smoothstep(1.0, 0.75, abs(p.x));',
    '    float T = clamp(f * 0.75, 0.0, 1.0) * (1.0 - 0.6 * y) * heat;',
    '    vec3 c = mix(vec3(0.55, 0.05, 0.004), vec3(1.0, 0.27, 0.02), smoothstep(0.02, 0.35, T)); c = mix(c, vec3(1.0, 0.6, 0.17), smoothstep(0.3, 0.9, T));',
    '    o = vec4(c * (0.55 + 2.6 * T) * I * alpha * uGain, I * alpha * 0.5);',
    '  } else if (kind < 0.5) {',
    '    float n = texture2D(tN, nu * 1.25 + vec2(0.0, -uTime * 0.6)).r, n2 = texture2D(tN, nu * 3.3 + vec2(seed, -uTime * 1.25)).g;',
    '    float w = 1.0 - p.x * p.x * (1.0 + 1.6 * vUv.y), h = 1.0 - p.y * p.y; float f = clamp(w, 0.0, 1.0) * h * (0.5 + n * 0.95 + n2 * 0.5);',
    '    float er = life * life; f = smoothstep(er * 0.85 + 0.2, er * 0.85 + 0.8, f);',
    '    float T = f * heat * (1.0 - life * 0.5);',
    '    vec3 c = mix(vec3(0.9, 0.09, 0.008), vec3(1.0, 0.36, 0.035), smoothstep(0.0, 0.4, T)); c = mix(c, vec3(1.0, 0.72, 0.3), smoothstep(0.4, 1.05, T));',
    '    o = vec4(c * T * 2.7 * alpha * uGain, f * 0.5 * alpha);',
    '  } else if (kind < 2.5) {',
    '    float n = texture2D(tN, nu + vec2(0.0, -uTime * 0.025)).r, n2 = texture2D(tN, nu * 2.9 + 0.3).g;',
    '    float n3 = texture2D(tN, nu * 6.1 + 0.7).b; float bil = abs(n - 0.5) * -2.2 + 0.35 + (n2 - 0.5) * 1.5 + (n3 - 0.5) * 0.7; float d = 1.0 - sqrt(r2), a = smoothstep(0.02, 0.5, d * 1.05 + bil * 0.42 * smoothstep(0.0, 0.3, d) - 0.12);',
    '    a *= alpha * smoothstep(0.0, kind < 1.5 ? 0.03 : 0.2, life) * (1.0 - smoothstep(kind < 1.5 ? 0.35 : 0.45, 1.0, life));',
    '    a *= smoothstep(0.0, 0.22 * size + 0.05, vY);',
    '    vec3 nr = normalize(vec3(p + vec2(n2 - 0.5, n3 - 0.5) * 1.8, sqrt(max(0.0, 1.0 - r2)) * 0.8 + 0.1)); float ld = clamp(dot(nr, normalize(vSunV)) * 0.6 + 0.4, 0.0, 1.0);',
    '    vec3 base = mix(vec3(0.035, 0.032, 0.03), vec3(0.8, 0.82, 0.84), heat) * (0.7 + 0.6 * n2);',
    '    vec3 am = mix(vec3(dot(uAmb, vec3(0.333))), uAmb, 0.35); vec3 col = base * (am + uSunCol * ld * 0.6) * (0.75 + bil * 0.6);',
    '    float gl = glow * pow(1.0 - life, 22.0); col += uFireCol * gl * 0.42 * clamp(0.35 - p.y * 0.9 + bil * 0.5, 0.0, 1.0) * (0.3 + n);',
    '    o = vec4(col * a, a);',
    '  } else if (kind < 3.5) {',
    '    float f = 1.0 - r2; f *= f; o = vec4(vec3(1.0, 0.5, 0.12) * f * 16.0 * uGain * alpha * (1.0 - life * life), 0.0);',
    '  } else if (kind < 4.5) {',
    '    float n = texture2D(tN, vec2(p.x * 0.5 + seed * 5.0, p.y * 0.16 + seed * 3.0)).b, d = (1.0 - p.x * p.x) * smoothstep(1.0, 0.35, abs(p.y));',
    '    float a = smoothstep(0.12, 0.75, d * (0.4 + n * 1.1)) * alpha;',
    '    vec3 lum = uAmb * 1.25 + uSunCol * 0.42; vec3 col = mix(vec3(dot(lum, vec3(0.333))), lum, 0.3) * vec3(0.88, 0.93, 0.97) * (0.75 + 0.5 * n) + uFireCol * glow * 0.4;',
    '    o = vec4(col * a, a * 0.85);',
    '  } else {',
    '    float f = step(abs(p.x) + abs(p.y), 0.9); o = vec4((uAmb + uSunCol * 0.6) * vec3(0.7, 0.85, 0.9) * f * alpha, f * alpha * 0.8);',
    '  }',
    '  gl_FragColor = o;',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '}'].join('\n');

  function create(scene) {
    const P = { scale: 1, wind: new THREE.Vector3(1.6, 0, 0.7), alive: 0 };
    const pos = new Float32Array(NS * 3), vel = new Float32Array(NS * 3), age = new Float32Array(NS), life = new Float32Array(NS), s0 = new Float32Array(NS), s1 = new Float32Array(NS);
    const kind = new Uint8Array(NS), rot = new Float32Array(NS), rv = new Float32Array(NS), alp = new Float32Array(NS), heat = new Float32Array(NS), glow = new Float32Array(NS), grav = new Float32Array(NS), drag = new Float32Array(NS), seed = new Float32Array(NS), str = new Float32Array(NS);
    // Zeichenliste (simulierte + für ein Bild gemeldete Teilchen)
    const dP = new Float32Array(N * 3), dA = new Float32Array(N * 4), dB = new Float32Array(N * 4), dX = new Float32Array(N * 3), dep = new Float32Array(N), order = [];
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage), aA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const aB = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage), aX = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', aP); geo.setAttribute('iA', aA); geo.setAttribute('iB', aB); geo.setAttribute('iAxis', aX);
    const un = { tN: { value: G.tNoise() }, uTime: G.u.uTime, uSunCol: { value: new THREE.Vector3(1, 1, 1) }, uAmb: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uGain: { value: 1 }, uFireCol: { value: new THREE.Vector3(1.5, 0.5, 0.1) } };
    const mat = new THREE.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 20; scene.add(mesh);
    let next = 0, nT = 0;
    const tP = new Float32Array(NT * 3), tA = new Float32Array(NT * 4), tB = new Float32Array(NT * 4), tX = new Float32Array(NT * 3);

    P.emit = function (k, x, y, z, vx, vy, vz, lf, size0, size1, a, h, g, gr, dr, st) {
      let i = next, tries = 0; while (life[i] > 0 && tries++ < 40) i = (i + 1) % NS;
      next = (i + 1) % NS;
      const o = i * 3; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; vel[o] = vx; vel[o + 1] = vy; vel[o + 2] = vz;
      kind[i] = k; age[i] = 0; life[i] = lf; s0[i] = size0; s1[i] = size1; alp[i] = a; heat[i] = h; glow[i] = g || 0; grav[i] = gr || 0; drag[i] = dr || 0; str[i] = st || 0;
      rot[i] = Math.random() * 6.283; rv[i] = (Math.random() - 0.5) * (k === 1 ? 0.5 : 1.6); seed[i] = Math.random();
    };
    // nur für dieses eine Bild (Wasserstrahl)
    P.draw = function (k, x, y, z, size, lf, sd, a, h, g, ax, ay, az) {
      if (nT >= NT) return; const i = nT++, o3 = i * 3, o4 = i * 4;
      tP[o3] = x; tP[o3 + 1] = y; tP[o3 + 2] = z; tA[o4] = size; tA[o4 + 1] = sd * 6.28; tA[o4 + 2] = lf; tA[o4 + 3] = sd; tB[o4] = k; tB[o4 + 1] = a; tB[o4 + 2] = h; tB[o4 + 3] = g; tX[o3] = ax; tX[o3 + 1] = ay; tX[o3 + 2] = az;
    };
    P.setLight = function (p, sunDir) {
      const k = Math.max(0.15, Math.sin(U.rad(p.el)));
      un.uSunCol.value.set(p.sunC[0], p.sunC[1], p.sunC[2]).multiplyScalar(p.sunI * 0.55 * k);
      un.uAmb.value.set(p.zen[0] + p.hor[0], p.zen[1] + p.hor[1], p.zen[2] + p.hor[2]).multiplyScalar(p.night > 0.9 ? 1.6 : 0.85).addScalar(p.night > 0.9 ? 0.012 : 0);
      un.uSunDir.value.copy(sunDir); un.uGain.value = U.clamp(0.5 / p.exp, 0.42, 1); un.uFireCol.value.set(1.5, 0.5, 0.1).multiplyScalar(U.clamp(0.5 / p.exp, 0.42, 1)); P.gain = un.uGain.value;
    };
    P.update = function (dt, cam) {
      let n = 0; const wx = P.wind.x, wz = P.wind.z, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
      const e = cam.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10];
      for (let i = 0; i < NS; i++) {
        if (life[i] <= 0) continue;
        age[i] += dt; if (age[i] >= life[i]) { life[i] = 0; continue; }
        const o = i * 3, k = kind[i], t = age[i] / life[i];
        vel[o + 1] -= grav[i] * dt;
        const d = Math.max(0, 1 - drag[i] * dt); vel[o] *= d; vel[o + 1] *= d; vel[o + 2] *= d;
        if (k === 1 || k === 2) { const w = Math.min(1, (0.25 + t) * dt * 1.2), hw = 1 + Math.min(1.6, pos[o + 1] * 0.05); vel[o] += (wx * hw - vel[o]) * w; vel[o + 2] += (wz * hw - vel[o + 2]) * w; }
        pos[o] += vel[o] * dt; pos[o + 1] += vel[o + 1] * dt; pos[o + 2] += vel[o + 2] * dt;
        if ((k === 3 || k === 5) && pos[o + 1] < 0.03) { pos[o + 1] = 0.03; vel[o + 1] *= -0.3; vel[o] *= 0.5; vel[o + 2] *= 0.5; }
        rot[i] += rv[i] * dt;
        const o3 = n * 3, o4 = n * 4;
        dP[o3] = pos[o]; dP[o3 + 1] = pos[o + 1]; dP[o3 + 2] = pos[o + 2];
        dA[o4] = s0[i] + (s1[i] - s0[i]) * (k === 1 ? Math.sqrt(t) : t); dA[o4 + 1] = rot[i]; dA[o4 + 2] = t; dA[o4 + 3] = seed[i];
        dB[o4] = k; dB[o4 + 1] = alp[i]; dB[o4 + 2] = heat[i]; dB[o4 + 3] = glow[i];
        if (str[i] > 0) { const sp = Math.hypot(vel[o], vel[o + 1], vel[o + 2]) || 1, q = str[i] / sp; dX[o3] = vel[o] * q; dX[o3 + 1] = vel[o + 1] * q; dX[o3 + 2] = vel[o + 2] * q; } else { dX[o3] = dX[o3 + 1] = dX[o3 + 2] = 0; }
        dep[n] = (pos[o] - cx) * fx + (pos[o + 1] - cy) * fy + (pos[o + 2] - cz) * fz;
        n++;
      }
      P.alive = n;
      for (let i = 0; i < nT; i++) {
        const o3 = n * 3, o4 = n * 4, s3 = i * 3, s4 = i * 4;
        dP[o3] = tP[s3]; dP[o3 + 1] = tP[s3 + 1]; dP[o3 + 2] = tP[s3 + 2]; dA[o4] = tA[s4]; dA[o4 + 1] = tA[s4 + 1]; dA[o4 + 2] = tA[s4 + 2]; dA[o4 + 3] = tA[s4 + 3];
        dB[o4] = tB[s4]; dB[o4 + 1] = tB[s4 + 1]; dB[o4 + 2] = tB[s4 + 2]; dB[o4 + 3] = tB[s4 + 3]; dX[o3] = tX[s3]; dX[o3 + 1] = tX[s3 + 1]; dX[o3 + 2] = tX[s3 + 2];
        dep[n] = (tP[s3] - cx) * fx + (tP[s3 + 1] - cy) * fy + (tP[s3 + 2] - cz) * fz; n++;
      }
      order.length = n; for (let i = 0; i < n; i++) order[i] = i;
      order.sort((a, b) => dep[b] - dep[a]);
      const bP = aP.array, bA = aA.array, bB = aB.array, bX = aX.array;
      for (let j = 0; j < n; j++) {
        const i = order[j], s3 = i * 3, s4 = i * 4, o3 = j * 3, o4 = j * 4;
        bP[o3] = dP[s3]; bP[o3 + 1] = dP[s3 + 1]; bP[o3 + 2] = dP[s3 + 2]; bA[o4] = dA[s4]; bA[o4 + 1] = dA[s4 + 1]; bA[o4 + 2] = dA[s4 + 2]; bA[o4 + 3] = dA[s4 + 3];
        bB[o4] = dB[s4]; bB[o4 + 1] = dB[s4 + 1]; bB[o4 + 2] = dB[s4 + 2]; bB[o4 + 3] = dB[s4 + 3]; bX[o3] = dX[s3]; bX[o3 + 1] = dX[s3 + 1]; bX[o3 + 2] = dX[s3 + 2];
      }
      geo.instanceCount = n; mesh.visible = n > 0;
      aP.needsUpdate = aA.needsUpdate = aB.needsUpdate = aX.needsUpdate = true;
    };
    P.begin = function () { nT = 0; };                     // zu Beginn jedes Rechenschritts; dazwischen bleibt das Bild stehen (Pause, schnelle Bildschirme)
    P.clear = function () { life.fill(0); nT = 0; geo.instanceCount = 0; };
    return P;
  }
  FW.FX = { create };
})();
