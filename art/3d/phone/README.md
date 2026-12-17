# Phone reconstruction (img2threejs)

The 3D phone in the site's hero comes from this folder. I rebuilt the phone in
`art/devices.webp` (cropped here as `reference.png`) with the img2threejs skill's single-image
procedural lane (`procedural-generic`, no mesh providers, no paid calls). The skill's own state lives
in `.img2threejs/state.json`; `run-note.md` records the decisions and `object-sculpt-spec.json` is
the source of truth for the geometry.

- `src/createObjectModel.ts` is the generated factory (`createNotchedSmartphoneModel`): a body
  shell, a recessed screen panel, the notch, the speaker slot and the camera lens, each a named
  pivot with collider and destruction metadata. The page imports it unchanged and swaps
  every material for its own, and puts a real app screenshot on the screen.
- `preview/` is a dev-only review harness (`/krna-atelier/art/3d/phone/preview/index.html` on the
  dev server). URL params set the pose (`roll`, `yaw`, `pitch`), the camera (`dist`, or an orbit
  with `az` and `el`), `bg=none` for transparent captures and `strip=1` for the map-stripped
  evidence render.
- `renders/blockout/` holds the evidence: the fitted reference-view render, the comparison sheet,
  the turntable, and every gate's output.
- `plates/` is the dev-only stage for the atelier page's still pictures
  (`/krna-atelier/art/3d/phone/plates/index.html?kind=...`). `scripts/render-atelier.cjs` drives it
  and lists every plate; `scripts/make-atelier-art.py` turns its PNGs into the page's webp files.

## How the atelier page dresses it

`src/phone/dress.js` wraps the factory without editing it, and fixes what the blockout left
for the presentation layer:

- The shell gets the spec's bezel-lip chamfer (a bevelled extrusion of the same outline), espresso
  glass on its front and back and a bronze or champagne metal band on its sides.
- The blockout's solid shell buried the screen panel 0.01 under its front face, so only glass showed.
  The screen and the notch are moved forward to sit flush, a hair proud of the glass.
- The screen is a lit display: the screenshot drives emission only, kept out of the tone mapping so
  the app's own colours come through, under a clearcoat that still reflects the room.

`src/phone/scenes.js` holds every arrangement the page uses (the hero's lineup, the
DateMate flat-lays, the Inventory column, the exploded Stack view and the menu card), and
`src/hero.js` runs the lineup live in the hero.

## Where it stands

A draft at the blockout pass, said plainly:

- Tier 1 passes at the fitted pose (roll -23, yaw -10): silhouette IoU 0.956, aspect delta 0.021,
  scale delta 0.010. The part coverage gate passes (5 parts, 0 errors, 0 warnings).
- The mandatory turntable gate fails at 90 and 270 degrees. The phone is a thin plate (0.085 x its
  width) and its edge-on area ratio is 0.103 against the 0.15 collapse threshold. The skill's
  thin-solid card says to keep that failure, not waive it, so the run stopped here as a draft.
- Thickness is assumed, not measured; the back and the far flank are hidden in the one view.
- The material, surface and lighting passes were not run: they match the clay render's
  materials, and the page replaces every material anyway.

To regenerate the factory after editing the spec:

```bash
python3 ../../../.claude/skills/img2threejs/forge/stage3_build/generate_threejs_factory.py object-sculpt-spec.json --out src/createObjectModel.ts --pass-id blockout --force
```
