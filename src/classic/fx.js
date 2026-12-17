// The classic page's show, loaded only when motion is allowed (main.js).
//
// - It keeps the pixel pictures moving while they are on screen: the
//   torches at the temple door throw embers, the braziers burn, the
//   projectors' crystals bob, the drones' rotors spin, and the stars over
//   the Sky twinkle and gather into words when that chamber's trap goes off.
//   Like the sprites they are, they move at a game's frame rate, not the
//   screen's.
// - It pops up the achievements, the way a game does: a chamber found, a
//   trap sprung, a pillar raised, a knight woken, the stars aligned.
// - A block of text that comes into view is swept once by the drone's scan
//   line, in the chamber's colour.
// The rest of the motion (the headings typing in, the stones dropping, the
// pillars rising, the bars filling, the shake) is CSS, set off by the
// classes main.js gives out.
import { drawSprite, drawThreshold } from "./scenes.js";
import { workflow, stackLayers, experience } from "@/data.js";

const FPS = 24;

export function mount({ scene, sky, sprites }) {
  const skyCanvas = document.querySelector("[data-sky]");
  const visible = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) visible.add(e.target);
      else visible.delete(e.target);
    }
  });
  const moving = sprites.filter((c) => c.dataset.sprite !== "knight");
  [scene, skyCanvas, ...moving].filter(Boolean).forEach((el) => io.observe(el));

  // the embers off the temple's torches, in the scene's own proportions
  const embers = [];
  let torches = null;

  let t = 0;
  let last = performance.now();
  let acc = 0;
  // the step is never below zero (a frame's timestamp can come before the
  // last performance.now()), and the next frame is asked for whatever a
  // frame does, so one bad frame cannot stop the pictures
  let warned = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    acc += dt;
    if (acc >= 1 / FPS && !document.hidden) {
      try {
        draw();
      } catch (e) {
        if (!warned) console.warn("classic: fx frame", e);
        warned = true;
      }
    }
  }
  function draw() {
    const step = acc;
    acc = 0;
    t += step;
    if (scene && visible.has(scene)) {
      if (torches && embers.length < 40 && Math.random() < 0.6) {
        const x = torches.torches[Math.random() < 0.5 ? 0 : 1];
        embers.push({ x: x + (Math.random() - 0.5) * 0.01, y: torches.top, vx: (Math.random() - 0.5) * 0.01, vy: -0.05 - Math.random() * 0.06, life: 1 + Math.random() });
      }
      for (let k = embers.length - 1; k >= 0; k--) {
        const e = embers[k];
        e.x += e.vx * step + Math.sin(t * 3 + k) * 0.0008;
        e.y += e.vy * step;
        e.life -= step * 0.7;
        if (e.life <= 0) embers.splice(k, 1);
      }
      torches = drawThreshold(scene, t, embers);
    }
    if (sky && skyCanvas && visible.has(skyCanvas)) sky.draw(t, step);
    for (const c of moving) if (visible.has(c)) drawSprite(c, t);
  }
  requestAnimationFrame(frame);

  // --- achievements ------------------------------------------------------------

  const box = document.querySelector("[data-toasts]");
  const queue = [];
  let showing = false;
  function toast(kicker, text, colour) {
    if (!box) return;
    // a game shows the latest; one that waited too long is dropped
    if (queue.length > 1) queue.shift();
    queue.push({ kicker, text, colour });
    if (!showing) next();
  }
  function next() {
    const item = queue.shift();
    if (!item) {
      showing = false;
      return;
    }
    showing = true;
    const el = document.createElement("div");
    el.className = "toast";
    if (item.colour) el.style.setProperty("--c", item.colour);
    const k = document.createElement("span");
    k.className = "toast__kicker";
    k.textContent = item.kicker;
    const b = document.createElement("span");
    b.className = "toast__text";
    b.textContent = item.text;
    el.append(k, b);
    box.append(el);
    setTimeout(() => el.classList.add("is-out"), 1700);
    setTimeout(() => {
      el.remove();
      next();
    }, 2050);
  }

  const found = new Set();
  document.addEventListener("ruin:room", (e) => {
    const { i, name, numeral } = e.detail;
    if (i === 0 || found.has(i)) return;
    found.add(i);
    const c = getComputedStyle(document.querySelectorAll("main [data-room]")[i]).getPropertyValue("--c");
    toast("Chamber discovered", `${numeral} · ${name}`, c);
  });
  document.addEventListener("ruin:trigger", (e) => {
    const { id } = e.detail;
    const [kind, n] = id.split("-");
    const k = Number(n);
    if (kind === "job") toast("Trap sprung", experience[k]?.short ?? "", "#ff2a3a");
    else if (kind === "layer") toast("Pillar raised", stackLayers[k]?.word ?? "", "#3dff8a");
    else if (kind === "knight") toast(k === 5 ? "Drone online" : "Knight awakened", `${workflow.steps[k]?.name} · ${workflow.steps[k]?.title}`, workflow.steps[k]?.accent);
    else if (kind === "stars") toast("The stars align", "Write to me", "#dfe8ff");
  });
  document.addEventListener("ruin:play", (e) => {
    if (e.detail.on) toast("Play mode", "Arrows walk · E uses · Esc stops", "#ffb43a");
  });

  // --- the scan line ------------------------------------------------------------

  const scan = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("is-scanned");
        scan.unobserve(e.target);
      }
    },
    { threshold: 0.45 },
  );
  document.querySelectorAll("[data-scan]").forEach((el) => scan.observe(el));
}
