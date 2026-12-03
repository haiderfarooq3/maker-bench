// maker-bench mannequin: a smooth, faceless figure (about 1.7 units tall) with a small set of actions.
// rig.apply(pose) sets the joints; ACTIONS[name](t, opts) returns a pose. Colour, glass look and a rising fill are options.
import * as THREE from 'three';
import { mat, glow, geo, mesh, clamp, lerp, smooth } from './core.js';

export function makeMannequin(o = {}) {
  const root = new THREE.Group(), J = {};
  const color = o.color || '#d6d9df';
  // fill: a second skin in another colour that shows below a world-space height (see rig.setFill)
  const fillPlaneA = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), fillPlaneB = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const glass = o.glass ? { opacity: o.opacity ?? 0.45, depthWrite: false } : {};
  const skin = mat({ color, rough: o.rough ?? 0.42, clearcoat: o.glass ? 0 : 0.15, ...(o.glass ? glass : {}), ...(o.emissive ? { emissive: o.emissive, emissiveIntensity: o.emissiveIntensity ?? 0.4 } : {}), ...(o.fill ? { clip: [fillPlaneB] } : {}) });
  const fillSkin = o.fill ? mat({ color: o.fill, rough: 0.35, emissive: o.fill, emissiveIntensity: 0.45, clip: [fillPlaneA] }) : null;
  const part = (parent, geom, at, scale, rot) => {
    const m = mesh(geom, skin, { at, scale, rot }); parent.add(m);
    if (fillSkin) { const f = mesh(geom, fillSkin, { at, scale, rot }); parent.add(f); }
    return m;
  };
  const joint = (parent, at) => { const j = new THREE.Group(); j.position.set(...at); parent.add(j); return j; };
  J.hips = joint(root, [0, 0.92, 0]);
  part(J.hips, geo.sphere(0.17, 24, 16), [0, 0, 0], [1.05, 0.75, 0.8]);
  J.spine = joint(J.hips, [0, 0.06, 0]);
  part(J.spine, geo.capsule(0.15, 0.3, 6, 16), [0, 0.25, 0], [1.15, 1, 0.75]);
  J.neck = joint(J.spine, [0, 0.55, 0]);
  part(J.neck, geo.cyl(0.05, 0.06, 0.12, 12), [0, 0.04, 0]);
  J.head = joint(J.neck, [0, 0.1, 0]);
  part(J.head, geo.sphere(0.13, 28, 20), [0, 0.1, 0], [0.92, 1.12, 1]);
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const sh = joint(J.spine, [s * 0.215, 0.47, 0]); J['shoulder' + side] = sh;
    part(sh, geo.sphere(0.065, 16, 12), [0, 0, 0]);
    part(sh, geo.capsule(0.048, 0.2, 4, 12), [0, -0.15, 0]);
    const el = joint(sh, [0, -0.3, 0]); J['elbow' + side] = el;
    part(el, geo.capsule(0.042, 0.19, 4, 12), [0, -0.13, 0]);
    part(el, geo.sphere(0.05, 14, 10), [0, -0.29, 0], [0.8, 1.1, 0.55]);
    const hp = joint(J.hips, [s * 0.1, -0.06, 0]); J['hip' + side] = hp;
    part(hp, geo.capsule(0.068, 0.3, 4, 12), [0, -0.21, 0]);
    const kn = joint(hp, [0, -0.42, 0]); J['knee' + side] = kn;
    part(kn, geo.capsule(0.056, 0.3, 4, 12), [0, -0.2, 0]);
    part(kn, geo.rbox(0.1, 0.06, 0.2, 0.03), [0, -0.41, 0.04]);
  }
  root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const rig = {
    root, J,
    apply(p) {
      J.hips.position.y = 0.92 + (p.bob || 0); J.hips.rotation.set(0, p.hipYaw || 0, 0);
      J.spine.rotation.set(p.lean || 0, p.twist || 0, p.side || 0);
      J.neck.rotation.set(p.nod || 0, p.look || 0, 0);
      for (const s of ['L', 'R']) {
        const a = p['arm' + s] || [0, 0, 0], l = p['leg' + s] || [0, 0];
        const sg = s === 'L' ? -1 : 1;
        J['shoulder' + s].rotation.set(a[0], 0, sg * (a[1] + 0.08));
        J['elbow' + s].rotation.set(-(a[2] || 0), 0, 0);
        J['hip' + s].rotation.set(l[0], 0, 0);
        J['knee' + s].rotation.set(l[1], 0, 0);
      }
    },
    // fill(h): world height of the fill line (needs { fill: colour } when made)
    setFill(h) { fillPlaneA.constant = h; fillPlaneB.constant = -h; },
  };
  rig.apply({});
  return rig;
}

const breathe = (t) => Math.sin(t * 2.1) * 0.006;
// arm: [forward swing (rad, +forward/up), out to the side, elbow bend]; leg: [hip swing, knee bend]
export const MACTIONS = {
  stand: (t) => ({ bob: breathe(t), armL: [0.05, 0.02, 0.1], armR: [0.05, 0.02, 0.1], legL: [0, 0], legR: [0, 0] }),
  idle: (t) => ({ bob: breathe(t), look: Math.sin(t * 0.7) * 0.15, armL: [0.05 + Math.sin(t * 1.3) * 0.02, 0.03, 0.12], armR: [0.05, 0.03, 0.12], legL: [0, 0], legR: [0, 0] }),
  walk: (t, o = {}) => { const f = (o.speed ?? 1) * 6.2, s = Math.sin(t * f), c = Math.cos(t * f); return { bob: Math.abs(c) * 0.03 - 0.015, twist: s * 0.06, armL: [-s * 0.45, 0.04, 0.25], armR: [s * 0.45, 0.04, 0.25], legL: [s * 0.5, Math.max(0, -c) * 0.7], legR: [-s * 0.5, Math.max(0, c) * 0.7] }; },
  wave: (t) => ({ bob: breathe(t), armL: [0.05, 0.03, 0.1], armR: [0.3, 2.5, 0.4 + Math.sin(t * 8) * 0.35], legL: [0, 0], legR: [0, 0], side: -0.03 }),
  point: (t, o = {}) => ({ bob: breathe(t), look: o.look ?? 0, armL: [0.05, 0.03, 0.1], armR: [1.45 + (o.up ?? 0), 0.15, 0.05], legL: [0, 0], legR: [0, 0] }),
  look: (t, o = {}) => ({ bob: breathe(t), nod: o.up ? -0.45 : 0.25, look: Math.sin(t * 0.8) * 0.4, armL: [0.05, 0.03, 0.1], armR: [0.05, 0.03, 0.1], legL: [0, 0], legR: [0, 0] }),
  phone: (t) => ({ bob: breathe(t), nod: 0.5, armL: [0.55, -0.15, 1.45], armR: [0.55, -0.15, 1.45], legL: [0, 0], legR: [0, 0] }),
  shrug: (t) => { const k = smooth((t % 2.2) / 0.4) * (1 - smooth(((t % 2.2) - 1.2) / 0.4)); return { bob: breathe(t), armL: [0.2, 0.5 * k + 0.1, 1.2 * k], armR: [0.2, 0.5 * k + 0.1, 1.2 * k], legL: [0, 0], legR: [0, 0], nod: -0.1 * k }; },
  cheer: (t) => ({ bob: Math.abs(Math.sin(t * 5)) * 0.04, armL: [0.2, 2.6, 0.2], armR: [0.2, 2.6, 0.2], legL: [0, 0], legR: [0, 0], nod: -0.2 }),
};
export function mixPoseM(a, b, k) {
  const o = { ...b };
  for (const key of Object.keys(b)) {
    if (typeof b[key] === 'number') o[key] = lerp(a[key] ?? 0, b[key], k);
    else if (Array.isArray(b[key])) o[key] = b[key].map((v, i) => lerp((a[key] || [])[i] ?? 0, v, k));
  }
  return o;
}
