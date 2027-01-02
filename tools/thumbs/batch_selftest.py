"""`batch.py` の見張り。網へは出ない・数秒。画の道具（cv2・numpy）が無い所では、その分だけ飛ばして、飛ばしたと言う。

    python3 tools/thumbs/batch_selftest.py
"""
import json, re, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import listing as L, scenes as S, seal_io as Z  # noqa: E402

n = 0


def ok(name, got, want=True):
    global n
    if got != want: sys.exit(f"✕ {name}: {got!r}（ほしいのは {want!r}）")
    n += 1


# --- 対象の一覧 ---
ok("再生数", [L.number(x) for x in ("1.6万", "9,485 回視聴", "3140", "12 人が視聴中", "")], [16000, 9485, 3140, None, None])
ok("国旗", L.flags_of("🇷🇸セルビア→🇭🇷クロアチア🎄"), ["rs", "hr"])
live = {i: {"id": i, "title": t, "views": v, "len": "1:00:00", "open": o, "new": False} for i, t, v, o in
        (("new", "🇬🇷新", 10, True), ("old_hit", "古", 900, True), ("old_few", "古", 90, True), ("member", "限定", 9999, False), ("norow", "台帳に無い", 800, True))}
rows = [{"video_id": i, "start_jst": d + " 20:00", "stem": "x/" + i} for i, d in (("new", "2026-12-01"), ("old_hit", "2025-01-01"), ("old_few", "2025-01-02"), ("member", "2026-12-02"), ("hidden", "2026-12-03"))]
q = L.build("2026-03-08", 700, live, rows, {"2026-12-01": 3}, set(), "2027-01-02")
ok("300日は全部・前は再生数の多いものだけ・非公開と会員限定は外す", sorted(x["id"] for x in q["items"]), ["new", "norow", "old_hit"])
ok("外した数", list(q["skip"].values()), [1, 1]); ok("一覧は読み直せる形", json.loads(L.dump(q))["items"], q["items"])

# --- 場面と表 ---
ok("名前を落とす", "ootuka" in S.clean("@ootuka-7c「何それ」と聞かれて笑った") or "@" in S.clean("肉は@aさんが選んだ"), False)
ok("声の秒", S.speech("[0:10:30] ‹0:10:35›250gから‹0:10:37›えっ\n[0:11:00] [音楽]"), [(635, "250gから"), (637, "えっ")])
ok("投げ銭の秒", S.chat("[0:01:00] @a: x\n[0:02:00] ¥320 @b: y"), ([60, 120], [120]))
body = {"md": "# t\n- 場所: セルビア・ベオグラード\n\n## ひとことで\n切符が読み取れず、出発30分前に焦った。\n\n## 流れ\n- [0:05:00] 切符が読み取れない。@viewer1「大丈夫？」\n- [0:20:00] 切符が読み取れない所に投げ銭が来た\n- [0:40:00] パンを買った\n",
        "chat.txt": "\n".join(f"[0:{m:02}:00] @v: a" for m in range(50)) + "\n[0:40:10] ¥500 @v: b", "transcript.txt": "[0:05:00] ‹0:05:03›えっ、読み取れへん", "facts.json": ""}
S.read = lambda x, e: body.get(e, ""); v = {"id": "abcdefghijk", "stem": "s", "title": "切符の回", "len": "1:00:00", "day": "2026-12-15", "views": 1, "flags": []}
p = S.plan(v); ok("いちばん上は切符の場面", max(p, key=lambda e: e["w"])["t"], 300); ok("国は場所から", S.country(v), ["rs"])
b = S.brief(v); ok("表は 600 字以内・名前なし", len(b) <= 600 and "viewer1" not in b and "@" not in b); ok("長い回も 600 字以内", len(S.brief(v, [{"n": f"f{i}", "t": i, "t0": i * 200, "text": "あ" * 60, "say": "い" * 30} for i in range(30)])) <= 600)

# --- 封 ---
with tempfile.TemporaryDirectory() as t:
    t = Path(t); Z.newkey(t / "k.pem"); (t / "in/abcdefghijk").mkdir(parents=True); (t / "in/abcdefghijk/meta.json").write_text("秘密"); (t / "in/brief.md").write_text("表"); (t / "w").mkdir()
    Z.seal(Z.public(t / "k.pem"), t / "in", t / "sealed"); ok("包みに中身が見えない", any("秘密".encode() in p.read_bytes() for p in (t / "sealed").iterdir()), False)
    Z.unseal(t / "sealed", t / "k.pem", t / "w"); ok("開くと元どおり", (t / "w/abcdefghijk/meta.json").read_text() + (t / "w/brief.md").read_text(), "秘密表")

# --- 列の順番 ---
import os; os.environ.setdefault("GITHUB_REPOSITORY", "a/b")  # noqa: E401,E402
import turn  # noqa: E402
J = lambda st, k="in_progress": [{"status": k, "steps": [{"name": "道具を入れる", "status": "completed"}, {"name": "住所をもらう（列のときだけ）", "status": st}]}]
ok("前の列が住所をもらっている間は待つ", [turn.over(J("in_progress")), turn.over(J("queued")), turn.over([])], [False] * 3); ok("済んだら次・前の列が落ちても次", [turn.over(J("completed")), turn.over(J("queued", "completed"))], [True] * 2)
ok("段の名前がワークフローに在る", f"- name: {turn.STEP}" in (HERE.parent.parent / ".github/workflows/thumbs_batch.yml").read_text())

# --- 何十組も並べるとき ---
import contextlib, io  # noqa: E401,E402
import mass  # noqa: E402
ok("12本ずつの組", {k: len(v) for k, v in mass.split(list(range(25))).items()}, {"b01": 12, "b02": 12, "b03": 1})
with tempfile.TemporaryDirectory() as t, contextlib.redirect_stdout(io.StringIO()):
    t = Path(t); (t / "b01").mkdir(); (t / "b01-1").mkdir(); (t / "batches.json").write_text('{"b01": ["a", "b", "c", "d"]}'); (t / "b01-1/judge_key.json").write_text('{"1": "a", "2": "b", "3": "c", "4": "2EKBYEnv850"}')
    (t / "b01-1/check.json").write_text('[{"id": "a", "bad": []}, {"id": "b", "bad": []}, {"id": "c", "bad": ["字が顔に"]}]'); g = lambda *p: [{"sheet": 1, "n": i + 1, "score": x, "note": ""} for i, x in enumerate(p)]
    got = mass.score(t, "b01", [g(92, 95, 95, 88), g(90, 89, 95, 88)]); half = mass.score(t, "b01")
ok("2人とも90点で、機械の検査に残りが無いものだけが合格", [got, half], [{"a": "b01-1"}] * 2)

# --- 画（道具が在るときだけ） ---
try:
    import numpy as np
    from PIL import Image
    import card as C
except ImportError as e: print(f"{n} 件 ○（画の検査は飛ばした: {e.name} が無い）"); sys.exit()
ok("字と縁の差", round(C.ratio("#ffffff", "#000000")), 21); ok("全部の色で差が足りる", [k for k, (d, f, e, _) in C.COLOR.items() if min(C.ratio(x, min(e)[1]) for x in f) < 3.5 or C.ratio("#ffffff", d) < 7], [])
m = {"me": [300, 400, 220, 290], "band": 250, "low": 900, "w": 720, "h": 1280}; w = C.window(m, 690 / 732); ok("顔の切り方は帯と印に掛からない", w[1] >= 250 and w[3] <= 900 and w[0] >= 0 and w[2] <= 720 and w[0] < 300 and w[2] > 520)
s = C.spread({"band": 0, "low": 1600, "w": 1200, "h": 1600}, 16 / 9, (.5, .99)); ok("背景の切り方ははみ出さない", s[3] <= 1600 and abs((s[2] - s[0]) / (s[3] - s[1]) - 16 / 9) < .01)
C.width = lambda s, font, ls=-.05: .95 * len(s)  # 字体を落とさない
T, B = C.words({"a": "クリスマスなのに", "b": "KFCが/無い", "hot": "KFC", "flag": ["al"]}, C.COLOR["赤"], [800, 200, 300, 330], 760)
ok("字は重ならず画の中", all(a["box"][1] >= b["box"][1] + b["box"][3] - 4 for a, b in zip(B, B[1:])) and all(b["box"][1] > 190 and b["box"][0] + b["box"][2] < 1280 for b in B)); ok("字は顔に掛からない", max(C.cross(b["box"], [800, 200, 300, 330]) for b in B) < .01)
with tempfile.TemporaryDirectory() as t:
    p = Path(t) / "a.jpg"; Image.fromarray((np.random.default_rng(0).random((720, 1280, 3)) * 255).astype("uint8")).save(p); meta = [{"n": "f1", "file": "x.jpg", "band": 250, "low": 900, "w": 720, "h": 1280}]
    bad, _ = C.check({"kind": "split", "a": "とても長い前ふりの言葉を書いた", "b": "これも長い", "face": "f1", "hot": "無"}, {"layers": [{"t": "photo", "src": "x.jpg", "crop": [0, 100, 720, 950]}]},
                     [{"k": "b", "box": [600, 300, 300, 100], "size": 60, "fill": ["#fff"], "line": "#eee"}], p, meta, [([620, 310, 200, 200], True), ([0, 0, 200, 200], False)])
    for k in ("字が小さい", "字と縁の差", "顔に掛かって", "本人以外の顔", "旗が無い", "言葉が長い", "hot が", "帯か配信ソフト"): ok(f"検査: {k}", any(k in b for b in bad))
try: import cv2, frames as F
except ImportError as e: print(f"{n} 件 ○（コメントの帯の検査は飛ばした: {e.name} が無い）"); sys.exit()
g = np.tile(np.linspace(150, 210, 1280)[:, None, None], (1, 720, 3)).astype("uint8"); ok("帯なし", F.band(g), 0)
h = g.copy(); h[150:270, 30:690] = 45; h[190:230, 120:500:9] = 250; ok("コメントの帯の下まで", 270 <= F.band(h) <= 310)
ims = [np.random.default_rng(i).integers(0, 255, (1280, 720, 3), "uint8") for i in range(14)]
for i in ims: i[900:1050, 400:640] = 30; i[930:1010, 440:600:12] = 240
ok("動かない印（貯金箱）の上で止める", .62 < F.fixed(ims) < .72)
# --- 403 は待って同じ URL を読み直す・ほかの断りでは待たない ---
def reads(err, until):
    """until 回目で読める URL。返すのは (待った秒, 読んだ回数)"""
    saw = []; slept = []; keep = {k: getattr(F, k) for k in ("clip", "stream_url", "moments", "keep")}; was = F.time.sleep
    def mom(u, e, raw, why=None):
        saw.append(u[0])
        if len(saw) < until: why is not None and why.append(err); return []
        return [{"im": g}]
    F.clip = lambda: type("C", (), {"CLIENTS": ["x"]}); F.stream_url = lambda C, v, c: ["u", "", "https 136"]; F.moments = mom; F.keep = lambda *a: 9; F.time.sleep = slept.append
    try: bad = F.grab([{"id": "v", "len": "1:00:00"}], "", rounds=1, shots={"v": [{"t": 9, "what": "", "say": ""}]})
    finally: [setattr(F, k, v) for k, v in keep.items()]; F.time.sleep = was
    return bad, sum(slept[:len(F.WAIT)])
roam = F.scenes.roam; F.scenes.roam = lambda x: []; aim = F.scenes.aimed; F.scenes.aimed = lambda s: s
ok("403 は待てば読める", reads("403 Forbidden", 3), ([], sum(F.WAIT[:3])))
ok("404 では待たない", reads("404 Not Found", 3)[0], ["v"])
F.scenes.roam = roam; F.scenes.aimed = aim
print(f"{n} 件 ○")
