"""**美食家のクイズの問題の在庫（島のくらし Ver.4 12章）を作って、確かめて、焼く道具。**

    python3 tools/game/quiz/quiz_stock.py list              # 出す料理の一覧（規則で数える）と、料理ごとの在庫の数
    python3 tools/game/quiz/quiz_stock.py collect <鍵>      # 問題の材料（出所の行つき・視聴者さんは伏せる）。鍵は list の「国/街/品」
    python3 tools/game/quiz/quiz_stock.py lines [--write]   # 引用（quote）から行の番号を埋める・ずれを直す
    python3 tools/game/quiz/quiz_stock.py check             # 機械の検査（落ちたら 1）
    python3 tools/game/quiz/quiz_stock.py bake              # `site/components/game/v4/quizStock.ts` を書く
    python3 tools/game/quiz/quiz_stock.py review [料理の id] # 運営が目で確かめる表（Markdown。出所の行をそのまま並べる）

標準ライブラリと `python/` の道具（`guide_facts.py` の名前の見つけかた・`stays.py` の章の読みかた）だけで動く。

## 正はどこか

**問題の正は `tools/game/quiz/stock/<料理>.json`（1品1ファイル）。** `quizStock.ts` は焼いたもので、手で直さない
（`check` が、焼いたものと材料のずれを落とす）。JSON にだけ、出所の**引用**（`quote`。出所の行にそのまま在る字）を持つ。
画面に渡す TS には引用を入れず、ファイル・行・節・video_id・時刻だけを焼く（遊ぶ人の端末に、確かめ用の字を配らない）。

## 出す料理の一覧（規則。仕様 V-C04-1）

いま遊べる島（`site/content/game.ts` の `GAME_ISLAND`）の章（`chapters.ts`）と期間が重なる滞在（`stays.ts`）の国の、
街のガイド（`site/content/guidebook/<国>-<街>.ts`）の「食べたい」の項のうち、

1. 飲みものの札（`drinks`・`drink`）が付いていない
2. 配信で実際に食べた記録がある: ガイドの「行った」（`went`）、または同じ品の旅の記事（`site/content/travel/<国>/<街>-<品>.ts`）

を満たすもの。店は「行った」の話と記事の店（配信であやとが実際に食べた店。V-C04-1）。数は `list` が数える。
ガイドに品が足されたり「行った」が焼かれたりすると一覧が変わり、`check` が「在庫の無い料理」として落とす。

## 1問の形（`stock/<料理>.json` の `questions[]`）

| 欄 | 何 |
| --- | --- |
| `id` | `<料理>-a1` のように。A（料理そのもの）と B（その料理を食べた配信の出来事・発言・感想）（V-C05-2） |
| `kind` | `"A"` か `"B"` |
| `q` / `right` / `wrong` / `hint` | 問い・正しい項目・誤りの項目・ヒント。**出所の字に無いことを書かない**。誤りの項目は出所で否定できるもの |
| `src[]` | `{file, line, quote}`。`quote` は `line` 行目に**そのまま**在る字（`lines` が行を埋める）。節・video_id・時刻は道具が行から出す |

B の問いは、その料理を食べた配信（`dish.v` か `dish.also`）の出所を1つ以上持つ。

## 機械の検査（`check`。足ごとに落ちる）

| 足 | 何を見るか |
| --- | --- |
| `floor` | 一覧の料理が全部在り、ほかの料理が無い。1品の在庫が K-36 の下限以上。A と B の両方。A の割合が試作（12/32）から ±5 ポイント |
| `source` | どの問いにも出所。ファイルが在り、行の中に引用がそのまま在る。配信の出所は video_id がファイルと合う。B は食べた配信の出所を持つ。料理の絵が在る |
| `identity` | 問い・項目・ヒント・引用・料理の紹介に、@名前・チャットの投稿者の名前・呼びかけ・投げ銭の語・チャットの本文・チャンネル ID が無い。引用が議事録の「@名前「…」」（視聴者さんの文）に掛からない |
| `dup` | 問いの id が重ならない。同じ料理で同じ問い・同じ正しい項目の組が無い。1問の選択肢が重ならない |
| `correct` | 正しい項目が K-34 の正しい数以上。誤りの項目が K-34 の選択肢の上限（操作盤の幅の端）から正しい数を引いた数以上 |
| `bake` | `quizStock.ts` が材料から焼いたものと同じ |

K の値は `site/components/game/v4/k.ts`（`QUIZ_K`・`QUIZ_KNOBS`）から読む。ここに数を書かない。

終了コード: 0=通った / 1=落ちた / 2=見るものが無い（材料が0件・一覧が0件）。
"""

from __future__ import annotations

import argparse
import copy
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "python"))

import guide_facts as gf  # noqa: E402  名前の見つけかた・比べる形（squash）は事実の道具と同じものを使う
import stays as stays_mod  # noqa: E402  章と滞在の読みかた

STOCK = ROOT / "tools" / "game" / "quiz" / "stock"
OUT = ROOT / "site" / "components" / "game" / "v4" / "quizStock.ts"
K_TS = ROOT / "site" / "components" / "game" / "v4" / "k.ts"
GAME_TS = ROOT / "site" / "content" / "game.ts"
GUIDES = ROOT / "site" / "content" / "guidebook"
TRAVEL = ROOT / "site" / "content" / "travel"
PUBLIC = ROOT / "site" / "public"

DRINKS = {"drinks", "drink"}
LEGS = ("floor", "source", "identity", "dup", "correct", "bake")
# 試作（PR #1760）の割合。A 12問・B 20問
PROTO_A_SHARE = 12 / 32
SHARE_TOL = 0.05
TIME_RE = re.compile(r"\[(\d+):(\d\d):(\d\d)\]")
H_TIME_RE = re.compile(r"^#{2,3} \[(\d+):(\d\d):(\d\d)\]\s*(.*)$")
CHANNEL_RE = re.compile(r"UC[\w-]{20,}")
# 議事録の「@名前「コメント」」（視聴者さんの文）。引用がここに掛かってはいけない
VIEWER_SAY = re.compile(r"[@＠][^\s「」]+「[^」]*」")
# 頭の「- 投げ銭 …」の行の名前（`desora-t5n ¥200`）。@ が付かない
TIP_NAME = re.compile(r"(?:^|[：:／、・\s])([^\s¥／・：:（）()、]{2,})\s*¥")
# 投げ銭の語。`guide_facts.PAID_WORDS` から片仮名の「ドネル」だけ外す: 料理の問題では、トルコの料理のドネル（ケバブ）を指す。
# 投げ銭の Doneru は、議事録では「投げ銭」と書かれる
PAID_WORDS = re.compile(r"投げ銭|スパチャ|スーパーチャット|どねる|doneru|メンバーシップ", re.I)
MIN_QUOTE = 4
MIN_BODY = 8


# ------------------------------------------------------------------ 読む


def rel(p: Path) -> str:
    return p.resolve().relative_to(ROOT).as_posix()


def json_block(text: str):
    """焼いた TS（`/* BEGIN GUIDE */ … /* END GUIDE */`）の中の JSON。"""
    i = text.index("/* BEGIN GUIDE */") + len("/* BEGIN GUIDE */")
    j = text.index("/* END GUIDE */") if "/* END GUIDE */" in text else len(text)
    return json.loads(text[i:j].strip().rstrip(";"))


def read_k() -> dict:
    """K-34・K-36 の値（`QUIZ_K`）と、選択肢の数の幅の端（`QUIZ_KNOBS` の choices の max）。"""
    src = K_TS.read_text(encoding="utf-8")
    i = src.index("export const QUIZ_K:")
    body = src[i : src.index("};", i)]
    k = {}
    for key in ("questions", "choices", "correct", "minStock", "avoidRecent"):
        m = re.search(rf"\b{key}:\s*(\d+)", body)
        if not m:
            raise ValueError(f"k.ts の QUIZ_K に {key} が無い")
        k[key] = int(m.group(1))
    knobs = src[src.index("export const QUIZ_KNOBS") :]
    m = re.search(r'key:\s*"choices"[^}]*\bmax:\s*(\d+)', knobs)
    if not m:
        raise ValueError("k.ts の QUIZ_KNOBS に choices の幅が無い")
    k["choicesMax"] = int(m.group(1))
    return k


def game_island() -> str:
    m = re.search(r'export const GAME_ISLAND = "([^"]+)"', GAME_TS.read_text(encoding="utf-8"))
    if not m:
        raise ValueError("game.ts に GAME_ISLAND が無い")
    return m.group(1)


def chapter_countries(slug: str) -> list[str]:
    """章と期間が重なる滞在の国（国の記録がまだ無い国も入れる。着いた順・重ねない）。"""
    chapters = stays_mod.read_chapters_ts()
    ch = next((c for c in chapters if c["slug"] == slug), None)
    if ch is None or not ch["from"]:
        raise ValueError(f"chapters.ts に始まった章 {slug} が無い")
    top = "9999-12-31"
    out: list[str] = []
    for row in stays_mod.read_stays_ts():
        if row["from"] and row["from"] <= (ch["to"] or top) and (row["to"] or top) >= ch["from"]:
            if row["country"] not in out:
                out.append(row["country"])
    return out


def _sofia_like(f: Path, country: str, city: str) -> list[dict]:
    """手で組んだガイド（ソフィア）: 札は `FOOD_KIND`、行ったは `<街>-went.ts` の `eat/<品>`。"""
    src = f.read_text(encoding="utf-8")
    m = re.search(r"const FOOD_KIND[^=]*=\s*\{(.*?)\n\};", src, re.S)
    if not m:
        return []
    went_f = f.with_name(f.stem + "-went.ts")
    went = json_block(went_f.read_text(encoding="utf-8"))["items"] if went_f.exists() else {}
    out = []
    for line in m.group(1).splitlines():
        km = re.match(r'\s*"?([\w-]+)"?:\s*\[([^\]]*)\]', line)
        if not km:
            continue
        iid = km.group(1)
        kinds = re.findall(r'"([^"]+)"', km.group(2))
        w = went.get(f"eat/{iid}", {}).get("went")
        out.append({"key": f"{country}/{city}/{iid}", "id": iid, "name": iid, "kinds": kinds, "went": w, "file": rel(went_f if w else f)})
    return out


def guide_eats(country: str) -> list[dict]:
    out = []
    for f in sorted(GUIDES.glob(f"{country}-*.ts")):
        if f.stem.endswith("-went"):
            continue
        city = f.stem[len(country) + 1 :]
        text = f.read_text(encoding="utf-8")
        if "/* BEGIN GUIDE */" not in text:
            out += _sofia_like(f, country, city)
            continue
        g = json_block(text)
        eat = g.get("eat") or {}
        for it in eat.get("items", []) if isinstance(eat, dict) else []:
            w = it.get("went")
            out.append({"key": f"{country}/{city}/{it['id']}", "id": it["id"], "name": it.get("name", ""), "kinds": it.get("kinds") or [],
                        "went": w if isinstance(w, dict) else None, "file": rel(f)})
    return out


def dish_list() -> list[dict]:
    """出す料理の一覧（頭の「規則」）。1件ごとに、鍵・なぜ入ったか・食べた配信。"""
    out = []
    for country in chapter_countries(game_island()):
        for it in guide_eats(country):
            if DRINKS & set(it["kinds"]):
                continue
            country_, city, iid = it["key"].split("/")
            art = TRAVEL / country_ / f"{city}-{iid}.ts"
            if it["went"]:
                sc = it["went"].get("scene") or {}
                out.append({**it, "why": "行った", "v": sc.get("v", ""), "date": sc.get("date") or it["went"].get("date", "")})
            elif art.exists():
                a = json_block(art.read_text(encoding="utf-8"))
                vids = (a.get("streams") or {}).get("videos") or []
                v = vids[0] if vids else ""
                md = stream_files(v)["md"] if v else None
                day = (a.get("cover") or {}).get("day", "") or (md.name[:10] if md else "")
                out.append({**it, "why": "記事", "v": v, "date": day, "file": rel(art)})
    return out


def load_stock(d: Path = STOCK) -> list[dict]:
    """材料（1品1ファイル）。並びは食べた日・id の順。"""
    out = []
    for f in sorted(d.glob("*.json")):
        x = json.loads(f.read_text(encoding="utf-8"))
        x["_file"] = f
        out.append(x)
    out.sort(key=lambda x: (x["dish"]["date"], x["dish"]["id"]))
    return out


# ------------------------------------------------------------------ 出所の行


_TEXT: dict[str, list[str] | None] = {}


def file_lines(path: str) -> list[str] | None:
    if path not in _TEXT:
        p = ROOT / path
        _TEXT[path] = p.read_text(encoding="utf-8").splitlines() if p.is_file() else None
    return _TEXT[path]


def stream_v(path: str) -> str:
    """`streams/YYYY/MM/<日>_<時>_<video_id>.<種>` の video_id。"""
    name = Path(path).name
    stem = name.split(".", 1)[0]
    parts = stem.split("_", 2)
    return parts[2] if len(parts) == 3 else ""


def hms(h: str, m: str, s: str) -> int:
    return int(h) * 3600 + int(m) * 60 + int(s)


def where(src: dict) -> dict:
    """出所1つの、節・video_id・時刻（行から出す）。引用が行に無ければ `bad` に理由。"""
    path, line, quote = src.get("file", ""), src.get("line"), src.get("quote", "")
    out = {"file": path, "line": line, "sec": "", "v": "", "t": None, "bad": "", "text": ""}
    lines = file_lines(path) if path else None
    if lines is None:
        out["bad"] = f"出所のファイルが無い（{path}）"
        return out
    if not path.startswith(("streams/", "site/content/")):
        out["bad"] = f"出所は議事録・字幕・事実（streams/）か島の中身（site/content/）だけ（{path}）"
        return out
    if not isinstance(line, int) or not 1 <= line <= len(lines):
        out["bad"] = f"行の番号が範囲の外（{path}:{line}）"
        return out
    text = lines[line - 1]
    out["text"] = text
    if len(quote) < MIN_QUOTE:
        out["bad"] = f"引用が短い（{MIN_QUOTE}字未満）"
        return out
    pos = text.find(quote)
    if pos < 0:
        out["bad"] = f"引用が {path}:{line} に無い"
        return out
    if path.startswith("streams/"):
        out["v"] = stream_v(path)
    if path.endswith(".md") and path.startswith("streams/"):
        sec, tsec = "頭", None
        for k in range(line - 1, -1, -1):
            hm = H_TIME_RE.match(lines[k])
            if hm:
                sec, tsec = f"[{hm.group(1)}:{hm.group(2)}:{hm.group(3)}] {hm.group(4)}", hms(*hm.group(1, 2, 3))
                break
            if lines[k].startswith("## "):
                sec = lines[k][3:].strip()
                break
        if sec == "頭":
            lm = re.match(r"^- ([^:：]+)[:：]", text)
            sec = lm.group(1) if lm else "頭"
        stamps = [hms(*m.groups()) for m in TIME_RE.finditer(text[: pos + len(quote)])]
        out["sec"], out["t"] = sec, (stamps[-1] if stamps else tsec)
        for m in VIEWER_SAY.finditer(text):
            if m.start() < pos + len(quote) and pos < m.end():
                out["bad"] = f"引用が視聴者さんの文（{path}:{line} の「@名前「…」」）に掛かる"
    elif path.endswith(".transcript.txt"):
        m = TIME_RE.match(text)
        out["sec"], out["t"] = "字幕", (hms(*m.groups()) if m else None)
    elif path.endswith(".facts.json"):
        data = json.loads("\n".join(lines))
        out["v"] = data.get("video_id", out["v"])
        hit = [it for it in data.get("items", []) if quote in (it.get("text") or "") or quote in (it.get("quote") or "")]
        if not hit:
            out["bad"] = f"引用が {path} の項目の本文・言い回しに無い"
        else:
            it = hit[0]
            out["sec"], out["t"] = f"facts: {(it.get('src') or {}).get('notes', '')}".rstrip(": "), it.get("t")
    else:
        for k in range(line - 1, -1, -1):
            km = re.search(r'^\s*"?(h|id|slug|jp)"?:\s*"([^"]+)"', lines[k])
            if km:
                out["sec"] = f"{km.group(1)}: {km.group(2)}"
                break
        out["sec"] = out["sec"] or f"{line}行目"
    return out


def find_line(path: str, quote: str) -> list[int]:
    lines = file_lines(path) or []
    return [i + 1 for i, s in enumerate(lines) if quote and quote in s]


# ------------------------------------------------------------------ 視聴者さん


def stream_files(v: str) -> dict:
    """video_id の配信の議事録・チャット（無ければ None）。"""
    hit = sorted((ROOT / "streams").glob(f"*/*/*_{v}.md"))
    if not hit:
        return {"md": None, "chat": None}
    md = hit[0]
    chat = md.with_name(md.name[:-3] + ".chat.txt")
    return {"md": md, "chat": chat if chat.exists() else None}


def viewer_forms(vids: set[str]) -> dict:
    """配信たちのチャットと議事録から、視聴者さんの名前の形とチャットの本文（比べる形）を。"""
    names: set[str] = set()
    bodies: set[str] = set()
    for v in sorted(vids):
        f = stream_files(v)
        if f["md"]:
            notes = gf.read_notes(f["md"])
            names |= notes["names"]
            tip = re.search(r"^- 投げ銭.*$", notes["text"], re.M)
            if tip:
                names |= {m.group(1) for m in TIP_NAME.finditer(tip.group(0))}
        if f["chat"]:
            for c in gf.read_chat(f["chat"]):
                if c["auto"] or gf.squash(c["name"]) in gf.OWN:
                    continue
                names.add(c["name"])
                b = gf.squash(c["body"])
                if len(b) >= MIN_BODY:
                    bodies.add(b)
    long, short = gf.name_forms(names)
    # 伏せるときに使う、字のままの形（投稿者名・尻尾を落とした頭）。長いものから当てる
    raw = set()
    for n in names:
        n0 = n.lstrip("@＠").strip()
        base = re.sub(r"-[A-Za-z0-9]{2,6}$", "", n0)
        for f in (n0, base, re.sub(r"\d+$", "", base)):
            if len(f) >= 3 and gf.squash(f) not in gf.OWN:
                raw.add(f)
    return {"long": long, "short": short, "bodies": bodies, "raw": sorted(raw, key=len, reverse=True)}


def identity_bad(s: str, forms: dict) -> list[str]:
    bad = []
    if "@" in s or "＠" in s or gf.AT_NAME.search(s):
        bad.append("@名前")
    if CHANNEL_RE.search(s):
        bad.append("チャンネル ID")
    if PAID_WORDS.search(s):
        bad.append("投げ銭の語")
    if gf.GREET.search(gf.norm(s)):
        bad.append("呼びかけ")
    sq = gf.squash(s)
    if any(n in sq for n in forms["long"]) or any(re.search(re.escape(n) + gf.HONOR, sq) for n in forms["short"]):
        bad.append("チャットの投稿者の名前")
    if any(b in sq for b in forms["bodies"]):
        bad.append("チャットの本文")
    return bad


# ------------------------------------------------------------------ 確かめる


def texts_of(x: dict) -> list[tuple[str, str]]:
    """確かめる字（欄の名前, 字）。引用も入れる。"""
    if "kind" in x:
        out = [("q", x["q"]), ("hint", x["hint"])] + [("right", r) for r in x["right"]] + [("wrong", w) for w in x["wrong"]]
    else:
        out = [(k, x.get(k, "")) for k in ("name", "shop", "city", "intro", "memory")]
    return out + [("quote", s.get("quote", "")) for s in x.get("src", [])]


def legs(stock: list[dict], out_text: str | None = None, k: dict | None = None, expected: list[dict] | None = None) -> dict:
    """足ごとの、落ちた理由の並び。`out_text` は焼いた TS の字（無ければファイル）。"""
    k = k or read_k()
    expected = dish_list() if expected is None else expected
    bad = {leg: [] for leg in LEGS}

    # --- floor
    want = {e["key"] for e in expected}
    have = {x["dish"].get("guide", "") for x in stock}
    for key in sorted(want - have):
        bad["floor"].append(f"一覧の料理 {key} の在庫が無い")
    for key in sorted(have - want):
        bad["floor"].append(f"在庫の料理 {key} が一覧に無い（規則に合わない）")
    na = nq = 0
    for x in stock:
        d, qs = x["dish"], x["questions"]
        if len(qs) < k["minStock"]:
            bad["floor"].append(f"{d['id']}: 在庫 {len(qs)} 問が K-36 の下限 {k['minStock']} 問に届かない")
        kinds = {q.get("kind") for q in qs}
        if not {"A", "B"} <= kinds:
            bad["floor"].append(f"{d['id']}: A と B の両方が要る（{''.join(sorted(k_ for k_ in kinds if k_))}）")
        na += sum(q.get("kind") == "A" for q in qs)
        nq += len(qs)
    if nq and abs(na / nq - PROTO_A_SHARE) > SHARE_TOL:
        bad["floor"].append(f"A の割合 {na}/{nq}（{na / nq:.1%}）が試作の {PROTO_A_SHARE:.1%} から ±{SHARE_TOL:.0%} を外れる")

    # --- source
    vids: set[str] = set()
    for x in stock:
        d = x["dish"]
        eats = {d.get("v", "")} | set(d.get("also", []))
        vids |= eats
        if not (PUBLIC / d.get("photo", "").lstrip("/")).is_file():
            bad["source"].append(f"{d['id']}: 料理の絵が無い（{d.get('photo')}）")
        if not stream_files(d.get("v", ""))["md"]:
            bad["source"].append(f"{d['id']}: 食べた配信 {d.get('v')} の議事録が無い")
        for who, item in [(d["id"], d)] + [(q.get("id", "?"), q) for q in x["questions"]]:
            srcs = item.get("src") or []
            if not srcs:
                bad["source"].append(f"{who}: 出所が無い")
            got = [where(s) for s in srcs]
            for g in got:
                if g["bad"]:
                    bad["source"].append(f"{who}: {g['bad']}")
                vids.add(g["v"]) if g["v"] else None
            if item.get("kind") == "B" and not any(g["v"] in eats and not g["bad"] for g in got):
                bad["source"].append(f"{who}: B の問いに、食べた配信（{'・'.join(sorted(eats))}）の出所が無い")

    # --- identity
    forms = viewer_forms({v for v in vids if v})
    for x in stock:
        for item in [x["dish"]] + x["questions"]:
            who = item.get("id", "?")
            for field, s in texts_of(item):
                for why in identity_bad(s, forms):
                    bad["identity"].append(f"{who}: {field} に{why}")
            for s in item.get("src", []):
                g = where(s)
                if "視聴者さんの文" in g["bad"]:
                    bad["identity"].append(f"{who}: {g['bad']}")
                # 節の名前は議事録の見出しから焼くので、焼いた TS に出る。見出しに名前があればその節を使わない
                for why in identity_bad(g["sec"], forms):
                    bad["identity"].append(f"{who}: 出所の節（{s.get('file')}:{s.get('line')}）に{why}")

    # --- dup
    ids: dict[str, int] = {}
    pairs: set = set()
    for x in stock:
        seen_q, seen_r = set(), set()
        for q in x["questions"]:
            ids[q.get("id", "")] = ids.get(q.get("id", ""), 0) + 1
            sq = gf.squash(q["q"])
            rs = frozenset(gf.squash(r) for r in q["right"])
            if sq in seen_q:
                bad["dup"].append(f"{q['id']}: 同じ料理に同じ問いがある")
            if rs in seen_r:
                bad["dup"].append(f"{q['id']}: 同じ料理に、正しい項目の組が同じ問いがある")
            if (sq, rs) in pairs:
                bad["dup"].append(f"{q['id']}: ほかの料理に同じ問いと答えがある")
            seen_q.add(sq)
            seen_r.add(rs)
            pairs.add((sq, rs))
            opts = [gf.squash(o) for o in q["right"] + q["wrong"]]
            if len(set(opts)) != len(opts):
                bad["dup"].append(f"{q['id']}: 選択肢が重なる")
    for i, n in sorted(ids.items()):
        if n > 1:
            bad["dup"].append(f"{i}: 問いの id が {n} 回")

    # --- correct
    need_wrong = k["choicesMax"] - k["correct"]
    for x in stock:
        for q in x["questions"]:
            if q.get("kind") not in ("A", "B"):
                bad["correct"].append(f"{q.get('id')}: kind は A か B")
            if len(q["right"]) < k["correct"]:
                bad["correct"].append(f"{q['id']}: 正しい項目 {len(q['right'])} が K-34 の正しい数 {k['correct']} に足りない")
            if len(q["wrong"]) < need_wrong:
                bad["correct"].append(f"{q['id']}: 誤りの項目 {len(q['wrong'])} が {need_wrong}（選択肢の上限 {k['choicesMax']} − 正しい数）に足りない")
            if not q.get("q", "").strip() or not q.get("hint", "").strip():
                bad["correct"].append(f"{q['id']}: 問いかヒントが空")

    # --- bake
    now = OUT.read_text(encoding="utf-8") if out_text is None and OUT.exists() else (out_text or "")
    if now != render(stock):
        bad["bake"].append(f"{rel(OUT)} が材料（{rel(STOCK)}/）から焼いたものと違う（`python3 tools/game/quiz/quiz_stock.py bake`）")
    return bad


# ------------------------------------------------------------------ 焼く


HEAD = '''/**
 * **美食家のクイズの問題の在庫。自動生成。手で直さない。**
 *
 * 元は `tools/game/quiz/stock/<料理>.json`（1品1ファイル。出所の引用つき）。直すならそちらを直して、
 * `python3 tools/game/quiz/quiz_stock.py bake` で焼き直す。確かめは `python3 tools/game/quiz/quiz_stock.py check`
 * （下限・出所・素性・重複・正しい数・焼いたもののずれ）と、運営の目の確認（`review`。V-C05-7）。
 *
 * 料理の一覧は規則で決まる（`quiz_stock.py` の頭。仕様 V-C04-1）: いま遊べる島の章の街のガイドの「食べたい」のうち、
 * 飲みものでなく、配信で実際に食べた記録（「行った」か記事）があるもの。1品の在庫は K-36 の下限以上（V-C05-8）。
 * 出所は議事録・事実（`streams/`）と島の中身（`site/content/`）の、ファイル・行・節・video_id・時刻。
 * 視聴者さんの素性（名前・ハンドル・チャットの本文）は、問いにも選択肢にもヒントにも入れない。
 */

import type { QSource, Question, QuizDish } from "./quiz";

/** 出所1つ（行の番号つき） */
export type StockSource = QSource & { line: number };
/** 在庫の問題1つ（出所に行の番号つき）。`Question` として渡せる */
export type StockQuestion = Omit<Question, "src"> & { src: readonly StockSource[] };
'''

DISH_KEYS = ("id", "name", "shop", "city", "date", "v", "photo", "card", "intro", "memory")
Q_KEYS = ("id", "dish", "kind", "q", "right", "wrong", "hint")


def render(stock: list[dict]) -> str:
    dishes = [{k: x["dish"][k] for k in DISH_KEYS} for x in stock]
    qs = []
    for x in stock:
        for q in x["questions"]:
            row = {k: (x["dish"]["id"] if k == "dish" else q[k]) for k in Q_KEYS}
            src = []
            for s in q["src"]:
                g = where(s)
                o = {"file": s["file"], "line": s.get("line"), "sec": g["sec"]}
                if g["v"]:
                    o["v"] = g["v"]
                if g["t"] is not None:
                    o["t"] = g["t"]
                src.append(o)
            row["src"] = src
            qs.append(row)
    dump = lambda o: json.dumps(o, ensure_ascii=False, indent=1)  # noqa: E731
    return (HEAD + "\nexport const QUIZ_DISHES: readonly QuizDish[] = " + dump(dishes) + ";\n\n"
            + "export const QUIZ_STOCK: readonly StockQuestion[] = " + dump(qs) + ";\n")


# ------------------------------------------------------------------ 材料を見る


def mask(s: str, forms: dict) -> str:
    """議事録の行から、視聴者さんの文と名前を伏せる（材料を読む人に素性を持ち帰らせない）。"""
    s = VIEWER_SAY.sub("〔視聴者さんの文〕", s)
    s = re.sub(r"[@＠][^\s「」、。（）()]+", "〔視聴者さん〕", s)
    s = re.sub(r"[^\s、。（）()：:／]+\s*¥[\d,]+", "〔投げ銭〕", s)
    for n in forms.get("raw", []):
        s = s.replace(n, "〔視聴者さん〕")
    return s


def cmd_list(_a) -> int:
    lst = dish_list()
    if not lst:
        print("一覧が0件（章・滞在・ガイドの読みかたが変わった？）")
        return 2
    stock = {x["dish"].get("guide"): x for x in load_stock()}
    k = read_k()
    print(f"島 {game_island()} の章の国: {'・'.join(chapter_countries(game_island()))}")
    print(f"出す料理 {len(lst)} 品（下限 K-36 = {k['minStock']} 問）\n")
    print("| 鍵 | 品 | なぜ | 配信 | 在庫 | A/B |\n| --- | --- | --- | --- | --- | --- |")
    for e in lst:
        x = stock.get(e["key"])
        n = len(x["questions"]) if x else 0
        ab = f"{sum(q['kind'] == 'A' for q in x['questions'])}/{sum(q['kind'] == 'B' for q in x['questions'])}" if x else "-"
        print(f"| {e['key']} | {x['dish']['name'] if x else e['name']} | {e['why']} | {e['v']}（{e['date']}） | {n} | {ab} |")
    return 0


def cmd_collect(a) -> int:
    e = next((x for x in dish_list() if x["key"] == a.key), None)
    if e is None:
        print(f"一覧に {a.key} が無い（`list` の鍵を渡す）")
        return 2
    vids = [e["v"]] + list(a.also or [])
    forms = viewer_forms(set(vids))
    print(f"# {e['key']}（{e['why']}・{e['file']}）\n")
    lines = file_lines(e["file"]) or []
    hit = [i for i, s in enumerate(lines) if re.search(rf'"id":\s*"{re.escape(e["id"])}"|"eat/{re.escape(e["id"])}"', s)]
    for i in hit:
        print(f"## 島の中身 {e['file']}")
        for j in range(i, min(len(lines), i + 45)):
            if re.match(r'\s*"(id|name|title|lead|what|how|body|text|tip|say|date|v|t|alt|label)"|^\s*"[^"]{12,}",?$', lines[j]):
                print(f"{j + 1}: {lines[j].strip()}")
        print()
    country, city, iid = e["key"].split("/")
    art = TRAVEL / country / f"{city}-{iid}.ts"
    for f in [art] + [TRAVEL / country / f"{city}-{x}.ts" for x in (a.article or [])]:
        if f.exists():
            print(f"## 記事 {rel(f)}")
            for j, s in enumerate(file_lines(rel(f)) or []):
                if re.match(r'\s*"(title|lead|h|answer|head|text|say|alt|day|v)":', s):
                    print(f"{j + 1}: {s.strip()}")
            print()
    for v in vids:
        f = stream_files(v)
        if not f["md"]:
            print(f"（{v} の議事録が無い）")
            continue
        md = rel(f["md"])
        print(f"## 議事録 {md}（視聴者さんは伏せた）")
        for j, s in enumerate(file_lines(md) or []):
            print(f"{j + 1}: {mask(s, forms)}")
        fj = md[:-3] + ".facts.json"
        if file_lines(fj):
            print(f"\n## 事実 {fj}")
            for j, s in enumerate(file_lines(fj)):
                if re.match(r'\s*"(text|quote|t|notes)":', s):
                    print(f"{j + 1}: {s.strip()}")
        print()
    return 0


def cmd_lines(a) -> int:
    changed, bad = 0, 0
    for x in load_stock():
        dirty = False
        for item in [x["dish"]] + x["questions"]:
            for s in item.get("src", []):
                cur = s.get("line")
                lines = file_lines(s.get("file", "")) or []
                if isinstance(cur, int) and 1 <= cur <= len(lines) and s.get("quote", "") in lines[cur - 1] and s.get("quote"):
                    continue
                hit = find_line(s.get("file", ""), s.get("quote", ""))
                if len(hit) == 1:
                    s["line"] = hit[0]
                    dirty = True
                    changed += 1
                else:
                    bad += 1
                    print(f"✕ {item.get('id')}: 「{s.get('quote')}」が {s.get('file')} に {len(hit)} 行（{hit[:5]}）。line を手で書く")
        if dirty and a.write:
            f = x.pop("_file")
            f.write_text(json.dumps(x, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"行を埋めた {changed}・決まらない {bad}{'' if a.write else '（--write で書き戻す）'}")
    return 1 if bad else 0


def cmd_check(_a) -> int:
    stock = load_stock()
    if not stock:
        print("材料が0件（tools/game/quiz/stock/*.json）")
        return 2
    expected = dish_list()
    if not expected:
        print("一覧が0件")
        return 2
    bad = legs(stock, expected=expected)
    for leg in LEGS:
        if bad[leg]:
            for w in bad[leg]:
                print(f"✕  {leg}: {w}")
        else:
            print(f"ok  {leg}")
    n = sum(len(x["questions"]) for x in stock)
    print(f"料理 {len(stock)} 品・問題 {n} 問")
    return 1 if any(bad.values()) else 0


def cmd_bake(_a) -> int:
    stock = load_stock()
    if not stock:
        print("材料が0件")
        return 2
    OUT.write_text(render(stock), encoding="utf-8")
    print(f"{rel(OUT)} を書いた（料理 {len(stock)} 品・問題 {sum(len(x['questions']) for x in stock)} 問）")
    return 0


def cmd_review(a) -> int:
    stock = [x for x in load_stock() if not a.dish or x["dish"]["id"] == a.dish]
    if not stock:
        print("材料が0件")
        return 2
    vids = {x["dish"]["v"] for x in stock}
    forms = viewer_forms(vids)
    for x in stock:
        d = x["dish"]
        print(f"## {d['name']}（{d['shop']}・{d['city']}・{d['date']}・{d['v']}）\n")
        print(f"- 紹介: {d['intro']}\n- 思い出: {d['memory']}")
        for s in d.get("src", []):
            g = where(s)
            print(f"  - 出所 `{s['file']}:{s.get('line')}` {g['sec']}: {mask(g['text'].strip(), forms)}")
        print()
        for q in x["questions"]:
            print(f"### {q['id']}（{q['kind']}）{q['q']}\n")
            print("- ○ " + " / ".join(q["right"]))
            print("- × " + " / ".join(q["wrong"]))
            print(f"- ヒント: {q['hint']}")
            for s in q["src"]:
                g = where(s)
                at = f" {g['v']} {g['t']}秒" if g["v"] and g["t"] is not None else ""
                print(f"  - 出所 `{s['file']}:{s.get('line')}` {g['sec']}{at}: {mask(g['text'].strip(), forms)}")
            print()
    return 0


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description="美食家のクイズの問題の在庫を作って、確かめて、焼く")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list").set_defaults(fn=cmd_list)
    c = sub.add_parser("collect")
    c.add_argument("key")
    c.add_argument("--also", nargs="*", help="ほかに食べた配信の video_id")
    c.add_argument("--article", nargs="*", help="同じ街の記事の名前（<街>-<名前>.ts の名前）")
    c.set_defaults(fn=cmd_collect)
    ln = sub.add_parser("lines")
    ln.add_argument("--write", action="store_true")
    ln.set_defaults(fn=cmd_lines)
    sub.add_parser("check").set_defaults(fn=cmd_check)
    sub.add_parser("bake").set_defaults(fn=cmd_bake)
    r = sub.add_parser("review")
    r.add_argument("dish", nargs="?")
    r.set_defaults(fn=cmd_review)
    a = p.parse_args(argv)
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
