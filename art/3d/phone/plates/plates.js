// Still renders of the dressed phone for the atelier page: the DateMate
// chapter plates, the Inventory plate, the exploded stack, the menu card and
// the hero's poster. Dev only, driven by scripts/render-atelier.cjs, which
// opens this page on the Vite dev server and saves the canvas.
//
// URL params: kind (lineup|flatlay|exploded|single|tiles|staircase), icons (comma
// list of icon files in public/icons, for tiles and staircase), shots (comma list of
// <project>/<file> under src/assets/shots, without .webp), w, h, scale
// (pixel ratio, 2 for a supersampled render), variant and tone for flatlay,
// bg=none for a transparent render (the poster).
import * as THREE from "three";
import { screenTexture, loadImage } from "../../../../src/phone/dress.js";
import * as S from "../../../../src/phone/scenes.js";

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 1600);
const h = Number(q.get("h") ?? 1000);
const scale = Number(q.get("scale") ?? 1);
const kind = q.get("kind") ?? "flatlay";
const transparent = q.get("bg") === "none";

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparent, preserveDrawingBuffer: true });
renderer.setPixelRatio(scale);
renderer.setSize(w, h);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = Number(q.get("exposure") ?? 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
if (transparent) renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = S.environment(renderer);
scene.environmentIntensity = 0.85;
const camera = new THREE.PerspectiveCamera(24, w / h, 0.1, 200);

const base = import.meta.env.BASE_URL;
const shots = (q.get("shots") ?? "").split(",").filter(Boolean);
const images = await Promise.all(shots.map((s) => loadImage(`${base}src/assets/shots/${s}.webp`)));
const textures = images.map((img) => screenTexture(img, renderer));
const logos = await Promise.all(
  (q.get("icons") ?? "").split(",").filter(Boolean).map((id) => loadImage(`${base}icons/${id}.svg`)),
);

if (kind === "lineup") {
  S.lineup(scene, textures);
  S.lineupCamera(camera, w / h, textures.length);
} else if (kind === "exploded") {
  S.exploded(scene, textures[0], { tone: q.get("tone") ?? undefined });
  S.explodedCamera(camera, w / h);
} else if (kind === "tiles") {
  await S.tiles(scene, logos, { tone: q.get("tone") ?? undefined, cols: Number(q.get("cols") ?? 8) });
  S.tilesCamera(camera, w / h);
} else if (kind === "staircase") {
  await S.staircase(scene, logos, { tone: q.get("tone") ?? undefined });
  S.staircaseCamera(camera, w / h);
} else if (kind === "single") {
  S.single(scene, textures[0], { tone: q.get("tone") ?? undefined });
  S.singleCamera(camera, w / h);
} else {
  S.flatlay(scene, textures, { variant: q.get("variant") ?? "row", tone: q.get("tone") ?? undefined });
  S.flatlayCamera(camera, w / h);
}

// The table runs out before the horizon: fade it into its own tone.
if (!transparent) {
  const tone = new THREE.Color(q.get("tone") ?? (kind === "single" ? "#2a2420" : kind === "exploded" ? "#ddd3c2" : "#e4dccd"));
  scene.background = tone.clone().multiplyScalar(0.92);
  const d = camera.position.length();
  scene.fog = new THREE.Fog(scene.background, d + 6, d + 24);
}
renderer.render(scene, camera);
window.__PLATE_READY__ = true;
