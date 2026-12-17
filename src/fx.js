// The page's motion on top of the kit, driven by GSAP (ScrollTrigger and
// SplitText). main.js loads it only when motion is allowed, so a
// reduced-motion visit never downloads GSAP. It does six jobs:
//
// - the cursor: a bronze dot and a ring that trails it like a drop of oil,
//   stretching along the way it travels, swelling over anything you can
//   press and opening into a lens over the pictures (fine pointers only);
// - magnetic controls: the buttons and nav words lean towards the pointer and
//   spring back when it leaves;
// - liquid buttons: the primary button fills with a blob that pours in from
//   where the pointer came in and drains out where it left, and a press sends
//   a ripple across it;
// - liquid pictures: a photograph ripples like water under the pointer, through
//   one shared SVG displacement filter;
// - depth: the photographs, the jobs, the assistants, the figures and the
//   hero's words tilt towards the pointer in 3D, a photograph with a glare
//   that follows the light and its picture sliding the other way inside the
//   frame, like a window;
// - reveals: every h2 rises out of its line masks, the words and rows under it
//   follow, and the photographs open from a narrow frame as they arrive;
// - the cinematic layer: letterbox bars that part on load, a hairline that
//   measures the scroll, a hero that drifts away at its own pace, photographs
//   that move slower than the page, and the dark Experience band that opens
//   out of a framed card.
//
// Nothing here touches `transform` on an element the kit already moves: the
// kit's buttons step and press by transform, so the pull is the `translate`
// property, and the pictures move by `translate` and `scale` through custom
// properties. Text is only ever faded by opacity, never hidden with display or
// visibility, and SplitText keeps an aria-label on each heading it splits.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

const html = document.documentElement;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const outsideMoments = (el) => !el.closest("[data-moment]");

export function mount() {
  if (html.dataset.motion === "off") return;
  html.classList.add("fx-on");
  if (fine) {
    cursor();
    magnets();
    liquidButtons();
    liquidPictures();
    glows();
    tilts();
  }
  letterbox();
  progress();
  document.fonts.ready.then(() => {
    reveals();
    cinema();
    ScrollTrigger.refresh();
  });
  addEventListener("load", () => ScrollTrigger.refresh());
}

/* ---------------------------------------------------------------- cursor */
// The ring is placed by hand on GSAP's ticker so it can lag the dot and
// stretch along its velocity: a fast flick draws it out into a drop, and it
// rounds again as it catches up.
function cursor() {
  const el = document.createElement("div");
  el.className = "fx-cursor";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<span class="fx-cursor__ring"></span><span class="fx-cursor__dot"></span>';
  document.body.append(el);
  const dot = el.querySelector(".fx-cursor__dot");
  const ring = el.querySelector(".fx-cursor__ring");
  gsap.set(dot, { xPercent: -50, yPercent: -50 });
  const dotX = gsap.quickTo(dot, "x", { duration: 0.12, ease: "power3" });
  const dotY = gsap.quickTo(dot, "y", { duration: 0.12, ease: "power3" });

  const at = { x: innerWidth / 2, y: innerHeight / 2 };
  const ringAt = { ...at };
  const size = { s: 1 };
  let seen = false;

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    at.x = e.clientX;
    at.y = e.clientY;
    dotX(at.x);
    dotY(at.y);
    if (!seen) {
      seen = true;
      ringAt.x = at.x;
      ringAt.y = at.y;
      html.classList.add("fx-cursor-on");
    }
    el.classList.remove("is-away");
  }, { passive: true });
  document.addEventListener("pointerleave", () => el.classList.add("is-away"));
  addEventListener("pointerdown", () => gsap.to(size, { s: size.s * 0.72, duration: 0.12, ease: "power2.out" }));
  addEventListener("pointerup", () => setSize(state, 0.5));

  gsap.ticker.add((_, dt) => {
    const k = 1 - Math.pow(0.0008, dt / 1000);
    const dx = at.x - ringAt.x;
    const dy = at.y - ringAt.y;
    ringAt.x += dx * k;
    ringAt.y += dy * k;
    const speed = Math.min(Math.hypot(dx, dy) / 60, 0.45);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    ring.style.transform =
      `translate(${ringAt.x}px, ${ringAt.y}px) translate(-50%, -50%) rotate(${angle}deg) ` +
      `scale(${size.s * (1 + speed)}, ${size.s * (1 - speed * 0.6)})`;
  });

  // What is under the pointer sets the ring's size and look.
  let state = "";
  const setSize = (to, d = 0.45) => {
    const s = { press: 2.1, look: 3.4, "": 1 }[to];
    gsap.to(size, { s, duration: d, ease: "elastic.out(1, 0.55)", overwrite: true });
  };
  document.addEventListener("pointerover", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const next = t?.closest("a, button, [role='button'], label")
      ? "press"
      : t?.closest(".atelier-photo, .close__media, .develop, .hero__stage, .moment-chapters__media, [data-moment] img")
        ? "look"
        : "";
    if (next === state) return;
    state = next;
    el.dataset.state = next;
    setSize(next);
  });
}

/* ---------------------------------------------------------------- magnets */
function magnets() {
  const els = document.querySelectorAll(".btn, .nav__link, .nav__toggle, .atelier-pause, .footer__mark, .atelier-tools > *");
  for (const el of els) {
    const pull = el.matches(".btn") ? 0.32 : el.matches(".atelier-tools > *") ? 0.45 : 0.22;
    const p = { x: 0, y: 0 };
    const write = () => {
      el.style.setProperty("--fx-mx", `${p.x}px`);
      el.style.setProperty("--fx-my", `${p.y}px`);
    };
    const toX = gsap.quickTo(p, "x", { duration: 0.5, ease: "power3", onUpdate: write });
    const toY = gsap.quickTo(p, "y", { duration: 0.5, ease: "power3", onUpdate: write });
    el.classList.add("fx-magnet");
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      toX((e.clientX - (r.left + r.width / 2)) * pull);
      toY((e.clientY - (r.top + r.height / 2)) * pull);
    });
    el.addEventListener("pointerleave", () => {
      gsap.to(p, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.35)", overwrite: true, onUpdate: write });
    });
  }
}

/* ---------------------------------------------------------------- liquid buttons */
// The blob is a circle twice the button's diagonal, so wherever its centre
// sits inside the button it covers all of it; that lets it move to the exit
// point unseen before it drains away there.
function liquidButtons() {
  for (const btn of document.querySelectorAll(".btn--primary")) {
    const fill = document.createElement("span");
    fill.className = "fx-fill";
    fill.setAttribute("aria-hidden", "true");
    btn.prepend(fill);
    btn.classList.add("fx-liquid");
    const place = (e) => {
      const r = btn.getBoundingClientRect();
      const d = Math.hypot(r.width, r.height) * 2;
      gsap.set(fill, { width: d, height: d, left: e.clientX - r.left - d / 2, top: e.clientY - r.top - d / 2 });
    };
    btn.addEventListener("pointerenter", (e) => {
      place(e);
      gsap.fromTo(
        fill,
        { scale: 0, rotate: -30, borderRadius: "38% 62% 63% 37% / 41% 44% 56% 59%" },
        { scale: 1, rotate: 0, borderRadius: "50%", duration: 0.75, ease: "power3.out", overwrite: true },
      );
    });
    btn.addEventListener("pointerleave", (e) => {
      place(e);
      gsap.to(fill, { scale: 0, rotate: 30, borderRadius: "62% 38% 37% 63% / 59% 56% 44% 41%", duration: 0.55, ease: "power3.in", overwrite: true });
    });
    btn.addEventListener("pointerdown", (e) => {
      const r = btn.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "fx-ripple";
      ripple.setAttribute("aria-hidden", "true");
      ripple.style.left = `${e.clientX - r.left}px`;
      ripple.style.top = `${e.clientY - r.top}px`;
      btn.append(ripple);
      gsap.fromTo(ripple, { scale: 0, opacity: 0.55 }, {
        scale: (Math.max(r.width, r.height) / 10) * 1.4, opacity: 0, duration: 0.7, ease: "power2.out",
        onComplete: () => ripple.remove(),
      });
    });
  }
}

/* ---------------------------------------------------------------- liquid pictures */
function liquidPictures() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "fx-defs");
  svg.innerHTML =
    '<filter id="fx-liquid" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.008 0.014" numOctaves="2" seed="7" result="noise"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G"/>' +
    "</filter>";
  document.body.append(svg);
  const turb = svg.querySelector("feTurbulence");
  const map = svg.querySelector("feDisplacementMap");
  const wave = { scale: 0, f: 0.008 };
  const draw = () => {
    map.setAttribute("scale", wave.scale.toFixed(2));
    turb.setAttribute("baseFrequency", `${wave.f.toFixed(4)} ${(wave.f * 1.75).toFixed(4)}`);
  };
  let current = null;
  for (const frame of document.querySelectorAll(".atelier-photo, .close__media")) {
    const img = frame.querySelector("img");
    if (!img) continue;
    frame.addEventListener("pointerenter", () => {
      if (current && current !== img) current.classList.remove("is-liquid");
      current = img;
      img.classList.add("is-liquid");
      gsap.timeline({ overwrite: true, onUpdate: draw })
        .fromTo(wave, { scale: 0, f: 0.006 }, { scale: 34, f: 0.012, duration: 0.5, ease: "power2.out" }, 0)
        .to(wave, { scale: 0, f: 0.008, duration: 1.1, ease: "power3.inOut" }, 0.45)
        .add(() => img.classList.remove("is-liquid"));
    });
  }
}

/* ---------------------------------------------------------------- depth */
// Each element turns on two custom properties (atelier.css builds the
// transform from them); a photograph also moves its glare and slides its
// picture against the tilt.
function tilts() {
  const groups = [
    [".atelier-photo, .close__media", 7, true],
    [".atelier-job, .atelier-steps > li, .stats > div, .atelier-group", 5, false],
    [".hero__head", 3, false],
  ];
  for (const [sel, max, window] of groups) {
    for (const el of document.querySelectorAll(sel)) {
      if (!outsideMoments(el)) continue;
      el.classList.add("fx-tilt");
      let glare = null;
      if (window) {
        glare = document.createElement("span");
        glare.className = "fx-glare";
        glare.setAttribute("aria-hidden", "true");
        el.append(glare);
      }
      const p = { rx: 0, ry: 0, gx: 50, gy: 50, on: 0 };
      const write = () => {
        el.style.setProperty("--fx-rx", `${p.rx}deg`);
        el.style.setProperty("--fx-ry", `${p.ry}deg`);
        el.style.setProperty("--fx-tx", `${-p.ry * 2.4}px`);
        el.style.setProperty("--fx-ty", `${p.rx * 2.4}px`);
        if (glare) {
          glare.style.setProperty("--gx", `${p.gx}%`);
          glare.style.setProperty("--gy", `${p.gy}%`);
          glare.style.opacity = p.on;
        }
      };
      const go = (to, d = 0.6, ease = "power3.out") => gsap.to(p, { ...to, duration: d, ease, overwrite: true, onUpdate: write });
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const u = (e.clientX - r.left) / r.width;
        const v = (e.clientY - r.top) / r.height;
        go({ ry: (u - 0.5) * 2 * max, rx: -(v - 0.5) * 2 * max, gx: u * 100, gy: v * 100, on: 1 });
      });
      el.addEventListener("pointerleave", () => go({ rx: 0, ry: 0, on: 0 }, 1.1, "elastic.out(1, 0.5)"));
    }
  }
}

/* ---------------------------------------------------------------- liquid light */
// On the two dark grounds a soft champagne pool of light follows the pointer
// at a lazy pace, under the words.
function glows() {
  for (const ground of document.querySelectorAll("#experience, footer.closing")) {
    const glow = document.createElement("div");
    glow.className = "fx-glow";
    glow.setAttribute("aria-hidden", "true");
    ground.prepend(glow);
    const toX = gsap.quickTo(glow, "x", { duration: 1.4, ease: "power3" });
    const toY = gsap.quickTo(glow, "y", { duration: 1.4, ease: "power3" });
    ground.addEventListener("pointermove", (e) => {
      const r = ground.getBoundingClientRect();
      toX(e.clientX - r.left);
      toY(e.clientY - r.top);
    });
    ground.addEventListener("pointerenter", () => gsap.to(glow, { opacity: 1, duration: 0.8 }));
    ground.addEventListener("pointerleave", () => gsap.to(glow, { opacity: 0, duration: 0.8 }));
  }
}

/* ---------------------------------------------------------------- cinema */
// Two espresso bars, a 2.39:1 letterbox, part as the hero enters. Only on a
// fresh load at the top of the page, so a reload mid-page is not covered.
function letterbox() {
  if (scrollY > 40) return;
  const bars = document.createElement("div");
  bars.className = "fx-letterbox";
  bars.setAttribute("aria-hidden", "true");
  bars.innerHTML = "<span></span><span></span>";
  document.body.append(bars);
  const [top, bottom] = bars.children;
  gsap.timeline({ delay: 0.15, onComplete: () => bars.remove() })
    .to(top, { yPercent: -100, duration: 1.2, ease: "expo.inOut" }, 0)
    .to(bottom, { yPercent: 100, duration: 1.2, ease: "expo.inOut" }, 0);
}

function progress() {
  const bar = document.createElement("div");
  bar.className = "fx-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
}

function reveals() {
  // The headings: each line rises out of its own mask, a little tilted.
  for (const h of document.querySelectorAll("main > section:not(.hero) h2, footer h2")) {
    if (!outsideMoments(h)) continue;
    SplitText.create(h, {
      type: "lines",
      mask: "lines",
      linesClass: "fx-line",
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 100, rotationX: -80, transformPerspective: 900, transformOrigin: "50% 100% -40px",
          duration: 1.3, stagger: 0.1, ease: "expo.out",
          scrollTrigger: { trigger: h, start: "top 88%", once: true },
        }),
    });
  }

  // The words and rows under them follow in small batches. The buttons are
  // never among them: a call to action is on screen the moment its section is.
  const follow = [...document.querySelectorAll(
    "main > section:not(.hero) :is(.t-lead, .t-eyebrow, .section-head p, .stack-4 > p, .rows > li, .atelier-steps > li, .atelier-points > li, .atelier-tools-list > li, .atelier-group, .atelier-job > p), footer .t-lead, .footer__col, .footer__legal",
  )].filter(outsideMoments);
  // They rise by the translate property, so a row can still tilt by transform.
  for (const el of follow) el.classList.add("fx-rise");
  gsap.set(follow, { opacity: 0, "--fx-up": "26px" });
  ScrollTrigger.batch(follow, {
    start: "top 92%",
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, "--fx-up": "0px", duration: 0.9, stagger: 0.07, ease: "power3.out", overwrite: true }),
  });

  // The photographs open from a narrow frame while the picture inside
  // settles from close up.
  for (const frame of document.querySelectorAll(".atelier-photo, .close__media")) {
    const img = frame.querySelector("img");
    gsap.timeline({ scrollTrigger: { trigger: frame, start: "top 85%", once: true } })
      .from(frame, { clipPath: "inset(14% 10% 14% 10%)", duration: 1.4, ease: "expo.out" }, 0)
      .fromTo(img, { "--fx-ps": 1.35 }, { "--fx-ps": 1.1, duration: 1.6, ease: "expo.out" }, 0);
  }
}

function cinema() {
  // The hero drifts away: its words faster than its phones, like two planes
  // of a dolly shot.
  const hero = document.querySelector(".hero");
  if (hero) {
    gsap.timeline({ scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } })
      .to(".hero__head", { "--fx-hy": "-90px", ease: "none" }, 0)
      .to(".hero__stage", { "--fx-hy": "60px", ease: "none" }, 0);
  }

  // Every photograph moves slower than the page inside its frame.
  for (const frame of document.querySelectorAll(".atelier-photo, .close__media")) {
    gsap.fromTo(frame.querySelector("img"), { "--fx-py": "-4%" }, {
      "--fx-py": "4%", ease: "none",
      scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: true },
    });
  }

  // The dark band opens out of a framed card as it comes up the screen.
  const band = document.querySelector("#experience");
  if (band) {
    gsap.fromTo(band, { clipPath: "inset(6% 4% 0% 4% round 18px)" }, {
      clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none",
      scrollTrigger: { trigger: band, start: "top bottom", end: "top 25%", scrub: true },
    });
  }
}
