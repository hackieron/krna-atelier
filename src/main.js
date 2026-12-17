// The atelier page's own script, after the kit's (system.js, motion.js,
// layout.js). A few small jobs: the footer's local time, the nav marking the
// section you are in, and two imports made only when motion is allowed: the
// live 3D lineup in the hero and the 3D objects behind the page (Three.js, and
// only with WebGL 2), and the page's GSAP layer (fx.js), so a reduced-motion
// visit downloads none of them.
const clock = document.querySelector("[data-atelier-clock]");
if (clock) {
  const time = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Manila" });
  const tick = () => {
    clock.textContent = `where it's ${time.format(new Date()).replace(/\s/g, " ").toLowerCase()}`;
  };
  tick();
  setInterval(tick, 30000);
}

// The section that holds the middle of the screen marks its nav link as
// current. A section the nav only names inside a menu (Inventory, the
// assistants, the technologies) marks that menu's link, and the hero marks
// none, so nothing stays lit after scrolling back to the top.
const items = [...document.querySelectorAll(".nav__links > .nav__item")];
const linkFor = (section) => {
  if (!section.id) return null;
  const item = items.find((i) => i.querySelector(`a[href="#${section.id}"]`));
  return item?.querySelector(":scope > .nav__link") ?? null;
};
const sections = [...document.querySelectorAll("main > section, footer#contact")];
if (items.length && sections.length) {
  const spy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const current = linkFor(e.target);
        for (const i of items) {
          const a = i.querySelector(":scope > .nav__link");
          if (a === current) a.setAttribute("aria-current", "true");
          else a?.removeAttribute("aria-current");
        }
      }
    },
    { rootMargin: "-50% 0px -50% 0px" },
  );
  sections.forEach((s) => spy.observe(s));
}

// Below 1280px a section grows with its words. One that ends between one
// and a half and two screens would show the top of the next section at the
// foot of its second screen, so it takes the whole two. The live DateMate
// chapters size themselves, and nothing changes on a desktop, where every
// section is already one screen.
const nav = document.querySelector("header.nav");
const grown = [...document.querySelectorAll("main > section:not(.hero, [data-moment])")];
const fitScreens = () => {
  for (const s of grown) s.style.removeProperty("min-height");
  if (innerWidth >= 1280) return;
  const fixed = nav && getComputedStyle(nav).position === "fixed";
  const screen = fixed ? innerHeight : innerHeight - (nav?.offsetHeight ?? 0);
  for (const s of grown) {
    const h = s.offsetHeight;
    if (h > 1.5 * screen && h < 2 * screen) s.style.minHeight = `${2 * screen}px`;
  }
};
let fitting = 0;
const refit = () => {
  cancelAnimationFrame(fitting);
  fitting = requestAnimationFrame(fitScreens);
};
fitScreens();
document.fonts?.ready.then(refit);
addEventListener("load", refit);
addEventListener("resize", refit);

// Asking for a context would make one, so WebGL 2 is judged by its
// constructor; hero.js still checks its first frame really drew.
const stage = document.querySelector("[data-atelier-stage]");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (stage && !still && "WebGL2RenderingContext" in window) {
  import("./hero.js").then((m) => m.mount(stage)).catch((e) => console.warn("atelier: hero", e));
}

// The 3D objects behind the page (scene.js), on the same terms as the hero,
// and only from a tablet up: on a phone they would sit on the words.
if (!still && "WebGL2RenderingContext" in window && matchMedia("(min-width: 768px)").matches) {
  import("./scene.js").then((m) => m.mount()).catch((e) => console.warn("atelier: scene", e));
}

// The cursor, the magnetic and liquid controls, the reveals and the
// scroll-driven shots (fx.js), on GSAP, which loads only when motion is
// allowed.
if (!still) import("./fx.js").then((m) => m.mount()).catch((e) => console.warn("atelier: fx", e));
