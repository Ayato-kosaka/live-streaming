"""**ガイドブックの材料の見張り（`python/guide_book_check.py`）が、守りを1つ外した写しを、その札で落とすか。**

    python3 python/guide_book_check_selftest.py

ネットワークも鍵も要らない。本物の `guidebook.json` と `mymaps/` を一時ディレクトリへ写し、1か所だけ壊して当てる。
本物の材料にも `streams/` にも書かない（読むだけ）。

## なぜ要るか

見張りが緑を返すと、面を作る担当はその材料を「出どころつき・行ったは配信どおり」として使う。
**見張りが何も見ていなくても、緑は同じ緑に見える。** だから本物の材料が通ること（落ちすぎない）と、
1か所ずつ壊した写しが、壊した所の札で落ちること（何かは見ている）の両方を当てる。
いちばん大事なのは「行っていない街（オフリド）を行ったにする」2通り——
オフリドの項目にスコピエの配信の行を結ぶ・スコピエの項目の街だけをオフリドに書き換える——を、どちらも落とすこと（#324）。

**頭の要約の形（`docs/adr/0129`）だけは、焼く道具（`python/guidebook_bake.py`）もここで当てる**（`bake_cases`）。同じ写しを焼いて、
通貨の違う行・日の小見出し・季節の窓・札の名前と押した先が思ったとおりに出ることと、札や説明の数を違えると止まることを見る。

## 対照

`guide_book_check.py` の比較を1つ壊すと、ここが赤くなる。`python3 python/mutation_drill.py python/guide_book_check_selftest.py`
でも当てられる。
"""

from __future__ import annotations

import contextlib
import copy
import io
import json
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import guide_book_check as gb  # noqa: E402
import guidebook_bake as gbb  # noqa: E402

KEY = "north-macedonia/skopje"
REAL = gb.ROOT / "python/data/guide" / KEY / "guidebook.json"
REAL_MAPS = REAL.parent / "mymaps"


def run(d: dict | None, tmp: Path, csv_edit=None) -> list[str]:
    book = tmp / "guidebook.json"
    maps = tmp / "mymaps"
    if maps.exists():
        shutil.rmtree(maps)
    shutil.copytree(REAL_MAPS, maps)
    if csv_edit:
        csv_edit(maps)
    if d is None:
        if book.exists():
            book.unlink()
    else:
        book.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    b = gb.Book(KEY, root=gb.ROOT, book=book, mymaps=maps)
    b.check()
    return b.errors


def facts_ids(pred) -> str:
    """streams/ の行から、条件に合う行の id を1つ返す（確かめが要る行・チャットの行の対照に使う）。"""
    b = gb.Book(KEY)
    for fid, row in b.rows.items():
        if row["city"] == "skopje" and pred(row["it"]):
            return fid
    raise SystemExit(f"対照に使う行が streams/ に無い（{pred}）")


def fact_of(fid: str) -> dict:
    v, rest = fid.split("@")
    t, kind = rest.split("#")
    t = int(t)
    b = gb.Book(KEY)
    date = b.rows[fid]["date"]
    return {"id": fid, "ref": f"{date[5:]} {t // 3600}:{t % 3600 // 60:02d}:{t % 60:02d}", "video": v, "t": t, "kind": kind,
            "url": f"https://www.youtube.com/watch?v={v}&t={t}s"}


def head_form(d: dict) -> dict:
    """本物の材料を、頭の要約の形（何日いる？の窓を持つ街。docs/adr/0129）に組み替えた写し。**本物で最初にこの形になる街が出るまで、
    新しい決まりを当てる相手がここにしか無い。** 額はレートから計算する（材料のレートが動いても通る）"""
    b, r = d["basics"], d["rate"]
    src = copy.deepcopy(b["summary"][0]["src"])
    per = r["eur_jpy"] / r.get("eur_local", r.get("eur_mkd"))
    season = b["summary"][0]
    b["season"] = {"text": season["text"], "src": season["src"]}
    # 移動の札が引き継いでいたハブの鍵は、街の中の足の窓へ
    transit = next(g for g in b["guide"] if g["key"] == "transit")
    for s in b["summary"]:
        if s["key"] in ("season", "transit") and s.get("from_hub"):
            transit["from_hub"] = [*(transit.get("from_hub") or []), *s["from_hub"]]
    old = {s["key"]: s for s in b["summary"]}
    b["summary"] = [{"key": "access", "title": "行き方", "text": "空港からバスで30分。", "src": copy.deepcopy(src)},
                    {"key": "days", "title": "何日いる？", "text": "街で1日、渓谷で1日の2日。", "src": copy.deepcopy(src)},
                    {**old["budget"], "text": "要塞の入場料は150デナル。昼ごはんは300デナルから。"}, old["safety"]]
    b["guide"].insert(1, {"key": "days", "title": "何日いる？", "points": [
        {"h": "1日目", "text": "広場と旧市街を歩く。博物館は9時から開く。", "src": copy.deepcopy(src)},
        {"h": "2日目", "text": "渓谷へ日帰り。バスで1時間。", "src": copy.deepcopy(src)}]})

    def row(kind, label, local, unit=None, rate=per):
        x = {"kind": kind, "label": label, "local": f"{local}", "yen": f"{round(local * rate, -1):,.0f}", "src": copy.deepcopy(src)}
        return {**x, "unit": unit} if unit else x

    b["budget"]["extras"] = [row("access", "空港のバス", 200), row("move", "市バス", 40), row("fee", "要塞", 150),
                             row("fee", "博物館", 25, "ユーロ", r["eur_jpy"]), row("food", "昼ごはん", 300)]
    return d


def head_cases() -> list[tuple[str, object, set[str], set[str]]]:
    """頭の要約の形の写しを、さらに1か所ずつ壊す"""
    def days(d):
        return next(g for g in d["basics"]["guide"] if g["key"] == "days")

    def ex(d):
        return d["basics"]["budget"]["extras"]

    def swap(xs, i, j):
        xs[i], xs[j] = xs[j], xs[i]

    ten = "お金の目安は5行以上"
    return [
        ("要約の鍵が違う", lambda d: d["basics"]["summary"][0].__setitem__("key", "transit"), {"この順で"}, set()),
        ("要約の順が違う", lambda d: swap(d["basics"]["summary"], 1, 2), {"この順で"}, set()),
        ("要約が前の4枚のまま", lambda d: [s.__setitem__("key", k) for s, k in zip(d["basics"]["summary"], gb.SUM_OLD)], {"この順で"}, set()),
        ("何日いる？の窓が無い", lambda d: d["basics"].__setitem__("guide", [g for g in d["basics"]["guide"] if g["key"] != "days"]), {"days の窓が要る"}, set()),
        ("何日いる？の窓の置き場が違う", lambda d: swap(d["basics"]["guide"], 1, 2), {"airport の次"}, set()),
        ("割り振りが1日ぶん", lambda d: days(d)["points"].pop(), {"1日ずつの割り振り"}, set()),
        ("日の小見出しが無い", lambda d: days(d)["points"][0].pop("h"), {"小見出し（h。"}, set()),
        ("同じ日が2つ", lambda d: days(d)["points"][1].__setitem__("h", "1日目"), {"日ごとに1つ"}, set()),
        ("割り振りの出どころが無い", lambda d: days(d)["points"][0].pop("src"), {"外の出どころが無い", "出どころの無い事実"}, set()),
        ("時刻つきの順路", lambda d: days(d)["points"][0].__setitem__("text", "9:00 広場 → 10時半に旧市街 → 昼ごはん。"), {"時刻つきの順路"}, set()),
        ("季節の窓の字が無い", lambda d: d["basics"].pop("season"), {"basics.season"}, set()),
        ("円がレートと違う", lambda d: ex(d)[0].__setitem__("yen", "1,500"), {"レートと合わない"}, set()),
        ("ユーロの円がレートと違う", lambda d: ex(d)[3].__setitem__("yen", "2,500"), {"レートと合わない"}, set()),
        ("額の数が揃わない", lambda d: ex(d)[0].__setitem__("local", "120〜200"), {"数が揃わない"}, set()),
        ("ほかの通貨のレートが無い", lambda d: ex(d)[2].__setitem__("unit", "ドル"), {"rate.others の「ドル」"}, set()),
        ("ほかの通貨のレートに出どころが無い", lambda d: [d["rate"].__setitem__("others", {"ドル": {"jpy": 150}}), ex(d)[2].update(local="10", unit="ドル", yen="1,500")], {"出どころが空"}, set()),
        ("ほかの通貨の行は、レートと出どころが在れば通る", lambda d: [d["rate"].__setitem__("others", {"ドル": {"jpy": 150, "src": copy.deepcopy(ex(d)[0]["src"])}}),
                                                                    ex(d)[2].update(local="10", unit="ドル", yen="1,500")], set(), set()),
        ("1日の目安は先頭に置ける", lambda d: ex(d).insert(0, {**copy.deepcopy(ex(d)[1]), "kind": "day", "label": "1日の食費"}), set(), set()),
        ("1日の目安が先頭でない", lambda d: ex(d).append({**copy.deepcopy(ex(d)[1]), "kind": "day", "label": "1日の食費"}), {"行の順は"}, set()),
        ("行の種類が無い", lambda d: ex(d)[0].pop("kind"), {"行の種類"}, set()),
        ("行の順が違う", lambda d: swap(ex(d), 0, 1), {"行の順は"}, set()),
        ("行が4つ", lambda d: ex(d).pop(), {ten}, set()),
        ("入場料が1つ", lambda d: ex(d)[2].__setitem__("kind", "access") or swap(ex(d), 1, 2), {ten}, set()),
        ("入場料の無い街は、街の中の足2行で通る", lambda d: [ex(d)[i].__setitem__("kind", k) for i, k in ((2, "move"), (3, "food"))], set(), set()),
    ]


def head_compose(c: dict) -> dict:
    """`head_form` の写しに合う組み立て（要約の短い字・何日いる？の札・面の説明）"""
    old = c["summary"]
    c["summary"] = {"access": {"icon": "bus", "value": "バスで30分", "lead": "空港から街の中心まで"},
                    "days": {"icon": "suitcase", "value": "2日", "lead": "街で1日、渓谷で1日"},
                    "budget": {"icon": "wallet", "value": "要塞150デナル", "lead": "昼ごはんは300デナルから"},
                    "safety": {**{k: v for k, v in old["safety"].items() if k not in ("label", "to")}, "value": "スリに注意", "lead": "人混みで"}}
    c["guides"]["days"] = {"icon": "suitcase", "lead": "1日目は街、2日目は渓谷"}
    c["guides"]["airport"] = {**c["guides"]["airport"], "lead": "空港からバスで30分"}
    c["description"] = {"text": "スコピエの観光ガイド。空港からバスで30分、要塞の入場料は150デナル、博物館は25ユーロ。", "facts": []}
    return c


def bake_cases(real: dict) -> list[tuple[str, bool]]:
    """焼く道具に頭の要約の形の写しを当てた結果（名前, 思ったとおりか）"""
    def bake(edit=None):
        b = gbb.Book(KEY)
        b.g, b.c = head_form(copy.deepcopy(real)), head_compose(copy.deepcopy(b.c))
        air = next(g for g in b.g["basics"]["guide"] if g["key"] == "airport")
        air["points"].append({"text": "空港からバスで30分。", "src": b.g["basics"]["summary"][0]["src"]})
        if edit:
            edit(b.g, b.c)
        return b.build(), b.errors

    g, errs = bake()
    x = g["basics"]
    out = [
        (f"焼く: 頭の要約の形が焼ける（{errs[:2]}）", not errs),
        ("焼く: 札の名前と押した先は、組み立てに書かなくても決まった字",
         [(s["label"], s["to"]) for s in x["summary"]] == [(label, to) for _, label, to in gbb.HEAD_SUM]),
        ("焼く: 街の通貨でない行は、元の通貨のまま（25ユーロ）", [e["local"] for e in x["budget"]["extras"]][2:4] == ["150デナル", "25ユーロ"]),
        ("焼く: 何日いる？の窓に、日の小見出しが付く", [p["h"] for p in x["guides"][1]["parts"]] == ["1日目", "2日目"]),
        ("焼く: 季節の窓は、要約から外しても残る", bool(x["season"]["parts"][0]["text"])),
    ]

    def stop(name, edit, want):
        errs = bake(edit)[1]
        out.append((f"焼く: {name}（{errs[:2]}）", bool(errs) and all(want in e for e in errs)))

    stop("札の押した先が違うと止まる", lambda g, c: c["summary"]["access"].__setitem__("to", "#guide-transit"), "頭の要約の to")
    stop("札の名前が違うと止まる", lambda g, c: c["summary"]["days"].__setitem__("label", "日数"), "頭の要約の label")
    stop("札の数が、押した先に無いと止まる", lambda g, c: [g["basics"]["summary"][0].__setitem__("text", "空港からバスで45分。"),
                                          c["summary"]["access"].__setitem__("value", "バスで45分")], "押した先")
    stop("説明の数が、材料の字に無いと止まる", lambda g, c: c["description"].__setitem__("text", "空港から30分、要塞は150デナル、宿は777デナル。"), "777")
    stop("説明の数が在っても、後ろの字が違えば止まる", lambda g, c: c["description"].__setitem__("text", "要塞は150デナル、博物館は25ユーロ、空港から150分。"), "150")

    def late_scene(g, c):
        """行ったやりたいことの場面を、結んだ行のうち、いちばん早い日でない行に差し替える"""
        for t in g["todo"]:
            fs = (t.get("went") or {}).get("facts") or []
            first = min((f["ref"][:5] for f in fs), default="")
            late = next((f for f in fs if f["ref"][:5] != first), None)
            if late:
                t["scene"] = {k: late[k] for k in ("id", "video", "t", "url")}
                return
        raise SystemExit("日の違う行を結んだやりたいことが無い（対照を当てられない）")

    stop("行った箱の頭の日付と、場面の日付が違うと止まる", late_scene, "場面の日付")
    stop("説明に額か所要が1つだけだと止まる", lambda g, c: c["description"].__setitem__("text", "空港からバスで30分の街。"), "2つ以上")
    return out


def cases(real: dict) -> list[tuple[str, object, set[str], set[str]]]:
    """（名前, 写しを壊す関数, 出てほしい札, ほかに出てよい札）"""
    verify_id = facts_ids(lambda it: bool(it.get("verify")))
    via_id = facts_ids(lambda it: bool(it.get("via")))
    skopje_went = real["todo"][0]["went"]["facts"][0]

    def see0(d):
        return d["see"][0]

    def store0(d):
        return d["eat"]["items"][0]["stores"][0]

    def walk(d):
        """場面が結んだ行の1つ目ではない、行ったやりたいこと。1つ目の行を壊しても、場面の札が混ざらない。
        名前で決め打ちすると、並びや場面を直したときに1つ目が場面と同じ行の項目になり、ほかの札が混ざる（2026-11-18・2026-12-24）"""
        return next(t for t in d["todo"] if t["town"] == "skopje" and t.get("went") and t["scene"]["id"] != t["went"]["facts"][0]["id"])

    def matka(d):
        return next(t for t in d["todo"] if t["town"] == "matka-canyon")

    def ohrid_item(d):
        d["see"].append({"key": "ohrid", "town": "ohrid", "name": "オフリド湖",
                         "what": {"text": "湖のほとりの古い街。", "src": copy.deepcopy(see0(d)["what"]["src"])},
                         "went": {"facts": [copy.deepcopy(skopje_went)]},
                         "scene": {k: skopje_went[k] for k in ("id", "video", "t", "url")}})

    csv_only = {"CSV が材料と食い違う"}
    return [
        ("出どころを外す", lambda d: see0(d)["what"].pop("src"), {"出どころの無い事実"}, set()),
        ("出どころが http", lambda d: see0(d)["what"]["src"][0].__setitem__("url", "http://example.com/"), {"https で始まらない"}, set()),
        ("見た日を外す", lambda d: see0(d)["what"]["src"][0].pop("seen"), {"見た日が無い"}, set()),
        ("店の座標を外す", lambda d: [store0(d).pop("lat"), store0(d).pop("lon")], {"座標の無い店"}, {"CSV を組めない"}),
        ("店がオフリドの座標", lambda d: store0(d).__setitem__("lat", 41.112794), {"枠の外"}, csv_only),
        ("座標の出どころを外す", lambda d: store0(d).pop("coord_src"), {"座標の出どころ"}, set()),
        ("行ったの行が無い", lambda d: walk(d)["went"]["facts"][0].__setitem__("id", "XXXXXXXXXXX@1#place"), {"facts の行に辿れない"}, set()),
        ("行ったが確かめの要る行", lambda d: walk(d)["went"]["facts"].__setitem__(0, fact_of(verify_id)), {"確かめが要る行"}, {"合わない"}),
        ("行ったがチャットの行", lambda d: walk(d)["went"]["facts"].__setitem__(0, fact_of(via_id)), {"チャットが出どころ"}, {"合わない", "確かめが要る行"}),
        ("時刻がずれた結び", lambda d: walk(d)["went"]["facts"][0].__setitem__("ref", "10-01 0:00:01"), {"ref"}, set()),
        ("場面の URL がずれる", lambda d: walk(d)["went"]["facts"][0].__setitem__("url", "https://www.youtube.com/watch?v=x"), {"url が配信の時刻"}, set()),
        ("オフリドの項目にスコピエの行", ohrid_item, {"行っていない街", "合わない"}, set()),
        ("スコピエの項目の街をオフリドに", lambda d: d["todo"][0].__setitem__("town", "ohrid"), {"行っていない街", "合わない"}, set()),
        ("渓谷の項目にスコピエの行", lambda d: matka(d)["went"].__setitem__("facts", [copy.deepcopy(skopje_went)]), {"合わない"}, {"went の行に無い"}),
        ("行ったを true に", lambda d: see0(d).__setitem__("went", True), {"went は false か"}, csv_only),
        ("好みの印を置く", lambda d: d["eat"]["items"][0].__setitem__("mark", "good"), {"好みの印"}, set()),
        # 2026-11-19 に行った店の欄（went_notes）を空にした（ガイドの品にならない品を外した）ので、品の引き継ぎの札を剥がして当てる
        ("ハブの項目を落とす", lambda d: next(it for it in d["eat"]["items"] if it.get("from_hub")).pop("from_hub"), {"引き継いでいない"}, set()),
        ("ハブに無い鍵", lambda d: see0(d)["from_hub"].append("see/nowhere"), {"ハブに無い鍵"}, set()),
        ("ひとことが26字", lambda d: d["cover"]["catch"][0].__setitem__("text", "あ" * 26), {"25字を超える"}, set()),
        ("札が61字", lambda d: d["about"]["cards"][0].__setitem__("text", "あ" * 61), {"60字を超える"}, set()),
        ("やりたいことが9", lambda d: d["todo"].extend(copy.deepcopy(d["todo"][:3])), {"8まで"}, set()),
        ("見出しが31字", lambda d: d["todo"][0].__setitem__("head", "あ" * 31), {"30字を超える"}, set()),
        # 地区も前のハブの項目を引き継ぐ（デバル・マーロは前の「テラスのカフェが並ぶ通り」。2026-11-19）ので、削った地区の引き継ぎは出てよい
        ("エリアが1", lambda d: d["about"].__setitem__("areas", d["about"]["areas"][:1]), {"2〜6"}, {"引き継いでいない"}),
        ("地区の名前の出どころが無い", lambda d: d["about"]["areas"][0].pop("name_src"), {"name_src"}, set()),
        ("多角形が3点", lambda d: d["about"]["areas"][0]["range"].__setitem__("polygon", d["about"]["areas"][0]["range"]["polygon"][:3]), {"4〜8点"}, set()),
        ("頭の要約なのに何日いる？の窓が無い", lambda d: [s.__setitem__("key", k) for s, k in zip(d["basics"]["summary"], gb.SUM_HEAD)], {"days の窓が要る"}, set()),
        ("前からの街でも、円がレートと違う", lambda d: d["basics"]["budget"]["extras"][0].__setitem__("yen", "90〜99,999"), {"レートと合わない"}, set()),
        ("ひとことが9個", lambda d: d["basics"]["guide"][5]["phrases"].pop(), {"10個"}, set()),
        ("実用ガイドが5つ", lambda d: d["basics"]["guide"].pop(0), {"6つ"}, {"引き継いでいない"}),
        ("豚が null で理由なし", lambda d: next(it for it in d["eat"]["items"] if not it.get("pork_note")).__setitem__("pork", None), {"pork_note"}, set()),
        ("写真が ND", lambda d: d["todo"][0]["photo"]["commons"][0].__setitem__("lic", "CC BY-ND 4.0"), {"自由に使えるライセンス"}, set()),
        ("予算の足し算", lambda d: d["basics"]["budget"]["days"][0].__setitem__("total_yen", 9999), {"足し算"}, set()),
        ("写真が NC", lambda d: d["todo"][0]["photo"]["commons"][0].__setitem__("lic", "CC BY-NC 4.0"), {"自由に使えるライセンス"}, set()),
        ("行ったのに場面が無い", lambda d: d["todo"][0].pop("scene"), {"場面（scene）が無い"}, set()),
        ("場面が went に無い行", lambda d: walk(d)["scene"].__setitem__("id", d["see"][2]["went"]["facts"][0]["id"]), {"went の行に無い"}, {"食い違う"}),
        ("行っていない項目にショート", lambda d: next(t for t in d["todo"] if not t["went"]).__setitem__("short", "frcgM9wiRr8"), {"行っていない項目に"}, set()),
        ("無いショート", lambda d: next(t for t in d["todo"] if t.get("short")).__setitem__("short", "XXXXXXXXXXX"), {"shorts.json に無い"}, {"当てた理由"}),
        ("ほかの国のショート", lambda d: next(t for t in d["todo"] if t.get("short")).__setitem__("short", "qcWK52DE0X8"), {"北マケドニアのショートでない"}, {"当てた理由"}),
        ("ショートに理由が無い", lambda d: [s.pop("basis", None) for s in d["shorts"]["items"]], {"当てた理由"}, set()),
        ("写真の元の幅が無い", lambda d: d["todo"][0]["photo"]["commons"][0].pop("w"), {"元の幅"}, set()),
        ("写真の幅が勝手", lambda d: d["todo"][0]["photo"]["commons"][0]["thumbs"].__setitem__("500", "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/x.jpg/400px-x.jpg"), {"500 幅"}, set()),
        # やりたいことの札の絵の当て（2026-11-19。描いた絵 do-<key> の札は photo.drawn: "do"）
        ("やりたいことに札の絵の当てが無い", lambda d: next(t for t in d["todo"] if not t["went"]).pop("photo"), {"写真の候補が無い"}, set()),
        ("描いた絵の当て（drawn: do）は通る", lambda d: next(t for t in d["todo"] if not t["went"]).__setitem__("photo", {"drawn": "do"}), set(), set()),
        ("描いた絵の当ての種類が違う", lambda d: next(t for t in d["todo"] if not t["went"]).__setitem__("photo", {"drawn": "see"}), {"写真の候補が無い"}, set()),
    ]


def main() -> int:
    ok: list[str] = []
    ng: list[str] = []
    if not REAL.exists():
        print(f"::error::本物の材料が無い: {REAL}")
        return 2
    real = json.loads(REAL.read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        # 通るはずのもの: 本物の材料
        errs = run(copy.deepcopy(real), tmp)
        (ok if not errs else ng).append(f"本物の材料が通る（{len(errs)}件: {errs[:3]}）")
        head = head_form(copy.deepcopy(real))
        errs = run(copy.deepcopy(head), tmp)
        (ok if not errs else ng).append(f"頭の要約の形に組み替えた写しが通る（{len(errs)}件: {errs[:3]}）")
        for base, name, edit, want, allow in [*((real, *c) for c in cases(real)), *((head, f"頭の要約: {c[0]}", *c[1:]) for c in head_cases())]:
            d = copy.deepcopy(base)
            edit(d)
            errs = run(d, tmp)
            hit = {w for w in want if any(w in e for e in errs)}
            stray = [e for e in errs if not any(w in e for w in want | allow)]
            good = hit == want and not stray
            (ok if good else ng).append(f"{name}: 出てほしい {sorted(want)} / 出た {sorted(hit)} / ほかの札 {stray[:2]}")
        for name, good in bake_cases(real):
            (ok if good else ng).append(name)
        # CSV が古い
        errs = run(copy.deepcopy(real), tmp, csv_edit=lambda m: (m / "see.csv").write_text("古い\n", encoding="utf-8"))
        (ok if any("CSV が材料と食い違う" in e for e in errs) and len(errs) == 1 else ng).append(f"CSV が古い: {errs[:2]}")
        # 材料が無いときは 2
        with contextlib.redirect_stdout(io.StringIO()):
            rc = gb.main(["--book", str(tmp / "none.json"), KEY])
        (ok if rc == 2 else ng).append(f"材料が無いと 2（{rc}）")
    for line in ok:
        print(f"  ok  {line}")
    for line in ng:
        print(f"::error::{line}")
    print(f"\n対照 {len(ok) + len(ng)}件中 {len(ok)}件通った")
    if len(ok) + len(ng) == 0:
        print("::error::対照が0件です")
        return 2
    return 1 if ng else 0


if __name__ == "__main__":
    sys.exit(main())
