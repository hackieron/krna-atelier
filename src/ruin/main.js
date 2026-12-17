// The ruin page's script. It checks for WebGL 2 (without it the intro points
// to the classic page), wires the sound switches, then loads the world (the
// Three.js chunk) behind the intro screen, filling the load bar as the
// stones are carved. "Light the torch" lifts the intro, lights the torch and
// hands the visitor the controls.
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
    world = await createWorld({
      canvas,
      sound,
      reduced,
      onProgress: (p) => (bar.style.scale = `${p} 1`),
      onStep: (i, s) => hud?.step(i, s),
      onStars: () => hud?.stars(),
    });
    hud = makeHud(world);
    bindControls(world, hud, canvas);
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
      intro.classList.add("is-gone");
      intro.inert = true;
      document.body.classList.add("is-walking");
      world.ignite();
      setTimeout(() => hud.say(world.steps[0].hint), 900);
    },
    { once: true },
  );
}

boot();
