// The ruin's building kit: floors, walls, brick vaults, stone ribs, doorways,
// pillars, tablets, rubble and sconces. The chambers are composed from these
// along the walk, which runs from the entrance at z = 0 towards -z.
//
// Every surface writes its UVs in metres, so a texture keeps its scale on a
// wall of any length and one material serves all of them (see the `tile` in
// materials.js). Walls are single faces turned inwards; a doorway is a wall
// with a gap and two stone jambs to give it depth.
import * as THREE from "three";
import { flame } from "./fire.js";

export const EYE = 1.62;

function metres(geo, w, h, ox = 0, oy = 0) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w + ox, uv.getY(i) * h + oy);
  uv.needsUpdate = true;
  return geo;
}

export class Kit {
  constructor(scene, mats) {
    this.scene = scene;
    this.mats = mats;
    this.flames = [];
  }

  add(mesh, parent = this.scene) {
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
    return mesh;
  }

  floor(x0, x1, z0, z1, y = 0, mat = this.mats.floor) {
    const w = x1 - x0;
    const d = z1 - z0;
    const geo = metres(new THREE.PlaneGeometry(w, d), w, d, x0, z0);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    return this.add(m);
  }

  ceiling(x0, x1, z0, z1, y, mat = this.mats.ashlar) {
    const w = x1 - x0;
    const d = z1 - z0;
    const geo = metres(new THREE.PlaneGeometry(w, d), w, d, x0, z0);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    return this.add(m);
  }

  // a wall along z at x, facing +x (side = 1) or -x (side = -1)
  wallZ(x, z0, z1, y0, h, side, mat = this.mats.ashlar) {
    const d = Math.abs(z1 - z0);
    const geo = metres(new THREE.PlaneGeometry(d, h), d, h, Math.min(z0, z1), y0);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    m.position.set(x, y0 + h / 2, (z0 + z1) / 2);
    return this.add(m);
  }

  // a wall across the walk at z, facing +z (side = 1, towards the entrance) or -z
  wallX(z, x0, x1, y0, h, side, mat = this.mats.ashlar) {
    const w = x1 - x0;
    const geo = metres(new THREE.PlaneGeometry(w, h), w, h, x0, y0);
    const m = new THREE.Mesh(geo, mat);
    if (side < 0) m.rotation.y = Math.PI;
    m.position.set((x0 + x1) / 2, y0 + h / 2, z);
    return this.add(m);
  }

  // a cross wall with a doorway of width dw and height dh centred on x = cx
  doorWall(z, x0, x1, h, side, { cx = 0, dw = 3.2, dh = 4.0, mat = this.mats.ashlar, jamb = 0.7 } = {}) {
    const l = cx - dw / 2;
    const r = cx + dw / 2;
    if (l > x0) this.wallX(z, x0, l, 0, h, side, mat);
    if (r < x1) this.wallX(z, r, x1, 0, h, side, mat);
    if (h > dh) this.wallX(z, l, r, dh, h - dh, side, mat);
    // jambs and a lintel give the opening its thickness
    const zj = z - (side > 0 ? jamb / 2 : -jamb / 2);
    for (const x of [l - 0.2, r + 0.2]) this.block(x, dh / 2, zj, 0.4, dh, jamb, this.mats.limestone);
    this.block(cx, dh + 0.22, zj, dw + 0.8, 0.44, jamb, this.mats.limestone);
  }

  block(x, y, z, w, h, d, mat = this.mats.ashlar, rot = 0) {
    const geo = new THREE.BoxGeometry(w, h, d);
    // UVs in metres on each face pair
    const uv = geo.attributes.uv;
    const dims = [
      [d, h], [d, h], [w, d], [w, d], [w, h], [w, h],
    ];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] + x * 0.37, uv.getY(i) * dims[f][1] + y * 0.37 + z * 0.21);
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = rot;
    return this.add(m);
  }

  // a brick tunnel from z0 to z1 (z0 > z1): walls, a barrel vault and stone ribs
  corridor(z0, z1, { width = 3.2, wallH = 2.4, ribs = 4.2, floorY = 0 } = {}) {
    const hw = width / 2;
    const len = z0 - z1;
    this.floor(-hw, hw, z1, z0, floorY);
    this.wallZ(-hw, z1, z0, floorY, wallH, 1, this.mats.brick);
    this.wallZ(hw, z1, z0, floorY, wallH, -1, this.mats.brick);
    const arc = Math.PI * hw;
    const vault = new THREE.CylinderGeometry(hw, hw, len, 28, 1, true, -Math.PI / 2, Math.PI);
    metres(vault, arc, len, 0, z1);
    const m = new THREE.Mesh(vault, this.mats.brick);
    m.material.side = THREE.DoubleSide;
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, floorY + wallH, (z0 + z1) / 2);
    this.add(m);
    for (let z = z0 - ribs / 2; z > z1 + 0.5; z -= ribs) this.rib(z, width, wallH, floorY);
    return { width, height: wallH + hw };
  }

  // a stone arch rib with pilasters, standing proud of a tunnel's walls
  rib(z, width, wallH, floorY = 0) {
    const hw = width / 2;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, hw, 0, Math.PI, false);
    shape.lineTo(-hw + 0.16, 0);
    shape.absarc(0, 0, hw - 0.16, Math.PI, 0, true);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: false, curveSegments: 24 });
    const m = new THREE.Mesh(geo, this.mats.limestone);
    m.position.set(0, floorY + wallH, z - 0.17);
    this.add(m);
    for (const x of [-hw + 0.08, hw - 0.08]) this.block(x, floorY + wallH / 2, z, 0.16, wallH, 0.34, this.mats.limestone);
    // a conduit of light laid along the rib's inner edge, in the colour of
    // the chamber the tunnel leads to (`this.glow`, set by path.js)
    if (this.glow != null) {
      const mat = this.glowMaterial(this.glow);
      const arc = new THREE.Mesh(new THREE.TorusGeometry(hw - 0.165, 0.014, 6, 40, Math.PI), mat);
      arc.position.set(0, floorY + wallH, z);
      this.add(arc);
      for (const x of [-hw + 0.165, hw - 0.165]) {
        const strip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, wallH - 0.3, 6), mat);
        strip.position.set(x, floorY + wallH / 2 + 0.15, z);
        this.add(strip);
      }
    }
  }

  glowMaterial(colour) {
    this.glows ??= new Map();
    if (!this.glows.has(colour)) {
      const c = new THREE.Color(colour).multiplyScalar(2.2);
      this.glows.set(colour, new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false }));
    }
    return this.glows.get(colour);
  }

  // a round pillar on a square base, with a capital; `broken` shortens it
  pillar(x, z, h, { r = 0.36, broken = 0, mat = this.mats.limestone, parent } = {}) {
    const g = new THREE.Group();
    const shaftH = h - 0.7 - broken;
    const shaft = new THREE.CylinderGeometry(r, r * 1.06, shaftH, 20, 1);
    metres(shaft, Math.PI * 2 * r, shaftH);
    const s = new THREE.Mesh(shaft, mat);
    s.position.y = 0.35 + shaftH / 2;
    g.add(s);
    const base = new THREE.Mesh(new THREE.BoxGeometry(r * 2.6, 0.35, r * 2.6), mat);
    base.position.y = 0.175;
    g.add(base);
    if (!broken) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(r * 2.7, 0.35, r * 2.7), mat);
      cap.position.y = h - 0.175;
      g.add(cap);
    }
    g.position.set(x, 0, z);
    (parent ?? this.scene).add(g);
    return g;
  }

  // a heap of fallen stones
  rubble(x, z, count = 10, spread = 0.8, seed = 1, y = 0) {
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const inst = new THREE.InstancedMesh(geo, this.mats.ashlar, count);
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const sz = 0.08 + rnd() * 0.22;
      o.position.set(x + (rnd() - 0.5) * spread * 2, y + sz * 0.6, z + (rnd() - 0.5) * spread * 2);
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      o.scale.set(sz * (1 + rnd()), sz, sz * (1 + rnd() * 0.6));
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    }
    return this.add(inst);
  }

  // an iron sconce on a wall with a small fire in it (no light of its own;
  // the bloom gives it a glow)
  sconce(x, y, z, facing) {
    const g = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.3), this.mats.iron);
    arm.position.set(0, 0, 0.15);
    g.add(arm);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.12, 12, 1, true), this.mats.iron);
    cup.material.side = THREE.DoubleSide;
    cup.position.set(0, 0.04, 0.3);
    g.add(cup);
    const f = flame({ width: 0.2, height: 0.34 });
    f.position.set(0, 0.06, 0.3);
    g.add(f);
    this.flames.push(f);
    g.position.set(x, y, z);
    g.rotation.y = facing;
    this.scene.add(g);
    return g;
  }

  // a stone bowl on a tripod with a fire and (optionally) a real light
  brazier(x, z, { colour = null, light = true, scale = 1 } = {}) {
    const g = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), this.mats.iron);
    bowl.material.side = THREE.DoubleSide;
    bowl.position.y = 0.95;
    g.add(bowl);
    const coals = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 18),
      new THREE.MeshStandardMaterial({ color: 0x220c04, emissive: new THREE.Color(colour ?? 0xff5a1a), emissiveIntensity: 0, roughness: 1 }),
    );
    coals.rotation.x = -Math.PI / 2;
    coals.position.y = 0.9;
    g.add(coals);
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6), this.mats.iron);
      const a = (i / 3) * Math.PI * 2;
      leg.position.set(Math.cos(a) * 0.2, 0.48, Math.sin(a) * 0.2);
      leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
      g.add(leg);
    }
    const tint = colour ? new THREE.Color(colour) : null;
    const f = flame(
      tint
        ? { width: 0.55, height: 0.95, outer: tint.clone().multiplyScalar(0.6), mid: tint, core: tint.clone().lerp(new THREE.Color(0xffffff), 0.6) }
        : { width: 0.55, height: 0.95 },
    );
    f.position.y = 0.92;
    g.add(f);
    this.flames.push(f);
    let l = null;
    if (light) {
      l = new THREE.PointLight(colour ?? 0xff8a3c, 0, 9, 1.8);
      l.position.y = 1.5;
      g.add(l);
    }
    g.scale.setScalar(scale);
    g.position.set(x, 0, z);
    this.scene.add(g);
    return { group: g, flame: f, light: l, coals: coals.material };
  }
}

// The tablet shape: a slab with a round top, like the tablets of the law.
export function tabletGeometry(w, h, depth = 0.16) {
  const shape = new THREE.Shape();
  const r = w / 2;
  shape.moveTo(-r, 0);
  shape.lineTo(r, 0);
  shape.lineTo(r, h - r);
  shape.absarc(0, h - r, r, 0, Math.PI, false);
  shape.lineTo(-r, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 32,
  });
  // map the front face so the carved canvas fills the tablet exactly
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + r) / w, pos.getY(i) / h);
  uv.needsUpdate = true;
  return geo;
}

// A flat slab (lintels, plaques) mapped the same way.
export function slabGeometry(w, h, depth = 0.14) {
  const geo = new THREE.BoxGeometry(w, h, depth);
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return geo;
}
