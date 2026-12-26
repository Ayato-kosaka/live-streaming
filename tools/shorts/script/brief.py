#!/usr/bin/env python3
"""**作文者と批評役に渡す「1枚」を作る。** 帳面・参考・7.4 節・配信の書き起こしを、担当が自分で全部読みに行かないように。

    # 作文者へ（書く前）: 30行の1枚（references/writer_sheet.md）＋題の型＋見本（writer_pairs.md）＋その回の材料。上限を数え、越えたら止まる
    python3 tools/shorts/script/brief.py writer --video A_cJ9CNM0G8 --video ir-qwKKlr2k \\
        --range A_cJ9CNM0G8@0:00:00-0:45:00 --range ir-qwKKlr2k@0:00:00-0:20:00 --about "誰に向けてか・基本線" -o <scratch>/brief_writer.md
    #   材料が 8,000字を越えるときは --spec <spec.json> か --plan <plan.md>（書いた時刻の前後30秒だけに切る）

    # 何も知らない視聴者役へ（題の札・原稿の行・画の短い説明だけ）／事実の確かめ役へ（原稿の行と根拠の時刻の字幕）
    python3 tools/shorts/script/brief.py viewer shorts/videos/<回>/p3/script.txt -o <scratch>/viewer.md
    python3 tools/shorts/script/brief.py fact shorts/videos/<回>/p3/script.txt --video <id> -o <scratch>/fact.md

    # 見せる前の読み手2人へ（題と原稿の行だけ。ふだんは readers.py が、この1枚を組んで2人に渡し、返事を並べる）
    python3 tools/shorts/script/brief.py reader shorts/videos/<回>/p3/script.txt -o <scratch>/reader.md

    # 批評役へ（関所）: 雛形（references/critic_prompt.md）に、同じ約束のカード・原稿の表・lint の結果・参考の拍・配信の字幕を差し込む
    python3 tools/shorts/script/brief.py critic shorts/videos/TDArug_te90/p1/script.txt --ref vJo \\
        --video TDArug_te90 --about "…" -o <scratch>/critic_prompt.md     # --range を省くと、spec の why・src の時刻の前後30秒
    # 回をまたぐ原稿は --video を回の数だけ（spec の why・src の「videoId H:MM:SS」から回ごとに切る）。前日の回の写しは
    # --extra <videoId>=<道>（その回のチャットで伏せる）

    # 本編集の担当へ: 雛形（references/editor_prompt.md）に、原稿の表・素材の表・帳面の画・音・投稿の項目・企画の節の地図を差し込む
    python3 tools/shorts/script/brief.py edit --episode shorts/videos/france-2025 --pattern A \\
        --about "…" --scratch <scratch> -o <scratch>/brief_edit.md
    python3 tools/shorts/script/brief.py edit --episode … --voice-lines shorts/videos/<回>/p1/voice_lines_A.json   # 声に渡す字の雛形

終了コード 0=書けた / 2=原稿・配信の書き起こし・参考の節が見つからない・spec の形が違う（rows が無い・行の数が違う）
（edit は、雛形の呼び出しが道具と食い違うときも）。

## 作文者の1枚は、固定の頼む文＋見本＋材料だけ（2026-11-26 #1457、帳面 F-101）

前は帳面からカード48枚・方針・書く形・当て表を毎回組み、⑥の1枚は 162,225字だった（カード 60,241・書く形 28,738・材料 46,026）。
指摘が1つ増えるたびに1枚が勝手に長くなり、作文者は当て表を埋めることに力を使って、目的（何も知らない人がストレスなく続きを見たくなる1分）が埋もれた。
いまは**頼む文 6,000字・題の型 1,000字・見本 3,000字・材料 8,000字・合わせて 2万字**を道具が数え、1つでも越えたら渡さない（どこが何字かを出して止まる）。
題の型（2026-12-21、帳面 F-122）は `references/title_study_2026-12.md` の「バズる題の型3つ」の節で、無いうちは帳面 F-122 の決まり。同じ見出しが2つあれば後ろ（追記の節）。
題の型の終わりに、この回の肩書きの言い方を1行足す（帳面 F-119 の A/B テスト。台帳 posted.json の順番で次の候補、`--head` で名指し。`persona_ab.py`）。
頼む文と見本はリポジトリの固定のファイルで、変えるときはチケットで（前後はコミットに残る）。帳面は記録で、1枚に写さない。
材料は使う区間の字幕だけ（チャットの本文は入れない。読み上げた書き込みは伏せる。F-048）。

## 批評役の1枚（前の関所。2026-11-26 から流れでは使わず、視聴者役と事実の確かめ役に分けた）

帳面の原稿の段の項目を**全部の ID で**カードにする。批評役は当てた ID を全部 `checked` に並べ、欠けたら `critic_gate.py` が ✕ にする。
いま見ている原稿の行を引いている直しの例だけは、伏せる（例との一致で落とす・通すのを避ける。`quotes_script`）。
`--video` で配信の字幕を入れる（#1014、帳面 F-047。作文者が根拠に挙げた時刻の前後30秒か `--range`。行の中の言った秒の印は外す）。

**帳面が増えても伸びにくい形にしてある**（2026-12-22、帳面 F-085）。前は全部の項目を決まりと直しの全文で入れ、教会の回で 49,983字
（上限 50,000字の17字手前）・クリスマスマーケットの回は 54,331字で作れず、帳面に1項目足すたびに CI が赤になった（#1922・#1927）。
いまは、決まりの全文は残し、直しの例は1項目1つ・画・音・投稿と当てる場所に批評役も書く段も無い項目は見出しの1行・
決まりがほかの項目へ移った項目は1行・「あやとの目で直す」の例は種類ごとに1つ（直した・残した）。項目を1つ足して伸びるのは、
その題と決まりと最初の例の字だけ。上限は上げない。
画が「確認中」の行（1次の原稿）には【画は確認中】の印を付ける（`critic_gate.py` が F-014 の当たりを △ にする。その回に無い画を当てにした行は ✕）。

## 字幕の中の、本人が読み上げた書き込み

作文者・批評役の字幕からは、本人が読み上げた視聴者さんの書き込みを〔コメントの読み上げ〕に伏せる（帳面 F-048）。
字を畳んで比べ、6字から当てる。かな ↔ 漢字・長音・句読点・絵文字の名前の違いは、合いかたの度合いで吸う。
書き込みから読み上げまでの近さ（短い書き込みは −10〜80秒・長い書き込みは −20〜120秒）で当て、本人が先に言った字は伏せない
（窓と下限を測った数は `mask_read` の上）。6字に満たない書き込みと、頭だけ読んだ書き込み（2/3 以上）は、**本人がふだん口にしない字**
（この回のほかの所で本人が言わず、本人のほかの回の字幕の1%以下にしか出ない字）のときだけ、4字から当てる（2026-11-12、
マトカ渓谷の回の 1:38:00 で、5字の書き込みと7字の書き込みの頭4字が C 案の原稿に入った。相づち・反応は伏せない）。

**spec に `rows` が無い・行の数が原稿と違うときは、作らずに止まる**（`lint.build` が止める）。滝の回 p1 は spec が `lines` の鍵で書かれていて、
批評役の1枚の画の列が空のまま回っていた。

## 本編集の担当の1枚（edit）

フランス周遊 A の本編集の担当（2026-10-21）は、最初の5分で手引きと道具のソースを読み、文脈が 7万 → 21万トークンに膨らんだ。
以後の約200回の呼び出しが毎回それを読み直した（キャッシュ読みの約4割）。使いかたが1か所に無かったから、ソースを読んだ。
1枚には、その回の原稿（行・秒・素材の時刻・画）・企画の取り込みの表・帳面の画・音・投稿（と題の札）の項目・企画の節の
どこを読むかの地図・道具の呼び出しの形（雛形）を入れる。**検査（`check.py`）が落とす項目は名前だけ**にする。
雛形に書いた道具と引数が今の道具に在るかを毎回見て、無ければ作らない（古い呼び出しを渡すと、担当はソースを読みに行く）。
**視聴者役が通した原稿だけを本編集へ**（2026-11-27、帳面 F-100。`viewer_pass`）: 原稿の隣に、今の原稿の指紋つきの視聴者役の返事
（`critic_viewer.py --keep` が置く `viewer*.txt`）が無い・✕ が残るなら、1枚を作らない。
"""
from __future__ import annotations

import argparse
import bisect
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
from difflib import SequenceMatcher
from itertools import pairwise
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
REFS = ROOT / ".claude/skills/viral-shorts-creator/references"
BEATS = REFS / "reference_beats.md"
CRITIC_TMPL = REFS / "critic_prompt.md"
WRITER_TMPL = REFS / "writer_sheet.md"        # 原稿を書く人が毎回読む30行（#2017・決定の記録 0147）
WRITER_TMPL_BASE = REFS / "writer_prompt.md"  # 前の作り方（--method base-2026-12）の回に渡す、前の頼む文
BASE_METHOD = "base-2026-12"
SHEET_LINES = 30                              # 30行の1枚の、字の入った行の上限
EDIT_TMPL = REFS / "editor_prompt.md"
STREAMS = ROOT / "streams"
WORK = ROOT / "shorts/.work"
sys.path.insert(0, str(ROOT / "tools/shorts/feedback"))
sys.path.insert(0, str(HERE))
import critic_viewer as viewer_mod  # noqa: E402
import ledger as ledger_mod  # noqa: E402
import lint as lint_mod  # noqa: E402
import persona_ab  # noqa: E402
sys.path.insert(0, str(ROOT / "python"))
import stream_text  # noqa: E402  字幕の行の中の、言った秒の印（‹h:mm:ss›）

CPS = 6.8      # 上限の倍率 1.4 で読んだ毎秒の字（`script_writing.md` 6・`storyboard.py`）
GAP = 0.3      # 行の間（秒）
CARD = 4.0     # 題の札を消す秒（帳面 F-015）
# あやとが書いた字・決めた字（spec の why）。関所はこの行を落とす理由にしない（`script_writing.md` 7.3。まとめ役が裁く）
# 「あやと #1187 の題」「あやと #1187 の骨」と issue の番号を挟む形も同じ（2026-11-13、パソコン p2 の題の行に付かなかった）。
# 「あやとの言葉 #976 を言い換えた」は、こちらが言い換えた字なので付けない
AYATO = re.compile(r"あやと(?:\s*#\d+\s*)?の(題|骨|書き足し|字|添削)|あやと\s*#\d+\s*「")
TIME = re.compile(r"^\[(\d+):(\d\d):(\d\d)\]\s*(.*)$")


# ---------- 約束のカード ----------

def _norm(s: str) -> str:
    return re.sub(r"[\s「」『』（）()…、。！？!?・ー〜,，【】]", "", s)


def quotes_script(example: str, lines: list, k: int = 8) -> bool:
    """例が、いま見る原稿の行を k 字以上そのまま引いているか。"""
    ex = _norm(example)
    for ln in lines:
        n = _norm(ln)
        if any(n[i:i + k] in ex for i in range(0, max(1, len(n) - k + 1))) and len(n) >= k:
            return True
    return False


def flat(s: str) -> str:
    """欄の字を1段落に（改行と字下げを空白1つに）。**切らない**。"""
    return re.sub(r"\s+", " ", s or "").strip()


def card_ids(led=None) -> list:
    """約束のカードの ID（帳面の原稿の段の項目と、帳面の外の約束）。当て表と批評役の `checked` は、これを全部埋める。"""
    return [it.id for it in ledger_mod.script_items(led)]


# 批評役の1枚のカードの形（2026-12-22、帳面 F-085）。
# 前は全部の項目を決まりと直しの全文で入れ、1枚は上限 50,000字の17字手前まで来ていた（教会の回 49,983字。クリスマスマーケットの回は
# 54,331字で作れなかった）。帳面に1項目足すたびに CI が赤になった（#1922・#1927）。決まりの全文は残し、次の3つを畳む:
# - 直しの例は1項目1つ（帳面の最初の例。2つ目からは「ほか N 例は帳面」と数だけ）。例は決まりの読みかたを見せるためで、数を並べても当たりは増えない
# - 画・音・投稿の項目は見出しの1行だけ（ID は残す。批評役は画も音も当てない。F-123。字に効く所は lint が見て、見出しに lint の名前を書く）
# - 当てる場所に批評役も書く段も無い項目（lint・check・人の目が当てる）も、見出しの1行だけ。当てる所は帳面が決めている
# - 決まりが丸ごとほかの項目に移った項目（決まりの欄が「→ F-NNN」だけ）は、見出しの1行に移り先を書くだけ
FOLD_CATS = ("画", "音", "投稿")
MOVED = re.compile(r"^→\s*((?:F-\d{3}|X\d+)(?:・(?:F-\d{3}|X\d+))*)")
_OPEN, _CLOSE = "「『（(【", "」』）)】"
_NTH = re.compile(r"\s+-\s+\d+回目[:：]\s*")


def examples(fix: str) -> list:
    """直す前 → 直した後の欄を、例ごとに分ける。区切りは括弧の外の「／」「。」と「 - N回目:」。

    1例は「→」を1つ含む塊。「→」の無い切れ端は、頭にあれば次と（「A（…）／C（…）→ p2 …」の A）、
    例のあとにあればその例と（「…→ 17行。「…」を削った」の添え書き）合わせる。
    """
    s, parts, cur, depth, i = flat(fix), [], "", 0, 0
    while i < len(s):
        ch = s[i]
        depth += ch in _OPEN
        depth = max(0, depth - (ch in _CLOSE))
        m = _NTH.match(s, i) if depth == 0 else None
        if depth == 0 and (ch in "／。" or m):
            parts.append((cur + ("。" if ch == "。" else "")).strip())
            cur, i = "", (m.end() if m else i + 1)
            continue
        cur += ch
        i += 1
    parts.append(cur.strip())
    out, acc = [], ""
    for p in (p for p in parts if p):
        if "→" not in p and not acc and out:
            out[-1] = f"{out[-1]}{'' if out[-1].endswith('。') else '／'}{p}"
            continue
        acc = f"{acc}{'' if not acc or acc.endswith('。') else '／'}{p}"
        if "→" in acc:
            out.append(acc)
            acc = ""
    if acc:
        out.append(acc)
    return [o.rstrip("。") for o in out]


def headline_only(it) -> bool:
    """批評役の1枚で見出しだけにする項目か（画・音・投稿か、当てる場所に批評役も書く段も無い）。"""
    return it.category in FOLD_CATS or not ("批評役" in it.place or ledger_mod.WRITE in it.place)


def cards(led=None, avoid: list | None = None, first: dict | None = None) -> str:
    """約束のカード。帳面の決まり（する／しない）は**1字も切らずに**、直しの例は帳面の最初の1つを入れる。

    `avoid`（いま見る原稿の行）を引いている直しの例は、批評役の1枚では伏せる（欄のどの例が引いていても伏せる）。
    **その原稿の行が帳面に「ダメな例」として載っていると、批評役は決まりではなく例との一致で落とす。**
    対照（銅像 p2 は帳面 F-039・F-040 の例そのもの）が答えを見て落ちるので、雛形の良し悪しを測れなくなる。

    `first`（帳面の ID → あやとの書き直しで直された か所の数。`rewrite_counts`）を渡すと、多い順に先頭へ並べ、見出しに数を書く。
    2026-11-13 に数えると、あやとの書き直しの差57か所のうち34か所は、カードがもうある決まりだった（`rewrite_diff_2026-11-13.md`）。
    41枚を帳面の順に同じ重さで並べると、いちばん外している F-008 は5枚目に埋もれる。

    画・音・投稿の項目・当てる場所に批評役も書く段も無い項目（`headline_only`）と、決まりがほかの項目に移った項目（`MOVED`）は、見出しの1行だけ。
    """
    out, heads_only = [], []
    items = ledger_mod.script_items(led)
    if first:
        pos = {it.id: i for i, it in enumerate(items)}
        items = sorted(items, key=lambda it: (-first.get(it.id, 0), pos[it.id]))
    own_ids = {o.id for o in ledger_mod.OWN}
    for it in items:
        rule = flat(it.fields.get("決まり", ""))
        notes = [it.category]
        if it.times > 1:
            notes.append(f"{it.times}回言われた")
        if first and first.get(it.id):
            notes.append(f"あやとの書き直しで{first[it.id]}か所直された")
        if it.id in own_ids:
            notes.append("帳面の外の約束")
        if it.lint:
            notes.append(f"lint {'・'.join(sorted(it.lint))}")
        head = f"### {it.id} {it.title}（{'・'.join(notes)}）"
        moved = MOVED.match(rule)
        if moved:
            out.append(f"{head} → 決まりは {moved.group(1)} に移った")
            continue
        if headline_only(it):
            heads_only.append(head)
            continue
        fix = flat(it.fields.get("直す前 → 直した後", ""))
        exs = examples(fix)
        if avoid and quotes_script(fix, avoid):
            ex = "（いま見る原稿の行を引いているので、この1枚では伏せた。決まりで当てる）"
        else:
            ex = (exs[0] if exs else fix) + ("（ほかの例は帳面）" if len(exs) > 1 else "")
        out.append(f"{head}\n{rule}\n- 直し: {ex}")
    if heads_only:
        out.append("見出しだけの項目（画・音・投稿と、当てる場所が lint・検査・人の目の項目。決まりの全文は帳面。"
                   "見出しと lint の結果で当てる）:\n\n"
                   + "\n".join(heads_only))
    return "\n\n".join(out)


def ids_line(led=None) -> str:
    ids = card_ids(led)
    return f"{'・'.join(ids)}（{len(ids)}枚）"


# ---------- あやとの書き直し（差の表） ----------
#
# `references/rewrite_diff_*.md` に、こちらの案とあやとの書き直しを1か所ずつ突き合わせた表がある（2026-11-13 #1192 から）。
# 2章の「種類」の表と、4章の組ごとの表を読む。作文者の1枚には、**いま書いている回の組を入れない**（答えを渡さない）。

REWRITE_GLOB = "rewrite_diff_*.md"
KIND_HEAD = "| 種類 | 向き | 帳面 | 作文者が自分で直す言い方 |"
PAIR_HEAD = "| # | 種類 | こちらの案 | あやとの書き直し |"
# あやとが残した行（こちらの案のまま）と、作文者が削って戻させた字。「見かけ」は、その行が当てはまりそうに見える消す種類
# （無ければ —）。2026-11-13 の1回目の磨きは消した例ばかり見せたので、作文者は題の約束を閉じる景色まで消した
KEEP_HEAD = "| # | 見かけ | こちらの案 | あやとの書き直し | 残る訳 |"
NO_KIND = "—"
SAME = "（そのまま）"
GROUP_HEAD = re.compile(r"^### (\S+) — (.+)$")   # 「### 教会 — DNLVmUpew48」。videoId は、その組の行の出来事が出てくる回
NEW_KIND = "新"   # 帳面にまだ無い、あやとの書き直しの傾向
WAYS = ("消す", "替える", "足す", "形")   # 当てる順。行を消すと、つなぐ・足す所が変わるので、消すが先


def rewrite_files() -> list:
    return sorted(REFS.glob(REWRITE_GLOB))


def rewrites(paths: list | None = None) -> tuple:
    """差の表を読む →（{種類: {"way", "ledger", "say"}}, [{"group", "videos", "kinds", "ours", "ayato"}]）。

    残した行の表（`KEEP_HEAD`）の行も同じ並びに入れ、`"kept": True` と残る訳（`"why"`）を持たせる。`kinds` は見かけの種類
    （— なら空）。直された数（`rewrite_counts`）には数えない。
    形が崩れていれば止まる（知らない種類・videoId の無い組・欄の数の違う行）。黙って読み飛ばすと、1枚から手本が消えても気づけない。
    """
    kinds, pairs = {}, []
    for path in (rewrite_files() if paths is None else paths):
        mode, group, videos = None, None, ()
        for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            ln = raw.strip()
            m = GROUP_HEAD.match(ln)
            if m:
                group, videos = m.group(1), tuple(VIDEO_ID.findall(m.group(2)))
                if not videos:
                    raise ValueError(f"{path.name}:{n} の組「{group}」に videoId が無い（見出しは「### 名前 — videoId・videoId」）")
                mode = None
                continue
            if ln.startswith("#"):
                # 組の見出しの形でない「### 」（名前に空白があるなど）は、組を切る。前の組のまま読むと、
                # 次の表の行が前の組の名前と videoId で入り、その回を外せない（2026-11-13、「パソコン p2」で踏んだ）
                mode, group = None, (None if ln.startswith(("## ", "### ")) else group)
                continue
            if ln == KIND_HEAD:
                mode = "kind"
                continue
            if ln in (PAIR_HEAD, KEEP_HEAD):
                if group is None:
                    raise ValueError(f"{path.name}:{n} の組の表に、組の見出し（### 名前 — videoId）が無い")
                mode = "pair" if ln == PAIR_HEAD else "keep"
                continue
            if not ln.startswith("|"):
                mode = None if ln else mode
                continue
            if mode is None:
                continue
            cells = [c.strip() for c in ln.strip("|").split("|")]
            if all(set(c) <= set("-: ") for c in cells):
                continue
            want = 5 if mode == "keep" else 4
            if len(cells) != want:
                raise ValueError(f"{path.name}:{n} の行の欄が {len(cells)} 個（{want}個のはず）")
            if mode == "kind":
                kinds[cells[0]] = {"way": cells[1], "ledger": cells[2], "say": cells[3]}
            elif mode == "keep":
                pairs.append({"group": group, "videos": videos, "kinds": tuple(k for k in cells[1].split("・") if k and k != NO_KIND),
                              "ours": cells[2], "ayato": cells[3], "why": cells[4], "kept": True})
            else:
                pairs.append({"group": group, "videos": videos, "kinds": tuple(k for k in cells[1].split("・") if k),
                              "ours": cells[2], "ayato": cells[3]})
    unknown = sorted({k for p in pairs for k in p["kinds"] if k not in kinds})
    if unknown:
        raise ValueError(f"差の表の組に、種類の表に無い種類がある: {'・'.join(unknown)}")
    return kinds, pairs


def held_out(pairs: list, videos: list) -> tuple:
    """いま書いている回（`videos`）の組を外す →（使う組, 外した組の名前）。videoId が1本でも重なれば外す。"""
    vs = set(videos)
    use = [p for p in pairs if not vs & set(p["videos"])]
    out = list(dict.fromkeys(p["group"] for p in pairs if vs & set(p["videos"])))
    return use, out


def rewrite_counts(videos: list, data: tuple | None = None) -> dict:
    """帳面の ID → あやとの書き直しで直された か所の数（いま書いている回の組は数えない）。カードの並びに使う。"""
    kinds, pairs = data or rewrites()
    use, _ = held_out(pairs, videos)
    got = {}
    for p in use:
        if p.get("kept"):   # 残した行は、直された所ではない
            continue
        for k in p["kinds"]:
            fid = kinds[k]["ledger"]
            if fid != NEW_KIND:
                got[fid] = got.get(fid, 0) + 1
    return got


def _said(cell: str) -> str:
    return cell if cell.startswith("（") else f"「{cell}」"


def _pick(cands: list, n: int) -> list:
    """例を n 個まで、なるべく別々の回から取る（同じ回の例が3つ並ぶと、その回の話に引っ張られる）。"""
    picked, seen, groups = [], set(), {q["group"] for q in cands}
    for p in cands + cands:   # 1周目は別々の回から、2周目で足りない分を埋める
        if len(picked) >= n:
            break
        if p in picked or (p["group"] in seen and len(seen) < len(groups)):
            continue
        picked.append(p)
        seen.add(p["group"])
    return picked


def _kept(p: dict) -> str:
    said = _said(p["ours"]) if p["ayato"] == SAME else f"{_said(p['ours'])} → {_said(p['ayato'])}"
    return f"{said}（{p['group']}。{p['why']}）"


def retouch_block(videos: list, data: tuple | None = None, per_kind: int = 3, avoid: list | None = None) -> str:
    """「あやとの目で直す」。種類を、ほかの回で直された数の多い順に、例（ほかの回の組）つきで並べる。

    消す種類の下には、**同じ種類に見えるのに、あやとが残した行**を並べる。1回目（2026-11-13）は消した例だけを並べ、
    作文者は教会の回で、題の約束を閉じる入り直しの景色まで「答えのあとの行」で消した（`rewrite_diff_2026-11-13.md` 6）。
    見かけの種類が無い残した字（作文者が削って、戻させた筋の段・助詞）は、消す種類のすぐあとに1つにまとめる。

    `avoid`（批評役の1枚の、いま見る原稿の行）を引いている例は伏せる（`cards` と同じ。例との一致で落とす・通すのを避ける）。
    """
    kinds, pairs = data or rewrites()
    use, out_groups = held_out(pairs, videos)
    changed = [p for p in use if not p.get("kept")]
    stays = [p for p in use if p.get("kept")]
    if not changed and not stays:
        return "（まだ、ほかの回のあやとの書き直しが無い。約束のカードで当てる）"

    def shown(p):
        return not (avoid and quotes_script(f"{p['ours']} {p['ayato']}", avoid))
    hidden = sum(1 for p in changed + stays if not shown(p))
    groups = list(dict.fromkeys(p["group"] for p in changed))
    count = {k: 0 for k in kinds}
    for p in changed:
        for k in p["kinds"]:
            count[k] += 1
    way = {w: i for i, w in enumerate(WAYS)}
    order = sorted((k for k in kinds if count[k] or any(k in p["kinds"] for p in stays)),
                   key=lambda k: (way.get(kinds[k]["way"], len(WAYS)), -count[k], list(kinds).index(k)))
    loose = [p for p in stays if not p["kinds"] and shown(p)]
    last_cut = max((j for j, k in enumerate(order) if kinds[k]["way"] == WAYS[0]), default=-1)
    lines = [f"あやとが作文者の原稿を書き直した {len(groups)} 回（{'・'.join(groups)}）の差を、種類ごとに数えた。"
             f"{'→'.join(WAYS)} の順に、それぞれ多い順に並べてある"
             + (f"（**この回の組（{'・'.join(out_groups)}）は入れていない**）" if out_groups else "") + "。",
             "帳面の ID が付いた種類は、約束のカードがあるのに外した所。「帳面に無い」は、あやとが書き直すときに毎回する直し。",
             "**「残した」は、その種類に見えるのに、あやとがこちらの案のまま残した行。** 消す種類を当てる前に、残した行と比べる。"
             "その行が無いと次の行か題の約束に渡れないなら、残す。「残した」と同じ形と言えるのは、残る訳（括弧の中）まで同じときだけ"
             "（見かけが同じでも、途中の反省・気持ち・前ふりだけの行は残す理由にならない）。"
             + (f"（いま見る原稿の行を引いている例 {hidden} 個は、この1枚では伏せた。種類の言い方で当てる）" if hidden else ""), ""]
    i = 0

    def put_loose():
        nonlocal i
        if not loose:
            return
        i += 1
        lines.append(f"{i}. **残す — 削りすぎ**（作文者が削って、戻させた字・{len(loose)}か所）: 短くするために、筋に要る段"
                     "（何をした・なぜ）と助詞（を・は・から）を消さない。収まらなければ、出来事の切れ目で分けるか、35字までの1行のままにする")
        lines.extend(f"   - {_kept(p)}" for p in _pick(loose, per_kind))
    if last_cut < 0:
        put_loose()
    for j, k in enumerate(order):
        kd = kinds[k]
        tag = "帳面に無い" if kd["ledger"] == NEW_KIND else kd["ledger"]
        i += 1
        lines.append(f"{i}. **{kd['way']} — {k}**（{tag}・{count[k]}か所）: {kd['say']}")
        for p in _pick([p for p in changed if k in p["kinds"] and shown(p)], per_kind):
            lines.append(f"   - {_said(p['ours'])} → {_said(p['ayato'])}（{p['group']}）")
        for p in _pick([p for p in stays if k in p["kinds"] and shown(p)], per_kind):
            lines.append(f"   - **残した**: {_kept(p)}")
        if j == last_cut:
            put_loose()
    return "\n".join(lines)


def critic_retouch(videos: list, avoid: list, data: tuple | None = None) -> str:
    """批評役の1枚の「あやとの目で直す」。いま見る原稿の行を引く例と、この回の組は伏せる。例は種類ごとに1つ（直した・残した）。

    1回目（2026-11-13）は作文者の1枚にしか無く、批評役はあやとの直しの向きを知らないまま、作文者の原稿を通していた。
    例を種類ごとに3つ並べていた頃は 6,800字あり、批評役の1枚が上限の手前まで来た（2026-12-22、帳面 F-085）。向きは種類の言い方で伝わる。
    「残した」の読みかたは `retouch_block` の頭に1度だけ書く（前はここと2か所で同じ説明をしていた）。
    """
    return ("### あやとの目で直す（ほかの回で、あやとがこちらの原稿を書き直した所）\n\n"
            "帳面の ID が付いた種類に当たる行は、そのカードの当たりとして `ledger` に挙げる。「帳面に無い」種類は落とす理由にせず、"
            "`fixes` に直し案だけ書く。**「残した」と同じ形の行を、消す側で挙げない**（行を消す直し案を出す前に、残した例と比べる）。\n\n"
            + retouch_block(videos, data, per_kind=1, avoid=avoid))


def beats(codes: list) -> str:
    text = BEATS.read_text(encoding="utf-8")
    secs = re.split(r"(?m)^## ", text)
    found = {}
    for s in secs[1:]:
        code = s.split(None, 1)[0]
        found[code] = "### " + s.strip()
    miss = [c for c in codes if c not in found]
    if miss:
        raise KeyError(f"参考の節が無い: {miss}（{BEATS.name} にあるのは {sorted(found)}）")
    return "\n\n".join(found[c] for c in codes)


# ---------- 配信の書き起こし ----------

def hms(s: str) -> int:
    p = [int(x) for x in s.split(":")]
    while len(p) < 3:
        p.insert(0, 0)
    return p[0] * 3600 + p[1] * 60 + p[2]


def parse_ranges(rs: list) -> list:
    out = []
    for r in rs:
        a, b = r.split("-", 1)
        out.append((hms(a), hms(b)))
    return out


# `--transcript` で渡した字幕。streams/ に無い回（毎晩の取り込みが拾っていない回。2025-01-09〜19 など）を、
# 字幕だけの道（shorts_ingest の captions）で取って復号したもので書くため
TRANSCRIPT_FILE: dict = {}


def use_transcripts(items: list, videos: list) -> None:
    """`--transcript [<videoId>=]<道>` を TRANSCRIPT_FILE に。回を書かなければ最初の --video の回。"""
    for it in items:
        vid, sep, p = it.partition("=")
        if not (sep and re.fullmatch(r"[A-Za-z0-9_-]{11}", vid)):
            if not videos:
                raise ValueError("--transcript には --video が要る（か、<videoId>=<道> で回を書く）")
            vid, p = videos[0], it
        TRANSCRIPT_FILE[vid] = Path(p)


def stream_file(video: str, kind: str) -> Path:
    if kind == "transcript" and video in TRANSCRIPT_FILE:
        return TRANSCRIPT_FILE[video]
    hits = sorted(STREAMS.rglob(f"*_{video}.{kind}.txt"))
    if not hits:
        raise FileNotFoundError(f"streams/ に {video} の {kind} が無い")
    return hits[0]


def cut(path: Path, ranges: list, step: int = 30) -> list:
    """`[h:mm:ss] 文` の行のうち、区間に掛かるものだけ。"""
    out = []
    for ln in path.read_text(encoding="utf-8").splitlines():
        m = TIME.match(ln)
        if not m:
            continue
        t = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3))
        if not any(a - step < t <= b for a, b in ranges):
            continue
        out.append(f"[{m.group(1)}:{m.group(2)}:{m.group(3)}] {m.group(4)}")
    return out


# ---------- 本人が読み上げた視聴者さんの書き込みを伏せる（F-048） ----------
#
# 本人が配信でコメントを読み上げると、視聴者さんの書き込みの字が自動字幕に入り、作文者は本人の言葉として拾う
# （2026-10-23 の滝の回の1枚には、チャットを入れなくても、同じ区間のチャットの本文が2行、字幕の側から入っていた）。
#
# 2026-11-04 まで伏せていたのは「8字以上の書き込みが、字幕にそのまま入っている所」だけだった。クラムチャウダーの回（E2oGYjnVQSA）の
# 1:11:29・1:16:48 の書き込みは、6字だったのと、かなと漢字の違う聞き取り・絵文字の名前（`:sparkles:` の形）が付いていたので素通りし、
# 作文者が本人の言葉として原稿に入れた。いまは字を畳んで（句読点・記号・空白・長音・絵文字の名前を落とし、カタカナをひらがなに）比べ、
# **字の合いかた**と**書き込みから読み上げまでの近さ**の両方で当てる。
#
# 窓と下限は、2026-09・10 の配信77本で測った（書き込みの時刻 → 字幕の行の中の位置から見積もった読み上げの時刻）:
# - 10字以上の書き込み（ほぼ確かに読み上げ）の遅れは 0〜70秒に集まり、120秒でほぼ尽きる。行の中の位置の見積もりの誤差で −20秒まで出る
# - 6〜7字の一致は、0〜70秒に10秒あたり60件前後、その外は2〜3件。ただしこれは「本人が先に言った字」を除いたあとで、
#   除く前はその外が15件前後あった（本人の口ぐせを視聴者さんが返した字）→ 本人が先に言った字は伏せない
# - 5字以下で当たるのは、挨拶・相づち・擬音（こんばんは・すごいね・わくわく）がほとんど。伏せると本人の反応まで消えるので、下限は6字
#
# 2026-11-12、マトカ渓谷の回（eHBAnQF56-E）で、5字の書き込み（1:38:00。13秒あとの 1:38:00 の行で読み上げ）と、
# 7字の書き込みの頭4字（1:37:48。末尾が笑いの「w」で、本人は頭4字だけ読み、字幕は続きを聞き違えた）が、6字の下限の下と
# 「短い書き込みはまるごと切れ目なく」の決まりの外で素通りし、C 案の原稿に2回入った。5字以下でも、読み上げは字そのものが
# 本人の口から出ない言葉なので、見分けるのは字の長さではなく**字のありふれ具合**にした（下の「めずらしい字」）
READ_MIN = 6        # 畳んだ字で数える。挨拶を除いてこれに満たない書き込みは、めずらしい字のときだけ当てる（READ_FLOOR〜）
READ_LONG = 8       # これより短い書き込みは、字幕に切れ目なくそのまま入っているときだけ当てる
READ_COVER = 0.75   # 長い書き込みは、字の 3/4 が合えば当てる（かな ↔ 漢字・聞き違いの分）
READ_PART = 12      # 長い書き込みの一部だけを読んだとき: 切れ目なく12字合えば、その所だけ伏せる
READ_GAP = 3        # 合った字の塊どうしの間に挟まってよい字（かな ↔ 漢字の置き換わり）
READ_LAG = ((-10, 80), (-20, 120))   # 書き込みから読み上げまでの窓（秒）: 短い書き込み / 長い書き込み
READ_EDGE = 4       # 書き込みの端の合わなかった字（「ひとり」↔「一人」）のぶん、字幕の側を伸ばしてよい字の上限
READ_STEP = 30      # 字幕の1行の幅（秒）。次の行の時刻が分かれば、その差
READ_MARK = "〔コメントの読み上げ〕"
EMOJI_NAME = re.compile(r":[A-Za-z0-9_+\-]+:")
# 挨拶は本人も視聴者さんも同じ字を言う。挨拶を除いて数え、6字に満たない書き込みはめずらしい字のときだけ当てる（畳んだ字＝ひらがなと漢字で書く）
GREET = re.compile(r"こんばんは|こんにちは|おはよう(?:ございます)?|お(?:やすみ|休み)(?:なさい)?|お(?:つかれ|疲れ)(?:さま|様)?(?:でした|です)?|"
                   r"(?:いって|行って)(?:らっしゃい|きます)|(?:いただ|頂)きます|ごちそうさま(?:でした)?|ありがとう(?:ございます)?|"
                   r"おかえり(?:なさい)?|ただいま|はじめまして|初めまして|よろしく|お(?:願|ねが)いします")
BOUND = set("。、，,．.！!？?…‥「」『』（）()[]【】〔〕 　\t")   # 伏せる所を端で伸ばすとき、越えない字

# ---- めずらしい字（2026-11-12） ----
# 6字の下限と「まるごと切れ目なく」の外でも、**本人がふだん口にしない字**を書き込みのすぐあとに本人が言っていれば、読み上げ。
# 当てるのは、書き込み（挨拶を除く）の 2/3 以上・READ_FLOOR 字以上を切れ目なく読んだ所で、その字が次の3つを全部満たすときだけ:
#   1. この回で、書き込みより前にも窓のあとにも、本人が言っていない（言っていれば、その回の話題か本人の口ぐせ）
#   2. 本人のほかの回の字幕の READ_COMMON 以下にしか出ない（すごいね・やばいね・うまそう のような相づちは 1〜5割の回に出る。
#      2026-09・10 の77本で、窓の中で本人が同じ字を言った5字以下の書き込みを、ほかの回に出る割合で分けると、1% 以下は
#      食べ物・地名・その場の問いかけ、1割を越えるのは相づちと反応だった。相づちを伏せると本人の反応まで消える）
#   3. 窓の中（READ_LAG。長さで決まる今の窓）。同じ行の前のほうで本人が先に言った字は伏せない
# 同じ77本で、書き込みの時刻を ±20・30分ずらした対照に同じ決まりを当てると、本物 4,070 件（うち4〜5字 330 件）に対して対照 1.2 件。
# 3字は、本人の短い受け答えと書き込みが同じ字になりやすく、見分けがつかない。下限は4字
READ_FLOOR = 4      # めずらしい字として当てる、切れ目の無い一致の下限（畳んだ字）
READ_RARE = 2 / 3   # 書き込みのうち切れ目なく読んだ字の割合の下限（7字の頭4字を読んで続きを聞き違えたもの。5字なら4字）
READ_COMMON = 0.01  # 本人のほかの回の字幕のうち、これより多い割合に出る字は、ありふれた字として当てない
LAUGH = re.compile(r"(?<=[^\x00-\x7f])w+$")   # 書き込みの末尾の笑いの「w」。本人は読まない（`:sparkles:` の名前と同じ扱い）
_COMMON: dict = {}   # {(字幕の置き場, 回): {字: ありふれているか}}
_CORPUS: dict = {}   # {字幕の置き場: corpus() の組}


def fold(text: str) -> list:
    """比べる字の並び [(字, 元の位置)]。句読点・記号・空白・長音・`[鼻息]` の注・言った秒の印（`‹0:46:19›`）を落とし、
    カタカナをひらがなに、全角を半角に。印の数字を残すと、印をまたいで読み上げた書き込みが字幕と合わなくなる。"""
    out, depth = [], 0
    for i, ch in enumerate(text):
        if ch in "[‹":
            depth += 1
            continue
        if ch in "]›":
            depth = max(0, depth - 1)
            continue
        if depth:
            continue
        for c in unicodedata.normalize("NFKC", ch).lower():
            if unicodedata.category(c)[0] in "PSZC" or c == "ー":
                continue
            if "ァ" <= c <= "ヶ":
                c = chr(ord(c) - 0x60)
            out.append((c, i))
    return out


def folded(text: str) -> str:
    return "".join(c for c, _ in fold(text))


def post_body(raw: str) -> str:
    """チャットの1行の本文を、畳んだ字で（投げ銭の額・名前・絵文字の名前を落とす）。"""
    body = re.sub(r"^[¥$€£][\d,.]+\s+", "", raw)
    body = body.split(": ", 1)[1] if ": " in body else body
    return LAUGH.sub("", folded(EMOJI_NAME.sub("", body)))


def comment_posts(video: str) -> list:
    """その回のチャット [(秒, 畳んだ本文)]。4字に満たないものは落とす（挨拶を除いて数えるのは `mask_read`）。
    字はここで比べるだけで、どこにも出さない。"""
    try:
        ch = stream_file(video, "chat")
    except FileNotFoundError:
        return []
    out = []
    for ln in ch.read_text(encoding="utf-8").splitlines():
        m = TIME.match(ln)
        if not m:
            continue
        b = post_body(m.group(4))
        if len(b) >= READ_FLOOR:
            out.append((int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)), b))
    return out


def timed(lines: list) -> list:
    """`[h:mm:ss] 字` の行ごとに（始めの秒, 幅, 字）。時刻の無い行は None。幅は次の行までの秒（READ_STEP まで）。"""
    out = []
    for ln in lines:
        m = TIME.match(ln)
        out.append([int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)), READ_STEP, m.group(4)] if m else None)
    rows = [r for r in out if r]
    for a, b in pairwise(rows):
        a[1] = min(READ_STEP, max(1, b[0] - a[0]))
    return [tuple(r) if r else None for r in out]


def _clusters(blocks: list) -> list:
    groups = []
    for m in blocks:
        p = groups[-1][-1] if groups else None
        if p and m.a - (p.a + p.size) <= READ_GAP and m.b - (p.b + p.size) <= READ_GAP:
            groups[-1].append(m)
        else:
            groups.append([m])
    return groups


def read_spans(b: str, s: str) -> list:
    """畳んだ字幕 s の中で、畳んだ書き込み b を読んだ所。[(始め, 終わり, b の頭で合わなかった字数, お尻で合わなかった字数)]。何度読んでも全部。

    短い書き込み（READ_LONG 未満）は、切れ目なくそのまま入っているときだけ。長い書き込みは、字の READ_COVER が合うか
    （合った塊どうしの間は READ_GAP 字まで）、一部だけ読んでも切れ目なく READ_PART 字合えば、その塊だけ。
    """
    n, out, work = len(b), [], s
    short_ = n < READ_LONG
    need = n if short_ else max(READ_MIN, math.ceil(n * READ_COVER))
    while True:
        blocks = [m for m in SequenceMatcher(None, b, work, autojunk=False).get_matching_blocks() if m.size >= 2]
        best = None
        for g in _clusters(blocks):
            got, top = sum(m.size for m in g), max(m.size for m in g)
            whole = top == n if short_ else (got >= need and top >= 4)
            part = not short_ and top >= READ_PART
            if (whole or part) and (best is None or got > best[0]):
                best = (got, g if whole else [max(g, key=lambda m: m.size)], whole)
        if best is None:
            return out
        _, g, whole = best
        s0, s1 = g[0].b, g[-1].b + g[-1].size
        out.append((s0, s1, g[0].a if whole else 0, n - (g[-1].a + g[-1].size) if whole else 0))
        work = work[:s0] + "\0" * (s1 - s0) + work[s1:]


def rare_spans(b: str, s: str) -> list:
    """めずらしい字の候補: 畳んだ字幕 s の中で、書き込み b の READ_RARE 以上（READ_FLOOR 字以上）を切れ目なく読んだ所。
    [(始め, 終わり, b の頭で合わなかった字数, お尻で合わなかった字数, 読んだ字)]。何度読んでも全部。ありふれているかは呼ぶ側で見る。"""
    n, out, work = len(b), [], s
    need = max(READ_FLOOR, math.ceil(n * READ_RARE - 1e-9))
    while True:
        m = SequenceMatcher(None, b, work, autojunk=False).find_longest_match(0, n, 0, len(work))
        if m.size < need:
            return out
        out.append((m.b, m.b + m.size, m.a, n - m.a - m.size, b[m.a:m.a + m.size]))
        work = work[:m.b] + "\0" * m.size + work[m.b + m.size:]


NOTE = re.compile(r"\[[^\]\n]*\]|‹[^›\n]*›|^#.*$", re.M)   # 時刻・[鼻息] の注・言った秒の印・頭の題の行（題の地名で、ありふれて見えないように）
NONWORD = re.compile(r"[\W_ー]+")
KANA = list(range(0x30F7))   # カタカナ → ひらがなの表（str.translate。辞書の表より4割速い）
KANA[0x30A1:] = range(0x3041, 0x3097)


CORPUS_KEEP = 50    # これより多くの回があれば、畳んだ字を一時置き場に控える（こしらえた置き場の見張りは控えない）


def corpus_keep() -> Path:
    """畳んだ字の控え。字幕の置き場ごとに1つ（新しい回が足されたら、同じ名前に書き直す）。"""
    return Path(tempfile.gettempdir()) / f"brief-corpus-{hashlib.sha1(str(STREAMS).encode()).hexdigest()[:12]}.txt"


def corpus() -> tuple:
    """本人の字幕を全部つないだ字（回の間は \\0）と、回の並び・回ごとの始まりの位置。字幕の置き場ごとに一度だけ読む。

    比べるのは字があるか無いかだけなので、`fold` より粗く畳む（注・記号・長音を落とし、カタカナをひらがなに。全角の英数字は
    2026-11-12 に数えて770本で32字なので NFKC はかけない）。`fold` で全部を畳むと10秒を越えた。これは1秒あまり。

    畳んだ字は一時置き場に控え、字幕の名前・大きさ・時刻が同じあいだは読み直さない。見張り（brief_selftest）は守りを1つ
    外すたびに自分を起こし直すので、控えないと1回ごとに1秒あまり足され、回し役の上限（300秒）を越えた。
    """
    key = str(STREAMS)
    if key not in _CORPUS:
        files = sorted(STREAMS.rglob("*.transcript.txt"))
        names = [m.group(1) if (m := re.search(r"_([A-Za-z0-9_-]{11})\.transcript\.txt$", p.name)) else p.name for p in files]
        # 畳みかた（注と記号の落としかた）を変えたときも、控えを読み直す
        sig = hashlib.sha1((f"{NOTE.pattern}\t{NONWORD.pattern}\n"
                            + "".join(f"{p.name}\t{p.stat().st_size}\t{p.stat().st_mtime_ns}\n" for p in files)).encode()).hexdigest()
        keep = corpus_keep()
        text = None
        try:
            head, body = keep.read_text(encoding="utf-8").split("\n", 1)
            text = body if head == sig and body.count("\0") == max(0, len(files) - 1) else None
        except (OSError, ValueError):
            pass
        if text is None:
            text = "\0".join(NONWORD.sub("", NOTE.sub("", p.read_text(encoding="utf-8"))) for p in files).translate(KANA).lower()
            if len(files) > CORPUS_KEEP:
                try:
                    tmp = keep.with_name(f"{keep.name}.{os.getpid()}")
                    tmp.write_text(f"{sig}\n{text}", encoding="utf-8")
                    os.replace(tmp, keep)   # 書きかけを、ほかの担当が読まないように
                except OSError:
                    pass
        at = [0]
        for part in text.split("\0") if files else []:
            at.append(at[-1] + len(part) + 1)
        _CORPUS[key] = (text, names, at)
    return _CORPUS[key]


def common(m: str, video: str | None) -> bool:
    """畳んだ字 m が、本人の**ほかの回**の字幕の READ_COMMON を越える割合に出るか（ありふれた字か）。越えた所で数えるのをやめる。"""
    memo = _COMMON.setdefault((str(STREAMS), video), {})
    if m not in memo:
        text, names, at = corpus()
        limit = READ_COMMON * (len(names) - (video in names))
        seen, i = set(), text.find(m)
        while i >= 0 and len(seen) <= limit:
            d = bisect.bisect_right(at, i) - 1
            if names[d] != video:
                seen.add(d)
            i = text.find(m, at[d + 1])   # 同じ回は1回と数えて、次の回へ
        memo[m] = len(seen) > limit
    return memo[m]


def _kanji(ch: str) -> bool:
    return "一" <= ch <= "鿿" or ch in "々〆"


def _widen(text: str, o0: int, o1: int, left: int, right: int) -> tuple:
    """書き込みの端の合わなかった字（かな ↔ 漢字）のぶん、字幕の側を句読点を越えずに伸ばす。漢字1字はかな2字に数える。"""
    budget, j = min(left, READ_EDGE), o0 - 1
    while budget > 0 and j >= 0 and text[j] not in BOUND:
        budget -= 2 if _kanji(text[j]) else 1
        o0, j = j, j - 1
    budget, j = min(right, READ_EDGE), o1
    while budget > 0 and j < len(text) and text[j] not in BOUND:
        budget -= 2 if _kanji(text[j]) else 1
        o1, j = j + 1, j + 1
    return o0, o1


def mask_read(lines: list, posts: list, hist: list | None = None, video: str | None = None) -> tuple:
    """字幕の行（`[h:mm:ss] 字`）の中の、本人が読み上げた視聴者さんの書き込みを伏せる。（伏せた行, 伏せた所の数）。

    posts は `comment_posts` の [(秒, 畳んだ本文)]。hist は「本人が先に言った字」を探す行（その回の字幕まるごと。既定は lines）。
    書き込みより前に終わった行に本人がもう言っている字は、本人の言葉（視聴者さんが本人の口ぐせを返した字）なので伏せない。
    video はその回（めずらしい字を、ほかの回の字幕と比べるときに外す回）。
    """
    said = [(t, t + w, folded(x)) for t, w, x in filter(None, timed(hist if hist is not None else lines))]
    first: dict = {}   # 書き込みごとに「本人が先に言ったか」（行ごとに数え直さない）
    own: dict = {}     # (書き込み, 字): 本人がこの回で、書き込みの前か窓のあとに同じ字を言ったか
    out, n = [], 0
    for ln, row in zip(lines, timed(lines)):
        if not row:
            out.append(ln)
            continue
        t, w, text = row
        pairs = fold(text)
        s = "".join(c for c, _ in pairs)
        heard = said_clock(text, pairs, t, w)
        spans = []
        for k, (c, b) in enumerate(posts):
            lo, hi = READ_LAG[len(b) >= READ_LONG]
            if not (t - hi < c < t + w - lo):
                continue
            if k not in first:
                first[k] = any(end <= c and b in x for _, end, x in said)
            if first[k]:
                continue
            got = []
            core = GREET.sub("", b)   # 挨拶は本人も視聴者さんも同じ字を言うので、挨拶を除いた字で長さを数え、めずらしい字を探す
            for s0, s1, left, right in read_spans(b, s) if len(core) >= READ_MIN else ():
                lag = heard(s0) - c   # 読み上げの秒（言った秒の印。無い行は行の中の位置から見積もる）− 書き込みの秒
                got.append((lag, s0, s1, left, right))
            if any(lag < lo for lag, *_ in got):
                first[k] = True   # 同じ行の中で、書き込みより前に本人がもう言っている（画に映った物の名前など）
                continue
            spans += [_widen(text, pairs[s0][1], pairs[s1 - 1][1] + 1, left, right) for lag, s0, s1, left, right in got if lag < hi]
            # めずらしい字（READ_FLOOR の上）。本人が先に言ったかは、読んだ字で見て、その字だけを外す（書き込みの一部を本人が
            # 先に言っていても、上の決まりで伏せた所は外さない。前に伏せていた読み上げを減らさないため）
            rare = [(heard(s0) - c, s0, s1, left, right, m) for s0, s1, left, right, m in rare_spans(core, s)]
            early = {m for lag, *_, m in rare if lag < lo}   # 同じ行の前のほうで、本人がもう言っている字
            for lag, s0, s1, left, right, m in rare:
                if not lo <= lag < hi or m in early:
                    continue
                if (k, m) not in own:
                    own[k, m] = any(m in x for st, end, x in said if end <= c or st >= c + hi)
                if not own[k, m] and not common(m, video):
                    spans.append(_widen(text, pairs[s0][1], pairs[s1 - 1][1] + 1, left, right))
        merged = []
        for a, b2 in sorted(spans):
            if merged and a <= merged[-1][1]:
                merged[-1] = (merged[-1][0], max(merged[-1][1], b2))
            else:
                merged.append((a, b2))
        for a, b2 in reversed(merged):
            # 伏せる所に挟まった言った秒の印は残す（伏せたあとの字の秒が分からなくならないように）
            kept = "".join(m.group(0) for m in stream_text.MARK_RE.finditer(text[a:b2]))
            text = text[:a] + READ_MARK + kept + text[b2:]
        n += len(merged)
        out.append(ln[: len(ln) - len(row[2])] + text if merged else ln)
    return out, n


def said_clock(text: str, pairs: list, t: int, w: int):
    """畳んだ字の位置 → 言った秒。字の前にある言った秒の印（`‹h:mm:ss›`。stream_text.py）のうち最後のもの。
    印の無い行（印を入れる前の回）と、行の頭の印より前の字は、前と同じく行の中の位置から見積もる。"""
    at = [(m.start(), int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)))
          for m in stream_text.MARK_RE.finditer(text)]
    n = max(1, len(pairs))

    def heard(k: int) -> float:
        i = pairs[k][1] if k < len(pairs) else len(text)
        got = [sec for pos, sec in at if pos < i]
        return got[-1] if got else t + w * k / n
    return heard


def masked_note(n: int) -> str:
    return f"本人が読み上げた視聴者さんのコメント {n} か所は{READ_MARK}に伏せた。F-048" if n else ""


def masked_lines(video: str, ranges: list) -> tuple:
    """その回の字幕のうち区間に掛かる行を、読み上げた書き込みを伏せて。（字幕の置き場, 行, 伏せた数）。"""
    tr = stream_file(video, "transcript")
    got, n = mask_read(cut(tr, ranges), comment_posts(video), tr.read_text(encoding="utf-8").splitlines(), video)
    return tr, got, n


# ---------- 2本以上の回をまたぐ原稿（2026-11-04） ----------
#
# 夫婦の車の回は 5日目（Xvdk_P4gKoU）と7日目の朝（kunXt2sXnFQ）をまたいだ。`--video` が1本しか取れず、担当はスクラッチの包みで
# 2本目を切って伏せていた（バゲットの回は4本）。いまは `--video` を何回でも渡せ、区間は `<videoId>@H:MM:SS-H:MM:SS` で回を名指す
# （回を書かない区間は、最初の `--video` の回）。どの回の字幕にも、その回のチャットで伏せ字が効く。

VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}")   # 区間の頭・`--transcript` の頭に書く回（大文字の無い videoId もあるので、形だけ見る）


def videos_of(video) -> list:
    """`--video` の1本（字）か何本か（並び）を、重ねずに並びで。"""
    if not video:
        return []
    out = []
    for v in [video] if isinstance(video, str) else video:
        if v not in out:
            out.append(v)
    return out


def video_ranges(videos: list, ranges: list) -> dict:
    """`--range` を回ごとに {videoId: [(始め, 終わり)]}。`<videoId>@` の無い区間は最初の `--video` の回。"""
    out = {v: [] for v in videos}
    for r in ranges:
        vid, sep, rest = r.rpartition("@")
        if sep and not VIDEO_ID.fullmatch(vid):
            raise ValueError(f"区間の頭の回が videoId の形でない: {r}（<videoId>@H:MM:SS-H:MM:SS）")
        if not sep:
            if not videos:
                raise ValueError(f"区間 {r} の回が分からない（--video を渡すか、<videoId>@{r} と書く）")
            vid, rest = videos[0], r
        out.setdefault(vid, []).extend(parse_ranges([rest]))
    return out


def stream_title(path: Path) -> str:
    """字幕の頭の `# 題` の行（配信の題）。"""
    for ln in path.read_text(encoding="utf-8").splitlines()[:3]:
        if ln.startswith("# ") and not ln.startswith("# http"):
            return ln[2:].strip()
    return ""


def extra_block(arg: str) -> tuple:
    """`--extra` の1本（`[H:MM:SS] 文` の写し。復号した whisper など）。`<videoId>=<道>` と書けば、その回のチャットで伏せる。

    （見出しと本文, 時刻のある行）。回を書かない写しはチャットと突き合わせられないので、伏せていないと書く。
    """
    vid, sep, p = arg.partition("=")
    if not (sep and VIDEO_ID.fullmatch(vid)):
        vid, p = "", arg
    text = Path(p).read_text(encoding="utf-8").strip()
    lines = text.splitlines()
    if vid:
        lines, n = mask_read(lines, comment_posts(vid), video=vid)
        note = f"（{vid} の写し。{masked_note(n)}）" if n else f"（{vid} の写し。読み上げた書き込みは見つからなかった）"
    else:
        note = "（どの回の写しか書いていないので、読み上げた書き込みは伏せていない。`<videoId>=<道>` で渡す）"
    return f"{Path(p).name}{note}:\n\n```\n" + "\n".join(lines) + "\n```", [ln for ln in lines if TIME.match(ln)]


def labeled(video: str, lines: list) -> list:
    """回をまたぐとき、時刻の頭に回を付ける（`[kunXt2sXnFQ 0:14:00] …`。watch_block が時刻と一緒に名指す）。"""
    return [f"[{video} {ln[1:]}" if TIME.match(ln) else ln for ln in lines]


# ---------- 原稿の表 ----------

def rows_of(script: Path, spec: Path | None) -> tuple:
    """原稿の行と、spec の行（無ければ空の辞書）。spec に rows が無い・行の数が違えば、`lint.build` が止める（ValueError）。"""
    c = lint_mod.build(script, spec=spec)
    rows = c.rows or [{} for _ in c.lines]
    for i, r in enumerate(rows, 1):
        r.setdefault("_ashi", i in c.ashi_marked)
    return c, rows


def seconds(lines: list) -> list:
    out, t = [], 0.0
    for ln in lines:
        d = max(1.2, lint_mod.chars(ln) / CPS)
        out.append((t, t + d))
        t += d + GAP
    return out


def marks(r: dict) -> str:
    why = r.get("why") or ""
    m = []
    if "【足】" in why or r.get("_ashi"):
        m.append("【足】")
    if AYATO.search(why):
        m.append("【あやと】")
    if "【答】" in why:
        m.append("【答】")
    if r.get("orig_voice"):
        m.append("【元の声】")   # AI の声で読まず、配信の本人の声（叫び）を流す行（帳面 F-051）
    if pending_visual(r):
        m.append("【画は確認中】")
    return "".join(m)


# 1次の原稿は、画を「画は確認中」と書いて出してよい（`planning.md` 0 の3。素材は、あやとの返事を待つあいだに取り込む）。
# 2026-11-04、批評役がその行を F-014（写っていない画）の ✕ に当て、まだ取り込んでいない素材のせいで関所が落ちた。
# 表の画の列は70字で切るので、「確認中」が後ろにあると批評役に見えない。印の列に出す
PENDING = "確認中"


def pending_visual(r: dict) -> bool:
    """spec の行の画（visual）が、まだ素材で確かめていない狙い（「画は確認中」）か。"""
    return PENDING in str(r.get("visual") or "")


def short(s: str, n: int) -> str:
    s = re.sub(r"\s+", " ", (s or "").replace("|", "／")).strip()
    return s if len(s) <= n else s[: n - 1] + "…"


def script_table(c, rows: list) -> str:
    secs = seconds(c.lines)
    head = ["| # | 秒 | 声（原稿） | 画 | 読まない字（札・隅の字） | 印 |", "| ---: | --- | --- | --- | --- | --- |"]
    out = []
    for i, (ln, r, (a, b)) in enumerate(zip(c.lines, rows, secs), 1):
        telop = r.get("telop") or ""
        if i == 1 and c.title_card:
            telop = f"題の札 0.0–{CARD:.1f}秒「{c.title_card.replace(chr(10), ' ')}」" + (f"・{telop}" if telop and "題の札" not in telop else "")
        out.append(f"| {i} | {a:.1f}–{b:.1f} | {ln} | {short(r.get('visual', ''), 70)} | {short(telop, 60)} | {marks(r)} |")
    return "\n".join(head + out)


def lint_block(script: Path, spec: Path | None, as_of: str | None = None) -> str:
    r = subprocess.run([sys.executable, str(HERE / "lint.py"), str(script)] + (["--spec", str(spec)] if spec else [])
                       + (["--as-of", as_of] if as_of else []),
                       capture_output=True, text=True, timeout=60, check=False)
    return "\n".join(ln for ln in r.stdout.splitlines() if not ln.startswith("原稿: "))


MARK = "<!-- ここから下が、担当に渡る字 -->"


def fill(tmpl: str, values: dict) -> str:
    body = tmpl.split(MARK, 1)[-1].lstrip("\n")
    for k, v in values.items():
        body = body.replace("{{" + k + "}}", v)
    left = re.findall(r"\{\{(\w+)\}\}", body)
    if left:
        raise KeyError(f"雛形に埋めていない所がある: {left}")
    return body


# spec の why（「2:39:30「…」」「2:30:00〜2:30:30」）と src（「2:49:53.7」）に書いた配信の時刻
CITED = re.compile(r"(?<![\d:])(\d{1,2}:\d{2}:\d{2})(?:\.\d+)?(?![\d:])")
PAD = 30       # 書いた時刻の前後に足す秒（字幕は30秒ごとの行なので、前後の1行ずつが入る）


# why・src の中の回の名前（`Xvdk_P4gKoU 0:38:00`・`kunXt2sXnFQ@0:15:00`）と時刻
TOKEN = re.compile(r"(?P<vid>(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{11}(?![A-Za-z0-9_-]))|"
                   r"(?<![\d:])(?P<t>\d{1,2}:\d{2}:\d{2})(?:\.\d+)?(?![\d:])")


def cited_points(rows: list, videos: list | None) -> dict:
    """spec の行の why・src に書いた時刻（秒）を回ごとに {回: [秒]}。

    時刻は、その欄（why・src の1つずつ）で前に書いた回のもの（`Xvdk_P4gKoU 0:38:00`・`kunXt2sXnFQ@0:15:00`）。
    回をまだ書いていない時刻は最初の回のもの。videos が None なら回を見ない（全部を None の回に）。
    """
    pts = {}
    for r in rows:
        for field in [str(r.get("why") or "")] + [str(x) for x in (r.get("src") or [])]:
            cur = videos[0] if videos else None
            for m in TOKEN.finditer(field):
                v = m.group("vid")
                if v:
                    if videos and (v in videos or VID.fullmatch(v)):
                        cur = v
                    continue
                pts.setdefault(cur, []).append(hms(m.group("t")))
    return pts


def merge_ranges(pts: list, pad: int = PAD) -> list:
    """時刻の前後 pad 秒を、重なりをまとめて（始め, 終わり）で。"""
    out = []
    for t in sorted(set(pts)):
        a, b = max(0, t - pad), t + pad
        if out and a <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], b))
        else:
            out.append((a, b))
    return out


def cited_ranges(rows: list, pad: int = PAD) -> list:
    """spec の行の why・src に書いた時刻の前後 pad 秒を、重なりをまとめて（始め, 終わり）で（回を見ない）。

    **作文者が根拠に挙げた所を、そのまま批評役に見せる。** 挙げた時刻に、その言葉が無ければ、批評役は「配信に無い」と読める。
    """
    return merge_ranges(cited_points(rows, None).get(None, []), pad)


def cited_by_video(rows: list, videos: list, pad: int = PAD) -> dict:
    """回ごとの cited_ranges {回: [(始め, 終わり)]}。why・src で名指した、videos の外の回も入る。"""
    return {v: merge_ranges(p, pad) for v, p in cited_points(rows, videos).items()}


def critic_source(video, ranges: list, rows: list, extra: list | tuple = ()) -> str:
    """批評役に見せる配信の字幕（`--video` が無ければ、無いと書く）。回をまたぐときは回ごとに切る。"""
    videos = videos_of(video)
    if not videos and not extra:
        return "（配信の字幕は渡していない。【足】の印と表の画だけで読み、(h) F-047 の「配信に無い言葉」「言い換えた説明」は当てない）"
    given = video_ranges(videos, ranges) if ranges else {}
    videos += [v for v in given if v not in videos]
    cited = cited_by_video(rows, videos) if videos else {}
    named = [v for v in cited if v not in videos]   # `--video` に無いが、作文者が why・src で根拠に名指した回（前日の回など）
    blocks = []
    for v in videos + named:
        rs = given.get(v) or cited.get(v) or []
        if not rs:
            blocks.append((v, None, "（字幕の区間が決まらない。`--range` を渡すか、spec の why に配信の時刻を書く）"))
            continue
        try:
            tr, got, n = masked_lines(v, rs)
        except FileNotFoundError:
            if v not in named:
                raise
            blocks.append((v, None, "（why・src で名指した回だが、streams/ に字幕が無い）"))
            continue
        how = "まとめ役が渡した区間" if given.get(v) else f"spec の why・src に書いた時刻の前後{PAD}秒"
        note = f"。{masked_note(n)}" if n else ""
        # 行の中の言った秒の印（‹h:mm:ss›）は外す。批評役が見るのは出来事と言い方が配信にあるかで、秒は事実の確かめ役が見る。
        # 印はクリスマスマーケットの回で字幕の 36%（3,645字）を占めていた（2026-12-22、帳面 F-085）。伏せ字は印のある字で当て終えている
        got = [stream_text.unmark(g) for g in got]
        blocks.append((v, tr, f"自動字幕（{rel(tr)}、30秒ごと。{how}{note}）:\n\n```\n" + "\n".join(got) + "\n```"))
    if len(blocks) == 1 and not extra:
        return blocks[0][2]
    parts = [f"### {v}" + (f"（{stream_title(tr)}）" if tr else "") + "\n\n" + body for v, tr, body in blocks]
    parts += [extra_block(e)[0] for e in extra]
    head = ("回をまたぐ。字幕は回ごとに切ってある（時刻はそれぞれの回の中の時刻。spec の why・src の「videoId H:MM:SS」で回を名指す）。\n\n"
            if len(blocks) > 1 else "")
    return head + "\n\n".join(parts)


FIXTURES = HERE / "fixtures"
# 終わりの形の言い回し。雛形が「最後の行の形」として書くもので、対照の行を引いたのではない
FORMS = ("アーカイブ見てね", "配信見にきてね")


def leaks(text: str, k: int = 8) -> list:
    """雛形の字が、対照の原稿（`fixtures/`）の行を k 字以上そのまま引いている所。[(控えの名前, 行)]。

    **対照の行を雛形の例に書くと、批評役は決まりではなく例との一致で落とす・通す**（`references/critic_prompt.md` の
    「雛形を直すとき」）。対照（`script_writing.md` 7.7）が答えを見て揃うので、雛形の良し悪しを測れなくなる。
    """
    def strip(s):
        s = _norm(s)
        for f in FORMS:
            s = s.replace(_norm(f), "／")
        return s
    body, out = strip(text), []
    for f in sorted(FIXTURES.glob("*/*/script*.txt")):
        for ln in f.read_text(encoding="utf-8").splitlines():
            n = strip(lint_mod.MARK.sub("", ln.strip()))
            if ln.strip().startswith("#") or len(n) < k:
                continue
            if any(n[i:i + k] in body for i in range(len(n) - k + 1)):
                out.append((f.parent.name, ln.strip()))
    return out


def aim_block(c) -> str:
    """作文者が書く前に決めた「誰に向けてか」と「基本線」（spec の persona・baseline。帳面 F-099）。
    批評役は、題と山がこの基本線の中で本当に起きたことか、選んだ人に刺さるかを当てる。"""
    who = str(getattr(c, "persona", None) or "").strip()
    base = [str(b).strip() for b in (getattr(c, "baseline", None) or []) if str(b).strip()]
    if not who and not base:
        return "\n\n- 誰に向けてか・基本線: 作文者が書いていない（spec の persona・baseline が無い。lint の L-BASE）"
    lines = [f"- 誰に向けてか（作文者）: {who or '（無い）'}", "- 基本線（作文者。その回で実際にした行動の流れ）:"]
    lines += [f"  {i}. {b}" for i, b in enumerate(base, 1)] or ["  （無い）"]
    return "\n\n" + "\n".join(lines)


def build_critic(script: Path, spec: Path | None, refs: list, about: str, video=None,
                 ranges: list | None = None, as_of: str | None = None, extra: list | None = None) -> str:
    """video は1本（字）か何本か（並び）。extra は足す写し（`[<videoId>=]<道>`。前日の回の whisper など）。"""
    c, rows = rows_of(script, spec)
    sp = spec or lint_mod.spec_for(script)
    tmpl = CRITIC_TMPL.read_text(encoding="utf-8")
    bad = leaks(tmpl.split(MARK, 1)[-1])
    if bad:
        raise KeyError("雛形（critic_prompt.md）が対照の原稿の行を引いている（例は参考から取る）: "
                       + " / ".join(f"{n}「{ln}」" for n, ln in bad[:4]))
    # いま見ている回（--video と、--extra に回を書いた写し）の組は入れない（作文者の1枚と同じ）
    mine = videos_of(video) + [p.partition("=")[0] for p in extra or [] if "=" in p]
    fixed_text(CRITIC_TMPL)   # 雛形そのものの上限（FIXED_MAX）
    text, parts = parts_of(tmpl, {
        "about": (about.strip() or "（まとめ役が1〜3行で書く: 誰の何の配信か・この案の狙い）") + aim_block(c),
        "n": str(len(c.lines)),
        "table": script_table(c, rows),
        "lint": lint_block(script, sp if sp.exists() else None, as_of),
        "cards": cards(avoid=c.lines) + "\n\n" + critic_retouch(mine, c.lines),
        "ids": ids_line(),
        "refs": beats(refs) if refs else "（参考の指定なし）",
        "source": critic_source(video, ranges or [], rows, extra or []),
    }, {"cards": "カード", "table": "原稿の表", "lint": "lint", "refs": "参考の拍", "source": "字幕"})
    sheet_gate("critic", parts)
    return text


# ---------- 作文者へ ----------
#
# 2026-11-26（#1457、帳面 F-101）: 作文者の1枚は、**固定の頼む文＋見本（`writer_pairs.md`）＋その回の材料**だけ。
# 2026-12-25（#2017、決定の記録 0147）: 固定の頼む文を、30行の1枚 `writer_sheet.md` に替えた。前の `writer_prompt.md` は、前の作り方を名指した回だけ。
# 前は帳面からカード48枚・方針・当て表を毎回組み、⑥の1枚は 162,225字だった。指摘が増えるたびに勝手に長くなり、誰も長さを見ていなかった。
# いまは道具が3つと合計を数え、上限を越えたら渡さない（どこが何字かを出して止まる）。頼む文を変えるのはチケットで、前後はコミットに残す。

PAIRS_TMPL = REFS / "writer_pairs.md"
WRITER_MAX = {"頼む文": 6000, "題の型": 1000, "見本": 3000, "材料": 8000}
# 題の型（2026-12-21 #1403 の書き置き、帳面 F-122「題は数字で見極めた型で3案」）。調べ担当の表の「バズる題の型3つ」の節を
# そのまま差し込む。表が無いうちは帳面 F-122 の決まり（帳面で伸びた形の3つ）。1,000字を越える節は渡さない（表の側で詰める）
TITLE_STUDY = REFS / "title_study_2026-12.md"
TITLE_HEAD = re.compile(r"^(#+)\s.*バズる題の型3つ")
TITLE_FALLBACK = re.compile(r"表が無いうちは帳面の3つ:\s*(.+?)。どの案も")   # 帳面 F-122 の決まりの、型の3つ
WRITER_TOTAL = 20000
WRITER_PAD = 30   # spec・plan に書いた時刻の前後に足す秒（30秒ごとの字幕なら前後1行ずつ）

# ---------- 1枚の上限（2026-11-27、帳面 F-101） ----------
#
# 前は作文者の1枚だけが止まり、本編集の1枚は上限の2万字を越えても「注意」を出して渡していた（見張りの中でしか効かなかった）。
# 批評役の1枚には上限が無かった。**どの1枚も、上限を越えたら渡さない**（どの節が何字かを出して、終了コード 2 で止まる）。
# 固定の頼む文（references/ の雛形）も、ファイルごとに上限を置く。雛形が膨らむと、どの回の1枚も一緒に膨らむから。
# 上限は MARK より下の、担当に渡る字で数える。上げるときはチケットで（前後はコミットに残る）
FIXED_MAX = {
    "writer_sheet.md": 2500,           # 30行の1枚。行の数は SHEET_LINES
    "writer_prompt.md": 6000,          # = WRITER_MAX["頼む文"]（前の作り方の回だけ）
    "reader_prompt.md": 800,           # 見せる前の読み手（記録を渡さない2人）
    "writer_pairs.md": 3000,           # = WRITER_MAX["見本"]
    "viewer_critic_prompt.md": 3000,   # = VIEWER_MAX
    "fact_check_prompt.md": 2000,      # = FACT_MAX
    "editor_prompt.md": 10000,         # 本編集の1枚（2万字）の半分まで。残りは回ごとの表・素材・帳面
    "critic_prompt.md": 9000,
}
SHEET_MAX = {
    "writer": WRITER_TOTAL,
    "edit": 20000,     # = EDIT_MAX（#1011）
    "reader": 2000,    # 頼む文 800 ＋ 題と原稿の行だけ
    "viewer": 6000,    # 頼む文 3,000 ＋ 題の札と原稿の行と画の短い説明
    "fact": 20000,     # 頼む文 2,000 ＋ 原稿 ＋ 字幕（16,000 まで）。F-101 の「合わせて2万字」
    # 批評役（流れでは使わない前の関所）はカードの決まりを全文で入れるので、ほかより大きい。越えたら、カードの形か字幕を削る
    # （2026-12-22 に畳んで、本物の2回で 37,000〜38,500字。帳面 F-085）
    "critic": 50000,
}
# 機械の関所の名前。帳面の当てる場所が `brief:<名前>` で名指す（`ledger.py --check` がこの鍵を引いて、在るかを見る）
GATES = {
    "writer_size": "作文者の1枚: 頼む文 6,000・題の型 1,000・見本 3,000・材料 8,000・合わせて 2万字を1つでも越えたら渡さない",
    "edit_size": "本編集の1枚: 2万字を越えたら渡さない（節ごとの字数を出す）",
    "critic_size": "批評役の1枚: 5万字を越えたら渡さない",
    "viewer_size": "視聴者役の1枚: 6,000字を越えたら渡さない",
    "sheet_lines": "原稿を書く人の1枚（writer_sheet.md）: 字の入った行が30行を越えたら渡さない（決定の記録 0147）",
    "reader_size": "見せる前の読み手の1枚: 2,000字を越えたら渡さない。画の説明・企画・意図を入れない（CW-4）",
    "fact_size": "事実の確かめ役の1枚: 2万字を越えたら渡さない",
    "fixed_size": "固定の頼む文（references/*_prompt.md・writer_pairs.md）が、ファイルごとの上限を越えたら、どの1枚にも入れない",
    "no_chat": "作文者の1枚にチャットの本文を入れない（帳面 F-048）",
    "read_mask": "字幕の中の、本人が読み上げた視聴者さんの書き込みを伏せる（帳面 F-048）",
    "tool_calls": "本編集の雛形に書いた道具と引数が、いまの道具に在る（無ければ作らない）",
    "viewer_pass": "本編集の1枚: 今の原稿の指紋つきの視聴者役の返事（viewer*.txt）が無い・ストレス1以上の行が残るなら作らない（帳面 F-100）",
    "pick_order": "本編集の1枚の素材の節に、画の選びかた（原稿は変えない・その物が写る → 綺麗 → 画質の足切り）を決まりとして入れる（帳面 F-123）",
    "material_order": "本編集の1枚の素材の節の頭に、素材の順番（あやとが渡した動画 → 配信の動画 → 静止画は動画の無い行だけ）を決まりとして入れる（帳面 F-094）",
    "voice_emotion": "声に渡す字の雛形（--voice-lines）: 行ごとの気持ちの欄 emotion を置き、spec の行の気持ちは tts_text の頭の [印] にする（字幕には入れない。帳面 F-107）",
}


def sheet_gate(who: str, parts: dict) -> None:
    """1枚の上限。越えたら、節ごとの字数を出して止まる（ValueError）。parts は 節 → 字（合わせて1枚の全部）。"""
    total, cap = sum(parts.values()), SHEET_MAX[who]
    if total > cap:
        sizes = "・".join(f"{k} {v:,}字" for k, v in sorted(parts.items(), key=lambda kv: -kv[1]))
        raise ValueError(f"{who} の1枚が {total:,}字で、上限 {cap:,}字を越えた — {sizes}（大きい節から削る。上限は上げない）")


def parts_of(tmpl: str, values: dict, names: dict) -> tuple:
    """雛形に埋めた1枚と、節ごとの字数（names に載せた欄はその名前で、残りは「雛形」にまとめる）。"""
    text = fill(tmpl, values)
    parts = {names[k]: len(v) * fill(tmpl, {kk: ("\0" if kk == k else "") for kk in values}).count("\0")
             for k, v in values.items() if k in names}
    parts["雛形"] = len(text) - sum(parts.values())
    return text, parts


def fixed_text(path: Path) -> str:
    """固定のファイルのうち、線（MARK）より後ろ（担当に渡る字）。`FIXED_MAX` に載ったファイルが上限を越えたら止まる。"""
    text = path.read_text(encoding="utf-8").split(MARK, 1)[-1].strip("\n") + "\n"
    cap = FIXED_MAX.get(path.name) if path.parent == REFS else None
    if cap is not None and len(text) > cap:
        raise ValueError(f"固定の頼む文 {path.name} が {len(text):,}字で、上限 {cap:,}字を越えた"
                         "（決まりの中身を変えずに削る。変えるときはチケットで。帳面 F-101）")
    return text


def sheet_lines(text: str) -> int:
    """30行の1枚のうち、書く人が読む字の入った行（差し込む題の型・見本・材料の節より前）。"""
    return sum(1 for ln in text.split("\n## 題の型", 1)[0].splitlines() if ln.strip())


def writer_paper(method: str | None = None) -> Path:
    """作文者に渡す頼む文。前の作り方を名指した回だけ、前の頼む文（紙が替わって毎日の1本が止まらないように。決定の記録 0140）。"""
    return WRITER_TMPL_BASE if method == BASE_METHOD else WRITER_TMPL


def plan_points(plan: Path, videos: list) -> dict:
    """企画（plan.md）の行に書いた配信の時刻を、回ごとに {回: [秒]}。行ごとに、回を書かない時刻は最初の回。"""
    rows = [{"why": ln} for ln in plan.read_text(encoding="utf-8").splitlines()]
    return cited_points(rows, videos)


def used_ranges(videos: list, spec: Path | None, plan: Path | None) -> dict:
    """spec の行（why・src）か plan に書いた時刻の前後 WRITER_PAD 秒を、回ごとに。--video の回だけ。"""
    pts = {}
    if spec:
        rows = json.loads(spec.read_text(encoding="utf-8")).get("rows") or []
        for v, ps in cited_points(rows, videos).items():
            pts.setdefault(v, []).extend(ps)
    if plan:
        for v, ps in plan_points(plan, videos).items():
            pts.setdefault(v, []).extend(ps)
    return {v: merge_ranges(pts.get(v, []), WRITER_PAD) for v in videos}


def material(video, ranges: list, about: str, extra: list, spec: Path | None = None, plan: Path | None = None) -> str:
    """その回の材料: まとめ役から（誰に向けてか・基本線）＋ 使う区間の字幕（読み上げた書き込みは伏せる）。"""
    videos = videos_of(video)
    per = used_ranges(videos, spec, plan) if (spec or plan) else (video_ranges(videos, ranges) if ranges else {})
    bare = [v for v, rs in per.items() if not rs]
    if bare:
        raise ValueError(f"区間の無い回がある: {'・'.join(bare)}（--range {bare[0]}@H:MM:SS-H:MM:SS で渡す）")
    parts = [f"### まとめ役から\n\n{about.strip()}"] if about.strip() else []
    for v, rs in per.items():
        tr, lines, k = masked_lines(v, rs)
        meta = "。".join(x for x in (stream_title(tr), masked_note(k) if k else "") if x)
        body = "\n".join(f"‹{t // 3600}:{t % 3600 // 60:02d}:{t % 60:02d}› {x}" for t, x in buckets(lines))
        parts.append(f"### {v}" + (f"（{meta}）" if meta else "") + f"\n\n{body}")
    for p in extra:
        block, _ = extra_block(p)
        parts.append("### " + block)
    return "\n\n".join(parts) or "（材料なし。`--video` と `--range` を渡す）"


def buckets(lines: list, step: int = 30) -> list:
    """字幕の行を30秒ごとの1行に寄せる [(始めの秒, 字)]。言うたびに時刻の付いた字幕（captions）は、時刻の印だけで材料の4割になる。"""
    out = []
    for ln in lines:
        m = TIME.match(ln)
        if not m:
            continue
        t = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3))
        k, x = t // step * step, m.group(4).strip()
        if out and out[-1][0] == k:
            out[-1] = (k, f"{out[-1][1]} {x}".strip())
        else:
            out.append((k, x))
    return out


def title_types(study: Path | None = None, led=None) -> str:
    """作文者の1枚の「題の型」（F-122）。表の「バズる題の型3つ」の見出しの下から、同じ深さの次の見出しまで。無ければ帳面 F-122 の決まり。
    同じ見出しが2つ以上あれば**いちばん後ろ**（日付の付いた表は本文を直さず、追記の節で入れ替える。2026-12-21 夜に型Bを入れ替えた）。"""
    p = study or TITLE_STUDY
    lines = p.read_text(encoding="utf-8").splitlines() if p.exists() else []
    for i in range(len(lines) - 1, -1, -1):
        m = TITLE_HEAD.match(lines[i])
        if not m:
            continue
        body = []
        for x in lines[i + 1:]:
            h = re.match(r"^(#+)\s", x)
            if h and len(h.group(1)) <= len(m.group(1)):
                break
            body.append(x)
        if "\n".join(body).strip():
            return "\n".join(body).strip() + f"\n\n（出どころ: `{p.name}`）"
    it = (led or ledger_mod.load()).items.get("F-122")
    rule = flat(it.fields.get("決まり", "")) if it else ""
    # 決まりの全文（約400字）のうち、書きかた（名乗り・根拠・◎）は頼む文の「書く前に決める」3 に在る。型の3つだけを渡す
    m = TITLE_FALLBACK.search(rule)
    body = re.sub(r"\s*(?=[②③])", "\n", m.group(1)) if m else rule
    return f"（数字の表 `{p.name}` の節がまだ無いので、帳面 F-122 の3つ）\n{body}"


def writer_sizes(prompt: str, pairs: str, mat: str, titles: str = "") -> dict:
    return {"頼む文": len(prompt), "題の型": len(titles), "見本": len(pairs), "材料": len(mat)}


def size_line(sizes: dict, total: int) -> str:
    return "・".join(f"{k} {v:,}字（上限 {WRITER_MAX[k]:,}）" for k, v in sizes.items()) + f"・合わせて {total:,}字（上限 {WRITER_TOTAL:,}）"


def assign_head(hid: str | None = None, rows: list | None = None) -> dict:
    """この回の肩書きの言い方（F-119 の A/B テスト）。既定は台帳 posted.json の順番で次の候補。--head で名指しもできる。"""
    if hid:
        h = persona_ab.by_id(hid)
        if h is None or h not in persona_ab.heads():
            raise ValueError(f"--head {hid} は言い方の候補（persona_ab.json）に無い: " + "・".join(x["id"] for x in persona_ab.heads()))
        return h
    return persona_ab.next_head(rows)


def build_writer(video, ranges: list, about: str, chat: bool, extra: list, spec: Path | None = None,
                 plan: Path | None = None, prompt: Path | None = None, pairs: Path | None = None,
                 study: Path | None = None, head: str | None = None, rows: list | None = None) -> tuple:
    """作文者の1枚と、節ごとの字数。上限（WRITER_MAX・WRITER_TOTAL）を1つでも越えたら止まる（ValueError に字数）。
    題の型の終わりに、この回に割り当てた肩書きの言い方を1行足す（3案ともその言い方で。spec の head に id。lint の T-HEAD）。"""
    if chat:
        raise ValueError("作文者の1枚にチャットの本文は入れない（視聴者の書き込みで話を動かさない。帳面 F-048）。--chat を外す")
    tmpl = fixed_text(prompt or WRITER_TMPL)
    if (n := sheet_lines(tmpl)) > SHEET_LINES and (prompt or WRITER_TMPL) == WRITER_TMPL:
        raise ValueError(f"{WRITER_TMPL.name} が {n}行で、上限 {SHEET_LINES}行を越えた（1行足すときは1行減らす。残りは rules_table.md へ）")
    ex = fixed_text(pairs or PAIRS_TMPL).strip("\n")
    mat = material(video, ranges, about, extra, spec, plan)
    tt = title_types(study) + "\n\n" + persona_ab.brief_line(assign_head(head, rows))
    sizes = writer_sizes(tmpl, ex, mat, tt)
    text = fill(tmpl, {"TITLES": tt, "PAIRS": ex, "MATERIAL": mat})
    over = [k for k, v in sizes.items() if v > WRITER_MAX[k]]
    if over or len(text) > WRITER_TOTAL:
        hint = "（材料は --spec か --plan で使う区間に切るか、--range を狭める）" if "材料" in over or len(text) > WRITER_TOTAL else ""
        raise ValueError(f"上限を越えた: {'・'.join(over) or '合わせて'} — {size_line(sizes, len(text))}{hint}")
    return text, sizes


# ---------- 何も知らない視聴者役・事実の確かめ役（2026-11-26 #1457） ----------
#
# 前の批評役は、帳面のカードと書き起こしを読んでいたので、初見のつまずき（前提が無い・唐突）に気づけなかった。2つに分ける:
# 視聴者役は**題の札と、原稿の行と、画の短い説明だけ**を読む（字幕・企画・意図は渡さない）。事実の確かめ役は、原稿の行と根拠の時刻の字幕を読む。

VIEWER_TMPL = REFS / "viewer_critic_prompt.md"
FACT_TMPL = REFS / "fact_check_prompt.md"
VIEWER_MAX = 3000
FACT_MAX = 2000
# 画の説明から、配信の時刻・回・確かめの印・その場の声の写しを落とす（初見の人には見えない字）
VIS_DROP = (re.compile(r"\d+(?:\.\d+)?[〜~]\d+(?:\.\d+)?秒[:：]?\s*"), re.compile(r"【[^】]*】"), re.compile(r"[（(]「[^」]*」[）)]"), TOKEN, re.compile(r"[〜~]\s*(?=\s|$)"))


def visual_text(v: str) -> str:
    for rx in VIS_DROP:
        v = rx.sub("", v)
    return re.sub(r"\s+", " ", v).strip(" 　・、")


def script_rows(script: Path, spec: Path | None) -> tuple:
    """（題の札, [(行, spec の行)]）。題の札は spec の title_card、無ければ1行目。"""
    c = lint_mod.build(script, spec=spec)
    rows = c.rows or [{} for _ in c.lines]
    return (c.title_card or (c.lines[0] if c.lines else "")).replace("\n", " "), list(zip(c.lines, rows))


def build_viewer(script: Path, spec: Path | None = None) -> str:
    tmpl = fixed_text(VIEWER_TMPL)
    if len(tmpl) > VIEWER_MAX:
        raise ValueError(f"視聴者役の頼む文が {len(tmpl):,}字で、上限 {VIEWER_MAX:,}字を越えた")
    card, rows = script_rows(script, spec)
    out = [f"題の札: {card}"]
    for i, (ln, r) in enumerate(rows, 1):
        vis = visual_text(str(r.get("visual") or ""))
        out.append(f"{i}. {ln}" + (f"｜画: {vis}" if vis else ""))
    body = "\n".join(out) + "\n"
    sheet_gate("viewer", {"頼む文": len(tmpl), "原稿": len(body)})
    return tmpl + body


READER_TMPL = REFS / "reader_prompt.md"


def build_reader(script: Path, spec: Path | None = None) -> str:
    """見せる前の読み手（CW-4）へ。**題と、原稿の行だけ**。画の説明・根拠・企画・意図を入れない。"""
    tmpl = fixed_text(READER_TMPL)
    card, rows = script_rows(script, spec)
    body = f"題: {card}\n" + "\n".join(f"{i}. {ln}" for i, (ln, _) in enumerate(rows, 1)) + "\n"
    sheet_gate("reader", {"頼む文": len(tmpl), "原稿": len(body)})
    return tmpl + body


def build_fact(script: Path, spec: Path | None, video, ranges: list, extra: list) -> str:
    tmpl = fixed_text(FACT_TMPL)
    if len(tmpl) > FACT_MAX:
        raise ValueError(f"事実の確かめ役の頼む文が {len(tmpl):,}字で、上限 {FACT_MAX:,}字を越えた")
    card, rows = script_rows(script, spec)
    out = ["### 原稿", "", f"0. 題の札: {card}"]
    for i, (ln, r) in enumerate(rows, 1):
        why = short(str(r.get("why") or ""), 160)
        out.append(f"{i}. {ln}" + (f"｜根拠: {why}" if why else ""))
    use_spec = spec or (lint_mod.spec_for(script) if lint_mod.spec_for(script).exists() else None)
    mat = material(video, ranges, "", extra, use_spec if not ranges else None)
    if len(mat) > WRITER_MAX["材料"] * 2:
        raise ValueError(f"字幕が {len(mat):,}字で、上限 {WRITER_MAX['材料'] * 2:,}字を越えた（spec の why に根拠の時刻を書くか、--range を狭める）")
    body = "\n".join(out) + "\n\n"
    sheet_gate("fact", {"頼む文": len(tmpl), "原稿": len(body), "字幕": len(mat) + 1})
    return tmpl + body + mat + "\n"


# ---------- 本編集の担当へ（edit） ----------

# 本編集の段に効く分類。題のうち「札」（書き出しで焼く題の札）の決まりも、ここで当てる（F-015・F-030・F-043）
EDIT_CATS = ("画", "音", "投稿")
CARD_WORD = "札"
EDIT_DO = 50       # 帳面の項目の「する」の1行の字数（2026-11-27 に 100 → 70。フランス A の1枚が上限の2万字の手前にいた。
                   # 2026-12-10 に 70 → 55。作業枝と master の帳面を寄せて項目が 116 になり、フランス A がまた上限を越えた）
                   # 2026-12-18 に 55 → 50。12/17 に F-079 の題を書き足して、フランス A の1枚が上限を1字越えた（brief_selftest の e_fill ほか）
EDIT_TITLE = 44    # 本編集の1枚に書く帳面の項目の題の字数（2026-12-18。題の長い画の項目が増え、案の節まで名指す対照（e_scope）で
                   # 1枚が上限を越えた。題の頭に決まりの要があり、全文は帳面にある。「する」の1行と同じ扱い）
EDIT_MAX = 20000   # 1枚の字数の上限（#1011）。越えたら雛形か抜き出しを削る。担当が毎回の呼び出しで読み直す量（SHEET_MAX["edit"]。越えたら止まる）
# 企画の節のうち、本編集で読む小節の見出し。ほかは原稿の段の記録（拍の写し・【足】・確かめた事実）と往復の記録
EDIT_HEADS = re.compile(r"本編集|書き出し|取り込み|似た見た目|(?<!企)画|0秒目|冒頭|決めごと|決定|あやとの直し|気をつけ|素材|カット|^声$|投稿")
PAT_HEAD = re.compile(r"^## ([A-Z])[\s　]")
HEAD = re.compile(r"^(#{1,4}) (.+)$")
# 配信の videoId（11字・大文字と小文字が混ざる）。「france-2025」のような回の名前は拾わない
VID = re.compile(r"(?<![A-Za-z0-9_-])(?=[A-Za-z0-9_-]*[a-z])(?=[A-Za-z0-9_-]*[A-Z])[A-Za-z0-9_-]{11}(?![A-Za-z0-9_-])")
TOOL_REF = re.compile(r"(?<![\w./-])((?:[\w.-]+/)*[\w-]+\.py)\b")
FLAG = re.compile(r"(?<![\w-])(--[a-z][a-z0-9-]*)")


def rel(p: Path) -> str:
    try:
        return str(p.resolve().relative_to(ROOT))
    except ValueError:
        return str(p)


def pick(episode: Path, pattern: str | None) -> tuple:
    """回の置き場と案 →（版の置き場, 原稿, 接尾辞）。置き場が版（p1）でなければ、原稿のある いちばん新しい版。"""
    ep = episode if episode.is_absolute() else ROOT / episode
    if not ep.is_dir():
        raise FileNotFoundError(f"{episode} が無い（shorts/videos/ の下の回の置き場）")
    if not list(ep.glob("script*.txt")):
        vers = [d for d in ep.iterdir() if d.is_dir() and re.fullmatch(r"p\d+", d.name) and list(d.glob("script*.txt"))]
        if vers:
            ep = max(vers, key=lambda d: int(d.name[1:]))
    sfx = f"_{pattern}" if pattern else ""
    sc = ep / f"script{sfx}.txt"
    if not sc.exists():
        have = sorted(p.name for p in ep.glob("script*.txt"))
        raise FileNotFoundError(f"{rel(sc)} が無い（在るのは {'・'.join(have) or 'なし'}。案は --pattern で）")
    return ep, sc, sfx


def files_of(vdir: Path, sfx: str, sid: str) -> dict:
    """その案の記録の置き場（名前の決まりは、案の印 `_A` か、版の id `p2` か）。"""
    return {"原稿": vdir / f"script{sfx}.txt", "spec": vdir / f"spec{sfx}.json", "上書き": vdir / f"overrides{sfx}.json",
            "指示書": vdir / f"edit_{sid}.json", "声の字": vdir / f"voice_lines{sfx}.json",
            "検査の記録": vdir / f"qa_{sid}.md", "投稿の文": vdir / f"post_{sid}.json"}


# 帳面

def edit_items(led=None) -> list:
    """本編集の1枚に入れる項目: 画・音・投稿と、題の札の項目のうち書き出しで当てるもの（人の目か `check:`）。

    題の札の項目でも、当てる場所が書く段・批評役・lint だけのもの（F-043・F-057 の題の言い回し）は原稿の段で決まり、
    本編集の担当は題の札の字を変えないので入れない（2026-12-10。作業枝と master の帳面を寄せて、1枚が上限を越えた）。
    """
    led = led or ledger_mod.load()
    return [it for it in led.items.values()
            if it.category in EDIT_CATS or (it.category == "題" and CARD_WORD in it.title
                                            and (ledger_mod.HUMAN in it.place or it.checks))]


def check_only(it) -> bool:
    """当てる場所が `check:` だけ（人の目も批評役も名指していない）。書き出しの検査が落とすので、名前だけでよい。"""
    return bool(it.checks) and ledger_mod.HUMAN not in it.place and "批評役" not in it.place


def rule_do(it, width: int = 100) -> str:
    """決まりの「する」の側（「しない —」より前）を width 字まで。

    2026-11-25 に 120 → 100 字（帳面の画の項目が増え、回の型の節を足して、1枚が上限の2万字を越えたため。全文は帳面にある）。
    """
    s = re.split(r"[。\s]*しない\s*[—―-]", it.fields.get("決まり", ""))[0]
    s = re.sub(r"\s+", " ", re.sub(r"^\s*する\s*[—―-]\s*", "", s)).strip()
    return s if len(s) <= width else s[: width - 1] + "…"


def edit_ledger_block(led=None) -> str:
    """帳面の画・音・投稿（と題の札）の項目。検査だけが落とす項目は名前だけ、検査と人の目の項目は題と検査の名前（`（similar_run ＋人の目）`）、
    人の目だけの項目は題の1行（2回以上・絶対の項目は「する」の1行つき）。"""
    items = edit_items(led)
    machine = [it for it in items if check_only(it)]
    out = []
    for it in items:
        if it in machine:
            continue
        times = f"（{it.times}回）" if it.times > 1 else ""
        # 「する」の1行は、2回以上言われたか「絶対」の項目で、検査（`check:`）がまだ当てていないものだけ（2026-11-27。全部に付けると
        # 帳面が増えるたびに1枚が2万字を越えた。検査が当てる項目は、その名前を書けば summary.json の合否で分かる。全文は帳面にある）
        if it.checks:
            do = f"（{'/'.join(sorted(it.checks))} ＋人の目）"
        elif ledger_mod.guard_target(it):
            do = f"\n  する: {rule_do(it, EDIT_DO)}"
        else:
            do = ""
        # 分類（画・音・投稿）は書かない（2026-12-10。作業枝と master の帳面を寄せて項目が 116 になり、1枚が上限を越えた。
        # 題で分かる。検査の名前の頭の「検査」も、7 の表と同じ名前なので書かない）
        title = it.title if len(it.title) <= EDIT_TITLE else it.title[: EDIT_TITLE - 1] + "…"
        out.append(f"- **{it.id}** {title}{times}{do}")
    if machine:
        out.append("- 検査が見る（`summary.json` の合否を読むだけ）: "
                   + "・".join(f"{it.id} {'/'.join(sorted(it.checks))}" for it in machine))
    return "\n".join(out)


# 原稿の表

def edit_rows(edit: Path, n: int):
    """書き出した指示書の、行ごとの（始め秒, 終わり秒, カット）。行の数が原稿と違えば None（前の原稿で組んだもの）。"""
    if not edit.exists():
        return None
    m = json.loads(edit.read_text(encoding="utf-8")).get("meta") or {}
    rs, fps = m.get("rows") or [], float(m.get("fps") or 30)
    if len(rs) != n:
        return None
    return [(r["from"] / fps, (r["from"] + r["frames"]) / fps, r.get("cuts") or []) for r in rs]


def text_cell(r: dict, card: str | None) -> str:
    m = []
    if r.get("card") and card:
        m.append(f"題の札「{card.replace(chr(10), ' ')}」")
    if r.get("big"):
        m.append("【大】")
    if r.get("corner_note"):
        m.append(f"注「{r['corner_note']}」")
    if r.get("mood") and r["mood"] != "plain":
        m.append(r["mood"])
    if r.get("telop") and not r.get("card"):
        m.append(r["telop"])
    return "・".join(m)


def edit_table(c, rows: list, real, card: str | None) -> str:
    est = seconds(c.lines)
    head = ["| # | 秒 | 声（原稿） | 素材の時刻 | 画（spec の狙い） | 字（札・【大】・注・感情） |",
            "| ---: | --- | --- | --- | --- | --- |"]
    out = []
    for i, (ln, r) in enumerate(zip(c.lines, rows), 1):
        a, b, src = real[i - 1] if real else (est[i - 1][0], est[i - 1][1], r.get("src") or [])
        out.append(f"| {i} | {a:.1f}–{b:.1f} | {ln} | {short(' ・ '.join(src), 60)} | {short(r.get('visual', ''), 70)}"
                   f" | {short(text_cell(r, card), 50)} |")
    return "\n".join(head + out)


def mismatch(c, spec: dict | None) -> list:
    """原稿（決まった字）と spec の行の食い違い。spec が前の原稿のままだと、違う字で声と字幕を作る。"""
    rs = (spec or {}).get("rows")
    if not rs:
        return []
    if len(rs) != len(c.lines):
        return [f"spec の行 {len(rs)} と原稿の行 {len(c.lines)} が合わない（spec を原稿に合わせて直す）"]
    return [f"{i}行目: spec の字「{short(r.get('line', ''), 24)}」が原稿と違う" for i, (ln, r) in enumerate(zip(c.lines, rs), 1)
            if _norm(r.get("line", "")) != _norm(ln)]


# 企画の節

def plan_heads(lines: list, pattern: str | None) -> list:
    """企画の見出し（始め・終わりの行・深さ・字・字数）のうち、その案の節と、どの案にも属さない節のもの。"""
    heads = [(i, len(m.group(1)), m.group(2).strip()) for i, ln in enumerate(lines) if (m := HEAD.match(ln))]
    out, owner = [], None
    for k, (i, lv, text) in enumerate(heads):
        if lv <= 2:
            m = PAT_HEAD.match(lines[i])
            owner = m.group(1) if m else None
        if pattern and owner and owner != pattern:
            continue
        j = heads[k + 1][0] if k + 1 < len(heads) else len(lines)
        out.append((i, j, lv, text, sum(len(x) + 1 for x in lines[i:j])))
    return out


def decision(lines: list) -> str:
    """企画の頭（最初の ## より前）の、最初の引用（あやとの決定を置く所）。"""
    out = []
    for ln in lines:
        if ln.startswith("## "):
            break
        if ln.startswith(">"):
            out.append(ln)
        elif out:
            break
    s = "\n".join(out)
    return s if len(s) <= 900 else s[:899] + "…"


def ingest_excerpt(lines: list, heads: list, plan: Path, cap: int = 3200) -> tuple:
    """企画の取り込みの節（どの配信のどの区間を、どの行に当てるために取ったか）。無ければ (None, 案内)。"""
    for i, j, _lv, text, _n in heads:
        if "取り込み" not in text:
            continue
        body = "\n".join(ln for ln in lines[i + 1:j] if ln.strip() != "---").strip()
        if len(body) > cap:
            body = body[:cap].rsplit("\n", 1)[0] + f"\n…（続きは {rel(plan)} の L{i + 1}–{j}）"
        return i, f"企画の「{text}」（{rel(plan)} L{i + 1}–{j}）:\n\n{body}"
    return None, "企画に取り込みの節が無い。素材の時刻は上の原稿の表の「素材の時刻」（spec の `src`）"


def plan_map(heads: list, plan: Path, have_spec: bool, inlined) -> str:
    read, skip, skip_n = [], 0, 0
    for i, j, lv, text, n in heads:
        if lv == 1:
            continue
        if i == inlined:
            read.append(f"  - L{i + 1}–{j}（{n:,}字）{text} … 下の「素材」に入れた")
        elif EDIT_HEADS.search(text) or (not have_spec and text.startswith("原稿")):
            read.append(f"  - L{i + 1}–{j}（{n:,}字）{text}")
        else:
            skip += 1
            skip_n += n
    return (f"- 企画の節（`{rel(plan)}`）で読むのは次の小節だけ。ほかの {skip} 小節（計 {skip_n:,}字）は原稿の段の記録・往復の記録で、読まない:\n"
            + ("\n".join(read) or "  - （本編集に効く小節が無い）"))


# 素材

def stream_ids(vdir: Path, spec: dict | None) -> list:
    """この回が使う配信の videoId（回の置き場の名前・行の video / src_video・spec の `_note`）。

    `_note` に時間軸の割り当て（`2:=Lmk2lp9iFQ8`）があれば、それだけを使う。`_note` には「使わない配信」も書いてある。
    """
    note = str((spec or {}).get("_note", ""))
    axis = re.findall(r"\d+:=(" + VID.pattern + ")", note)
    cand = [vdir.parent.name] + ([" ".join(axis)] if axis else [note])
    cand += [json.dumps(r.get(k), ensure_ascii=False) for r in (spec or {}).get("rows", []) for k in ("video", "src_video")
             if r.get(k)]
    out = []
    for s in cand:
        for v in VID.findall(s):
            if v not in out:
                out.append(v)
    return out


SHEETS = re.compile(r"/sheets\.enc(\.\d{3})?$")


def clips_state(vid: str) -> str:
    """その配信の clips の暗号文が作業枝に在るか・コマ一覧の小さな封（`sheets.enc`。62c63c0e から）を持つか。

    封のある clips は `decrypt.py --sheets` で約1MB だけ取ればコマ一覧が読める。無い（前に頼んだ）clips は、
    mp4 の封（数十〜数百MB）を開いて手元で作るしかない。担当が開いてから分かるのでは遅いので、先に書く。
    """
    rel_ = f"shorts/.work/{vid}/clips"
    d = ROOT / rel_
    if (d / "manifest.json").exists():
        return "作業枝に在る・" + ("コマ一覧の封あり" if any(SHEETS.search("/" + p.name) for p in d.iterdir()) else "古い形")
    try:
        c = subprocess.run(["git", "-C", str(ROOT), "log", "-1", "--full-history", "--format=%H", "--diff-filter=AM", "--",
                            f"{rel_}/manifest.json"], capture_output=True, text=True, timeout=30, check=False).stdout.strip()
        if not c:
            return "取り込みの記録が無い"
        ls = subprocess.run(["git", "-C", str(ROOT), "ls-tree", "--name-only", c, f"{rel_}/"],
                            capture_output=True, text=True, timeout=30, check=False).stdout
    except (OSError, subprocess.SubprocessError):
        return "?"
    return f"下ろしてある（{c[:8]} の木に在る・" + ("コマ一覧の封あり）" if any(SHEETS.search(p) for p in ls.splitlines())
                                                else "古い形）")


# 素材の順番（帳面 F-094。あやと 2026-12-03 #1553「優先度は動画>静止画」「一カットずつが超重要」）。1枚の素材の節の頭に、
# 決まりとして毎回入れる。数は品質チェックの video_first（静止画のカットが 30% を越えたら落ちる）
MATERIAL_ORDER = ("- **素材の順番（F-094）:** あやとが渡した動画 → 配信の動画 → 静止画（カード・写真・絵）は動画の無い行だけ。"
                  "1カットずつ動画から探す（静止画 30% 越えで `video_first` が落ちる）。顔はぼかさない（`blur` を書かない。F-109）")

# 歌の場面（帳面 F-110。あやと 2026-12-03 #1554「歌ってるシーンが聞こえないし、カットしない」・2026-12-04 チャット「歌ってるシーン
# 長すぎる。ワンピースって腕を上げてるところで終わりで切って」）。印は build_edit.py が時間割まで運び、品質チェックの sing_len が
# 1場面 8秒を越えたら落とし、cut_length は3秒の決まりを当てない
SING_LINE = "- あやとが歌う場面のカットには `sing: true` を付ける。声は切らずに聞かせ、山の動きで終える（F-110）"


# 画の選びかた（帳面 F-123。あやと 2026-12-21 チャット「原稿と映像がぴったり合わなくてもいいから…映像を、なるべく綺麗な、
# なるべくそのものに合ってるもので画質が悪すぎないものを決めた優先の順に選ぶ」）。原稿は先に決まっていて、画は後から当てる。
# 足切りの画質は品質チェックの sharpness・hook_picture が測る
PICK_ORDER = ("- **画の選びかた（F-123）:** 原稿は決まっている。行の字は画に合わせて変えない。1カットずつ "
              "① その行の物・場面が写る → ② 綺麗 → ③ 画質が悪すぎない（足切り。`sharpness`）の順に選ぶ。"
              "①が無ければ同じ回の近い画（F-104 の `shows` に写っている物を書く）")


def material_block(vdir: Path, spec: dict | None, excerpt: str, scratch: str | None) -> str:
    parts = [MATERIAL_ORDER, PICK_ORDER, SING_LINE]
    if spec and spec.get("_note"):
        parts.append(f"- 時間軸（spec の `_note`）: {short(str(spec['_note']), 700)}")
    ids = stream_ids(vdir, spec)
    if ids:
        # 状態ごとにまとめる（同じ状態を配信の数だけ書かない。9配信のフランス A で、同じ字が8回並んでいた）
        by: dict = {}
        for v in ids:
            by.setdefault(clips_state(v), []).append(v)
        parts.append("- 配信と clips の暗号文（`shorts/.work/<videoId>/clips/`。開きかたは下の 1）: "
                     + " ／ ".join(f"{st}: {'・'.join(vs)}" for st, vs in by.items()))
    if scratch and ids:
        found = []
        for v in ids:
            for pat in (f"*/{v}/clips/index.json", f"*/*/{v}/clips/index.json", f"*/*/*/{v}/clips/index.json"):
                found += [p for p in Path(scratch).glob(pat) if p not in found]
        if found:
            parts.append("- 手元に開いた素材（`index.json`。開き直さずに使う）: "
                         + "・".join(f"`{p}`" + ("（`sheets/` あり）" if (p.parent / "sheets").is_dir() else "") for p in found[:12]))
        else:
            parts.append(f"- 手元に開いた素材は無い（`{scratch}` の3段下まで探した）。下の 1 で開く")
    parts.append("- コマ一覧: 「コマ一覧の封あり」の配信は `decrypt.py --sheets` で `<videoId>/clips/sheets/` だけ取る（下の 1）。"
                 "「古い形」（62c63c0e より前に頼んだ clips）は mp4 を開いて手元で作る")
    return "\n".join(parts) + "\n\n" + excerpt


# 声

def voice_lines(spec: dict) -> list:
    """声に渡す字の雛形（`tools/shorts/voice/` の lines_in の形）。かなに直すのは担当が `tts_text` を書き換えて。

    行ごとの気持ちの欄 `emotion`（帳面 F-107。Fish の感情の印の名前。`tools/shorts/voice/emotion.py list`）を必ず置く。
    spec の行に `emotion` があれば `tts_text` の頭に `[印]` を書いて渡し、無ければ空の欄のまま渡す（担当が決めて
    `emotion.py apply` で頭に写す。空のままだと `fish_web.py gen` が作らずに止まる）"""
    sid = spec.get("id") or "A"
    out = []
    for n, r in enumerate(spec["rows"], 1):
        if r.get("orig_voice"):  # 元の声の行（帳面 F-051）
            # 声は作らず、配信の本人の声を流す（build_edit.py が元の音を置く）。key の番号は行の番号のまま（その番号だけ欠ける）
            continue
        t = r.get("tts_text") or r["line"]
        emo = (r.get("emotion") or "").strip()
        if emo:  # 感情の印（帳面 F-107）は声に渡す字の頭にだけ。字幕（caption）には入れない
            t = f"[{emo}]{t}"
        out.append({"key": f"{sid}/{n:02d}", "plan": sid, "n": n, "caption": r["line"], "emotion": emo, "tts_text": t,
                    "bytes": len(t.encode("utf-8"))})
    return out


# 雛形の呼び出しと、いまの道具

def tool_path(ref: str):
    p = ROOT / ref
    if "/" in ref and p.is_file():
        return p
    hits = sorted((ROOT / "tools/shorts").glob(f"*/{Path(ref).name}"))
    return hits[0] if hits else None


def check_tools(text: str) -> None:
    """雛形に書いた道具（*.py）が在り、同じ行の `--引数` がその行のどれかの道具に在るか。無ければ止める。

    担当はこの1枚だけを読む。引数の名前が変わったのに雛形が古いままだと、担当は落ちてからソースを読みに行く（#1011 の元）。
    """
    stale = []
    for ln in text.splitlines():
        refs = TOOL_REF.findall(ln)
        if not refs:
            continue
        srcs = []
        for ref in refs:
            p = tool_path(ref)
            if p is None:
                stale.append(f"道具が無い: {ref}")
            else:
                srcs.append(p.read_text(encoding="utf-8"))
        for f in FLAG.findall(ln):
            if srcs and not any(f'"{f}"' in s for s in srcs):
                stale.append(f"{'・'.join(Path(r).name for r in refs)} に {f} が無い")
    if stale:
        raise KeyError("雛形（editor_prompt.md）の呼び出しが道具と食い違う: " + " / ".join(sorted(set(stale))))


def render_names() -> set:
    """作業枝に頼んだことのある書き出しの名前（`shorts/render/<名前>.json`。いま在るものと、下ろしたもの）。"""
    names = {p.stem for p in (ROOT / "shorts/render").glob("*.json")}
    # --full-history: 担当の枝で足して下ろした依頼は、merge の片側で消えて見えるので、既定の省略だと数えない
    try:
        out = subprocess.run(["git", "-C", str(ROOT), "log", "--full-history", "--format=", "--name-only", "--",
                              "shorts/render/"],
                             capture_output=True, text=True, timeout=60, check=False).stdout
    except (OSError, subprocess.SubprocessError):
        out = ""
    return names | {Path(p).stem for p in out.split() if re.fullmatch(r"shorts/render/[^/]+\.json", p)}


def suggest_name(vdir: Path, sid: str, qa: Path) -> str:
    """書き出しの名前の案（回の頭3字-案-版）。版は検査の記録に出てくる v<数> の次から、頼んだことのある名前を飛ばす。

    同じ名前で頼むと、下見の置き場と前の版の結果が重なる（F-010）。フランス A の v3 は、記録（qa_A.md）には
    v2 までしか無いのに、作業枝ではもう fra-a-v3 で頼まれていた。
    """
    base = re.sub(r"[^a-z0-9]", "", vdir.parent.name.lower())[:3] or "sh"
    vs = [int(x) for x in re.findall(r"(?<![A-Za-z0-9])v(\d+)(?![0-9])", qa.read_text(encoding="utf-8"))] if qa.exists() else []
    used, v = render_names(), max(vs, default=0) + 1
    head = f"{base}-{re.sub(r'[^a-z0-9]', '', sid.lower())}-v"
    while f"{head}{v}" in used:
        v += 1
    return f"{head}{v}"


SHELF_TOP = 5    # 1枚に並べる棚の上位の数（全部は shelf.json と shelf.jpg）


def shelf_block(shelf: Path | None, scratch: str) -> str:
    """素材の棚（`tools/shorts/footage/shelf.py` の shelf.json）の上位と、外した理由の数。無ければ作りかた。

    原稿を先に書いて画を後から探すと、画の無い行に弱い画が入る（#1690・帳面 F-116）。担当は棚から選ぶ。
    """
    if shelf is None or not shelf.exists():
        return "- **棚がまだ無い。** 画を選ぶ前に作る（下の 1）"
    d = json.loads(shelf.read_text(encoding="utf-8"))
    n = d.get("counts") or {}
    rows = [f"- `{shelf}`（候補 {n.get('candidates')}・棚 {n.get('shelf')}・フック可 {n.get('hook_ok')}・外した {n.get('excluded')}）。"
            "絵は `shelf.jpg`",
            "", "| 点 | フック | 素材・秒 | 鮮明さ |", "| --- | --- | --- | --- |"]
    for c in (d.get("items") or [])[:SHELF_TOP]:
        t = "" if c.get("t") is None else f"{c['t']:g}〜{c.get('to', c['t']):g}"
        rows.append(f"| {c.get('score', 0):.0f} | {'○' if c.get('hook_ok') else ''} | `{Path(c['file']).name}` {t} | "
                    f"{c.get('sharp'):.0f} |")
    reasons: dict = {}
    for c in d.get("excluded") or []:
        r = (c.get("excluded") or ["?"])[0].split("（")[0]
        reasons[r] = reasons.get(r, 0) + 1
    if reasons:
        rows += ["", "- 外した理由: " + "・".join(f"{k} {v}" for k, v in sorted(reasons.items(), key=lambda x: -x[1]))]
    if d.get("footage_missing"):
        rows.append(f"- 手元に写しが無い撮影の素材 {len(d['footage_missing'])}本（落として作り直す）")
    return "\n".join(rows)


PRESETS = ROOT / "tools/shorts/render/presets"
# 型の決めのうち、いまの道具で作れない物（BGM を山で止める・行ごとの BGM・題の札の語ごとの色…）。1枚に書くと、担当は
# 作れない物を作りに道具のソースを読みに行く（#1011 の元）。`edit_axis_2026-11.md` 6章の物は、字に「道具」が出る
NO_TOOL = re.compile(r"道具(を足す|が要る|は次の段|は6章)|6章")


def preset_types() -> dict:
    """回の型（`presets/<型>.json` の `_axis`）。{型: _axis}。"""
    out = {}
    for f in sorted(PRESETS.glob("*.json")):
        ax = json.loads(f.read_text(encoding="utf-8")).get("_axis") or {}
        out[ax.get("id") or f.stem] = ax
    return out


def axis_block(kind: str | None) -> str:
    """回の型の様式と、型の決め（`edit_axis_2026-11.md`）の要点（帳面 F-092）。型が無ければ、選ぶための5行の表。

    いまの道具で作れない物（`NO_TOOL`）は書かない。BGM の決めも書かない（止める・行ごとに下げるは道具が無い。音の大きさは様式に入っている）。
    """
    types = preset_types()
    if not kind:
        return ("**型がまだ決まっていない。** 題の答え（山）で1つ選び（" + "・".join(f"`{k}` {ax.get('type', '')}" for k, ax in types.items())
                + "）、まとめ役に `--type <型>` で1枚を作り直してもらう（2つにまたがる回は主の型。温泉は体験で、答えの味だけ食べ物の見た目を借りる）")
    if kind not in types:
        raise KeyError(f"--type {kind} は回の型に無い（{'・'.join(types)}）")
    ax = types[kind]
    ok = lambda s: isinstance(s, str) and s and not NO_TOOL.search(s)  # noqa: E731
    tel, sfx, cuts, com = ax.get("telop") or {}, ax.get("sfx") or {}, ax.get("cuts") or {}, ax.get("common") or {}
    lo, hi = (tel.get("big_per_video") or [None, None])[:2]
    s_lo, s_hi = (sfx.get("per_10s") or [None, None])[:2]
    out = [f"- **型: {ax.get('type')}**（`{kind}`）。回の様式を `{{\"extends\": \"presets/{kind}.json\", …回の帯など…}}` にする"]
    if ok(tel.get("caption")) and "今のまま" not in tel["caption"]:   # 「今のまま」は書いても何も変わらない
        out.append(f"- 字幕: {tel['caption']}")
    big = [b for b in tel.get("big_on") or [] if ok(b)]
    if big:
        out.append(f"- 大きい字（1本に{lo}〜{hi}回。その型の山の言葉だけ・同じ見た目を続けない）: " + "／".join(big))
    for k in ("giongo", "steps", "headings", "yen", "title_keyword", "memes"):
        if ok(tel.get(k)):
            out.append(f"- {tel[k]}")
    rules = [f"{r.get('on')} → {r.get('sfx')}" for r in sfx.get("rules") or [] if ok(r.get("on")) and ok(r.get("sfx"))]
    if rules:
        out.append(f"- 効果音（10秒に{s_lo:g}〜{s_hi:g}回。polish の `sfx` に置く。出来事のコマだけで、カット・写真の札・字の出には鳴らさない）: "
                   + "／".join(rules))
    shot = cuts.get("shot_s")
    note = "。".join(cuts[k] for k in ("close_up", "note") if ok(cuts.get(k)))
    cut_txt = "。".join(x for x in ((f"1カット{shot[0]:g}〜{shot[1]:g}秒" if shot else ""), note) if x)
    if cut_txt:
        out.append(f"- カット: {cut_txt}")
    avoid = [a for a in tel.get("avoid") or [] if ok(a)]
    if avoid:
        out.append("- しない: " + "／".join(avoid))
    return "\n".join(out)


def build_edit_brief(episode: Path, pattern: str | None, about: str, name: str | None, scratch: str | None,
                     kind: str | None = None, shelf: Path | None = None) -> str:
    vdir, script, sfx = pick(episode, pattern)
    spec_p = vdir / f"spec{sfx}.json"
    spec = json.loads(spec_p.read_text(encoding="utf-8")) if spec_p.exists() else None
    sid = (spec or {}).get("id") or pattern or vdir.name
    files = files_of(vdir, sfx, sid)
    c, rows = rows_of(script, spec_p if spec else None)
    real = edit_rows(files["指示書"], len(c.lines))
    plan = vdir / "plan.md"
    lines = plan.read_text(encoding="utf-8").splitlines() if plan.exists() else []
    heads = plan_heads(lines, pattern)
    at, excerpt = ingest_excerpt(lines, heads, plan)
    name = name or suggest_name(vdir, sid, files["検査の記録"])
    S = scratch.rstrip("/") if scratch else "<スクラッチパッド>"
    bgm = ((spec or {}).get("bgm") or {}).get("path") or "$S/bgm/pocket_csikos.mp3"
    if bgm.startswith(S + "/"):
        bgm = "$S" + bgm[len(S):]

    have = [f"`{p.name}`" + (f"（{len(c.lines)}行）" if k == "原稿" else "") for k, p in files.items() if p.exists()]
    make = [f"`{p.name}`" for k, p in files.items() if not p.exists() and k not in ("投稿の文", "原稿")]
    where = ["## この回の置き場", "",
             f"- 回: `{rel(vdir)}`・案 `{pattern or '—'}`（spec の id `{sid}`）・書き出しの名前 `{name}`（版ごとに変える。F-010）",
             f"- 在る: {'・'.join(have)}" + (f" ／ 無い（この段で作る）: {'・'.join(make)}" if make else "")]
    if real:
        where.append(f"- 前の版の指示書がある（`{files['指示書'].name}`）。直すときは spec と上書きを直して組み直す。前の版の検査は `{files['検査の記録'].name}`")
    for w in mismatch(c, spec):
        where.append(f"- !! {w}")
    dec = decision(lines)
    if dec:
        where.append("- 企画の頭の引用（あやとの決定・頼み）:\n" + "\n".join("  " + ln for ln in dec.splitlines()))
    if lines:
        where.append(plan_map(heads, plan, spec is not None, at))
    else:
        where.append(f"- 企画（`{rel(plan)}`）が無い")

    tmpl = EDIT_TMPL.read_text(encoding="utf-8")
    fixed_text(EDIT_TMPL)   # 雛形そのものの上限（FIXED_MAX）
    check_tools(tmpl.split(MARK, 1)[-1])
    text, parts = parts_of(tmpl, {
        "about": about.strip() or "（まとめ役が1〜3行で書く: 何の回のどの案か・この版で何をするか（初めての本編集／前の版の直し）・期限）",
        "where": "\n".join(where),
        "secs_from": (f"書き出した指示書 `{files['指示書'].name}` の実際の秒" if real
                      else "声を上限の倍率で読んだ見積もり（毎秒6.8字。声ができたら実物で測り直す）"),
        "table": edit_table(c, rows, real, c.title_card),
        "material": material_block(vdir, spec, excerpt, scratch),
        "ledger": edit_ledger_block(),
        "shelf": shelf_block(shelf, S),
        "gate_name": f"{rel(vdir)}:{sid}",
        "axis": axis_block(kind),
        "scratch": S, "bgm": bgm, "name": name, "sid": sid,
        "ep": rel(vdir), "pat_arg": f" --pattern {pattern}" if pattern else "",
        "spec": "$V/" + files["spec"].name, "ov": "$V/" + files["上書き"].name, "edit": "$V/" + files["指示書"].name,
        "vl": "$V/" + files["声の字"].name, "qa": "$V/" + files["検査の記録"].name,
    }, {"where": "置き場", "table": "原稿の表", "material": "素材", "ledger": "帳面", "axis": "回の型", "shelf": "素材の棚"})
    sheet_gate("edit", parts)
    return text


def episode_of(ep: str) -> str:
    """回の置き場（shorts/videos/<回> か、その版）から、回の名前。"""
    parts = Path(ep).resolve().parts
    if "videos" in parts[:-1]:
        return parts[len(parts) - parts[::-1].index("videos")]
    return parts[-2] if re.fullmatch(r"p\d+", parts[-1]) and len(parts) > 1 else parts[-1]


def sample_stops(a) -> list:
    """作り方を変えたあと、見本の返事の前に2つ目の回へ入るなら、止める訳（決定の記録 0140）。変わっていなければ空。"""
    sys.path.insert(0, str(ROOT / "tools" / "sample_gate"))
    import sample_gate  # noqa: E402
    if a.who == "edit":
        return sample_gate.stops("shorts", [episode_of(a.episode)], a.method, papers=True)
    if not a.video:
        return []
    # 回をまたぐ原稿は、全部で1本。見本の回を含んでいれば見本、含まなければ最初の回で見る
    m = sample_gate.stops("shorts", a.video[:1], a.method, papers=True)
    return [] if any(not sample_gate.stops("shorts", [v], a.method, papers=True) for v in a.video) else m


def main() -> int:
    ap = argparse.ArgumentParser(description="作文者・批評役・本編集の担当に渡す1枚を作る")
    sub = ap.add_subparsers(dest="who", required=True)
    w = sub.add_parser("writer", help="作文者へ（書く前）: 固定の頼む文＋見本＋その回の材料。上限を数える")
    w.add_argument("--video", action="append", default=[],
                   help="配信の videoId（streams/ の書き起こしから切る）。回をまたぐ原稿は何回でも")
    w.add_argument("--range", action="append", default=[],
                   help="[<videoId>@]H:MM:SS-H:MM:SS（何回でも）。回を書かなければ最初の --video の回")
    w.add_argument("--spec", help="材料を、この spec の行（why・src）に書いた時刻の前後30秒に切る（材料が8,000字を越えるとき）")
    w.add_argument("--plan", help="材料を、この企画（plan.md）に書いた時刻の前後30秒に切る")
    w.add_argument("--prompt", help="頼む文を差し替える（試すとき。既定は references/writer_sheet.md、--method base-2026-12 の回は writer_prompt.md）")
    w.add_argument("--pairs", help="見本を差し替える（試すとき。既定は references/writer_pairs.md）")
    w.add_argument("--titles", help="題の型の表を差し替える（既定は references/title_study_2026-12.md の「バズる題の型3つ」。無ければ帳面 F-122）")
    w.add_argument("--head", help="肩書きの言い方を名指す（persona_ab.json の id）。既定は台帳 posted.json の順番で次。"
                                  "週にまとめて書くときは、同じ言い方が続かないようにここで回す")
    w.add_argument("--chat", action="store_true", help="使わない（作文者の1枚にチャットの本文は入れない。帳面 F-048）。渡すと止まる")
    c = sub.add_parser("critic", help="批評役へ（関所）")
    c.add_argument("script")
    c.add_argument("--spec", help="spec.json（既定は原稿の隣）")
    c.add_argument("--video", action="append", default=[],
                   help="配信の videoId（streams/ の字幕を1枚に入れる。配信に無い言葉を批評役が当てるため）。回をまたぐ原稿は何回でも")
    c.add_argument("--range", action="append", default=[],
                   help="[<videoId>@]H:MM:SS-H:MM:SS（何回でも）。区間の無い回は、spec の why・src にその回で書いた時刻の前後30秒")
    c.add_argument("--as-of", help="承認済みの原稿を読み直すとき（lint の結果をその時点の決まりで出す。`lint.py --help`）")
    vw = sub.add_parser("viewer", help="何も知らない視聴者役へ（題の札・原稿の行・画の短い説明だけ）")
    vw.add_argument("script")
    vw.add_argument("--spec", help="spec.json（既定は原稿の隣）")
    rd = sub.add_parser("reader", help="見せる前の読み手へ（題と原稿の行だけ。同じ1枚を、別々の2人に渡す。CW-4）")
    rd.add_argument("script")
    rd.add_argument("--spec", help="spec.json（既定は原稿の隣）")
    fc = sub.add_parser("fact", help="事実の確かめ役へ（原稿の行と、根拠の時刻の前後の字幕）")
    fc.add_argument("script")
    fc.add_argument("--spec", help="spec.json（既定は原稿の隣。why・src の時刻で字幕を切る）")
    fc.add_argument("--video", action="append", default=[], help="配信の videoId。回をまたぐ原稿は何回でも")
    fc.add_argument("--range", action="append", default=[], help="[<videoId>@]H:MM:SS-H:MM:SS（渡すと spec の時刻でなく、この区間）")
    ed = sub.add_parser("edit", help="本編集の担当へ（声 → spec → 書き出し → 直す → 下見）")
    ed.add_argument("--episode", required=True, help="回の置き場（shorts/videos/<回> か、その版 p1）")
    ed.add_argument("--pattern", help="案（script_A.txt の A。案が1つの回は付けない）")
    ed.add_argument("--name", help="書き出しの名前（remote.py の --name。既定は検査の記録の版の次）")
    ed.add_argument("--scratch", help="作業の置き場（スクラッチパッド）。手元に開いた素材を探し、鍵・BGM の道を埋める")
    ed.add_argument("--viewer", help="視聴者役の返事（既定は原稿の隣の viewer*.txt。critic_viewer.py --keep が置く）。"
                                     "今の原稿の指紋が無い・✕ が残るなら1枚を作らない（F-100）")
    ed.add_argument("--voice-lines", help="1枚は作らず、声に渡す字の雛形を spec の tts_text からこの道に書く")
    ed.add_argument("--shelf", help="素材の棚（tools/shorts/footage/shelf.py の shelf.json）。上位を1枚に入れる（#1690）")
    ed.add_argument("--type", help="回の型（tools/shorts/render/presets の food・try・trouble・surprise・money）。"
                                   "その型の様式と編集の決めの要点を1枚に入れる（無ければ、選ぶための表）")
    c.add_argument("--ref", action="append", default=[], help="写す参考の略号（reference_beats.md の節。何回でも）")
    for p in (w, c, fc):
        p.add_argument("--transcript", action="append", default=[],
                       help="[<videoId>=]<道>: streams/ に無い回の字幕（`[H:MM:SS] 文` の行。captions で取って復号した captions.txt）。"
                       "回を書かなければ最初の --video の回。streams/ にその回のチャットが無ければ、読み上げたコメントは伏せられない")
        p.add_argument("--extra", action="append", default=[],
                       help="[<videoId>=]<道>: 足す書き起こし（復号した whisper・前日の回など、[H:MM:SS] 形式）。"
                       "回を書くと、その回のチャットで読み上げを伏せる")
    for p in (vw, rd, fc):
        p.add_argument("-o", "--out", help="書き出す先（無ければ標準出力）")
    for p in (w, ed):
        p.add_argument("--method", help="前の作り方で作る回のとき、その名前（tools/sample_gate/sample_gate.py status）")
    for p in (w, c, ed):
        p.add_argument("--about", default="", help="何の動画か・狙い（1〜3行）")
        p.add_argument("-o", "--out", help="書き出す先（無ければ標準出力）")
    a = ap.parse_args()
    if a.who in ("writer", "edit"):
        held = sample_stops(a)
        if held:
            print("作れない: " + "\n".join(held), file=sys.stderr)
            return 2
    try:
        use_transcripts(getattr(a, "transcript", None) or [], getattr(a, "video", None) or [])
        if a.who == "viewer":
            text = build_viewer(Path(a.script), Path(a.spec) if a.spec else None)
        elif a.who == "reader":
            text = build_reader(Path(a.script), Path(a.spec) if a.spec else None)
        elif a.who == "fact":
            text = build_fact(Path(a.script), Path(a.spec) if a.spec else None, a.video, a.range, a.extra)
        elif a.who == "critic":
            text = build_critic(Path(a.script), Path(a.spec) if a.spec else None, a.ref, a.about, a.video, a.range, a.as_of,
                                a.extra)
        elif a.who == "edit" and a.voice_lines:
            vdir, _, sfx = pick(Path(a.episode), a.pattern)
            items = voice_lines(json.loads((vdir / f"spec{sfx}.json").read_text(encoding="utf-8")))
            Path(a.voice_lines).write_text(json.dumps(items, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            print(f"{a.voice_lines}（{len(items)}文・{sum(x['bytes'] for x in items):,}バイト）")
            return 0
        elif a.who == "edit":
            _, sc, _ = pick(Path(a.episode), a.pattern)
            viewer_mod.gate(sc, Path(a.viewer) if a.viewer else None)   # F-100: 視聴者役が通した原稿だけを本編集へ
            text = build_edit_brief(Path(a.episode), a.pattern, a.about, a.name, a.scratch, a.type,
                                    Path(a.shelf) if a.shelf else None)
        else:
            text, sizes = build_writer(a.video, a.range, a.about, a.chat, a.extra, Path(a.spec) if a.spec else None,
                                       Path(a.plan) if a.plan else None, Path(a.prompt) if a.prompt else writer_paper(a.method),
                                       Path(a.pairs) if a.pairs else None, Path(a.titles) if a.titles else None, a.head)
            print(size_line(sizes, len(text)), file=sys.stderr)
    except (OSError, KeyError, ValueError) as e:
        print(f"作れない: {e}", file=sys.stderr)
        return 2
    if a.out:
        Path(a.out).write_text(text, encoding="utf-8")
        print(f"{a.out}（{len(text):,}字）")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
