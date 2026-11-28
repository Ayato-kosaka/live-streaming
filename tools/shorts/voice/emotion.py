#!/usr/bin/env python3
"""ナレーションの感情の印（Fish Audio の `[excited]` など）の一覧と、声に渡す字の関所（帳面 F-107）。

    python3 tools/shorts/voice/emotion.py check <lines_in.json>     # 印の無い行・知らない印の行を並べる（あれば 1）
    python3 tools/shorts/voice/emotion.py apply <lines_in.json>     # 行の emotion の欄から tts_text の頭に印を書く（書き換える）
    python3 tools/shorts/voice/emotion.py list                       # 知っている印

あやと（2026-11-29、#1467。クリスマスマーケットの回で、印なしの v6 と印つきの v6emo を聞き比べて）:
「感情つきの方が断然良いですね。次回からこれになるように永続化してください」。

## 決まり

- 声に渡す字（`tts_text`）の**頭に、その行の気持ちの印を1つ**書く（`[surprised]めちゃくちゃアルコールの匂いする！`）。
  字幕（`caption`）には書かない。担当は行ごとの気持ちを `emotion` の欄に書き、`apply` で頭に写す
- 頭の印は、下の `EMOTIONS`（基本・応用の気持ち）か `TONES`（語気）のどれか。字の途中の印も、全部この一覧に在るものだけ
- 印を付けない理由がある行は `"no_emotion": "<訳>"`（訳の空は通さない）。本人の声の行（`orig_voice`）は声を作らないので、そもそも並ばない
- `fish_web.py gen` は、この関所に1行でも当たれば**1文も作らずに止まる**（`GATES["emotion_tag"]`）。
  `collect.py` は、印の名前を聞き取った行を合格にしない（`GATES["tag_read"]`）

## 一覧の出どころ

https://docs.fish.audio/api-reference/emotion-reference （2026-11-28 に写した）。いまの声のモデル Fish Audio S2.1 Pro
（S2 の系統）は角括弧の印で、日本語を含む13言語に効く。文の頭に置くのが効く（https://docs.fish.audio/developer-guide/core-features/emotions ）。
S2 の系統は一覧の外の言い回しも受け付けるが、ここでは公式の一覧に在るものだけを通す（打ち間違いが字として読まれるのを止めるため）。
印の字も 1回に使うクレジットに数える（UTF-8 のバイト数。`[excited]` で 9）。
"""
from __future__ import annotations

import json
import re
import sys

# 機械の関所の名前。帳面の当てる場所が `voice:<名前>` で名指す（`tools/shorts/feedback/ledger.py --check` がこの鍵を引く）
GATES = {
    "emotion_tag": "声を作る前: tts_text の頭に Fish の感情の印が無い行・知らない印の行があれば、1文も作らずに止める（帳面 F-107）",
    "tag_read": "聞き取り直し: 印の名前を読み上げた行は合格にしない（帳面 F-107）",
}

EMOTIONS = (
    # 基本（24）
    "happy", "sad", "angry", "excited", "calm", "nervous", "confident", "surprised", "satisfied", "delighted",
    "scared", "worried", "upset", "frustrated", "depressed", "empathetic", "embarrassed", "disgusted", "moved",
    "proud", "relaxed", "grateful", "curious", "sarcastic",
    # 応用（25）
    "disdainful", "unhappy", "anxious", "hysterical", "indifferent", "uncertain", "doubtful", "confused",
    "disappointed", "regretful", "guilty", "ashamed", "jealous", "envious", "hopeful", "optimistic", "pessimistic",
    "nostalgic", "lonely", "bored", "contemptuous", "sympathetic", "compassionate", "determined", "resigned",
)
TONES = ("in a hurry tone", "shouting", "screaming", "whispering", "soft tone", "emphasis")
SOUNDS = ("laughing", "chuckling", "sobbing", "crying loudly", "sighing", "groaning", "panting", "gasping",
          "yawning", "snoring", "clear throat", "audience laughing", "background laughter", "crowd laughing",
          "break", "long-break")
HEAD_OK = frozenset(EMOTIONS) | frozenset(TONES)        # 行の頭に置いてよい（気持ちを決める）印
KNOWN = HEAD_OK | frozenset(SOUNDS)                      # 字の途中に置いてよい印

TAG = re.compile(r"\[([^\[\]]*)\]")
HEAD = re.compile(r"^\s*\[([^\[\]]*)\]")


def tags_in(text: str) -> list[str]:
    return [m.strip() for m in TAG.findall(text or "")]


def head_tag(text: str) -> str | None:
    m = HEAD.match(text or "")
    return m.group(1).strip() if m else None


def strip_tags(text: str) -> str:
    """印を除いた字（聞き取りと比べる・字幕と比べるのはこちら）"""
    return TAG.sub("", text or "").strip()


def problems(line: dict) -> list[str]:
    """1行が関所に当たる理由（空なら通る）"""
    t = line.get("tts_text") or ""
    out = [f"知らない印 [{x}]" for x in tags_in(t) if x.lower() != x or x not in KNOWN]
    if "[" in strip_tags(t) or "]" in strip_tags(t):
        out.append("閉じていない角括弧")
    skip = line.get("no_emotion")
    if skip is not None and not str(skip).strip():
        out.append("no_emotion の訳が空")
    h = head_tag(t)
    if skip is None:
        if h is None:
            out.append("頭に感情の印が無い（印を付けないなら no_emotion に訳を書く）")
        elif h not in HEAD_OK:
            out.append(f"頭の印 [{h}] は気持ちの印ではない（基本・応用の気持ちか語気）")
        emo = line.get("emotion")
        if emo and h is not None and emo != h:
            out.append(f"emotion の欄 {emo} と頭の印 [{h}] が違う（apply で写し直す）")
    if any(x in KNOWN for x in tags_in(line.get("caption") or "")):
        out.append("字幕（caption）に印がある")
    return out


def check_lines(lines: list) -> list[tuple[str, str]]:
    """（key, 理由）の並び。lines_in の形（key・tts_text・caption）"""
    return [(ln.get("key", "?"), why) for ln in lines for why in problems(ln)]


def apply(lines: list) -> list:
    """emotion の欄を tts_text の頭に写す（前の頭の印は置き換える）。no_emotion の行は触らない"""
    out = []
    for ln in lines:
        ln = dict(ln)
        emo = (ln.get("emotion") or "").strip()
        if emo and ln.get("no_emotion") is None:
            body = HEAD.sub("", ln.get("tts_text") or "", count=1) if head_tag(ln.get("tts_text") or "") else ln.get("tts_text") or ""
            ln["tts_text"] = f"[{emo}]{body}"
            ln["bytes"] = len(ln["tts_text"].encode("utf-8"))
        out.append(ln)
    return out


WORD = re.compile(r"[a-z]+")


def read_aloud(sent: str, heard: str | None) -> list[str]:
    """送った字の印のうち、聞き取りに名前が出たもの（英字で聞き取られた印の語）。字幕に無い英字の語だけを数える"""
    if not heard:
        return []
    got = set(WORD.findall(heard.lower()))
    plain = set(WORD.findall(strip_tags(sent).lower()))
    return [tg for tg in tags_in(sent) if (set(WORD.findall(tg.lower())) - {"a", "in", "tone"}) & (got - plain)]


def main(argv: list[str]) -> int:
    if not argv or argv[0] not in ("check", "apply", "list"):
        print(__doc__.split("\n\n")[0])
        return 2
    if argv[0] == "list":
        print("頭に置ける: " + " ".join(sorted(HEAD_OK)))
        print("途中だけ: " + " ".join(SOUNDS))
        return 0
    path = argv[1]
    lines = json.load(open(path, encoding="utf-8"))
    if argv[0] == "apply":
        lines = apply(lines)
        open(path, "w", encoding="utf-8").write(json.dumps(lines, ensure_ascii=False, indent=1) + "\n")
    bad = check_lines(lines)
    for k, why in bad:
        print(f"✕ {k}: {why}")
    if not lines:
        print("✕ 行が無い")
        return 2
    print(f"{'○' if not bad else '✕'} {len(lines)}行・当たった {len(bad)}件")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
