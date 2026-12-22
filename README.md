# ONE LIGHT BULB

How many Clawds does it take to change a light bulb? **272.** And then the bill comes.

A 20-second film about delegation. Every frame is rendered by code: no video model, no image model, no downloaded assets.

![272 Clawds turn themselves to screw in one light bulb](docs/stills/hero.jpg)

| | |
|---|---|
| ![He cannot reach](docs/stills/pout.jpg) | ![The tower builds itself](docs/stills/tower.jpg) |
| ![Bing](docs/stills/bing.jpg) | ![The lamps wake up](docs/stills/wave.jpg) |
| ![The bill](docs/stills/bill.jpg) | ![48 million tokens](docs/stills/horror.jpg) |

> Made with **Opus 5.6** in Claude Code. The prompt is in [PROMPT.md](PROMPT.md), and the story of how it was made, mistakes
> included, is in [docs/MAKING.md](docs/MAKING.md).

**Watch it live:** download `dist/one-light-bulb.html` (11 MB) and open it in a browser on a computer with a real GPU. It is one
self-contained file with the soundtrack inside, and it works offline. It gets ready in about half a minute and then plays in real time:
24 frames a second at 720p on an RTX 2060. The film itself is rendered with many more exposures per frame.

---

## The story

Clawd stands in an old lamp shop with a glass bulb on his head and hops at a socket he will never reach. So he does what an agent
does: he splits. 1, 2, 4, 8, and then helpers pour out of every drawer. They climb on each other's heads and carry him up. He holds
the bulb still, and the whole tower turns.

Click. Nothing. Bing. 253 lamps wake up in colour, everybody cheers, and the cash register starts to print.

```
ONE LIGHT BULB
BULB                      0.99
HELPERS           272 x 1 TURN
TOTAL        48,217,006 TOKENS
```

It loops: the last helper takes the bulb out again.

## How it works

The whole film is one three.js (r160, WebGL2) scene, and every frame is a pure function of time.

| Part | How it is made |
|---|---|
| the crowd | 272 helpers, each with a place, a path, a face and a temper, computed from the time alone (`src/act.js`) |
| the felt | one instanced toy with shells of fuzz, seams, patches, squash, blinking eyes and 61 emotions (`src/clawd`) |
| the shop | modelled and baked in Blender by script, with two sets of light: dusk and lamps on (`tools/build_shop.py`, `src/shop`) |
| the lamps | 253 lamps in 45 designs, on cords that carry the light from the socket outward (`src/lamps`) |
| the light wave | one function, `wakeAt()`, drives the glow, the cords, the eyes and the glass note of each lamp (`src/timeline.js`) |
| the lens | 16 to 36 exposures per frame: motion blur, depth of field, soft shadows and antialiasing in one average (`src/post.js`) |
| sound | tune, voices, foley and the room synthesized in plain JavaScript, no samples, mastered to -14 LUFS (`src/audio`) |

Numbers: 7 shots, 480 frames at 24 fps, 1920x1080. A finished frame takes about 0.7 seconds on an RTX 2060.

## Run it

Node 20+, ffmpeg and a GPU.

```bash
npm install
npx playwright install chromium
```

Look around live: serve the folder (`npx serve .`) and open the page.

Build everything (soundtrack, frames, player, MP4):

```bash
npm run build
```

Working frames go to the temp folder, or to `FILM_WORK` if you set it. The player and the MP4 land in `dist/`.

| Tool | What |
|---|---|
| `tools/snap.mjs` | stills at any time: `node tools/snap.mjs --page index.html --t 2.4,10.2 --w 1920 --h 1080 --name still` |
| `tools/render.mjs` | the film as PNG frames, resumable, several processes can share the job |
| `tools/render-audio.mjs` | the soundtrack; `--check` compares every hit with the picture |
| `tools/check-act.mjs` | counts the helpers, looks for collisions and checks the loop |
| `tools/encode.mjs` | frames and sound into an MP4 |
| `tools/build-player.mjs` | the single offline HTML file |
| `tools/build_shop.py` | the Blender script that made the baked assets in `assets/shop` |

## Layout

```
index.html          the live page, also driven by the renderer
src/timeline.js     shots, beats, tower, light wave: one clock for picture and sound
src/act.js          who is where, doing what, with which face
src/camera.js       the camera; src/film.js puts it together, src/post.js is the lens
src/clawd/          the felt toy: geometry, wool, faces, living eyes
src/shop/           the room and its light
src/lamps/          bulb, socket, cords, lamps, cash register; src/receipt.js is the bill
src/audio/          score, voices, foley, room, mastering
assets/             the mascot model, its emotions and the baked shop
tools/  player/     see above
vendor/three/       three.js r160 (MIT)
```

## License

MIT © 2026 seeconever, see [LICENSE](LICENSE). three.js is MIT.
