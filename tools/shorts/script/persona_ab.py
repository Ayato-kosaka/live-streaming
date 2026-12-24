#!/usr/bin/env python3
"""**題の頭の肩書きの言い方を、1本ごとに順番に替える（A/B テスト）。** 帳面 F-119・2026-12-21 #1403 の返事 7922191472。

    python3 tools/shorts/script/persona_ab.py next        # 次の回に割り当てる言い方（台帳 posted.json の順番から）
    python3 tools/shorts/script/persona_ab.py list        # 言い方の候補と、台帳で何本ずつ出たか
    python3 tools/shorts/script/persona_ab.py card "<題>" [id]   # 題の札（1段目に名乗り、2段目に題）と YouTube の題（名乗り＋題）
    python3 tools/shorts/script/persona_ab.py of "<YouTube の題>"   # その題がどの言い方で始まるか

あやと「脱サラして海外を旅してるとかって入れるといい」「ここはABテストで良い文言を探りたい」。
肩書きは外さない（F-119）。YouTube Studio の題の「テストと比較」（A/B テスト）は、長い動画には題の欄の下にボタンが出るが、
ショートではボタンが隠れていて使えない（2026-12-21 に EC2 の Chrome で、同じチャンネルのショートとライブアーカイブの編集画面を並べて確かめた）。
なので1本ごとに言い方を順番に替え、7日の数字（`tools/shorts/metrics/shorts_metrics.py by-head`）で比べる。

- 候補は `persona_ab.json`（3つまで）。足す・替えるのは、あやとの言葉があるときだけ
- **置く場所は、題の札の1段目と YouTube の題の頭**（2026-12-24、#1985・帳面 F-124）。題は出来事から始まる短い字にし、名乗りを文に
  入れない。声は題から読む（最初の3秒を題に使う）。`card` が spec の `head`・`title_card` と YouTube の題を組む
- `brief.py writer` が `next` の言い方を作文者の1枚に書く（作文者は題に入れない）。spec の `head` に id を書く
- `lint.py` の T-HEAD は、題の札が spec の `head` の言い方で始まっているか、T-READ は1行目が札の題（名乗りの後ろ）と同じかを見る
- `post.py` は、出した題の言い方を台帳の記録の `head` に残す（題の字から読む。割り当てと違えば、出した字のほうが正）

割り当ては**台帳の順番**: いちばん新しい「言い方の付いた YouTube の記録」の次の候補。まだ1本も無ければ先頭。
週にまとめて書くときは、同じ言い方が続かないよう `brief.py writer --head <id>` で回す（台帳は出した後にしか増えないため）。
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CONF = HERE / "persona_ab.json"
LEDGER = ROOT / "tools" / "shorts" / "post" / "posted.json"
FLAG = re.compile(r"[\U0001F1E6-\U0001F1FF]{2}")
NOISE = re.compile(r"^[\W_]+")
TAIL = re.compile(r"[\W_]+$")
JOIN = "｜"   # YouTube の題で、名乗りと題のあいだに置く字


def load(path: Path | None = None) -> dict:
    d = json.loads((path or CONF).read_text(encoding="utf-8"))
    hs = d.get("heads")
    if not (isinstance(hs, list) and 1 <= len(hs) <= 3):
        raise ValueError("persona_ab.json の heads は1〜3個")
    ids = [h.get("id") for h in hs]
    if len(set(ids)) != len(ids) or not all(isinstance(i, str) and i for i in ids):
        raise ValueError("persona_ab.json の heads の id が空か重なっている")
    for h in hs:
        if not (h.get("head") and h.get("match") and re.match(h["match"], h["head"])):
            raise ValueError(f"persona_ab.json の {h.get('id')}: head が match に合わない")
    return d


def heads(conf: dict | None = None) -> list:
    return (conf or load())["heads"]


def by_id(hid: str | None, conf: dict | None = None) -> dict | None:
    return next((h for h in heads(conf) if h["id"] == hid), None)


def bare(title: str) -> str:
    """国旗・頭の記号・改行を外した題（lint.py の title_head と同じ読みかた）。"""
    return NOISE.sub("", FLAG.sub("", title or "").replace("\n", ""))


def split_card(card: str, conf: dict | None = None) -> tuple:
    """題の札の字を（1段目の名乗り, 題）に分ける。1段目が名乗りの言い方だけでなければ（None, 札の字のまま）。

    2026-12-24（#1985、帳面 F-124）から、名乗りは題の文に入れず札の1段目に小さく置き、声は題から読む（最初の3秒を題に使う）。
    「脱サラ海外旅ライバーが…」と題の文に入れた前の形は、分けずにそのまま返す。"""
    first, sep, rest = (card or "").partition("\n")
    name = TAIL.sub("", bare(first))
    if sep and rest.strip() and any(re.fullmatch(h["match"], name) for h in heads(conf)):
        return name, rest
    return None, card or ""


def card(h: dict, title: str) -> str:
    """題の札（spec の title_card）: 1段目に名乗り、2段目から題。"""
    return f"{h['head']}\n{title}"


def yt_title(h: dict, title: str) -> str:
    """YouTube に付ける題: 名乗り＋題。`of` が台帳の head を読めるよう、名乗りで始める。"""
    return f"{h['head']}{JOIN}{title}"


def starts(title: str, h: dict) -> bool:
    return bool(re.match(h["match"], bare(title)))


def of(title: str, conf: dict | None = None) -> str | None:
    """題がどの言い方で始まるか（id）。どれでもなければ None。"""
    return next((h["id"] for h in heads(conf) if starts(title, h)), None)


def pattern(conf: dict | None = None) -> str:
    """候補の言い方のどれか（lint.py の名乗りの正規表現に足す）。"""
    return "|".join(f"(?:{h['match']})" for h in heads(conf))


def ledger_rows(path: Path | None = None) -> list:
    p = path or LEDGER
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else []


def posted_heads(rows: list) -> list:
    """台帳の YouTube の記録（閉じた dropped は除く）のうち、言い方の付いたもの。台帳の順。"""
    return [r for r in rows if r.get("place") == "youtube" and r.get("state") != "dropped" and r.get("head")]


def next_head(rows: list | None = None, conf: dict | None = None) -> dict:
    """台帳の順番で、いちばん新しい言い方の次の候補。まだ無ければ先頭。知らない id なら先頭。"""
    hs = heads(conf)
    done = posted_heads(ledger_rows() if rows is None else rows)
    if not done:
        return hs[0]
    ids = [h["id"] for h in hs]
    last = done[-1]["head"]
    return hs[(ids.index(last) + 1) % len(hs)] if last in ids else hs[0]


def counts(rows: list | None = None, conf: dict | None = None) -> dict:
    done = posted_heads(ledger_rows() if rows is None else rows)
    out = {h["id"]: 0 for h in heads(conf)}
    for r in done:
        out[r["head"]] = out.get(r["head"], 0) + 1
    return out


def brief_line(h: dict) -> str:
    """作文者の1枚の「題」の終わりに足す、この回の名乗り（字は短く。題の型の節は1,000字まで）。"""
    return (f"**この回の名乗り（A/B テスト・{h['id']}）:** 「{h['head']}」。題の字にも原稿の1行目にも入れない"
            f"（題の札の1段目と、YouTube の題の頭に、まとめ役が付ける）")


def main(argv: list | None = None) -> int:
    a = list(sys.argv[1:] if argv is None else argv)
    cmd = a[0] if a else "next"
    if cmd == "next":
        h = next_head()
        print(f"{h['id']}\t{h['head']}")
        return 0
    if cmd == "list":
        c = counts()
        for h in heads():
            print(f"{h['id']}\t{c.get(h['id'], 0)}本\t{h['head']}")
        return 0
    if cmd == "card" and len(a) in (2, 3):
        h = by_id(a[2]) if len(a) == 3 else next_head()
        if h is None:
            print(f"言い方の候補に無い id: {a[2]}", file=sys.stderr)
            return 2
        print(json.dumps({"head": h["id"], "title_card": card(h, a[1]), "youtube_title": yt_title(h, a[1])}, ensure_ascii=False))
        return 0
    if cmd == "of" and len(a) == 2:
        print(of(a[1]) or "（どの言い方でも始まらない）")
        return 0
    print(__doc__.split("\n\n")[1], file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
