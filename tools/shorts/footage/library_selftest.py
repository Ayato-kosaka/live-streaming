"""**10秒以内の素材の台帳（#1985）に、秘密と個人的なものが入らないか・引けるか。**

    python3 tools/shorts/footage/library_selftest.py
    BREAK=private python3 tools/shorts/footage/library_selftest.py   # 守りを1つ外した版で回す（対照の子）

終了コード 0=通った / 1=落ちた / **2=数えるものが無い・外す字が見つからない**（`docs/island-standards.md` §15）。

台帳は公開で、元は Google フォトの私物の一覧。だから見るのは「入れてはいけないものが入らない」が先で、「引ける」が後。
偽の一覧・偽のタグ・偽の配信で、本物の `library.py` の build → find → check → need（起こす手前まで）を回す。
ネットにも本物の一覧にも触らない。ffmpeg も要らない。

| 足 | 確かめること |
| --- | --- |
| `flow` | build → find → check が通る。1行1本・決まった欄だけ・Google の鍵が出ない・言い換えで引ける |
| `keep` | 同じ ID の行を上書きしない（手で直した1行が、流し直しで戻らない） |
| `private` | 個人的な動画は行が無く件数だけ・流し直しても数が増えない・同じ動画の2本目が公開と付いていても出さない・前に載せた行は外す |
| `leak` | URL・Google の鍵・メール・ハンドル・位置・電話・元のファイル名の混じった行を、build が断り、check が見つける |
| `schema` | 約束に無い欄・値の外れ・統制語なし・表に無い国を断る |
| `context` | 配信の最中か前後か・国を移った日は候補が2つ・議事録の視聴者さんのハンドルを落とす |
| `same` | 共有アルバムの回で先に載った同じ動画は、その ID を返す。同じ秒でも長さが違えば別の動画 |
| `twins` | 同じ秒の2本: 長さが違えば両方載る・ほぼ同じなら縦横の大きいほうだけ載り、どの n を外したかを言う・引くときは長さの近いほう |
| `weekly` | 毎週の回の目録から、10.5秒までの動画だけを、index.json と同じ ID で読む |
| `albums` | 1冊の上限を越えない・個人的な動画は入らない・既に決まった割りを動かさない |
| `outside` | 補助・個人的な動画の一覧・アルバムの割り・共有リンクのファイルを、リポジトリの中に置かせない |
| `real` | 本物の台帳が在れば、check を通る |

`CUTS` が本物の字を1か所だけ書き換えた写しを作り、**外した守りの足だけが落ちる**ことを確かめる。
"""
from __future__ import annotations

import contextlib
import datetime as dt
import io
import json
import os
import subprocess
import sys
import tempfile
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SRC = HERE / "library.py"
BREAK = os.environ.get("BREAK", "")

# 名前: (本物の字, 外した字, 落ちるはずの足, 何を外したか)
CUTS: dict[str, tuple[str, str, set[str], str]] = {
    "have": ('        d["items"] = keep\n', '        d["items"] = []\n', {"keep"},
             "台帳に在る行を捨てて、タグから作り直す"),
    "private": ('        if i["id"] in drop:\n            continue\n', "", {"private", "flow", "albums", "keep"}, "個人的な動画の行も作る"),
    "twin": ('if i["n"] in tags and hide.get(i["taken"], i["sec"]) is not None:', 'if i["n"] in tags and tags[i["n"]].get("private"):',
             {"private", "flow", "albums", "keep"}, "個人的な動画と同じ動画の2本目を見ない"),
    "twinhad": ('and hide.get(r["taken"], r["sec"]) is None]', "]", {"twinhad"}, "先に別の ID で載った、個人的な動画と同じ動画を残す"),
    "recount": ('d.setdefault("private", {}).pop(batch, None)\n        if count[m]:\n            d["private"][batch] = count[m]',
                'd.setdefault("private", {})\n        if count[m]:\n            d["private"][batch] = d["private"].get(batch, 0) + count[m]',
                {"private"}, "流し直すたびに件数を足す"),
    "leak": ('    return e + [f"{w}が混じっている" for w in leaks(r)]', "    return e", {"leak"}, "秘密の混入を見ない"),
    "keys": ('[f"約束に無い欄 {k}" for k in r if k not in KEYS]', "[]", {"schema"}, "約束に無い欄を見ない"),
    "word": ('    if not any(t in v["words"] for t in r["tags"]):', "    if False:", {"schema"}, "統制語の無い行を通す"),
    "handle": ('re.sub(r"[@＠][^\\s「」、。,（）()→・]+", "視聴者さん", ', '(lambda x: x)(', {"context"}, "議事録のハンドルを残す"),
    "length": ("and abs(s1 - s2) <= SAME_SEC", "", {"same", "flow", "albums", "twins", "twinhad"}, "同じ秒なら長さを見ずに同じ動画とみる"),
    "bigger": ('sorted(items, key=lambda i: -i["w"] * i["h"])', "items", {"twins"}, "同じ動画の2本目を、縦横を見ずに外す"),
    "nearest": ("return min(hit)[2] if hit else None", "return hit[0][2] if hit else None", {"twins"}, "長さの近いほうでなく、先のほうを取る"),
    "maxsec": ('if e.get("kind") == "video" and 0 < (e.get("duration") or 0) <= MAX_SEC:', 'if e.get("kind") == "video":', {"weekly"},
               "長い動画も読む"),
    "outside": ("    F.private_dir(out.parent)\n", "", {"outside"}, "リポジトリの中にも書ける"),
    "links": ("    if F.inside_git(p.expanduser().resolve().parent):", "    if False:", {"outside"}, "共有リンクのファイルの置き場を見ない"),
}

KEY = "AF1QipSECRET{:04d}"
JST = dt.timezone(dt.timedelta(hours=9))


def load(cut: str | None):
    text = SRC.read_text(encoding="utf-8")
    if cut:
        old, new, _, _ = CUTS[cut]
        if text.count(old) != 1:
            print(f"✕ BREAK={cut}: 外す字が library.py に {text.count(old)} か所（1か所のはず）。字を直したら CUTS も直す")
            sys.exit(2)
        text = text.replace(old, new)
    m = types.ModuleType("library_under_test")
    m.__file__ = str(SRC)
    exec(compile(text, str(SRC), "exec"), m.__dict__)
    # 配信は偽物（2024-11-02 21:00 JST から1時間）。議事録も偽物
    m.F.stream_windows = lambda ref: {"AAAAAAAAAAA": {"video": "AAAAAAAAAAA", "title": "パリを歩く", "seconds": 3600,
                                                     "start": dt.datetime(2024, 11, 2, 21, 0, tzinfo=JST)}}
    m.notes = lambda ref: {"AAAAAAAAAAA": {"place": "フランス・パリ", "gist": "@だれか-x1 と歩く",
                                          "lines": [(600, "凱旋門。@だれか-x1「大きい」")]}}
    return m


def item(n: int, taken: str, dur: float) -> dict:
    return {"n": n, "key": KEY.format(n), "takenAt": taken, "tz": taken[-6:], "dur": dur, "w": 1080, "h": 1920,
            "uploadedAt": "2024-09-03T00:17:27Z", "sheet": None, "cell": None}


def tag(n: int, **kw) -> dict:
    return {"n": n, "country": "イギリス", "city": "ロンドン", "tags": ["料理"], "desc": "皿の料理に寄る", "shot": "寄り",
            "quality": 3, "hook": 1, "private": False, **kw}


ITEMS = [
    item(1, "2024-09-13T09:00:00+01:00", 5.0),
    item(2, "2024-09-13T10:00:00+01:00", 6.0),
    item(3, "2024-09-13T11:00:00+01:00", 7.0),
    item(4, "2024-09-13T11:00:00+01:00", 7.0),   # 3 と同じ動画を2回上げたもの
    item(5, "2024-11-02T13:12:00+01:00", 4.0),   # 配信の12分目
    item(6, "2024-11-02T13:12:00+01:00", 8.0),   # 同じ秒の、別の動画
]
TAGS = [
    tag(1, tags=["シーフード", "揚げもの", "フィッシュ&チップス"], desc="フィッシュ&チップスにレモンをしぼる", quality=4, hook=2),
    tag(2),
    {"n": 3, "private": True, "private_why": "寝ている"},
    tag(4),
    tag(5, country=None, city="パリ", tags=["名所", "凱旋門"], desc="凱旋門を見上げる", shot="見上げ"),
    tag(6, country="フランス", city="パリ", tags=["車・タクシー"], desc="車の列"),
]


class Box:
    def __init__(self, m, d: Path, items=None, tags=None):
        self.m, self.d, self.lib = m, d, d / "lib"
        d.mkdir(parents=True)
        self.items, self.tags = d / "items.json", d / "tags"
        self.items.write_text(json.dumps(ITEMS if items is None else items), encoding="utf-8")
        self.tags.mkdir()
        self.put(TAGS if tags is None else tags)

    def put(self, tags: list) -> None:
        (self.tags / "1.json").write_text(json.dumps(tags, ensure_ascii=False), encoding="utf-8")

    def run(self, *args: str) -> tuple[int, str]:
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            try:
                rc = self.m.main([args[0], "--dir", str(self.lib), *args[1:]])
            except SystemExit as e:
                rc = e.code if isinstance(e.code, int) else 1
                print(e.code)
        return rc, buf.getvalue()

    def build(self, *a) -> tuple[int, str]:
        return self.run("build", "--items", str(self.items), "--tags", str(self.tags), "--batch", "gplib", *a)

    def rows(self) -> dict[int, dict]:
        n_of = {self.m.F.fid(KEY.format(n)): n for n in range(1, 100)}
        return {n_of.get(r["id"], r["id"]): r for r in self.m.rows_of(self.m.load_library(self.lib))}

    def text(self) -> str:
        return "".join(p.read_text(encoding="utf-8") for p in sorted(self.lib.glob("*.json")))


def leg_flow(m, d):
    b = Box(m, d)
    rc, out = b.build()
    rows, text = b.rows(), b.text()
    r1 = rows.get(1, {})
    rc2, found = b.run("find", "フィッシュアンドチップス", "--country", "英国", "--quality", "4")
    rc3, none = b.run("find", "フィッシュ&チップス", "--country", "フランス")
    rc4, chk = b.run("check")
    return [
        ("build が通る", rc == 0),
        ("公開の4本が、撮った月ごとに分かれて入る", set(rows) == {1, 2, 5, 6} and {p.stem for p in b.lib.glob("*")} == {"2024-09", "2024-11"}),
        ("1行1本", sum(ln.startswith('{"id"') for ln in text.splitlines()) == len(rows)),
        ("決まった欄だけ・Google の鍵が出ない", all(set(r) <= set(m.KEYS) for r in rows.values()) and "AF1Qip" not in text + out),
        ("言い換えを統制語に寄せる（統制語が先）", r1.get("tags") == ["魚介", "揚げもの", "フィッシュ&チップス"]),
        ("国が空なら、滞在の表に1つだけ在る国で埋める", rows.get(5, {}).get("country") == "フランス"),
        ("言い方の違う語と国で引ける", rc2 == 0 and found.startswith("1本") and str(r1.get("id")) in found),
        ("当たらなければ0本", rc3 == 0 and none.startswith("0本")),
        ("check が通る", rc4 == 0 and "○" in chk),
    ]


def leg_keep(m, d):
    b = Box(m, d)
    b.build()
    p = b.lib / "2024-09.json"
    p.write_text(p.read_text(encoding="utf-8").replace("皿の料理に寄る", "手で直した1行"), encoding="utf-8")
    before = b.rows()
    b.build()
    return [("手で直した1行が、流し直しても残る", before[2]["desc"] == "手で直した1行" and b.rows() == before)]


def leg_private(m, d):
    b = Box(m, d)
    _, out = b.build("--private-out", str(d / "p.json"))
    rows = b.rows()
    n = m.load_library(b.lib)["2024-09"]["private"]
    b.build()
    again = m.load_library(b.lib)["2024-09"]["private"]
    b.put([*TAGS[:1], {"n": 2, "private": True, "private_why": "切符の名前"}, *TAGS[2:]])
    b.build()
    later = b.rows()
    return [
        ("個人的な動画と、同じ動画の2本目の行が無い", 3 not in rows and 4 not in rows),
        ("件数だけが残る", n == {"gplib": 2}),
        ("流し直しても件数が増えない", again == n),
        ("理由は台帳にも標準出力にも出ない（外のファイルにだけ）",
         "寝ている" not in b.text() + out and "寝ている" in (d / "p.json").read_text(encoding="utf-8")),
        ("あとから個人的とした行は外れる", 2 not in later and 1 in later),
    ]


BAD_TEXT = {"URL": "見る https://example.com", "Google の写真の鍵": "AF1QipXXXX", "メール": "a.b@example.com に送る",
            "ハンドル": "@だれか-x1 と歩く", "位置": "48.85837 の塔", "長い番号": "番号 090-1234-5678", "元のファイル名": "IMG_1234 の街"}


def leg_leak(m, d):
    out = []
    for k, (what, text) in enumerate(BAD_TEXT.items()):
        b = Box(m, d / f"a{k}", tags=[tag(1, desc=text)])
        rc, _ = b.build()
        c = Box(m, d / f"b{k}", tags=[tag(1, desc="ここに字")])
        c.build()
        p = c.lib / "2024-09.json"
        p.write_text(p.read_text(encoding="utf-8").replace("ここに字", text), encoding="utf-8")
        rc2, _ = c.run("check")
        out.append((f"{what}: build が断り、check が見つける", rc == 1 and not b.rows() and rc2 == 1))
    b = Box(m, d / "t", tags=[tag(1, tags=["料理", "@だれか-x1"])])
    out.append(("タグに混じったハンドルも断る", b.build()[0] == 1 and not b.rows()))
    return out


def leg_schema(m, d):
    out = []
    for k, (what, kw) in enumerate({"quality 6": {"quality": 6}, "hook が字": {"hook": "2"}, "撮りかたが表に無い": {"shot": "ドローン"},
                                    "統制語なし": {"tags": ["トゥクトゥク"]}, "表に無い国": {"country": "どこか"},
                                    "61字": {"desc": "あ" * 61}, "担当の約束に無い欄": {"gps": "x"}}.items()):
        b = Box(m, d / f"s{k}", tags=[tag(1, **kw)])
        rc, _ = b.build()
        # 欄の外れは、その欄を見ないで足す（行は約束の欄だけになる）か、断るか。どちらでも gps は残らない
        out.append((f"{what}: 断る", rc == 1 and "gps" not in b.text() and (not b.rows() or "gps" in kw)))
    b = Box(m, d / "x", tags=[tag(1)])
    b.build()
    p = b.lib / "2024-09.json"
    p.write_text(p.read_text(encoding="utf-8").replace('"sec"', '"file": "a", "sec"'), encoding="utf-8")
    out.append(("台帳に手で足した、約束に無い欄を check が見つける", "約束に無い欄 file" in b.run("check")[1]))
    return out


def leg_context(m, d):
    b = Box(m, d, items=[*ITEMS, item(7, "2024-11-07T12:00:00+01:00", 3.0), item(8, "2024-11-03T12:00:00+01:00", 3.0)])
    rc, _ = b.run("context", "--items", str(b.items), "--out", str(d / "c.json"))
    text = (d / "c.json").read_text(encoding="utf-8") if rc == 0 else "{}"
    c = json.loads(text)
    by = {r["n"]: r for r in c.get("items", [])}
    _, shown = b.run("context", "--in", str(d / "c.json"), "--show", "5-6")
    return [
        ("配信の最中は何分目か", by.get(5, {}).get("stream") == {"video": "AAAAAAAAAAA", "at": "0:12:00"}),
        ("配信の外は前後の配信", by.get(8, {}).get("stream") == {"prev": "AAAAAAAAAAA"} and "stream" not in by.get(7, {"stream": 1})),
        ("国を移った日は候補が2つ", len(by.get(7, {}).get("stay", [])) == 2),
        ("配信の前の国も分かる", [p["country"] for p in by.get(1, {}).get("stay", [])] == ["イギリス"]),
        ("視聴者さんのハンドルと Google の鍵が出ない", "だれか" not in text + shown and "AF1Qip" not in text and "凱旋門" in shown),
    ]


def leg_same(m, d):
    b = Box(m, d)
    b.build()
    rows = {r["id"]: r for r in b.rows().values()}
    i1, i5, i6 = (m.F.fid(KEY.format(n)) for n in (1, 5, 6))
    index = {"items": [{"id": "f000000000", "kind": "video", "taken_utc": "2024-11-02T12:12:00+00:00", "seconds": 8.06}]}
    go, ready, bad = m.plan_need([i6], rows, index)
    go5, ready5, bad5 = m.plan_need([i5], rows, index)
    rows[i1]["album"] = "gp-2024-09-1"
    go1, _, _ = m.plan_need([i1, i1], rows, index)
    sys.path.insert(0, str(ROOT / "python"))
    from card_import import need
    w = need.parse_spec(",".join(m.need_spec(r) for r in go1))
    return [
        ("先に載った同じ動画は、その ID を返す", ready == {i6: "f000000000"} and not go and not bad),
        ("同じ秒でも長さの違う動画は、別の動画とみる", not ready5),
        ("アルバムに入っていないものは載せられないと言う", len(bad5) == 1 and not go5),
        ("Actions に渡す字が、受ける側の形に合う",
         len(w) == 1 and (w[0].id, w[0].album, w[0].ts, w[0].sec) == (i1, "gp-2024-09-1", 1726214400, 5.0)),
    ]


def leg_twins(m, d):
    t = "2024-09-13T13:41:22+01:00"
    small = {**item(21, t, 1.803), "w": 626, "h": 1112}
    b = Box(m, d, items=[small, item(22, t, 1.841), item(23, t, 7.0)], tags=[tag(21), tag(22), tag(23)])
    rc, out = b.build()
    rows = b.rows()
    s = m.Seen()
    s.add(t, 5.1, "遠い")
    s.add(t, 5.02, "近い")
    return [("長さの違う動画は両方載る", rc == 0 and 23 in rows and 22 in rows),
            ("ほぼ同じ長さなら、縦横の大きいほうだけ", 21 not in rows and len(rows) == 2),
            ("どの n を外したかを言う", "21＝22" in out),
            ("引くときは長さの近いほう", s.get(t, 5.0) == "近い" and s.get(t, 5.5) is None)]


def leg_twinhad(m, d):
    t = "2024-09-13T11:00:00+01:00"
    b = Box(m, d, items=[item(31, t, 7.0)], tags=[tag(31)])
    b.build()
    first = set(b.rows())
    b.items.write_text(json.dumps([item(32, t, 7.0), item(33, t, 3.0)]), encoding="utf-8")
    b.put([{"n": 32, "private": True, "private_why": "寝ている"}, tag(33)])
    b.build()
    return [("先に別の ID で載った、個人的な動画と同じ動画の行を外す（長さの違う動画は残る）", first == {31} and set(b.rows()) == {33})]


def leg_weekly(m, d):
    sys.path.insert(0, str(ROOT / "python"))
    from card_import import take
    sha = "ab" * 32
    base = {"takenAt": "2026-12-20T10:00:00+01:00", "w": 1080, "h": 1920, "what": "料理", "object": "uploads/x/ab.mp4"}
    cat = {"batch": "x", "items": [{**base, "n": 0, "kind": "video", "sha": sha, "duration": 6.02},
                                   {**base, "n": 1, "kind": "video", "sha": "cd" * 32, "duration": 45.0},
                                   {**base, "n": 2, "kind": "photo", "sha": "ef" * 32}]}
    b = Box(m, d, items=cat, tags=[tag(0, country="クロアチア", city=None)])
    rc, _ = b.build("--album", "x")
    rows = list(b.rows().values())
    items = m.load_items(b.items)
    return [("10.5秒までの動画だけを読む", [i["n"] for i in items] == [0]),
            ("ID が index.json に載る ID と同じ", rc == 0 and [r["id"] for r in rows] == [take.take_id(sha)] and rows[0]["album"] == "x")]


def leg_albums(m, d):
    b = Box(m, d)
    b.build()
    rc, _ = b.run("albums", "--items", str(b.items), "--out", str(d / "al.json"), "--size", "2")
    one = json.loads((d / "al.json").read_text(encoding="utf-8")) if rc == 0 else {}
    before = b.text()
    b.run("albums", "--items", str(b.items), "--out", str(d / "al.json"), "--size", "2")
    return [("1冊の上限を越えない・全部がどこかに入る", all(len(v) <= 2 for v in one.values()) and {1, 2, 5, 6} <= {n for v in one.values() for n in v}),
            ("個人的な動画は入らない", not {3, 4} & {n for v in one.values() for n in v}),
            ("もう一度回しても割りが動かない", b.text() == before and '"album": "gp-2024-09-1"' in before)]


def leg_outside(m, d):
    b = Box(m, d)
    b.build()
    # リポジトリの中にあたる箱（.git の在る場所）。本物のリポジトリには書かない
    g = d / "repo"
    (g / ".git").mkdir(parents=True)
    (g / "l.txt").write_text("gp-2024-09-1 https://example.com/x\n", encoding="utf-8")
    out = []
    for what, args, f in (("補助", ("context", "--items", str(b.items), "--out", str(g / "c.json")), "c.json"),
                          ("アルバムの割り", ("albums", "--items", str(b.items), "--out", str(g / "a.json")), "a.json"),
                          ("個人的な動画の一覧", ("build", "--items", str(b.items), "--tags", str(b.tags), "--batch", "gplib",
                                                  "--private-out", str(g / "p.json")), "p.json")):
        rc, _ = b.run(*args)
        out.append((f"{what}をリポジトリの中に置かせない", rc != 0 and not (g / f).exists()))
    try:
        m.read_links(g / "l.txt")
        why = ""
    except SystemExit as e:
        why = str(e.code)
    out.append(("共有リンクのファイルがリポジトリの中なら断る（URL は言わない）", "リポジトリ" in why and "example" not in why))
    return out


def leg_real(m, d):
    if not list(m.LIB.glob("*.json")):
        return [("本物の台帳はまだ無い（在れば check を通す）", True)]
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = m.main(["check"])
    return [(f"本物の台帳が check を通る（{buf.getvalue().strip().splitlines()[-1]}）", rc == 0)]


LEGS = {"flow": leg_flow, "keep": leg_keep, "private": leg_private, "leak": leg_leak, "schema": leg_schema,
        "context": leg_context, "same": leg_same, "twins": leg_twins, "twinhad": leg_twinhad, "weekly": leg_weekly, "albums": leg_albums, "outside": leg_outside,
        "real": leg_real}


def child(cut: str | None) -> int:
    if cut and cut not in CUTS:
        print(f"✕ BREAK={cut} という守りは無い（{' / '.join(CUTS)}）")
        return 2
    m, failed, n = load(cut), [], 0
    with tempfile.TemporaryDirectory() as td:
        for name, fn in LEGS.items():
            try:
                res = fn(m, Path(td) / name)
            except (Exception, SystemExit) as e:  # noqa: BLE001 — 足が落ちたことを、ほかの足を止めずに数える
                res = [(f"途中で落ちた: {type(e).__name__}: {e}", False)]
            n += len(res)
            if any(not ok for _, ok in res):
                failed.append(name)
            print(f"[{name}]")
            for what, ok in res:
                print(f"  {'○' if ok else '✕'} {what}")
    print("LEGS_FAILED " + json.dumps(sorted(failed)))
    return 2 if n == 0 else 1 if failed else 0


def main() -> int:
    if BREAK:
        return child(BREAK)
    rc = child(None)
    print("\n[対照] 守りを1つずつ外すと、その足だけが落ちるか")
    bad = []
    for name, (_, _, want, why) in CUTS.items():
        r = subprocess.run([sys.executable, str(Path(__file__).resolve())], capture_output=True, text=True,
                           env=dict(os.environ, BREAK=name), timeout=300, check=False)
        line = [ln for ln in r.stdout.splitlines() if ln.startswith("LEGS_FAILED ")]
        got = set(json.loads(line[-1][12:])) if line else None
        hit = got == want and r.returncode == 1
        print(f"  {'○' if hit else '✕'} BREAK={name}（{why}）→ 落ちた足 {sorted(got) if got is not None else r.stdout[-300:] + r.stderr[-300:]}"
              + ("" if hit else f"（欲しいのは {sorted(want)}）"))
        if not hit:
            bad.append(name)
    if rc:
        print("✕ 本物で落ちた足がある（上の ✕）")
        return rc
    if bad:
        print(f"✕ 対照が外れた: {' / '.join(bad)}")
        return 1
    print(f"○ {len(LEGS)}本の足が通り、守り {len(CUTS)}個を1つずつ外すと、その足だけが落ちた")
    return 0


if __name__ == "__main__":
    sys.exit(main())
