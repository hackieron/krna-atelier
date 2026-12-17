// The Shrine of the Five: how I work. Five alcoves down the hall, one for each
// of my Claude Code assistants, each with a carved plaque and a cold brazier.
// As you come in, the braziers catch one after another down the hall, each
// burning in its assistant's colour. The way I work is carved over the far
// door.
import * as THREE from "three";
import gsap from "gsap";
import { workflow } from "@/data.js";
import { silhouette, FONT_TITLE, GILT } from "../materials.js";
import { icon, tablet, slab } from "./shared.js";

export async function build(ctx, z0) {
  const { kit, mats } = ctx;
  const L = 16;
  const z1 = z0 - L;
  const H = 7;
  kit.floor(-5, 5, z1, z0);
  kit.ceiling(-5, 5, z1, z0, H);
  kit.wallZ(-5, z1, z0, 0, H, 1);
  kit.wallZ(5, z1, z0, 0, H, -1);
  kit.doorWall(z0, -5, 5, H, -1);
  kit.doorWall(z1, -5, 5, H, 1);

  const fires = [];
  const steps = [
    { x: 0, z: z0 - 1.3, hint: "Something stirs" },
    { x: 0, z: z0 - 2.6, trap: true },
  ];
  for (const [i, a] of workflow.steps.slice(0, 5).entries()) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = z0 - 4.2 - i * 2.1;
    const x = side * 4.7;
    // the alcove: a plinth, two jambs and a lintel
    kit.block(x, 0.25, z, 0.9, 0.5, 1.8, mats.limestone);
    for (const dz of [-1.0, 1.0]) kit.block(x + side * 0.05, 1.7, z + dz, 0.6, 3.4, 0.24, mats.limestone);
    kit.block(x + side * 0.05, 3.55, z, 0.6, 0.3, 2.3, mats.limestone);
    const gear = await icon(a.gear);
    await tablet(ctx, {
      w: 1.3,
      h: 2.15,
      px: 1000,
      id: `read-agent-${i}`,
      position: new THREE.Vector3(x - side * 0.15, 0.5, z),
      rotation: -side * (Math.PI / 2),
      draw: (t, g) => {
        t.space(t.h * 0.1);
        if (gear) {
          silhouette(g, gear, t.w / 2 - 80, t.y, 160, GILT);
          t.space(190);
        }
        t.text(a.name.toUpperCase(), 108, { family: FONT_TITLE, weight: 700, colour: GILT, track: 8, gap: 0.05 });
        t.text(`${a.model} · ${a.title}`.toUpperCase(), 40, { family: FONT_TITLE, weight: 500, track: 5, gap: 0.3 });
        t.rule({ width: 0.4 });
        t.text(a.detail, 46, { lead: 1.25, gap: 0.7 });
        for (const s of a.specs) t.text(s.toUpperCase(), 32, { family: FONT_TITLE, weight: 500, track: 3, gap: 0.45 });
      },
    });
    const b = kit.brazier(side * 4.05, z + 1.25, { colour: a.accent, scale: 0.85 });
    fires.push(ctx.lit(b, 0));
    steps.push({ x: -side * 0.9, z, yaw: -side * 90, pitch: 3, hint: i === 0 ? "Five assistants. Click a plaque to read it" : undefined });
  }

  await slab(ctx, {
    w: 7.2,
    h: 1.7,
    px: 1800,
    id: "read-summary",
    position: new THREE.Vector3(0, 5.15, z1 + 0.1),
    draw: (t) => {
      t.space(t.h * 0.07);
      t.text("HOW I WORK", 84, { family: FONT_TITLE, weight: 700, colour: GILT, track: 10, gap: 0.05 });
      t.rule({ width: 0.3 });
      t.text(workflow.summary, 50, { lead: 1.25 });
    },
  });
  steps.push({ x: 0, z: z1 + 4.6, pitch: 22, hint: "Over the door: how I work" });
  steps.push({ x: 0, z: z1 + 1.2 });

  const fire = (instant) => {
    const tl = gsap.timeline();
    fires.forEach((b, i) => {
      tl.to(b, { level: 1, duration: 0.9, ease: "power2.out", onStart: () => ctx.sound.whoosh(i) }, 0.2 + i * 0.42);
    });
    if (instant) tl.progress(1);
    return tl;
  };

  return { id: "shrine", name: "Shrine", length: L, steps, triggers: [{ at: 1, fire }] };
}
