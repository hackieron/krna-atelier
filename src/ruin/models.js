// The models made in Blender (scripts/make-ruin-models.py): the paladin mech,
// the drone and the projector base. They load once as GLB and are cloned
// wherever they stand.
//
// Polished metal shows what it reflects, and the dungeon has nothing to
// reflect, so the models (and only the models) get a dim, warm environment
// baked from three's RoomEnvironment. The ruin's stone stays lit by fire.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import knightUrl from "@/assets/ruin/knight.glb?url";
import droneUrl from "@/assets/ruin/drone.glb?url";
import baseUrl from "@/assets/ruin/tesseract-base.glb?url";

export async function loadModels(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  room.dispose?.();
  pmrem.dispose();

  const loader = new GLTFLoader();
  const [knight, drone, base] = await Promise.all([knightUrl, droneUrl, baseUrl].map((u) => loader.loadAsync(u)));
  const prep = (scene) => {
    const done = new Set();
    scene.traverse((o) => {
      if (!o.isMesh || done.has(o.material)) return;
      const m = o.material;
      done.add(m);
      m.envMap = env;
      m.envMapIntensity = m.metalness > 0.5 ? 0.32 : 0.2;
      // darker plate, so fire and bloom don't blow the polish out to white
      if (m.name === "Steel") {
        m.color.multiplyScalar(0.62);
        m.roughness = 0.4;
      }
      if (m.name === "Glow") {
        m.emissiveIntensity = 0;
        m.toneMapped = false;
      }
      if (m.name === "Glass") m.depthWrite = false;
    });
    return scene;
  };
  return { knight: prep(knight.scene), drone: prep(drone.scene), base: prep(base.scene) };
}

// A deep copy whose materials are its own, so each clone can be re-coloured.
export function cloneWithMaterials(src) {
  const copy = src.clone(true);
  const seen = new Map();
  copy.traverse((o) => {
    if (!o.isMesh) return;
    const swap = (m) => {
      if (!seen.has(m)) seen.set(m, m.clone());
      return seen.get(m);
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  return copy;
}

export function materialsNamed(root, name) {
  const out = new Set();
  root.traverse((o) => {
    if (o.isMesh && o.material.name === name) out.add(o.material);
  });
  return [...out];
}
