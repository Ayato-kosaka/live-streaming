# 0164 Amazon Pay は応援所に入れず、Amazon Pay・PayPal で払いたい人には Doneru を「ほかの払いかた」として案内する

- 日付: 2026-12-30
- 状態: 採用
- 決めた人: 運営（設計: Amazon Pay を入れない判断・案内の置き場と字。Amazon Pay は申し込みの条件と利用規定で入れられないので、あやとに選んでもらう選択肢が無い）
- 仕様の条: `docs/spec/tip-help.md` TH-8（1文足す）・TH-11（Doneru の2本を足す）
- 関係: 0017（Doneru は投げ銭の出どころの1つ）・0077・0155・0156（カードを先に大きく、ほかは下に「ほかの払いかた」・字は届く額の事実で）・#1746

## 状況

あやとの言葉（2026-12-11、配信のあとのチャット。#1746 に写した）:
> 今日話した感じだと、Amazon Payを入れてほしいって言ってくれた人が1人。

応援所の払いかたはカード（Apple Pay・Google Pay を含む）だけ。Amazon Pay を入れる道を2つ調べた（2026-12-30）。

| 道 | 結果 | 出どころ |
| --- | --- | --- |
| Stripe の支払い方法として足す | 日本の Stripe アカウントでは Amazon Pay を使えない（Amazon Pay を受けられるアカウントの国は、アメリカとヨーロッパの16か国。日本は無い） | https://docs.stripe.com/payments/amazon-pay （2026-12-30 に見た） |
| Amazon Pay と直に契約する | 申し込みのフォームが法人の登記を前提にしている。公式の案内に「現時点では個人事業主の方はご利用できません」とある。サービス利用規定の禁止カテゴリーに「寄付依頼を伴うあらゆる活動」がある | https://pay.amazon.co.jp/signup ・ https://pay.amazon.co.jp/help/6023 （2026-12-30 に見た） |

一方、あやとがもう使っている Doneru（https://doneru.jp/ayato_arigato 。`site/content/site.ts` の `LINKS` に載っている）は、Amazon Pay と PayPal で払える。

- 特定商取引法に基づく表記の支払方法に Amazon Pay と PayPal が載っている（https://support.doneru.jp/hc/ja/articles/360028951291 、2025-12-24 更新。2026-12-30 に見た）
- 視聴者さんは、先に Doneru の残高（どね）をチャージしてから投げる。残高の期限は180日で、払い戻しは無い（https://support.doneru.jp/hc/ja/articles/360029247931 、2026-12-30 に見た）
- 手数料: 応援所（Stripe のカード）は 3.6%。Doneru の Amazon Pay は 4.5% に決済代行会社の利用料が加わる（https://support.doneru.jp/hc/ja/articles/360028537532 、2020-04-18 の記事）。あやとに届く額は、応援所のカードがいちばん多い

## 決定

1. **Amazon Pay は応援所に入れない。** 島の払いかたは、これまでどおりカード（Apple Pay・Google Pay を含む）だけ。Amazon Pay・PayPal は、`TIP_PAY_WAYS` にも特商法の表記にも書かない
2. **Amazon Pay・PayPal で払いたい人には、あやとの Doneru を「ほかの払いかた」として案内する。** 最終確認の紙（「これで届ける？」）の「払う」のボタンの下に、小さなリンクを1つ置く（0156 の決定2 の「ほかの払いかた」の置き場）。字は `site/content/tip.ts` の `TIP_OTHER_WAY` 1か所に持つ
3. **困りごとに1件置く**（`p-amazonpay`）。字は事実だけで書く: 島では使えない・Doneru なら払える・あやとに届く額は応援所のカードがいちばん多い（Doneru の側の払いかたと取り違えないよう「応援所の」を付ける）・Doneru は先に残高をチャージする作りで、期限は180日・払い戻しは無い。「カードで払ってください」とは書かない（0156 の決定3）
4. **Amazon Pay がいつか応援所で使えると読める字を書かない。**「まだ」「審査」を添えない（0077 の決定2 と同じ理由）
5. 払いかたで額を変えない・上乗せしない（0156 の決定4 のまま）

## 理由

- Amazon Pay は、個人の登録では Stripe 経由でも直でも入れられない。さらに直の契約は、利用規定が寄付を求める活動を禁じている。入れられない払いかたを待たせない
- Doneru はあやとがもう使っている投げ銭の窓口で、Amazon Pay と PayPal を持っている。島の側に決済会社を増やさず、今日から Amazon Pay・PayPal の人に道ができる
- 残高の期限と払い戻しが無いことは、チャージする前に知らないと損をする事実なので、困りごとに添える
- 置き場を「払う」のボタンの下にするのは、カードの道を主のままにするため（0156 の決定2）。あらまし（入っていない人だけが見る紙）ではなく最終確認の紙に置くのは、払う人が全員通る紙だから

## 捨てた案

- **Amazon Pay と直に契約する:** 申し込みが法人の登記を前提にしていて、個人事業主は使えない。利用規定の禁止カテゴリーに「寄付依頼を伴うあらゆる活動」がある
- **決済代行を経由して Amazon Pay を入れる:** 日本の Stripe アカウントでは Amazon Pay を使えない。ほかの決済代行に移るのは、口・台帳・アラート・困りごとを2本にする作業になり（#1746 の調べ6）、Amazon Pay を求める声（1人）に見合わない
- **Doneru を `TIP_PAY_WAYS` と特商法の表記に足す:** Doneru は島の払いかたではない（支払いを受けるのも、特商法の表記を持つのも Doneru）。島の表記に書くと、島で Amazon Pay が使えると読める
- **画面にチャージ・期限・払い戻しまで書く:** 画面で仕組みを説明しない（`docs/island-standards.md` §6）。画面はリンク1つにし、事実は困りごとの件に置く

## 影響

- 仕様: `docs/spec/tip-help.md` TH-8 に1文、TH-11 に Doneru の2本（あやとの Doneru の画面・Doneru の公式のヘルプ）
- 字: `site/content/tip.ts` の `TIP_OTHER_WAY`（見出し・リンクの字・先）
- 画面: `site/components/tip/TipCheck.tsx`（「なおす」の下に「ほかの払いかた」のリンク1つ）・`site/app/tip/tip.css`
- 困りごと: `site/content/tip-help.ts` に `p-amazonpay` を1件
- 見張り: `site/selftest/tiphelp_selftest.mjs` に「Amazon Pay・PayPal と書く文は、島では使えないと言うか Doneru を言う・その件は Doneru のリンクを持つ・画面の字の行にも Doneru がある・`TIP_OTHER_WAY` の先は `LINKS` の `doneru` と同じ」を足す
- 変えないもの: `TIP_PAY_WAYS`・特商法の表記（`site/app/tokushoho/page.tsx`）・支払いを作る口（Functions）
- Doneru の規約（期限・払い戻し・払いかた）が変わったら、`p-amazonpay` とリンクの `seen` を直す
