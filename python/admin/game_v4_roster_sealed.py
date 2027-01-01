"""島のくらし Ver.4 の利用者ごとの進み具合を、**封をして**運営の手元に返す。読むだけ。

    python3 python/sealed_run.py game_v4_roster_sealed '{}' --out <手元のファイル>
    続き: '{"skip": <nextSkip>}'

レベルと図鑑の率は、ここでは計算しない。経験値と図鑑の鍵だけを返し、手元でゲーム本体の式
（`functions/src/game/v4/`）に通す（式の写しを持たないため）。

**Firestore は `readonly()` で包む。1バイトも書かない。** ログと注記に出すのは件数だけで、
名前・uid・値は封の中にしか入れない（このリポジトリは公開で、Actions のログも誰でも読める）。
封の中にも uid とチャンネルIDは入れない（使わないので）。
"""

import gzip
import json
import sys
import time

from _fs import args, db, log, need, notice, readonly
from _seal import chunks, pack, seal

PLAYERS = "gamePlayers"
HOBBIES = ("travel", "cook", "gourmet", "photo", "pet")
MAX_PARTS = 9  # 注記は1つの段で10件まで。1件は件数に使う


def text(v) -> str:
    return v.strip() if isinstance(v, str) else ""


def name_of(u: dict, ch: dict) -> tuple:
    """島に出す名前（`youtubeOwner.ts` の `islandName` と同じ順）と、その出どころ。"""
    if text(u.get("handle")):
        return text(u["handle"]), "handle"
    if text(u.get("channelId")) and text(u.get("name")):
        return text(u["name"]), "name"
    for k in ("handle", "name", "title"):
        if text(ch.get(k)):
            return text(ch[k]), "channel"
    return "", "none"


def num(v) -> float:
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else 0


def row(p: dict, u: dict, ch: dict, keys: dict) -> list:
    name, src = name_of(u, ch)
    dex = p.get("dex") if isinstance(p.get("dex"), dict) else {}
    mask = 0
    for k in dex:
        mask |= 1 << keys[k]
    xp = p.get("xp") if isinstance(p.get("xp"), dict) else {}
    hob = p.get("hobbies") if isinstance(p.get("hobbies"), dict) else {}
    return [name, src, int(bool(u.get("admin"))), num(p.get("residentXp")),
            [num(xp.get(h)) for h in HOBBIES], [int(bool(hob.get(h))) for h in HOBBIES],
            int(num(p.get("updatedAt")) // 1000), int(num(p.get("made")) // 1000), format(mask, "x")]


def main() -> int:
    a = args()
    (pubkey,) = (need(a, "pubkey"),) if not isinstance(need(a, "pubkey"), (list, tuple)) else need(a, "pubkey")
    skip = int(a.get("skip") or 0)
    client = readonly(db())
    docs = sorted(((s.id, s.to_dict() or {}) for s in client.collection(PLAYERS).stream()), key=lambda x: x[0])
    live = [(i, d) for i, d in docs if d.get("v") == 4 and d.get("made")]
    log.info("書類 %d 件・Ver.4 で始めた人 %d 人", len(docs), len(live))

    page = live[skip:]
    while True:
        names = sorted({k for _, d in page for k in (d.get("dex") or {})})
        keys = {k: i for i, k in enumerate(names)}
        rows = []
        for i, d in page:
            uid = text(d.get("uid")) or i.split("_", 1)[-1]
            u = client.collection("islandUsers").document(uid).get().to_dict() or {}
            cid = text(u.get("channelId"))
            ch = (client.collection("islandChannels").document(cid).get().to_dict() or {}) if cid else {}
            rows.append(row(d, u, ch, keys))
        nxt = skip + len(page)
        out = {"at": int(time.time()), "docs": len(docs), "live": len(live), "skip": skip,
               "nextSkip": nxt if nxt < len(live) else None, "hobbies": HOBBIES, "keys": names, "rows": rows}
        lines = chunks(pack(seal(gzip.compress(json.dumps(out, ensure_ascii=False).encode(), mtime=0), pubkey)))
        if len(lines) <= MAX_PARTS or len(page) <= 1:
            break
        page = page[:max(1, len(page) * MAX_PARTS // (len(lines) + 1))]
    if len(lines) > MAX_PARTS:
        log.error("1人ぶんでも注記に入りません")
        return 1
    notice(f"game_v4_roster_sealed: {len(live)}人のうち {len(page)}人・書いた数 0")
    for ln in lines:
        notice(ln)
    return 0


if __name__ == "__main__":
    sys.exit(main())
