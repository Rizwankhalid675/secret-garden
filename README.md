# Marissa's Secret Garden

Live: https://rizwankhalid675.github.io/secret-garden/ (GitHub Pages, noindex)
Older mirror: https://meek-empanada-06c0b1.netlify.app (Netlify, still linked to this repo)

React + TypeScript + Vite + Three.js. Every visual is procedural and every sound is generated with the Web Audio API in the browser. There are no image or audio files and no third-party requests. Her garden, her cat's name and the secrets she finds are stored in localStorage on her device only.

## Develop
    npm ci
    npm run dev        # local dev server
    npm run build      # type-check + production build into dist/

## Deploy
Pushing to `main` deploys to GitHub Pages via `.github/workflows/pages.yml`
(Settings → Pages → Source: GitHub Actions). The build uses a relative base, so the same
`dist/` works at `/secret-garden/` and at a domain root.

It also still deploys to Netlify: the Netlify project is linked to this repo and
builds with `netlify.toml` (`npm ci && npm run build`, publish `dist`, Node 20).
Noindex / no-referrer headers are set in both `netlify.toml` and `public/_headers`.

Manual fallback: `npm run build && (cd dist && zip -qr ../site.zip .)`, then upload
site.zip in the Netlify project's deploys page.

The link-preview image is `public/og.jpg` (a real render of the finale, made by opening
the build with `?og` at 1200×630).

## Notes
- `public/_headers` sends `X-Robots-Tag: noindex`, and robots.txt disallows everything.
- `?debug` exposes `window.__sg` for testing.
- Secrets: moon ×5, typing "meow" or the Konami code, golden moonflower (~1 in 22), the door keyhole, the terminal (` key or the >_ button), tapping the cat 3 times, catching a shooting star. In the terminal, try `ls -a`.
