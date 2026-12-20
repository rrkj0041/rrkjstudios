# rrkjstudios.com

Static website for RRKJ Studios: home page, one page per app, and a privacy policy per app.
Plain HTML and CSS, no build step. Hosted on GitHub Pages (branch `main`, folder `/`), custom domain in `CNAME`.

| Page | URL |
| --- | --- |
| Home | https://rrkjstudios.com/ |
| Slinqo | https://rrkjstudios.com/slinqo/ (privacy: `/slinqo/privacy/`) |
| Slinqo online (2D browser version) | https://rrkjstudios.com/slinqo/play/ |
| Nut Crown 3D | https://rrkjstudios.com/nut-crown-3d/ (privacy: `/nut-crown-3d/privacy/`) |
| DocSnug | https://rrkjstudios.com/docsnug/ (privacy: `/docsnug/privacy/`) |

## Playgama build of Slinqo
`slinqo/playgama/` is the Playgama upload of `slinqo/play/`: the same game plus the Playgama Bridge SDK
(saves through Bridge storage, pause and ad handling, `game_ready` and level messages) and
`playgama-bridge-config.json`. It is not linked from the site and is marked `noindex`.
When you change the game in `slinqo/play/index.html`, make the same change in `slinqo/playgama/index.html`.
To upload, zip everything in `slinqo/playgama/` (`index.html`, `playgama-bridge-config.json` and the `audio/`
folder) with `index.html` at the top of the zip.

The Playgama build has music, sound effects and a mute button (Playgama requires all three); the website
version has no sound. The sounds in `slinqo/playgama/audio/` are all CC0 (public domain), converted to mp3:

| File | Source |
| --- | --- |
| `music.mp3` | "Happy Lullaby (song17)" by cynicmusic, https://opengameart.org/content/happy-lullaby-song17 |
| `slide.mp3` | `maximize_006` from Kenney Interface Sounds, https://kenney.nl/assets/interface-sounds |
| `click.mp3` | `click_001` from Kenney Interface Sounds |
| `bump.mp3` | `impactSoft_medium_001` from Kenney Impact Sounds, https://kenney.nl/assets/impact-sounds |
| `win.mp3` | `jingles_PIZZI02` from Kenney Music Jingles, https://kenney.nl/assets/music-jingles |
| `lose.mp3` | `jingles_PIZZI05` from Kenney Music Jingles |

The Playgama covers are in `slinqo/playgama-covers/` (square 800×800, portrait 1080×1920, landscape 1920×1080),
drawn from real levels (103 Heart, 92 Cat, 73 Butterfly) with the game's own generator, colours and font.
To remake them: `node slinqo/playgama-covers/build.js slinqo/play/index.html <out dir>`, then open
`<out dir>/cover.html?layout=square` (or `portrait`, `landscape`) in a browser window of exactly that size and
take a screenshot, for example with headless Edge's `--window-size` and `--screenshot` options.

## Adding a new app
Copy an app folder (for example `nut-crown-3d/`), change the text, and add a card to `index.html` and a link in every page footer.

## app-ads.txt (not published yet)
Ads are not live yet, so there is no `app-ads.txt` file. When ads go in, add a file named `app-ads.txt` at the site root with this line:

```
google.com, pub-7704222141881175, DIRECT, f08c47fec0942fa0
```

Then set `https://rrkjstudios.com` as the developer website in each app's Play listing so AdMob can find it.

## SEO
`robots.txt` and `sitemap.xml` are at the site root. Add new pages to `sitemap.xml`. For Google Search Console, add the property `rrkjstudios.com`, verify it, then submit `https://rrkjstudios.com/sitemap.xml`.
