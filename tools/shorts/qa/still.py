"""止め絵の検査: カットの元素材が、1枚の絵（写真・画面の写し・止めたコマ）になっていないか。

あやと（#959、2026-10-20 23:57 UTC、最安ホステルの回 p2 v9 を見て）:

> 静止画はやめて欲しい。カクカクじゃないところで良さそうな映像探して。
> なければカクカクでも良い。

v9 はカクつく区間を直すのに、いちばんくっきりした1コマを止め絵にして、書き出しでゆっくり寄せた
（19カットのうち 10カット）。寄せが毎コマ全部の画素を動かすので、出来上がりを見る `frozen` にも
1秒1コマの一覧にも「止まっている」とは出ない。元素材のカクつきの検査（`source_stutter`）は、
止まった画を「繰り返してもカクつかない」として数えない側に倒していた。**止め絵を落とす検査が無かった**
（`docs/island-misses.md` #294）。

## 何を止め絵とするか

カットごとに、次のどれかなら止め絵。

1. **時間割の印**: 素材が画像のファイル（.png・.jpg ほか）か、カットに `still` / `image` が書いてある
2. **取り込みの台帳の印**: 素材の置き場の `index.json` のその行に、元の絵（`source_png` / `source_image`）か
   `still` が書いてある（Hc-z52fs108 p2 の App Store の画面は `source_png` を持つ）
3. **元素材の画素**: 使った区間 [in, out) を、元の大きさ・寄せる前の絵（透かしを切った crop の中）で読み、
   隣のコマとの差（白黒の全画素の平均）が **0.5 以上**の対が **5% 未満**。寄せは書き出しが後から掛けるので、
   元素材を読めば寄せに関係なく測れる（「止めた絵をゆっくり寄せて動いて見せる」もこれで落ちる）

**カクつく映像は止め絵ではない。** あやとは「なければカクカクでも良い」と言っている。カクつく区間は同じ絵が
4〜7コマ続いてから跳ぶので、跳んだ対が 2〜3割ある（実質 5.6fps でも 19%）。線（5%）はその4分の1より下に置いた。

### 実測（2026-10-21。カットごとの「絵が変わった対」の割合）

| 動画 | 止め絵（人の判定） | 動く映像 |
| --- | --- | --- |
| zjHZucyfrq8 p2 v9 | 10カットとも **0%**（隣との差のいちばん大きい所でも 0.017） | 9カットで 59〜100% |
| Hc-z52fs108 p2 | App Store の画面 6カットとも **0%**（差の最大 0.002。台帳の `source_png` でも落ちる） | 20カットで 44〜100%（ダッシュボードの画面の録画は差の中央値 0.27〜0.43 と小さいが、0.5 以上の対は 4割を超える） |
| yk-by7R7iPA A・B・C | 無い | 79カットで 76〜100%（2コマのカット1つは数えない） |
| p2 v2 のカクつく区間（`source_stutter` の実測） | — | 繰り返し 71〜81% ＝ 絵が変わった対 19〜29% |

## 絵のカット（帳面 F-014。2026-11-15）

あやと（#1187、2026-11-14）:「あまりにも映像がセリフと一致してないので、フリー素材を使うか、チャットGPTで画像生成する
なりで、わかりやすくして欲しい」。配信に写っていない物は、描いた絵かフリー素材で見せる。絵は1枚の絵なので、上の 3. では
必ず止め絵になる。そこで、**取り込みの台帳に絵の窓の印（`art`: `generated` か `free`。`render/art_clips.py` が書く）が
ある窓**だけを「絵のカット」として分け、**時間割の寄せで動いているときに限って**止め絵と数えない。

- 動きは、寄せの倍率の比（from と to の大きいほう ÷ 小さいほう − 1）と、寄る先の流れ（`x` / `y` を [始め, 終わり] と
  書いたときに絵が画面の上で動く幅。`sx` / `sy` で画面に置く形は流した差を寄せた倍率で余る幅まで、置かない形は
  （倍率 − 1）× 流した差。`art_motion`）の大きいほう。**6% 以上**で動いているとする（1.0→1.06 を2秒。目で見て寄って
  いると分かる下のあたり。1.0→1.12 を 2.5秒で、ゆっくり寄る絵になる）
- 動かない絵のカットは、今までどおり止め絵で落ちる（あやと #959「静止画はやめて欲しい」は絵にも効く）
- 印は絵の窓にしか付けない。配信の1コマを止めたもの（`range` に「…のうち … の1コマ」）・画面の写し（`source_png`）は
  印が無いので、寄せていても今までどおり落ちる。**配信の止め絵に `art` を書いて通さない**（印は描いた絵・フリー素材だけ）
- どの絵がどれだけ動いたかは `measured.art_cuts` に並ぶ。人の目の検査の表で、絵のカットの行に印を付ける

## 札で重ねた画像（#1284 の T1。2026-11-18）

画像を全面の止め絵に差し替えず、**動いている配信の画の上に札で重ねる**（`render/sticker.py`。指示書の `stickers[]`）。
札は時間割の `stickers` に並び、カットの元素材は札の下で動いたままなので、上の 1.〜3. は札を見ない（**札を止め絵と
数えない**）。ただし札が画面の大半を覆うと、見えるのは止まった絵だけになる。そこで札ごとに、出来上がりの大きさの
外接矩形（`footprint`。影は含めない）が画面に占める割合を測り、**6割以上**なら止め絵と数える（線 `STICKER_COVER_STILL`。
見本 `insert_line12.jpg` の札は 7%、全面の絵は 100%）。どの札がどれだけ覆ったかは `measured.stickers` に並ぶ。

## 静止画の割合（`video_first`。帳面 F-094・2026-12-03）

あやと（#1553、クリスマスマーケットの回 xmro-p1-v2 を見て）:「優先度は動画>静止画」「一カットずつが超重要」
「静止画より動画の方が視聴数が伸びる」。素材の順番は **あやとが渡した動画（撮影の素材）→ 配信の動画 → 静止画**。
静止画（あやと島カード・写真・描いた絵・フリー素材の写真）は、動画の無い行だけに使う。

上の `still_image` はカットごとに「止まって見えるか」を見る（寄せで動かした絵のカットは通す）。こちらは**動いて見えても、
元が1枚の絵のカットを数え**、全カットに占める割合が線を越えたら落とす。数えるのは、上の 1.・2. の印（画像のファイル・
`still` / `image`・台帳の `source_png` / `source_image` / `still`）か、絵の窓の印（`art`: generated / free / card / island）のある
カット。札（`stickers`）は動く画の上に重ねるので数えない（画面の 6割以上を覆う札は `still_image` が落とす）。

**線は 30%（`VIDEO_FIRST_MAX`）。** 割合がこれを**越えたら**落とす。2026-12-03 に指示書（`shorts/videos/*/edit_*.json`）で数えた
静止画のカット / 全カット:

| 回 | 静止画 | あやとの返事 |
| --- | --- | --- |
| バス移動 rom-p5-v10（`ro-move/p5`） | 8 / 29 = **28%** | 「かえて」で予約（#1467）。通した回でいちばん多い |
| 国民の館 vxy-p5-v8（`vXYYLJy1Uyc/p5`） | 4 / 26 = 15% | 「かえて」で予約（#1467） |
| 本屋 yld-p5-v5b（`YLda-SgcF6k/p5`） | 4 / 24 = 17% | 「かえて」で予約（#1467） |
| ホットワイン hotwine-d-v6emo（`tr_YBmyLGUc/p1`） | 0 / 24 = 0% | 「かえて」で予約（#1467） |
| 絶景5選 zek-p2-v3（`zekkei-3/p2`） | 11 / 32 = **34%** | 行ごとの素材を共有した動画に差し替える指定（#1556） |
| クリスマスマーケット xmro-p1-v2（`AaHIlPiYMdI/p1`） | 15 / 34 = **44%** | 「優先度は動画>静止画」（#1553。この検査の元） |

通した回の最大 28% を通し、差し替えを言われた 34%・44% を落とす所に線を置いた。F-094 の前に通した温泉（31%）・
パソコン待ち（48%）は、いまの決まりでは落ちる（「静止画は動画の無い行だけ」）。

## 弱いところ

- **寄せを元素材のファイルに焼き込んだ止め絵は、画素では見分けない。** 1枚の絵を ffmpeg の zoompan などで動かして
  mp4 にすると、隣のコマとの差が出て「動いている」と読む。拡大と平行移動で合わせてから差を見る道も試したが、
  寄せの大きい止め絵（1.0→1.3倍で残りの差 2.0）と、静かな部屋の寄り（同じく 2.2）が分けられず、1カット 1秒かかった。
  止め絵を作る道具は、焼き込まずに書き出しの寄せ（時間割の `zoom`）を使い、台帳に元の絵を書き残すこと（2. で落ちる）
"""
from __future__ import annotations

import os
from pathlib import Path

import stutter
from common import FAIL, NA, PASS, Ctx, clip_entry, result, segments, where

IMAGE_EXT = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tif", ".tiff", ".heic", ".avif"}
CHANGE_MAD = 0.5      # 隣のコマとの差がこれ以上なら「絵が変わった」（止め絵は 0.02 未満、動く映像の中央値は 0.27 以上）
STILL_SHARE = 0.05    # 絵が変わった対がこれ未満のカットは止め絵（カクつく映像でも 19% はある）
MIN_PAIRS = 5         # 隣どうしの対がこれに満たないカット（6コマ未満）は、画素では決めない
ART_KINDS = ("generated", "free", "card", "island")   # 絵の窓の台帳の印（art_clips.py の KINDS と同じ）。画像生成・フリー素材・カードの写真・島の画面
ART_MIN_MOVE = 0.06   # 絵のカットは、時間割の寄せでこれ以上動く（倍率の比か、寄る先の流れ）。上の「絵のカット」
STICKER_COVER_STILL = 0.6   # 札（stickers）が画面のこの割合以上を覆えば止め絵。上の「札で重ねた画像」
VIDEO_FIRST_MAX = 0.30      # 静止画のカットが全カットのこの割合を越えたら落とす（F-094）。上の「静止画の割合」の表


def plan_mark(ctx: Ctx, s: dict) -> str | None:
    """時間割と取り込みの台帳に、止め絵の印があれば、その言い方。"""
    if Path(s["path"]).suffix.lower() in IMAGE_EXT:
        return f"素材が画像のファイル（{Path(s['path']).suffix.lower()}）"
    cut = (ctx.plan or {}).get("cuts", [])[s["k"]]
    for key in ("still", "image"):
        if cut.get(key):
            return f"時間割のカットに `{key}` の印"
    ent = clip_entry(Path(s["path"]))
    for key in ("source_png", "source_image"):
        if ent.get(key):
            return f"取り込みの台帳に元の絵（{key}: {ent[key]}）"
    if ent.get("still"):
        return "取り込みの台帳に `still` の印"
    return None


def art_kind(s: dict) -> str | None:
    """絵の窓（台帳に `art` の印）なら、その種類（generated / free）。"""
    k = clip_entry(Path(s["path"])).get("art")
    return k if k in ART_KINDS else None


def art_motion(z) -> float:
    """時間割の寄せが、カットの間に絵をどれだけ動かすか（画面の幅に対して 0〜）。倍率の比と、寄る先の流れの大きいほう。

    寄る先（x / y）を [始め, 終わり] で流したときの動きは、書き出し（`render.cover_map`）の2つの形で違う:
    - `sx` / `sy` がある形は、寄る先を画面の決まった所に置くので、絵がそのぶん流れる。ただし倍率で余る幅
      （1 − 1/倍率）まで（書き出しは元素材の外を見せない）
    - 無い形は、寄る先を中心に拡大するだけなので、絵が動くのは（倍率 − 1）× 流した幅。1.15 倍で幅の 3割流しても 4.5%
    """
    if not isinstance(z, dict):
        return 0.0
    a, b = float(z.get("from", 1.0)), float(z.get("to", 1.0))
    lo, hi = min(a, b), max(a, b)
    if lo <= 0:
        return 0.0
    move = hi / lo - 1
    placed = "sx" in z or "sy" in z
    for key in ("x", "y"):
        v = z.get(key)
        if isinstance(v, (list, tuple)) and len(v) == 2:
            d = abs(float(v[1]) - float(v[0]))
            move = max(move, min(d, max(0.0, 1 - 1 / lo)) if placed else max(0.0, lo - 1) * d)
    return move


def sticker_rows(plan: dict) -> list[dict]:
    """時間割の札（stickers）ごとに、画面を覆う割合と、止め絵と数えるか。"""
    W, H = (plan.get("size") or [1080, 1920])[:2]
    fps = float(plan["fps"])
    rows = []
    for i, s in enumerate(plan.get("stickers") or []):
        x0, y0, x1, y1 = s.get("footprint") or [0, 0, W, H]   # 置き場の分からない札は、全面とみなす
        area = max(0, min(W, x1) - max(0, x0)) * max(0, min(H, y1) - max(0, y0))
        cover = area / float(W * H)
        rows.append({"k": i, "from_s": round(s["from"] / fps, 2), "to_s": round(s["to"] / fps, 2),
                     "sec": round((s["to"] - s["from"]) / fps, 2), "file": Path(str(s.get("path", ""))).name,
                     "cover": round(cover, 3), "still": cover >= STICKER_COVER_STILL})
    return rows


def check(ctx: Ctx) -> dict:
    cid, title = "still_image", "止め絵"
    th = {"changed_if_diff_ge": CHANGE_MAD, "still_if_changed_share_lt": STILL_SHARE, "min_pairs": MIN_PAIRS,
          "image_ext": sorted(IMAGE_EXT), "art_kinds": list(ART_KINDS), "art_min_move": ART_MIN_MOVE,
          "sticker_cover_still": STICKER_COVER_STILL}
    segs = segments(ctx.plan)
    if not segs:
        return result(cid, title, NA, "時間割（plan.json の cuts）が無く、カットの元素材に戻れない", thresholds=th)
    fps = float(ctx.plan["fps"])
    rows, missing = [], []
    for s in segs:
        row = {k: s[k] for k in ("k", "from_s", "to_s", "file", "in", "out")}
        row.update({"sec": round(s["frames"] / fps, 2), "where": where(s), "zoom": stutter.zooming(s.get("zoom")),
                    "mark": plan_mark(ctx, s), "pairs": 0, "changed_share": None})
        exists = os.path.exists(s["path"])
        if exists and Path(s["path"]).suffix.lower() not in IMAGE_EXT:
            # 元素材のカクつきの検査と同じ読みかた・同じ覚え（1回の検査で元素材を2度読まない）。
            # 印で止め絵と分かっているカットも測る（印と画素が食い違えば、報告の数字で分かる）
            d = stutter.source_diffs(s["path"], s["in"], s["out"], fps, s["crop"])
            row["pairs"] = int(len(d))
            if len(d) >= MIN_PAIRS:
                row["changed_share"] = round(float((d >= CHANGE_MAD).mean()), 3)
                row["diff_max"] = round(float(d.max()), 3)
        elif not exists and row["mark"] is None:
            missing.append(s)
        row["still"] = bool(row["mark"]) or (row["changed_share"] is not None and row["changed_share"] < STILL_SHARE)
        art = art_kind(s) if row["mark"] is None else None
        if art:
            # 絵のカット: 1枚の絵なので画素では必ず止め絵に出る。決めるのは時間割の寄せの動きだけ
            row["art"], row["art_move"] = art, round(art_motion(s.get("zoom")), 3)
            row["still"] = row["art_move"] < ART_MIN_MOVE
            if row["still"]:
                row["mark"] = (f"絵のカット（{art}）が時間割の寄せで動いていない"
                               f"（動き {row['art_move']:.1%}・線 {ART_MIN_MOVE:.0%}）")
        rows.append(row)
    by_k = {s["k"]: s for s in segs}
    stks = sticker_rows(ctx.plan)
    big = [r for r in stks if r["still"]]
    stills = [r for r in rows if r["still"]]
    arts = [r for r in rows if r.get("art")]
    moving = [r for r in rows if not r["still"] and r["changed_share"] is not None and not r.get("art")]
    least = min(moving, key=lambda r: r["changed_share"], default=None)
    m = {"cuts": len(rows), "measured_cuts": sum(r["changed_share"] is not None for r in rows),
         "stills": [{k: r[k] for k in ("from_s", "to_s", "sec", "file", "mark", "changed_share", "zoom")} for r in stills],
         "still_seconds": round(sum(r["sec"] for r in stills), 2),
         "art_cuts": [{k: r[k] for k in ("from_s", "to_s", "sec", "file", "art", "art_move", "still")} for r in arts],
         "art_seconds": round(sum(r["sec"] for r in arts), 2),
         "least_moving": ({k: least[k] for k in ("from_s", "to_s", "file", "changed_share")} if least else None),
         "stickers": stks,
         "missing_sources": sorted({s["path"] for s in missing}), "rows": rows}
    problems = []
    for r in stills:
        s = by_k[r["k"]]
        how = r["mark"] or f"元素材の絵が変わったのは {r['pairs']} 対のうち {r['changed_share']:.0%}（隣との差の最大 {r['diff_max']}）"
        if r.get("art"):
            problems.append(f"{r['where']}: 止め絵（{how}） → 時間割の寄せで動かす（zoom の from と to を "
                            f"{ART_MIN_MOVE:.0%} 以上離すか、寄せた上で x / y を [始め, 終わり] で流す）")
            continue
        zoom = f"。止めた絵を書き出しで寄せて（{s['zoom']['from']}→{s['zoom']['to']}）動いて見せている" if r["zoom"] else ""
        ent = clip_entry(Path(s["path"]))
        src = f"。元の絵: {ent['range']}" if ent.get("range") else ""
        problems.append(f"{r['where']}: 止め絵（{how}）{zoom}{src} → カクつかない別の区間の映像に替える"
                        f"（無ければカクつく映像でもよい）")
    for r in big:
        problems.append(f"{r['from_s']:.2f}〜{r['to_s']:.2f}秒: 札（stickers[{r['k']}]・{r['file']}）が画面の "
                        f"{r['cover']:.0%} を覆い、止め絵になっている（線 {STICKER_COVER_STILL:.0%}） → 札を小さくして"
                        f"動く画を見せるか、全面で見せるなら絵のカット（art_clips.py）にして寄せで動かす")
    for s in missing:
        problems.append(f"{where(s)}: 元素材が無い（{s['path']}）")
    if stills or big:
        status = FAIL
        summ = (f"止め絵 {len(stills)} カット・合わせて {m['still_seconds']:.1f}秒（{len(rows)} カット中）" if stills
                else f"止め絵のカットは無い（{len(rows)} カット）")
        if big:
            summ += f"。画面の {STICKER_COVER_STILL:.0%} 以上を覆う札 {len(big)} 枚"
    elif missing:
        status = NA
        summ = f"元素材が {len(missing)} カットぶん無い"
    else:
        status = PASS
        summ = f"止め絵は無い（{len(rows)} カット）"
        if least:
            summ += f"。絵が変わる対がいちばん少ないカット {least['changed_share']:.0%}（線 {STILL_SHARE:.0%} 未満で止め絵）"
        if arts:
            summ += (f"。絵のカット {len(arts)}（{m['art_seconds']:.1f}秒）は寄せで動く"
                     f"（動きがいちばん小さいもの {min(r['art_move'] for r in arts):.0%}・線 {ART_MIN_MOVE:.0%}）")
        if stks:
            summ += (f"。札 {len(stks)} 枚は動く画の上（いちばん大きい札で画面の "
                     f"{max(r['cover'] for r in stks):.0%}・線 {STICKER_COVER_STILL:.0%}）")
    return result(cid, title, status, summ, measured=m, thresholds=th, problems=problems)


def check_share(ctx: Ctx) -> dict:
    """静止画の割合（`video_first`。帳面 F-094）。元が1枚の絵のカットを、動いて見えても数える。上の「静止画の割合」。"""
    cid, title = "video_first", "動画が先（静止画の割合。F-094）"
    th = {"still_share_max": VIDEO_FIRST_MAX, "order": "あやとが渡した動画（撮影の素材）→ 配信の動画 → 静止画（動画の無い行だけ）",
          "art_kinds": list(ART_KINDS), "image_ext": sorted(IMAGE_EXT)}
    segs = segments(ctx.plan)
    if not segs:
        return result(cid, title, NA, "時間割（plan.json の cuts）が無く、カットの素材に戻れない", thresholds=th)
    fps = float(ctx.plan["fps"])
    cuts = ctx.plan["cuts"]
    rows = []
    for s in segs:
        mark = plan_mark(ctx, s)
        art = None if mark else art_kind(s)
        kind = "still" if (mark or art) else ("footage" if cuts[s["k"]].get("footage") else "video")
        rows.append({"k": s["k"], "from_s": round(s["from_s"], 2), "to_s": round(s["to_s"], 2), "file": s["file"],
                     "sec": round(s["frames"] / fps, 2), "kind": kind, "why": mark or (f"絵の窓（{art}）" if art else None)})
    stills = [r for r in rows if r["kind"] == "still"]
    share = len(stills) / len(rows)
    m = {"cuts": len(rows), "still_cuts": len(stills), "still_share": round(share, 3),
         "footage_cuts": sum(r["kind"] == "footage" for r in rows), "video_cuts": sum(r["kind"] == "video" for r in rows),
         "still_seconds": round(sum(r["sec"] for r in stills), 2),
         "stills": [{k: r[k] for k in ("from_s", "to_s", "sec", "file", "why")} for r in stills]}
    summ = (f"静止画 {len(stills)} / {len(rows)} カット（{share:.0%}・線 {VIDEO_FIRST_MAX:.0%}）。"
            f"撮影の素材 {m['footage_cuts']}・配信の動画 {m['video_cuts']}")
    if share > VIDEO_FIRST_MAX:
        probs = [(f"静止画のカットが {share:.0%}（{len(stills)} / {len(rows)}）で、線 {VIDEO_FIRST_MAX:.0%} を越えた → "
                  "静止画の行を、あやとが渡した動画（撮影の素材）か配信の動く画に替える（静止画は動画の無い行だけ。F-094）")]
        probs += [f"{r['from_s']:.2f}〜{r['to_s']:.2f}秒 {r['file']}（{r['why']}）" for r in stills]
        return result(cid, title, FAIL, summ, measured=m, thresholds=th, problems=probs)
    return result(cid, title, PASS, summ, measured=m, thresholds=th)
