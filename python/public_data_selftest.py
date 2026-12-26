"""**誰でも読める置き場に、人を指す番号と、選ぶときの点が混ざっていないか**を数える。

    python3 python/public_data_selftest.py               # git に入っているもの全部
    python3 python/public_data_selftest.py --dir site/out  # 書き出したサイト（配る直前）
    python3 python/public_data_selftest.py --drill       # 対照だけ

決めは決定の記録 0149。このリポジトリもサイトも誰でも読めるので、ここに在ってよいのは
「絵の id（`icon`）」と「決めた結果」だけ。人との突き合わせはサーバーと、焼く道具の中だけで済ませる。

| 見るもの | どこ | 落ちるとき |
| --- | --- | --- |
| YouTube のチャンネルID | 全部のファイル | 作りもの・`OPEN_CHANNELS` 以外が在る |
| 21桁の番号（投げ銭の口の利用者番号） | 全部のファイル | 作りもの以外が在る |
| 17〜20桁の利用者番号 | 全部のファイルの `viewerPk` の欄 | 作りもの以外が在る |
| 名簿の欄 | `site/content/residents.ts` | `RESIDENT_KEYS` に無い欄が在る |
| 台所の取り置き | `python/data/kitchen_residents.json` | 絵の id 以外が入っている |
| ふりかえりの手形 | `public/review/manifest.json` | `CHAR_KEYS` に無い欄が在る |

チャンネルIDの探し方は `tools/logident.py` のものを使う（探し方を2つにしない）。
**作りものと見分けるのは字の形だけ**（`made_up`）。見張りの作りものは、この形で書く。

**値は1文字も印字しない。** 出すのはファイル名と件数だけ（公開のログに出るため）。

終了コード 0=無い / 1=在る / 2=数えられていない（対照が当たらない・見るものが無い）
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "python"))

import ts_read  # noqa: E402
from logident import CHANNEL_ID  # noqa: E402

#: 21桁の番号。本物は 1 で始まる（文字起こしが数を続けて並べた行に当たらないように）
LONG_ID = re.compile(r"(?<![0-9A-Za-z_-])1\d{20}(?![0-9A-Za-z_-])")

#: 21桁より短い利用者番号も在る。数だけでは動画や投稿の番号と見分けられないので、**欄の名前ごと**見る
KEYED_ID = re.compile(r"viewer_?pk[\"']?\s*[:=]\s*[\"'`]?(\d{17,20})(?!\d)", re.I)

#: 埋め込みの絵（base64）の中の字は、番号ではない
EMBEDDED = re.compile(r"base64,[A-Za-z0-9+/=]+")

#: 視聴者さんのものではない、公開のチャンネル。**足すのは番組として公開しているチャンネルだけ**
OPEN_CHANNELS = {
    "UCCwutAH6ieHNvdyJAfSld7w",  # この島の配信のチャンネル
    "UCkcmg8yBpJk5I1fwu0sabJg",  # docs/shorts.md（SHUNzCHANNEL の番組。作りの参考）
    "UChiMnNxEhE7dWDzn0xaWEVA",  # shorts/requests（作りの参考にした番組）
}

RESIDENT_KEYS = {"icon", "emoji", "days", "on", "home", "linked"}
CHAR_KEYS = {"src", "w", "h"}

#: 作りものの形。くり返し・並び・見本の印
_MADE = re.compile(r"(?:[a-z]\d){6}|0123456789|abcdefghij|zyxwvutsrq|mihon|selftest|fake|TEST", re.I)

SKIP_SUFFIX = {
    ".webp", ".png", ".jpg", ".jpeg", ".gif", ".ico", ".mp3", ".mp4", ".wav", ".ogg", ".m4a",
    ".woff", ".woff2", ".ttf", ".otf", ".zip", ".pdf", ".gz", ".enc",
}


def made_up(value: str) -> bool:
    """作りものの番号か。本物は乱数なので、使う字の種類が多く、並びに決まりが無い。"""
    if value.startswith("UC"):
        return len(set(value[2:])) <= 12 or bool(_MADE.search(value))
    return len(set(value)) <= 5


def ids_in(text: str) -> list:
    """字の中の、作りものでも公開のチャンネルでもない番号。"""
    text = EMBEDDED.sub("", text)
    return [
        v for v in CHANNEL_ID.findall(text) + LONG_ID.findall(text) + KEYED_ID.findall(text)
        if v not in OPEN_CHANNELS and not made_up(v)
    ]


def files(folder: str | None) -> list:
    """見るファイル。`folder` を渡さなければ git に入っているもの全部。"""
    if folder:
        return [p for p in Path(folder).rglob("*") if p.is_file()]
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout
    return [ROOT / p for p in out.decode().split("\0") if p]


def resident_faults(src: str) -> list:
    """名簿（`residents.ts`）に、決めた欄より多くの欄が無いか。"""
    rows = ts_read.objects(ts_read.array_body(src, "RESIDENTS"))
    if not rows:
        return ["1人も読めません"]
    extra = sorted({k for r in rows for k in ts_read.fields(r)} - RESIDENT_KEYS)
    return [f"決めていない欄 {', '.join(extra)}"] if extra else []


def kitchen_faults(data: dict) -> list:
    """台所の取り置きが、絵の id の一覧だけでできているか。"""
    bad = sum(
        1 for v in data.values()
        if not isinstance(v, list) or any(not re.fullmatch(r"[A-Za-z0-9_-]{33}", x) or x.startswith("UC") for x in v)
    )
    return [f"絵の id でないものの入った回 {bad}"] if bad else []


def review_faults(data: dict) -> list:
    """手形の人の欄に、絵の在りかと寸法のほかのものが無いか。"""
    extra = sorted({k for c in (data.get("chars") or {}).values() for k in c} - CHAR_KEYS)
    return [f"決めていない欄 {', '.join(extra)}"] if extra else []


def drill() -> list:
    """**わざと混ぜたもので必ず落ち、作りものと絵の id では落ちないか。**"""
    real_like = "UC" + "Qv7_RbXk2LmZ-9TnYw4JhE"  # この場で作った乱数の形。誰のものでもない
    long_like = "1" + "08364729150483726159"
    shape = "export const RESIDENTS: Resident[] = [\n  { icon: \"a\", days: 1%s },\n];\n"
    cases = [
        ("チャンネルIDに当たる", len(ids_in(f'channel: "{real_like}"')) == 1),
        ("21桁の番号に当たる", len(ids_in(f'"viewerPk": "{long_like}"')) == 1),
        ("短い利用者番号は、欄の名前ごと当たる", len(ids_in(f'"viewerPk": "{long_like[:19]}"')) == 1),
        ("欄の名前の無い19桁（動画の番号など）では落ちない", not ids_in(f"video/{long_like[:19]}")),
        ("作りもの・公開のチャンネル・絵の id では落ちない", not ids_in(
            "UCmihon00000000000000001 UCa1b2c3d4e5f6g7h8i9j0kL UCCwutAH6ieHNvdyJAfSld7w "
            "1kzs_Lm8VmHXkfcW3_7LfssXu2P6sDA47 100000000000000000001")),
        ("埋め込みの絵の中では落ちない", not ids_in(f"data:image/png;base64,AA/{real_like}/BB==")),
        ("名簿に点の欄が戻ると落ちる", bool(resident_faults(shape % ", score: 0.5"))),
        ("名簿がいまの形なら落ちない", not resident_faults(shape % ', on: "01", home: true, linked: true')),
        ("台所がカンマ区切りの字に戻ると落ちる", bool(kitchen_faults({"v": real_like}))),
        ("手形に点の欄が戻ると落ちる", bool(review_faults({"chars": {"a": {"src": "", "score": 1}}}))),
    ]
    for name, ok in cases:
        print(f"  {'ok  ' if ok else 'NG  '} {name}")
    return [name for name, ok in cases if not ok]


def main() -> int:
    ap = argparse.ArgumentParser(description="公開の置き場に、人を指す番号と点が混ざっていないか")
    ap.add_argument("--dir", help="git の代わりに見るフォルダ（書き出したサイト）")
    ap.add_argument("--drill", action="store_true", help="対照だけ")
    a = ap.parse_args()

    print("# 1. 対照")
    if drill():
        print("::error::対照が当たりません。この検査は何も見ていないので、合否を出しません")
        return 2
    if a.drill:
        return 0

    print("# 2. 番号")
    seen, bad = 0, []
    for path in files(a.dir):
        if path.suffix.lower() in SKIP_SUFFIX or not path.is_file():
            continue
        raw = path.read_bytes()
        if b"\0" in raw[:4096]:
            continue
        seen += 1
        n = len(ids_in(raw.decode("utf-8", "replace")))
        if n:
            where = path.relative_to(ROOT) if path.is_absolute() else path
            bad.append(f"{where}: {n}件")
    print(f"  見たファイル {seen}本 / 番号の在るファイル {len(bad)}本")
    if not seen:
        print("::error::見るファイルが1本もありません")
        return 2

    if not a.dir:
        print("# 3. 欄")
        for rel, read, faults in (
            ("site/content/residents.ts", str, resident_faults),
            ("python/data/kitchen_residents.json", json.loads, kitchen_faults),
            ("public/review/manifest.json", json.loads, review_faults),
        ):
            got = faults(read((ROOT / rel).read_text(encoding="utf-8")))
            print(f"  {'NG  ' if got else 'ok  '} {rel}")
            bad += [f"{rel}: {x}" for x in got]

    for line in bad:
        print(f"::error::公開の置き場に置かない決めのものが在ります（0149） — {line}")
    print("在りました" if bad else "ぜんぶ通った")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
