"""Render Easy-Chem's violet heart-flask PWA icon with Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw
import math


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets"
SIZE = 1024

image = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(image)
draw.rounded_rectangle((0, 0, SIZE - 1, SIZE - 1), radius=244, fill="#351d93")
draw.ellipse((762, 224, 822, 284), fill="#f2b8e9")
draw.ellipse((240, 338, 272, 370), fill="#e2c4f8")

# Round-bottom flask: a modern, simplified variation of the old YouTube mark.
draw.ellipse((202, 338, 822, 958), fill="#ffffff")
draw.ellipse((216, 352, 808, 944), fill="#f7edff")
draw.rounded_rectangle((444, 178, 580, 475), radius=15, fill="#f7edff")
draw.line([(444, 178), (444, 380)], fill="#ffffff", width=26)
draw.line([(580, 178), (580, 380)], fill="#ffffff", width=26)
draw.line([(416, 208), (608, 208)], fill="#ffffff", width=43)

# Colorful liquid and a clear heart keep the mark legible at phone-icon size.
draw.pieslice((216, 352, 808, 944), start=15, end=165, fill="#d482de")
draw.pieslice((230, 394, 794, 928), start=20, end=160, fill="#743ac0")
draw.arc((202, 338, 822, 958), start=0, end=180, fill="#ffffff", width=15)

heart = []
for t in range(361):
    angle = math.radians(t)
    x = 16 * math.sin(angle) ** 3
    y = 13 * math.cos(angle) - 5 * math.cos(2 * angle) - 2 * math.cos(3 * angle) - math.cos(4 * angle)
    heart.append((round(512 + x * 7.2), round(704 - y * 7.2)))
draw.polygon(heart, fill="#ffffff")
draw.ellipse((646, 540, 670, 564), fill="#ffffff")

for size, name in [(192, "icon-192.png"), (512, "icon-512.png"),
                   (180, "apple-touch-icon.png")]:
    image.resize((size, size), Image.Resampling.LANCZOS).save(OUT / name)
    print(OUT / name)
