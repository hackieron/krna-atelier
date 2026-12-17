// The Works chamber's holograms and the gallery.
//
// Each project's projector throws its screens on a strip that snaps one
// screen at a time (a CSS scroll-snap list, so it works with no script: you
// can scroll it). Here it gains its controls: the arrows and the chapter
// tabs go to a screen, the arrow keys work while it has focus, the caption
// and the count follow the screen in the middle, and that screen is marked
// current (the others sit back, dimmer, like the 3D ruin's five-screen
// carousel). Every screen is shown whole, at its own proportions.
//
// "Open the gallery" shows the same screens one at a time, as large as the
// window allows, in a modal <dialog>: arrows, the arrow keys, a swipe or a
// thumbnail move through them, and Esc closes it.

const pad = (n) => String(n).padStart(2, "0");

export function mountHolos({ reduced = false } = {}) {
  const dialog = document.querySelector("[data-gallery]");
  const gallery = makeGallery(dialog, reduced);
  const holos = [...document.querySelectorAll("[data-holo]")].map((root) => holo(root, reduced, (shots, at, title) => gallery.open(shots, at, title)));
  return {
    open(k) {
      holos[k]?.openGallery();
    },
    get isOpen() {
      return dialog?.open ?? false;
    },
  };
}

function holo(root, reduced, onOpen) {
  const track = root.querySelector("[data-track]");
  const items = [...track.children];
  const cap = root.querySelector("[data-cap]");
  const count = root.querySelector("[data-count]");
  const tabs = [...root.querySelectorAll("[data-go]")];
  const shots = items.map((li) => {
    const img = li.querySelector("img");
    return { src: img.currentSrc || img.src, alt: img.alt, chapter: li.dataset.chapter, caption: li.querySelector("figcaption").textContent.replace(li.dataset.chapter, "").trim() };
  });
  let at = 0;

  const go = (i, smooth = true) => {
    i = ((i % items.length) + items.length) % items.length;
    const li = items[i];
    const left = li.offsetLeft - (track.clientWidth - li.offsetWidth) / 2;
    track.scrollTo({ left, behavior: smooth && !reduced ? "smooth" : "auto" });
    mark(i);
  };
  const mark = (i) => {
    if (i === at && items[i].classList.contains("is-current")) return;
    at = i;
    items.forEach((li, k) => {
      li.classList.toggle("is-current", k === i);
      li.classList.toggle("is-near", Math.abs(k - i) === 1);
    });
    const s = shots[i];
    cap.textContent = `${s.chapter} · ${s.caption}`;
    count.textContent = `${pad(i + 1)} / ${pad(items.length)}`;
    let tab = null;
    for (const t of tabs) if (Number(t.dataset.go) <= i) tab = t;
    tabs.forEach((t) => t.setAttribute("aria-pressed", String(t === tab)));
    root.style.setProperty("--flick", String(Math.random()));
    root.classList.remove("is-flicker");
    void root.offsetWidth;
    root.classList.add("is-flicker");
  };

  // the screen nearest the middle is current, as the strip is scrolled
  let raf = 0;
  track.addEventListener(
    "scroll",
    () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const mid = track.scrollLeft + track.clientWidth / 2;
        let best = 0;
        let bd = Infinity;
        items.forEach((li, k) => {
          const d = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid);
          if (d < bd) {
            bd = d;
            best = k;
          }
        });
        mark(best);
      });
    },
    { passive: true },
  );

  root.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => go(at + Number(b.dataset.step))));
  tabs.forEach((t) => t.addEventListener("click", () => go(Number(t.dataset.go))));
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      go(at + (e.key === "ArrowRight" ? 1 : -1));
    } else if (e.key === "Enter") onOpen(shots, at, root.dataset.title);
  });
  items.forEach((li, k) =>
    li.addEventListener("click", () => {
      if (k === at) onOpen(shots, at, root.dataset.title);
      else go(k);
    }),
  );
  const open = root.querySelector("[data-open-gallery]");
  open?.addEventListener("click", () => onOpen(shots, at, root.dataset.title));

  root.classList.add("is-live");
  requestAnimationFrame(() => go(0, false));
  addEventListener("resize", () => go(at, false));
  return { openGallery: () => onOpen(shots, at, root.dataset.title) };
}

function makeGallery(dialog, reduced) {
  if (!dialog) return { open() {} };
  const img = dialog.querySelector("[data-g-img]");
  const cap = dialog.querySelector("[data-g-cap]");
  const count = dialog.querySelector("[data-g-count]");
  const title = dialog.querySelector("[data-g-title]");
  const thumbs = dialog.querySelector("[data-g-thumbs]");
  let shots = [];
  let at = 0;

  const show = (i) => {
    at = ((i % shots.length) + shots.length) % shots.length;
    const s = shots[at];
    img.src = s.src;
    img.alt = s.alt;
    cap.textContent = `${s.chapter} · ${s.caption}`;
    count.textContent = `${pad(at + 1)} / ${pad(shots.length)}`;
    [...thumbs.children].forEach((li, k) => {
      const b = li.firstElementChild;
      b.setAttribute("aria-current", k === at ? "true" : "false");
      if (k === at) b.scrollIntoView({ block: "nearest", inline: "center", behavior: reduced ? "auto" : "smooth" });
    });
    dialog.classList.remove("is-flicker");
    void dialog.offsetWidth;
    dialog.classList.add("is-flicker");
  };

  dialog.querySelectorAll("[data-g-step]").forEach((b) => b.addEventListener("click", () => show(at + Number(b.dataset.gStep))));
  dialog.querySelector("[data-g-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      show(at + (e.key === "ArrowRight" ? 1 : -1));
    }
  });
  // a swipe on the picture
  let x0 = null;
  img.addEventListener("pointerdown", (e) => (x0 = e.clientX));
  img.addEventListener("pointerup", (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1));
  });
  dialog.addEventListener("close", () => document.body.classList.remove("is-gallery"));

  return {
    open(list, i, name) {
      shots = list;
      title.textContent = `${name}: every screen`;
      thumbs.replaceChildren(
        ...list.map((s, k) => {
          const li = document.createElement("li");
          const b = document.createElement("button");
          b.type = "button";
          b.className = "gallery__thumb";
          b.setAttribute("aria-label", `Screen ${k + 1}: ${s.caption}`);
          const t = document.createElement("img");
          t.src = s.src;
          t.alt = "";
          t.loading = "lazy";
          t.width = 46;
          t.height = 100;
          b.append(t);
          b.addEventListener("click", () => show(k));
          li.append(b);
          return li;
        }),
      );
      document.body.classList.add("is-gallery");
      dialog.showModal();
      show(i);
    },
  };
}
