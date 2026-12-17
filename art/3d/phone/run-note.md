# Run note: smartphone, procedural-generic

## Local spec search (focused decision queries: 2 of 11)

1. Decision: how to construct the body shell (a thin rounded slab).
   Query: "rounded rectangle extrude bevel shell thin slab" (core_3d, index fingerprint 53d8d61f...).
   - core.procedural.thin-solid: **apply**. The phone is a thin plate; the side band gives some
     support, but thickness stays an estimate (about 0.085 x width) and is reported as unmeasured.
   - core.construction.plate: **apply**. Extruded rounded-rectangle profile with a small bevel.
   - core.coordinate-relative-units: **apply**. Every dimension is relative to the body width.
2. Decision: how to seat the screen inside the bezel.
   Query: "inset recessed panel flush screen lip".
   - core.construction.grip, core.pbr-ambient-occlusion-ao, core.procedural.fastener-seat:
     **reject**. None describes a flush panel recess; the screen is built as a second, smaller
     rounded-rectangle extrusion sunk 0.01 x width below the bezel lip.

## Review aids

- `reference-isolated.png` / `reference-mask.png`: the phone cut out of `reference.png` itself (its
  dark bezel ring's connected component, interior filled, a thin iMac stand strip removed by an
  11 px opening and one rectangle). Same pixels, flat background, so the deterministic gates can
  segment it. The busy illustration background made both masks fall back to the whole frame.
  The crop clips the phone's lower-left corner; IoU is reported with that caveat.
- Renders are captured on the same flat colour (#E9A08F) as the isolated reference.
