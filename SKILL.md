---
name: "maker-bench"
description: "Make a narrated 3D explainer video in a soft-lit maker-bench look: small props (circuit boards, cables, phones, satellites, buildings) on a green cutting mat with a white grid, glowing signal rings and bubbles, light rays bouncing in a dark room, one spoken word at a time as a small caption, smooth camera moves and quick cuts. Free and local: three.js scenes rendered in headless Chromium, Phonon or Kokoro voice, whisper.cpp word timing, ffmpeg. 9:16 and 16:9 from the same piece. Use when the user asks for a tech or electronics explainer short, 'how does X work' with 3D props, a maker or engineering explainer, or this cutting-mat style."
argument-hint: "[topic] [9:16 | 16:9]"
---

# maker-bench

You make 30-60 s explainer videos where every frame is a small 3D set built in code: props sit on a green self-healing cutting mat, signals spread out as glowing rings, a translucent bubble shows a range, light rays bounce between boxes in a dark room. The voice is the clock. Each spoken line is one shot (more if you split it on a word), the camera moves inside every shot, and the caption shows one word at a time.

Everything runs through `bin/maker-bench.mjs` in this skill folder. Call it `MB="node <this skill dir>/bin/maker-bench.mjs"`. Pieces live in the user's project, e.g. `<project>/pieces/<name>/`.

## 0. Setup check
`$MB doctor` checks Node, ffmpeg, Playwright + Chromium, three.js, whisper-cli + model, the narrator and whether WebGL runs on the GPU. It prints the fix for anything missing. No Phonon yet? `$MB voice --setup` installs it once (free, Python 3.9 or newer). The older Kokoro voices are optional: set `KOKORO_PY` to a Python that has `kokoro-onnx` and `soundfile` if `python` on PATH doesn't.

## 1. Script (facts first)
- 10-14 lines for a 40-55 s Short (about 3 words a second). A hook in line one: a surprising fact or a question the video answers.
- Plain words. One idea per line. Each line should be something you can show with props.
- Check every claim against two reliable sources (a primary source such as a government or standards body, plus an encyclopedia, university or space agency). When sources disagree, cut the claim or use the safer number. Put the source list in a comment at the top of `story.js`.
- Numbers: write digits in `text` (they show in the captions) and the spoken form in `say` when the narrator would misread them: `{ "id": "orbit", "text": "... 20,200 km up.", "say": "... twenty thousand two hundred kilometers up." }`.
- A line id can't be `voice`. The script lives in `voice/script.json`: `{ "lead": 0.25, "tail": 1.2, "lines": [{ "id": "hook", "text": "...", "after": 0.25 }] }`.

## 2. Voice + timing
`$MB new <project>/pieces/<name>` copies the starter (`--from gps` copies the full worked example). Edit the script, then `$MB voice <piece> [--voice Miles] [--speed 1.1]`.
- The narrator writes one take per line, `voice.mjs` joins them, `align.mjs` times every word with whisper.cpp, one line at a time.
- Read the `align: N/M words heard` line (aim for 90%+). Reword anything misheard and redo just those lines with `--only id1,id2`.
- **The narrator** is Phonon, a small voice model that runs on the CPU and reads English only. The default here is `Miles` at speed 1.1: lively and clear for how-it-works videos. Others: `Preston` (low, steady, clear: facts, numbers, news, documentary), `Juniper` (a warm woman's voice: gentle and personal stories), `Sterling` (a showman: old newsreels, ads), `Micah` (bright and quick: light, funny videos). Pick one with `--voice`, or put `"voice": "Juniper"` at the top of script.json; a line can have its own `"voice"` and `"speed"`. Phonon reads a year the way people say it (1849 is "eighteen forty-nine"); for a count, write 1,849 with the comma.
- **One line again:** `--only id1` keeps the voice of the lines around it, and `--seed 2` gives another reading. Put `"seed": 2` on that line in script.json to keep that reading when the whole script is read again.
- **Kokoro** still reads when a script or `--voice` names a Kokoro voice (`am_michael`, `af_heart`, `bm_george` ...), with `--engine kokoro`, when a line isn't in English (Kokoro then reads it with English sounds), and when Phonon isn't installed.

## 3. Scenes
Write `story.js` in the piece folder. One `scenes.<line id> = (S) => { ... }` per line. Cut again inside a line with `split(lineId, word, n, newKey)` and add `scenes[newKey]`. Read `examples/gps/story.js` first: 18 shots with satellites, a globe, a dev board, phones, a mannequin and a dark city block.

Every shot needs:
1. **A set:** `S.look('bench' | 'night' | 'space')` and a floor: `S.mat()` (the cutting mat, add `{ ruler: { along: 'x', at: -2 } }` for printed numbers) or `S.room()` (the dark room) or `S.stars()` (space).
2. **A subject:** a prop `S.prop(name, { at, face, scale })` or a figure `S.mannequin({ at, face })` with `.act(name, opts, from)` and `.move({ from, to, t0, t1 })`.
3. **Something that glows on cue:** `S.rings({ at, start: 'word' })`, `S.dome({ at, radius, radiusTo, t0, t1 })`, `S.ray([[x,y,z], ...], { t0: 'word', t1: 'word' })`, `S.pulses({ at })`.
4. **A moving camera:** `S.cam.move`, `.push`, `.orbit`, `.track`, `.keys([...])` or `.fn(t => ...)`. Never a locked frame for more than a second.
5. **A label when a number or name is spoken:** `S.callout('4.9 m', { at: '4.9', dot: '#8fd0ff' })` (a pill on screen) or `S.tag('you', { on: actor | [x,y,z] | () => vector, at: 'word' })` (pinned to a 3D point). Keep them 1-3 words. Captions are automatic.
6. **Both formats:** test 9:16 and 16:9 stills. Pick values per format with `MB.wide` (the example uses `const V = (tall, wide) => (MB.wide ? wide : tall)`).

## 4. Check, then export
- `$MB still <piece> shots sheet.png --scale 0.2 --cols 7` renders the middle of every shot on one sheet. Look at it. Add `--format 16:9` for the wide cut. Fix clipped subjects, empty frames and labels that fall off screen.
- `$MB check <piece>` must say `text: PASS` and `deterministic: true`. It flags captions, callouts and tags outside the Shorts safe zone and any overlaps. Fix a callout with `{ y: 0.2 }`, a tag by moving its point.
- `$MB export <piece> out.mp4 [--format 16:9]` renders 1080x1920 (or 1920x1080) at 30 fps, H.264 + AAC at about -14 LUFS, writes `out.srt` from the word times, and deletes the frame cache.
- You can't hear the mix. Say so and ask the user to listen once.

## 5. Deliver
Give the MP4 and SRT paths, the shot sheet, the check numbers, the weakest shot and the source list. Never post anywhere without the user's go-ahead.

## Kit reference
- **Looks** (`engine/kit/bench.js`): `bench` (green mat studio), `night` (dark navy room), `space` (stars). Options `{ shadowSize, focus, fog: [near, far] | false, bloom: [strength, radius, threshold] }`. `S.bloom(strength)` tunes the glow per shot.
- **Floors:** `S.mat({ cell, color, line, ruler })`, `S.ruler({ along, at, from, to, start })`, `S.room({ w, d, h, walls: ['back', 'left'] })`, `S.stars()`. `S.blob(at, sx, sz)` adds a soft contact shadow (`S.prop` adds one for anything on the floor).
- **Glow:** `S.rings({ at, count, period, maxR, width, color, reverse, start, stop })` (signal rings on the mat; `reverse` = arriving), `S.dome({ at, radius, radiusTo, t0, t1, half: false })` (a bubble with a bright rim), `S.ray(points, { t0, t1, width, color, pulse })` (a line of light that draws itself, any number of bounces), `S.line(a, b)`, `S.dashed(a, b)`, `S.pulses({ at, maxR })` (expanding shells in 3D).
- **Props** (`engine/kit/props.js`): `board` (`module: 'gps' | 'shield' | 'chip'`, `label`, `pins`, `led`), `cable` (`path`), `phone` (`screen: 'map' | 'signal' | 'clock' | (ctx, w, h, t) => {}`, `dot: t => [u, v]`), `router`, `satellite` (`size`), `globe` (`radius`, `spin`), `building` (`style: 'model' | 'glass'`, `w, d, h`), `block` (dark room box with a board on top), `clock` (`rate`), `pin`, `chip`, `puck`.
- **Mannequin** (`engine/kit/mannequin.js`): `S.mannequin({ at, face, scale, color, glass, opacity, emissive, fill })`. Actions: `stand, idle, walk, wave, point, look, phone, shrug, cheer`. With `fill: '#4da3ff'` and `.fill(t => height)` the figure fills with colour from the feet up.
- **Time:** `S.at('word', n)` = local seconds of a spoken word; `S.dur`; `S.every((t, k) => ...)` runs each frame; `S.late(...)` runs after the camera is placed.
- **Look:** `core.mat(colour | { color, rough, metal, clearcoat, emissive, opacity })` is a soft physically based material, `core.glow(colour, strength)` is an unlit colour brighter than white that the bloom pass makes shine. Textures: `canvasTex`, `liveTex` (animated screens).
- **Determinism:** use the seeded `core.RNG(...)` and the shot's `t`; never `Math.random()` or the clock. `check` verifies it.

## Gotchas
- WebGL needs the GPU for speed. `doctor` shows the renderer; SwiftShader means software rendering (correct, about 10x slower).
- three.js sorts draws by material, so `core.mat()` materials are created fresh per shot. Don't keep materials in module-level variables in your story.
- Things that follow the camera (backdrop, stars) belong in `S.late`, not `S.every`.
- Glow only shows on things brighter than white. Use `core.glow()` or `emissive`, not a white `mat()`, or the whole set blooms.
- In 9:16 the frame is narrow: put things in depth (near and far) rather than side by side, and keep tags away from the right edge and the bottom fifth.
- Keep a shot's set small: a few hundred meshes renders at 25-40 ms a frame.
- Don't copy a channel's characters, logos, fonts or music. The look here is generic: a cutting mat, soft light and glow.
