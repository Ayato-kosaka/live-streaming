"""**何を取って、何を取らないか。1件ずつ理由つき。**

## 決め方

取るのは「失ったら取り戻せないもの」だけ。3つに分けて考える。

1. **人が書いたもの** — 視聴者さんの付箋・企画・旅の日記・あやとが手で紐付けた
   対応表。**どこからも作り直せない。** 必ず取る
2. **機械が焼き直せるもの** — 毎晩 BigQuery から作り直しているもの。
   **取らない。** 一晩で戻るものに毎晩の代金を払わない
3. **外から二度と取れないもの** — `chat_messages`。YouTube のアーカイブが
   消えたら終わり。重いが取る（増えたぶんだけ）
4. **人が撮ったもの** — 旅の写真の実体（Storage）。**1と同じ理由で必ず取る。**
   Firestore に入っているのは参照だけなので、**参照を取っただけでは
   取れていない**（下の `PHOTOS`）

## 「念のため全部」にしない

`islandChannels` は 2,260件で Firestore の書類の6割を占めるが、
`python/island_channels.py` が**毎晩ぜんぶ作り直している。** 取っても
一晩で同じものが戻るだけなので、取らない。

## 知らない入れ物が出てきたら

**取る。そして知らせる。** 分類していないものを黙って落とすと、
新しく作った入れ物が誰にも気づかれないまま退避から漏れる。
「分類し忘れ」で失うより、余分に取るほうが安い（Firestore は全部で 1MB）。

## 下の入れ物（サブコレクション）

**表を分けて、名指しで取る**（下の `SUBS`）。親を取っても下は付いてこない。
知らないかたちは見張りが `::warning::` で知らせるだけで、取らない
（`classify_sub` の注釈）。
"""

# ---------------------------------------------------------------- Firestore

# **取る。** 名前 → なぜ取るか
KEEP = {
    "islandNotes": "視聴者さんの書いた字（付箋）。どこからも作り直せない",
    # `islandIdeas` と `islandNextPlans` は #1281 で消した（2026-11-23）。字は
    # 期限の無い退避 `retired_docs` にある（`python/admin/collection_drop.py`）
    "islandStreamEvent": "その日の出来事。採らなかった視聴者さんの提案も字を残して入っている。動画を結んだのは人の作業",
    "islandPolls": "問いと票。人が立てた問い",
    "islandDonors": "どねID ↔ YouTube の対応表。**あやとが手で紐付けたもの。**人の作業は戻らない",
    "islandUsers": "名前と写真を出してよいという本人の意思表示。**同意は作り直せない**（鍵は作り直せる）",
    "island": "島の状態の書類（`state`）。北欧旅の着いた日・終わった日はあやとが書いた事実。数字は焼き直せる",
    "nordicLog": (
        "旅の日記。**人しか書けない。**画面は焼き込み（`site/content/nordic.ts` の "
        "NORDIC_LOG）に移ったので、もう増えない。**入れ物は消さない**"
    ),
    "islandStreamEventImage": "写真の実体への参照。これが無いと、置き場に実体があっても辿れない",
    "nordicPhotos": "同上の旧。#288 の 2-c でまだ読んでいる",
    "islandCharacter": (
        "住人の絵の索引。呼び名と並び順は人が手で入れたもので作り直せない。"
        "**そして、絵の実体へ辿る合言葉つき URL がここにしか無い。**"
        "失うと、置き場に絵が残っていても1枚も取り出せなくなる"
        "（python/backup/photos.py はここを鍵束として使う）"
    ),
    "islandTips": (
        "投げ銭の台帳。BigQuery から作り直せる**ことになっている**が、"
        "毎晩の再実行は7日ぶんだけで、しかも islandDonors の紐付けを通す。"
        "**お金の記録を「たぶん戻る」に賭けない**"
    ),
    "islandFundSuperChats": (
        "豚の貯金箱のスパチャの控え。**手で入れたぶん（`manual-…`）と、GAS から"
        "移した16件が混ざっている。** BigQuery から作り直せるのは片方だけで、"
        "**しかもその BigQuery 側が YouTube 側のバグで消えることがある**"
        "（あやとの言・2026-09-11）。消えたら「いくら集まったか」が分からなくなる"
    ),
    "islandStampLine": (
        "LINE スタンプに乗せる、住人のことば（#716）。**本人が書いた字で、"
        "どこからも作り直せない。** `islandCharacter` の呼び名からも、"
        "BigQuery のコメントからも戻らない——**選んだのも書いたのも人。**"
        "\n\n"
        "**長いあいだ、この表に名前が無かった。** 取れてはいた"
        "（`classify()` が「分からないものは取る」に倒している）が、"
        "そのとき出るのは `run.py` の `::warning::` 1行だけで、赤くならない。"
        "**`island-db.md` 3.1 が「戻らない。人の字」と書いている正本のうち、"
        "この表に無い唯一の1本だった**（2026-10-13 に数えた）"
    ),
    "islandFundSpends": "貯金箱から出したお金。**あやとが手で入れる。**どこからも作り直せない",
    "islandFundGoals": "貯金箱の目標。人が決めた数字",
    "islandFundConfig": (
        "Doneru の鍵（#639）。**失うと豚の貯金箱から Doneru のぶんが丸ごと消える。**"
        "取り直すには Doneru の管理画面に入れる人が要る——機械では戻せない"
    ),
    "islandGoal": (
        "**旧。** GAS の `Goals` を写しただけの1書類で、#639 でもう誰も読まない。"
        "**消さずに取る**——鍵の写しが入っていて、戻すときの最後の1本になる"
    ),
    "islandVisits": "1日1書類の訪問者数。**BigQuery から出せない**（#291 の実測）。過去は数え直せない",
    "islandSteps": "応援所の道のりの、1日1書類の人数（#1480・決定の記録 0028）。ほかのどこからも数え直せない",
    "islandFlow": "着いた面と来かたごとの、1日1書類の人数（#1262・決定の記録 0125）。ほかのどこからも数え直せない",
    "islandTally": "入口ごとの見えた人・押した人と、ゲームとログインの段の、1日1書類の人数（決定の記録 0143）。ほかのどこからも数え直せない",
    "islandHearts": "誰が押したかの重複よけ。失うと押し直せて、付箋のハートの数が壊れる。31件しかない",
    "islandPollVotes": "同上（票の重複よけ）",
    # 島のくらし（ゲーム。#1466・docs/island-game.md G-90〜）。**どれも遊んだ人の手の跡で、
    # どこからも作り直せない。** 下の入れ物（ジュエルの台帳 `gamePlayers/*/jewels`・数え札
    # `gameIsland/*/shards`）は、下の `SUBS` で取っている。**親と組で戻す**——親だけ
    # 戻すと、ジュエルは0枚に、島の料理の数は次の1分のまとめで0に戻る（理由は `SUBS`）
    "gamePlayers": "島のくらし（一人ずつの持ち物・レシピ・作った数・進んでいる用事）。遊んだ人の手の跡で、作り直せない",
    "gameIsland": "島の開き（みんなで数えた料理の数と、開いたかまど・建物）。数え直す元が無い",
    "gameListings": "市場の出品。**品と売れたコインを預かっている。**失うと、出した人の品と代金が消える",
}

# **取らない。** 名前 → なぜ取らないか
SKIP = {
    "islandChannels": (
        "**毎晩ぜんぶ作り直している**（python/island_channels.py の「2,243人いる。"
        "毎日ぜんぶ書き直すと〜」）。一晩で戻る。**書類の6割がこれ**"
    ),
    "islandCards": "islandTips × islandStreamEventImage からの導出（python/island_cards.py）。焼き直せる",
    "nordicDays": (
        "#202 で islandTips へ移した旧。**もう読んでいないし、書いてもいない**"
        "（2026-10-13。毎晩2本が書き続けていたのを止めた。"
        "`python/nordic_supporters.py` の頭に、消す前に数えた11行がある）"
    ),
    "islandRate": "その日限りの回数カウンタ。日付が変わればどのみちリセットされる（#291 の 3-a）",
    "islandRemote": "遠隔操作のつなぎ。その場限り",
    "rouletteSessions": "ルーレット1回ぶん。その場限り",
    "monthlyReview": "OBS 同期のその場限り。次の月末配信で作り直る",
    "streamChatHealth": "取り込みの健康状態。次の晩に戻る",
    "islandFundHealth": "毎晩の掃除が通ったかの札（`last` 1書類）。次の晩に書き替わる",
    "islandGoalHealth": (
        "**役目が終わった札**（`last` 1書類）。#614 で毎晩の写しが何晩続けて"
        "書けなかったかを覚えていたが、#639 でその写しごと畳んだ。もう誰も書かない"
    ),
    # **自分が置いた札を、自分で取らない。** 取ると、退避の中に
    # 「その退避が通ったか」が入る入れ子になって、読むときに混乱する
    "islandBackupHealth": "この退避そのものの札（`last` 1書類）。次の晩に書き替わる",
    "islandDoneruHealth": "Doneru の額が取れているかの札。次の晩に書き替わる",
    "islandFundDonations": (
        "Doneru の寄付の写し（`python/doneru_ledger.py`）。"
        "正は BigQuery `doneru_donations`（そちらは退避している）。焼き直せる"
    ),
    "islandFundReplay": "配信にもう一度アラートを出すための1件。その場限り",
    "islandHere": "いま島にいる人。60秒で消える入れ物",
    "islandVotes": "#171 で口を畳んだ。本番に0件（collection_drop.py の DEAD）",
    "streamChatMessages": "配信中だけ溜める。翌日 BigQuery の chat_messages に入る",
    "streamChatRuns": "配信1本ぶんの栞。配信が終われば用済み",
    # 島のくらし Ver.4 の、切り替えの前の試しの書類（段2 #1763・PR #1785）。**取らないと
    # 移行の仕様で決めてある**（`docs/island-game-v4-migration.md` 表1-2 の下の注・VM-38）
    "gameTrial": (
        "Ver.4 の口を切り替えの前に本物の取引で試す、運営と `GAME_TESTERS` だけの書類"
        "（`gameTrial/{接頭辞}_{uid}`。移行の仕様 VM-38）。**消えても困らない**——始めから"
        "やり直せ、移行の道具も読まない。目印が `v4` になったあとは口からも辿れず、後片付け（VM-36）で消す"
    ),
}

# ---------------------------------------------------------------- 下の入れ物（サブコレクション）

# **取る。** かたち `"<親>/*/<下>"` → なぜ取るか。
#
# 読みかたは run.py の `dump_subs`: **かたちごとに `collection_group(<下>)` を1本だけ**
# 流し、親の入れ物が `<親>` のものだけ残す。親の書類ごとに問い合わせると、
# 遊んだ人の数だけ問い合わせが増える。置き場の行は上と同じ表で、
# `collection` にかたち、`doc_id` に書類のフルパスが入る
# （戻すときは `restore.py --collection '<親>/*/<下>'`。`*` を引用符でくるむ）
SUBS = {
    "gamePlayers/*/jewels": (
        "ジュエルの台帳（1件ずつ出どころつき。決定の記録 0056 決定5）。投げ銭で付いた数は"
        "`islandSiteTips` から数え直せるが、**使った残り（`left`）・取り消し・テストと運営の"
        "ぶんはここにしか無い。** 親の `gamePlayers` だけ戻すと、持っていたジュエルが0枚になる"
    ),
    "gameIsland/*/shards": (
        "料理の数え札。**島の料理の数（親の `cooks`）は、数え札だけから作り直している**"
        "（`functions/src/game/reducer.ts` の `rollup`・`store.ts` の `islandNow`）。"
        "親の書類は1分ごとのまとめの写しで、**親だけ戻すと、次のまとめで全部の数が0に戻る。**"
        "開いたかまど・建物（`open`）は親に残る（閉じない）が、次を開くまでの数は消える。"
        "前にここへ「失っても1分ぶん」と書いていたのは逆で、失うのは全部"
    ),
    "islandCharacter/*/wardrobe": (
        "着せ替えの棚（#1564・決定の記録 0040）。**どの絵を棚に持つかと名前は、あやとが手で"
        "足したもの。** 描き直す前の1組もここに入る。絵の実体（`island/wardrobe/`）へ辿る"
        "合言葉つき URL もここにしか無い（**実体のほうは、まだ `photos.py` が取っていない**）"
    ),
}

# **取らない**下の入れ物。かたち → なぜ取らないか。
# 見張り（run.py の `SUBCOL_PROBE`）が知らないかたちを見つけたら、
# `SUBS` かここに理由と一緒に足す。どちらにも無いあいだは `::warning::` が出続ける
SUB_SKIP: dict[str, str] = {
    # `gamePlayers/*/jewels` を `collection_group("jewels")` で読むと一緒に返る（`dump_subs`）
    "gameTrial/*/jewels": (
        "Ver.4 の試しの書類の、試しのジュエルの台帳（時間短縮を切り替えの前に確かめるため。"
        "`docs/island-game-v4-migration.md` 表8-6）。親の `gameTrial` と同じく**消えても困らない**"
        "（VM-38）。本番のジュエルは `gamePlayers/*/jewels` で取っている"
    ),
}

# ---------------------------------------------------------------- BigQuery

# 名前 → (取り方, なぜ)
#   "inc"  … 増えたぶんだけ（ingested_at を栞にする）
#   "full" … 毎回まるごと（小さいので分ける意味が無い）
BQ = {
    "chat_messages": (
        "inc",
        "**外から二度と取れない。** 配信のアーカイブが消えたら終わり。"
        "135,427行 / 161MB。**JSON にすると 269MB あるので、まるごとは毎晩取らない。**"
        "追記しかされない表（MERGE の鍵が video_id + event_id）で、"
        "取り込んだ時刻 ingested_at が1行ずつ入っているので、そこを栞にできる。"
        "直近の増えかたは1晩 450〜800行（1.7MB）",
    ),
    "doneru_donations": (
        "full",
        "974行 / JSON 676KB。Doneru の口から取り直せるが、**どこまで遡れるかの保証が無い。**"
        "まるごとでも1MB を切るので分けない",
    ),
    "videos": (
        "full",
        "763行 / JSON 292KB。動画そのものは YouTube から引き直せるが、"
        "**取り込みのリトライ状態（last_error_code・次にいつ試すか）は引き直せない。**"
        "事故のあと取り込みを再開するのに要る",
    ),
    "doneru_ingest_runs": (
        "full",
        "14行 / 2KB。**cookie のセッションが何日持ったかの記録**（python/config.py）。"
        "過ぎた時間は測り直せない。ただ同然なので取る",
    ),
}

# ---------------------------------------------------------------- 写真の実体

# **取る。** 置き場の名前のかたち → なぜ取るか。
#
# Firestore の側（`islandStreamEventImage` / `nordicPhotos`）は上の KEEP に
# 入っているが、**あれは参照だけ。** 実体はここ。参照だけ取って実体を
# 取らないのは、鍵だけ持って家を持たないのと同じ。
PHOTOS = {
    "island/characters/": (
        "住人の絵の実体。**視聴者さんが描いて送ってくれたもので、どこからも"
        "作り直せない。** 539件・337,784,452 バイト（2026-09-13 実測）で、"
        "**置き場のほぼ全部がこれ。** 索引（`islandCharacter`）から辿れるのは"
        "533件（98人・絵のある枠166・原寸166・幅ごとの版367）。"
        "**幅ごとの版は原寸から焼き直せる**（python/admin/characters_rebake.py の"
        " `bake()`）が、**原寸だけで 319,271,977 バイト＝94%** なので、"
        "焼けるものを外しても取る量がほとんど減らない。**それなら533件ぜんぶ取る。**"
        "戻すときに焼き直しの一手が要らない。"
        "置き場の539件との差6件は、焼き直しで置き換わった古い png/jpg で、"
        "索引がもう指していない（characters_rebake.py は古い png を消さない）。**追わない**"
    ),
    "nordic/photos/": (
        "旅の写真の実体。**人が撮ったもので、どこからも作り直せない。**"
        "3枚・2,422,958 バイト（2026-09-13 実測）。**置き場全体の 0.7% しかない。**"
        "はじめ「544枚・340MB の写真が1枚も入っていない」と数えたのは、"
        "**置き場ぜんぶの数を写真の数として読んだ**ため（docs/island-misses.md #75）。"
        "写真そのものは退避の初回から3枚とも入っている。"
        "取り方は python/backup/photos.py（**Storage の IAM を1つも通らず、"
        "Firestore の url 欄の合言葉つき URL から取る**）"
    ),
}

# どの入れ物の、どの欄に置き場の名前が入っているか。
# **2つは同じ実体を指している**（islandApi.ts が貼るときに両方へ同じ
# 書類IDで書く）。名前で1本にまとめてから数える
PHOTO_DOCS = {
    "islandStreamEventImage": "storagePath",
    "nordicPhotos": "path",
}

# キャラクターの絵の索引が、どの入れ物のどこにあるか。
# `islandCharacter/{id}.images.{plain|scene}` の下に、原寸（`url`）と
# 幅ごとの版（`sizes.{幅}`）の合言葉つき URL が入っている
# （`functions/src/islandCharacter.ts` の `saveRole`）。
# 写真と違って**置き場の名前を持った欄が無い**ので、名前は URL からほどく
# （`photos.storage_path`）。
# **幅の一覧はここに持たない。** 口が読み返すのは 128/256/640 だけだが、
# 置き場にはそれ以外の幅が残っていることがある。退避は
# 「取りこぼすより余分に取る」ほうへ倒す（この file の頭の決め方）
CHARACTER_COL = "islandCharacter"
CHARACTER_ROLES = ("plain", "scene")

# 置き場の名前のかたち。**いまは絞り込みに使っていない**（Storage を
# 数えに行かず、Firestore の索引をそのまま辿るため）。
# 書いてあるのは「どういう形の名前が入るか」の控え。
# パスに書類IDが入っていて、貼り直しでも上書きしない作り（islandApi.ts の
# `nordic/photos/<日>/<id>.<拡張子>`・cacheControl は immutable）。
# **一度置かれた実体は変わらない**ので、まだ写していないものだけ写せばよい。
# 毎晩まるごと写すと、17日目には17日ぶんを17回写すことになる。
PHOTO_BUCKET_SUFFIX = ".firebasestorage.app"
PHOTO_PREFIX = "nordic/photos/"


def classify(name: str) -> tuple[bool, str, bool]:
    """コレクション名 → (取るか, 理由, 分類済みか)。"""
    if name in KEEP:
        return True, KEEP[name], True
    if name in SKIP:
        return False, SKIP[name], True
    # 分類していないものは取る。取りこぼすより余分に取るほうが安い
    return True, "**まだ分類していない入れ物。** 取りこぼさないよう取ってある", False


def is_sub(name: str) -> bool:
    """`--collection` に渡された名前が、下の入れ物のかたちか。"""
    return "/" in name


def split_sub(pattern: str) -> tuple[str, str]:
    """`"<親>/*/<下>"` → (親, 下)。**かたちが違えば落ちる**（1段だけ・真ん中が `*`）。"""
    parts = pattern.split("/")
    ok = len(parts) == 3 and parts[1] == "*"
    if not ok or not parts[0] or not parts[2] or "*" in parts[0] + parts[2]:
        raise ValueError(f"下の入れ物のかたちは '<親>/*/<下>' です: {pattern!r}")
    return parts[0], parts[2]


def shape_of(path: str) -> str:
    """書類のフルパス → その書類が入っている入れ物のかたち。

    `gamePlayers/<id>/jewels/<id>` → `gamePlayers/*/jewels`。書類IDは `*` にして、
    最後の書類IDは落とす。深いもの（`a/<id>/b/<id>/c/<id>`）は `a/*/b/*/c` になり、
    `SUBS` のどれにも当たらない
    """
    parts = path.split("/")
    return "/".join(p if i % 2 == 0 else "*" for i, p in enumerate(parts[:-1]))


def classify_sub(pattern: str) -> tuple[bool, str, bool]:
    """下の入れ物のかたち → (取るか, 理由, 分類済みか)。

    **分類していないものは取らない**（上の `classify` と逆）。見張りが見るのは
    入れ物ごとに頭の数件だけなので、「知らないものは全部取る」を約束できない。
    代わりに `::warning::` で知らせて、ここに足してもらう
    """
    if pattern in SUBS:
        return True, SUBS[pattern], True
    if pattern in SUB_SKIP:
        return False, SUB_SKIP[pattern], True
    return False, "**まだ分類していない下の入れ物。** いまの退避は取っていない", False
