// The hologram projectors of the Gallery of Works: lost technology in the
// ruin. A rune plate in the floor where the visitor stands is wired by a
// glowing trace to a stone projector (tesseract-base.glb). When it powers up,
// a tesseract (a 4D cube) rises out of the emitter turning through its fourth
// dimension, opens a beam, and throws the project's app screens into the air
// as a hologram, one after another, with their chapter and caption.
//
// The tesseract is 16 points in 4D, rotated in the XW and YW planes and
// projected down to 3D every frame; its 32 edges are glowing rods. The
// screens are drawn by a hologram shader: true colours under a tint, a
// fresnel-ish rim, scanlines, a flicker, a hair of RGB split, and a noise
// dissolve from one screen to the next. Screens load only when the projector
// first powers up.
import * as THREE from "three";
import gsap from "gsap";

const holoMaterial = (colour) =>
  new THREE.ShaderMaterial({
    uniforms: {
      mapA: { value: null },
      mapB: { value: null },
      uSwap: { value: 1 },
      uTime: { value: 0 },
      uPower: { value: 0 },
      uGhost: { value: 1 },
      uColour: { value: new THREE.Color(colour) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D mapA, mapB;
      uniform float uSwap, uTime, uPower, uGhost;
      uniform vec3 uColour;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 tap(sampler2D m, vec2 uv) {
        float s = 0.0025;
        return vec3(texture2D(m, uv + vec2(s, 0.0)).r, texture2D(m, uv).g, texture2D(m, uv - vec2(s, 0.0)).b);
      }
      void main() {
        vec2 uv = vUv;
        // a glitch line now and then
        float g = step(0.985, hash(vec2(floor(uTime * 9.0), floor(uv.y * 40.0))));
        uv.x += g * 0.01;
        float n = hash(floor(uv * vec2(60.0, 130.0)));
        vec3 a = tap(mapA, uv);
        vec3 b = tap(mapB, uv);
        vec3 col = n < uSwap ? b : a;
        float edgeLine = step(abs(n - uSwap), 0.03) * step(uSwap, 0.99);
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, uColour * (0.35 + lum * 1.2), 0.32);
        float scan = 0.82 + 0.18 * sin(uv.y * 900.0 - uTime * 6.0);
        float band = 0.9 + 0.1 * smoothstep(0.0, 0.05, abs(fract(uv.y * 0.5 - uTime * 0.25) - 0.5));
        vec2 e = min(uv, 1.0 - uv);
        float rim = 1.0 - smoothstep(0.0, 0.025, min(e.x, e.y));
        col = col * scan * band + uColour * rim * 1.4 + uColour * edgeLine * 2.0;
        float flick = 0.94 + 0.06 * sin(uTime * 37.0) * sin(uTime * 13.0);
        float alpha = uPower * uGhost * flick * (0.9 + rim * 0.1);
        gl_FragColor = vec4(col * 0.82, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });

const beamMaterial = (colour) =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uColour: { value: new THREE.Color(colour) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uPower;
      uniform vec3 uColour;
      varying vec2 vUv;
      void main() {
        float lines = 0.6 + 0.4 * sin(vUv.y * 60.0 - uTime * 8.0);
        float fade = smoothstep(1.0, 0.2, vUv.y) * smoothstep(0.0, 0.08, vUv.y);
        float sides = 0.35 + 0.65 * pow(abs(sin(vUv.x * 3.14159 * 4.0)), 8.0);
        float a = fade * lines * sides * 0.22 * uPower;
        gl_FragColor = vec4(uColour * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

function captionCanvas() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 160;
  return c;
}

function drawCaption(c, colour, chapter, caption, i, n) {
  const g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = `#${colour.getHexString()}`;
  g.textAlign = "center";
  g.font = `700 34px "Cinzel", Georgia, serif`;
  if ("letterSpacing" in g) g.letterSpacing = "6px";
  g.fillText(`${chapter.toUpperCase()}  ·  ${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`, 512, 50);
  if ("letterSpacing" in g) g.letterSpacing = "0px";
  g.fillStyle = "#ffffff";
  g.font = `600 46px "Cormorant Garamond", Georgia, serif`;
  g.fillText(caption, 512, 118);
}

// 4D unit tesseract: 16 corners, 32 edges between corners one axis apart
const CORNERS = [];
for (let i = 0; i < 16; i++) CORNERS.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
const EDGES = [];
for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) {
  const d = a ^ b;
  if (d && !(d & (d - 1))) EDGES.push([a, b]);
}

export function makeHologram(ctx, { base, project, shots, colour, position, viewer }) {
  const col = new THREE.Color(colour);
  const group = new THREE.Group();
  group.position.copy(position);
  ctx.scene.add(group);

  // the projector, and the trace from the visitor's rune plate to it
  const plinth = base.clone(true);
  group.add(plinth);
  const glowMats = [];
  plinth.traverse((o) => {
    if (o.isMesh && o.material.name === "Glow") {
      o.material = o.material.clone();
      o.material.emissive.copy(col);
      glowMats.push(o.material);
    }
  });
  const trace = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.15, toneMapped: false, fog: false });
  const run = viewer.clone().sub(position);
  const len = Math.hypot(run.x, run.z);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(0.04, len).rotateX(-Math.PI / 2), trace);
  line.rotation.y = Math.atan2(run.x, run.z);
  line.position.set(run.x / 2, 0.012, run.z / 2);
  group.add(line);
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 40), trace);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(run.x, 0.014, run.z);
  group.add(pad);
  const padIn = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.19, 6), trace);
  padIn.rotation.x = -Math.PI / 2;
  padIn.position.copy(pad.position);
  group.add(padIn);

  // the tesseract: glowing rods and a bright core
  const rodMat = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2), toneMapped: false, fog: false, transparent: true });
  const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 5).translate(0, 0.5, 0), rodMat, EDGES.length);
  rods.frustumCulled = false;
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 1), rodMat);
  const tess = new THREE.Group();
  tess.add(rods, core);
  tess.position.y = 0.62;
  tess.scale.setScalar(0.001);
  group.add(tess);

  // the beam from the emitter up to the screens
  const beamMat = beamMaterial(col);
  const beamH = 1.15;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.08, beamH, 24, 1, true), beamMat);
  beam.position.y = 0.62 + beamH / 2;
  beam.scale.y = 0.001;
  group.add(beam);

  // three screens: the current one and its neighbours as ghosts, on an arc
  const H = 1.9;
  const W = H * 0.46;
  const panels = [-1, 0, 1].map((k) => {
    const m = holoMaterial(col);
    m.uniforms.uGhost.value = k === 0 ? 1 : 0.38;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
    const s = k === 0 ? 1 : 0.74;
    p.scale.setScalar(s);
    p.position.set(k * 1.02, 2.35 - (k ? 0.12 : 0), k ? -0.25 : 0);
    p.rotation.y = -k * 0.42;
    p.renderOrder = 12;
    group.add(p);
    return p;
  });
  const capCanvas = captionCanvas();
  const capTex = new THREE.CanvasTexture(capCanvas);
  capTex.colorSpace = THREE.SRGBColorSpace;
  const cap = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 0.36),
    new THREE.MeshBasicMaterial({ map: capTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }),
  );
  cap.position.set(0, 3.55, 0.1);
  cap.renderOrder = 13;
  group.add(cap);

  // screens load once, on first power-up
  const loader = new THREE.TextureLoader();
  const cache = new Map();
  const tex = (i) => {
    const k = ((i % shots.length) + shots.length) % shots.length;
    if (!cache.has(k)) {
      const t = loader.load(shots[k].src);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      cache.set(k, t);
    }
    return cache.get(k);
  };

  const state = { power: 0, index: 0, timer: 0, on: false };
  function show(i, animate = true) {
    state.index = ((i % shots.length) + shots.length) % shots.length;
    panels.forEach((p, k) => {
      const u = p.material.uniforms;
      u.mapA.value = u.mapB.value ?? tex(state.index + k - 1);
      u.mapB.value = tex(state.index + k - 1);
      u.uSwap.value = animate ? 0 : 1;
      if (animate) gsap.to(u.uSwap, { value: 1, duration: 0.9, ease: "power2.out" });
    });
    const s = shots[state.index];
    drawCaption(capCanvas, col, s.chapter, s.caption, state.index, shots.length);
    capTex.needsUpdate = true;
    state.timer = 0;
  }

  function power(instant = false) {
    if (state.on) return;
    state.on = true;
    show(0, false);
    if (!instant) ctx.sound.shimmer();
    const tl = gsap.timeline();
    tl.to(trace, { opacity: 1, duration: 0.6, ease: "power2.out" });
    tl.to(state, { power: 1, duration: 1.4, ease: "power2.inOut" }, 0.3);
    tl.to(tess.scale, { x: 1, y: 1, z: 1, duration: 1.2, ease: "back.out(1.7)" }, 0.3);
    tl.to(tess.position, { y: 0.95, duration: 1.4, ease: "power2.out" }, 0.3);
    tl.to(beam.scale, { y: 1, duration: 0.8, ease: "power2.out" }, 0.9);
    tl.to(cap.material, { opacity: 1, duration: 0.6 }, 1.5);
    if (instant) tl.progress(1);
  }

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pts = CORNERS.map(() => new THREE.Vector3());
  const dir = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  function update(t, dt) {
    const p = state.power;
    for (const g of glowMats) g.emissiveIntensity = 0.6 + p * 2.6;
    if (p <= 0) return;
    // turn the tesseract through the fourth dimension and project it
    const a = t * 0.7;
    const b = t * 0.45;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    CORNERS.forEach(([x, y, z, w], i) => {
      let x1 = x * ca - w * sa;
      let w1 = x * sa + w * ca;
      let y1 = y * cb - w1 * sb;
      w1 = y * sb + w1 * cb;
      const k = 1 / (3 - w1);
      pts[i].set(x1 * k, y1 * k, z * k).multiplyScalar(0.34);
    });
    EDGES.forEach(([i, j], e) => {
      dir.subVectors(pts[j], pts[i]);
      const l = dir.length();
      q.setFromUnitVectors(up, dir.normalize());
      m.compose(pts[i], q, one.set(1, l, 1));
      rods.setMatrixAt(e, m);
    });
    rods.instanceMatrix.needsUpdate = true;
    tess.rotation.y = t * 0.3;
    core.scale.setScalar(1 + Math.sin(t * 4) * 0.2);
    beamMat.uniforms.uTime.value = t;
    beamMat.uniforms.uPower.value = p;
    for (const pn of panels) {
      pn.material.uniforms.uTime.value = t;
      pn.material.uniforms.uPower.value = p;
      pn.position.y += Math.sin(t * 1.4) * 0.0008;
    }
    state.timer += dt;
    if (state.on && state.timer > 3.6) show(state.index + 1);
  }

  return {
    group,
    centre: panels[1],
    pad: plinth,
    power,
    update,
    get index() {
      return state.index;
    },
    get on() {
      return state.on;
    },
    show,
    shots,
    project,
  };
}
