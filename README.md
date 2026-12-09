# Hills Studio — hillsstudio.in

Company website for **Hills Studio**, an independent product studio from Lucknow, India.

Plain static site — no framework, no build step, no backend, no database, no third-party scripts.
That keeps it fast and leaves almost nothing to attack (no SQL, no forms, no API keys).

## Structure

```
index.html            Home page
services.html         Client services page (websites, apps, AI)
privacy.html          Privacy policy (also usable as the Play Store privacy URL)
404.html              Not-found page
.htaccess             HTTPS redirect, www→apex, security headers, caching (Apache/LiteSpeed)
_headers              Same security headers for Cloudflare Pages / Netlify
robots.txt, sitemap.xml, site.webmanifest, favicon.ico, .well-known/security.txt
assets/css/base.css     Tokens + components for privacy.html and 404.html
assets/css/mobile.css   Mobile & tablet layout (< 960px) — app-style, bottom tab bar, swipe deck
assets/css/desktop.css  Desktop layout (≥ 960px) — floating nav, bento grid
assets/js/main.js       Small progressive enhancement (site works without JS)
assets/css/site.css     Homepage styles (index.html)
assets/js/site.js       Homepage: WebGL rendered landscape hero, product visuals (paused off-screen, still under reduced motion)
assets/fonts, assets/img
```

## Deploy

Hosted on **GitHub Pages** (free, automatic SSL, global CDN).

- Every push to `main` goes live at https://hillsstudio.in within about a minute.
- DNS (Hostinger): four `A` records for `@` → 185.199.108.153 / .109 / .110 / .111, and `CNAME www` → `hillsstudio.github.io`.
- `CNAME` file holds the custom domain. `.nojekyll` makes sure `.well-known/` is served.
- The domain is verified in the HillsStudio GitHub account, so no other account can claim it.
- `.htaccess` and `_headers` are only used if the site ever moves to Apache/LiteSpeed or Cloudflare/Netlify.

## Updating CSS/JS

Bump the `?v=1` query on the `<link>`/`<script>` tags in the HTML files so browsers fetch the new version.

## Local preview

```
python3 -m http.server 8080
```
