"""Upscales a source illustration with an AI super-resolution model.

Usage: python3 scripts/upscale-art.py MODEL art/original.webp art/scene.webp [--size 2]

The illustrations came out of the image generator at 1344x756, which looks
soft on a retina screen. This runs a 4x model
over the picture in overlapping tiles (feathered together, so no seams),
then resizes the result to --size times the original with Lanczos. Going
up 4x and back down to 2x is sharper and cleaner than a straight 2x.

Then rebuild the site's pictures from it: python3 scripts/make-atelier-art.py

The workstation scene was done with 4x-UltraSharpV2 by Kim2091 (on Hugging
Face at Kim2091/UltraSharpV2, the .safetensors file), which kept the most
detail in the hair, the glasses and the code on the monitors. Setup, in a
virtualenv (it's CPU only and takes about eight minutes for one scene):

    pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
    pip install spandrel pillow numpy
"""
import argparse
import time

import numpy as np
import torch
from PIL import Image
from spandrel import ModelLoader

TILE, PAD = 256, 24

parser = argparse.ArgumentParser()
parser.add_argument("model")
parser.add_argument("src")
parser.add_argument("dst")
parser.add_argument("--size", type=float, default=2, help="final size, in multiples of the original")
parser.add_argument("--quality", type=int, default=94)
args = parser.parse_args()

torch.set_grad_enabled(False)
model = ModelLoader().load_from_file(args.model).eval()
scale = model.scale
print(f"{model.architecture.name} x{scale}", flush=True)

img = Image.open(args.src).convert("RGB")
pixels = torch.from_numpy(np.asarray(img).astype(np.float32) / 255).permute(2, 0, 1)
channels, height, width = pixels.shape
out = torch.zeros(channels, height * scale, width * scale)
weight = torch.zeros(1, height * scale, width * scale)


def ramp(n, pad_lo, pad_hi):
    """A tile's weight along one axis: it fades out across its padding, so
    neighbouring tiles cross-fade where they overlap."""
    r = torch.ones(n)
    if pad_lo:
        r[: pad_lo * scale] = torch.linspace(0.02, 1, pad_lo * scale)
    if pad_hi:
        r[n - pad_hi * scale:] = torch.linspace(1, 0.02, pad_hi * scale)
    return r


start = time.time()
rows = range(0, height, TILE)
for i, y0 in enumerate(rows):
    for x0 in range(0, width, TILE):
        y1, x1 = min(y0 + TILE, height), min(x0 + TILE, width)
        py0, px0 = max(0, y0 - PAD), max(0, x0 - PAD)
        py1, px1 = min(height, y1 + PAD), min(width, x1 + PAD)
        tile = model(pixels[:, py0:py1, px0:px1].unsqueeze(0))[0].clamp(0, 1)
        w = (ramp(tile.shape[1], y0 - py0, py1 - y1)[:, None] * ramp(tile.shape[2], x0 - px0, px1 - x1)[None, :])[None]
        out[:, py0 * scale:py1 * scale, px0 * scale:px1 * scale] += tile * w
        weight[:, py0 * scale:py1 * scale, px0 * scale:px1 * scale] += w
    print(f"row {i + 1}/{len(rows)}, {time.time() - start:.0f}s", flush=True)

big = Image.fromarray(((out / weight).clamp(0, 1).permute(1, 2, 0).numpy() * 255 + 0.5).astype(np.uint8))
size = (round(width * args.size), round(height * args.size))
big.resize(size, Image.LANCZOS).save(args.dst, "WEBP", quality=args.quality, method=6)
print("wrote", args.dst, size)
