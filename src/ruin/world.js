// The ruin itself: the renderer, the scene, the walk and the frame loop.
//
// createWorld() builds everything (materials, every chamber along the path,
// the torch in hand, the sky), compiles the shaders while the intro screen
// is still up, and hands back a small API the HUD and the controls drive:
// step(), go(), look(), pointer(), click(), ignite(), and for free roam
// setMode(), press(), turn(). The map reads `plan` (the ground, the chambers,
// the traps and every readable thing, laid out once) and `where` (the
// visitor, the drone and the traps sprung, live).
//
// The visitor walks in one of two ways. On the path ("path"), moving is a
// walk along the path through every step at one steady pace, with a footfall
// rhythm on top (head bob, a little roll, the torch swinging) and the
// pointer's look added after. Arriving on a step with a trap springs it.
// Roaming free ("free"), they walk where they like with the keys and turn
// their head by dragging; roam.js keeps them on the floor and out of the
// walls, and a trap springs when they come near its step or walk past it.
// Either way the step they are nearest counts as where they are, for the
// HUD, the knights and the drone.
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
import { makeSky, makeStarSign } from "./sky.js";
import { buildPath, COLOURS as chamberColours } from "./path.js";
import { loadModels, cloneWithMaterials, materialsNamed } from "./models.js";
import { makeDrone } from "./drone.js";
import { makeRoam } from "./roam.js";

// A holo-glyph: a small floating rune drawn once per shape on a canvas.
const GLYPHS = [];
function glyphTexture(k) {
  if (GLYPHS[k]) return GLYPHS[k];
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.strokeStyle = "#fff";
  g.fillStyle = "#fff";
  g.lineWidth = 5;
  g.lineCap = "round";
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(64, 64, 42, 0.3, Math.PI * 1.6);
  g.stroke();
  let seed = k * 977 + 13;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(64, 26);
  g.lineTo(64, 102);
  for (let i = 0; i < 3; i++) {
    const y = 36 + rnd() * 56;
    const dir = rnd() > 0.5 ? 1 : -1;
    g.moveTo(64, y);
    g.lineTo(64 + dir * (14 + rnd() * 16), y + (rnd() - 0.5) * 26);
  }
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd();
    g.beginPath();
    g.arc(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52, 4, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  GLYPHS[k] = t;
  return t;
}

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
  const models = await loadModels(renderer);
  onProgress(0.15);

  const kit = new Kit(scene, mats);
  const readables = [];
  const glyphs = [];
  const updaters = [];
  const braziers = [];
  const dust = bursts(600);
  scene.add(dust);
  const shakeState = { amp: 0, until: 0, dur: 1 };
  let clock = 0;
  let starSign = null;
  let drone = null;
  let exitBeam = null;
  const ctx = {
    scene,
    kit,
    mats,
    stone: mats.images,
    sound,
    models,
    updaters,
    colour: null,
    // something the visitor can click. In a chamber with technology it gets
    // a holo-glyph floating at its top corner, and glows in the chamber's
    // colour when hovered.
    readable(mesh, id, material, extra = {}) {
      let glyph = null;
      const colour = ctx.colour;
      if (colour != null && extra.glyph !== false) {
        mesh.geometry.computeBoundingBox();
        const b = mesh.geometry.boundingBox;
        glyph = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: glyphTexture(readables.length % 5), color: new THREE.Color(colour).multiplyScalar(1.6), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
        );
        glyph.scale.setScalar(0.24);
        glyph.position.set(b.max.x + 0.2, b.max.y - 0.2, b.max.z);
        glyph.userData.seed = Math.random() * 10;
        mesh.add(glyph);
        glyphs.push(glyph);
      }
      if (colour != null && material?.emissive) material.emissive.set(colour);
      mesh.userData.read = { id, material, extra, glyph };
      readables.push(mesh);
    },
    // the laser grid that scans a room before a trap goes off: a wall of
    // light lines swept down the room and a floor of them swept from the
    // ceiling down
    scan(colour, { x0, x1, z0, z1, h }) {
      if (reduced) return;
      sound.scan();
      const make = (w, hgt, cells) =>
        new THREE.ShaderMaterial({
          uniforms: { uColour: { value: new THREE.Color(colour) }, uOpacity: { value: 0 }, uCells: { value: new THREE.Vector2(...cells) } },
          vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform vec3 uColour; uniform float uOpacity; uniform vec2 uCells; varying vec2 vUv;
            void main() {
              vec2 g = abs(fract(vUv * uCells) - 0.5);
              float line = max(smoothstep(0.47, 0.5, g.x), smoothstep(0.47, 0.5, g.y));
              vec2 e = min(vUv, 1.0 - vUv);
              float a = (line * 0.9 + 0.05) * uOpacity * smoothstep(0.0, 0.04, min(e.x, e.y));
              gl_FragColor = vec4(uColour * a * 2.5, a);
            }`,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          fog: false,
          toneMapped: false,
        });
      const wallMat = make(x1 - x0, h, [Math.round((x1 - x0) * 2.5), Math.round(h * 2.5)]);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, h), wallMat);
      wall.position.set((x0 + x1) / 2, h / 2, z0);
      const floorMat = make(x1 - x0, z0 - z1, [Math.round((x1 - x0) * 2.5), Math.round((z0 - z1) * 2.5)]);
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z0 - z1), floorMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set((x0 + x1) / 2, h, (z0 + z1) / 2);
      scene.add(wall, sheet);
      const tl = gsap.timeline({ onComplete: () => scene.remove(wall, sheet) });
      tl.to(wallMat.uniforms.uOpacity, { value: 0.85, duration: 0.2 }, 0);
      tl.to(wall.position, { z: z1, duration: 1.1, ease: "sine.inOut" }, 0);
      tl.to(wall.position, { z: z0, duration: 0.9, ease: "sine.inOut" }, 1.1);
      tl.to(wallMat.uniforms.uOpacity, { value: 0, duration: 0.3 }, 1.7);
      tl.to(floorMat.uniforms.uOpacity, { value: 0.55, duration: 0.2 }, 0.3);
      tl.to(sheet.position, { y: 0.05, duration: 1.4, ease: "sine.in" }, 0.3);
      tl.to(floorMat.uniforms.uOpacity, { value: 0, duration: 0.3 }, 1.5);
      return tl;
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
    // the ending: the stars gather into the words, then the drone lands on
    // the projector and its beam snaps a hologram of them over the stars
    stars(instant) {
      if (!starSign) return;
      starSign.group.visible = true;
      const tl = gsap.timeline();
      const st = starSign.material.uniforms;
      tl.to(st.uProgress, { value: 1, duration: 4.5, ease: "power1.inOut", onStart: () => sound.chime() }, 0);
      tl.to(sky.material.uniforms.uVeil, { value: 1, duration: 3 }, 0.5);
      tl.to(starSign.lines, { opacity: 0.3, duration: 1.5 }, 3.2);
      tl.call(onStars, null, 3.6);
      tl.to(drone.state, { land: 1, duration: 1.6, ease: "power2.inOut" }, 4.3);
      tl.to(exitBeam.material, { opacity: 0.4, duration: 0.25, onStart: () => sound.shimmer() }, 5.6);
      tl.to(starSign.sign.uniforms.uPower, { value: 1, duration: 1.3, ease: "power2.out" }, 5.7);
      tl.to(st.uFade, { value: 0, duration: 1.6 }, 5.9);
      tl.to(starSign.lines, { opacity: 0.12, duration: 1.6 }, 5.9);
      tl.to(exitBeam.material, { opacity: 0.16, duration: 1.2 }, 6.4);
      if (instant || reduced) tl.progress(1);
    },
  };

  const { steps, chambers, triggers, traps, walk: ground } = await buildPath(ctx, (p) => onProgress(0.15 + p * 0.75));
  const fired = new Set();

  // the ending's pieces: the sign in the sky, the projector on the ruin's
  // top just ahead of the last step, and the beam between them
  const end = steps.at(-1);
  const endEye = new THREE.Vector3(end.x, end.y, end.z);
  starSign = makeStarSign();
  scene.add(starSign.group);
  const base = cloneWithMaterials(models.base);
  base.position.set(end.x, end.y - EYE, end.z - 9);
  scene.add(base);
  ground.solids.push({ x: base.position.x, z: base.position.z, r: 0.5, kind: "projector", colour: chamberColours.at(-1), chamber: chambers.length - 1 });
  const roam = makeRoam(ground.areas, ground.solids);
  if (import.meta.env.DEV) {
    steps.forEach((s, i) => roam.free(s.x, s.z) || console.warn(`step ${i} stands where free roam can't`, s));
  }
  for (const m of materialsNamed(base, "Glow")) {
    m.emissive.set(0xdfe8ff);
    m.emissiveIntensity = 2.5;
  }
  const beamFrom = base.position.clone().add(new THREE.Vector3(0, 0.62, 0));
  exitBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 1, 8, 1, true).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
  );
  scene.add(exitBeam);
  const aimBeam = () => {
    const to = starSign.group.position.clone().sub(beamFrom);
    exitBeam.position.copy(beamFrom);
    exitBeam.scale.set(1 + to.length() * 0.01, to.length(), 1 + to.length() * 0.01);
    exitBeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.normalize());
    sky.material.uniforms.uVeilDir.value.copy(starSign.dir);
  };

  drone = makeDrone(models.drone);
  scene.add(drone.group, ...drone.extras);
  drone.land(beamFrom.clone().add(new THREE.Vector3(0, 0.45, 0)));

  const torch = makeTorch();
  camera.add(torch.rig);
  scene.add(torch.sparks);
  const air = motes(coarse ? 200 : 380);
  scene.add(air);
  const pointsMats = [torch.sparks.material, air.material, dust.material, starSign.material];

  // --- the map's plan ----------------------------------------------------------
  // Every readable thing, once, where it stands (a knight's plaque rather than
  // the knight), and the chamber it stands in. The holograms are drawn by
  // their projectors.
  const chamberAt = (z) => Math.max(0, chambers.findIndex((c) => z <= c.top && z > c.bottom));
  const marks = [];
  const markBox = new THREE.Box3();
  const markAt = new THREE.Vector3();
  for (const mesh of readables) {
    const { id, extra } = mesh.userData.read;
    if (/^(holo|power):/.test(id)) continue;
    const had = marks.find((m) => m.id === id);
    if (had && (had.carved || extra.glyph === false)) continue;
    mesh.updateWorldMatrix(true, false);
    markBox.setFromObject(mesh).getCenter(markAt);
    const kind = /^read-(name|summary)$/.test(id) ? "inscription" : id.startsWith("read-project") ? "scroll" : id.startsWith("read-stack") ? "pillar" : id.startsWith("read-agent") ? "plaque" : id === "read-skills" ? "slab" : "tablet";
    const mark = { id, kind, x: markAt.x, z: markAt.z, chamber: chamberAt(markAt.z), carved: extra.glyph !== false };
    if (had) Object.assign(had, mark);
    else marks.push(mark);
  }
  const plan = {
    ground,
    chambers,
    marks,
    traps: traps.map((t) => ({ ...t, x: steps[t.at].x, z: steps[t.at].z, chamber: steps[t.at].chamber })),
    route: steps.map((s) => ({ x: s.x, z: s.z, chamber: s.chamber })),
  };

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
    // the star sign squares up to the last view, sized to this screen
    starSign.fit(endEye, end.pitch * DEG, camera.fov, camera.aspect);
    aimBeam();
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
  // The steps lie along one path, measured in "paces": a segment's length is
  // the distance walked, or for a turn on the spot the turn itself, so that
  // every step takes time in proportion to what it asks of you. The visitor
  // asks for steps (`step(dir)`), which moves a target a step or two ahead;
  // the camera walks the path towards it at one steady speed, speeding up
  // from rest and slowing only where it will stop, so steps asked for in a
  // row run together into one walk. Each step passed on the way counts as
  // arrived at (its trap fires, the HUD hears of it).
  const WALK = 2.3; // paces a second
  const ACCEL = 3.6;
  const LEAD = 2; // how many steps ahead the visitor may ask for
  const yawOf = (st) => st.yaw * DEG;
  const arc = [0];
  for (let i = 1; i < steps.length; i++) {
    const a0 = steps[i - 1];
    const a1 = steps[i];
    const dist = Math.hypot(a1.x - a0.x, a1.y - a0.y, a1.z - a0.z);
    let dy = yawOf(a1) - yawOf(a0);
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const turn = Math.abs(dy) * 1.15 + Math.abs(a1.pitch - a0.pitch) * DEG * 0.6;
    arc.push(arc[i - 1] + Math.max(dist, turn, 0.4));
  }

  // the pose at a distance `d` along the path
  function poseAt(d, out) {
    let i = 0;
    while (i < steps.length - 2 && arc[i + 1] <= d) i++;
    const a0 = steps[i];
    const a1 = steps[Math.min(i + 1, steps.length - 1)];
    const span = arc[i + 1] - arc[i] || 1;
    const k = Math.max(0, Math.min(1, (d - arc[i]) / span));
    const e = k * k * (3 - 2 * k) * 0.35 + k * 0.65; // a touch of ease at each corner
    let dy = yawOf(a1) - yawOf(a0);
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    out.x = a0.x + (a1.x - a0.x) * e;
    out.y = a0.y + (a1.y - a0.y) * e;
    out.z = a0.z + (a1.z - a0.z) * e;
    out.yaw = yawOf(a0) + dy * e;
    out.pitch = (a0.pitch + (a1.pitch - a0.pitch) * e) * DEG;
    out.sky = a0.sky + (a1.sky - a0.sky) * e;
    return out;
  }

  const pose = poseAt(0, {});
  const target = poseAt(0, {});
  const walk = { d: 0, v: 0, phase: 0, lastFall: 0 };
  const look = { yaw: 0, pitch: 0, ty: 0, tp: 0, drag: 0 };
  let index = 0;
  let goal = 0;
  let unwrapped = pose.yaw;

  function arrive(i) {
    index = i;
    const fire = triggers.get(i);
    if (fire && !fired.has(i)) {
      fired.add(i);
      fire(reduced);
    }
    onStep(i, steps[i]);
    gsap.to(torch.rig.userData, { lower: steps[i].stars ? 1 : 0, duration: reduced ? 0 : 1.6, ease: "power2.inOut" });
  }

  function step(dir) {
    if (mode === "free") {
      me.nudgeDir = dir;
      me.nudge = Math.min(1.5, Math.max(0, me.nudge) + 0.5);
      return;
    }
    const next = Math.max(0, Math.min(steps.length - 1, goal + dir));
    // no further than LEAD steps ahead of where the visitor stands
    if (Math.abs(next - index) > LEAD) return;
    goal = next;
    if (reduced) jumpTo(goal);
  }

  function jumpTo(i) {
    walk.d = arc[i];
    walk.v = 0;
    goal = i;
    poseAt(walk.d, pose);
    unwrapped = pose.yaw;
    if (i !== index) arrive(i);
  }

  // jump to a step (from the rail): every trap before it goes off at once
  function go(i) {
    for (const [k, fire] of triggers) {
      if (k < i && !fired.has(k)) {
        fired.add(k);
        fire(true);
      }
    }
    if (mode === "free") {
      standAt(i);
      walk.d = arc[i];
      goal = i;
      near(i, true);
      return;
    }
    jumpTo(i);
    onStep(i, steps[i]);
  }

  // one frame of walking: returns the head bob and roll
  function walkFrame(dt) {
    const end = arc[goal];
    const left = end - walk.d;
    const dir = Math.sign(left);
    if (dir === 0 || Math.abs(left) < 1e-4) {
      walk.v = 0;
      walk.d = end;
    } else {
      // speed up towards WALK, and brake just in time to stop on the goal
      const brake = Math.sqrt(2 * ACCEL * Math.abs(left));
      const want = Math.min(WALK, brake) * dir;
      const dv = want - walk.v;
      walk.v += Math.sign(dv) * Math.min(Math.abs(dv), ACCEL * 1.6 * dt);
      let move = walk.v * dt;
      if (Math.abs(move) > Math.abs(left) || Math.sign(move) !== dir) move = Math.sign(move) === dir ? left : 0;
      walk.d += move;
      if (Math.abs(end - walk.d) < 0.002) {
        walk.d = end;
        walk.v = 0;
      }
    }
    // every step passed (or reached) counts as arrived at
    const prev = index;
    let at = index;
    if (walk.d >= arc[index] - 1e-3) while (at < steps.length - 1 && arc[at + 1] <= walk.d + 1e-3) at++;
    if (walk.d < arc[index] - 1e-3) while (at > 0 && arc[at] > walk.d + 1e-3) at--;
    if (at !== prev) {
      if (at > prev) for (let i = prev + 1; i <= at; i++) arrive(i);
      else arrive(at);
    }
    poseAt(walk.d, target);
    // ease the rendered pose after the path pose, so corners are rounded
    const k = 1 - Math.exp(-dt * 9);
    let dy = target.yaw - unwrapped;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    unwrapped += dy * k;
    pose.yaw = unwrapped;
    for (const key of ["x", "y", "z", "pitch", "sky"]) pose[key] += (target[key] - pose[key]) * k;
    // footfalls: one every 0.75 paces of real walking
    const pace = Math.min(1, Math.abs(walk.v) / WALK);
    walk.phase += (Math.abs(walk.v) * dt) / 0.75;
    const fall = Math.floor(walk.phase);
    if (fall !== walk.lastFall && pace > 0.3) sound.step();
    walk.lastFall = fall;
    if (reduced) return { bob: 0, roll: 0, pace: 0 };
    return {
      bob: -Math.abs(Math.sin(walk.phase * Math.PI)) * 0.045 * pace,
      roll: Math.sin(walk.phase * Math.PI) * 0.006 * pace,
      pace,
    };
  }

  // --- free roam -------------------------------------------------------------
  // The visitor's own place and heading. The keys (and the HUD's held step
  // buttons) are names in `held`; walking eases towards the speed they ask
  // for, and what a wall stops is lost, so pushing into one doesn't keep the
  // footsteps going. A step asked for some other way (the HUD's buttons from
  // the keyboard) walks on for half a second.
  let mode = "path";
  const ROAM = 2.4; // metres a second
  const HURRY = 4.2; // with Shift held
  const TURN = 1.9; // radians a second, on the arrow keys
  const PITCH = [-0.95, 1.0];
  const held = new Set();
  const me = { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, pitch: pose.pitch, vx: 0, vz: 0, turn: 0, nudge: 0, nudgeDir: 0 };
  const clampPitch = (p) => Math.max(PITCH[0], Math.min(PITCH[1], p));

  // the nearest step, weighing height double (the stair), with a little
  // stickiness so two steps equally near don't flicker
  function nearest(x, y, z) {
    const far = (s) => Math.hypot(s.x - x, (s.y - y) * 2, s.z - z);
    let best = index;
    let bestD = far(steps[index]) - 0.3;
    steps.forEach((s, i) => {
      const d = far(s);
      if (d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  // how much open sky there is here: the steps' own measure, weighted
  // steeply by nearness
  function skyAt(x, y, z) {
    let sum = 0;
    let w = 0;
    for (const s of steps) {
      const d2 = (s.x - x) ** 2 + (s.y - y) ** 2 + (s.z - z) ** 2 + 0.01;
      const k = 1 / (d2 * d2);
      sum += s.sky * k;
      w += k;
    }
    return sum / w;
  }

  // being near a step: where the visitor is, for everything but the traps
  // (`again` says so even if it was already the step, after a jump)
  function near(i, again = false) {
    if (i === index && !again) return;
    index = i;
    onStep(i, steps[i]);
    gsap.to(torch.rig.userData, { lower: steps[i].stars ? 1 : 0, duration: reduced ? 0 : 1.6, ease: "power2.inOut" });
  }

  function roamFrame(dt) {
    const axis = (a, b) => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
    let ahead = Math.max(-1, Math.min(1, axis("fwd", "back") + axis("btnFwd", "btnBack")));
    const side = axis("right", "left");
    if (me.nudge > 0) {
      me.nudge -= dt;
      if (!ahead && !side) ahead = me.nudgeDir;
    }
    me.turn += (axis("turnR", "turnL") * TURN - me.turn) * (1 - Math.exp(-dt * 10));
    me.yaw -= me.turn * dt;

    // forward is -z turned by the yaw, right is +x turned by it
    const sin = Math.sin(me.yaw);
    const cos = Math.cos(me.yaw);
    let wx = -sin * ahead + cos * side;
    let wz = -cos * ahead - sin * side;
    const n = Math.hypot(wx, wz);
    if (n > 1) {
      wx /= n;
      wz /= n;
    }
    const speed = held.has("run") ? HURRY : ROAM;
    const k = 1 - Math.exp(-dt * 7);
    me.vx += (wx * speed - me.vx) * k;
    me.vz += (wz * speed - me.vz) * k;
    const x0 = me.x;
    const z0 = me.z;
    roam.move(me, me.vx * dt, me.vz * dt);
    roam.settle(me);
    const moved = Math.hypot(me.x - x0, me.z - z0);
    if (dt > 1e-4 && moved < Math.hypot(me.vx, me.vz) * dt * 0.98) {
      me.vx = (me.x - x0) / dt;
      me.vz = (me.z - z0) / dt;
    }
    const floor = roam.floorAt(me.x, me.z);
    if (floor > -Infinity) me.y += (floor + EYE - me.y) * (1 - Math.exp(-dt * 12));

    pose.x = me.x;
    pose.y = me.y;
    pose.z = me.z;
    pose.yaw = me.yaw;
    pose.pitch = me.pitch;
    pose.sky += (skyAt(me.x, me.y, me.z) - pose.sky) * (1 - Math.exp(-dt * 4));
    unwrapped = me.yaw;

    near(nearest(me.x, me.y, me.z));
    // a trap goes off when the visitor comes near its step or walks on past it
    for (const [i, fire] of triggers) {
      if (fired.has(i)) continue;
      const s = steps[i];
      if (Math.hypot(me.x - s.x, me.z - s.z) < (s.reach ?? 1.2) || me.z < s.z - 1) {
        fired.add(i);
        fire(reduced);
      }
    }

    // footfalls, as on the path
    const pace = Math.min(1, moved / Math.max(dt, 1e-4) / ROAM);
    walk.v = moved / Math.max(dt, 1e-4);
    walk.phase += moved / 0.75;
    const fall = Math.floor(walk.phase);
    if (fall !== walk.lastFall && pace > 0.3) sound.step();
    walk.lastFall = fall;
    if (reduced) return { bob: 0, roll: 0, pace };
    return {
      bob: -Math.abs(Math.sin(walk.phase * Math.PI)) * 0.045 * pace,
      roll: Math.sin(walk.phase * Math.PI) * 0.006 * pace,
      pace,
    };
  }

  // stand the free walker on a step, facing as the step faces
  function standAt(i) {
    const s = steps[i];
    Object.assign(me, { x: s.x, y: s.y, z: s.z, yaw: yawOf(s), pitch: s.pitch * DEG, vx: 0, vz: 0, turn: 0, nudge: 0 });
    poseAt(arc[i], pose);
    unwrapped = pose.yaw;
  }

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    held.clear();
    if (m === "free") {
      // take over from wherever the path had got to, the pointer's look included
      Object.assign(me, { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw + look.yaw, pitch: clampPitch(pose.pitch + look.pitch), vx: 0, vz: 0, turn: 0, nudge: 0 });
      Object.assign(look, { yaw: 0, pitch: 0, ty: 0, tp: 0, drag: 0 });
      if (!roam.free(me.x, me.z)) standAt(index);
      return;
    }
    // back onto the path at the nearest stop. Any trap before it the visitor
    // found a way round goes off now, and the pose glides onto the stop.
    const i = nearest(me.x, me.y, me.z);
    for (const [k, fire] of triggers) {
      if (k <= i && !fired.has(k)) {
        fired.add(k);
        fire(reduced);
      }
    }
    walk.d = arc[i];
    walk.v = 0;
    goal = i;
    unwrapped = pose.yaw;
    near(i);
    if (reduced) jumpTo(i);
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
    const glyph = (o, on) => {
      const g = o?.userData.read.glyph;
      if (g) gsap.to(g.material, { opacity: on ? 1 : 0.55, duration: 0.3 });
      if (g) gsap.to(g.scale, { x: on ? 0.32 : 0.24, y: on ? 0.32 : 0.24, duration: 0.3 });
    };
    if (hovered) {
      gsap.to(hovered.userData.read.material, { emissiveIntensity: 0, duration: 0.3 });
      glyph(hovered, false);
    }
    hovered = obj;
    if (hovered) {
      gsap.to(hovered.userData.read.material, { emissiveIntensity: 0.07, duration: 0.3 });
      glyph(hovered, true);
    }
    canvas.style.cursor = hovered ? (hovered.userData.read.extra.gallery?.on ? "grab" : "pointer") : "";
  }

  // --- what the drone scans ---------------------------------------------------
  // the readable thing the visitor faces (or points at): near, roughly ahead,
  // and big enough to read. Knights, holograms and projectors are left alone.
  let focusTimer = 0;
  const box = new THREE.Box3();
  const fwd = new THREE.Vector3();
  const toward = new THREE.Vector3();
  const scanTarget = { centre: new THREE.Vector3(), normal: new THREE.Vector3(), w: 1, h: 1, depth: 0, mesh: null };
  const scannable = (o) => o?.userData.read && o.userData.read.extra.glyph !== false;
  function measure(o) {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    return box;
  }
  function findFocus() {
    camera.getWorldDirection(fwd);
    let best = null;
    let bestScore = Infinity;
    const candidates = scannable(hovered) ? [hovered] : readables.filter(scannable);
    for (const o of candidates) {
      const b = measure(o);
      if (b.max.y - b.min.y < 0.3) continue; // a scroll still rolled up
      b.getCenter(toward);
      toward.sub(camera.position);
      const dist = toward.length();
      if (dist > 8.5) continue;
      const angle = fwd.angleTo(toward.normalize());
      if (angle > 0.5 && o !== hovered) continue;
      if (angle < bestScore) {
        bestScore = angle;
        best = o;
      }
    }
    if (!best) return null;
    const b = measure(best);
    b.getCenter(scanTarget.centre);
    // the face's width: across the visitor's line of sight
    scanTarget.w = Math.abs(fwd.z) > Math.abs(fwd.x) ? b.max.x - b.min.x : b.max.z - b.min.z;
    scanTarget.h = b.max.y - b.min.y;
    scanTarget.normal.subVectors(camera.position, scanTarget.centre).setY(0).normalize();
    // how far the front face stands out from the centre, towards the visitor
    scanTarget.depth = Math.abs(scanTarget.normal.x) * (b.max.x - b.min.x) * 0.5 + Math.abs(scanTarget.normal.z) * (b.max.z - b.min.z) * 0.5;
    scanTarget.mesh = best;
    return scanTarget;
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
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt;
    const t = clock;

    // walking, with its footfalls
    const { bob, roll, pace } = mode === "free" ? roamFrame(dt) : walkFrame(dt);

    // look: the pointer's offset, eased
    // under the stars the eyes hold steady, so the words don't skew
    const steady = steps[index].stars ? 0.2 : 1;
    look.yaw += ((look.ty + look.drag) * steady - look.yaw) * Math.min(1, dt * 4);
    look.pitch += (look.tp * steady - look.pitch) * Math.min(1, dt * 4);

    // shake
    let sx = 0;
    let sp = 0;
    if (clock < shakeState.until) {
      const k = (shakeState.until - clock) / shakeState.dur;
      const a = shakeState.amp * k * k;
      sx = (Math.sin(t * 61) + Math.sin(t * 37)) * 0.012 * a;
      sp = (Math.sin(t * 53) + Math.sin(t * 29)) * 0.008 * a;
    }

    // on the path a portrait screen stands a little further back (roaming
    // free, the visitor stands where they choose)
    const back = portrait && mode === "path" ? 1.25 : 0;
    camera.position.set(pose.x + sx + Math.sin(pose.yaw) * back, pose.y + bob, pose.z + Math.cos(pose.yaw) * back);
    camera.rotation.set(pose.pitch + look.pitch + sp, pose.yaw + look.yaw, roll);

    // torch sway: lags a turn, swings with the stride
    const yawRate = (camera.rotation.y - prevYaw) / Math.max(dt, 1e-3);
    prevYaw = camera.rotation.y;
    sway.ry += (Math.max(-0.25, Math.min(0.25, -yawRate * 0.05)) - sway.ry) * Math.min(1, dt * 6);
    sway.x = sway.ry * 0.25;
    sway.y = bob * 0.5 + Math.sin(walk.phase * Math.PI * 2) * 0.008 * pace;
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
    mats.techUniforms.uTime.value = t;
    mats.techUniforms.uCamZ.value = camera.position.z;
    const info = { index, step: steps[index], camera };
    for (const u of updaters) u(t, dt, info);
    for (const g of glyphs) {
      g.material.rotation = t * 0.4 + g.userData.seed;
      g.position.y += Math.sin(t * 1.5 + g.userData.seed) * 0.0006;
    }
    // the drone wakes in the first tunnel and takes each chamber's colour
    if (index >= 3 && drone.state.awake === 0) {
      drone.wake();
      gsap.to(drone.state, { awake: 1, duration: reduced ? 0 : 1.2, ease: "back.out(1.6)", onStart: () => sound.drone() });
    }
    drone.tint(chamberColours[steps[index].chamber]);
    // when the visitor stops before something to read, the drone scans it
    focusTimer += dt;
    if (focusTimer > 0.2) {
      focusTimer = 0;
      drone.focus(pace < 0.35 ? findFocus() : null);
    }
    drone.update(t, dt, camera);
    starSign.update(t);
    for (const b of braziers) {
      const l = Math.min(1, b.level);
      b.flame.userData.power(l);
      if (b.light) b.light.intensity = l * 10 * flicker(t, b.seed);
      b.coals.emissiveIntensity = l * 2.2;
    }
    air.userData.update(t, camera, torchPos);
    dust.userData.update(dt);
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
    get mode() {
      return mode;
    },
    setMode,
    step,
    go,
    // free roam: a key or button held down ("fwd", "back", "left", "right",
    // "turnL", "turnR", "run", "btnFwd", "btnBack"), or everything let go
    press(name, on) {
      if (on) held.add(name);
      else held.delete(name);
    },
    release() {
      held.clear();
      me.nudge = 0;
    },
    // free roam: a drag (or, with the pointer locked, the mouse itself) turns
    // the head, in pixels, at `k` radians a pixel
    turn(dx, dy, k = 0.0045) {
      if (mode !== "free") return;
      me.yaw -= dx * k;
      me.pitch = clampPitch(me.pitch - dy * k * 0.8);
    },
    plan,
    // where the visitor is and looks (with the horizontal field of view), the
    // step they are at, the drone, and which traps have gone off
    get where() {
      return {
        x: pose.x,
        z: pose.z,
        yaw: pose.yaw + look.yaw,
        fov: 2 * Math.atan(Math.tan((camera.fov * DEG) / 2) * camera.aspect),
        index,
        chamber: steps[index].chamber,
        fired,
        drone: drone.state.awake > 0.5 ? { x: drone.group.position.x, z: drone.group.position.z } : null,
      };
    },
    ignite() {
      sound.ignite();
      gsap.to(torch, { power: 1, duration: reduced ? 0 : 1.4, ease: "power2.out" });
    },
    // pointer position in -1..1: where the eyes drift to
    look(nx, ny) {
      if (mode === "free") return;
      look.ty = -nx * 0.38;
      look.tp = ny * 0.16;
    },
    drag(dx) {
      if (mode === "free") return;
      look.drag = Math.max(-1.1, Math.min(1.1, look.drag - dx * 0.004));
    },
    recentre() {
      look.drag = 0;
    },
    // light up what is under the pointer, and say what it is: "holo" for a
    // powered hologram, "read" for anything else that can be clicked
    pointer(nx, ny) {
      setHover(pick(nx, ny));
      if (!hovered) return null;
      return hovered.userData.read.extra.gallery?.on ? "holo" : "read";
    },
    // the powered hologram under the pointer, if any
    holoAt(nx, ny) {
      const g = pick(nx, ny)?.userData.read.extra.gallery;
      return g?.on ? g : null;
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
