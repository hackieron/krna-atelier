// The Gallery of Works: the projects. A step on the plate opens two trapdoors
// in the ceiling; a scroll drops from each on its rope and unrolls in front
// of you, inked with the project. Further on, the apps' screens are painted
// on the walls as frescoes, each in a stone frame; click one to see it whole.
import * as THREE from "three";
import gsap from "gsap";
import { projects } from "@/data.js";
import { FONT_TITLE, fresco } from "../materials.js";
import { scroll } from "./shared.js";

const shots = import.meta.glob("@/assets/shots/*/*.webp", { eager: true, import: "default" });
export const shotSrc = (project, file) =>
  Object.entries(shots).find(([k]) => k.endsWith(`/${project}/${file}.webp`))?.[1];

// three screens per project for the walls, picked for variety
export const FRESCOES = {
  inventory: ["01-my-items", "03-item-details", "05-discover"],
  datemate: ["04-home", "07-explore-map", "20-plan-route"],
};

export function projectDraw(p) {
  return (t) => {
    const ink = "rgba(52,30,16,0.92)";
    const red = "rgba(128,34,18,0.92)";
    t.space(t.h * 0.03);
    t.text(p.title.toUpperCase(), 88, { family: FONT_TITLE, weight: 700, colour: red, track: 3, gap: 0.1 });
    t.text(p.tagline, 50, { italic: true, gap: 0.15 });
    t.text(`${p.kind} · ${p.status}`.toUpperCase(), 30, { family: FONT_TITLE, weight: 500, track: 5, gap: 0.5 });
    t.rule({ width: 0.5, colour: red });
    t.text(p.description, 37, { align: "left", lead: 1.25, gap: 0.6 });
    for (const h of p.highlights) t.bullet(h, 35, { lead: 1.2, colour: ink });
    t.space(22);
    t.cartouches(p.tech, 24, { colour: red });
  };
}

export async function build(ctx, z0) {
  const { kit, mats } = ctx;
  const L = 18;
  const z1 = z0 - L;
  const H = 6.5;
  kit.floor(-5.5, 5.5, z1, z0);
  kit.ceiling(-5.5, 5.5, z1, z0, H);
  kit.wallZ(-5.5, z1, z0, 0, H, 1);
  kit.wallZ(5.5, z1, z0, 0, H, -1);
  kit.doorWall(z0, -5.5, 5.5, H, -1);
  kit.doorWall(z1, -5.5, 5.5, H, 1);
  for (const z of [z0 - 1.5, z1 + 1.5]) for (const x of [-4.8, 4.8]) kit.pillar(x, z, H, { r: 0.38 });

  const zp = z0 - 3.0;
  const plate = kit.block(0, 0.03, zp, 1.3, 0.08, 1.3, mats.limestone);
  plate.matrixAutoUpdate = true;
  kit.block(0, 0.005, zp, 1.5, 0.01, 1.5, mats.iron);

  // trapdoors: two leaves each, hinged at the ceiling's edge of the hatch
  const zs = z0 - 6.6;
  const leaves = [];
  for (const x of [-1.7, 1.7]) {
    kit.block(x, H + 0.6, zs, 2.6, 0.02, 1.0, mats.iron); // the dark of the shaft above
    for (const side of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(x + side * 1.25, H - 0.05, zs);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.9), mats.wood);
      leaf.position.x = -side * 0.625;
      hinge.add(leaf);
      ctx.scene.add(hinge);
      leaves.push({ hinge, side });
    }
  }

  const scrolls = [];
  for (const [i, p] of projects.slice(0, 2).entries()) {
    const x = i === 0 ? -1.7 : 1.7;
    scrolls.push(
      await scroll(ctx, {
        w: 1.95,
        h: 3.5,
        px: 1100,
        id: `read-project-${p.id}`,
        position: new THREE.Vector3(x, 2.1, zs),
        ceiling: H,
        draw: projectDraw(p),
      }),
    );
  }

  // frescoes: inventory on the left wall, DateMate on the right
  const fz = [z0 - 11, z0 - 13.1, z0 - 15.2];
  for (const [i, p] of projects.slice(0, 2).entries()) {
    const side = i === 0 ? -1 : 1;
    const x = side * 5.45;
    for (const [k, file] of FRESCOES[p.id].entries()) {
      const src = shotSrc(p.id, file);
      if (!src) continue;
      const mat = await fresco(ctx.stone, src);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.9), mat);
      panel.position.set(x - side * 0.03, 1.85, fz[k]);
      panel.rotation.y = -side * (Math.PI / 2);
      ctx.scene.add(panel);
      const caption = p.chapters.flatMap((c) => c.shots).find(([f]) => f === file)?.[1] ?? p.title;
      ctx.readable(panel, `fresco:${p.id}:${file}`, mat, { src, caption, title: p.title });
      // a stone frame
      const fx = x - side * 0.06;
      kit.block(fx, 1.85 + 1.05, fz[k], 0.12, 0.16, 1.25, mats.limestone);
      kit.block(fx, 1.85 - 1.05, fz[k], 0.12, 0.16, 1.25, mats.limestone);
      for (const dz of [-0.56, 0.56]) kit.block(fx, 1.85, fz[k] + dz, 0.12, 2.26, 0.14, mats.limestone);
    }
    kit.sconce(x, 3.4, z0 - 9.3, -side * (Math.PI / 2));
  }

  const fire = (instant) => {
    const tl = gsap.timeline();
    tl.to(plate.position, { y: -0.015, duration: 0.18, ease: "power2.in", onStart: () => ctx.sound.click() });
    tl.call(() => {
      ctx.shake(0.45, 1.2);
      ctx.sound.rumble(1.4);
      for (const x of [-1.7, 1.7]) ctx.burst(new THREE.Vector3(x, 0, zs), { spread: 2.2, height: H - 0.1, count: 160 });
    }, null, 0.35);
    for (const { hinge, side } of leaves) {
      tl.to(hinge.rotation, { z: side * 1.7, duration: 0.7, ease: "bounce.out" }, 0.4);
    }
    scrolls.forEach((s, i) => {
      const at = 0.9 + i * 0.25;
      tl.to(s.state, { y: s.target, duration: 1.0, ease: "back.out(1.6)", onUpdate: s.apply, onStart: () => ctx.sound.whoosh() }, at);
      tl.to(s.state, { open: 1, duration: 1.4, ease: "power2.out", onUpdate: s.apply, onStart: () => ctx.sound.unroll() }, at + 0.85);
    });
    if (instant) tl.progress(1);
    return tl;
  };

  return {
    id: "works",
    name: "Works",
    length: L,
    steps: [
      { x: 0, z: z0 - 1.2, hint: "Another plate. Step on it" },
      { x: 0, z: zp + 0.05, pitch: 6, trap: true },
      { x: -1.7, z: zs + 3.6, pitch: 7, hint: "Click a scroll to read it" },
      { x: 1.7, z: zs + 3.6, pitch: 7 },
      { x: -2.5, z: fz[1], yaw: 90, hint: "Click a fresco to see the screen" },
      { x: 2.5, z: fz[1], yaw: -90 },
      { x: 0, z: z1 + 1.2 },
    ],
    triggers: [{ at: 1, fire }],
  };
}
