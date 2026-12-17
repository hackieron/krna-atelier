// The way out: a stair climbs between two tall walls with no roof over them,
// so the night shows above as you go up, and comes out on the ruin's top
// under the open sky, where the stars have gathered into my contact details
// (sky.js draws them).
import { EYE } from "../corridor.js";

export const RISE = 0.3;
export const RUN = 0.6;
export const FLIGHT = 14;

export async function build(ctx, z0) {
  const { kit, mats } = ctx;
  const top = RISE * FLIGHT;
  const len = RUN * FLIGHT;
  const z1 = z0 - len;
  for (let i = 0; i < FLIGHT; i++) {
    const h = RISE * (i + 1);
    kit.block(0, h / 2, z0 - RUN * (i + 0.5), 3.2, h, RUN, mats.limestone);
  }
  kit.floor(-1.6, 1.6, z1 + 0.01, z0, 0);
  kit.wallZ(-1.6, z1 - 1, z0, 0, top + 4, 1);
  kit.wallZ(1.6, z1 - 1, z0, 0, top + 4, -1);

  // the open top of the ruin
  kit.floor(-40, 40, z1 - 60, z1, top, mats.floor);
  kit.wallZ(-1.6, z1 - 1, z1, top, 1.2, -1);
  kit.wallZ(1.6, z1 - 1, z1, top, 1.2, 1);
  for (const [x, z, b] of [[-6, -6, 2.5], [-9, -14, 0.8], [7, -9, 3.4], [11, -18, 1.5], [-14, -22, 2.8], [4, -26, 4]]) {
    kit.pillar(x, z1 + z, 6, { r: 0.45, broken: b, parent: ctx.scene }).position.y = top;
  }
  kit.rubble(-4, z1 - 3, 10, 1.1, 41, top);
  kit.rubble(5, z1 - 4.5, 8, 0.9, 43, top);
  kit.rubble(-2, z1 - 12, 7, 0.9, 47, top);

  const y = (i) => RISE * i + EYE;
  return {
    id: "exit",
    name: "Sky",
    length: len + 4,
    steps: [
      { x: 0, z: z0 - RUN * 2.5, y: y(3), pitch: 18, sky: 0.15, hint: "Climb" },
      { x: 0, z: z0 - RUN * 6.5, y: y(7), pitch: 16, sky: 0.45 },
      { x: 0, z: z0 - RUN * 10.5, y: y(11), pitch: 12, sky: 0.8 },
      { x: 0, z: z1 - 1.5, y: top + EYE, pitch: 8, sky: 1 },
      { x: 0, z: z1 - 4, y: top + EYE, pitch: 24, sky: 1, stars: true, hint: "Look up" },
    ],
    triggers: [{ at: 4, fire: (instant) => ctx.stars(instant) }],
  };
}
