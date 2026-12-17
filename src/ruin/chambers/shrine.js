// The Shrine of the Five: how I work. Five alcoves down the hall, one for each
// of my Claude Code assistants. In each stands a knight, a paladin mech
// (knights.js, modelled in Blender), holding that assistant's tool, with its
// plaque carved on a lectern in front and a cold brazier beside it.
//
// As you come in, the braziers catch one after another down the hall, each in
// its assistant's colour, and each knight wakes as its fire catches: visor
// and core flicker on, the head lifts and turns to follow you. Face a knight
// and it salutes with its tool. Walk on towards the door and all five go down
// on one knee. The way I work is carved over the far door.
import * as THREE from "three";
import gsap from "gsap";
import { workflow } from "@/data.js";
import { silhouette, FONT_TITLE, GILT } from "../materials.js";
import { icon, slab } from "./shared.js";
import { makeKnight } from "../knights.js";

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
  const knights = [];
  const solids = [];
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

    const knight = makeKnight(ctx.models.knight, { accent: a.accent, gear: a.gear });
    knight.group.position.set(x - side * 0.05, 0.5, z);
    knight.group.rotation.y = -side * (Math.PI / 2);
    ctx.scene.add(knight.group);
    knight.group.traverse((o) => {
      if (o.isMesh) ctx.readable(o, `read-agent-${i}`, {}, { glyph: false });
    });
    knights.push(knight);

    // the plaque, on a low lectern in front of the knight
    const lx = side * 3.45;
    kit.block(lx, 0.3, z, 0.5, 0.6, 0.8, mats.limestone);
    const gear = await icon(a.gear);
    const plaque = await slab(ctx, {
      w: 1.0,
      h: 0.9,
      px: 900,
      id: `read-agent-${i}`,
      position: new THREE.Vector3(lx - side * 0.05, 0.86, z),
      rotation: -side * (Math.PI / 2),
      depth: 0.08,
      draw: (t, g) => {
        t.space(t.h * 0.0);
        if (gear) {
          silhouette(g, gear, t.w / 2 - 48, t.y, 96, GILT);
          t.space(104);
        }
        t.text(a.name.toUpperCase(), 84, { family: FONT_TITLE, weight: 700, colour: GILT, track: 6, gap: 0.02 });
        t.text(`${a.model} · ${a.title}`.toUpperCase(), 34, { family: FONT_TITLE, weight: 500, track: 4, gap: 0.25 });
        t.rule({ width: 0.4 });
        t.text(a.detail, 38, { lead: 1.2, gap: 0.2 });
      },
    });
    plaque.rotation.order = "YXZ";
    plaque.rotation.x = -0.95;

    // the alcove with its knight, the lectern and the brazier bar the way
    solids.push(
      { x0: side * 4.15, x1: side * 5, z0: z - 1.15, z1: z + 1.15, kind: "alcove", colour: a.accent },
      { x0: side * 3.2, x1: side * 3.7, z0: z - 0.42, z1: z + 0.42, kind: "lectern" },
      { x: side * 4.1, z: z + 1.3, r: 0.3, kind: "brazier", colour: a.accent, lit: () => fires[i].level > 0.5 },
    );

    const b = kit.brazier(side * 4.1, z + 1.3, { colour: a.accent, scale: 0.85 });
    fires.push(ctx.lit(b, 0));
    steps.push({
      x: side * 1.3,
      z,
      yaw: -side * 90,
      pitch: 8,
      knight: i,
      hint: i === 0 ? "Five knights, five assistants. Click one to read it" : undefined,
    });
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
  // a last look back down the hall: the five kneel as you take your leave
  steps.push({ x: 0, z: z1 + 2.2, yaw: 180, pitch: -4, kneel: true, hint: "The knights kneel as you take your leave" });
  steps.push({ x: 0, z: z1 + 1.2, kneel: true });

  // salute when faced, kneel in a ripple when you make for the door
  let kneelTime = 0;
  ctx.updaters.push((t, dt, { step, camera }) => {
    const kneeling = !!step.kneel;
    kneelTime = kneeling ? kneelTime + dt : 0;
    const k = Math.min(1, dt * 2.6);
    knights.forEach((n, i) => {
      const s = n.state;
      s.salute += ((step.knight === i && s.boot > 0.9 ? 1 : 0) - s.salute) * k;
      s.kneel += ((kneeling && kneelTime > i * 0.28 ? 1 : 0) - s.kneel) * Math.min(1, dt * 1.8);
      n.update(t, dt, camera);
    });
  });

  const fire = (instant) => {
    const tl = gsap.timeline();
    fires.forEach((b, i) => {
      const at = 0.2 + i * 0.42;
      tl.to(b, { level: 1, duration: 0.9, ease: "power2.out", onStart: () => ctx.sound.whoosh(i) }, at);
      tl.to(knights[i].state, { boot: 1, duration: 1.1, ease: "power1.in", onStart: () => ctx.sound.servo(i) }, at + 0.35);
    });
    if (instant) tl.progress(1);
    return tl;
  };

  return {
    id: "shrine",
    name: "Shrine",
    length: L,
    steps,
    // the Shrine's trap is no plate but the threshold of the hall itself
    triggers: [{ at: 1, fire, kind: "ward" }],
    walk: { areas: [{ x0: -5, x1: 5, z0, z1 }], solids },
  };
}
