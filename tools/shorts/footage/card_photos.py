#!/usr/bin/env python3
"""あやと島カードの写真の台帳（`site/content/cardPhotos/<YYYY-MM>.json`）を引く・足す・検める（2026-12-25 あやと）。

    P=tools/shorts/footage/card_photos.py
    python3 $P find ピザ --quality 4                       # 語はタグ・1行・国・街・場所・料理名に当てる
    python3 $P find --use 名所 --country クロアチア --json    # ゲーム・記事から使う形で出す（写真の URL つき）
    python3 $P todo                                       # 本番に在って、まだタグの無い写真を数える
    python3 $P sheets --out <リポジトリの外>                 # その写真を落とし、番号つきの一覧画と担当に渡す補助を作る
    python3 $P build --work <同じ置き場> --tags <結果の置き場>    # 台帳に足す（同じ写真の行は触らない）
    python3 $P check                                      # 欄・語・秘密の混入を検める

写真そのものは今までどおり Firestore（`islandStreamEventImage`）と Storage に在る。台帳が持つのは**写真の id とタグだけ**で、
URL は書かない（貼り直すと変わる。`find --json` は本番の口から引いて添える）。配信とは撮った日で結ぶ。
タグの語の表・秘密の見かたは動画の台帳（`library.py`）と同じ1つ。写真だけの欄の語は `vocab.json` の `photo`。
"""
from __future__ import annotations

import argparse
import collections
import concurrent.futures
import json
import re
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import library as L  # noqa: E402

DIR = L.ROOT / "site" / "content" / "cardPhotos"
SITE = "https://ayato-arigato.com/island-api"

# 台帳（公開）に書いてよい欄。並びもこの順
KEYS = ("id", "day", "w", "h", "country", "city", "place", "dish", "tags", "desc", "shot", "quality",
        "time", "color", "mood", "people", "use", "check")
NEED_KEYS = ("id", "day", "w", "h", "tags", "desc", "shot", "quality", "mood", "people", "use")
TAG_KEYS = ("n",) + KEYS[4:]
MANY = {"color": 2, "mood": 3, "use": 4}  # photo の語を並べる欄と、その数
PID = re.compile(r"^[A-Za-z0-9_-]{6,64}$")
DAY = re.compile(r"^\d{4}-\d\d-\d\d$")
SHEET, COLS, CELL = 10, 5, (380, 507)


def load(d: Path = DIR) -> dict[str, dict]:
    return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted(d.glob("*.json"))}


def dump(d: dict) -> str:
    """1行1枚。差分で1枚だけ直せる形。"""
    rows = sorted(d["items"], key=lambda r: (r["day"], r["id"]))
    body = ",\n".join("  " + json.dumps({k: r[k] for k in KEYS if r.get(k) not in (None, "", [], False)}, ensure_ascii=False)
                      for r in rows)
    return f'{{\n "month": "{d["month"]}",\n "items": [\n{body}\n ]\n}}\n'


def rows_of(months: dict[str, dict]) -> list[dict]:
    return [r for m in months.values() for r in m["items"]]


def leaks(r: dict) -> list[str]:
    text = [str(r.get(k) or "") for k in ("country", "city", "place", "dish", "desc")] + [str(t) for t in r.get("tags") or []]
    return sorted({what for s in text for pat, what in L.SECRETS if pat.search(s)})


def row_errors(r: dict, v: dict, countries: set[str]) -> list[str]:
    e = [f"約束に無い欄 {k}" for k in r if k not in KEYS] + [f"{k} が無い" for k in NEED_KEYS if r.get(k) in (None, "", [])]
    if e:
        return e
    if not PID.match(r["id"]) or not DAY.match(r["day"]):
        e.append("id か day の形が違う")
    if r.get("country") and r["country"] not in countries:
        e.append(f"国の名前が表に無い（{r['country']}）")
    if r["shot"] not in v["shot"]:
        e.append(f"shot が表に無い（{r['shot']}）")
    if not (type(r["quality"]) is int and 1 <= r["quality"] <= 5):
        e.append("quality は 1〜5")
    if len(r["desc"]) > L.DESC_MAX or "\n" in r["desc"]:
        e.append(f"desc は1行・{L.DESC_MAX}字まで（{len(r['desc'])}字）")
    if len(r["tags"]) > L.TAGS_MAX or len(set(r["tags"])) != len(r["tags"]):
        e.append(f"tags は重なりなしで{L.TAGS_MAX}個まで")
    if not any(t in v["words"] for t in r["tags"]):
        e.append("tags に統制語が1つも無い（vocab.json）")
    e += [f"言い換えのまま（{t} → {v['alias'][t]}）" for t in r["tags"] if t in v["alias"]]
    ph = v["photo"]
    e += [f"{k} が表に無い（{r[k]}）" for k in ("time", "people") if r.get(k) and r[k] not in ph[k]]
    for k, n in MANY.items():
        xs = r.get(k) or []
        if type(xs) is not list or len(xs) > n or len(set(xs)) != len(xs):
            e.append(f"{k} は重なりなしで{n}個まで")
        else:
            e += [f"{k} が表に無い（{x}）" for x in xs if x not in ph[k]]
    if r.get("check") not in (None, True):
        e.append("check は true だけ（理由は公開の台帳に書かない）")
    return e + [f"{w}が混じっている" for w in leaks(r)]


def check(months: dict[str, dict], v: dict, countries: set[str]) -> list[str]:
    bad, seen = [], {}
    for m, d in months.items():
        if d.get("month") != m or set(d) - {"month", "items"}:
            bad.append(f"{m}: 月の名前か欄が合わない")
        for r in d["items"]:
            who = f"{m} {r.get('id')}"
            bad += [f"{who}: {e}" for e in row_errors(r, v, countries)]
            if r.get("id") in seen:
                bad.append(f"{who}: 同じ写真が {seen[r['id']]} にも在る")
            seen[r.get("id")] = m
            if str(r.get("day", ""))[:7] != m:
                bad.append(f"{who}: 撮った月が違う（{r.get('day')}）")
    return bad


def countries_of(v: dict) -> set[str]:
    return L.read_places()[1] | set(v["country_extra"])


def cmd_check(a) -> int:
    d = Path(a.dir)
    months = load(d)
    if not months:
        print("!! 台帳がまだ1か月ぶんも無い")
        return 2
    v = L.vocab()
    bad = check(months, v, countries_of(v))
    bad += [f"{m}: 1行1枚の形になっていない" for m, x in months.items()
            if not bad and (d / f"{m}.json").read_text(encoding="utf-8") != dump(x)]
    rows = rows_of(months)
    use = collections.Counter(u for r in rows for u in r.get("use", []))
    print(f"台帳 {len(months)}か月・{len(rows)}枚・使う前に人が見る {sum(bool(r.get('check')) for r in rows)}枚・"
          + "・".join(f"{u} {n}" for u, n in use.most_common()))
    for b in bad[:40]:
        print(f"  ✕ {b}")
    print(f"✕ {len(bad)}件" if bad else "○ 欄・語・秘密の混入に問題なし")
    return 1 if bad else 0


# ---------------------------------------------------------------- 本番の写真の一覧（公開の口だけを読む）

def live(days: dict | None = None, cards: dict | None = None) -> dict[str, dict]:
    """写真の id → {id, day, w, h, url}。日ごとの写真と、配られたカードの写真を合わせる（カードの持ち主は読まない）。"""
    def get(p: str) -> dict:
        with urllib.request.urlopen(urllib.request.Request(f"{SITE}{p}", headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
            return json.load(r)
    days = days if days is not None else get("/nordic/photos")
    cards = cards if cards is not None else get("/cards")
    out: dict[str, dict] = {}
    for d in days["days"]:
        for p in d["photos"]:
            out[p["id"]] = {"id": p["id"], "day": d["day"], "w": p["w"], "h": p["h"], "url": p["url"]}
    for c in cards["cards"]:
        if c.get("photoId") and c.get("url"):
            out.setdefault(c["photoId"], {"id": c["photoId"], "day": c["day"], "w": c["w"], "h": c["h"], "url": c["url"]})
    return out


def cmd_todo(a) -> int:
    have = {r["id"] for r in rows_of(load(Path(a.dir)))}
    now = live()
    left = [p for i, p in now.items() if i not in have]
    print(f"本番の写真 {len(now)}枚・タグつき {len(have & set(now))}枚・まだ {len(left)}枚・本番に無い行 {len(have - set(now))}枚")
    for d, n in sorted(collections.Counter(p["day"] for p in left).items()):
        print(f"  {d} {n}枚")
    return 0


# ---------------------------------------------------------------- 担当に渡す一覧画と補助

def context(order: list[dict], wins: dict, nt: dict, places: list[dict]) -> str:
    by = collections.defaultdict(list)
    for w in wins.values():
        by[w["start"].astimezone(L.F.JST).date().isoformat()].append(w)
    out, last = [], None
    for n, p in enumerate(order, 1):
        if p["day"] != last:
            last = p["day"]
            st = " / ".join(f"{s['country']}（{'・'.join(s['cities']) or '街は未記入'}）" for s in L.stays_on(last, places))
            out.append(f"\n## {last} 滞在: {st or '滞在の表に無い日（画で決める）'}")
            for w in by[last]:
                m = nt.get(w["video"], {})
                out.append(f"- 配信「{L.cut(w['title'], 70)}」 場所: {L.cut(m.get('place', ''), 110)}\n  - {L.cut(m.get('gist', ''), 260)}")
        out.append(f"n={n} id={p['id']}")
    return "\n".join(out).strip() + "\n"


def cmd_sheets(a) -> int:
    from PIL import Image, ImageDraw, ImageFont, ImageOps
    out = L.outside(a.out)
    have = {r["id"] for r in rows_of(load(Path(a.dir)))}
    order = sorted((p for i, p in live().items() if i not in have), key=lambda p: (p["day"], p["id"]))
    if not order:
        print("まだタグの無い写真は無い")
        return 0
    for x in ("img", "sheets"):
        (out / x).mkdir(parents=True, exist_ok=True)

    def take(p: dict) -> None:
        f = out / "img" / f"{p['id']}.jpg"
        if not f.exists():
            with urllib.request.urlopen(urllib.request.Request(p["url"], headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
                im = ImageOps.exif_transpose(Image.open(r)).convert("RGB")
            im.thumbnail((640, 640))
            im.save(f, quality=88)
    with concurrent.futures.ThreadPoolExecutor(12) as ex:
        list(ex.map(take, order))
    font, (w, h) = ImageFont.load_default(30), CELL
    for s in range(0, len(order), SHEET):
        im = Image.new("RGB", (COLS * w, SHEET // COLS * h), "black")
        d = ImageDraw.Draw(im)
        for k, p in enumerate(order[s:s + SHEET]):
            x, y = k % COLS * w, k // COLS * h
            t = Image.open(out / "img" / f"{p['id']}.jpg")
            t.thumbnail((w - 6, h - 6))
            im.paste(t, (x + (w - t.width) // 2, y + (h - t.height) // 2))
            d.rectangle((x + 4, y + 4, x + 76, y + 42), fill="yellow")
            d.text((x + 9, y + 6), str(s + k + 1), fill="black", font=font)
        im.save(out / "sheets" / f"s{s // SHEET + 1:03d}.jpg", quality=88)
    (out / "order.json").write_text(json.dumps([{k: p[k] for k in ("id", "day", "w", "h")} for p in order]), encoding="utf-8")
    ref = a.ref
    (out / "context.txt").write_text(context(order, L.F.stream_windows(ref), L.notes(ref), L.read_places()[0]), encoding="utf-8")
    print(f"{len(order)}枚 → {out}/sheets/ と context.txt。頼む文は tools/shorts/footage/photo_prompt.md")
    return 0


# ---------------------------------------------------------------- 台帳に足す

def build(order: list[dict], tags: dict[int, dict], months: dict[str, dict], v: dict, countries: set[str]) -> tuple[int, list[str], list[tuple[str, str]]]:
    """足した枚数・断った理由・使う前に人が見る写真（理由つき。公開の台帳には印だけ）。"""
    have = {r["id"] for r in rows_of(months)}
    added, bad, look = 0, [], []
    for n, p in enumerate(order, 1):
        if p["id"] in have:
            continue
        t = tags.get(n)
        if not t:
            bad.append(f"n={n}: タグが無い")
            continue
        extra = [k for k in t if k not in TAG_KEYS]
        r = {k: p[k] for k in ("id", "day", "w", "h")} | {k: t.get(k) for k in TAG_KEYS[1:]}
        r["tags"] = L.tidy_tags(r["tags"] or [], v)
        r["country"] = v["country_alias"].get(r["country"], r["country"])
        r["check"] = True if t.get("check") else None
        r = {k: r[k] for k in KEYS if r.get(k) not in (None, "", [])}
        e = [f"約束に無い欄 {k}" for k in extra] + row_errors(r, v, countries)
        if e:
            bad.append(f"n={n}: {'・'.join(e)}")
            continue
        if t.get("check"):
            look.append((p["id"], str(t["check"])))
        months.setdefault(p["day"][:7], {"month": p["day"][:7], "items": []})["items"].append(r)
        have.add(p["id"])
        added += 1
    return added, bad, look


def cmd_build(a) -> int:
    work, d, v = Path(a.work), Path(a.dir), L.vocab()
    tags, bad = {}, []
    for f in sorted(Path(a.tags).glob("*.json")):
        for t in json.loads(f.read_text(encoding="utf-8")):
            if t["n"] in tags:
                bad.append(f"n={t['n']}: 2人が付けた")
            tags[t["n"]] = t
    months = load(d)
    added, more, look = build(json.loads((work / "order.json").read_text(encoding="utf-8")), tags, months, v, countries_of(v))
    bad += more
    for b in bad[:60]:
        print(f"  ✕ {b}")
    if bad:
        print(f"✕ {len(bad)}件。台帳は触っていない")
        return 1
    d.mkdir(parents=True, exist_ok=True)
    for m, x in months.items():
        (d / f"{m}.json").write_text(dump(x), encoding="utf-8")
    (work / "check.json").write_text(json.dumps(look, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"○ {added}枚を足した。使う前に人が見る {len(look)}枚の理由は {work}/check.json（公開しない）")
    return 0


# ---------------------------------------------------------------- 引く

def search(rows: list[dict], words: list[str], v: dict, **f) -> list[dict]:
    want = [{L.norm(w)} | {L.norm(m[w]) for m in (v["alias"], v["country_alias"]) if w in m} for w in words]
    country = v["country_alias"].get(f.get("country"), f.get("country"))
    out = []
    for r in rows:
        h = "\n".join(L.norm(str(x)) for x in [r.get(k) or "" for k in ("country", "city", "place", "dish", "desc", "time")]
                      + r["tags"] + r.get("mood", []) + r.get("color", []) + r["use"])
        if (all(any(x in h for x in alts) for alts in want)
                and (not country or r.get("country") == country)
                and (not f.get("city") or L.norm(f["city"]) in L.norm(r.get("city") or ""))
                and all(not f.get(k) or f[k] in r.get(k, []) for k in ("use", "mood", "color"))
                and all(not f.get(k) or f[k] == r.get(k) for k in ("time", "people", "shot"))
                and (not f.get("since") or r["day"][:len(f["since"])] >= f["since"])
                and (not f.get("until") or r["day"][:len(f["until"])] <= f["until"])
                and r["quality"] >= (f.get("quality") or 0)):
            out.append(r)
    return sorted(out, key=lambda r: (-r["quality"], r["day"], r["id"]))


def cmd_find(a) -> int:
    rows = rows_of(load(Path(a.dir)))
    if not rows:
        print("!! 台帳がまだ1枚も無い")
        return 2
    hit = search(rows, a.words, L.vocab(), **{k: getattr(a, k) for k in FILTERS})
    if a.json:
        urls = live()
        print("\n".join(json.dumps(r | {"url": urls.get(r["id"], {}).get("url")}, ensure_ascii=False) for r in hit))
        return 0
    print(f"{len(hit)}枚" + (f"（頭の {a.limit}枚。--limit で増やす）" if len(hit) > a.limit else ""))
    if hit:
        print("\n| 写真 | 日 | 国・街・場所 | 料理 | 質 | 何が写っているか | タグ | 使いどころ |\n| --- | --- | --- | --- | ---: | --- | --- | --- |")
    for r in hit[: a.limit]:
        print(f"| {r['id']} | {r['day']} | {'・'.join(r[k] for k in ('country', 'city', 'place') if r.get(k))} | {r.get('dish', '')} | {r['quality']} | "
              f"{r['desc']}{'（使う前に人が見る）' if r.get('check') else ''} | {' / '.join(r['tags'])} | {' / '.join(r['use'])} |")
    return 0


FILTERS = ("country", "city", "use", "mood", "color", "time", "people", "shot", "since", "until", "quality")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dir", default=str(DIR), help=argparse.SUPPRESS)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("find")
    p.add_argument("words", nargs="*")
    for k in FILTERS[:-1]:
        p.add_argument(f"--{k}")
    p.add_argument("--quality", type=int, default=0)
    p.add_argument("--limit", type=int, default=40)
    p.add_argument("--json", action="store_true")
    sub.add_parser("todo")
    p = sub.add_parser("sheets")
    p.add_argument("--out", required=True)
    p.add_argument("--ref", default="origin/master")
    p = sub.add_parser("build")
    p.add_argument("--work", required=True)
    p.add_argument("--tags", required=True)
    sub.add_parser("check")
    a = ap.parse_args(argv)
    return {"find": cmd_find, "todo": cmd_todo, "sheets": cmd_sheets, "build": cmd_build, "check": cmd_check}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
