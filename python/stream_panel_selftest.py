"""stream_panel.py の見張り。偽の「文字起こしの欄」から、transcript.txt と manifest の行を書く形を見る。
EC2 にも YouTube にも行かない。

    python3 python/stream_panel_selftest.py
"""
from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import stream_panel as sp  # noqa: E402
import stream_text as st  # noqa: E402


def main() -> int:
    bad: list[str] = []
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        src, root = d / "src", d / "streams"
        src.mkdir()
        man = root / "manifest.tsv"
        root.mkdir()
        st.write_manifest(man, {
            "abcdefghijk": {"video_id": "abcdefghijk", "start_jst": "2026-12-11 22:02",
                            "stem": "2026/12/2026-12-11_2202_abcdefghijk", "caption": "error", "chars": "0",
                            "chat_count": "7", "fetched_at": "2026-12-13", "tries": "3",
                            "note": "どの口も通らなかった"}})
        panel = {"video_id": "abcdefghijk", "title": "見本の配信", "len": 200, "tracks": [["en", "asr"]],
                 "segments": [{"ts": "0:03", "ms": None, "text": "こんばんは。"},
                              {"ts": "0:31", "ms": None, "text": "今日は  セルビア"},
                              {"ts": "1:02", "ms": None, "text": "[音楽] ららら"},
                              {"ts": "1:20", "ms": None, "text": "   "},
                              {"ts": "1:31:05", "ms": None, "text": "おやすみ"}]}
        (src / "abcdefghijk.panel.json").write_text(json.dumps(panel, ensure_ascii=False), encoding="utf-8")
        rc = sp.cmd_write(src, man, root)
        out = root / "2026/12/2026-12-11_2202_abcdefghijk.transcript.txt"
        if rc != 0 or not out.exists():
            bad.append(f"書かなかった（rc {rc}）")
        else:
            text = out.read_text(encoding="utf-8")
            for want in ("# 見本の配信", "# https://www.youtube.com/watch?v=abcdefghijk", "# 開始: 2026-12-11 22:02 JST",
                         "# 字幕: ja（自動・文字起こしの欄・EC2 の Chrome。字幕の一覧は en と出る）",
                         "[0:00:00] ‹0:00:03›こんばんは。", "[0:00:30] ‹0:00:31›今日は セルビア",
                         "[0:01:00] [音楽]", "[1:31:00] ‹1:31:05›おやすみ"):
                if want not in text:
                    bad.append(f"transcript に無い: {want}")
            if "ららら" in text:
                bad.append("曲の区間を伏せていない")
        row = st.read_manifest(man)["abcdefghijk"]
        if row["caption"] != "ok" or row["chat_count"] != "7" or row["tries"] != "3":
            bad.append(f"manifest の行がおかしい: {row}")
        if row["chars"] != str(len("こんばんは。") + len("今日は セルビア") + len("[音楽] ららら") + len("おやすみ")):
            bad.append(f"字数が伏せる前の字数でない: {row['chars']}")
        if "chat.txt" in " ".join(p.name for p in root.rglob("*")):
            bad.append("chat.txt を書いた")
        # manifest に行の無い回は書かない
        (src / "abcdefghijk.panel.json").rename(src / "zzzzzzzzzzz.panel.json")
        panel["video_id"] = "zzzzzzzzzzz"
        (src / "zzzzzzzzzzz.panel.json").write_text(json.dumps(panel, ensure_ascii=False), encoding="utf-8")
        if sp.cmd_write(src, man, root) == 0:
            bad.append("manifest に行の無い回を書いた")
    for b in bad:
        print("NG", b)
    print("stream_panel: " + ("OK" if not bad else f"{len(bad)} 件落ちた"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
