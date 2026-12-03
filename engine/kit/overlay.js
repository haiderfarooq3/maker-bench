// maker-bench overlay: one spoken word at a time as a small white caption with a soft shadow,
// pill callouts for numbers and names, small tags pinned to 3D points, and a light vignette.
// Drawn on the 2D output canvas after the 3D frame, so text stays sharp.
import { clamp, EASE } from './core.js';

const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
const clean = (w) => w.replace(/[.,!?;:]+$/, '').replace(/^["']+|["']+$/g, '');
// chunks: one word each by default (captions.maxWords raises it). Each stays up until the next starts,
// or 0.3 s after it ends at a pause.
export function buildChunks(voice, opts = {}) {
  const maxW = opts.maxWords ?? 1, maxC = opts.maxChars ?? 16, out = [];
  if (!voice) return out;
  for (const L of voice.lines) {
    let cur = [];
    const flush = () => { if (cur.length) out.push({ text: cur.map((w) => clean(w.w)).join(' '), t0: cur[0].t0, t1: cur[cur.length - 1].t1, line: L.id }); cur = []; };
    for (const w of L.words) {
      const next = [...cur, w], chars = next.map((x) => x.w).join(' ').length;
      if (cur.length && (next.length > maxW || chars > maxC)) flush();
      cur.push(w);
      if (/[.,!?;:]$/.test(w.w)) flush();
    }
    flush();
  }
  for (let i = 0; i < out.length; i++) { const nx = out[i + 1]; out[i].hide = nx ? Math.min(nx.t0, Math.max(out[i].t1 + 0.3, nx.t0 - 0.02)) : out[i].t1 + 0.6; }
  return out;
}

export function makeOverlay(W, H, PIECE) {
  const wide = W > H;
  const C = { size: 0.06, y: 0.745, color: '#ffffff', uppercase: false, shadow: true, ...(PIECE.captions || {}) };
  if (wide && !PIECE.captions?.y) C.y = 0.8;
  if (wide && !PIECE.captions?.size) C.size = 0.064;
  const base = wide ? H : W;
  const vignette = (x) => { const gr = x.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(4,10,8,0.28)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); };

  function fit(x, str, size, maxW, font = 'BenchHead', weight = 800) { let s = size; x.font = `${weight} ${s}px ${font}`; while (x.measureText(str).width > maxW && s > 10) { s -= 2; x.font = `${weight} ${s}px ${font}`; } return s; }
  function word(x, str, cx, cy, size, { alpha = 1, scale = 1, color = C.color } = {}) {
    x.save(); x.globalAlpha = alpha; x.translate(cx, cy); x.scale(scale, scale);
    x.font = `800 ${size}px BenchHead, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (C.shadow) { x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = size * 0.4; x.shadowOffsetY = size * 0.06; }
    x.fillStyle = color; x.fillText(str, 0, 0);
    x.shadowColor = 'rgba(0,0,0,0.3)'; x.shadowBlur = size * 0.08; x.shadowOffsetY = size * 0.03; x.fillText(str, 0, 0);
    x.restore();
  }
  // a rounded pill with text (callouts and tags)
  function pill(x, str, cx, cy, size, { alpha = 1, scale = 1, fg = '#ffffff', bg = 'rgba(12,24,44,0.8)', edge = 'rgba(143,208,255,0.95)', dot = null } = {}) {
    x.save(); x.globalAlpha = alpha; x.translate(cx, cy); x.scale(scale, scale);
    x.font = `800 ${size}px BenchHead, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const tw = x.measureText(str).width, padX = size * 0.62, dotW = dot ? size * 0.75 : 0, w = tw + padX * 2 + dotW, h = size * 1.55;
    x.shadowColor = 'rgba(0,0,0,0.4)'; x.shadowBlur = size * 0.6; x.shadowOffsetY = size * 0.12;
    x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, h / 2); x.fillStyle = bg; x.fill();
    x.shadowColor = edge; x.shadowBlur = size * 0.3; x.shadowOffsetY = 0; x.lineWidth = Math.max(2, size * 0.07); x.strokeStyle = edge; x.stroke(); x.shadowColor = 'transparent';
    if (dot) { x.fillStyle = dot; x.beginPath(); x.arc(-w / 2 + padX + size * 0.22, 0, size * 0.22, 0, 7); x.fill(); }
    x.fillStyle = fg; x.fillText(str, dotW / 2, size * 0.04);
    x.restore();
  }
  const calloutBox = (x, c) => {
    const s0 = Math.round(base * (c.size ?? 0.066)), s = fit(x, c.text, s0, W * 0.62);
    const cy = c.y != null ? H * c.y : c.pos === 'center' ? H * 0.47 : c.pos === 'lower' ? H * 0.6 : H * (wide ? 0.16 : 0.2);
    x.font = `800 ${s}px BenchHead`; const w = x.measureText(c.text).width + s * 1.24 + (c.dot ? s * 0.75 : 0), h = s * 1.55;
    return { s, cx: c.x != null ? W * c.x : W / 2, cy, w, h };
  };
  const tagBox = (x, g) => { const s = Math.round(base * (g.size ?? 0.04)); x.font = `800 ${s}px BenchHead`; const w = x.measureText(g.text).width + s * 1.24, h = s * 1.55; return { s, w, h }; };

  return {
    C, fit, word, pill, calloutBox, tagBox,
    captionBox(x, ch) { const str = C.uppercase ? ch.text.toUpperCase() : ch.text, s = fit(x, str, Math.round(base * C.size), W * 0.8); x.font = `800 ${s}px BenchHead`; const w = x.measureText(str).width + s * 0.3; return { str, s, x: W / 2 - w / 2, y: H * C.y - s * 0.65, w, h: s * 1.3 }; },
    captions(x, t, chunks) {
      if (PIECE.captions === false) return;
      const ch = chunks.find((c) => t >= c.t0 - 0.03 && t < c.hide);
      if (!ch) return;
      const b = this.captionBox(x, ch), k = EASE.out(clamp((t - ch.t0 + 0.03) / 0.09));
      word(x, b.str, W / 2, H * C.y, b.s, { scale: 0.9 + 0.1 * k, alpha: Math.min(1, 0.4 + k) });
    },
    // callouts: [{ text, t0, t1, pos, y, x, size, dot }] in global seconds
    callouts(x, t, list) {
      for (const c of list) {
        if (t < c.t0 || t >= c.t1) continue;
        const k = clamp((t - c.t0) / 0.32), out = clamp((c.t1 - t) / 0.15), b = calloutBox(x, c);
        pill(x, c.text, b.cx, b.cy, b.s, { scale: EASE.back(k), alpha: Math.min(1, k * 3) * out, dot: c.dot || null, fg: c.color || '#ffffff', edge: c.edge || 'rgba(143,208,255,0.95)' });
      }
    },
    // tags: [{ text, t0, t1, sx, sy }] with screen positions already projected
    tags(x, t, list) {
      for (const g of list) {
        if (t < g.t0 || t >= g.t1 || g.sx == null || g.behind) continue;
        const k = clamp((t - g.t0) / 0.25), out = clamp((g.t1 - t) / 0.15), b = tagBox(x, g);
        pill(x, g.text, g.sx, g.sy - b.h * (g.lift ?? 0.9), b.s, { scale: EASE.back(k), alpha: Math.min(1, k * 3) * out, bg: g.bg || 'rgba(255,255,255,0.93)', fg: g.color || '#14233a', edge: g.edge || 'rgba(255,255,255,0)' });
      }
    },
    finish(x) { if (PIECE.vignette !== false) vignette(x); },
  };
}

// SRT cues from the voice words: phrases up to ~42 characters / 7 words, broken at punctuation
export function srtFromVoice(voice) {
  const cues = []; if (!voice) return '';
  for (const L of voice.lines) {
    let cur = [];
    const flush = () => { if (cur.length) cues.push({ t0: cur[0].t0, t1: cur[cur.length - 1].t1, text: cur.map((w) => w.w).join(' ') }); cur = []; };
    for (const w of L.words) { const next = [...cur, w].map((q) => q.w).join(' '); if (cur.length && (next.length > 42 || cur.length >= 7)) flush(); cur.push(w); if (/[.!?;:]$/.test(w.w) || (/,$/.test(w.w) && cur.length >= 4)) flush(); }
    flush();
  }
  const ts = (s) => { const ms = Math.max(0, Math.round(s * 1000)), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  for (let i = 0; i < cues.length; i++) { const nx = cues[i + 1]; cues[i].end = Math.max(cues[i].t1 + 0.15, cues[i].t0 + 0.6); if (nx) cues[i].end = Math.min(cues[i].end, nx.t0 - 0.02); }
  return cues.map((c, i) => `${i + 1}\n${ts(c.t0)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
}
export { norm };
