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
To upload, zip the two files in `slinqo/playgama/` with `index.html` at the top of the zip.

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
