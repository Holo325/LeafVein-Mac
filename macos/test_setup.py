"""Offline smoke test for LeafVein Mac 0.5.2. Uses a fresh HOME and never launches Codex."""

import os
import subprocess
import sys
import tempfile
import tomllib
import wave
from pathlib import Path

base = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as home:
    root = Path(home)

    def run(script, *args, success=True):
        r = subprocess.run(
            [sys.executable, "-I", "-B", base / (script + ".py"), *args],
            env=dict(os.environ, HOME=home),
            capture_output=True,
        )
        if (r.returncode == 0) != success:
            raise RuntimeError((script, r.returncode, r.stderr.decode(), r.stdout.decode()))

    bad = root / "bad.zip"
    bad.write_bytes(b"not a release")
    run("install_assets", bad, success=False)
    app_root = root / "Library/Application Support/LeafVeinMacPreview"
    data = app_root / "0.5.2"
    assert not data.exists()

    # Simulate an existing 0.4.3-p1 custom wallpaper so migration preserves it.
    legacy = app_root / "0.4.3-p1"
    legacy.mkdir(parents=True)
    (legacy / "READY").write_text("0.4.3-p1")
    (legacy / "user.png").write_bytes(b"legacy-workshop-png")

    run("install_assets", Path(sys.argv[1]).resolve())
    assert len(list(data.glob("cinema/*.mp4"))) == 6
    assert len(list(data.glob("audio/*.mp3"))) == 24
    assert len(list(data.glob("audio/portrait/ja-*.mp3"))) == 10
    assert len(list(data.glob("audio/completion/**/*.mp3"))) == 11
    assert len(list(data.glob("expressions/*-day.png"))) == 10
    assert len(list(data.glob("expressions/*-night.png"))) == 10
    assert (data / "expressions/speaking-body.png").is_file()
    assert len(list(data.glob("expressions/speaking-[0-9]*.png"))) == 10
    assert not list(data.rglob("*.exe"))
    assert (data / "user.png").read_bytes() == b"legacy-workshop-png"
    assert (data / "mac.js").read_bytes() == (base / "mac.js").read_bytes()
    assert (data / "index.html").read_bytes() == (base / "index.html").read_bytes()
    assert (data / "leaf-usage.js").is_file()
    assert (data / "Studio.html").is_file()
    assert (data / "READY").read_text().strip() == "0.5.2"

    # Simulate in-place --upgrade refreshing UI & audio while preserving user.png.
    (data / "mac.js").write_text("outdated bridge")
    (data / "user.png").write_bytes(b"fixture-052")
    run("install_assets", "--upgrade")
    assert (data / "user.png").read_bytes() == b"fixture-052"
    assert (data / "mac.js").read_bytes() == (base / "mac.js").read_bytes()

    if sys.platform == "darwin":
        clips = list(data.glob("audio/completion/**/*.wav"))
        assert len(clips) == 11
        for clip in clips:
            with wave.open(str(clip)) as audio:
                assert audio.getframerate() == 48000 and audio.getnchannels() == 2
                assert not any(audio.readframes(31200))
                assert any(audio.readframes(audio.getnframes()))

    assert (data / "READY").is_file() and (data / "editor.js").is_file()
    run("install_assets", bad, success=False)
    assert (data / "READY").is_file()

    path = root / ".codex/config.toml"
    path.parent.mkdir()
    original = '[desktop]\nsansFontSize = 15\n[desktop.appearanceLightChromeTheme]\nsurface = "#abcabc"\n[unrelated]\nlevel = 2\n'
    path.write_text(original)

    def read():
        return tomllib.loads(path.read_text())

    run("theme", "apply")
    assert (
        read()["desktop"]["appearanceLightChromeTheme"]["surface"].lower() == "#faf9f4"
    )
    run("theme", "apply")
    run("prefs", "font", "14", "12", "PingFang SC", "Menlo")
    assert read()["desktop"]["sansFontSize"] == 14
    run("prefs", "unfont")
    assert read()["desktop"]["sansFontSize"] == 15
    run("prefs", "dark")
    assert read()["desktop"]["appearanceTheme"] == "dark"
    run("prefs", "all")
    run("theme", "restore")
    assert read() == tomllib.loads(original)
    print(
        "PASS: bad ZIP rejected, 0.4.3->0.5.2 migration, 6 movies, 24 whispers, 10 portraitJa, "
        "11 completion WAVs, 20 expressions + 11 speaking layers, theme & opt-in font round trip"
    )
