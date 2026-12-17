// The ruin's surfaces. The stone, brick and floor textures are made offline by
// scripts/make-ruin-textures.py; everything with words on it is made here, in
// the browser, at load time, because the words come from src/data.js.
//
// An inscription is carved rather than printed: I draw the words into a mask,
// blur it into a V-shaped groove, and turn the groove into a normal map, so
// the torch rakes across the letters and their edges catch the light. The
// same groove darkens the stone's colour (dirt settles in a cut), and
// anything drawn in "gilt" is laid with gold leaf at the bottom of its cut.
// Parchment is inked instead, with burnt edges.
import * as THREE from "three";
import brick from "@/assets/ruin/brick.webp";
import brickN from "@/assets/ruin/brick-n.webp";
import ashlar from "@/assets/ruin/ashlar.webp";
import ashlarN from "@/assets/ruin/ashlar-n.webp";
import floor from "@/assets/ruin/floor.webp";
import floorN from "@/assets/ruin/floor-n.webp";
import limestone from "@/assets/ruin/limestone.webp";
import limestoneN from "@/assets/ruin/limestone-n.webp";
import parchment from "@/assets/ruin/parchment.webp";
import circuit from "@/assets/ruin/circuit.webp";

export const FONT_TITLE = "Cinzel";
export const FONT_BODY = "Cormorant Garamond";
export const CARVE = "rgb(255,0,0)";
export const GILT = "rgb(255,255,0)";

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.allSettled([
    document.fonts.load(`700 64px "${FONT_TITLE}"`),
    document.fonts.load(`500 64px "${FONT_TITLE}"`),
    document.fonts.load(`600 64px "${FONT_BODY}"`),
    document.fonts.load(`italic 600 64px "${FONT_BODY}"`),
  ]);
}

// The tiled materials. Their UVs are written in metres by corridor.js, so one
// material serves every wall however long it is; `tile` is how many metres
// one repeat of the texture covers.
export async function stoneMaterials(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const images = await Promise.all(
    [brick, brickN, ashlar, ashlarN, floor, floorN, limestone, limestoneN, parchment, circuit].map(loadImage),
  );
  const [bI, bN, aI, aN, fI, fN, lI, lN, pI, cI] = images;
  const tex = (img, tile, colour = true) => {
    const t = new THREE.Texture(img);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / tile, 1 / tile);
    t.anisotropy = aniso;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const mat = (img, nrm, tile, extra = {}) =>
    new THREE.MeshStandardMaterial({
      map: tex(img, tile),
      normalMap: tex(nrm, tile, false),
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.93,
      metalness: 0,
      ...extra,
    });
  const ashlarMat = mat(aI, aN, 3.2);
  const circuitMap = tex(cI, 3.2, false);
  // the chambers' sandstone with lost technology in its joints: the circuit
  // mask as an emissive map, with a pulse that runs along the walk towards
  // wherever the visitor stands (techUniforms.uCamZ). `ramp` colours it by
  // place along z instead of one colour (the Shrine's five assistants).
  const techUniforms = { uTime: { value: 0 }, uCamZ: { value: 0 } };
  const tech = (colour, { ramp = null, strength = 1.6 } = {}) => {
    const m = ashlarMat.clone();
    m.emissive = new THREE.Color(colour ?? 0xffffff);
    m.emissiveIntensity = strength;
    m.emissiveMap = circuitMap;
    let rampTex = null;
    if (ramp) {
      const data = new Uint8Array(ramp.colours.length * 4);
      ramp.colours.forEach((c, i) => {
        const col = new THREE.Color(c);
        data.set([col.r * 255, col.g * 255, col.b * 255, 255], i * 4);
      });
      rampTex = new THREE.DataTexture(data, ramp.colours.length, 1);
      rampTex.magFilter = rampTex.minFilter = THREE.LinearFilter;
      rampTex.needsUpdate = true;
    }
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, techUniforms);
      shader.uniforms.uRamp = { value: rampTex };
      shader.uniforms.uRampZ = { value: new THREE.Vector2(ramp?.z0 ?? 0, ramp?.z1 ?? 1) };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vWorldZ;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWorldZ = (modelMatrix * vec4(transformed, 1.0)).z;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying float vWorldZ;
          uniform float uTime, uCamZ;
          uniform sampler2D uRamp;
          uniform vec2 uRampZ;`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `vec4 emissiveColor = texture2D(emissiveMap, vEmissiveMapUv);
          float d = abs(vWorldZ - uCamZ);
          float wave = pow(0.5 + 0.5 * sin(d * 1.3 + uTime * 2.6), 6.0);
          float near = exp(-d * 0.09);
          totalEmissiveRadiance *= emissiveColor.rgb * (0.07 + 1.1 * wave * near);
          ${ramp ? "totalEmissiveRadiance *= texture2D(uRamp, vec2(clamp((vWorldZ - uRampZ.x) / (uRampZ.y - uRampZ.x), 0.0, 1.0), 0.5)).rgb;" : ""}`,
        );
    };
    m.customProgramCacheKey = () => (ramp ? "tech-ramp" : "tech");
    return m;
  };
  return {
    brick: mat(bI, bN, 2.2),
    ashlar: ashlarMat,
    tech,
    techUniforms,
    floor: mat(fI, fN, 3.4),
    limestone: mat(lI, lN, 2.5, { color: 0xd8ccb8 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.55, metalness: 0.7 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5a3c22, roughness: 0.8 }),
    images: { limestone: lI, limestoneN: lN, parchment: pI },
  };
}

// ---------------------------------------------------------------------------
// Typesetting. A Setter keeps a cursor down a canvas and lays out the kinds of
// block an inscription is made of. Everything is measured in canvas pixels.

export class Setter {
  constructor(ctx, w, h, { margin = 0.1, colour = CARVE } = {}) {
    this.ctx = ctx;
    this.w = w;
    this.h = h;
    this.mx = Math.round(w * margin);
    this.y = Math.round(h * margin * 0.8);
    this.colour = colour;
    ctx.textBaseline = "alphabetic";
  }

  get inner() {
    return this.w - this.mx * 2;
  }

  font(size, { family = FONT_BODY, weight = 600, italic = false } = {}) {
    this.ctx.font = `${italic ? "italic " : ""}${weight} ${size}px "${family}", Georgia, serif`;
  }

  lines(text, max, track = 0) {
    const words = String(text).split(/\s+/);
    const out = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      // tracking is counted by hand: not every canvas measures it
      if (line && this.ctx.measureText(next).width + track * next.length > max) {
        out.push(line);
        line = word;
      } else line = next;
    }
    if (line) out.push(line);
    return out;
  }

  // a block of text, centred or left-aligned; returns nothing, moves the cursor
  text(text, size, { family, weight, italic, align = "center", lead = 1.28, colour, gap = 0.5, track = 0, indent = 0 } = {}) {
    const { ctx } = this;
    this.font(size, { family, weight, italic });
    ctx.fillStyle = colour ?? this.colour;
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${track}px`;
    const max = this.inner - indent;
    for (const line of this.lines(text, max, track)) {
      this.y += size * (lead * 0.5 + 0.38);
      const x = align === "center" ? this.w / 2 : this.mx + indent;
      ctx.textAlign = align === "center" ? "center" : "left";
      ctx.fillText(line, x, this.y);
      this.y += size * (lead * 0.5 - 0.38);
    }
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    this.y += size * gap;
  }

  // a carved rule with a lozenge in its middle
  rule({ width = 0.5, colour } = {}) {
    const { ctx } = this;
    const half = (this.inner * width) / 2;
    const cx = this.w / 2;
    const y = this.y + 10;
    ctx.fillStyle = colour ?? this.colour;
    ctx.fillRect(cx - half, y - 2, half - 18, 4);
    ctx.fillRect(cx + 18, y - 2, half - 18, 4);
    ctx.beginPath();
    ctx.moveTo(cx, y - 11);
    ctx.lineTo(cx + 11, y);
    ctx.lineTo(cx, y + 11);
    ctx.lineTo(cx - 11, y);
    ctx.fill();
    this.y += 44;
  }

  // a bulleted line: a small lozenge, then text that hangs from it
  bullet(text, size, opts = {}) {
    const { ctx } = this;
    const y0 = this.y + size * 0.72;
    ctx.fillStyle = opts.colour ?? this.colour;
    const x = this.mx + size * 0.2;
    ctx.beginPath();
    ctx.moveTo(x, y0 - size * 0.32);
    ctx.lineTo(x + size * 0.17, y0 - size * 0.15);
    ctx.lineTo(x, y0 + size * 0.02);
    ctx.lineTo(x - size * 0.17, y0 - size * 0.15);
    ctx.fill();
    this.text(text, size, { align: "left", indent: size * 0.75, gap: 0.35, ...opts });
  }

  // words set in a row of cartouches (the tech lists)
  cartouches(words, size, { colour } = {}) {
    const { ctx } = this;
    this.font(size, { family: FONT_TITLE, weight: 500 });
    const padX = size * 0.6;
    const hgt = size * 1.7;
    const gap = size * 0.45;
    const rows = [[]];
    let width = 0;
    for (const word of words) {
      const w = ctx.measureText(word.toUpperCase()).width + padX * 2;
      if (width + w > this.inner && rows.at(-1).length) {
        rows.push([]);
        width = 0;
      }
      rows.at(-1).push({ word, w });
      width += w + gap;
    }
    ctx.textAlign = "center";
    for (const row of rows) {
      const total = row.reduce((s, c) => s + c.w, 0) + gap * (row.length - 1);
      let x = (this.w - total) / 2;
      for (const c of row) {
        ctx.strokeStyle = colour ?? this.colour;
        ctx.lineWidth = Math.max(3, size * 0.12);
        roundRect(ctx, x, this.y, c.w, hgt, hgt / 2);
        ctx.stroke();
        ctx.fillStyle = colour ?? this.colour;
        ctx.fillText(c.word.toUpperCase(), x + c.w / 2, this.y + hgt * 0.66);
        x += c.w + gap;
      }
      this.y += hgt + gap;
    }
  }

  space(px) {
    this.y += px;
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Where an image of any aspect sits, fitted inside a square box.
function fit(img, x, y, size) {
  const ar = (img.naturalWidth || img.width) / (img.naturalHeight || img.height) || 1;
  const w = ar >= 1 ? size : size * ar;
  const h = ar >= 1 ? size / ar : size;
  return [x + (size - w) / 2, y + (size - h) / 2, w, h];
}

// Draws an SVG icon (or any image) as a silhouette in one colour, for carving.
export function silhouette(ctx, img, x, y, size, colour) {
  const c = document.createElement("canvas");
  c.width = c.height = Math.ceil(size);
  const g = c.getContext("2d");
  const [fx, fy, fw, fh] = fit(img, 0, 0, size);
  g.drawImage(img, fx, fy, fw, fh);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = colour;
  g.fillRect(0, 0, size, size);
  ctx.drawImage(c, x, y);
}

// A logo set into the stone like enamel: its shape is cut as a shallow pocket
// (in the carving mask) and its own colours fill the pocket (in the inlay).
export function inlayIcon(mask, inlay, img, x, y, size) {
  silhouette(mask, img, x, y, size, CARVE);
  const [fx, fy, fw, fh] = fit(img, x, y, size);
  inlay.drawImage(img, fx, fy, fw, fh);
}

// ---------------------------------------------------------------------------
// Carving.

function blur(src, w, h, r) {
  // two passes of a separable box blur, which is close enough to a Gaussian
  const tmp = new Float32Array(src.length);
  let a = src;
  let b = tmp;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      let acc = 0;
      const row = y * w;
      for (let x = -r; x <= r; x++) acc += a[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        b[row + x] = acc / (2 * r + 1);
        acc += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
      }
    }
    [a, b] = [b, a];
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += a[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        b[y * w + x] = acc / (2 * r + 1);
        acc += a[Math.min(h - 1, y + r + 1) * w + x] - a[Math.max(0, y - r) * w + x];
      }
    }
    [a, b] = [b, a];
  }
  return a;
}

function tiled(img, w, h, scale) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const s = img.width * scale;
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) g.drawImage(img, x, y, s, s);
  return g.getImageData(0, 0, w, h).data;
}

const yieldFrame = () => new Promise((r) => setTimeout(r, 0));

// Carves whatever `draw(setter, ctx)` lays out into limestone. Returns the
// three textures a MeshStandardMaterial needs, plus the material itself.
// `size` is the canvas in pixels; `scale` the stone grain's size on it.
export async function carve(stone, { w, h, draw, depth = 3.2, tint = [1, 1, 1], radius, stoneScale = 0.75 }) {
  const mask = document.createElement("canvas");
  mask.width = w;
  mask.height = h;
  const ctx = mask.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  const over = document.createElement("canvas");
  over.width = w;
  over.height = h;
  const inlay = over.getContext("2d");
  await draw(new Setter(ctx, w, h), ctx, inlay);
  await yieldFrame();
  const od = inlay.getImageData(0, 0, w, h).data;

  const md = ctx.getImageData(0, 0, w, h).data;
  const n = w * h;
  const cut = new Float32Array(n);
  const gold = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    cut[i] = md[i * 4] / 255;
    gold[i] = md[i * 4 + 1] / 255;
  }
  const r = radius ?? Math.max(1, Math.round(w / 700));
  const groove = blur(cut, w, h, r);
  await yieldFrame();

  const base = tiled(stone.limestone, w, h, stoneScale);
  const baseN = tiled(stone.limestoneN, w, h, stoneScale);
  const colour = new ImageData(w, h);
  const normal = new ImageData(w, h);
  const orm = new ImageData(w, h);
  const C = colour.data;
  const N = normal.data;
  const O = orm.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      const g = groove[i];
      const xl = groove[y * w + Math.max(0, x - 1)];
      const xr = groove[y * w + Math.min(w - 1, x + 1)];
      const yu = groove[Math.max(0, y - 1) * w + x];
      const yd = groove[Math.min(h - 1, y + 1) * w + x];
      // height is the stone face minus the groove, so the slope flips sign
      let nx = (xr - xl) * depth + (baseN[p] / 127.5 - 1) * 0.5;
      let ny = -(yd - yu) * depth + (baseN[p + 1] / 127.5 - 1) * 0.5;
      const len = Math.hypot(nx, ny, 1);
      N[p] = ((nx / len) * 0.5 + 0.5) * 255;
      N[p + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      N[p + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      N[p + 3] = 255;
      const leaf = gold[i] * Math.min(1, g * 1.6);
      const shade = 1 - 0.5 * g;
      const enamel = (od[p + 3] / 255) * 0.92;
      for (let c = 0; c < 3; c++) {
        const stoneC = base[p + c] * shade * tint[c];
        const goldC = [255, 196, 104][c] * (0.8 + 0.2 * (base[p + c] / 255));
        const ground = stoneC * (1 - leaf) + goldC * leaf;
        C[p + c] = ground * (1 - enamel) + od[p + c] * (0.82 + 0.18 * (base[p + c] / 255)) * enamel;
      }
      C[p + 3] = 255;
      O[p] = 255;
      O[p + 1] = (0.92 - 0.55 * leaf - 0.5 * enamel) * 255; // roughness
      O[p + 2] = 0.22 * leaf * 255; // metalness
      O[p + 3] = 255;
    }
  }
  await yieldFrame();
  const map = canvasTexture(colour, true);
  const normalMap = canvasTexture(normal, false);
  const ormMap = canvasTexture(orm, false);
  const material = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap: ormMap,
    metalnessMap: ormMap,
    roughness: 1,
    metalness: 1,
    emissive: new THREE.Color(0xff9a50),
    emissiveIntensity: 0,
  });
  return material;
}

function canvasTexture(data, colour) {
  const c = document.createElement("canvas");
  c.width = data.width;
  c.height = data.height;
  c.getContext("2d").putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ---------------------------------------------------------------------------
// Parchment: inked words on the scroll paper, with burnt, torn edges.

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export async function ink(stone, { w, h, draw }) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  const pat = ctx.createPattern(stone.parchment, "repeat");
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  const setter = new Setter(ctx, w, h, { margin: 0.11, colour: "rgba(52,30,16,0.92)" });
  await draw(setter, ctx);
  await yieldFrame();
  // burn the edges: a ragged band that darkens, then turns to nothing
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const edge = Math.min(w, h) * 0.06;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const e = Math.min(x, w - 1 - x, y, h - 1 - y);
      const nz = vnoise(x / 38, y / 38) * 0.6 + vnoise(x / 9, y / 9) * 0.4;
      const t = (e - nz * edge * 0.9) / edge;
      const burn = Math.max(0, Math.min(1, 1 - t));
      const dark = 1 - 0.75 * burn * burn;
      d[p] *= dark;
      d[p + 1] *= dark * 0.95;
      d[p + 2] *= dark * 0.85;
      d[p + 3] = t < -0.05 ? 0 : 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.85,
    side: THREE.DoubleSide,
    alphaTest: 0.5,
    emissive: new THREE.Color(0xff9a50),
    emissiveIntensity: 0,
  });
}
