// The drone: an orb sentinel (drone.glb, modelled in Blender) that wakes in
// the first tunnel and keeps the visitor company.
//
// Walking, it hangs ahead and to the left of the view on a soft spring, with
// a wide, gentle light. When the visitor stops before something they can
// read (a tablet, a scroll, a pillar, a plaque), the world hands it that
// thing (`focus()`) and the drone goes to work: it flies up beside the text,
// turns to it, and sweeps a narrow beam down and across it, line by line.
// The beam is a real spotlight, so the carving catches it; a faint cone of
// light shows its path through the dusty air, and a bright scan line runs
// over the surface where it lands. Its ring, eye and beam take the colour of
// the chamber's technology. At the very end it flies off to the projector on
// the ruin's top (`land()`).
import * as THREE from "three";
import { cloneWithMaterials, materialsNamed } from "./models.js";

const coneMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { uColour: { value: new THREE.Color() }, uPower: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour;
      uniform float uPower, uTime;
      varying vec2 vUv;
      void main() {
        // brightest near the drone, fading to the surface, with drifting dust
        float along = 1.0 - vUv.y;
        float fade = smoothstep(0.0, 0.15, vUv.y) * (0.35 + 0.65 * vUv.y);
        float dust = 0.75 + 0.25 * sin(along * 40.0 - uTime * 6.0 + vUv.x * 20.0);
        float a = fade * dust * 0.16 * uPower;
        gl_FragColor = vec4(uColour * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

export function makeDrone(model) {
  const body = cloneWithMaterials(model);
  body.scale.setScalar(0.6);
  const group = new THREE.Group();
  group.add(body);
  group.visible = false;
  const glow = materialsNamed(body, "Glow");
  const colour = new THREE.Color(0xdfe8ff);
  const want = new THREE.Color(0xdfe8ff);

  // the light lives in the scene, not in the drone, so it can aim anywhere
  const spot = new THREE.SpotLight(0xd6ecff, 0, 12, 0.6, 0.85, 1.3);
  const aim = new THREE.Object3D();
  spot.target = aim;
  const beamMat = coneMaterial();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 1, 1, 28, 1, true).translate(0, -0.5, 0), beamMat);
  beam.frustumCulled = false;
  beam.renderOrder = 11;
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lineMat);
  line.renderOrder = 12;
  // a soft band of light around the scan line, fading above and below it
  const g = document.createElement("canvas");
  g.width = 4;
  g.height = 64;
  const gc = g.getContext("2d");
  const grad = gc.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.5, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  gc.fillStyle = grad;
  gc.fillRect(0, 0, 4, 64);
  const bandMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bandMat);
  band.renderOrder = 12;
  const extras = [spot, aim, beam, line, band];

  const state = { awake: 0, land: 0, scan: 0 };
  const pos = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const off = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const to = new THREE.Vector3();
  const point = new THREE.Vector3();
  const look = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const down = new THREE.Vector3(0, -1, 0);
  const turn = new THREE.Quaternion().setFromAxisAngle(up, Math.PI);
  const m = new THREE.Matrix4();
  let placed = false;
  let landAt = null;
  let target = null; // { centre, w, h, normal }
  const lookAt = new THREE.Vector3();

  return {
    group,
    extras,
    state,
    wake() {
      group.visible = true;
    },
    land(at) {
      landAt = at.clone();
    },
    tint(c) {
      want.set(c ?? 0xdfe8ff);
    },
    // something to scan, or null to come back to the visitor's side
    focus(t) {
      target = t;
    },
    update(t, dt, camera) {
      const a = state.awake;
      if (a <= 0) return;
      group.visible = true;
      const scanning = target && state.land === 0;
      state.scan += ((scanning ? 1 : 0) - state.scan) * Math.min(1, dt * 2.5);
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);

      // where to be: beside the visitor, or up beside the text being scanned
      off.set(-1.2, 0.7, -1.9).applyQuaternion(camera.quaternion);
      goal.copy(camera.position).add(off);
      if (scanning) {
        point
          .copy(target.centre)
          .addScaledVector(target.normal, Math.min(1.7, 0.6 + target.w * 0.7))
          .addScaledVector(up, target.h * 0.5 + 0.3)
          .addScaledVector(right, -(target.w * 0.5 + 0.15));
        goal.lerp(point, state.scan);
      }
      goal.y += Math.sin(t * 1.9) * 0.04;
      if (landAt && state.land > 0) goal.lerp(landAt, state.land);
      if (!placed) {
        pos.copy(goal);
        placed = true;
      }
      pos.lerp(goal, Math.min(1, dt * 2.4));
      group.position.copy(pos);

      // where to point: down the view while walking, or the scan's sweep
      look.copy(camera.position).addScaledVector(new THREE.Vector3(0, 0, -6).applyQuaternion(camera.quaternion), 1);
      look.y -= 1.2;
      if (target) {
        // read the text like a scanner: line by line down it, left to right
        const sweep = Math.sin(t * 1.15);
        const across = Math.sin(t * 3.4);
        point
          .copy(target.centre)
          .addScaledVector(up, target.h * 0.42 * sweep)
          .addScaledVector(right, target.w * 0.3 * across);
        look.lerp(point, state.scan);
      }
      lookAt.lerp(look, Math.min(1, dt * 6));
      aim.position.copy(lookAt);

      // turn the body to face its aim (the model's front is +z)
      m.lookAt(lookAt, pos, up);
      q.setFromRotationMatrix(m);
      if (!scanning) {
        q.copy(camera.quaternion).multiply(turn);
      }
      group.quaternion.slerp(q, Math.min(1, dt * 4));
      body.rotation.z = Math.sin(t * 1.3) * 0.08 * (1 - state.scan);
      body.scale.setScalar(0.6 * a);

      colour.lerp(want, Math.min(1, dt * 2));
      const s = state.scan;
      for (const g of glow) {
        g.emissive.copy(colour);
        g.emissiveIntensity = a * (2.4 + Math.sin(t * 3) * 0.4 + s * 0.6);
      }

      // the light: wide and soft walking, a tight bright scanner at work
      spot.position.copy(pos);
      spot.color.copy(colour).lerp(new THREE.Color(0xffffff), 0.45 - s * 0.25);
      spot.angle = 0.6 - s * 0.47;
      spot.penumbra = 0.85 - s * 0.45;
      spot.intensity = a * (2.2 + s * 22) * (1 - state.land * 0.8);

      // the visible cone, from the drone to where the beam lands
      to.subVectors(lookAt, pos);
      const len = to.length();
      beam.position.copy(pos);
      beam.quaternion.setFromUnitVectors(down, to.normalize());
      const r = Math.tan(spot.angle) * len;
      beam.scale.set(r, len, r);
      beamMat.uniforms.uColour.value.copy(colour);
      beamMat.uniforms.uPower.value = s * a;
      beamMat.uniforms.uTime.value = t;
      beam.visible = s > 0.02;

      // and the scan line across the surface where it lands
      // and the scan line across the surface, at the height the beam has reached
      if (target) {
        line.position.copy(target.centre).addScaledVector(target.normal, target.depth + 0.04);
        line.position.y = lookAt.y;
        line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), target.normal);
        line.scale.set(target.w * 0.94, 0.03, 1);
        band.position.copy(line.position).addScaledVector(target.normal, -0.01);
        band.quaternion.copy(line.quaternion);
        band.scale.set(target.w * 0.94, 0.32, 1);
      }
      lineMat.color.copy(colour).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(2.4);
      lineMat.opacity = s * 0.9;
      bandMat.color.copy(colour).multiplyScalar(0.9);
      bandMat.opacity = s * 0.55;
      line.visible = band.visible = s > 0.02;
    },
  };
}
