// The 2D ruin's pixel art. Every sprite is written here as a grid of
// characters, one to a pixel, with a palette that says what each character
// paints, and baked into a small canvas the first time it is asked for. The
// dungeon (dungeon.js) and the page's own little canvases (main.js) draw these
// at whole-number positions into low-resolution buffers and scale them up with
// smoothing off, so every pixel stays a crisp square. Nothing is downloaded.
//
// The cast is the 3D ruin's, drawn again at sixteen pixels a tile:
// - the hero, an adventurer with a torch, facing right (the dungeon mirrors
//   them): four walking frames, two idle, a jump and two for a ladder;
// - the paladin knights, one per assistant, each with its colour in its
//   pauldrons and its gear in its hand, asleep, awake or saluting;
// - the drone, the tesseract projector, the brazier, the torch's flame, the
//   tablets, the stack's pillars, the pressure plate and the temple front.

export const INK = "#140d08";

const HERO = {
  k: INK,
  h: "#5a3a22",
  H: "#86603c",
  s: "#e5ad7f",
  S: "#c38a5f",
  e: INK,
  T: "#a8472f",
  t: "#73301f",
  b: "#3a2614",
  g: "#e0b864",
  p: "#4f4436",
  P: "#3a3128",
  o: "#2c1e12",
  O: "#4a3422",
  w: "#6b4423",
};

const cache = new Map();
function memo(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

// a frame from a list by any whole number, negative ones included (in JS,
// -1 % 2 is -1, which picks nothing)
export const pick = (list, n) => list[((Math.floor(n) % list.length) + list.length) % list.length];

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// paint a grid into ctx at (x, y); "." is clear
export function paint(ctx, rows, pal, x = 0, y = 0) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const col = pal[row[c]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x + c, y + r, 1, 1);
    }
  }
}

// a half grid made whole by mirroring it (for the knights, who face you)
const mirror = (rows) => rows.map((r) => r + [...r].reverse().join(""));

// --- the hero ---------------------------------------------------------------

const UPPER = [
  "......kkkkk.....",
  ".....kHHHhhk....",
  "....kHhhhhhhk...",
  "....khhhhhhhhk..",
  "....khhsssssk...",
  "....khsssseSk...",
  "....khssssssSk..",
  ".....kSsssSkk...",
  "......kSSk......",
  "....kTTTTTTk....",
  "...kTTTTTTTTk...",
  "...ktTTTTTTssk..",
  "...ktTTTTTTkk...",
  "...kbbbbgbbk....",
  "...ktTTTTTTk....",
  "....kttttttk....",
];

const BACK = [
  "......kkkk......",
  ".....kHHhhk.....",
  "....kHhhhhhk....",
  "....khhhhhhk....",
  "....khhhhhhk....",
  "....khhhhhhk....",
  ".....khhhhk.....",
  "..k...kSSk......",
  ".ksk.kTTTTk..k..",
  ".kskkTTTTTTkksk.",
  "..kTTTTTTTTTTsk.",
  "...kTTTtTTTTk...",
  "...kTTTtTTTTk...",
  "...kbbbbbbbbk...",
  "...kTTTTTTTTk...",
  "....kttttttk....",
];

// one leg, from the hip down: dx moves the foot, lift raises it
function leg(ctx, hip, dx, lift, fill) {
  const px = (x, y, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  };
  const bottom = 20 - lift;
  for (let r = 16; r <= bottom; r++) {
    const t = (r - 16) / Math.max(1, bottom - 16);
    const cx = hip + Math.round(dx * t);
    px(cx - 2, r, INK);
    px(cx - 1, r, fill);
    px(cx, r, fill);
    px(cx + 1, r, INK);
  }
  const cx = hip + dx;
  const y = 21 - lift;
  for (let i = -2; i <= 1; i++) px(cx + i, y, i === -2 || i === 1 ? INK : HERO.o);
  for (let i = -2; i <= 2; i++) px(cx + i, y + 1, i === -2 || i === 2 ? INK : i === 1 ? HERO.O : HERO.o);
  for (let i = -2; i <= 2; i++) px(cx + i, y + 2, INK);
}

function heroFrame(upper, back, front) {
  const c = canvas(16, 24);
  const ctx = c.getContext("2d");
  leg(ctx, 6, back[0], back[1], HERO.P);
  leg(ctx, 9, front[0], front[1], HERO.p);
  paint(ctx, upper, HERO);
  return c;
}

export function hero() {
  return memo("hero", () => ({
    w: 16,
    h: 24,
    // where the torch is held, from the sprite's top left, facing right
    hand: { x: 12, y: 11 },
    walk: [
      heroFrame(UPPER, [-3, 0], [3, 0]),
      heroFrame(UPPER, [-1, 0], [1, 2]),
      heroFrame(UPPER, [3, 0], [-3, 0]),
      heroFrame(UPPER, [1, 2], [-1, 0]),
    ],
    idle: [heroFrame(UPPER, [-1, 0], [1, 0]), heroFrame([".".repeat(16), ...UPPER.slice(0, 15)], [-1, 0], [1, 0])],
    jump: heroFrame(UPPER, [-3, 2], [3, 3]),
    climb: [heroFrame(BACK, [0, 2], [0, 0]), heroFrame(BACK.map((r) => [...r].reverse().join("")), [0, 0], [0, 2])],
  }));
}

// --- fire -------------------------------------------------------------------

const FIRE = { r: "#d8412a", o: "#ff8a3c", y: "#ffd36a", w: "#fff4c8" };
const FLAMES = [
  ["..r..", ".ror.", ".ror.", "royor", "royyr", ".ryr.", "..r.."],
  [".r...", ".ro..", "rooR.", "royor", "royyr", ".rwr.", "..r.."],
  ["...r.", "..or.", ".rooR", "royor", "ryyor", ".rwr.", "..r.."],
];
// a torch's or a brazier's flame, its foot centred on (x, y); frame by time
export function flame(ctx, x, y, t, big = false) {
  const f = pick(FLAMES, t * 9);
  const pal = { ...FIRE, R: FIRE.r };
  if (!big) return paint(ctx, f, pal, x - 2, y - 7);
  // twice the height, same width plus a lick either side
  paint(ctx, f, pal, x - 2, y - 7);
  paint(ctx, f.slice(0, 4), pal, x - 2, y - 11);
}

// a wall torch: an iron bracket and a stick, the flame on top
export function torch(ctx, x, y, t) {
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y, 3, 1);
  ctx.fillRect(x, y - 6, 1, 7);
  ctx.fillStyle = "#6b4423";
  ctx.fillRect(x, y - 6, 1, 5);
  ctx.fillStyle = "#3a2614";
  ctx.fillRect(x - 1, y - 7, 3, 1);
  flame(ctx, x, y - 7, t);
}

const BRAZIER = [
  "kkkkkkkkkkkk",
  "kgccccccccgk",
  ".kgddddddgk.",
  "..kggggggk..",
  "....kddk....",
  "....kddk....",
  "....kddk....",
  "...kddddk...",
  "..kddddddk..",
  "..kkkkkkkk..",
];
// a brazier, 12 by 10, its top left at (x, y), cold or lit
export function brazier(ctx, x, y, lit, t) {
  paint(ctx, BRAZIER, { k: INK, g: "#9c7436", d: "#3d3128", c: lit ? pick(["#ffb43a", "#ff8a3c"], t * 6) : "#2a211a" }, x, y);
  if (lit) {
    flame(ctx, x + 4, y + 1, t);
    flame(ctx, x + 7, y + 1, t + 0.17);
  }
}

// --- the knights ------------------------------------------------------------

const KNIGHT = mirror([
  "......kk",
  ".....kMM",
  "....kMMm",
  "....kvvV",
  "....kmdd",
  "...kkmmm",
  "..kaakdd",
  ".kaaMakm",
  ".kaMMmkm",
  ".kmmmkmM",
  ".kmdkmmg",
  ".kmdkmaa",
  ".kmdkmaa",
  ".kddk.mm",
  ".kssk.gg",
  "..kk.kgg",
  ".....kmm",
  "....kmmd",
  "....kmmk",
  "....kmmk",
  "....kddk",
  "...kmmmk",
  "...kdddk",
  "...kkkkk",
]);

const GEAR = {
  clipboard: [".kgk.", "kbbbk", "kwwwk", "kwkwk", "kwwwk", "kkkkk"],
  brush: ["..ka.", "..ka.", ".kak.", ".kbk.", "kbk..", "kk..."],
  wrench: ["km.mk", "kmmmk", ".kmk.", ".kmk.", ".kmk.", "..k.."],
  magnifier: [".kkk.", "kcwck", "kccck", ".kkkb", "....b", "....b"],
  book: ["kkkkk", "kaaak", "kawak", "kaaak", "kaaak", "kkkkk"],
  jetpack: [".kkk.", "kmamk", "kmamk", "kmmmk", ".kyk.", "..y.."],
};

// a knight, 20 by 24: asleep (visor dark), awake (visor lit) or saluting
// (gear raised high). The accent is the assistant's own colour.
export function knight(accent, gear, pose = "asleep") {
  return memo(`knight:${accent}:${gear}:${pose}`, () => {
    const c = canvas(20, 24);
    const ctx = c.getContext("2d");
    const on = pose !== "asleep";
    const pal = {
      k: INK,
      M: "#c9ced4",
      m: "#8a9098",
      d: "#4c5159",
      s: "#6a7078",
      g: "#d2a95c",
      a: accent,
      v: on ? accent : "#22252b",
      V: on ? "#ffffff" : "#2c3038",
    };
    paint(ctx, KNIGHT, pal);
    const gp = { k: INK, b: "#6b4423", w: "#f2efe6", g: "#d2a95c", m: "#c9ced4", a: accent, c: "#9fe8ff", y: "#ffd36a" };
    const item = GEAR[gear] ?? GEAR.book;
    if (pose === "salute") paint(ctx, item, gp, 14, 1);
    else paint(ctx, item, gp, 14, 11);
    return c;
  });
}

// --- the drone and the projector -------------------------------------------

const DRONE = [
  ["kkk.....kkk", "...kkkkk...", "..kMMMMMk..", ".kmmcCcmmk.", "..kmmmmmk..", "...kdddk...", "....kck...."],
  [".k.......k.", "...kkkkk...", "..kMMMMMk..", ".kmmcCcmmk.", "..kmmmmmk..", "...kdddk...", "....kck...."],
];
export function drone(ctx, x, y, t, colour = "#22e8ff") {
  paint(ctx, pick(DRONE, t * 14), { k: INK, M: "#c9ced4", m: "#7d838b", d: "#4c5159", c: colour, C: "#ffffff" }, x, y);
}

const PROJECTOR = [
  "....kkkk....",
  "...kcCcck...",
  "...kccCck...",
  "....kkkk....",
  "............",
  "..kmmmmmmk..",
  ".kMMMMMMMMk.",
  ".kmmcmmcmmk.",
  "kkkkkkkkkkkk",
];
// the tesseract projector, 12 by 9; its crystal bobs and glows
export function projector(ctx, x, y, t, colour = "#22e8ff") {
  const bob = Math.round(Math.sin(t * 3) * 1);
  const pal = { k: INK, M: "#9aa0a8", m: "#5d636b", c: colour, C: "#e8fdff" };
  paint(ctx, PROJECTOR.slice(4), pal, x, y + 4);
  paint(ctx, PROJECTOR.slice(0, 4), pal, x, y + bob);
}

// --- stone things -------------------------------------------------------------

// a tablet of the law, 14 by 18, with gold lines for its words
export function tablet(ctx, x, y, glow = 0) {
  ctx.fillStyle = INK;
  ctx.fillRect(x + 2, y, 10, 1);
  ctx.fillRect(x + 1, y + 1, 12, 1);
  ctx.fillRect(x, y + 2, 14, 16);
  ctx.fillStyle = "#b9ab90";
  ctx.fillRect(x + 2, y + 1, 10, 1);
  ctx.fillRect(x + 1, y + 2, 12, 15);
  ctx.fillStyle = "#d8cbb0";
  ctx.fillRect(x + 1, y + 2, 1, 15);
  ctx.fillRect(x + 2, y + 1, 9, 1);
  ctx.fillStyle = "#8a7d66";
  ctx.fillRect(x + 12, y + 2, 1, 15);
  ctx.fillStyle = glow ? "#ffd36a" : "#9c7436";
  for (let r = 0; r < 6; r++) ctx.fillRect(x + 3, y + 4 + r * 2, r % 3 === 2 ? 5 : 8, 1);
}

// a pillar of the stack, 10 wide; `rise` 0..1 brings it up out of the floor
// (its foot on y); its logo's colour glows on the shaft
export function pillar(ctx, x, y, h, rise, colour) {
  const top = y - Math.round(h * rise);
  if (rise <= 0) return;
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, top, 12, y - top);
  ctx.fillStyle = "#9a8c74";
  ctx.fillRect(x, top + 1, 10, y - top - 1);
  ctx.fillStyle = "#c2b394";
  ctx.fillRect(x, top + 1, 10, 2);
  ctx.fillStyle = "#6e6352";
  for (let f = 2; f < 10; f += 3) ctx.fillRect(x + f, top + 4, 1, y - top - 6);
  ctx.fillStyle = "#c2b394";
  ctx.fillRect(x - 1, y - 2, 12, 2);
  if (rise > 0.6) {
    ctx.fillStyle = colour;
    ctx.fillRect(x + 3, top + 7, 4, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + 4, top + 8, 1, 1);
  }
}

// a pressure plate, 12 wide, flush with the floor at y; pressed, it sinks and
// its rune lights red
export function plate(ctx, x, y, pressed) {
  ctx.fillStyle = INK;
  ctx.fillRect(x, y - (pressed ? 0 : 1), 12, pressed ? 1 : 2);
  ctx.fillStyle = pressed ? "#ff2a3a" : "#5d4c3a";
  ctx.fillRect(x + 1, y - (pressed ? 0 : 1), 10, 1);
  if (pressed) {
    ctx.fillStyle = "#ffb0b0";
    ctx.fillRect(x + 5, y, 2, 1);
  }
}

// the temple front at the threshold: a pediment, four columns and a dark
// door, `w` wide with its foot at (x, y). The name is set over it as text.
export function temple(ctx, x, y, w, h, t, sun = 0) {
  const cols = 4;
  const ped = Math.round(h * 0.28);
  const ent = Math.round(h * 0.1);
  const colTop = y - h + ped + ent;
  // pediment
  for (let r = 0; r < ped; r++) {
    const inset = Math.round(((ped - r) / ped) * (w / 2 - 2));
    ctx.fillStyle = r === 0 ? INK : r < 2 ? "#c2b394" : "#9a8c74";
    ctx.fillRect(x + inset, y - h + r, w - inset * 2, 1);
  }
  // entablature with its frieze
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - h + ped, w + 2, ent);
  ctx.fillStyle = "#b5a587";
  ctx.fillRect(x, y - h + ped + 1, w, ent - 2);
  ctx.fillStyle = "#9c7436";
  for (let i = 2; i < w - 2; i += 4) ctx.fillRect(x + i, y - h + ped + 2, 2, ent - 4);
  // door
  const dw = Math.round(w * 0.26);
  ctx.fillStyle = "#050302";
  ctx.fillRect(x + (w - dw) / 2, colTop + 4, dw, y - colTop - 4);
  ctx.fillStyle = `rgba(255, 160, 60, ${0.18 + 0.06 * Math.sin(t * 7)})`;
  ctx.fillRect(x + (w - dw) / 2 + 1, y - 6, dw - 2, 6);
  // columns
  const cw = Math.max(3, Math.round(w / 12));
  for (let i = 0; i < cols; i++) {
    const cx = Math.round(x + 2 + (i * (w - 4 - cw)) / (cols - 1));
    if (cx + cw > x + (w - dw) / 2 && cx < x + (w + dw) / 2) continue;
    ctx.fillStyle = INK;
    ctx.fillRect(cx - 1, colTop, cw + 2, y - colTop);
    ctx.fillStyle = "#a89a7f";
    ctx.fillRect(cx, colTop + 1, cw, y - colTop - 1);
    ctx.fillStyle = "#c9b996";
    ctx.fillRect(cx, colTop + 1, 1, y - colTop - 1);
    ctx.fillStyle = "#7b6e58";
    ctx.fillRect(cx + cw - 1, colTop + 1, 1, y - colTop - 1);
    ctx.fillStyle = "#c2b394";
    ctx.fillRect(cx - 1, colTop, cw + 2, 2);
    ctx.fillRect(cx - 1, y - 2, cw + 2, 2);
  }
  // steps
  ctx.fillStyle = "#7b6e58";
  ctx.fillRect(x - 3, y - 2, w + 6, 2);
  ctx.fillStyle = "#c2b394";
  ctx.fillRect(x - 3, y - 2, w + 6, 1);
  if (sun) {
    // the low sun warms its left faces
    ctx.fillStyle = `rgba(255, 170, 90, ${0.12 * sun})`;
    ctx.fillRect(x, y - h, w / 2, h);
  }
}

// a star, 1 or (bright) a 3 by 3 cross
export function star(ctx, x, y, bright, colour = "#dfe8ff") {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, 1, 1);
  if (bright) {
    ctx.globalAlpha *= 0.55;
    ctx.fillRect(x - 1, y, 1, 1);
    ctx.fillRect(x + 1, y, 1, 1);
    ctx.fillRect(x, y - 1, 1, 1);
    ctx.fillRect(x, y + 1, 1, 1);
    ctx.globalAlpha /= 0.55;
  }
}
