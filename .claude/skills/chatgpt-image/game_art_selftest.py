#!/usr/bin/env python3
"""`game_art.py` の見張り。偽の目録・偽の頼み書き・偽の ChatGPT（make）・偽の Chrome（down）・偽の時計で回す。
**本物の EC2 にも ChatGPT にも触らない**（数秒）。

    python3 .claude/skills/chatgpt-image/game_art_selftest.py     # 0 = 全部通った

足:
1. 頼み文は目録の文のまま「STYLE ＋空行＋ NEGATIVE ＋空行＋（REFERENCE ＋空行）＋ subject」。並びの図だけなら REFERENCE を入れない。
   描き直しの一言（fix）は subject の前に1段足すだけ。Claude と名乗らない。目録と並びの図は頼み書きの隣から読む
2. 会話の分け方: 段ぜんぶを1つの会話（all）は8枚で切る・名所ごと（landmark）は建った → 建つ前の順・groups
3. 参照画像: 建つ前に同じ名所の建った絵を足す・まだ描けていない参照は後回し・設定画の切り抜きは箱が無ければ後回し、あれば切る
4. 描けている品（控えの job が同じ）は選ばない。v を上げると id が `<鍵><v>` になって選ばれる
5. 同じ会話の品は前の会話の URL の続きへ送り、まだ添えていない参照画像だけを添える。8枚目のあとは新しい会話で添え直す。
   会話の名前の無い品は毎回新しい会話（プロジェクト）
6. EC2 の上の一括（legend_art の試し直し・繋ぎ直し・STOP）に乗っても、会話の続きが効く
7. 持ち帰り（PACK_PY）は透過を落とさない（alpha は1画素も変わらない）
8. 焼く: 影を除いた物の背を h ÷ k に縮める（拡大しない）・足元は物の下端のまん中・art.json は鍵の順で src/w/h/anchor
   （名所は `<id>:built`。前からある state は残す）・設定画は art.json に入れず元の png と横 1200 の jpg（控えは作業箱の中の名前）・
   足もとの接地影は #4A5578 に塗り直して濃い側を 45% に（物の画素は触らない）
9. 測る: 雪が屋根を覆う（A6）・斜め45°の足元（A9）・厚い雪の縁（A11。青みの雪も）・白い縁と離れた粒（A7）・影の無い絵（A8）・
   浮いた靄（A7）・黄土の上で沈まない薄い影（A8）を落とし、よい絵（と石灰の白い壁）は通す
10. 並べて測る: ΔE2000 は Sharma の試しの値と合う・同じ形と同じ色の2軒は A2・A3 で落ちる・背 40px の白黒の1列と、全部の番号つきの1枚
11. 配信の写真の参照・料理の焼き方
12. 第5周の落ちの直し: アーチの橋の A9（水平は通り、傾けた橋と斜め45°は落ちる）・縁の靄（trim_haze）・alpha の丸め（alpha_step）・
    区画に重ねる作物（bakeAs overlay。下の絵と同じ縦横・同じ足元・土の箱に収まる）
13. 画像の第2便: 描き直しで art.json の face を残す（対照: 残す項目から外すと捨てる）・島の絵（art.json の鍵）を参照に・
    段の番号を目録の order から・組ごとの A3（組をまたぐ対は測らない）・1単位 ppu px への拡大（足りない絵だけ AI）・
    車輪と脚で立つ物の A9（水平の車は通り、傾けた車と斜め45°の家は落ちる）・帯の上へ伸びる落ち影を影として塗る
    （帯につながらない藤色と白い靄は影にしない）
14. 画像の第3便: 細い鉄の飾りが丸ごと半端な alpha で来た絵を solid_thin で不透明にして A7 を通す（trim_haze だけでは線が消える。
    対照: 線より濃い閾値では不透明にならず落ちたまま）
"""
from __future__ import annotations

import json
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import game_art as g  # noqa: E402

STYLE = "STYLE:\nline one.\nCamera: front."
NEG = "NEGATIVE:\nNo text."
REF = "REFERENCE: Match the attached images."


def catalog(tmp: Path) -> dict:
    plan = tmp / "plan.png"
    from PIL import Image
    Image.new("RGB", (64, 48), (80, 180, 210)).save(plan)
    A = []

    def add(key, step, group="house", file=None, **kw):
        A.append({"key": key, "manifestKeys": kw.pop("mk", [key]), "ja": f"{key} の絵。説明", "group": group,
                  "family": kw.pop("family", "K_TOWN"), "k": 0.2, "kEffective": kw.pop("ke", None) or 0.2,
                  "world": {"w": 100, "h": kw.pop("h", 100)}, "anchorRule": kw.pop("rule", "F1"),
                  "file": file or f"/game/house/{key}.webp", "subject": f"SUBJECT: draw {key}.", "drawStep": step,
                  "checks": ["A1", "A6", "A7", "A8", "A9", "A11", "A12"], "estWebpBytes": 40000, **kw})
    add("concept", 0, group="concept", file="（島に出さない）", rule="none", family=None)
    add("han", 1)
    add("mehana", 2)
    for i in range(10):
        add(f"h{i}", 3)
    add("fort-built", 8, group="plot-built", mk=["fort:built"], file="/game/plot/fort-built.webp")
    add("fort-plan", 8, group="plot-plan", mk=["fort:plan"], file="/game/plot/fort-plan.webp")
    add("map-tool", 10, group="ui", status="tool")
    order = [{"step": 0, "keys": ["concept"]}, {"step": 1, "keys": ["han"]}, {"step": 2, "keys": ["mehana"]},
             {"step": 3, "keys": [f"h{i}" for i in range(10)]}, {"step": 8, "keys": ["fort-plan", "fort-built"]},
             {"step": 10, "keys": ["map-tool"]}]
    return {"meta": {"conceptPlan": str(plan)}, "style": STYLE, "negative": NEG, "reference": REF, "assets": A,
            "order": order}


def setup(tmp: Path, items=None, drawn=None) -> tuple[dict, dict, Path]:
    root = tmp / "root"
    (root / "site/public/game").mkdir(parents=True, exist_ok=True)
    cat = catalog(tmp)
    (tmp / "assets.json").write_text(json.dumps(cat), encoding="utf-8")
    specs = tmp / "specs"
    specs.mkdir(exist_ok=True)
    spec = {"assets": str(tmp / "assets.json"), "ec2_dir": "/D", "art": "site/public/game/art.json",
            "steps": {"0": {"refs": [{"plan": True}]}, "1": {"refs": [{"crop": "concept"}]},
                      "2": {"refs": [{"key": "han"}]}, "3": {"refs": [{"key": "han"}, {"key": "mehana"}], "thread": "all"},
                      "8": {"refs": [{"key": "han"}], "thread": "landmark"}},
            "items": items or {}}
    (specs / "t.json").write_text(json.dumps(spec), encoding="utf-8")
    g.SPECS = specs
    if drawn is not None:
        (specs / "t.drawn.json").write_text(json.dumps(drawn), encoding="utf-8")
    s, c = g.load("t", root)
    return s, c, root


def house(h=600, w=500, roof_white=False, tilt=False, rim=0, halo=False, speck=False, shadow=True, canvas=(1024, 1024),
          haze=False, pale_shadow=False, rim_col=(0xF6, 0xF8, 0xFC), wall=(0xE6, 0xB5, 0x4A), roof=(0xD9, 0x82, 0x4E),
          gable=False):
    """ざっくりした家: 壁（黄土）・屋根（テラコッタ、雪の帽子は棟だけ）・右下の青灰の影。gable は屋根を三角に"""
    import numpy as np
    W, H = canvas
    a = np.zeros((H, W, 4), np.uint8)
    x0, y1 = (W - w) // 2, (H + h) // 2
    y0 = y1 - h
    if shadow:
        a[y1 - 30:y1 + 20, x0 + 60:x0 + w + 90] = (0x4A, 0x55, 0x78, 110)
    a[y0 + h // 2:y1, x0:x0 + w] = wall + (255,)
    a[y0:y0 + h // 2, x0 - 20:x0 + w + 20] = roof + (255,)
    a[y0:y0 + 18, x0 - 20:x0 + w + 20] = (0xF6, 0xF8, 0xFC, 255)
    if gable:   # 三角の破風: 屋根の帯の上の角を切る
        for y in range(y0, y0 + h // 2):
            half = int((y - y0) / (h / 2) * (w / 2 + 20))
            a[y, :max(0, x0 + w // 2 - half)] = 0
            a[y, x0 + w // 2 + half:] = 0
    if roof_white:
        a[y0:y0 + h // 2, x0 - 20:x0 + w + 20] = (0xF6, 0xF8, 0xFC, 255)
    if rim:
        a[y1 - rim:y1, x0:x0 + w] = rim_col + (255,)
    if tilt:   # 斜め45°: 足元が V の字（まん中が低い）
        for x in range(x0, x0 + w):
            cut = int(abs(x - (x0 + w / 2)) * 0.5)
            a[y1 - cut:y1, x] = 0
    if halo:   # 屋根の下の壁の両脇に白い1px の縁
        a[y0 + h // 2:y1, x0 - 1] = (250, 250, 250, 255)
        a[y0 + h // 2:y1, x0 + w] = (250, 250, 250, 255)
    if speck:
        a[40:46, 40:46] = (200, 60, 60, 255)
    if haze:   # 屋根の上に浮く白っぽい靄（影でも境目でもない半端な alpha）
        a[y0 - 60:y0 - 20, x0 + 100:x0 + 300] = (230, 230, 235, 90)
    if pale_shadow:   # ChatGPT の透過の影: 薄い藤色で足もとの右
        a[y1 - 30:y1 + 20, x0 + w:x0 + w + 90] = (172, 160, 171, 97)
    return a


def main() -> int:
    from PIL import Image
    import numpy as np
    bad = []

    def want(ok, what):
        print(("✓ " if ok else "✕ ") + what)
        if not ok:
            bad.append(what)

    tmp = Path(tempfile.mkdtemp(prefix="game-art-selftest-"))
    work = tmp / "work"
    (work / "raw").mkdir(parents=True)

    # 1 頼み文
    spec, cat, root = setup(tmp, items={"mehana": {"v": 2, "fix": "Make the pot bigger."}})
    p0 = g.prompt_of(cat, "SCENE: x.", False)
    p1 = g.prompt_of(cat, "SUBJECT: y.", True, "Fix it.")
    want(p0 == f"{STYLE}\n\n{NEG}\n\nSCENE: x." and p1 == f"{STYLE}\n\n{NEG}\n\n{REF}\n\nCORRECTION FOR THIS IMAGE: Fix it.\n\nSUBJECT: y."
         and "Claude" not in p0 + p1, "1 頼み文は目録の文のまま組む（並びの図だけなら REFERENCE なし・fix は subject の前）")
    ss = {s["key"]: s for s in g.slots(spec, cat, root, work)}
    want(ss["concept"]["prompt"].count(REF) == 0 and ss["concept"]["files"][0][1] == "/D/in/concept-plan.png",
         "1b 設定画は並びの図を添え、REFERENCE は入れない")
    # 1c 目録と並びの図は頼み書きの隣から読む（作業箱の絶対パスを書かない）
    rel = catalog(tmp)
    Image.new("RGB", (32, 24), (10, 200, 10)).save(g.SPECS / "rel.plan.png")
    rel["meta"]["conceptPlan"] = "rel.plan.png"
    (g.SPECS / "rel.assets.json").write_text(json.dumps(rel), encoding="utf-8")
    (g.SPECS / "rel.json").write_text(json.dumps({"assets": "rel.assets.json", "ec2_dir": "/D",
                                                  "steps": {"0": {"refs": [{"plan": True}]}}}), encoding="utf-8")
    rs, rc_ = g.load("rel", tmp / "elsewhere")
    rf = {s["key"]: s for s in g.slots(rs, rc_, tmp / "elsewhere", work)}["concept"]["files"]
    want(rs["_assets"] == str(g.SPECS / "rel.assets.json") and rf and rf[0][0] == str(g.SPECS / "rel.plan.png"),
         f"1c 目録・並びの図は頼み書きの隣から読む（{Path(rs['_assets']).name}・{Path(rf[0][0]).name if rf else '無し'}）")

    # 2 会話の分け方
    th = g.threads_of(cat, spec)
    t3 = [th.get(f"h{i}") for i in range(10)]
    order = g.draw_order(cat, spec)
    want(len(set(t3[:8])) == 1 and t3[8] == t3[9] and t3[8] != t3[0] and "map-tool" not in order,
         f"2 段ぜんぶを1つの会話は8枚で切る（{t3[0]} ×8 → {t3[8]} ×2）・道具で焼く品は描かない")
    want(order.index("fort-built") < order.index("fort-plan") and th["fort-built"] == th["fort-plan"],
         "2b 名所ごとに1つの会話で、建った → 建つ前の順")

    # 3 参照画像
    refs = g.refs_of(spec, cat, g.asset_map(cat)["fort-plan"])
    want({"key": "fort-built"} in refs and {"key": "han"} in refs, "3 建つ前に同じ名所の建った絵を足す")
    want("box" in (ss["han"].get("later") or "") and "まだ描けていない" in (ss["mehana"].get("later") or ""),
         f"3b 箱の無い切り抜き・描けていない参照は後回し（{ss['han'].get('later')} / {ss['mehana'].get('later')}）")
    Image.new("RGB", (300, 200), (10, 20, 30)).save(work / "raw" / "concept-0.png")
    spec, cat, root = setup(tmp, items={"han": {"box": [10, 20, 110, 120]}},
                            drawn={"concept": {"job": "concept"}})
    ss = {s["key"]: s for s in g.slots(spec, cat, root, work)}
    f = ss["han"]["files"]
    want(not ss["han"].get("later") and f and Image.open(f[0][0]).size == (100, 100)
         and f[0][1] == "/D/in/crop-concept-10-20-110-120.png" and REF in ss["han"]["prompt"],
         f"3c 設定画を箱で切って添える（{f[0][1] if f else '無し'}）")
    spec, cat, root = setup(tmp, items={"han": {"box": [10, 20, 110, 120]}},
                            drawn={"concept": {"job": "concept"}, "han": {"job": "han"}})
    pub = root / "site/public/game/house/han.webp"
    pub.parent.mkdir(parents=True, exist_ok=True)
    names = []
    for col in ((200, 60, 60, 0), (60, 200, 60, 255)):      # 1回目は壊れた焼き、2回目は焼き直し
        Image.new("RGBA", (64, 64), col).save(pub, "WEBP")
        mf = {s["key"]: s for s in g.slots(spec, cat, root, work)}["mehana"]["files"]
        names.append(mf[0][1] if mf else "")
    want(names[0] != names[1] and all(n.startswith("/D/in/ref-han-han-") for n in names),
         f"3d 参照の絵を焼き直すと、名前が変わって古い控えを使い回さない（{' → '.join(Path(n).name for n in names)}）")

    # 4 選ぶ
    pub = root / "site/public/game/house"
    pub.mkdir(parents=True, exist_ok=True)
    Image.new("RGBA", (40, 40), (200, 100, 50, 255)).save(pub / "han.webp")
    spec, cat, root = setup(tmp, items={"han": {"box": [10, 20, 110, 120]}, "mehana": {"v": 2}},
                            drawn={"concept": {"job": "concept"}, "han": {"job": "han"}})
    ids = [s["id"] for s in g.select(spec, cat, root, work, steps=[0, 1, 2])]
    want(ids == ["mehana2"], f"4 描けている品は選ばず、v を上げた品は <鍵><v> で選ぶ（{ids}）")

    # 5 会話の続き
    calls = []

    def fake(prompt, pre, title, files=(), url=None, timeout=900):
        calls.append({"id": Path(pre).name, "files": list(files), "url": url})
        Path(pre + "-0.png").write_bytes(b"png")
        return {"images": [pre + "-0.png"], "url": f"chatgpt.com/g/g-p-x/c/{len(calls)}", "seconds": 1, "text": ""}
    D = tmp / "ec2"
    D.mkdir()
    jobs = [{"id": f"j{i}", "prompt": "p", "title": "t", "files": ["/in/a.png"] + (["/in/b.png"] if i == 1 else []),
             "thread": "T"} for i in range(10)] + [{"id": "solo", "prompt": "p", "title": "t", "files": ["/in/a.png"],
                                                    "thread": None}]
    mk = g.thread_make(str(D), jobs, real=fake)
    for j in jobs:
        mk(j["prompt"], str(D / j["id"]), j["title"], j["files"])
    c = {x["id"]: x for x in calls}
    want(c["j0"]["url"] is None and c["j1"]["url"] == "https://chatgpt.com/g/g-p-x/c/1" and c["j1"]["files"] == ["/in/b.png"]
         and c["j2"]["files"] == [] and c["j7"]["url"] and c["j8"]["url"] is None and c["j8"]["files"] == ["/in/a.png"]
         and c["j9"]["url"] == "https://chatgpt.com/g/g-p-x/c/9" and c["solo"]["url"] is None,
         "5 同じ会話は URL の続きへ（まだ添えていない絵だけ）・8枚のあとは新しい会話で添え直す・会話の名前が無ければ毎回新しく")

    # 6 一括に乗っても続きが効く（1枚目は接続が切れて繋ぎ直す）
    class WebSocketTimeoutException(Exception):
        pass
    calls.clear()
    seen = {"k": 0}

    def flaky(prompt, pre, title, files=(), url=None, timeout=900):
        seen["k"] += 1
        if seen["k"] == 1:
            raise WebSocketTimeoutException("timed out")
        return fake(prompt, pre, title, files, url=url, timeout=timeout)
    D2 = tmp / "ec2b"
    D2.mkdir()
    jp = D2 / "jobs.json"
    jp.write_text(json.dumps([{"id": "a", "prompt": "p", "title": "t", "files": ["/in/r.png"], "thread": "T"},
                              {"id": "b", "prompt": "p", "title": "t", "files": ["/in/r.png"], "thread": "T"}]))
    downs, naps = [], []
    rc = g.ec2_batch(str(jp), str(D2), tries=2, real=flaky, down=lambda: downs.append(1), nap=naps.append)
    want(rc == 0 and len(downs) == 1 and [x["id"] for x in calls] == ["a", "b"] and calls[1]["url"] and calls[1]["files"] == []
         and (D2 / "DONE-jobs.json").is_file(),
         f"6 一括の繋ぎ直しのあとも同じ会話の続きへ送る（down {len(downs)}・b の url {calls[1]['url'] if len(calls) > 1 else None}）")

    # 7 持ち帰りは透過を落とさない
    D3 = tmp / "ec2c"
    D3.mkdir()
    src = house(h=200, w=150, canvas=(300, 300))
    Image.fromarray(src, "RGBA").save(D3 / "x-0.png")
    r = subprocess.run([sys.executable, "-", str(D3), "x"], input=g.PACK_PY, text=True, capture_output=True)
    with tarfile.open(D3 / "pack.tar") as t:
        t.extractall(D3 / "out", filter="data")
    back = np.asarray(Image.open(D3 / "out" / "x-0.webp").convert("RGBA"))
    want("PACKED 1" in r.stdout and back.shape == src.shape and np.array_equal(back[..., 3], src[..., 3]),
         "7 持ち帰りは透過のまま（alpha は1画素も変わらない）")

    # 8 焼く
    spec, cat, root = setup(tmp, items={"han": {"box": [10, 20, 110, 120]}},
                            drawn={"concept": {"job": "concept"}})
    spec["_drawn"] = str(tmp / "drawn8.json")
    (root / "site/public/game/art.json").write_text(json.dumps({"zzz": {"src": "/z.webp", "w": 1, "h": 1, "anchor": [0.5, 1]},
                                                                "fort:built": {"src": "/old.webp", "w": 1, "h": 1,
                                                                               "anchor": [0.5, 1], "state": "plan"}}))
    w8 = tmp / "work8"
    (w8 / "raw").mkdir(parents=True)
    hr = house(h=700, w=560)                                                                # 要 500px → 縮める
    bgm = hr[..., 3] == 0   # ChatGPT の透過: 地は黒っぽい RGB に alpha 0〜3 のざらつき
    hr[bgm] = (10, 10, 10, 0)
    hr[..., 3][bgm] = np.random.default_rng(1).integers(0, 4, int(bgm.sum()))
    Image.fromarray(hr, "RGBA").save(w8 / "raw" / "han-0.png")
    Image.fromarray(house(h=300, w=300), "RGBA").save(w8 / "raw" / "fort-built-0.png")     # 要 500px → 拡大しない
    Image.new("RGB", (1536, 1024), (90, 160, 200)).save(w8 / "raw" / "concept-0.png")
    rc = g.bake(spec, cat, root, w8)
    art = json.loads((root / "site/public/game/art.json").read_text())
    hb = np.asarray(Image.open(root / "site/public/game/house/han.webp").convert("RGBA"))
    oh = g.obj_box(hb[..., 3])
    oh = oh[3] - oh[1] + 1
    fb = np.asarray(Image.open(root / "site/public/game/plot/fort-built.webp").convert("RGBA"))
    fo = g.obj_box(fb[..., 3])
    want(rc == 0 and abs(oh - 500) <= 2 and abs((fo[3] - fo[1] + 1) - 300) <= 1,
         f"8 物の背を h ÷ k に縮め（{oh}px / 500）、足りない絵は拡大しない（{fo[3] - fo[1] + 1}px のまま）")
    e = art.get("han", {})
    want(list(art) == sorted(art) and set(e) == {"src", "w", "h", "anchor"} and e["src"] == "/game/house/han.webp"
         and abs(e["anchor"][0] - (24 + 20 + 280) / (560 + 110 + 48)) < 0.01 and e["anchor"][1] > 0.85 and art["fort:built"].get("state") == "plan"
         and art["fort:built"]["src"] == "/game/plot/fort-built.webp" and "concept" not in art and "zzz" in art,
         f"8b art.json は鍵の順で src/w/h/anchor（足元は壁の下端のまん中 {e.get('anchor')}）・名所は <id>:built・state は残す・設定画は入れない")
    want(hb[0, 0, 3] == 0 and hb[-1, -1, 3] == 0 and int(((hb[..., 3] >= 250) & (hb[..., :3].max(2) < 30)).sum()) == 0,
         "8d 透過で来た絵（地に alpha 0〜3 のざらつき）は白抜きにかけず、黒い地を不透明にしない")
    want((w8 / "concept.png").is_file() and Image.open(w8 / "concept-1200.jpg").size == (1200, 800),
         "8c 設定画は元の png と横 1200 の jpg")
    d8 = json.loads(Path(spec["_drawn"]).read_text())
    want(d8["concept"]["file"] == "concept.png" and d8["concept"]["small"] == "concept-1200.jpg",
         f"8f 設定画の控えは作業箱の中の名前だけ（{d8['concept']['file']}）")
    # 8e 接地影を #4A5578 に塗り直し、濃い側を 45% にそろえる（ぼかしの比は残す。物の画素は触らない）
    pale = house(shadow=False, pale_shadow=True)
    pale[..., 3][pale[..., 3] == 97] = np.tile(np.linspace(40, 97, 90).astype(np.uint8), 50)
    t8, _ = g.tidy_rgba(pale)
    r8, st8 = g.recolor_shadow(t8)
    m8 = g.shadow_mask(t8)
    sa = r8[..., 3][m8]
    want(m8.sum() > 1000 and (r8[..., :3][m8] == g.SHADOW_RGB).all() and abs(np.percentile(sa, 95) - g.SHADOW_A) <= 2
         and sa.min() < sa.max() * 0.6 and np.array_equal(r8[t8[..., 3] >= 250], t8[t8[..., 3] >= 250]),
         f"8e 接地影を #4A5578 に塗り直して濃い側を 45% に（{st8}・alpha {sa.min()}〜{sa.max()}）、物の画素は触らない")

    # 9 測る
    def m(**kw):
        return g.measure(g.tidy_rgba(house(**kw))[0], 500, 40000, 30000)
    good = m()
    want(all(good[k][0] for k in ("A1", "A6", "A7", "A8", "A9", "A11", "A12")),
         "9 よい絵は A1・A6・A7・A8・A9・A11・A12 を通る（" + " / ".join(f"{k}:{v[0]}" for k, v in good.items()) + "）")
    want(not m(roof_white=True)["A6"][0], "9b 雪が屋根を覆うと A6 で落ちる")
    want(not m(tilt=True)["A9"][0], f"9c 斜め45°の足元は A9 で落ちる（{m(tilt=True)['A9'][1]}）")
    want(not m(rim=60)["A11"][0], "9d 厚い雪の縁は A11 で落ちる")
    want(not m(halo=True)["A7"][0] and not m(speck=True)["A7"][0], "9e 白い縁・離れた粒は A7 で落ちる")
    want(not m(haze=True)["A7"][0] and m(pale_shadow=True)["A7"][0],
         f"9g 浮いた靄は A7 で落ち、足もとの薄い藤色の影は通る（{m(haze=True)['A7'][1]}）")
    want(not m(shadow=False)["A8"][0] and not m(h=400)["A1"][0], "9f 影の無い絵は A8・背の足りない絵は A1 で落ちる")
    smoke = house()
    smoke[0:300, 300:700] = (230, 230, 235, 90)      # 煙が上の縁に掛かる（縁の地が 95% を割る）
    flat = house()
    flat[flat[..., 3] == 0] = (255, 255, 255, 255)  # 白い地で来た絵
    want(g.transparent_enough(smoke) < 0.95 and not g.needs_cutout(smoke) and g.needs_cutout(flat) and not g.needs_cutout(house()),
         "9g' 煙が縁に掛かった透過の絵は地を抜かない（白い地で来た絵だけ抜く）")
    # 9h 薄い藤色の影だけの絵: audit の影の数は通るが、黄土の上で沈まないので A8 で落ちる。塗り直せば通る
    t9 = g.tidy_rgba(house(shadow=False, pale_shadow=True))[0]
    a8_pale = g.measure(t9, 500, 40000, 30000)["A8"]
    a8_fixed = g.measure(g.recolor_shadow(t9)[0], 500, 40000, 30000)["A8"]
    want(not a8_pale[0] and "沈まない" in a8_pale[1] and a8_fixed[0],
         f"9h 薄い藤色の影は A8（黄土の上で何段暗くなるか）で落ち、塗り直すと通る（{a8_pale[1].split('・黄土')[1][:40]}）")
    # 9i 足もとの青みの雪（#B9C5DF・彩度 0.17）の厚い縁も A11 で落ちる。温かい白（石灰の壁）は雪に数えない
    blue_rim = m(rim=60, rim_col=(0xB9, 0xC5, 0xDF))["A11"]
    thin_rim = m(rim=12, rim_col=(0xB9, 0xC5, 0xDF))["A11"]
    plaster = m(wall=(0xF4, 0xEE, 0xE2))["A11"]
    want(not blue_rim[0] and thin_rim[0] and "12px" in thin_rim[1] and plaster[0],
         f"9i 青みの雪の厚い縁は A11 で落ち、薄い縁は数えて通る（{thin_rim[1].split('・')[0]}）・石灰の壁は雪に数えない")

    # 10 並べて測る（A2・A3）
    want(abs(g.de2000((50, 2.6772, -79.7751), (50, 0, -82.7485)) - 2.0425) < 1e-3
         and abs(g.de2000((50, 2.5, 0), (73, 25, -18)) - 27.1492) < 1e-3
         and abs(g.de2000((60.2574, -34.0099, 36.2677), (60.4626, -34.1751, 39.4387)) - 1.2644) < 1e-3,
         "10 ΔE2000 は Sharma（2005）の試しの値と合う")
    box_ = g.silhouette(g.tidy_rgba(house())[0], 200)
    tower = g.silhouette(g.tidy_rgba(house(w=160, h=600))[0], 200)
    gab = g.silhouette(g.tidy_rgba(house(gable=True))[0], 200)
    want(g.iou(box_, box_) == 1.0 and g.iou(box_, tower) < 0.5 and g.iou(box_, gab) < g.iou(box_, box_),
         f"10b 影絵の重なり: 同じ形 1.0・塔と箱 {g.iou(box_, tower):.2f}・切妻と寄棟 {g.iou(box_, gab):.2f}")
    spec, cat, root = setup(tmp)
    spec["_drawn"] = str(tmp / "drawn10.json")
    w10 = tmp / "work10"
    (w10 / "tidy").mkdir(parents=True)
    looks = {"han": {}, "mehana": {"gable": True, "wall": (0x3F, 0x8F, 0xB5)}, "h0": {}, "h1": {"w": 160, "h": 600}}
    for k, kw in looks.items():
        Image.fromarray(g.tidy_rgba(house(**kw))[0], "RGBA").save(w10 / "tidy" / f"{k}.png")
    for a in cat["assets"]:
        if a["key"] in looks:
            a["group"] = "house"
    g.write_drawn(spec, {k: {"job": k} for k in looks})
    rc10 = g.lineup(spec, cat, root, w10)
    d10 = json.loads(Path(spec["_drawn"]).read_text())
    want(rc10 == 1 and not d10["han"]["checks"]["A2"]["ok"] and d10["h1"]["checks"]["A2"]["ok"]
         and not d10["han"]["checks"]["A3"]["ok"] and d10["mehana"]["checks"]["A3"]["ok"]
         and Image.open(w10 / "bw40-lineup.png").height == 60,
         "10c 同じ形・同じ色の2軒は A2・A3 で落ち、塔と青い切妻は通る。背 40px の白黒の1列を焼く")
    rcc = g.contact(spec, cat, root, w10)
    want(rcc == 0 and (w10 / "contact-all.png").is_file() and len((w10 / "contact-all.txt").read_text().splitlines()) == 4,
         "10d 全部の見比べは番号つきの1枚と番号の表")
    # 11. 配信の写真を参照に渡す（{"file": …}。--refs からの相対）と、料理の焼き方（影を消して横 512px）。2026-12-09
    photos = tmp / "photos" / "dish"
    photos.mkdir(parents=True)
    Image.new("RGB", (2000, 1500), (200, 120, 60)).save(photos / "card-1.jpg")
    spec, cat, root = setup(tmp, items={"h0": {"refs": [{"key": "han"}, {"file": "dish/card-1.jpg"}]}})
    cat["photoReference"] = "PHOTO: last {n_photo}, first {n_style}."
    spec["_refs_dir"] = str(tmp / "photos")
    spec["_drawn"] = str(tmp / "drawn11.json")
    g.write_drawn(spec, {"han": {"job": "han"}})
    (root / "site/public/game/house").mkdir(parents=True, exist_ok=True)
    Image.new("RGBA", (40, 40), (1, 2, 3, 255)).save(root / "site/public/game/house/han.webp")
    w11 = tmp / "work11"
    s11 = next(s for s in g.slots(spec, cat, root, w11) if s["key"] == "h0")
    ph = [f for f in s11["files"] if "/photo-" in f[1]]
    want(len(ph) == 1 and ph[0][1].endswith(".png") and Image.open(ph[0][0]).size == (768, 576)
         and "PHOTO: last 1, first 1." in s11["prompt"] and s11["prompt"].index("PHOTO:") > s11["prompt"].index(REF.strip()[:20]),
         "11a 写真の参照は --refs からの相対で読み、768px に縮めて送り、頼み文の REFERENCE の後ろに写真の段（枚数つき）を足す")
    for a in cat["assets"]:
        if a["key"] == "h1":
            a.update({"bakeAs": "dish", "file": "/game/dish/h1.webp"})
    (w11 / "raw").mkdir(parents=True)
    Image.fromarray(house(w=900, h=700), "RGBA").save(w11 / "raw" / "h1-0.png")
    g.bake(spec, cat, root, w11, only=["h1"])
    d11 = Image.open(root / "site/public/game/dish/h1.webp")
    import numpy as np
    al = np.asarray(d11)[..., 3]
    want(d11.width == 512 and int(((al > 8) & (al < 250)).sum()) < 0.02 * int((al >= 250).sum()),
         f"11b 料理は影を消して横 512px に焼く（{d11.size}）")
    # 12. 第5周の落ちの直し（2026-12-09）: アーチの橋の A9・縁の靄（trim_haze）・alpha の丸め（alpha_step）・重ねる作物（overlay）
    def bridge(tilt_deg=0.0):
        b = np.zeros((700, 1400, 4), np.uint8)
        b[200:600, 100:1300] = (0xEE, 0xE2, 0xC8, 255)          # 欄干と桁と橋脚の塊
        for cx in (400, 700, 1000):                               # 3つのアーチ（肩が斜め）。橋脚の幅は 120
            for x in range(cx - 140, cx + 140):
                top = 420 + int(abs(x - cx) * 0.55)
                b[top:600, x] = 0 if top < 600 else b[top:600, x]
        if tilt_deg:
            return np.asarray(Image.fromarray(b, "RGBA").rotate(tilt_deg, resample=Image.BICUBIC, expand=False))
        return b
    r_flat = g.measure(bridge(), 100, None, None)["A9"]
    r_tilt = g.measure(bridge(4.5), 100, None, None)["A9"]
    r_v = g.measure(house(tilt=True), 100, None, None)["A9"]
    want(r_flat[0] and not r_tilt[0] and not r_v[0],
         f"12a アーチの肩を足元と読まない（水平の橋は通る: {r_flat[1][:22]}）。4.5° 傾けた橋と斜め45°の家は落ちる")
    hz = house(haze=True)
    hz_t, n_hz = g.trim_haze(hz)
    want(n_hz > 0 and g.measure(hz_t, 100, None, None)["A7"][0] and int((g.shadow_mask(hz_t)).sum()) > 1000,
         "12b trim_haze は縁の外の靄を落とし（A7 が通る）、接地影は残す")
    for a in cat["assets"]:
        if a["key"] == "h2":
            a.update({"file": "/game/house/h2.webp"})
        if a["key"] == "h3":
            a.update({"bakeAs": "overlay", "overlayOn": "han", "overlayBox": [0.2, 0.0, 0.8, 0.6],
                      "file": "/game/prop/h3.webp"})
    spec["items"].update({"h2": {"alpha_step": 4}, "h3": {"trim_haze": True, "alpha_step": 12}})
    Image.fromarray(house(), "RGBA").save(w11 / "raw" / "h2-0.png")
    Image.fromarray(house(w=800, h=500, shadow=False), "RGBA").save(w11 / "raw" / "h3-0.png")
    han_p = root / "site/public/game/house/han.webp"
    Image.new("RGBA", (300, 200), (10, 20, 30, 255)).save(han_p)
    (root / "site/public/game/art.json").write_text(json.dumps({"han": {"src": "/game/house/han.webp", "w": 300, "h": 200,
                                                                         "anchor": [0.47, 0.96]}}), encoding="utf-8")
    g.bake(spec, cat, root, w11, only=["h2", "h3"])
    al2 = np.asarray(Image.open(root / "site/public/game/house/h2.webp").convert("RGBA"))[..., 3]
    part = al2[(al2 > 8) & (al2 < 250)]
    want(len(part) > 0 and float(np.mean(part % 4 == 0)) > 0.9,
         "12c alpha_step 4 は半端な alpha を 4 段ごとに丸める（webp の戻りで 9 割以上が 4 の倍数）")
    art12 = json.loads((root / "site/public/game/art.json").read_text(encoding="utf-8"))
    o = Image.open(root / "site/public/game/prop/h3.webp").convert("RGBA")
    ys_, xs_ = np.nonzero(np.asarray(o)[..., 3] >= 200)
    want(o.size == (300, 200) and art12["h3"]["anchor"] == [0.47, 0.96] and art12["h3"]["w"] == 300
         and xs_.min() >= 0.2 * 300 - 1 and xs_.max() <= 0.8 * 300 + 1 and ys_.max() <= 0.6 * 200 + 1,
         f"12d 重ねる作物は下の絵と同じ縦横・同じ足元で、土の箱に収まる（{o.size}）")
    # 13. 画像の第2便（2026-12-15）: face を残す・島の絵を参照に・段の番号を表から・組ごとの A3・1単位 ppu px への拡大
    w13 = tmp / "work13"
    (w13 / "raw").mkdir(parents=True)
    spec, cat, root = setup(tmp)
    spec["_drawn"] = str(tmp / "drawn13.json")
    artp = root / "site/public/game/art.json"
    artp.write_text(json.dumps({"han": {"src": "/game/house/han.webp", "w": 9, "h": 9, "anchor": [0.5, 1],
                                        "face": [-2, 0, 175]}}), encoding="utf-8")
    Image.fromarray(house(), "RGBA").save(w13 / "raw" / "han-0.png")

    def face_after(keep):
        old = g.KEEP_ART
        g.KEEP_ART = keep
        try:
            g.bake(spec, cat, root, w13, only=["han"])
        finally:
            g.KEEP_ART = old
        row = json.loads(artp.read_text(encoding="utf-8"))["han"]
        artp.write_text(json.dumps({"han": {**row, "face": [-2, 0, 175]}}), encoding="utf-8")
        return row.get("face")
    kept = face_after(g.KEEP_ART)
    lost = face_after(tuple(x for x in g.KEEP_ART if x != "face"))
    want(kept == [-2, 0, 175] and lost is None,
         f"13a 描き直しても art.json の face を残す（{kept}）。対照: 残す項目から face を外すと捨てる（{lost}）")
    # 13b 島にもう在る絵（art.json の行）を参照に: 中くらいの写しを読み、長い辺 1280 までに縮めて白い地に置く
    big = root / "site/public/game/md/house/other.webp"
    big.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(house(h=1800, w=1500, canvas=(2000, 2200)), "RGBA").save(big, "WEBP")
    artp.write_text(json.dumps({"other:built": {"src": "/game/house/missing.webp", "w": 1, "h": 1, "anchor": [0.5, 1],
                                                "md": {"src": "/game/md/house/other.webp"}}}), encoding="utf-8")
    loc, rem, why = g.ref_file(spec, cat, root, w13, {"art": "other:built"}, {}, {})
    _, _, why2 = g.ref_file(spec, cat, root, w13, {"art": "nobody"}, {}, {})
    ri = Image.open(loc) if loc else None
    want(why is None and rem.startswith("/D/in/ref-art-other_built-") and ri is not None and max(ri.size) == 1280
         and ri.getpixel((0, 0)) == (255, 255, 255) and why2 and "art.json" in why2,
         f"13b 島の絵（art.json）を参照に添える（{Path(rem or '').name}・{ri.size if ri else None}）。無い鍵は後回し")
    # 13c 品に drawStep が無い目録は、段の表（order）から段の番号を読む
    cat2 = json.loads((tmp / "assets.json").read_text(encoding="utf-8"))
    for a in cat2["assets"]:
        a.pop("drawStep", None)
    (tmp / "assets13.json").write_text(json.dumps(cat2), encoding="utf-8")
    s13, c13 = g.load("t", root, str(tmp / "assets13.json"))
    st13 = {a["key"]: a.get("drawStep") for a in c13["assets"]}
    want(st13["han"] == 1 and st13["h4"] == 3 and st13["fort-plan"] == 8
         and [x["key"] for x in g.select(s13, c13, root, None, steps=["3"])][:2] == ["h0", "h1"],
         f"13c 段の番号は段の表から（han {st13['han']}・h4 {st13['h4']}）。--step で選べる")
    # 13d 目録の lineup: A3 は組の中だけで比べる（同じ色でも組が違えば落ちない）。A2 の art:<鍵> は島にもう在る絵
    w13d = tmp / "work13d"
    (w13d / "tidy").mkdir(parents=True)
    looks = {"h0": {}, "h1": {}, "h2": {"wall": (0x3F, 0x8F, 0xB5), "roof": (0x8E, 0x99, 0xA6)}}
    for k, kw in looks.items():
        Image.fromarray(g.tidy_rgba(house(**kw))[0], "RGBA").save(w13d / "tidy" / f"{k}.png")
    tw = root / "site/public/game/house/tw.webp"
    Image.fromarray(house(w=160, h=600), "RGBA").save(tw, "WEBP")
    artp.write_text(json.dumps({"tw": {"src": "/game/house/tw.webp", "w": 1, "h": 1, "anchor": [0.5, 1]}}), encoding="utf-8")
    g.write_drawn(spec, {k: {"job": k} for k in looks})

    def lineup13(groups):
        cat["lineup"] = {"A2": ["h2", "art:tw"], "A3": groups}
        r = g.lineup(spec, cat, root, w13d)
        return r, json.loads(Path(spec["_drawn"]).read_text())
    r_sep, d_sep = lineup13([["h0", "h2"], ["h1", "h2"]])
    r_one, d_one = lineup13([["h0", "h1", "h2"]])
    cat.pop("lineup")
    want(r_sep == 0 and d_sep["h0"]["checks"]["A3"]["ok"] and "art:tw" not in d_sep and d_sep["h2"]["checks"]["A2"]["ok"]
         and r_one == 1 and not d_one["h0"]["checks"]["A3"]["ok"],
         "13d 目録の lineup: 同じ色の2軒も組が違えば A3 で落ちない（対照: 同じ組なら落ちる）。A2 は島の塔の絵とも比べる")
    # 13e 1単位 ppu px: 足りなければ AI で拡大（ここは偽の拡大）、多ければ縮める。A1 は焼いた背で見る
    calls = []

    def fake_up(arr, scale):
        calls.append(scale)
        im = Image.fromarray(arr, "RGBA")
        return np.asarray(im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS))
    g.UPSCALE = fake_up
    try:
        spec["ppu"], spec["ppu_groups"] = 10, ["house"]
        for k, hh in (("h0", 600), ("h1", 1400)):
            Image.fromarray(house(h=hh, w=500, canvas=(1024, 1536)), "RGBA").save(w13 / "raw" / f"{k}-0.png")
        g.bake(spec, cat, root, w13, only=["h0", "h1"])
        dr = json.loads(Path(spec["_drawn"]).read_text())
        g.check(spec, cat, root, w13, only=["h0", "h1"])
        dr2 = json.loads(Path(spec["_drawn"]).read_text())
    finally:
        g.UPSCALE = None
        spec.pop("ppu"), spec.pop("ppu_groups")
    want(len(calls) == 1 and abs(dr["h0"]["ppu"]["obj_h"] - 1000) <= 3 and abs(dr["h1"]["ppu"]["obj_h"] - 1000) <= 3
         and "upscaled" in dr["h0"] and "upscaled" not in dr["h1"] and dr2["h0"]["checks"]["A1"]["ok"]
         and "焼いた背" in dr2["h0"]["checks"]["A1"]["value"],
         f"13e 1単位 10px（背 100 → {dr['h0']['ppu']['obj_h']}px）: 足りない絵だけ AI で拡大（{len(calls)}回）し、"
         f"多い絵は縮める（{dr['h1']['ppu']['obj_h']}px）。A1 は焼いた背で見る")
    # 13f 車輪で立つ物: 半分ずつの線は車輪のあいだで ∧ に折れるが、接地の線が水平なら通す（傾けた車・V の字は落ちる）
    def car(tilt_deg=0.0):
        b = np.zeros((600, 1400, 4), np.uint8)
        b[150:460, 150:1250] = (0xF2, 0xC2, 0x30, 255)             # 車体（下端 460）
        yy, xx = np.mgrid[0:600, 0:1400]
        for cx in (360, 1040):                                        # 車輪（下端 540。あいだは 80px 上の車体の下）
            b[(yy - 460) ** 2 + (xx - cx) ** 2 <= 80 ** 2] = (0x40, 0x40, 0x48, 255)
        if tilt_deg:
            return np.asarray(Image.fromarray(b, "RGBA").rotate(tilt_deg, resample=Image.BICUBIC, expand=False))
        return b
    c_flat = g.measure(car(), 100, None, None)["A9"]
    c_tilt = g.measure(car(5), 100, None, None)["A9"]
    c_v = g.measure(house(tilt=True), 100, None, None)["A9"]
    want(c_flat[0] and "接地の線" in c_flat[1] and not c_tilt[0] and not c_v[0],
         f"13f 車輪で立つ水平の車は A9 を通る（{c_flat[1][-30:]}）。5° 傾けた車（{c_tilt[1][:24]}）と斜め45°の家は落ちる")
    # 13g 帯の上へ伸びる落ち影: 帯の影につながる藤色は影として塗り直し（帯の境で切れない）、A7 も通す。
    # 対照: 帯につながらない藤色の塊と白い靄は影にしない（A7 で落ちる）
    def cast(connected=True):
        a = house(shadow=False, pale_shadow=True)
        top = 530 if connected else 470                       # 帯（下 12%）は y 738 から。つながる形は帯の中まで
        a[top - 80:(760 if connected else top), 815:900] = (150, 152, 178, 120)
        return a
    t_on, _ = g.recolor_shadow(g.tidy_rgba(cast())[0])
    t_off, _ = g.recolor_shadow(g.tidy_rgba(cast(False))[0])
    def lilac(t):   # 塗り直されずに残った藤色の画素（tidy は物の箱で切り詰めるので、場所でなく色で数える）
        return int(((t[..., 3] > 0) & (np.abs(t[..., :3].astype(int) - (150, 152, 178)).max(2) <= 3)).sum())
    want(lilac(t_on) == 0 and lilac(t_off) > 1000 and g.measure(t_on, 100, None, None)["A7"][0]
         and not g.measure(t_off, 100, None, None)["A7"][0]
         and not g.measure(g.tidy_rgba(house(haze=True))[0], 100, None, None)["A7"][0],
         "13g 帯の影から上へ伸びる藤色の落ち影は影として塗り直して A7 を通す。帯につながらない藤色の塊と白い靄は影にしない")
    # 14. 画像の第3便（2026-12-15）: 細い鉄の飾りが丸ごと alpha 215 で来た絵。solid_thin 160 で線を不透明にして A7 を通す
    # （trim_haze だけでは線ごと消える）。対照: 線より濃い 230 を線にすると不透明にならず A7 で落ちたまま
    def railing():
        a = house(shadow=False)
        a[300:304, 762:960] = (0x2D, 0x5D, 0xA8, 215)        # 家の右の壁（x 761 まで）から横へ伸びる細い手すり
        a[300:620, 956:960] = (0x2D, 0x5D, 0xA8, 215)        # 先の細い柱
        return g.tidy_rgba(a)[0]
    rl = railing()
    s_ok, n_ok = g.solid_thin(rl, 160)
    s_no, n_no = g.solid_thin(rl, 230)
    t_only, _ = g.trim_haze(rl)
    blue = lambda t: int(((t[..., 3] >= 250) & (np.abs(t[..., :3].astype(int) - (0x2D, 0x5D, 0xA8)).max(2) <= 2)).sum())
    want(not g.measure(rl, 100, None, None)["A7"][0] and n_ok > 1000 and g.measure(s_ok, 100, None, None)["A7"][0]
         and blue(s_ok) > 1000 and blue(t_only) == 0 and n_no == 0 and not g.measure(s_no, 100, None, None)["A7"][0],
         f"14 solid_thin 160 は alpha 215 の細い手すり（{n_ok}px）を不透明にして A7 を通す。trim_haze だけでは線が消え、"
         "閾値 230 の対照は不透明にならず A7 で落ちる")
    print("通った" if not bad else f"落ちた {len(bad)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
