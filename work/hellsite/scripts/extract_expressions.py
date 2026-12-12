"""Repack expressions, or use --heads for faces and reactions. --sheets refreshes the selected cutouts."""
from argparse import ArgumentParser
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter


ART = Path(__file__).resolve().parents[1] / "art"
SIZE = 160
TILE = 256
FACES = {
    "swordsman": {
        "origin": (218, 92),
        "frame": (132, -16, 452, 304),
        "gaps": [(196,140), (421,184)],
        "lower": [
            (132,235),(212,235),(224,231),(230,230),(241,230),(241,232),
            (238,235),(233,237),(238,237),(242,235),(244,232),
            (246,229),(251,225),(257,219),
            (263,222),(273,226),(282,228),(298,230.5),(315,228),
            (324,226),(337,220),(341,219),(346,224),(351,230),
            (354,234),(356,235),(355,231),(365,230),(371,231),(388,235),(452,235),
        ],
        "lashes": [
            [(235,154),(243,153),(241,149),(250,151),(247,144),(254,146),(265,146),(274,149),(280,154),(282,161),(275,156),(265,152),(259,151),(252,153),(247,157),(245,162),(241,160)],
            [(314,161),(318,153),(325,148),(332,145),(341,145),(346,142),(344,147),(353,146),(349,150),(354,149),(352,153),(362,154),(352,163),(349,157),(344,153),(338,151),(330,152),(323,155)],
        ],
        "teeth": [(278,188),(297,187),(318,187),(316,192),(308,193),(288,193),(280,192)],
        "skin": [(290,135,307,175), (268,191,276,211)],
        "cheekline": [
            (235,155),(248,145),(259,132),(270,118),(273,130),(278,137),
            (290,145),(284,135),(291,104),(325,106),(340,129),(347,141),
            (357,151),(361,155),(359,168),(350,182),(335,199),(320,219),
            (296,226),(277,220),(258,197),(245,178),(239,168),
        ],
        "brows": [
            [(254,128),(255,127),(265,129),(274,133),(282,140),(284,144),(279,143),(265,135)],
            [(308,144),(310,140),(321,132),(334,127),(340,126),(340,128),(330,133),(320,140),(313,144)],
        ],
        "eyes": [
            [(235,154),(243,153),(241,149),(250,151),(247,144),(254,146),(263,145),(262,142),(272,144),(279,149),(282,153),(281,157),(282,161),(280,170),(273,177),(261,179),(254,176),(246,169),(241,160)],
            [(314,152),(319,146),(328,143),(333,142),(330,145),(341,145),(346,142),(344,147),(353,146),(349,150),(354,149),(352,153),(362,154),(356,159),(351,166),(342,176),(335,179),(324,178),(316,172),(314,162),(316,156)],
        ],
        "mouth": [(278,188),(286,188),(297,187),(315,188),(318,187),(318,197),(315,207),(311,213),(304,218),(293,218),(287,215),(282,209),(279,201)],
        "nose": (297,179),
        "blush": [(242,171,276,199),(319,171,353,199)],
        "fringe": [[(242,176),(248,186),(255,188),(255,190),(242,195)],
                   [(353,176),(347,186),(341,188),(341,190),(353,195)]],
    },
    "mage": {
        "origin": (229, 70),
        "frame": (155, -25, 455, 275),
        "gaps": [],
        "lower": [
            (155,210),(201,210),(207,214),(215,216),(229,218),
            (227,224),(227,232),(229,238),(234,244),(242,249),(252,253),
            (258,257),(262,260),(269,254),(277,248),(281,241),(281,232),
            (279,226),(274,220),(268,217),(265,216),(264,207),(260,198),
            (269,201),(278,205),(291,209),(307,211),(323,209),
            (338,205),(347,201),(357,196),(354,205),(354,215),
            (348,216),(342,220),(338,225),(336,232),(337,239),
            (340,244),(346,250),(353,255),(357,260),(363,254),
            (374,249),(383,243),(388,236),(389,228),(387,218),
            (397,216),(405,214),(412,210),(455,210),
        ],
        "lashes": [
            [(239,133),(248,132),(253,132),(252,127),(257,130),(272,130),(281,133),(288,138),(292,146),(285,142),(274,138),(261,137),(253,138),(248,143)],
            [(326,146),(329,140),(334,135),(347,130),(360,130),(364,126),(364,131),(373,129),(371,132),(380,133),(369,145),(363,139),(353,137),(341,138),(333,142)],
        ],
        "teeth": [(291,168),(296,170),(305,169),(320,170),(327,168),(325,175),(293,175)],
        "skin": [(296,112,322,156), (281,176,289,196)],
        "cheekline": [
            (237,134),(251,128),(268,115),(276,105),(290,87),(328,87),
            (346,107),(359,121),(373,131),(380,134),(378,148),(365,171),
            (328,194),(309,202),(287,195),(252,172),(241,150),
        ],
        "brows": [
            [(270,106),(274,105),(283,108),(289,112),(294,118),(290,118),(278,111)],
            [(326,118),(331,112),(337,108),(347,105),(355,105),(346,108),(336,114),(329,118)],
        ],
        "eyes": [
            [(239,133),(248,132),(253,132),(252,127),(257,130),(272,130),(278,133),(284,136),(288,138),(292,146),(289,145),(286,151),(283,155),(279,157),(259,157),(255,155),(250,148),(245,140)],
            [(326,146),(329,140),(334,135),(347,130),(360,130),(364,126),(364,131),(373,129),(371,132),(380,133),(377,136),(364,151),(359,156),(353,157),(335,157),(331,154),(330,145)],
            [(258,128),(266,126),(277,126),(284,128),(290,133),(290,136),(282,130),(271,128)],
            [(329,136),(332,131),(340,127),(347,126),(357,127),(348,128),(341,130),(335,133)],
        ],
        "mouth": [(291,168),(296,170),(305,169),(320,170),(327,168),(325,177),(322,184),(316,192),(311,194),(306,194),(300,190),(295,184)],
        "nose": (309,159),
        "blush": [(244,150,285,181),(333,150,374,181)],
        "fringe": [[(244,156),(249,171),(244,176)],[(374,156),(369,171),(374,176)]],
    },
}


def polygon(points, origin, size):
    ox, oy = origin
    mask = Image.new("L", (size[0]*4, size[1]*4))
    ImageDraw.Draw(mask).polygon([((x-ox)*4+2, (y-oy)*4+2) for x, y in points], fill=255)
    return mask.resize(size, Image.Resampling.BOX)


def feature(face, points):
    return polygon(points, face["origin"], (SIZE, SIZE))


def masks(face, blush=True):
    ox, oy = face["origin"]

    def oval(box, radius):
        x, y, r, b = box
        mask = Image.new("L", (SIZE, SIZE))
        ImageDraw.Draw(mask).ellipse((x-ox, y-oy, r-ox, b-oy), fill=255)
        return mask.filter(ImageFilter.GaussianBlur(radius))

    brows = [feature(face, p) for p in face["brows"]]
    eyes = [feature(face, p) for p in face["eyes"]]
    for i, lid in enumerate(eyes[2:]):
        eyes[i] = ImageChops.lighter(eyes[i], lid)
    x, y = face["nose"]
    cheeks = oval((x-1, y-1, x+1, y+1), .5)
    features = [*brows, *eyes[:2], feature(face, face["mouth"])]
    if not blush:
        return [cheeks, *features]
    for a, b, c, d in face["blush"]:
        cheek = oval((a+4, b+4, c-4, d-4), 3.6)
        limit = oval((a, b, c, d), 1)
        cheek = ImageChops.multiply(cheek, limit)
        cheeks = ImageChops.lighter(cheeks, cheek)
    for eye in eyes[:2]:
        cheeks = ImageChops.subtract(cheeks, eye.filter(ImageFilter.MaxFilter(3)))
    for fringe in face["fringe"]:
        cheeks = ImageChops.subtract(cheeks, feature(face, fringe).filter(ImageFilter.MaxFilter(5)))
    return [cheeks, *features]


def read_sheet(path):
    src = Image.open(path).convert("RGBA")
    if src.size != (1566, 668):
        raise ValueError("The masks match the 1566 × 668 front-view sheets")
    return src


def head_cutout(path, face):
    x, y, r, b = face["frame"]
    tile = read_sheet(path).crop((x, 0, r, b))
    green = tile.getchannel("G")
    # Only the connected paper and holes between locks are white; keep interior highlights.
    paper = green.point(lambda g: 255 if g >= 165 else 0)
    for u, v in [(x, 0), *face["gaps"]]:
        ImageDraw.floodfill(paper, (u-x, v), 128)
    outside = paper.point(lambda p: 255 if p == 128 else 0)
    edge = outside.filter(ImageFilter.MaxFilter(3))
    matte = ImageChops.multiply(edge, green.point(lambda g: (g-60)*255/105))
    boundary = polygon([(x,0), (r,0), *reversed(face["lower"])], (x,0), tile.size)
    alpha = ImageChops.subtract(boundary, matte)
    tile.putalpha(alpha)
    tile.paste((0, 0, 0, 0), mask=alpha.point(lambda a: 0 if a else 255))
    return tile.crop((0, y, r-x, b))


def cutout(path, face, regions):
    src = read_sheet(path)
    x, y = face["origin"]
    tile = src.crop((x, y, x+SIZE, y+SIZE))
    alpha = Image.new("L", tile.size)
    for region in regions:
        alpha = ImageChops.lighter(alpha, region)
    tile.putalpha(alpha)
    tile.paste((0, 0, 0, 0), mask=alpha.point(lambda a: 0 if a else 255))
    return tile


def place(result, original, region, sx=1, sy=1, tilt=0, dx=0, dy=0, center=None):
    box = region.getbbox()
    layer = original.crop(box)
    layer.putalpha(region.crop(box))
    w, h = layer.size
    if sy < 0:
        layer = layer.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        sy = -sy
    if sx != 1 or sy != 1:
        layer = layer.resize((round(w*sx), round(h*sy)), Image.Resampling.LANCZOS)
    if tilt:
        layer = layer.rotate(tilt, resample=Image.Resampling.BICUBIC, expand=True)
    left, top, right, bottom = center or box
    result.alpha_composite(layer, ((left+right-layer.width)//2+dx, (top+bottom-layer.height)//2+dy))


def pose(original, regions, mood):
    if mood == "idle":
        return original
    result = Image.new("RGBA", original.size)
    for i, region in enumerate(regions):
        side = 1 if i in (1, 3) else -1
        dy = tilt = 0
        sx = sy = 1
        if i in (1, 2):
            tilt, dy = {"action": (-9, 2), "win": (8, -3), "lose": (43, -3)}[mood]
            tilt *= side
        elif i in (3, 4):
            if mood == "win" and i == 4:
                sy, dy = .16, 1
            elif mood == "action":
                sy, tilt = .82, -7*side
            elif mood == "lose":
                sx, sy, dy = .94, 1.08, 1
        elif i == 5:
            sx, sy, dy = {"action": (.78, .72, -1), "win": (1.1, 1.08, 1), "lose": (.53, .82, 1)}[mood]
        place(result, original, region, sx, sy, tilt, dy=dy)
    return result


MOODS = ("idle", "action", "win", "lose", "blink", "shock", "hurt", "cheer")


def reaction(original, regions, lashes, teeth, mood, scowl=False):
    # Source scales (negative flips vertically), inward rotation and brow displacement.
    brows, eyes, mouth = {
        "idle":   ((1,1,0,0), (1,1,0), (1,1)),
        "action": ((1,1.2,-14,6), (.95,.7,-13), (.96,.98)),
        "win":    ((1,1,14,-4), (1,1,0), (1.14,1.11)),
        "lose":   ((1,1.1,54,-3), (.94,.89,15), (.74,-.47)),
        "blink":  ((1,1,0,0), (.87,-.77,0), (1,1)),
        "shock":  ((1,1,23,-7), (.94,1.42,0), (.5,.76)),
        "hurt":   ((1,1.2,62,3), (.86,.92,-22), (.96,-.67)),
        "cheer":  ((1,1,25,-2), (.9,1,0), (1.2,1.22)),
    }[mood]
    if scowl:
        brows = (1.06,1.32,-10,4)
        eyes = (.92,-.8,-7) if mood == "blink" else (1,.91,-7)
    result = Image.new("RGBA", original.size)
    for index, side in enumerate((1,-1)):
        sx, sy, angle, dy = brows
        place(result, original, regions[1+index], sx, sy, angle*side, 0 if not scowl and mood in ("idle","blink") else 4*side, dy)
        eye = regions[3+index]
        closed = mood in ("blink", "hurt", "cheer") or (mood == "win" and index == 1)
        sx, sy, angle = (.92,.92,3) if closed and mood == "win" else eyes
        place(result, original, lashes[index] if closed else eye, sx, sy, angle*side,
              dx=2*side if mood == "shock" else 0, dy=2 if closed else 0, center=eye.getbbox())
    if scowl:
        lip = polygon([(60,114),(62,109),(68,105),(75,102),(84,102),(94,106),(99,112),
                       (99,115),(93,112),(84,109),(76,108),(67,111),(62,115)], (0,0), result.size)
        result.paste((65,21,32,255), mask=lip)
    else:
        place(result, original, teeth if mood == "action" else regions[5], *mouth, center=regions[5].getbbox())
    return result


def bare_skin(source, face, regions):
    # Extend unmarked skin from the bridge and cheek underneath the moving features.
    ox, oy = face["origin"]
    skin = source.copy()
    for i, region in enumerate(regions[1:]):
        x, y, r, b = face["skin"][int(i == 4)]
        donor = source.crop((x-ox,y-oy,r-ox,b-oy))
        cover = region.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1.2))
        box = cover.getbbox()
        mask = cover.crop(box)
        skin.paste(donor.resize(mask.size), box, mask)
    return skin


def build_heads(sheets):
    folder = ART / "expressions"
    faces = Image.new("RGBA", (len(MOODS)*TILE, 2*TILE))
    reactions = Image.new("RGBA", faces.size)
    for row, (name, face) in enumerate(FACES.items()):
        path = folder / (name + "-head.png")
        if sheets:
            head_cutout(sheets[row], face).save(path)
        head = Image.open(path).convert("RGBA")
        x, y = (a-b for a,b in zip(face["origin"], face["frame"]))
        source = head.crop((x, y, x+SIZE, y+SIZE))
        regions = masks(face, blush=False)
        lashes = [feature(face, p) for p in face["lashes"]]
        teeth = feature(face, face["teeth"])
        cheekline = feature(face, face["cheekline"])
        skin = Image.composite(bare_skin(source, face, regions), source, cheekline)
        for column, mood in enumerate(MOODS):
            portrait = head.copy()
            moving = reaction(source, regions, lashes, teeth, mood)
            if mood != "idle":
                portrait.paste(Image.alpha_composite(skin, moving), (x,y))
            if name == "swordsman" and mood in ("idle","blink"):
                moving = reaction(source, regions, lashes, teeth, mood, scowl=True)
            parts = Image.new("RGBA", source.size)
            place(parts, source, regions[0])
            parts.alpha_composite(moving)
            for atlas, tile in ((faces, portrait), (reactions, parts)):
                atlas.paste(tile.resize((TILE,TILE), Image.Resampling.LANCZOS), (column*TILE, row*TILE))
    for atlas, name in ((faces, "faces"), (reactions, "reactions")):
        atlas.save(ART / "v3" / (name + ".webp"), lossless=True, exact=True, method=6)


def build(sheets):
    folder = ART / "expressions"
    folder.mkdir(exist_ok=True)
    atlas = Image.new("RGBA", (4*TILE, 2*TILE))
    for row, (name, face) in enumerate(FACES.items()):
        path = folder / (name + ".png")
        regions = masks(face)
        if sheets:
            cutout(sheets[row], face, regions).save(path)
        original = Image.open(path).convert("RGBA")
        for column, mood in enumerate(("idle", "action", "win", "lose")):
            tile = pose(original, regions, mood).resize((TILE, TILE), Image.Resampling.LANCZOS)
            atlas.paste(tile, (column*TILE, row*TILE))
    atlas.save(ART / "v3/expressions.webp", lossless=True, exact=True, method=6)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--sheets", nargs=2, metavar=("SWORDSMAN", "MAGE"))
    parser.add_argument("--heads", action="store_true", help="pack faces.webp and reactions.webp only")
    args = parser.parse_args()
    (build_heads if args.heads else build)(args.sheets)
