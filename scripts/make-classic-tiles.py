"""Builds the 2D ruin's pixel tiles in src/assets/classic/.

Usage: python3 scripts/make-classic-tiles.py

The classic page is the ruin drawn again as a 16-bit dungeon, and these are
its stones. Every tile is drawn here pixel by pixel with Pillow from a fixed
seed, so the page downloads nothing it did not make, and each one wraps its
own seams. They are tiny and the page scales them up with
`image-rendering: pixelated`, so each pixel stays a crisp square.

- wall: the chambers' ashlar, two courses of soot-dark sandstone blocks,
  lit from the top left, chipped and speckled.
- brick: the tunnels' small red bricks in a running bond.
- floor: the flagstones the hero walks on.
- parchment: the scrolls' paper, with fibres and stains.
- veins: the lost technology's circuit traces, white on clear, run along
  the mortar lines. The page uses it as a mask and fills it with each
  chamber's colour.
- frame: a carved stone frame for `border-image` (8 pixel slices).
- dialog: a game's dialogue box, black with a double gold rule and stepped
  corners, for `border-image` too.
- scroll: the burnt edge of a parchment scroll, for `border-image`.
- cursor: a gold pixel arrow, drawn at twice its size because a CSS cursor
  is not scaled with `image-rendering`.
"""
from pathlib import Path
import random

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "classic"


def hexc(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def speckle(img, rng, colours, amount, keep=None):
    w, h = img.size
    px = img.load()
    for _ in range(int(w * h * amount)):
        x, y = rng.randrange(w), rng.randrange(h)
        if keep and px[x, y] not in keep:
            continue
        px[x, y] = rng.choice(colours)


def wall(rng):
    w, h = 32, 32
    base, light, dark, mortar, hi = hexc("#2b221b"), hexc("#362a21"), hexc("#211912"), hexc("#0f0a07"), hexc("#46382b")
    img = Image.new("RGBA", (w, h), base)
    px = img.load()
    for course in range(2):
        y0 = course * 16
        offset = 0 if course == 0 else 8
        for b in range(2):
            x0 = (b * 16 + offset) % w
            tone = [base, light][(course + b) % 2]
            for yy in range(16):
                for xx in range(16):
                    x, y = (x0 + xx) % w, y0 + yy
                    if yy == 15 or xx == 15:
                        px[x, y] = mortar
                    elif yy == 0 or xx == 0:
                        px[x, y] = hi
                    elif yy == 14 or xx == 14:
                        px[x, y] = dark
                    else:
                        px[x, y] = tone
    stone = {base, light}
    speckle(img, rng, [dark, hi, hexc("#30261e")], 0.12, keep=stone)
    # a crack or two
    for sx, sy in ((5, 4), (22, 21)):
        x, y = sx, sy
        for _ in range(6):
            px[x % w, y % h] = mortar
            x += rng.choice((0, 1))
            y += 1
    img.save(OUT / "wall.png")


def brick(rng):
    w, h = 16, 16
    a, b, mortar, hi, dark = hexc("#4a241a"), hexc("#572b1e"), hexc("#1a0f0a"), hexc("#6b3a28"), hexc("#371a12")
    img = Image.new("RGBA", (w, h), a)
    px = img.load()
    for row in range(4):
        y0 = row * 4
        off = 0 if row % 2 == 0 else 4
        for x in range(w):
            for yy in range(4):
                y = y0 + yy
                lx = (x + off) % 8
                if yy == 3 or lx == 7:
                    px[x, y] = mortar
                elif yy == 0:
                    px[x, y] = hi
                else:
                    px[x, y] = a if ((x + off) // 8 + row) % 2 else b
    speckle(img, rng, [dark, hi], 0.08, keep={a, b})
    img.save(OUT / "brick.png")


def floor(rng):
    w, h = 32, 16
    base, light, dark, gap = hexc("#3a3027"), hexc("#4a3d31"), hexc("#2a221b"), hexc("#120d09")
    img = Image.new("RGBA", (w, h), base)
    px = img.load()
    for x in range(w):
        for y in range(h):
            lx = (x + (0 if y < 8 else 12)) % 24
            if y in (7, 15) or lx == 23:
                px[x, y] = gap
            elif y in (0, 8):
                px[x, y] = light
            else:
                px[x, y] = base
    speckle(img, rng, [dark, light], 0.1, keep={base})
    img.save(OUT / "floor.png")


def parchment(rng):
    w, h = 32, 32
    base, a, b, c = hexc("#d8c39a"), hexc("#cbb487"), hexc("#e3d2ad"), hexc("#b89f72")
    img = Image.new("RGBA", (w, h), base)
    speckle(img, rng, [a, b], 0.25)
    speckle(img, rng, [c], 0.03)
    px = img.load()
    # fibres
    for _ in range(5):
        x, y = rng.randrange(w), rng.randrange(h)
        for i in range(rng.randrange(3, 7)):
            px[(x + i) % w, y] = a
    img.save(OUT / "parchment.png")


def veins(rng):
    w, h = 64, 64
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    on, dim = (255, 255, 255, 255), (255, 255, 255, 120)
    # traces along the mortar lines of the wall tile (every 16 pixels), with
    # turns between them and a node where they meet
    for y in (15, 47):
        for x in range(w):
            if (x // 6) % 5 != 3:
                px[x, y] = on
    for x in (7, 39):
        for y in range(15, 48):
            px[x, y] = dim
    for x in (23, 55):
        for y in range(47, 64):
            px[x, y] = dim
        for y in range(0, 15):
            px[x, y] = dim
    for cx, cy in ((7, 15), (39, 47), (23, 47), (55, 15)):
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                px[(cx + dx) % w, (cy + dy) % h] = on
    img.save(OUT / "veins.png")


def frame():
    """A carved stone frame: 24 pixels square, slices of 8."""
    s = 24
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    px = img.load()
    out, hi, mid, lo, inner = hexc("#0c0806"), hexc("#7a6650"), hexc("#55463a"), hexc("#33291f"), hexc("#1a130e")
    for x in range(s):
        for y in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y)
            if d >= 8:
                continue
            if d == 0:
                c = out
            elif d in (1, 2):
                c = hi if min(x, y) == d else lo
            elif d in (3, 4, 5):
                c = mid
            elif d == 6:
                c = lo
            else:
                c = out
            px[x, y] = c
    # rivets at the corners
    for cx, cy in ((4, 4), (19, 4), (4, 19), (19, 19)):
        px[cx, cy] = hexc("#d2a95c")
        px[cx + 1, cy] = hexc("#9c7436")
        px[cx, cy + 1] = hexc("#9c7436")
    # stepped (pixel) corners
    for x, y in ((0, 0), (1, 0), (0, 1), (s - 1, 0), (s - 2, 0), (s - 1, 1), (0, s - 1), (1, s - 1), (0, s - 2), (s - 1, s - 1), (s - 2, s - 1), (s - 1, s - 2)):
        px[x, y] = (0, 0, 0, 0)
    img.save(OUT / "frame.png")


def dialog():
    s = 24
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    px = img.load()
    ink, gold, deep = hexc("#0b0806", 240), hexc("#d2a95c"), hexc("#9c7436")
    for x in range(s):
        for y in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y)
            c = ink
            if d in (1,):
                c = gold
            elif d in (3,):
                c = deep
            px[x, y] = c
    for x, y in ((0, 0), (s - 1, 0), (0, s - 1), (s - 1, s - 1)):
        px[x, y] = (0, 0, 0, 0)
    for x, y in ((1, 1), (s - 2, 1), (1, s - 2), (s - 2, s - 2)):
        px[x, y] = ink
    img.save(OUT / "dialog.png")


def scroll(rng):
    s = 24
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    px = img.load()
    burnt, brown, tan = hexc("#2a1a0e"), hexc("#6b4a2b"), hexc("#a88a5d")
    paper = [hexc("#d8c39a"), hexc("#cbb487"), hexc("#e3d2ad")]
    for x in range(s):
        for y in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y)
            if d == 0:
                c = burnt if rng.random() < 0.7 else (0, 0, 0, 0)
            elif d == 1:
                c = brown
            elif d == 2:
                c = tan
            else:
                c = rng.choice(paper)
            px[x, y] = c
    img.save(OUT / "scroll.png")


def cursor():
    # a pixel arrow, 12 by 16, drawn at 2x into 32 by 32
    shape = [
        "k...........",
        "kk..........",
        "kgk.........",
        "kggk........",
        "kgggk.......",
        "kggggk......",
        "kgggggk.....",
        "kggggggk....",
        "kgggggggk...",
        "kggggggggk..",
        "kgggggkkkkk.",
        "kggkggk.....",
        "kgk.kggk....",
        "kk..kggk....",
        "k....kggk...",
        ".....kkk....",
    ]
    col = {"k": hexc("#140d08"), "g": hexc("#f0cf86")}
    img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(shape):
        for x, ch in enumerate(row):
            if ch in col:
                for dx in (0, 1):
                    for dy in (0, 1):
                        px[x * 2 + dx, y * 2 + dy] = col[ch]
    # a lighter edge down the arrow's left side
    for y in range(2, 22):
        if px[2, y] == col["g"]:
            px[2, y] = hexc("#fff1c4")
            px[3, y] = hexc("#fff1c4")
    img.save(OUT / "cursor.png")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rng = random.Random(7)
    wall(rng)
    brick(rng)
    floor(rng)
    parchment(rng)
    veins(rng)
    frame()
    dialog()
    scroll(rng)
    cursor()
    for f in sorted(OUT.glob("*.png")):
        print(f.relative_to(ROOT), Image.open(f).size)


if __name__ == "__main__":
    main()
