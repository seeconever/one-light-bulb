# How ONE LIGHT BULB was made

The film was made in Claude Code with Opus 5.6: one director session and five agents, each with its own department and its own
files. Yes, a film about spawning too many helpers was made by spawning helpers. A person picked the idea, watched the drafts and
asked for more: better sound, stronger emotions, more care in every detail.

```
person ── picks the idea, gives notes on drafts
   │
director ── the brief, one timeline (src/timeline.js), notes on every draft
   │
   ├─ choreography ── who stands where, camera, integration    src/act.js, src/camera.js, src/film.js, src/post.js
   ├─ character ───── felt, faces, 273 toys at once            src/clawd.js, src/clawd
   ├─ shop ────────── the room, the drawers, two sets of light src/shop, tools/build_shop.py
   ├─ lamps ───────── bulb, 253 lamps, register, receipt       src/lamps, src/receipt.js
   └─ sound ───────── score, voices, foley, room               src/audio
```

## What made it work

**Grey boxes first.** Before anybody modelled a drawer, the whole film existed as boxes with the final camera and a first
soundtrack. Most of the story notes were given there.

**One clock.** `src/timeline.js` holds the beats, the tower and the moment each lamp wakes up. The glow, the eyes and the glass notes
read the same function, so they agree without being tuned to each other.

**The number is real.** The bill says 272 helpers, so there are 272. A test (`tools/check-act.mjs`) fails if one is missing.

## What went wrong on the way

- **The joke was invisible.** From outside, a turning cone of identical toys looks like a cone that stands still. We made the wool
  vary, went low and close, let the turn run up the tower as a twist, and put his blank face in the middle of it.
- **Nobody could read the bill.** In the first draft the receipt lay upside down for the viewer. Now it has its own close-up.
- **The best faces were on screen for a blink.** Horror had about four frames and the soul had four. We cut the
  receipt earlier and gave the time to his face.
- **The bulb disappeared.** Honest clear glass against a busy shop is nothing at all. It got window reflections and a bright rim.
- **The vanishing looked like fog.** 272 white puffs make a white wall. Now they burst into bits of wool, three slowly and
  the rest in a rush.
- **Sometimes the room was black.** The renderer had read the light maps while they were being rebuilt. The files are swapped together
  now, and the renderer stops if a texture is missing or wrong.
- **The soundtrack was for an older cut.** The timing changed after it was rendered. Every sound now takes its time from the
  timeline or from the movement itself, and `node tools/render-audio.mjs --check` compares the two.
