#!/usr/bin/env python3
"""Copy generated HaulSmart icons and splash screens into the native projects."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "resources"
ANDROID = ROOT / "android" / "app" / "src" / "main" / "res"
IOS_ICON = ROOT / "ios" / "App" / "App" / "Assets.xcassets" / "AppIcon.appiconset" / "AppIcon-512@2x.png"
IOS_SPLASH = ROOT / "ios" / "App" / "App" / "Assets.xcassets" / "Splash.imageset"

MIPMAP = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FOREGROUND = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
SPLASH_PORT = {
    "mdpi": (320, 480),
    "hdpi": (480, 800),
    "xhdpi": (720, 1280),
    "xxhdpi": (960, 1600),
    "xxxhdpi": (1280, 1920),
}
SPLASH_LAND = {key: (h, w) for key, (w, h) in SPLASH_PORT.items()}


def load(name: str) -> Image.Image:
    return Image.open(RES / name).convert("RGBA")


def save(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG")


def main() -> None:
    icon = load("icon.png")
    foreground = load("icon-foreground.png")
    splash = load("splash.png")

    if ANDROID.exists():
        for density, size in MIPMAP.items():
            resized = icon.resize((size, size), Image.Resampling.LANCZOS)
            save(resized, ANDROID / f"mipmap-{density}" / "ic_launcher.png")
            save(resized, ANDROID / f"mipmap-{density}" / "ic_launcher_round.png")
        for density, size in FOREGROUND.items():
            save(foreground.resize((size, size), Image.Resampling.LANCZOS), ANDROID / f"mipmap-{density}" / "ic_launcher_foreground.png")
        save(splash.resize((480, 480), Image.Resampling.LANCZOS), ANDROID / "drawable" / "splash.png")
        for density, size in SPLASH_PORT.items():
            save(splash.resize(size, Image.Resampling.LANCZOS), ANDROID / f"drawable-port-{density}" / "splash.png")
        for density, size in SPLASH_LAND.items():
            save(splash.resize(size, Image.Resampling.LANCZOS), ANDROID / f"drawable-land-{density}" / "splash.png")

    if IOS_ICON.parent.exists():
        save(icon.resize((1024, 1024), Image.Resampling.LANCZOS), IOS_ICON)
        splash_ios = splash.resize((2732, 2732), Image.Resampling.LANCZOS)
        for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
            save(splash_ios, IOS_SPLASH / name)

    print("Applied HaulSmart icons and splash screens to native projects")


if __name__ == "__main__":
    main()
