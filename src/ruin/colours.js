// The colour each chamber's lost technology glows in (the circuit veins in its
// walls, the conduits in the tunnel that leads to it, its runes and
// holo-glyphs): none at the door, gold for who I am, red for the work
// history's traps, cyan for the holograms, green for the stack, the five
// assistants' own colours in the Shrine, starlight on the way out.
//
// It is its own module, with no Three.js in it, so the 2D ruin on the classic
// page (src/classic) lights its chambers in the same colours as path.js does.
export const COLOURS = [null, 0xffb43a, 0xff2a3a, 0x22e8ff, 0x3dff8a, 0xb48cff, 0xdfe8ff];

// The chambers' names, in the order the walk meets them.
export const CHAMBERS = ["Threshold", "Tablets", "Service", "Works", "Tools", "Shrine", "Sky"];
export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

// a colour as CSS, with the door's (none) as old gold
export const css = (i) => `#${(COLOURS[i] ?? 0xd2a95c).toString(16).padStart(6, "0")}`;
