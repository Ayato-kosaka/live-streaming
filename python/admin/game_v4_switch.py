"""島のくらし Ver.4 の**切り替えの目印** `gameConfig/switch` を読む・書く入口
（移行の仕様 `docs/island-game-v4-migration.md` 表3-1・表3-4 の 5-1・5-6・5-7。VM-8・VM-32・VM-35）。

    Actions > 管理スクリプトを実行 > script = game_v4_switch
    ARGS: {}                                         … 読むだけ（1バイトも書かない）
    ARGS: {"mode": "stop", "cutoverAt": 1797778800000} … 5-1 止める（T は ms か、"2026-12-20T00:00:00+09:00"）
    ARGS: {"mode": "check"}                          … 5-6 運営の確かめ（T はいまの値を引き継ぐ）
    ARGS: {"mode": "v4"}                             … 5-7 開ける（このあとは、この入口からは書けない）
    ARGS: {"mode": "v3"}                             … 開ける前の戻し（VM-32・VM-35。stop か check から）

## なぜ要るか

切り替えの当日、目印を書く入口が無ければ、運営は本番の書類を手で書き換えるしかない。手で書くと、
開けたあとに戻す・確かめを飛ばして開ける、という仕様が禁じる動きを止めるものが無い。

## 守り（`decide` が持つ。書く前に、いまの値を読んで決める）

- **`v4` から先は書かない**（VM-35「開けたあとは戻さない」。前へ直す）。`v4` を `v4` に書き直すのも断る
  （`cutoverAt` は後片付けの14日の起点なので、開けたあとに動かさない）
- 段の順を飛ばさない: `check` は `stop` からだけ、`v4` は `check` からだけ（5-6 の確かめを飛ばして開けない）
- 知らない段（`stop`・`check`・`v4`・`v3` の外）は断る
- `stop`・`check`・`v4` は保守の窓の時刻 T（`cutoverAt`）が要る。`stop` で決め、そのあとは変えない
  （`check`・`v4` で違う T を渡したら断る）
- `{}` は読むだけ。読むときは `readonly()` で包み、書く口を叩いたら止まる
- 書くのは `mode` と `cutoverAt` の2つだけ（混ぜて書く。市場を止める時刻 `marketStopAt` は触らない）

## 出さないもの

目印は人を指す字を持たない。出すのは段と時刻（日本時間）だけ。
"""

import datetime
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

CONFIG = "gameConfig"
SWITCH = "switch"
# `functions/src/game/v4/shape.ts` の `SwitchMode` と同じ並び
MODES = ("v3", "stop", "check", "v4")
# 段 → その段へ書いてよい、いまの段（None は「無い・読めない」）
FROM = {
    "stop": (None, "v3", "stop", "check"),
    "check": ("stop", "check"),
    "v4": ("check",),
    "v3": (None, "v3", "stop", "check"),
}
# T が要る段
NEED_T = ("stop", "check", "v4")
JST = datetime.timezone(datetime.timedelta(hours=9))


def current(raw) -> dict:
    """書類の中身を、`shape.ts` の `switchOf` と同じ読みにする（読めなければ mode は None）。"""
    o = raw if isinstance(raw, dict) else None
    mode = o.get("mode") if o and o.get("mode") in MODES else None

    def at(x):
        return x if isinstance(x, (int, float)) and not isinstance(x, bool) else None

    return {"mode": mode, "cutoverAt": at(o.get("cutoverAt")) if o else None,
            "marketStopAt": at(o.get("marketStopAt")) if o else None,
            "exists": o is not None}


def parse_t(v):
    """T を ms にする。ms の整数か、時差つきの ISO 8601。読めなければ None。"""
    if isinstance(v, bool):
        return None
    if isinstance(v, int) and v > 0:
        return v
    if isinstance(v, str):
        try:
            d = datetime.datetime.fromisoformat(v)
        except ValueError:
            return None
        if d.tzinfo is None:
            return None
        return int(d.timestamp() * 1000)
    return None


def jst(ms) -> str:
    if ms is None:
        return "無し"
    return datetime.datetime.fromtimestamp(ms / 1000, JST).strftime("%Y-%m-%d %H:%M JST")


def decide(cur: dict, a: dict):
    """書くかどうかを決める。(書く中身 or None, 理由) を返す。書かないときは中身が None。"""
    if not a:
        return None, "読むだけ"
    extra = set(a) - {"mode", "cutoverAt"}
    if extra:
        return None, f"知らない入力: {' '.join(sorted(extra))}"
    want = a.get("mode")
    if want not in MODES:
        return None, f"知らない段: {want!r}（{' / '.join(MODES)} のどれか）"
    now = cur["mode"]
    if now == "v4":
        return None, "いまが v4（開けたあとは戻さない。VM-35）"
    if now not in FROM[want]:
        return None, f"{now or '無し'} から {want} へは書かない（段を飛ばさない）"
    doc = {"mode": want}
    if "cutoverAt" in a:
        t = parse_t(a["cutoverAt"])
        if t is None:
            return None, "cutoverAt が読めない（ms の整数か、時差つきの ISO 8601）"
        if want in ("check", "v4") and cur["cutoverAt"] is not None and t != cur["cutoverAt"]:
            return None, "T は stop で決めたものから変えない"
        doc["cutoverAt"] = t
    elif want in NEED_T:
        if cur["cutoverAt"] is None:
            return None, "T（cutoverAt）が要る"
    return doc, "書く"


def show(log, label: str, cur: dict) -> None:
    log.info("目印|%s: 段=%s 書類=%s T=%s 市場を止める時刻=%s", label,
             cur["mode"] or "読めない", "在る" if cur["exists"] else "無い",
             jst(cur["cutoverAt"]), jst(cur["marketStopAt"]))


def run(fs, a: dict, log) -> int:
    """読む → 決める → 書く → 読み直す。0=読めた・書けた / 1=断った。"""
    ref = fs.collection(CONFIG).document(SWITCH)
    snap = ref.get()
    cur = current(snap.to_dict() if snap.exists else None)
    show(log, "いま", cur)
    doc, why = decide(cur, a)
    if doc is None:
        if a:
            log.error("目印|書きません: %s", why)
            return 1
        log.info("目印|%s", why)
        return 0
    ref.set(doc, merge=True)
    after = ref.get()
    got = current(after.to_dict() if after.exists else None)
    show(log, "書いたあと", got)
    if got["mode"] != doc["mode"]:
        log.error("目印|読み直した段が違います")
        return 1
    return 0


def main() -> int:
    from _fs import args, db, log, notice, readonly

    a = args()
    client = db()
    fs = readonly(client) if not a else client
    rc = run(fs, a, log)
    notice(f"game_v4_switch: {'読むだけ' if not a else ('書いた' if rc == 0 else '断った')}")
    return rc


if __name__ == "__main__":
    sys.exit(main())
