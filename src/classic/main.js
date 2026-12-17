// The classic page's script: it wires the 2D ruin together.
//
// - The footer's clock, on Manila time.
// - The chambers: the one holding the middle of the screen lights its numeral
//   on the HUD's rail and colours the HUD; one that comes into view is
//   marked seen (its heading types itself in).
// - The triggers. Each thing that goes off (a tablet, a plate and its job, a
//   projector, a pillar, a knight, the stars) is one `data-trigger` on the
//   page and one thing in the dungeon. Whichever sees it first, the hero
//   walking past it or the reader scrolling to it, sets it off in both.
// - The dungeon down the side (dungeon.js), and Play: the Play buttons or P
//   hand the hero the keys, Esc takes them back; on a touch screen the pad
//   under the dungeon does the same as the keys.
// - The projectors' carousels and the gallery (gallery.js).
// - The page's pixel pictures, drawn still (scenes.js); fx.js, loaded only
//   when motion is allowed, makes them move and adds the rest of the show.
import { mountDungeon } from "./dungeon.js";
import { mountHolos } from "./gallery.js";
import { drawSprite, drawThreshold, makeSky } from "./scenes.js";
import { CHAMBERS, ROMAN } from "@/ruin/colours.js";

const root = document.documentElement;
const still = root.classList.contains("still");
const rooms = [...document.querySelectorAll("main [data-room]")];

// --- the clock -------------------------------------------------------------------

const clock = document.querySelector("[data-clock]");
if (clock) {
  const time = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Manila" });
  const tick = () => {
    clock.textContent = `where it's ${time.format(new Date()).replace(/\s/g, " ").toLowerCase()}`;
  };
  tick();
  setInterval(tick, 30000);
}

// --- the triggers ----------------------------------------------------------------

let dungeon = null;
const fired = new Set();
const sprites = [...document.querySelectorAll("canvas[data-sprite]")];
const redraw = (el) => el?.querySelectorAll("canvas[data-sprite]").forEach((c) => drawSprite(c, 0));

function fire(id, fromDungeon = false) {
  if (fired.has(id)) return;
  fired.add(id);
  const el = document.querySelector(`[data-trigger="${id}"]`);
  el?.classList.add("is-on");
  redraw(el);
  if (!fromDungeon) dungeon?.fire(id);
  document.dispatchEvent(new CustomEvent("ruin:trigger", { detail: { id, el } }));
}

const seen = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      fire(e.target.dataset.trigger);
      seen.unobserve(e.target);
    }
  },
  { threshold: 0.3 },
);
// a group's things are clipped until they go off (the pillars rise out of
// the floor), so the group is watched for them
const group = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.querySelectorAll("[data-trigger]").forEach((el) => fire(el.dataset.trigger));
      group.unobserve(e.target);
    }
  },
  { threshold: 0.2 },
);
document.querySelectorAll("[data-trigger-group]").forEach((el) => group.observe(el));
document.querySelectorAll("[data-trigger]").forEach((el) => {
  if (!el.closest("[data-trigger-group]")) seen.observe(el);
});

// a knight salutes when you look at it (hover or focus), or when the hero
// asks it to
function salute(el, ms = 0) {
  if (!el) return;
  el.classList.add("is-salute");
  redraw(el);
  if (ms)
    setTimeout(() => {
      el.classList.remove("is-salute");
      redraw(el);
    }, ms);
}
document.querySelectorAll(".knight").forEach((el) => {
  const on = () => {
    fire(el.dataset.trigger);
    salute(el);
  };
  const off = () => {
    el.classList.remove("is-salute");
    redraw(el);
  };
  el.addEventListener("pointerenter", on);
  el.addEventListener("focus", on);
  el.addEventListener("pointerleave", off);
  el.addEventListener("blur", off);
});

// --- the chambers ----------------------------------------------------------------

const rail = [...document.querySelectorAll("[data-rail]")];
let current = -1;
const here = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const i = Number(e.target.dataset.room);
      if (i === current) continue;
      current = i;
      rooms.forEach((r) => r.classList.toggle("is-here", r === e.target));
      rail.forEach((a) => (Number(a.dataset.rail) === i ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
      root.style.setProperty("--here", getComputedStyle(e.target).getPropertyValue("--c"));
      document.dispatchEvent(new CustomEvent("ruin:room", { detail: { i, name: CHAMBERS[i], numeral: ROMAN[i] } }));
    }
  },
  { rootMargin: "-50% 0px -50% 0px" },
);
const seenRoom = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("is-seen");
      seenRoom.unobserve(e.target);
    }
  },
  { threshold: 0.12 },
);
rooms.forEach((r) => {
  here.observe(r);
  seenRoom.observe(r);
});

// --- the carousels and the gallery --------------------------------------------------

const holos = mountHolos({ reduced: still });

// --- the dungeon and Play --------------------------------------------------------------

const side = document.querySelector("[data-dungeon]");
const playButtons = [...document.querySelectorAll("[data-play]")];
function setPlay(on) {
  if (!dungeon || dungeon.playing === on) return;
  document.body.classList.toggle("is-playing", on);
  playButtons.forEach((b) => {
    b.setAttribute("aria-pressed", String(on));
    const label = b.querySelector("[data-play-label]");
    if (label) label.textContent = on ? "Stop" : "Play";
  });
  dungeon.play(on);
  // the touch pad only takes focus while it is showing
  const pad = document.querySelector("[data-pad]");
  if (pad) pad.inert = !(on && matchMedia("(pointer: coarse)").matches);
  document.dispatchEvent(new CustomEvent("ruin:play", { detail: { on } }));
}

if (side) {
  const holoShots = [...document.querySelectorAll("[data-holo] [data-track] li:first-child img")].map((img) => img.currentSrc || img.src);
  dungeon = mountDungeon(side, {
    sections: rooms,
    holos: holoShots,
    reduced: still,
    onTrigger: (id) => fire(id, true),
    onFloor: (i) => rooms[i]?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }),
    onInteract(id) {
      const el = document.querySelector(`[data-trigger="${id}"]`);
      if (id.startsWith("project-")) holos.open(Number(id.split("-")[1]));
      else if (el) {
        el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
        el.classList.remove("is-pinged");
        void el.offsetWidth;
        el.classList.add("is-pinged");
        if (id.startsWith("knight-")) salute(el, 1600);
      }
    },
    onShake() {
      if (still) return;
      document.body.classList.remove("is-shaking");
      void document.body.offsetWidth;
      document.body.classList.add("is-shaking");
    },
  });
  // anything the page set off before the dungeon was up
  fired.forEach((id) => dungeon.fire(id));

  playButtons.forEach((b) => b.addEventListener("click", () => setPlay(!dungeon.playing)));
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || holos.isOpen) return;
    if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (e.code === "KeyP") {
      e.preventDefault();
      setPlay(!dungeon.playing);
    } else if (e.code === "Escape" && dungeon.playing) setPlay(false);
  });

  // the touch pad: held buttons are held keys
  document.querySelectorAll("[data-pad] [data-code]").forEach((b) => {
    const code = b.dataset.code;
    const down = (e) => {
      e.preventDefault();
      b.setPointerCapture?.(e.pointerId);
      b.classList.add("is-down");
      dungeon.press(code, true);
    };
    const up = () => {
      b.classList.remove("is-down");
      dungeon.press(code, false);
    };
    b.addEventListener("pointerdown", down);
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("lostpointercapture", up);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  });
}

// --- the pictures, still -------------------------------------------------------------

const scene = document.querySelector("[data-scene]");
const skyCanvas = document.querySelector("[data-sky]");
const sky = skyCanvas ? makeSky(skyCanvas) : null;
const paint = () => {
  if (scene) drawThreshold(scene, 0);
  sky?.draw(0, 0, true);
};
sprites.forEach((c) => drawSprite(c, 0));
paint();
document.fonts?.ready.then(paint);
addEventListener("resize", paint);
document.addEventListener("ruin:trigger", (e) => {
  if (e.detail.id === "stars") {
    sky?.gather();
    if (still) sky?.draw(0, 0, true);
  }
});

// --- the show -------------------------------------------------------------------------

if (!still) {
  import("./fx.js")
    .then((m) => m.mount({ scene, sky, sprites }))
    .catch((e) => console.warn("classic: fx", e));
}
