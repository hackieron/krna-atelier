// Free roam: where the visitor may stand when they walk the ruin as they
// please rather than along the path.
//
// The chambers (and path.js, for the tunnels) describe the ground in two
// lists. `areas` are rectangles of floor, measured wall to wall, each at a
// height or on a slope (the stair). Where two areas meet at a doorway they
// overlap, and the higher floor wins. `solids` are what stands on the floor:
// pillars, braziers, plinths, alcoves, as circles ({ x, z, r }) or boxes
// ({ x0, x1, z0, z1 }). A solid can carry `on()`, so the stack's pillars only
// bar the way once they have risen.
//
// I narrow every area and widen every solid by the visitor's own width
// (RADIUS), so the eye never comes nearer a wall than that. A move is taken in
// short slices, and each slice slides along whatever it meets: the whole
// move if it is clear, else just its x, else just its z.
export const RADIUS = 0.3;

export function makeRoam(areas, solids) {
  const A = areas.map((a) => ({
    x0: Math.min(a.x0, a.x1) + RADIUS,
    x1: Math.max(a.x0, a.x1) - RADIUS,
    z0: Math.min(a.z0, a.z1) + RADIUS,
    z1: Math.max(a.z0, a.z1) - RADIUS,
    y: a.y ?? 0,
  }));
  const S = solids.map((s) =>
    s.r != null
      ? { x: s.x, z: s.z, r: s.r + RADIUS, on: s.on }
      : {
          x0: Math.min(s.x0, s.x1) - RADIUS,
          x1: Math.max(s.x0, s.x1) + RADIUS,
          z0: Math.min(s.z0, s.z1) - RADIUS,
          z1: Math.max(s.z0, s.z1) + RADIUS,
          on: s.on,
        },
  );
  const active = (s) => !s.on || s.on();
  const within = (s, x, z) => (s.r != null ? Math.hypot(x - s.x, z - s.z) < s.r : x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1);

  // the floor's height here, or -Infinity off the floor
  function floorAt(x, z) {
    let y = -Infinity;
    for (const a of A) {
      if (x < a.x0 || x > a.x1 || z < a.z0 || z > a.z1) continue;
      y = Math.max(y, typeof a.y === "function" ? a.y(x, z) : a.y);
    }
    return y;
  }

  function free(x, z) {
    if (floorAt(x, z) === -Infinity) return false;
    for (const s of S) if (active(s) && within(s, x, z)) return false;
    return true;
  }

  function move(p, dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.08));
    const sx = dx / n;
    const sz = dz / n;
    for (let i = 0; i < n; i++) {
      if (free(p.x + sx, p.z + sz)) {
        p.x += sx;
        p.z += sz;
      } else if (sx && free(p.x + sx, p.z)) p.x += sx;
      else if (sz && free(p.x, p.z + sz)) p.z += sz;
      else break;
    }
  }

  // a solid that has risen under the visitor (a pillar out of the floor)
  // shoulders them out to its nearest edge
  function settle(p) {
    for (const s of S) {
      if (!active(s) || !within(s, p.x, p.z)) continue;
      let x = p.x;
      let z = p.z;
      if (s.r != null) {
        const d = Math.hypot(p.x - s.x, p.z - s.z) || 1e-3;
        x = s.x + ((p.x - s.x) / d) * (s.r + 0.01);
        z = s.z + ((p.z - s.z) / d) * (s.r + 0.01);
      } else {
        const out = [
          [s.x0 - 0.01 - p.x, 0],
          [s.x1 + 0.01 - p.x, 0],
          [0, s.z0 - 0.01 - p.z],
          [0, s.z1 + 0.01 - p.z],
        ].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
        x += out[0];
        z += out[1];
      }
      if (floorAt(x, z) !== -Infinity) {
        p.x = x;
        p.z = z;
      }
    }
  }

  return { floorAt, free, move, settle };
}
