"""Crop the two public-domain regional covers and reuse the original conquest card trim."""
import argparse
import hashlib
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
YEARS = (1775, 1793, 1806, 1809, 1812, 1815)
SIZE = (442, 165)


def card_trim(directory):
    cards = [Image.open(directory / f"tex_conquest_{year}@2x.png").convert("RGBA") for year in YEARS]
    if any(card.size != SIZE for card in cards):
        raise ValueError("Expected the six original 442 by 165 conquest cards")
    first = cards[0]
    lo = hi = first.convert("RGB")
    for card in cards[1:]:
        lo = ImageChops.darker(lo, card.convert("RGB"))
        hi = ImageChops.lighter(hi, card.convert("RGB"))
    r, g, b = ImageChops.difference(hi, lo).split()
    spread = ImageChops.lighter(ImageChops.lighter(r, g), b)
    shared = spread.point(lambda v: round(255 * max(0, 1 - v / 55)))

    # Shared opaque pixels give the original frame. Its semi-transparent engraved
    # marks survive as low-variance pixels in the central top and bottom bands.
    w, h = SIZE
    margin = Image.new("L", SIZE, 0)
    d = ImageDraw.Draw(margin)
    d.rectangle((0, 0, w - 1, h - 1), outline=255, width=8)
    for x in (0, w - 21):
        for y in (0, h - 21):
            d.rectangle((x, y, x + 20, y + 20), fill=255)
    for y in (0, h - 20):
        d.rectangle((w // 2 - 38, y, w // 2 + 38, y + 19), fill=255)
    return first, ImageChops.multiply(shared, margin)


def make_card(source, expected, crop, color, contrast, trim, output):
    if hashlib.sha256(source.read_bytes()).hexdigest() != expected:
        raise ValueError(f"Unexpected source image: {source}")
    art = Image.open(source).convert("RGB").crop(crop).resize(SIZE, Image.Resampling.LANCZOS)
    art = ImageEnhance.Color(art).enhance(color)
    art = ImageEnhance.Contrast(art).enhance(contrast)
    # The game's title and victory flags share the lower-left part of the painting.
    shade = Image.new("L", SIZE)
    w, h = SIZE
    shade.putdata([
        round(255 * (0.075 + 0.36 * (y / (h - 1)) ** 1.35 * (1 - 0.78 * x / (w - 1))))
        for y in range(h) for x in range(w)
    ])
    art = Image.composite(Image.new("RGB", SIZE, (12, 14, 18)), art, shade)
    frame, mask = trim
    card = Image.composite(frame.convert("RGB"), art, mask).convert("RGBA")
    card.putalpha(frame.getchannel("A"))
    card.save(output, optimize=True)


def year_caption(directory):
    # Cut between the slanting digits on each scanline, retaining their original ink and shadow.
    first = Image.open(directory / "conquest_text_1806.png").convert("RGBA")
    last = Image.open(directory / "conquest_text_1815.png").convert("RGBA")
    for strip, low, high in ((first, -10, 56.5), (last, 55, 150)):
        mask = Image.new("L", strip.size)
        mask.putdata([255 if low <= x + 0.4 * y <= high else 0
                      for y in range(strip.height) for x in range(strip.width)])
        strip.putalpha(ImageChops.multiply(mask, strip.getchannel("A")))
    first.alpha_composite(last, (1, 1))
    return first


def title_caption(label, font, year, output):
    scale = 4
    baseline = font.size
    glyphs = Image.new("L", (round(font.getlength(label)) + 70, baseline * 2))
    ImageDraw.Draw(glyphs).text((12, baseline), label, font=font, anchor="ls", fill=255, stroke_width=2)
    left, top, right, bottom = glyphs.getbbox()
    ink = glyphs.crop((left, top, right, baseline))
    if bottom > baseline:
        # The original Europe texture uses a short descender relative to the capital.
        tail = glyphs.crop((left, baseline, right, bottom))
        tail = tail.resize((tail.width, max(1, round(tail.height * 0.70))), Image.Resampling.LANCZOS)
        combined = Image.new("L", (ink.width, ink.height + tail.height))
        combined.paste(ink)
        combined.paste(tail, (0, ink.height))
        ink = combined
    ink = ink.resize((round(ink.width / scale), round(ink.height / scale)), Image.Resampling.LANCZOS)
    shade = Image.new("L", (ink.width + 7, ink.height + 7))
    shade.paste(ink, (2, 2))
    region = Image.new("RGBA", shade.size)
    region.putalpha(shade.filter(ImageFilter.GaussianBlur(1.35)))
    lettering = Image.new("RGBA", ink.size, (213, 209, 206))
    lettering.putalpha(ink)
    region.alpha_composite(lettering)
    region = region.crop(region.getbbox())
    # Original menu layout centers the two textures in the same line with a six-pixel gap.
    height = max(region.height, year.height)
    result = Image.new("RGBA", (region.width + 6 + year.width, height))
    result.alpha_composite(region, (0, (height - region.height) // 2))
    result.alpha_composite(year, (region.width + 6, (height - year.height) // 2))
    result.save(output, optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--east", type=Path, required=True, help="Chinese Military Post on the River Eu-Ho JPEG")
    parser.add_argument("--south", type=Path, required=True, help="Battle of Pulo Aura JPEG")
    parser.add_argument("--font", type=Path, required=True, help="Italianno-Regular.ttf used for the regional titles")
    images = ROOT.parent / "game/data/client/images"
    parser.add_argument("--originals", type=Path, default=images, help="Directory containing the six original cards")
    parser.add_argument("--output", type=Path, default=images)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    trim = card_trim(args.originals)
    make_card(args.east, "5a32f1a53f1ab4bdae9b31f2494c882e72099b2ef6c8ff04f456913f2d837934",
              (396, 462, 1668, 937), 0.96, 1.08, trim, args.output / "tex_conquest_east_asia_1805@2x.png")
    make_card(args.south, "7869c643334aaa819c5d927a90d2dca47f96204b3e6a512450b638d34cfb17ee",
              (0, 253, 1920, 970), 0.92, 1.10, trim, args.output / "tex_conquest_nanyang_1805@2x.png")
    if hashlib.sha256(args.font.read_bytes()).hexdigest() != "f6ae96dea0da46c73370eb0575848ab0eda190315bdfda3f5b252bba3dc9173c":
        raise ValueError("Unexpected Italianno font. See rewrite/licenses/regional-conquest-covers.md")
    year = year_caption(args.originals.parent / "ui/image_menu_hd")
    # Keep the longer geographic name inside the stock 360-texture-pixel rule.
    for region_name, slug, font_size in (("East Asia", "east_asia", 46), ("India & Southeast Asia", "nanyang", 40)):
        font = ImageFont.truetype(args.font, font_size * 4)
        title_caption(region_name, font, year, args.output / f"tex_conquest_title_{slug}_1805@2x.png")
