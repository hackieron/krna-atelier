// The map of the ruin, in two sizes: the minimap at the side, which follows
// the visitor, and the full map (the atlas), which opens over the walk with
// M or the minimap's button.
//
// Both are drawn on a canvas from the world's plan, the same ground free roam
// walks on (path.js, roam.js). Walls are the floors widened and laid under
// the floors, so every doorway opens by itself. Over them go the floor's own
// detail (a grid of flags, the circuit veins in each chamber's colour, the
// stair's treads, the sand outside and the open top), then what stands on
// the floor: pillars, braziers (lit or cold), rubble, the knights in their
// alcoves, the projectors, the scrolls once they hang down and the stack's
// pillars once they have risen. The traps are drawn cold until they go off,
// every readable thing is a diamond (hollow until it has been read), the
// path is a dotted line, and the visitor is an arrow with the width of their
// view. Chambers the visitor hasn't been in yet are drawn dim.
//
// The minimap is drawn north-up, with the way on at the top. The atlas
// fits the whole ruin to the screen, lying on its side on a wide screen so
// the walk runs left to right; the wheel (or a pinch) zooms it about the
// pointer, and a drag moves it about. Hovering a diamond on it names what is there,
// clicking one reads it, and clicking a chamber's name goes there.
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const FIRE = 0xff8a3c;
const GILT = 0xd2a95c;
const rgba = (c, a = 1) => `rgba(${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255}, ${a})`;
const BONE = (a) => rgba(0xeadfc8, a);
const KINDS = { inscription: "Inscription", tablet: "Tablet", scroll: "Scroll", pillar: "Pillar", plaque: "Plaque", slab: "Slab" };
const $ = (s) => document.querySelector(s);

// an area's corners in order, whichever way round it was given
const norm = (a) => ({ x0: Math.min(a.x0, a.x1), x1: Math.max(a.x0, a.x1), z0: Math.min(a.z0, a.z1), z1: Math.max(a.z0, a.z1) });

// world (x, z) to the canvas, at `s` pixels a metre, centred on (cx, cz).
// Upright, the way on (-z) is up; turned, it runs to the right.
function makeView(w, h, s, cx, cz, turn) {
  const P = turn ? (x, z) => [w / 2 + (cz - z) * s, h / 2 + (x - cx) * s] : (x, z) => [w / 2 + (x - cx) * s, h / 2 + (z - cz) * s];
  // and back, from the canvas to the world
  const unP = turn ? (px, py) => [cx + (py - h / 2) / s, cz - (px - w / 2) / s] : (px, py) => [cx + (px - w / 2) / s, cz + (py - h / 2) / s];
  return {
    w,
    h,
    s,
    turn,
    P,
    unP,
    rect(a, grow = 0) {
      const n = norm(a);
      const [ax, ay] = P(n.x0 - grow, n.z0 - grow);
      const [bx, by] = P(n.x1 + grow, n.z1 + grow);
      return [Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)];
    },
    // the screen angle of a heading (yaw 0 looks down -z)
    angle(yaw) {
      const dx = -Math.sin(yaw);
      const dz = -Math.cos(yaw);
      return turn ? Math.atan2(dx, -dz) : Math.atan2(dz, dx);
    },
  };
}

export function makeMap(world, hud, { opened = () => {}, closed = () => {} } = {}) {
  const { ground, chambers, marks, traps, route } = world.plan;
  const mini = $("[data-map-mini]");
  const num = $("[data-map-num]");
  const name = $("[data-map-name]");
  const tally = $("[data-map-tally]");
  const atlas = $(".ruin-atlas");
  const big = $("[data-atlas-canvas]");
  const tip = $("[data-atlas-tip]");
  const rooms = [...document.querySelectorAll("[data-atlas-room]")];
  const tallyTraps = $("[data-tally-traps]");
  const tallyRead = $("[data-tally-read]");
  const seen = new Set();
  const titles = new Map(marks.map((m) => [m.id, document.getElementById(m.id)?.querySelector("h2, h3")?.textContent.trim() ?? ""]));

  const closedAreas = ground.areas.filter((a) => a.floor !== "sand" && a.floor !== "roof");
  const openAreas = ground.areas.filter((a) => a.floor === "sand" || a.floor === "roof");
  const extent = ground.areas.map(norm).reduce(
    (b, a) => ({ x0: Math.min(b.x0, a.x0), x1: Math.max(b.x1, a.x1), z0: Math.min(b.z0, a.z0), z1: Math.max(b.z1, a.z1) }),
    { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity },
  );
  const colourOf = (ch) => chambers[ch]?.colour ?? GILT;

  // a canvas sized to how it is drawn, at the screen's pixel ratio
  function fit(canvas) {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, w: r.width, h: r.height };
  }

  // --- drawing ---------------------------------------------------------------
  function paint(g, v, { full = false, hover = null, hits = null } = {}) {
    const { s, P } = v;
    const here = world.where;
    const read = hud.readIds;
    const dim = (ch) => (g.globalAlpha = seen.has(ch) ? 1 : 0.32);
    const circle = (x, z, r, min = 1.5) => {
      const [px, py] = P(x, z);
      g.beginPath();
      g.arc(px, py, Math.max(r * s, min), 0, Math.PI * 2);
    };
    g.clearRect(0, 0, v.w, v.h);
    g.lineCap = "round";
    g.lineJoin = "round";

    // walls: the enclosed floors widened, in bone; the floors go over them
    const T = Math.max(0.22, 1.6 / s);
    for (const a of closedAreas) {
      dim(a.chamber);
      g.fillStyle = BONE(0.55);
      g.fillRect(...v.rect(a, T));
    }
    for (const a of closedAreas.filter((x) => !x.floor)) {
      dim(a.chamber);
      g.fillStyle = "#231912";
      g.fillRect(...v.rect(a));
    }
    // the flags of the floor, a metre or two to a stone
    g.save();
    g.beginPath();
    for (const a of closedAreas.filter((x) => !x.floor)) g.rect(...v.rect(a));
    g.clip();
    g.globalAlpha = 1;
    g.strokeStyle = BONE(0.05);
    g.lineWidth = 1;
    const step = s >= 7 ? 1 : 2;
    g.beginPath();
    for (let x = Math.floor(extent.x0); x <= extent.x1; x += step) {
      const [ax, ay] = P(x, extent.z0);
      const [bx, by] = P(x, extent.z1);
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
    }
    for (let z = Math.floor(extent.z0); z <= extent.z1; z += step) {
      const [ax, ay] = P(extent.x0, z);
      const [bx, by] = P(extent.x1, z);
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
    }
    g.stroke();
    g.restore();
    // the circuit veins along each chamber's walls
    g.lineWidth = 1;
    for (const a of closedAreas.filter((x) => !x.floor)) {
      const c = chambers[a.chamber]?.colour;
      if (c == null) continue;
      dim(a.chamber);
      g.strokeStyle = rgba(c, 0.5);
      g.strokeRect(...v.rect(a, -Math.max(0.2, 2 / s)));
    }
    // the tunnels, with the conduits of the chamber they lead to
    for (const a of closedAreas.filter((x) => x.floor === "tunnel" || x.floor === "stair")) {
      dim(a.chamber);
      g.fillStyle = a.floor === "stair" ? "#2a2017" : "#1a120c";
      g.fillRect(...v.rect(a));
      const c = chambers[a.chamber]?.colour;
      if (c == null || a.floor === "stair") continue;
      const n = norm(a);
      g.strokeStyle = rgba(c, 0.55);
      g.setLineDash([2, 4]);
      g.beginPath();
      for (const x of [n.x0 + 0.25, n.x1 - 0.25]) {
        const [ax, ay] = P(x, n.z0 + 1);
        const [bx, by] = P(x, n.z1 - 1);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
      }
      g.stroke();
      g.setLineDash([]);
    }
    // the sand outside and the open top, with their edges left soft
    for (const a of openAreas) {
      dim(a.chamber);
      g.fillStyle = a.floor === "sand" ? "rgba(150, 104, 62, 0.24)" : "rgba(80, 96, 150, 0.2)";
      g.fillRect(...v.rect(a));
      g.strokeStyle = a.floor === "sand" ? rgba(GILT, 0.3) : "rgba(170, 190, 255, 0.3)";
      g.setLineDash([3, 5]);
      g.strokeRect(...v.rect(a));
      g.setLineDash([]);
    }
    // the facade and the stair's treads
    for (const l of ground.lines) {
      dim(l.chamber);
      const [ax, ay] = P(l.x0, l.z0);
      const [bx, by] = P(l.x1, l.z1);
      g.strokeStyle = l.kind === "facade" ? BONE(0.6) : BONE(0.28);
      g.lineWidth = l.kind === "facade" ? Math.max(2, T * 2 * s) : 1;
      g.lineCap = "butt";
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
      g.lineCap = "round";
    }

    // the path, dotted, and (on it) the next stop
    g.globalAlpha = 1;
    g.strokeStyle = rgba(GILT, 0.42);
    g.lineWidth = Math.max(1.5, Math.min(2.5, s * 0.18));
    g.setLineDash([0.1, Math.max(4, s * 0.7)]);
    g.beginPath();
    route.forEach((p, i) => {
      const [px, py] = P(p.x, p.z);
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    });
    g.stroke();
    g.setLineDash([]);
    if (world.mode === "path" && here.index < route.length - 1) {
      const p = route[here.index + 1];
      circle(p.x, p.z, 0.45, 4);
      g.strokeStyle = rgba(GILT, 0.5 + 0.4 * Math.sin(performance.now() / 300));
      g.lineWidth = 1.5;
      g.stroke();
    }

    // what stands on the floor
    for (const o of ground.solids) {
      dim(o.chamber);
      const on = !o.on || o.on();
      const box = o.r == null;
      g.lineWidth = 1;
      switch (o.kind) {
        case "pillar":
          circle(o.x, o.z, o.r * 0.8);
          g.fillStyle = "#5d4c3a";
          g.fill();
          g.strokeStyle = BONE(0.55);
          g.stroke();
          break;
        case "brazier": {
          const lit = o.lit ? o.lit() : true;
          const c = o.colour ?? FIRE;
          const [px, py] = P(o.x, o.z);
          if (lit) {
            const r = Math.max(1.5 * s, 7);
            const glow = g.createRadialGradient(px, py, 0, px, py, r);
            glow.addColorStop(0, rgba(c, 0.6));
            glow.addColorStop(1, rgba(c, 0));
            g.fillStyle = glow;
            g.fillRect(px - r, py - r, r * 2, r * 2);
          }
          circle(o.x, o.z, 0.25, 2);
          g.fillStyle = lit ? rgba(c, 1) : BONE(0.3);
          g.fill();
          break;
        }
        case "rubble":
          g.fillStyle = BONE(0.32);
          for (let k = 0; k < 7; k++) {
            const a = k * 2.4 + o.x;
            const d = o.r * (0.15 + 0.7 * ((k * 0.37 + o.z * 0.1) % 1));
            circle(o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, 0.1 + (k % 3) * 0.06, 0.8);
            g.fill();
          }
          break;
        case "drum": {
          const [px, py] = P(o.x, o.z);
          g.save();
          g.translate(px, py);
          g.rotate(0.6 + (v.turn ? Math.PI / 2 : 0));
          g.fillStyle = "#5d4c3a";
          g.strokeStyle = BONE(0.5);
          g.fillRect(-0.7 * s, -0.42 * s, 1.4 * s, 0.84 * s);
          g.strokeRect(-0.7 * s, -0.42 * s, 1.4 * s, 0.84 * s);
          g.restore();
          break;
        }
        case "alcove": {
          g.fillStyle = "#2e241b";
          g.fillRect(...v.rect(o));
          g.strokeStyle = BONE(0.5);
          g.strokeRect(...v.rect(o));
          // the knight, in its assistant's colour
          const n = norm(o);
          circle((n.x0 + n.x1) / 2, (n.z0 + n.z1) / 2, 0.42, 3);
          g.fillStyle = rgba(o.colour, 0.9);
          g.fill();
          g.strokeStyle = "#140d08";
          g.stroke();
          break;
        }
        case "projector": {
          circle(o.x, o.z, 0.5, 3);
          g.fillStyle = "#3a3f45";
          g.fill();
          g.strokeStyle = rgba(o.colour, 0.95);
          g.lineWidth = 1.5;
          g.stroke();
          circle(o.x, o.z, 0.14, 1.2);
          g.fillStyle = rgba(o.colour, 1);
          g.fill();
          break;
        }
        case "scroll":
          if (on) {
            g.fillStyle = "#d9c49a";
            g.fillRect(...v.rect(o));
          } else {
            g.strokeStyle = BONE(0.22);
            g.setLineDash([2, 3]);
            g.strokeRect(...v.rect(o));
            g.setLineDash([]);
          }
          break;
        case "stack":
          if (on) {
            circle(o.x, o.z, o.r * 0.85);
            g.fillStyle = "#6a5844";
            g.fill();
            g.strokeStyle = rgba(o.colour, 0.9);
            g.lineWidth = 1.5;
            g.stroke();
          } else {
            g.strokeStyle = BONE(0.3);
            g.setLineDash([2, 3]);
            g.strokeRect(...v.rect({ x0: o.x - o.r * 0.9, x1: o.x + o.r * 0.9, z0: o.z - o.r * 0.9, z1: o.z + o.r * 0.9 }));
            g.setLineDash([]);
          }
          break;
        default:
          if (box) {
            g.fillStyle = o.kind === "recess" ? "#2e241b" : "#4d3e2f";
            g.fillRect(...v.rect(o));
            g.strokeStyle = BONE(0.5);
            g.strokeRect(...v.rect(o));
          } else {
            circle(o.x, o.z, o.r * 0.8);
            g.fillStyle = "#4d3e2f";
            g.fill();
          }
      }
    }

    // the traps: cold until they go off, then alight in their chamber's colour
    for (const t of traps) {
      dim(t.chamber);
      const sprung = here.fired.has(t.at);
      const c = colourOf(t.chamber);
      g.lineWidth = 1.2;
      if (t.kind === "plate") {
        const r = v.rect({ x0: t.x - 0.65, x1: t.x + 0.65, z0: t.z - 0.7, z1: t.z + 0.6 });
        g.fillStyle = sprung ? rgba(c, 0.3) : "#3a2e23";
        g.fillRect(...r);
        g.strokeStyle = sprung ? rgba(c, 1) : BONE(0.45);
        g.strokeRect(...r);
        circle(t.x, t.z - 0.05, 0.38, 2);
        g.stroke();
      } else if (t.kind === "pad") {
        circle(t.x, t.z, 0.4, 3);
        g.strokeStyle = sprung ? rgba(c, 1) : BONE(0.4);
        g.stroke();
      } else if (t.kind === "ward") {
        const [ax, ay] = P(-4.6, t.z);
        const [bx, by] = P(4.6, t.z);
        g.strokeStyle = sprung ? rgba(c, 0.85) : BONE(0.25);
        g.setLineDash(sprung ? [] : [3, 4]);
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.stroke();
        g.setLineDash([]);
      } else if (t.kind === "stars") {
        const [px, py] = P(t.x, t.z);
        const r = Math.max(0.8 * s, 6);
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = -Math.PI / 2 + (k * Math.PI) / 5;
          const d = k % 2 ? r * 0.42 : r;
          g.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d);
        }
        g.closePath();
        g.fillStyle = sprung ? "#e8efff" : BONE(0.25);
        g.fill();
      }
    }

    // everything there is to read: hollow until read
    for (const m of marks) {
      dim(m.chamber);
      const [px, py] = P(m.x, m.z);
      const r = Math.max(full ? 4.5 : 3.5, 0.32 * s) * (hover === m ? 1.5 : 1);
      g.beginPath();
      g.moveTo(px, py - r);
      g.lineTo(px + r, py);
      g.lineTo(px, py + r);
      g.lineTo(px - r, py);
      g.closePath();
      g.fillStyle = read.has(m.id) ? rgba(GILT, 1) : "#120d09";
      g.fill();
      g.strokeStyle = rgba(GILT, 0.95);
      g.lineWidth = 1.2;
      g.stroke();
      hits?.push({ mark: m, x: px, y: py, r: r + 4 });
    }

    // the drone, and the visitor with the width of their view
    g.globalAlpha = 1;
    if (here.drone) {
      const [px, py] = P(here.drone.x, here.drone.z);
      const c = colourOf(here.chamber);
      const glow = g.createRadialGradient(px, py, 0, px, py, 8);
      glow.addColorStop(0, rgba(c, 0.55));
      glow.addColorStop(1, rgba(c, 0));
      g.fillStyle = glow;
      g.fillRect(px - 8, py - 8, 16, 16);
      g.beginPath();
      g.arc(px, py, 2.2, 0, Math.PI * 2);
      g.fillStyle = "#f2f7ff";
      g.fill();
    }
    const [px, py] = P(here.x, here.z);
    const a = v.angle(here.yaw);
    const reach = Math.max(7 * s, full ? 34 : 0);
    const cone = g.createRadialGradient(px, py, 0, px, py, reach);
    cone.addColorStop(0, "rgba(255, 196, 120, 0.34)");
    cone.addColorStop(1, "rgba(255, 196, 120, 0)");
    g.fillStyle = cone;
    g.beginPath();
    g.moveTo(px, py);
    g.arc(px, py, reach, a - here.fov / 2, a + here.fov / 2);
    g.closePath();
    g.fill();
    const k = Math.max(full ? 8 : 7, 0.55 * s);
    g.save();
    g.translate(px, py);
    g.rotate(a);
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(-k * 0.7, k * 0.66);
    g.lineTo(-k * 0.3, 0);
    g.lineTo(-k * 0.7, -k * 0.66);
    g.closePath();
    g.fillStyle = "#f6dc9e";
    g.fill();
    g.strokeStyle = "#140d08";
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();

    // the scale
    const metres = s >= 7 ? 5 : 10;
    const x0 = 12;
    const y0 = v.h - 12;
    g.strokeStyle = BONE(0.6);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x0, y0 - 4);
    g.lineTo(x0, y0);
    g.lineTo(x0 + metres * s, y0);
    g.lineTo(x0 + metres * s, y0 - 4);
    g.stroke();
    g.fillStyle = BONE(0.7);
    g.font = '600 9px "Cinzel", Georgia, serif';
    g.textAlign = "left";
    g.fillText(`${metres} M`, x0 + metres * s + 6, y0 + 1);
  }

  // the chambers' names, on the atlas: beside each room, and each a way there
  function names(g, v, hits) {
    g.globalAlpha = 1;
    g.font = '700 11px "Cinzel", Georgia, serif';
    g.textBaseline = "middle";
    chambers.forEach((c, i) => {
      const own = ground.areas.filter((a) => a.chamber === i && a.floor !== "tunnel" && a.floor !== "stair");
      if (!own.length) return;
      const r = own.map((a) => v.rect(a)).reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0] + q[2]), Math.max(b[3], q[1] + q[3])], [Infinity, Infinity, -Infinity, -Infinity]);
      const text = `${ROMAN[i]} · ${c.name}`.toUpperCase();
      const tw = g.measureText(text).width;
      const turned = v.turn;
      const x = turned ? (r[0] + r[2]) / 2 - tw / 2 : r[2] + 10;
      const y = turned ? r[1] - 12 : (r[1] + r[3]) / 2;
      const current = world.where.chamber === i;
      g.fillStyle = current ? rgba(GILT, 1) : seen.has(i) ? BONE(0.85) : BONE(0.45);
      g.textAlign = "left";
      g.fillText(text, x, y);
      hits.push({ room: i, x0: x - 4, x1: x + tw + 4, y0: y - 9, y1: y + 9 });
    });
    g.textBaseline = "alphabetic";
  }

  // --- the minimap --------------------------------------------------------------
  const SCALE = 9;
  let frame = 0;
  let lastChamber = -1;
  function drawMini() {
    const here = world.where;
    seen.add(here.chamber);
    if (here.chamber !== lastChamber) {
      lastChamber = here.chamber;
      num.textContent = ROMAN[here.chamber];
      name.textContent = chambers[here.chamber].name;
    }
    tally.textContent = `${here.fired.size} of ${traps.length} traps`;
    if (mini.clientWidth < 20) return;
    const { g, w, h } = fit(mini);
    const v = makeView(w, h, SCALE, here.x, here.z - (h * 0.12) / SCALE, false);
    paint(g, v);
  }

  // --- the atlas ----------------------------------------------------------------
  let hits = [];
  let hover = null;
  let atlasTimer = 0;
  let atlasView = null;
  // the atlas's own camera: how far it is zoomed in, and the world point at
  // its middle (null: the middle of the ruin)
  const cam = { zoom: 1, cx: null, cz: null };
  function drawAtlas() {
    if (!atlas.open) return;
    const { g, w, h } = fit(big);
    const turn = w > h * 1.1;
    const pad = 44;
    const along = extent.z1 - extent.z0;
    const across = extent.x1 - extent.x0;
    const s0 = turn ? Math.min((w - pad * 2) / along, (h - pad * 2) / across) : Math.min((w - pad * 2) / across, (h - pad * 2) / along);
    cam.cx = Math.max(extent.x0, Math.min(extent.x1, cam.cx ?? (extent.x0 + extent.x1) / 2));
    cam.cz = Math.max(extent.z0, Math.min(extent.z1, cam.cz ?? (extent.z0 + extent.z1) / 2));
    const v = makeView(w, h, s0 * cam.zoom, cam.cx, cam.cz, turn);
    atlasView = v;
    hits = [];
    paint(g, v, { full: true, hover: hover?.mark ?? null, hits });
    names(g, v, hits);
    const here = world.where;
    const read = marks.filter((m) => hud.readIds.has(m.id)).length;
    tallyTraps.textContent = `${here.fired.size} of ${traps.length}`;
    tallyRead.textContent = `${read} of ${marks.length}`;
    rooms.forEach((b, i) => {
      if (here.chamber === i) b.setAttribute("aria-current", "location");
      else b.removeAttribute("aria-current");
      b.classList.toggle("is-seen", seen.has(i));
    });
  }

  function hitAt(e) {
    const r = big.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    // the nearest diamond under the pointer, else a chamber's name
    let best = null;
    let bestD = Infinity;
    for (const h of hits) {
      if (!h.mark) continue;
      const d = Math.hypot(h.x - x, h.y - y);
      if (d < h.r && d < bestD) {
        best = h;
        bestD = d;
      }
    }
    best ??= hits.find((h) => h.room != null && x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1) ?? null;
    return { hit: best, x, y };
  }
  // zoom to `zoom`, keeping the world under (clientX, clientY) where it is
  function zoomAt(zoom, clientX, clientY) {
    if (!atlasView) return;
    const r = big.getBoundingClientRect();
    const [wx, wz] = atlasView.unP(clientX - r.left, clientY - r.top);
    cam.zoom = Math.max(1, Math.min(6, zoom));
    drawAtlas();
    const [nx, nz] = atlasView.unP(clientX - r.left, clientY - r.top);
    cam.cx += wx - nx;
    cam.cz += wz - nz;
    drawAtlas();
  }
  // the wheel zooms about the pointer; a drag moves the map about, and two
  // fingers pinch it
  big.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoomAt(cam.zoom * Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY);
    },
    { passive: false },
  );
  let pan = null;
  let pinch = null;
  const fingers = new Map();
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  big.addEventListener("pointerdown", (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) pinch = { d: spread().d, zoom: cam.zoom };
    pan = { x: e.clientX, y: e.clientY, moved: fingers.size > 1 };
    big.setPointerCapture(e.pointerId);
  });
  const lift = (e) => {
    fingers.delete(e.pointerId);
    if (fingers.size < 2) pinch = null;
    setTimeout(() => (pan = null));
  };
  big.addEventListener("pointerup", lift);
  big.addEventListener("pointercancel", lift);
  big.addEventListener("pointermove", (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && fingers.size === 2) {
      const now = spread();
      zoomAt(pinch.zoom * (now.d / Math.max(1, pinch.d)), now.x, now.y);
      return;
    }
    if (pan && atlasView && e.buttons) {
      if (Math.hypot(e.clientX - pan.x, e.clientY - pan.y) > 4) pan.moved = true;
      if (pan.moved) {
        const [ax, az] = atlasView.unP(pan.lx ?? pan.x, pan.ly ?? pan.y);
        const [bx, bz] = atlasView.unP(e.clientX, e.clientY);
        cam.cx += ax - bx;
        cam.cz += az - bz;
        pan.lx = e.clientX;
        pan.ly = e.clientY;
        big.style.cursor = "grabbing";
        tip.classList.remove("is-on");
        drawAtlas();
        return;
      }
    }
    const { hit, x, y } = hitAt(e);
    const key = (h) => h?.mark ?? h?.room;
    if (key(hit) !== key(hover)) {
      hover = hit;
      drawAtlas();
    }
    big.style.cursor = hit ? "pointer" : cam.zoom > 1 ? "grab" : "";
    if (hit?.mark) {
      const m = hit.mark;
      tip.textContent = `${titles.get(m.id) || KINDS[m.kind]} · ${KINDS[m.kind]}${hud.readIds.has(m.id) ? ", read" : ""}`;
      tip.style.translate = `${Math.round(x)}px ${Math.round(y - 18)}px`;
      tip.classList.add("is-on");
    } else tip.classList.remove("is-on");
  });
  big.addEventListener("pointerleave", () => {
    hover = null;
    tip.classList.remove("is-on");
    drawAtlas();
  });
  big.addEventListener("click", (e) => {
    if (pan?.moved) return;
    const { hit } = hitAt(e);
    if (hit?.mark) hud.read({ id: hit.mark.id });
    else if (hit?.room != null) go(hit.room);
  });
  rooms.forEach((b, i) => b.addEventListener("click", () => go(i)));

  function go(i) {
    atlas.close();
    hud.travel(i);
  }

  function open() {
    if (atlas.open || hud.reading) return;
    Object.assign(cam, { zoom: 1, cx: null, cz: null });
    opened();
    atlas.showModal();
    drawAtlas();
    clearInterval(atlasTimer);
    atlasTimer = setInterval(drawAtlas, 250);
  }
  atlas.addEventListener("close", () => {
    clearInterval(atlasTimer);
    tip.classList.remove("is-on");
    hover = null;
    closed();
  });
  // a click on the dark round the atlas closes it
  atlas.addEventListener("click", (e) => {
    if (e.target === atlas) atlas.close();
  });
  for (const b of document.querySelectorAll("[data-map-open]")) b.addEventListener("click", open);
  mini.addEventListener("click", open);
  addEventListener("resize", drawAtlas);

  function loop() {
    // the minimap at half the frame rate is plenty
    if (frame++ % 2 === 0 && document.body.classList.contains("is-walking")) drawMini();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return {
    open,
    close: () => atlas.open && atlas.close(),
    toggle: () => (atlas.open ? atlas.close() : open()),
    get isOpen() {
      return atlas.open;
    },
    get view() {
      return atlasView;
    },
  };
}
