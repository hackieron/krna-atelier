# Image analysis: smartphone (reference.png)

Reference: `reference.png`, a 235x280 crop of `art/devices.webp` (the owner's own generated
illustration, clay-style render). One view only. Observations first; inferences are marked (inf).

## 1. Identification
- Work type: smartphone handset (slab phone with a notch). Broad class: handheld consumer device.
- primaryDomain: `object`. Confidence 0.95.

## 2. Form and silhouette
- Bounding volume: thin cuboid, rounded-rectangle footprint, aspect (height / width) about 2.05
  measured along the body's own axes (body 0.49 x 1.0 normalised to height).
- Corner radius about 0.17 of body width, constant on all four corners.
- Depth: a thin side band shows on the device's right flank, about 0.06 of width (inf: total
  thickness about 0.08 to 0.09 of width; the back is hidden).
- Symmetry: bilateral about the vertical axis on the front face (notch centred).
- Pose in the frame: rolled about 13 degrees clockwise (top towards the viewer's right), yawed a
  few degrees so the right flank shows.

## 3. Macro / meso / micro
- Macro: (a) body shell (bezel ring + flanks), (b) screen panel.
- Meso: (a1) notch housing at the top centre of the screen; (a2) side band; (b1) screen surface;
  (b2) on-screen raised UI tiles (a hero card, a dot row, a list card, a pill button) (inf: an app
  screen, which the page will replace with a real screenshot texture).
- Micro: speaker slot in the notch (a short dark capsule); front camera dot right of the slot;
  hamburger glyph top left of the screen; bell glyph top right.

## 4. Spatial relationships
- <screen panel, inset-in, body shell>: flush, recessed about 0.01 of width below the bezel lip.
- <bezel ring, surrounds, screen>: uniform border about 0.045 of width.
- <notch housing, attached-to, bezel top edge>: same material as the bezel, protrudes down into
  the screen, width about 0.42 of screen width, height about 0.07 of screen height, its lower
  corners rounded.
- <speaker slot, embedded-in, notch>; <camera dot, embedded-in, notch>, right of the slot.

## 5. Materials (PBR)
- Bezel and flanks: dielectric, charcoal, satin. Albedo about #3b3d44, roughness about 0.55,
  metalness 0 (soft clay highlight along the upper edge, not a mirror reflection).
- Screen: emissive-looking off-white field, albedo about #f1eeea, roughness about 0.6 (clay), no
  glass reflection visible (inf: a stylised render without cover glass).
- On-screen tiles: matte clay, raised; violet #8e6bd8, sky blue #6fa7e6, yellow #f3cf48, teal
  #58c2a0, lilac #b08ce6, coral #ef7f86, pink #f29bb2.

## 6. Colour and finish
- Bezel: neutral dark grey, low saturation, mid-low value; satin finish.
- Screen: warm white, high value, low saturation; matte.

## 7. Identity features
- The notch silhouette (rounded trapezoid with the slot and the camera dot).
- The constant large corner radius of body and screen (screen radius = body radius - bezel).
- The thin uniform bezel.

## 8. Unknowns (single image)
- Back face: hidden (inf: flat with a camera module; not modelled from evidence, left plain).
- Side buttons: not visible on the shown flank (hidden on the far flank).
- Exact thickness: undetermined beyond the visible band.
- The on-screen UI is content, not geometry of the device: the build keeps the screen a plane
  whose texture the page supplies (the owner's real app screenshots).
