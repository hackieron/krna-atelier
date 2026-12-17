# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

The atelier edition of Kier Russel Albania's portfolio. Two static pages, written in React and prerendered to plain HTML by Vite: the home page (`index.html`) is **the ruin**, a first-person Three.js walk through a torch-lit ruin; the atelier page, on the tasteskill kit with a procedural Three.js phone in the hero, is kept as the classic page (`classic/index.html`). `README.md` describes every part. Read it before changing a section. The original portfolio is a separate repository (hackieron/krna-portfolio) and is not touched from here.

## Commands

```bash
npm install
npm run dev       # http://localhost:5173/krna-atelier/ (the ruin) and /krna-atelier/classic/
npm run lint      # ESLint (flat config)
npm run build     # vite build -> dist/
npm run preview
```

There is no test suite. Before pushing, run `npm run lint` and `npm run build`. To check a visual change, use the tasteskill skill's scripts (`.claude/skills/design-taste-frontend`). The gate is for the classic page. Build with `BASE_PATH= npm run build`, then arm and run it:

```bash
node .claude/skills/design-taste-frontend/scripts/gate.mjs --start dist/classic/index.html --root dist --kind software --category "full stack software developer for web and mobile apps" --primary "Get in touch"
node .claude/skills/design-taste-frontend/scripts/gate.mjs dist/classic/index.html
```

To check the ruin, run `npm run preview` and drive it in Playwright's Chromium with `--use-angle=swiftshader` (it needs WebGL 2). To change its textures, run `python3 scripts/make-ruin-textures.py`. To change its 3D models (knight, drone, projector base), edit `scripts/make-ruin-models.py` and run it with Blender as a Python module (`pip install bpy==5.3.1` in a venv, then `<venv>/bin/python scripts/make-ruin-models.py --preview <dir>` to render previews too).

To change the 3D stills, run the dev server, then `node scripts/render-atelier.cjs [plate ...]` and `python3 scripts/make-atelier-art.py`.

Deploy: pushing to `main` runs `.github/workflows/deploy.yml`, which builds and publishes `dist/` to GitHub Pages. The workflow passes the Pages base path (`BASE_PATH`) and address (`VITE_SITE_URL`) to the build; locally `vite.config.js` falls back to `/krna-atelier/` and the current Pages address.

## Shipping changes

The owner wants every change pushed to `main` automatically, without asking first and without a pull request. `main` deploys straight to the live site, so after each change:

1. Run `npm run lint` and `npm run build`, and fix any failure before going on.
2. Commit, then push to `main`. On a working branch, push it, merge it into `main` with `git merge --no-ff` and push `main`.

If the push to `main` is rejected (for example by branch protection) or a merge conflicts, stop and tell the owner rather than forcing it.

## Architecture

- **Content** is `src/data.js`, carried over unchanged from the original portfolio. `src/copy.js` adds only the layout's own words (headings, chapters, alt text). Change facts in `data.js`, and tell the owner that the original portfolio's copy needs the same change.
- **The ruin** is `src/Ruin.jsx` (markup, HUD and the full content as clipped text) and `src/ruin/` (`world.js` the engine, with its two ways of walking, the path and free roam, `path.js` the walk and each chamber's tech colour, `chambers/` one module per chamber with its steps, trap and free-roam ground, `roam.js` the free-roam collision, `map.js` the minimap and the full map, `materials.js` the carving and the circuit-lit stone, `hologram.js`, `knights.js`, `drone.js` and `models.js` for the tech and the Blender models). The README lists every module. Its words all come from `data.js`.
- **Markup** is `src/Atelier.jsx` (the classic page). `scripts/vite-atelier.js` calls `src/render.jsx` and puts the result in `classic/index.html`'s `<!--atelier:body-->` marker before Vite processes the HTML (and `src/ruin/render.jsx` into `index.html`'s `<!--ruin:body-->`). Asset paths are written from the root (`/src/assets/...`, `/icons/...`) and Vite adds the base and hashes them. No React reaches the browser.
- **The kit** in `public/kit/` (tasteskill's system, motion, layout and moments) supplies the grid, type, nav, footer, buttons, hover layer, the hero entrance and the two dealt moments. Never edit the kit's files to clear a check. Page-specific rules go in `src/atelier.css`. A FAIL judged false goes in `.taste-skill/waivers.json` with its reason, five at most.
- **Motion** is the kit's, plus `src/main.js` (nav scroll-spy, phone and tablet section sizing, the footer clock) and `src/hero.js` (the live lineup, loaded only when motion is allowed and WebGL 2 exists).
- **The phone**: `art/3d/phone/src/createObjectModel.ts` is the img2threejs factory, generated from `object-sculpt-spec.json`; don't hand-edit it. `src/phone/dress.js` dresses it and `src/phone/scenes.js` composes it. `art/3d/phone/plates/` is the dev-only stage the stills are rendered from.

## Conventions

- One section to a screen at 1280px and wider (the kit's `--h`). Text columns are `span-7`, pictures `span-5 start-8`, so every split's picture starts on the same line.
- Every content picture has a 720px `-sm` copy and `sizes` measured from how wide it really draws (see the comment above `pic()` in `Atelier.jsx`).
- No CSS transitions on `transform` for anything the kit's motion layer animates. Use `translate`, `rotate` or `scale` for hover effects.
- Keep screen-reader text intact: nothing hides content with `display` or `visibility` for an effect.
- Comments are explanatory prose at the top of each module (first person, British spelling: "colour", "centre"). Match that voice.
- Commit messages are a plain imperative sentence with a short prose body. No conventional-commit prefixes.
