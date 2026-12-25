"""**あやと島カードの写真の台帳に、秘密が入らないか・手で直した行が残るか・引けるか。**

    python3 tools/shorts/footage/card_photos_selftest.py
    BREAK=leak python3 tools/shorts/footage/card_photos_selftest.py   # 守りを1つ外した版で回す（対照の子）

終了コード 0=通った / 1=落ちた / 2=外す字が見つからない（`docs/island-standards.md` §15）。

| 足 | 確かめること |
| --- | --- |
| `flow` | build → check → find が通る。1行1枚・言い換えと国の別名で引ける・使いどころで絞れる |
| `keep` | 同じ写真の行を上書きしない（手で直した1行が、流し直しで戻らない） |
| `miss` | タグの抜けた写真が1枚でも在れば、台帳に1行も足さずに断る |
| `leak` | URL・ハンドル・電話・メールの混じった行を断る |
| `note` | 「使う前に人が見る」の理由は台帳に出ず、手元の控えにだけ残る |
| `schema` | 約束に無い欄・表に無い語・統制語なし・表に無い国・多すぎる語を断る |
| `live` | 本番の一覧から、カードの持ち主を読まずに、日ごとの写真とカードの写真を1枚1行に合わせる |
| `real` | 本物の台帳が在れば、check を通る |
"""
from __future__ import annotations

import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "card_photos.py"
BREAK = os.environ.get("BREAK", "")

# 名前: (本物の字, 外した字, 落ちるはずの足)
CUTS: dict[str, tuple[str, str, set[str]]] = {
    "have": ('        if p["id"] in have:\n            continue\n', '        for m in months.values():\n            m["items"] = [r for r in m["items"] if r["id"] != p["id"]]\n', {"keep"}),
    "miss": ("    if bad:\n        print(f\"✕ {len(bad)}件。台帳は触っていない\")\n        return 1\n", "", {"miss", "leak", "schema"}),
    "leak": ('return e + [f"{w}が混じっている" for w in leaks(r)]', "return e", {"leak"}),
    "note": ('r["check"] = True if t.get("check") else None', 'r["check"] = t.get("check")', {"note"}),
    "keys": ('[f"約束に無い欄 {k}" for k in extra] + ', "", {"schema"}),
    "words": ("e += [f\"{k} が表に無い（{x}）\" for x in xs if x not in ph[k]]", "pass", {"schema"}),
    "cards": ('            out.setdefault(c["photoId"]', '            {}.setdefault(c["photoId"]', {"live"}),
}


def module() -> types.ModuleType:
    src = SRC.read_text(encoding="utf-8")
    if BREAK:
        a, b, _ = CUTS[BREAK]
        if src.count(a) != 1:
            print(f"!! 外す字が {src.count(a)} 個（{BREAK}）")
            sys.exit(2)
        src = src.replace(a, b)
    m = types.ModuleType("photos_under_test")
    m.__file__ = str(SRC)
    exec(compile(src, str(SRC), "exec"), m.__dict__)
    return m


P = module()
ORDER = [{"id": "aaaaaa1", "day": "2026-10-26", "w": 3, "h": 4}, {"id": "aaaaaa2", "day": "2026-12-16", "w": 3, "h": 4}]
T1 = {"n": 1, "country": "北マケドニア", "city": "スコピエ", "place": None, "dish": "ピザ", "tags": ["チーズ", "教会"], "desc": "切り分けたピザ",
      "shot": "寄り", "quality": 4, "time": "室内", "color": ["赤"], "mood": ["おいしそう"], "people": "なし", "use": ["料理"], "check": None}
T2 = {**T1, "n": 2, "country": "クロアチア", "city": "スプリット", "dish": None, "tags": ["教会", "鐘"], "desc": "夕日の鐘楼", "use": ["名所", "表紙"]}


def run(tags: list[dict], before: dict | None = None) -> tuple[int, dict, list, str, Path]:
    d = Path(tempfile.mkdtemp())
    work, lib = d / "work", d / "lib"
    (work / "tags").mkdir(parents=True)
    lib.mkdir()
    (work / "order.json").write_text(json.dumps(ORDER), encoding="utf-8")
    (work / "tags" / "1-2.json").write_text(json.dumps(tags, ensure_ascii=False), encoding="utf-8")
    if before:
        (lib / f"{before['month']}.json").write_text(P.dump(before), encoding="utf-8")
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        rc = P.main(["--dir", str(lib), "build", "--work", str(work), "--tags", str(work / "tags")])
    look = json.loads((work / "check.json").read_text()) if (work / "check.json").exists() else []
    return rc, P.load(lib), look, out.getvalue(), lib


def quiet(argv: list[str]) -> tuple[int, str]:
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        return P.main(argv), out.getvalue()


def flow() -> bool:
    rc, m, _, _, lib = run([T1, T2])
    rows = P.rows_of(m)
    v = P.L.vocab()
    text = (lib / "2026-10.json").read_text(encoding="utf-8")
    return (rc == 0 and [len(m[k]["items"]) for k in ("2026-10", "2026-12")] == [1, 1] and text.count('"id"') == text.count("\n  {")
            and quiet(["--dir", str(lib), "check"])[0] == 0
            and [r["id"] for r in P.search(rows, ["大聖堂"], v)] == ["aaaaaa1", "aaaaaa2"]
            and [r["id"] for r in P.search(rows, ["ぴざ"], v)] == ["aaaaaa1"]
            and [r["id"] for r in P.search(rows, [], v, use="名所", country="クロアチア")] == ["aaaaaa2"]
            and P.search(rows, [], v, use="名所", quality=5) == [])


def keep() -> bool:
    first = {k: v for k, v in (ORDER[0] | T1).items() if k != "n" and v is not None} | {"desc": "手で直した1行", "tags": ["教会・モスク"]}
    rc, m, _, _, _ = run([T1, T2], {"month": "2026-10", "items": [first]})
    return rc == 0 and [r["desc"] for r in m["2026-10"]["items"]] == ["手で直した1行"]


def miss() -> bool:
    rc, m, _, _, _ = run([T1])
    return rc == 1 and not m


def leak() -> bool:
    return all(run([T1 | x, T2])[0] == 1 for x in ({"desc": "https://example.com の札"}, {"place": "@somebody の店"},
                                                    {"tags": ["教会", "090-1234-5678"]}, {"dish": "a@example.com"}))


def note() -> bool:
    rc, m, look, out, _ = run([T1 | {"check": "子どもの顔が大きい"}, T2])
    return rc == 0 and look == [["aaaaaa1", "子どもの顔が大きい"]] and m["2026-10"]["items"][0].get("check") is True and "子ども" not in out


def schema() -> bool:
    return all(run([T1 | x, T2])[0] == 1 for x in ({"memo": "x"}, {"use": ["壁紙"]}, {"tags": ["鐘"]}, {"country": "どこか"}, {"color": ["赤", "青", "黒"]},
                                                    {"people": "大勢"}, {"quality": 6}, {"shot": "空撮もどき"}))


def live() -> bool:
    got = P.live({"days": [{"day": "2026-01-01", "photos": [{"id": "p1", "url": "u1", "w": 1, "h": 2}]}]},
                 {"cards": [{"id": "c", "photoId": "p1", "day": "2026-01-01", "url": "x", "w": 1, "h": 2, "ownerName": "だれか"},
                            {"id": "d", "photoId": "p2", "day": "2026-01-02", "url": "u2", "w": 1, "h": 2, "ownerName": "だれか"}]})
    return set(got) == {"p1", "p2"} and got["p1"]["url"] == "u1" and "だれか" not in json.dumps(got, ensure_ascii=False)


def real() -> bool:
    return not P.load() or quiet(["check"])[0] == 0


LEGS = {f.__name__: f for f in (flow, keep, miss, leak, note, schema, live, real)}


def main() -> int:
    legs = {n: f for n, f in LEGS.items() if not (BREAK and n == "real")}
    fell = {n for n, f in legs.items() if not f()}
    if BREAK:
        print("FELL " + " ".join(sorted(fell)))
        return 0
    for n in legs:
        print(f"  {'✕' if n in fell else '○'} {n}")
    kids = {n: subprocess.Popen([sys.executable, __file__], env={**os.environ, "BREAK": n}, stdout=subprocess.PIPE, text=True) for n in CUTS}
    bad = 0
    for n, p in kids.items():
        out = p.communicate()[0].strip().splitlines()
        if p.returncode == 2:
            print("\n".join(out))
            return 2
        got = set(out[-1].split()[1:]) if out and out[-1].startswith("FELL") else {"起きない"}
        ok = got == CUTS[n][2]
        bad += not ok
        print(f"  {'○' if ok else '✕'} 守り {n} を外すと落ちる足: {' '.join(sorted(got)) or 'なし'}")
    print("✕ 落ちた" if fell or bad else "○ 全部通った")
    return 1 if fell or bad else 0


if __name__ == "__main__":
    sys.exit(main())
