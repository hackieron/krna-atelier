# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Kier Russel Albania's portfolio (the repository keeps its first name, the atelier edition). Two static pages, written in React and prerendered to plain HTML by Vite: the home page (`index.html`) is **the ruin**, a first-person Three.js walk through a torch-lit ruin; the classic page (`classic/index.html`) is **the 2D ruin**, the same seven chambers as a 16-bit pixel-art dungeon, with a pixel hero walking a cross-section of it down the side (by scroll, or played with the keys). It needs no WebGL. `README.md` describes every part. Read it before changing a section. The original portfolio is a separate repository (hackieron/krna-portfolio) and is not touched from here.

## Commands

```bash
npm install
npm run dev       # http://localhost:5173/krna-atelier/ (the ruin) and /krna-atelier/classic/ (the 2D ruin)
npm run lint      # ESLint (flat config)
npm run build     # vite build -> dist/
npm run preview
```

There is no test suite. Before pushing, run `npm run lint` and `npm run build`. To check a visual change, run `npm run preview` and drive the page in Playwright's Chromium. The tasteskill kit and its gate no longer apply to either page.

To check the classic page, look at it at 1440, 1024 and 390 wide, try Play (P), and open a gallery. To change its tiles, run `python3 scripts/make-classic-tiles.py`. Its sprites are character grids in `src/classic/sprites.js`.

To check the ruin, run `npm run preview` and drive it in Playwright's Chromium with `--use-angle=swiftshader` (it needs WebGL 2). To change its textures, run `python3 scripts/make-ruin-textures.py`. To change its 3D models (knight, drone, projector base), edit `scripts/make-ruin-models.py` and run it with Blender as a Python module (`pip install bpy==5.3.1` in a venv, then `<venv>/bin/python scripts/make-ruin-models.py --preview <dir>` to render previews too).

Deploy: pushing to `main` runs `.github/workflows/deploy.yml`, which builds and publishes `dist/` to GitHub Pages. The workflow passes the Pages base path (`BASE_PATH`) and address (`VITE_SITE_URL`) to the build; locally `vite.config.js` falls back to `/krna-atelier/` and the current Pages address.

## Shipping changes

The owner wants every change pushed to `main` automatically, without asking first and without a pull request. `main` deploys straight to the live site, so after each change:

1. Run `npm run lint` and `npm run build`, and fix any failure before going on.
2. Commit, then push to `main`. On a working branch, push it, merge it into `main` with `git merge --no-ff` and push `main`.

If the push to `main` is rejected (for example by branch protection) or a merge conflicts, stop and tell the owner rather than forcing it.

## Architecture

- **Content** is `src/data.js`, carried over unchanged from the original portfolio. Change facts in `data.js`, and tell the owner that the original portfolio's copy needs the same change. Both pages take every word from it.
- **The ruin** is `src/Ruin.jsx` (markup, HUD and the full content as clipped text) and `src/ruin/` (`world.js` the engine, with its two ways of walking, the path and free roam, `path.js` the walk and each chamber's tech colour, `chambers/` one module per chamber with its steps, trap and free-roam ground, `roam.js` the free-roam collision, `map.js` the minimap and the full map, `materials.js` the carving and the circuit-lit stone, `hologram.js`, `knights.js`, `drone.js` and `models.js` for the tech and the Blender models). The README lists every module. Its words all come from `data.js`.
- **The 2D ruin** is `src/Classic.jsx` (the seven chambers as sections) and `src/classic/` (`dungeon.js` the side dungeon, its hero, Play and its 2D lighting; `sprites.js` the pixel art; `scenes.js` the page's canvases; `gallery.js` the projects' carousels and gallery; `main.js` the wiring; `fx.js` the motion, loaded only when motion is allowed; `classic.css` the whole look, with no kit). Things in the dungeon and on the page are paired by `data-trigger`. The chambers' colours come from `src/ruin/colours.js`, shared with the 3D ruin. The README describes every part.
- **Rendering**: `scripts/vite-atelier.js` calls `src/classic/render.jsx` and puts the result in `classic/index.html`'s `<!--classic:body-->` marker before Vite processes the HTML (and `src/ruin/render.jsx` into `index.html`'s `<!--ruin:body-->`). Asset paths are written from the root (`/src/assets/...`, `/icons/...`) and Vite adds the base and hashes them. No React reaches the browser.
- **The phone** (`art/3d/phone/`, `src/phone/`) and the kit (`public/kit/`) are left from the atelier edition. No page uses them now.

## Conventions

- The classic page is pixel art: draw sprites and props at whole-number positions in a low-resolution buffer, scaled up by a whole number with smoothing off (`image-rendering: pixelated` in CSS). Use stepped motion (`steps()`), not smooth easing, for the page's game-like animations.
- Every app screenshot is shown whole, at its own proportions. Never crop one.
- What the walk reveals is covered only under `html.js`, and shown at once under `html.still` (reduced motion).
- No CSS transitions on `transform`. Use `translate`, `rotate` or `scale`.
- Keep screen-reader text intact: nothing hides content with `display` or `visibility` for an effect. Canvases are decoration (`aria-hidden`); every word is real text.
- Comments are explanatory prose at the top of each module (first person, British spelling: "colour", "centre"). Match that voice.
- Commit messages are a plain imperative sentence with a short prose body. No conventional-commit prefixes.
