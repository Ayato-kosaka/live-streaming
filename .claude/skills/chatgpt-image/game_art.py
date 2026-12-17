#!/usr/bin/env python3
"""**遊ぶ島の絵（#1650・決定の記録 0053。設定画・街の家・遊びの場所・名所・木・小物）を、ChatGPT（EC2 の Chrome）に
一括で描かせ、島に置ける形（`site/public/game/` の webp と `art.json` の1行）に焼く。**

    python3 .claude/skills/chatgpt-image/game_art.py <島> plan  [--step N…] [--only 鍵…]
    python3 .claude/skills/chatgpt-image/game_art.py <島> kick  --work <作業箱> (--step N… | --only 鍵…) [--tries 3]
    python3 .claude/skills/chatgpt-image/game_art.py <島> take  --work <作業箱> --wait     # run_in_background で
    python3 .claude/skills/chatgpt-image/game_art.py <島> status
    python3 .claude/skills/chatgpt-image/game_art.py <島> fetch --work <作業箱>
    python3 .claude/skills/chatgpt-image/game_art.py <島> bake  --work <作業箱> [--only 鍵…]
    python3 .claude/skills/chatgpt-image/game_art.py <島> check --work <作業箱> [--only 鍵…]
    python3 .claude/skills/chatgpt-image/game_art.py <島> lineup --work <作業箱>    # A2・A3（そろった品で）
    python3 .claude/skills/chatgpt-image/game_art.py <島> contact --work <作業箱>   # 全部を縮めて番号つきの1枚

- 品・寸法（背×幅の単位）・縮尺の仲間（k）・足元の型・頼み文（STYLE・NEGATIVE・REFERENCE・subject）は、絵の目録
  （`game/<島>.assets.json`。頼み書きの `assets` は頼み書きの隣からの道、`--assets` で差し替え）から読む。
  並びの図（目録の `meta.conceptPlan`）も目録の隣から読む。**目録の文は言い換えない。** 頼み文は
  「STYLE ＋空行＋ NEGATIVE ＋空行＋（参照画像を添えるとき REFERENCE ＋空行）＋ subject」の1本（目録の 1-3）。
  描き直しで足す一言は頼み書きの `fix`（目録の文はそのまま、その前に1段足すだけ）
- 頼み書き `game/<島>.json` に書くのは、描き直しの版 `v`（上げると id が `<鍵><v>` に変わり、EC2 の前の絵に飛ばされない）・
  `fix`・`why`・参照画像 `refs`・設定画の切り抜きの箱 `box`・会話の分け方（段ごとの `steps`）だけ
- **会話の分け方（目録の表 8）:** 段の `thread` が `all`（段ぜんぶを1つの会話で続けて）・`chunk:N`（N 枚ごと）・
  `landmark`（名所ごと。建った → 建つ前）、`groups`（並べた鍵を同じ会話で）。**1つの会話は8枚まで**（9枚目から新しい会話で
  参照画像を添え直す）。同じ会話の2枚目からは、まだ添えていない参照画像だけを添える
- **参照画像:** `{"plan": true}`（字の無い並びの図。並びの指示なので REFERENCE の段は入れない）・`{"crop": <鍵>}`
  （その鍵の描けた絵を品の `box` で切る。設定画の切り抜き）・`{"key": <鍵>}`（その鍵の焼いた webp を白い地に置いたもの）。
  建つ前（`-plan`）には同じ名所の建った絵（`-built`）を足す。まだ描けていない参照の品は「後回し」にして送らない
- EC2 の一括（`ec2-batch`）は `legend_art.py` の `ec2_batch` に乗る（繋ぎ直し・断りの試し直し・混雑の休み・
  ログイン切れとプロジェクトの外で `STOP`）。こちらが足すのは、同じ会話の続きへ送ること（`threads.json`）だけ。
  札は `ec2-queue hold chatgpt`（一括の pid に付き、終われば外れる。idle-stop の30分の止めはそのまま効く）
- 焼きの整え（頼み書きの品に書く）: `trim_haze`（縁の外の靄を落とす）・`alpha_step`（半端な alpha を丸める）・
  `solid_thin`（N。細い鉄の飾りが丸ごと alpha N〜249 で来た絵の、その線を不透明にする。trim_haze より先）
- `take` は 持ち帰り（透過のまま webp q95）→ `bake` → `check` まで
- `bake`: 透過が来なければ `cutout.py` で白い地を抜く → `tidy.py` と同じ整え（alpha 250 以上を 255・薄い粒を捨てる・
  切り抜き・余白 24）→ **足もとの接地影を #4A5578 に塗り直し、濃い側を 45% にそろえる**（ChatGPT の影は薄い藤色で
  来ることがあり、黄土の上で沈まない）→ 影を除いた物（alpha 200 以上）の背を h ÷ k px に縮める（拡大しない）→ webp q85 →
  足元（`anchor`）を測る → `art.json` に `src`・`w`・`h`・`anchor`（目録の `manifestKeys` ごと）。設定画は島に置かないので
  `art.json` に入れず、作業箱に元の png と横 1200px の jpg を置く
- `check`: 目録 7章の A1（密度）・A6（雪）・A7（透過）・A8（線と影。影が黄土の石畳の上で何段暗くするかも）・A9（足元の傾き）・
  A11（台・雪の縁。青みの影の雪も雪に数える）・A12（容量）を数で測り、紺 #282840 と緑 #66CC66 の上の見比べ
  （縮めた全体と境目の4倍）を作業箱に焼く。A4（字）・A5（旗・印）と A9 の戸口の向きは目で見る（100% で1枚ずつ）
- `lineup`: A2（街の9軒・レシピ屋・名所の建った7つ・着せ替えの家の影絵を背 200px でそろえて重ね、どの2枚も IoU 0.80 以下）と
  A3（街の9軒とレシピ屋を背 24px に縮めた平均色が、どの2軒でも ΔE2000 10 以上）。背 40px の白黒の1列を作業箱に焼く。
  この道具で描いた品だけを並べる（前の描き方の webp を混ぜない）
- `contact`: 描けた品を全部、縮めて番号つきで1枚（紺と緑の升）と番号の表

描けたものの控えは `game/<島>.drawn.json`（品ごとの job・v・頼み文の sha・会話の URL・描いた日・測った数）。
見張りは `game_art_selftest.py`（偽の EC2・偽の ChatGPT で回す）。終了コード: 0=通った / 1=落ちた / 2=見るものが無い /
3=まだ回っている（`take --wait` の上限）。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import guide_art as ga  # noqa: E402
import legend_art as la  # noqa: E402

ROOT = ga.ROOT
SPECS = HERE / "game"
CAP = 8                      # 1つの会話に描かせる枚数の上限（目録 6章）
NAVY, GREEN = (0x28, 0x28, 0x40), (0x66, 0xCC, 0x66)
PAD = 24                     # tidy.py の余白
SOLID = 200                  # 影を除いた物とみなす alpha（目録 1-4）
FLAT_BAKES = ("dish", "item")  # 影を消して横 bakeWidth px にそろえる焼き（料理・持ち物の札）。島の縮尺 h ÷ k に乗せない
NOISE_A = 8                  # ChatGPT が透過で返すとき、地に alpha 1〜4 のざらつきが乗る。これ以下は地とみなす
SHADOW_RGB = (0x4A, 0x55, 0x78)   # 接地影の色（目録 1-1 の Output: 青灰 #4A5578・45%）
SHADOW_A = 115                     # 45% の alpha。焼く段で影の濃い側（95% 点）をここにそろえる
OCHRE = (0xED, 0xC7, 0x6A)        # 黄土の石畳（目録の色）。A8 で「影がこの上で何段暗くするか」を測る地
DROP_Q90, DROP_MED = 25.0, 10.0   # A8 の線: 黄土の上で 90% 点が 25 段・中央値が 10 段以上暗くなる（#4A5578・45% なら 51.8 段）


def die(msg: str, code: int = 2):
    print(f"✕ {msg}")
    sys.exit(code)


# ---------------------------------------------------------------- 頼み書きと目録

def load(island: str, root: Path, assets: str | None = None) -> tuple[dict, dict]:
    p = SPECS / f"{island}.json"
    if not p.is_file():
        die(f"頼み書きが無い: {p}")
    spec = json.loads(p.read_text(encoding="utf-8"))
    spec["_island"] = island
    ap = Path(assets or spec["assets"])
    if not ap.is_absolute():
        # 頼み書きの隣（game/）から読む。作業箱の絶対パスを頼み書きに書くと、ほかの作業箱から回せない
        ap = next((q for q in (p.parent / ap, root / ap) if q.is_file()), p.parent / ap)
    if not ap.is_file():
        die(f"絵の目録が無い: {ap}（--assets で道を渡す）")
    cat = json.loads(ap.read_text(encoding="utf-8"))
    for k in ("style", "negative", "reference", "assets", "order"):
        if k not in cat:
            die(f"絵の目録に {k} が無い: {ap}")
    keys = {a["key"] for a in cat["assets"]}
    am = {a["key"]: a for a in cat["assets"]}
    for st in cat["order"]:
        # 品に drawStep が無い目録（Ver.4 の街 town4.json）は、段の表（order）から読む。在る品は変えない
        for k in st["keys"]:
            if k in am:
                am[k].setdefault("drawStep", st["step"])
    unknown = sorted(set(spec.get("items", {})) - keys)
    if unknown:
        die(f"頼み書きの items に、目録に無い鍵: {unknown}")
    spec["_assets"] = str(ap)
    return spec, cat


def drawn_path(spec: dict) -> Path:
    return Path(spec.get("_drawn") or SPECS / f"{spec['_island']}.drawn.json")


def read_drawn(spec: dict) -> dict:
    p = drawn_path(spec)
    return json.loads(p.read_text(encoding="utf-8")) if p.is_file() else {}


def write_drawn(spec: dict, d: dict):
    p = drawn_path(spec)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(dict(sorted(d.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def prompt_of(cat: dict, subject: str, style_ref: bool, fix: str = "", photos: tuple[int, int] = (0, 0)) -> str:
    """目録 1-3 の組み方そのまま。`fix` は描き直しで足す1段（目録の文は変えない）。
    `photos` = (島の絵の参照の数, 配信の写真の数)。写真を添えるときは目録の `photoReference` を REFERENCE の後に足す
    （REFERENCE は島の絵だけに掛かり、写真は形・色・器の数と並びだけを取る。2026-12-09 オーナーの指摘「配信のあれ」）"""
    parts = [cat["style"].strip(), cat["negative"].strip()]
    if style_ref:
        parts.append(cat["reference"].strip())
    if photos[1]:
        parts.append(cat["photoReference"].strip().format(n_style=photos[0], n_photo=photos[1]))
    if fix.strip():
        parts.append("CORRECTION FOR THIS IMAGE: " + fix.strip())
    parts.append(subject.strip())
    return "\n\n".join(parts)


def asset_map(cat: dict) -> dict:
    return {a["key"]: a for a in cat["assets"]}


def drawable(a: dict) -> bool:
    return a.get("status") != "tool"          # 丸の中の地図は道具で焼く（ChatGPT で描かない）


def threads_of(cat: dict, spec: dict) -> dict[str, str]:
    """鍵 → 会話の名前（同じ名前は同じ会話で続けて描く）。並べた順は目録の段の順。1つの会話は CAP 枚まで"""
    am = asset_map(cat)
    out: dict[str, str] = {}
    for st in cat["order"]:
        n = st["step"]
        keys = [k for k in st["keys"] if k in am and drawable(am[k])]
        rule = spec.get("steps", {}).get(str(n), {})
        mode = rule.get("thread", "one")
        groups: list[list[str]] = []
        if mode == "all":
            groups.append(keys)
        elif mode.startswith("chunk:"):
            size = int(mode.split(":", 1)[1])
            groups += [keys[i:i + size] for i in range(0, len(keys), size)]
        elif mode == "landmark":
            by: dict[str, list[str]] = {}
            for k in keys:
                base = re.sub(r"-(built|plan)$", "", k)
                by.setdefault(base, []).append(k)
            groups += [sorted(v, key=lambda k: (not k.endswith("-built"), k)) for v in by.values()]
        groups += rule.get("groups", [])
        for g in groups:
            g = [k for k in g if k in keys]
            for i in range(0, len(g), CAP):
                part = g[i:i + CAP]
                if len(part) > 1:
                    for k in part:
                        out[k] = f"s{n}-{part[0]}"
    return out


def draw_order(cat: dict, spec: dict) -> list[str]:
    """描く順: 段の順。同じ会話は続けて、名所は建った → 建つ前"""
    am = asset_map(cat)
    th = threads_of(cat, spec)
    seq: list[str] = []
    for st in cat["order"]:
        keys = [k for k in st["keys"] if k in am and drawable(am[k])]
        for k in keys:
            if k in seq:
                continue
            t = th.get(k)
            if t:
                seq += [x for x in sorted((x for x in keys if th.get(x) == t),
                                          key=lambda x: (not x.endswith("-built"), keys.index(x))) if x not in seq]
            else:
                seq.append(k)
    return seq


def refs_of(spec: dict, cat: dict, a: dict) -> list[dict]:
    key = a["key"]
    it = spec.get("items", {}).get(key, {})
    if "refs" in it:
        return list(it["refs"])
    rule = spec.get("steps", {}).get(str(a.get("drawStep")), {})
    if "refs_by_family" in rule:
        refs = list(rule["refs_by_family"].get(a.get("family") or "", []))
    else:
        refs = list(rule.get("refs", []))
    refs = [r for r in refs if r.get("key") != key]
    m = re.match(r"(.+)-plan$", key)
    if m and f"{m.group(1)}-built" in asset_map(cat):
        refs.append({"key": f"{m.group(1)}-built"})
    return refs


def raw_of(work: Path | None, id_: str) -> Path | None:
    if work is None:
        return None
    return next((p for x in (".webp", ".png") if (p := work / "raw" / f"{id_}-0{x}").is_file()), None)


def white_small(src: Path, dst: Path, side: int = 1280) -> Path:
    """透過の絵を白い地に置いた webp。長い辺が `side` を超えれば縮める（1単位 10px に焼いた建物は 2,000〜5,000px あり、
    SSM の片で送ると何分もかかる。ChatGPT は添えた絵を縮めて読むので、画風の手本にはこれで足りる）"""
    from PIL import Image
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src).convert("RGBA")
    im.thumbnail((side, side), Image.LANCZOS)
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    Image.alpha_composite(bg, im).convert("RGB").save(dst, "WEBP", quality=92)
    return dst


def ref_file(spec: dict, cat: dict, root: Path, work: Path | None, r: dict, it: dict, drawn: dict):
    """参照画像1つ → (手元のファイル, EC2 の置き場, 揃わない理由)。手元のファイルが webp なら EC2 で png に直す"""
    D = spec["ec2_dir"]
    if r.get("plan"):
        p = Path(cat.get("meta", {}).get("conceptPlan", ""))
        if not p.is_absolute() and spec.get("_assets"):
            p = Path(spec["_assets"]).parent / p          # 目録の隣
        return (str(p), f"{D}/in/concept-plan.png", None) if p.is_file() else (None, None, f"並びの図が無い（{p}）")
    if "crop" in r:
        src = r["crop"]
        box = it.get(f"box_{r['name']}" if r.get("name") else "box")
        if not box:
            return None, None, f"{src} の切り抜きの箱（box）が頼み書きに無い"
        job = drawn.get(src, {}).get("job")
        raw = raw_of(work, job) if job else None
        if raw is None:
            return None, None, f"{src} の描けた絵が作業箱に無い"
        x0, y0, x1, y1 = (int(v) for v in box)
        name = f"crop-{src}-{x0}-{y0}-{x1}-{y1}"
        out = work / "ref" / f"{name}.webp"
        if not out.is_file():
            from PIL import Image
            out.parent.mkdir(parents=True, exist_ok=True)
            Image.open(raw).convert("RGB").crop((x0, y0, x1, y1)).save(out, "WEBP", quality=92, method=4)
        return str(out), f"{D}/in/{name}.png", None
    if "key" in r:
        k = r["key"]
        e = drawn.get(k)
        a = asset_map(cat).get(k)
        if not e or not a or not a.get("file") or a["file"].startswith("（"):
            return None, None, f"{k} がまだ描けていない"
        pub = root / "site/public" / a["file"].lstrip("/")
        if not pub.is_file():
            return None, None, f"{k} の焼いた絵が無い（{pub}）"
        # 名前に焼いた絵の中身の印を入れる。同じ job を焼き直したとき、古い参照（作業箱の控え・EC2 の in/）を
        # 使い回さない（焼き直す前の壊れた絵を、次の段の参照に渡してしまったことがある）
        name = f"ref-{k}-{e['job']}-{hashlib.sha256(pub.read_bytes()).hexdigest()[:8]}"
        out = (work or Path("/nonexistent")) / "ref" / f"{name}.webp"
        if work is not None and not out.is_file():
            white_small(pub, out)       # 透過のまま png に直すと抜けたところが黒になる（chatgpt-image 7）
        return str(out), f"{D}/in/{name}.png", None
    if "art" in r:
        # 島にもう在る絵（art.json の行）。ほかの目録の品を画風の手本にする（Ver.4 の街は冬のバルカンの島の宿・食堂に
        # 合わせる。town4.json の refs）。中くらいの写しが在ればそれを、長い辺 1024 に縮めて白い地に置く（SSM の片で送る）
        k = r["art"]
        ap = root / spec.get("art", "site/public/game/art.json")
        e = (json.loads(ap.read_text(encoding="utf-8")) if ap.is_file() else {}).get(k) or {}
        src = (e.get("md") or {}).get("src") or e.get("src")
        pub = root / "site/public" / (src or "").lstrip("/")
        if not src or not pub.is_file():
            return None, None, f"{k} が島の絵（art.json）に無い"
        name = f"ref-art-{re.sub(r'[^0-9A-Za-z-]', '_', k)}-{hashlib.sha256(pub.read_bytes()).hexdigest()[:8]}"
        out = (work or Path("/nonexistent")) / "ref" / f"{name}.webp"
        if work is not None and not out.is_file():
            white_small(pub, out)
        return str(out), f"{D}/in/{name}.png", None
    if "file" in r:
        # 配信の写真（オーナーが撮ったカードの写真・配信の静止画）。道は `--refs`（頼み書きの `refs_dir`）からの相対で書く。
        # 作業箱の絶対パスを頼み書きに書くと、ほかの作業箱から回せない。長い辺 768 に縮め、撮影情報を落として webp で送る
        base = Path(spec.get("_refs_dir") or spec.get("refs_dir") or "")
        src = Path(r["file"])
        src = src if src.is_absolute() else base / src
        if not src.is_file():
            return None, None, f"写真が無い（{src}。--refs で写真の置き場を渡す）"
        name = f"photo-{hashlib.sha256(src.read_bytes()).hexdigest()[:12]}"
        out = (work or Path("/nonexistent")) / "ref" / f"{name}.webp"
        if work is not None and not out.is_file():
            from PIL import Image
            out.parent.mkdir(parents=True, exist_ok=True)
            im = Image.open(src).convert("RGB")
            im.thumbnail((768, 768), Image.LANCZOS)        # SSM の片で送るので小さく（1024・q90 で1枚30秒かかった）
            im.save(out, "WEBP", quality=82, method=4)
        return str(out), f"{D}/in/{name}.png", None
    return None, None, f"知らない参照の形: {r}"


def slots(spec: dict, cat: dict, root: Path, work: Path | None) -> list[dict]:
    am = asset_map(cat)
    drawn = read_drawn(spec)
    th = threads_of(cat, spec)
    today = time.strftime("%Y-%m-%d")
    out = []
    for key in draw_order(cat, spec):
        a = am[key]
        it = spec.get("items", {}).get(key, {})
        v = int(it.get("v", 1))
        refs = refs_of(spec, cat, a)
        files, later = [], None
        for r in refs:
            loc, rem, why = ref_file(spec, cat, root, work, r, it, drawn)
            if why:
                later = later or why
                continue
            files.append((loc, rem))
        n_photo = sum(1 for r in refs if "file" in r)
        n_style = sum(1 for r in refs if not r.get("plan") and "file" not in r)
        style_ref = n_style > 0
        prompt = prompt_of(cat, a["subject"], style_ref, it.get("fix", ""), (n_style, n_photo))
        what = a["ja"].split("。")[0]
        # 描き直し（v ≥ 2）は会話の名前に版を足し、新しい会話で描く。前の版の会話の続きへ送ると、前の絵（エプロン・
        # 小さな像）に引きずられて同じ絵が返る（2026-12-09 第4周のレビュー: 頼み書きを直しても同じ絵）
        thread = th.get(key)
        if thread and v > 1:
            thread = f"{thread}-v{v}"
        s = {"key": key, "v": v, "id": key + (str(v) if v > 1 else ""), "step": a.get("drawStep"),
             "thread": thread, "prompt": prompt, "files": files, "label": what, "asset": a,
             "title": f"{today} {'新しく描く' if v == 1 else '描き直し'}：{what}（遊ぶ島の絵・段{a.get('drawStep')}）",
             "sha": hashlib.sha1(prompt.encode()).hexdigest()[:10], "why": it.get("why")}
        if later:
            s["later"] = later
        out.append(s)
    return out


def select(spec, cat, root, work, only=None, steps=None, all_=False) -> list[dict]:
    names = set(only or [])
    steps = {int(x) for x in (steps or [])}
    drawn = read_drawn(spec)
    picked = []
    for s in slots(spec, cat, root, work):
        if names and s["key"] not in names and s["id"] not in names:
            continue
        if steps and s["step"] not in steps:
            continue
        if not names and not all_ and drawn.get(s["key"], {}).get("job") == s["id"]:
            continue
        picked.append(s)
    left = names - {s["key"] for s in picked} - {s["id"] for s in picked}
    if left:
        die(f"知らない鍵: {sorted(left)}")
    return picked


def jobs_of(picked: list[dict]) -> list[dict]:
    return [{"id": s["id"], "prompt": s["prompt"], "title": s["title"], "files": [r for _, r in s["files"]],
             "thread": s["thread"]} for s in picked if not s.get("later")]


# ---------------------------------------------------------------- EC2

def who(spec: dict) -> str:
    return "game-art-" + spec["_island"]


ALIVE_SH = ("pgrep -f 'game_art.py ec2-batch {D}/' >/dev/null && echo ALIVE || echo DEAD\n"
            "head -c 300 {D}/STOP 2>/dev/null | tr '\\n' ' '; echo\n")


def kick(spec, cat, root, work, only=None, steps=None, all_=False, tries=3, trust_old=False) -> int:
    """描けていない品を EC2 に送り、`ec2-queue hold chatgpt -- game_art.py ec2-batch` を EC2 の上で起こして手を離す"""
    if not only and not steps:
        die("kick には --step か --only が要る（段ごとに見てから次へ進む。目録 6章）")
    picked = select(spec, cat, root, work, only, steps, all_)
    for s in picked:
        if s.get("later"):
            print(f"後回し {s['key']}: {s['later']}")
    jobs = jobs_of(picked)
    if not jobs:
        print("送る品が無い（描けている。描き直しは頼み書きの v を上げて --only で）")
        return 0
    e = ga.ec2()
    D = spec["ec2_dir"]
    work.mkdir(parents=True, exist_ok=True)
    jf = work / "jobs.json"
    jf.write_text(json.dumps(jobs, ensure_ascii=False, indent=1), encoding="utf-8")
    e.ensure_running()
    st, out = e.run(ALIVE_SH.format(D=D), 60, quiet=True)
    if out.strip().startswith("ALIVE"):
        print("EC2 の上で一括がもう回っている（札を待っているのも含む）。何もしない")
        return 0
    for f in (HERE.parent / "ec2-chrome" / "cdp.py", HERE.parent / "chatgpt" / "chatgpt.py", HERE / "chatgpt_image.py",
              HERE / "guide_art.py", HERE / "legend_art.py", HERE / "game_art.py"):
        e.put(str(f), f"{ga.EC2_TOOLS}/{f.name}")
    conv, sent = [], set()
    # EC2 に在る参照は送り直さない。名前に中身の印（焼いた絵の sha・写真の sha）が入っているので、同じ名前は同じ中身。
    # 写真を20枚送るのに SSM の片で13分かかった（2026-12-09）
    st, listing = e.run(f"ls {D}/in 2>/dev/null", 60, quiet=True)
    have = set(listing.split())
    for s in picked:
        for local, remote in ([] if s.get("later") else s["files"]):
            if remote in sent:
                continue
            sent.add(remote)
            if os.path.basename(remote) in have:
                continue
            if remote.endswith(".png") and local.endswith(".webp"):
                if os.path.basename(remote[:-4] + ".webp") not in have:
                    e.put(local, remote[:-4] + ".webp")       # png で送ると SSM の片が10倍になる
                conv.append((remote[:-4] + ".webp", remote))
            else:
                e.put(local, remote)
    e.put(str(jf), f"{D}/jobs-new.json")
    sh = (f"mkdir -p {D}/in\n"
          + ("python3 -c 'import sys; from PIL import Image; a=sys.argv[1:]; "
             "[Image.open(a[i]).convert(\"RGB\").save(a[i+1]) for i in range(0, len(a), 2)]' "
             + " ".join(f"{a} {b}" for a, b in conv) + "\n" if conv else "")
          + f"R=$(python3 - {D} {1 if trust_old else 0} <<'PY'\n{la.KICK_PY}\nPY\n)\necho \"$R\"\n"
          f"case \"$R\" in STALE*) exit 0;; esac\nrm -f {D}/DONE-jobs.json {D}/STOP\n"
          f"nohup {ga.QUEUE} hold chatgpt --who {who(spec)} --purpose 'game art {spec['_island']} {len(jobs)}' "
          f"--wait 21600 -- python3 {ga.EC2_TOOLS}/game_art.py ec2-batch {D}/jobs.json {D} --tries {tries} "
          f"> {D}/log-jobs.txt 2>&1 &\n"
          f"sleep 8\n{ga.QUEUE} list 2>&1 | tail -4\ntail -3 {D}/log-jobs.txt\n")
    st, out = e.run(sh, 300, quiet=True)
    if "STALE:" in out:
        print(f"蹴らなかった: EC2 に前の頼みで描いた絵が在る品 {out.split('STALE:', 1)[1].split()[:20]}。"
              "頼み書きの v を上げてもう一度（前の頼みが分からないだけなら --trust-old）")
        return 1
    print(out.strip()[-600:])
    m = re.search(r"RESUME (\d+) (\d+)", out)
    print(f"蹴った {len(jobs)}件（うち EC2 に描けている {m.group(1) if m else '?'}件は描かない。1件 1.5〜5分）。"
          f"取り込むのは `take --work {work} --wait` を run_in_background で")
    return 0 if st == "Success" else 1


def thread_make(D: str, jobs: list[dict], real=None, cap: int = CAP):
    """`chatgpt_image.make` を包み、同じ `thread` の品を同じ会話の続きへ送る（`<D>/threads.json` に会話の URL と枚数）。
    続きでは、まだ添えていない参照画像だけを添える。CAP 枚に達した会話には足さず、新しい会話で参照画像を添え直す"""
    byid = {j["id"]: j for j in jobs}
    tf = Path(D) / "threads.json"
    box = {"real": real}

    def make(prompt, pre, title, files=(), timeout=900):
        if box["real"] is None:
            sys.path.insert(0, ga.EC2_TOOLS)
            from chatgpt_image import make as real_make  # noqa: E402
            box["real"] = real_make
        T = byid.get(os.path.basename(pre), {}).get("thread")
        th = json.loads(tf.read_text(encoding="utf-8")) if tf.is_file() else {}
        cur = th.get(T) if T else None
        if cur and cur["n"] < cap:
            extra = [f for f in files if f not in cur["files"]]
            r = box["real"](prompt, pre, title, extra, url=cur["url"], timeout=timeout)
        else:
            cur = None
            r = box["real"](prompt, pre, title, list(files), timeout=timeout)
        if T and r.get("url"):
            u = r["url"] if r["url"].startswith("http") else "https://" + r["url"]
            th[T] = {"url": u, "n": (cur["n"] if cur else 0) + 1,
                     "files": sorted(set((cur["files"] if cur else []) + list(files)))}
            tf.write_text(json.dumps(th, ensure_ascii=False, indent=1), encoding="utf-8")
        return r
    return make


def ec2_batch(jobs_path: str, D: str, tries: int = 3, reconnect: int = 3, real=None, down=None, nap=time.sleep,
              **kw) -> int:
    """**EC2 の上で回る一括。** 試し直し・繋ぎ直し・混雑の休み・STOP は `legend_art.ec2_batch` のまま"""
    jobs = json.loads(Path(jobs_path).read_text(encoding="utf-8"))
    return la.ec2_batch(jobs_path, D, tries=tries, reconnect=reconnect, make=thread_make(D, jobs, real), down=down,
                        nap=nap, **kw)


def status(spec: dict) -> int:
    st, out = ga.ec2().run(f"python3 - {spec['ec2_dir']} <<'PY'\n{ga.STATUS_PY}\nPY\n", 90, quiet=True)
    lines = out.strip().splitlines()
    if not lines or lines[0] not in ("DONE", "RUNNING"):
        print(out.strip()[-300:])
        return 1
    rows = [ln.split(" ", 2) for ln in lines[1:]]
    n = {k: sum(1 for x in rows if x[1] == k) for k in ("ok", "ng", "wait")}
    print(f"{lines[0]}: 描けた {n['ok']} / 断り・失敗 {n['ng']} / まだ {n['wait']}")
    for x in rows:
        if x[1] == "ng":
            print(f"  ng {x[0]}: {x[2] if len(x) > 2 else ''}")
    return 0


def wait_done(spec, cat, root, work, every: int, limit: int, rekick: int = 2) -> int:
    """裏の待ち。`every` 秒ごとに1回だけ聞き、一括が終われば 0。一括が死んでいれば続きから蹴り直す（`rekick` 回まで）"""
    end, kicked, D = time.time() + limit, 0, spec["ec2_dir"]
    while True:
        alive, head, ok, n, stop = False, "?", 0, 0, ""
        try:
            if ga.ec2().state() != "running":
                head = "STOPPED"
            else:
                st, out = ga.ec2().run(ALIVE_SH.format(D=D) + f"python3 - {D} <<'PY'\n{ga.STATUS_PY}\nPY\n", 90, quiet=True)
                lines = out.strip("\n").splitlines()
                if len(lines) > 2 and lines[2] in ("DONE", "RUNNING"):
                    alive, stop, head = lines[0] == "ALIVE", lines[1].strip(), lines[2]
                    rows = [ln.split(" ", 2) for ln in lines[3:]]
                    ok, n = sum(1 for x in rows if x[1] == "ok"), len(rows)
        except BaseException as e:  # noqa: BLE001 — 1回聞けなくても待ちは続ける
            print(f"聞けなかった: {e!r}"[:200], flush=True)
        if head == "DONE" and not alive or (n and ok >= n):
            print(f"一括が終わった: 描けた {ok}/{n}" + (f"・止めた理由: {stop}" if stop else ""))
            return 0
        if head in ("RUNNING", "STOPPED") and not alive:
            if kicked >= rekick:
                print(f"一括が回っていない（再起動など）。蹴り直しは {rekick}回まで。描けた {ok}/{n}")
                return 1
            kicked += 1
            print(f"{time.strftime('%H:%M:%S')} 一括が回っていない。続きから蹴り直す（{kicked}/{rekick}）", flush=True)
            ids = [j["id"] for j in json.loads((work / "jobs.json").read_text(encoding="utf-8"))]
            kick(spec, cat, root, work, only=ids)
        if time.time() > end:
            print(f"まだ回っている: 描けた {ok}/{n}（もう一度 take --wait）")
            return 3
        time.sleep(max(5, min(every, end - time.time())))


# 透過を残して持ち帰る（guide_art の PACK_PY は RGB に落とすので使わない）。alpha は webp の中で無損失
PACK_PY = r'''
import json, os, sys, tarfile
from PIL import Image
D, ids = sys.argv[1], sys.argv[2:]
os.makedirs(D + "/pack", exist_ok=True)
for f in os.listdir(D + "/pack"):
    os.remove(D + "/pack/" + f)
n = 0
for i in ids:
    p = f"{D}/{i}-0.png"
    if not os.path.exists(p):
        continue
    im = Image.open(p)
    alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
    im = im.convert("RGBA" if alpha else "RGB")
    im.save(f"{D}/pack/{i}-0.webp", "WEBP", quality=95, method=4)
    n += 1
with tarfile.open(D + "/pack.tar", "w") as t:
    for f in sorted(os.listdir(D + "/pack")):
        t.add(D + "/pack/" + f, arcname=f)
st = json.load(open(D + "/status.json")) if os.path.exists(D + "/status.json") else {}
print("URLS " + json.dumps({i: (st.get(i) or {}).get("url") for i in ids}))
print("PACKED", n)
'''


def fetch(spec, cat, root, work, only=None) -> int:
    raw = work / "raw"
    raw.mkdir(parents=True, exist_ok=True)
    if only:
        ids = [s["id"] for s in select(spec, cat, root, work, only)]
    elif (work / "jobs.json").is_file():
        ids = [j["id"] for j in json.loads((work / "jobs.json").read_text(encoding="utf-8"))]
    else:
        die("持ち帰る品が分からない（--only で渡す）")
    want = [i for i in ids if raw_of(work, i) is None]
    if not want:
        print("持ち帰るものが無い（手元に全部ある）")
        return 0
    D = spec["ec2_dir"]
    st, out = ga.ec2().run(f"python3 - {D} {' '.join(want)} <<'PY'\n{PACK_PY}\nPY\n", 600, quiet=True)
    m = re.search(r"PACKED (\d+)", out)
    if not m:
        print(out.strip()[-300:])
        return 1
    u = re.search(r"^URLS (.*)$", out, re.M)
    if u:
        urls = {k: v for k, v in json.loads(u.group(1)).items() if v}
        p = work / "urls.json"
        old = json.loads(p.read_text(encoding="utf-8")) if p.is_file() else {}
        p.write_text(json.dumps({**old, **urls}, ensure_ascii=False, indent=1), encoding="utf-8")
    if m.group(1) == "0":
        print("EC2 にも、まだ描けた絵が無い")
        return 2
    tar = work / "pack.tar"
    ga.ec2().get(f"{D}/pack.tar", str(tar))
    import tarfile
    with tarfile.open(tar) as t:
        t.extractall(raw, filter="data")
    tar.unlink()
    print(f"持ち帰った {m.group(1)}件 → {raw}")
    return 0


# ---------------------------------------------------------------- 焼く

#: AI の拡大（`upscale.upscale(arr, 倍率)`）。見張りは偽物に差し替える
UPSCALE = None
#: 1単位 ppu px に焼いた建物の webp の重さの上限（docs/island-game.md 17.1: q85 から、超えたら 3 ずつ下げる。下限 70）
PPU_MAX_BYTES, PPU_Q = 600 * 1024, (85, 70, 3)


def ppu_of(spec: dict, a: dict) -> tuple[float, float] | None:
    """建物を1単位何 px に焼くか（G-130 は 10）と、そのときの背（単位）。頼み書きの `ppu` と `ppu_groups`（目録の group）、
    品ごとの `ppu`・`ppu_h`（目録の world.h が島の描く背と違う品。冬のバルカンの目録は背を建物2倍の前の値で持つ）。
    無ければ None（h ÷ k に縮めるだけ）"""
    it = spec.get("items", {}).get(a["key"], {})
    p = it.get("ppu") or (spec.get("ppu") if a.get("group") in spec.get("ppu_groups", []) else None)
    if not p:
        return None
    return float(p), float(it.get("ppu_h") or a["world"]["h"])


def need_px(a: dict) -> float:
    """A1 の線: 影を除いた物の背が h ÷ k px（k は実効の k）"""
    return a["world"]["h"] / (a.get("kEffective") or a["k"])


def tidy_rgba(arr):
    """`tidy.py` と同じ整え（alpha 250 以上を 255）と、`cutout.py` の薄い粒の捨て方（影は残す）。切り抜いて余白を足す"""
    import numpy as np
    sys.path.insert(0, str(HERE))
    from cutout import drop_specks
    a = arr.copy()
    al = a[..., 3]
    al[al >= 250] = 255
    al2 = drop_specks(al.astype(float) / 255, max_a=0.2, min_area=4)
    dropped = int(((al > 0) & (al2 == 0)).sum())
    al[al2 == 0] = 0
    ys, xs = np.nonzero(al > 0)
    if not len(xs):
        raise ValueError("見えている画素が無い")
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    H, W = a.shape[:2]
    out = np.zeros((H + 2 * PAD, W + 2 * PAD, 4), np.uint8)
    out[PAD:PAD + H, PAD:PAD + W] = a
    return out, dropped


def trim_haze(arr):
    """縁の外の靄を落とす: 半端な alpha（地のざらつきより上・250 未満）で、不透明（250 以上）から境目のなめらかさの幅
    （A7 と同じ。背の 0.5%・最低 2.5px）より離れ、接地影でないもの → (整えた配列, 落とした画素の数)"""
    import numpy as np
    from scipy import ndimage as ndi
    al = arr[..., 3]
    b = obj_box(al)
    if b is None:
        return arr, 0
    oh = b[3] - b[1] + 1
    part = (al > 0) & (al < 250)
    far = part & (ndi.distance_transform_edt(al < 250) > max(2.5, oh * 0.005)) & ~shadow_mask(arr)
    out = arr.copy()
    out[..., 3][far] = 0
    # 靄で本体とつながっていた小さな粒（A7 の「離れた粒」と同じ数え方: alpha 128 以上の 8 近傍のかたまりで 200px 未満。
    # いちばん大きいかたまりは残す）を、まわりの半端な alpha ごと落とす（作物の葉の先・花びらの欠け）
    al2 = out[..., 3]
    opaque = al2 >= 128
    lab, n = ndi.label(opaque, structure=np.ones((3, 3)))
    dropped_specks = 0
    if n > 1:
        sizes = ndi.sum(opaque, lab, np.arange(1, n + 1))
        big = int(np.argmax(sizes)) + 1
        small_ids = [i + 1 for i, sz in enumerate(sizes) if sz < 200 and i + 1 != big]
        if small_ids:
            small = np.isin(lab, small_ids)
            ring = ndi.binary_dilation(small, iterations=3) & (al2 < 128) & ~ndi.binary_dilation(opaque & ~small,
                                                                                                 iterations=3)
            al2[small | ring] = 0
            dropped_specks = int(small.sum())
    out, _ = tidy_rgba(out)
    return out, int(far.sum()) + dropped_specks


def solid_thin(arr, n: int):
    """細い飾り（あずまやの鉄の唐草・手すり）を不透明にする: ChatGPT の透過では細い線が丸ごと alpha 200〜249 で来て、
    不透明（250 以上）の画素から離れるので、A7 の「影でない半端な alpha」に数えられ、trim_haze では線ごと消える。
    trim_haze が落とすもの（境目のなめらかさの幅より外の半端な alpha で、接地影でないもの）のうち、alpha n 以上だけを
    255 にする。n より薄い靄はそのまま（trim_haze で落とす）→ (整えた配列, 不透明にした画素の数)"""
    import numpy as np
    from scipy import ndimage as ndi
    al = arr[..., 3]
    b = obj_box(al)
    if b is None:
        return arr, 0
    oh = b[3] - b[1] + 1
    part = (al > NOISE_A) & (al < 250)
    far = part & (ndi.distance_transform_edt(al < 250) > max(2.5, oh * 0.005)) & ~shadow_mask(arr)
    hit = far & (al >= n)
    out = arr.copy()
    out[..., 3][hit] = 255
    return out, int(np.count_nonzero(hit))


def transparent_enough(arr) -> float:
    """縁の何割が地か。ChatGPT の透過は地に alpha 1〜4 が散るので、NOISE_A 以下を地と数える。
    == 0 で数えると透過で来た絵を「白い地」とみなし、黒い地ごと不透明にしてしまう"""
    import numpy as np
    al = arr[..., 3]
    ring = np.concatenate([al[0], al[-1], al[:, 0], al[:, -1]])
    return float((ring <= NOISE_A).mean())


def needs_cutout(arr) -> bool:
    """白い地で来た絵か（`cutout.py` で地を抜くか）。縁の 95% 以上が地なら透過で来た絵。煙・湯気が縁に掛かって縁の地が
    減っても、絵の中に地（alpha 8 以下）が 5% 以上あれば透過で来た絵とみなす（あやとのこと: 煙が上の縁に掛かり、縁の地が
    86% になって白い地の絵とみなされ、透けたところが黒い地のまま不透明になった。2026-12-09）"""
    import numpy as np
    return transparent_enough(arr) < 0.95 and float((np.asarray(arr)[..., 3] <= NOISE_A).mean()) < 0.05


def obj_box(al):
    import numpy as np
    ys, xs = np.nonzero(al >= SOLID)
    return (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())) if len(xs) else None


def shadow_mask(arr):
    """接地影の画素: 半端な alpha（地のざらつきより上・250 未満）で、不透明の物から境目のなめらかさの幅
    （背の 0.5%・最低 2.5px）より離れ、物の下 12% の帯から下にあるもの（A7 の「足もとの帯」と同じ場所）と、
    帯の影から半端な alpha のままつながって上へ伸びる、くすんだ寒色〜藤色の落ち影"""
    import numpy as np
    from scipy import ndimage as ndi
    al = arr[..., 3]
    b = obj_box(al)
    if b is None:
        return np.zeros(al.shape, bool)
    x0, y0, x1, y1 = b
    oh = y1 - y0 + 1
    part = (al > NOISE_A) & (al < 250)
    dist_in = ndi.distance_transform_edt(al < 250)
    foot = np.zeros(al.shape, bool)
    foot[max(0, y1 - round(oh * 0.12)):] = True
    far = part & (dist_in > max(2.5, oh * 0.005))
    base = far & foot
    # 帯の上へ伸びる落ち影: ChatGPT の影は右下へ斜めに落ち、帯（下 12%）の上まで続くことがある。帯の影から
    # 半端な alpha のままつながる、くすんだ寒色〜藤色（明度 0.85 以下・彩度 0.45 以下・青が赤より 10 段以上低くない）の
    # 画素も影とみなす。帯の中だけ塗り直すと、帯の境で影が横一文字に切れて見えた（2026-12-15 旧市街の家・香辛料の屋台。
    # A7 も帯の上の影を「影でない半端な alpha」と数えて落ちていた）。白い靄（明度 0.9 前後）と帯につながらない半端は入れない
    rgb = arr[..., :3].astype(float) / 255
    mx, mn = rgb.max(2), rgb.min(2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    cool = far & (mx <= 0.85) & (sat <= 0.45) & (rgb[..., 2] >= rgb[..., 0] - 10 / 255)
    if not base.any() or not (cool & ~foot).any():
        return base
    lab, _ = ndi.label(base | cool, structure=np.ones((3, 3)))
    keep = np.unique(lab[base])
    return base | (cool & np.isin(lab, keep[keep > 0]))


def recolor_shadow(arr):
    """**接地影を #4A5578 に塗り直し、濃い側（95% 点）を alpha 115（45%）にそろえる。** ぼかしの形（alpha の比）は残す。
    ChatGPT の透過の影は薄い藤色（#BCBED7・alpha の中央値 39）で来ることがあり、黄土の石畳の上で中央値 0.3 段しか
    暗くならない。島は家の下に影を描かない（scene.ts の影は人だけ）ので、そのままだと家が浮いて見える（独立確認 中-1）"""
    import numpy as np
    m = shadow_mask(arr)
    n = int(m.sum())
    if n < 50:
        return arr, {"px": n}
    al = arr[..., 3].astype(float)
    q = float(np.percentile(al[m], 95))
    f = SHADOW_A / max(q, 1.0)
    out = arr.copy()
    out[..., :3][m] = SHADOW_RGB
    out[..., 3][m] = np.clip(np.round(al[m] * f), 1, SHADOW_A).astype(np.uint8)
    return out, {"px": n, "q95_before": round(q), "scale": round(f, 3)}


def ochre_drop(arr, m=None) -> tuple[float, float, int]:
    """影の画素を黄土の石畳（#EDC76A）に重ねたとき、何段（0〜255 の輝度。Rec.709）暗くなるか → (中央値, 90% 点, 画素数)"""
    import numpy as np
    m = shadow_mask(arr) if m is None else m
    if not m.any():
        return 0.0, 0.0, 0
    w = np.array([0.2126, 0.7152, 0.0722])
    a = arr[..., 3][m].astype(float) / 255
    d = a * (float(np.dot(OCHRE, w)) - arr[..., :3][m].astype(float) @ w)
    return float(np.median(d)), float(np.percentile(d, 90)), int(m.sum())


def anchor_of(arr, rule: str) -> tuple[list[float], str]:
    """足元（目録 1-5）。F1/F2 は影を除いた物の下端の帯の左右のまん中。F3/F4 は下端と左右のまん中（目で確かめる）"""
    import numpy as np
    al = arr[..., 3]
    H, W = al.shape
    b = obj_box(al)
    if b is None:
        return [0.5, 1.0], "物が無い"
    x0, y0, x1, y1 = b
    if rule in ("F1", "F2"):
        band = max(2, round((y1 - y0) * (0.03 if rule == "F1" else 0.02)))
        ys, xs = np.nonzero(al[y1 - band:y1 + 1] >= SOLID)
        cx = (xs.min() + xs.max() + 1) / 2
        return [round(float(cx) / W, 3), round((y1 + 1) / H, 3)], ""
    if rule == "F5":
        return [round((x0 + x1 + 1) / 2 / W, 3), round((y0 + y1 + 1) / 2 / H, 3)], ""
    return [round((x0 + x1 + 1) / 2 / W, 3), round((y1 + 1) / H, 3)], f"{rule} は下端と左右のまん中で置いた（目で確かめる）"


#: 描き直しても残す目録の項目。state（名所の段）・provisional・face（人物の顔の箱。会話の顔の切り抜き `Talk.tsx` が読む。
#: 捨てると描き直した人物の会話に顔が出なくなる。2026-12-14 の取り込みで見つけた）
KEEP_ART = ("state", "provisional", "face")


def write_art(path: Path, entries: dict):
    art = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    for k, v in entries.items():
        keep = {x: art[k][x] for x in KEEP_ART if k in art and x in art[k]}
        # 統合が絵ごとに決めた縮尺（`k`。例: 銅像の橋は川の幅 150 に合わせて 0.0782）は、描き直しても**島の上の横幅**を保つ
        # ように焼いた横幅で割り直して残す。消すと仲間の既定（K_PLOT 0.17）に戻り、橋が川からはみ出す（2026-12-09 第5周）
        old = art.get(k) or {}
        if "k" in old and old.get("w") and v.get("w"):
            keep["k"] = round(old["k"] * old["w"] / v["w"], 5)
        art[k] = {**v, **keep}
    path.write_text(json.dumps(dict(sorted(art.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def bake(spec, cat, root, work, only=None, concept_out: Path | None = None) -> int:
    import numpy as np
    from PIL import Image
    drawn = read_drawn(spec)
    urls = json.loads((work / "urls.json").read_text(encoding="utf-8")) if (work / "urls.json").is_file() else {}
    jobs_p = work / "jobs.json"
    sent = {j["id"]: [Path(f).name for f in j.get("files") or []]
            for j in (json.loads(jobs_p.read_text(encoding="utf-8")) if jobs_p.is_file() else [])}
    art_entries, n = {}, 0
    for s in slots(spec, cat, root, work):
        if only and s["key"] not in only and s["id"] not in only:
            continue
        p = raw_of(work, s["id"])
        if p is None:
            continue
        a = s["asset"]
        prev = drawn.get(s["key"], {})
        same = prev.get("job") == s["id"]
        # 参照は「描いたときに送ったもの」を残す。焼き直しで組み直すと、送っていない名前に書き換わる
        refs = sent.get(s["id"]) or (prev.get("refs") if same and "refs" in prev else [Path(r).name for _, r in s["files"]])
        rec = {"job": s["id"], "v": s["v"], "prompt_sha": s["sha"], "url": urls.get(s["id"]) or prev.get("url"),
               "drawn": prev.get("drawn") if same else time.strftime("%Y-%m-%d"),
               "step": s["step"], "thread": s["thread"], "refs": refs}
        if s.get("why"):
            rec["why"] = s["why"]
        if a.get("anchorRule") == "none" and a.get("group") == "concept":
            im = Image.open(p).convert("RGB")
            dst = concept_out or (work / f"{s['key']}.png")
            im.save(dst)
            small = im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS)
            jpg = dst.with_name(f"{s['key']}-1200.jpg")
            small.save(jpg, "JPEG", quality=88, optimize=True, progressive=True)
            # 作業箱の中の名前だけを控える（絶対パスを控えると、ほかの作業箱で読めない）
            rec.update({"file": dst.name if dst.parent == work else str(dst), "small": jpg.name if jpg.parent == work else str(jpg),
                        "where": "作業箱（--work）", "size": [im.width, im.height]})
            drawn[s["key"]] = rec
            print(f"{s['key']}: 設定画 {im.width}x{im.height} → {dst}・{jpg.name}（島に置かない。art.json に入れない）")
            n += 1
            continue
        im = Image.open(p)
        arr = np.asarray(im.convert("RGBA")).copy()
        cut = needs_cutout(arr)
        if cut:
            sys.path.insert(0, str(HERE))
            from cutout import cut as cutout_cut
            arr = cutout_cut(np.asarray(im.convert("RGB")).astype(float))
        else:
            arr[..., 3][arr[..., 3] <= NOISE_A] = 0   # 透過で来た絵の地のざらつき（見えない）を消す
        arr, dropped = tidy_rgba(arr)
        it = spec.get("items", {}).get(s["key"], {})
        if it.get("solid_thin"):
            # 細い鉄の飾りが丸ごと半端な alpha で来た絵（2026-12-15 第3便 あずまや A7 0.27%）: その線を不透明に。trim_haze より先
            arr, rec["thin_solid"] = solid_thin(arr, int(it["solid_thin"]))
        if it.get("trim_haze"):
            # 切り抜きの縁の外に残った靄（ChatGPT が透過の絵の縁に付ける alpha 1〜20 の光の輪）を落とす。境目のなめらかさの幅
            # （A7 と同じ tol）より外の半端な alpha だけで、接地影は残す（2026-12-09 第5周 売店の棚の帯 A7 3.9%）
            arr, rec["haze_dropped"] = trim_haze(arr)
        if a.get("bakeAs") in FLAT_BAKES or a.get("bakeAs") == "overlay":
            # 料理は手に持たせ・板に並べるので床の影を付けない（391a284 の決め）。来た影は消して切り抜き直す。
            # 持ち物の札（bakeAs item: レアアイテム・作物。2026-12-09）も同じ
            m = shadow_mask(arr)
            arr[..., 3][m] = 0
            arr, _ = tidy_rgba(arr)
            shade = {"px": int(m.sum()), "dropped": True}
        else:
            arr, shade = recolor_shadow(arr)
        tidy_dir = work / "tidy"
        tidy_dir.mkdir(parents=True, exist_ok=True)
        Image.fromarray(arr, "RGBA").save(tidy_dir / f"{s['key']}.png", optimize=True)
        b = obj_box(arr[..., 3])
        obj_h = b[3] - b[1] + 1
        need = need_px(a)
        if a.get("bakeAs") == "overlay":
            # 区画の土の上に重ねる作物（決定の記録 0066 表3）: 下の絵（overlayOn）と同じ縦横の透明な地に、土の箱
            # （overlayBox。下の絵に対する割合）へ収まるよう縮めて、左右のまん中・根元を箱の下に合わせて置く。足元も下の絵と同じ
            base_a = asset_map(cat)[a["overlayOn"]]
            base_p = root / "site/public" / base_a["file"].lstrip("/")
            bw, bh = Image.open(base_p).size
            fx0, fy0, fx1, fy1 = a["overlayBox"]
            bx0, by0, bx1, by1 = fx0 * bw, fy0 * bh, fx1 * bw, fy1 * bh
            ob = Image.fromarray(arr, "RGBA").crop((b[0], b[1], b[2] + 1, b[3] + 1))
            scale = min(1.0, (bx1 - bx0) / ob.width, (by1 - by0) / ob.height)
            ob = ob.convert("RGBa").resize((max(1, round(ob.width * scale)), max(1, round(ob.height * scale))),
                                           Image.LANCZOS).convert("RGBA")
            canvas = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
            canvas.alpha_composite(ob, (round((bx0 + bx1) / 2 - ob.width / 2), round(by1 - ob.height)))
            t2 = np.asarray(canvas).copy()
            t2[..., 3][t2[..., 3] >= 250] = 255
            t2[..., 3][t2[..., 3] <= NOISE_A] = 0
            t2[..., :3][t2[..., 3] == 0] = 0
            if it.get("alpha_step"):     # 下の alpha_step と同じ（境目の半端な alpha を丸める）
                st_ = int(it["alpha_step"])
                m = (t2[..., 3] > 0) & (t2[..., 3] < 250)
                t2[..., 3][m] = np.clip(np.round(t2[..., 3][m].astype(float) / st_) * st_, NOISE_A + 1, 249).astype(np.uint8)
                rec["alpha_step"] = st_
            dst = root / "site/public" / a["file"].lstrip("/")
            dst.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(t2, "RGBA").save(dst, "WEBP", quality=85, method=6)
            base_e = json.loads((root / spec.get("art", "site/public/game/art.json")).read_text(encoding="utf-8")) \
                .get(a["overlayOn"], {})
            anchor = base_e.get("anchor") or anchor_of(np.asarray(Image.open(base_p).convert("RGBA")), "F1")[0]
            entry = {"src": a["file"], "w": bw, "h": bh, "anchor": anchor}
            for mk in a.get("manifestKeys") or [s["key"]]:
                art_entries[mk] = entry
            rec.update({"file": a["file"], "w": bw, "h": bh, "anchor": anchor, "cutout": cut, "specks_dropped": dropped,
                        "obj_h_raw": obj_h, "need_h": round(need, 1), "scale": round(scale, 4),
                        "bytes": dst.stat().st_size, "shadow": shade, "overlay": {"on": a["overlayOn"],
                                                                                 "box": a["overlayBox"]}})
            drawn[s["key"]] = rec
            print(f"{s['key']}: 重ねる絵 {ob.width}x{ob.height} を {a['overlayOn']}（{bw}x{bh}）の土の箱に置いた・"
                  f"{dst.stat().st_size / 1024:.1f}KB")
            n += 1
            continue
        scale = min(1.0, need / obj_h)
        pp = ppu_of(spec, a)
        if pp:
            # 建物は1単位 ppu px（G-130）にそろえる。ChatGPT の絵で足りなければ AI で拡大する（upscale.py。17.1 と同じ型）
            scale = pp[0] * pp[1] / obj_h
        if a.get("bakeAs") in FLAT_BAKES:
            # 料理は横 512px にそろえる（いまの13品・dish-128 の元の決め。板・図鑑で並べたときに大きさが揃う）。
            # 持ち物の札は目録の bakeWidth（360・320）
            scale = min(1.0, a.get("bakeWidth", 512) / arr.shape[1])
        timg = Image.fromarray(arr, "RGBA")
        if scale > 1.0:
            up = UPSCALE
            if up is None:
                sys.path.insert(0, str(HERE))
                import upscale as up_mod
                up = up_mod.upscale
                rec["upscaled"] = {"by": up_mod.NAME}
            else:
                rec["upscaled"] = {"by": getattr(up, "NAME", "（差し替えた拡大）")}
            print(f"{s['key']}: AI で ×{scale:.2f} に拡大する（1単位 {pp[0]:g}px・背 {pp[1]:g}）…", flush=True)
            timg = Image.fromarray(up(arr, scale), "RGBA")
        elif scale < 1.0:
            timg = timg.convert("RGBa").resize((max(1, round(timg.width * scale)), max(1, round(timg.height * scale))),
                                               Image.LANCZOS).convert("RGBA")
            t2 = np.asarray(timg).copy()
            t2[..., 3][t2[..., 3] >= 250] = 255
            t2[..., 3][t2[..., 3] <= NOISE_A] = 0   # 縮めた波打ちで地に出る alpha 1〜2 の粒
            timg = Image.fromarray(t2, "RGBA")
        if it.get("alpha_step"):
            # 半端な alpha（接地影と境目のなめらかさ）を step 段ごとに丸める。色の q85 はそのまま、透過の層の容量だけ減る。
            # 4 段なら濃さの違いは 0.8% 以内で目に見えない。影だけを丸めると 66.8KB で足りなかった
            # （2026-12-09 第5周 銅像の橋 A12 68.7KB ＞ 65.9KB）
            t3 = np.asarray(timg).copy()
            m = (t3[..., 3] > 0) & (t3[..., 3] < 250)
            st_ = int(it["alpha_step"])
            t3[..., 3][m] = np.clip(np.round(t3[..., 3][m].astype(float) / st_) * st_, NOISE_A + 1, 249).astype(np.uint8)
            timg = Image.fromarray(t3, "RGBA")
            rec["alpha_step"] = st_
        dst = root / "site/public" / a["file"].lstrip("/")
        dst.parent.mkdir(parents=True, exist_ok=True)
        q = PPU_Q[0]
        timg.save(dst, "WEBP", quality=q, method=6)
        while pp and dst.stat().st_size > PPU_MAX_BYTES and q - PPU_Q[2] >= PPU_Q[1]:
            q -= PPU_Q[2]
            timg.save(dst, "WEBP", quality=q, method=6)
        back = np.asarray(Image.open(dst).convert("RGBA"))
        anchor, note = anchor_of(back, a.get("anchorRule", "F1"))
        entry = {"src": a["file"], "w": int(back.shape[1]), "h": int(back.shape[0]), "anchor": anchor}
        for mk in a.get("manifestKeys") or [s["key"]]:
            art_entries[mk] = entry
        rec.update({"file": a["file"], "w": entry["w"], "h": entry["h"], "anchor": anchor, "cutout": cut,
                    "specks_dropped": dropped, "obj_h_raw": obj_h, "need_h": round(need, 1), "scale": round(scale, 4),
                    "bytes": dst.stat().st_size, "shadow": shade})
        if pp:
            bb = obj_box(back[..., 3])
            rec["ppu"] = {"px_per_unit": pp[0], "h": pp[1], "obj_h": int(bb[3] - bb[1] + 1), "q": q}
            if "upscaled" in rec:
                rec["upscaled"].update({"x": round(scale, 3), "obj_h": rec["ppu"]["obj_h"]})
        drawn[s["key"]] = rec
        print(f"{s['key']}: 物の背 {obj_h}px（要 {need:.0f}px）×{scale:.3f} → {entry['w']}x{entry['h']}・"
              f"{dst.stat().st_size / 1024:.1f}KB・足元 {anchor}{'・白い地を抜いた' if cut else ''}"
              + (f"・影 {shade['px']}px を消した（料理）" if shade.get("dropped") else
                 f"・影 {shade['px']}px を #4A5578 に（濃さ ×{shade['scale']}）" if "scale" in shade else "・塗り直す影が無い")
              + (f"・{note}" if note else ""))
        n += 1
    if art_entries:
        write_art(root / spec.get("art", "site/public/game/art.json"), art_entries)
    if n:
        write_drawn(spec, drawn)
    else:
        print("焼くものが無い（持ち帰った絵が作業箱に無い）")
    return 0 if n else 2


# ---------------------------------------------------------------- 測る（目録 7章）

def sprite_audit() -> dict:
    """`tools/sprites/audit.py` の measure と LIMITS（A8 の物差し）。あの道具は読み込むと全部の絵を測り始める
    （頭の外で main() を呼ぶ）ので、最後の呼び出しを外して読む"""
    path = ROOT / "tools/sprites/audit.py"
    src = re.sub(r"\nmain\(\)\s*$", "\n", path.read_text(encoding="utf-8"))
    ns = {"__name__": "sprite_audit", "__file__": str(path)}
    exec(compile(src, str(path), "exec"), ns)  # noqa: S102 — リポジトリの道具
    return ns


def measure(tidy, need: float, est: int | None, webp_bytes: int | None, final_h: int | None = None) -> dict:
    """tidy 済みの RGBA 配列（縮める前）を測る。合否は A ごとに (通ったか, 数の説明)。
    `final_h` は1単位 ppu px に焼いた物の背（AI で拡大した建物。A1 はこちらで見る）"""
    import numpy as np
    from scipy import ndimage as ndi
    a = tidy.astype(float)
    al = tidy[..., 3]
    rgb = a[..., :3] / 255
    mx, mn = rgb.max(2), rgb.min(2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    val = mx
    solid = al >= SOLID
    x0, y0, x1, y1 = obj_box(al)
    oh, ow = y1 - y0 + 1, x1 - x0 + 1
    r = {}
    # A1 密度
    r["A1"] = (max(oh, final_h or 0) >= need - 0.5,
               f"物の背 {oh}px" + (f"（焼いた背 {final_h}px）" if final_h else "") + f" / 要 {need:.0f}px")
    # A6 雪: 物の上 45% の帯で白い画素（明度 92 以上・彩度 8 以下）が不透明の 50% 以下
    top = solid.copy()
    top[y0 + round(oh * 0.45):] = False
    white = (val >= 0.92) & (sat <= 0.08)
    wr = float((white & top).sum() / max(1, top.sum()))
    r["A6"] = (wr <= 0.5, f"上45%の白 {wr * 100:.1f}%")
    # A7 透過: 影でも境目でもない半端な alpha・境目だけの白い縁・穴・離れた粒
    dist_in = ndi.distance_transform_edt(al < 250)          # 不透明の画素からの距離
    part = (al > 0) & (al < 250)
    # 接地影 = 青みの暗い半透明か、足もとの帯（物の下 12% から下）の半透明。ChatGPT が透過で返す影は
    # 薄い藤色（明度 0.7 前後）で色では拾えないので、場所でも拾う
    foot = np.zeros_like(part)
    foot[y1 - round(oh * 0.12):] = True
    shadowish = part & (((val < 0.62) & (a[..., 2] >= a[..., 0])) | foot | shadow_mask(tidy))
    # 境目のなめらかさの幅は解像度に比例する（背 1200px 前後の透過で 3〜6px）。それより外の半端な alpha が靄
    tol = max(2.5, oh * 0.005)
    stray = int((part & ~shadowish & (dist_in > tol)).sum())
    opaque = al >= 128
    edge = opaque & (ndi.distance_transform_edt(opaque) <= 1.5)
    inner = ndi.binary_erosion(opaque, iterations=3)
    whiteish = (mn >= 0.86) & ((mx - mn) <= 0.10)
    # 境目だけが白い（3px 内側は白くない）画素 = にじんだ白い縁。雪の帽子は内側も白いので数えない
    inward_white = ndi.maximum_filter((whiteish & inner).astype(np.uint8), size=7) > 0
    halo = int((edge & whiteish & ~inward_white).sum())
    halo_r = halo / max(1, int(edge.sum()))
    bg = al == 0
    lab, nlab = ndi.label(bg)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    sizes = ndi.sum(bg, lab, np.arange(1, nlab + 1)) if nlab else []
    holes = [int(sz) for i, sz in enumerate(sizes, 1) if i not in border and sz >= 20]
    flab, fn = ndi.label(opaque, structure=np.ones((3, 3)))
    fsz = sorted((int(x) for x in ndi.sum(opaque, flab, np.arange(1, fn + 1))), reverse=True) if fn else []
    specks = [x for x in fsz[1:] if x < 200]
    stray_r = stray / max(1, int(solid.sum()))
    r["A7"] = (stray_r <= 0.002 and halo_r <= 0.01 and not specks,
               f"影でない半端な alpha {stray}px（物の {stray_r * 100:.2f}%。湯気・煙なら目で見る）・"
               f"白い縁 {halo}/{int(edge.sum())}（{halo_r * 100:.2f}%）・穴 {len(holes)}（{sum(holes)}px。目で見る）・"
               f"離れた粒 {len(specks)}")
    # A8 線と影（tools/sprites/audit.py の measure と LIMITS）＋影の向き
    au = sprite_audit()
    import tempfile
    from PIL import Image
    with tempfile.NamedTemporaryFile(suffix=".png") as f:
        Image.fromarray(tidy, "RGBA").save(f.name)
        m = au["measure"](f.name)
    bad = [au["LIMITS"][k][0] for k in ("rim", "dark", "sat", "shadow") if au["LIMITS"][k][1](m)]
    sh = (al >= 12) & (al < 120)
    if sh.sum() > 50:
        sy, sx = np.nonzero(sh)
        fx = (x0 + x1) / 2
        dx = float(sx.mean() - fx)
        col = a[..., :3][sh & (al >= 50)].mean(0) if (sh & (al >= 50)).any() else a[..., :3][sh].mean(0)
        sdir = f"影の重心 {dx:+.0f}px（右が +）・色 #{''.join(f'{int(c):02X}' for c in col)}"
        if dx <= 0:
            bad.append("影が右下に無い")
    else:
        sdir = "影の画素がほぼ無い"
        bad.append("影が無い")
    # 黄土の石畳の上で影が何段暗くするか。audit の「影」は alpha 12〜120 の画素を数えるだけで、輪郭のぼかしも
    # 薄い藤色の光の輪も数える（独立確認 中-1: 影 17.5 で通ったが、黄土の上では中央値 0.3 段しか暗くならなかった）
    dmed, d90, dn = ochre_drop(tidy)
    if dn and (d90 < DROP_Q90 or dmed < DROP_MED):
        bad.append("影が黄土の上で沈まない")
    r["A8"] = (not bad, f"縁差 {m['rim']:.3f}・暗5% {m['dark']:.2f}・彩度 {m['sat']:.2f}・影 {m['shadow']:.1f}・{sdir}・"
               f"黄土の上で 中央値 {dmed:.1f} 段・90%点 {d90:.1f} 段暗く（線 {DROP_MED:.0f}・{DROP_Q90:.0f}。{dn}px）"
               + (f"・外れ: {'/'.join(bad)}" if bad else ""))
    # A9 足元の線の傾き（左右の半分ずつ。斜め45°なら V の字で両方が傾く）
    bot = np.full(al.shape[1], -1)
    cols = np.nonzero(solid.any(0))[0]
    for x in cols:
        bot[x] = np.nonzero(solid[:, x])[0].max()
    xs = np.arange(x0 + round(ow * 0.1), x1 - round(ow * 0.1) + 1)
    xs = xs[bot[xs] >= 0]

    def slope(xx):
        if len(xx) < 4:
            return 0.0
        yy = bot[xx]
        # 下端より上へ大きく外れる列（物の前の小物の切れ目・アーチ）は外す: 下の包みだけで当てる。
        # 下から 40% 点だけでは、アーチが半分を超える橋でアーチの肩（下端から 30〜110px 上の斜めの縁）が残り、
        # 地に着いた橋脚が 955・949・948・954px（0.3°）で水平でも 左 −2.6°・右 +3.1° と出た（2026-12-09 第5周 銅像の橋）。
        # そこで、半分の中でいちばん下の行から物の背の 3% 以内の列（地に着く包み）が半分の幅の半分以上にわたるとき
        # （橋脚の並ぶ橋のように、長い足元の線で立つ物）だけ、その列で当てる。まっすぐ傾いた下端・V の字は、残った列も
        # 同じ線の上なので傾きは変わらない（線は 3° のまま）。包みが狭い（車輪・小さな脚）ときは前の当て方のまま
        # （全51品で比べ、合否が変わったのは銅像の橋だけ）
        keep = yy >= np.percentile(yy, 40)
        env = keep & (yy >= yy.max() - max(4.0, oh * 0.03))
        if env.sum() >= 4 and xx[env].max() - xx[env].min() >= 0.5 * (xx.max() - xx.min()):
            keep = env
        p = np.polyfit(xx[keep], yy[keep], 1)
        return math.degrees(math.atan(p[0]))
    mid = (x0 + x1) / 2
    la_, ra_ = slope(xs[xs < mid]), slope(xs[xs >= mid])
    a9 = abs(la_) <= 3 and abs(ra_) <= 3
    a9t = f"足元の線 左 {la_:+.1f}°・右 {ra_:+.1f}°（戸口の向きは目で見る）"
    if not a9 and len(xs) >= 8:
        # 車輪・脚で立つ物: 半分ずつの線は車輪と車輪のあいだの車体の下で ∧ に折れて落ちる（2026-12-15 市バス
        # 左 −9.5°・右 +4.7°。路線バスと小型バスも同じ形で落ちていた）。左右の外側 40% でいちばん下の点
        # （地に着く車輪・脚）どうしを結ぶ線が 3° 以内で、そのあいだにその線より下へ出る列が無いときだけ通す。
        # 斜め45°の V の字はまん中の角が線より下へ出るので落ちたまま、まっすぐ傾いた下端は線そのものが傾くので落ちたまま
        span = xs.max() - xs.min()
        lx, rx = xs[xs <= xs.min() + span * 0.4], xs[xs >= xs.max() - span * 0.4]
        xl, xr = lx[np.argmax(bot[lx])], rx[np.argmax(bot[rx])]
        yl, yr = float(bot[xl]), float(bot[xr])
        if xr > xl:
            ca = math.degrees(math.atan((yr - yl) / (xr - xl)))
            inner = xs[(xs > xl) & (xs < xr)]
            below = float((bot[inner] - (yl + (inner - xl) * (yr - yl) / (xr - xl))).max()) if len(inner) else 0.0
            if abs(ca) <= 3 and below <= max(4.0, oh * 0.03):
                a9 = True
                a9t += f"・車輪と脚の接地の線 {ca:+.1f}°（あいだに線より下の列なし）で通す"
    r["A9"] = (a9, a9t)
    # A11 台なし・足もとの雪の縁は物の背の 6% 以下
    rim_rows = 0
    # 雪は白から青みの影の雪（#B9C5DF・彩度 0.12〜0.17）まで。明るく（いちばん暗い成分 0.70 以上）・色の幅 0.20 以下・
    # 冷たい（青 ≥ 赤）。「彩度 0.12 以下」だけで数えると足もとの青い雪を拾わず、下から4行で打ち切って 0px と出た
    # （独立確認 中-2）。温かい白（石灰の壁 #F4EEE2）は雪に数えない
    snow = (mn >= 0.70) & ((mx - mn) <= 0.20) & (rgb[..., 2] >= rgb[..., 0] - 0.02)
    for y in range(y1, y0 + round(oh * 0.7), -1):
        row = solid[y]
        if row.sum() == 0:
            continue
        if (snow[y] & row).sum() / row.sum() >= 0.5:
            rim_rows += 1
        elif rim_rows or y < y1 - 3:
            break
    rim_r = rim_rows / oh
    # 芝・地面の板: 緑が勝つ（色相 70〜160°）画素。緑の色相は (B − R) / (最大 − 最小) × 60 + 120
    rr, gg, bb = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    hue = np.where((mx == gg) & (mx > mn), 60 * (bb - rr) / np.maximum(mx - mn, 1e-6) + 120, -1)
    grass = solid & (hue >= 70) & (hue <= 160) & (sat >= 0.3) & (val >= 0.3)
    base = solid.copy()
    base[:y1 - round(oh * 0.12)] = False
    gr = float((grass & base).sum() / max(1, base.sum()))
    r["A11"] = (rim_r <= 0.06 and gr <= 0.05, f"足もとの雪の縁 {rim_rows}px（背の {rim_r * 100:.1f}%）・下12%の芝色 {gr * 100:.1f}%")
    if est:
        r["A12"] = (webp_bytes is not None and webp_bytes <= est * 1.5,
                    f"webp {webp_bytes / 1024:.1f}KB / 見込み {est / 1024:.1f}KB ×1.5 = {est * 1.5 / 1024:.1f}KB")
    return r


def sheet(work: Path, items: list[tuple[str, Path]], out: Path):
    """紺 #282840 と緑 #66CC66 の上に、縮めた全体（背 420px）と境目の4倍（上と左右の縁）を並べた1枚"""
    import numpy as np
    from PIL import Image, ImageDraw
    rows = []
    for key, p in items:
        im = Image.open(p).convert("RGBA")
        al = np.asarray(im)[..., 3]
        x0, y0, x1, y1 = obj_box(al)
        small = im.convert("RGBa").resize((round(im.width * 420 / im.height), 420), Image.LANCZOS).convert("RGBA")
        cx = (x0 + x1) // 2
        # 境目の4倍: 物の上の縁（屋根の雪）・左の縁・右の縁から 96px 角
        ys = np.nonzero(al[:, cx] >= SOLID)[0]
        top = (cx - 48, int(ys.min()) - 48)
        mid_y = (y0 + y1) // 2
        left = (int(np.nonzero(al[mid_y] >= SOLID)[0].min()) - 48, mid_y - 48)
        right = (int(np.nonzero(al[mid_y] >= SOLID)[0].max()) - 48, mid_y - 48)
        crops = [im.crop((x, y, x + 96, y + 96)).resize((384, 384), Image.NEAREST) for x, y in (top, left, right)]
        for col in (NAVY, GREEN):
            w = small.width + 3 * 384 + 5 * 12
            row = Image.new("RGBA", (w, 420 + 24), col + (255,))
            row.alpha_composite(small, (12, 12))
            x = small.width + 24
            for c in crops:
                row.alpha_composite(c, (x, 30))
                x += 384 + 12
            ImageDraw.Draw(row).text((14, 2), f"{key}  {'#282840' if col == NAVY else '#66CC66'}", fill=(255, 255, 255, 255))
            rows.append((row, col))
    W = max(r.width for r, _ in rows)
    sh = Image.new("RGB", (W, sum(r.height for r, _ in rows)), (255, 255, 255))
    y = 0
    for r, col in rows:
        sh.paste(col, (0, y, W, y + r.height))      # 幅の狭い行も右端まで同じ地で埋める
        sh.paste(r.convert("RGB"), (0, y))
        y += r.height
    sh.save(out)
    return out


def check(spec, cat, root, work, only=None) -> int:
    import numpy as np
    from PIL import Image
    drawn = read_drawn(spec)
    am = asset_map(cat)
    items, bad, seen = [], 0, 0
    for key, e in drawn.items():
        if only and key not in only and e.get("job") not in only:
            continue
        a = am.get(key)
        if not a or a.get("group") == "concept":
            continue
        tp = work / "tidy" / f"{key}.png"
        if not tp.is_file():
            continue
        seen += 1
        tidy = np.asarray(Image.open(tp).convert("RGBA"))
        r = measure(tidy, need_px(a), a.get("estWebpBytes"), e.get("bytes"), (e.get("ppu") or {}).get("obj_h"))
        print(f"{key}（{e['job']}・{e.get('w')}x{e.get('h')}）")
        for k in sorted(r, key=lambda x: int(x[1:])):
            if k in a.get("checks", []):
                ok, why = r[k]
                bad += 0 if ok else 1
                print(f"  {k} {'通' if ok else '落'}  {why}")
        e["checks"] = {k: {"ok": bool(v[0]), "value": v[1]} for k, v in r.items() if k in a.get("checks", [])}
        items.append((key, tp))
    if not seen:
        print("測るものが無い（bake がまだ）")
        return 2
    write_drawn(spec, drawn)
    out = sheet(work, items, work / "compare-navy-green.png")
    print(f"見比べ: {out}（紺と緑の上。縮めた全体と境目の4倍）。A4・A5・A9 の戸口は目で見る")
    return 1 if bad else 0


# ---------------------------------------------------------------- 並べて測る（A2・A3）と、全部の見比べ

def lineup_keys(cat: dict) -> tuple[list[str], list[list[str]]]:
    """A2 は街の9軒・レシピ屋・名所の建った7つ（と、同じ街に建つ着せ替えの家）。A3 は街の9軒とレシピ屋
    （2026-12-08 運営の決定。レシピ屋も広場の並びで家と取り違えるので色で分ける）。
    目録が `lineup`（`{"A2": [鍵…], "A3": [[鍵…], [鍵…]]}`）を持つときはそれに従う。A3 は組ごとに、組の中だけで比べる
    （Ver.4 の街: 一般住宅どうし・施設どうし）。A2 の `art:<鍵>` は島にもう在る絵（配信の入口の時計塔と塔を比べる）"""
    if cat.get("lineup"):
        lu = cat["lineup"]
        return list(lu.get("A2", [])), [list(g_) for g_ in lu.get("A3", [])]
    a2 = [a["key"] for a in cat["assets"]
          if a.get("group") in ("house", "plot-built") or a["key"] in ("recipe-shop", "wardrobe-house")]
    a3 = [a["key"] for a in cat["assets"] if a.get("group") == "house" or a["key"] == "recipe-shop"]
    return a2, [a3]


def obj_png(work: Path | None, root: Path, a: dict) -> Path | None:
    """縮める前の整えた絵（作業箱の tidy）。無ければ焼いた webp"""
    t = work / "tidy" / f"{a['key']}.png" if work else None
    if t and t.is_file():
        return t
    p = root / "site/public" / a.get("file", "").lstrip("/")
    return p if a.get("file", "").startswith("/") and p.is_file() else None


def crop_obj(arr):
    x0, y0, x1, y1 = obj_box(arr[..., 3])
    return arr[y0:y1 + 1, x0:x1 + 1]


def silhouette(arr, H: int):
    """影を除いた物（alpha 200 以上）の形を背 H px にそろえる"""
    import numpy as np
    from PIL import Image
    c = (crop_obj(arr)[..., 3] >= SOLID).astype(np.uint8) * 255
    w = max(1, round(c.shape[1] * H / c.shape[0]))
    return np.asarray(Image.fromarray(c).resize((w, H), Image.BILINEAR)) >= 128


def iou(a, b) -> float:
    """同じ背の影絵を、下をそろえ左右のまん中で重ねたときの重なり"""
    import numpy as np
    W = max(a.shape[1], b.shape[1])

    def pad(s):
        o = np.zeros((s.shape[0], W), bool)
        left = (W - s.shape[1]) // 2
        o[:, left:left + s.shape[1]] = s
        return o
    A, B = pad(a), pad(b)
    return float((A & B).sum() / max(1, (A | B).sum()))


def to_lab(rgb):
    """sRGB（0〜1）→ CIE Lab（D65）"""
    import numpy as np
    rgb = np.asarray(rgb, float)
    c = np.where(rgb > 0.04045, ((rgb + 0.055) / 1.055) ** 2.4, rgb / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def de2000(l1, l2) -> float:
    """CIEDE2000（Sharma 2005 の式のまま）"""
    L1, a1, b1 = (float(x) for x in l1)
    L2, a2, b2 = (float(x) for x in l2)
    C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2)
    Cb7 = ((C1 + C2) / 2) ** 7
    G = 0.5 * (1 - math.sqrt(Cb7 / (Cb7 + 25 ** 7)))
    a1p, a2p = (1 + G) * a1, (1 + G) * a2
    C1p, C2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360
    h2p = math.degrees(math.atan2(b2, a2p)) % 360
    dLp, dCp = L2 - L1, C2p - C1p
    if C1p * C2p == 0:
        dhp = 0.0
    else:
        dhp = h2p - h1p
        dhp = dhp - 360 if dhp > 180 else dhp + 360 if dhp < -180 else dhp
    dHp = 2 * math.sqrt(C1p * C2p) * math.sin(math.radians(dhp / 2))
    Lbp, Cbp = (L1 + L2) / 2, (C1p + C2p) / 2
    if C1p * C2p == 0:
        hbp = h1p + h2p
    elif abs(h1p - h2p) <= 180:
        hbp = (h1p + h2p) / 2
    else:
        hbp = (h1p + h2p + 360) / 2 if h1p + h2p < 360 else (h1p + h2p - 360) / 2
    T = (1 - 0.17 * math.cos(math.radians(hbp - 30)) + 0.24 * math.cos(math.radians(2 * hbp))
         + 0.32 * math.cos(math.radians(3 * hbp + 6)) - 0.20 * math.cos(math.radians(4 * hbp - 63)))
    dth = 30 * math.exp(-(((hbp - 275) / 25) ** 2))
    Rc = 2 * math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7))
    Sl = 1 + 0.015 * (Lbp - 50) ** 2 / math.sqrt(20 + (Lbp - 50) ** 2)
    Sc, Sh = 1 + 0.045 * Cbp, 1 + 0.015 * Cbp * T
    Rt = -math.sin(math.radians(2 * dth)) * Rc
    return math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh))


def small_colors(arr, H: int = 24) -> dict:
    """背 H px に縮めた物の平均色（Lab）: 全体・上 45%（屋根）・下 55%（壁）"""
    import numpy as np
    from PIL import Image
    c = crop_obj(arr)
    w = max(1, round(c.shape[1] * H / c.shape[0]))
    s = np.asarray(Image.fromarray(c, "RGBA").convert("RGBa").resize((w, H), Image.LANCZOS).convert("RGBA")).astype(float)
    op = s[..., 3] >= 128
    cut = round(H * 0.45)
    out = {}
    for name, rows in (("all", slice(0, H)), ("roof", slice(0, cut)), ("wall", slice(cut, H))):
        m = np.zeros(op.shape, bool)
        m[rows] = True
        m &= op
        out[name] = to_lab(s[..., :3][m].mean(0) / 255) if m.any() else None
    return out


def lineup(spec, cat, root, work, out_dir: Path | None = None) -> int:
    """A2（背 40px 白黒・影絵の重なり IoU 0.80 以下）と A3（背 24px・平均色の ΔE2000 10 以上）を、そろっている品で測る。
    背 40px の白黒の1列（`bw40-lineup.png` と 3倍の `bw40-lineup-x3.png`）を作業箱に焼く"""
    import numpy as np
    from PIL import Image, ImageDraw
    am = asset_map(cat)
    a2, a3groups = lineup_keys(cat)
    arrs = {}
    done = {k for k, e in read_drawn(spec).items() if e.get("job")}
    artj = root / spec.get("art", "site/public/game/art.json")
    art_rows = json.loads(artj.read_text(encoding="utf-8")) if artj.is_file() else {}
    for k in dict.fromkeys(a2 + [k for g_ in a3groups for k in g_]):
        if k.startswith("art:"):   # 島にもう在る絵（比べる相手。この道具で描いたものでなくてよい）
            e = art_rows.get(k[4:]) or {}
            src = (e.get("md") or {}).get("src") or e.get("src")
            p = root / "site/public" / (src or "").lstrip("/")
            if src and p.is_file():
                arrs[k] = np.asarray(Image.open(p).convert("RGBA"))
            continue
        if k not in done or k not in am:          # この道具で描いた品だけ（前の描き方の webp を混ぜない）
            continue
        p = obj_png(work, root, am[k])
        if p is not None:
            arrs[k] = np.asarray(Image.open(p).convert("RGBA"))
    have2 = [k for k in a2 if k in arrs]
    have3g = [[k for k in g_ if k in arrs] for g_ in a3groups]
    have3 = [k for g_ in have3g for k in g_]
    if len(have2) < 2:
        print("並べる品が2つ無い")
        return 2
    drawn = read_drawn(spec)
    bad = 0
    # A2
    sil = {k: silhouette(arrs[k], 200) for k in have2}
    worst: dict[str, tuple[float, str]] = {}
    pairs = []
    for i, x in enumerate(have2):
        for y in have2[i + 1:]:
            v = iou(sil[x], sil[y])
            pairs.append((v, x, y))
            for p, q in ((x, y), (y, x)):
                if v > worst.get(p, (-1, ""))[0]:
                    worst[p] = (v, q)
    pairs.sort(reverse=True)
    over = [p for p in pairs if p[0] > 0.80]
    bad += len(over)
    print(f"A2 影絵の重なり（背 200px でそろえて重ねる。線 0.80 以下）: {len(have2)}品・{len(pairs)}組・"
          f"越えた {len(over)}組・いちばん重なる {pairs[0][0]:.3f}（{pairs[0][1]} × {pairs[0][2]}）")
    for v, x, y in over:
        print(f"  落 {v:.3f}  {x} × {y}")
    for v, x, y in pairs[len(over):len(over) + 3]:
        print(f"  （次点 {v:.3f}  {x} × {y}）")
    # A3
    a3pairs = []
    if any(len(g_) >= 2 for g_ in have3g):
        col = {k: small_colors(arrs[k]) for k in have3}
        for x, y in ((x, y) for g_ in have3g for i, x in enumerate(g_) for y in g_[i + 1:]):
            d = de2000(col[x]["all"], col[y]["all"])
            parts = [de2000(col[x][n], col[y][n]) if col[x][n] is not None and col[y][n] is not None else 0.0
                     for n in ("roof", "wall")]
            a3pairs.append((d, x, y, parts))
        a3pairs.sort()
        low = [p for p in a3pairs if p[0] < 10]
        bad += len(low)
        print(f"A3 背 24px の平均色の差（ΔE2000。屋根と壁を合わせた物ぜんたい。線 10 以上）: {len(have3)}軒"
              f"（{'・'.join(str(len(g_)) for g_ in have3g)} の組の中で）・"
              f"足りない {len(low)}組・いちばん近い {a3pairs[0][0]:.1f}（{a3pairs[0][1]} × {a3pairs[0][2]}）")
        for d, x, y, (dr, dw) in low + a3pairs[len(low):len(low) + 3]:
            print(f"  {'落' if d < 10 else '（次点）'} {d:.1f}  {x} × {y}（屋根だけ {dr:.1f}・壁だけ {dw:.1f}）")
    # 控え
    for k in have2:
        if k.startswith("art:"):
            continue
        e = drawn.setdefault(k, {}).setdefault("checks", {})
        v, q = worst.get(k, (0.0, ""))
        e["A2"] = {"ok": v <= 0.80, "value": f"いちばん重なる相手 {q}・IoU {v:.3f}（{len(have2)}品で）"}
    for k in have3:
        ds = [(d, y if x == k else x) for d, x, y, _ in a3pairs if k in (x, y)]
        if ds:
            d, q = min(ds)
            n3 = next(len(g_) for g_ in have3g if k in g_)
            drawn.setdefault(k, {}).setdefault("checks", {})["A3"] = {
                "ok": d >= 10, "value": f"いちばん近い相手 {q}・ΔE2000 {d:.1f}（{n3}軒で）"}
    write_drawn(spec, {k: v for k, v in drawn.items() if v.get("job")})
    # 背 40px の白黒の1列
    cells = []
    for i, k in enumerate(have2, 1):
        c = crop_obj(arrs[k])
        w = max(1, round(c.shape[1] * 40 / c.shape[0]))
        im = Image.fromarray(c, "RGBA").convert("RGBa").resize((w, 40), Image.LANCZOS).convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        bg.alpha_composite(im)
        cells.append((i, k, bg.convert("L")))
    W = sum(c.width + 8 for _, _, c in cells) + 8
    row = Image.new("L", (W, 40 + 8 + 12), 255)
    d = ImageDraw.Draw(row)
    x = 8
    for i, k, c in cells:
        row.paste(c, (x, 4))
        d.text((x + c.width // 2 - 3, 46), str(i), fill=0)
        x += c.width + 8
    out_dir = out_dir or work
    row.save(out_dir / "bw40-lineup.png")
    row.resize((row.width * 3, row.height * 3), Image.NEAREST).save(out_dir / "bw40-lineup-x3.png")
    print(f"背 40px の白黒: {out_dir / 'bw40-lineup.png'}（3倍 bw40-lineup-x3.png）。番号: "
          + " ".join(f"{i}={k}" for i, k, _ in cells))
    return 1 if bad else 0


def contact(spec, cat, root, work, keys=None, out: Path | None = None, cell: int = 200) -> int:
    """描けた品を全部、縮めて番号つきで1枚に（左半分が紺 #282840・右半分が緑 #66CC66 の升）。番号の表は `contact.txt`"""
    import numpy as np
    from PIL import Image, ImageDraw
    am = asset_map(cat)
    drawn = read_drawn(spec)
    items = []
    for k in draw_order(cat, spec):
        if keys and k not in keys:
            continue
        a = am[k]
        if a.get("group") == "concept" or k not in drawn:
            continue
        p = obj_png(work, root, a)
        if p is not None:
            items.append((k, p))
    if not items:
        print("並べる品が無い")
        return 2
    cols = min(10, len(items))
    rows = -(-len(items) // cols)
    sh = Image.new("RGB", (cols * cell, rows * cell), (255, 255, 255))
    d = ImageDraw.Draw(sh)
    legend = []
    for i, (k, p) in enumerate(items):
        im = Image.open(p).convert("RGBA")
        im = Image.fromarray(crop_obj(np.asarray(im)), "RGBA") if obj_box(np.asarray(im)[..., 3]) else im
        s = min((cell - 28) / im.height, (cell - 12) / im.width)
        im = im.convert("RGBa").resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS).convert("RGBA")
        x0, y0 = (i % cols) * cell, (i // cols) * cell
        tile = Image.new("RGBA", (cell, cell), NAVY + (255,))
        tile.paste(GREEN + (255,), (cell // 2, 0, cell, cell))
        tile.alpha_composite(im, ((cell - im.width) // 2, cell - 6 - im.height))
        sh.paste(tile.convert("RGB"), (x0, y0))
        d.rectangle((x0, y0, x0 + 26, y0 + 14), fill=(255, 255, 255))
        d.text((x0 + 3, y0 + 2), str(i + 1), fill=(0, 0, 0))
        e = drawn.get(k, {})
        fails = [n for n, v in (e.get("checks") or {}).items() if not v.get("ok")]
        legend.append(f"{i + 1:>3} {k}（{e.get('job')}）" + (f" 落: {'・'.join(fails)}" if fails else ""))
    out = out or (work / "contact-all.png")
    sh.save(out)
    out.with_suffix(".txt").write_text("\n".join(legend) + "\n", encoding="utf-8")
    print(f"全部の見比べ: {out}（{len(items)}品・番号の表 {out.with_suffix('.txt')}）")
    return 0


def take(spec, cat, root, work, wait_: bool, every: int, limit: int) -> int:
    if wait_:
        r = wait_done(spec, cat, root, work, every, limit)
        if r:
            return r
    if fetch(spec, cat, root, work) == 1:
        return 1
    ids = [j["id"] for j in json.loads((work / "jobs.json").read_text(encoding="utf-8"))]
    if bake(spec, cat, root, work, only=ids) == 2:
        return 2
    keys = {s["key"] for s in slots(spec, cat, root, work) if s["id"] in ids}
    if keys - {k for k in keys if asset_map(cat)[k].get("group") == "concept"}:
        return check(spec, cat, root, work, only=keys)
    return 0


# ---------------------------------------------------------------- 入口

def main(argv=None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if argv[:1] == ["ec2-batch"]:   # EC2 の上（kick が起こす）。頼み書きも目録も読まない
        bp = argparse.ArgumentParser(prog="game_art.py ec2-batch")
        bp.add_argument("jobs")
        bp.add_argument("dir")
        bp.add_argument("--tries", type=int, default=3)
        bp.add_argument("--reconnect", type=int, default=3)
        b = bp.parse_args(argv[1:])
        return ec2_batch(b.jobs, b.dir, b.tries, b.reconnect)
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("island", help="島（game/<島>.json）")
    ap.add_argument("cmd", choices=["plan", "kick", "take", "status", "fetch", "bake", "check", "lineup", "contact"])
    ap.add_argument("--only", nargs="*", help="鍵か id")
    ap.add_argument("--step", nargs="*", help="目録の段（6章）")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--work")
    ap.add_argument("--assets", help="絵の目録（assets.json）の道。既定は頼み書きの assets")
    ap.add_argument("--every", type=int, default=120)
    ap.add_argument("--limit", type=int, default=6600)
    ap.add_argument("--root", default=str(ROOT))
    ap.add_argument("--tries", type=int, default=3)
    ap.add_argument("--trust-old", action="store_true")
    ap.add_argument("--wait", action="store_true")
    ap.add_argument("--refs", help="配信の写真の置き場（参照 {\"file\": …} の相対の道の起点。既定は頼み書きの refs_dir）")
    a = ap.parse_args(argv)
    root = Path(a.root)
    spec, cat = load(a.island, root, a.assets)
    if a.refs:
        spec["_refs_dir"] = a.refs
    work = Path(a.work) if a.work else None
    if a.cmd in ("kick", "take", "fetch", "bake", "check", "lineup", "contact") and work is None:
        die(f"{a.cmd} には --work が要る")
    if a.cmd == "lineup":
        return lineup(spec, cat, root, work)
    if a.cmd == "contact":
        return contact(spec, cat, root, work, a.only)
    if a.cmd == "plan":
        for s in select(spec, cat, root, work, a.only, a.step, a.all or not (a.only or a.step)):
            print(f"段{s['step']:>2} {s['id']:<28} {len(s['prompt']):>5}字 絵{len(s['files'])} "
                  f"{('会話 ' + s['thread']) if s['thread'] else '1枚の会話':<28}"
                  + (f" 後回し: {s['later']}" if s.get("later") else ""))
        return 0
    if a.cmd == "kick":
        return kick(spec, cat, root, work, a.only, a.step, a.all, a.tries, a.trust_old)
    if a.cmd == "take":
        return take(spec, cat, root, work, a.wait, a.every, min(a.limit, 6600) if a.wait else a.limit)
    if a.cmd == "status":
        return status(spec)
    if a.cmd == "fetch":
        return fetch(spec, cat, root, work, a.only)
    if a.cmd == "bake":
        return bake(spec, cat, root, work, a.only)
    return check(spec, cat, root, work, a.only)


if __name__ == "__main__":
    sys.exit(main())
