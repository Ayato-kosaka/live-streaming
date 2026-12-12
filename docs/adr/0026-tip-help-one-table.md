# 0026 応援所の困りごとは1つの表に置き、件ごとに先に出す段と聞く先（公開・非公開）を持たせる

- 日付: 2026-11-28
- 状態: 採用（0077 で一部を置き換え）
- 決めた人: あやと（求め: #1469 の依頼の13〜18章。初心者の案内・困りごと・非公開の問い合わせ）／運営（設計: 表の形・段の鍵・聞く先の分けかた・見張り）
- 仕様の条: `docs/spec/tip-help.md` TH-1〜TH-13

## 状況

応援所（`/tip`。#1469）の視聴者さんは、IT に慣れていない人が非常に多い。Doneru では、ログインの仕方・押す所・払い方が分からない人が多かった。
#1480 は、困りごとの全一覧と、「困ったときはこちら」（応援所のどの段からも開け、いまの画面に関係する困りごとを先に出す）・付箋の Q&A・非公開の問い合わせを求めている。
この1枚は、そのうち**件の中身**（どこに置き、何を持ち、何を守るか）を決める。出す面は次の担当が作る。

件の字の誤りは、そのままお金とアカウントの事故になる。2026-11-28 にいまの画面を読んで、次の形で外しうることを数えた。

| 外しかた | 起きること |
| --- | --- |
| 払えたか分からない人に「もう一度払って」 | 二重の支払い。戻ってきた紙は「もう一度お支払いせず、確認ボタンを押してください。」と言っている（`components/tip/TipBack.tsx`）のに、困りごとが逆を言う |
| パスワード・確認コードを島に書かせる | アカウントを取られる。なりすましの入口になる |
| 二重の支払い・メールアドレスを誰でも読める付箋に書かせる | 個人の支払いとメールアドレスが公開に残る |
| まだ使えない PayPay を「使える」と書く | 支払いの画面で無いと分かって離れる（PayPay は審査待ち。#1479） |
| `/privacy` と違うことを言う（「一切取らない」） | 書いてあることと実際が食い違う。審査で見られるところ（決定の記録 0017 の周り） |
| 画面の字が変わったのに、困りごとが古い字を名指す | 「◯◯を押す」の◯◯が画面に無い |

依頼の14章の本文はこの作業箱から読めなかった（#1469 の本文と書き込み、#1480 の本文に14章の項目の写しが無い）。そこで、画面の分かれ道（`TipDesk` の表の紙・`ChannelFix` の5つの理由・`TipBack` の5つの紙・`FAIL` の8つ・`sayFailed` の2つ）を1つ残らず件にし、依頼に名前の出た困りごと（キーボードが閉じない・入れた額が戻る・二重に払ったかも・身に覚えのない請求・領収書）と、決済の案内でよく出る困りごと（カードが通らない・カード会社の確認・Apple Pay が出ない・返金）を足した。

## 決定

1. **困りごとの件は `site/content/tip-help.ts` の `TIP_HELP` 1か所に置く。** 面・文書・PR に写さない。人が読む一覧は道具（`tools/tip/tip_help_md.mjs`）で表から出す
2. **件は、先に出す段（`at`）を、応援所の段の鍵で持つ。** 戻ってきた紙のどの字か（`views`）・結べなかったどの理由か（`fixes`）は、画面の分かれ道の型の鍵をそのまま使う。「困ったときはこちら」は、いまの段の鍵で件を引いて先に出す
3. **件は、解けないときの聞く先（`ask`）を、公開か非公開かで持つ。** お金・アカウント・メールアドレス・返金・二重の支払い・個人情報の写った画面の写しは非公開
4. **手順は押す所の字を画面のとおりに書き、端末で違うときだけ iPhone・Android・パソコンに分ける**
5. **守ることは見張り（`site/selftest/tiphelp_selftest.mjs`）が数で止める。** パスワードを聞かない・払い直させない・非公開へ回す・PayPay を使えると書かない・断りは特商法の表記と同じ字・専門の言葉と絵文字と「一切」を使わない・名指す画面の字が画面に在る・公式のリンクは見た日を持つ

## 理由

業界の例を調べて、この利用者に合うやりかたを選んだ（2026-11-28 に読んだ）:

- **よくある質問を、1枚のページに離して置かない。** 英国政府（GDS）は FAQ を置かない理由を「問いは見出しより読むのが遅い」「同じことが2か所に書かれ、検索で競う」とし、「よく聞かれるなら、その中身をその場所に置く」（[GDS blog「FAQs: why we don't have them」](https://gds.blog.gov.uk/2013/07/25/faqs-why-we-dont-have-them/)）。カナダ政府も、本文から離した FAQ は「答えの宝探し」をさせると書く（[Canada.ca design guidance](https://design.cra-arc.alpha.canada.ca/en/writing/avoiding-faqs.html)）→ 件に段の鍵を持たせ、いまの画面の件を先に出す（決定2）。見出しは画面に出た字そのもの（「〜」と出た）にして、押した人が自分の困りごとをすぐ見つけられるようにする
- **症状の言葉で並べ、問い合わせの前に確かめる道を出す。** PayPay のヘルプは「決済ができない」「ログインできない」「心当たりのない利用・請求など」と症状で並べ、心当たりのない引き落としの頁は、結論（まず履歴を見る）→ 番号つきの手順 → 解けなければ問い合わせ、の順（[PayPay「トラブル・よくあるお問い合わせ」](https://paypay.ne.jp/help/trouble/)・[銀行の取引明細に利用した覚えのないPayPayからの引き落としがある](https://paypay.ne.jp/help/c0142/)）→ 説明を先に1つ、手順を番号で、聞く先を最後に（TH-2）
- **身に覚えのない請求は、まず誰の支払いかを確かめる道へ。お店に、それでもだめならカード会社に。** Stripe の利用者向けの頁は、明細に知らない名前があれば検索の道具で店を探し、店に連絡し、連絡がつかない・不正が疑わしいときは銀行（カード会社）へ、とする（[Stripe から心当たりがない請求があった場合](https://support.stripe.com/questions/charge-you-dont-recognize-from-stripe?locale=ja-JP)・[FAQ for customers of businesses using Stripe](https://support.stripe.com/questions/end-customer-faq)）→ 明細に出る名前（「AYATOJIMA」「アヤトジマ」）を書き、非公開の聞く先とカード会社を並べる（`p-unknown`）
- **確認コードは誰にも教えない、と公式が言っている。** Google は「確認コードは他のユーザーと共有しないでください」「Google が電話でコードの確認を求めることはありません」と書く（[2 段階認証プロセスを有効にする](https://support.google.com/accounts/answer/185839?hl=ja)）。忘れた人の戻しかたも、Google 自身が復元の頁と手順を持っている（[Google アカウントや Gmail を復元する方法](https://support.google.com/accounts/answer/7682439?hl=ja)）→ 島はパスワードとコードを聞かず、Google の公式の復元へ送る（TH-5）
- **短い文・1文に1つ・外来語と専門の言葉を避ける。** 出入国在留管理庁と文化庁の「在留支援のためのやさしい日本語ガイドライン」の書き言葉のステップ（情報の整理・文のわかりやすさ・外来語への注意）（[ガイドライン](https://www.moj.go.jp/isa/support/portal/plainjapanese_guideline.html)。本文の頁はこの箱から 403 で開けず、目次と概要だけを読んだ）→ 言葉の表で専門の言葉を止める（TH-4）

あわせて、聞く先を件ごとに決めるのは、「解けないとき、どこに書けばいいか」を読む人に考えさせないため。公開の付箋は答えが溜まってほかの人の助けになるが、お金とアカウントの話を書くと、それが誰でも読める場所に残る。

## 捨てた案

- **「よくある質問」の1枚のページに、全部を並べる** — 上の GDS とカナダ政府の理由。ログインで止まった人が、支払いの困りごとの中から自分の件を探すことになる
- **一覧の全文を `docs/` に Markdown で置く** — 表と文書の2か所になり、画面の字を直した日にどちらかが古くなる（`docs/README.md` P-1・`docs/island-standards.md` 33.1）。読むときは道具で出す
- **件の字を、面の部品に直に書く** — 次の担当が面を作り直すたびに字が散る。計測（どの件を開いたか）の鍵も持てない
- **端末で分けず、手順を1本にする** — キーボードの閉じかた・アプリの中で開いた画面の出かた・ポップアップの許しかた・Apple Pay と Google Pay は、端末で押す所がまったく違う。分けないと、半分の人に合わない手順になる
- **聞く先を1つ（全部、非公開）にする** — 使いかたの問いまで運営1人が受けることになり、答えが溜まらない

## 影響

- 足した: `site/content/tip-help.ts`（件と、カテゴリ・段・聞く先の表）・`site/selftest/tiphelp_selftest.mjs`（見張り）・`tools/tip/tip_help_md.mjs`（一覧を出す道具）・`docs/spec/tip-help.md`（仕様）
- 「困ったときはこちら」・付箋の Q&A・非公開の問い合わせ・計測は #1480 の次の担当（件の `id` と `at` を使う）
- 画面の字を変える担当（#1477 の名前・金額の入力、#1478 の面の作り直し）は、`says` が赤くなったら同じ PR で件を直す
- PayPay が使えるようになった日（#1479）・Google の警告が出なくなった日（#147）に、`gone` の付いた件を直す

## 確かめた公式のリンク（2026-11-28）

件の `links` に入れたものは、全部開いて中身を読んだ。

| 行き先 | 読んだ中身 | 件 |
| --- | --- | --- |
| `https://accounts.google.com/signin/recovery` | Google アカウントの復元。最初に「メールアドレスまたは電話番号」、「メールアドレスを忘れた場合」の道がある | `a-password`・`a-email` |
| `https://support.google.com/accounts/answer/7682439?hl=ja` | 「Google アカウントや Gmail を復元する方法」。復元ページへのリンクと、本人確認の質問・新しいパスワードの手順 | `a-password`・`a-email`・`c-fake` |
| `https://support.google.com/youtube/troubleshooter/3219097?hl=ja` | 「YouTube のログインに関するヘルプの表示」。パスワードを忘れた・2段階認証・アカウントの競合などの分かれ道。**「YouTube のログインは Google アカウントのパスワードを使う」の字は無い** | `a-password`・`a-code` |
| `https://support.google.com/youtube/answer/161805?hl=ja` | 「YouTube でアカウントを作成する」。「YouTube にログインするには Google アカウントを作成する必要があります」（上の一言の出どころ） | `a-need`・`a-how` |
| `https://support.google.com/youtube/answer/1646861?hl=ja` | 「YouTube チャンネルの作成」。設定 → チャンネルを作成 → 名前とハンドル | `a-need`・`a-nochannel` |
| `https://support.google.com/youtube/answer/2657964?hl=ja` | 「YouTube チャンネルのプロフィールを管理する」。Studio のカスタマイズ → プロフィール。名前が全体に出るまで数日かかる場合がある | `d-name` |
| `https://support.google.com/accounts/answer/185839?hl=ja` | 「2 段階認証プロセスを有効にする」。確認コードを共有しない・Google は電話でコードを聞かない | `a-code` |
| `https://support.google.com/accounts/answer/1721977?hl=ja` | 「複数のアカウントに同時にログインする」 | `a-nochannel`・`a-many` |
| `https://support.google.com/accounts/answer/7675428?hl=ja` | 「サポートされているブラウザでログインする」。アプリに組み込まれたブラウザではログインを拒むことがある → 通常のブラウザで開く | `o-inapp` |
| `https://support.google.com/accounts/answer/13533235?hl=ja` | 「Google アカウントと他のデベロッパーのアプリとのリンクを管理する」。リンク済みアプリから削除 | `a-revoke` |
| `https://support.apple.com/ja-jp/102524` | Safari のポップアップ。設定 → Safari →「ポップアップをブロック」 | `a-nothing` |
| `https://support.google.com/chrome/answer/95472?hl=ja` | 「Chrome でポップアップをブロックまたは許可する」。パソコンの手順だけ読めた（Android の手順は件に Chrome の画面の字で書いた） | `a-nothing` |
| `https://support.apple.com/ja-jp/108398` | 「Apple Payを設定する」。ウォレット →「＋」 | `p-wallet` |
| `https://support.google.com/wallet/answer/12058983?hl=ja` | 「Google ウォレット アプリにデビットカードまたはクレジット カードを追加する」。「ウォレットに追加」→ 支払いカード | `p-wallet` |
| `https://support.stripe.com/questions/charge-you-dont-recognize-from-stripe?locale=ja-JP` | 「Stripe から心当たりがない請求があった場合」。検索の道具・店に連絡・銀行へ | `p-unknown` |

件に入れなかった・開けなかったもの:

| 行き先 | どうだったか |
| --- | --- |
| `https://myaccount.google.com/permissions`（`/privacy` の「島への許可を取り消す」の行き先） | ログインの画面に移るので、中身は読めない。件では、開いて読めた公式のヘルプ（13533235）を指した |
| `https://support.google.com/cloud/answer/7454865?hl=ja`（未確認のアプリ） | 開発者向け。利用者が押す所（「詳細」→ 移動）は書いていないので、件には入れない。押す所は島のログインの但し書き（`components/live/SignIn.tsx` の `SignInWarn`）と同じ字で書いた |
| `https://support.stripe.com/charge-lookup` | 題（Charge lookup）しか読めなかった。件には入れない |
| `https://docs.stripe.com/receipts?locale=ja-JP` | 開発者向け。領収のメールは「顧客へのメール」の「成功した決済」が入っているとき（本番だけ）届き、ダッシュボードから手で送ることもできる。件の字（`p-receipt`）の出どころ。利用者には見せない |
| PayPay のヘルプ | 業界の例として読んだ（上の理由）。PayPay はまだ使えないので、件には PayPay の頁を入れない |
| `https://support.doneru.jp/hc/ja/articles/360035277472`（Doneru の視聴者向けの手順） | 403 で開けなかった |
| `https://www.moj.go.jp/isa/support/portal/plainjapanese_guideline.html` | 403 で開けなかった。検索の結果の目次と概要だけを読んだ |
