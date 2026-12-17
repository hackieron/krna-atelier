// The drone: an orb sentinel (drone.glb, modelled in Blender) that wakes in
// the first tunnel and keeps the visitor company. It hangs ahead and to the
// left of the view on a soft spring, bobs, throws a small spotlight where you
// look, and its ring and eye take the colour of the chamber's technology. At
// the very end it flies off to the projector on the ruin's top (`land()`).
import * as THREE from "three";
import { cloneWithMaterials, materialsNamed } from "./models.js";

export function makeDrone(model) {
  const body = cloneWithMaterials(model);
  body.scale.setScalar(0.6);
  const group = new THREE.Group();
  group.add(body);
  group.visible = false;
  const glow = materialsNamed(body, "Glow");
  const colour = new THREE.Color(0xdfe8ff);
  const want = new THREE.Color(0xdfe8ff);

  const spot = new THREE.SpotLight(0xd6ecff, 0, 11, 0.6, 0.9, 1.4);
  spot.position.set(0, 0, 0.15);
  const aim = new THREE.Object3D();
  aim.position.set(0, -0.6, 4);
  group.add(spot, aim);
  spot.target = aim;

  const state = { awake: 0, land: 0 };
  const pos = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const off = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  let placed = false;
  let landAt = null;

  return {
    group,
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
    update(t, dt, camera) {
      const a = state.awake;
      if (a <= 0) return;
      group.visible = true;
      // a point ahead-left of the view, in the camera's own frame
      off.set(-1.2, 0.7, -1.9).applyQuaternion(camera.quaternion);
      goal.copy(camera.position).add(off);
      goal.y += Math.sin(t * 1.9) * 0.05;
      if (landAt && state.land > 0) goal.lerp(landAt, state.land);
      if (!placed) {
        pos.copy(goal);
        placed = true;
      }
      pos.lerp(goal, Math.min(1, dt * 2.2));
      group.position.copy(pos);
      // face where the visitor faces (the model's front is +z, the camera's -z)
      q.copy(camera.quaternion).multiply(turn);
      group.quaternion.slerp(q, Math.min(1, dt * 3));
      body.rotation.z = Math.sin(t * 1.3) * 0.08;
      body.scale.setScalar(0.6 * a);
      colour.lerp(want, Math.min(1, dt * 2));
      for (const m of glow) {
        m.emissive.copy(colour);
        m.emissiveIntensity = a * (2.4 + Math.sin(t * 3) * 0.4);
      }
      spot.color.copy(colour).lerp(new THREE.Color(0xffffff), 0.6);
      spot.intensity = a * 2.2 * (1 - state.land * 0.7);
    },
  };
}
