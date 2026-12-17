"""Builds the atelier page's pictures in src/assets/atelier/.

Usage: python3 scripts/make-atelier-art.py

- The 3D renders in art/renders (made at 2x by
  scripts/render-atelier.cjs) are scaled down with Lanczos, which is what
  gives them their clean edges, and saved as webp.
- The illustrations the atelier keeps from the original portfolio are graded in a
  warm duotone (espresso shadows, bronze mids, ivory lights), so their bright
  colours sit inside the atelier's palette: the developer at a desk
  (art/workstation.webp) for About, the floating app screens of the wide
  devices scene for Experience, and the devices still life for the close
  (the 2x upscales art/devices-wide@2x.webp and art/devices@2x.webp, made
  with scripts/upscale-art.py, else the 1344x756 originals).
- Every picture wider than a phone also gets a 720px "-sm" copy, which the
  page offers in its srcset, so a phone never downloads the desktop file.
"""
from pathlib import Path

from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parent.parent
RENDERS = ROOT / "art" / "renders"
OUT = ROOT / "src" / "assets" / "atelier"

# name -> final width (height follows the render's aspect)
RENDER_SIZES = {
    "hero-poster": 2560,
    "hero-poster-sm": 720,
    "dm-home": 1600,
    "dm-explore": 1600,
    "dm-plans": 1600,
    "dm-ai": 1600,
    "inventory": 1000,
    "stack": 1000,
    "menu-card": 640,
    "tiles": 1000,
    "workflow": 1000,
}

# The renders that get a phone copy: the chapter plates and the split pictures.
SPLIT = {"dm-home", "dm-explore", "dm-plans", "dm-ai", "inventory", "stack", "tiles", "workflow"}

# The duotone's stops, from black to white: espresso, bronze, a pale brass
# and the page's ivory.
STOPS = [(0.0, (30, 26, 22)), (0.42, (110, 84, 52)), (0.72, (196, 170, 128)), (1.0, (246, 241, 232))]


def duotone(im, gamma=1.0):
    g = ImageOps.autocontrast(ImageOps.grayscale(im), cutoff=1)
    g = ImageEnhance.Contrast(g).enhance(1.08)
    # A gamma above 1 pulls the mid-tones down towards espresso, for a picture
    # that sits on the dark footer rather than the ivory page.
    if gamma != 1.0:
        g = g.point([round(255 * (c / 255) ** gamma) for c in range(256)])

    def lut(c):
        t = c / 255
        for (a, ca), (b, cb) in zip(STOPS, STOPS[1:]):
            if t <= b:
                k = (t - a) / (b - a)
                return tuple(round(ca[i] + (cb[i] - ca[i]) * k) for i in range(3))
        return STOPS[-1][1]

    table = [lut(c) for c in range(256)]
    return Image.merge("RGB", [g.point([t[i] for t in table]) for i in range(3)])


SMALL = 720


def save(im, name, quality=80, small=True):
    path = OUT / f"{name}.webp"
    im.save(path, "WEBP", quality=quality, method=6)
    print(f"{path.relative_to(ROOT)}  {im.size[0]}x{im.size[1]}  {path.stat().st_size // 1024} KB")
    if small and im.width > SMALL:
        sm = im.resize((SMALL, round(im.height * SMALL / im.width)), Image.LANCZOS)
        save(sm, f"{name}-sm", quality, small=False)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, width in RENDER_SIZES.items():
        src = RENDERS / f"{name}.png"
        im = Image.open(src)
        height = round(im.height * width / im.width)
        im = im.resize((width, height), Image.LANCZOS)
        if im.mode == "RGBA" and im.getextrema()[3][0] == 255:
            im = im.convert("RGB")
        # the hero has its own phone render (hero-poster-sm), the menu card is small already
        save(im, name, quality=78 if name.startswith("hero") else 80, small=name in SPLIT)

    # About: the developer at a desk, a portrait crop (6:7) of the 2688x1512 scene.
    ws = Image.open(ROOT / "art" / "workstation.webp").convert("RGB")
    about = duotone(ws.crop((1150, 112, 2350, 1512))).resize((960, 1120), Image.LANCZOS)
    save(about, "about")

    # Experience: the floating phone screens and sketches on the left of the wide scene, a portrait crop.
    up = ROOT / "art" / "devices-wide@2x.webp"
    wide = Image.open(up if up.exists() else ROOT / "art" / "devices-wide.webp").convert("RGB")
    k = wide.width / 1344
    box = tuple(round(v * k) for v in (20, 40, 560, 716))
    work = duotone(wide.crop(box))
    work = work.resize((960, round(960 * work.height / work.width)), Image.LANCZOS)
    save(work, "experience")

    # Close: the monitor, tablet and phone of the devices still life, a wide band,
    # graded darker because it sits on the espresso footer.
    up = ROOT / "art" / "devices@2x.webp"
    dev = Image.open(up if up.exists() else ROOT / "art" / "devices.webp").convert("RGB")
    k = dev.width / 1344
    box = tuple(round(v * k) for v in (560, 150, 1344, 690))
    close = duotone(dev.crop(box), gamma=1.7)
    close = close.resize((1600, round(1600 * close.height / close.width)), Image.LANCZOS)
    save(close, "close")


if __name__ == "__main__":
    main()
