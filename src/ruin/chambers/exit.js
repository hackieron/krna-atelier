// The way out: a stair climbs between two tall walls with no roof over them,
// so the night shows above as you go up, and comes out on the ruin's top
// under the open sky, where the stars have gathered into my contact details
// (sky.js draws them). Roaming free, the stair is a slope through the middle
// of each tread, and the top is open ground among the broken pillars.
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
  const ruins = [[-6, -6, 2.5], [-9, -14, 0.8], [7, -9, 3.4], [11, -18, 1.5], [-14, -22, 2.8], [4, -26, 4]];
  kit.wallZ(-1.6, z1 - 1, z1, top, 1.2, -1);
  kit.wallZ(1.6, z1 - 1, z1, top, 1.2, 1);
  for (const [x, z, b] of ruins) {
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
      { x: 0, z: z1 - 4, y: top + EYE, pitch: 24, sky: 1, stars: true, reach: 3, hint: "Look up" },
    ],
    triggers: [{ at: 4, fire: (instant) => ctx.stars(instant), kind: "stars" }],
    walk: {
      areas: [
        // the stair, as a slope that meets each tread at its middle
        { x0: -1.6, x1: 1.6, z0: z0 + 1, z1: z1 - 2, y: (x, z) => Math.max(0, Math.min(top, RISE * ((z0 - z) / RUN + 0.5))), floor: "stair" },
        { x0: -18, x1: 18, z0: z1 - 1, z1: z1 - 32, y: top, floor: "roof" },
      ],
      solids: [
        ...ruins.map(([x, z]) => ({ x, z: z1 + z, r: 0.6, kind: "pillar" })),
        { x: -4, z: z1 - 3, r: 1.0, kind: "rubble" },
        { x: 5, z: z1 - 4.5, r: 0.9, kind: "rubble" },
        { x: -2, z: z1 - 12, r: 0.9, kind: "rubble" },
      ],
      // the treads, for the map
      lines: Array.from({ length: FLIGHT + 1 }, (_, i) => ({ x0: -1.6, z0: z0 - RUN * i, x1: 1.6, z1: z0 - RUN * i, kind: "tread" })),
    },
  };
}
