"""YouTube の Cookie の写しに、**ログインの印が残っているか**だけを数える（#1811）。

    python3 tools/shorts/ingest/cookie_check.py /tmp/clip_cookies.txt

**値は1字も出さない。** 出すのは「ログインの印が何種類あるか」と「いちばん早く切れる日付」だけ。
このリポジトリは公開で、Actions のログも誰でも読める。

**なぜ要るか。** 2026-12-10 の夜から、ショートの取り込み・配信の字幕・切り抜きが、Cookie を
渡しているのに9つの口とも「Sign in to confirm you're not a bot」で断られた。Secret の行数は
28 行（12-10 に通った回）から 20 行（12-12 以降）に減っていた。毎晩の取り込みは最後の step で
Secret を書き戻す（`schedule_fetch_chat.yml` の `cookies/update@v3`）ので、YouTube の側で
ログインが切れると、**ログアウトした Cookie がそのまま書き戻され、以後は全部の口が門前払いになる。**
そのときのログには「Cookie あり（20 行）」としか出ないので、Cookie が生きているのか死んでいるのかが
読めなかった。ここで印の数を出せば、ログの1行で分かる。

終了コードはいつも 0（取り込みの形は変えない）。印が欠けているとき（10種類のうち6つ未満）は
`::warning::` を出して、GitHub の run の要約の頭に出す。

    python3 tools/shorts/ingest/cookie_check.py --strict ~/.cache/yt-dlp/youtube/cookies.txt

**`--strict` のときだけ、印が欠けていれば終了コード 1。** 毎晩の取り込みが Secret を書き戻す前の関所
（`schedule_fetch_chat.yml`）。欠けた Cookie を書き戻すと、取り直した Secret まで壊れて、以後は全部の口が
ボット確認になる（2026-12-10 がそれ）。欠けていれば書き戻さず、Secret は前のまま残す。
"""
from __future__ import annotations

import sys
import time
from pathlib import Path

# YouTube にログインしている Cookie が持つ名前（Google のアカウントの印）。値は読まない
LOGIN_NAMES = ("LOGIN_INFO", "SID", "HSID", "SSID", "APISID", "SAPISID",
               "__Secure-1PSID", "__Secure-3PSID", "__Secure-1PAPISID", "__Secure-3PAPISID")
# yt-dlp が認証のヘッダ（SAPISIDHASH）を作るのに使う印。数は出すが、これだけでは決めない
AUTH_NAMES = ("SAPISID", "__Secure-1PAPISID", "__Secure-3PAPISID")
# **ログインの印が、これより少なければ「欠けている」と言う。** 書き出したばかりの Cookie は10種類とも持つ。
# 2026-12-16 の Secret は、行が 28 → 20 とちょうど8行減り、10種類のうち2種類（認証の印は1つ）しか
# 残っていなかった。それでも9つの口が全部ボット確認で断られた。YouTube がログインを切ると、
# 消す Set-Cookie が来た印から消え、毎晩の書き戻しがその形を Secret に残す。どの2つが残るかは
# 決まっていないので、名前ではなく数で見る
MIN_OK = 6


def scan(text: str) -> tuple[set[str], int | None, int]:
    """(見つかったログインの印の名前, そのうちいちばん早い期限の epoch 秒, youtube の行数)。"""
    found: set[str] = set()
    soonest: int | None = None
    yt = 0
    for line in text.splitlines():
        if line.startswith("#HttpOnly_"):
            line = line[len("#HttpOnly_"):]
        elif not line.strip() or line.startswith("#"):
            continue
        cols = line.split("\t")
        if len(cols) < 7:
            continue
        domain, name = cols[0], cols[5]
        if "youtube.com" not in domain:
            continue
        yt += 1
        if name in LOGIN_NAMES:
            found.add(name)
            try:
                exp = int(float(cols[4]))
            except ValueError:
                exp = 0
            if exp > 0 and (soonest is None or exp < soonest):
                soonest = exp
    return found, soonest, yt


def report(path: Path, now: float | None = None) -> tuple[str, bool]:
    """(ログに出す1行, ログインの印があるか)。"""
    if not path.exists():
        return "Cookie の写しが無い", False
    found, soonest, yt = scan(path.read_text(encoding="utf-8", errors="replace"))
    now = time.time() if now is None else now
    head = (f"Cookie のログインの印: {len(found)}/{len(LOGIN_NAMES)} 種類・"
            f"うち yt-dlp が認証に使う印 {len(found & set(AUTH_NAMES))}/{len(AUTH_NAMES)}（youtube.com の行 {yt}）")
    if len(found) < MIN_OK:
        return head + ("。ログインの印が欠けている——YouTube がログインを切った Cookie が書き戻された見込み。"
                       "取り直しが要る（docs/shorts.md 5章）"), False
    when = time.strftime("%Y-%m-%d", time.gmtime(soonest)) if soonest else "期限なし"
    stale = " ※もう切れている" if soonest and soonest < now else ""
    return f"{head}。いちばん早い期限 {when}{stale}", True


def main(argv: list[str]) -> int:
    strict = "--strict" in argv
    args = [a for a in argv[1:] if a != "--strict"]
    if len(args) != 1:
        print(__doc__.splitlines()[0])
        return 2
    line, ok = report(Path(args[0]))
    print(line)
    if not ok:
        print(f"::warning title=YouTube の Cookie::{line}")
    return 1 if strict and not ok else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
