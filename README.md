# krna-atelier

The atelier edition of Kier Russel Albania's portfolio: a full stack developer in the Philippines, set like a luxury house's site. It uses ivory, espresso and bronze, Instrument Serif over Instrument Sans, hairlines instead of boxes, and one section to a screen. Bronze-banded 3D phones show the real apps.

Live site: https://hackieron.github.io/krna-atelier/

The home page is **the ruin**: a first-person walk through a torch-lit ruin full of lost technology. The visitor chooses how to walk: follow the path, where every scroll is a step, or roam free like a game, with W A S D or the arrow keys and the mouse to look, and go wherever they like. Down the left side the keys light up as they are pressed, over a minimap of the ruin; M opens the full map. Harmless traps (with laser-grid scans) open the portfolio carved in stone. Tesseract projectors throw the app screens up as holograms, and paladin-mech knights guard the Shrine. At the way out, the contact is written in the stars, then snapped into a hologram sign. The atelier page is kept as the classic page at [/classic/](https://hackieron.github.io/krna-atelier/classic/), which is also where a browser without WebGL 2 is sent.

It has the same content as the original portfolio, [hackieron/krna-portfolio](https://github.com/hackieron/krna-portfolio), which stays as it was. The footer links back to it.

## Develop

```bash
npm install
npm run dev       # http://localhost:5173/krna-atelier/
npm run lint
npm run build     # vite build -> dist/
npm run preview
```

`npm run lint` and `npm run build` are the checks to run before pushing.

## How it's put together

- **Content** lives in `src/data.js`, carried over unchanged from the original portfolio. `src/copy.js` reads it and only adds what this layout needs: the longer section headings, the DateMate chapters and the picture descriptions. A fact that changes belongs in both repositories.
- **The page** is `src/Atelier.jsx`, written in React but shipped as plain HTML. `scripts/vite-atelier.js` renders it into `index.html`'s `<!--atelier:body-->` marker, through the dev server while you work and once more in a build, so the page needs no React in the browser and reads complete with scripts off. Its own CSS is `src/atelier.css`.
- **The page's script**, `src/main.js`, is small:
  - It keeps the footer clock on Manila time.
  - It marks the nav link of the section you're in.
  - It gives a section that ends between one and a half and two screens the whole two on phones and tablets, so the next one never peeks in at its foot.
  - It loads the live hero.
  - It loads `src/fx.js`, the page's GSAP layer, only when motion is allowed. That layer adds:
    - a trailing cursor that stretches as it moves and opens into a lens over pictures;
    - magnetic buttons and nav words;
    - a liquid fill and a press ripple on the primary button;
    - a water ripple on the photographs, from an SVG displacement filter;
    - SplitText line reveals on the headings, with staggered rows under them;
    - photographs that open out of a frame and move slower than the page as you scroll;
    - a letterbox that parts on load, a scroll hairline, a hero that drifts as you scroll away, and the dark Experience band opening out of a framed card.

    - 3D tilt towards the pointer on the photographs (with a glare), the jobs, the assistants, the figures and the hero's words, and buttons that press like keys.

    On top of the kit's transforms it moves things only through the `translate` and `scale` properties.
  - It loads `src/scene.js`: small bronze, champagne, espresso and pearl objects behind the page (one of them a drop of liquid metal). Each is pinned to a quiet spot in its section, scrolls at its own depth, and is pushed aside by the pointer. Its `PLAN` sets where each one sits.
- **The design system** is the tasteskill kit in `public/kit/`: grid, type scale, nav, footer, buttons, the hover layer, the hero's entrance and two scroll moments (DateMate's photo chapters and the Inventory picture that develops in). The real tool icons are in `public/icons/`.

## The ruin (the home page)

`index.html` with `src/Ruin.jsx` (the markup, prerendered by the same plugin through `<!--ruin:body-->`) and `src/ruin/`:

- `main.js` checks for WebGL 2, wires the sound switches and loads the world behind the intro screen. The intro asks how to walk (the path or free roam) and remembers the answer; "Light the torch" starts the walk that way. The HUD's Path / Roam switch changes it at any time.
- `world.js` is the renderer, the scene, the walk and the frame loop. The walk is a path follower: every step sits on one path measured in paces, and the camera walks it at one steady speed, easing in from rest and braking only where it will stop. Steps asked for in a row (scrolling on, or holding a key or a step button) run together into one walk. Roaming free, the visitor walks where they like instead: W A S D walk and sidestep, the arrow keys walk and turn, Shift hurries, the mouse turns the head (the ruin locks the pointer, with a crosshair to aim what to read; on touch a drag turns it), and a trap goes off when they come near its step or walk past it. Either way the nearest step counts as where they are, for the rail, the hints, the knights and the drone. Bloom and a grain pass on fast machines, three quality tiers that step down by themselves.
- `path.js` puts the chambers in order along -z, joined by brick tunnels, and lists every step. Each chamber in `chambers/` builds itself and returns its steps, its trap and its ground for free roam (`walk`: the floor's areas and what stands on it):
  - `threshold.js`: dusk, a temple front with the name gilded on the lintel
  - `tablets.js`: two tablets of the law with the intro and the figures
  - `service.js`: a pressure plate sinks two stones to show the jobs
  - `works.js`: trapdoors drop the projects as scrolls; two tesseract projectors (`hologram.js`) show every app screen on a five-screen carousel. You can drag it or scroll the wheel over it to leaf through, and clicking opens a gallery
  - `tools.js`: three pillars rise with the stack's logos inlaid; a slab lists the rest
  - `shrine.js`: five knight-mechs (`knights.js`), one per assistant, holding its tool. They wake as their braziers catch, follow you with their heads, salute when faced, and kneel as you leave
  - `exit.js`: a stair up into the night, where `sky.js` gathers the stars into the contact, and the drone's projector snaps a hologram of it over them
- `materials.js` carves text into stone (a groove mask turned into a normal map, with gold leaf and enamel inlays), inks the scrolls and paints the frescoes, all from `src/data.js` at load time.
- `corridor.js` is the building kit; `torch.js` the gloved hand and torch; `fire.js` the flames, embers and dust; `audio.js` the synthesised sound (off until the visitor turns it on).
- The lost technology: each chamber glows in its own colour (`COLOURS` in `path.js`: gold, red, cyan, green, the five assistants' colours, starlight). Circuit veins run in the walls' mortar with a pulse that flows towards you (the `tech` material in `materials.js`). Conduits line the tunnel ribs, rune plates set off a laser grid (`ctx.scan` in `world.js`), and holo-glyphs float beside everything you can read. `drone.js` is the sentinel that follows you from the first tunnel. When you stop before something to read, it flies up beside it and scans it: a tight spotlight sweeps the text line by line, with a visible beam in the chamber's colour.
- `models.js` loads the Blender models and gives their metal a dim reflection to catch.
- `roam.js` is free roam's ground: the chambers' floor areas (the stair as a slope) narrowed by the visitor's width, and the pillars, plinths, braziers and alcoves widened by it. A move slides along whatever it meets, and a pillar that rises under the visitor shoulders them aside. In a dev build, `world.js` warns if any step stands where free roam can't reach.
- `map.js` draws the map from the same ground, in two sizes: the minimap at the left, which follows the visitor, and the full map (M, or the minimap's button), which fits the whole ruin, zooms and pans, names what is under the pointer, reads it on a click and goes to a chamber from its name. Each shows the walls and doorways, pillars, braziers (lit or cold), rubble, the knights in their colours, the projectors, the scrolls and stack pillars once they are down or up, every trap (cold until it goes off), every readable thing (a diamond, filled once read), the path, the drone and the visitor with their view; chambers not yet visited are dim.
- `hud.js` and `controls.js`: the rail, hints, the Path / Roam switch, the keys down the left side (lit while held), reading card, contact panel; wheel, keys, mouse (locked for free roam), drags, swipes and clicks, for each way of walking.

Everything carved is also in the page as plain text, clipped out of sight but never hidden, so screen readers and search engines read all of it; the reading card shows those same articles.

The stone, brick, floor, parchment and circuit textures are drawn from noise by `scripts/make-ruin-textures.py` (numpy and Pillow) into `src/assets/ruin/`. The knight, the drone and the projector base are modelled in Blender by `scripts/make-ruin-models.py`, which runs Blender headless as a Python module (`pip install bpy`; the script's docstring has the steps) and exports `knight.glb`, `drone.glb` and `tesseract-base.glb`. Nothing is downloaded. The screenshots the holograms show are the original portfolio's (hackieron/krna-portfolio), copied into `src/assets/shots/`.

## The 3D phone

The phone is a procedural Three.js model rebuilt from `art/devices.webp` with the img2threejs skill. No 3D files were downloaded and no mesh services were used. `art/3d/phone/` holds the whole run, and its README tells that story.

- `src/phone/dress.js` wraps the generated factory without editing it. It adds glass, a bronze or champagne band, a bevelled edge and a real app screenshot shown as a lit display.
- `src/phone/scenes.js` sets out every arrangement: the hero's lineup, the DateMate flat-lays, the Inventory column, the exploded Stack view, the menu card, the icon tiles and the Workflow staircase.
- `src/hero.js` runs the hero's five phones live in WebGL 2. Three.js only loads when motion is allowed. The first frame has to draw before the canvas replaces the still render, the scene sleeps when it's off screen, and a button pauses it.

## Pictures

Every picture on the page is a still of those scenes, or one of the original portfolio's illustrations graded in a bronze duotone. To change them:

```bash
npm run dev                                   # the plates are served by the dev server
node scripts/render-atelier.cjs [plate ...]   # art/3d/phone/plates -> art/renders/*.png (2x, ignored by git)
python3 scripts/make-atelier-art.py           # -> src/assets/atelier/*.webp, each with a 720px phone copy
```

`scripts/upscale-art.py` made the 2x illustrations (`art/devices@2x.webp`, `art/devices-wide@2x.webp`); its docstring covers the model and the CPU-only PyTorch setup.

## Checks

The checks below are for the classic page (`classic/index.html`); the ruin is one canvas and doesn't use the kit. The classic page was built with the tasteskill skill (`.claude/skills/design-taste-frontend`). It is declared `site-kind` software (`page-type` service), because its 3D layer is the kind of effect the skill keeps for software pages. `.taste-skill/waivers.json` lists the five findings judged false, each with its reason:

- three are Three.js's own shader code, which the checker reads as GLSL names;
- one is the phone number, which is the owner's own;
- one keeps the two scroll moments (DateMate's photo chapters and the Inventory picture), which were dealt when the page was a service page.

The 3D background loads only from 768px wide.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes `dist/` to GitHub Pages. The repository's Pages source must be set to GitHub Actions (Settings → Pages). The workflow passes the Pages base path and address into the build, so the base path and the share tags follow a rename or a custom domain.
