"""Prepare offline web fonts. Normal builds use the committed OFL faces.
The original esamanru Bold is embedded as a TTF in the page, never published as a loose font.
"""
import argparse
import base64
import hashlib
import io
from pathlib import Path
import re
from urllib.request import Request, urlopen
from zipfile import ZipFile

SITE = Path(__file__).resolve().parents[1]
FONTS = SITE / "art" / "fonts"
CACHE = SITE / ".font-cache"
GONG_URL = "https://gonggames.com/assets/fonts/esamanru_TTF(Win).zip"
GONG_HASH = "b2f067a34ca812e54dddf209ee3ba8886d78ebe5e051f74d90255ddd2d87953e"
NOTO_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/notosanskr/NotoSansKR%5Bwght%5D.ttf"
NOTO_HASH = "194018e6b2b293a7964f037b25c0249ce1418bc9ab3c971060a03aa57861e252"
BM_URL = "https://woowahan-cdn.woowahan.com/static/fonts/BMKkubulimTTF.ttf?b0943a50"
BM_HASH = "47c1b9ea9e405c418272952786d972265e3a8c688a08877f3aa6cb233f52d99b"


def match(data, digest):
    return hashlib.sha256(data).hexdigest() == digest


def download(url):
    with urlopen(Request(url, headers={"User-Agent":"CoopHell-FontBuilder/1.0"}), timeout=32) as stream:
        return stream.read(32 * 1024 * 1024)


def original(name, url, digest, local=None):
    path = CACHE / name
    if path.exists() and match(path.read_bytes(), digest):
        return path
    CACHE.mkdir(parents=True, exist_ok=True)
    data = None
    if local and (local / name).is_file():
        data = (local / name).read_bytes()
    if digest == GONG_HASH and data is None:
        # A clean checkout already has the authorised web embedding, even without internet.
        for page in [SITE / "dist/index.html", SITE.parents[1] / "dist/index.html"]:
            if page.is_file():
                part = re.search(rb'data:font/ttf;base64,([A-Za-z0-9+/=]+)', page.read_bytes())
                if part:
                    entry = base64.b64decode(part[1], validate=True)
                    if match(entry, digest):
                        data = entry
                        break
    if data is None:
        data = download(url)
        if digest == GONG_HASH:
            with ZipFile(io.BytesIO(data)) as archive:
                data = archive.read("esamanru Bold.ttf")
    if not match(data, digest):
        raise ValueError(f"{name} changed upstream. Check its licence and SHA-256 before updating the font.")
    path.write_bytes(data)
    return path


def heading():
    return original("esamanru-Bold.ttf", GONG_URL, GONG_HASH)


def make_woff2(path, output, display=False):
    from fontTools.ttLib import TTFont
    from fontTools import subset
    f = TTFont(path, recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.name_legacy = True
    options.recalc_timestamp = False
    options.notdef_outline = True
    selection = subset.Subsetter(options=options)
    # All modern Hangul syllables, jamo, common symbols and Western text, including future dialogue.
    keep = {cp for cp in f.getBestCmap() if cp < 0x3400 or 0xac00 <= cp <= 0xd7ff or 0xff00 <= cp <= 0xffef}
    selection.populate(unicodes=keep)
    selection.subset(f)
    if display:
        # The upstream OFL reserves the original family names. Use a distinct internal family.
        family = "Coop Hell Reactions"
        names = {1:family,2:"Regular",3:"CoopHellReactions-Regular-1",4:family,
                 6:"CoopHellReactions-Regular",16:family,17:"Regular",18:family,21:family,22:"Regular"}
        for record in f["name"].names:
            if record.nameID in names:
                record.string = names[record.nameID].encode(record.getEncoding())
    f.flavor = "woff2"
    f.save(output)
    print(output.name, len(f.getBestCmap()), output.stat().st_size)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-dir", type=Path)
    args = parser.parse_args()
    original("esamanru-Bold.ttf", GONG_URL, GONG_HASH, args.source_dir)
    make_woff2(original("NotoSansKR.ttf", NOTO_URL, NOTO_HASH, args.source_dir), FONTS / "NotoSansKR-UI.woff2")
    make_woff2(original("BMKkubulimTTF.ttf", BM_URL, BM_HASH, args.source_dir), FONTS / "CoopHell-Reactions.woff2", True)
