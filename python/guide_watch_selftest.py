"""**街のガイドの面の見張り（`python/guide_watch.py`）が、崩した面をその足だけで落とすか。**

    python3 python/guide_watch_selftest.py
    BREAK=verify python3 python/guide_watch_selftest.py   # 足を1本抜く（下の表）

終了コード 0=通った / 1=落ちた / **2=数えるものが無い**（`docs/island-standards.md` §15）。

ネットワークも書き出しも要らない。**小さな面（HTML）と facts の行をこしらえて**食わせる。
字は全部こしらえたもの（視聴者さんの名前・チャットの字を見張りに書かない）。
最後の1節だけ、本物の `streams/` の facts を読む（読む道具が置き場を見失って0行になったら、2で落ちること）。

## なぜ要るか

この見張りは「額も一言も口調も0件でした」と言うために回す。**何も見ていなくても、0件は同じ0件に見える。**
だから「その1点だけ崩した面」を足ごとに作って、**その足だけ**が赤くなることを見る。
落ちすぎること（一言の中の「できます」・外の出どころの額・配信の題を拾う）も見る。
落ちすぎる見張りは、面の字を見張りに合わせて曲げる癖を生む。

## 足を1本ずつ抜く（§15「対照は、足の数だけ用意する」）

| `BREAK=` | 抜く守り | 赤くなる所 |
| --- | --- | --- |
| `verify` | 額: 確かめが要る行の額を、確かめの要らない額と区別する | 本文に verify の額 |
| `unbacked` | 額: どの行にも無い額を落とす | 出どころの無い額 |
| `row` | 額: 表の行の額を、その行の場面の facts の額と突き合わせる | 場面と額の取り違え |
| `nolink` | 一言: 吹き出しが場面のリンクの中に在る | リンクの無い一言 |
| `sec` | 一言: リンクの秒が facts の `t` と同じ | 30秒ずれたリンク |
| `chat` | 一言: チャットが出どころの行を引かない | チャットの字を本人の一言に |
| `bare` | 一言: 吹き出しの外に本人の一言を「」で置かない | 地の文の中の「」 |
| `tone` | 口調: 説明口調の語 | 「できます」 |
| `mech` | 口調: 画面の仕組みの説明 | 「配信から抜き出し」 |
| `sep` | 落ちすぎ: 要素の境目で字をくっつけない | 「1:12:40」＋「円は」を 40円 と読む |
| `scope` | 落ちすぎ: 一言と配信の題は案内鳥の字ではない | 一言の中の「できます」 |
| `srctitle` | 落ちすぎ: 外の出どころの題（`data-quote="src"` のリンクの字）は案内鳥の字ではない（#1365） | 出どころの題の「おすすめ」 |
| `srcamount` | 落ちすぎ: 外の出どころの題の中の額は facts と突き合わせない（2026-11-24 イスタンブール） | 出どころの一覧の題の「46,20 TL」 |
| `blind` | 本文（`article.tg`）が無い面を「0件」にしない | 本文の無い面が通る |
| `many` | 節の一言: 本人の一言は節に1つまで（#323） | 1節に一言が2つ |
| `perline` | 場面: 行った話の場面のリンクは1本（一文ごとに付けない） | 話の中に場面が2本 |
| `wentlink` | 場面: 行った話は場面のリンクを持つ | リンクの無い行った話 |
| `extscene` | 場面: 外の事実（`data-src`）の中に配信の場面を置かない | 出どころの事実に場面の札 |
| `nosrc` | 出どころ: 外の事実が、出どころのリンクと見た日を持つ | 出どころの無い外の事実 |
| `sum` | 額: 合計の額を、同じ表に並んだ額の足し算のときだけ通す（ガイドブックの「あやとの1日」） | 内訳の足し算の合計が落ちる |
| `material` | 落ちすぎ: 材料の出どころつきの入れ物の字の欄を全部読む（facts.json の料理の `price`・数の札の `n` と `unit`。2026-11-24 ソフィア） | 料理の値段の「4〜6ユーロ」 |
| `hand` | 落ちすぎ: 手で組んだ街（`HAND`）の材料を読み、行った街でも材料の額を通す | ソフィアの面の「8〜13ユーロ」 |
| `budget` | 落ちすぎ: 列の見出しに単位を書いた表の合計の行を、内訳の足し算（円の列は換算の比で直したもの）のときに通す | まとめの札の「約36ユーロ〜」「約6,400円〜」 |
| `rate` | 落ちすぎ: 換算の比（「1ユーロ＝177円」「1デナールは約2.7円」）を額と読まない | 表の注記の「177円」 |
| `nil` | 落ちすぎ: 「1円もかからない」を額と読まない | 「1円」 |
| `floor` | 数: 窓の数がソフィアの面の数（やりたいこと8・見たいもの22・食べたいもの23）以上 | どれか1つが下限より1少ない |
| `drawn` | 数: やりたいことの札の絵が全部、その街のその札の描いた絵（`do-<id>`） | 借りた写真の札・別の札の絵・数えられない札 |

**12通り当てても、同じ足を折っているなら1通り**（`island-misses.md` #128）。上は全部別の所を折っていて、
それぞれ**その足の確かめだけ**が落ちることまで見る（ほかの足も一緒に落ちるなら、何が効いたのか分からない）。
"""

from __future__ import annotations

import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import guide_facts as gf  # noqa: E402
import guide_watch as gw  # noqa: E402

BREAK = os.environ.get("BREAK", "")
if BREAK:
    gw.BREAK.add(BREAK)
    if BREAK == "sep":
        gw.SEP = ""

ROOT = Path(__file__).resolve().parents[1]
# 抜いたときに赤くなってよい足。落ちすぎの守り（sep・scope）を抜くと、きれいな面（clean）も一緒に赤くなる。
# 合計の通る面（sum）も、境目の字をくっつけて読むと内訳の額が読めなくなるので、sep を抜くと一緒に赤くなる
# 材料の欄を `text` だけに戻すと、`text` の欄を持たない手で組んだ街（ソフィアの facts.json）の額も一緒に落ちる
EXPECT = {"sep": {"sep", "clean", "sum"}, "scope": {"scope", "clean"}, "material": {"material", "hand"}}
LEGS = ["verify", "unbacked", "row", "nolink", "sec", "chat", "bare", "tone", "mech", "sep", "scope", "srctitle", "srcamount", "blind",
        "many", "perline", "wentlink", "extscene", "nosrc", "headsrc", "sum", "material", "hand", "budget", "rate", "nil", "floor", "drawn"]
FAILED: list[tuple[str, str]] = []   # (足, 確かめの名前)
CHECKED = 0


def ok(leg: str, name: str, got, want) -> None:
    global CHECKED
    CHECKED += 1
    if got == want:
        print(f"  ○ [{leg}] {name}")
        return
    FAILED.append((leg, name))
    print(f"  ✕ [{leg}] {name}: {got!r}（欲しかったのは {want!r}）")


# ---------------------------------------------------------------- こしらえた材料

UNITS = gf.money_units({"money": {"円": ["日本円"], "ユーロ": ["eur", "€"]},
                        "countries": {"xx": {"money": {"デナール": ["mkd"]}}}}, "xx")
V1, V2 = "vidAAAA0001", "vidBBBB0002"


def row(v: str, t: int, kind: str, text: str, *, quote: str | None = None, amounts=None, hold=None, what=None) -> dict:
    it = {"t": t, "kind": kind, "text": text}
    if quote:
        it["quote"] = quote
    if amounts:
        it["amounts"] = [{"value": a, "unit": u, "as": "said"} for a, u in amounts]
    if what:
        it["what"] = what
    return {"v": v, "t": t, "it": it, "hold": hold}


ROWS = [
    row(V1, 60, "move", "バスは7時間かかった。", quote="ながすぎるやろ"),
    row(V1, 1260, "price", "パスタは75円。", amounts=[(75, "円")], what="パスタ"),
    row(V1, 1290, "price", "パンは100円。", amounts=[(100, "円")], what="パン"),
    row(V1, 2130, "price", "クッキーは180円。", amounts=[(180, "円")], what="クッキー", hold="verify"),
    row(V2, 900, "fact", "広い街。", quote="なんかええ街やな"),
    row(V2, 4290, "food", "スープは60デナール。", amounts=[(60, "デナール")], quote="これうまいわ、ほんまにできますって"),
    row(V2, 600, "quote", "チャットが先に言った。", quote="ここ有名やで", hold="chat"),
    row(V1, 4360, "price", "コーラは100円。", amounts=[(100, "円")], what="コーラ"),
]


def at(v: str, t: int) -> str:
    return f'<a class="tg-at" href="https://www.youtube.com/watch?v={v}&amp;t={t}s"><i class="tg-yt"></i><time>10/12</time><span>{t // 3600}:{t % 3600 // 60:02d}:{t % 60:02d}</span></a>'


def say(q: str, v: str, t: int, *, link: bool = True) -> str:
    inner = f'<span class="tg-say-b"><span class="tg-say-q">「<span data-quote="ayato">{q}</span>」</span></span>'
    if not link:
        return f'<div class="tg-say">{inner}</div>'
    return f'<a class="tg-say" href="https://www.youtube.com/watch?v={v}&amp;t={t}s">{inner}</a>'


def page(answer: str = "道が広く、車はゆっくり走る。", *, extra: str = "", say1: str | None = None,
         table: list[tuple[str, str, int, str]] | None = None, article: bool = True,
         desc: str = "スコピエへ行った記録。パンは100円。", cls: str = "tg") -> str:
    """面1枚。目印は面の部品と同じ形（骨組み `data-src`・行った話 `data-went`。いまは `site/components/guidebook/`、前は `components/travel/Guide.tsx`）"""
    rows = table or [("パスタ", "75円", 1260, V1), ("パン", "100円", 1290, V1)]
    trs = "".join(f'<tr><th scope="row">{w}</th><td>{a}</td><td>{at(v, t)}</td></tr>' for w, a, t, v in rows)
    body = f"""
<section class="tg-sec" id="see"><h2 class="tg-sec-h"><span class="tg-sec-t">見たいもの</span></h2>
<p class="tg-answer">{answer}</p>
<div class="tg-says">{say1 if say1 is not None else say("なんかええ街やな", V2, 900)}</div>
<div class="tg-went" data-went=""><p class="tg-went-t">バスで7時間かかった。 {at(V1, 60)}</p></div>
{extra}
</section>
<section class="tg-sec" id="basics">
<div class="tg-went" data-went=""><p class="tg-went-t">スーパーで買った。 {at(V1, 1260)}</p>
<table class="tg-price"><thead><tr><th>何に</th><th>いくら</th><th>場面</th></tr></thead><tbody>{trs}</tbody></table>
<p class="tg-note">円は、あやとがその場で円に直して言った額。</p></div>
<div class="tg-ext" data-src=""><p>1デナールは約2.7円。</p>
<p class="tg-src"><a href="https://example.org/">中央銀行</a>（<time datetime="2026-10-12">10/12</time>に見た）</p></div>
</section>
<section class="tg-sec" id="eat">
<details class="tg-tile"><summary><b>スープ</b></summary><div class="tg-tile-more">
<div class="tg-went" data-went=""><p class="tg-dish-price">スープ <b>60デナール</b> {at(V2, 4290)}</p></div>
{say("これうまいわ、ほんまにできますって", V2, 4290)}</div></details>
</section>
<figure class="tg-embed"><figcaption><a href="https://www.youtube.com/watch?v={V1}&amp;t=60s"><b data-quote="title">500円でできます！おすすめ旅</b></a></figcaption></figure>
<div class="tg-vids"><a href="https://www.youtube.com/watch?v={V2}">ぜひご覧ください 3,000円</a></div>
"""
    art = f'<article class="{cls}">{body}</article>' if article else f"<main>{body}</main>"
    return (f'<!DOCTYPE html><html><head><title>スコピエ旅行記｜物価・行き方</title>'
            f'<meta name="description" content="{desc}"/></head><body>'
            f'<header>島の看板。できます・おすすめ（島の枠は見ない）</header>{art}</body></html>')


def run(p: str) -> list[str] | None:
    r = gw.check_page("xx/test", p, ROWS, UNITS)
    return None if r is None else r.errors


def legs_of(errors: list[str] | None, leg: str) -> list[str]:
    return [e for e in errors or [] if e.startswith(f"[{leg}]")]


def money_errs(errors: list[str] | None, *amounts: str) -> list[str]:
    """額の赤のうち、その額（「36ユーロ」「6400円」。`money_in` の書きかた）のもの"""
    return [e for e in errors or [] if any(e.startswith(f"[額] {a} ") for a in amounts)]


def main_quiet(*argv: str) -> tuple[int, str]:
    """見張りの入口（`main`）を、このプロセスの中で回す。子のプロセスにすると、抜いた足（`BREAK`）が渡らない"""
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        code = gw.main(list(argv))
    return code, buf.getvalue()


# ---------------------------------------------------------------- 1. きれいな面は0件

print("[1] きれいな面（一言の中の「できます」・配信の題の額と「おすすめ」・外の出どころの額・島の枠）は0件")
ok("clean", "きれいな面は0件", run(page()), [])
ok("scope", "一言の中の「できます」・配信の題の「おすすめ」「ご覧ください」を拾わない",
   [x for x in run(page()) if x.startswith("[口調]")], [])
# 表の最後の行の時刻「1:12:40」の次が、表の下の1行「円は、…」。くっつけて読むと「40円」になる
ok("sep", "表の時刻と、次の行の「円は」をつないで額と読まない",
   [x for x in run(page(table=[("コーラ", "100円", 4360, V1)])) if "40円" in x], [])


# ---------------------------------------------------------------- 2. 額

print("[2] 額")
e = run(page(answer="クッキーは180円だった。"))
ok("verify", "本文に、確かめが要る行（verify）にしか無い額 → 落ちる", len(legs_of(e, "額")) >= 1 and "verify" in " ".join(e), True)
e = run(page(answer="ホテルは4,321円だった。"))
ok("unbacked", "本文に、どの行にも無い額 → 落ちる", any("4321円 が facts のどの行にも無い" in x for x in e), True)
# パンの場面（1290秒）に、パスタの額（75円）。75円そのものは facts に在るので、本文の見張りは通る
e = run(page(table=[("パン", "75円", 1290, V1)]))
ok("row", "表の行の額が、その行の場面の facts の額と違う → 落ちる",
   any("その場面" in x and "合わない" in x for x in e), True)
e = run(page(table=[("パン", "100円", 1290, V1), ("クッキー", "180円", 2130, V1)]))
ok("row", "表の行に、確かめが要る行の額と場面 → 表の見張りでも落ちる", any("表の額「180円」" in x for x in e), True)


def days(total: str) -> str:
    """ガイドブックの「あやとの1日」の形。内訳（場面つき）の下に、合計の行（tfoot）"""
    return (f'<div class="gb-went-box" data-went=""><table><tbody>'
            f'<tr><th>パスタ</th><td>約75円</td><td>{at(V1, 1260)}</td></tr>'
            f'<tr><th>パン</th><td>約100円</td><td>{at(V1, 1290)}</td></tr></tbody>'
            f'<tfoot><tr><th>自炊の日</th><td>約{total}</td></tr></tfoot></table>'
            f'<p>円は、その場で円に直した額。</p>{at(V1, 60)}</div>')


e = run(page(extra=days("175円")))
ok("sum", "合計の行が、同じ表の内訳の足し算（75円＋100円＝175円）→ 通る", legs_of(e, "額"), [])
e = run(page(extra=days("185円")))
ok("unbacked", "合計の行が、内訳の足し算に当たらない（185円）→ 落ちる", any("185円" in x for x in legs_of(e, "額")), True)
e = run(page(extra='<div class="gb-ext" data-src=""><table><tbody><tr><th>市バス1回</th><td>35デナール</td><td>100円</td></tr>'
                   '</tbody></table><p class="gb-src"><a href="https://example.org/">出どころ</a>'
                   '<time datetime="2026-11-15">11/15</time></p></div>'))
ok("clean", "外の出どころの表（data-src）は、場面の表として突き合わせない（落ちすぎない）", legs_of(e, "額"), [])
ok("clean", "ガイドブック型の面（article.gb）も、前の面（article.tg）と同じに読む", run(page(cls="gb")), [])

# 出どころの一覧は外の事実の箱（data-src）の外に並ぶ。題は他人の字で、トルコの記事の題「…Tam bilet 46,20 TL」の
# 小数のカンマで切れた「20」を額と読まない（2026-11-24 イスタンブール）。同じ額を題の外に書けば、今までどおり落ちる
SRC_LIST = ('<ul class="gb-src-list"><li><a data-quote="src" href="https://news.example/zam-4620">'
            'news「Yeni zam: Tam bilet 46,20 MKD」（2026年7月17日）</a><i>news.example/zam-4620</i></li></ul>')
e = run(page(extra=SRC_LIST))
# 比べるのは、題を足す前の同じ面の額（`sep` を抜いた回は、元の面も「30円」で赤くなる。題のぶんだけ増えないこと）
ok("srcamount", "出どころの題（リンクの字）の中の「46,20 MKD」→ 落ちない", legs_of(e, "額"), legs_of(run(page()), "額"))
e = run(page(extra=SRC_LIST + "<p>市バスは1回46,20 MKD。</p>"))
ok("unbacked", "同じ額を出どころの題の外（地の文）に書く → 落ちる", any("20デナール が facts のどの行にも無い" in x for x in legs_of(e, "額")), True)


# ---------------------------------------------------------------- 2b. 最初に手で組んだ街（ソフィア）の形（2026-11-24）

print("[2b] 手で組んだ街の形（材料の欄・予算の合計・換算の比・「1円も」）")

# 手で組んだソフィアの材料（facts.json）の形。欄の名前が品ごとに違い、`text` の欄が無い
MAT = {
    "lead": "宿は1泊45ユーロ。",   # 出どころの無い字
    "food": [{"jp": "サラダ", "price": "4〜6ユーロ（約700〜1,100円）前後", "src": "https://example.org/food"}],
    "facts": [{"n": "0.80", "unit": "ユーロ", "cap": "1回券。乗り換えもこれ1枚", "src": "https://example.org/metro"}],
}


def run_mat(p: str) -> list[str]:
    """行った街（facts の行がある）に、材料の出どころつきの額を添えて当てる"""
    return gw.check_page("xx/test", p, ROWS, UNITS, gw.material_amounts(MAT, UNITS)).errors


e = run_mat(page(answer="サラダは4〜6ユーロ（約700〜1,100円）。地下鉄は1回0.80ユーロ。"))
ok("material", "材料の出どころつきの欄（料理の price・数の札の n と unit）の額 → 通る（行った街でも）",
   money_errs(e, "6ユーロ", "700円", "1100円", "0.8ユーロ"), [])
e = run_mat(page(answer="宿は1泊45ユーロ。"))
ok("unbacked", "材料の、出どころの無い字（lead）にしか無い額 → 落ちる", len(money_errs(e, "45ユーロ")), 1)


def budget(card: str = "約36ユーロ〜", yen: str = "約6,400円〜", foot: tuple[str, str] = ("約36〜47", "約6,400〜8,300"),
           note: str = "円は1ユーロ＝177円（2026年11月6日）で計算") -> str:
    """ソフィアの「1日の予算」の形（本番の数のまま）。列の見出しが単位で、マスに単位が無い。円のマスは丸めてあり（足すと 6,600）、
    合計の行の円は、ユーロの足し算（36.13）を換算の比で直したもの。合計は別の入れ物（まとめの札）にも出る"""
    rows = [("朝", "1〜2", "約200〜400"), ("昼", "15", "約2,700"), ("夜", "15", "約2,700"),
            ("お茶", "3.13", "約600"), ("移動", "2", "約400"), ("見る", "0〜10", "約0〜1,800")]
    trs = "".join(f"<tr><th><b>{w}</b></th><td>{a}</td><td>{b}</td></tr>" for w, a, b in rows)
    return (f'<ul class="gb-sum"><li><a href="#budget"><span class="gb-sum-l">1日の予算</span><b>{card}</b><i>宿代は別。{yen}</i></a></li></ul>'
            f'<div class="gb-budget" id="budget"><table class="gb-table"><caption>宿代は別。{note}</caption>'
            f"<thead><tr><th>何に</th><th>ユーロ</th><th>円</th></tr></thead><tbody>{trs}</tbody>"
            f"<tfoot><tr><th>1日</th><td>{foot[0]}</td><td>{foot[1]}</td></tr></tfoot></table></div>")


TOTALS = ("36ユーロ", "47ユーロ", "6400円", "8300円")
e = run(page(extra=budget()))
ok("budget", "まとめの札の合計（約36ユーロ〜・約6,400円〜）が、表の内訳の足し算（円は換算の比で直したもの）→ 通る", money_errs(e, *TOTALS), [])
e = run(page(extra=budget(card="約37ユーロ〜")))
ok("unbacked", "まとめの札の額が、表の合計と違う（37ユーロ）→ 落ちる", len(money_errs(e, "37ユーロ")), 1)
e = run(page(extra=budget(card="約38ユーロ〜", foot=("約38〜47", "約6,400〜8,300"))))
ok("unbacked", "表の合計の行が、内訳の足し算に当たらない（38ユーロ）→ 落ちる", len(money_errs(e, "38ユーロ")), 1)
# 丸めた円のマスを足すと 6,600。足し算の形は合うが、ユーロの足し算を直したもの（6,395）ではない
e = run(page(extra=budget(yen="約6,600円〜", foot=("約36〜47", "約6,600〜8,600"))))
ok("unbacked", "円の合計が、丸めた円のマスの足し算（6,600）→ 落ちる（ユーロの足し算を比で直したものではない）", len(money_errs(e, "6600円")), 1)
e = run(page(extra=budget(note="円はその日の相場で計算")))
ok("unbacked", "表に換算の比が無いと、円の合計（6,400）→ 落ちる", len(money_errs(e, "6400円")), 1)
ok("budget", "表に換算の比が無くても、ユーロの合計（内訳の足し算）は通る", money_errs(e, "36ユーロ"), [])

e = run(page(answer="円は1ユーロ＝177円、1デナールは約2.7円で直した。"))
ok("rate", "換算の比（1ユーロ＝177円・1デナールは約2.7円）→ 額として読まない", money_errs(e, "1ユーロ", "177円", "1デナール", "2.7円"), [])
e = run(page(answer="両替の手数料は177円だった。"))
ok("unbacked", "比ではない所の 177円 → 落ちる", len(money_errs(e, "177円")), 1)

e = run(page(answer="温泉の蛇口は、1円もかからない。"))
ok("nil", "「1円もかからない」→ 額として読まない", money_errs(e, "1円"), [])
e = run(page(answer="温泉の蛇口は1円。"))
ok("unbacked", "「1円」と言い切る → 落ちる", len(money_errs(e, "1円")), 1)


# ---------------------------------------------------------------- 3. 一言

print("[3] 一言")
e = run(page(say1=say("なんかええ街やな", V2, 900, link=False)))
ok("nolink", "吹き出しが場面のリンクの外 → 落ちる", any("場面のリンクが無い" in x for x in legs_of(e, "一言")), True)
e = run(page(say1=say("なんかええ街やな", V2, 930)))
ok("sec", "リンクの秒が facts の t と30秒ずれている → 落ちる", any("930秒" in x and "900秒" in x for x in e), True)
e = run(page(say1=say("ここ有名やで", V2, 600)))
ok("chat", "チャットが出どころの行の字を、本人の一言に → 落ちる", any("チャット" in x for x in legs_of(e, "一言")), True)
e = run(page(answer="着いてすぐ「なんかええ街やな」と言った。"))
ok("bare", "地の文の中に、本人の一言を「」で → 落ちる", any("吹き出しの外" in x for x in e), True)
e = run(page(say1=say("なんかいい街やな", V2, 900)))
ok("-", "字幕の字と1字違う一言 → 落ちる", any("字が違う" in x for x in e), True)


# ---------------------------------------------------------------- 4. 口調

print("[4] 口調")
e = run(page(answer="スーパーでカードが使えるので、おすすめです。"))
ok("tone", "地の文に「おすすめ」→ 落ちる", any("説明口調「おすすめ」" in x for x in e), True)
e = run(page(answer="宿も予約できます。"))
ok("tone", "地の文に「できます」→ 落ちる", any("説明口調「できます」" in x for x in e), True)
e = run(page(answer="配信から抜き出しました。"))
ok("mech", "地の文に画面の仕組みの説明 → 落ちる", any("仕組みの説明" in x for x in e), True)
e = run(page(desc="確かめが要る額は出していません。"))
ok("mech", "description にも同じ見張り", any(x.startswith("[口調] description") for x in e), True)


def ext_titles(body: str) -> str:
    """外の事実の箱に、出どころの題を3つの出かたで（窓の終わりの `SrcLine`・面の終わりの一覧・記事の `ExtLine`）。
    題は他人の記事の題（「〜おすすめ〜選」）。`body` は同じ箱の中の、案内鳥が書いた地の文"""
    return ('<div class="gb-ext" data-src="">'
            f'<p>{body}</p>'
            '<p class="gb-src"><span>出どころ</span>'
            '<a data-quote="src" href="https://newt.example/srb/mag-1" target="_blank">NEWT「ベオグラード旅行におすすめの観光地11選！」</a>'
            '<i><time datetime="2026-11-22">11/22</time>に見た</i></p></div>'
            '<ul class="gb-src-list"><li><a data-quote="src" href="https://arukikata.example/webmagazine/1/">'
            '地球の歩き方「セルビアのおすすめ観光スポット10選！」</a><i>arukikata.example/webmagazine/1/</i></li></ul>'
            '<p class="tg-ext ta-ext">城壁は18世紀に建て直された。<span class="ta-ext-src">（'
            '<a data-quote="src" href="https://veltra.example/guide/1">VELTRA「セルビア観光のおすすめスポット14選！」</a>・'
            '<time datetime="2026-11-22">11/22</time>に見た）</span></p>')


# 外の記事の題は他人の字（配信の題と同じ扱い）。飛ばすのはリンクの字だけで、同じ箱の地の文は読む（#1365）
# 比べるのは、題を足す前の同じ面の口調（`scope` を抜いた回は、元の面の配信の題も赤くなる。題のぶんだけ増えないこと）
e = run(page(extra=ext_titles("城塞は2つの川の合流を見下ろす丘に建つ。")))
ok("srctitle", "出どころの題（リンクの字）に「おすすめ」→ 落ちない", legs_of(e, "口調"), legs_of(run(page()), "口調"))
e = run(page(extra=ext_titles("城塞は、夕方に行くのがおすすめ。")))
ok("tone", "出どころの題と同じ箱の地の文に「おすすめ」→ 落ちる（飛ばすのはリンクの字だけ）",
   any("説明口調「おすすめ」" in x and "夕方" in x for x in legs_of(e, "口調")), True)


# ---------------------------------------------------------------- 4-2. 節の一言・場面・出どころ（#323）

print("[4-2] 節の一言・場面・出どころ")
SRC = '<p class="tg-src"><a href="https://example.org/">出どころ</a>（<time datetime="2026-11-14">11/14</time>に見た）</p>'
e = run(page(extra=say("ながすぎるやろ", V1, 60)))
ok("many", "1つの節に本人の一言が2つ → 落ちる", any(x.startswith("[節の一言]") for x in e), True)
e = run(page(extra=f'<div class="tg-went" data-went=""><p>バスに乗った。{at(V1, 60)} スーパーで買った。{at(V1, 1260)}</p></div>'))
ok("perline", "行った話に場面のリンクが2本（一文ごと）→ 落ちる", any("場面のリンクが2本" in x for x in e), True)
e = run(page(extra='<div class="tg-went" data-went=""><p>リンクの無い話。</p></div>'))
ok("wentlink", "行った話に場面のリンクが無い → 落ちる", any("場面のリンクが無い" in x for x in e), True)
e = run(page(extra=f'<div class="tg-ext" data-src=""><p>城塞は6世紀に建った。{at(V1, 60)}</p>{SRC}</div>'))
ok("extscene", "外の事実の中に配信の場面のリンク → 落ちる", any("外の事実の中に" in x for x in e), True)
e = run(page(extra='<div class="tg-ext" data-src=""><p>城塞は6世紀に建った。</p></div>'))
ok("nosrc", "外の事実に出どころのリンクも見た日も無い → 落ちる", any(x.startswith("[出どころ]") for x in e), True)
e = run(page(extra='<div class="tg-ext" data-src=""><p>城塞は6世紀に建った。</p><p><a href="https://example.org/">出どころ</a></p></div>'))
ok("nosrc", "外の事実に見た日が無い → 落ちる", any("見た日" in x for x in e), True)


def head_sum(value: str = "60デナール", lead: str = "スープ1杯", to: str = "#guide-airport", src: bool = True) -> str:
    """頭の要約の札（`components/guidebook/HeadSum.tsx`）と、押した先の窓。札は外の事実の箱（data-src）の外に在る"""
    a = ('<a data-quote="src" href="https://bus.example/">空港のバス</a><i><time datetime="2026-12-12">12/12</time>に見た</i>' if src else "")
    return (f'<nav class="gb-headsum" data-gb="sum"><ul class="gb-sum"><li><a href="{to}"><span class="gb-sum-l">行き方</span>'
            f'<b>{value}</b><i>{lead}</i></a></li></ul></nav>'
            f'<dialog id="guide-airport"><div class="gb-part"><p>バスで30分。</p></div>{a}</dialog>')


e = run(page(extra=head_sum()))
ok("clean", "頭の要約の札（額は facts に在る・押した先に出どころ）→ 0件", e, [])
e = run(page(extra=head_sum(value="4,321円")))
ok("unbacked", "頭の要約の札に、どこにも無い額 → 落ちる", any("4321円" in x for x in legs_of(e, "額")), True)
e = run(page(extra=head_sum(lead="バスがおすすめ")))
ok("tone", "頭の要約の札に説明口調 → 落ちる", any("説明口調「おすすめ」" in x and "バスが" in x for x in e), True)
e = run(page(extra=head_sum(src=False)))
ok("headsrc", "頭の要約の札の押した先に、出どころが無い → 落ちる", any("出どころのリンクが無い" in x for x in legs_of(e, "出どころ")), True)
e = run(page(extra=head_sum(to="#guide-nowhere")))
ok("headsrc", "頭の要約の札の押した先が、面に無い → 落ちる", any("面に無い" in x for x in legs_of(e, "出どころ")), True)
# 値段の表の行と、測った値の始まり・終わりは、話の場面に数えない（落ちすぎない）
e = run(page(extra=f'<div class="tg-went" data-went=""><p>着いた。{at(V1, 60)}</p>'
                   f'<details class="tg-meas"><summary>実測</summary><p>{at(V1, 60)}{at(V1, 1260)}</p></details></div>'))
ok("perline", "測った値の始まりと終わりのリンクは、話の場面に数えない", [x for x in e if x.startswith("[場面]")], [])


# ---------------------------------------------------------------- 5. 本文の無い面

print("[5] 本文（article.tg）の無い面")
ok("blind", "本文の無い面は「0件」ではなく、見るものが無い（None）", run(page(article=False)), None)


# ---------------------------------------------------------------- 5b. 数の下限（2026-11-19）

def floor_html(key: str, *, do: int = 8, see: int = 22, eat: int = 23, photo: frozenset = frozenset(),
               swap: bool = False, cards: int | None = None) -> str:
    """数の下限の札と窓（面の部品と同じ形: 札は `a.gb-todo-card`、窓は `<dialog id="do-…">`）。
    `photo` に入れた番号のやりたいことだけ借りた写真の札にする。`swap` は1枚目の札に2枚目の描いた絵を入れる"""
    def src(i: int) -> str:
        if i in photo:
            return f"/guide/{key}/photos/p{i}-960.webp"
        return f"/guide/{key}/do-t{1 if swap and i == 0 else i}-1200.webp"
    li = "".join(f'<li><a class="gb-todo-card" href="#do-t{i}"><span class="gb-pic"><img src="{src(i)}" alt="イラスト"/></span></a></li>'
                 for i in range(do if cards is None else cards))
    dlg = "".join(f'<dialog id="{k}-t{i}" class="gb-dlg"><p>窓</p></dialog>' for k, m in (("do", do), ("see", see), ("eat", eat)) for i in range(m))
    return f"<ol>{li}</ol>{dlg}"


def floor_of(html_: str, key: str = "xx/test") -> list[str]:
    art, _ = gw.parse(f'<html><body><article class="gb"><p>道が広い。</p>{html_}</article></body></html>')
    r = gw.Report(key)
    gw.check_floor(art, key, r)
    return r.errors


print("[5b] 数の下限（ソフィアの面の数）と、やりたいことの札の絵")
ok("clean", "ソフィアの数（8・22・23）で、札が全部描いた絵なら0件", floor_of(floor_html("xx/test")), [])
ok("clean", "下限より多いぶんは落とさない", floor_of(floor_html("xx/test", see=30, eat=40)), [])
for k, low in (("do", 7), ("see", 21), ("eat", 22)):
    e = floor_of(floor_html("xx/test", **{k: low}))
    ok("floor", f"{gw.FLOOR_NAME[k]}が {low}（下限より1つ少ない）→ 落ちる", any(gw.FLOOR_NAME[k] in x and "下限" in x for x in e), True)
e = floor_of(floor_html("xx/test", photo=frozenset({3})))
ok("drawn", "やりたいことの1枚が借りた写真 → 落ちる", any("描いた絵ではない" in x for x in e), True)
e = floor_of(floor_html("xx/test", swap=True))
ok("drawn", "札に別のやりたいことの描いた絵 → 落ちる", any("「t0」の札が描いた絵ではない" in x for x in e), True)
e = floor_of(floor_html("xx/test", cards=0))
ok("drawn", "窓はあるのに札が数えられない（札の形が変わった）→ 落ちる", any("合わない" in x for x in e), True)
e = floor_of(floor_html("other/city"), key="xx/test")
ok("drawn", "ほかの街の描いた絵を入れた札 → 落ちる", any("描いた絵ではない" in x for x in e), True)


# ---------------------------------------------------------------- 5d. 小さな町（人口10万人未満・出どころつき。docs/adr/0046）

print("[5d] 小さな町は見たいものの下限を求めない。黙ってゆるめない")
POP = {"n": 25031, "src": "https://example.com/pop", "seen": "2026-12-04"}


def town_table(pop) -> dict:
    c = {"name": "x"}
    if pop is not None:
        c["pop"] = pop
    return {"countries": {"xx": {"cities": {"test": c}}}}


def small_floor(pop, **kw) -> list[str]:
    art, _ = gw.parse(f'<html><body><article class="gb"><p>道が広い。</p>{floor_html("xx/test", **kw)}</article></body></html>')
    r = gw.Report("xx/test")
    gw.check_floor(art, "xx/test", r, small=gw.gbc.small_town(town_table(pop), "xx/test") is not None)
    return r.errors


ok("floor", "小さな町（人口25,031・出どころつき）で、見たいもの18は通る", small_floor(POP, see=18), [])
ok("floor", "対照: 同じ面で pop を外すと、見たいものの下限で落ちる", any("見たいもの" in x for x in small_floor(None, see=18)), True)
ok("floor", "pop が10万以上なら小さな町ではない → 落ちる", any("見たいもの" in x for x in small_floor({**POP, "n": 100000}, see=18)), True)
ok("floor", "出どころの無い pop は小さな町と読まない → 落ちる", any("見たいもの" in x for x in small_floor({"n": 25031, "seen": "2026-12-04"}, see=18)), True)
ok("floor", "見た日の無い pop も小さな町と読まない → 落ちる", any("見たいもの" in x for x in small_floor({"n": 25031, "src": "https://example.com/p"}, see=18)), True)
for k, low in (("do", 7), ("eat", 22)):
    ok("floor", f"小さな町でも{gw.FLOOR_NAME[k]}の下限は守る（{low}で落ちる）",
       any(gw.FLOOR_NAME[k] in x and "下限" in x for x in small_floor(POP, **{k: low})), True)
ok("drawn", "小さな町でも、やりたいことの札が借りた写真なら落ちる", any("描いた絵ではない" in x for x in small_floor(POP, see=18, photo=frozenset({3}))), True)
ok("-", "本物の街の表: シワは小さな町・ソフィア・スコピエ・ブカレストは違う",
   [gw.gbc.small_town(gw.gf.load_table(ROOT / "python/data/guide/cities.json"), k) is not None
    for k in ("egypt/siwa", "bulgaria/sofia", "north-macedonia/skopje", "romania/bucharest")], [True, False, False, False])


# ---------------------------------------------------------------- 5c. 手で組んだ街（ソフィア）を入口から回す（2026-11-24）

print("[5c] 手で組んだ街（ソフィア）の材料を、見張りの入口から読む")
# 手で組んだ街の材料（`HAND`）は、名指しした街の見張り（`main`）でだけ読む。ソフィアは行った街なので、
# 配信の facts の行と材料の両方で突き合わせる。本物の facts と本物の材料を読む
SOFIA = gw.rows_of("bulgaria", "sofia", ROOT / "streams")
BG = gf.money_units(gf.load_table(ROOT / "python/data/guide/cities.json"), "bulgaria")
sq = next((x for x in SOFIA if x["it"].get("quote") and not x["hold"]
           and not gw.TONE.search(x["it"]["quote"]) and not gw.MECH.search(x["it"]["quote"])), None)
ok("-", "ソフィアの facts が読めて、置ける一言がある（無ければ下は何も見ていない）", sq is not None, True)
ok("-", "13ユーロはソフィアの配信の facts に無い（在れば下は材料を見ていない）",
   ("13", "ユーロ") in set().union(set(), *(gw.amounts_of(x, BG) for x in SOFIA)), False)
if sq:
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "travel/bulgaria").mkdir(parents=True)

        def sofia(amt: str) -> int:
            (Path(d) / "travel/bulgaria/sofia.html").write_text(
                f'<html><head><title>x</title></head><body><article class="gb"><p>主菜は{amt}。</p>'
                f'{say(sq["it"]["quote"], sq["v"], sq["t"])}{floor_html("bulgaria/sofia")}</article></body></html>', encoding="utf-8")
            return main_quiet("bulgaria/sofia", "--dist", d)[0]

        ok("hand", "ソフィアの面の「8〜13ユーロ」は、材料（facts.json の料理の price）に在るので 0", sofia("8〜13ユーロ"), 0)
        ok("unbacked", "ソフィアの面の「8〜999ユーロ」は、どこにも無いので 1", sofia("8〜999ユーロ"), 1)
        if not BREAK:
            saved = {k: list(v) for k, v in gw.HAND.items()}
            try:
                gw.HAND["bulgaria/sofia"] = ["python/data/bulgaria/nowhere.json"]
                ok("-", "手で組んだ街の材料が置き場に無い → 2（見失ったまま額を落とさない）", sofia("8〜13ユーロ"), 2)
            finally:
                gw.HAND.clear()
                gw.HAND.update(saved)


# ---------------------------------------------------------------- 6. 本物の facts を読む

if not BREAK:
    print("[6] 本物の streams/ を読み、書き出しの置き場ごと回す")
    rows = gw.rows_of("north-macedonia", "skopje", ROOT / "streams")
    ok("-", "スコピエの facts が読める（0行なら置き場を見失っている）", len(rows) > 0, True)
    ok("-", "確かめが要る行も読んでいる（hold が付く）", any(x["hold"] == "verify" for x in rows), True)
    # 面は焼いたものから書き出す。材料か facts を直して焼き直し忘れると、この見張りは古い面を見て緑になる
    ks = gw.keys()
    ok("-", "材料（guidebook.json）のある街が見つかる（0なら置き場を見失っている）", len(ks) > 0, True)
    # 手で組んだ街（`HAND`）は焼く道に乗っていない（guidebook_bake.py の材料が無い）ので、焼き直しを見ない
    for key in (k for k in ks if k not in gw.HAND):
        r = subprocess.run([sys.executable, str(ROOT / "python/guidebook_bake.py"), key, "--check"],
                           capture_output=True, text=True, timeout=300)
        ok("-", f"{key} の焼いたものが、いまの材料と組み立てと facts と同じ（guidebook_bake.py --check）", r.returncode, 0)
    q = next((x for x in rows if x["it"].get("quote") and not x["hold"]), None)
    if q:
        with tempfile.TemporaryDirectory() as d:
            dist = Path(d)
            (dist / "travel/north-macedonia").mkdir(parents=True)
            p = dist / "travel/north-macedonia/skopje.html"
            p.write_text(f'<html><head><title>x</title></head><body><article class="tg"><p>行った。</p>'
                         f'{say(q["it"]["quote"], q["v"], q["t"])}{floor_html("north-macedonia/skopje")}</article></body></html>',
                         encoding="utf-8")
            code = subprocess.run([sys.executable, str(ROOT / "python/guide_watch.py"), "north-macedonia/skopje",
                                   "--dist", d], capture_output=True, text=True, timeout=120).returncode
            ok("-", "本物の一言を本物の秒で置いた面は 0", code, 0)
            p.write_text("<html><body><main>本文が無い</main></body></html>", encoding="utf-8")
            code = subprocess.run([sys.executable, str(ROOT / "python/guide_watch.py"), "north-macedonia/skopje",
                                   "--dist", d], capture_output=True, text=True, timeout=120).returncode
            ok("-", "本文の無い面は 2（数えるものが無い）", code, 2)
            code = subprocess.run([sys.executable, str(ROOT / "python/guide_watch.py"), "north-macedonia/nowhere",
                                   "--dist", d], capture_output=True, text=True, timeout=120).returncode
            ok("-", "書き出しに無い面は 2", code, 2)

    # 行く前の街（材料の city.pre_trip）は facts が無いのが正しい。行った街から facts を抜いたときは 2 のまま（分かれること）
    with tempfile.TemporaryDirectory() as d:
        dist, empty = Path(d) / "dist", Path(d) / "streams"
        empty.mkdir()
        (dist / "travel/romania").mkdir(parents=True)
        (dist / "travel/north-macedonia").mkdir(parents=True)
        body = '<html><head><title>x</title></head><body><article class="gb"><p>道が広く、車はゆっくり走る。</p></article></body></html>'
        full = body.replace("</article>", floor_html("romania/bucharest") + "</article>")
        (dist / "travel/romania/bucharest.html").write_text(full, encoding="utf-8")
        (dist / "travel/north-macedonia/skopje.html").write_text(body, encoding="utf-8")
        ok("-", "ブカレストの材料は、行く前の街の印を持つ", gw.pre_trip("romania/bucharest"), True)
        ok("-", "スコピエの材料は、行く前の街の印を持たない", gw.pre_trip("north-macedonia/skopje"), False)
        code = subprocess.run([sys.executable, str(ROOT / "python/guide_watch.py"), "romania/bucharest", "--dist", str(dist),
                               "--streams", str(empty)], capture_output=True, text=True, timeout=120).returncode
        ok("-", "行く前の街は、facts が無くても 0（「行った」の突き合わせを飛ばす）", code, 0)
        code = subprocess.run([sys.executable, str(ROOT / "python/guide_watch.py"), "north-macedonia/skopje", "--dist", str(dist),
                               "--streams", str(empty)], capture_output=True, text=True, timeout=120).returncode
        ok("-", "対照: 行った街から facts を抜くと 2（置き場を見失ったのと同じ）", code, 2)
        # 数の下限は面ごとに当たる。札の無いブカレストは 1、下限より前に作ったスコピエは理由つきで外れる
        (dist / "travel/romania/bucharest.html").write_text(body, encoding="utf-8")
        r = subprocess.run([sys.executable, str(ROOT / "python/guide_watch.py"), "romania/bucharest", "--dist", str(dist),
                            "--streams", str(empty)], capture_output=True, text=True, timeout=120)
        ok("-", "対照: 札の無いブカレストは、数の下限で 1", (r.returncode, "下限" in r.stdout), (1, True))
        ok("-", "数の下限を外す面は無い（外す仕組みを消した。2026-11-20）", hasattr(gw, "FLOOR_BEFORE"), False)
        (dist / "travel/romania/bucharest.html").write_text(full, encoding="utf-8")
        (dist / "travel/romania/bucharest.html").write_text(
            '<html><head><title>x</title></head><body><article class="gb"><p>道が広い。</p>'
            f'{say("ここ安いね", "abcdefghijk", 60)}{floor_html("romania/bucharest")}</article></body></html>', encoding="utf-8")
        code = subprocess.run([sys.executable, str(ROOT / "python/guide_watch.py"), "romania/bucharest", "--dist", str(dist),
                               "--streams", str(empty)], capture_output=True, text=True, timeout=120).returncode
        ok("-", "対照: 行く前の街に一言を置くと 1", code, 1)
        # 行く前の街の額は、材料の外の事実（出どころつきの字）に在れば通る。無い額は 1
        for amt, want in (("5レイ", 0), ("999レイ", 1)):
            (dist / "travel/romania/bucharest.html").write_text(
                f'<html><head><title>x</title></head><body><article class="gb"><p>地下鉄は1回{amt}。</p>'
                f'{floor_html("romania/bucharest")}</article></body></html>',
                encoding="utf-8")
            code = subprocess.run([sys.executable, str(ROOT / "python/guide_watch.py"), "romania/bucharest", "--dist", str(dist),
                                   "--streams", str(empty)], capture_output=True, text=True, timeout=120).returncode
            ok("-", f"行く前の街の額「{amt}」は、材料の外の事実に{'在るので 0' if want == 0 else '無いので 1'}", code, want)


# ---------------------------------------------------------------- 7. 対照

if not BREAK:
    print("[7] 対照（足を1本ずつ抜くと、その足の確かめだけが赤くなるか）")
    bad = []

    def pulled(leg: str) -> subprocess.CompletedProcess:
        """足を1本抜いた回。1本ずつ別のプロセスで、互いに何も渡さない"""
        return subprocess.run([sys.executable, str(Path(__file__).resolve())], capture_output=True, text=True,
                              env=dict(os.environ, BREAK=leg), timeout=300, check=False)

    with ThreadPoolExecutor(max(2, os.cpu_count() or 2)) as pool:   # 並べて回し、答えは表の順に見る
        runs = list(pool.map(pulled, LEGS))
    for leg, r in zip(LEGS, runs):
        line = next((ln for ln in r.stdout.splitlines() if ln.startswith("FAILED_LEGS=")), "FAILED_LEGS=[]")
        got = set(json.loads(line.split("=", 1)[1]))
        good = r.returncode != 0 and got == EXPECT.get(leg, {leg})
        print(f"  {'○' if good else '✕'} BREAK={leg} → 終了コード {r.returncode}・赤くなった足 {sorted(got)}")
        if not good:
            bad.append(leg)
    CHECKED += len(LEGS)
    if bad:
        FAILED.append(("対照", " / ".join(bad) + " を抜いても、その足だけが赤くならない"))


# ---------------------------------------------------------------- まとめ

print()
print("FAILED_LEGS=" + json.dumps(sorted({leg for leg, _ in FAILED})))
if CHECKED == 0:
    print("✕ 1つも数えなかった。**「通りました」とは言わない**")
    sys.exit(2)
if FAILED:
    print(f"✕ {CHECKED}件みて、{len(FAILED)}件 落ちた")
    for leg, n in FAILED:
        print(f"   - [{leg}] {n}")
    sys.exit(1)
print(f"○ {CHECKED}件ぜんぶ通った")
sys.exit(0)
