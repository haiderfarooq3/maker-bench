// A starter maker-bench piece: three shots, one per voice line. Replace the script, run voice again, then build your scenes.
// Each scenes.<line id> builds a fresh 3D set for that line. S.at('word') gives the local time of a spoken word.
const { scenes, THREE, core } = MB;
const V = (tall, wide) => (MB.wide ? wide : tall); // pick a value per format (9:16 or 16:9)

scenes.open = (S) => { // "Meet a tiny radio board on a cutting mat."
  S.look('bench', { shadowSize: 3 });
  S.mat({ ruler: { along: 'x', at: -1.5, from: -4, to: 4 } });
  S.prop('board', { at: [0, 0, 0], face: 25, module: 'shield', label: 'RADIO' });
  S.prop('cable', { path: [[0.5, 0.05, -0.24], [1.0, 0.035, -0.5], [1.6, 0.035, 0.2], [2.6, 0.035, 0.4], [4.0, 0.035, 0.1]], blob: false });
  S.cam.move({ from: { pos: V([1.5, 2.3, 3.2], [1.6, 1.3, 2.0]), look: [0.1, 0.05, 0], fov: 40 }, to: { pos: V([1.0, 1.7, 2.4], [1.0, 0.85, 1.4]), look: [0.1, 0.05, 0], fov: 40 } });
};

scenes.wave = (S) => { // "It sends out signals in rings, like ripples on a pond."
  S.look('bench', { shadowSize: 4 });
  S.mat();
  S.prop('board', { at: [0, 0, 0], face: 25, module: 'shield', label: 'RADIO' });
  S.rings({ at: [0, 0, 0], maxR: 3.2, period: 1.6, count: 4, start: 'signals' });
  S.dome({ at: [0, 0, 0], radius: 0.2, radiusTo: 2.2, t0: 'rings', t1: 'pond', opacity: 0.06, rim: 0.55 });
  S.callout('ripples', { at: 'ripples', dot: '#8fd0ff' });
  S.cam.orbit({ center: [0, 0, 0], from: -20, to: 25, radius: V(4.2, 3.6), height: V(2.6, 2.0), look: [0, 0.4, 0], fov: V(50, 40) });
};

scenes.catch = (S) => { // "And a phone nearby picks them up."
  S.look('bench', { shadowSize: 4 });
  S.mat();
  const B = V([-0.4, 0, -1.6], [-1.2, 0, -0.6]), P = V([0.25, 0, 0.6], [0.9, 0, 0.5]);
  S.prop('board', { at: B, face: 25, module: 'shield' });
  S.prop('phone', { at: P, face: -25, screen: 'signal' });
  S.rings({ at: P, reverse: true, maxR: 1.8, period: 1.2, count: 3, start: 'picks' });
  S.ray([[B[0], 0.12, B[2]], [P[0], 0.1, P[2]]], { t0: 0.2, t1: 'picks', width: 0.012 });
  S.tag('phone', { on: [P[0], 0.12, P[2]], at: 'phone' });
  S.cam.move({ from: { pos: V([0.4, 2.6, 3.6], [0.4, 2.2, 3.2]), look: [-0.1, 0, 0], fov: V(46, 38) }, to: { pos: V([0.6, 2.0, 2.9], [0.6, 1.7, 2.6]), look: [0, 0, 0], fov: V(46, 38) } });
};
