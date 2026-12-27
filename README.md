# maker-bench

Narrated 3D explainer videos in a maker-bench look, drawn entirely in code. Small props sit on a green cutting mat with a white grid. Signals spread out as glowing rings, a bubble shows a range, and light rays bounce between buildings in a dark room. The caption shows one spoken word at a time, and the camera keeps moving.

It's a free Claude Code skill. No paid APIs, no API keys, no stock footage. Everything runs on your own computer: three.js builds each shot, headless Chromium renders it with soft light and bloom, Phonon (a small voice model) speaks the script, whisper.cpp times every word, and ffmpeg makes the MP4.

![18 shots from the example piece](docs/strip.jpg)

Demo (55 s, made with this skill): "How your phone finds you using clocks in space", https://youtube.com/shorts/zMQryMFmXCI

Write-up: [maker-bench: a free Claude Code skill that makes 3D explainer videos in code](https://haiderfarooq.dev/blog/maker-bench-3d-explainer-videos-in-code). How it works, what it took from cel-story, and what it still can't do.

A 10 second clip is in [docs/demo.mp4](docs/demo.mp4). The full example is in [examples/gps](examples/gps).

## What you get

- Vertical (1080x1920) and wide (1920x1080) video from the same piece
- A cutting mat floor with printed ruler numbers, a dark room with a floor grid, and a starfield for space shots
- Props built from primitives: dev boards with chips and pins, cables, phones with live screens, a router, satellites, a globe, model and glass buildings, clocks, map pins
- Glowing signal rings, bubbles with a bright rim, light rays that draw themselves and bounce, expanding signal shells
- A faceless mannequin with walk, wave, point, look and phone poses, plus a glass version and a colour fill
- One-word captions timed to the voice, pill callouts for numbers, small tags pinned to 3D points, and an SRT file
- A light music bed synthesized at render time (no samples), mixed under the voice at about -14 LUFS
- A check step that catches text in the Shorts safe zone and frames that don't render the same twice

## Install

```
git clone https://github.com/haiderfarooq3/maker-bench ~/.claude/skills/maker-bench
cd ~/.claude/skills/maker-bench
npm install
npx playwright install chromium
node bin/maker-bench.mjs voice --setup
```

The last line installs the narrator, Phonon, once (free, about 100 MB with its model; it needs Python 3.9 or newer). Then get:

- whisper.cpp: `whisper-cli` on your PATH (or `WHISPER_CLI`) and `ggml-base.en.bin` in `~/.cache/whisper/` (or `WHISPER_MODEL`)
- ffmpeg on your PATH
- Optional, for the older Kokoro voices and lines that aren't in English: `pip install kokoro-onnx soundfile`, and `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [kokoro-onnx releases](https://github.com/thewh1teagle/kokoro-onnx/releases) into `~/.cache/kokoro/models/` and `~/.cache/kokoro/voices/` (or set `KOKORO_DIR`)

Check it all with:

```
node ~/.claude/skills/maker-bench/bin/maker-bench.mjs doctor
```

## Use

In Claude Code, ask for it: "make a maker-bench short about how Bluetooth pairing works". Or by hand:

```
MB="node ~/.claude/skills/maker-bench/bin/maker-bench.mjs"
$MB new pieces/wifi                     # copies a 3-shot starter (or --from gps for the full example)
# edit pieces/wifi/voice/script.json, then:
$MB voice pieces/wifi                   # Phonon voice + whisper.cpp word times
# write pieces/wifi/story.js (one scene per line), then:
$MB still pieces/wifi shots sheet.png --scale 0.2 --cols 7
$MB check pieces/wifi
$MB export pieces/wifi wifi.mp4                  # 9:16
$MB export pieces/wifi wifi-wide.mp4 --format 16:9
```

A scene is a few lines of JavaScript:

```js
scenes.light = (S) => { // "Signals travel at the speed of light, so each trip takes a tiny fraction of a second."
  S.look('bench', { shadowSize: 5 });
  S.mat();
  const sat = S.prop('satellite', { at: [-0.8, 2.9, -1.6], scale: 0.55 });
  S.prop('phone', { at: [0.6, 0, 0.6], face: -20, screen: 'signal' });
  S.ray([sat.position.clone(), [0.6, 0.09, 0.6]], { t0: 0.3, t1: 'light' }); // a line of light that draws itself
  S.rings({ at: [0.6, 0, 0.6], start: 'light' });                              // rings spread when the word is spoken
  S.cam.move({ from: { pos: [3.2, 1.3, 4.4], look: [0, 1.4, -0.5] }, to: { pos: [2.4, 0.8, 3.3], look: [0.3, 0.7, 0.2] } });
};
```

See [SKILL.md](SKILL.md) for the full kit and [examples/gps/story.js](examples/gps/story.js) for a complete 18-shot piece with its source list.

## The voice

The narrator is [Phonon](https://huggingface.co/gradium/phonon-31m-en), a small open voice model that runs on your own CPU. It reads English only. The model and its voices are Apache 2.0, so you can use them in paid work too.

- `Miles` (the default here): drops low and comes back up. For stories, twists, how things work
- `Preston`: low, steady, clear. For facts, numbers, news, documentary
- `Juniper`: a warm woman's voice. For gentle and personal stories
- `Sterling`: a showman. For old newsreels, ads
- `Micah`: bright and quick. For light, funny videos

Pick one with `--voice Preston`, or put `"voice": "Preston"` at the top of `voice/script.json`. The older Kokoro voices still work: name one (`--voice am_michael`) or add `--engine kokoro`. A script that already names a Kokoro voice keeps it. A line that isn't in English goes to Kokoro too, which reads it with English sounds.

## Tested on

- Windows 11, Intel Iris Xe laptop GPU, Node 26: about 50 ms a frame (ANGLE/D3D11, bloom and 4x MSAA on, three pages rendering at once). The 55 s example (1,650 frames) exports in about 2 minutes per format: 112 s for 9:16 and 121 s for 16:9, audio mix included. check takes about 90 seconds.
- macOS: Chromium uses Metal. Headless WebGL may fall back to software rendering, which is correct but much slower. `doctor` tells you which one you got.
- For the Kokoro voices on Windows: if `python` doesn't have kokoro-onnx, point `KOKORO_PY` at one that does.

## License

MIT. See [NOTICE.md](NOTICE.md) for the open source pieces it uses.

Want one made for your product or channel instead? [Pick a style and say what it's for](https://haiderfarooq.dev/content?style=maker-bench#start). Or ask for [a style of your own](https://haiderfarooq.dev/content?style=own#start), as finished videos or as a skill like this one.
