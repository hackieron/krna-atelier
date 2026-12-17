// Fire, embers and dust: every light-giving or drifting thing in the ruin.
//
// A flame is two crossed quads (so it has body from any side) running one
// shader: fractal noise scrolled upwards, pinched into a teardrop that
// narrows and wobbles more the higher it goes, with a white-hot core at its
// root. It is drawn additively and brighter than white, so the bloom pass
// gives it a glow. A brazier tints it with its assistant's colour.
//
// Embers are points thrown up from a flame in world space, so they trail
// behind the torch as you walk. Motes are the dust that hangs in the air
// round the visitor and only shows where the torch lights it. Bursts are the
// grit and dust a trap shakes loose.
import * as THREE from "three";

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
`;

const flameMaterial = (outer, mid, core, seed) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uPower: { value: 1 },
      uOuter: { value: new THREE.Color(outer) },
      uMid: { value: new THREE.Color(mid) },
      uCore: { value: new THREE.Color(core) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uSeed, uPower;
      uniform vec3 uOuter, uMid, uCore;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv;
        float x = (p.x - 0.5) * 2.0;
        float y = p.y;
        float n = fbm(vec2(x * 1.6 + uSeed, y * 2.4 - uTime * 2.6));
        float n2 = fbm(vec2(x * 3.1 - uSeed, y * 4.0 - uTime * 4.1));
        float wob = (n - 0.5) * 0.9 * y + sin(uTime * 3.1 + uSeed) * 0.06 * y;
        float width = mix(0.62, 0.02, pow(y, 0.8)) * uPower;
        float ax = abs(x + wob);
        float body = 1.0 - smoothstep(width * 0.35, width, ax);
        body *= smoothstep(0.0, 0.12, y);
        body *= 1.0 - smoothstep(0.35, 0.95, y + (n2 - 0.5) * 0.55);
        float core = (1.0 - smoothstep(0.0, width * 0.5, ax)) * (1.0 - smoothstep(0.05, 0.45, y)) * smoothstep(0.0, 0.1, y);
        vec3 col = mix(uOuter, uMid, smoothstep(0.1, 0.7, body));
        col += uCore * core * 1.6;
        float a = clamp(body * 1.2, 0.0, 1.0) * uPower;
        gl_FragColor = vec4(col * a * 1.5, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

const FLAME_GEO = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);

export function flame({ width = 0.3, height = 0.6, outer = 0xc8240a, mid = 0xff7a18, core = 0xffe3a0, seed = Math.random() * 50 } = {}) {
  const group = new THREE.Group();
  const material = flameMaterial(outer, mid, core, seed);
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(FLAME_GEO, material);
    m.scale.set(width, height, 1);
    m.rotation.y = i * (Math.PI / 2);
    m.renderOrder = 10;
    group.add(m);
  }
  group.userData.material = material;
  group.userData.update = (t) => (material.uniforms.uTime.value = t);
  group.userData.power = (p) => {
    material.uniforms.uPower.value = p;
    group.visible = p > 0.01;
  };
  return group;
}

// Light flicker: the same few sines and a little noise every flame uses, so
// a light breathes with its own fire.
export function flicker(t, seed = 0) {
  return (
    0.82 +
    0.08 * Math.sin(t * 11.3 + seed) +
    0.06 * Math.sin(t * 23.7 + seed * 1.7) +
    0.05 * Math.sin(t * 5.1 + seed * 0.3) +
    0.04 * (Math.random() - 0.5)
  );
}

const pointsMaterial = (size, colour, opacity = 1) =>
  new THREE.ShaderMaterial({
    uniforms: { uSize: { value: size }, uColour: { value: new THREE.Color(colour) }, uOpacity: { value: opacity }, uScale: { value: innerHeight } },
    vertexShader: /* glsl */ `
      attribute float aLife;
      uniform float uSize, uScale;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uScale * 0.5 / -mv.z * (0.4 + 0.6 * aLife);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour;
      uniform float uOpacity;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vLife * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColour * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

// Embers thrown upwards from wherever `source` is in world space.
export function embers(count = 70) {
  const pos = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const vel = new Float32Array(count * 3);
  const age = new Float32Array(count);
  const span = new Float32Array(count);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aLife", new THREE.BufferAttribute(life, 1));
  const points = new THREE.Points(geo, pointsMaterial(0.035, 0xffa04a));
  points.frustumCulled = false;
  for (let i = 0; i < count; i++) age[i] = span[i] = 1;
  let on = true;
  const tmp = new THREE.Vector3();
  points.userData.enabled = (v) => (on = v);
  points.userData.update = (dt, source) => {
    source.getWorldPosition(tmp);
    for (let i = 0; i < count; i++) {
      age[i] += dt;
      if (age[i] >= span[i]) {
        if (!on || Math.random() > 0.08) {
          life[i] = 0;
          continue;
        }
        age[i] = 0;
        span[i] = 0.8 + Math.random() * 1.4;
        pos[i * 3] = tmp.x + (Math.random() - 0.5) * 0.06;
        pos[i * 3 + 1] = tmp.y + Math.random() * 0.1;
        pos[i * 3 + 2] = tmp.z + (Math.random() - 0.5) * 0.06;
        vel[i * 3] = (Math.random() - 0.5) * 0.25;
        vel[i * 3 + 1] = 0.5 + Math.random() * 0.7;
        vel[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
      }
      vel[i * 3] += (Math.random() - 0.5) * dt * 1.5;
      vel[i * 3 + 2] += (Math.random() - 0.5) * dt * 1.5;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const k = age[i] / span[i];
      life[i] = Math.min(1, k * 6) * (1 - k);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aLife.needsUpdate = true;
  };
  return points;
}

// The dust that hangs in the air: a box of slow motes that travels with the
// visitor and wraps round, fading with distance so only the near ones show.
export function motes(count = 380) {
  const R = 5;
  const pos = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * R * 2;
    pos[i * 3 + 1] = Math.random() * 3.5;
    pos[i * 3 + 2] = (Math.random() - 0.5) * R * 2;
    seed[i] = Math.random() * 100;
  }
  // `pos` is each mote's drifting place in a box; `world` is where it is drawn
  const world = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(world, 3));
  geo.setAttribute("aLife", new THREE.BufferAttribute(life, 1));
  const points = new THREE.Points(geo, pointsMaterial(0.016, 0xffd9a8, 0.55));
  points.frustumCulled = false;
  points.userData.update = (t, camera, torchPos) => {
    for (let i = 0; i < count; i++) {
      const s = seed[i];
      let x = pos[i * 3] + Math.sin(t * 0.13 + s) * 0.4;
      let y = pos[i * 3 + 1] + Math.sin(t * 0.09 + s * 1.3) * 0.3;
      let z = pos[i * 3 + 2] + Math.cos(t * 0.11 + s) * 0.4;
      // wrap the box round the camera
      x = camera.position.x + (((x - camera.position.x + R) % (2 * R)) + 2 * R) % (2 * R) - R;
      z = camera.position.z + (((z - camera.position.z + R) % (2 * R)) + 2 * R) % (2 * R) - R;
      y = camera.position.y - 1.6 + y;
      world[i * 3] = x;
      world[i * 3 + 1] = y;
      world[i * 3 + 2] = z;
      const d = Math.hypot(x - torchPos.x, y - torchPos.y, z - torchPos.z);
      life[i] = Math.max(0, 1 - d / 3.2) * (0.6 + 0.4 * Math.sin(t * 2 + s));
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aLife.needsUpdate = true;
  };
  return points;
}

// Grit falling from a ceiling and a puff of dust where it lands. A trap calls
// `burst(centre, spread)` to start one.
export function bursts(max = 500) {
  const pos = new Float32Array(max * 3);
  const vel = new Float32Array(max * 3);
  const life = new Float32Array(max);
  const age = new Float32Array(max).fill(1);
  const span = new Float32Array(max).fill(1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aLife", new THREE.BufferAttribute(life, 1));
  const mat = pointsMaterial(0.05, 0xb99d78, 0.8);
  mat.blending = THREE.NormalBlending;
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let next = 0;
  points.userData.burst = (centre, { spread = 2, height = 4, count = 220, floor = 0 } = {}) => {
    for (let k = 0; k < count; k++) {
      const i = next++ % max;
      const fromCeiling = k < count * 0.6;
      pos[i * 3] = centre.x + (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = fromCeiling ? height - Math.random() * 0.2 : floor + Math.random() * 0.3;
      pos[i * 3 + 2] = centre.z + (Math.random() - 0.5) * spread;
      vel[i * 3] = (Math.random() - 0.5) * (fromCeiling ? 0.2 : 1.4);
      vel[i * 3 + 1] = fromCeiling ? -Math.random() * 0.6 : Math.random() * 0.6;
      vel[i * 3 + 2] = (Math.random() - 0.5) * (fromCeiling ? 0.2 : 1.4);
      age[i] = -Math.random() * (fromCeiling ? 0.3 : 0.6);
      span[i] = 1.5 + Math.random() * 2;
    }
  };
  points.userData.update = (dt) => {
    for (let i = 0; i < max; i++) {
      age[i] += dt;
      if (age[i] < 0 || age[i] >= span[i]) {
        life[i] = 0;
        continue;
      }
      vel[i * 3 + 1] -= 1.6 * dt;
      vel[i * 3] *= 0.98;
      vel[i * 3 + 2] *= 0.98;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] = Math.max(0.02, pos[i * 3 + 1] + vel[i * 3 + 1] * dt);
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const k = age[i] / span[i];
      life[i] = (1 - k) * Math.min(1, age[i] * 8);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aLife.needsUpdate = true;
  };
  return points;
}
