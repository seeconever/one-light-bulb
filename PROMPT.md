# ONE LIGHT BULB: the prompt

Paste everything below the line into Opus 5.6 (Claude Code, a machine with a GPU, Node 20+, Blender and ffmpeg). Our run had
the Clawd mascot model and its emotion library in the folder. Without it, Clawd is built from the description below.

This is the production brief of the film, cleaned up into one piece. In our run it was split between a director and five
departments, and we gave notes on drafts along the way. See [docs/MAKING.md](docs/MAKING.md).

---

Make a 20-second film, **ONE LIGHT BULB**, entirely in code. three.js in the browser, every frame rendered by code, every sound
synthesized. No video model, no image model, no downloaded assets, no audio samples. It is a seamless loop, it has no
dialogue, and it must read without sound, on a phone, on the first watch.

It is the old joke, taken seriously: "How many Clawds does it take to change a light bulb?" 272, and one bill. The audience
knows the feeling: you ask an agent for a tiny job, it spawns a crowd of helpers, and then you see the token count.

## WHAT TO DELIVER

1. **one-light-bulb.mp4**: 1920x1080, 24 fps, 20.0 s = 480 frames, H.264 High, yuv420p, BT.709, AAC 48 kHz.
2. **One offline HTML file** that plays the film live in WebGL2, with the soundtrack inside.
3. **A clean repo**: `index.html` (live page), `src/`, `tools/` (stills, resumable render, soundtrack, encode, player), three.js
   r160 vendored with no CDN, `npm run build`.

## THE STORY

| time | shot |
|---|---|
| 0.0 - 2.2 | Clawd stands alone in an old lamp shop with a big glass bulb balanced on his head. He hops at an empty socket. For the third hop we look down from the socket: he is a dot on the floor. Flop. |
| 2.2 - 5.0 | Close: his lip trembles. Then an idea. He splits like chewing gum: 1, 2, 4, 8. Then helpers pour out of every drawer and crate. |
| 5.0 - 8.8 | One take. They stand on each other's heads, ring on ring, sixteen rings, and carry him and the bulb up in a spiral. The camera climbs with him. |
| 8.8 - 11.5 | THE JOKE. He holds the bulb perfectly still. The whole tower turns to screw it in. Heave, from below. Heave, close on his blank face while the room slides past behind him. Heave. Click. Nothing. |
| 11.5 - 13.8 | The filament warms. BING. Light runs along the cords, 253 lamps wake up in colour, and the tower melts down cheering. |
| 13.8 - 17.6 | DING. The register prints a receipt that does not end. It rolls to his feet and we read it: BULB 0.99, HELPERS 272 x 1 TURN, TOTAL 48,217,006 TOKENS. He turns white, his wool stands on end, a tiny felt soul leaves his mouth. Around him his friends vanish. Pof. Pof. Pof. |
| 17.6 - 20.0 | He looks up. One helper still hangs on the bulb. It shrugs and unscrews it. Dark. The bulb lands on his head, the receipt zips back into the register, he whistles innocently. That is frame 0. |

Cause before effect, always. A beat of stillness before and after every fast event. The number of helpers on screen is really
272, because it is printed on the bill.

## CLAWD

A soft felt toy made of one wide rounded block that is his head and body in one, terracotta `#D97757`, with short fuzz that
catches the rim light, seams, two big glossy black eyes with highlights, a small mouth, two round nubs for arms, four short
legs. The helpers are the same toy: slightly different wool, a patch, a loose thread, their own faces and timing. The hero is
always the lightest one, so the eye finds him in the crowd.

He carries the film with his face. Write a list of emotions by the second and draw each one for a close-up: hope, trembling lip,
eureka, pride, deadpan, doubt, star-eyed joy with one tear, horror in three steps, the soul leaving, suspicion, an innocent
whistle. For the crowd: three kinds of straining, giggles, awe with the lamps mirrored in the eyes, guilt. Eyes lead the head,
the head leads the body. Close one mouth before you open the next. Everybody blinks at a different time.

## THE SHOP

A two-storey electrician's lamp shop, like a jewel box. Everything in it belongs to light: hundreds of labelled drawers, a gallery
with iron railings, spools of cloth wire, a marble switchboard, a rolling ladder, crates, porcelain, a brass cash register. The
floor is a mosaic sun around the spot where he stands, because we look straight down at it twice.

Lamps everywhere, dozens of designs: stained glass, opal globes, enamel, paper, silk, crystal, ship lanterns, jars, letters.
Deep teal, mint, copper, brass and honey wood. Before the light: blue-green dusk with low orange sunbeams, average brightness
75 to 90 out of 255. After it: a feast of colour, 105 to 125, almost nothing clipped.

Real materials with wear, dust, scratches and fingerprints. Three sizes of detail everywhere. No bare primitives, no plastic.
Paused at any frame it should be good enough to post.

## THE LIGHT WAVE

The wake-up time of a lamp is one function of its distance from the socket. The cords, the glow on the wood, the faces, the eyes and
the sound of each lamp all read that function. Each lamp flares, overshoots and swings a little.

## HOW TO BUILD IT

- One file, `src/timeline.js`, holds the shots, the beats, the tower and the light wave. Picture and sound both read it.
- Everything is a pure function of time. No `Math.random`, no `Date`, no carried state. Any frame can be rendered alone.
- First an animatic: grey boxes with the final camera, the final timing and the sound. Fix the story there, where it is cheap.
- Average 16 to 36 exposures per frame, each with its own lens point, light point and pixel offset, so motion blur, depth of
  field, soft shadows and antialiasing are one honest average. Choose the count from the speed on screen.
- Bake two sets of light, dusk and lamps on, and blend them with the wave.
- The renderer must refuse to start with a missing module or texture. Never fall back silently.
- If you can run agents, split the work by files: choreography and camera, character, shop, lamps and receipt, sound.

## SOUND

It is half of the film. All synthesized, no samples, -14 LUFS, and the loop closes without a click.

- Every important hit has three layers: a tiny attack, a body made of the right material, a tail in the room.
- The shop is audible: creaking wood, glass touching, a slow clock. Pan and distance follow the picture.
- The hero has one small voice for the whole film. The helpers have many different ones. Keep every syllable short, soft and
  closer to a hum than to speech.
- One hummable tune for a very small marching band. His three hops are its first notes, the tower gives it one more instrument
  per bar, the lamps gallop it, and the last whistle leads back into second 0.
- Between the click and the BING: silence, and one breath of doubt.

## CHECK

Look at your own frames as contact sheets, criticise them like a demanding art director, fix, repeat. Then check the final file with
numbers: length, frame count, jumps between frames, the join of the loop, brightness, loudness, and the time of every hit
against the picture.
