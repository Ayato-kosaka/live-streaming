"""配信の文字起こしを、**EC2 のログイン済み Chrome の「文字起こしを表示」から**取って `streams/` に置く（#1811）。

    python3 python/stream_panel.py grab <置き場> <動画ID>…   # EC2 で読んで、置き場に <id>.panel.json を持ち帰る
    python3 python/stream_panel.py write <置き場>            # streams/ の transcript.txt と manifest.tsv の行を書く

**ふだんの道は `stream_transcripts.yml`（Actions の yt-dlp）。これは、そちらが YouTube に断られて
いるあいだの別の道。** 2026-12-10 の夜から `YOUTUBE_COOKIES` がログアウトしていて、Actions の
9つの口が全部ボット確認で止まった（`tools/shorts/ingest/cookie_check.py` が1行で言う）。
Cookie が取り直されたら、こちらは使わない。

- **書くのは transcript.txt と、manifest.tsv のその行の字幕の列だけ。** chat.txt は書かない
  （チャットは BigQuery から作るもので、この箱からは届かない）。`chat_count` はいまの値を残す
- 形は yt-dlp の字幕から作ったものと同じ（30秒ごとの行・言い始めの秒の印・曲の区間を伏せる。
  `python/stream_text.py` を通す）。違いは2つ: 区切りの時刻が秒まで（ms が無い）なのと、
  ヘッダの `# 字幕:` に出どころを書くこと
- manifest の行を `caption=ok` にするので、毎晩の取り込みはこの回をもう取りに行かない
  （`stream_text.wanted`）。チャットを取り直したいときは、その行の `caption` を戻す
- 視聴者さんの名前やチャットは、ここからログに出さない（出すのは動画ID・字数・区切りの数）
"""
from __future__ import annotations

import datetime as dt
import json
import shlex
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))
import stream_text as st  # noqa: E402

STREAMS = ROOT / "streams"
MANIFEST = STREAMS / "manifest.tsv"
EC2 = ROOT / ".claude/skills/ec2-chrome/ec2.py"
PANEL = ROOT / "tools/shorts/ingest/ec2_panel.py"
REMOTE = "/home/ubuntu/ytcap"
LANE = "ytstudio"


def secs(ts: str) -> int:
    s = 0
    for x in ts.strip().split(":"):
        s = s * 60 + int(x)
    return s


def rows_of(panel: dict) -> list[dict]:
    """欄の区切りを、字幕の行（start / end / text）にする。end は次の区切りの頭。"""
    segs = [s for s in panel.get("segments") or [] if (s.get("text") or "").strip()]
    rows = []
    for s in segs:
        start = s["ms"] / 1000 if s.get("ms") is not None else secs(s["ts"])
        rows.append({"start": float(start), "end": float(start), "text": " ".join(s["text"].split())})
    for a, b in zip(rows, rows[1:]):
        a["end"] = max(a["start"], b["start"])
    if rows:
        rows[-1]["end"] = rows[-1]["start"] + 5
    return rows


def desc(panel: dict) -> str:
    langs = sorted({t[0] for t in panel.get("tracks") or []})
    note = "" if langs in ([], ["ja"]) else f"。字幕の一覧は {'・'.join(langs)} と出る"
    return f"ja（自動・文字起こしの欄・EC2 の Chrome{note}）"


def write(panel: dict, row: dict, fetched: str, root: Path = STREAMS) -> dict:
    """1本ぶん。transcript.txt を書き、manifest の行（書き換えたもの）を返す。"""
    vid = panel["video_id"]
    start = dt.datetime.strptime(row["start_jst"], "%Y-%m-%d %H:%M").replace(tzinfo=st.JST)
    stem = st.stem_for(vid, start)
    if row.get("stem") and row["stem"] != f"{st.rel_dir(start)}/{stem}":
        raise SystemExit(f"{vid}: manifest の stem（{row['stem']}）と開始から作った名前が違う")
    raw = st.bin_captions(rows_of(panel))
    if not raw:
        return {**row, "caption": "none", "chars": 0, "fetched_at": fetched, "note": "文字起こしの欄が空"}
    bins, n_music = st.mask_music(raw)
    head = {"video_id": vid, "title": panel.get("title") or "", "start": start, "caption_desc": desc(panel)}
    d = root / st.rel_dir(start)
    d.mkdir(parents=True, exist_ok=True)
    (d / f"{stem}.transcript.txt").write_text(st.transcript_text(head, bins), encoding="utf-8")
    # chars は stream_transcripts.write_one と同じく、伏せる前・印を外した字数
    return {**row, "caption": "ok", "chars": sum(len(st.unmark(s)) for _, s in raw), "fetched_at": fetched,
            "note": st.music_note(head["caption_desc"], n_music)}


def cmd_write(src: Path, manifest: Path = MANIFEST, root: Path = STREAMS) -> int:
    man = st.read_manifest(manifest)
    fetched = dt.datetime.now(st.JST).strftime("%Y-%m-%d")
    n = 0
    for p in sorted(src.glob("*.panel.json")):
        panel = json.loads(p.read_text(encoding="utf-8"))
        vid = panel["video_id"]
        row = man.get(vid)
        if not row:
            print(f"{vid}: manifest に行が無い（開始の時刻が分からない）。毎晩の取り込みが行を作ってから")
            continue
        new = write(panel, row, fetched, root)
        man[vid] = new
        n += 1
        print(f"{vid}: {new['caption']}  字数 {new['chars']}  {new['note']}")
    if n:
        st.write_manifest(manifest, man)
    return 0 if n else 1


def cmd_grab(dest: Path, ids: list[str]) -> int:
    """列 ytstudio の札を持って（EC2 が止まっていれば起こして）、ec2_panel.py を置いて回し、tgz で持ち帰って開く。
    置く・回す・持ち帰るは1枚の札の中で（札の外の put は、止まった EC2 に断られる）。
    **止めるのは呼ぶ側**（`python3 .claude/skills/ec2-chrome/ec2.py stop`。使っている人が居れば断られる）。"""
    dest.mkdir(parents=True, exist_ok=True)
    py = f"{shlex.quote(sys.executable)} {shlex.quote(str(EC2))}"
    tgz = dest / "panels.tgz"
    with tempfile.NamedTemporaryFile("w", suffix=".sh", delete=False) as f:
        f.write(f"mkdir -p {REMOTE} && rm -f {REMOTE}/*.panel.json && cd /home/ubuntu/cdp && "
                f"python3 {REMOTE}/ec2_panel.py {REMOTE} {' '.join(shlex.quote(i) for i in ids)}\n"
                f"cd {REMOTE} && tar czf {REMOTE}.tgz *.panel.json\n")
        sh = f.name
    steps = " && ".join([f"{py} put {shlex.quote(str(PANEL))} {REMOTE}/ec2_panel.py",
                         f"{py} run {shlex.quote(sh)} {240 + 150 * len(ids)}",
                         f"{py} get {REMOTE}.tgz {shlex.quote(str(tgz))}"])
    subprocess.run([sys.executable, str(EC2), "hold", LANE, "--who", "stream-panel",
                    "--purpose", "配信の文字起こしの欄を読む（読むだけ）", "--", "sh", "-c", steps], check=True)
    with tarfile.open(tgz) as t:
        for m in t.getmembers():
            if m.isfile() and m.name.endswith(".panel.json") and "/" not in m.name:
                t.extract(m, dest)
    print(f"持ち帰った: {', '.join(sorted(p.name for p in dest.glob('*.panel.json')))}")
    return 0


def main(argv: list[str]) -> int:
    if len(argv) >= 3 and argv[1] == "write":
        return cmd_write(Path(argv[2]))
    if len(argv) >= 4 and argv[1] == "grab":
        return cmd_grab(Path(argv[2]), argv[3:])
    print(__doc__.split("\n\n")[1])
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
