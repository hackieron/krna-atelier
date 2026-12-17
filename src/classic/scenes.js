// The page's own pixel pictures, apart from the dungeon: the Threshold's
// temple at dusk behind my name, the night over the Sky with its stars
// gathering into words, and the small sprites set into the page (the
// knights and their braziers, the projectors, the drones).
//
// Each is drawn into a low-resolution buffer and scaled up by a whole number
// with smoothing off. main.js draws them once, still; fx.js, which loads
// only when motion is allowed, keeps the ones on screen moving.
import { knight, brazier, drone, projector, temple, star, flame, INK } from "./sprites.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// fit a canvas to its box at S screen pixels a pixel; returns the low-res
// buffer to draw into and a function that puts it on the canvas
function pixelCanvas(canvas, S) {
  const r = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.ceil(r.width / S));
  const h = Math.max(1, Math.ceil(r.height / S));
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * S * dpr) || canvas.height !== Math.round(h * S * dpr)) {
    canvas.width = Math.round(w * S * dpr);
    canvas.height = Math.round(h * S * dpr);
  }
  let buf = canvas._buf;
  if (!buf || buf.width !== w || buf.height !== h) {
    buf = canvas._buf = document.createElement("canvas");
    buf.width = w;
    buf.height = h;
  }
  const ctx = buf.getContext("2d");
  return {
    ctx,
    w,
    h,
    show() {
      const out = canvas.getContext("2d");
      out.imageSmoothingEnabled = false;
      out.clearRect(0, 0, canvas.width, canvas.height);
      out.drawImage(buf, 0, 0, canvas.width, canvas.height);
    },
  };
}

// --- the Threshold ----------------------------------------------------------------

const DUSK = ["#120d24", "#1a1230", "#261838", "#37203c", "#4f283d", "#6c313b", "#8e3d39", "#b45036", "#d76a3a", "#ec9050"];

export function drawThreshold(canvas, t, embers = []) {
  const S = innerWidth < 640 ? 3 : 4;
  const { ctx, w, h, show } = pixelCanvas(canvas, S);
  const ground = Math.round(h * 0.86);
  // the sky in bands
  const bh = ground / DUSK.length;
  DUSK.forEach((c, k) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, Math.floor(k * bh), w, Math.ceil(bh) + 1);
  });
  // stars in the high bands
  for (let k = 0; k < 60; k++) {
    const x = (k * 97) % w;
    const y = (k * 53) % Math.round(ground * 0.45);
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + k));
    star(ctx, x, y, k % 11 === 0, "#f6dc9e");
  }
  ctx.globalAlpha = 1;
  // the sun going down behind the hills
  const sx = Math.round(w * 0.18);
  ctx.fillStyle = "#ffcf7a";
  for (let r = 0; r < 7; r++) {
    const half = Math.round(Math.sqrt(49 - (r - 7) ** 2));
    ctx.fillRect(sx - half, ground - 12 - r + 7, half * 2, 1);
  }
  // two ranges of hills
  for (const [col, amp, f, off] of [
    ["#3a1d2c", 12, 23, 0],
    ["#22121b", 7, 11, 3],
  ]) {
    ctx.fillStyle = col;
    for (let x = 0; x < w; x++) {
      const y = Math.round(amp * (0.6 + 0.4 * Math.sin(x / f + off) + 0.25 * Math.sin(x / (f / 2.7) + off * 2)));
      ctx.fillRect(x, ground - y - (col === "#3a1d2c" ? 8 : 0), 1, y + 10);
    }
  }
  // the ground
  ctx.fillStyle = "#1a120d";
  ctx.fillRect(0, ground, w, h - ground);
  ctx.fillStyle = "#3b2a1c";
  ctx.fillRect(0, ground, w, 1);
  ctx.fillStyle = "#2a1d14";
  for (let x = 0; x < w; x += 7) ctx.fillRect(x, ground + 2 + (x % 3), 3, 1);
  // the temple, centred, its foot on the ground
  const tw = clamp(Math.round(w * 0.46), 60, 150);
  const th = Math.round(tw * 0.78);
  const tx = Math.round((w - tw) / 2);
  temple(ctx, tx, ground, tw, th, t, 1);
  // a torch on a pole either side of the steps
  for (const x of [tx - 10, tx + tw + 8]) {
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1, ground - 22, 3, 22);
    ctx.fillStyle = "#6b4423";
    ctx.fillRect(x, ground - 22, 1, 21);
    ctx.fillStyle = "#3a2614";
    ctx.fillRect(x - 2, ground - 23, 5, 2);
    flame(ctx, x, ground - 23, t + x, true);
    // their warm light on the ground
    ctx.globalAlpha = 0.16 + 0.04 * Math.sin(t * 13 + x);
    ctx.fillStyle = "#ff8a3c";
    ctx.fillRect(x - 14, ground, 29, 3);
    ctx.fillRect(x - 8, ground - 30, 17, 30);
    ctx.globalAlpha = 1;
  }
  // embers rising off them
  ctx.fillStyle = "#ffb43a";
  for (const e of embers) {
    ctx.globalAlpha = clamp(e.life, 0, 1);
    ctx.fillRect(Math.round(e.x * w), Math.round(e.y * h), 1, 1);
  }
  ctx.globalAlpha = 1;
  show();
  return { w, h, ground, torches: [(tx - 10) / w, (tx + tw + 8) / w], top: (ground - 26) / h };
}

// --- the Sky --------------------------------------------------------------------

// The night over the last chamber. Its stars wander until the chamber's
// trap goes off, then gather into WRITE TO ME across the top of the sky,
// the way the 3D ruin writes the contact in the stars.
export function makeSky(canvas) {
  let targets = [];
  let stars = [];
  let size = "";
  let gather = 0;
  let gathering = false;

  function layout(w, h) {
    // the words, set in the pixel font at its own size, read back as points
    const c = document.createElement("canvas");
    const text = "WRITE TO ME";
    c.width = text.length * 8 + 4;
    c.height = 12;
    const x = c.getContext("2d");
    x.font = '8px "Press Start 2P", monospace';
    x.textBaseline = "top";
    x.fillStyle = "#fff";
    x.fillText(text, 2, 2);
    const data = x.getImageData(0, 0, c.width, c.height).data;
    const ox = Math.round((w - c.width) / 2);
    const oy = Math.round(h * 0.07);
    targets = [];
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (data[(y * c.width + i) * 4 + 3] > 140) targets.push([ox + i, oy + y]);
    const n = Math.max(targets.length, 160);
    stars = Array.from({ length: n }, (_, k) => ({
      x: (k * 73.13) % w,
      y: (k * 41.7) % h,
      tw: (k * 0.618) % 1,
      bright: k % 13 === 0,
      to: targets[k] ?? null,
    }));
  }

  return {
    gather() {
      gathering = true;
    },
    get gathered() {
      return gather;
    },
    draw(t, dt = 0, still = false) {
      const S = innerWidth < 640 ? 2 : 3;
      const { ctx, w, h, show } = pixelCanvas(canvas, S);
      if (size !== `${w}x${h}`) {
        size = `${w}x${h}`;
        layout(w, h);
      }
      if (gathering) gather = still ? 1 : Math.min(1, gather + dt * 0.45);
      const g = 1 - (1 - gather) ** 3;
      const bands = ["#03040b", "#05071a", "#080c22", "#0b112b", "#0e1633"];
      const bh = h / bands.length;
      bands.forEach((c, k) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, Math.floor(k * bh), w, Math.ceil(bh) + 1);
      });
      for (const s of stars) {
        const tw = still ? 0.8 : 0.35 + 0.65 * Math.abs(Math.sin(t * 1.1 + s.tw * 17));
        let x = s.x;
        let y = s.y;
        if (s.to) {
          x = s.x + (s.to[0] - s.x) * g;
          y = s.y + (s.to[1] - s.y) * g;
        }
        ctx.globalAlpha = s.to && g > 0.95 ? 1 : tw;
        star(ctx, Math.round(x), Math.round(y), s.bright && g < 0.5, s.to && g > 0.5 ? "#f2f7ff" : "#dfe8ff");
      }
      ctx.globalAlpha = 1;
      // a shooting star now and then
      const p = (t % 9) / 1.2;
      if (!still && p < 1) {
        const x0 = Math.round(w * 0.8 - p * w * 0.4);
        const y0 = Math.round(h * 0.2 + p * h * 0.12);
        for (let k = 0; k < 8; k++) {
          ctx.globalAlpha = (1 - k / 8) * (1 - p);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x0 + k * 2, y0 - Math.round(k * 0.6), 1, 1);
        }
        ctx.globalAlpha = 1;
      }
      show();
    },
  };
}

// --- the small sprites set into the page ---------------------------------------

export function drawSprite(canvas, t = 0) {
  const kind = canvas.dataset.sprite;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const owner = canvas.closest("[data-trigger]");
  const on = owner?.classList.contains("is-on");
  if (kind === "knight") {
    const pose = owner?.classList.contains("is-salute") ? "salute" : on ? "awake" : "asleep";
    ctx.drawImage(knight(canvas.dataset.accent, canvas.dataset.gear, pose), 0, 0);
  } else if (kind === "brazier") {
    brazier(ctx, 0, 8, on, t);
  } else if (kind === "drone") {
    drone(ctx, 0, 0, t, canvas.dataset.accent ?? "#22e8ff");
  } else if (kind === "projector") {
    projector(ctx, 0, 0, t);
  }
}
