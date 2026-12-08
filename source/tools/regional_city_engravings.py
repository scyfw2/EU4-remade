"""Fixed geographic landmarks for the regional selection atlas, independent of game ownership.

The grayscale sheet contains eight original landmark interpretations. White supplies
engraved ink and black lets the underlying native atlas paper show through.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


SHEET = Path(__file__).resolve().parent / "art" / "regional-city-engravings.png"
TILE_WIDTH, TILE_HEIGHT = 160, 120

# name, architectural subject, longitude, latitude, sheet tile, width, name position.
# Delhi lies in the real northern margin of the selection chart, outside the battle map.
CITIES = {
    "east": [
        ("Beijing", "Hall of Supreme Harmony", 116.397, 39.917, 0, 64, "below"),
        ("Seoul", "Sungnyemun Gate", 126.975, 37.560, 1, 60, "above"),
        ("Kyoto", "Kiyomizu-dera", 135.785, 34.995, 2, 56, "above"),
        ("Edo", "Nihonbashi wooden bridge", 139.774, 35.684, 3, 55, "above"),
    ],
    "south": [
        ("Delhi", "Lahori Gate, Red Fort", 77.237, 28.656, 4, 62, "below"),
        ("Bangkok", "Wat Phra Kaeo ordination hall", 100.492, 13.751, 5, 58, "above"),
        ("Hanoi", "One Pillar Pagoda", 105.833, 21.035, 6, 50, "above"),
        ("Manila", "San Agustin Church", 120.975, 14.589, 7, 56, "above"),
    ],
}


def caption_on_paper(paper, icon, tw, th, preferred):
    """Find a nearby terrestrial label position for peninsulas and coastal cities."""
    x, y, w, h = icon
    mid = x+w/2
    best = None
    offshore = None
    for side in (preferred, "below" if preferred=="above" else "above"):
        for gap in (2,8,15,23):
            for shift in (0,-8,8,-16,16,-24,24,-34,34,-44,44,-54,54,-64,64):
                left = round(mid-tw/2+shift)
                top = y-th-gap if side=="above" else y+h+gap
                sample = paper[top-1:top+th+2, left-1:left+tw+2]
                if sample.shape != (th+3,tw+3):
                    continue
                dry = float(sample.mean())
                # A clear paper background is worth a few pixels of extra separation.
                score = (1-dry)*230 + abs(shift)*.30 + gap*.63 + (0 if side==preferred else 6)
                if best is None or score<best[0]:
                    best = (score,left,top,side,dry,gap,shift)
                if dry<.045:
                    sea_score = abs(shift)*.45 + gap*.65 + dry*250
                    if offshore is None or sea_score<offshore[0]:
                        offshore = (sea_score,left,top,side,dry,gap,shift)
    # A narrow island may not contain a whole name. Use one uniform ink against open sea.
    return (offshore if best[4]<.84 and offshore is not None else best)[1:]


def place_cities(chart, region_key, project, regular_font):
    """Draw at true chart coordinates and return separate icon/name exclusion boxes."""
    boxes = []
    font = regular_font.font_variant(size=25)
    rgb = np.asarray(chart.convert("RGB"),dtype=np.int16)
    paper = rgb[:,:,0] > rgb[:,:,2]+5
    draw = ImageDraw.Draw(chart)
    with Image.open(SHEET) as sheet:
        for name, _, lon, lat, tile, width, position in CITIES[region_key]:
            col, row = tile % 4, tile // 4
            tile_box = (col*TILE_WIDTH, row*TILE_HEIGHT, (col+1)*TILE_WIDTH, (row+1)*TILE_HEIGHT)
            ink = sheet.crop(tile_box)
            ink = ink.crop(ink.getbbox())
            height = round(width * ink.height / ink.width)
            ink = ink.resize((width,height), Image.Resampling.LANCZOS)
            # Native atlas engravings have light midtones and deeper eaves. Preserve both.
            ink = ink.point(lambda value: round(min(255, value*1.12)))
            stamp = Image.new("RGBA", ink.size, (55,48,40))
            stamp.putalpha(ink)
            cx, cy = project(lon, lat)
            x = round(cx - width/2)
            y = round(cy - height*.63)
            chart.alpha_composite(stamp, (x,y))
            boxes.append((x-2, y-2, x+width+2, y+height+2))

            left, top, right, bottom = font.getbbox(name)
            tw, th = right-left, bottom-top
            label_x,label_y,side,dry,gap,shift = caption_on_paper(paper,(x,y,width,height),tw,th,position)
            if gap>9 or abs(shift)>24 or dry<.55:
                end_x = max(label_x+4,min(round(cx),label_x+tw-4))
                start_y = y if side=="above" else y+height
                end_y = label_y+th+1 if side=="above" else label_y-1
                draw.line((round(cx),start_y,end_x,end_y),fill=(87,78,63) if dry>=.55 else (186,177,153),width=1)
            ink = (49,42,35) if dry>=.55 else (222,210,178)
            draw.text((label_x-left,label_y-top),name,font=font,fill=ink)
            boxes.append((label_x-2, label_y-2, label_x+tw+2, label_y+th+2))
    return boxes

