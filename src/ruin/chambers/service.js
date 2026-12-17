// The Hall of Service: the work history. Each job is carved on a tablet set
// against a side wall, sealed behind a standing stone. Step on the pressure
// plate in the floor and the trap goes off: the plate clicks down, the hall
// shakes, grit pours from the ceiling and both stones grind down into the
// floor to show the tablets behind them.
import * as THREE from "three";
import gsap from "gsap";
import { experience } from "@/data.js";
import { FONT_TITLE, GILT } from "../materials.js";
import { tablet, runePlate } from "./shared.js";

export function jobDraw(job) {
  return (t) => {
    t.space(t.h * 0.1);
    t.text(job.short.toUpperCase(), 150, { family: FONT_TITLE, weight: 700, colour: GILT, track: 8, gap: 0.05 });
    t.rule({ width: 0.45 });
    t.text(job.role.toUpperCase(), 52, { family: FONT_TITLE, weight: 700, track: 2, gap: 0.15 });
    t.text(job.company, 50, { italic: true, gap: 0.15 });
    t.text(job.dates.toUpperCase(), 36, { family: FONT_TITLE, weight: 500, track: 5, gap: 0.8 });
    for (const p of job.points) t.bullet(p, 38, { lead: 1.22 });
    t.space(26);
    t.cartouches(job.tech, 27);
  };
}

export async function build(ctx, z0) {
  const { kit, mats } = ctx;
  const L = 12;
  const z1 = z0 - L;
  kit.floor(-5, 5, z1, z0);
  kit.ceiling(-5, 5, z1, z0, 6);
  kit.wallZ(-5, z1, z0, 0, 6, 1);
  kit.wallZ(5, z1, z0, 0, 6, -1);
  kit.doorWall(z0, -5, 5, 6, -1);
  kit.doorWall(z1, -5, 5, 6, 1);
  kit.sconce(-5, 2.8, z0 - 1.4, Math.PI / 2);
  kit.sconce(5, 2.8, z0 - 1.4, -Math.PI / 2);
  kit.sconce(-5, 2.8, z1 + 1.4, Math.PI / 2);
  kit.sconce(5, 2.8, z1 + 1.4, -Math.PI / 2);
  kit.rubble(4.1, z1 + 1.2, 9, 0.6, 21);

  // the pressure plate, a hand's breadth proud of the floor
  const zp = z0 - 3.2;
  const plate = kit.block(0, 0.03, zp, 1.3, 0.08, 1.3, mats.limestone);
  plate.matrixAutoUpdate = true;
  kit.block(0, 0.005, zp, 1.5, 0.01, 1.5, mats.iron);
  const rune = runePlate(ctx, plate, { x0: -5, x1: 5, z0: z0 - 0.3, z1: z1 + 0.3, h: 6 });

  const zt = z0 - 6.2;
  const stones = [];
  for (const [i, job] of experience.slice(0, 2).entries()) {
    const side = i === 0 ? -1 : 1;
    const x = side * 4.72;
    // a recess framed in limestone, the tablet on a low plinth inside it
    kit.block(x, 0.15, zt, 0.6, 0.3, 2.6, mats.limestone);
    for (const dz of [-1.35, 1.35]) kit.block(x + side * -0.05, 1.8, zt + dz, 0.5, 3.6, 0.3, mats.limestone);
    kit.block(x + side * -0.05, 3.75, zt, 0.5, 0.36, 3.0, mats.limestone);
    await tablet(ctx, {
      w: 1.75,
      h: 3.05,
      px: 1100,
      id: `read-job-${i}`,
      position: new THREE.Vector3(x - side * 0.08, 0.3, zt),
      rotation: -side * (Math.PI / 2),
      draw: jobDraw(job),
    });
    const stone = kit.block(x - side * 0.5, 1.8, zt, 0.32, 3.55, 2.45, mats.ashlar);
    stone.matrixAutoUpdate = true;
    stones.push(stone);
  }

  const fire = (instant) => {
    const tl = gsap.timeline();
    tl.to(plate.position, { y: -0.015, duration: 0.18, ease: "power2.in", onStart: () => ctx.sound.click() });
    const D = rune.lead(tl, instant);
    tl.call(() => {
      ctx.shake(0.9, 2.4);
      ctx.sound.rumble(2.6);
      ctx.sound.grind(2.4);
      for (const s of stones) ctx.burst(s.position, { spread: 1.6, height: 5.9, count: 180 });
      ctx.burst(new THREE.Vector3(0, 0, zp - 1), { spread: 3, height: 5.9, count: 140 });
    }, null, D + 0.45);
    for (const s of stones) tl.to(s.position, { y: -1.9, duration: 2.4, ease: "power1.inOut" }, D + 0.5);
    if (instant) tl.progress(1);
    return tl;
  };

  return {
    id: "service",
    name: "Service",
    length: L,
    steps: [
      { x: 0, z: z0 - 1.3, hint: "Mind the plate in the floor" },
      { x: 0, z: zp + 0.05, trap: true },
      { x: -1.55, z: zt, yaw: 90, pitch: 2, hint: "Click a tablet to read it" },
      { x: 1.55, z: zt, yaw: -90, pitch: 2 },
      { x: 0, z: z1 + 1.2 },
    ],
    triggers: [{ at: 1, fire, kind: "plate" }],
    walk: {
      areas: [{ x0: -5, x1: 5, z0, z1 }],
      solids: [
        // the recesses, with their stones and tablets
        { x0: -5, x1: -4.0, z0: zt - 1.5, z1: zt + 1.5, kind: "recess" },
        { x0: 4.0, x1: 5, z0: zt - 1.5, z1: zt + 1.5, kind: "recess" },
        { x: 4.1, z: z1 + 1.2, r: 0.6, kind: "rubble" },
      ],
    },
  };
}
