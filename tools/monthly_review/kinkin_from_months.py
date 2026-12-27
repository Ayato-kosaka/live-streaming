#!/usr/bin/env python3
"""授賞式の出席（`<月>.kinkin.json`）を、島の `/months` と同じ値から作る。

    python3 tools/monthly_review/kinkin_from_months.py 2026-12

**数え直さない。** 出席の日数・分母は `python/build_monthly.py` が焼いた
`site/content/months.ts` をそのまま読む（`/monthly-review` 3章「ここで数え直さない」）。
ここでやるのは並べ替えと、皆勤が何ヶ月続いているかを数えることだけ。

- 皆勤 = その月の分母と同じ日数来た人
- **皆勤が1人もいない月**は、いちばん多く来た人（同じ日数なら全員）を winners に入れ、`best` にその日数を書く。
  一覧はそこから −1・−2・−3 日。画面は「いちばん来てくれた人」になる（MR-3a・決定の記録 0153）
- 連続 = 当月から遡って、皆勤が途切れずに続いている月の数（1 は画面で「はじめての皆勤賞」）
- 一覧（others）= 皆勤から −1・−2・−3 日の人だけ（`docs/spec/monthly-review.md` MR-11。
  あやと 2026-11-27「皆勤を −0 とすると −1・−2・−3 日まで」）
- 皆勤の人のひとこと（word）は人が書く。`<月>.content.json` の `kinkinWords`（名前 → 文）から引く。
  無い人がいたら止まる——空のまま出さない
- オープニングの4つの数・はじめましての人数・エンディングの1行も、同じ `months.ts` の値で
  `<月>.content.json` に書き戻す。手元のチャットで数えると、取り込みでチャットが空の枠
  （2026-11 は 11/1・11/12 夜・11/23）のぶん少なく出て、`/months` と食い違う
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "python"))
from ts_read import read_array  # noqa: E402  TS を字で読むのはこの1本（ts_readers_selftest）


def months() -> list[dict]:
    got = read_array(
        (ROOT / "site/content/months.ts").read_text(encoding="utf-8"),
        "MONTHS",
        keys=("key", "from", "to", "denom", "people", "newcomers"),
        nested={"attend": ("n", "d"), "streams": ("d",)},
        id_key="key",
    )
    if got.missed:
        sys.exit(f"months.ts を {got.missed} 件読み落とした（止める）")
    return [
        {
            "key": r["key"],
            "from": r["from"],
            "to": r["to"],
            "denom": int(r["denom"]),
            "people": int(r["people"]),
            "newcomers": int(r["newcomers"]),
            "frames": len(r["streams"]),
            "attend": [{"name": a["n"], "d": int(a["d"])} for a in r["attend"]],
        }
        for r in got.rows
    ]


def main() -> None:
    key = sys.argv[1] if len(sys.argv) > 1 else "2026-12"
    ms = {m["key"]: m for m in months()}
    order = sorted(ms, reverse=True)
    if key not in ms:
        sys.exit(f"{key} が months.ts に無い（FINALS と焼き直しを先に）")
    cur = ms[key]
    denom = cur["denom"]
    top = max(p["d"] for p in cur["attend"])  # 皆勤が居れば分母と同じ
    full = [p["name"] for p in cur["attend"] if p["d"] == top]

    def streak(name: str) -> int:
        n = 0
        for k in order[order.index(key):]:
            m = ms[k]
            if any(p["name"] == name and p["d"] == m["denom"] for p in m["attend"]):
                n += 1
            else:
                break
        return n

    cpath = HERE / f"{key}.content.json"
    c = json.loads(cpath.read_text())
    words = c.get("kinkinWords", {})
    missing = [n for n in full if n not in words]
    if missing:
        sys.exit(f"皆勤の人のひとことが無い: {missing}（content.json の kinkinWords に足す）")

    floor = max(1, top - 3)
    winners = sorted(
        ({"name": n, "streak": streak(n), "word": words[n]} for n in full),
        key=lambda w: -w["streak"],
    )
    others = [{"name": p["name"], "d": p["d"]} for p in cur["attend"] if floor <= p["d"] < top]
    others.sort(key=lambda p: -p["d"])
    md = lambda s: f"{int(s[5:7])}/{int(s[8:10])}"  # noqa: E731  "2026-10-31" → "10/31"
    out = {
        "denom": denom,
        **({"best": top} if top < denom else {}),
        "winners": winners,
        "others": others,
        "note": f"{md(cur['from'])}〜{md(cur['to'])} に配信のあった{denom}日が分母。同じ日に何枠あっても1日で、朝6時より前に始まった続きの枠は前の日に数えています。",
    }
    people, newcomers, frames = cur["people"], cur["newcomers"], cur["frames"]
    # 数だけを入れる。札の下の文は月ごとに人が書くので、書いてあれば残す
    old = c["opening"].get("stats") or []
    c["opening"]["stats"] = [
        {"n": str(n), "unit": unit, "label": (old[i].get("label") if i < len(old) else None) or label}
        for i, (n, unit, label) in enumerate(
            [
                (denom, "日", "配信のあった日"),
                (frames, "枠", "朝までの続きも入れて"),
                (newcomers, "人", "はじめましての人"),
                (people, "人", "しゃべってくれた人"),
            ]
        )
    ]
    c["newcomers"]["count"] = newcomers
    c["newcomers"]["note"] = f"今月はじめてコメントしてくれたのは{newcomers}人でした。"
    # エンディングの1行に数を添える形（11月まで。全角の空白のうしろが数）のときだけ、数を直す
    if "\u3000" in c["ending"]["sub"]:
        head = c["ending"]["sub"].split("\u3000")[0]
        c["ending"]["sub"] = f"{head}\u3000{denom}日・{frames}枠・{people}人"
    cpath.write_text(json.dumps(c, ensure_ascii=False, indent=1) + "\n")
    print(f"content.json: 日 {denom} / 枠 {frames} / はじめまして {newcomers} / しゃべった人 {people}")

    dst = HERE / f"{key}.kinkin.json"
    dst.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(f"{dst.relative_to(ROOT)}: 分母 {denom} / 皆勤 {[(w['name'], w['streak']) for w in winners]} / 一覧 {len(others)}人（{floor}日以上）")


if __name__ == "__main__":
    main()
