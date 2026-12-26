#!/usr/bin/env python3
"""Generate HaulSmart app icons and splash screens from the existing HS brand mark."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "resources"
NAVY = (16, 30, 53, 255)
RED = (229, 45, 66, 255)
WHITE = (255, 255, 255, 255)


def font(size: int) -> ImageFont.FreeTypeFont:
    for path in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ):
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def draw_mark(size: int, rounded: bool = True) -> Image.Image:
    image = Image.new("RGBA", (size, size), NAVY)
    draw = ImageDraw.Draw(image)
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.18), fill=255)
        background = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        background.paste(image, mask=mask)
        image = background
        draw = ImageDraw.Draw(image)
    text = "HS"
    typeface = font(int(size * 0.42))
    bbox = draw.textbbox((0, 0), text, font=typeface)
    x = (size - (bbox[2] - bbox[0])) / 2 - bbox[0]
    y = (size - (bbox[3] - bbox[1])) / 2 - bbox[1]
    draw.text((x, y), text, font=typeface, fill=RED)
    return image


def splash(width: int, height: int) -> Image.Image:
    image = Image.new("RGBA", (width, height), NAVY)
    mark = draw_mark(int(min(width, height) * 0.28), rounded=True)
    image.paste(mark, ((width - mark.width) // 2, (height - mark.height) // 2 - int(height * 0.04)), mark)
    draw = ImageDraw.Draw(image)
    label = "HAULSMART"
    typeface = font(int(min(width, height) * 0.045))
    bbox = draw.textbbox((0, 0), label, font=typeface)
    x = (width - (bbox[2] - bbox[0])) / 2
    y = (height + mark.height) / 2 + int(height * 0.02)
    draw.text((x, y), label, font=typeface, fill=WHITE)
    return image


def save(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG")


def main() -> None:
    RES.mkdir(parents=True, exist_ok=True)
    icon = draw_mark(1024, rounded=False)
    save(icon, RES / "icon.png")
    save(draw_mark(1024, rounded=False), RES / "icon-only.png")
    foreground = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    mark = draw_mark(640, rounded=True)
    foreground.paste(mark, ((1024 - 640) // 2, (1024 - 640) // 2), mark)
    save(foreground, RES / "icon-foreground.png")
    save(Image.new("RGBA", (1024, 1024), NAVY), RES / "icon-background.png")
    save(splash(2732, 2732), RES / "splash.png")
    save(splash(2732, 2732), RES / "splash-dark.png")
    print(f"Wrote HaulSmart assets to {RES}")


if __name__ == "__main__":
    main()
