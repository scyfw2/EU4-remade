"""Render the two regional country-selection charts using NumPy, SciPy and Pillow.

Provide the original 2048 px tex_campaign_back@2x.png and the Natural Earth 1:10m
physical layers as land.geojson, lakes.geojson and rivers.geojson. Their geometry
must use geographic longitude and latitude, with the original scalerank attributes.
The distributed charts use Garamond regular and italic. Font files are external inputs.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import distance_transform_edt, map_coordinates
from regional_city_engravings import place_cities
from regional_strategy_labels import flag_boxes, place_labels


WIDTH, HEIGHT = 1440, 1000
REGIONS = {
    "east": {
        "scenario": "conquestfareast14",
        "bounds": (116, 26, 143, 42.25),
        "inset": (.055, .066, .89, .868),
        "rose": (139.7,29.2),
    },
    "south": {
        "scenario": "conquestnanyang7",
        "bounds": (67, .4, 135, 25.35),
        "inset": (.055, .19, .89, .65),
        "rose": (78,5.75),
    },
}


def noise(rng, scale):
    height, width = max(2, HEIGHT//scale), max(2, WIDTH//scale)
    sample = Image.fromarray(rng.normal(0, 1, (height, width)).astype(np.float32))
    return np.asarray(sample.resize((WIDTH, HEIGHT), Image.Resampling.BICUBIC))


def texture(source, rng, xx, yy, x, y, w, h, strength, color):
    patch = source[y:y+h, x:x+w, :]
    sx = (xx + 8*noise(rng, 60)) % (2*w-2)
    sy = (yy + 9*noise(rng, 60)) % (2*h-2)
    lookup = [np.abs(sy-h+1), np.abs(sx-w+1)]
    stretched = np.stack([map_coordinates(patch[:, :, i], lookup, order=1, mode="mirror") for i in range(3)], axis=2)
    return (stretched - stretched.mean(axis=(0, 1))) * strength + color


def parts(geometry):
    coordinates = geometry["coordinates"]
    return coordinates if geometry["type"].startswith("Multi") else [coordinates]


def compass(source):
    ink = source[1004:1273,434:704,1]
    alpha = np.uint8(np.clip((94-ink)*4.3, 0, 185))
    h, w = alpha.shape
    y, x = np.indices(alpha.shape)
    alpha[((x-w*.5)**2 + (y-h*.5)**2)**.5 > h*.46] = 0
    stamp = Image.new("RGBA", (w,h), (29,52,62))
    stamp.putalpha(Image.fromarray(alpha))
    stamp.thumbnail((110,110), Image.Resampling.LANCZOS)
    return stamp


def place_centered(chart, stamp, point):
    x, y = point
    chart.alpha_composite(stamp, (round(x-stamp.width/2), round(y-stamp.height/2)))


def render(name, region, geo, paper, water, sheet_crease, rose, fonts, rng, manifest):
    west, south, east, north = region["bounds"]
    left, top, relative_width, relative_height = region["inset"]

    def project(lon, lat):
        return ((left+(lon-west)/(east-west)*relative_width)*WIDTH,
                (top+(north-lat)/(north-south)*relative_height)*HEIGHT)

    def points(line):
        return [project(lon, lat) for lon, lat, *_ in line]

    def nearby(line):
        xs, ys = zip(*[(p[0], p[1]) for p in line])
        return min(xs)<east+8 and max(xs)>west-8 and min(ys)<north+6 and max(ys)>south-6

    ground = Image.new("L", (WIDTH, HEIGHT))
    draw = ImageDraw.Draw(ground)
    for feature in geo["land"]:
        for polygon in parts(feature["geometry"]):
            if nearby(polygon[0]):
                for i, ring in enumerate(polygon):
                    draw.polygon(points(ring), fill=255 if i==0 else 0)
    for feature in geo["lakes"]:
        if feature["properties"]["scalerank"] <= 4:
            for polygon in parts(feature["geometry"]):
                if nearby(polygon[0]):
                    draw.polygon(points(polygon[0]), fill=0)
    coverage = np.array(ground.filter(ImageFilter.GaussianBlur(.9)), dtype=np.float32)/255
    inland = distance_transform_edt(coverage>=.5)
    offshore = distance_transform_edt(coverage<.5)
    coast = 17*np.exp(-inland/3)*(coverage>.5) + 29*np.exp(-offshore/8)*(coverage<=.5)
    scales = [(1,.9), (3,1.3), (8,1.15), (17,1.6), (55,1.65), (145,1.9)]
    grain = sum(noise(rng, scale)*weight for scale, weight in scales)
    mix = coverage[:, :, None]
    colors = paper*mix + water*(1-mix)
    colors += grain[:, :, None] - coast[:, :, None]
    colors += sheet_crease[:, :, None]
    chart = Image.fromarray(np.uint8(np.clip(colors, 0, 255))).convert("RGBA")

    river_ink = Image.new("RGBA", (WIDTH, HEIGHT))
    river_draw = ImageDraw.Draw(river_ink)
    for feature in geo["rivers"]:
        rank = feature["properties"]["scalerank"]
        if rank > 5 and not (name == "east" and feature["properties"].get("name") == "Yalu"):
            continue
        for line in parts(feature["geometry"]):
            if len(line)>1 and nearby(line):
                river_draw.line(points(line), fill=(44,75,85,165 if rank<=3 else 107), width=2 if rank<=3 else 1, joint="curve")
    river_ink.putalpha(Image.fromarray(np.uint8(np.array(river_ink.getchannel("A"))*coverage)))
    chart.alpha_composite(river_ink)
    cx,cy = project(*region["rose"])
    place_centered(chart, rose, (cx,cy))
    city_boxes = place_cities(chart, name, project, fonts[0])
    reserved = list(city_boxes) + flag_boxes(region, manifest, chart.size)
    reserved.append((cx-rose.width/2,cy-rose.height/2,cx+rose.width/2,cy+rose.height/2))
    labels = place_labels(chart, name, project, fonts, coverage, reserved)
    return chart.convert("RGB"), city_boxes, labels


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--atlas", type=Path, required=True, help="Original tex_campaign_back@2x.png")
    parser.add_argument("--geography", type=Path, required=True, help="Directory containing the three GeoJSON layers")
    parser.add_argument("--regular", type=Path, required=True, help="Garamond regular TTF for land labels")
    parser.add_argument("--italic", type=Path, required=True, help="Garamond italic TTF for water labels")
    parser.add_argument("--manifest", type=Path, help="Client manifest containing the opening flag positions (defaults to ../manifest.json beside the atlas)")
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1]/"rewrite/Ew4.Web/wwwroot")
    args = parser.parse_args()
    atlas = Image.open(args.atlas).convert("RGB")
    if atlas.size != (2048,2048):
        parser.error("The atlas must be the 2048 × 2048 HD version")
    source = np.asarray(atlas).astype(np.float32)
    manifest = json.loads((args.manifest or args.atlas.parent.parent/"manifest.json").read_bytes())
    geo = {name: json.loads((args.geography/(name+".geojson")).read_bytes())["features"] for name in ("land","lakes","rivers")}
    fonts = [ImageFont.truetype(str(args.regular), 32), ImageFont.truetype(str(args.italic), 39)]
    rng = np.random.default_rng(1805)
    yy, xx = np.indices((HEIGHT,WIDTH), dtype="float32")
    paper = texture(source,rng,xx,yy,1140,1145,115,86,.88,[175,168,152])
    water = texture(source,rng,xx,yy,676,411,95,69,.43,[61,91,106])
    crease = -4*np.exp(-((yy-HEIGHT*.52)/2.4)**2) + 2*np.exp(-((yy-HEIGHT*.52-3)/2.8)**2) - 2.5*np.exp(-((xx-WIDTH*.44)/2.8)**2)
    rose = compass(source)
    args.output.mkdir(parents=True, exist_ok=True)
    boxes = {"lettering": {}}
    for name, region in REGIONS.items():
        chart, cities, labels = render(name, region, geo, paper, water, crease, rose, fonts, rng, manifest)
        chart.save(args.output/("regional-strategy-"+name+".webp"), quality=86, method=6)
        boxes[name] = cities
        boxes["lettering"][name] = list(labels.values())
        print(name + ": " + ", ".join(text.replace("\n"," ") for text in labels))
    (args.output/"regional-chart-labels.json").write_text(json.dumps(boxes, separators=(",",":"))+"\n", encoding="utf-8")


if __name__ == "__main__":
    main()

