// The threshold: dusk, outside a ruined temple front. The name is carved and
// gilded on the lintel over the door, two braziers burn either side of it,
// and the walk starts a few paces back on the sand. The ruin proper begins at
// z = 0, the facade's face. A visitor roaming free has the sand in front of
// the facade, out to its ends, and the pillars, braziers and fallen stones on
// it stand in their way. The map draws the facade as a wall across the sand.
import * as THREE from "three";
import { profile } from "@/data.js";
import { FONT_TITLE, GILT } from "../materials.js";
import { slab } from "./shared.js";

export async function build(ctx, z0) {
  const { kit, mats } = ctx;
  kit.floor(-40, 40, z0, z0 + 40, 0, mats.floor);

  // the facade, with a broken skyline of fallen blocks
  kit.doorWall(z0, -10, 10, 7.2, 1, { dw: 3.2, dh: 4.0 });
  let s = 7;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let x = -9.4; x < 9.6; x += 1.25) {
    const h = rnd() < 0.25 ? 0 : 0.3 + rnd() * 1.6 * (1 - Math.abs(x) / 12);
    if (h) kit.block(x, 7.2 + h / 2, z0 - 0.3, 1.2, h, 0.6, mats.ashlar);
  }
  kit.block(0, 7.2 + 0.15, z0 + 0.15, 20.4, 0.3, 0.9, mats.limestone); // cornice
  for (const x of [-3.3, 3.3]) kit.pillar(x, z0 + 1.1, 6.9, { r: 0.42 });
  kit.pillar(-6.6, z0 + 1.6, 6.9, { r: 0.42, broken: 3.4 });
  kit.pillar(6.4, z0 + 1.4, 6.9, { r: 0.42, broken: 1.2 });
  kit.rubble(-6.2, z0 + 3, 14, 1.2, 3);
  kit.rubble(7.5, z0 + 4.5, 9, 0.9, 5);
  kit.rubble(2.4, z0 + 9, 6, 0.7, 8);
  // a fallen drum of a column lying in the sand
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.4, 20), mats.limestone);
  drum.rotation.set(0, 0.6, Math.PI / 2);
  drum.position.set(-5.2, 0.42, z0 + 5.5);
  ctx.scene.add(drum);

  for (const x of [-2.3, 2.3]) {
    const b = kit.brazier(x, z0 + 1.6, { scale: 0.9 });
    ctx.lit(b, 0.75);
  }

  await slab(ctx, {
    w: 6.2,
    h: 1.5,
    px: 1600,
    id: "read-name",
    position: new THREE.Vector3(0, 5.25, z0 + 0.12),
    draw: (t) => {
      t.space(t.h * 0.02);
      t.text(profile.name.toUpperCase(), 88, { family: FONT_TITLE, weight: 700, colour: GILT, track: 4, gap: 0.15 });
      t.rule({ width: 0.42 });
      t.text(`${profile.role} · ${profile.location}`.toUpperCase(), 46, { family: FONT_TITLE, weight: 500, track: 6 });
    },
  });

  return {
    id: "threshold",
    name: "Threshold",
    length: 0,
    steps: [
      // the first stop says how to move, in whichever way the visitor walks
      { x: 0, z: z0 + 13, pitch: 9, sky: 1, how: true },
      { x: 0, z: z0 + 8.5, pitch: 13, sky: 1 },
      { x: 0, z: z0 + 4.6, pitch: 19, sky: 1, hint: "Click the inscription to read it" },
    ],
    triggers: [],
    walk: {
      areas: [{ x0: -9.8, x1: 9.8, z0, z1: z0 + 17.3, floor: "sand" }],
      solids: [
        { x: -3.3, z: z0 + 1.1, r: 0.55, kind: "pillar" },
        { x: 3.3, z: z0 + 1.1, r: 0.55, kind: "pillar" },
        { x: -6.6, z: z0 + 1.6, r: 0.55, kind: "pillar" },
        { x: 6.4, z: z0 + 1.4, r: 0.55, kind: "pillar" },
        { x: -2.3, z: z0 + 1.6, r: 0.3, kind: "brazier" },
        { x: 2.3, z: z0 + 1.6, r: 0.3, kind: "brazier" },
        { x: -6.2, z: z0 + 3, r: 1.0, kind: "rubble" },
        { x: 7.5, z: z0 + 4.5, r: 0.8, kind: "rubble" },
        { x: 2.4, z: z0 + 9, r: 0.6, kind: "rubble" },
        { x: -5.2, z: z0 + 5.5, r: 0.75, kind: "drum" },
      ],
      lines: [
        { x0: -10, z0, x1: -1.6, z1: z0, kind: "facade" },
        { x0: 1.6, z0, x1: 10, z1: z0, kind: "facade" },
      ],
    },
  };
}
