#!/usr/bin/env python3
"""Generate Neo-Brutalist 4:3 poster (1200x900) and square icon (512x512) for Bilibili Toy."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets"
ASSETS_DIR.mkdir(exist_ok=True)

BG = "#F3EFE6"
SURFACE = "#FFFFFF"
ALT = "#EBE5D5"
INK = "#121212"
ACCENT = "#FF521B"
VOLT = "#B8F227"
COBALT = "#2457FF"


def load_cjk_font(size: int) -> ImageFont.FreeTypeFont:
    candidates = [
        ("/System/Library/Fonts/Hiragino Sans GB.ttc", 1),
        ("/System/Library/Fonts/STHeiti Medium.ttc", 0),
        ("/System/Library/Fonts/Hiragino Sans GB.ttc", 0),
    ]
    for path, idx in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size, index=idx)
            except OSError:
                continue
    return ImageFont.load_default()


def load_mono_font(size: int) -> ImageFont.FreeTypeFont:
    candidates = [
        ("/System/Library/Fonts/Menlo.ttc", 1),
        ("/System/Library/Fonts/SFNSMono.ttf", 0),
    ]
    for path, idx in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size, index=idx)
            except OSError:
                continue
    return ImageFont.load_default()


def draw_grid(draw: ImageDraw.ImageDraw, width: int, height: int, step: int = 40) -> None:
    grid_color = "#DED7C6"
    for x in range(0, width + 1, step):
        draw.line([(x, 0), (x, height)], fill=grid_color, width=1)
    for y in range(0, height + 1, step):
        draw.line([(0, y), (width, y)], fill=grid_color, width=1)


def draw_centered_text(
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: str,
    stroke_width: int = 0,
) -> None:
    x0, y0, x1, y1 = box
    cx = (x0 + x1) // 2
    cy = (y0 + y1) // 2
    draw.text(
        (cx, cy),
        text,
        fill=fill,
        font=font,
        anchor="mm",
        stroke_width=stroke_width,
        stroke_fill=fill,
    )


def draw_brutal_box(
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    fill: str,
    shadow: int = 10,
    border: int = 6,
) -> None:
    x0, y0, x1, y1 = box
    if shadow > 0:
        draw.rectangle([x0 + shadow, y0 + shadow, x1 + shadow, y1 + shadow], fill=INK)
    draw.rectangle([x0, y0, x1, y1], fill=fill, outline=INK, width=border)


def make_poster() -> Path:
    w, h = 1200, 900
    img = Image.new("RGB", (w, h), BG)
    draw = ImageDraw.Draw(img)
    draw_grid(draw, w, h, step=40)

    # Outer industrial border
    draw.rectangle([28, 28, w - 28, h - 28], outline=INK, width=8)

    # Top ticker strip
    draw.rectangle([28, 28, w - 28, 102], fill=INK)
    f_mono_sm = load_mono_font(23)
    f_mono_md = load_mono_font(24)
    f_mono_xs = load_mono_font(19)
    draw.text((58, 52), "POSTURE RESET // DESK DECOMPRESSION GAME", fill=VOLT, font=f_mono_sm)
    draw.text((940, 52), "BILIBILI TOY", fill=SURFACE, font=f_mono_sm)

    # Left Hero Typography Card
    draw_brutal_box(draw, (64, 146, 650, 826), fill=SURFACE, shadow=14, border=6)

    # Tag pill
    draw_brutal_box(draw, (104, 186, 392, 240), fill=ACCENT, shadow=6, border=4)
    f_tag = load_cjk_font(23)
    draw_centered_text(draw, (104, 186, 392, 240), "放开键鼠 · 3分钟带练", f_tag, SURFACE, stroke_width=1)

    # Big Heavy Title
    f_title = load_cjk_font(126)
    draw.text((100, 266), "久坐", fill=INK, font=f_title, stroke_width=4, stroke_fill=INK)
    draw.text((100, 404), "松绑", fill=ACCENT, font=f_title, stroke_width=4, stroke_fill=ACCENT)

    # Subtitle block
    f_sub = load_cjk_font(26)
    draw.text((104, 564), "全程自动带练 · 5 大部位科学放松", fill=INK, font=f_sub, stroke_width=1, stroke_fill=INK)

    # 6 Balanced Zone/Mode Badges (3x2 grid)
    zones = [
        ("01 颈椎", VOLT, INK),
        ("02 斜方", ACCENT, SURFACE),
        ("03 腕管", SURFACE, INK),
        ("04 胸椎", COBALT, SURFACE),
        ("05 呼吸", VOLT, INK),
        ("语音带练", INK, VOLT),
    ]
    f_pill = load_cjk_font(21)
    for idx, (label, bg_c, fg_c) in enumerate(zones):
        col = idx % 3
        row = idx // 3
        bw, bh = 158, 52
        px = 104 + col * (bw + 16)
        py = 626 + row * (bh + 18)
        draw_brutal_box(draw, (px, py, px + bw, py + bh), fill=bg_c, shadow=5, border=4)
        draw_centered_text(draw, (px, py, px + bw, py + bh), label, f_pill, fg_c, stroke_width=1)

    # Right Blueprint Card
    draw_brutal_box(draw, (692, 146, 1136, 826), fill=ALT, shadow=14, border=6)
    draw.rectangle([718, 174, 1110, 720], fill=BG, outline=INK, width=4)

    # Geometric Seated Figure inside right blueprint
    cx = 914
    # Head
    draw.rectangle([cx - 56, 214, cx + 56, 326], fill=SURFACE, outline=INK, width=6)
    draw.rectangle([cx - 38, 248, cx + 38, 280], fill=COBALT, outline=INK, width=5)
    draw.rectangle([cx - 24, 258, cx - 10, 270], fill=SURFACE)
    draw.rectangle([cx + 10, 258, cx + 24, 270], fill=SURFACE)
    # Neck
    draw.rectangle([cx - 26, 326, cx + 26, 378], fill=VOLT, outline=INK, width=6)
    # Shoulders trapezoid
    shoulder_poly = [
        (cx - 120, 424),
        (cx - 46, 376),
        (cx + 46, 376),
        (cx + 120, 424),
        (cx + 98, 466),
        (cx - 98, 466),
    ]
    draw.polygon(shoulder_poly, fill=ACCENT, outline=INK)
    draw.line(shoulder_poly + [shoulder_poly[0]], fill=INK, width=6)

    # Tension lightning bolts over shoulders
    draw.line([(cx - 102, 372), (cx - 86, 352), (cx - 76, 366), (cx - 60, 346)], fill=ACCENT, width=6)
    draw.line([(cx + 60, 346), (cx + 76, 366), (cx + 86, 352), (cx + 102, 372)], fill=ACCENT, width=6)

    # Torso & 4 aligned spine vertebrae
    draw.rectangle([cx - 72, 466, cx + 72, 668], fill=SURFACE, outline=INK, width=6)
    for idx, vy in enumerate([488, 530, 572, 614]):
        vfill = VOLT if idx < 2 else ACCENT
        dx = 0 if idx < 2 else (12 if idx == 2 else -12)
        draw.rectangle([cx - 30 + dx, vy, cx + 30 + dx, vy + 28], fill=vfill, outline=INK, width=4)

    # Floating callout stamps (clean placement)
    draw_brutal_box(draw, (732, 232, 846, 286), fill=VOLT, shadow=5, border=4)
    draw_centered_text(draw, (732, 232, 846, 286), "NECK 0%", f_mono_xs, INK)

    draw_brutal_box(draw, (964, 412, 1094, 466), fill=INK, shadow=5, border=4)
    draw_centered_text(draw, (964, 412, 1094, 466), "DROP NOW", f_mono_xs, VOLT)

    # Bottom status bar inside blueprint card
    draw_brutal_box(draw, (718, 742, 1110, 800), fill=VOLT, shadow=6, border=4)
    draw_centered_text(draw, (718, 742, 1110, 800), "STIFFNESS -> 0% UNLOCK", f_mono_md, INK)

    out_path = ASSETS_DIR / "poster.png"
    img.save(out_path, format="PNG", optimize=True)
    return out_path


def make_icon() -> Path:
    s = 512
    img = Image.new("RGB", (s, s), BG)
    draw = ImageDraw.Draw(img)
    draw_grid(draw, s, s, step=32)

    # Thick outer border
    draw.rectangle([16, 16, s - 16, s - 16], fill=BG, outline=INK, width=14)

    # Top accent band
    draw.rectangle([16, 16, 364, 128], fill=ACCENT, outline=INK, width=14)
    f_mono = load_mono_font(50)
    draw_centered_text(draw, (16, 16, 364, 128), "RESET", f_mono, SURFACE, stroke_width=1)

    # Right corner volt stamp
    draw.rectangle([350, 16, s - 16, 128], fill=VOLT, outline=INK, width=14)
    draw_centered_text(draw, (350, 16, s - 16, 128), "0%", f_mono, INK, stroke_width=1)

    # Bold central aligned spine + shoulders emblem with hard offset shadow
    cx = s // 2
    # Shadow layer
    draw.rectangle([cx - 140 + 14, 178 + 14, cx + 140 + 14, 246 + 14], fill=INK)
    for vy in [272, 338, 404]:
        draw.rectangle([cx - 68 + 14, vy + 14, cx + 68 + 14, vy + 48 + 14], fill=INK)

    # Shoulder crossbar
    draw.rectangle([cx - 140, 178, cx + 140, 246], fill=SURFACE, outline=INK, width=12)
    # Shoulder drop downward chevrons cleanly inside left/right boxes
    draw.line([(146, 200), (168, 224), (190, 200)], fill=ACCENT, width=10)
    draw.line([(322, 200), (344, 224), (366, 200)], fill=ACCENT, width=10)
    # Center neck square
    draw.rectangle([cx - 34, 178, cx + 34, 246], fill=VOLT, outline=INK, width=10)

    # 3 Vertebrae blocks stacked clean & straight
    colors = [VOLT, SURFACE, ACCENT]
    for vy, col in zip([272, 338, 404], colors):
        draw.rectangle([cx - 68, vy, cx + 68, vy + 48], fill=col, outline=INK, width=12)

    out_path = ASSETS_DIR / "icon.png"
    img.save(out_path, format="PNG", optimize=True)
    return out_path


if __name__ == "__main__":
    p = make_poster()
    i = make_icon()
    print(f"Generated {p} ({p.stat().st_size} bytes)")
    print(f"Generated {i} ({i.stat().st_size} bytes)")
