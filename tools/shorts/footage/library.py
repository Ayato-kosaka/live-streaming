#!/usr/bin/env python3
"""10秒以内の動画素材の台帳（`shorts/footage/library/<YYYY-MM>.json`）を作る・引く・検める・使えるようにする（#1985）。

    L=tools/shorts/footage/library.py
    python3 $L find フィッシュ&チップス --country イギリス --quality 3     # まずこれ。語はタグ・1行・国・街に当てる
    python3 $L need <ID…>                                      # 使う素材を私有の置き場に載せ、index.json に行を足す
    python3 $L context --items <一覧> --out <リポジトリの外>     # タグ付けの担当に渡す補助（滞在・配信・議事録の1行）
    python3 $L context --in <その JSON> --show 1-60            # 担当が読む形で出す
    python3 $L build --items <一覧> --tags <結果の置き場> --batch <名前>   # 台帳に足す（同じ ID は触らない）
    python3 $L albums --items <一覧> --out <リポジトリの外>/albums.json     # 共有アルバムの割り（1冊290本まで）を決める
    python3 $L album-put --links <「鍵 URL」を1行ずつ書いたファイル>        # 共有リンクを私有の置き場に覚えさせる
    python3 $L check                                           # 欄・語・秘密の混入を検める

台帳は**公開**。書くのは決まった欄（`KEYS`）だけで、Google の写真の鍵・URL・元のファイル名・位置は書かない。
個人的な動画（`private`）は行を作らず、月ごとの件数だけを残す。

ID は `footage.py` の `fid`（Google の写真の鍵の sha256 の頭9桁に `f`）。毎週の共有リンクの回の素材は、目録に
鍵が無いので `python/card_import/take.py` の `take_id`（中身の sha256 から）＝ `index.json` に載る ID と同じになる。
**同じ動画でも、ライブラリの鍵と共有アルバムの中の鍵は別の字**（2026-12-24 に index.json の78本で測って、一致は0本）。
だから共有アルバムの中の1本は、ID ではなく**撮った時刻（秒）と長さ**で引き当てる（`same_video`）。

**同じ秒に2本在るとき**（2026-12-24 の一覧に25組）: 長さが 0.15秒より違えば別の動画として両方載せ（12組）、引くときは長さの
いちばん近いほうを取る。0.15秒以内なら同じ動画（2回上げたもの・切り直した写し。13組）とみて、縦横の大きいほうの1本だけを載せる。
どちらかが個人的なら両方載せない。同じとみた組は `build` が n で言う。

一覧（`--items`）は2つの形を読む: Google フォトから取った一覧（配列。欄 n・key・takenAt・dur・w・h）と、
毎週の回の目録（`shorts/footage/<回>.json`。動画で10.5秒までの行だけを使う）。
"""
from __future__ import annotations

import argparse
import collections
import datetime as dt
import json
import re
import secrets
import signal
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import footage as F  # noqa: E402

ROOT = HERE.parents[2]
LIB = ROOT / "shorts" / "footage" / "library"
VOCAB = HERE / "vocab.json"

# 台帳（公開）に書いてよい欄。並びもこの順
KEYS = ("id", "taken", "sec", "w", "h", "country", "city", "stream", "tags", "desc", "shot", "quality", "hook", "album")
NEED_KEYS = ("id", "taken", "sec", "w", "h", "tags", "desc", "shot", "quality", "hook")
STREAM_KEYS = ("video", "at", "prev", "next")
TAG_KEYS = ("n", "country", "city", "tags", "desc", "shot", "quality", "hook", "private", "private_why")
MAX_SEC = 10.5
DESC_MAX = 60
TAGS_MAX = 10
# 前後の配信を「近い」とみる幅。これより離れた配信は、その動画の手がかりにならない
NEAR_H = 36
# 同じ動画とみる長さの差。=dv は Google の作り直しで、一覧の長さと最大 0.07秒ずれる（2026-12-24 に78本で測った）
SAME_SEC = 0.15
ALBUM_MAX = 290  # 共有アルバムの頁に埋まるのは300ほど（python/card_import/album.py の頭）
# python/card_import_actions.py の BATCH と同じ形（アルバムの鍵・回の名前）
NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
FID = re.compile(r"^f[0-9a-f]{9}$")
VIDEO = re.compile(r"^[A-Za-z0-9_-]{11}$")
# 公開の台帳に入ってはいけない字。タグ付けの担当の1行に紛れ込みうる
SECRETS = (
    (re.compile(r"https?:|www\.|goo\.gl|googleusercontent|photos\.google", re.I), "URL"),
    (re.compile(r"AF1Qip"), "Google の写真の鍵"),
    (re.compile(r"[\w.+-]+@[\w-]+\.\w+"), "メール"),
    (re.compile(r"[@＠]\S"), "ハンドル（視聴者さんの名前）"),
    (re.compile(r"\d{1,3}\.\d{4,}"), "位置"),
    (re.compile(r"\+?\d(?:[\s-]?\d){8,}"), "長い番号（電話・カード・予約）"),
    (re.compile(r"\.(?:mp4|mov|heic|jpe?g)\b|(?:IMG|VID|PXL|DSC)_\d", re.I), "元のファイル名"),
)


def say(s: str) -> None:
    print(s, file=sys.stderr, flush=True)


# ---------------------------------------------------------------- 語

def vocab() -> dict:
    v = json.loads(VOCAB.read_text(encoding="utf-8"))
    v["words"] = {w: g for g, ws in v["groups"].items() for w in ws}
    return v


def norm(s: str) -> str:
    """当てるときの形。全角半角・大小・「＆／アンド」・空白・ひらがなカタカナの違いを吸う。"""
    s = unicodedata.normalize("NFKC", s).casefold().replace("アンド", "&").replace(" ", "").replace("・", "")
    return "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ゖ" else c for c in s)


def tidy_tags(tags: list, v: dict) -> list[str]:
    """言い換えを統制語に寄せ、重なりを落とす。統制語が先、自由語が後。"""
    out: list[str] = []
    for t in tags:
        t = unicodedata.normalize("NFC", " ".join(str(t).split()))
        t = v["alias"].get(t, t)
        if t and t not in out:
            out.append(t)
    return sorted(out, key=lambda t: t not in v["words"])


def leaks(row: dict) -> list[str]:
    """人が書いた字に、公開してはいけないものが混じっていないか。"""
    text = [str(row.get(k) or "") for k in ("country", "city", "desc", "shot", "album")] + [str(t) for t in row.get("tags") or []]
    return sorted({what for s in text for pat, what in SECRETS if pat.search(s)})


# ---------------------------------------------------------------- 滞在の表（どの国・街に居たか）

def read_places(root: Path = ROOT) -> tuple[list[dict], set[str]]:
    """滞在の表（`stays.ts`）と、配信を始める前の4か国（`countries.ts` の BEFORE_STREAM）。手で書き写さず、ここから引く。"""
    if str(root / "python") not in sys.path:
        sys.path.insert(0, str(root / "python"))
    import ts_read

    st = ts_read.read_stays((root / "site/content/stays.ts").read_text(encoding="utf-8"),
                            (root / "site/content/cities.ts").read_text(encoding="utf-8"))
    src = (root / "site/content/countries.ts").read_text(encoding="utf-8")
    recs = ts_read.read_countries(src, (root / "site/content/stays.ts").read_text(encoding="utf-8"))
    if st.missed or recs.missed or not st.rows:
        sys.exit("!! 滞在の表か国の記録を読み落とした（python/ts_read.py）")
    names = {c["slug"]: c["name"] for c in recs.rows}
    names |= {s["country"]: s["name"] for s in st.rows if s["name"]}
    before = [ts_read.fields(o) for o in ts_read.objects(ts_read.array_body(ts_read.code_only(src), "BEFORE_STREAM"))]
    if not before:
        sys.exit("!! countries.ts の BEFORE_STREAM が読めない")
    rows = [{"country": b["name"], "cities": [b["city"]] if b.get("city") else [], "from": b["from"], "to": b["to"]}
            for b in before]
    rows += [{"country": names[s["country"]], "cities": s["cities"], "from": s["from"], "to": s["to"]} for s in st.rows]
    return rows, set(names.values()) | {b["name"] for b in before}


def stays_on(day: str, places: list[dict]) -> list[dict]:
    """その日に居た国と街の候補。国を移った日は2つ返る（どちらかは画で決める）。"""
    out: list[dict] = []
    for p in places:
        if p["from"] <= day <= (p["to"] or "9999"):
            same = next((o for o in out if o["country"] == p["country"]), None)
            if same:
                same["cities"] += [c for c in p["cities"] if c not in same["cities"]]
            else:
                out.append({"country": p["country"], "cities": list(p["cities"])})
    return out


# ---------------------------------------------------------------- 配信（窓は footage.py、議事録の1行はここ）

def cut(s: str, n: int) -> str:
    # 議事録には視聴者さんのハンドルが在る。担当に渡す1行からは落とす（台帳の1行に写らないように）
    s = re.sub(r"[@＠][^\s「」、。,（）()→・]+", "視聴者さん", re.sub(r"\*\*|\[\d+:\d\d:\d\d\]\s*", "", s)).strip()
    return s if len(s) <= n else s[: n - 1] + "…"


def notes(ref: str | None) -> dict[str, dict]:
    """配信の id → 場所・ひとこと・時刻つきの行（議事録）。無い回は載らない。"""
    out = {}
    for ln in (F.git_text(ref, "streams/manifest.tsv") or "").splitlines()[1:]:
        f = ln.split("\t")
        md = F.git_text(ref, f"streams/{f[2]}.md") if len(f) > 2 else None
        if not md:
            continue
        place = re.search(r"^- 場所: (.+)$", md, re.M)
        gist = re.search(r"^## ひとことで\n+(.+)$", md, re.M)
        lines = [(int(h) * 3600 + int(m) * 60 + int(s), t.strip())
                 for h, m, s, t in re.findall(r"^(?:### |- )\[(\d+):(\d\d):(\d\d)\] ?(.+)$", md, re.M)]
        out[f[0]] = {"place": place.group(1).strip() if place else "", "gist": gist.group(1).strip() if gist else "",
                     "lines": sorted(lines)}
    return out


def utc(taken: str) -> dt.datetime:
    t = dt.datetime.fromisoformat(taken)
    if t.tzinfo is None:
        raise ValueError(f"撮った時刻に時差が無い: {taken}")
    return t.astimezone(dt.timezone.utc)


def stream_of(t: dt.datetime, wins: dict[str, dict]) -> tuple[dict | None, dict]:
    """（台帳に書く形, 前後の配信までの時間）。配信の最中なら何分目、外なら前後 NEAR_H 時間の配信の id。"""
    got = F.link_one(t, wins)
    if got.get("video"):
        return {"video": got["video"], "at": got["at"]}, {}
    out, gap = {}, {}
    before = [(t - w["start"]).total_seconds() - w["seconds"] for w in wins.values() if w["start"] <= t]
    ended = [w for w in wins.values() if w["start"] <= t]
    ahead = [w for w in wins.values() if w["start"] > t]
    if before:
        w = max(ended, key=lambda w: w["start"])
        g = (t - w["start"]).total_seconds() - w["seconds"]
        if g <= NEAR_H * 3600:
            out["prev"], gap["prev"] = w["video"], round(g / 3600, 1)
    if ahead:
        w = min(ahead, key=lambda w: w["start"])
        g = (w["start"] - t).total_seconds()
        if g <= NEAR_H * 3600:
            out["next"], gap["next"] = w["video"], round(g / 3600, 1)
    return (out or None), gap


# ---------------------------------------------------------------- 一覧を読む

def take_id(sha: str) -> str:
    sys.path.insert(0, str(ROOT / "python"))
    from card_import import take
    return take.take_id(sha)


def load_items(path: Path) -> list[dict]:
    """一覧を読み、{n, id, taken, sec, w, h} に揃える。**鍵（key）はここで ID にして、先へは渡さない。**"""
    d = json.loads(path.read_text(encoding="utf-8"))
    out = []
    if isinstance(d, dict):  # 毎週の回の目録
        for e in d.get("items", []):
            if e.get("kind") == "video" and 0 < (e.get("duration") or 0) <= MAX_SEC:
                out.append({"n": e["n"], "id": take_id(e["sha"]), "taken": e["takenAt"], "sec": round(e["duration"], 2),
                            "w": e["w"], "h": e["h"]})
    else:
        for e in d:
            if 0 < e["dur"] <= MAX_SEC:
                out.append({"n": e["n"], "id": F.fid(e["key"]), "taken": e["takenAt"], "sec": round(e["dur"], 2),
                            "w": e["w"], "h": e["h"]})
    if not out:
        sys.exit(f"!! {path.name} に {MAX_SEC}秒までの動画が1本も無い")
    if len({i["n"] for i in out}) != len(out):
        sys.exit("!! 一覧の n が重なっている")
    return out


def outside(p: str) -> Path:
    """リポジトリの外にだけ置くもの（担当に渡す補助・個人的な動画の一覧・アルバムの割り）。"""
    out = Path(p).expanduser().resolve()
    F.private_dir(out.parent)
    return out


# ---------------------------------------------------------------- 台帳を読む・書く

def load_library(lib: Path = LIB) -> dict[str, dict]:
    out = {}
    for p in sorted(lib.glob("*.json")):
        out[p.stem] = json.loads(p.read_text(encoding="utf-8"))
    return out


def public_row(row: dict) -> dict:
    out = {k: row[k] for k in KEYS if row.get(k) not in (None, "", [])}
    if "stream" in out:
        out["stream"] = {k: out["stream"][k] for k in STREAM_KEYS if k in out["stream"]}
    return out


def dump(month: str, d: dict) -> str:
    """1行1本（差分が1本ずつ読める形）。"""
    rows = sorted((public_row(r) for r in d["items"]), key=lambda r: (utc(r["taken"]), r["id"]))
    head = json.dumps({"version": 1, "month": month, "private": dict(sorted(d.get("private", {}).items()))}, ensure_ascii=False)
    body = ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows)
    return head[:-1] + ', "items": [\n' + body + ("\n" if body else "") + "]}\n"


def save_library(months: dict[str, dict], lib: Path = LIB) -> None:
    lib.mkdir(parents=True, exist_ok=True)
    for m, d in months.items():
        text = dump(m, d)
        p = lib / f"{m}.json"
        if not p.is_file() or p.read_text(encoding="utf-8") != text:
            p.write_text(text, encoding="utf-8")


def rows_of(months: dict[str, dict]) -> list[dict]:
    return [r for d in months.values() for r in d["items"]]


def same_video(t1: dt.datetime, s1: float, t2: dt.datetime, s2: float) -> bool:
    return int(t1.timestamp()) == int(t2.timestamp()) and abs(s1 - s2) <= SAME_SEC


class Seen:
    """撮った秒と長さで、同じ動画（2回上げたもの・ライブラリと共有アルバムの写し）を引く。"""

    def __init__(self) -> None:
        self.by = collections.defaultdict(list)

    def add(self, taken: str, sec: float, val) -> None:
        t = utc(taken)
        self.by[int(t.timestamp())].append((t, sec, val))

    def get(self, taken: str, sec: float):
        t = utc(taken)
        hit = [(abs(sec - s2), k, v) for k, (t2, s2, v) in enumerate(self.by[int(t.timestamp())]) if same_video(t, sec, t2, s2)]
        return min(hit)[2] if hit else None  # 長さのいちばん近いもの（同じなら先に入れたもの）


# ---------------------------------------------------------------- 検め

def row_errors(r: dict, v: dict, countries: set[str]) -> list[str]:
    e = [f"約束に無い欄 {k}" for k in r if k not in KEYS] + [f"{k} が無い" for k in NEED_KEYS if r.get(k) in (None, "", [])]
    if e:
        return e
    if not FID.match(r["id"]):
        e.append("ID の形が違う")
    try:
        utc(r["taken"])
    except ValueError as x:
        e.append(str(x))
    if not 0 < r["sec"] <= MAX_SEC:
        e.append(f"長さが {MAX_SEC}秒を越える")
    if r.get("country") and r["country"] not in countries:
        e.append(f"国の名前が表に無い（{r['country']}）。滞在の表に無い国なら vocab.json の country_extra に足す")
    if r["shot"] not in v["shot"]:
        e.append(f"shot が表に無い（{r['shot']}）")
    if not (type(r["quality"]) is int and 1 <= r["quality"] <= 5):
        e.append("quality は 1〜5")
    if not (type(r["hook"]) is int and 0 <= r["hook"] <= 3):
        e.append("hook は 0〜3")
    if len(r["desc"]) > DESC_MAX or "\n" in r["desc"]:
        e.append(f"desc は1行・{DESC_MAX}字まで（{len(r['desc'])}字）")
    if len(r["tags"]) > TAGS_MAX or len(set(r["tags"])) != len(r["tags"]):
        e.append(f"tags は重なりなしで{TAGS_MAX}個まで")
    if not any(t in v["words"] for t in r["tags"]):
        e.append("tags に統制語が1つも無い（vocab.json）")
    alias = [t for t in r["tags"] if t in v["alias"]]
    if alias:
        e.append(f"言い換えのまま（{alias[0]} → {v['alias'][alias[0]]}）")
    s = r.get("stream")
    if s is not None:
        ids = [s.get(k) for k in ("video", "prev", "next") if s.get(k)]
        if set(s) - set(STREAM_KEYS) or not ids or not all(VIDEO.match(i) for i in ids):
            e.append("stream の形が違う")
    if r.get("album") and not NAME.match(r["album"]):
        e.append("album の鍵の形が違う")
    return e + [f"{w}が混じっている" for w in leaks(r)]


def check_library(months: dict[str, dict], v: dict, countries: set[str]) -> list[str]:
    bad, ids = [], {}
    for m, d in months.items():
        if not re.match(r"^\d{4}-\d\d$", m) or d.get("month") != m:
            bad.append(f"{m}: 月の名前が合わない")
        if set(d) - {"version", "month", "private", "items"}:
            bad.append(f"{m}: 約束に無い欄")
        if not all(NAME.match(k) and type(n) is int and n >= 0 for k, n in d.get("private", {}).items()):
            bad.append(f"{m}: private は {{回の名前: 件数}} だけ")
        for r in d["items"]:
            who = f"{m} {r.get('id')}"
            bad += [f"{who}: {e}" for e in row_errors(r, v, countries)]
            if r.get("id") in ids:
                bad.append(f"{who}: 同じ ID が {ids[r['id']]} にも在る")
            ids[r.get("id")] = m
            if str(r.get("taken", ""))[:7] != m:
                bad.append(f"{who}: 撮った月が違う（{r.get('taken')}）")
    return bad


def cmd_check(a) -> int:
    lib = Path(a.dir)
    months = load_library(lib)
    if not months:
        print("!! 台帳がまだ1か月ぶんも無い")
        return 2
    v = vocab()
    bad = check_library(months, v, read_places()[1] | set(v["country_extra"]))
    bad += [f"{m}: 1行1本の形になっていない（library.py で書き直す）" for m, d in months.items()
            if not bad and (lib / f"{m}.json").read_text(encoding="utf-8") != dump(m, d)]
    rows = rows_of(months)
    tags = collections.Counter(t for r in rows for t in r.get("tags", []))
    free = {t: n for t, n in tags.items() if t not in v["words"]}
    print(f"台帳 {len(months)}か月・{len(rows)}本・個人的なので載せない {sum(sum(d.get('private', {}).values()) for d in months.values())}本"
          f"・統制語 {len(tags) - len(free)}種・自由語 {len(free)}種")
    if a.free:
        print("自由語: " + "・".join(f"{t}({n})" for t, n in sorted(free.items(), key=lambda x: -x[1])[: a.free]))
    for b in bad[:40]:
        print(f"  ✕ {b}")
    print(f"✕ {len(bad)}件" if bad else "○ 欄・語・秘密の混入に問題なし")
    return 1 if bad else 0


# ---------------------------------------------------------------- タグ付けの担当に渡す補助

def make_context(items: list[dict], wins: dict, nt: dict, places: list[dict]) -> dict:
    used: set[str] = set()
    rows = []
    for i in items:
        t = utc(i["taken"])
        s, gap = stream_of(t, wins)
        row = {**i, "stay": stays_on(i["taken"][:10], places)}
        if s:
            row["stream"] = s
            used |= {s[k] for k in ("video", "prev", "next") if k in s}
        if gap:
            row["gap_h"] = gap
        if s and s.get("video"):
            at = (t - wins[s["video"]]["start"]).total_seconds()
            lines = nt.get(s["video"], {}).get("lines", [])
            was = [x for x in lines if x[0] <= at + 60]
            nxt = [x for x in lines if at + 60 < x[0] <= at + 600]
            row["notes"] = [f"{F.hms(x[0])} {cut(x[1], 90)}" for x in was[-1:] + nxt[:1]]
        rows.append(row)
    streams = {}
    for vid in sorted(used, key=lambda x: wins[x]["start"]):
        n = nt.get(vid, {})
        streams[vid] = {"start_jst": wins[vid]["start"].strftime("%Y-%m-%d %H:%M"), "title": cut(wins[vid]["title"], 60),
                        "place": cut(n.get("place", ""), 80), "gist": cut(n.get("gist", ""), 120)}
    return {"version": 1, "streams": streams, "items": rows}


def show_context(c: dict, a: int, b: int) -> str:
    """担当が読む形。同じ日・同じ配信はまとめて1回だけ書く。"""
    out, last, said = [], None, None
    for r in c["items"]:
        if not a <= r["n"] <= b:
            continue
        s = r.get("stream") or {}
        key = (r["taken"][:10], json.dumps(r["stay"], ensure_ascii=False), s.get("video"), s.get("prev"), s.get("next"))
        if key != last:
            last, said = key, None
            stay = " / ".join(f"{p['country']}（{'・'.join(p['cities']) or '街は未記入'}）" for p in r["stay"]) or "滞在の表に無い日（画で決める）"
            out.append(f"\n## {r['taken'][:10]}（{r['taken'][-6:]}） 滞在: {stay}")
            for k, what in (("video", "この配信の最中"), ("prev", "前の配信"), ("next", "次の配信")):
                if s.get(k):
                    st = c["streams"][s[k]]
                    out.append(f"- {what} {st['start_jst']} JST「{st['title']}」 {st['place']}"
                               + (f"\n  - {st['gist']}" if st["gist"] else ""))
        shape = "縦" if r["h"] > r["w"] else "横" if r["w"] > r["h"] else "正方形"
        note = "｜".join(r.get("notes", []))
        note, said = ("（議事録は上と同じ）" if note and note == said else note), note
        out.append(f"n={r['n']} {r['taken'][11:16]} {r['sec']:.1f}秒 {shape}" + (f" 配信{s['at']} {note}" if s.get("video") else ""))
    return "\n".join(out).strip() + "\n"


def cmd_context(a) -> int:
    if a.show:
        m = re.match(r"^(\d+)-(\d+)$", a.show)
        if not m or not a.src:
            sys.exit("!! --in <context の JSON> --show <n>-<n>")
        print(show_context(json.loads(Path(a.src).read_text(encoding="utf-8")), int(m[1]), int(m[2])), end="")
        return 0
    if not a.items or not a.out:
        sys.exit("!! --items と --out が要る")
    out = outside(a.out)
    items = load_items(Path(a.items))
    c = make_context(items, F.stream_windows(a.ref), notes(a.ref), read_places()[0])
    out.write_text(json.dumps(c, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    n = len(c["items"])
    inn = sum(1 for r in c["items"] if (r.get("stream") or {}).get("video"))
    near = sum(1 for r in c["items"] if r.get("stream")) - inn
    stay = sum(1 for r in c["items"] if r["stay"])
    print(f"{n}本: 配信の最中 {inn}（{inn / n:.0%}）・前後{NEAR_H}時間に配信が在る {near}（{near / n:.0%}）・"
          f"配信に結べない {n - inn - near}（{(n - inn - near) / n:.0%}）・滞在の表で国が分かる {stay}（{stay / n:.0%}）")
    return 0


# ---------------------------------------------------------------- 台帳に足す

def read_tags(d: Path) -> tuple[dict[int, dict], list[str]]:
    files = sorted(d.glob("*.json")) if d.is_dir() else [d]
    out, bad = {}, []
    for p in files:
        try:
            rows = json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            bad.append(f"{p.name}: JSON として読めない（{e.lineno}行目）")
            continue
        for r in rows if isinstance(rows, list) else []:
            n = r.get("n") if isinstance(r, dict) else None
            if type(n) is not int:
                bad.append(f"{p.name}: n の無い行")
            elif set(r) - set(TAG_KEYS):
                bad.append(f"{p.name} n={n}: 約束に無い欄 {sorted(set(r) - set(TAG_KEYS))}")
            elif n in out and out[n] != r:
                bad.append(f"{p.name} n={n}: ほかのファイルと結果が食い違う")
                # どちらかが個人的とした1本は、個人的に倒す
                if r.get("private"):
                    out[n] = r
            else:
                out[n] = r
        if not isinstance(rows, list):
            bad.append(f"{p.name}: 配列でない")
    return out, bad


def build(items: list[dict], tags: dict[int, dict], months: dict[str, dict], *, batch: str, album: str | None,
          wins: dict, places: list[dict], countries: set[str], v: dict) -> dict:
    """台帳（`months`）に足す。同じ ID の行は触らない。個人的なものは行を作らず、件数だけを `batch` の名前で置き直す。"""
    rep = {"added": 0, "had": 0, "dup": [], "private": [], "untagged": 0, "bad": [], "off_route": []}
    known = {i["n"] for i in items}
    rep["bad"] += [f"n={n}: 一覧に無い番号" for n in sorted(set(tags) - known)]
    # 個人的とした動画は、同じ動画の2本目が公開と付いていても出さない（先に全部を見て決める）
    hide = Seen()
    for i in items:
        t = tags.get(i["n"])
        if t and t.get("private") is not False and t.get("private") is not None:
            hide.add(i["taken"], i["sec"], i["n"])
    count: collections.Counter = collections.Counter()
    touched = {i["taken"][:7] for i in items if i["n"] in tags}
    drop = set()
    for i in items:
        if i["n"] in tags and hide.get(i["taken"], i["sec"]) is not None:
            count[i["taken"][:7]] += 1
            rep["private"].append({"n": i["n"], "why": str(tags[i["n"]].get("private_why") or "同じ動画の別の1本が個人的")})
            drop.add(i["id"])
    for d in months.values():
        # 先に別の ID で載った同じ動画（毎週の回と Google フォトの一覧は ID の作りが違う）も外す
        keep = [r for r in d["items"] if r["id"] not in drop and hide.get(r["taken"], r["sec"]) is None]
        rep["dropped"] = rep.get("dropped", 0) + len(d["items"]) - len(keep)
        d["items"] = keep
    have, seen = {}, Seen()
    for r in rows_of(months):
        have[r["id"]] = r
        seen.add(r["taken"], r["sec"], r["id"])
    n_of = {i["id"]: i["n"] for i in items}
    # 同じ動画が2本在れば、縦横の大きいほうを先に入れる（あとの1本が「同じ動画の2本目」になる）
    for i in sorted(items, key=lambda i: -i["w"] * i["h"]):
        t = tags.get(i["n"])
        if t is None:
            rep["untagged"] += 1
            continue
        if i["id"] in drop:
            continue
        if i["id"] in have:
            rep["had"] += 1
            continue
        if twin := seen.get(i["taken"], i["sec"]):
            rep["dup"].append((i["n"], n_of.get(twin, twin)))
            continue
        on = stays_on(i["taken"][:10], places)
        country = v["country_alias"].get(t.get("country") or "", t.get("country"))
        if not country and len(on) == 1:
            country = on[0]["country"]
        row = {**{k: i[k] for k in ("id", "taken", "sec", "w", "h")}, "country": country, "city": t.get("city"),
               "stream": stream_of(utc(i["taken"]), wins)[0], "tags": tidy_tags(t.get("tags") or [], v),
               "desc": " ".join(str(t.get("desc") or "").split()), "shot": t.get("shot"),
               "quality": t.get("quality"), "hook": t.get("hook"), "album": album}
        row = public_row(row)
        errs = row_errors(row, v, countries)
        if errs:
            rep["bad"].append(f"n={i['n']}: " + "・".join(errs))
            continue
        if on and country and country not in {p["country"] for p in on}:
            rep["off_route"].append(f"n={i['n']} {i['taken'][:10]}: {country}（滞在の表は {'・'.join(p['country'] for p in on)}）")
        m = i["taken"][:7]
        months.setdefault(m, {"month": m, "private": {}, "items": []})["items"].append(row)
        seen.add(i["taken"], i["sec"], i["id"])
        have[i["id"]] = row
        rep["added"] += 1
    for m in touched:
        d = months.setdefault(m, {"month": m, "private": {}, "items": []})
        d.setdefault("private", {}).pop(batch, None)
        if count[m]:
            d["private"][batch] = count[m]
    return rep


def cmd_build(a) -> int:
    if not NAME.match(a.batch) or (a.album and not NAME.match(a.album)):
        sys.exit("!! --batch・--album は英数字と . _ -")
    lib = Path(a.dir)
    items = load_items(Path(a.items))
    tags, bad = read_tags(Path(a.tags))
    v = vocab()
    places, names = read_places()
    months = load_library(lib)
    rep = build(items, tags, months, batch=a.batch, album=a.album, wins=F.stream_windows(a.ref), places=places,
                countries=names | set(v["country_extra"]), v=v)
    save_library(months, lib)
    if a.private_out:
        outside(a.private_out).write_text(json.dumps(rep["private"], ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    bad += rep["bad"]
    print(f"一覧 {len(items)}本・タグの在る {len(tags)}本 → 足した {rep['added']}・もう在る {rep['had']}・同じ動画の2本目 {len(rep['dup'])}・"
          f"個人的 {len(rep['private'])}（前に載せた行を外した {rep.get('dropped', 0)}）・直しが要る {len(bad)}・タグがまだ {rep['untagged']}")
    if rep["dup"]:
        print("同じ動画とみて載せなかった n（＝載せたほう）: " + "・".join(f"{a}＝{b}" for a, b in sorted(rep["dup"])[:30]))
    if rep["off_route"]:
        print(f"滞在の表と国が違う {len(rep['off_route'])}本（日帰り・移動の日か、見まちがい。一覧の絵で確かめる）")
        for x in rep["off_route"][:10]:
            print(f"  ? {x}")
    for b in bad[:40]:
        print(f"  ✕ {b}")
    return 1 if bad else 0


# ---------------------------------------------------------------- 引く

def hay(r: dict) -> str:
    # 欄をまたいで当たらないように区切る
    return "\n".join(norm(s) for s in [*r.get("tags", []), r.get("desc", ""), r.get("country") or "", r.get("city") or "", r.get("shot", "")])


def usable(index: dict) -> tuple[dict, Seen]:
    ids, sig = {r["id"]: r for r in index["items"]}, Seen()
    for r in index["items"]:
        if r.get("kind") == "video":
            sig.add(r["taken_utc"], r["seconds"], r["id"])
    return ids, sig


def ready_id(r: dict, ids: dict, sig: Seen) -> str | None:
    """もう私有の置き場に在るなら、指示書に書く ID（共有リンクの回で先に載った同じ動画は、別の ID で在る）。"""
    return r["id"] if r["id"] in ids else sig.get(r["taken"], r["sec"])


def weekly(r: dict) -> bool:
    """毎週の共有リンクの回の素材（album が回の名前）。URL は残していないので、回ごと `footage.py take` で載せる。"""
    return bool(r.get("album")) and not r["album"].startswith("gp-")


def how_to_get(r: dict) -> str:
    return "アルバム待ち" if not r.get("album") else f"take {r['album']}" if weekly(r) else "need"


def search(rows: list[dict], words: list[str], v: dict, *, country=None, city=None, since=None, until=None,
           quality=0, hook=0, stream=None, shot=None) -> list[dict]:
    want = []
    for w in words:
        alts = {norm(w)} | ({norm(v["alias"][w])} if w in v["alias"] else set()) | ({norm(v["country_alias"][w])} if w in v["country_alias"] else set())
        want.append(alts)
    country = v["country_alias"].get(country, country)
    out = []
    for r in rows:
        h, s = hay(r), r.get("stream") or {}
        if (all(any(x in h for x in alts) for alts in want)
                and (not country or norm(country) == norm(r.get("country") or ""))
                and (not city or norm(city) in norm(r.get("city") or ""))
                and (not since or r["taken"][:len(since)] >= since) and (not until or r["taken"][:len(until)] <= until)
                and r["quality"] >= quality and r["hook"] >= hook and (not shot or r["shot"] == shot)
                and (not stream or stream in (s.get("video"), s.get("prev"), s.get("next")))):
            out.append(r)
    return sorted(out, key=lambda r: (-r["hook"], -r["quality"], r["taken"]))


def cmd_find(a) -> int:
    v = vocab()
    rows = rows_of(load_library(Path(a.dir)))
    if not rows:
        print("!! 台帳がまだ1本も無い")
        return 2
    hit = search(rows, a.words, v, country=a.country, city=a.city, since=a.since, until=a.until, quality=a.quality,
                 hook=a.hook, stream=a.stream, shot=a.shot)
    if a.json:
        print("\n".join(json.dumps(r, ensure_ascii=False) for r in hit))
        return 0
    ids, sig = usable(F.load_ledger())
    print(f"{len(hit)}本" + (f"（頭の {a.limit}本。--limit で増やす）" if len(hit) > a.limit else ""))
    if not hit:
        return 0
    print("\n| ID | 撮った日時 | 秒 | 縦横 | 国・街 | 配信 | 撮りかた | 質 | 頭 | 何が写っているか | タグ | 使う |\n"
          "| --- | --- | ---: | --- | --- | --- | --- | ---: | ---: | --- | --- | --- |")
    for r in hit[: a.limit]:
        s = r.get("stream") or {}
        st = f"{s['video']} {s['at']}" if s.get("video") else "前後 " + "・".join(s[k] for k in ("prev", "next") if s.get(k)) if s else ""
        rid = ready_id(r, ids, sig)
        use = f"`{rid}` で使える" if rid else how_to_get(r)
        print(f"| {r['id']} | {r['taken'][:16].replace('T', ' ')} | {r['sec']:.1f} | {r['w']}x{r['h']} | "
              f"{'・'.join(x for x in (r.get('country'), r.get('city')) if x)} | {st} | {r['shot']} | {r['quality']} | {r['hook']} | "
              f"{r['desc']} | {' / '.join(r['tags'])} | {use} |")
    print("\n「need」の素材は `python3 tools/shorts/footage/library.py need <ID…>` で私有の置き場に載せてから、指示書に ID を書く")
    return 0


# ---------------------------------------------------------------- 共有アルバム（鍵だけを台帳に書く。URL は私有の置き場）

def split_albums(rows: list[dict], size: int = ALBUM_MAX) -> dict[str, list[str]]:
    """まだアルバムの決まっていない行を、撮った順に1冊 `size` 本までに割る。鍵は `gp-<始まりの月>-<その月の何冊目>`。"""
    todo = sorted((r for r in rows if not r.get("album")), key=lambda r: (utc(r["taken"]), r["id"]))
    used = {r["album"] for r in rows if r.get("album")}
    out: dict[str, list[str]] = {}
    for k in range(0, len(todo), size):
        part = todo[k:k + size]
        n = 1
        while (key := f"gp-{part[0]['taken'][:7]}-{n}") in used:
            n += 1
        used.add(key)
        out[key] = [r["id"] for r in part]
    return out


def cmd_albums(a) -> int:
    lib = Path(a.dir)
    months = load_library(lib)
    rows = {r["id"]: r for r in rows_of(months)}
    n_of = {i["id"]: i["n"] for i in load_items(Path(a.items))}
    out = outside(a.out)
    plan = split_albums([r for r in rows.values() if r["id"] in n_of or r.get("album")], a.size)
    for key, ids in plan.items():
        for i in ids:
            rows[i]["album"] = key
    save_library(months, lib)
    now = collections.defaultdict(list)
    for r in rows.values():
        if r.get("album") and r["id"] in n_of:
            now[r["album"]].append(n_of[r["id"]])
    out.write_text(json.dumps({k: sorted(v) for k, v in sorted(now.items())}, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"新しく割った {len(plan)}冊・ぜんぶで {len(now)}冊。{out} に「鍵 → 一覧の n」")
    for k, ns in sorted(now.items()):
        print(f"  {k}: {len(ns)}本")
    return 0


LINK_LINE = re.compile(r"^([A-Za-z0-9][A-Za-z0-9._-]{0,63})\s+(https://\S+)$")


def read_links(p: Path) -> dict[str, str]:
    """「鍵 URL」を1行ずつ。**URL は文にも標準出力にも出さない。**"""
    if F.inside_git(p.expanduser().resolve().parent):
        sys.exit("!! 共有リンクのファイルがリポジトリの中に在る。外（スクラッチパッド）に置く")
    out = {}
    for k, ln in enumerate(p.expanduser().read_text(encoding="utf-8").splitlines(), 1):
        if not ln.strip():
            continue
        m = LINK_LINE.match(ln.strip())
        if not m or m[1] in out:
            sys.exit(f"!! {k}行目が「鍵 URL」の形でない（か、鍵が重なっている）")
        out[m[1]] = m[2]
    if not out:
        sys.exit("!! 共有リンクが1本も無い")
    return out


def cmd_album_put(a) -> int:
    """共有リンクを、私有の置き場の `footage/albums/<鍵>.link` に覚えさせる（card_import.yml の mode album-keep）。"""
    sys.path.insert(0, str(ROOT / "python"))
    import card_import_album as cia_album
    from card_import import album

    links = {k: album.check_link(u) for k, u in read_links(Path(a.links)).items()}
    known = {r.get("album") for r in rows_of(load_library(Path(a.dir)))}
    odd = sorted(set(links) - known)
    if odd:
        sys.exit(f"!! 台帳のどの行も指していない鍵: {', '.join(odd)}（先に albums で割る）")
    ciu = cia_album.ciu
    batch = f"albums-{dt.datetime.now(F.JST).strftime('%Y%m%d%H%M%S')}"
    url = ciu.get_url(batch, "link", a.branch, a.wf_ref)
    cia_album.put_link(url, "\n".join(f"{k} {u}" for k, u in sorted(links.items())) + "\n")
    nonce = secrets.token_urlsafe(18)
    ciu.dispatch(batch, "", nonce, a.branch, a.wf_ref, "album-keep")
    rel = ciu.cia.result_dir(nonce)
    got = ciu.br.read_json(ciu.wait(a.branch, rel, a.timeout), f"{rel}/manifest.json")
    ciu.br.push_change(a.branch, {}, [rel], "共有アルバムの控えの返事を下ろす\n\n読み終わったので残さない。")
    want = collections.Counter(r.get("album") for r in rows_of(load_library(Path(a.dir))))
    bad = 0
    for k in sorted(links):
        g = got["albums"].get(k) or {"error": "返事に無い"}
        ok = "error" not in g and g["videos"] >= want[k]
        bad += not ok
        print(f"  {'○' if ok else '✕'} {k}: " + (g["error"] if "error" in g else f"動画 {g['videos']}本（台帳は {want[k]}本）"))
    return 1 if bad else 0


# ---------------------------------------------------------------- 使えるようにする

def need_spec(r: dict) -> str:
    """Actions に渡す1本。公開の台帳に在る値だけ（ID・アルバムの鍵・撮った秒・長さ）。"""
    return f"{r['id']}:{r['album']}:{int(utc(r['taken']).timestamp())}:{r['sec']}"


def plan_need(ids: list[str], rows: dict[str, dict], index: dict) -> tuple[list[dict], dict[str, str], list[str]]:
    """（載せるもの, もう使えるもの ID → 指示書に書く ID, 載せられないもの）。"""
    have, sig = usable(index)
    go, ready, bad = [], {}, []
    for i in dict.fromkeys(ids):
        r = rows.get(i)
        if r is None:
            if i in have:
                ready[i] = i
            else:
                bad.append(f"{i}: 台帳に無い")
        elif rid := ready_id(r, have, sig):
            ready[i] = rid
        elif not r.get("album"):
            bad.append(f"{i}: 共有アルバムにまだ入っていない（albums → 共有 → album-put）")
        elif weekly(r):
            bad.append(f"{i}: 毎週の回の素材。先に `footage.py take --batch {r['album']}` で回ごと載せる")
        else:
            go.append(r)
    return go, ready, bad


def cmd_need(a) -> int:
    rows = {r["id"]: r for r in rows_of(load_library(Path(a.dir)))}
    d = F.load_ledger()
    go, ready, bad = plan_need(a.ids, rows, d)
    for i, rid in ready.items():
        print(f"  {i}: もう使える。指示書には `{rid}` と書く")
    for b in bad:
        print(f"  ✕ {b}")
    if go and not a.dry:
        batch = f"need-{dt.datetime.now(F.JST).strftime('%Y%m%d%H%M%S')}"
        nonce = F.take_dispatch(batch, "", a.wf_ref, mode="footage-need", need=",".join(need_spec(r) for r in go))
        got = F.take_wait(batch, nonce, a.timeout)
        for r in got.get("rows", []):
            r["desc"] = rows[r["id"]]["desc"]
        added = F.take_merge(d, got, a.ref)
        F.save_ledger(d)
        for i in added:
            print(f"  {i}: 載せた。指示書に `{i}` と書く")
        for m in got.get("missing", []):
            bad.append(m["id"])
            print(f"  ✕ {m['id']}: {m['why']}")
    elif go:
        for r in go:
            print(f"  {r['id']}: 載せる（{r['album']}）")
    return 1 if bad else 0


# ----------------------------------------------------------------

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)

    def cmd(name: str, fn, help_: str):
        p = sub.add_parser(name, help=help_)
        p.set_defaults(fn=fn)
        p.add_argument("--dir", default=str(LIB), help=argparse.SUPPRESS)
        return p

    p = cmd("find", cmd_find, "引く")
    p.add_argument("words", nargs="*", help="語（全部に当たるもの）")
    p.add_argument("--country")
    p.add_argument("--city")
    p.add_argument("--from", dest="since", help="YYYY-MM か YYYY-MM-DD")
    p.add_argument("--to", dest="until")
    p.add_argument("--quality", type=int, default=0, help="これ以上（1〜5）")
    p.add_argument("--hook", type=int, default=0, help="これ以上（0〜3）")
    p.add_argument("--stream", help="配信の id（最中・前後のどれか）")
    p.add_argument("--shot")
    p.add_argument("--limit", type=int, default=30)
    p.add_argument("--json", action="store_true")
    p = cmd("context", cmd_context, "タグ付けの担当に渡す補助")
    p.add_argument("--items")
    p.add_argument("--out")
    p.add_argument("--in", dest="src")
    p.add_argument("--show", help="<n>-<n>")
    p.add_argument("--ref", default=None, help="streams/ を読む git の ref（作業枝が古いときは origin/master）")
    p = cmd("build", cmd_build, "台帳に足す")
    p.add_argument("--items", required=True)
    p.add_argument("--tags", required=True, help="結果の JSON の置き場（1枚でもよい）")
    p.add_argument("--batch", required=True, help="回の名前。個人的な動画の件数をこの名前で置く（同じ名前で流し直すと置き直す）")
    p.add_argument("--album", help="足す行の album（毎週の回は回の名前）")
    p.add_argument("--private-out", help="個人的とした n と理由を書く先（リポジトリの外）")
    p.add_argument("--ref", default=None)
    p = cmd("check", cmd_check, "検める")
    p.add_argument("--free", type=int, default=0, help="自由語の多い順をこの数だけ出す")
    p = cmd("albums", cmd_albums, "共有アルバムの割りを決める")
    p.add_argument("--items", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--size", type=int, default=ALBUM_MAX)
    p = cmd("album-put", cmd_album_put, "共有リンクを私有の置き場に覚えさせる")
    p.add_argument("--links", required=True)
    p.add_argument("--branch", default=F.TAKE_BRANCH)
    p.add_argument("--wf-ref", default="master")
    p.add_argument("--timeout", type=float, default=1800)
    p = cmd("need", cmd_need, "使う素材を私有の置き場に載せる")
    p.add_argument("ids", nargs="+")
    p.add_argument("--dry", action="store_true", help="起こさずに、何が要るかだけ見る")
    p.add_argument("--wf-ref", default="master", help="card_import.yml を起こす枝")
    p.add_argument("--ref", default="origin/master", help="streams/ を読む git の ref")
    p.add_argument("--timeout", type=float, default=3600)
    a = ap.parse_args(argv)
    return a.fn(a)


if __name__ == "__main__":
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)  # `find … | head` で落ちた顔をしない
    sys.exit(main())
