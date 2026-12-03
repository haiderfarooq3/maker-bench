// maker-bench props: small soft-lit models built from primitives. S.prop(name, { at, face, scale, ... }).
// A prop that animates sets userData.update(t); S.add() runs it every frame with the shot time.
import * as THREE from 'three';
import { mat, glow, flat, geo, mesh, group, canvasTex, css, shade, RNG, clamp, lerp, smooth, v3, DEG } from './core.js';

const ORANGE = '#f2702b', GOLD = '#d9b35b', PCB_DARK = '#c95a1f';

// an animated canvas texture (screens, displays): draw(ctx, w, h, t) runs every frame
export function liveTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, update: (t) => { draw(x, w, h, t); tex.needsUpdate = true; } };
}

// a row of small boxes in one draw call
function instRow(geom, material, positions, { cast = true } = {}) {
  const im = new THREE.InstancedMesh(geom, material, positions.length), m4 = new THREE.Matrix4();
  positions.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, m4); });
  im.castShadow = cast; im.receiveShadow = true; return im;
}

// silkscreen + traces for the top of a board
function boardTopTex(key, color, L, W, o) {
  return canvasTex(`boardtop|${key}|${color}`, 1024, Math.round(1024 * W / L), (x, w, h) => {
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    const R = RNG('traces', key);
    x.strokeStyle = css(shade(color, 0.07)); x.lineCap = 'round'; x.lineWidth = 5;
    for (let i = 0; i < 26; i++) { let px = R.r(0.12, 0.88) * w, py = R.r(0.15, 0.85) * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 3; k++) { if (R.f() < 0.5) px += R.r(-160, 160); else py += R.r(-70, 70); x.lineTo(px, py); } x.stroke(); x.fillStyle = css(shade(color, 0.1)); x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); }
    x.fillStyle = '#fff4ea'; x.globalAlpha = 0.85; x.font = `800 ${Math.round(h * 0.075)}px BenchHead, Arial`; x.textBaseline = 'middle';
    if (o.label) { x.textAlign = 'right'; x.fillText(o.label, w * 0.84, h * 0.8); }
    x.globalAlpha = 0.9; x.strokeStyle = '#fff4ea'; x.lineWidth = 3;
    for (let i = 0; i < 5; i++) { const bx = R.r(0.25, 0.7) * w, by = R.r(0.2, 0.75) * h; x.strokeRect(bx, by, 26, 14); }
    x.globalAlpha = 1;
    // gold pads along the long edges, under the header pins
    x.fillStyle = '#e6c46e'; const n = o.pins ?? 15;
    for (let i = 0; i < n; i++) { const px = w * (0.1 + 0.8 * (i + 0.5) / n); for (const py of [h * 0.08, h * 0.92]) { x.beginPath(); x.arc(px, py, Math.min(16, h * 0.035), 0, 7); x.fill(); } }
  });
}

const PROPS = {
  // a small dev board: orange PCB, a module or chip, two pin headers, a USB-C port, an LED and a few parts
  // board({ length, width, color, module: 'gps' | 'shield' | 'chip', label, led, pins, usb })
  board(o = {}) {
    const g = new THREE.Group(), L = o.length ?? 1.2, W = o.width ?? 0.46, T = 0.045, color = o.color || ORANGE;
    const key = `${L}|${W}|${o.label || ''}|${o.seed || 0}`;
    g.add(mesh(geo.rbox(L, T, W, 0.025), mat({ color: shade(color, -0.04), rough: 0.5, clearcoat: 0.5 }), { at: [0, T / 2 + 0.005, 0] }));
    const top = mesh(geo.plane(L * 0.995, W * 0.99), mat({ color: '#ffffff', map: boardTopTex(key, color, L, W, o), rough: 0.42, clearcoat: 0.6 }), { at: [0, T + 0.0065, 0], rot: [-Math.PI / 2, 0, 0], cast: false });
    g.add(top);
    const Y = T + 0.006, mod = o.module ?? 'gps';
    if (mod === 'gps') { // ceramic patch antenna + a receiver chip
      g.add(mesh(geo.rbox(W * 0.5, 0.06, W * 0.5, 0.01), mat({ color: '#d8c7a4', rough: 0.75 }), { at: [-L * 0.18, Y + 0.03, 0] }));
      g.add(mesh(geo.rbox(W * 0.34, 0.01, W * 0.34, 0.004), mat({ color: '#c4c7cc', metal: 0.8, rough: 0.5 }), { at: [-L * 0.18, Y + 0.064, 0] }));
      g.add(mesh(geo.cyl(0.018, 0.018, 0.02, 12), mat({ color: '#cfcfd4', metal: 0.9, rough: 0.25 }), { at: [-L * 0.18 + W * 0.05, Y + 0.072, 0] }));
      g.add(mesh(geo.rbox(W * 0.3, 0.035, W * 0.3, 0.006), mat({ color: '#1d1f24', rough: 0.45 }), { at: [L * 0.12, Y + 0.018, -W * 0.05] }));
    } else if (mod === 'shield') { // a metal shield can, like a radio module
      g.add(mesh(geo.rbox(L * 0.42, 0.05, W * 0.62, 0.008), mat({ color: '#c9ccd1', metal: 0.85, rough: 0.42 }), { at: [-L * 0.2, Y + 0.025, 0] }));
    } else if (mod === 'chip') {
      g.add(mesh(geo.rbox(W * 0.38, 0.035, W * 0.38, 0.006), mat({ color: '#1d1f24', rough: 0.45 }), { at: [-L * 0.05, Y + 0.018, 0] }));
    }
    // headers: black plastic strips with gold pins
    const n = o.pins ?? 15, pinH = 0.16, strip = mat({ color: '#1b1c20', rough: 0.6 }), gold = mat({ color: GOLD, metal: 0.95, rough: 0.28 });
    if (o.headers !== false) for (const s of [-1, 1]) {
      g.add(mesh(geo.box(L * 0.8, 0.05, 0.05), strip, { at: [0, Y + 0.025, s * W * 0.42] }));
      const pos = []; for (let i = 0; i < n; i++) pos.push([L * (-0.4 + 0.8 * (i + 0.5) / n), Y + pinH / 2, s * W * 0.42]);
      g.add(instRow(geo.box(0.014, pinH, 0.014), gold, pos));
    }
    if (o.usb !== false) g.add(mesh(geo.rbox(0.09, 0.04, 0.12, 0.015), mat({ color: '#d4d7dc', metal: 0.9, rough: 0.3 }), { at: [L / 2 - 0.035, Y + 0.02, 0] }));
    const R = RNG('parts', key), part = mat({ color: '#2a2b30', rough: 0.5 }), cap = mat({ color: '#b48a5a', rough: 0.5 });
    for (let i = 0; i < 6; i++) g.add(mesh(geo.box(0.045, 0.02, 0.025), R.f() < 0.5 ? part : cap, { at: [R.r(0.05, 0.3) * L, Y + 0.01, R.r(-0.25, 0.25) * W], cast: false }));
    if (o.led !== false) {
      const led = mesh(geo.box(0.035, 0.022, 0.025), glow(o.ledColor || '#7cff9a', 2.4), { at: [L * 0.34, Y + 0.012, W * 0.22], cast: false });
      g.add(led); g.userData.update = (t) => { led.visible = o.blink === false || Math.floor(t * 2.5) % 2 === 0; };
    }
    return g;
  },
  // a cable along a path of points (the first point is the plug end)
  cable(o = {}) {
    const P = (o.path || [[0, 0.03, 0], [1, 0.03, 0.4], [2, 0.03, 0]]).map(v3), r = o.radius ?? 0.035;
    const curve = new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.4), g = new THREE.Group();
    g.add(mesh(new THREE.TubeGeometry(curve, Math.max(24, P.length * 24), r, 10, false), mat({ color: o.color || '#16171a', rough: 0.45, clearcoat: 0.4 })));
    if (o.plug !== false) { const p0 = P[0], p1 = curve.getPointAt(0.02), plug = mesh(geo.rbox(r * 3.2, r * 2.4, r * 6, r * 0.9), mat({ color: o.color || '#16171a', rough: 0.4, clearcoat: 0.4 })); plug.position.copy(p0); plug.lookAt(p0.clone().multiplyScalar(2).sub(p1)); g.add(plug); }
    return g;
  },
  // a phone lying on the mat, screen up. screen: 'map' | 'signal' | 'clock' | (ctx, w, h, t) => {}; dot: (t) => [u, v] on the map
  phone(o = {}) {
    const g = new THREE.Group(), w = o.width ?? 0.78, l = o.length ?? 1.6, th = 0.075;
    g.add(mesh(geo.rbox(w, th, l, 0.08, 4), mat({ color: o.color || '#1e2430', rough: 0.32, metal: 0.4, clearcoat: 0.8 }), { at: [0, th / 2 + 0.005, 0] }));
    const draw = typeof o.screen === 'function' ? o.screen : SCREENS[o.screen || 'map'] || SCREENS.map;
    const live = liveTex(512, Math.round(512 * l / w), (x, W, H, t) => draw(x, W, H, t, o));
    const scr = mesh(geo.plane(w * 0.9, l * 0.93), flat('#ffffff', { map: live.tex, toneMapped: false }), { at: [0, th + 0.007, 0], rot: [-Math.PI / 2, 0, 0], cast: false, receive: false });
    g.add(scr); g.userData.update = live.update; live.update(0);
    return g;
  },
  // a home router with antennas and blinking lights
  router(o = {}) {
    const g = new THREE.Group(), body = mat({ color: o.color || '#eef0f3', rough: 0.4, clearcoat: 0.5 });
    g.add(mesh(geo.rbox(1.3, 0.22, 0.85, 0.08), body, { at: [0, 0.11, 0] }));
    for (const x of [-0.45, 0, 0.45]) { const a = mesh(geo.capsule(0.035, 0.7, 4, 10), mat({ color: '#2a2d33', rough: 0.5 }), { at: [x, 0.55, -0.36] }); a.rotation.z = x * 0.35; g.add(a); }
    const leds = []; for (let i = 0; i < 4; i++) { const l = mesh(geo.box(0.06, 0.02, 0.02), glow('#7cff9a', 2.2), { at: [-0.3 + i * 0.2, 0.17, 0.43], cast: false }); g.add(l); leds.push(l); }
    g.userData.update = (t) => leds.forEach((l, i) => { l.visible = Math.floor(t * 4 + i * 1.7) % 3 !== 0; });
    return g;
  },
  // a GPS-style satellite: gold-foil body, two solar wings, a dish and a blinking lamp
  satellite(o = {}) {
    const g = new THREE.Group(), s = o.size ?? 1;
    const foil = mat({ color: o.color || '#d9a63e', metal: 0.75, rough: 0.33 });
    g.add(mesh(geo.rbox(0.5 * s, 0.62 * s, 0.5 * s, 0.04 * s), foil));
    g.add(mesh(geo.rbox(0.52 * s, 0.06 * s, 0.52 * s, 0.02 * s), mat({ color: '#f1f2f4', rough: 0.4 }), { at: [0, 0.32 * s, 0] }));
    const cells = canvasTex('solarcells', 256, 512, (x, w, h) => { x.fillStyle = '#1b3f8f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#9db8ef'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); x.stroke(); } for (let j = 0; j <= 8; j++) { x.beginPath(); x.moveTo(0, j * h / 8); x.lineTo(w, j * h / 8); x.stroke(); } });
    const panel = mat({ color: '#ffffff', map: cells, metal: 0.5, rough: 0.3, clearcoat: 0.6 });
    for (const sd of [-1, 1]) {
      g.add(mesh(geo.cyl(0.02 * s, 0.02 * s, 0.5 * s, 8), mat({ color: '#c9ccd2', metal: 0.8, rough: 0.3 }), { at: [sd * 0.45 * s, 0, 0], rot: [0, 0, Math.PI / 2] }));
      g.add(mesh(geo.box(0.95 * s, 0.025 * s, 0.5 * s), panel, { at: [sd * 1.15 * s, 0, 0] }));
    }
    const dish = mesh(geo.capS(0.2 * s, Math.PI / 3, 20, 8), mat({ color: '#f1f2f4', rough: 0.35, side: THREE.DoubleSide }), { at: [0, -0.36 * s, 0], rot: [Math.PI, 0, 0] });
    g.add(dish);
    for (let i = 0; i < 4; i++) g.add(mesh(geo.cyl(0.012 * s, 0.012 * s, 0.16 * s, 6), mat({ color: '#e7e8ea', rough: 0.4 }), { at: [Math.cos(i * 1.57) * 0.12 * s, -0.4 * s, Math.sin(i * 1.57) * 0.12 * s] }));
    const lamp = mesh(geo.sphere(0.045 * s, 12, 8), glow(o.lamp || '#8fd0ff', 3), { at: [0.16 * s, 0.38 * s, 0.16 * s], cast: false });
    g.add(lamp); g.userData.update = (t) => { lamp.visible = (t * 1.5 + (o.phase || 0)) % 1 < 0.5; };
    return g;
  },
  // a small globe: blue sea, soft land blobs, glowing latitude and longitude lines
  globe(o = {}) {
    const g = new THREE.Group(), r = o.radius ?? 1.2;
    const tex = canvasTex('globe', 1024, 512, (x, w, h) => {
      x.fillStyle = '#1f5fa8'; x.fillRect(0, 0, w, h); const R = RNG('land');
      // rough continents: clusters of soft blobs at fixed lon/lat spots (stylized, not a real map)
      const spots = [[0.22, 0.3, 9], [0.27, 0.55, 7], [0.5, 0.3, 8], [0.53, 0.55, 8], [0.7, 0.3, 11], [0.8, 0.65, 5], [0.31, 0.75, 3], [0.6, 0.88, 6]];
      for (const [u, v, k] of spots) for (let i = 0; i < k * 4; i++) { x.fillStyle = R.f() < 0.75 ? '#5aa35c' : '#c8b679'; x.beginPath(); x.ellipse(u * w + R.r(-1, 1) * k * 9, v * h + R.r(-1, 1) * k * 6, R.r(10, 26), R.r(8, 20), R.r(0, 3), 0, 7); x.fill(); }
      x.fillStyle = '#eef6ff'; x.fillRect(0, 0, w, h * 0.05); x.fillRect(0, h * 0.95, w, h * 0.05);
    });
    g.add(mesh(geo.sphere(r, 64, 40), mat({ color: '#ffffff', map: tex, rough: 0.5, clearcoat: 0.6 })));
    const lineM = glow(o.lines || '#9fdcff', 1.6, { opacity: 0.55 });
    for (let i = -2; i <= 2; i++) { const lat = i * 0.5; const t = mesh(geo.torus(r * Math.cos(lat) * 1.004, 0.004 * r, 6, 96), lineM, { cast: false, receive: false }); t.position.y = r * Math.sin(lat) * 1.004; t.rotation.x = Math.PI / 2; g.add(t); }
    for (let i = 0; i < 6; i++) { const t = mesh(geo.torus(r * 1.004, 0.004 * r, 6, 96), lineM, { cast: false, receive: false }); t.rotation.y = (i / 6) * Math.PI; g.add(t); }
    if (o.spin) g.userData.update = (t) => { g.children[0].rotation.y = t * o.spin; };
    return g;
  },
  // a model building: light walls with a window grid (style 'model'), or dark glass with bright edges (style 'glass')
  building(o = {}) {
    const g = new THREE.Group(), w = o.w ?? 0.7, d = o.d ?? 0.7, h = o.h ?? 2.4, style = o.style || 'model';
    if (style === 'glass') {
      const b = mesh(geo.box(w, h, d), mat({ color: o.color || '#2a3756', opacity: o.opacity ?? 0.78, rough: 0.25, metal: 0.3, env: 1.4 }), { at: [0, h / 2, 0] }); b.renderOrder = 2; g.add(b);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo.box(w, h, d)), new THREE.LineBasicMaterial({ color: new THREE.Color(o.edge || '#b4cbff').multiplyScalar(1.1), transparent: true, opacity: 0.9 })); e.position.y = h / 2; g.add(e);
      return g;
    }
    const floors = Math.max(2, Math.round(h / 0.28));
    const tex = canvasTex(`windows|${floors}|${o.color || ''}`, 256, 64 * floors, (x, W, H) => { x.fillStyle = o.color || '#e9ecef'; x.fillRect(0, 0, W, H); for (let f = 0; f < floors; f++) for (let c = 0; c < 4; c++) { x.fillStyle = (f * 7 + c * 3) % 5 === 0 ? '#ffe7a8' : '#7d9cc4'; x.fillRect(16 + c * 60, f * 64 + 14, 44, 36); } });
    g.add(mesh(geo.box(w, h, d), mat({ color: '#ffffff', map: tex, rough: 0.55 }), { at: [0, h / 2, 0] }));
    g.add(mesh(geo.box(w * 1.04, 0.06, d * 1.04), mat({ color: shade(o.color || '#e9ecef', -0.15), rough: 0.6 }), { at: [0, h + 0.03, 0] }));
    return g;
  },
  // a dark block with a bright edge outline, for the dark room (optionally a board on top)
  block(o = {}) {
    const g = new THREE.Group(), s = o.size || [0.8, 0.7, 0.8];
    g.add(mesh(geo.box(...s), mat({ color: o.color || '#2b2f38', rough: 0.7 }), { at: [0, s[1] / 2, 0] }));
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo.box(...s)), new THREE.LineBasicMaterial({ color: new THREE.Color(o.edge || '#7f8aa3'), transparent: true, opacity: 0.7 })); e.position.y = s[1] / 2; g.add(e);
    if (o.top !== false) { const b = PROPS.board({ length: s[0] * 0.8, width: s[2] * 0.45, pins: 8, headers: false, module: 'chip', led: true }); b.position.y = s[1]; g.add(b); g.userData.update = b.userData.update; }
    return g;
  },
  // a clock face with moving hands; rate = how fast the minute hand turns (turns per second)
  clock(o = {}) {
    const g = new THREE.Group(), r = o.radius ?? 0.5;
    const face = canvasTex(`clockface|${o.face || ''}`, 512, 512, (x, w, h) => { x.fillStyle = o.face || '#f7f8fa'; x.beginPath(); x.arc(256, 256, 250, 0, 7); x.fill(); x.strokeStyle = '#1e2430'; x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r0 = i % 3 === 0 ? 180 : 200; x.lineWidth = i % 3 === 0 ? 16 : 9; x.beginPath(); x.moveTo(256 + Math.sin(a) * r0, 256 - Math.cos(a) * r0); x.lineTo(256 + Math.sin(a) * 228, 256 - Math.cos(a) * 228); x.stroke(); } });
    g.add(mesh(geo.cyl(r, r, 0.08, 48), mat({ color: o.rimColor || '#2a3140', rough: 0.35, metal: 0.4 }), { rot: [Math.PI / 2, 0, 0] }));
    g.add(mesh(geo.plane(r * 1.9, r * 1.9), mat({ color: '#ffffff', map: face, rough: 0.5 }), { at: [0, 0, 0.041], cast: false }));
    const hand = (len, wd, col) => { const p = new THREE.Group(); p.position.z = 0.05; p.add(mesh(geo.box(wd, len, 0.015), mat({ color: col, rough: 0.4 }), { at: [0, len / 2 - 0.04 * r, 0], cast: false })); g.add(p); return p; };
    const hh = hand(r * 0.5, r * 0.09, '#1e2430'), mh = hand(r * 0.78, r * 0.06, '#1e2430'), sh = hand(r * 0.85, r * 0.025, o.accent || '#f2702b');
    g.add(mesh(geo.cyl(r * 0.06, r * 0.06, 0.03, 16), mat({ color: o.accent || '#f2702b' }), { at: [0, 0, 0.07], rot: [Math.PI / 2, 0, 0], cast: false }));
    const rate = o.rate ?? 0.05, start = o.start ?? 0.3;
    g.userData.update = (t) => { const m = start + t * rate; mh.rotation.z = -m * Math.PI * 2; hh.rotation.z = -(m / 12) * Math.PI * 2; sh.rotation.z = -Math.floor(t * (o.tick ?? 1)) / 60 * Math.PI * 2 * (o.secRate ?? 1); };
    return g;
  },
  // a map pin: a glowing drop shape pointing down at its own origin
  pin(o = {}) {
    const g = new THREE.Group(), s = o.size ?? 0.4, c = o.color || '#3d8bff';
    const m = mat({ color: c, rough: 0.3, clearcoat: 0.8, emissive: c, emissiveIntensity: 0.35 });
    g.add(mesh(geo.sphere(s * 0.5, 32, 20), m, { at: [0, s * 1.25, 0] }));
    g.add(mesh(geo.cone(s * 0.43, s * 0.9, 32), m, { at: [0, s * 0.7, 0], rot: [Math.PI, 0, 0] }));
    g.add(mesh(geo.sphere(s * 0.2, 20, 12), mat({ color: '#ffffff', rough: 0.4 }), { at: [0, s * 1.27, s * 0.38] }));
    return g;
  },
  // a plain chip with pins on all four sides
  chip(o = {}) {
    const g = new THREE.Group(), s = o.size ?? 0.5;
    g.add(mesh(geo.rbox(s, s * 0.16, s, s * 0.04), mat({ color: '#1d1f24', rough: 0.45 }), { at: [0, s * 0.1, 0] }));
    const n = 8, pos = []; for (let i = 0; i < n; i++) { const k = -s * 0.4 + (s * 0.8 * (i + 0.5)) / n; pos.push([k, s * 0.05, s * 0.55], [k, s * 0.05, -s * 0.55], [s * 0.55, s * 0.05, k], [-s * 0.55, s * 0.05, k]); }
    g.add(instRow(geo.box(s * 0.05, s * 0.03, s * 0.05), mat({ color: '#d0d3d8', metal: 0.9, rough: 0.3 }), pos));
    g.add(mesh(geo.cyl(s * 0.06, s * 0.06, 0.005, 16), mat({ color: '#3a3d44', rough: 0.6 }), { at: [-s * 0.3, s * 0.185, -s * 0.3], cast: false }));
    return g;
  },
  // a raised platform/coaster to set a hero prop on
  puck(o = {}) {
    const g = new THREE.Group(), r = o.radius ?? 0.9;
    g.add(mesh(geo.cyl(r, r * 1.02, 0.08, 64), mat({ color: o.color || '#c9cfd6', rough: 0.45, clearcoat: 0.4 }), { at: [0, 0.04, 0] }));
    return g;
  },
};

// phone screens
const SCREENS = {
  map(x, w, h, t, o) {
    x.fillStyle = '#eef1ee'; x.fillRect(0, 0, w, h);
    const R = RNG('mapscreen', o.seed || 1);
    x.fillStyle = '#cfe8c9'; for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(R.f() * w, R.f() * h, R.r(30, 90), R.r(30, 70), 0, 0, 7); x.fill(); }
    x.fillStyle = '#bfdcf5'; x.beginPath(); x.ellipse(w * 0.85, h * 0.18, 90, 140, 0.4, 0, 7); x.fill();
    x.strokeStyle = '#ffffff'; x.lineCap = 'round';
    for (let i = 0; i < 9; i++) { x.lineWidth = R.r(10, 22); const vert = i % 2; const p = R.r(0.08, 0.92); x.beginPath(); if (vert) { x.moveTo(p * w, 0); x.lineTo(p * w + R.r(-60, 60), h); } else { x.moveTo(0, p * h); x.lineTo(w, p * h + R.r(-60, 60)); } x.stroke(); }
    x.fillStyle = '#d8d4cc'; for (let i = 0; i < 14; i++) x.fillRect(R.f() * w, R.f() * h, R.r(30, 70), R.r(30, 70));
    const [u, v] = o.dot ? o.dot(t) : [0.5, 0.55], cx = u * w, cy = v * h, acc = (o.accuracy ? o.accuracy(t) : 0.12) * w;
    x.fillStyle = 'rgba(61,139,255,0.18)'; x.strokeStyle = 'rgba(61,139,255,0.5)'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, acc, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, 26, 0, 7); x.fill();
    x.fillStyle = '#2f80ff'; x.beginPath(); x.arc(cx, cy, 19 + Math.sin(t * 5) * 1.5, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.92)'; x.fillRect(0, 0, w, 54); x.fillStyle = '#1e2430'; x.font = '800 26px BenchHead, Arial'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('9:41', 24, 28);
  },
  signal(x, w, h, t) {
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0f1a33'); gr.addColorStop(1, '#16284d'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.52;
    for (let i = 0; i < 4; i++) { const ph = (t * 0.7 + i / 4) % 1, r = (1 - ph) * w * 0.48; x.strokeStyle = `rgba(143,208,255,${(Math.sin(ph * Math.PI)) * 0.9})`; x.lineWidth = 10; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); }
    x.fillStyle = '#8fd0ff'; x.beginPath(); x.arc(cx, cy, 30, 0, 7); x.fill();
    x.fillStyle = '#dbe9ff'; x.font = '800 40px BenchHead, Arial'; x.textAlign = 'center'; x.fillText('listening', cx, h * 0.82);
  },
  clock(x, w, h, t, o) {
    x.fillStyle = '#10182c'; x.fillRect(0, 0, w, h);
    const off = o.clockOff ? o.clockOff(t) : 0, sec = 41 + Math.floor(t) % 60, ms = Math.floor(((t + off) % 1 + 1) % 1 * 1000);
    x.fillStyle = off > 0.0001 || off < -0.0001 ? '#ffb46b' : '#8fd0ff'; x.font = '800 120px BenchHead, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(`9:${String(sec).padStart(2, '0')}`, w / 2, h * 0.42);
    x.font = '800 64px BenchHead, Arial'; x.fillText(`.${String(ms).padStart(3, '0')}`, w / 2, h * 0.55);
  },
};
PROPS.SCREENS = SCREENS;
export default PROPS;
