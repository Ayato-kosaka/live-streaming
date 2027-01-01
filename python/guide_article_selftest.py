"""**旅のガイドの記事の道具（`python/guide_article.py`）が、崩した台本と崩した面をその足で落とすか。**

    python3 python/guide_article_selftest.py

終了コード 0=通った / 1=落ちた / **2=数えるものが無い**（`docs/island-standards.md` §15）。

ネットワークも書き出しも要らない。台本は本物（`python/data/guide/north-macedonia/skopje/prices.json`）を
写して1か所ずつ崩し、焼いた先は一時の置き場に向ける（リポジトリの焼いたものは書き換えない）。
面は小さな HTML をこしらえる。facts は本物の `streams/` を読む（0行なら 2 で落ちる）。

## 何を見るか

| 足 | 崩しかた | 落ちるところ |
| --- | --- | --- |
| （素） | 崩さない | 焼ける・見て通る（落ちすぎない） |
| 確かめが要る行 | 表の行を `verify` の行に結ぶ | 焼くとき |
| `numbers` | 地の文の額を、結んだ行に無い額に書き換える | 焼くとき |
| `quotes` | 1つの節に一言を2つ置く | 焼くとき・見るとき |
| 口調 | 地の文に「おすすめ」 | 焼くとき |
| `sum` | 足し算の合計の字を、部品の和と違う額にする | 見るとき |
| `rowlink` | 表の行から場面のリンクを外す（額の無い行） | 見るとき |
| 確かめが要る額 | 本文に、`verify` の行にしか無い額 | 見るとき（`guide_watch` の足） |
| 値段の表 | 面から表を抜く（材料の写しにだけ残す）・page.tsx に PriceTable が無い | 見るとき・この検査 |
| 別の街の回 | 台本の `also_facts` を外す・無い街にする | 焼くとき |
| 写真の置き場 | 記事の鍵（`<国>/<街>/<話>`）で `--photos` を回す | 置いた先が、面の読む `/travel/<国>/<街>/` でない |

`BREAK` の名前が付いている足は、**その守りを抜くと同じ崩しが通ってしまう**ことまで見る
（落ちたのがその足のおかげだと分かるように。§15「対照は、足の数だけ用意する」）。
"""

from __future__ import annotations

import contextlib
import copy
import io
import json
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import guide_article as ga  # noqa: E402

ROOT = ga.ROOT
KEY = "north-macedonia/skopje/prices"
SCRIPT = ga.script_path(KEY)
TODAY = "2026-11-14"

bad = 0
seen = 0


def ok(name: str, got, want) -> None:
    global bad, seen
    seen += 1
    good = got == want
    print(f"  {'○' if good else '✕'} {name}: {got}{'' if good else f'（欲しかったのは {want}）'}")
    if not good:
        bad += 1
        print(f"::error::{name}: 出た={got} / 欲しかったのは={want}")


def quiet(fn, *a, **kw):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        code = fn(*a, **kw)
    return code, buf.getvalue()


def bake_with(s: dict, brk: str = "") -> tuple[int, str]:
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "prices.json"
        p.write_text(json.dumps(s, ensure_ascii=False), encoding="utf-8")
        if brk:
            ga.BREAK.add(brk)
        try:
            return quiet(ga.bake, KEY, today=TODAY, content=Path(d) / "out", script=p)
        finally:
            ga.BREAK.discard(brk)


def sec(s: dict, sid: str) -> dict:
    return next(x for x in s["sections"] if x["id"] == sid)


if not SCRIPT.exists():
    print(f"::error::台本が無い: {SCRIPT}")
    sys.exit(2)
BASE = json.loads(SCRIPT.read_text(encoding="utf-8"))

print("[1] 焼く: 崩していない台本は焼ける。リポジトリの焼いたものと同じ")
code, out = bake_with(BASE)
ok("素の台本", code, 0)
code, out = quiet(ga.bake, KEY, check=True)
ok("焼いたものが台本・材料と同じ（違えば python3 python/guide_article.py で焼き直す）", code, 0)

print("[1の2] 焼く: 別の街の回（also_facts）は、台本が名指したときだけ読む")
BUS = ga.script_path("greece/athens/bus-from-albania")
s = json.loads(BUS.read_text(encoding="utf-8"))
for name, also, want in (("名指した", ["albania/shkoder"], 0), ("名指していない", [], 1), ("無い街を名指した", ["albania/nowhere"], 2)):
    s["also_facts"] = also
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "bus.json"
        p.write_text(json.dumps(s, ensure_ascii=False), encoding="utf-8")
        code, out = quiet(ga.bake, "greece/athens/bus-from-albania", today=TODAY, content=Path(d) / "out", script=p)
    ok(f"別の街の回: {name}", code, want)

print("[2] 焼く: 崩した台本を落とす")
# 行く前に（`before`）: 外の出どころだけの行は通す。出どころに無い数・出どころの無い枠は落とす
EXT = {"text": "運賃は 41デナル。", "src": "https://example.com/fare", "name": "例", "seen": "2026-12-24"}
s = copy.deepcopy(BASE)
s["before"] = {"title": "行く前に知りたい値段", "rows": [{"head": "バス", "text": "運賃は41デナル。"}], "ext": [EXT]}
code, out = bake_with(s)
ok("行く前に: 外の出どころだけの行", code, 0)
s["before"]["rows"][0]["text"] = "運賃は43デナル。"
code, out = bake_with(s)
ok("行く前に: 出どころに無い数", (code, "言っていない数" in out), (1, True))
s["before"] = {"title": "行く前に知りたい値段", "rows": [{"head": "バス", "text": "運賃は安い。"}], "ext": []}
code, out = bake_with(s)
ok("行く前に: 出どころが無い", (code, "結ばれていない" in out), (1, True))

s = copy.deepcopy(BASE)
sec(s, "super")["table"]["rows"][0]["ref"] = "10-13 1:48:10"   # スーパーの会計（字幕が崩れて確かめが要る行）
code, out = bake_with(s)
ok("確かめが要る行に結んだ表", (code, "確かめが要る行" in out), (1, True))

s = copy.deepcopy(BASE)
blk = sec(s, "super")["body"][1]
blk["text"] = blk["text"].replace("100円。", "120円。")
code, out = bake_with(s)
ok("結んだ行に無い額", (code, "言っていない数" in out), (1, True))
code, _ = bake_with(s, "numbers")
ok("  BREAK=numbers なら通ってしまう（落としたのはこの足）", code, 0)

s = copy.deepcopy(BASE)
sec(s, "stay")["body"].append({"quote": "10-12 1:08:30#stay"})
code, out = bake_with(s)
ok("1節に一言2つ", (code, "1節に1つまで" in out), (1, True))
code, _ = bake_with(s, "quotes")
ok("  BREAK=quotes なら通ってしまう", code, 0)

s = copy.deepcopy(BASE)
sec(s, "super")["body"][0]["text"] += "おすすめ。"
code, out = bake_with(s)
ok("説明口調", (code, "説明口調" in out), (1, True))

# 節の答えと本文の最初の段落の繰り返し
s = copy.deepcopy(BASE)
sc = sec(s, "super")
sc["body"][0]["text"] = sc["answer"]["text"] + "続き。"
code, out = bake_with(s)
ok("答えを繰り返す本文の最初の段落", (code, "先に答えと本文の最初の段落が同じ" in out), (1, True))
s = copy.deepcopy(BASE)
sc = sec(s, "super")
sc["body"][0]["text"] = sc["answer"]["text"][:5]
code, out = bake_with(s)
ok("  最初の段落が答えに丸ごと入る場合も", (code, "先に答えと本文の最初の段落が同じ" in out), (1, True))
s = copy.deepcopy(BASE)
sc = sec(s, "super")
sc["body"][0]["text"] = "その先の話として、袋は別に買う形でした。"
code, out = bake_with(s)
ok("  答えの続きを足している本文は通る（文が別）", (code, "先に答えと本文の最初の段落が同じ" in out), (code, False))
code, out = bake_with(BASE)
ok("  素の台本は通る（答えと本文が別の字）", (code, "先に答えと本文の最初の段落が同じ" in out), (0, False))

print("[3] 見る: こしらえた面")
SUM_OK = 'data-sum="2400" data-parts="UQdkUSro9Ck:5910,CKJvprUMOgA:7680"'


CAPTIONS = [x["table"]["caption"] for x in BASE["sections"] if x.get("table")]


def page(*, sum_attr: str = SUM_OK, sum_text: str = "約2,400円", extra: str = "", link: bool = True, caps: list[str] = CAPTIONS) -> str:
    captions = "".join(f"<table><caption>{c}</caption></table>" for c in caps)
    row_link = '<a href="https://www.youtube.com/watch?v=NY9pzYrA-5o&amp;t=1260s">10/12</a>' if link else ""
    return (
        "<html><head><title>スコピエの物価</title></head><body>"
        '<article class="tg ta">'
        f'<section id="answer"><p>自炊なら1日 {sum_text}。</p><b {sum_attr}>{sum_text}</b>'
        "<ul><li>宿1泊 約1,400円</li><li>スーパーの買い出し1回 約1,000円</li></ul></section>"
        '<section id="super"><table><tbody>'
        '<tr><th>パスタ</th><td>75円</td><td><a href="https://www.youtube.com/watch?v=NY9pzYrA-5o&amp;t=1260s">10/12</a></td></tr>'
        f"<tr><th>城塞</th><td>無料</td><td>{row_link}</td></tr>"
        "</tbody></table>"
        '<a href="https://www.youtube.com/watch?v=NY9pzYrA-5o&amp;t=1290s">「<span data-quote="ayato">ディスカウントスーパーがある国が安いね</span>」</a>'
        f"{captions}{extra}</section></article></body></html>"
    )


def look(html: str, brk: str = "") -> tuple[int, str]:
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "travel" / f"{KEY}.html"
        p.parent.mkdir(parents=True)
        p.write_text(html, encoding="utf-8")
        if brk:
            ga.BREAK.add(brk)
        try:
            return quiet(ga.watch, KEY, Path(d), ROOT / "streams")
        finally:
            ga.BREAK.discard(brk)


code, out = look(page())
ok("素の面", code, 0)
if code != 0:
    print(out)

code, out = look(page(caps=CAPTIONS[1:]))
ok("値段の表が1つ、面に出ていない", (code, out.count("  - [表]")), (1, 1))

code, out = look(page(sum_attr='data-sum="2500" data-parts="UQdkUSro9Ck:5910,CKJvprUMOgA:7680"', sum_text="約2,500円"))
ok("部品の和と違う合計", (code, "足し直した" in out), (1, True))
code, _ = look(page(sum_attr='data-sum="2500" data-parts="UQdkUSro9Ck:5910,CKJvprUMOgA:7680"', sum_text="約2,500円"), "sum")
ok("  BREAK=sum なら通ってしまう", code, 0)

code, out = look(page(extra='<a href="https://www.youtube.com/watch?v=UQdkUSro9Ck&amp;t=5910s">「<span data-quote="ayato">あのホステルめっちゃ良かった</span>」</a>'))
ok("1節に一言2つ（面）", (code, "1節に1つまで" in out), (1, True))
code, _ = look(page(extra='<a href="https://www.youtube.com/watch?v=UQdkUSro9Ck&amp;t=5910s">「<span data-quote="ayato">あのホステルめっちゃ良かった</span>」</a>'), "quotes")
ok("  BREAK=quotes なら通ってしまう", code, 0)

code, out = look(page(link=False))
ok("場面のリンクの無い表の行", (code, "場面のリンクが無い" in out), (1, True))
code, _ = look(page(link=False), "rowlink")
ok("  BREAK=rowlink なら通ってしまう", code, 0)

code, out = look(page(extra="<p>パンは1,600円もした。</p>"))
ok("確かめが要る行にしか無い額", (code, "確かめが要る行" in out), (1, True))

code, out = look(page().replace('class="tg ta"', 'class="ta"'))
ok("本文（article.tg）の無い面を通さない", code, 2)

# この記事のショート（#1453）: 名簿（python/data/shorts.json）に在る id だけ通す。予約中・貼り間違いは止める
KNOWN_SHORT = json.loads((ga.SHORTS_JSON).read_text(encoding="utf-8"))["shorts"][0]["id"]
code, out = bake_with({**BASE, "shorts": [{"youtube": KNOWN_SHORT, "tiktok": "https://www.tiktok.com/@ayato/video/1"}]})
ok("名簿に在るショート", code, 0)
code, out = bake_with({**BASE, "shorts": [{"youtube": "zzzzzzzzzzz"}]})
ok("名簿に無いショート・公開の時刻なし", (code, "名簿" in out), (1, True))
code, out = bake_with({**BASE, "shorts": [{"youtube": "zzzzzzzzzzz", "at": "2099-01-01T21:30:00+09:00"}]})
ok("名簿に無いショート・予約中（公開の時刻つき）は置ける", code, 0)
code, out = bake_with({**BASE, "shorts": [{"youtube": "zzzzzzzzzzz", "at": "2020-01-01T21:30:00+09:00"}]})
ok("公開の時刻から3日過ぎても名簿に無い", (code, "3日過ぎても" in out), (1, True))
code, out = bake_with({**BASE, "shorts": [{"youtube": KNOWN_SHORT, "instagram": "https://example.com/reel/x"}]})
ok("形の違う Instagram の URL", (code, "形が違う" in out), (1, True))
code, out = bake_with({**BASE, "shorts": [{"youtube": KNOWN_SHORT, "instagram": "https://www.instagram.com/ayato.arigato/reel/DgPry-th6Tr/"}]})
ok("アカウント名の入った Instagram のリールの URL", code, 0)

# 写真の置き場: 記事の鍵（`<国>/<街>/<話>`）で取っても、面が読む街の置き場に落ちる（2026-11-23 ティラナ）。
# 外に出ないよう、Commons から取る口を小さな絵に差し替え、置き場は一時の root に向ける
def fetched_into(key: str) -> list[str]:
    from PIL import Image
    gb = ga.gb
    buf = io.BytesIO()
    Image.new("RGB", (40, 30), (200, 180, 120)).save(buf, "PNG")
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        sp = root / "python/data/guide" / f"{key}.json"
        sp.parent.mkdir(parents=True)
        sp.write_text(json.dumps({"commons": {"pic": {"file": "Example.jpg", "w": 40}}}), encoding="utf-8")
        get, sleep = gb._get, gb.time.sleep
        gb._get, gb.time.sleep = (lambda url: buf.getvalue()), (lambda s: None)
        try:
            quiet(gb.fetch_photos, key, root=root, only_commons=True)
        finally:
            gb._get, gb.time.sleep = get, sleep
        return sorted(str(f.relative_to(root)) for f in (root / "site/public").rglob("*.webp"))


got = fetched_into(KEY)
ok("記事の鍵で取った写真が、面の読む街の置き場に落ちる", got,
   [f"site/public/travel/north-macedonia/skopje/pic-{w}.webp" for w in sorted(ga.gb.WIDTHS)])

# 本人の一言は、台本に在る記事だけに求める（録音の無い街歩きの回は、台本に1つも持たない）
ok("一言を持つ台本は、一言を求める", ga.has_quote({"sections": [{"blocks": [{"quote": {"at": "12-14 1:46:30"}}]}]}), True)
ok("一言の無い台本は、求めない", ga.has_quote({"sections": [{"blocks": [{"p": "本文"}, {"quote": None}]}]}), False)

# 値段の表は、page.tsx が PriceTable を並べて初めて面に出る（2026-12-27 トビリシの日本食・バクーの食べものの記事で欠けていた）
T = {"sections": [{"h": "話"}, {"table": {"caption": "見た値段（9月）", "rows": []}}]}
ok("表の見出しが面に在る", ga.missing_tables(T, "<table><caption>見た値段（9月）</caption></table>"), [])
ok("表が材料の写し（script）にしか無い", len(ga.missing_tables(T, '<p>本文</p><script>{"caption":"見た値段（9月）"}</script>')), 1)
ok("表の無い台本は求めない", ga.missing_tables({"sections": [{"h": "話"}]}, "<p>本文</p>"), [])
# 書き出しを待たずに、台本に表が在る記事の page.tsx を全部見る
tabled = [p for p in sorted((ROOT / "python/data/guide").glob("*/*/*.json"))
          if '"table"' in (t := p.read_text(encoding="utf-8")) and any("table" in x for x in json.loads(t).get("sections", []) if isinstance(x, dict))]
pages = [(p, ROOT / "site/app/travel" / p.relative_to(ROOT / "python/data/guide").with_suffix("") / "page.tsx") for p in tabled]
ok("表を持つ記事が1本は在る", bool(pages), True)
ok("表を持つ記事の page.tsx は、全部 PriceTable を並べている",
   [str(p.relative_to(ROOT)) for p, q in pages if q.exists() and "<PriceTable" not in q.read_text(encoding="utf-8")], [])

print(f"見た {seen} 通り・落ちた {bad}")
if not seen:
    sys.exit(2)
sys.exit(1 if bad else 0)
