// The HUD over the ruin: the hint line, the rail of chambers, the step
// buttons, the switch between the path and free roam, the reading card and
// the contact panel under the stars. It knows the page's markup
// (src/Ruin.jsx) and talks to the world only through the API createWorld()
// returns.
//
// Roaming free, the visitor wanders back and forth past the same places, so
// each place's hint is said only the first time, and the step buttons walk
// for as long as they are held rather than a step at a time.
//
// It remembers what has been read (the map fills in those diamonds), and
// `onMode` hears of a change of mode, so the controls can take or free the
// mouse.
const $ = (s) => document.querySelector(s);
const coarse = matchMedia("(pointer: coarse)").matches;

// how to move, for the hint line
const HOW = {
  path: coarse ? "Swipe up or press the arrow to walk" : "Scroll, swipe or press ↑ to walk",
  free: coarse ? "Hold the arrow to walk. Drag to look" : "W A S D to walk, the mouse to look. Esc for the cursor, M for the map",
};
export const MODES = ["path", "free"];

export function makeHud(world) {
  const hint = $("[data-hint]");
  const card = $(".ruin-card");
  const cardBody = $("[data-card]");
  const contact = $(".ruin-contact");
  const fade = $(".ruin-fade");
  const railButtons = [...document.querySelectorAll("[data-chamber]")];
  const fwd = $('[data-step="1"]');
  const back = $('[data-step="-1"]');
  const modeButtons = [...document.querySelectorAll("[data-mode]")];
  let hintTimer = 0;
  let starsSeen = false;
  const said = new Set();
  const readIds = new Set();
  const how = () => HOW[world.mode];

  function say(text) {
    clearTimeout(hintTimer);
    if (!text) {
      hint.classList.add("is-quiet");
      return;
    }
    hint.classList.add("is-quiet");
    hintTimer = setTimeout(() => {
      hint.textContent = text;
      hint.classList.remove("is-quiet");
      hintTimer = setTimeout(() => hint.classList.add("is-quiet"), 5200);
    }, 250);
  }

  function step(i, s) {
    const c = s.chamber;
    railButtons.forEach((b, k) => {
      if (k === c) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
      b.classList.toggle("is-passed", k < c);
    });
    const free = world.mode === "free";
    back.disabled = !free && i === 0;
    fwd.disabled = !free && i === world.steps.length - 1;
    const text = s.how ? how() : s.hint;
    if (text && !(free && said.has(i))) say(text);
    if (free) said.add(i);
    // the contact stays up under the stars: on the last step, or anywhere on
    // the ruin's top when roaming free
    const last = world.steps.length - 1;
    if (starsSeen && (i === last || (free && i === last - 1))) open(contact);
    else close(contact);
  }

  function open(el) {
    el.inert = false;
    el.classList.add("is-open");
  }

  function close(el) {
    el.classList.remove("is-open");
    el.inert = true;
  }

  function stars() {
    starsSeen = true;
    setTimeout(() => {
      if (world.index >= world.steps.length - 2) open(contact);
    }, 2600);
  }

  // the switch between the path and free roam
  function showMode() {
    const free = world.mode === "free";
    modeButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === world.mode)));
    document.body.dataset.walk = world.mode;
    fwd.setAttribute("aria-label", free ? "Walk forward" : "Step forward");
    back.setAttribute("aria-label", free ? "Walk back" : "Step back");
    step(world.index, world.steps[world.index]);
  }
  function setMode(m) {
    if (!MODES.includes(m)) return;
    world.setMode(m);
    api.onMode(m);
    try {
      localStorage.setItem("ruin-mode", m);
    } catch {
      // private browsing: the choice just isn't remembered
    }
    showMode();
  }
  modeButtons.forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.mode === world.mode) return;
      setMode(b.dataset.mode);
      say(world.mode === "free" ? `Roaming free. ${how()}` : `On the path. ${how()}`);
    }),
  );

  // the wheel, roaming free: say how to walk, now and then
  let nudged = 0;
  function nudge() {
    const now = performance.now();
    if (now - nudged < 6000) return;
    nudged = now;
    say(`${how()}. Or take the path, top right`);
  }

  // a hologram's screens, one at a time, with its chapter and caption
  let gallery = null;
  function galleryShow(i) {
    const { holo } = gallery;
    const n = holo.shots.length;
    gallery.i = ((i % n) + n) % n;
    const s = holo.shots[gallery.i];
    gallery.img.src = s.src;
    gallery.img.alt = s.caption;
    gallery.chapter.textContent = `${s.chapter} · ${gallery.i + 1} of ${n}`;
    gallery.caption.textContent = s.caption;
  }
  function openGallery(holo) {
    const h = document.createElement("h2");
    h.id = "ruin-card-title";
    h.textContent = holo.project.title;
    const fig = document.createElement("figure");
    fig.className = "ruin-gallery";
    const img = document.createElement("img");
    const chapter = document.createElement("p");
    chapter.className = "ruin-meta";
    const caption = document.createElement("figcaption");
    const nav = document.createElement("div");
    nav.className = "ruin-gallery__nav";
    const prev = document.createElement("button");
    const next = document.createElement("button");
    prev.type = next.type = "button";
    prev.textContent = "← Previous";
    next.textContent = "Next →";
    prev.addEventListener("click", () => galleryShow(gallery.i - 1));
    next.addEventListener("click", () => galleryShow(gallery.i + 1));
    nav.append(prev, next);
    fig.append(img, chapter, caption, nav);
    cardBody.append(h, fig);
    gallery = { holo, img, chapter, caption, i: 0 };
    galleryShow(holo.index);
  }
  card.addEventListener("keydown", (e) => {
    if (!gallery) return;
    if (e.key === "ArrowRight") galleryShow(gallery.i + 1);
    else if (e.key === "ArrowLeft") galleryShow(gallery.i - 1);
  });
  let sx = null;
  card.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
  card.addEventListener("touchend", (e) => {
    if (!gallery || sx == null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 40) galleryShow(gallery.i + (dx < 0 ? 1 : -1));
    sx = null;
  });
  card.addEventListener("close", () => (gallery = null));

  function read(hit) {
    if (!hit) return;
    // a projector's plate or base: power it up rather than read
    if (hit.action) return hit.action();
    if (hit.gallery && !hit.gallery.on) return hit.gallery.power();
    cardBody.replaceChildren();
    if (hit.gallery) {
      openGallery(hit.gallery);
    } else {
      const src = document.getElementById(hit.id);
      if (!src) return;
      const copy = src.cloneNode(true);
      copy.removeAttribute("id");
      const h = copy.querySelector("h2, h3");
      if (h) h.id = "ruin-card-title";
      cardBody.append(copy);
    }
    readIds.add(hit.id);
    card.showModal();
  }

  async function jump(i) {
    fade.classList.add("is-on");
    await new Promise((r) => setTimeout(r, 480));
    world.go(i);
    fade.classList.remove("is-on");
  }

  railButtons.forEach((b, k) => b.addEventListener("click", () => jump(world.chambers[k].first)));
  // the step buttons walk for as long as they are held: on the path a step
  // at a time, roaming free straight on
  for (const [btn, dir] of [[fwd, 1], [back, -1]]) {
    let timer = 0;
    const name = dir > 0 ? "btnFwd" : "btnBack";
    const stop = () => {
      clearInterval(timer);
      world.press(name, false);
    };
    btn.addEventListener("pointerdown", (e) => {
      btn.setPointerCapture?.(e.pointerId);
      stop();
      if (world.mode === "free") return world.press(name, true);
      world.step(dir);
      timer = setInterval(() => world.step(dir), 280);
    });
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) btn.addEventListener(ev, stop);
    // the keyboard still presses them one step at a time
    btn.addEventListener("click", (e) => {
      if (e.detail === 0) world.step(dir);
    });
  }
  $("[data-again]").addEventListener("click", () => {
    close(contact);
    jump(0);
  });
  // a click on the dark round the card closes it
  card.addEventListener("click", (e) => {
    if (e.target === card) card.close();
  });

  const api = {
    step,
    stars,
    read,
    say,
    how,
    nudge,
    setMode,
    readIds,
    onMode: () => {},
    // go to a chamber, from the rail or the map
    travel: (k) => jump(world.chambers[k].first),
    get reading() {
      return card.open;
    },
  };
  return api;
}
