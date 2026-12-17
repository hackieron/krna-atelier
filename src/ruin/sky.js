// The sky over the ruin, and the stars that write my contact details.
//
// The sky is one inside-out sphere that travels with the camera. Its shader
// mixes a dusk (at the threshold) into a deep night (at the exit) as the walk
// goes on, so time passes while you are underground. The stars are hashed
// from the view direction, with a faint band of the Milky Way and a moon.
//
// The contact is set in type on a canvas, sampled into a few thousand points,
// and those points wait scattered across the sky until `gather()` draws them
// into the words over the exit.
import * as THREE from "three";
import { profile } from "@/data.js";
import { FONT_TITLE, FONT_BODY } from "./materials.js";

export function makeSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uNight: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNight, uTime;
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

function sampleText() {
  const W = 2048;
  const H = 1150;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.font = `700 150px "${FONT_TITLE}", Georgia, serif`;
  g.fillText("WRITE TO ME", W / 2, 190);
  g.font = `600 132px "${FONT_BODY}", Georgia, serif`;
  g.fillText(profile.email, W / 2, 470);
  g.font = `600 112px "${FONT_BODY}", Georgia, serif`;
  g.fillText(profile.phone, W / 2, 700);
  g.font = `700 92px "${FONT_TITLE}", Georgia, serif`;
  g.fillText("GITHUB  ·  LINKEDIN", W / 2, 950);
  const d = g.getImageData(0, 0, W, H).data;
  const pts = [];
  const step = 6;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const jx = x + (Math.random() - 0.5) * 3;
      const jy = y + (Math.random() - 0.5) * 3;
      if (d[(Math.round(jy) * W + Math.round(jx)) * 4] > 140) pts.push([(jx / W - 0.5), 0.5 - jy / H]);
    }
  }
  return { pts, aspect: H / W };
}

// The words, `width` metres wide, on a plane `distance` metres from `eye`,
// raised `elevation` radians above the horizon straight ahead (-z).
export function makeStarText(eye, { distance = 90, elevation = 0.42, width = 78 } = {}) {
  const { pts, aspect } = sampleText();
  const n = pts.length;
  const start = new Float32Array(n * 3);
  const target = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    target[i * 3] = pts[i][0] * width;
    target[i * 3 + 1] = pts[i][1] * width * aspect;
    target[i * 3 + 2] = 0;
    // scattered over the sky in front, in the plane's own frame
    const a = (Math.random() - 0.5) * Math.PI * 1.3;
    const b = (Math.random() - 0.2) * 1.2;
    const r = distance * (0.6 + Math.random() * 0.8);
    start[i * 3] = Math.sin(a) * r;
    start[i * 3 + 1] = Math.sin(b) * r * 0.7;
    start[i * 3 + 2] = (Math.cos(a) - 1) * r * 0.6;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(target, 3));
  geo.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uProgress: { value: 0 }, uTime: { value: 0 }, uScale: { value: innerHeight } },
    vertexShader: /* glsl */ `
      attribute vec3 aStart;
      attribute float aSeed;
      uniform float uProgress, uTime, uScale;
      varying float vGlow;
      void main() {
        float k = clamp(uProgress * 1.5 - aSeed * 0.5, 0.0, 1.0);
        k = k * k * (3.0 - 2.0 * k);
        vec3 p = mix(aStart, position, k);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.65 + 0.35 * sin(uTime * (1.5 + aSeed * 3.0) + aSeed * 60.0);
        vGlow = tw * mix(0.35, 1.0, k);
        gl_PointSize = max(1.5, (0.55 + 0.6 * aSeed) * uScale * 0.5 / -mv.z * tw);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a * vGlow;
        gl_FragColor = vec4(vec3(1.0, 0.9, 0.7) * a * 3.2, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  const dir = new THREE.Vector3(0, Math.sin(elevation), -Math.cos(elevation));
  points.position.copy(eye).addScaledVector(dir, distance);
  points.lookAt(eye);
  points.visible = false;
  return points;
}
