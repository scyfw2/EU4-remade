"""English lettering for the regional conquest charts (longitude/latitude anchors).

Marine names and positions follow UN Geospatial map 4356, the EIA East China Sea
regional map, and the historical Gulf of Siam name (Getty TGN 1112488).
River positions follow the same Natural Earth 1:10m geometry drawn by the renderer.
"""
from PIL import Image, ImageDraw
import numpy as np


# Each position stays on the named feature. Alternatives make room for engraved
# landmarks and for the flags on the opening map, including the adjacent ports.
LABELS = {
    "east": [
        ("country", "Qing", 10, [(117.25,35.3), (117.2,34.2), (117.1,36.4)]),
        ("country", "Korea", 45, [(126.85,39.95), (127.25,40.05), (127.15,39.65), (128.05,37.0)]),
        ("country", "Japan", 60, [(139.25,37.5), (139.85,38.25), (140.15,39.25)]),
        ("sea", "Yellow Sea", 12, [(122.85,34.75), (123.3,35.2)]),
        ("sea", "Sea of Japan", 10, [(134.1,40.0), (134.3,39.5)]),
        ("sea", "East China Sea", 15, [(124.8,29.7), (124.7,30.4)]),
        ("ocean", "Pacific Ocean", 11, [(136,28), (135.8,27)]),
        ("region", "Manchuria", 7, [(124.4,42.5), (125,42.65), (122,42.15)]),
        ("bay", "Bohai Sea", 19, [(119.65,38.55),(119.6,38.6),(119.8,38.7)]),
        ("river", "Yangtze", 33, [(117.1,30.85),(117.5,31.15),(118.7,32.42)]),
        ("river", "Yalu", 33, [(125.75,41.15),(125.5,40.98),(126.35,41.48)]),
        ("strait", "Korea Strait", 34, [(129.55,34.82),(129.35,34.88),(130.3,35.35),(130.55,35.7)]),
        ("islands", "Ryukyu Islands", 55, [(129,28.75),(129.1,28.35),(129.65,29.6)]),
        ("strait", "Tsugaru Strait", 4, [(140.6,41.48),(140.52,41.5)]),
    ],
    "south": [
        ("country", "India", 12, [(81.6,21.2),(82.0,21.2),(82.55,23.2),(77.8,27.15)]),
        ("region", "Burma", 48, [(95.7,19.0),(96.1,19.5),(96.1,26.25),(96.3,26.65)]),
        ("country", "Siam", 46, [(101.0,17.8),(101.55,17.45),(101.9,16.6),(100.15,18.95)]),
        ("region", "Annam", -68, [(107.6,12.25),(107.8,12.1),(107.65,12.0),(108.05,14.3)]),
        ("country", "Qing", 3, [(110.5,28.4),(112.5,27.7),(109.3,27.3)]),
        ("sea", "Bay of Bengal", 17, [(86.45,13.15),(85.75,13.65)]),
        ("sea", "South China Sea", 24, [(115.15,14.6),(115.35,15.05),(115.7,16),(114.7,13.2),(114.2,10.8)]),
        ("sea", "Philippine Sea", 66, [(130.9,13.45),(130,14.9)]),
        ("sea", "Andaman Sea", 57, [(95.55,9.2),(95.2,9.5),(94.7,10.2),(94.7,9.15)]),
        ("ocean", "Indian Ocean", 11, [(70.0,5.5),(71.7,3),(71.7,2.35),(71.1,1.1)]),
        ("region", "Borneo", 13, [(113.3,-1.8),(113.6,-1.85),(114.15,-1.4)]),
        ("region", "Sumatra", -45, [(101.7,-1.35),(102.95,-2.25)]),
        ("islands", "Philippines", -55, [(126.1,11.5),(126,12.5),(121.7,10.25)]),
        ("bay", "Gulf of\nSiam", 0, [(101.95,9.95),(102.1,9.4)]),
        ("inlet", "Gulf of\nTonkin", 0, [(109.07,20.71),(109.16,20.73),(108.45,20.4)]),
        ("inlet", "Malacca Strait", -48, [(99.85,4.02),(99.9,3.95),(100.0,3.8),(99.45,4.9)]),
        ("strait", "Luzon Strait", 3, [(120.9,20.15),(121.1,20.25)]),
        ("inlet", "Taiwan Strait", 60, [(119.85,24.5),(120.0,24.85),(120.35,25.02),(120.25,25.15)]),
        ("river", "Ganges", -9, [(82.85,25.95),(81.8,26.15),(84.35,25.95)]),
        ("river", "Irrawaddy", 75, [(96.35,25.2),(95.05,18.8),(94.55,18.6),(94.75,19.05)]),
        ("river", "Mekong", 55, [(104.22,18.2),(104.3,18.4),(104.1,17.8)]),
    ],
}


# Match the two typographic families of the native strategy sheet: tracked
# small capitals on parchment and italic lettering over water.
STYLES = {
    "country": (42, (46,41,35,244)),
    "region": (32, (62,52,43,228)),
    "islands": (27, (216,213,182,228)),
    "ocean": (48, (199,202,182,222)),
    "sea": (39, (207,210,188,228)),
    "bay": (26, (209,215,201,232)),
    "inlet": (22, (217,220,203,240)),
    "strait": (24, (215,218,201,239)),
    "river": (24, (40,61,64,237)),
}


def curve(stamp, rise):
    pad = int(abs(rise))+3
    w,h = stamp.size
    source = Image.new("RGBA",(w,h+pad*2))
    source.alpha_composite(stamp,(0,pad))
    def dy(x):
        return rise*(1-(2*x/w-1)**2)
    mesh = []
    for x in range(0,w,6):
        end = min(w,x+6)
        mesh.append(((x,0,end,source.height),(x,dy(x),x,source.height+dy(x),end,source.height+dy(end),end,dy(end))))
    return source.transform(source.size,Image.Transform.MESH,mesh,Image.Resampling.BICUBIC)


def stamp_text(kind, text, angle, fonts):
    size, ink = STYLES[kind]
    country = kind in ("country","region")
    font = fonts[0 if country else 1].font_variant(size=size)
    small = font.font_variant(size=round(size*.82))
    lines = text.splitlines()
    rows = []
    for line in lines:
        if country:
            letters = [(c.upper(),font if c.isupper() else small) for c in line]
            tracking = size*.105
            width = sum(f.getlength(c)+tracking for c,f in letters)-tracking
            row = Image.new("RGBA",(round(width)+12,size+10))
            pen = 5
            for c,f in letters:
                ImageDraw.Draw(row).text((pen,size),c,font=f,anchor="ls",fill=ink)
                pen += f.getlength(c)+tracking
        else:
            l,t,r,b = font.getbbox(line)
            row = Image.new("RGBA",(r-l+12,b-t+8))
            ImageDraw.Draw(row).text((6-l,4-t),line,font=font,fill=ink)
        rows.append(row.crop(row.getbbox()))
    width = max(row.width for row in rows)
    stamp = Image.new("RGBA",(width+8,sum(row.height for row in rows)+(len(rows)-1)*3+8))
    y = 4
    for row in rows:
        stamp.alpha_composite(row,((stamp.width-row.width)//2,y))
        y += row.height+3
    arch = {"Pacific Ocean":.07,"East China Sea":.052,"Bay of Bengal":-.055,"Malacca Strait":.04,"Indian Ocean":.055}
    if text in arch:
        stamp = curve(stamp, stamp.width*arch[text])
    stamp = stamp.rotate(angle,resample=Image.Resampling.BICUBIC,expand=True)
    return stamp.crop(stamp.getbbox())


def flag_boxes(region, manifest, size):
    width,height=size
    left,top,w,h = region["inset"]
    positions = manifest["strategic"][region["scenario"]]["openingCapitals"].values()
    boxes = []
    for u,v in positions:
        x,y=(left+u*w)*width,(top+v*h)*height
        side=-1 if u>.83 else 1
        # Native pennant, selection rosette and the hatched badge below the pole.
        boxes.append((x-35+(min(0,side)*34),y-65,x+35+(max(0,side)*34),y+40))
    return boxes


def place_labels(chart, key, project, fonts, coverage, reserved):
    boxes = list(reserved)
    placed = {}
    for kind, name, angle, anchors in LABELS[key]:
        stamp = stamp_text(kind,name,angle,fonts)
        alpha = np.asarray(stamp.getchannel("A")) > 50
        for lon,lat in anchors:
            x,y=project(lon,lat)
            l,t=round(x-stamp.width/2),round(y-stamp.height/2)
            r,b=l+stamp.width,t+stamp.height
            if l<12 or t<12 or r>chart.width-12 or b>chart.height-12:
                continue
            if any(alpha[max(0,int(y1)-t-4):min(stamp.height,int(y2)-t+5),
                         max(0,int(x1)-l-4):min(stamp.width,int(x2)-l+5)].any()
                   for x1,y1,x2,y2 in boxes if l<x2+5 and r>x1-5 and t<y2+5 and b>y1-5):
                continue
            land_fraction = float(coverage[t:b,l:r][alpha].mean())
            if kind in ("country","region","river") and land_fraction<.66:
                continue
            if kind not in ("country","region","river","islands") and land_fraction>.29:
                continue
            chart.alpha_composite(stamp,(l,t))
            placed[name] = (l,t,r,b)
            boxes.append((l,t,r,b))
            break
    return placed
