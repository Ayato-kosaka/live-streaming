# 0023 島の投げ銭は、知らせ・画面の確かめ・1時間ごとの照合の3つから同じ1本で書き、照合の見つけたものは issue に映す

- 日付: 2026-11-28
- 状態: 採用（あやとを呼ぶところは置き換え → 0142）
- 決めた人: あやと（求め: 払ったのに記録されないを起こさない）／運営（設計: 書く道・照合・確かめの口・後から確定する支払い）
- 仕様の条: `docs/island-api.md` 13章（「届いたかを確かめる」「Stripe と照合する」）・12章の表、`docs/island-db.md` の `islandSiteTips.via` と `islandFundHealth/tipReconcile`、`docs/island-money.md` 2章、`docs/island-tickets.md`「全部には入れない」

## 状況

島の投げ銭（決定の記録 0017）は、Stripe の知らせ（`checkout.session.completed`）を受けた口が `islandSiteTips` に書くだけだった。
あやとの言葉（#1469）:

> 視聴者さんがお金を支払ったにもかかわらず、自社DBに登録されない…ということは、サービスの信用を崩壊させます

2026-11-28 に口を読んで、次を確かめた。

| | いま | 起きること |
| --- | --- | --- |
| 1 | 取引が投げると、`islandApi.ts` の外側の `catch` が 500 を返していた。**試しには1本も無かった** | 守りがいつ外れても赤くならない |
| 2 | `checkout.session.async_payment_succeeded` / `_failed` を受けていない | 後から確定する支払い（PayPay・コンビニ）は、完了の知らせが `unpaid` で来て書かれず、確定の知らせは捨てられる。**払ったのに記録されない** |
| 3 | 知らせが届かない（宛先の設定違い・署名の鍵の入れ替え・3日を超える止まり）と、どこにも入らない | 同上。しかも誰も気づかない |
| 4 | 支払い画面の戻り先は `/tip?done=1` で、画面はそれだけで「届いた」を出す | 記録に入ったかを確かめていない |
| 5 | 支払い画面を作る口に、1回ぶんの印が無い | 連打で支払い画面が2枚できる（2回払える） |

## 決定

1. **払われた1件を書くのは `recordPaid`（`functions/src/tip.ts`）1本。** 呼ぶのは知らせ・画面の確かめ・照合の3つで、3つとも同じ取引に入る。書類IDは Session の ID で、取引の中で「もう在るか」を見るので、**どの順に何回来ても1件・豚は1回。** どの道で書いたかを `islandSiteTips.via`（`webhook`・`status`・`reconcile`）に残す
2. **書けなかったら 503 を返す**（知らせ・確かめの口の両方）。Stripe は 2xx を受け取るまで3日送り直してくる。書いた直後に落ちても、送り直しは `already` になる
3. **後から確定する支払い**: `async_payment_succeeded` は完了（払い済み）と同じ道で書く。`async_payment_failed` は**書かない**（「失敗」の行も作らない。お金は動いておらず、Stripe に残っている）。完了の知らせが `unpaid` なら `processing` として書かない
4. **届いたかを確かめる口 `GET /tip/status?session=…`**: ログイン必須。**答えるのは払った本人だけ**（記録があれば `islandSiteTips.uid`、無ければ Stripe の Session の `metadata.uid`）。よその人・でたらめ・形違いは**どれも同じ 404**。返すのは状態（`recorded`・`processing`・`unpaid`・`failed`・`expired`）と額だけ。Stripe で払い済みなのに記録が無ければ、`recordPaid` で書いてから `recorded` を返す。**払った直後の画面なので、アラートとチャットも鳴らす**（知らせより先に来ても1回だけ）
5. **支払い画面を作る口は `body.attempt`（1回ぶんの合言葉。16〜64字の英数字と `-` `_`）を受け、Stripe の idempotency key（`tip-checkout-{uid}-{attempt}`）にする。** 同じ合言葉で同じ中身なら同じ支払い画面が返る。同じ合言葉で別の中身なら 409。無ければ鍵なしで作る（古い画面）
6. **戻り先は `/tip?done=1&session={CHECKOUT_SESSION_ID}`。** 画面は `session` で 4 の口に聞いてから「届いた」を出す。`done=1` は `session` を読まない古い画面のための残り
7. **1時間ごとの照合（`functions/src/tipReconcile.ts`）を Functions の定期実行で回す**（毎時17分）。Stripe の、Session を作ってから7日以内の、島の印つきで払い終わったものと `islandSiteTips` を1件ずつ合わせる
   - 記録が無い → `recordPaid` で書く。**アラートもチャットも鳴らさない**（「知らせない」の札）。豚には1回だけ足す
   - 払ってから30分より新しい → **触らない**（知らせと確かめの口に任せる。先に照合が書くと、その1件はアラートが鳴らないまま）
   - 額・本番かどうか・返金の状態が食い違う → **直さない**
   - 結果は札 `islandFundHealth/tipReconcile` 1枚に、数と ID の頭（16字）だけ書く
8. **照合の札を issue に映すのは `python/tip_watch.py`（GitHub Actions）。** issue は1本（札 `tip-watch`・`待ち-システム`）。書けなかったもの・食い違いがあればあやとを呼ぶ。照合が書いたもの（＝知らせが届いていない）・照合が止まっている・見られなかったときも開く（呼ばない）。何も無ければ閉じる。**新しい表・管理画面は作らない**

## 理由

- **書く道を1本に**: 2本あると、片方だけ直した日に「台帳には在るのに豚に無い」が起きる。取引も「もう在るか」も1か所なら、知らせと確かめと照合が同時に来ても1件
- **確かめの口も鳴らす**: 画面が知らせより先に聞いたとき、確かめの口が黙って書くと、あとの知らせは `already` になり、**その投げ銭はアラートに1度も出ない**
- **照合は鳴らさない・30分待つ**: 照合が見つけるのは知らせが届かなかった1件で、早くても払ってから30分〜1時間半後。そのころのアラートは別の投げ銭の流れの中に割り込む。待つのは、こちらが 503 を返した回に Stripe が送り直す時間を残すため
- **食い違いを直さない**: 額が違うのは、Stripe の作り直し・手で書き換えた記録・こちらの不具合のどれか。機械がどちらかに寄せると、正しいほうを消すことがある
- **Functions の定期実行に置く**: 書く道（`recordPaid`）と Stripe の鍵が、知らせを受ける口と同じ箱で済む。GitHub Actions の定時実行は、このリポジトリでは何時間も遅れて走る（`.github/workflows/bake_down.yml` の頭）。1時間ごとの約束が守れない
- **issue に映すのは Actions**: issue を立てる仕組み（`python/run_watch.py`・`ticket_labels.should_ping`）は Actions に在り、`GITHUB_TOKEN` で書ける。Functions から立てるには GitHub の鍵を Functions に置くことになる。**札を挟むと、Actions に Stripe の鍵を配らずに済む**うえ、照合そのものが止まったことも札の古さで分かる（見張りが見張られる側と別の箱にいる）
- **失敗の行を作らない**: 読む側（`python/fund_box.py` の `island_counts()`・`functions/src/fundDesk.ts`）は `status` が `paid` のものだけを数えるので害は無いが、記録が「払われた1件の置き場」でなくなる。何が落ちたかは Stripe にある

## 捨てた案

- **照合を Actions で Python に書く**: 書く道が2本になる（取引・豚・アラートの写し）
- **照合を Actions で、`functions/lib` の `recordPaid` を読んで回す**: 道は1本だが、同じ書き込みが2つの箱から走り、Stripe の鍵を Actions に配る。定時実行の遅れも残る
- **Functions から直に issue を立てる**: GitHub の鍵（個人のトークンか App）を Functions に置くことになる。あやとの操作が要り、鍵が1本増える
- **未解決を見る管理画面か表を作る**: あやとの「不要なDB、API、管理画面の新設」をしない。issue の一覧で足りる
- **確かめの口は書かずに状態だけ返す**: 知らせが届かない晩に、払った人の画面が「処理中」のまま止まる
- **完了の知らせを待たずに、戻り先だけで「届いた」を出す**（いまの形）: 記録に入ったかを誰も確かめていない

## 影響

- `functions/src/tip.ts`（`recordPaid`・確かめの口・知らせの 503 と後から確定・合言葉と戻り先）、`functions/src/tipReconcile.ts`（新しい）、`functions/src/islandApi.ts`（取り付けと定期実行 `tipReconcile`）、`functions/src/index.ts`
- `functions/selftest/tip_selftest.mjs`（異常系と照合の足・対照 `TIP_BREAK`）、`functions/selftest/api_trust_selftest.mjs`（口の一覧）、`python/tip_watch.py` と `python/tip_watch_selftest.py`
- `.github/workflows/tip_watch.yml`（札を issue に映す。別の PR）
- **Stripe の Webhook の宛先に、種類を2つ足す**（`checkout.session.async_payment_succeeded`・`checkout.session.async_payment_failed`）。足すまでは、後から確定する支払いは確かめの口と照合で入る（いまはカードだけなので来ない）
- 画面（`site/components/tip/`）は、戻り先の `session` で確かめの口に聞き、支払い画面を作るときに `attempt` を渡す（画面の担当。#1469）。画面が `session` を読むようになったら、戻り先から `done=1` を外す
