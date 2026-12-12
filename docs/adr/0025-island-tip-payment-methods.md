# 0025 島の投げ銭の支払い方法は、コードで絞らず、Stripe のダッシュボードの支払い方法の設定に任せる

- 日付: 2026-11-28
- 状態: 採用（0077 で一部を置き換え）
- 決めた人: 運営（設計: 絞る場所・設定の受け方・出す支払い方法）
- 仕様の条: `docs/island-api.md` 13章「`/tip/checkout` が受け取るもの・受け取らないもの」の支払い方法

## 状況

島の支払いの画面（Stripe Checkout）は、コードで `allowed_payment_method_types: ["card"]` に絞っていた（`functions/src/tip.ts`）。
Apple Pay・Google Pay はカードの中で出るが、Link（2回目からワンタップ）と、あとで入れる PayPay（Stripe の審査のあと）は、
ダッシュボードで有効にしても画面に出ない。

Stripe の計画（implementation planner）に照らしたとき、勧められた改善がこれ1つだった（#1469、2026-11-28 のコメント）:
支払い方法を Stripe の画面で管理する形にすれば、PayPay と Link をそのまま出せる。

## 決定

1. **支払いの画面を作るときに、支払い方法を絞らない**（`allowed_payment_method_types` も `payment_method_types` も渡さない）
2. **どれを出すかは、Stripe のダッシュボードの支払い方法の設定（Payment Method Configuration）が決める。** 出すのはカード・Link・Apple Pay・Google Pay。**コンビニ払いは出さない**（届くまで日がかかる）。PayPay は Stripe の審査のあと
3. **設定の ID（`pmc_…`）は環境変数 `STRIPE_TIP_PMC` で受ける。** 無い・形が違うときは渡さず、アカウントの既定の設定が出る
4. 特商法の表記の「支払い方法」は、設定で出しているものだけを書く。PayPay は使えるようになるまで書かない

## 理由

- **ダッシュボードに任せる**: 支払い方法を足す・外すたびに Functions を配り直さなくてよい。PayPay の審査が通った日に、ダッシュボードで足せば出る
- **ID を環境変数で受ける**: 本番とテストで設定の ID が違う。コードに書くと、片方の環境で支払いの画面が作れなくなる
- **形が違えば渡さない**: 形の違う字を渡すと、Stripe が支払いの画面そのものを断る（400）。投げ銭ごと止めるより、既定の設定で出すほうが害が小さい
- **後から確定する支払いが入っても壊れない**: 知らせは `payment_status` を見て、払われていないものは書かない。確定の知らせ（`async_payment_succeeded`）で書く（決定の記録 0023）。だからコードで絞らなくても、払われていない投げ銭がアラートに出ることはない

## 捨てた案

- **コードで並べる**（`allowed_payment_method_types: ["card", "link", "paypay"]`）: 足すたびに配り直す。ダッシュボードで止めても、コードが出せと言い続ける
- **設定の ID をコードに書く**: 本番とテストで違う（上）

## 影響

- `functions/src/tip.ts`（`tipPaymentConfig`。支払いの画面に `payment_method_configuration` を渡す）、`functions/selftest/tip_selftest.mjs`（絞らない・渡す・形の違う ID の3本と対照）
- `site/app/tokushoho/page.tsx` の「支払い方法」
- **ダッシュボードで設定を作って入れるのは、運営の手**（本番とテスト）。`STRIPE_TIP_PMC` を Functions の `.env` へ書く配りの道（`.github/workflows/firebase-functions-deploy.yml`）は、ワークフローを触る別の PR で足す。足すまでは既定の設定が出る
