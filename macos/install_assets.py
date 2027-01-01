"""Install selected data from an unmodified LeafVein Voice 0.5.2 release ZIP for local playback.
No Windows executables, startup or injection scripts run on this Mac."""

import base64
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
import wave
import zipfile
from pathlib import Path

VERSION = "0.5.2"
RELEASE_URL = "https://github.com/5942beat-dotcom/LeafVein/releases/download/v0.5.2/LeafVein-0.5.2-Voice-win-x64.zip"
RELEASE_SHA256 = "9a215c52bfcd15d05a9b8e61bc20944ad79243d46960efe0e8d0a088e77803fe"
ZIP_PREFIX = "LeafVein-0.5.2-Voice-win-x64/"

root = Path.home() / "Library/Application Support/LeafVeinMacPreview"
root.mkdir(mode=0o700, parents=True, exist_ok=True)
temp = tempfile.TemporaryDirectory(dir=root)
dest = Path(temp.name) / "data"
dest.mkdir()
final = root / VERSION


def convert_completion_audio(data):
    if data.is_symlink() or not data.is_dir():
        raise SystemExit("Invalid resource directory")
    # Convert completion & approval clips to 48 kHz stereo PCM with a 650 ms
    # wake-up lead-in so sleeping audio outputs do not clip the first syllable.
    for source in (data / "audio/completion").rglob("*.mp3"):
        if not source.resolve().is_relative_to(data.resolve()) or source.is_symlink():
            continue
        decoded = Path(temp.name) / "decoded.wav"
        padded = Path(temp.name) / "padded.wav"
        try:
            decoded.unlink(missing_ok=True)
            subprocess.run(
                [
                    "/usr/bin/afconvert",
                    "-f",
                    "WAVE",
                    "-d",
                    "LEI16@48000",
                    "-c",
                    "2",
                    source,
                    decoded,
                ],
                check=True,
                timeout=10,
                stderr=subprocess.DEVNULL,
            )
            with wave.open(str(decoded), "rb") as raw:
                if (raw.getnchannels(), raw.getframerate(), raw.getsampwidth()) != (
                    2,
                    48000,
                    2,
                ):
                    continue
                with wave.open(str(padded), "wb") as audio:
                    audio.setparams(raw.getparams())
                    audio.writeframes(bytes(31200 * 4))
                    audio.writeframes(raw.readframes(raw.getnframes()))
                    audio.writeframes(bytes(12000 * 4))
            padded.replace(source.with_suffix(".wav"))
        except (OSError, subprocess.SubprocessError, wave.Error, EOFError):
            # afplay falls back to the original MP3 if conversion is unavailable.
            continue


def sync_ui(data):
    for name in ("index.html", "mac.js", "mac.css"):
        content = Path(__file__).with_name(name).read_bytes()
        staged = Path(temp.name) / name
        staged.write_bytes(content)
        staged.replace(data / name)


def validate_id(key):
    if not re.fullmatch(r"[0-9]{1,3}", str(key)):
        raise SystemExit(f"Unexpected expression id: {key}")
    return str(key)


if len(sys.argv) < 2:
    raise SystemExit("Usage: install_assets.py <zip-path|--download|--upgrade>")

if sys.argv[1] == "--upgrade":
    if not (final / "READY").is_file():
        raise SystemExit("Missing 0.5.2 resources")
    convert_completion_audio(final)
    sync_ui(final)
    temp.cleanup()
    raise SystemExit(0)

if sys.argv[1] == "--download":
    archive = Path(temp.name) / "voice.zip"
    subprocess.run(
        [
            "/usr/bin/curl",
            "-q",
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--proto",
            "=https",
            "--proto-redir",
            "=https",
            "--max-time",
            "360",
            "--output",
            str(archive),
            RELEASE_URL,
        ],
        check=True,
    )
else:
    archive = Path(sys.argv[1])

with archive.open("rb") as f:
    if hashlib.file_digest(f, "sha256").hexdigest() != RELEASE_SHA256:
        raise SystemExit("v0.5.2 Voice SHA-256 不匹配")

z = zipfile.ZipFile(archive)


def load(p):
    return z.read(ZIP_PREFIX + p)


def put(p, data):
    out = dest / p
    out.parent.mkdir(exist_ok=True, parents=True)
    out.write_bytes(data if isinstance(data, bytes) else data.encode("utf-8"))


for name in z.namelist():
    if not name.startswith(ZIP_PREFIX):
        continue
    p = name[len(ZIP_PREFIX) :]
    if re.fullmatch(
        r"cinema/(short|full)(-zh|-en)?\.mp4|audio/completion/(zh/|en/)?(approval|complete)-0[123]\.mp3|themes/(dark|light)/codex-theme\.txt|themes/(dark/)?background\.png|Studio\.html|LICENSE|THIRD_PARTY_NOTICES\.md|legal/[a-zA-Z0-9.-]+\.txt",
        p,
    ):
        put(p, load(p))

s = load("engine/assets/renderer-inject.js").decode("utf-8")
speech = json.JSONDecoder().raw_decode(s, s.index('{"enabled":false,"voiced":true'))[0]
pack = speech["languages"]
assert set(pack) == {"ja", "zh", "en"}
for lang, items in pack.items():
    assert len(items) == 8
    for i, item in enumerate(items):
        put(f"audio/{lang}-{i}.mp3", base64.b64decode(item.pop("mp3"), validate=True))

portrait_ja = speech.get("portraitJa") or []
has_portrait_ja = len(portrait_ja) == 10 and all(
    isinstance(x, str) and x for x in portrait_ja
)
assert has_portrait_ja
for i, encoded in enumerate(portrait_ja):
    put(f"audio/portrait/ja-{i}.mp3", base64.b64decode(encoded, validate=True))

expressions = speech.get("expressions") or {}
expr_ids = []
for raw_id, pair in sorted(expressions.items(), key=lambda kv: int(validate_id(kv[0]))):
    eid = validate_id(raw_id)
    put(f"expressions/{eid}-day.png", base64.b64decode(pair["day"], validate=True))
    put(f"expressions/{eid}-night.png", base64.b64decode(pair["night"], validate=True))
    expr_ids.append(eid)
assert len(expr_ids) == 10

speaking = speech.get("speaking") or {}
has_speaking = bool(speaking.get("body"))
assert has_speaking
put(
    "expressions/speaking-body.png",
    base64.b64decode(speaking["body"], validate=True),
)
speaking_ids = []
for raw_id, encoded in sorted(
    (speaking.get("faces") or {}).items(), key=lambda kv: int(validate_id(kv[0]))
):
    eid = validate_id(raw_id)
    put(f"expressions/speaking-{eid}.png", base64.b64decode(encoded, validate=True))
    speaking_ids.append(eid)
assert len(speaking_ids) == 10

portrait_meta = {
    "hasPortraitJa": has_portrait_ja,
    "expressions": expr_ids,
    "hasSpeaking": has_speaking,
    "speakingFaces": speaking_ids,
}
put(
    "voice.js",
    "const voices="
    + json.dumps(pack, ensure_ascii=False)
    + ";\nconst portraitPack="
    + json.dumps(portrait_meta, ensure_ascii=False)
    + ";\n",
)

for name in [
    "layout-ui.js",
    "layout-model.js",
    "layout.js",
    "framing.js",
    "leaf-intro.js",
    "leaf-entry.css",
    "leaf-usage.css",
    "leaf-fit.css",
    "leaf-usage.js",
    "cities.js",
    "solar.js",
    "pacing.js",
    "layout-png.cjs",
]:
    code = load("studio/" + name).decode("utf-8")
    if name == "layout.js":
        assert "leafLayoutUI(host,css,!!desktop)" in code
        assert "e.ctrlKey||e.meta," in code
        assert "if(dialog.open)renderTools();" in code
        code = (
            code.replace(
                "leafLayoutUI(host,css,!!desktop)", "leafLayoutUI(host,css,true)"
            )
            .replace("e.ctrlKey||e.meta,", "e.ctrlKey||e.metaKey,")
            .replace(
                "if(dialog.open)renderTools();",
                "window.boxes=fit;window.geo=geo;if(dialog.open)renderTools();",
            )
        )
    if name in ("leaf-fit.css", "leaf-entry.css"):
        code = re.sub(
            r"html[^\r\n]+body:has\(> #leafvein-print\)[^{]*\{[^}]+\}",
            "",
            code,
            flags=re.S,
        )
    if name == "leaf-intro.js":
        code = code.replace(
            "if(!main.checkVisibility(",
            "if(main.checkVisibility&&!main.checkVisibility(",
        )
    if name == "pacing.js":
        code = code.replace("export function", "function")
    put(name.replace(".cjs", ".js"), code)

put(
    "editor.js",
    "const editorCSS="
    + json.dumps(
        load("studio/layout.css").decode("utf-8")
        + '\n.trigger{display:none!important} .panel{font-family:"PingFang SC",system-ui}'
    )
    + ";",
)
z.close()

sync_ui(dest)
put("READY", VERSION)
convert_completion_audio(dest)

# Preserve custom workshop wallpaper across reinstall or upgrade from 0.4.3-p1.
for candidate in (final / "user.png", root / "0.4.3-p1/user.png"):
    if candidate.is_file() and not candidate.is_symlink():
        shutil.copyfile(candidate, dest / "user.png")
        break

if final.exists():
    if final.is_symlink():
        raise SystemExit("Invalid resource directory")
    prev = root / ("prior-" + Path(temp.name).name)
    final.rename(prev)
    try:
        dest.rename(final)
    except OSError:
        prev.rename(final)
        raise
else:
    dest.rename(final)

temp.cleanup()
print("Local 0.5.2 resources installed.")
