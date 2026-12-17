// The page's background: a scatter of small bronze, champagne, espresso and
// pearl objects that live in the page's quiet corners (beside the hero's
// lineup, under About's figures, above the DateMate chapters, in Stack's empty
// lower half) and at its edges, where they peek out from behind the pictures.
// One WebGL renderer draws the scene off the page at the size of the
// screen. Every section (and the footer) holds a 2D canvas as its background
// layer (the kit's canvas.layer, under its .wrap), and each frame the part of
// the drawing that lies over a section is copied into that section's layer.
// The field reads as one space, while each layer stays inside its own
// section. Each object is pinned to a
// spot in its section and scrolls with it, a little faster or slower than the
// page by its depth, so the scatter reads as layers of space. The pointer
// pushes an object away when it comes close and tilts the whole field, and
// a fast scroll spins it. One of them, under About, is a drop of liquid metal
// whose surface ripples on its own.
//
// main.js loads this only when motion is allowed, WebGL 2 exists and the
// screen is 768px or wider. Three.js
// is shared with the hero's chunk, so it is downloaded once. The canvas draws
// nothing while the tab is hidden.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Where each object lives: its section, its centre as fractions of the
// viewport's width and the section's height, its size in CSS pixels at
// 1440px wide, what it is made of, and its depth (1 scrolls with the page,
// below 1 lags behind it, above 1 runs ahead). `wide` marks one that sits in
// the content area on a desktop and stays out of the way below 1024px.
const PLAN = [
  { at: "hero", x: 0.07, y: 0.74, size: 130, kind: "torus", skin: "bronze", depth: 0.85 },
  { at: "hero", x: 0.94, y: 0.8, size: 92, kind: "gem", skin: "champagne", depth: 1.15 },
  { at: "hero", x: 0.55, y: 0.13, size: 46, kind: "sphere", skin: "pearl", depth: 0.7, wide: true },
  { at: "about", x: 0.3, y: 0.76, size: 190, kind: "blob", skin: "chrome", depth: 0.92, wide: true },
  { at: "about", x: 0.985, y: 0.14, size: 80, kind: "capsule", skin: "espresso", depth: 1.2 },
  { at: "work", x: 0.76, y: 0.17, size: 120, kind: "knot", skin: "bronze", depth: 0.88, wide: true },
  { at: "work", x: 0.015, y: 0.9, size: 64, kind: "sphere", skin: "champagne", depth: 1.1 },
  { at: "inventory", x: 0.975, y: 0.86, size: 96, kind: "box", skin: "champagne", depth: 1.18 },
  { at: "inventory", x: 0.02, y: 0.12, size: 54, kind: "gem", skin: "bronze", depth: 0.8 },
  { at: "workflow", x: 0.015, y: 0.55, size: 84, kind: "torus", skin: "pearl", depth: 1.12 },
  { at: "stack", x: 0.33, y: 0.78, size: 150, kind: "box", skin: "bronze", depth: 0.9, wide: true },
  { at: "stack", x: 0.2, y: 0.9, size: 48, kind: "sphere", skin: "pearl", depth: 1.25, wide: true },
  { at: "skills", x: 0.975, y: 0.16, size: 80, kind: "gem", skin: "champagne", depth: 0.86 },
  { at: "skills", x: 0.4, y: 0.94, size: 60, kind: "capsule", skin: "bronze", depth: 1.15, wide: true },
];

const SKINS = {
  bronze: () => new THREE.MeshPhysicalMaterial({ color: 0xa07a4a, metalness: 1, roughness: 0.26, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  champagne: () => new THREE.MeshPhysicalMaterial({ color: 0xe1c9a2, metalness: 1, roughness: 0.18 }),
  chrome: () => new THREE.MeshPhysicalMaterial({ color: 0xd8c3a0, metalness: 1, roughness: 0.06 }),
  espresso: () => new THREE.MeshPhysicalMaterial({ color: 0x2a221c, metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }),
  pearl: () => new THREE.MeshPhysicalMaterial({ color: 0xf6f0e6, metalness: 0, roughness: 0.16, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, sheen: 1, sheenColor: 0xd9b98a }),
};

// Every shape fits a unit sphere, so `size` is its diameter on screen.
const SHAPES = {
  torus: () => new THREE.TorusGeometry(0.66, 0.26, 48, 128),
  gem: () => new THREE.IcosahedronGeometry(0.9, 0),
  sphere: () => new THREE.SphereGeometry(0.85, 64, 48),
  capsule: () => new THREE.CapsuleGeometry(0.34, 0.9, 12, 32),
  knot: () => new THREE.TorusKnotGeometry(0.56, 0.18, 220, 32),
  box: () => new RoundedBoxGeometry(1.15, 1.15, 1.15, 6, 0.22),
  blob: () => new THREE.SphereGeometry(0.85, 128, 96),
};

export function mount() {
  const canvas = document.createElement("canvas");
  const layers = [...document.querySelectorAll("main > section, footer.closing")].map((sec) => {
    const c = document.createElement("canvas");
    c.className = "layer atelier-layer";
    c.setAttribute("aria-hidden", "true");
    sec.prepend(c);
    return { sec, c, ctx: c.getContext("2d"), last: null };
  });
  if (!layers.length) return;
  // Each layer keeps one backing pixel per CSS pixel, which is plenty for
  // soft metal and keeps the memory of nine full-section canvases small.
  const sizeLayers = () => {
    for (const L of layers) {
      L.c.width = L.sec.offsetWidth;
      L.c.height = L.sec.offsetHeight;
      L.last = null;
    }
  };
  const copy = (w, h) => {
    const pr = renderer.getPixelRatio();
    for (const L of layers) {
      if (L.last) L.ctx.clearRect(0, L.last[0] - 1, L.c.width, L.last[1] + 2);
      L.last = null;
      const r = L.sec.getBoundingClientRect();
      const top = Math.max(0, r.top);
      const bottom = Math.min(h, r.bottom);
      if (bottom <= top) continue;
      const y = top - r.top;
      L.ctx.drawImage(canvas, 0, top * pr, w * pr, (bottom - top) * pr, 0, y, L.c.width, bottom - top);
      L.last = [y, bottom - top];
    }
  };

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  const key = new THREE.DirectionalLight(0xfff1dc, 1.4);
  key.position.set(-4, 6, 8);
  scene.add(key);

  // A narrow lens from far away, so a pixel measures the same at every depth
  // and the objects keep their places on the page.
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 120);
  camera.position.z = 50;
  let worldPerPx = 1;

  const field = new THREE.Group();
  scene.add(field);
  const sections = new Map([...document.querySelectorAll("main > section, footer")].map((s) => [s.classList.contains("hero") ? "hero" : s.id, s]));

  const items = PLAN.filter((p) => sections.has(p.at)).map((p, i) => {
    const mesh = new THREE.Mesh(SHAPES[p.kind](), SKINS[p.skin]());
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    field.add(mesh);
    const base = p.kind === "blob" ? Float32Array.from(mesh.geometry.attributes.position.array) : null;
    return { ...p, mesh, base, seed: i * 1.7, spin: new THREE.Vector3(0.12 + Math.random() * 0.2, 0.18 + Math.random() * 0.25, 0), push: { x: 0, y: 0, vx: 0, vy: 0 }, docY: 0, px: 0 };
  });

  // Each object's place on the page in CSS pixels, measured again whenever
  // the layout changes.
  const measure = () => {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    sizeLayers();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    worldPerPx = (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / h;
    const scale = Math.min(1, Math.max(0.55, w / 1440));
    for (const it of items) {
      const s = sections.get(it.at);
      it.docY = s.offsetTop + it.y * s.offsetHeight;
      it.px = it.size * scale;
      it.shown = w >= 1024 || !it.wide;
      // the shapes are about 1.75 units across
      it.mesh.scale.setScalar((it.px * worldPerPx) / 1.75);
    }
  };
  measure();
  new ResizeObserver(measure).observe(document.body);

  // The pointer, in CSS pixels, and a smoothed copy that tilts the field.
  const pointer = { x: -1e4, y: -1e4, nx: 0, ny: 0 };
  addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.nx = e.clientX / innerWidth - 0.5;
    pointer.ny = e.clientY / innerHeight - 0.5;
  }, { passive: true });
  const tilt = { x: 0, y: 0 };

  let lastScroll = scrollY;
  let spinBoost = 0;
  const clock = new THREE.Clock();

  const ripple = (it, t) => {
    const pos = it.mesh.geometry.attributes.position;
    const a = pos.array;
    const b = it.base;
    for (let i = 0; i < a.length; i += 3) {
      const x = b[i], y = b[i + 1], z = b[i + 2];
      const n =
        0.07 * Math.sin(3.1 * x + t * 1.3) +
        0.06 * Math.sin(3.7 * y + t * 1.7 + 1.2) +
        0.05 * Math.sin(4.3 * z + t * 1.1 + 2.4) +
        0.03 * Math.sin(7 * (x + y) + t * 2.3);
      const k = 1 + n;
      a[i] = x * k; a[i + 1] = y * k; a[i + 2] = z * k;
    }
    pos.needsUpdate = true;
    it.mesh.geometry.computeVertexNormals();
  };

  const frame = () => {
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const w = innerWidth;
    const h = innerHeight;

    const sy = scrollY;
    spinBoost = Math.min(spinBoost * 0.92 + Math.abs(sy - lastScroll) * 0.004, 4);
    lastScroll = sy;

    tilt.x += (pointer.ny * 0.05 - tilt.x) * 0.05;
    tilt.y += (pointer.nx * 0.08 - tilt.y) * 0.05;
    field.rotation.x = tilt.x;
    field.rotation.y = tilt.y;

    for (const it of items) {
      it.mesh.visible = false;
      if (!it.shown) continue;
      // Where it sits on screen: its spot, drifting by its depth around the
      // moment its section is centred, and bobbing gently.
      const centred = it.docY - h / 2;
      const screenY = it.docY - sy - (sy - centred) * (it.depth - 1) + Math.sin(t * 0.8 + it.seed) * 8;
      const screenX = it.x * w + Math.cos(t * 0.6 + it.seed) * 6;
      const off = screenY < -it.px * 2 || screenY > h + it.px * 2;
      if (off) continue;
      it.mesh.visible = true;

      // The pointer pushes it away on a spring.
      const dx = screenX + it.push.x - pointer.x;
      const dy = screenY + it.push.y - pointer.y;
      const reach = it.px * 0.6 + 40;
      const d = Math.hypot(dx, dy);
      if (d < reach && d > 0.01) {
        const f = (1 - d / reach) * 2600;
        it.push.vx += (dx / d) * f * dt;
        it.push.vy += (dy / d) * f * dt;
        it.spin.z = Math.min(it.spin.z + 3 * dt, 2.5);
      }
      it.push.vx += -it.push.x * 40 * dt;
      it.push.vy += -it.push.y * 40 * dt;
      it.push.vx *= 0.88;
      it.push.vy *= 0.88;
      it.push.x += it.push.vx * dt;
      it.push.y += it.push.vy * dt;
      it.spin.z *= 0.96;

      it.mesh.position.set(
        (screenX + it.push.x - w / 2) * worldPerPx,
        -(screenY + it.push.y - h / 2) * worldPerPx,
        (it.depth - 1) * 8,
      );
      const r = dt * (1 + spinBoost + it.spin.z);
      it.mesh.rotation.x += it.spin.x * r;
      it.mesh.rotation.y += it.spin.y * r;
      if (it.base) ripple(it, t);
    }
    renderer.render(scene, camera);
    copy(w, h);
  };
  renderer.setAnimationLoop(frame);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) clock.getDelta(); });
  for (const L of layers) L.c.classList.add("is-live");
}
