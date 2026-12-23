"""着せ替えで自分のキャラクターが出なかった人の状態を数える。**読むだけ。件数だけを出す。**

    Actions > 管理スクリプトを実行 > script = wear_shelf_census   ARGS = {}

なぜ要るか。着せ替えの板は、キャラクターの書類が在っても**棚（`wardrobe`）が空**の人をあやとの姿にしていた
（`docs/island-game-v4-screens.md` VU-35）。状態の表（`site/components/wardrobe/self.ts`）のどの行に
何人いるかを見る。**このリポジトリは公開で、Actions のログも誰でも読める。** 名前・チャンネル・uid・書類IDは出さない。
"""

import re
from collections import Counter
from pathlib import Path

RESIDENTS = Path(__file__).resolve().parents[2] / "site" / "content" / "residents.ts"


def rows(chars: list, users: list, roster: dict, game: set) -> list:
    """状態ごとの件数の行。

    Args:
        chars: キャラクターの (書類ID, channelId か None, 棚の枚数, いまの1組が在るか)
        users: ログインした人の (uid, channelId か None)
        roster: 焼いた名簿の channel → 書類ID
        game: 島のくらしの書類が在る uid
    """
    by = {}
    for i, ch, n, _ in chars:
        if ch:
            by.setdefault(ch, []).append(n)

    def state(ch) -> str:
        if not ch:
            return "チャンネルを結んでいない"
        hit = by.get(ch, [])
        if len(hit) == 1:
            return "書類が在り、棚が空" if hit[0] == 0 else "書類が在り、棚に絵が在る"
        if ch in roster:
            return "名簿でだけ結ばれている"
        return "2件当たって決めない" if hit else "キャラクターが居ない"

    out = [f"キャラクターの書類 {len(chars)}・channelId が在る {sum(1 for c in chars if c[1])}・"
           f"棚が空 {sum(1 for c in chars if c[2] == 0)}・いまの1組が無い {sum(1 for c in chars if not c[3])}"]
    for title, some in (("ログインした人", users), ("うち島のくらしの書類が在る人", [u for u in users if u[0] in game])):
        got = Counter(state(ch) for _, ch in some)
        out.append(f"{title} {len(some)}: " + "・".join(f"{k} {v}" for k, v in got.most_common()))
    return out


def main() -> None:
    from _fs import db, log, readonly

    fs = readonly(db())
    chars = []
    for s in fs.collection("islandCharacter").stream():
        d = s.to_dict() or {}
        shelf = sum(1 for _ in fs.collection("islandCharacter").document(s.id).collection("wardrobe").stream())
        chars.append((s.id, d.get("channelId") or None, shelf, bool(d.get("images"))))
    users = [(s.id, (s.to_dict() or {}).get("channelId") or None) for s in fs.collection("islandUsers").stream()]
    game = {str((s.to_dict() or {}).get("uid") or s.id.split("_", 1)[-1]) for s in fs.collection("gamePlayers").stream()}
    text = RESIDENTS.read_text(encoding="utf-8")
    roster = {m[2]: m[1] for m in re.finditer(r'icon: "([^"]+)"[^}]*?channel: "([^"]+)"', text)}
    for line in rows(chars, users, roster, game):
        log.info("件数| %s", line)


if __name__ == "__main__":
    main()
