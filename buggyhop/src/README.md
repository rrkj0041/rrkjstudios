# Buggyhop source

The game at `/buggyhop/play/` is built from this folder (three.js, cannon-es, Vite).

```
npm install
npm run dev             # play while editing, http://localhost:5173
npm test                # bots drive all 50 levels and the flip challenges
npm run build           # writes ../play, which GitHub Pages serves
npm run build:playgama  # writes ../playgama, the folder to zip for Playgama
```

Commit the `play/` folder after a build. `?track=12` in the address opens level 12 directly.

## Playgama build

`npm run build:playgama` builds the same game with the Playgama Bridge:

- The Bridge script is the first thing in `<head>`; `platform.init()` waits for `bridge.initialize()`
  before the renderer or menus exist, reports loading progress and sends `game_ready` after the first frame.
- Save and mute go only through `bridge.storage` (`src/storage.js`); this build never touches localStorage.
- Pause and sound follow the Bridge's pause, audio and interstitial events. Esc does not pause (P does).
- An interstitial is asked for at each result card from level 3 on; the Bridge decides how often.
- Touch controls follow `device.type`. Sound uses the recorded files in `playgama-public/audio/`,
  because Playgama does not accept sound made in code. `playgama-public/` also holds `playgama-bridge-config.json`.

Zip the contents of `../playgama` (index.html at the root of the zip) to upload it.

| File | What it does |
| --- | --- |
| `src/levels.js` | The 50 levels, generated from each world's recipe |
| `src/sim.js` | Physics and rules, no graphics (the tests run this) |
| `src/main.js` | Renderer, game flow, camera, quality tiers |
| `src/themes.js` | Colours, light and fog of the five worlds |
| `src/land.js`, `src/road.js`, `src/scenery.js` | Terrain and water, road and props, trees, sky and weather |
| `src/buggy.js`, `src/fx.js` | The buggies, particles and crate debris |
| `src/ui.js`, `src/style.css`, `index.html` | Menus, HUD, cards |
| `src/save.js`, `src/storage.js` | Saved progress (same key as earlier builds), garage, tasks; where it is stored |
| `src/audio.js`, `src/input.js`, `src/platform.js` | Sound, controls, YouTube Playables and Playgama bridges |

On the website all models, textures and sounds are made in code; the Playgama build adds the
recorded sounds. The Rubik font is under the SIL Open Font License.
