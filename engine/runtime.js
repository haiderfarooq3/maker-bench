// maker-bench runtime: loads the piece (piece.json, voice.json, story.js), cuts it into shots on the voice lines,
// builds each shot's 3D set from its scene function, and renders any frame on demand: window.renderFrame(t).
// Soft physically based light, a studio environment map and a bloom pass for the glowing parts.
// Deterministic: a frame depends only on t. Exposes window.TIMELINE, window.renderFrame, window.renderAudioWav.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as core from './kit/core.js';
import * as bench from './kit/bench.js';
import PROPS from './kit/props.js';
import { makeMannequin, MACTIONS, mixPoseM } from './kit/mannequin.js';
import { buildChunks, makeOverlay, srtFromVoice, norm } from './kit/overlay.js';
import { renderScore } from './kit/audio.js';

const { RNG, EASE, clamp, lerp, v3, DEG } = core;
const QS = new URLSearchParams(location.search);
const get = async (u) => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const PIECE = await get('/piece/piece.json');
let VOICE = null; try { VOICE = await get('/piece/voice.json'); } catch { VOICE = null; }
const FORMAT = QS.get('format') || (PIECE.formats || ['9:16'])[0];
const [W, H] = FORMAT === '16:9' ? [1920, 1080] : FORMAT === '1:1' ? [1080, 1080] : [1080, 1920];
const WIDE = W > H, FPS = PIECE.fps || 30;

// font (OFL, bundled): BenchHead for captions, callouts, tags and printed labels
try { const f = new FontFace('BenchHead', 'url(/engine/fonts/Montserrat-ExtraBold.ttf)'); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font', e.message); }

// timeline: one shot per voice line (cut a hair before the line starts), plus optional word splits
if (!VOICE) { // no voice yet: estimate from the script so scenes can be blocked out
  let t = 0.3; const lines = [];
  const sc = await get('/piece/voice/script.json').catch(() => ({ lines: [] }));
  for (const L of sc.lines) { const words = L.text.split(/\s+/).filter(Boolean), d = words.length / 3.2; lines.push({ id: L.id, text: L.text, t0: t, t1: t + d, words: words.map((w, i) => ({ w, t0: t + (i * d) / words.length, t1: t + ((i + 1) * d) / words.length })) }); t += d + (L.after ?? 0.3); }
  VOICE = { duration: t + 0.6, lines, estimated: true };
}
const DURATION = PIECE.duration || VOICE.duration;
const FRAMES = Math.ceil(DURATION * FPS);
const MB = { THREE, scenes: {}, splits: [], core, bench, PROPS, MACTIONS, piece: PIECE, voice: VOICE, format: FORMAT, W, H, wide: WIDE };
MB.split = (line, word, n = 1, key) => MB.splits.push({ line, word, n, key });
window.MB = MB; window.CEL = MB;
await import('/piece/story.js');

const LEAD = PIECE.cutLead ?? 0.06;
const cuts = VOICE.lines.map((L, i) => ({ key: L.id, t: i === 0 ? 0 : Math.max(0, L.t0 - LEAD), line: L }));
for (const sp of MB.splits) {
  const L = VOICE.lines.find((l) => l.id === sp.line); if (!L) { console.warn('split: no line', sp.line); continue; }
  let seen = 0; const w = L.words.find((x) => norm(x.w) === norm(sp.word) && ++seen === sp.n);
  if (!w) { console.warn('split: word not found', sp.line, sp.word); continue; }
  cuts.push({ key: sp.key, t: Math.max(0, w.t0 - 0.05), line: L });
}
cuts.sort((a, b) => a.t - b.t);
const SHOTS = cuts.map((c, i) => ({ ...c, t0: c.t, t1: i + 1 < cuts.length ? cuts[i + 1].t : DURATION, index: i }));
const CHUNKS = buildChunks(VOICE, PIECE.captions || {});

// renderer -> HDR multisampled target -> bloom -> tone mapping -> 2D compositor (captions)
const glCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = PIECE.exposure ?? 1.0;
renderer.localClippingEnabled = true;
const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: PIECE.msaa ?? 4 });
const composer = new EffectComposer(renderer, target); composer.setPixelRatio(1); composer.setSize(W, H);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 600);
const renderPass = new RenderPass(new THREE.Scene(), camera); composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.5, 0.5, 0.85); composer.addPass(bloom);
composer.addPass(new OutputPass());
const pmrem = new THREE.PMREMGenerator(renderer);
const ENV = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const out = document.getElementById('c'); out.width = W; out.height = H; out.style.width = `${Math.min(W, 540 * W / H)}px`;
const ctx = out.getContext('2d');
const OVER = makeOverlay(W, H, PIECE);

// ---------- actors (mannequins) ----------
class Actor {
  constructor(S, rig, o = {}) {
    this.S = S; this.rig = rig; this.root = rig.root; this.acts = []; this.moves = []; this.o = o;
    this.base = v3(o.at || [0, 0, 0]); this.yaw = (o.face ?? 0) * DEG; this.root.position.copy(this.base); this.root.rotation.y = this.yaw;
    if (o.scale) this.root.scale.setScalar(o.scale);
    S.scene.add(this.root); S.actors.push(this);
  }
  // act(name, opts, from): switch to an action at local time `from` (seconds, or a spoken word)
  act(name, opts = {}, from = 0) { this.acts.push({ name, opts, from: typeof from === 'string' ? this.S.at(from) : from }); this.acts.sort((a, b) => a.from - b.from); return this; }
  // move({ to, from, t0, t1, ease, face }) or move({ path: [[x,y,z]...], t0, t1 })
  move(o) { const m = { ...o, t0: typeof o.t0 === 'string' ? this.S.at(o.t0) : o.t0 ?? 0, t1: typeof o.t1 === 'string' ? this.S.at(o.t1) : o.t1 ?? this.S.dur }; m.pts = (o.path || [o.from || this.base.toArray(), o.to]).map(v3); this.moves.push(m); return this; }
  face(deg) { this.yaw = deg * DEG; return this; }
  fill(fn) { this.fillFn = fn; return this; } // fill(t => height): rising colour (make with { fill: '#4da3ff' })
  pos() { return this.root.position.clone(); }
  head() { const p = new THREE.Vector3(); this.rig.J.head.getWorldPosition(p); return p; }
  poseAt(t) {
    const A = this.acts.length ? this.acts : [{ name: 'stand', opts: {}, from: 0 }];
    let i = A.length - 1; while (i > 0 && A[i].from > t) i--;
    const f = (a) => (MACTIONS[a.name] || MACTIONS.stand)(t - (a.opts.local ? a.from : 0), a.opts);
    let p = f(A[i]);
    if (i > 0 && t - A[i].from < 0.25) p = mixPoseM(f(A[i - 1]), p, core.smooth((t - A[i].from) / 0.25));
    return p;
  }
  update(t) {
    this.rig.apply(this.poseAt(this.o.still ? 0 : t));
    let pos = this.base.clone(), yaw = this.yaw;
    for (const m of this.moves) {
      if (t < m.t0) { if (m === this.moves[0]) pos = m.pts[0].clone(); continue; }
      const k = (m.ease ? EASE[m.ease] : EASE.linear)((t - m.t0) / Math.max(1e-3, m.t1 - m.t0));
      pos = along(m.pts, k);
      if (m.face !== false) { const ahead = along(m.pts, Math.min(1, k + 0.01)), back = along(m.pts, Math.max(0, k - 0.01)); const d = ahead.sub(back); if (d.lengthSq() > 1e-8) yaw = Math.atan2(d.x, d.z); }
    }
    this.root.position.copy(pos); this.root.rotation.y = yaw;
    if (this.fillFn) this.rig.setFill(this.fillFn(t));
  }
}
function along(pts, k) { if (pts.length === 1) return pts[0].clone(); const seg = (pts.length - 1) * clamp(k), i = Math.min(pts.length - 2, Math.floor(seg)); return pts[i].clone().lerp(pts[i + 1], seg - i); }

// ---------- camera ----------
function makeCam(S) {
  let fn = () => ({ pos: v3([0, 3, 5]), look: v3([0, 0, 0]), fov: 40 });
  let shake = 0, roll = 0;
  const ez = (o) => (o.ease ? EASE[o.ease] : EASE.inOut);
  const tt = (x, d) => (typeof x === 'string' ? S.at(x) : x ?? d);
  const span = (o, t) => { const t0 = tt(o.t0, 0), t1 = tt(o.t1, S.dur); return ez(o)((t - t0) / Math.max(1e-3, t1 - t0)); };
  const C = {
    set(o) { const p = v3(o.pos), l = v3(o.look || [0, 0, 0]), f = o.fov ?? 40; fn = () => ({ pos: p.clone(), look: l.clone(), fov: f }); return C; },
    move(o) { const a = o.from, b = o.to; fn = (t) => { const k = span(o, t); return { pos: v3(a.pos).lerp(v3(b.pos), k), look: v3(a.look || [0, 0, 0]).lerp(v3(b.look || a.look || [0, 0, 0]), k), fov: lerp(a.fov ?? 40, b.fov ?? a.fov ?? 40, k) }; }; return C; },
    // keys([{ at: seconds | word, pos, look, fov }, ...]): eased moves through several framings
    keys(list, o = {}) {
      const K = list.map((k) => ({ ...k, at: tt(k.at, 0) })).sort((a, b) => a.at - b.at), e = EASE[o.ease || 'inOut'];
      fn = (t) => {
        let i = 0; while (i < K.length - 1 && t > K[i + 1].at) i++;
        const a = K[i], b = K[Math.min(K.length - 1, i + 1)], k = a === b ? 0 : e((t - a.at) / Math.max(1e-3, b.at - a.at));
        return { pos: v3(a.pos).lerp(v3(b.pos ?? a.pos), k), look: v3(a.look || [0, 0, 0]).lerp(v3(b.look || a.look || [0, 0, 0]), k), fov: lerp(a.fov ?? 40, b.fov ?? a.fov ?? 40, k) };
      };
      return C;
    },
    orbit(o) { const c = v3(o.center || [0, 0, 0]); fn = (t) => { const k = span({ ease: 'inOut', ...o }, t), a = lerp(o.from ?? 0, o.to ?? 30, k) * DEG, r = lerp(o.radius ?? 4, o.radiusTo ?? o.radius ?? 4, k), h = lerp(o.height ?? 2, o.heightTo ?? o.height ?? 2, k); return { pos: c.clone().add(new THREE.Vector3(Math.sin(a) * r, h, Math.cos(a) * r)), look: c.clone().add(v3(o.look || [0, 0, 0])), fov: lerp(o.fov ?? 40, o.fovTo ?? o.fov ?? 40, k) }; }; return C; },
    track(actor, o = {}) { fn = (t) => { const p = actor.pos ? actor.pos() : actor.position.clone(), off = v3(o.offset || [0, 1.5, 4]), lk = v3(o.look || [0, 0.8, 0]); const k = o.to ? span(o, t) : 0; if (o.to) off.lerp(v3(o.to), k); return { pos: p.clone().add(off), look: p.clone().add(lk), fov: o.fov ?? 40 }; }; return C; },
    push(o) { const look = v3(o.look || [0, 0, 0]), dir = v3(o.dir || [0, 0.8, 1]).normalize(); fn = (t) => { const k = span({ ease: 'out', ...o }, t), d = lerp(o.from ?? 5, o.to ?? 3, k); return { pos: look.clone().addScaledVector(dir, d), look: look.clone(), fov: o.fov ?? 40 }; }; return C; },
    fn(f) { fn = f; return C; },
    shake(a = 0.02) { shake = a; return C; },
    roll(r = 0) { roll = r * DEG; return C; },
    get: (t) => { const c = fn(t); if (shake) { const R = (k) => Math.sin(t * (7.3 + k)) * 0.6 + Math.sin(t * (3.1 + k * 2)) * 0.4; c.pos.add(new THREE.Vector3(R(0), R(1), R(2)).multiplyScalar(shake)); c.look.add(new THREE.Vector3(R(3), R(4), 0).multiplyScalar(shake * 0.6)); } c.roll = roll; return c; },
  };
  return C;
}

// ---------- the per-shot API handed to the scene functions ----------
function makeS(scene, shot) {
  const S = { THREE, scene, camera, key: shot.key, t0: shot.t0, t1: shot.t1, dur: shot.t1 - shot.t0, line: shot.line, index: shot.index, format: FORMAT, wide: WIDE, W, H, actors: [], updaters: [], lateUpdaters: [], callouts: [], tags: [], rng: RNG('shot', shot.key, shot.index), core, kit: { PROPS, bench } };
  S.every = (fn) => { S.updaters.push(fn); return S; };
  S.late = (fn) => { S.lateUpdaters.push(fn); return S; }; // runs after the camera is placed (things that follow the camera)
  S.at = (word, n = 1) => { let seen = 0; const w = shot.line.words.find((x) => norm(x.w) === norm(word) && ++seen === n); if (!w) { console.warn(`S.at: "${word}" not in line ${shot.line.id}`); return 0; } return Math.max(0, w.t0 - shot.t0); };
  S.word = S.at;
  const T = (x, d) => (typeof x === 'string' ? S.at(x) : x ?? d);
  S.look = (name, o) => { S.lookSet = true; return bench.setLook(S, name, o); };
  S.mat = (o) => bench.cuttingMat(S, o);
  S.ruler = (o) => bench.ruler(S, o);
  S.blob = (at, sx, sz, o) => bench.blob(S, at, sx, sz, o);
  S.rings = (o = {}) => bench.rings(S, { ...o, start: o.start != null ? T(o.start) : undefined, stop: o.stop != null ? T(o.stop) : undefined });
  S.dome = (o = {}) => bench.dome(S, { ...o, t0: T(o.t0, 0), t1: T(o.t1, S.dur), from: o.from != null ? T(o.from) : undefined, until: o.until != null ? T(o.until) : undefined });
  S.ray = (pts, o = {}) => bench.ray(S, pts, { ...o, t0: T(o.t0, 0), t1: o.t1 != null ? T(o.t1) : undefined, until: o.until != null ? T(o.until) : undefined });
  S.line = (a, b, o) => bench.line(S, a, b, o);
  S.dashed = (a, b, o) => bench.dashed(S, a, b, o);
  S.room = (o) => bench.darkRoom(S, o);
  S.stars = (o) => bench.stars(S, o);
  S.pulses = (o = {}) => bench.pulses(S, { ...o, start: o.start != null ? T(o.start) : undefined });
  S.focus = (p) => bench.keyFollow(S, v3(p));
  S.bloom = (strength, radius, threshold) => { S.bloomSet = [strength ?? 0.5, radius ?? (S.bloomSet || [])[1] ?? 0.5, threshold ?? (S.bloomSet || [])[2] ?? 0.85]; return S; };
  S.add = (obj, o = {}) => { if (o.at) obj.position.set(...o.at); if (o.face != null) obj.rotation.y = o.face * DEG; if (o.tilt) obj.rotation.x = o.tilt * DEG; if (o.scale != null) { if (Array.isArray(o.scale)) obj.scale.set(...o.scale); else obj.scale.setScalar(o.scale); } scene.add(obj); if (obj.userData.update) S.every((t) => obj.userData.update(t)); return obj; };
  // prop(name, { at, face, scale, blob: true }) adds a soft contact shadow under anything that sits on the floor
  S.prop = (name, o = {}) => {
    const mk = PROPS[name]; if (!mk) throw new Error(`no prop "${name}"`);
    const obj = S.add(mk(o), o);
    if (o.blob !== false && (o.at ? o.at[1] || 0 : 0) < 0.05) { obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); if (isFinite(sz.x)) bench.blob(S, [c.x, 0, c.z], sz.x * 1.25 + 0.2, sz.z * 1.25 + 0.2, { opacity: o.blobOpacity ?? 0.32 }); }
    return obj;
  };
  S.mannequin = (o = {}) => new Actor(S, makeMannequin(o), o);
  S.cam = makeCam(S);
  // callout(text, { at: word | seconds, until, pos: 'upper'|'center'|'lower', y, size, dot }): a pill label on screen
  S.callout = (text, o = {}) => { const a = T(o.at, 0.1), b = T(o.until, S.dur); S.callouts.push({ ...o, text, t0: S.t0 + a, t1: S.t0 + b }); return S; };
  // tag(text, { on: Object3D | actor | [x,y,z] | () => Vector3, at: word | seconds, until }): a small label pinned to a 3D point
  S.tag = (text, o = {}) => { const a = T(o.at, 0.1), b = T(o.until, S.dur); S.tags.push({ ...o, text, t0: S.t0 + a, t1: S.t0 + b }); return S; };
  return S;
}
function defaultScene(S) { S.look('bench'); S.mat(); S.cam.set({ pos: [0, 3, 4], look: [0, 0, 0] }); }

let CUR = null;
function shotAt(t) { let i = SHOTS.length - 1; while (i > 0 && SHOTS[i].t0 > t) i--; return SHOTS[i]; }
function build(shot) {
  if (CUR && CUR.shot === shot) return CUR;
  if (CUR) CUR.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o.material && !Array.isArray(o.material)) o.material.dispose(); });
  core.resetMaterials();
  const scene = new THREE.Scene(), S = makeS(scene, shot);
  const fn = MB.scenes[shot.key];
  if (!fn) console.warn(`no scene for "${shot.key}", using a default`);
  (fn || defaultScene)(S);
  if (!S.lookSet) bench.setLook(S, 'bench');
  scene.environment = ENV;
  CUR = { shot, scene, S };
  return CUR;
}
const tmpV = new THREE.Vector3();
function projectTags(S) {
  for (const g of S.tags) {
    const on = g.on;
    if (!on) { g.sx = null; continue; }
    if (Array.isArray(on)) tmpV.set(...on); else if (typeof on === 'function') tmpV.copy(on()); else if (on.root) on.root.getWorldPosition(tmpV); else on.getWorldPosition(tmpV);
    if (g.offset) tmpV.add(v3(g.offset));
    const p = tmpV.clone().project(camera); g.behind = p.z > 1; g.sx = (p.x + 1) / 2 * W; g.sy = (1 - p.y) / 2 * H;
  }
}
function renderFrame(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const { shot, scene, S } = build(shotAt(t));
  const lt = t - shot.t0;
  for (const a of S.actors) a.update(lt);
  for (const f of S.updaters) f(lt, lt / S.dur);
  const c = S.cam.get(lt);
  camera.fov = c.fov; camera.aspect = W / H; camera.updateProjectionMatrix();
  camera.position.copy(c.pos); camera.up.set(0, 1, 0); camera.lookAt(c.look); if (c.roll) camera.rotateZ(c.roll);
  camera.updateMatrixWorld();
  for (const f of S.lateUpdaters) f(lt, lt / S.dur);
  scene.environmentIntensity = S.envIntensity ?? 0.5;
  const [bs, br, bt] = S.bloomSet || [0.5, 0.5, 0.85]; bloom.strength = bs; bloom.radius = br; bloom.threshold = bt;
  renderPass.scene = scene;
  composer.render(0);
  ctx.drawImage(glCanvas, 0, 0, W, H);
  OVER.finish(ctx);
  projectTags(S);
  OVER.tags(ctx, t, S.tags);
  OVER.callouts(ctx, t, S.callouts);
  OVER.captions(ctx, t, CHUNKS);
  return true;
}
window.renderFrame = renderFrame;
window.renderAudioWav = async () => (PIECE.music === false ? null : renderScore(DURATION, PIECE.music || {}));
window.captionsSrt = () => srtFromVoice(VOICE);
window.TIMELINE = { fps: FPS, frames: FRAMES, width: W, height: H, gpu: true, duration: DURATION, shots: SHOTS.map((s) => ({ key: s.key, t0: +s.t0.toFixed(3), t1: +s.t1.toFixed(3), hasScene: !!MB.scenes[s.key] })), estimated: !!VOICE.estimated, chunks: CHUNKS.length };
// text boxes for the check step: caption, callout and tag rectangles at time t
window.textBoxes = (t) => {
  renderFrame(t);
  const { S } = build(shotAt(t)), boxes = [];
  const ch = CHUNKS.find((c) => t >= c.t0 - 0.03 && t < c.hide);
  if (ch && PIECE.captions !== false) { const b = OVER.captionBox(ctx, ch); boxes.push({ kind: 'caption', text: b.str, x: b.x, y: b.y, w: b.w, h: b.h }); }
  for (const c of S.callouts) if (t >= c.t0 && t < c.t1) { const b = OVER.calloutBox(ctx, c); boxes.push({ kind: 'callout', text: c.text, x: b.cx - b.w / 2, y: b.cy - b.h / 2, w: b.w, h: b.h }); }
  for (const g of S.tags) if (t >= g.t0 && t < g.t1 && g.sx != null && !g.behind) { const b = OVER.tagBox(ctx, g), cy = g.sy - b.h * (g.lift ?? 0.9); boxes.push({ kind: 'tag', text: g.text, x: g.sx - b.w / 2, y: cy - b.h / 2, w: b.w, h: b.h }); }
  return boxes;
};
// live preview in a normal browser tab: ?t=3.2 freezes a frame, otherwise it plays (no audio)
if (!QS.has('export')) {
  if (QS.has('t')) renderFrame(parseFloat(QS.get('t')));
  else { const start = performance.now(); const tick = () => { renderFrame(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
}
window.READY = true;
