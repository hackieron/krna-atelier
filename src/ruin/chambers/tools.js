// The Armoury of Tools: the stack. The third plate brings three carved
// pillars grinding up out of the floor, one for each layer of the stack
// (database, API, interface), each with its tools' marks inlaid in gold. A
// slab on the wall beyond lists the rest of the kit by trade.
import * as THREE from "three";
import gsap from "gsap";
import { stackLayers, skillGroups } from "@/data.js";
import { carve, inlayIcon, FONT_TITLE, FONT_BODY, CARVE, GILT } from "../materials.js";
import { icon, slab, runePlate } from "./shared.js";

const R = 0.62;
const H = 3.9;

async function pillarMaterial(ctx, layer) {
  const imgs = await Promise.all(layer.tools.map((tool) => icon(tool.icon)));
  return carve(ctx.stone, {
    w: 2048,
    h: Math.round((2048 * H) / (Math.PI * 2 * R)),
    draw: (t, g, inlay) => {
      t.mx = Math.round(t.w * 0.355);
      t.space(t.h * 0.05);
      t.text(layer.word.toUpperCase(), 104, { family: FONT_TITLE, weight: 700, colour: GILT, track: 6, gap: 0.1 });
      t.rule({ width: 0.8 });
      t.text(layer.detail, 46, { lead: 1.25, gap: 0.9 });
      const colW = t.inner / 2;
      const size = 120;
      const rowH = 250;
      layer.tools.forEach((tool, i) => {
        const cx = t.mx + colW * (i % 2) + colW / 2;
        const y = t.y + Math.floor(i / 2) * rowH;
        const img = imgs[i];
        if (img) inlayIcon(g, inlay, img, cx - size / 2, y, size);
        else {
          g.fillStyle = GILT;
          g.beginPath();
          g.moveTo(cx, y + 10);
          g.lineTo(cx + 50, y + 60);
          g.lineTo(cx, y + 110);
          g.lineTo(cx - 50, y + 60);
          g.fill();
        }
        g.fillStyle = CARVE;
        g.textAlign = "center";
        g.font = `500 38px "${FONT_TITLE}", Georgia, serif`;
        g.fillText(tool.name.toUpperCase(), cx, y + size + 64);
      });
    },
  });
}

export async function build(ctx, z0) {
  const { kit, mats } = ctx;
  const L = 14;
  const z1 = z0 - L;
  kit.floor(-5.5, 5.5, z1, z0);
  kit.ceiling(-5.5, 5.5, z1, z0, 6);
  kit.wallZ(-5.5, z1, z0, 0, 6, 1);
  kit.wallZ(5.5, z1, z0, 0, 6, -1);
  kit.doorWall(z0, -5.5, 5.5, 6, -1);
  kit.doorWall(z1, -5.5, 5.5, 6, 1);
  kit.sconce(5.5, 2.8, z0 - 4, -Math.PI / 2);
  kit.sconce(-5.5, 2.8, z0 - 4, Math.PI / 2);
  kit.sconce(5.5, 2.8, z1 + 3, -Math.PI / 2);
  kit.rubble(4.3, z1 + 1.4, 10, 0.7, 31);

  const zp = z0 - 2.6;
  const plate = kit.block(0, 0.03, zp, 1.3, 0.08, 1.3, mats.limestone);
  plate.matrixAutoUpdate = true;
  kit.block(0, 0.005, zp, 1.5, 0.01, 1.5, mats.iron);
  const rune = runePlate(ctx, plate, { x0: -5.5, x1: 5.5, z0: z0 - 0.3, z1: z1 + 0.3, h: 6 });

  const zc = z0 - 7.2;
  const xs = [-3.3, 0, 3.3];
  const pillars = [];
  for (const [i, layer] of stackLayers.slice(0, 3).entries()) {
    const material = await pillarMaterial(ctx, layer);
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 48, 1, true), material);
    shaft.rotation.y = Math.PI;
    shaft.position.y = H / 2;
    g.add(shaft);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.2, R * 1.05, 0.3, 32), mats.limestone);
    cap.position.y = H + 0.15;
    g.add(cap);
    g.position.set(xs[i], -H - 0.4, zc);
    ctx.scene.add(g);
    ctx.readable(shaft, `read-stack-${i}`, material);
    pillars.push(g);
    // the socket in the floor the pillar rises out of
    kit.block(xs[i], 0.004, zc, R * 2.6, 0.01, R * 2.6, mats.iron);
  }

  const zs = z0 - 11;
  await slab(ctx, {
    w: 3.6,
    h: 2.2,
    px: 1500,
    id: "read-skills",
    position: new THREE.Vector3(-5.42, 1.95, zs),
    rotation: Math.PI / 2,
    draw: (t, g) => {
      t.space(t.h * 0.04);
      t.text("THE TOOLS OF THE TRADE", 70, { family: FONT_TITLE, weight: 700, colour: GILT, track: 6, gap: 0.1 });
      t.rule({ width: 0.4 });
      const top = t.y + 10;
      const colW = t.inner / skillGroups.length;
      skillGroups.forEach((group, i) => {
        const cx = t.mx + colW * i + colW / 2;
        g.textAlign = "center";
        g.fillStyle = GILT;
        g.font = `700 46px "${FONT_TITLE}", Georgia, serif`;
        g.fillText(group.title.toUpperCase(), cx, top + 50);
        g.fillStyle = CARVE;
        g.font = `600 44px "${FONT_BODY}", Georgia, serif`;
        group.items.forEach((item, k) => g.fillText(item.name, cx, top + 130 + k * 64));
      });
    },
  });

  const fire = (instant) => {
    const tl = gsap.timeline();
    tl.to(plate.position, { y: -0.015, duration: 0.18, ease: "power2.in", onStart: () => ctx.sound.click() });
    const D = rune.lead(tl, instant);
    tl.call(() => {
      ctx.shake(1.1, 3.2);
      ctx.sound.rumble(3.4);
      ctx.sound.grind(3.0);
      for (const x of xs) ctx.burst(new THREE.Vector3(x, 0, zc), { spread: 1.8, height: 5.9, count: 150 });
    }, null, D + 0.4);
    pillars.forEach((p, i) => tl.to(p.position, { y: 0, duration: 2.6, ease: "power2.out" }, D + 0.5 + i * 0.3));
    if (instant) tl.progress(1);
    return tl;
  };

  return {
    id: "tools",
    name: "Tools",
    length: L,
    steps: [
      { x: 0, z: z0 - 1.2, hint: "The floor gives a little here" },
      { x: 0, z: zp + 0.05, pitch: 4, trap: true },
      { x: -3.3, z: zc + 3.3, pitch: 5, hint: "Click a pillar to read it" },
      { x: 0, z: zc + 3.3, pitch: 5 },
      { x: 3.3, z: zc + 3.3, pitch: 5 },
      { x: 1.65, z: zc - 1.6, yaw: 35 },
      { x: -2.3, z: zs, yaw: 90, hint: "The rest of the kit, by trade" },
      { x: 0, z: z1 + 1.2 },
    ],
    triggers: [{ at: 1, fire, kind: "plate" }],
    walk: {
      areas: [{ x0: -5.5, x1: 5.5, z0, z1 }],
      solids: [
        // the pillars only stand in the way once they are out of the floor
        ...pillars.map((g, i) => ({ x: xs[i], z: zc, r: R * 1.2, on: () => g.position.y > -3.6, kind: "stack", colour: ctx.colour })),
        { x: 4.3, z: z1 + 1.4, r: 0.6, kind: "rubble" },
      ],
    },
  };
}
