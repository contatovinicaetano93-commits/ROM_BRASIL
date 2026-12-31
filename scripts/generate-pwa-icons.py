#!/usr/bin/env python3
"""Gera ícones PWA, apple-touch e splash a partir de src/app/icon.png."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src" / "app" / "icon.png"
ICONS = ROOT / "public" / "icons"
SPLASH = ROOT / "public" / "splash"
BG = (239, 234, 226, 255)  # --background #efeae2
BLACK = (0, 0, 0, 255)

ICON_SIZES = (72, 96, 128, 144, 152, 167, 180, 192, 384, 512)
APPLE_SIZES = (120, 152, 167, 180)
MASKABLE_SIZES = (192, 512)

# Retrato — iPhone/iPad comuns. media query usa CSS px + dpr.
SPLASH_SCREENS = (
    (640, 1136, 320, 568, 2),
    (750, 1334, 375, 667, 2),
    (1242, 2208, 414, 736, 3),
    (1125, 2436, 375, 812, 3),
    (828, 1792, 414, 896, 2),
    (1242, 2688, 414, 896, 3),
    (1170, 2532, 390, 844, 3),
    (1284, 2778, 428, 926, 3),
    (1179, 2556, 393, 852, 3),
    (1290, 2796, 430, 932, 3),
    (1536, 2048, 768, 1024, 2),
    (1620, 2160, 810, 1080, 2),
    (1668, 2388, 834, 1194, 2),
    (2048, 2732, 1024, 1366, 2),
)


def resize(src: Image.Image, size: int) -> Image.Image:
    return src.resize((size, size), Image.Resampling.LANCZOS)


def maskable(src: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), BLACK)
    inner = int(size * 0.8)
    icon = resize(src.convert("RGBA"), inner)
    offset = (size - inner) // 2
    canvas.paste(icon, (offset, offset), icon)
    return canvas.convert("RGB")


def splash(src: Image.Image, width: int, height: int) -> Image.Image:
    canvas = Image.new("RGBA", (width, height), BG)
    mark = min(width, height) // 3
    icon = resize(src.convert("RGBA"), mark)
    x = (width - mark) // 2
    y = (height - mark) // 2
    canvas.paste(icon, (x, y), icon)
    return canvas.convert("RGB")


def main() -> None:
    ICONS.mkdir(parents=True, exist_ok=True)
    SPLASH.mkdir(parents=True, exist_ok=True)
    src = Image.open(SRC).convert("RGBA")

    for size in ICON_SIZES:
        resize(src, size).convert("RGB").save(ICONS / f"icon-{size}.png", optimize=True)

    for size in APPLE_SIZES:
        resize(src, size).convert("RGB").save(ICONS / f"apple-touch-icon-{size}.png", optimize=True)

    resize(src, 180).convert("RGB").save(ICONS / "apple-touch-icon.png", optimize=True)

    for size in MASKABLE_SIZES:
        maskable(src, size).save(ICONS / f"icon-maskable-{size}.png", optimize=True)

    for width, height, *_ in SPLASH_SCREENS:
        splash(src, width, height).save(SPLASH / f"apple-splash-{width}x{height}.png", optimize=True)

    print(f"icons -> {ICONS}")
    print(f"splash -> {SPLASH}")


if __name__ == "__main__":
    main()
