# rrkjstudios.com

Static website for RRKJ Studios: home page, one page per app, and a privacy policy per app.
Plain HTML and CSS, no build step. Hosted on GitHub Pages (branch `main`, folder `/`), custom domain in `CNAME`.

| Page | URL |
| --- | --- |
| Home | https://rrkjstudios.com/ |
| Slinqo | https://rrkjstudios.com/slinqo/ (privacy: `/slinqo/privacy/`) |
| Slinqo online (2D browser version) | https://rrkjstudios.com/slinqo/play/ |
| Nut Crown 3D | https://rrkjstudios.com/nut-crown-3d/ (privacy: `/nut-crown-3d/privacy/`) |
| Fixwit (brain teaser, play online) | https://rrkjstudios.com/fixwit/ and https://rrkjstudios.com/fixwit/play/ (built from rrkj0041/fixwit with `npm run build`) |
| Penwit (physics puzzle, play online) | https://rrkjstudios.com/penwit/ and https://rrkjstudios.com/penwit/play/ (built from rrkj0041/penwit with `npm run build`) |
| Think Sideways (brain teaser, play online) | https://rrkjstudios.com/think-sideways/ and https://rrkjstudios.com/think-sideways/play/ (built from rrkj0041/think-sideways with `node tools/build.mjs`, folder `dist/web`) |
| DocSnug | https://rrkjstudios.com/docsnug/ (privacy: `/docsnug/privacy/`) |
| Punch the Guy (ragdoll toy, play online) | https://rrkjstudios.com/punch-the-guy/ and https://rrkjstudios.com/punch-the-guy/play/ |

## Punch the Guy
`punch-the-guy/play/` is both the website version and the Playgama upload: one plain HTML page with Phaser 3
(`phaser.min.js`, bundled), the Playgama Bridge SDK, `playgama-bridge-config.json`, fonts and `audio/`.
Saves go through Bridge storage only (on the website the Bridge keeps them in the browser). To upload to
Playgama, zip everything in `punch-the-guy/play/` with `index.html` at the top of the zip. The sounds are all CC0;
where each one comes from is in `punch-the-guy/play/licenses/sounds-CC0.txt`.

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
