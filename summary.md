## 応援所の端末別の動画（テストの支払い・実機ではない）— 撮れた

面: https://ayato-arigato.com・1台 500円（テストの支払い）・メッセージ「いつも見てます」

| 端末 | 動画 | 長さ・大きさ | 金額 | 支払いの画面の通貨 | 紙の移り |
| --- | --- | --- | --- | --- | --- |
| iPhone の Safari | `device-iphone.mp4` | 47.1秒・1.6MB・540×1080 | ボタン | 円を選んだ | checking→recorded |
| Android の Chrome | `device-android.mp4` | 46.9秒・1.8MB・540×1260 | ボタン | 円を選んだ | checking→recorded |
| LINE の中のブラウザ | `device-line.mp4` | 46.7秒・1.4MB・540×1018 | ボタン | 円を選んだ | checking→recorded |
| パソコンの Chrome | `device-pc.mp4` | 47.3秒・1.5MB・1280×930 | ボタン | 円を選んだ | checking→recorded |

LINE のログインする前: 面 出た・困ったときはこちら 開いた・「LINE や X、Instagram から開いたら」がこの画面で多いことに 入っている（`device-line-signedout.png`・`device-line-help.png`）

| 確かめ | 結果 | 中身 |
| --- | --- | --- |
| iPhone の Safari: 払って「届きました」まで | ○ | done・紙 checking→recorded |
| iPhone の Safari: islandSiteTips が livemode: false・額 500 | ○ | livemode false・額 合う・paid |
| iPhone の Safari: 支払いの画面の値のある欄が塗られている | ○ | 値のある欄 5・板 5 |
| iPhone の Safari: 動画が書けた | ○ | 47.1秒・1.6MB・540×1080 |
| iPhone の Safari: 帯の字が幅 540 の中（書き出した動画で測る） | ○ | 1行目 1行・16px・字幕 27px・右端 518/529（見込み 518）・下端 109/160・8コマ |
| Android の Chrome: 払って「届きました」まで | ○ | done・紙 checking→recorded |
| Android の Chrome: islandSiteTips が livemode: false・額 500 | ○ | livemode false・額 合う・paid |
| Android の Chrome: 支払いの画面の値のある欄が塗られている | ○ | 値のある欄 5・板 5 |
| Android の Chrome: 動画が書けた | ○ | 46.9秒・1.8MB・540×1260 |
| Android の Chrome: 帯の字が幅 540 の中（書き出した動画で測る） | ○ | 1行目 1行・16px・字幕 27px・右端 518/529（見込み 518）・下端 109/160・8コマ |
| LINE の中のブラウザ: 払って「届きました」まで | ○ | done・紙 checking→recorded |
| LINE の中のブラウザ: islandSiteTips が livemode: false・額 500 | ○ | livemode false・額 合う・paid |
| LINE の中のブラウザ: 支払いの画面の値のある欄が塗られている | ○ | 値のある欄 5・板 5 |
| LINE の中のブラウザ: 動画が書けた | ○ | 46.7秒・1.4MB・540×1018 |
| LINE の中のブラウザ: 帯の字が幅 540 の中（書き出した動画で測る） | ○ | 1行目 1行・16px・字幕 27px・右端 518/529（見込み 518）・下端 109/160・8コマ |
| パソコンの Chrome: 払って「届きました」まで | ○ | done・紙 checking→recorded |
| パソコンの Chrome: islandSiteTips が livemode: false・額 500 | ○ | livemode false・額 合う・paid |
| パソコンの Chrome: 支払いの画面の値のある欄が塗られている | ○ | 値のある欄 5・板 5 |
| パソコンの Chrome: 動画が書けた | ○ | 47.3秒・1.5MB・1280×930 |
| パソコンの Chrome: 帯の字が幅 1280 の中（書き出した動画で測る） | ○ | 1行目 1行・19px・字幕 32px・右端 609/1269（見込み 609）・下端 121/130・8コマ |
| LINE: ログインする前の面と「困ったときはこちら」を撮れた | ○ | {"signedOut":true,"help":true,"inappFirst":true} |
| 本番の豚（fund.box.island）が動かない | ○ | 同じ |
| 台帳 islandTips に入らない | ○ | 1877→1877件 |
| 本番の支払い（livemode: true）が増えない | ○ | 7→7件 |
| 本番のアラートの1枚が動かない | ○ | 比べた |
| 試しの人が残っていない | ○ |  |
| 試しの回が応援所の道のりの数（islandSteps）に入らない | ○ | 面が送った段 41回・口が書いた印 0枚 |

### 真似では確かめられないこと（動画に映らない）

| 端末 | こと | なぜ真似で見えないか | どこで見るか |
| --- | --- | --- | --- |
| ぜんぶ | Google のログインの画面（YouTube でログイン → アカウントを選ぶ → 許可） | 試しの人はカスタムトークンで入る。Actions から本物の Google の画面は通せない（人の確認が出る） | あやとの実機（iPhone・Android・PC） |
| ぜんぶ | 本物の文字の板（キーボード）が出たときに、金額と「内容を確認する」が隠れないか | 真似の端末には文字の板が無い（`tip_screens.mjs` の `softKeys` が画面の背を縮めて真似る） | 実機 |
| ぜんぶ | Apple Pay・Google Pay | Apple Pay は Safari（WebKit）の `ApplePaySession` が要り、Chromium には無い。Google Pay は支払いの用意のあるブラウザでしか出ない | 実機 |
| iPhone | Safari のポップアップの止め方（押してから間があくと、ログインの窓を開かせない） | Chromium はポップアップを止めない。面は止められたら同じ画面のまま移る道（redirect）に切り替えるが、その道は真似では通らない | iPhone の実機 |
| iPhone | Safari の見た目（下のアドレスバーの伸び縮み・字の太さ・入ったときの拡大） | 描くのは Chromium。画面の大きさと UA だけを iPhone 13 にしている | iPhone の実機 |
| LINE | LINE の中での Google のログインの断り（「このブラウザまたはアプリは安全でない可能性があります」） | Google が断るのは本物の LINE の中の画面。真似は UA の字を替えただけで、Google の画面にも行かない | LINE の実機。面は「困ったときはこちら」の『LINE や X、Instagram から開いたら、ログインできない』で Safari・Chrome へ案内する |
| LINE | LINE の上の帯・下の帯・「ブラウザで開く」のメニュー | LINE が自分で描く帯で、面の外。真似は見える背を低くしただけ | LINE の実機 |
| Android | Chrome の「ページを翻訳」の帯・文字の大きさの設定 | 端末の設定で、真似には無い | Android の実機 |
| PC | ブラウザの拡大（125%・150%）・Windows の字 | 真似は 100%・Linux の字 | PC の実機 |

動画と絵: 枝 `review-media/tip-devices`。面に出すのは `device-<端末>.mp4` と `device-<端末>.webp` を `site/public/tip/howto/` へ
