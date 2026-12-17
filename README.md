# krna-atelier

Kier Russel Albania's portfolio: a full stack developer in the Philippines, set in a torch-lit ruin full of lost technology. (The repository keeps its first name, from when it was the "atelier" edition.)

Live site: https://hackieron.github.io/krna-atelier/

The home page is **the ruin**: a first-person walk through a torch-lit ruin full of lost technology. The visitor chooses how to walk: follow the path, where every scroll is a step, or roam free like a game, with W A S D or the arrow keys and the mouse to look, and go wherever they like. Down the left side the keys light up as they are pressed, over a minimap of the ruin; M opens the full map. Harmless traps (with laser-grid scans) open the portfolio carved in stone. Tesseract projectors throw the app screens up as holograms, and paladin-mech knights guard the Shrine. At the way out, the contact is written in the stars, then snapped into a hologram sign.

The classic page, at [/classic/](https://hackieron.github.io/krna-atelier/classic/), is **the same ruin in 2D**: a 16-bit pixel-art dungeon you read like a page. Its seven chambers are the ruin's, in the same order and colours, and down the side a pixel hero walks a cross-section of the dungeon as you scroll, or as you play it with the keys. It needs no WebGL, so it is also where a browser without WebGL 2 is sent.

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

- **Content** lives in `src/data.js`, carried over unchanged from the original portfolio. A fact that changes belongs in both repositories.
- **The pages** are written in React but shipped as plain HTML. `scripts/vite-atelier.js` renders `src/ruin/render.jsx` into `index.html`'s `<!--ruin:body-->` marker and `src/classic/render.jsx` into `classic/index.html`'s `<!--classic:body-->`, through the dev server while you work and once more in a build. So no React reaches the browser, and both pages read complete with scripts off.
- **The chambers' colours** (`src/ruin/colours.js`) are shared by both pages: none at the door, gold, red, cyan, green, the assistants' colours, starlight.

## The 2D ruin (the classic page)

`classic/index.html` with `src/Classic.jsx` (the markup) and `src/classic/`:

- `Classic.jsx` sets out the seven chambers as sections:
  - **I Threshold**: the name on a temple's lintel at dusk, with the intro in a game's dialogue box.
  - **II Tablets**: who I am, and the figures as experience bars.
  - **III Service**: the jobs, each under a pressure plate. When the plate goes down, the stones over the job drop away.
  - **IV Works**: each project as a parchment scroll beside a projector. The projector throws every app screen, whole and uncropped, on a carousel with chapter tabs. "Open the gallery" shows all of them large, in a `<dialog>`.
  - **V Tools**: the three layers as pillars that rise out of the floor, and the tools as an inventory.
  - **VI Shrine**: the assistants as five knights and a drone, each lit by a brazier. They wake as you reach them and salute when you look at them.
  - **VII Sky**: the stars gather into WRITE TO ME, and the drone projects the contact.
- `dungeon.js` is the dungeon down the side, a band along the bottom on phones and tablets. It is a cross-section of the same seven storeys, joined by ladders in a zig-zag, each lit in its chamber's colour, with circuit veins, wall torches and 2D lighting. It works two ways:
  - **Scrolling**: the page's position is the hero's. The hero walks across each storey, climbs down to the next, and idles when the page stops.
  - **Play** (the Play button or P, Esc to stop): the arrow keys or W A S D walk and climb, Space jumps, and E uses what is near. On touch screens a pad does the same. The page follows the hero from chamber to chamber.
  Passing a plate, a pillar, a knight or the stars sets it off in the page too. The two are paired by `data-trigger`, and scrolling to the thing sets it off just the same.
- `sprites.js` holds all the pixel art as character grids: the hero, the knights, the drone, the projector, fire, the tablets, the pillars and the temple. It bakes them into small canvases. `scenes.js` draws the page's own pictures: the temple at dusk, the night sky and the sprites set into the page.
- `gallery.js` runs the carousels (a CSS scroll-snap strip, so it scrolls without scripts) and the gallery.
- `main.js` wires it together: the triggers, the HUD's chamber rail, Play, and the clock. `fx.js` loads only when motion is allowed. It animates the pictures, pops up achievements ("Chamber discovered", "Trap sprung") and sweeps a scan line over text.
- `classic.css` is the whole look: Press Start 2P over Pixelify Sans, stone frames, parchment and dialogue boxes drawn with `border-image`, and pixel buttons. It has no kit. What the walk reveals is covered only when scripts run (`html.js`). With reduced motion (`html.still`), everything is shown at once and nothing moves.

The tiles (wall, brick, floor, parchment, circuit veins, the frames and the cursor) are drawn pixel by pixel by `scripts/make-classic-tiles.py` (Pillow) into `src/assets/classic/`. Nothing is downloaded.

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

## The 3D phone (kept, not shown)

The pages no longer show it, but the procedural Three.js phone from the atelier edition is kept, with the tools that made its stills. It was rebuilt from `art/devices.webp` with the img2threejs skill, and `art/3d/phone/` holds the whole run; its README tells that story. `src/phone/dress.js` dresses the generated factory (glass, a bronze band, a lit app screenshot) and `src/phone/scenes.js` sets out its arrangements. The stills were rendered with `node scripts/render-atelier.cjs` and graded with `python3 scripts/make-atelier-art.py`, which writes them into `src/assets/atelier/`.


## Checks

`npm run lint` and `npm run build`. Neither page uses the tasteskill kit any more, so its gate no longer applies; check a visual change in a real browser instead (`npm run preview`, then Playwright's Chromium, with `--use-angle=swiftshader` for the ruin's WebGL 2).

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes `dist/` to GitHub Pages. The repository's Pages source must be set to GitHub Actions (Settings → Pages). The workflow passes the Pages base path and address into the build, so the base path and the share tags follow a rename or a custom domain.
