// The sky over the ruin, and the stars that write my contact details.
//
// The sky is one inside-out sphere that travels with the camera. Its shader
// mixes a dusk (at the threshold) into a deep night (at the exit) as the walk
// goes on, so time passes while you are underground. The stars are hashed
// from the view direction, with a faint band of the Milky Way and a moon.
//
// The contact is set in type on a canvas and sampled into thousands of points
// that wait scattered across the sky until they are drawn into the words over
// the exit; then a hologram of the same words snaps over them (makeStarSign).
import * as THREE from "three";
import { profile } from "@/data.js";
import { FONT_TITLE, FONT_BODY } from "./materials.js";

export function makeSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uNight: { value: 0 }, uTime: { value: 0 }, uVeil: { value: 0 }, uVeilDir: { value: new THREE.Vector3(0, 0.5, -1).normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNight, uTime, uVeil;
      uniform vec3 uVeilDir;
      varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float stars(vec3 d, float scale, float cut) {
        vec3 p = d * scale;
        vec3 c = floor(p);
        float h = hash(c);
        if (h < cut) return 0.0;
        vec3 centre = c + 0.5 + (vec3(hash(c + 1.3), hash(c + 2.1), hash(c + 3.7)) - 0.5) * 0.6;
        float dist = length(p - centre);
        float tw = 0.7 + 0.3 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
        return smoothstep(0.12, 0.0, dist) * tw * (h - cut) / (1.0 - cut);
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, -0.2, 1.0);
        vec3 duskLow = vec3(0.95, 0.45, 0.22), duskHigh = vec3(0.10, 0.08, 0.20);
        vec3 nightLow = vec3(0.05, 0.07, 0.13), nightHigh = vec3(0.004, 0.007, 0.022);
        float g = pow(max(up, 0.0), 0.45);
        vec3 col = mix(mix(duskLow, duskHigh, g), mix(nightLow, nightHigh, g), uNight);
        // the sun's last glow behind the ruin at dusk
        float sun = pow(max(dot(d, normalize(vec3(0.0, 0.05, -1.0))), 0.0), 8.0);
        col += vec3(1.0, 0.5, 0.2) * sun * 0.6 * (1.0 - uNight);
        // Milky Way: a tilted band of soft noise
        float band = exp(-pow(dot(d, normalize(vec3(0.5, 0.35, 0.8))) * 4.0, 2.0));
        float mw = band * (0.5 + 0.5 * noise(d * 6.0)) * noise(d * 18.0);
        col += vec3(0.35, 0.38, 0.55) * mw * 0.25 * uNight;
        float s = stars(d, 180.0, 0.985) + stars(d, 320.0, 0.99) * 0.6 + band * stars(d, 520.0, 0.985) * 0.8;
        // behind the star sign the sky is veiled, so the words stand clear
        float veil = uVeil * smoothstep(0.86, 0.95, dot(d, uVeilDir));
        s *= 1.0 - veil * 0.9;
        mw *= 1.0 - veil;
        col += vec3(1.0, 0.95, 0.85) * s * mix(0.25, 1.4, uNight) * smoothstep(-0.02, 0.15, d.y);
        // the moon
        vec3 moonDir = normalize(vec3(-0.55, 0.5, -0.65));
        float m = dot(d, moonDir);
        col += vec3(1.0, 0.96, 0.85) * smoothstep(0.99955, 0.9997, m) * 1.6 * uNight;
        col += vec3(0.4, 0.45, 0.6) * pow(max(m, 0.0), 120.0) * 0.4 * uNight;
        // below the horizon: the dark land
        col = mix(col, vec3(0.02, 0.018, 0.02) * (1.0 - uNight * 0.5), smoothstep(0.0, -0.05, d.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), material);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return sky;
}

// The contact, set large and bold so it reads from the ground.
const LINES = () => [
  { text: "WRITE TO ME", font: `700 190px "${FONT_TITLE}", Georgia, serif`, y: 200 },
  { text: profile.email, font: `700 168px "${FONT_BODY}", Georgia, serif`, y: 470 },
  { text: `GITHUB  ·  LINKEDIN  ·  ${profile.phone}`, font: `700 76px "${FONT_TITLE}", Georgia, serif`, y: 690 },
];
const W = 2400;
const H = 800;

function setText(g, glow) {
  g.textAlign = "center";
  g.fillStyle = "#fff";
  for (const l of LINES()) {
    g.font = l.font;
    if (glow) {
      g.shadowColor = "rgba(160,200,255,0.9)";
      g.shadowBlur = 28;
    }
    g.fillText(l.text, W / 2, l.y);
  }
}

function sampleText() {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  setText(g, false);
  const d = g.getImageData(0, 0, W, H).data;
  const pts = [];
  const step = 4;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const jx = Math.min(W - 1, Math.max(0, x + (Math.random() - 0.5) * 2));
      const jy = Math.min(H - 1, Math.max(0, y + (Math.random() - 0.5) * 2));
      if (d[(Math.round(jy) * W + Math.round(jx)) * 4] > 140) pts.push([jx / W - 0.5, (0.5 - jy / H) * (H / W)]);
    }
  }
  return pts;
}

// The ending. A group one unit wide (the words' plane), placed by fit() square
// in front of the final view. Inside it:
// - stars: the sampled points, waiting scattered across the sky until
//   gather() draws them into the words, with a few faint constellation lines;
// - sign: the same words as a crisp hologram, which snap() throws up from the
//   projector on the ruin's top; the stars then fade to a sparkle round it.
export function makeStarSign() {
  const pts = sampleText();
  const n = pts.length;
  const start = new Float32Array(n * 3);
  const target = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    target[i * 3] = pts[i][0];
    target[i * 3 + 1] = pts[i][1];
    const a = (Math.random() - 0.5) * Math.PI * 1.3;
    const b = (Math.random() - 0.3) * 1.2;
    const r = 0.6 + Math.random() * 0.8;
    start[i * 3] = Math.sin(a) * r;
    start[i * 3 + 1] = Math.sin(b) * r * 0.6;
    start[i * 3 + 2] = (Math.cos(a) - 1) * r * 0.5;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(target, 3));
  geo.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uProgress: { value: 0 }, uTime: { value: 0 }, uScale: { value: innerHeight }, uSize: { value: 1 }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aStart;
      attribute float aSeed;
      uniform float uProgress, uTime, uScale, uSize, uFade;
      varying float vGlow;
      void main() {
        float k = clamp(uProgress * 1.5 - aSeed * 0.5, 0.0, 1.0);
        k = k * k * (3.0 - 2.0 * k);
        vec3 p = mix(aStart, position, k);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.7 + 0.3 * sin(uTime * (1.5 + aSeed * 3.0) + aSeed * 60.0);
        vGlow = tw * mix(0.4, 1.0, k) * mix(1.0, 0.25 + 0.75 * step(0.93, aSeed), 1.0 - uFade);
        gl_PointSize = max(2.0, (0.9 + 0.7 * aSeed) * uSize * uScale * 0.0022 * tw);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        a = a * a * vGlow;
        gl_FragColor = vec4(vec3(1.0, 0.92, 0.78) * a * 3.0, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const stars = new THREE.Points(geo, material);
  stars.frustumCulled = false;

  // constellation lines: some stars joined to a near neighbour
  const seg = [];
  for (let k = 0; k < 260; k++) {
    const i = Math.floor(Math.random() * n);
    let best = -1;
    let bd = 1e9;
    for (let t = 0; t < 60; t++) {
      const j = Math.floor(Math.random() * n);
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d > 0.004 && d < bd) {
        bd = d;
        best = j;
      }
    }
    if (best >= 0 && bd < 0.03) seg.push(pts[i][0], pts[i][1], 0, pts[best][0], pts[best][1], 0);
  }
  const lineMat = new THREE.LineBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(seg, 3)), lineMat);
  lines.frustumCulled = false;

  // the hologram sign: the same words, crisp, glowing, scanned
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  setText(c.getContext("2d"), true);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const signMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uPower: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uPower, uTime;
      varying vec2 vUv;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        // it builds from the bottom up as it powers, with a bright edge
        float edge = uPower * 1.1;
        if (vUv.y > edge) discard;
        float front = smoothstep(edge - 0.05, edge, vUv.y) * step(uPower, 0.999);
        float glitch = step(0.97, hash(floor(uTime * 12.0) + floor(vUv.y * 30.0))) * 0.006;
        vec4 t = texture2D(map, vUv + vec2(glitch, 0.0));
        float scan = 0.85 + 0.15 * sin(vUv.y * 600.0 - uTime * 5.0);
        float flick = 0.93 + 0.07 * sin(uTime * 31.0) * sin(uTime * 7.0);
        vec3 col = mix(vec3(0.75, 0.88, 1.0), vec3(1.0), t.r) * t.a * scan * flick * 1.6 + vec3(0.6, 0.8, 1.0) * front * 1.5;
        float a = clamp(t.a * scan + front * 0.6, 0.0, 1.0) * min(1.0, uPower * 2.0);
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, H / W), signMat);
  sign.position.z = 0.002;

  const group = new THREE.Group();
  group.add(lines, stars, sign);
  group.visible = false;

  const eye = new THREE.Vector3();
  const dir = new THREE.Vector3();
  return {
    group,
    stars,
    material,
    sign: signMat,
    lines: lineMat,
    dir,
    // square in front of a camera at `from` with this pitch: centred a little
    // above the view's middle, as wide as the screen allows with room below
    // for the links
    fit(from, pitch, vfovDeg, aspect, distance = 90) {
      eye.copy(from);
      const v = THREE.MathUtils.degToRad(vfovDeg);
      const p = pitch + v * 0.13;
      dir.set(0, Math.sin(p), -Math.cos(p));
      group.position.copy(eye).addScaledVector(dir, distance);
      group.lookAt(eye);
      const vh = 2 * distance * Math.tan(v / 2);
      const vw = vh * aspect;
      const width = Math.min(vw * (aspect < 0.8 ? 0.98 : 0.86), (vh * 0.5) / (H / W));
      group.scale.setScalar(width);
      material.uniforms.uSize.value = 1.6;
    },
    update(t) {
      material.uniforms.uTime.value = t;
      signMat.uniforms.uTime.value = t;
    },
  };
}
