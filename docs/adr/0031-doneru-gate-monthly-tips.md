# 0031 Doneru が期間の終わりの翌日まで入っていないときは、投げ銭を数えない

- 日付: 2026-11-30
- 状態: 採用
- 決めた人: 運営（設計: 数える前に Doneru の札を見て止める・下見の合図）
- 仕様の条: `docs/spec/monthly-review.md` MR-4a

## 状況

Doneru の取り込みが 11/17 から 11/30 まで止まっていた（#406。cookie 切れ）。そのあいだの 11/28 に、
月末の授賞式の投げ銭ランキングを `python/admin/monthly_tips_run.py`（`run_admin_script.yml`）で数えた。
run は緑で、ログにも何も出なかった。11/18〜11/27 の Doneru のぶんが抜けて、
**2位と3位が入れ替わったまま配信で発表された。**

数える道具は「Doneru がいつまで入っているか」を一度も見ていなかった。入っていない日の寄付は
BigQuery に行が無いので、0円として黙って数えられる。材料はもう在った——Firestore
`islandDoneruHealth/last` の `okDay`（`python/doneru_health.py` が毎晩書く。古いほうへしか倒れない）で、
`python/ingest_down.py` が同じ札を読んで #406 を開けていた。

## 決定

1. `monthly_tips_run.standing()` は、BigQuery を引く前に `okDay` を見る。`okDay` が期間の終わりの日以前なら、
   `::error::` を1行出して止める（終了コード 1）
2. 札が無い・`okDay` が読めない・未来の日付・読みに行って落ちたときも止める
3. 下見でわざと数えるときだけ `{"doneru_stale_ok": true}` を渡す。止めずに `::warning::` を出して続ける。
   下見の順位は授賞式に使わない
4. 卓上カレンダー（`python/admin/calendar_top.py`）も `standing()` を借りているので、同じ関所を通る。
   オーナーの実額の表（`python/admin/tips_sealed.py`）は問い合わせを写していて `standing()` を通らないので、
   BigQuery を引く前に同じ `doneru_gate()` を呼ぶ（同じ `doneru_stale_ok` を受ける。問い合わせを寄せるのは別の作業）
5. 札の読み方は `ingest_down` の `read_note()`・`days_since()` を借りる

## 理由

- **「翌日」で切る**: `okDay` は最後に入った実行の日。取り込みは日本時間の朝に走るので、その日の実行が運ぶのは
  前の晩までと、その日の朝まで。`okDay` が終わりの日と同じなら、終わりの日の夜の寄付が抜けうる
- **読めないときも止める**: 読めないことと入っていることは別（`docs/island-standards.md` 10章）。
  `ingest_down` は札が無いと黙る側に倒すが、あちらは issue を開けるかの判断で、外れても issue が1本出ないだけ。
  こちらは外れると、違う順位が配信で読まれる
- **止める場所を `standing()` にする**: 月末と卓上カレンダーが同じ1本を通る。借りる側が増えても、ここを通るだけで関所も通る
- **読み方を借りる**: 写すと、片方だけ直した日に「issue は閉じたのに、ここは止まる」（またはその逆）が起きる

## 捨てた案

- **止めずに `::warning::` を足すだけ**: 11/28 は run が緑なのを見て順位を使った。緑のまま注意を足しても、
  表だけ読む運用では読まれない
- **BigQuery の Doneru の最後の寄付の日で見る**: 寄付が無かった日と、入っていない日を見分けられない
- **`doneru_stale_ok` を置かない**: 配信の前に途中の順位を見たい日がある。既定を止めるにして、合図は `true` の1つだけにした

## 影響

- 変えたもの: `python/admin/monthly_tips_run.py`（`doneru_gate()`・`standing()` の頭・`main()` の `doneru_stale_ok`）・
  `python/admin/calendar_top.py`（同じ合図を渡す）・`python/admin/tips_sealed.py`（BigQuery の前に同じ関所）・`python/admin/calendar_top_selftest.py`（関所は新しい見張りに任せて通す）
- 足したもの: `python/admin/monthly_tips_run_selftest.py`（札が新しい・古い・無い・下見の4つと `tips_sealed` の1つ、対照5本）
- 手順: `.claude/skills/monthly-review/SKILL.md` 2章の投げ銭の行に、止まったときの読み方
