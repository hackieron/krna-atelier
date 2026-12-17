// What the chambers share: carved tablets and slabs that the visitor can click
// to read, a scroll that unrolls, and the tool icons as carving silhouettes.
import * as THREE from "three";
import { carve, ink, loadImage } from "../materials.js";
import { tabletGeometry, slabGeometry } from "../corridor.js";

// Icon keys in data.js -> files in public/icons. Tools without an icon of
// their own are carved as a plain lozenge.
const ICONS = {
  react: "react.svg",
  typescript: "typescript.svg",
  javascript: "javascript.svg",
  expo: "expo.svg",
  reactquery: "react-query-icon.svg",
  maplibre: "maplibre.svg",
  php: "php.svg",
  laravel: "laravel.svg",
  mysql: "mysql.svg",
  postgresql: "postgres.svg",
  redis: "redis.svg",
  git: "git-icon.svg",
  docker: "docker.svg",
  code: "visual-studio-code.svg",
  postman: "postman.svg",
  claude: "claude.svg",
  neon: "neon.svg",
  html5: "html-5.svg",
  css: "css.svg",
  vite: "vitejs.svg",
  clipboard: "ui-clipboard-list.svg",
  brush: "ui-palette.svg",
  wrench: "ui-wrench.svg",
  magnifier: "ui-search-check.svg",
  book: "ui-book-open.svg",
  rocket: "ui-rocket.svg",
};

const cache = new Map();
export function icon(key) {
  const file = ICONS[key];
  if (!file) return Promise.resolve(null);
  if (!cache.has(key)) cache.set(key, loadImage(`${import.meta.env.BASE_URL}icons/${file}`).catch(() => null));
  return cache.get(key);
}

// A carved tablet with a round top. Stands on its foot at `position`.
export async function tablet(ctx, { w, h, px = 1024, draw, id, position, rotation = 0, depth = 0.16 }) {
  const material = await carve(ctx.stone, { w: px, h: Math.round((px * h) / w), draw });
  const geo = tabletGeometry(w, h, depth);
  blankBack(geo, depth);
  const mesh = new THREE.Mesh(geo, [material, ctx.mats.limestone]);
  mesh.position.copy(position);
  mesh.position.z -= depth / 2;
  mesh.rotation.y = rotation;
  ctx.scene.add(mesh);
  if (id) ctx.readable(mesh, id, material);
  return mesh;
}

// A flat carved slab (a lintel or a plaque).
export async function slab(ctx, { w, h, px = 1024, draw, id, position, rotation = 0, depth = 0.14 }) {
  const material = await carve(ctx.stone, { w: px, h: Math.round((px * h) / w), draw });
  const mesh = new THREE.Mesh(slabGeometry(w, h, depth), [
    ctx.mats.limestone, ctx.mats.limestone, ctx.mats.limestone, ctx.mats.limestone, material, ctx.mats.limestone,
  ]);
  mesh.position.copy(position);
  mesh.rotation.y = rotation;
  ctx.scene.add(mesh);
  if (id) ctx.readable(mesh, id, material);
  return mesh;
}

// The back of an extruded tablet shows the stone's margin, not the words
// mirrored.
function blankBack(geo, depth) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const caps = geo.groups[0];
  const index = geo.index;
  for (let k = caps.start; k < caps.start + caps.count; k++) {
    const i = index ? index.getX(k) : k;
    if (pos.getZ(i) < depth / 2) uv.setXY(i, 0.015, 0.015);
  }
  uv.needsUpdate = true;
}

// A scroll: parchment between two wooden rods, hung from a rope. It starts
// rolled up at the ceiling; `drop()` and `unroll()` return GSAP-friendly
// objects to tween (see works.js).
export async function scroll(ctx, { w, h, px = 1024, draw, id, position, rotation = 0, ceiling }) {
  const material = await ink(ctx.stone, { w: px, h: Math.round((px * h) / w), draw });
  const map = material.map;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const group = new THREE.Group();
  group.position.set(position.x, ceiling, position.z);
  group.rotation.y = rotation;
  ctx.scene.add(group);

  // the paper hangs down from the top rod; its geometry bows a little
  const geo = new THREE.PlaneGeometry(w, h, 1, 24).translate(0, -h / 2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getY(i) / h) * Math.PI * 3) * 0.02);
  const paper = new THREE.Mesh(geo, material);
  group.add(paper);
  const rodGeo = new THREE.CylinderGeometry(0.045, 0.045, w + 0.24, 14).rotateZ(Math.PI / 2);
  const top = new THREE.Mesh(rodGeo, ctx.mats.wood);
  group.add(top);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, w + 0.08, 18).rotateZ(Math.PI / 2), ctx.mats.wood);
  group.add(bottom);
  for (const x of [-(w / 2 + 0.16), w / 2 + 0.16]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), ctx.mats.iron);
    knob.position.x = x;
    top.add(knob);
  }
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(0, 0.5, 0), ctx.mats.wood);
  group.add(rope);

  const state = { open: 0, y: ceiling - 0.15 };
  const apply = () => {
    const o = Math.max(0.001, state.open);
    paper.scale.y = o;
    map.repeat.y = o;
    map.offset.y = 1 - o;
    bottom.position.y = -h * o;
    group.position.y = state.y;
    rope.scale.y = Math.max(0.01, ceiling - state.y);
  };
  apply();
  if (id) ctx.readable(paper, id, material);
  return { group, state, apply, target: position.y + h / 2 + 0.2 };
}

// A rune ring laid into a pressure plate, in the chamber's colour. `lead(tl)`
// flares it, sweeps the room with a laser grid, and returns how long that
// takes, so a trap's own moves can start after it.
let runeTex = null;
function runeTexture() {
  if (runeTex) return runeTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.strokeStyle = g.fillStyle = "#fff";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(128, 128, 118, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 3;
  g.beginPath();
  g.arc(128, 128, 92, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.save();
    g.translate(128 + Math.cos(a) * 105, 128 + Math.sin(a) * 105);
    g.rotate(a + Math.PI / 2);
    g.fillRect(-2, -8, 4, 16);
    if (i % 3 === 0) g.fillRect(-7, -2, 14, 4);
    g.restore();
  }
  g.lineWidth = 5;
  g.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    g.lineTo(128 + Math.cos(a) * 60, 128 + Math.sin(a) * 60);
  }
  g.closePath();
  g.stroke();
  g.beginPath();
  g.arc(128, 128, 18, 0, Math.PI * 2);
  g.fill();
  runeTex = new THREE.CanvasTexture(c);
  return runeTex;
}

export function runePlate(ctx, plate, bounds) {
  const colour = new THREE.Color(ctx.colour ?? 0xffffff);
  const mat = new THREE.MeshBasicMaterial({
    map: runeTexture(),
    color: colour.clone().multiplyScalar(1.8),
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.041, 0);
  plate.add(ring);
  return {
    lead(tl, instant) {
      tl.to(mat, { opacity: 1, duration: 0.25, ease: "power2.out" }, 0.15);
      tl.to(mat, { opacity: 0.6, duration: 1.2 }, 0.5);
      if (instant) return 0;
      tl.call(() => ctx.scan(colour, bounds), null, 0.35);
      return 1.9;
    },
  };
}
