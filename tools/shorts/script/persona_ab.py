#!/usr/bin/env python3
"""**題の入り方の2案を、1本おきに出して比べる（A/B テスト）。** 帳面 F-119・決定の記録 0147（#2017）。

    python3 tools/shorts/script/persona_ab.py next        # 次の回に割り当てる言い方（台帳 posted.json の順番から）
    python3 tools/shorts/script/persona_ab.py list        # 言い方の候補と、台帳で何本ずつ出たか
    python3 tools/shorts/script/persona_ab.py of "<題>"   # その題がどの言い方で始まるか

あやと「脱サラして海外を旅してるとかって入れるといい」「ここはABテストで良い文言を探りたい」。
YouTube Studio の題の「テストと比較」（A/B テスト）は、長い動画には題の欄の下にボタンが出るが、
ショートではボタンが隠れていて使えない（2026-12-21 に EC2 の Chrome で、同じチャンネルのショートとライブアーカイブの編集画面を並べて確かめた）。
なので1本おきに替え、14本ずつ揃ったら「飛ばさずに見続けた人の割合」（公開24時間）で決める（`tools/shorts/metrics/shorts_metrics.py by-head`）。

- **2026-12-30 に比べを止めた**（あやとが名乗りを外してよいと答えた。帳面 F-143）。いまは1案だけで、題は名乗りなし・シリーズ名は投稿の題の後ろ（`place` が `tail`）
- 次に比べるときも一度に1つ・候補は2つ。4週・14本ずつで決めるまで、足さない・替えない
- 終わった言い方は `retired`。新しい回には割り当てず、過去の題の検査だけが読む
- `brief.py writer` が `next` の言い方を作文者の1枚に書く。3案ともその言い方で始め、spec の `head` に id を書く
- `lint.py` の T-HEAD は、spec の `head` の言い方で始まっているかを見る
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


def load(path: Path | None = None) -> dict:
    d = json.loads((path or CONF).read_text(encoding="utf-8"))
    hs = d.get("heads")
    if not (isinstance(hs, list) and 1 <= len(hs) <= 2):
        raise ValueError("persona_ab.json の heads は1〜2個（比べるのは一度に1つ・2案まで。決定の記録 0147）")
    hs = hs + (d.get("retired") or [])
    ids = [h.get("id") for h in hs]
    if len(set(ids)) != len(ids) or not all(isinstance(i, str) and i for i in ids):
        raise ValueError("persona_ab.json の heads の id が空か重なっている")
    for h in hs:
        if not (h.get("head") and h.get("match") and re.match(h["match"], h["head"])):
            raise ValueError(f"persona_ab.json の {h.get('id')}: head が match に合わない")
    return d


def heads(conf: dict | None = None) -> list:
    return (conf or load())["heads"]


def known(conf: dict | None = None) -> list:
    """いま比べている案と、終わった言い方（過去の題・spec を読むとき）。"""
    c = conf or load()
    return c["heads"] + (c.get("retired") or [])


def by_id(hid: str | None, conf: dict | None = None) -> dict | None:
    return next((h for h in known(conf) if h["id"] == hid), None)


def bare(title: str) -> str:
    """国旗・頭の記号・改行を外した題（lint.py の title_head と同じ読みかた）。"""
    return NOISE.sub("", FLAG.sub("", title or "").replace("\n", ""))


def tail(h: dict | None) -> bool:
    """題の頭ではなく、投稿の題の後ろに「｜」で続ける案（シリーズ名。帳面 F-143）か。"""
    return (h or {}).get("place") == "tail"


def name_first(conf: dict | None = None) -> bool:
    """いまの決まりが、題を名乗りで始めるものか（後ろに続ける案になったら False）。"""
    return not any(tail(h) for h in heads(conf))


def starts(title: str, h: dict) -> bool:
    """その言い方の題か（ふつうは頭、tail の案は「｜」の後ろの終わり）。"""
    t = bare(title)
    return bool(re.search(rf"[｜|]\s*(?:{h['match']})\s*$", t) if tail(h) else re.match(h["match"], t))


def of(title: str, conf: dict | None = None) -> str | None:
    """題がどの言い方で始まるか（id）。どれでもなければ None。"""
    return next((h["id"] for h in known(conf) if starts(title, h)), None)


def wish(title: str, conf: dict | None = None) -> bool:
    """願いから入る題（「…やりたいこと｜○○したい！」）か。結果も場所も題では言わず、2行目までに渡す（決定の記録 0147）。"""
    return (by_id(of(title, conf), conf) or {}).get("entry") == "wish"


def pattern(conf: dict | None = None) -> str:
    """知っている言い方のどれか（lint.py の名乗りの正規表現に足す）。"""
    return "|".join(f"(?:{h['match']})" for h in known(conf) if not tail(h))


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
    """作文者の1枚の「題の型」の終わりに足す、この回の言い方（字は短く。題の型の節は1,000字まで）。"""
    if tail(h):
        return (f"**題の頭に名乗りを置かない**（{h['id']}）。3案とも、したこと・起きたことから始める。シリーズ名「{h['head']}」は投稿の題の後ろに"
                f"「｜」で続けるだけで、3案・題の札・原稿には書かない（読み上げない）。spec の `head` は `\"{h['id']}\"`。投稿の題の例: {h['example']}")
    form = f"{h['form']}。" if h.get("form") else ""
    return (f"**この回の肩書き（A/B テスト・{h['id']}）:** 3案とも題の頭を「{h['head']}」で始める。{form}"
            f"上の型の雛形と食い違えば、こちらに合わせる。spec の `head` は `\"{h['id']}\"`。例: {h['example']}")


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
    if cmd == "of" and len(a) == 2:
        print(of(a[1]) or "（どの言い方でも始まらない）")
        return 0
    print(__doc__.split("\n\n")[1], file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
