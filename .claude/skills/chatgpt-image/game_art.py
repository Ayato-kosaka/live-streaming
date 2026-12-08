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

- 品・寸法（背×幅の単位）・縮尺の仲間（k）・足元の型・頼み文（STYLE・NEGATIVE・REFERENCE・subject）は、絵の目録
  （`assets.json`。頼み書きの `assets`、`--assets` で差し替え）から読む。**目録の文は言い換えない。** 頼み文は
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
- `take` は 持ち帰り（透過のまま webp q95）→ `bake` → `check` まで
- `bake`: 透過が来なければ `cutout.py` で白い地を抜く → `tidy.py` と同じ整え（alpha 250 以上を 255・薄い粒を捨てる・
  切り抜き・余白 24）→ 影を除いた物（alpha 200 以上）の背を h ÷ k px に縮める（拡大しない）→ webp q85 →
  足元（`anchor`）を測る → `art.json` に `src`・`w`・`h`・`anchor`（目録の `manifestKeys` ごと）。設定画は島に置かないので
  `art.json` に入れず、作業箱に元の png と横 1200px の jpg を置く
- `check`: 目録 7章の A1（密度）・A6（雪）・A7（透過）・A8（線と影）・A9（足元の傾き）・A11（台・雪の縁）・A12（容量）を
  数で測り、紺 #282840 と緑 #66CC66 の上の見比べ（縮めた全体と境目の4倍）を作業箱に焼く。A4（字）・A5（旗・印）と
  A9 の戸口の向きは目で見る（100% で1枚ずつ）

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
NOISE_A = 8                  # ChatGPT が透過で返すとき、地に alpha 1〜4 のざらつきが乗る。これ以下は地とみなす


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
        ap = root / ap
    if not ap.is_file():
        die(f"絵の目録が無い: {ap}（--assets で道を渡す）")
    cat = json.loads(ap.read_text(encoding="utf-8"))
    for k in ("style", "negative", "reference", "assets", "order"):
        if k not in cat:
            die(f"絵の目録に {k} が無い: {ap}")
    keys = {a["key"] for a in cat["assets"]}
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


def prompt_of(cat: dict, subject: str, style_ref: bool, fix: str = "") -> str:
    """目録 1-3 の組み方そのまま。`fix` は描き直しで足す1段（目録の文は変えない）"""
    parts = [cat["style"].strip(), cat["negative"].strip()]
    if style_ref:
        parts.append(cat["reference"].strip())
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


def ref_file(spec: dict, cat: dict, root: Path, work: Path | None, r: dict, it: dict, drawn: dict):
    """参照画像1つ → (手元のファイル, EC2 の置き場, 揃わない理由)。手元のファイルが webp なら EC2 で png に直す"""
    D = spec["ec2_dir"]
    if r.get("plan"):
        p = Path(cat.get("meta", {}).get("conceptPlan", ""))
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
            la.white(pub, out)          # 透過のまま png に直すと抜けたところが黒になる（chatgpt-image 7）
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
        style_ref = any(not r.get("plan") for r in refs)
        prompt = prompt_of(cat, a["subject"], style_ref, it.get("fix", ""))
        what = a["ja"].split("。")[0]
        s = {"key": key, "v": v, "id": key + (str(v) if v > 1 else ""), "step": a.get("drawStep"),
             "thread": th.get(key), "prompt": prompt, "files": files, "label": what, "asset": a,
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
    for s in picked:
        for local, remote in ([] if s.get("later") else s["files"]):
            if remote in sent:
                continue
            sent.add(remote)
            if remote.endswith(".png") and local.endswith(".webp"):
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


def transparent_enough(arr) -> float:
    """縁の何割が地か。ChatGPT の透過は地に alpha 1〜4 が散るので、NOISE_A 以下を地と数える。
    == 0 で数えると透過で来た絵を「白い地」とみなし、黒い地ごと不透明にしてしまう"""
    import numpy as np
    al = arr[..., 3]
    ring = np.concatenate([al[0], al[-1], al[:, 0], al[:, -1]])
    return float((ring <= NOISE_A).mean())


def obj_box(al):
    import numpy as np
    ys, xs = np.nonzero(al >= SOLID)
    return (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())) if len(xs) else None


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


def write_art(path: Path, entries: dict):
    art = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    for k, v in entries.items():
        keep = {x: art[k][x] for x in ("state", "provisional") if k in art and x in art[k]}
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
            rec.update({"file": str(dst), "small": str(jpg), "size": [im.width, im.height]})
            drawn[s["key"]] = rec
            print(f"{s['key']}: 設定画 {im.width}x{im.height} → {dst}・{jpg.name}（島に置かない。art.json に入れない）")
            n += 1
            continue
        im = Image.open(p)
        arr = np.asarray(im.convert("RGBA")).copy()
        cut = transparent_enough(arr) < 0.95
        if cut:
            sys.path.insert(0, str(HERE))
            from cutout import cut as cutout_cut
            arr = cutout_cut(np.asarray(im.convert("RGB")).astype(float))
        else:
            arr[..., 3][arr[..., 3] <= NOISE_A] = 0   # 透過で来た絵の地のざらつき（見えない）を消す
        arr, dropped = tidy_rgba(arr)
        tidy_dir = work / "tidy"
        tidy_dir.mkdir(parents=True, exist_ok=True)
        Image.fromarray(arr, "RGBA").save(tidy_dir / f"{s['key']}.png", optimize=True)
        b = obj_box(arr[..., 3])
        obj_h = b[3] - b[1] + 1
        need = need_px(a)
        scale = min(1.0, need / obj_h)
        timg = Image.fromarray(arr, "RGBA")
        if scale < 1.0:
            timg = timg.convert("RGBa").resize((max(1, round(timg.width * scale)), max(1, round(timg.height * scale))),
                                               Image.LANCZOS).convert("RGBA")
            t2 = np.asarray(timg).copy()
            t2[..., 3][t2[..., 3] >= 250] = 255
            t2[..., 3][t2[..., 3] <= NOISE_A] = 0   # 縮めた波打ちで地に出る alpha 1〜2 の粒
            timg = Image.fromarray(t2, "RGBA")
        dst = root / "site/public" / a["file"].lstrip("/")
        dst.parent.mkdir(parents=True, exist_ok=True)
        timg.save(dst, "WEBP", quality=85, method=6)
        back = np.asarray(Image.open(dst).convert("RGBA"))
        anchor, note = anchor_of(back, a.get("anchorRule", "F1"))
        entry = {"src": a["file"], "w": int(back.shape[1]), "h": int(back.shape[0]), "anchor": anchor}
        for mk in a.get("manifestKeys") or [s["key"]]:
            art_entries[mk] = entry
        rec.update({"file": a["file"], "w": entry["w"], "h": entry["h"], "anchor": anchor, "cutout": cut,
                    "specks_dropped": dropped, "obj_h_raw": obj_h, "need_h": round(need, 1), "scale": round(scale, 4),
                    "bytes": dst.stat().st_size})
        drawn[s["key"]] = rec
        print(f"{s['key']}: 物の背 {obj_h}px（要 {need:.0f}px）×{scale:.3f} → {entry['w']}x{entry['h']}・"
              f"{dst.stat().st_size / 1024:.1f}KB・足元 {anchor}{'・白い地を抜いた' if cut else ''}{'・' + note if note else ''}")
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


def measure(tidy, need: float, est: int | None, webp_bytes: int | None) -> dict:
    """tidy 済みの RGBA 配列（縮める前）を測る。合否は A ごとに (通ったか, 数の説明)"""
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
    r["A1"] = (oh >= need - 0.5, f"物の背 {oh}px / 要 {need:.0f}px")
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
    shadowish = part & (((val < 0.62) & (a[..., 2] >= a[..., 0])) | foot)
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
    r["A8"] = (not bad, f"縁差 {m['rim']:.3f}・暗5% {m['dark']:.2f}・彩度 {m['sat']:.2f}・影 {m['shadow']:.1f}・{sdir}"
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
        # 下端より上へ大きく外れる列（物の前の小物の切れ目・アーチ）は外す: 下の包みだけで当てる
        keep = yy >= np.percentile(yy, 40)
        p = np.polyfit(xx[keep], yy[keep], 1)
        return math.degrees(math.atan(p[0]))
    mid = (x0 + x1) / 2
    la_, ra_ = slope(xs[xs < mid]), slope(xs[xs >= mid])
    r["A9"] = (abs(la_) <= 3 and abs(ra_) <= 3, f"足元の線 左 {la_:+.1f}°・右 {ra_:+.1f}°（戸口の向きは目で見る）")
    # A11 台なし・足もとの雪の縁は物の背の 6% 以下
    rim_rows = 0
    snow = (val >= 0.85) & (sat <= 0.12)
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
        r = measure(tidy, need_px(a), a.get("estWebpBytes"), e.get("bytes"))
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
    ap.add_argument("cmd", choices=["plan", "kick", "take", "status", "fetch", "bake", "check"])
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
    a = ap.parse_args(argv)
    root = Path(a.root)
    spec, cat = load(a.island, root, a.assets)
    work = Path(a.work) if a.work else None
    if a.cmd in ("kick", "take", "fetch", "bake", "check") and work is None:
        die(f"{a.cmd} には --work が要る")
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
