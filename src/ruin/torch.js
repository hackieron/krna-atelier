// The visitor's right hand and the torch it holds, hung from the camera like a
// first-person game's viewmodel. It is all built here from primitives: a
// bamboo pole with its nodes, a woven basket head like the reference photo's
// tiki torch, a fist of four curled fingers (arcs of torus round the pole),
// a thumb laid across them, and a forearm in a leather bracer.
//
// The flame stays upright in the world however the hand tilts, and the light
// that hangs in it flickers with the same rhythm. The rig sways as you walk
// and lags a little behind a turn of the head, which sells the weight.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { flame, flicker, embers } from "./fire.js";

function weave() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#5a3d1c";
  g.fillRect(0, 0, 256, 256);
  for (let i = -256; i < 512; i += 22) {
    for (const dir of [1, -1]) {
      g.strokeStyle = dir > 0 ? "#b48a4e" : "#9b7038";
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + dir * 256, 256);
      g.stroke();
      g.strokeStyle = "rgba(60,36,14,0.5)";
      g.lineWidth = 2;
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

export function makeTorch() {
  const rig = new THREE.Group(); // follows the camera
  const hold = new THREE.Group(); // the hand and torch, tilted in the grip
  rig.add(hold);

  // a leather glove: reads as a gripping fist better than bare skin would
  const skin = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.5, fog: false });
  const leather = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.75, fog: false });
  const bamboo = new THREE.MeshStandardMaterial({ color: 0x9c7a44, roughness: 0.55, fog: false });
  const node = new THREE.MeshStandardMaterial({ color: 0x6e5128, roughness: 0.6, fog: false });
  const basket = new THREE.MeshStandardMaterial({ map: weave(), roughness: 0.85, fog: false });
  const char = new THREE.MeshStandardMaterial({ color: 0x1b120b, roughness: 1, fog: false });

  const R = 0.019;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.1, 0.8, 14), bamboo);
  pole.position.y = -0.07;
  hold.add(pole);
  for (const y of [0.16, -0.12, -0.38]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.02, 0.004, 6, 18), node);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    hold.add(ring);
  }
  // the basket head: a flared cone of woven straw, charred at its lip
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.17, 20, 1, true), basket);
  head.position.y = 0.42;
  hold.add(head);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 24), char);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.505;
  hold.add(lip);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 20), char);
  wick.position.y = 0.49;
  hold.add(wick);
  for (const y of [0.36, 0.45]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.044 + (y - 0.36) * 0.17, 0.005, 6, 20), node);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    hold.add(band);
  }

  // the fist: four fingers curled round the pole from the right, across the
  // far side and back towards you; index on top, little finger smallest
  const fingers = [
    { y: 0.035, t: 0.0115, arc: 1.38 },
    { y: 0.012, t: 0.012, arc: 1.42 },
    { y: -0.011, t: 0.0115, arc: 1.38 },
    { y: -0.032, t: 0.0098, arc: 1.3 },
  ];
  for (const f of fingers) {
    const r = R + f.t * 0.95;
    const arc = Math.PI * f.arc;
    const finger = new THREE.Mesh(new THREE.TorusGeometry(r, f.t, 10, 24, arc), skin);
    finger.rotation.x = -Math.PI / 2;
    finger.position.y = f.y;
    hold.add(finger);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(f.t, 12, 10), skin);
    tip.position.set(Math.cos(arc) * r, f.y, -Math.sin(arc) * r);
    hold.add(tip);
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(f.t * 1.12, 12, 10), skin);
    knuckle.position.set(r, f.y, 0);
    hold.add(knuckle);
  }
  // back of the hand, on the right of the pole
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.1, 0.075, 4, 0.018), skin);
  palm.position.set(0.05, 0.002, 0.022);
  palm.rotation.y = -0.35;
  hold.add(palm);
  // thumb: from the base of the palm across the near side of the fist
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.05, 6, 12), skin);
  thumb.position.set(0.012, 0.045, 0.03);
  thumb.rotation.set(0.15, 0.3, Math.PI / 2 - 0.25);
  hold.add(thumb);
  const thumbBase = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), skin);
  thumbBase.position.set(0.05, 0.035, 0.04);
  hold.add(thumbBase);

  // forearm, running out of view to the bottom right, in a bracer
  const arm = new THREE.Group();
  arm.position.set(0.065, -0.03, 0.04);
  arm.rotation.set(0.75, 0, -0.85);
  hold.add(arm);
  const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.06, 6, 14), skin);
  wrist.position.y = -0.04;
  arm.add(wrist);
  const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.05, 0.26, 18), leather);
  bracer.position.y = -0.21;
  arm.add(bracer);
  for (const y of [-0.12, -0.2, -0.28]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.047 + (-0.12 - y) * 0.03, 0.004, 6, 20), node);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = y;
    arm.add(strap);
  }

  // the grip's tilt: top leaning in towards the middle of the view and away
  hold.rotation.set(-0.32, 0.25, 0.24);
  hold.scale.setScalar(1.05);

  // fire, its light and its embers
  const fire = flame({ width: 0.17, height: 0.3 });
  const fireAnchor = new THREE.Object3D();
  fireAnchor.position.y = 0.5;
  hold.add(fireAnchor);
  fireAnchor.add(fire);
  const light = new THREE.PointLight(0xff8a3c, 0, 16, 1.6);
  light.position.y = 0.16;
  fireAnchor.add(light);
  const sparks = embers(80);

  rig.position.set(0.34, -0.36, -0.62);
  rig.userData = { base: rig.position.clone(), power: 0, lower: 0 };

  const q = new THREE.Quaternion();
  const up = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const world = new THREE.Vector3();

  return {
    rig,
    sparks,
    light,
    fire: fireAnchor,
    get power() {
      return rig.userData.power;
    },
    set power(p) {
      rig.userData.power = p;
      fire.userData.power(p);
      sparks.userData.enabled(p > 0.5);
    },
    worldPosition(out = world) {
      return light.getWorldPosition(out);
    },
    update(t, dt, camera, sway) {
      const p = rig.userData.power;
      fire.userData.update(t);
      light.intensity = p * 7.5 * flicker(t, 1.3);
      // keep the flame upright in the world, turned to face the camera
      euler.set(0, camera.rotation.y, 0);
      up.setFromEuler(euler);
      fireAnchor.parent.getWorldQuaternion(q);
      fireAnchor.quaternion.copy(q.invert().multiply(up));
      // sway: walking bob, lag behind a turn, a slow breath
      // `lower` drops the torch to the side, out of the view of the sky
      const b = rig.userData.base;
      const low = rig.userData.lower;
      rig.position.set(
        b.x + sway.x + Math.sin(t * 1.1) * 0.004 + low * 0.1,
        b.y + sway.y + Math.sin(t * 1.7) * 0.005 - low * 0.32,
        b.z + sway.z,
      );
      rig.rotation.set(sway.rx - low * 0.35, sway.ry, sway.rz - low * 0.25);
      sparks.userData.update(dt, light);
    },
  };
}
