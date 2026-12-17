"""Builds the ruin's stone and parchment textures in src/assets/ruin/.

Usage: python3 scripts/make-ruin-textures.py

Every texture is drawn here from noise, with numpy and Pillow, so the ruin
downloads nothing it did not make. Each one tiles: the noise is shaped in
the frequency domain (an FFT of white noise, which wraps by nature), and the
block patterns wrap their own seams.

- brick: the corridors' small red bricks in a running bond, like the
  reference photograph's tunnel, with pale mortar, chips and soot.
- ashlar: the chambers' sandstone blocks, coursed but uneven, cracked.
- floor: big worn flagstones.
- limestone: the smooth cream stone the tablets, plaques and pillars are cut
  from (the inscriptions are carved into it in the browser).
- parchment: the scrolls' paper, with fibres and stains.

Each makes NAME.webp (colour, with the crevices already darkened) and, for
the stones, NAME-n.webp (a tangent-space normal map). 1024 pixels square.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "ruin"
N = 1024


def noise(rng, beta=2.0, n=N):
    """Periodic 1/f^beta noise in 0..1."""
    white = rng.standard_normal((n, n))
    f = np.fft.fftfreq(n)
    fx, fy = np.meshgrid(f, f)
    r = np.sqrt(fx * fx + fy * fy)
    r[0, 0] = 1.0
    spec = np.fft.fft2(white) / r ** (beta / 2)
    spec[0, 0] = 0
    out = np.real(np.fft.ifft2(spec))
    out -= out.min()
    return out / out.max()


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blocks(rng, rows, min_w, max_w, bond=None):
    """Per-pixel distance to the nearest joint, a random value per block and
    a block id, for courses of blocks that wrap on both axes."""
    dist = np.zeros((N, N))
    gx = np.zeros((N, N))  # distance to the nearest vertical joint
    gy = np.zeros((N, N))  # and to the nearest horizontal one
    rnd = np.zeros((N, N))
    ids = np.zeros((N, N), dtype=np.int64)
    edges = np.linspace(0, N, rows + 1).astype(int)
    xs = np.arange(N)
    next_id = 0
    for r in range(rows):
        y0, y1 = edges[r], edges[r + 1]
        cuts = []
        x = 0.0
        while True:
            w = rng.uniform(min_w, max_w) * N
            if x + w > N - min_w * N * 0.6:
                break
            x += w
            cuts.append(x)
        cuts = np.array([0.0] + cuts)
        shift = (r % 2) * N * bond if bond is not None else rng.uniform(0, N)
        cuts = np.sort((cuts + shift) % N)
        # previous and next joint for every column, wrapping round
        idx = np.searchsorted(cuts, xs, side="right") - 1
        prev = cuts[idx % len(cuts)]
        nxt = cuts[(idx + 1) % len(cuts)]
        dl = (xs - prev) % N
        dr = (nxt - xs) % N
        dx = np.minimum(dl, dr)
        ys = np.arange(y0, y1)
        dy = np.minimum(ys - y0, y1 - 1 - ys)
        dist[y0:y1] = np.minimum(dx[None, :], dy[:, None])
        gx[y0:y1] = dx[None, :]
        gy[y0:y1] = dy[:, None]
        vals = rng.uniform(0, 1, len(cuts))
        rnd[y0:y1] = vals[idx % len(cuts)][None, :]
        ids[y0:y1] = (next_id + idx % len(cuts))[None, :]
        next_id += len(cuts)
    blocks.last = (gx, gy, rnd, ids, edges)
    return dist, rnd, ids


def normal_map(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
    nz = np.ones_like(h)
    length = np.sqrt(gx * gx + gy * gy + nz * nz)
    # OpenGL convention (green up), as Three.js expects
    n = np.stack([-gx / length, gy / length, nz / length], -1)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8), "RGB")


def palette(rnd, colours):
    cols = np.array(colours, dtype=float) / 255
    i = np.clip((rnd * len(cols)).astype(int), 0, len(cols) - 1)
    return cols[i]


def save(name, albedo, height=None, strength=6.0):
    OUT.mkdir(parents=True, exist_ok=True)
    img = Image.fromarray((np.clip(albedo, 0, 1) * 255).astype(np.uint8), "RGB")
    img.save(OUT / f"{name}.webp", quality=84, method=6)
    if height is not None:
        normal_map(height, strength).save(OUT / f"{name}-n.webp", quality=90, method=6)
    print("wrote", name)


def cracks(rng, width=0.012):
    ridge = 1 - np.abs(noise(rng, 2.6) * 2 - 1)
    return smooth(ridge, 1 - width * 3, 1 - width * 0.4)


def masonry(rng, rows, min_w, max_w, bond, mortar, bevel, colours, mortar_col, soot):
    dist, rnd, _ = blocks(rng, rows, min_w, max_w, bond)
    fine = noise(rng, 1.2)
    mid = noise(rng, 2.0)
    big = noise(rng, 3.0)
    chips = smooth(noise(rng, 1.8), 0.8, 0.92)
    joint = smooth(dist, mortar, mortar + bevel)
    surface = 0.75 + 0.18 * rnd + 0.07 * mid
    height = joint * (surface - 0.12 * chips - 0.05 * fine) + (1 - joint) * (0.1 + 0.05 * fine)
    crack = cracks(rng) * joint
    height -= 0.25 * crack

    base = palette(rnd, colours)
    tone = 0.82 + 0.3 * big[..., None] + 0.12 * (mid[..., None] - 0.5)
    stone = base * tone
    mortar_rgb = np.array(mortar_col, dtype=float) / 255 * (0.85 + 0.3 * fine[..., None])
    albedo = stone * joint[..., None] + mortar_rgb * (1 - joint[..., None])
    # crevices hold dirt: darken by the height's own cavity
    cavity = np.clip(height, 0, 1)
    albedo *= (0.55 + 0.45 * cavity)[..., None]
    albedo *= (1 - 0.35 * crack)[..., None]
    # torch soot and damp: dark smears that thicken in big, slow patches
    smear = smooth(big * 0.7 + noise(rng, 2.4) * 0.3, 0.55, 0.85) * soot
    albedo *= (1 - smear)[..., None]
    return albedo, height


def circuit(rng, gx, gy, rnd, ids, edges):
    """The ashlar's lost technology: glowing traces laid in its mortar joints,
    with branches across some blocks and round vias where they end. A mask
    (white = lit) that tiles with ashlar.webp, used as an emissive map."""
    yy, xx = np.mgrid[0:N, 0:N]
    out = np.zeros((N, N))
    width = 1.6
    # horizontal joints: lit in runs, chosen per stretch of each joint
    seg = (xx // (N // 6)) + (yy // 8) * 7
    pick = rng.uniform(0, 1, seg.max() + 1)[seg]
    out = np.maximum(out, (gy < width) * (pick > 0.45))
    # vertical joints of chosen blocks
    vpick = rng.uniform(0, 1, ids.max() + 1)[ids]
    out = np.maximum(out, (gx < width) * (vpick > 0.5))
    # branches: a line across the middle of some blocks, stepping at 45 degrees
    bpick = rng.uniform(0, 1, ids.max() + 1)[ids]
    rows = np.searchsorted(edges, yy, side="right") - 1
    mid = (edges[np.clip(rows, 0, len(edges) - 2)] + edges[np.clip(rows + 1, 0, len(edges) - 1)]) / 2
    off = rng.uniform(-0.25, 0.25, ids.max() + 1)[ids] * (edges[1] - edges[0])
    branch = np.abs(yy - (mid + off)) < width * 0.8
    branch &= (gx > 10) & (bpick > 0.62)
    branch &= gx < rng.uniform(40, 160, ids.max() + 1)[ids]
    out = np.maximum(out, branch)
    # vias: small rings dotted along the traces
    for _ in range(140):
        cy, cx = rng.integers(0, N, 2)
        if out[cy, cx] < 0.5:
            continue
        d = np.hypot(((xx - cx + N / 2) % N) - N / 2, ((yy - cy + N / 2) % N) - N / 2)
        out = np.maximum(out, ((d > 2.5) & (d < 5.5)) * 1.0)
    # a soft halo so the glow reads at a distance
    soft = out.copy()
    for _ in range(3):
        soft = (soft + np.roll(soft, 1, 0) + np.roll(soft, -1, 0) + np.roll(soft, 1, 1) + np.roll(soft, -1, 1)) / 5
    mask = np.clip(out * 0.85 + soft * 0.6, 0, 1)
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray((mask * 255).astype(np.uint8), "L").save(OUT / "circuit.webp", quality=82, method=6)
    print("wrote circuit")


def main():
    rng = np.random.default_rng(1847)

    albedo, h = masonry(
        rng, rows=16, min_w=0.115, max_w=0.13, bond=0.0625, mortar=3.2, bevel=5,
        colours=[(150, 74, 48), (132, 62, 40), (162, 86, 56), (118, 58, 40), (141, 78, 52)],
        mortar_col=(150, 138, 120), soot=0.45,
    )
    save("brick", albedo, h, strength=7)

    albedo, h = masonry(
        rng, rows=6, min_w=0.16, max_w=0.36, bond=None, mortar=2.5, bevel=14,
        colours=[(184, 154, 114), (168, 138, 99), (194, 164, 124), (157, 127, 90), (176, 146, 106)],
        mortar_col=(112, 96, 74), soot=0.4,
    )
    save("ashlar", albedo, h, strength=5)
    circuit(np.random.default_rng(2077), *blocks.last)

    albedo, h = masonry(
        rng, rows=3, min_w=0.28, max_w=0.52, bond=None, mortar=3, bevel=18,
        colours=[(122, 110, 94), (108, 97, 83), (131, 118, 100), (98, 88, 76)],
        mortar_col=(58, 50, 42), soot=0.35,
    )
    save("floor", albedo, h, strength=5)

    fine = noise(rng, 1.4)
    mid = noise(rng, 2.2)
    big = noise(rng, 3.0)
    pits = smooth(noise(rng, 1.6), 0.78, 0.9)
    h = 0.6 + 0.2 * mid + 0.08 * fine - 0.2 * pits
    cream = np.array([214, 199, 172], dtype=float) / 255
    albedo = cream * (0.82 + 0.22 * big[..., None] + 0.08 * (fine[..., None] - 0.5))
    albedo *= (1 - 0.3 * pits)[..., None]
    veins = cracks(rng, 0.006)
    albedo *= (1 - 0.18 * veins)[..., None]
    save("limestone", albedo, h, strength=2.5)

    fibres = noise(rng, 0.9)
    stain = smooth(noise(rng, 2.8), 0.45, 0.95)
    blot = smooth(noise(rng, 2.2), 0.7, 0.9)
    paper = np.array([226, 205, 160], dtype=float) / 255
    albedo = paper * (0.9 + 0.12 * fibres[..., None])
    albedo *= (1 - 0.22 * stain)[..., None]
    albedo *= (1 - 0.18 * blot)[..., None]
    save("parchment", albedo)


if __name__ == "__main__":
    main()
