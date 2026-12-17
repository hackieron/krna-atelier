// The Hall of Tablets: two round-topped tablets on a plinth, like the tablets
// of the law, lit by a brazier each side. The left one says who I am; the
// right one carries the figures as Roman numerals in gold.
import * as THREE from "three";
import { profile, stats } from "@/data.js";
import { FONT_TITLE, GILT } from "../materials.js";
import { tablet } from "./shared.js";

export const roman = (v) =>
  String(v).replace(/\d+/g, (n) => {
    let num = Number(n);
    let out = "";
    for (const [r, k] of [["M", 1000], ["CM", 900], ["D", 500], ["CD", 400], ["C", 100], ["XC", 90], ["L", 50], ["XL", 40], ["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]]) {
      while (num >= k) {
        out += r;
        num -= k;
      }
    }
    return out;
  });

export async function build(ctx, z0) {
  const { kit, mats } = ctx;
  const L = 13;
  const z1 = z0 - L;
  kit.floor(-5, 5, z1, z0);
  kit.ceiling(-5, 5, z1, z0, 6);
  kit.wallZ(-5, z1, z0, 0, 6, 1);
  kit.wallZ(5, z1, z0, 0, 6, -1);
  kit.doorWall(z0, -5, 5, 6, -1);
  kit.doorWall(z1, -5, 5, 6, 1);
  for (const z of [z0 - 3, z0 - 10]) for (const x of [-4.2, 4.2]) kit.pillar(x, z, 6, { r: 0.4 });
  kit.sconce(-5, 2.6, z0 - 6.5, Math.PI / 2);
  kit.sconce(5, 2.6, z0 - 6.5, -Math.PI / 2);
  kit.rubble(-3.6, z0 - 11.6, 8, 0.7, 11);

  const zc = z0 - 7;
  kit.block(0, 0.25, zc, 3.6, 0.5, 1.1, mats.limestone);
  kit.block(0, 0.55, zc, 3.3, 0.1, 0.9, mats.limestone);
  for (const x of [-2.7, 2.7]) ctx.lit(kit.brazier(x, zc + 0.7), 1);

  await tablet(ctx, {
    w: 1.4,
    h: 2.25,
    px: 1100,
    id: "read-intro",
    position: new THREE.Vector3(-0.78, 0.6, zc),
    draw: (t) => {
      t.space(t.h * 0.12);
      t.text("I", 150, { family: FONT_TITLE, weight: 700, colour: GILT, gap: 0.1 });
      t.rule({ width: 0.4 });
      t.text(profile.name.toUpperCase(), 60, { family: FONT_TITLE, weight: 700, colour: GILT, track: 3, gap: 0.2 });
      t.text(profile.role.toUpperCase(), 40, { family: FONT_TITLE, weight: 500, track: 4, gap: 0.8 });
      t.text(profile.intro, 60, { lead: 1.3, gap: 0.7 });
      t.text(`${profile.location} · ${profile.timezone}`.toUpperCase(), 38, { family: FONT_TITLE, weight: 500, track: 5 });
    },
  });
  await tablet(ctx, {
    w: 1.4,
    h: 2.25,
    px: 1100,
    id: "read-stats",
    position: new THREE.Vector3(0.78, 0.6, zc),
    draw: (t) => {
      t.space(t.h * 0.12);
      t.text("II", 150, { family: FONT_TITLE, weight: 700, colour: GILT, gap: 0.1 });
      t.rule({ width: 0.4 });
      for (const s of stats) {
        t.text(roman(s.value), 140, { family: FONT_TITLE, weight: 700, colour: GILT, gap: 0 });
        t.text(s.label.toUpperCase(), 38, { family: FONT_TITLE, weight: 500, gap: 0.9 });
      }
    },
  });

  return {
    id: "tablets",
    name: "Tablets",
    length: L,
    steps: [
      { x: 0, z: z0 - 1.6 },
      { x: 0, z: zc + 3.6, pitch: -3, hint: "The tablets: click one to read it" },
      { x: -0.75, z: zc + 2.25, pitch: -5 },
      { x: 0.75, z: zc + 2.25, pitch: -5 },
      { x: 2.2, z: zc - 1.4, yaw: 15 },
      { x: 0.6, z: zc - 4.2, yaw: 5 },
    ],
    triggers: [],
    walk: {
      areas: [{ x0: -5, x1: 5, z0, z1 }],
      solids: [
        ...[z0 - 3, z0 - 10].flatMap((z) => [-4.2, 4.2].map((x) => ({ x, z, r: 0.52, kind: "pillar" }))),
        { x0: -1.8, x1: 1.8, z0: zc - 0.55, z1: zc + 0.55, kind: "plinth" },
        { x: -2.7, z: zc + 0.7, r: 0.3, kind: "brazier" },
        { x: 2.7, z: zc + 0.7, r: 0.3, kind: "brazier" },
        { x: -3.6, z: z0 - 11.6, r: 0.6, kind: "rubble" },
      ],
    },
  };
}
