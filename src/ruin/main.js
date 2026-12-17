// The ruin page's script. It checks for WebGL 2 (without it the intro points
// to the classic page), wires the sound switches, then loads the world (the
// Three.js chunk) behind the intro screen, filling the load bar as the
// stones are carved. The intro asks how the visitor would like to walk (the
// path, or free roam) and remembers the answer for next time. "Light the
// torch" lifts the intro, sets that way of walking, lights the torch and
// hands the visitor the controls (roaming free with a mouse, the click
// that lights the torch also takes the pointer). The map goes in alongside
// the HUD, and frees the pointer while it is open.
import "./ruin.css";
import { makeSound } from "./audio.js";

const $ = (s) => document.querySelector(s);
const intro = $(".ruin-intro");
const enter = $("[data-enter]");
const enterLabel = $("[data-enter-label]");
const bar = $(".ruin-intro__bar span");
const soundBtn = $("[data-sound]");
const soundIntro = $("[data-sound-intro]");
const canvas = $(".ruin-canvas");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ways = [...document.querySelectorAll("[data-way]")];

// on a touch screen the ways are told in touches, not keys
if (matchMedia("(pointer: coarse)").matches) {
  for (const how of document.querySelectorAll(".ruin-way__how[data-touch]")) how.textContent = how.dataset.touch;
}
try {
  const kept = localStorage.getItem("ruin-mode");
  for (const w of ways) w.checked = w.value === (kept ?? "path");
} catch {
  // no storage: the path is the default
}

const sound = makeSound();
async function setSound(on) {
  await sound.toggle(on);
  soundBtn.setAttribute("aria-pressed", String(on));
  soundBtn.querySelector(".ruin-sound__label").textContent = on ? "Sound on" : "Sound off";
  soundIntro.checked = on;
}
soundBtn.addEventListener("click", () => setSound(!sound.on));
soundIntro.addEventListener("change", () => setSound(soundIntro.checked));

function webgl2() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

function noWalk(message) {
  intro.dataset.state = "nogl";
  if (message) $(".ruin-intro__fallback").firstChild.textContent = message;
  enterLabel.textContent = "Not available here";
}

async function boot() {
  if (!webgl2()) return noWalk();
  let world;
  let hud = null;
  try {
    const { createWorld } = await import("./world.js");
    const { makeHud } = await import("./hud.js");
    const { bindControls } = await import("./controls.js");
    const { makeMap } = await import("./map.js");
    world = await createWorld({
      canvas,
      sound,
      reduced,
      onProgress: (p) => (bar.style.scale = `${p} 1`),
      onStep: (i, s) => hud?.step(i, s),
      onStars: () => hud?.stars(),
    });
    hud = makeHud(world);
    let aim = null;
    const map = makeMap(world, hud, { opened: () => aim?.pause(), closed: () => aim?.carryOn() });
    aim = bindControls(world, hud, canvas, map);
    hud.onMode = (m) => (m === "free" ? aim.lock() : aim.unlock());
    hud.step(0, world.steps[0]);
  } catch (err) {
    console.error(err);
    return noWalk("The walk could not start in this browser. ");
  }
  intro.dataset.state = "ready";
  enter.disabled = false;
  enterLabel.textContent = "Light the torch";
  enter.focus({ preventScroll: true });
  enter.addEventListener(
    "click",
    () => {
      hud.setMode(ways.find((w) => w.checked)?.value ?? "path");
      intro.classList.add("is-gone");
      intro.inert = true;
      document.body.classList.add("is-walking");
      world.ignite();
      setTimeout(() => hud.say(hud.how()), 900);
    },
    { once: true },
  );
}

boot();
