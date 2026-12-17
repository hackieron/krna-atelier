// The walk: the chambers in order along -z, joined by brick tunnels, and
// every place the visitor stops on the way. A scroll gesture, a key or a
// swipe moves them one step along this list (world.js does the moving).
//
// A step is { x, y, z, yaw, pitch } (degrees; positive yaw turns left), plus
// `sky` (how much of the open sky lights it, 0 underground), an optional
// `hint` for the HUD, and the chamber it belongs to. A chamber can hang a
// trigger on one of its steps: the trap that goes off when you arrive there.
import { workflow } from "@/data.js";
import { EYE } from "./corridor.js";
import * as threshold from "./chambers/threshold.js";
import * as tablets from "./chambers/tablets.js";
import * as service from "./chambers/service.js";
import * as works from "./chambers/works.js";
import * as tools from "./chambers/tools.js";
import * as shrine from "./chambers/shrine.js";
import * as exit from "./chambers/exit.js";

const ORDER = [threshold, tablets, service, works, tools, shrine, exit];
const TUNNELS = [0, 9, 6, 6, 6, 6, 4]; // the tunnel before each chamber

// The colour each chamber's lost technology glows in (the circuit veins in its
// walls, the conduits in the tunnel that leads to it, its runes and
// holo-glyphs): none at the door, gold for who I am, red for the work
// history's traps, cyan for the holograms, green for the stack, the five
// assistants' own colours in the Shrine, starlight on the way out.
export const COLOURS = [null, 0xffb43a, 0xff2a3a, 0x22e8ff, 0x3dff8a, 0xb48cff, 0xdfe8ff];

export async function buildPath(ctx, onProgress = () => {}) {
  const steps = [];
  const chambers = [];
  const triggers = new Map();
  let z = 0;
  for (const [i, mod] of ORDER.entries()) {
    const tunnel = TUNNELS[i];
    const colour = COLOURS[i];
    ctx.colour = colour;
    ctx.kit.glow = colour;
    if (colour == null) ctx.kit.mats = ctx.mats;
    else if (mod === shrine) {
      // the Shrine's veins run through its five assistants' colours, knight by knight
      const ramp = { colours: workflow.steps.slice(0, 5).map((a) => a.accent), z0: z - tunnel - 4.2, z1: z - tunnel - 12.6 };
      ctx.kit.mats = { ...ctx.mats, ashlar: ctx.mats.tech(0xffffff, { ramp, strength: 1.4 }) };
    } else ctx.kit.mats = { ...ctx.mats, ashlar: ctx.mats.tech(colour, { strength: mod === exit ? 0.6 : 1.0 }) };
    if (tunnel) {
      ctx.kit.corridor(z, z - tunnel);
      const n = Math.max(1, Math.round(tunnel / 3));
      for (let k = 0; k < n; k++) {
        steps.push({
          x: 0,
          y: EYE,
          yaw: 0,
          pitch: 0,
          z: z - 1.4 - (k * (tunnel - 1.4)) / n,
          sky: i === 1 && k === 0 ? 0.35 : 0,
          chamber: i,
          hint: i === 1 && k === 0 ? "Hold the torch up. Keep walking" : undefined,
        });
      }
      if (tunnel > 5) ctx.kit.sconce(i % 2 ? -1.6 : 1.6, 1.9, z - tunnel / 2, i % 2 ? Math.PI / 2 : -Math.PI / 2);
      z -= tunnel;
    }
    const c = await mod.build(ctx, z);
    const first = steps.length;
    chambers.push({ id: c.id, name: c.name, first, z });
    c.steps.forEach((s, k) => steps.push({ y: EYE, yaw: 0, pitch: 0, sky: 0, ...s, chamber: i, local: k }));
    for (const t of c.triggers) triggers.set(first + t.at, t.fire);
    z -= c.length;
    onProgress((i + 1) / ORDER.length);
  }
  return { steps, chambers, triggers, end: z };
}
