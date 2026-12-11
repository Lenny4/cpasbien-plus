"""Generate the extension icons (rounded square + film strip + "+"). Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "extension" / "icons"
S = 512


def draw():
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # background gradient
    grad = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / S
        gd.line([(0, y), (S, y)], fill=(int(44 + 20 * t), int(127 - 60 * t), int(163 - 40 * t), 255))
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=110, fill=255)
    img.paste(grad, (0, 0), mask)
    # poster / film frame
    d.rounded_rectangle([96, 80, 336, 432], radius=26, fill=(255, 255, 255, 240))
    d.rounded_rectangle([126, 112, 306, 300], radius=12, fill=(28, 33, 44, 255))
    for i in range(3):
        d.rounded_rectangle([126, 322 + i * 30, 306 - i * 50, 338 + i * 30], radius=8, fill=(28, 33, 44, 200))
    # "+" badge
    d.ellipse([290, 270, 470, 450], fill=(62, 207, 142, 255), outline=(255, 255, 255, 255), width=14)
    d.rounded_rectangle([360, 310, 400, 410], radius=10, fill=(255, 255, 255, 255))
    d.rounded_rectangle([330, 340, 430, 380], radius=10, fill=(255, 255, 255, 255))
    return img


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    base = draw()
    for size in (16, 32, 48, 128):
        base.resize((size, size), Image.LANCZOS).save(OUT / f"icon{size}.png")
    print("icons written to", OUT)
