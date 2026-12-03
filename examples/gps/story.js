// How GPS finds your phone: a maker-bench explainer, one scene per voice line (plus a few word splits).
//
// Sources (each beat checked against at least two):
// - GPS.gov, Space Segment: satellites fly at about 20,200 km and circle the Earth twice a day. https://www.gps.gov/space-segment
// - GPS.gov, GPS: satellites send one-way signals with their position and time. https://www.gps.gov/gps
// - GPS.gov, GPS Accuracy: smartphones are typically accurate to within a 4.9 m radius under open sky, worse near
//   buildings, bridges and trees; signals reflected off buildings or walls ("multipath"). https://www.gps.gov/gps-accuracy
// - NIST, How Do You Measure Your Location Using GPS?: about 20,200 km, twice a day, several atomic clocks on each satellite,
//   constant broadcasts of time and position, speed of light gives the distance, at least four satellites, 4.9 m.
//   https://www.nist.gov/how-do-you-measure-it/how-do-you-measure-your-location-using-gps
// - FAA, GPS How It Works: atomic clocks; time difference gives the range; three ranges give a position, a fourth
//   satellite removes the need for an atomic clock in the receiver. https://www.faa.gov/about/office_org/headquarters_offices/ato/service_units/techops/navservices/gnss/gps/howitworks
// - ESA, About satellite navigation: travel times are tiny fractions of a second; receivers use small quartz clocks.
//   https://www.esa.int/Applications/Navigation/About_satellite_navigation
// - NOAA, What is GPS?: about 20,200 km, twice a day. https://oceanservice.noaa.gov/facts/gps.html
// - NASA, GPS: redundant atomic clocks; receivers time how long the signals took. https://www.nasa.gov/directorates/somd/space-communications-navigation-program/gps/
// - UCGIS GIS&T Body of Knowledge, GNSS: the receiver only receives, it does not transmit. https://gistbok-ltb.ucgis.org/current/concept/DC-02-003
// - R. B. Langley (University of New Brunswick), GPS World 1990: GPS is one-way, so four satellites are needed.
//   http://gauss.gge.unb.ca/gpsworld/EarlyInnovationColumns/Innov.1990.05-06.pdf
// - ESO, How does GPS work?: the receiver clock offset is the fourth unknown. https://www.eso.org/public/outreach/eduoff/seaspace/navigation/navgps/navgps-3.html
// - NovAtel, GNSS multipath and Inside GNSS, Multipath vs. NLOS: reflected signals travel a longer path, so the range
//   comes out too long. https://novatel.com/tech-talk/an-introduction-to-gnss/resources/understanding-and-mitigating-gnss-multipath-interference-and-error
//   https://insidegnss.com/multipath-vs-nlos-signals
const { scenes, split, THREE, core } = MB;
const { v3, clamp, smooth, EASE, lerp, DEG } = core;
const V = (tall, wide) => (MB.wide ? wide : tall); // pick a value per format

split('hook', 'listening', 1, 'hook2');
split('orbit', '20,200', 1, 'orbit2');
split('clocks', 'broadcasting', 1, 'clocks2');
split('four', 'fourth', 1, 'four2');
split('bounce', 'thinks', 1, 'bounce2');

// a satellite hovering over the bench, bobbing and turning slowly
function sat(S, at, o = {}) {
  const s = S.prop('satellite', { at, scale: o.scale ?? 0.5, blob: false, phase: o.phase || 0 });
  const y0 = at[1], yaw = (o.face ?? 25) * DEG;
  S.every((t) => { s.position.y = y0 + Math.sin(t * 1.3 + (o.phase || 0) * 3) * 0.05; s.rotation.y = yaw + t * (o.spin ?? 0.12); });
  return s;
}
const dishOf = (s, scale = 0.5) => () => s.position.clone().add(new THREE.Vector3(0, -0.4 * scale, 0));
const circle = (c, r, n = 120, a0 = 0, y = 0.012) => Array.from({ length: n + 1 }, (_, i) => [c[0] + Math.cos(a0 + (i / n) * Math.PI * 2) * r, y, c[2] + Math.sin(a0 + (i / n) * Math.PI * 2) * r]);
// a ray from a moving satellite to a fixed point: rebuilt from the satellite's start position (it barely moves)
const beam = (S, s, to, o = {}) => S.ray([s.position.clone().add(new THREE.Vector3(0, -0.2, 0)), to], { width: 0.014, ...o });
// a dashed glowing line (a path the signal can't take)
const dashes = (S, a, b, o = {}) => { const A = v3(a), B = v3(b), n = o.n ?? 26; for (let i = 0; i < n; i++) S.line(A.clone().lerp(B, i / n), A.clone().lerp(B, (i + 0.55) / n), { width: o.width ?? 0.012, strength: o.strength ?? 1.8, color: o.color || '#ff8a6a' }); };

scenes.hook = (S) => { // "Your phone finds you anywhere on Earth just by"
  S.look('bench', { shadowSize: 3 });
  S.mat({ ruler: { along: 'x', at: -2.5, from: -4, to: 4 } });
  S.prop('phone', { at: [0, 0, 0], face: 0, screen: 'map', dot: (t) => [0.5, 0.56] });
  S.rings({ at: [0, 0, 0], reverse: true, maxR: 3.4, period: 1.5, count: 4, width: 0.08 });
  S.prop('board', { at: [-1.35, 0, 1.25], face: 30, label: 'GPS' });
  S.prop('cable', { path: [[-0.83, 0.05, 0.95], [-0.3, 0.035, 0.6], [0.3, 0.035, 1.6], [1.2, 0.035, 2.6], [2.4, 0.035, 3.4]], blob: false });
  S.prop('chip', { at: [1.25, 0, -0.9], face: 20, size: 0.45 });
  S.cam.move({ from: { pos: V([0.5, 3.4, 3.0], [0.6, 3.0, 3.2]), look: [0, 0, 0.1], fov: 42 }, to: { pos: V([0.2, 2.0, 1.75], [0.25, 1.6, 2.0]), look: [0, 0.02, 0.05], fov: 42 }, ease: 'out' });
};

scenes.hook2 = (S) => { // "listening to clocks in space."
  S.look('bench', { shadowSize: 5, focus: [0, 0, -0.5] });
  S.mat();
  S.prop('phone', { at: [0, 0, 0.9], screen: 'signal' });
  S.rings({ at: [0, 0, 0.9], reverse: true, maxR: 2.8, period: 1.3, count: 4 });
  const s = sat(S, [0, 2.7, -1.2], { scale: 0.6, face: 15 });
  const c = MB.PROPS.clock({ radius: 0.16, rate: 0.4 }); c.position.set(0, 0.02, 0.27 * 1.0); s.add(c); S.every((t) => c.userData.update(t));
  S.pulses({ at: [0, 2.7, -1.2], maxR: 3.2, period: 1.4, count: 3 });
  S.cam.move({ from: { pos: V([0, 1.3, 4.2], [0.2, 1.2, 4.2]), look: [0, 1.2, -0.4], fov: V(56, 42) }, to: { pos: V([0, 1.05, 3.5], [0.1, 1.0, 3.6]), look: [0, 1.65, -0.8], fov: V(56, 42) } });
};

scenes.orbit = (S) => { // "GPS satellites circle the Earth twice a day,"
  S.look('bench', { shadowSize: 5 });
  S.mat({ ruler: { along: 'z', at: -3, from: -4, to: 4 } });
  S.prop('puck', { at: [0, 0, 0], radius: 0.9 });
  const globe = S.prop('globe', { at: [0, 1.3, 0], radius: 1.15, spin: 0.25, blob: false });
  void globe;
  const R = 2.15, planes = [[55, 0], [55, 120], [55, 240]];
  planes.forEach(([inc, raan], i) => {
    const pivot = new THREE.Group(); pivot.position.set(0, 1.3, 0); pivot.rotation.set(0, raan * DEG, 0); S.scene.add(pivot);
    const tilt = new THREE.Group(); tilt.rotation.x = (90 - inc) * DEG; pivot.add(tilt);
    const ring = core.mesh(core.geo.torus(R, 0.008, 6, 160), core.glow('#8fd0ff', 1.8, { opacity: 0.7 }), { cast: false, receive: false }); ring.rotation.x = Math.PI / 2; tilt.add(ring);
    for (let k = 0; k < 2; k++) {
      const s = MB.PROPS.satellite({ size: 0.22, phase: i + k * 0.5 }); tilt.add(s);
      S.every((t) => { const a = t * 0.55 + i * 2.1 + k * Math.PI; s.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); s.rotation.y = -a; s.userData.update(t); });
    }
  });
  S.cam.orbit({ center: [0, 1.0, 0], from: -25, to: 20, radius: V(6.4, 6.2), radiusTo: V(5.8, 5.6), height: V(2.6, 2.3), heightTo: V(2.2, 2.0), look: [0, 0.3, 0], fov: V(50, 38) });
};

scenes.orbit2 = (S) => { // "20,200 km up."
  S.look('bench', { shadowSize: 4, focus: [0, 0, 0] });
  S.mat({ ruler: { along: 'z', at: 0.25, from: -3, to: 3 } });
  sat(S, [0, 2.7, 0], { scale: 0.7, face: 30, spin: 0.2 });
  // a measuring line from the mat up to the satellite, ticks every half unit
  S.dashed([0, 0.01, 0], [0, 2.4, 0], { color: '#e8f6ee', dash: 0.1, gap: 0.07, opacity: 0.9 });
  for (let y = 0.4; y < 2.4; y += 0.4) S.line([-0.12, y, 0], [0.12, y, 0], { width: 0.006, strength: 1.2, color: '#e8f6ee' });
  S.rings({ at: [0, 0, 0], maxR: 1.6, period: 1.2, count: 3, width: 0.06 });
  S.prop('pin', { at: [0, 0, 0], size: 0.3 });
  S.callout('20,200 km', { at: 0.05, dot: '#8fd0ff', y: V(0.47, 0.45), x: V(0.5, 0.62) });
  S.cam.move({ from: { pos: V([3.0, 0.9, 4.4], [3.6, 1.0, 4.6]), look: [0, 1.25, 0], fov: V(54, 42) }, to: { pos: V([2.5, 1.4, 3.9], [3.0, 1.5, 4.1]), look: [0, 1.45, 0], fov: V(54, 42) } });
};

scenes.clocks = (S) => { // "Each one carries atomic clocks and keeps"
  S.look('space', { fog: false });
  S.stars();
  const s = S.prop('satellite', { at: [0, 0, 0], size: 1, blob: false });
  const c = MB.PROPS.clock({ radius: 0.2, rate: 0.6, accent: '#4da3ff' }); c.position.set(0, 0.04, 0.26); s.add(c); S.every((t) => { c.userData.update(t); s.rotation.y = 0.5 + t * 0.12; });
  const halo = core.mesh(core.geo.torus(0.25, 0.012, 8, 64), core.glow('#8fd0ff', 2.6), { cast: false }); halo.position.set(0, 0.04, 0.3); s.add(halo);
  S.tag('atomic clocks', { on: () => c.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.32, 0)), at: 'atomic' });
  S.cam.move({ from: { pos: V([2.2, 0.9, 4.2], [2.4, 0.8, 3.6]), look: [0, 0, 0], fov: V(42, 34) }, to: { pos: V([1.3, 0.45, 2.9], [1.5, 0.4, 2.5]), look: [0, 0.03, 0.1], fov: V(42, 34) } });
};

scenes.clocks2 = (S) => { // "broadcasting its time and position."
  S.look('space', { fog: false });
  S.stars();
  const s = S.prop('satellite', { at: [0, 0.6, 0], size: 1, blob: false });
  S.every((t) => { s.rotation.y = 0.9 + t * 0.15; });
  S.pulses({ at: [0, 0.6, 0], maxR: 5, period: 1.5, count: 3, strength: 1.6 });
  // the signal: glowing ticks streaming down toward Earth
  for (let i = 0; i < 6; i++) { const d = core.mesh(core.geo.sphere(0.035, 12, 8), core.glow('#8fd0ff', 3), { cast: false }); S.scene.add(d); S.every((t) => { const k = ((t * 0.9 + i / 6) % 1); d.position.set(Math.sin(i * 2.4) * 0.25 * k, 0.2 - k * 4, Math.cos(i * 2.4) * 0.25 * k + k * 0.6); d.scale.setScalar(1 - k * 0.5); }); }
  S.tag('time', { on: [V(-0.42, -0.7), -0.7, 0.6], at: 'time' });
  S.tag('position', { on: [V(0.3, 0.75), -1.25, 0.7], at: 'position' });
  S.cam.move({ from: { pos: V([0, -2.6, 4.2], [0, -1.8, 4.6]), look: [0, -0.2, 0], fov: V(50, 38) }, to: { pos: V([0.6, -2.2, 3.6], [0.7, -1.5, 4.0]), look: [0, -0.3, 0], fov: V(50, 38) } });
};

scenes.listen = (S) => { // "The GPS chip in your phone only listens. It never talks back."
  S.look('bench', { shadowSize: 2.5 });
  S.mat();
  S.prop('board', { at: [0, 0, 0], face: 0, label: 'GPS', length: 1.3 });
  S.prop('cable', { path: [[0.74, 0.05, 0], [1.2, 0.04, 0.05], [1.7, 0.035, 0.6], [2.0, 0.035, 1.6], [2.6, 0.035, 3.2]], blob: false });
  S.rings({ at: [-0.234, 0, 0], reverse: true, maxR: 2.6, period: 1.2, count: 5, width: 0.06 });
  S.tag('receive only', { on: [-0.234, 0.3, 0], at: 'never' });
  S.cam.move({ from: { pos: V([0.75, 1.15, 1.45], [0.9, 1.0, 1.3]), look: [-0.05, 0.05, 0], fov: V(44, 34) }, to: { pos: V([0.3, 0.85, 1.1], [0.45, 0.75, 1.0]), look: [-0.2, 0.05, 0], fov: V(44, 34) } });
};

scenes.light = (S) => { // "Signals travel at the speed of light, so each trip takes a tiny fraction of a second."
  S.look('bench', { shadowSize: 5, focus: [0, 0, 0] });
  S.mat();
  const s = sat(S, [-0.8, 2.9, -1.6], { scale: 0.55 });
  S.prop('phone', { at: [0.6, 0, 0.6], face: -20, screen: 'signal' });
  const r = beam(S, s, [0.6, 0.09, 0.6], { t0: 0.3, t1: 'light', strength: 2.6, width: 0.016, pulseSize: 4 });
  void r;
  const r2 = beam(S, s, [0.6, 0.09, 0.6], { t0: 'so', t1: 'tiny', strength: 3.2, width: 0.01, opacity: 0.9 }); void r2;
  S.rings({ at: [0.6, 0, 0.6], maxR: 1.6, period: 1.0, count: 3, start: 'light', width: 0.06 });
  S.cam.move({ from: { pos: V([3.2, 1.3, 4.4], [3.6, 1.3, 4.2]), look: [-0.1, 1.45, -0.5], fov: V(54, 42) }, to: { pos: V([2.4, 0.8, 3.3], [2.9, 0.8, 3.4]), look: [0.3, 0.7, 0.2], fov: V(54, 42) } });
};

scenes.measure = (S) => { // "Your phone times each trip, and that time gives its distance to each satellite."
  S.look('bench', { shadowSize: 6, focus: [0, 0, 0] });
  S.mat({ ruler: { along: 'x', at: 1.5, from: -4, to: 4 } });
  const P = [0, 0.09, 0.4];
  S.prop('phone', { at: [0, 0, 0.4], screen: 'signal' });
  const sats = [[V(-1.55, -1.9), 2.4, -1.6], [0.3, 2.9, -2.4], [V(1.6, 2.0), 2.2, -1.0]].map((p, i) => sat(S, p, { scale: 0.45, phase: i, face: 20 + i * 40 }));
  sats.forEach((s, i) => beam(S, s, P, { t0: 0.2 + i * 0.5, t1: 0.9 + i * 0.5, strength: 2.2 }));
  sats.forEach((s, i) => S.tag(`${i + 1}`, { on: () => s.position.clone().add(new THREE.Vector3(0, 0.35, 0)), at: 0.2 + i * 0.5, size: 0.03 }));
  S.cam.move({ from: { pos: V([0, 1.5, 7.0], [0, 1.6, 5.8]), look: [0, 1.25, -0.8], fov: V(58, 44) }, to: { pos: V([0.4, 1.8, 6.2], [0.4, 1.9, 5.2]), look: [0, 1.3, -0.9], fov: V(58, 44) } });
};

scenes.bubble = (S) => { // "One distance puts you somewhere on a giant bubble around that satellite."
  S.look('bench', { shadowSize: 7, focus: [0, 0, -1] });
  S.mat();
  const C = [0, 2.2, -0.8], phone = [1.4, 0, 0.5];
  const R = Math.hypot(phone[0] - C[0], -C[1], phone[2] - C[2]), r0 = Math.sqrt(R * R - C[1] * C[1]);
  sat(S, C, { scale: 0.7 });
  S.prop('phone', { at: phone, face: -30, screen: 'signal', scale: 0.8 });
  S.dome({ at: C, radius: 0.2, radiusTo: R, t0: 0.1, t1: 'somewhere', half: false, opacity: 0.06, rim: 0.5, color: '#a9dcff' });
  S.ray(circle([C[0], 0, C[2]], r0, 160, Math.atan2(phone[2] - C[2], phone[0] - C[0])), { t0: 'giant', t1: 'around', width: 0.02, strength: 2.4, pulse: false });
  S.cam.move({ from: { pos: V([4.0, 2.7, 6.6], [4.6, 2.6, 6.0]), look: [0.3, 1.15, -0.5], fov: V(56, 42) }, to: { pos: V([3.4, 2.2, 5.7], [3.9, 2.2, 5.3]), look: [0.4, 1.05, -0.3], fov: V(56, 42) } });
};

scenes.three = (S) => { // "Three distances narrow it down to one point."
  S.look('bench', { shadowSize: 5 });
  S.mat();
  const P = [0.18, 0, 0.1], cols = ['#8fd0ff', '#b8a2ff', '#7fffd4'];
  const centers = [[-0.8, 0, -0.7], [0.95, 0, -0.55], [0.1, 0, 1.05]];
  centers.forEach((c, i) => {
    const r = Math.hypot(P[0] - c[0], P[2] - c[2]);
    S.ray(circle(c, r, 160, Math.atan2(P[2] - c[2], P[0] - c[0]) + 0.6), { t0: 0.05 + i * 0.3, t1: 0.75 + i * 0.3, width: 0.022, strength: 2.4, color: cols[i], pulse: false });
    S.rings({ at: c, maxR: 0.6, period: 1.0, count: 2, width: 0.05, color: cols[i] });
  });
  const pin = S.prop('pin', { at: [P[0], 0, P[2]], size: 0.42, blob: false });
  const tp = S.at('one');
  S.every((t) => { const k = EASE.back(clamp((t - tp) / 0.35)); pin.scale.setScalar(Math.max(0.001, k)); pin.position.y = (1 - clamp((t - tp) / 0.3)) * 0.6; });
  S.rings({ at: P, maxR: 0.9, period: 0.8, count: 2, start: tp, width: 0.05 });
  S.cam.move({ from: { pos: V([0.2, 8.6, 2.6], [0.2, 6.2, 2.4]), look: [0.15, 0, 0.15], fov: V(50, 40) }, to: { pos: V([0.2, 7.2, 1.9], [0.2, 5.2, 1.8]), look: [0.18, 0, 0.1], fov: V(50, 40) } });
};

scenes.four = (S) => { // "But your phone has a cheap clock, so a"
  S.look('bench', { shadowSize: 2.5 });
  S.mat();
  S.prop('phone', { at: [0, 0, 0], screen: 'clock', clockOff: (t) => Math.sin(t * 3.1) * 0.37 + 0.2 });
  S.callout('quartz clock', { at: 'cheap', size: 0.05, y: V(0.2, 0.16) });
  S.cam.move({ from: { pos: V([0.0, 2.3, 1.2], [0.0, 2.9, 1.5]), look: [0, 0, 0.02], fov: V(46, 36) }, to: { pos: V([0.0, 1.85, 0.75], [0.0, 2.4, 1.0]), look: [0, 0, 0.02], fov: V(46, 36) } }).roll(-4);
};

scenes.four2 = (S) => { // "fourth satellite corrects its timing."
  S.look('bench', { shadowSize: 6, focus: [0, 0, -0.5] });
  S.mat();
  const P = [0, 0.09, 0.4];
  const fixAt = S.at('corrects') + 0.2;
  S.prop('phone', { at: [0, 0, 0.4], screen: 'clock', clockOff: (t) => (t < fixAt ? Math.sin(t * 3.1) * 0.37 + 0.2 : 0) });
  const old = [[-1.9, 2.4, -1.4], [0.4, 2.9, -2.4], [2.0, 2.2, -0.9]].map((p, i) => sat(S, p, { scale: 0.42, phase: i, face: 10 + i * 50 }));
  old.forEach((s) => beam(S, s, P, { t0: -1, t1: -0.5, strength: 1.4, opacity: 0.55, pulse: false }));
  const s4 = sat(S, [-0.9, 3.6, -0.3], { scale: 0.5, phase: 4 });
  S.every((t) => { const k = EASE.out(clamp(t / 0.9)); s4.position.y = lerp(4.4, 2.3, k); });
  S.ray([[-0.9, 2.05, -0.3], P], { t0: 0.8, t1: fixAt, strength: 3, width: 0.018, color: '#ffd27a' });
  S.tag('4th', { on: () => s4.position.clone().add(new THREE.Vector3(0, 0.38, 0)), at: 0.5 });
  S.rings({ at: [0, 0, 0.4], maxR: 1.5, period: 1.0, count: 3, start: fixAt, width: 0.06 });
  S.cam.move({ from: { pos: V([0.6, 1.5, 6.8], [0.6, 1.6, 5.6]), look: [0, 1.25, -0.6], fov: V(58, 44) }, to: { pos: V([0.2, 1.7, 6.0], [0.2, 1.8, 5.0]), look: [-0.1, 1.3, -0.5], fov: V(58, 44) } });
};

scenes.sky = (S) => { // "Under open sky, phones are typically accurate to within 4.9 meters."
  S.look('bench', { shadowSize: 4, fog: [14, 40] });
  S.mat({ ruler: { along: 'x', at: -2.75, from: -4, to: 4 } });
  const you = S.mannequin({ at: [0, 0, 0], face: 15 });
  you.act('look', { up: true }).act('idle', {}, 'typically');
  S.blob([0, 0, 0], 0.9, 0.7, { opacity: 0.3 });
  S.dome({ at: [0, 0, 0], radius: 0.3, radiusTo: 1.6, t0: 0.1, t1: 'accurate', opacity: 0.08, rim: 0.6 });
  S.rings({ at: [0, 0, 0], maxR: 1.6, period: 1.4, count: 3, width: 0.06, start: 'within' });
  S.callout('4.9 m', { at: '4.9', dot: '#8fd0ff' });
  S.cam.move({ from: { pos: V([2.0, 0.8, 3.4], [2.4, 0.9, 3.6]), look: [0, 1.1, 0], fov: V(50, 40) }, to: { pos: V([1.6, 3.4, 3.4], [1.9, 3.2, 3.8]), look: [0, 0.4, 0], fov: V(50, 40) } });
};

// the dark city block: glass towers on a navy floor, one person in the street
function cityBlock(S) {
  S.look('night', { shadowSize: 6, focus: [0, 0, 0] });
  S.room({ w: 9, d: 9, h: 3.4, walls: ['back', 'left'] });
  const towers = [[-1.6, -1.4, 1.1, 1.1, 3.0], [1.5, -1.7, 1.2, 1.0, 3.2], [-1.7, 1.4, 1.0, 1.2, 2.6], [1.7, 1.3, 1.1, 1.0, 2.2], [0.1, -3.0, 1.6, 0.9, 2.0]];
  towers.forEach(([x, z, w, d, h]) => S.prop('building', { at: [x, 0, z], w, d, h, style: 'glass', blob: false }));
  const you = S.mannequin({ at: [0.1, 0, 0.2], face: 20, scale: 0.55 });
  you.act('phone');
  return { you, towers };
}

scenes.city = (S) => { // "In a city, tall buildings block the signals and bounce them around."
  cityBlock(S);
  const Y = [0.1, 0.55, 0.2];
  [[-3.6, 6.15, 3.0], [-3.4, 5.15, -3.6], [-3.8, 5.55, 3.4]].forEach((p, i) => { if (i !== 2) sat(S, p, { scale: 0.32, phase: i }); });
  S.ray([[-3.6, 6.0, 3.0], [-1.29, 2.6, 1.25]], { t0: 0.1, t1: 'block', strength: 2.4, width: 0.016 }); // stopped on a roof
  S.rings({ at: [-1.29, 2.6, 1.25], maxR: 0.45, period: 0.7, count: 2, start: 'block', width: 0.03, color: '#ff9a7a' });
  S.ray([[-3.4, 5.0, -3.6], [0.9, 2.2, -1.5], Y], { t0: 'signals', t1: 'bounce', strength: 2.4, width: 0.016 });
  S.ray([[-3.8, 5.4, 3.4], [1.15, 1.7, 1.5], [-1.2, 1.1, 1.3], Y], { t0: 'bounce', t1: 'around', strength: 2.2, width: 0.011, color: '#b8a2ff' });
  // street level, looking up between the towers
  S.cam.move({ from: { pos: V([1.5, 0.55, 3.6], [2.3, 0.7, 3.9]), look: [V(0.3, 0.6), 1.7, -0.6], fov: V(62, 48) }, to: { pos: V([0.8, 0.8, 3.0], [1.8, 0.9, 3.3]), look: [V(0.3, 0.7), 1.9, -0.6], fov: V(62, 48) } });
};

scenes.bounce = (S) => { // "A bounced signal travels farther, so your phone"
  cityBlock(S);
  const Y = [0.1, 0.55, 0.2], src = [-3.4, 5.0, -3.6], hit = [0.9, 2.2, -1.5];
  dashes(S, src, Y);
  S.ray([src, hit, Y], { t0: 0.15, t1: 'farther', strength: 2.6, width: 0.016 });
  S.tag('longer path', { on: [1.9, 3.1, -0.9], at: 'travels' });
  S.cam.move({ from: { pos: V([-5.5, 5.8, 8.4], [-6.6, 5.4, 8.6]), look: [0.6, 1.2, -0.4], fov: V(38, 31) }, to: { pos: V([-4.8, 5.0, 7.6], [-5.9, 4.8, 7.9]), look: [0.6, 1.1, -0.3], fov: V(38, 31) } });
};

scenes.bounce2 = (S) => { // "thinks that satellite is farther away."
  const { you } = cityBlock(S);
  void you;
  const Y = [0.1, 0.55, 0.2], src = [-3.4, 5.0, -3.6], hit = [0.9, 2.2, -1.5];
  S.ray([src, hit, Y], { t0: -1, t1: -0.5, strength: 2.0, width: 0.014, pulse: false });
  const ghost = S.mannequin({ at: [0.85, 0, 1.0], face: 20, scale: 0.55, glass: true, color: '#4da3ff', emissive: '#4da3ff', emissiveIntensity: 0.6, opacity: 0.5 });
  ghost.act('phone').move({ from: [0.1, 0, 0.2], to: [0.85, 0, 1.0], t0: 0.2, t1: 0.9, ease: 'out', face: false });
  S.tag('you', { on: () => you.head().add(new THREE.Vector3(0, 0.15, 0)), at: 0.1 });
  S.tag('your dot', { on: () => ghost.head().add(new THREE.Vector3(0, 0.15, 0)), at: 0.7, bg: 'rgba(77,163,255,0.95)', color: '#ffffff' });
  S.cam.move({ from: { pos: V([4.2, 3.0, -2.8], [4.4, 2.8, -2.8]), look: [0.47, 0.55, 0.6], fov: V(40, 32) }, to: { pos: V([3.6, 2.6, -2.2], [3.8, 2.4, -2.3]), look: [0.47, 0.5, 0.6], fov: V(40, 32) } });
};

scenes.dot = (S) => { // "That's why your blue dot jumps around between tall buildings."
  S.look('bench', { shadowSize: 4, focus: [0, 0, 0] });
  S.mat();
  const jump = (t) => { const k = Math.floor(t * 2.6), R = core.RNG('dot', k); return [0.5 + R.r(-0.22, 0.22), 0.55 + R.r(-0.2, 0.2)]; };
  S.prop('phone', { at: [0, 0, 0.1], screen: 'map', dot: jump, accuracy: (t) => 0.2 + 0.08 * Math.sin(t * 4) });
  [[-1.2, -1.0, 0.6, 0.6, 2.4], [1.1, -1.2, 0.7, 0.6, 3.0], [-1.3, 1.1, 0.6, 0.7, 1.9], [1.25, 1.2, 0.6, 0.6, 2.2], [0.0, -2.2, 0.9, 0.6, 1.6]].forEach(([x, z, w, d, h], i) => S.prop('building', { at: [x, 0, z], w, d, h, color: ['#e9ecef', '#dde4ec', '#f1ece4'][i % 3] }));
  S.cam.orbit({ center: [0, 0, 0.1], from: 0, to: 25, radius: V(2.3, 2.6), radiusTo: V(2.0, 2.3), height: V(3.0, 2.7), heightTo: V(2.5, 2.3), look: [0, 0, 0], fov: V(50, 40) });
};
