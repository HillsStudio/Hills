# Hills Studio — hillsstudio.in

Company website for **Hills Studio**, an independent product studio from Lucknow, India.

Plain static site — no framework, no build step, no backend, no database, no third-party scripts.
That keeps it fast and leaves almost nothing to attack (no SQL, no forms, no API keys).

## Structure

```
index.html            Home page
privacy.html          Privacy policy (also usable as the Play Store privacy URL)
404.html              Not-found page
.htaccess             HTTPS redirect, www→apex, security headers, caching (Apache/LiteSpeed)
_headers              Same security headers for Cloudflare Pages / Netlify
robots.txt, sitemap.xml, site.webmanifest, favicon.ico, .well-known/security.txt
assets/css/base.css     Shared design tokens + components
assets/css/mobile.css   Mobile & tablet layout (< 960px) — app-style, bottom tab bar, swipe deck
assets/css/desktop.css  Desktop layout (≥ 960px) — floating nav, bento grid
assets/js/main.js       Small progressive enhancement (site works without JS)
assets/fonts, assets/img
```

## Deploy (shared hosting, e.g. Hostinger / cPanel)

1. Upload **everything in this repo** (including `.htaccess` and `.well-known/`) into `public_html/`.
2. Turn on the free SSL certificate for `hillsstudio.in` and `www.hillsstudio.in` in the hosting panel.
3. Open https://hillsstudio.in — http and www redirect automatically.

## Updating CSS/JS

Bump the `?v=1` query on the `<link>`/`<script>` tags in the HTML files so browsers fetch the new version.

## Local preview

```
python3 -m http.server 8080
```
