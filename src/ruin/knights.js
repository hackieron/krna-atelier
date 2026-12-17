// The five knights of the Shrine: paladin mechs, one for each of my Claude
// Code assistants, holding that assistant's tool and burning in its colour.
//
// The model's parts hang from empties at the joints (see
// scripts/make-ruin-models.py), so every pose here is a handful of rotations
// blended by four values the shrine tweens:
// - boot:   0 asleep (head bowed, visor dark) to 1 awake
// - salute: raises the tool before the face, like a sword salute
// - kneel:  down on one knee, head bowed
// - track:  how much the head follows the visitor
// Every frame adds a slow breath and turns the head towards the camera.
import * as THREE from "three";
import { cloneWithMaterials, materialsNamed } from "./models.js";
import { flicker } from "./fire.js";

const PROPS = ["clipboard", "brush", "wrench", "magnifier", "book"];

export function makeKnight(model, { accent, gear }) {
  const root = cloneWithMaterials(model);
  const node = (n) => root.getObjectByName(n);
  for (const p of PROPS) {
    const prop = node(`Prop_${p}`);
    if (prop && p !== gear) prop.removeFromParent();
  }
  const colour = new THREE.Color(accent);
  const glow = materialsNamed(root, "Glow");
  for (const m of glow) m.emissive.copy(colour);
  for (const m of materialsNamed(root, "Cloth")) m.color.copy(colour).multiplyScalar(0.35);

  const j = {
    hips: node("Hips"),
    torso: node("Torso"),
    head: node("Head"),
    armR: node("ArmR"),
    foreR: node("ForeR"),
    handR: node("HandR"),
    armL: node("ArmL"),
    foreL: node("ForeL"),
    thighL: node("ThighL"),
    shinL: node("ShinL"),
    thighR: node("ThighR"),
    shinR: node("ShinR"),
  };
  const hipsY = j.hips.position.y;
  const state = { boot: 0, salute: 0, kneel: 0, track: 1, seed: Math.random() * 10 };
  const group = new THREE.Group();
  group.add(root);
  const tmp = new THREE.Vector3();
  let yaw = 0;
  let pitch = 0;

  function update(t, dt, camera) {
    const { boot, salute, kneel, seed } = state;
    const breath = Math.sin(t * 1.3 + seed) * 0.5 + 0.5;

    // the head follows the visitor, eased, within what a neck allows
    j.head.getWorldPosition(tmp);
    const local = root.worldToLocal(camera.position.clone());
    const head = root.worldToLocal(tmp.clone());
    const dx = local.x - head.x;
    const dz = local.z - head.z;
    const wantYaw = Math.max(-0.85, Math.min(0.85, Math.atan2(dx, dz))) * boot * state.track * (1 - kneel);
    const wantPitch = Math.max(-0.4, Math.min(0.3, -Math.atan2(local.y - head.y, Math.hypot(dx, dz)))) * boot * state.track;
    const k = Math.min(1, dt * 3);
    yaw += (wantYaw - yaw) * k;
    pitch += (wantPitch - pitch) * k;

    // asleep: head bowed; kneeling: bowed again
    j.head.rotation.set(pitch + (1 - boot) * 0.45 + kneel * 0.35, yaw, 0);
    j.torso.rotation.set(breath * 0.015 + kneel * 0.18, 0, 0);
    j.hips.position.y = hipsY + breath * 0.006 * boot - kneel * 0.44;

    // right arm: the tool held up before the chest, raised to the face in a salute
    j.armR.rotation.set(-0.25 - salute * 0.75 + kneel * 0.2, 0, -salute * 0.1);
    j.foreR.rotation.set(-1.25 - salute * 0.55, 0, 0);
    j.handR.rotation.set(0.15 + salute * 0.35, 0, 0);
    // left arm: the shield arm hangs a little forward
    j.armL.rotation.set(-0.12 + kneel * 0.35, 0, 0.08);
    j.foreL.rotation.set(-0.35 - kneel * 0.5, 0, 0);

    // kneeling: left foot planted, right knee down
    j.thighL.rotation.set(-1.45 * kneel, 0, 0);
    j.shinL.rotation.set(1.5 * kneel, 0, 0);
    j.thighR.rotation.set(0.15 * kneel, 0, 0);
    j.shinR.rotation.set(1.45 * kneel, 0, 0);

    const level = boot * (boot < 1 ? (Math.random() > 0.5 ? 1 : 0.2) : flicker(t * 0.6, seed) * 1.15);
    for (const m of glow) m.emissiveIntensity = level * 3.2;
  }

  return { group, state, update, colour };
}
