// The ruin itself: the renderer, the scene, the walk and the frame loop.
//
// createWorld() builds everything (materials, every chamber along the path,
// the torch in hand, the sky), compiles the shaders while the intro screen
// is still up, and hands back a small API the HUD and the controls drive:
// step(), go(), look(), pointer(), click(), ignite().
//
// Moving is a tween of the camera's pose from one step to the next, with a
// footfall rhythm on top (head bob, a little roll, the torch swinging) and
// the pointer's look added after. Arriving on a step with a trap springs it.
//
// Quality comes in three tiers. "high" renders through bloom and a grain
// pass at up to 1.6x pixel ratio; "medium" at 1.2x; "low" draws straight to
// the screen at 1x with no post-processing. It starts by device and steps
// down by itself if frames run slow.
import * as THREE from "three";
import gsap from "gsap";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { stoneMaterials, loadFonts } from "./materials.js";
import { Kit, EYE } from "./corridor.js";
import { makeTorch } from "./torch.js";
import { motes, bursts, flicker } from "./fire.js";
import { makeSky, makeStarText } from "./sky.js";
import { buildPath } from "./path.js";

const DEG = Math.PI / 180;

const FinalShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAberration: { value: 0.0005 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uAberration;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec2 off = d * r2 * uAberration * 40.0;
      vec3 c;
      c.r = texture2D(tDiffuse, vUv + off).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv - off).b;
      float g = hash(vUv * 1000.0 + fract(uTime * 7.0) * 100.0) - 0.5;
      c += g * 0.045;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export async function createWorld({ canvas, sound, reduced = false, onProgress = () => {}, onStep = () => {}, onStars = () => {} }) {
  const coarse = matchMedia("(pointer: coarse)").matches;
  let tier = coarse || Math.min(innerWidth, innerHeight) < 700 ? "medium" : "high";

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const fogInside = new THREE.Color(0x0a0705);
  const fogDusk = new THREE.Color(0x3a2a30);
  const fogNight = new THREE.Color(0x0b0e18);
  scene.fog = new THREE.FogExp2(fogInside.clone(), 0.06);
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.03, 1200);
  camera.rotation.order = "YXZ";
  scene.add(camera);

  const hemi = new THREE.HemisphereLight(0xff9f70, 0x2a1a14, 0);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x3a2a20, 0.18);
  scene.add(ambient);
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0);
  moon.position.set(-60, 80, -120);
  scene.add(moon);
  const sky = makeSky();
  scene.add(sky);

  onProgress(0.05);
  await loadFonts();
  const mats = await stoneMaterials(renderer);
  onProgress(0.15);

  const kit = new Kit(scene, mats);
  const readables = [];
  const braziers = [];
  const dust = bursts(600);
  scene.add(dust);
  const shakeState = { amp: 0, until: 0, dur: 1 };
  let clock = 0;
  let starText = null;
  const ctx = {
    scene,
    kit,
    mats,
    stone: mats.images,
    sound,
    readable(mesh, id, material, extra = {}) {
      mesh.userData.read = { id, material, extra };
      readables.push(mesh);
    },
    lit(b, level = 1) {
      b.level = level;
      b.seed = Math.random() * 10;
      braziers.push(b);
      return b;
    },
    shake(amp, dur) {
      if (reduced) return;
      shakeState.amp = amp;
      shakeState.dur = dur;
      shakeState.until = clock + dur;
    },
    burst(at, opts) {
      dust.userData.burst(at, opts);
    },
    stars(instant) {
      if (!starText) return;
      starText.visible = true;
      const u = starText.material.uniforms.uProgress;
      if (instant || reduced) u.value = 1;
      else {
        sound.chime();
        gsap.to(u, { value: 1, duration: 5, ease: "power1.inOut" });
      }
      onStars();
    },
  };

  const { steps, chambers, triggers } = await buildPath(ctx, (p) => onProgress(0.15 + p * 0.75));
  const fired = new Set();

  const end = steps.at(-1);
  starText = makeStarText(new THREE.Vector3(end.x, end.y, end.z));
  scene.add(starText);

  const torch = makeTorch();
  camera.add(torch.rig);
  scene.add(torch.sparks);
  const air = motes(coarse ? 200 : 380);
  scene.add(air);
  const pointsMats = [torch.sparks.material, air.material, dust.material, starText.material];

  // --- post-processing -----------------------------------------------------
  let portrait = false;
  let composer = null;
  let bloom = null;
  let final = null;
  function buildComposer() {
    composer?.dispose();
    composer = null;
    if (tier === "low") return;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.55, 0.78);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    final = new ShaderPass(FinalShader);
    composer.addPass(final);
  }

  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, tier === "high" ? 1.6 : tier === "medium" ? 1.2 : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 74 : 62;
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      bloom.resolution.set((w * dpr) / 2, (h * dpr) / 2);
    }
    for (const m of pointsMats) m.uniforms.uScale.value = h * dpr;
    // keep the star writing inside a narrow screen
    const fit = Math.min(1, (w / h) * 1.15);
    starText.scale.setScalar(fit);
    // on a narrow (portrait) screen the torch is smaller and further down, and
    // the camera stands a little further back, so a tablet still fits across
    portrait = w / h < 0.8;
    torch.rig.userData.base.set(portrait ? 0.25 : 0.33, portrait ? -0.36 : -0.3, -0.62);
    torch.rig.scale.setScalar(portrait ? 0.72 : 1);
  }
  buildComposer();
  resize();
  addEventListener("resize", resize);

  // --- the walk ------------------------------------------------------------
  const first = steps[0];
  const pose = { x: first.x, y: first.y, z: first.z, yaw: first.yaw * DEG, pitch: first.pitch * DEG, sky: first.sky };
  const walk = { p: 0, falls: 0, lastFall: -1, dist: 0 };
  const look = { yaw: 0, pitch: 0, ty: 0, tp: 0, drag: 0 };
  let index = 0;
  let moving = false;
  let queued = 0;
  let tween = null;

  function arrive(i) {
    index = i;
    moving = false;
    walk.p = 0;
    const fire = triggers.get(i);
    if (fire && !fired.has(i)) {
      fired.add(i);
      fire(reduced);
    }
    onStep(i, steps[i]);
    if (queued) {
      const d = queued;
      queued = 0;
      step(d);
    }
  }

  function moveTo(i, instant = false) {
    const s = steps[i];
    let yaw = s.yaw * DEG;
    while (yaw - pose.yaw > Math.PI) yaw -= Math.PI * 2;
    while (yaw - pose.yaw < -Math.PI) yaw += Math.PI * 2;
    const dist = Math.hypot(s.x - pose.x, s.z - pose.z, s.y - pose.y);
    tween?.kill();
    gsap.to(torch.rig.userData, { lower: s.stars ? 1 : 0, duration: instant || reduced ? 0 : 1.6, ease: "power2.inOut" });
    if (instant || reduced) {
      Object.assign(pose, { x: s.x, y: s.y, z: s.z, yaw, pitch: s.pitch * DEG, sky: s.sky });
      arrive(i);
      return;
    }
    moving = true;
    walk.dist = dist;
    walk.falls = Math.max(1, Math.round(dist / 0.75));
    walk.lastFall = -1;
    const duration = Math.min(2.2, Math.max(0.75, 0.45 + dist * 0.32));
    tween = gsap.timeline({ onComplete: () => arrive(i) });
    tween.to(pose, { x: s.x, y: s.y, z: s.z, yaw, pitch: s.pitch * DEG, sky: s.sky, duration, ease: "power1.inOut" }, 0);
    tween.fromTo(walk, { p: 0 }, { p: 1, duration, ease: "none" }, 0);
  }

  function step(dir) {
    if (moving) {
      queued = dir;
      return;
    }
    const next = Math.max(0, Math.min(steps.length - 1, index + dir));
    if (next !== index) moveTo(next);
  }

  // jump to a step (from the rail): every trap before it goes off at once
  function go(i) {
    for (const [k, fire] of triggers) {
      if (k < i && !fired.has(k)) {
        fired.add(k);
        fire(true);
      }
    }
    queued = 0;
    moveTo(i, true);
  }

  // --- pointer -------------------------------------------------------------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null;
  function pick(nx, ny) {
    ndc.set(nx, ny);
    ray.setFromCamera(ndc, camera);
    ray.far = 11;
    const hit = ray.intersectObjects(readables, false)[0];
    return hit?.object ?? null;
  }
  function setHover(obj) {
    if (obj === hovered) return;
    if (hovered) gsap.to(hovered.userData.read.material, { emissiveIntensity: 0, duration: 0.3 });
    hovered = obj;
    if (hovered) gsap.to(hovered.userData.read.material, { emissiveIntensity: 0.07, duration: 0.3 });
    canvas.style.cursor = hovered ? "pointer" : "";
  }

  // --- frame loop ----------------------------------------------------------
  const torchPos = new THREE.Vector3();
  const sway = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  let prevYaw = pose.yaw;
  let last = performance.now();
  let slow = 0;
  let frames = 0;
  const night = { v: 0 };
  const endZ = steps.at(-1).z;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    const t = clock;

    // footfalls
    let bob = 0;
    let roll = 0;
    if (moving && walk.dist > 0.2 && !reduced) {
      const ph = walk.p * walk.falls;
      bob = -Math.abs(Math.sin(ph * Math.PI)) * 0.045;
      roll = Math.sin(ph * Math.PI) * 0.006;
      const fall = Math.floor(ph + 0.5);
      if (fall !== walk.lastFall && fall > 0 && fall <= walk.falls) {
        walk.lastFall = fall;
        sound.step();
      }
    }

    // look: the pointer's offset, eased
    look.yaw += (look.ty + look.drag - look.yaw) * Math.min(1, dt * 4);
    look.pitch += (look.tp - look.pitch) * Math.min(1, dt * 4);

    // shake
    let sx = 0;
    let sp = 0;
    if (clock < shakeState.until) {
      const k = (shakeState.until - clock) / shakeState.dur;
      const a = shakeState.amp * k * k;
      sx = (Math.sin(t * 61) + Math.sin(t * 37)) * 0.012 * a;
      sp = (Math.sin(t * 53) + Math.sin(t * 29)) * 0.008 * a;
    }

    const back = portrait ? 1.25 : 0;
    camera.position.set(pose.x + sx + Math.sin(pose.yaw) * back, pose.y + bob, pose.z + Math.cos(pose.yaw) * back);
    camera.rotation.set(pose.pitch + look.pitch + sp, pose.yaw + look.yaw, roll);

    // torch sway: lags a turn, swings with the stride
    const yawRate = (camera.rotation.y - prevYaw) / Math.max(dt, 1e-3);
    prevYaw = camera.rotation.y;
    sway.ry += (Math.max(-0.25, Math.min(0.25, -yawRate * 0.05)) - sway.ry) * Math.min(1, dt * 6);
    sway.x = sway.ry * 0.25;
    sway.y = bob * 0.5 + (moving ? Math.sin(walk.p * walk.falls * Math.PI * 2) * 0.008 : 0);
    sway.rz = roll * 2;
    sway.rx = -look.pitch * 0.3;
    torch.update(t, dt, camera, sway);
    torch.worldPosition(torchPos);

    // light and air by place: dusk at the door, night at the exit
    night.v = Math.min(1, Math.max(0, (pose.z - 2) / (endZ - 2)));
    const outside = pose.sky;
    hemi.intensity = outside * (1.4 - night.v * 0.9);
    hemi.color.setRGB(1, 0.62, 0.44).lerp(new THREE.Color(0x6a7cb0), night.v);
    moon.intensity = outside * night.v * 0.9;
    scene.fog.density = 0.06 - outside * 0.045;
    scene.fog.color.copy(fogInside).lerp(night.v > 0.5 ? fogNight : fogDusk, outside);
    sky.position.copy(camera.position);
    sky.material.uniforms.uNight.value = night.v;
    sky.material.uniforms.uTime.value = t;

    for (const f of kit.flames) f.userData.update(t);
    for (const b of braziers) {
      const l = Math.min(1, b.level);
      b.flame.userData.power(l);
      if (b.light) b.light.intensity = l * 10 * flicker(t, b.seed);
      b.coals.emissiveIntensity = l * 2.2;
    }
    air.userData.update(t, camera, torchPos);
    dust.userData.update(dt);
    starText.material.uniforms.uTime.value = t;
    sound.update(dt, outside, Math.min(1, index / steps.length), torch.power);

    if (composer) {
      final.uniforms.uTime.value = t;
      composer.render(dt);
    } else renderer.render(scene, camera);

    // step the quality down if frames keep running slow (after a settling second)
    frames++;
    if (frames > 60) {
      slow = dt > 0.028 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 90 && tier !== "low") {
        tier = tier === "high" ? "medium" : "low";
        slow = 0;
        frames = 0;
        buildComposer();
        resize();
      }
    }
  }

  // compile every shader now, behind the intro, so nothing stutters later
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    renderer.compile(scene, camera);
  }
  onProgress(1);

  let running = false;
  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    renderer.setAnimationLoop(frame);
  };
  const stop = () => {
    running = false;
    renderer.setAnimationLoop(null);
  };
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  start();

  return {
    steps,
    chambers,
    get index() {
      return index;
    },
    get tier() {
      return tier;
    },
    step,
    go,
    ignite() {
      sound.ignite();
      gsap.to(torch, { power: 1, duration: reduced ? 0 : 1.4, ease: "power2.out" });
    },
    // pointer position in -1..1: where the eyes drift to
    look(nx, ny) {
      look.ty = -nx * 0.38;
      look.tp = ny * 0.16;
    },
    drag(dx) {
      look.drag = Math.max(-1.1, Math.min(1.1, look.drag - dx * 0.004));
    },
    recentre() {
      look.drag = 0;
    },
    pointer(nx, ny) {
      setHover(pick(nx, ny));
    },
    click(nx, ny) {
      const obj = pick(nx, ny);
      return obj ? { id: obj.userData.read.id, ...obj.userData.read.extra } : null;
    },
    setTier(t) {
      tier = t;
      buildComposer();
      resize();
    },
    EYE,
  };
}
