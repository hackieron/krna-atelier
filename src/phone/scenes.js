// The atelier's 3D compositions, shared by the live hero (hero.js) and the
// still renders made in art/3d/phone/plates (scripts/render-atelier.cjs).
//
// lineup:   five phones standing in a shallow arc, the hero's window display.
// flatlay:  three phones lying on a linen table, lit from above like a
//           product photograph; the DateMate chapters and the Inventory plate.
// exploded: one phone taken apart into three floating layers (the back, a
//           bronze middle plate, the screen), for the database, API and
//           interface section.
// single:   one phone standing at an angle, for the menu card.
// tiles:    porcelain tiles carrying the logos of the tools I use, for the
//           Technologies section (no phone in it: a second object, so the
//           phone does not carry the whole page).
// staircase: six tiles climbing from Plan to Deploy, for the workflow.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createPhone } from "./dress.js";

const deg = THREE.MathUtils.degToRad;

export function environment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return tex;
}

// A fine linen weave drawn on a canvas, used as the table's bump and colour
// variation so the ground reads as cloth, not flat paint. Seeded, so every
// render is the same.
function linenTexture(tone) {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = tone;
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < size; i += 2) {
    g.fillStyle = `rgba(0,0,0,${0.025 + rand() * 0.035})`;
    g.fillRect(0, i, size, 1);
    g.fillStyle = `rgba(255,255,255,${0.02 + rand() * 0.03})`;
    g.fillRect(i, 0, 1, size);
  }
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(60,40,20,${rand() * 0.05})`;
    g.fillRect(rand() * size, rand() * size, 1 + rand() * 6, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

function table(tone) {
  const map = linenTexture(tone);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({ map, roughness: 0.96, metalness: 0, envMapIntensity: 0.12 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

// A soft, blurred shadow the phone's shape and a little larger, laid on the
// table under it: the contact shadow a flat-lay photograph has and a shadow
// map this soft cannot give.
let shadowTex = null;
function contactShadow(width = 1.0, height = 2.05, softness = 0.22, opacity = 0.55) {
  if (!shadowTex) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 448;
    const g = c.getContext("2d");
    g.filter = "blur(18px)";
    g.fillStyle = "#000";
    g.beginPath();
    g.roundRect(44, 44, 168, 360, 30);
    g.fill();
    shadowTex = new THREE.CanvasTexture(c);
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width * (1 + softness * 2.2), height * (1 + softness)),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false, color: "#2a1c10" }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}

// A soft pool of warm light from above left, the way a jeweller lights a
// window, with a cool, quiet fill so the bronze keeps its colour.
function studio(scene, { target = new THREE.Vector3(), spread = 4 } = {}) {
  const key = new THREE.SpotLight("#fff1dc", 190, 0, deg(30), 0.9, 1.6);
  key.position.set(-5, 11, 6);
  key.target.position.copy(target);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 8;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 4;
  key.shadow.camera.far = 30;
  scene.add(key, key.target);
  const fill = new THREE.HemisphereLight("#fff6ea", "#3a2e24", 0.32);
  scene.add(fill);
  const rim = new THREE.DirectionalLight("#ffe3b8", 1.1);
  rim.position.set(spread, 5, -6);
  scene.add(rim);
}

// The hero: phones in a shallow arc, each turned a little towards the
// camera, the middle one forward. Returns the phones so the hero can sway
// them, and the width of the row for lineupCamera.
export const LINEUP_STEP = 1.32;
export function lineup(scene, textures) {
  const phones = [];
  const n = textures.length;
  textures.forEach((screen, i) => {
    const phone = createPhone({ screen, finish: "bronze" });
    const t = n > 1 ? i / (n - 1) - 0.5 : 0; // -0.5 .. 0.5
    const x = t * (n - 1) * LINEUP_STEP;
    const z = -Math.abs(t) * 2.4 + (t === 0 ? 0.35 : 0);
    phone.position.set(x, 0, z);
    phone.rotation.set(deg(-3), -t * deg(52), 0);
    phone.userData.rest = { x, y: 0, z, ry: phone.rotation.y, phase: i * 1.3 };
    scene.add(phone);
    phones.push(phone);
    // A soft shadow on the (unseen) shelf under each phone.
    const shade = contactShadow(1.1, 0.42, 0.25, 0.3);
    shade.position.set(x, -1.06, z + 0.05);
    shade.rotation.z = t * deg(52);
    phone.userData.shade = shade;
    scene.add(shade);
  });
  const key = new THREE.DirectionalLight("#fff1dc", 2.4);
  key.position.set(-4, 6, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#ffd9a6", 1.8);
  rim.position.set(5, 3, -5);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight("#ffe7c4", 1.2);
  rim2.position.set(-6, 2, -4);
  scene.add(rim2);
  scene.add(new THREE.HemisphereLight("#fff8ee", "#4a3a2c", 0.7));
  return phones;
}

// Frame the row so it spans about 86% of the stage's width, and never lets
// a phone take more than about three quarters of its height.
export function lineupCamera(camera, aspect, count) {
  camera.fov = 22;
  camera.aspect = aspect;
  const half = Math.tan(deg(camera.fov) / 2);
  const width = ((count - 1) * LINEUP_STEP + 0.9) / 0.9;
  const byWidth = width / 2 / (half * aspect);
  const byHeight = (2.05 * 1.3) / 2 / half;
  const d = Math.max(byWidth, byHeight);
  camera.position.set(0, 0.5, d);
  camera.lookAt(0, -0.12, -0.5);
  camera.updateProjectionMatrix();
}

// Three phones on the table. `variant` picks the arrangement so the four
// DateMate chapters never repeat one picture: "row" (side by side,
// staggered), "fan" (opened like a hand of cards), "step" (a diagonal) and
// "loose" (as if just put down); "column" packs them for a tall frame.
export function flatlay(scene, textures, { variant = "row", tone = "#e4dccd", finish = "bronze" } = {}) {
  scene.add(table(tone));
  const poses = {
    row: [
      [-1.45, 0.35, 6],
      [0, -0.25, -2],
      [1.45, 0.3, 4],
    ],
    fan: [
      [-1.25, 0.25, 16],
      [0, -0.05, 0],
      [1.25, 0.25, -16],
    ],
    step: [
      [-1.6, -0.55, -8],
      [0, 0.05, -8],
      [1.6, 0.65, -8],
    ],
    loose: [
      [-1.5, 0.1, 11],
      [0.05, -0.35, -5],
      [1.6, 0.2, 7],
    ],
    // a tall frame's arrangement: close together, stepping down the frame
    column: [
      [-1.08, -0.85, 9],
      [0.02, 0.05, -4],
      [1.1, 0.95, 7],
    ],
  }[variant];
  const phones = textures.map((screen, i) => {
    const phone = createPhone({ screen, finish });
    const [x, z, yaw] = poses[i % poses.length];
    // Lying on its back, screen up (its face, +Z, turned to +Y; its top
    // away from the camera), then turned on the table by `yaw`.
    phone.rotation.set(-Math.PI / 2, deg(yaw), 0, "YXZ");
    phone.position.set(x, 0.0425 + 0.001, z);
    scene.add(phone);
    const shade = contactShadow();
    shade.rotation.z = deg(yaw);
    shade.position.set(x + 0.04, 0.002, z + 0.03);
    scene.add(shade);
    return phone;
  });
  studio(scene, { target: new THREE.Vector3(0, 0, 0) });
  return phones;
}

export function flatlayCamera(camera, aspect) {
  camera.fov = 24;
  camera.aspect = aspect;
  // Higher and steeper on a tall frame so the three phones stay inside it.
  const steep = aspect < 1.2;
  camera.position.set(0, steep ? 11.2 : 6.1, steep ? 4.7 : 4.3);
  camera.lookAt(0, 0, 0.15);
  camera.updateProjectionMatrix();
}

// One phone apart in three layers floating over the table: the back with
// its band (the database at the bottom), a bronze middle plate (the API) and
// the lit screen (the interface).
export function exploded(scene, screen, { tone = "#ddd3c2" } = {}) {
  scene.add(table(tone));
  const group = new THREE.Group();
  const phone = createPhone({ screen, finish: "bronze" });
  group.add(phone);
  let screenNode = null;
  phone.traverse((o) => {
    if (o.isMesh && o.userData.sculptComponent?.id === "screen") screenNode = o.parent;
  });
  const gap = 0.5;
  if (screenNode) {
    screenNode.position.z += gap * 2;
    // The middle plate: the screen's own outline, thicker, in brushed bronze.
    const screenMesh = screenNode.children.find((c) => c.isMesh);
    const { shapes } = screenMesh.geometry.parameters;
    const plate = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shapes, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelOffset: -0.008,
        bevelSegments: 3,
      }),
      new THREE.MeshPhysicalMaterial({ color: "#c2a77c", metalness: 1, roughness: 0.42, clearcoat: 0.2 }),
    );
    plate.castShadow = true;
    plate.receiveShadow = true;
    plate.position.set(0, 0, screenNode.position.z - gap);
    screenNode.parent.add(plate);
  }
  // Tip the stack so it lies along the table, face up, and lift it so the
  // layers float with their shadows below.
  group.rotation.set(-Math.PI / 2, 0, deg(-24));
  group.position.set(0, 0.55, 0);
  scene.add(group);
  const shade = contactShadow(1.0, 2.05, 0.5, 0.42);
  shade.rotation.z = deg(-24);
  shade.position.set(0.18, 0.002, 0.12);
  scene.add(shade);
  studio(scene, { target: new THREE.Vector3(0, 0.6, 0), spread: 3 });
  return group;
}

export function explodedCamera(camera, aspect) {
  camera.fov = 26;
  camera.aspect = aspect;
  // Portrait plates sit in a tall column beside the text: closer in, so the
  // three layers fill most of its width.
  if (aspect < 1) camera.position.set(3.45, 4.95, 5.3);
  else camera.position.set(3.9, 5.6, 5.9);
  camera.lookAt(0, 0.95, 0);
  camera.updateProjectionMatrix();
}

// One phone standing on the table, turned a little, for the menu card.
export function single(scene, screen, { tone = "#2a2420" } = {}) {
  scene.add(table(tone));
  const phone = createPhone({ screen, finish: "champagne" });
  phone.rotation.set(deg(-8), deg(-22), 0);
  phone.position.set(0, 1.04, 0);
  scene.add(phone);
  const shade = contactShadow(1.0, 0.5, 0.3, 0.6);
  shade.position.set(0.1, 0.002, -0.05);
  scene.add(shade);
  studio(scene, { target: new THREE.Vector3(0, 1, 0), spread: 3 });
  return phone;
}

export function singleCamera(camera, aspect) {
  camera.fov = 24;
  camera.aspect = aspect;
  camera.position.set(0.5, 2.6, 6.4);
  camera.lookAt(0, 0.9, 0);
  camera.updateProjectionMatrix();
}

// Technologies: porcelain tiles on the linen table, each carrying a real
// logo (the kit's icon files), in two loose rows, a few lifted or turned as
// if set down by hand. `images` are the loaded SVG logos.
export async function tiles(scene, images, { tone = "#e6ddcd", cols = 8 } = {}) {
  const { RoundedBoxGeometry } = await import("three/examples/jsm/geometries/RoundedBoxGeometry.js");
  scene.add(table(tone));
  const porcelain = new THREE.MeshPhysicalMaterial({
    color: "#f6f1e8",
    roughness: 0.32,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
    sheen: 0.2,
  });
  const bronze = new THREE.MeshPhysicalMaterial({ color: "#a8865a", metalness: 1, roughness: 0.28 });
  const body = new RoundedBoxGeometry(1, 0.22, 1, 4, 0.12);
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rows = Math.ceil(images.length / cols);
  images.forEach((img, i) => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    const k = Math.min(300 / img.width, 300 / img.height);
    g.drawImage(img, 256 - (img.width * k) / 2, 256 - (img.height * k) / 2, img.width * k, img.height * k);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const tile = new THREE.Group();
    const block = new THREE.Mesh(body, i % 7 === 3 ? bronze : porcelain);
    block.castShadow = true;
    block.receiveShadow = true;
    tile.add(block);
    {
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(0.86, 0.86),
        // Printed, not lit: the logo keeps its own colours under the tone mapping.
        new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, color: "#ece7de", polygonOffset: true, polygonOffsetFactor: -2 }),
      );
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.111;
      tile.add(face);
    }
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = (col - (cols - 1) / 2) * 1.32 + (row % 2 ? 0.24 : -0.24) + (rand() - 0.5) * 0.12;
    const z = (row - (rows - 1) / 2) * 1.34 + (rand() - 0.5) * 0.14;
    tile.position.set(x, 0.11, z);
    tile.rotation.y = (rand() - 0.5) * 0.32;
    scene.add(tile);
    const shade = contactShadow(1.15, 1.15, 0.2, 0.32);
    shade.position.set(x + 0.05, 0.002, z + 0.04);
    shade.rotation.z = tile.rotation.y;
    scene.add(shade);
  });
  studio(scene, { target: new THREE.Vector3(0, 0, 0), spread: 5 });
}

export function tilesCamera(camera, aspect) {
  camera.fov = 22;
  camera.aspect = aspect;
  if (aspect < 0.9) {
    // a portrait frame (four rows of four): steeper, so the grid fills it
    camera.position.set(0, 20.5, 10.4);
    camera.lookAt(0, -0.2, 0.3);
  } else if (aspect < 1.5) {
    // a squarer frame (four rows of four): from higher up, so the grid fills it
    camera.position.set(0, 13.8, 9.6);
    camera.lookAt(0, -0.2, 0.35);
  } else {
    camera.position.set(0, 6.4, 8.1);
    camera.lookAt(0, -0.2, 0.12);
  }
  camera.updateProjectionMatrix();
}

// The workflow: six porcelain tiles climbing a shallow staircase from Plan
// to Deploy, each printed with its step's glyph, the last one bronze.
// `images` are the glyphs (the kit's line icons), drawn here in espresso.
export async function staircase(scene, images, { tone = "#e6ddcd" } = {}) {
  const { RoundedBoxGeometry } = await import("three/examples/jsm/geometries/RoundedBoxGeometry.js");
  scene.add(table(tone));
  const porcelain = new THREE.MeshPhysicalMaterial({ color: "#f6f1e8", roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  const bronze = new THREE.MeshPhysicalMaterial({ color: "#a8865a", metalness: 1, roughness: 0.26 });
  const n = images.length;
  images.forEach((img, i) => {
    const h = 0.3 + i * 0.34;
    const block = new THREE.Mesh(new RoundedBoxGeometry(1, h, 1, 4, 0.1), i === n - 1 ? bronze : porcelain);
    block.castShadow = true;
    block.receiveShadow = true;
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    g.drawImage(img, 136, 136, 240, 240);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = i === n - 1 ? "#2a1f14" : "#3b3128";
    g.fillRect(0, 0, 512, 512);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.86),
      new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, color: "#e9e4da", polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    face.rotation.x = -Math.PI / 2;
    face.position.y = h / 2 + 0.001;
    const tile = new THREE.Group();
    tile.add(block, face);
    // a diagonal climbing away from the camera, left to right
    const x = (i - (n - 1) / 2) * 0.78;
    const z = -(i - (n - 1) / 2) * 0.62;
    tile.position.set(x, h / 2, z);
    tile.rotation.y = deg(-8);
    scene.add(tile);
    const shade = contactShadow(1.2, 1.2, 0.25, 0.34);
    shade.position.set(x + 0.1, 0.002, z + 0.08);
    shade.rotation.z = deg(-8);
    scene.add(shade);
  });
  studio(scene, { target: new THREE.Vector3(0, 0.6, 0), spread: 4 });
}

export function staircaseCamera(camera, aspect) {
  camera.fov = 24;
  camera.aspect = aspect;
  camera.position.set(-3.6, 8.0, 14.6);
  camera.lookAt(-0.1, 0.62, 0.15);
  camera.updateProjectionMatrix();
}
