// The dungeon down the side of the classic page: the 3D ruin drawn again as a
// 16-bit cross-section, seven storeys deep, one to a chamber, with the hero
// walking through it.
//
// The storeys zig-zag: the Threshold runs left to right under the dusk sky,
// a ladder in the temple's door drops to the Tablets, which run back right
// to left, another ladder drops to the Service, and so on down to the Sky,
// where the back wall has fallen away and the stars show through. Each storey
// is lit in its chamber's colour (COLOURS, shared with the 3D ruin): circuit
// veins in the mortar with a pulse running through them, wall torches, and
// the chamber's own things: the temple front, two tablets, two pressure
// plates, two projectors throwing the apps' first screens, three pillars of
// the stack, five knights under their sconces, and the open night.
//
// It works two ways:
// - Scrolling (the default), the page's position is the hero's: each
//   section is a storey, its first seven-eighths the walk across and the
//   rest the ladder down. The hero eases after it, walking or climbing as it
//   goes, faces the way it is going and idles when the page stops.
// - Playing (the Play button, or P), the keys walk, climb and jump, and E
//   uses what is near; the page follows the hero from chamber to chamber.
//
// Either way, passing a plate, a pillar, a knight or the stars sets it off,
// and the page is told (onTrigger), so the same thing happens in the text.
//
// Everything is drawn at one pixel a pixel into a small buffer, then scaled
// up by a whole number with smoothing off. The light is 2D too: a darkness
// layer with stepped holes cut for the torch, the sconces and the
// technology, and their colours added back on top.
import { hero as heroSprites, pick, torch, flame, brazier, knight, drone, projector, tablet, pillar, plate, temple, star, INK } from "./sprites.js";
import { COLOURS, ROMAN } from "@/ruin/colours.js";
import { workflow } from "@/data.js";
import wallUrl from "@/assets/classic/wall.png";
import brickUrl from "@/assets/classic/brick.png";
import floorUrl from "@/assets/classic/floor.png";

export const W = 112; // the world's width, in its own pixels
const SH = 56; // a storey, floor to floor
const SKY = 40; // sky over the Threshold
const N = 7;
const WORLD_H = SKY + N * SH + 6;
const WALK = 0.88; // the share of a section that is the walk across its storey

const fy = (i) => SKY + (i + 1) * SH - 4; // the floor a storey stands on
const top = (i) => SKY + i * SH; // its ceiling
const LADDER = [94, 14, 98, 14, 98, 14]; // the ladder down from each storey
const start = (i) => (i === 0 ? 10 : LADDER[i - 1]);
const end = (i) => (i === N - 1 ? 104 : LADDER[i]);
const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;
const colour = (i) => (COLOURS[i] == null ? "#ffb43a" : hex(COLOURS[i]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The things in each storey. `x` is the centre; a trigger goes off when the
// hero passes it. `use` is what E does near it.
const PILLAR_COLOURS = ["#4f8fd8", "#ff4a3a", "#61dafb"];
const KNIGHTS = workflow.steps.slice(0, 5);
const THINGS = [
  { id: "tablet-0", floor: 1, x: 69, use: true },
  { id: "tablet-1", floor: 1, x: 39, use: true },
  { id: "job-0", floor: 2, x: 36, plate: true },
  { id: "job-1", floor: 2, x: 68, plate: true },
  { id: "project-0", floor: 3, x: 70, use: true },
  { id: "project-1", floor: 3, x: 36, use: true },
  { id: "layer-0", floor: 4, x: 35 },
  { id: "layer-1", floor: 4, x: 55 },
  { id: "layer-2", floor: 4, x: 75 },
  ...KNIGHTS.map((_, k) => ({ id: `knight-${k}`, floor: 5, x: 92 - k * 16, use: true })),
  { id: "stars", floor: 6, x: 80 },
];
const TORCHES = [
  [1, 24], [1, 88],
  [2, 20], [2, 52], [2, 84],
  [3, 53], [3, 90],
  [4, 20], [4, 90],
  [6, 24],
];

// where the walk puts the hero at u (storey + progress through its section)
function along(u) {
  const i = clamp(Math.floor(u), 0, N - 1);
  const p = clamp(u - i, 0, 1);
  if (i === N - 1 || p <= WALK) {
    const q = i === N - 1 ? p : p / WALK;
    return { x: start(i) + (end(i) - start(i)) * q, y: fy(i), climb: false, floor: i };
  }
  const c = (p - WALK) / (1 - WALK);
  return { x: LADDER[i], y: fy(i) + (fy(i + 1) - fy(i)) * c, climb: true, floor: i };
}
// and back: the u of a place on a storey's floor
function uAt(floor, x) {
  if (floor === N - 1) return floor + clamp((x - start(floor)) / (end(floor) - start(floor)), 0, 1);
  return floor + clamp((x - start(floor)) / (end(floor) - start(floor)), 0, 1) * WALK;
}
const floorOf = (y) => clamp(Math.ceil((y + 4 - SKY) / SH) - 1, 0, N - 1);

function image(url) {
  const img = new Image();
  img.src = url;
  return img;
}

// a light's stepped falloff, cut out of the darkness
function hole(ctx, x, y, r, s) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(0,0,0,${s})`);
  g.addColorStop(0.4, `rgba(0,0,0,${s})`);
  g.addColorStop(0.41, `rgba(0,0,0,${s * 0.7})`);
  g.addColorStop(0.66, `rgba(0,0,0,${s * 0.7})`);
  g.addColorStop(0.67, `rgba(0,0,0,${s * 0.38})`);
  g.addColorStop(0.9, `rgba(0,0,0,${s * 0.38})`);
  g.addColorStop(0.91, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function glow(ctx, x, y, r, col, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(0.5, col);
  g.addColorStop(0.51, "rgba(0,0,0,0)");
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = col;
  ctx.globalAlpha = a * 0.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

const E_GLYPH = ["kkk", "k..", "kk.", "k..", "kkk"];

export function mountDungeon(root, opts) {
  const { sections, holos = [], reduced = false, onTrigger = () => {}, onFloor = () => {}, onInteract = () => {}, onShake = () => {} } = opts;
  const view = root.querySelector("canvas");
  const out = view.getContext("2d");
  const buf = document.createElement("canvas");
  const ctx = buf.getContext("2d");
  const dark = document.createElement("canvas");
  const dctx = dark.getContext("2d");
  const sprites = heroSprites();
  const tiles = { wall: image(wallUrl), brick: image(brickUrl), floor: image(floorUrl) };
  const pats = {};
  const shots = holos.map(image);
  const band = matchMedia("(max-width: 1023px)");

  // what has gone off, and how far each thing has moved for it
  const fired = new Set();
  const anim = new Map(); // id -> 0..1
  const salute = new Map(); // knight id -> time it salutes until
  let stars = Array.from({ length: 70 }, (_, k) => ({
    x: 36 + ((k * 37) % 76),
    y: top(6) + 3 + ((k * 53) % 40),
    tw: (k * 0.37) % 1,
    bright: k % 9 === 0,
  }));

  let S = 2;
  let vw = W;
  let vh = 200;
  let dpr = 1;
  let camY = 0;
  let camSet = false;

  // the hero
  const me = { x: start(0), y: fy(0), u: 0, face: 1, dist: 0, still: 0, climb: false, vx: 0, vy: 0, ground: true, ladder: false };
  const onLadder = () => me.ladder !== false;
  let target = 0;
  const bot = { x: me.x - 12, y: me.y - 34 };

  // the page
  let tops = [];
  let docH = 1;
  const measure = () => {
    tops = sections.map((s) => s.getBoundingClientRect().top + scrollY);
    docH = document.documentElement.scrollHeight;
  };
  const fromScroll = () => {
    const max = Math.max(1, docH - innerHeight);
    const a = scrollY + innerHeight * clamp(scrollY / max, 0, 1);
    let i = 0;
    while (i < N - 1 && a >= tops[i + 1]) i++;
    const next = i < N - 1 ? tops[i + 1] : docH;
    return i + clamp((a - tops[i]) / Math.max(1, next - tops[i]), 0, 1);
  };

  let playing = false;
  const keys = new Set();

  function size() {
    const r = root.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    S = band.matches && !playing ? Math.max(2, Math.floor(r.height / 30)) : Math.max(2, Math.floor(r.width / W));
    vw = Math.ceil(r.width / S);
    vh = Math.ceil(r.height / S);
    buf.width = dark.width = vw;
    buf.height = dark.height = vh;
    view.width = Math.round(vw * S * dpr);
    view.height = Math.round(vh * S * dpr);
    view.style.width = `${vw * S}px`;
    view.style.height = `${vh * S}px`;
    camSet = false;
    measure();
  }

  function pattern(name) {
    if (!pats[name] && tiles[name].complete && tiles[name].naturalWidth) pats[name] = ctx.createPattern(tiles[name], "repeat");
    return pats[name] ?? "#2b221b";
  }

  function fire(id, fromPage = false) {
    if (fired.has(id)) return;
    fired.add(id);
    if (!anim.has(id)) anim.set(id, reduced ? 1 : 0);
    if (!fromPage) onTrigger(id);
  }

  // --- drawing -------------------------------------------------------------------

  function background(ox, t) {
    // rock everywhere, then the sky over the Threshold
    ctx.fillStyle = "#0d0907";
    ctx.fillRect(-ox, camY, vw, vh);
    const bands = ["#120d24", "#1d1430", "#2c1a38", "#45233c", "#6a2e3a", "#94403a", "#c25e3c", "#e3894a"];
    const skyTop = Math.min(camY, 0) - 4;
    const bh = (fy(0) - skyTop) / bands.length;
    bands.forEach((c, k) => {
      ctx.fillStyle = c;
      ctx.fillRect(-ox, Math.floor(skyTop + k * bh), vw, Math.ceil(bh) + 1);
    });
    // the low sun and the hills
    ctx.fillStyle = "#ffcf7a";
    ctx.fillRect(18, fy(0) - 12, 8, 2);
    ctx.fillRect(16, fy(0) - 10, 12, 3);
    ctx.fillStyle = "#24131c";
    for (let x = -ox; x < vw - ox; x++) {
      const h = 6 + Math.round(4 * Math.sin(x / 9) + 2 * Math.sin(x / 4.3));
      ctx.fillRect(x, fy(0) - h, 1, h);
    }
    for (let k = 0; k < 12; k++) star(ctx, (k * 29) % W, 2 + ((k * 13) % (SKY - 12)), (k + Math.floor(t)) % 7 === 0, "#f6dc9e");
    // the walls of the storeys under it
    for (let i = 1; i < N; i++) {
      ctx.fillStyle = pattern("wall");
      const x1 = i === N - 1 ? 36 : W - 4;
      ctx.fillRect(4, top(i), x1 - 4, SH - 4);
      if (i === N - 1) {
        // the fallen wall: the night through it
        const nb = ["#05060f", "#090b1c", "#0d1228", "#111a36"];
        nb.forEach((c, k) => {
          ctx.fillStyle = c;
          ctx.fillRect(36, top(i) + k * 13, W - 36, 14);
        });
        // the broken edge
        ctx.fillStyle = pattern("wall");
        for (let y = top(i); y < fy(i); y += 4) ctx.fillRect(36, y, 2 + ((y * 7) % 5), 4);
        // the moon
        ctx.fillStyle = "#e8ecff";
        ctx.fillRect(92, top(i) + 6, 6, 6);
        ctx.fillRect(91, top(i) + 7, 8, 4);
        ctx.fillStyle = "#c6cce6";
        ctx.fillRect(94, top(i) + 8, 2, 2);
      }
      // side walls of brick
      ctx.fillStyle = pattern("brick");
      ctx.fillRect(0, top(i), 4, SH);
      if (i < N - 1) ctx.fillRect(W - 4, top(i), 4, SH);
    }
  }

  function veins(t) {
    for (let i = 1; i < N; i++) {
      const x1 = i === N - 1 ? 36 : W - 4;
      for (let y = top(i) + 15; y < fy(i); y += 16) {
        for (let x = 4; x < x1; x++) {
          if (((x >> 2) + (y >> 4)) % 5 === 3) continue;
          // the pulse runs towards the hero
          const d = Math.abs(x - me.x) + Math.abs(y - me.y) * 0.5;
          const a = 0.18 + 0.6 * Math.max(0, Math.sin(d / 5 + t * 5)) ** 6;
          let c = colour(i);
          if (i === 5) c = KNIGHTS[clamp(Math.floor((W - 4 - x) / ((W - 8) / 5)), 0, 4)].accent;
          ctx.globalAlpha = a;
          ctx.fillStyle = c;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function slabs() {
    for (let i = 0; i < N; i++) {
      ctx.fillStyle = pattern("floor");
      ctx.fillRect(0, fy(i), W, 4);
      ctx.fillStyle = "#6b5a46";
      ctx.fillRect(0, fy(i), W, 1);
      if (i < N - 1) {
        // the hole the ladder goes down
        ctx.fillStyle = "#050302";
        ctx.fillRect(LADDER[i] - 5, fy(i), 10, 4);
      }
    }
    // the ledge out into the night
    ctx.fillStyle = INK;
    ctx.fillRect(W - 2, fy(N - 1), 2, 6);
  }

  function ladders() {
    for (let i = 0; i < N - 1; i++) {
      const x = LADDER[i];
      const y0 = fy(i) - 3;
      const y1 = fy(i + 1);
      ctx.fillStyle = INK;
      ctx.fillRect(x - 5, y0, 3, y1 - y0);
      ctx.fillRect(x + 2, y0, 3, y1 - y0);
      ctx.fillStyle = "#7a5332";
      ctx.fillRect(x - 4, y0, 1, y1 - y0);
      ctx.fillRect(x + 3, y0, 1, y1 - y0);
      for (let y = y0 + 3; y < y1; y += 4) {
        ctx.fillStyle = INK;
        ctx.fillRect(x - 3, y, 6, 2);
        ctx.fillStyle = "#9a6c42";
        ctx.fillRect(x - 3, y, 6, 1);
      }
    }
  }

  function things(t, dt) {
    // Threshold: the temple front, the ladder in its door
    temple(ctx, 78, fy(0), 32, 38, t, 1);
    for (const x of [72, 112 - 2]) {
      ctx.fillStyle = INK;
      ctx.fillRect(x, fy(0) - 14, 2, 14);
      flame(ctx, x + 1, fy(0) - 14, t + x);
    }
    // Tablets
    THINGS.filter((s) => s.floor === 1).forEach((s) => tablet(ctx, s.x - 7, fy(1) - 18, fired.has(s.id) ? 1 : 0));
    // Service: plates, and the stone over each that drops away from a red rune
    THINGS.filter((s) => s.floor === 2).forEach((s) => {
      const k = anim.get(s.id) ?? 0;
      plate(ctx, s.x - 6, fy(2), k > 0);
      const y = fy(2) - 34;
      ctx.fillStyle = "#050302";
      ctx.fillRect(s.x - 6, y, 12, 12);
      if (k > 0) {
        ctx.fillStyle = "#ff2a3a";
        ctx.globalAlpha = k;
        ctx.fillRect(s.x - 3, y + 3, 6, 1);
        ctx.fillRect(s.x - 1, y + 3, 2, 6);
        ctx.fillRect(s.x - 3, y + 8, 6, 1);
        ctx.globalAlpha = 1;
      }
      const drop = Math.round(k * 26);
      ctx.fillStyle = INK;
      ctx.fillRect(s.x - 7, y - 1 + drop, 14, 14);
      ctx.fillStyle = pattern("wall");
      ctx.fillRect(s.x - 6, y + drop, 12, 12);
      ctx.fillStyle = "#46382b";
      ctx.fillRect(s.x - 6, y + drop, 12, 1);
    });
    // Works: the projectors
    THINGS.filter((s) => s.floor === 3).forEach((s) => projector(ctx, s.x - 6, fy(3) - 9, t + s.x, "#22e8ff"));
    // Tools: the pillars rise
    THINGS.filter((s) => s.floor === 4).forEach((s, k) => pillar(ctx, s.x - 5, fy(4), 34, ease(anim.get(s.id) ?? 0), PILLAR_COLOURS[k]));
    // Shrine: the knights and their sconces
    THINGS.filter((s) => s.floor === 5).forEach((s, k) => {
      const on = fired.has(s.id);
      const pose = salute.get(s.id) > t ? "salute" : on ? "awake" : "asleep";
      ctx.drawImage(knight(KNIGHTS[k].accent, KNIGHTS[k].gear, pose), s.x - 8, fy(5) - 24);
      brazier(ctx, s.x - 6, fy(5) - 40, on, t + k * 0.21);
    });
    void dt;
  }

  // the parts that shine, drawn over the dark
  function emissive(t) {
    veins(t);
    for (const [i, x] of TORCHES) torch(ctx, x, fy(i) - 20, t + x * 0.13);
    // the projectors' holograms: each app's first screen, in cyan
    THINGS.filter((s) => s.floor === 3).forEach((s, k) => {
      const img = shots[k];
      const flick = 0.75 + 0.25 * Math.sin(t * 23 + k) * Math.sin(t * 7);
      const x = s.x - 5;
      const y = fy(3) - 36;
      ctx.globalAlpha = 0.25 * flick;
      ctx.fillStyle = "#22e8ff";
      ctx.beginPath();
      ctx.moveTo(s.x - 1, fy(3) - 8);
      ctx.lineTo(x - 1, y + 23);
      ctx.lineTo(x + 11, y + 23);
      ctx.lineTo(s.x + 1, fy(3) - 8);
      ctx.fill();
      ctx.globalAlpha = 0.85 * flick;
      if (img?.complete && img.naturalWidth) ctx.drawImage(img, x, y, 10, 22);
      ctx.globalAlpha = 0.35 * flick;
      ctx.fillStyle = "#22e8ff";
      ctx.fillRect(x, y, 10, 22);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#001a1f";
      for (let r = (Math.floor(t * 12) % 3); r < 22; r += 3) ctx.fillRect(x, y + r, 10, 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#9ff6ff";
      ctx.fillRect(x - 1, y - 1, 12, 1);
      ctx.fillRect(x - 1, y + 22, 12, 1);
    });
    // the Shrine's lit braziers and the knights' visors
    THINGS.filter((s) => s.floor === 5).forEach((s, k) => {
      if (!fired.has(s.id)) return;
      flame(ctx, s.x - 2, fy(5) - 39, t + k * 0.3);
      flame(ctx, s.x + 1, fy(5) - 39, t + k * 0.3 + 0.2);
      ctx.fillStyle = KNIGHTS[k].accent;
      ctx.fillRect(s.x - 3, fy(5) - 21, 6, 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(s.x - 1, fy(5) - 21, 2, 1);
    });
    // the pillars' logos and the Service's runes are lit too; the stars
    const sk = ease(anim.get("stars") ?? 0);
    for (const s of stars) {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + s.tw * 9));
      ctx.globalAlpha = tw;
      // gathered, they make a ring around the moon: the contact, in the sky
      const a = s.tw * Math.PI * 2;
      const gx = 95 + Math.round(Math.cos(a) * 16);
      const gy = top(6) + 9 + Math.round(Math.sin(a) * 10);
      star(ctx, Math.round(s.x + (gx - s.x) * sk), Math.round(s.y + (gy - s.y) * sk), s.bright);
    }
    ctx.globalAlpha = 1;
    // the chambers' numerals, in their colours
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textBaseline = "top";
    for (let i = 0; i < N; i++) {
      ctx.fillStyle = i === 0 ? "#f6dc9e" : colour(i);
      ctx.globalAlpha = i === floorOf(me.y) ? 1 : 0.55;
      const label = ROMAN[i];
      const x = i % 2 === 0 ? 8 : W - 8 - label.length * 8;
      ctx.fillText(label, x, (i === 0 ? 4 : top(i) + 4));
    }
    ctx.globalAlpha = 1;
  }

  function drawHero(t) {
    const x = Math.round(me.x - 8);
    const y = Math.round(me.y - 24);
    let img;
    if (me.climb) img = pick(sprites.climb, me.dist / 4);
    else if (!me.ground) img = sprites.jump;
    else if (me.still > 0.18) img = pick(sprites.idle, t * 1.6);
    else img = pick(sprites.walk, me.dist / 3);
    if (me.face > 0 || me.climb) ctx.drawImage(img, x, y);
    else {
      ctx.save();
      ctx.translate(x + 16, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    }
  }
  function drawTorch(t) {
    if (me.climb) return null;
    const x = Math.round(me.x - 8) + (me.face > 0 ? 12 : 3);
    const y = Math.round(me.y - 24);
    ctx.fillStyle = "#6b4423";
    ctx.fillRect(x, y + 5, 1, 7);
    ctx.fillStyle = INK;
    ctx.fillRect(x, y + 4, 1, 1);
    flame(ctx, x, y + 4, t);
    return { x, y: y + 1 };
  }

  function lights(ox, t, torchAt) {
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.globalCompositeOperation = "source-over";
    dctx.clearRect(0, 0, vw, vh);
    dctx.translate(ox, -camY);
    dctx.fillStyle = "rgba(6,3,2,0.9)";
    dctx.fillRect(-ox, camY, vw, vh);
    // the dusk and the night are lighter
    dctx.clearRect(-ox, Math.min(camY, -10), vw, fy(0) - Math.min(camY, -10) + 4);
    dctx.fillStyle = "rgba(10,6,14,0.12)";
    dctx.fillRect(-ox, Math.min(camY, -10), vw, fy(0) - Math.min(camY, -10) + 4);
    dctx.clearRect(36, top(6), W - 36, SH - 4);
    dctx.fillStyle = "rgba(2,3,12,0.45)";
    dctx.fillRect(36, top(6), W - 36, SH - 4);
    dctx.globalCompositeOperation = "destination-out";
    const flick = 1 + 0.06 * Math.sin(t * 17) + 0.04 * Math.sin(t * 29);
    if (torchAt) hole(dctx, torchAt.x, torchAt.y, 46 * flick, 1);
    else hole(dctx, me.x, me.y - 16, 30, 0.9);
    hole(dctx, bot.x + 5, bot.y + 6, 18, 0.8);
    for (const [i, x] of TORCHES) hole(dctx, x, fy(i) - 27, 26 * flick, 0.85);
    hole(dctx, 72, fy(0) - 20, 20, 0.6);
    THINGS.forEach((s) => {
      const on = fired.has(s.id);
      if (s.floor === 3) hole(dctx, s.x, fy(3) - 24, 24, 0.85);
      if (s.floor === 5 && on) hole(dctx, s.x, fy(5) - 40, 26 * flick, 0.9);
      if (s.floor === 2 && on) hole(dctx, s.x, fy(2) - 24, 16, 0.7);
      if (s.floor === 4 && on) hole(dctx, s.x, fy(4) - 22, 18, 0.7);
      if (s.floor === 1 && on) hole(dctx, s.x, fy(1) - 12, 16, 0.6);
    });
    ctx.drawImage(dark, -ox, camY);
    // the colours the lights throw
    ctx.globalCompositeOperation = "lighter";
    if (torchAt) glow(ctx, torchAt.x, torchAt.y, 30 * flick, "rgba(255,140,50,0.5)", 0.35);
    for (const [i, x] of TORCHES) glow(ctx, x, fy(i) - 27, 16 * flick, "rgba(255,140,50,0.5)", 0.3);
    THINGS.forEach((s) => {
      if (s.floor === 3) glow(ctx, s.x, fy(3) - 24, 18, "rgba(34,232,255,0.5)", 0.3);
      if (s.floor === 5 && fired.has(s.id)) glow(ctx, s.x, fy(5) - 40, 18 * flick, "rgba(255,140,50,0.5)", 0.35);
      if (s.floor === 2 && fired.has(s.id)) glow(ctx, s.x, fy(2) - 24, 12, "rgba(255,42,58,0.6)", 0.35);
      if (s.floor === 4 && fired.has(s.id)) glow(ctx, s.x, fy(4) - 26, 12, "rgba(61,255,138,0.6)", 0.3);
    });
    ctx.globalCompositeOperation = "source-over";
  }

  function prompt(t) {
    if (!playing) return;
    const near = nearest();
    if (!near) return;
    const x = Math.round(me.x - 4);
    const y = Math.round(me.y - 36 + Math.sin(t * 5));
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1, y - 1, 9, 9);
    ctx.fillStyle = "#f6dc9e";
    ctx.fillRect(x, y, 7, 7);
    ctx.fillStyle = INK;
    ctx.fillRect(x + 2, y + 7, 3, 2);
    E_GLYPH.forEach((row, r) => [...row].forEach((c, k) => c === "k" && ctx.fillRect(x + 2 + k, y + 1 + r, 1, 1)));
  }

  function nearest() {
    const f = floorOf(me.y);
    let best = null;
    for (const s of THINGS) {
      if (!s.use || s.floor !== f || me.climb) continue;
      const d = Math.abs(s.x - me.x);
      if (d < 10 && (!best || d < best.d)) best = { ...s, d };
    }
    return best;
  }

  // --- moving ------------------------------------------------------------------

  function walkTo(u, dt) {
    const before = { x: me.x, y: me.y };
    me.u = reduced ? u : me.u + (u - me.u) * Math.min(1, dt * 7);
    if (Math.abs(u - me.u) < 0.0005) me.u = u;
    const p = along(me.u);
    me.x = p.x;
    me.y = p.y;
    me.climb = p.climb;
    me.ground = true;
    const moved = Math.abs(me.x - before.x) + Math.abs(me.y - before.y);
    if (me.x - before.x > 0.05) me.face = 1;
    else if (me.x - before.x < -0.05) me.face = -1;
    me.dist += moved;
    me.still = moved > 0.05 ? 0 : me.still + dt;
    // everything the walk has passed goes off
    for (const s of THINGS) if (uAt(s.floor, s.x) <= me.u + 0.001) fire(s.id);
  }

  let lastFloor = 0;
  function play(dt) {
    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    const up = keys.has("ArrowUp") || keys.has("KeyW");
    const down = keys.has("ArrowDown") || keys.has("KeyS");
    const run = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const f = floorOf(me.y);
    const before = { x: me.x, y: me.y };
    // on a ladder?
    const below = f < N - 1 && Math.abs(me.x - LADDER[f]) < 5; // standing over the ladder down
    const above = f > 0 && Math.abs(me.x - LADDER[f - 1]) < 5; // at the foot of the ladder up
    if (!onLadder() && me.ground && down && below) {
      me.ladder = f;
      me.x = LADDER[f];
    } else if (!onLadder() && me.ground && up && above) {
      me.ladder = f - 1;
      me.x = LADDER[f - 1];
    }
    if (onLadder()) {
      const i = me.ladder;
      me.ground = true;
      const v = (up ? -1 : 0) + (down ? 1 : 0);
      me.y += v * 46 * dt;
      if (me.y <= fy(i)) {
        me.y = fy(i);
        me.ladder = false;
      } else if (me.y >= fy(i + 1)) {
        me.y = fy(i + 1);
        me.ladder = false;
      }
      if ((left || right) && (me.y === fy(i) || me.y === fy(i + 1))) me.ladder = false;
    } else {
      const speed = run ? 96 : 58;
      const want = (right ? 1 : 0) - (left ? 1 : 0);
      me.vx += (want * speed - me.vx) * Math.min(1, dt * 14);
      me.x += me.vx * dt;
      const fl = floorOf(me.y - 1);
      const x1 = fl === N - 1 ? W - 3 : W - 10;
      me.x = clamp(me.x, 9, x1);
      if (want) me.face = want;
      if (me.ground && (keys.has("Space") || (up && !above))) {
        me.vy = -118;
        me.ground = false;
      }
      if (!me.ground) {
        me.vy += 380 * dt;
        const floorY = fy(floorOf(me.y - 1));
        me.y += me.vy * dt;
        if (me.y >= floorY) {
          me.y = floorY;
          me.vy = 0;
          me.ground = true;
        }
      }
    }
    me.climb = onLadder();
    const moved = Math.abs(me.x - before.x) + Math.abs(me.y - before.y);
    me.dist += moved;
    me.still = moved > 0.05 ? 0 : me.still + dt;
    const now = floorOf(me.y - 0.5);
    me.u = me.climb ? me.ladder + WALK + ((me.y - fy(me.ladder)) / SH) * (1 - WALK) : uAt(now, me.x);
    if (now !== lastFloor) {
      lastFloor = now;
      onFloor(now);
    }
    for (const s of THINGS) {
      if (s.floor !== now || me.climb) continue;
      const d = Math.abs(s.x - me.x);
      if (s.plate ? d < 6 && me.ground : d < 9) {
        if (!fired.has(s.id) && s.plate) onShake();
        fire(s.id);
      }
    }
  }

  function interact(t) {
    const s = nearest();
    if (!s) return;
    if (s.id.startsWith("knight")) salute.set(s.id, t + 1.6);
    fire(s.id);
    onInteract(s.id);
  }

  // --- the loop --------------------------------------------------------------
  //
  // A frame's timestamp can be a little earlier than the moment the loop was
  // started (performance.now() in kick), so the step is never let below
  // zero. And whatever happens inside a frame, the next one is still asked
  // for: one bad frame must never leave the dungeon black.

  let t = 0;
  let last = performance.now();
  let raf = 0;
  let warned = false;
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    raf = 0;
    try {
      step(dt);
    } catch (e) {
      if (!warned) console.warn("classic: dungeon frame", e);
      warned = true;
    }
    const busy = playing || Math.abs(target - me.u) > 0.0005 || !reduced;
    if (busy && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function step(dt) {
    if (!vw || !vh) return; // not laid out yet
    t += dt;
    if (playing) play(dt);
    else walkTo(target, dt);
    for (const [id, k] of anim) if (k < 1) anim.set(id, Math.min(1, k + dt * 1.4));

    // the drone keeps up, behind and above
    const bx = me.x - me.face * 13 - 5;
    const by = me.y - 38 + Math.sin(t * 2.2) * 2;
    bot.x += (bx - bot.x) * (reduced ? 1 : Math.min(1, dt * 3));
    bot.y += (by - bot.y) * (reduced ? 1 : Math.min(1, dt * 3));

    // the camera
    const ox = Math.round((vw - W) / 2);
    let want = vh >= WORLD_H + 20 ? (WORLD_H - vh) / 2 : clamp(me.y - Math.min(vh * 0.62, vh - 5), -20, WORLD_H - vh);
    if (!camSet || reduced) {
      camY = want;
      camSet = true;
    } else camY += (want - camY) * Math.min(1, dt * 4);
    camY = Math.round(camY);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.translate(ox, -camY);
    const tt = reduced ? 0 : t;
    background(ox, tt);
    slabs();
    ladders();
    things(tt, dt);
    drawHero(tt);
    drone(ctx, Math.round(bot.x), Math.round(bot.y), tt, colour(floorOf(me.y)));
    const torchAt = drawTorch(tt);
    lights(ox, tt, torchAt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(ox, -camY);
    emissive(tt);
    if (torchAt) flame(ctx, torchAt.x, torchAt.y + 3, tt);
    drone(ctx, Math.round(bot.x), Math.round(bot.y), tt, colour(floorOf(me.y)));
    prompt(tt);

    out.imageSmoothingEnabled = false;
    out.clearRect(0, 0, view.width, view.height);
    out.drawImage(buf, 0, 0, view.width, view.height);
  }
  const kick = () => {
    if (!raf && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  // --- wiring ---------------------------------------------------------------------

  const onScroll = () => {
    if (playing) return;
    target = fromScroll();
    kick();
  };
  addEventListener("scroll", onScroll, { passive: true });
  const ro = new ResizeObserver(() => {
    size();
    onScroll();
    kick();
  });
  ro.observe(root);
  ro.observe(document.body);
  document.addEventListener("visibilitychange", kick);
  document.fonts?.ready.then(() => {
    measure();
    onScroll();
  });
  Object.values(tiles).forEach((img) => img.addEventListener("load", kick));

  const onKey = (e) => {
    if (!playing) return;
    if (e.type === "keydown") {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
      if (e.code === "KeyE" || e.code === "Enter") {
        e.preventDefault();
        interact(t);
      }
      keys.add(e.code);
    } else keys.delete(e.code);
  };
  addEventListener("keydown", onKey);
  addEventListener("keyup", onKey);
  addEventListener("blur", () => keys.clear());

  // a click on a storey goes to its chamber
  view.addEventListener("click", (e) => {
    if (playing) return;
    const r = view.getBoundingClientRect();
    const y = (e.clientY - r.top) / S + camY;
    const i = floorOf(y + 2);
    sections[i]?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  });

  size();
  target = me.u = fromScroll();
  walkTo(target, 0);
  kick();

  return {
    fire: (id) => fire(id, true),
    press(code, down) {
      if (code === "KeyE") {
        if (down) interact(t);
        return;
      }
      if (down) keys.add(code);
      else keys.delete(code);
    },
    get playing() {
      return playing;
    },
    play(on) {
      playing = on;
      keys.clear();
      me.vx = me.vy = 0;
      me.ladder = false;
      if (on) {
        // land on the floor of the storey the walk was in
        const f = floorOf(me.y - 0.5);
        me.y = fy(f);
        me.climb = false;
        me.ground = true;
        lastFloor = f;
      } else {
        me.climb = false;
        target = fromScroll();
      }
      size();
      kick();
    },
    resize() {
      size();
      kick();
    },
  };
}

function ease(k) {
  return 1 - (1 - k) ** 3;
}
