// maker-bench world: soft studio light, the green cutting mat, glowing signal rings, bubbles, light rays,
// the dark room, contact shadows and a starfield. Every function adds its objects to S.scene and returns them.
// Animated pieces are pure functions of the shot time t, so any frame can be rendered on its own.
import * as THREE from 'three';
import { mat, glow, flat, geo, mesh, canvasTex, css, shade, RNG, clamp, lerp, smooth, EASE, v3 } from './core.js';

// ---------- looks: background, fog, light rig, bloom ----------
export const LOOKS = {
  bench: { top: '#0f3b2a', bottom: '#237452', fog: '#237050', fogNear: 7, fogFar: 24, sky: '#eef6ff', ground: '#24563d', hemi: 0.62, key: '#fff3e4', keyI: 1.55, keyDir: [0.5, 1, 0.42], rim: '#bfe3ff', rimI: 0.45, env: 0.5, bloom: [0.55, 0.5, 1.0], exposure: 1.0 },
  night: { top: '#07090f', bottom: '#121725', fog: '#10141f', fogNear: 18, fogFar: 46, sky: '#a8b8ff', ground: '#10141f', hemi: 0.55, key: '#d8e4ff', keyI: 1.0, keyDir: [-0.45, 1, 0.65], rim: '#7fb2ff', rimI: 0.45, env: 0.35, bloom: [0.7, 0.45, 0.95], exposure: 1.0 },
  space: { top: '#03060f', bottom: '#0a1430', fog: null, sky: '#bcd0ff', ground: '#0a1020', hemi: 0.4, key: '#ffffff', keyI: 1.9, keyDir: [1, 0.55, 0.6], rim: '#6fa8ff', rimI: 0.7, env: 0.4, bloom: [0.7, 0.45, 0.95], exposure: 1.0 },
};

// look(S, 'bench' | 'night' | 'space', { focus, shadowSize, fog: [near, far] | false, top, bottom, bloom: [strength, radius, threshold] })
export function setLook(S, name = 'bench', o = {}) {
  const base = LOOKS[name] || LOOKS.bench, L = { ...base, ...o, fog: o.fogColor || base.fog }; // o.fog is [near, far] or false, never the colour
  S.lookName = name; S.look = L;
  // backdrop dome: a vertical gradient by view direction, so the far mat melts into the same colour
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(L.top) }, bottom: { value: new THREE.Color(L.bottom) } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vDir; void main(){ float h = clamp(vDir.y * 1.4 + 0.08, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.75)), 1.0);\n#include <colorspace_fragment>\n}',
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat); dome.renderOrder = -10; dome.frustumCulled = false; S.scene.add(dome);
  S.late(() => dome.position.copy(S.camera.position));
  S.scene.background = new THREE.Color(L.bottom);
  if (o.fog !== false && L.fog) { const [n, f] = Array.isArray(o.fog) ? o.fog : [L.fogNear, L.fogFar]; S.scene.fog = new THREE.Fog(new THREE.Color(L.fog), n, f); }
  S.scene.add(new THREE.HemisphereLight(new THREE.Color(L.sky), new THREE.Color(L.ground), L.hemi));
  const key = new THREE.DirectionalLight(new THREE.Color(L.key), L.keyI);
  const d = new THREE.Vector3(...L.keyDir).normalize(), focus = v3(o.focus || [0, 0, 0]);
  key.position.copy(focus).addScaledVector(d, 30); key.target.position.copy(focus);
  key.castShadow = o.shadows !== false;
  const sz = o.shadowSize || 6;
  Object.assign(key.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 1, far: 80 });
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  S.scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(new THREE.Color(L.rim), L.rimI); rim.position.set(-d.x * 20, 12, -d.z * 20 - 10); S.scene.add(rim);
  S.key = key; S.sun = key;
  S.envIntensity = L.env; S.bloomSet = L.bloom;
  return { key, rim };
}
// move the shadow box with a subject
export function keyFollow(S, p) { if (!S.key) return; const d = S.key.position.clone().sub(S.key.target.position); S.key.target.position.copy(p); S.key.position.copy(p).add(d); }

// ---------- the cutting mat ----------
// one tile = 4x4 cells; thin lines every cell, a slightly heavier line every 4th, faint 45 degree guides
function matTile(color, line, cellPx = 256) {
  return (x, w, h) => {
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    const R = RNG('mat', color);
    for (let i = 0; i < 90; i++) { // soft mottling, wrapped so the tile repeats without seams
      const cx = R.f() * w, cy = R.f() * h, r = R.r(30, 140), light = R.f() < 0.5;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h], [w, h], [-w, -h], [w, -h], [-w, h]]) {
        const gr = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, r);
        gr.addColorStop(0, light ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr; x.fillRect(cx + ox - r, cy + oy - r, r * 2, r * 2);
      }
    }
    x.strokeStyle = line; x.globalAlpha = 0.22; x.lineWidth = 4; // diagonal guides
    for (const s of [-1, 1]) { x.beginPath(); for (let k = -1; k <= 1; k++) { x.moveTo(s > 0 ? k * w : k * w + w, 0); x.lineTo(s > 0 ? k * w + w : k * w, h); } x.stroke(); }
    x.globalAlpha = 0.88; const n = w / cellPx;
    for (let i = 0; i <= n; i++) {
      const lw = i % n === 0 ? 14 : 11; x.lineWidth = lw;
      x.beginPath(); x.moveTo(i * cellPx, 0); x.lineTo(i * cellPx, h); x.stroke();
      x.beginPath(); x.moveTo(0, i * cellPx); x.lineTo(w, i * cellPx); x.stroke();
    }
    x.globalAlpha = 1;
  };
}
// mat(S, { cell: 0.25, size: 80, color, line, y }): the floor of every bench shot
export function cuttingMat(S, o = {}) {
  const cell = o.cell ?? 0.25, size = o.size ?? 80, color = o.color || '#2f9464', line = o.line || '#d6ece0';
  const tile = cell * 4, rep = size / tile;
  const map = canvasTex(`mat|${color}|${line}`, 1024, 1024, matTile(color, line), { repeat: [rep, rep], aniso: 16 });
  // matte, no specular: a glossy floor turns white at grazing angles far away
  const g = mesh(geo.plane(size, size), new THREE.MeshLambertMaterial({ color: '#ffffff', map }), { cast: false, receive: true });
  g.rotation.x = -Math.PI / 2; g.position.set(o.cx || 0, o.y || 0, o.cz || 0);
  // keep the grid locked to world cells when the mat is moved
  map.offset.set(((o.cx || 0) / tile) % 1, (-(o.cz || 0) / tile) % 1);
  S.scene.add(g);
  if (o.ruler) ruler(S, { cell, line, ...(o.ruler === true ? {} : o.ruler) });
  return g;
}
// small ruler numbers printed in the row of cells next to a grid line, like the margin of a real cutting mat
// ruler(S, { along: 'x' | 'z', at: grid line (world z or x), from, to, start: 1, step: 1, every: 4 })
export function ruler(S, o = {}) {
  const cell = o.cell ?? 0.25, line = o.line || '#e8f6ee', every = o.every ?? 4, from = o.from ?? -4, to = o.to ?? 4, slot = 256;
  const n = Math.max(1, Math.round((to - from) / (cell * every))), len = n * cell * every;
  const tex = canvasTex(`ruler|${n}|${every}|${o.start ?? 1}|${o.step ?? 1}|${line}`, slot * n, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.fillStyle = line; x.font = '800 30px BenchHead, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < n; i++) x.fillText(String((o.start ?? 1) + i * (o.step ?? 1)), i * slot + slot / every / 2, h / 2 + 2);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: o.opacity ?? 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(len, cell), m);
  p.rotation.x = -Math.PI / 2; const at = o.at ?? -2;
  if (o.along === 'z') { p.rotation.z = -Math.PI / 2; p.position.set(at + cell / 2, 0.003, from + len / 2); } else p.position.set(from + len / 2, 0.003, at + cell / 2);
  S.scene.add(p); return p;
}

// ---------- soft contact shadow under a prop ----------
export function blob(S, at, sx = 1, sz = sx, o = {}) {
  const tex = canvasTex('blob', 128, 128, (x, w, h) => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: o.opacity ?? 0.38, color: new THREE.Color(o.color || '#0a1a12'), polygonOffset: true, polygonOffsetFactor: -1 });
  const p = new THREE.Mesh(geo.plane(1, 1), m); p.rotation.x = -Math.PI / 2; p.scale.set(sx, sz, 1); p.position.set(at[0], (at[1] || 0) + 0.002, at[2]);
  if (o.yaw) p.rotation.z = o.yaw;
  S.scene.add(p); return p;
}

// ---------- glowing signal rings spreading over the mat ----------
// rings(S, { at, count, period, maxR, width, color, strength, start, stop, reverse, opacity, y })
export function rings(S, o = {}) {
  const at = v3(o.at || [0, 0, 0]), maxR = o.maxR ?? 4, width = o.width ?? 0.065, extent = maxR + width * 4;
  const col = new THREE.Color(o.color || '#74bdf6').multiplyScalar(o.strength ?? 1.15);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uT: { value: 0 }, uPeriod: { value: o.period ?? 1.8 }, uMax: { value: maxR }, uW: { value: width }, uN: { value: o.count ?? 4 }, uOp: { value: o.opacity ?? 0.95 }, uExt: { value: extent }, uStart: { value: o.start ?? -1e3 }, uStop: { value: o.stop ?? 1e3 }, uRev: { value: o.reverse ? 1 : 0 }, uColor: { value: col }, uFill: { value: o.fill ?? 0.0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uPeriod, uMax, uW, uN, uOp, uExt, uStart, uStop, uRev, uFill; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float d = length(vUv - 0.5) * 2.0 * uExt, a = 0.0;
        for (int i = 0; i < 10; i++) {
          if (float(i) >= uN) break;
          float cyc = uT / uPeriod + float(i) / uN, ph = fract(cyc);
          float born = uT - ph * uPeriod;              // when this ring left the centre
          if (born < uStart || born > uStop) continue;
          float r = mix(ph, 1.0 - ph, uRev) * uMax;
          float q = (d - r) / uW, band = exp(-q * q); // no pow() of a negative number: it is NaN on some GPUs
          float fade = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.55, 1.0, ph));
          a += band * fade;
        }
        a += uFill * smoothstep(uMax, uMax * 0.2, d) * 0.25;
        a = clamp(a, 0.0, 1.0) * uOp;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Mesh(geo.plane(extent * 2, extent * 2), m);
  if (o.vertical) { p.position.copy(at); } else { p.rotation.x = -Math.PI / 2; p.position.set(at.x, (o.y ?? at.y) + 0.004, at.z); }
  p.renderOrder = o.renderOrder ?? 1; p.frustumCulled = false;
  S.scene.add(p);
  S.every((t) => { m.uniforms.uT.value = t; });
  return p;
}

// ---------- a translucent bubble with a bright rim ----------
// dome(S, { at, radius, radiusTo, t0, t1, color, opacity, rim, half: true, base: true })
export function dome(S, o = {}) {
  const col = new THREE.Color(o.color || '#a9dcff'), half = o.half !== false;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: o.side ?? (half ? THREE.DoubleSide : THREE.FrontSide), fog: false,
    uniforms: { uColor: { value: col }, uBase: { value: o.opacity ?? 0.07 }, uRim: { value: o.rim ?? 0.55 }, uK: { value: o.strength ?? 1.5 }, uFade: { value: 1 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uColor; uniform float uBase, uRim, uK, uFade; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.6); float a = (uBase + uRim * f) * uFade; gl_FragColor = vec4(uColor * mix(1.0, uK, f), a);
      #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.Mesh(half ? geo.capS(1, Math.PI / 2, 64, 32) : geo.sphere(1, 64, 32), m);
  const at = v3(o.at || [0, 0, 0]); g.position.copy(at); g.renderOrder = 2; S.scene.add(g);
  let ring = null;
  if (half && o.base !== false) { ring = new THREE.Mesh(geo.torus(1, 0.012, 8, 128), glow(o.color || '#a9dcff', 2.4, { opacity: 0.9 })); ring.rotation.x = Math.PI / 2; ring.position.set(at.x, at.y + 0.01, at.z); S.scene.add(ring); }
  const r0 = o.radius ?? 2, r1 = o.radiusTo ?? r0, t0 = o.t0 ?? 0, t1 = o.t1 ?? S.dur, ez = EASE[o.ease || 'inOut'];
  S.every((t) => {
    const k = ez((t - t0) / Math.max(1e-3, t1 - t0)), r = lerp(r0, r1, k), show = t >= (o.from ?? -1e9) ? 1 : 0;
    g.scale.setScalar(Math.max(1e-3, r)); g.visible = show && r > 0.01;
    m.uniforms.uFade.value = (o.fadeIn ? clamp((t - (o.from ?? t0)) / o.fadeIn) : 1) * (o.fadeOut ? clamp((o.until - t) / o.fadeOut) : 1);
    if (ring) { ring.scale.set(Math.max(1e-3, r), Math.max(1e-3, r), 1); ring.visible = g.visible; ring.material.opacity = 0.9 * m.uniforms.uFade.value; }
  });
  return g;
}

// ---------- light rays: a glowing polyline that draws itself ----------
const RAYGEO = (() => { const gm = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); gm.translate(0, 0.5, 0); return gm; })();
// ray(S, [[x,y,z], ...], { t0, t1, color, width, strength, pulse, ease, hold, fadeOut, opacity })
export function ray(S, pts, o = {}) {
  const P = pts.map(v3), segs = [], lens = []; let total = 0;
  const m = glow(o.color || '#8fd0ff', o.strength ?? 2.2, { opacity: o.opacity ?? 1 });
  if (o.fadeOut || (o.opacity ?? 1) < 1) { m.transparent = true; m.depthWrite = false; }
  const grp = new THREE.Group(); S.scene.add(grp);
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], len = a.distanceTo(b); lens.push(len); total += len;
    const s = new THREE.Mesh(RAYGEO, m); s.position.copy(a);
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); s.frustumCulled = false;
    grp.add(s); segs.push(s);
  }
  const w = o.width ?? 0.012;
  let head = null;
  if (o.pulse !== false) { head = new THREE.Mesh(geo.sphere(1, 16, 10), glow(o.color || '#8fd0ff', (o.strength ?? 2.2) * 1.6)); head.scale.setScalar(w * (o.pulseSize ?? 3.2)); grp.add(head); }
  const t0 = o.t0 ?? 0, t1 = o.t1 ?? Math.min(S.dur, t0 + 1.2), ez = EASE[o.ease || 'inOut'];
  const api = { group: grp, length: total, points: P, progress: 0 };
  S.every((t) => {
    const k = ez((t - t0) / Math.max(1e-3, t1 - t0)); api.progress = k; let left = k * total;
    const fade = o.fadeOut ? clamp(((o.until ?? S.dur) - t) / o.fadeOut) : 1;
    m.opacity = (o.opacity ?? 1) * fade;
    segs.forEach((s, i) => { const l = clamp(left / lens[i]) * lens[i]; left -= lens[i]; s.visible = l > 1e-4 && t >= t0; s.scale.set(w, Math.max(1e-4, l), w); });
    if (head) {
      let d = k * total, i = 0; while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
      head.position.copy(P[i]).lerp(P[i + 1], clamp(d / lens[i])); head.visible = t >= t0 && k < 1 && k > 0;
    }
  });
  return api;
}
// a straight glowing line between two points (no animation)
export function line(S, a, b, o = {}) { return ray(S, [a, b], { t0: -2, t1: -1, pulse: false, ...o }); }

// ---------- the dark room: navy floor grid, two translucent walls, a black void ----------
// room(S, { w, d, h, walls: ['back', 'left'], floor, wall, edge, grid })
export function darkRoom(S, o = {}) {
  const w = o.w ?? 8, d = o.d ?? 8, h = o.h ?? 3.2, grp = new THREE.Group(), cell = o.cell ?? 0.5;
  const floorC = o.floor || '#1b2131', lineC = o.grid || '#38425c';
  const map = canvasTex(`roomfloor|${floorC}|${lineC}`, 256, 256, (x, W, H) => { x.fillStyle = floorC; x.fillRect(0, 0, W, H); x.strokeStyle = lineC; x.lineWidth = 3; x.strokeRect(0, 0, W, H); }, { repeat: [w / cell, d / cell], aniso: 16 });
  const fl = mesh(geo.plane(w, d), new THREE.MeshLambertMaterial({ color: '#ffffff', map }), { cast: false }); fl.rotation.x = -Math.PI / 2; grp.add(fl);
  const wallM = mat({ color: o.wall || '#3a4560', opacity: o.wallOpacity ?? 0.5, rough: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const edgeM = glow(o.edge || '#9fb6e6', 1.0, { opacity: 0.55 });
  const walls = o.walls || ['back', 'left'];
  const addWall = (cx, cz, ww, rotY) => {
    const p = new THREE.Mesh(geo.plane(ww, h), wallM); p.position.set(cx, h / 2, cz); p.rotation.y = rotY; p.renderOrder = 3; grp.add(p);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(ww, h)), new THREE.LineBasicMaterial({ color: new THREE.Color(o.edge || '#9fb6e6'), transparent: true, opacity: 0.5 })); e.position.copy(p.position); e.rotation.y = rotY; grp.add(e);
  };
  if (walls.includes('back')) addWall(0, -d / 2, w, 0);
  if (walls.includes('left')) addWall(-w / 2, 0, d, Math.PI / 2);
  if (walls.includes('right')) addWall(w / 2, 0, d, -Math.PI / 2);
  void edgeM;
  S.scene.add(grp); return grp;
}
// dashed guide line (drop lines under floating things)
export function dashed(S, a, b, o = {}) {
  const gm = new THREE.BufferGeometry().setFromPoints([v3(a), v3(b)]);
  const l = new THREE.Line(gm, new THREE.LineDashedMaterial({ color: new THREE.Color(o.color || '#9fb6e6'), dashSize: o.dash ?? 0.08, gapSize: o.gap ?? 0.06, transparent: true, opacity: o.opacity ?? 0.6 }));
  l.computeLineDistances(); S.scene.add(l); return l;
}

// ---------- starfield for space shots ----------
export function stars(S, o = {}) {
  const R = RNG('stars', o.seed ?? 1), n = o.count ?? 1400, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = R.f() * Math.PI * 2, e = Math.asin(R.r(-1, 1)), r = 200; pos[i * 3] = Math.cos(a) * Math.cos(e) * r; pos[i * 3 + 1] = Math.sin(e) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ size: o.size ?? 2.2, color: new THREE.Color('#ffffff').multiplyScalar(1.4), sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 });
  const p = new THREE.Points(gm, m); p.frustumCulled = false; S.scene.add(p);
  S.late(() => p.position.copy(S.camera.position));
  return p;
}

// ---------- expanding signal shells in 3D (a satellite broadcasting) ----------
// pulses(S, { at, period, maxR, count, color, start })
export function pulses(S, o = {}) {
  const at = v3(o.at || [0, 0, 0]), n = o.count ?? 3, period = o.period ?? 1.6, maxR = o.maxR ?? 3, list = [];
  for (let i = 0; i < n; i++) {
    const col = new THREE.Color(o.color || '#8fd0ff');
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: col.clone().multiplyScalar(o.strength ?? 1.4) }, uA: { value: 0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 3.0); gl_FragColor = vec4(uColor, f * uA);\n#include <colorspace_fragment>\n}' });
    const s = new THREE.Mesh(geo.sphere(1, 48, 24), m); s.position.copy(at); s.renderOrder = 2; S.scene.add(s); list.push({ s, m, i });
  }
  S.every((t) => {
    for (const { s, m, i } of list) {
      const ph = ((t / period + i / n) % 1 + 1) % 1, born = t - ph * period;
      const ok = born >= (o.start ?? -1e3);
      s.visible = ok; s.scale.setScalar(Math.max(0.01, ph * maxR));
      m.uniforms.uA.value = ok ? smooth(ph / 0.15) * (1 - smooth((ph - 0.5) / 0.5)) * (o.opacity ?? 0.9) : 0;
    }
  });
  return list;
}
