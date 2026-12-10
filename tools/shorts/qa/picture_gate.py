#!/usr/bin/env python3
"""**画の批評役の JSON から、画の関所の合否を数える。** 批評役の「通る／通らない」の一言では決めない。

    python3 tools/shorts/qa/picture_gate.py <critic.json>                 # 帳面の 分類＝画 のカードを全部当てたかも見る
    python3 tools/shorts/qa/picture_gate.py <critic.json> --duration 28.0 # 時刻が動画の外に出ていないかも見る
    python3 tools/shorts/qa/picture_gate.py <critic.json> --json          # まとめ役・記録用に1行の JSON

終了コード **0=通る / 1=落ちる / 2=JSON が読めない・型が違う**。原稿の関所（`tools/shorts/script/critic_gate.py`）と同じ形。

## 線（#1690・帳面 F-116。2026-12-10）

| ✕（落とす） | △（直し候補。通るが、直してよい） |
| --- | --- |
| フックの点が **80 未満** | 点が線を越えたうえでの `hits`・`weak` |
| 本編の点が **70 未満** | カードに無い ID の `hits` |
| **当てていないカード**（`checked` に無い 分類＝画 の ID。`hits` に挙げた ID は当てたに数える） | |

**届かない書き出しは、あやとに見せない**（F-116）。直しの回数は原稿と同じ（批評役2人・直し2回。F-044・F-115）:
1人目で落ちたら `hits`・`weak` を直して書き出し直し、**往復を知らない2人目に1回だけ**回す（`picture_critic.py --round 2`）。
2人目でも落ちたら、その回は見せない。素材の棚（`tools/shorts/footage/shelf.py`）から、画のある出来事へ選び直す（F-115）。
線を下げない・回数を延ばさない・まとめ役の裁定で ✕ を外さない。
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SCHEMA = HERE / "picture_critic_schema.json"
sys.path.insert(0, str(ROOT / "tools/shorts/feedback"))
import ledger as ledger_mod  # noqa: E402

HOOK_MIN = 80
BODY_MIN = 70
ROUNDS = 2          # 批評役2人・直し2回（F-044・F-115）
CARD_WORD = "札"    # 題の項目のうち、題の札（書き出しで焼く札）の決まりは画の批評役も当てる（brief.py の edit と同じ）


def picture_items(led=None) -> list:
    """帳面の 分類＝画 の項目と、題の札の項目（brief.py edit と同じ選び方の、音・投稿を除いたもの）。"""
    led = led or ledger_mod.load()
    return [it for it in led.items.values() if it.category == "画" or (it.category == "題" and CARD_WORD in it.title)]


def card_ids(led=None) -> list:
    return [it.id for it in picture_items(led)]


def check_shape(d, schema: dict, where: str = "") -> list:
    """`picture_critic_schema.json` の形に合うか（jsonschema を入れずに済む範囲: 型・必須・enum・範囲・余計な鍵・形）。"""
    errs = []
    t = schema.get("type")
    py = {"object": dict, "array": list, "string": str, "integer": int, "boolean": bool, "number": (int, float)}
    if t and (not isinstance(d, py[t]) or (t in ("integer", "number") and isinstance(d, bool))):
        return [f"{where or '頭'}: {t} ではない"]
    if t == "object":
        for k in schema.get("required", []):
            if k not in d:
                errs.append(f"{where}.{k}: 無い")
        props = schema.get("properties", {})
        if schema.get("additionalProperties") is False:
            errs += [f"{where}.{k}: 決まりに無い鍵" for k in d if k not in props]
        for k, sub in props.items():
            if k in d:
                errs += check_shape(d[k], sub, f"{where}.{k}")
    elif t == "array":
        for i, x in enumerate(d):
            errs += check_shape(x, schema.get("items", {}), f"{where}[{i}]")
    else:
        if "enum" in schema and d not in schema["enum"]:
            errs.append(f"{where}: {d!r} は {schema['enum']} のどれでもない")
        if t in ("integer", "number"):
            if "minimum" in schema and d < schema["minimum"] or "maximum" in schema and d > schema["maximum"]:
                errs.append(f"{where}: {d} は範囲の外")
        if t == "string" and "pattern" in schema and not re.match(schema["pattern"], d):
            errs.append(f"{where}: {d!r} が形に合わない")
    return errs


def judge(d: dict, ids: list, duration: float | None = None) -> dict:
    """批評役の JSON（d）から ✕ と △ を数える。Returns {"fail": [...], "look": [...], "bad": [...]}。"""
    fail, look, bad = [], [], []
    hook, body = d["hook"]["score"], d["body"]["score"]
    if hook < HOOK_MIN:
        fail.append(("フック", f"{hook}点（線 {HOOK_MIN}）: {d['hook']['why']}"))
    if body < BODY_MIN:
        fail.append(("本編", f"{body}点（線 {BODY_MIN}）: {d['body']['why']}"))
    known = set(ids)
    seen = set(d.get("checked") or []) | {h["id"] for h in d.get("hits") or []}
    miss = [i for i in ids if i not in seen]
    if miss:
        fail.append(("当てていないカード", "・".join(miss)))
    for h in d.get("hits") or []:
        ts = h.get("times") or []
        if duration is not None and any(t > duration + 0.5 for t in ts):
            bad.append(f"hits {h['id']} の時刻 {ts} が動画（{duration:.1f}秒）の外")
        where = "・".join(f"{t:.1f}秒" for t in ts) or "時刻なし"
        if h["id"] not in known and not h["id"].startswith("表:"):
            look.append((h["id"], f"カードに無い ID（{where}）: {h['why']}"))
        else:
            look.append((h["id"], f"{where}: {h['why']}"))
    for w in d.get("weak") or []:
        if duration is not None and w["from"] > duration + 0.5:
            bad.append(f"weak の {w['from']}秒 が動画の外")
        look.append((f"弱い画（{w['kind']}）", f"{w['from']:.1f}〜{w['to']:.1f}秒: {w['why']}"))
    return {"fail": fail, "look": look, "bad": bad, "hook": hook, "body": body}


def report(res: dict, d: dict, round_: int | None = None) -> str:
    out = [f"✕ {k}: {why}" for k, why in res["fail"]]
    out += [f"△ {k}: {why}" for k, why in res["look"]]
    out.append(f"点: フック {res['hook']}（線 {HOOK_MIN}）・本編 {res['body']}（線 {BODY_MIN}）  当てたカード {len(set(d.get('checked') or []))}"
               f"  批評役の一言: {d.get('verdict')}")
    if res["fail"]:
        if round_ is not None and round_ >= ROUNDS:
            out.append(f"結果: 落ちる（✕ {len(res['fail'])}）。{ROUNDS}人目でも届かないので、この書き出しはあやとに見せない。"
                       "素材の棚（footage/shelf.py）から、画のある出来事へ選び直す（F-115・F-116）")
        else:
            out.append(f"結果: 落ちる（✕ {len(res['fail'])}・△ {len(res['look'])}）。hits・weak を直して書き出し直し、"
                       "往復を知らない2人目に1回だけ回す（同じ --name・同じ置き場の親で回せば2人目と数える）")
    else:
        out.append(f"結果: 通る（✕ 0・△ {len(res['look'])}）" + ("。△ は1回だけ直してよい" if res["look"] else ""))
    return "\n".join(out)


def main() -> int:
    ap = argparse.ArgumentParser(description="画の批評役の JSON から、画の関所の合否を数える")
    ap.add_argument("critic", help="画の批評役が返した JSON")
    ap.add_argument("--duration", type=float, help="動画の秒（時刻が外に出ていないかを見る）")
    ap.add_argument("--round", type=int, choices=range(1, ROUNDS + 1), help="何人目の批評役か（2人目で落ちたら見せない）")
    ap.add_argument("--json", action="store_true", help="1行の JSON で出す")
    a = ap.parse_args()
    try:
        d = json.loads(Path(a.critic).read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        print(f"読めない: {e}", file=sys.stderr)
        return 2
    errs = check_shape(d, json.loads(SCHEMA.read_text(encoding="utf-8")))
    if errs:
        print("✕ 画の批評役の JSON が決まりの形でない: " + " / ".join(errs[:8]), file=sys.stderr)
        return 2
    res = judge(d, card_ids(), a.duration)
    if res["bad"]:
        print("✕ 画の批評役の JSON が動画と合わない: " + " / ".join(res["bad"][:8]), file=sys.stderr)
        return 2
    if a.json:
        print(json.dumps({"pass": not res["fail"], "hook": res["hook"], "body": res["body"], "fail": len(res["fail"]),
                          "look": len(res["look"]), "hits": [h["id"] for h in d.get("hits") or []],
                          "verdict": d.get("verdict")}, ensure_ascii=False))
    else:
        print(report(res, d, a.round))
    return 1 if res["fail"] else 0


if __name__ == "__main__":
    sys.exit(main())
