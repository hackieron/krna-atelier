// The atelier's phone, dressed for a jeweller's window.
//
// The geometry is the img2threejs reconstruction in art/3d/phone (rebuilt from
// the phone in art/devices.webp), imported unchanged. I only dress it here:
// the shell becomes espresso glass with a polished bronze band round its
// sides, the screen shows a real screenshot from one of my apps, and the
// shell gets the rounded front lip its sculpt spec asks for ("bezel-lip",
// a 0.02 chamfer) that the blockout factory left square. The blockout also
// builds the shell as a solid slab with no opening, so its front face covers
// the screen panel seated 0.01 under it; I bring the screen and the notch
// forward until they sit just proud of the front glass, as on a real phone
// with a flush display. Both the live hero
// (lineup.js) and the still renders in art/3d/phone/plates use this module,
// so the photographs and the live scene always match.
import * as THREE from "three";
import { createNotchedSmartphoneModel } from "../../art/3d/phone/src/createObjectModel.ts";

// The screen panel is an extrusion whose UVs are its shape coordinates
// (x from -0.455 to 0.455, y from -0.98 to 0.98), so a screenshot needs this
// repeat and offset to land exactly on the glass.
const SCREEN_W = 0.91;
const SCREEN_H = 1.96;

export const finishes = {
  // Espresso glass front and back, polished bronze band.
  bronze: { glass: "#231d19", band: "#a8865a", bandRoughness: 0.22 },
  // Onyx with a champagne band, for the darker plates.
  champagne: { glass: "#141210", band: "#cdb48a", bandRoughness: 0.18 },
};

export function screenTexture(image, renderer) {
  const tex = new THREE.Texture(image);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1 / SCREEN_W, 1 / SCREEN_H);
  tex.offset.set(0.5, 0.5);
  tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  tex.needsUpdate = true;
  return tex;
}

// Rebuild an ExtrudeGeometry from its own parameters with a rounded lip, the
// outline kept the same size (bevelOffset pulls the bevel inside it) and the
// slab kept in the same place along z.
function bevelled(geometry, size) {
  const { shapes, options } = geometry.parameters;
  const next = new THREE.ExtrudeGeometry(shapes, {
    ...options,
    depth: options.depth - size * 2,
    bevelEnabled: true,
    bevelThickness: size,
    bevelSize: size,
    bevelOffset: -size,
    bevelSegments: 5,
  });
  geometry.computeBoundingBox();
  next.computeBoundingBox();
  next.translate(0, 0, geometry.boundingBox.min.z - next.boundingBox.min.z);
  return next;
}

const shared = new Map();
function materialsFor(name) {
  if (shared.has(name)) return shared.get(name);
  const f = finishes[name] ?? finishes.bronze;
  const set = {
    glass: new THREE.MeshPhysicalMaterial({
      color: f.glass,
      metalness: 0.1,
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      reflectivity: 0.6,
    }),
    band: new THREE.MeshPhysicalMaterial({
      color: f.band,
      metalness: 1,
      roughness: f.bandRoughness,
      clearcoat: 0.4,
      clearcoatRoughness: 0.12,
    }),
    dark: new THREE.MeshStandardMaterial({ color: "#0d0b0a", roughness: 0.55 }),
    lens: new THREE.MeshPhysicalMaterial({ color: "#07080b", metalness: 0, roughness: 0.05, clearcoat: 1 }),
  };
  shared.set(name, set);
  return set;
}

// One dressed phone. `screen` is a THREE.Texture from screenTexture(), or
// null for a dark, switched-off screen.
// The shell's front face, in its node's space (the slab runs from 0 to its
// depth), and how far the screen and notch stand proud of it.
const SHELL_FRONT = 0.085;
const PROUD = 0.0016;

export function createPhone({ screen = null, finish = "bronze" } = {}) {
  const phone = createNotchedSmartphoneModel();
  const m = materialsFor(finish);
  const { nodes } = phone.userData.sculptRuntime ?? {};
  if (nodes?.screen) nodes.screen.position.z = SHELL_FRONT - 0.006 + PROUD;
  if (nodes?.notch) nodes.notch.position.z = SHELL_FRONT - 0.012 + PROUD * 1.6;
  phone.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const id = o.userData.sculptComponent?.id;
    if (id === "shell") {
      o.geometry = bevelled(o.geometry, 0.016);
      // ExtrudeGeometry groups: 0 is the front and back caps, 1 the sides
      // and the bevel, so the band takes the sides only.
      o.material = [m.glass, m.band];
    } else if (id === "screen") {
      o.material = screen
        ? // A lit display: the picture is all emission, kept out of the tone
          // mapping so the app's own colours come through (ACES greyed the
          // pinks out). The clearcoat still catches the room as glass does.
          new THREE.MeshPhysicalMaterial({
            color: "#000000",
            emissive: "#ffffff",
            emissiveMap: screen,
            emissiveIntensity: 0.94,
            roughness: 0.2,
            metalness: 0,
            clearcoat: 1,
            clearcoatRoughness: 0.04,
            toneMapped: false,
          })
        : m.glass;
      o.castShadow = false;
    } else if (id === "notch") {
      o.material = m.glass;
    } else if (id === "speaker") {
      o.material = m.dark;
    } else if (id === "lens") {
      o.material = m.lens;
    }
  });
  return phone;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
