from pathlib import Path
from scripts.prepare_fonts import heading
import base64
import html
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
SRC, ART = ROOT / "src", ROOT / "art"
DRAFT = "--draft" in sys.argv


def data_uri(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def read(name):
    return (SRC / name).read_text(encoding="utf-8-sig")


def credits():
    track_file = SRC / "music-credits.html"
    groups = [track_file.read_text(encoding="utf-8-sig") if track_file.exists() else ""]
    for name, credit, url, notice in [
        ("Noto Sans KR", "Adobe · Google Fonts", "https://github.com/google/fonts/tree/main/ofl/notosanskr", "OFL-NotoSansKR.txt"),
        ("이사만루 Bold", "공게임즈 · 릭스폰트", "https://gonggames.com/", None),
        ("배달의민족 꾸불림체", "우아한형제들 · 게임용 웹 글꼴 Coop Hell Reactions", "https://www.woowahan.com/fonts/license", "OFL-BMKkubulim.txt"),
    ]:
        group = (f'<section class="credits-group"><h3>{name}</h3><p>{credit}<br>'
                 f'<a href="{url}" rel="noopener" target="_blank">글꼴 출처 및 사용 조건</a></p>')
        if notice:
            text = html.escape((ART / "fonts" / notice).read_text(encoding="utf-8-sig"))
            group += f'<details><summary>저작권 및 라이선스 전문</summary><pre>{text}</pre></details>'
        groups.append(group + '</section>')
    notices = html.escape((ROOT / "vendor/THIRD_PARTY.txt").read_text(encoding="utf-8"))
    groups.append('<section class="credits-group"><h3>온라인 2인</h3><p>PeerJS 1.5.5 · QR Code Generator 2.0.4</p>'
                  f'<details><summary>라이선스 전문</summary><pre>{notices}</pre></details></section>')
    return "".join(groups)


def online_libs():
    # Ship a single HTML. Evaluate the network library only when a direct room is requested.
    peer = (ROOT / "vendor/peerjs-1.5.5.min.js").read_text(encoding="utf-8")
    qr = (ROOT / "vendor/qrcode-generator-2.0.4.js").read_text(encoding="utf-8")
    if "</script" in (peer + qr).lower():
        raise ValueError("Unsafe inline vendor script")
    return ("window.HellPeerFactory=function(){if(!window.peerjs){\n" + peer +
            "\n}return window.peerjs.Peer;};\nwindow.HellQrFactory=function(){\n" + qr + "\nreturn qrcode;};")


def build():
    styles = "\n".join(read(s) for s in ["shell.css", "intro.css", "run.css", "finish.css", "frames.css", "gate-intro.css", "demo.css", "demo-campaign.css", "title-stage.css", "cart-hud.css", "witch-dialogue.css", "touch-controls.css", "moon-polish.css", "cinema.css", "duet.css"])
    for key, file, mime in [
        ("FONT_KR_URI", ART / "fonts/NotoSansKR-UI.woff2", "font/woff2"),
        ("FONT_REACTION_URI", ART / "fonts/CoopHell-Reactions.woff2", "font/woff2"),
        ("FONT_DISPLAY_URI", heading(), "font/ttf"),
    ]:
        styles = styles.replace(key, data_uri(file, mime))
    paintings = {file.stem:data_uri(file,"image/webp") for file in sorted((ART / "v3").rglob("*.webp"))}
    engine = read("art.js").replace("/* EMBEDDED_PAINTINGS */ {}", json.dumps(paintings,separators=(",",":")))
    new_rooms = ("arcade-carnival.js", "arcade-oddities.js", "arcade-vault.js")
    recordings = subprocess.check_output(["node", str(ROOT / "record-tutorials.cjs"), *new_rooms], text=True)
    code = [engine] + [read(file) for file in ("display.js","render3d.js","models3d.js","weapon-craft.js","gambler-sculpt.js","throne-sculpt.js","model-finish.js","lift3d.js","world3d.js","theatre3d.js","optics-fps.js","rail-side.js","overhead.js","minis3d.js","cues.js","minis.js","arcade-sun.js","arcade-moon.js",*new_rooms,"fusion-fair.js","fusion-boss.js","lesson-takes.js")]
    code.append("Object.assign(window.HellLessonTakes," + recordings + ");")
    code.extend(read(file) for file in ("lessons.js","sound-mix.js","moon-story.js","intro.js","gate-intro.js","run.js"))
    meshes = json.loads((ART / "models" / "demo-meshes.json").read_text(encoding="utf-8"))
    meshes.update(json.loads((ART / "models" / "hero-upgrades-meshes.json").read_text(encoding="utf-8")))
    body_meshes = ART / "models" / "body-parts-meshes.json"
    if body_meshes.exists():
        meshes.update(json.loads(body_meshes.read_text(encoding="utf-8")))
    meshes.update(json.loads((ART / "models" / "moon-cast.json").read_text(encoding="utf-8")))
    cart_meshes = json.loads((ART / "models" / "runaway-cart-meshes.json").read_text(encoding="utf-8"))
    code.append("window.HellRunawayCartMeshes=" + json.dumps(cart_meshes, separators=(",", ":")) + ";")
    code.append("window.HellDemoMeshes=" + json.dumps(meshes, separators=(",", ":")) + ";")
    code.extend(read(file) for file in ("demo-art.js","demo-scenes.js","body-parts.js","demo-models-3d.js","demo-transform-3d.js","demo-combine-3d.js","demo-form-tools.js","demo-tool-effects-3d.js","demo-mine-forge-3d.js","demo-prison-3d.js","demo-witch-3d.js","runaway-cart-3d.js","cart-crossfire.js","runaway-cart.js","cart-hud.js","witch-dialogue.js","witch-failure.js","branch-minigames-3d.js","branch-minigames.js","endless.js","demo-b.js","stage-demo.js","demo-campaign.js"))
    if not DRAFT:
        music = read("music.js")
        for key, file in [("MUSIC_THEME_URI", "castle.ogg"), ("MUSIC_BATTLE_URI", "battle.ogg")]:
            music = music.replace(key, data_uri(ART / "audio" / file, "audio/ogg"))
        code.append(music)
    code.append(online_libs())
    code.extend(read(file) for file in ("touch-controls.js", "pad-input.js", "moon-score.js", "moon-album.js",
                                        "duet-wire.js", "duet-relay.js", "duet-sync.js", "duet.js", "app.js"))
    page = read("shell.html").replace("<!-- GAME_LOGO -->", read("logo.svg")).replace("/* ALL_STYLES */", styles)
    page = page.replace("<!-- CREDITS -->", credits()).replace("/* GAME_CODE */", "\n".join(code))
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    (dist / "index.html").write_text(page, encoding="utf-8", newline="\n")
    print(f"Built {len(page.encode('utf-8')):,} bytes")


if __name__ == "__main__":
    build()
