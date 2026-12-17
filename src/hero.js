// The hero's live lineup: the dressed phones of scenes.js standing in a
// shallow arc, each swaying on its own slow breath, the row turning a few
// degrees towards a fine pointer. It draws into a canvas laid over the
// hero's still (the same composition, rendered by scripts/render-atelier.cjs)
// and fades in once its first frame is ready, so the stage is never empty.
// It sleeps when the hero is off screen or the tab is hidden, and the pause
// button beside it stops it for good.
import * as THREE from "three";
import { screenTexture, loadImage } from "./phone/dress.js";
import { environment, lineup, lineupCamera } from "./phone/scenes.js";
import inventoryItems from "@/assets/shots/inventory/01-my-items.webp";
import inventoryMap from "@/assets/shots/inventory/02-items-map.webp";
import home from "@/assets/shots/datemate/04-home.webp";
import welcome from "@/assets/shots/datemate/01-welcome.webp";
import explore from "@/assets/shots/datemate/07-explore-map.webp";

const WIDE = [inventoryItems, home, welcome, explore, inventoryMap];
const NARROW = [home, welcome, explore];

const PAUSE = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M4 2.5v9M10 2.5v9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M4 2.2v9.6L11.5 7z" fill="currentColor"/></svg>';

export async function mount(stage) {
  const box = () => {
    const r = stage.getBoundingClientRect();
    return { w: Math.max(1, Math.round(r.width)), h: Math.max(1, Math.round(r.height * 0.91)) };
  };
  let { w, h } = box();
  const shots = w / h >= 1.5 ? WIDE : NARROW;

  // The canvas goes into the stage before the renderer asks it for a context, so the
  // context belongs to the product's own frame from its first moment (it stays
  // invisible until the first frame has drawn).
  const canvas = document.createElement("canvas");
  canvas.className = "atelier-live";
  canvas.setAttribute("aria-hidden", "true");
  stage.append(canvas);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    canvas.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = environment(renderer);
  scene.environmentIntensity = 0.85;
  const camera = new THREE.PerspectiveCamera(22, w / h, 0.1, 100);

  const images = await Promise.all(shots.map(loadImage));
  const phones = lineup(scene, images.map((img) => screenTexture(img, renderer)));
  const row = new THREE.Group();
  phones.forEach((p) => row.add(p));
  scene.add(row);
  lineupCamera(camera, w / h, phones.length);

  // The pause button: the scene moves for as long as the page is open.
  const button = document.createElement("button");
  button.type = "button";
  button.className = "atelier-pause";
  button.setAttribute("aria-label", "Pause the phones");
  button.innerHTML = PAUSE;
  stage.append(button);

  let paused = false;
  let visible = true;
  let raf = 0;
  const fine = matchMedia("(pointer: fine)").matches;
  const aim = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  const clock = new THREE.Timer();

  const frame = () => {
    clock.update();
    const t = clock.getElapsed();
    look.x += (aim.x - look.x) * 0.04;
    look.y += (aim.y - look.y) * 0.04;
    row.rotation.y = look.x * 0.07;
    row.rotation.x = look.y * 0.03;
    for (const p of phones) {
      const r = p.userData.rest;
      p.position.y = r.y + Math.sin(t * 0.55 + r.phase) * 0.045;
      p.rotation.y = r.ry + Math.sin(t * 0.32 + r.phase) * 0.05;
      p.userData.shade.material.opacity = 0.3 - Math.sin(t * 0.55 + r.phase) * 0.04;
    }
    renderer.render(scene, camera);
  };
  const loop = () => {
    frame();
    raf = requestAnimationFrame(loop);
  };
  const run = () => {
    cancelAnimationFrame(raf);
    if (!paused && visible && !document.hidden) {
      clock.reset();
      raf = requestAnimationFrame(loop);
    }
  };

  // Only take over from the still once a frame has really drawn: if a
  // strict GPU refused a shader, the canvas is empty and the still stays.
  frame();
  const gl = renderer.getContext();
  const px = new Uint8Array(4 * 25);
  gl.readPixels(Math.round(canvas.width / 2) - 2, Math.round(canvas.height / 2) - 2, 5, 5, gl.RGBA, gl.UNSIGNED_BYTE, px);
  if (!px.some((v, i) => i % 4 === 3 && v > 0)) {
    canvas.remove();
    button.remove();
    renderer.dispose();
    return;
  }
  stage.classList.add("is-live");
  // Once the fade is over the still is gone for good, not hidden under it.
  const poster = stage.querySelector("img.is-cutout");
  setTimeout(() => poster && (poster.hidden = true), 1000);
  run();

  button.addEventListener("click", () => {
    paused = !paused;
    button.innerHTML = paused ? PLAY : PAUSE;
    button.setAttribute("aria-label", paused ? "Play the phones" : "Pause the phones");
    run();
  });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    run();
  }).observe(stage);
  document.addEventListener("visibilitychange", run);
  if (fine) {
    addEventListener(
      "pointermove",
      (e) => {
        aim.x = (e.clientX / innerWidth) * 2 - 1;
        aim.y = (e.clientY / innerHeight) * 2 - 1;
      },
      { passive: true },
    );
  }
  new ResizeObserver(() => {
    ({ w, h } = box());
    renderer.setSize(w, h, false);
    lineupCamera(camera, w / h, phones.length);
    if (paused || !visible) frame();
  }).observe(stage);
}
