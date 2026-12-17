// The HUD over the ruin: the hint line, the rail of chambers, the step
// buttons, the reading card and the contact panel under the stars. It knows
// the page's markup (src/Ruin.jsx) and talks to the world only through the
// API createWorld() returns.
const $ = (s) => document.querySelector(s);

export function makeHud(world) {
  const hint = $("[data-hint]");
  const card = $(".ruin-card");
  const cardBody = $("[data-card]");
  const contact = $(".ruin-contact");
  const fade = $(".ruin-fade");
  const railButtons = [...document.querySelectorAll("[data-chamber]")];
  const fwd = $('[data-step="1"]');
  const back = $('[data-step="-1"]');
  let hintTimer = 0;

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
    back.disabled = i === 0;
    fwd.disabled = i === world.steps.length - 1;
    if (s.hint) say(s.hint);
    if (i < world.steps.length - 1) close(contact);
  }

  function close(el) {
    el.classList.remove("is-open");
    el.inert = true;
  }

  function stars() {
    setTimeout(() => {
      contact.inert = false;
      contact.classList.add("is-open");
    }, 2600);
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
    card.showModal();
  }

  async function jump(i) {
    fade.classList.add("is-on");
    await new Promise((r) => setTimeout(r, 480));
    world.go(i);
    fade.classList.remove("is-on");
  }

  railButtons.forEach((b, k) => b.addEventListener("click", () => jump(world.chambers[k].first)));
  // the step buttons walk for as long as they are held
  for (const [btn, dir] of [[fwd, 1], [back, -1]]) {
    let timer = 0;
    const stop = () => clearInterval(timer);
    btn.addEventListener("pointerdown", (e) => {
      btn.setPointerCapture?.(e.pointerId);
      world.step(dir);
      stop();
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

  return {
    step,
    stars,
    read,
    say,
    get reading() {
      return card.open;
    },
  };
}
