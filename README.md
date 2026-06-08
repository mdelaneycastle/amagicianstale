# The Wandmaker's Woods

A web game where a boy collects a magician's outfit and learns real magic
principles. **World 1 = the Wand.** The whole game runs on one core verb —
**direct attention**: hold the wand to pull a spectator's gaze one way, then do
the secret move where their eyes *aren't*.

This repo currently contains **World 1, Room 1 ("The Lost Coin")** — the
vertical slice that proves that loop.

## Run it

**Easiest:** double-click `index.html`. It loads Phaser from a CDN and draws
everything with shapes, so no install and no build step.

**If your browser blocks anything (or once real PNGs are added):** serve it
locally instead (you have Node):

```
npx serve .
```

then open the URL it prints.

## Controls (desktop)

| Action | Key |
| --- | --- |
| Move | WASD / arrow keys |
| Aim the wand | **mouse** (the cone points at your cursor) |
| Raise wand (attention cone) | hold **SPACE** |
| Interact / secret move (vanish) | **E** |
| Advance dialogue | **E** or **SPACE** |

## How Room 1 plays

1. The magician asks you to **find his coin** — walk over to it (by the bush).
2. He says **"hide it from me."** Hold **SPACE** and aim the wand with your
   **mouse**, pointing it **away** from him: his gaze line turns **green**
   (misdirected). Aim it back near yourself and it stays **red** (watching).
3. With his gaze green, press **E** to vanish the coin. Do it while red and he
   catches you. Succeed and Room 1 completes — progress saves to `localStorage`.

## Project layout

```
index.html              CDN Phaser + our scripts (classic scripts, file://-safe)
js/main.js              game config + boot
js/state/GameState.js   progress + gear slots (stick -> wand, etc.)
js/systems/Save.js      localStorage persistence
js/systems/Input.js     key -> neutral "intent" (touch-ready)
js/systems/Dialogue.js  reusable bottom text box
js/scenes/TitleScene.js title screen
js/scenes/RoomScene.js  Room 1 logic (the slice)
assets/                 drop real PNGs here later
```

## Art drop-in spec (later)

All transparent-background PNGs. Canvas is **960×540** (landscape). Code uses
named slots, so swapping a rectangle for `this.add.image(...)` is localized.

Assets live under `assets/<world>-<room>/`, e.g. `assets/world1-1/`.

| Slot | File | Size | Notes |
| --- | --- | --- | --- |
| Room background | `assets/world1-1/background.png` | 16:9 (≈1672×941) | woodland clearing — **done** |
| Boy | `assets/world1-1/boy.png` | ~64×96, transparent | needs a clear outline to read on the busy bg |
| Mentor | `assets/world1-1/mentor.png` | ~80×96, transparent | seated, matches the painted stump (upper-right) |
| Coin | `assets/world1-1/coin.png` | ~24×24, transparent | the lucky coin |
| Attention cone | — | — | drawn in code, not a PNG |

## Deliberately not built yet

Touch controls + "rotate your device" prompt · a real suspicion *meter* (the
slice uses binary watched/not-watched) · Rooms 2–4 · the crow · the wandmaker
reshaping the stick into the real wand (the gear-slot for it is already wired) ·
world select / bedroom hub · audio.
