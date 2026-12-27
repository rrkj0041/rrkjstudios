# Buggyhop source

The game at `/buggyhop/play/` is built from this folder (three.js, cannon-es, Vite).

```
npm install
npm run dev      # play while editing, http://localhost:5173
npm test         # bots drive all 50 levels and the flip challenges
npm run build    # writes ../play, which GitHub Pages serves
```

Commit the `play/` folder after a build. `?track=12` in the address opens level 12 directly.

| File | What it does |
| --- | --- |
| `src/levels.js` | The 50 levels, generated from each world's recipe |
| `src/sim.js` | Physics and rules, no graphics (the tests run this) |
| `src/main.js` | Renderer, game flow, camera, quality tiers |
| `src/themes.js` | Colours, light and fog of the five worlds |
| `src/land.js`, `src/road.js`, `src/scenery.js` | Terrain and water, road and props, trees, sky and weather |
| `src/buggy.js`, `src/fx.js` | The buggies, particles and crate debris |
| `src/ui.js`, `src/style.css`, `index.html` | Menus, HUD, cards |
| `src/save.js` | Saved progress (same key as earlier builds), garage, tasks |
| `src/audio.js`, `src/input.js`, `src/platform.js` | Sound, controls, YouTube Playables bridge |

All models, textures and sounds are made in code. The Rubik font is under the SIL Open Font License.
