from pathlib import Path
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
    license_text = html.escape((ART / "fonts" / "OFL.md").read_text(encoding="utf-8-sig"))
    track_file = SRC / "music-credits.html"
    track_credit = track_file.read_text(encoding="utf-8-sig") if track_file.exists() else ""
    return (track_credit + '<section class="credits-group"><h3>갈무리11 · 갈무리11 Bold</h3>'
            '<p>이민서 (quiple) · SIL Open Font License 1.1<br>'
            '<a href="https://github.com/quiple/galmuri" target="_blank" rel="noopener">글꼴 배포처</a></p>'
            '<details><summary>저작권·라이선스 전문</summary><pre>' + license_text + '</pre></details></section>')


def build():
    styles = "\n".join(read(s) for s in ["shell.css", "intro.css", "run.css", "finish.css", "frames.css", "gate-intro.css", "demo.css", "demo-campaign.css", "title-stage.css", "cart-hud.css", "witch-dialogue.css", "touch-controls.css"])
    for key, file, mime in [
        ("FONT_REGULAR_URI", "fonts/Galmuri11.woff2", "font/woff2"),
        ("FONT_BOLD_URI", "fonts/Galmuri11-Bold.woff2", "font/woff2"),
    ]:
        styles = styles.replace(key, data_uri(ART / file, mime))
    paintings = {file.stem:data_uri(file,"image/webp") for file in sorted((ART / "v3").rglob("*.webp"))}
    engine = read("art.js").replace("/* EMBEDDED_PAINTINGS */ {}", json.dumps(paintings,separators=(",",":")))
    new_rooms = ("arcade-carnival.js", "arcade-oddities.js", "arcade-vault.js")
    recordings = subprocess.check_output(["node", str(ROOT / "record-tutorials.cjs"), *new_rooms], text=True)
    code = [engine] + [read(file) for file in ("render3d.js","models3d.js","weapon-craft.js","gambler-sculpt.js","throne-sculpt.js","model-finish.js","lift3d.js","world3d.js","theatre3d.js","optics-fps.js","rail-side.js","overhead.js","minis3d.js","cues.js","minis.js","arcade-sun.js","arcade-moon.js",*new_rooms,"fusion-fair.js","fusion-boss.js","lesson-takes.js")]
    code.append("Object.assign(window.HellLessonTakes," + recordings + ");")
    code.extend(read(file) for file in ("lessons.js","intro.js","gate-intro.js","run.js"))
    meshes = json.loads((ART / "models" / "demo-meshes.json").read_text(encoding="utf-8"))
    meshes.update(json.loads((ART / "models" / "hero-upgrades-meshes.json").read_text(encoding="utf-8")))
    body_meshes = ART / "models" / "body-parts-meshes.json"
    if body_meshes.exists():
        meshes.update(json.loads(body_meshes.read_text(encoding="utf-8")))
    cart_meshes = json.loads((ART / "models" / "runaway-cart-meshes.json").read_text(encoding="utf-8"))
    code.append("window.HellRunawayCartMeshes=" + json.dumps(cart_meshes, separators=(",", ":")) + ";")
    code.append("window.HellDemoMeshes=" + json.dumps(meshes, separators=(",", ":")) + ";")
    code.extend(read(file) for file in ("demo-art.js","demo-scenes.js","body-parts.js","demo-models-3d.js","demo-transform-3d.js","demo-combine-3d.js","demo-form-tools.js","demo-tool-effects-3d.js","demo-mine-forge-3d.js","demo-prison-3d.js","demo-witch-3d.js","runaway-cart-3d.js","cart-crossfire.js","runaway-cart.js","cart-hud.js","witch-dialogue.js","witch-failure.js","branch-minigames-3d.js","branch-minigames.js","demo-b.js","stage-demo.js","demo-campaign.js"))
    if not DRAFT:
        music = read("music.js")
        for key, file in [("MUSIC_THEME_URI", "castle.ogg"), ("MUSIC_BATTLE_URI", "battle.ogg")]:
            music = music.replace(key, data_uri(ART / "audio" / file, "audio/ogg"))
        code.append(music)
    code.extend(read(file) for file in ("touch-controls.js", "app.js"))
    page = read("shell.html").replace("<!-- GAME_LOGO -->", read("logo.svg")).replace("/* ALL_STYLES */", styles)
    page = page.replace("<!-- CREDITS -->", credits()).replace("/* GAME_CODE */", "\n".join(code))
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    (dist / "index.html").write_text(page, encoding="utf-8", newline="\n")
    print(f"Built {len(page.encode('utf-8')):,} bytes")


if __name__ == "__main__":
    build()
