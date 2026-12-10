"""段落の窓（compose.py の出力）から指示書を組む。字は窓に焼いてあるので、指示書は窓をつなぐだけ。"""
import json, sys
from pathlib import Path
plan = json.loads(Path(sys.argv[1]).read_text())
comp = Path(sys.argv[2])
out = Path(sys.argv[3])
paras = sorted(plan["paras"], key=lambda p: p["n"])
sources, cuts, rows = {}, [], []
at = 0
xf = plan.get("xf")
if xf:
    # p5: 段落の窓を重ねてつないだ1本（flow.mp4）を、重なりの真ん中で段落ごとの切れ目に分ける（つないでも同じ画）
    sources["k1"] = {"path": str(comp / "flow.mp4")}
    ends, t = [], 0.0
    for p in paras[:-1]:
        t += p["sec"] - xf
        ends.append(round((t + xf / 2) * 30))
    total = round((t + paras[-1]["sec"]) * 30)
    ends.append(total)
    for p, e in zip(paras, ends):
        shows = p.get("shows", "")
        cuts.append({"src": "k1", "in": at, "out": e, "row": p["n"] - 1, "note": f"写っている物: {shows}", "shows": shows,
                     "kind": p.get("cut_kind", "footage")})
        rows.append({"row": p["n"] - 1, "from": at, "frames": e - at, "line": p["text"],
                     "src": p["src"].get("id") or p["src"].get("ref") or p["src"].get("kind")})
        at = e
paras_w = [] if xf else paras
for p in paras_w:
    n = round(p["sec"] * 30)
    key = f"k{p['n']}"
    sources[key] = {"path": str(comp / f"p{p['n']}.mp4")}
    shows = p.get("shows", "")
    cuts.append({"src": key, "in": 0, "out": n, "row": p["n"] - 1, "note": f"写っている物: {shows}", "shows": shows,
                 "kind": p.get("cut_kind", "footage")})
    rows.append({"row": p["n"] - 1, "from": at, "frames": n, "line": p["text"], "src": p["src"].get("id") or p["src"].get("ref") or p["src"].get("kind")})
    at += n
edit = {"_note": "2,000人の軌跡 p3〜p5。段落ごとの窓（画＋明朝の字。compose.py）をつなぐだけ（p5 は窓を重ねた1本を段落の切れ目で分ける）。声なし・曲なし（曲は投稿のときに媒体の音源を付ける。北欧旅の回と同じ）",
        "version": 2, "id": sys.argv[4] if len(sys.argv) > 4 else "p3", "style": "style_k2k.json", "sources": sources, "cuts": cuts,
        "telops": [], "narration": {"engine": "files", "lines": []},
        "meta": {"fps": 30, "frames": at, "seconds": round(at / 30, 3), "rows": rows}}
out.write_text(json.dumps(edit, ensure_ascii=False, indent=1) + "\n")
print(at, round(at / 30, 2))
