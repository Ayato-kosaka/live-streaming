# 島のくらし（ゲーム V1）の調べもの — 2026-12-08

「島のくらし」（ゲーム V1。#1466）を決めるために、2026-12-08 に調べたことの記録。業界の例・規約と法令・Web の広告・技術・島の絵・配信の棚卸しの5本の調べ（運営がエージェントに配ったもの）を、1枚に縮めた。何を・どの出どころで・いつ見つけたかを残す。`docs/adr/0055-island-game-v1.md` と `docs/adr/0056-game-skip-jewels-ads.md` の「調べたこと」の元はここにある。**日付の付いた記録なので、規範として読まない**（`docs/README.md` D-4）。決まったことは `docs/island-game.md` と、この2枚の決定の記録が正。ここで「推奨」「案」と書いてあっても、決定の記録が採っていなければ決まっていない。**あとから直さない。** 新しく分かったことは、日付を付けた節を末尾に足す。

出どころの札は次の6つ。文ごとに札と URL を付ける。札の無い箇条は、すぐ上の札に従う。

| 札 | 意味 |
| --- | --- |
| 公式 | 作った会社・配る会社の頁、ストアの掲載、公式の手引き・ヘルプ、開発者の話、公の機関（UNESCO・市・観光局） |
| 規約・法令 | 利用規約・ポリシー、法律・政令・省令、官庁の告示・指針・Q&A |
| 報道 | 業界紙・ゲーム誌・建築誌・一般紙の記事、論文、調査会社の推計 |
| コミュニティ | ファンの wiki・掲示板・ブログ・Wikipedia・Wikimedia Commons・bundlephobia。測った人・抜き出した人の値で、古いことがある |
| 実測 | この箱で測った・数えた。またはリポジトリと配信の記録（議事録・`facts.json`・字幕）を読んで確かめた |
| 推論 | 調べた者の計算・見立て。出どころの事実ではない |

- 頁は、ことわりが無ければ 2026-12-08 に開いた。「未確認」は出どころまで辿れなかったもの。「検索の要約だけ」は検索エンジンの要約でしか見ていないもの
- どの出どころも、数を「業界の標準」とは呼んでいない。いくつかのゲームで同じ形なら「よくある形（推論）」と書く
- リポジトリは master `4a9a1ca` を読んだ。調べの途中の表と測りの道具は作業箱に置いていて、残っていない

---

## 1. 業界（あつ森・Hay Day ほか）

### 1-1. 留守を罰しない

- Hay Day の作物は枯れない。「雨は降らないが、枯れることもない」（公式 <https://apps.apple.com/us/app/hay-day/id506627515>）
- Supercell の Sari Latvala「悪いことは本当に何も起きない」。Demirdjian「継続率が唯一の物差し」（報道 <http://www.pocketgamer.biz/supercell-looking-back-10-years-of-hay-day-part-one/>）。Timur Haussila「遊び方に正解は無い」「払うことを強いずに、便利さを売る」（報道 <https://www.deconstructoroffun.com/blog//2013/01/behind-success-of-hay-day.html>）
- あつ森は、前作まであった花のしおれを無くした（コミュニティ <https://nookipedia.com/wiki/Flower>）。留守の跡は見た目にだけ残る。雑草が増え（<https://nookipedia.com/wiki/Weed>）、1週間以上留守にすると家にゴキブリが出る（<https://nookipedia.com/wiki/Cockroach>）。貯金の利子は v1.2.0 で月 0.5% → 0.05%、上限 99,999 → 9,999 に下がった（<https://nookipedia.com/wiki/Savings>）（どれもコミュニティ）
- 見立て（推論）: ここで見た癒やし系のゲームはどれも、1日休んで失うのは見た目か機会だけ。進みは失わない

### 1-2. 毎日もどってくる理由

- あつ森は「日ごとに少しずつ遊ぶ」作り。家の増築や新しい店は現実の1〜2日かかる。夜遅く・朝早くでもすぐ変化が出るように DIY と地形づくりを足した（報道、京極あや・野上恒 <https://gamedeveloper.com/design/why-nintendo-s-new-i-animal-crossing-i-features-allow-instant-change-in-the-real-time-game>）
- あつ森の最初の13日ほどは、一晩ごとに開くものが並ぶ。フータのテント・店・住民の引っ越し・案内所の建て替え・とたけけのコンサート（コミュニティ <https://nookipedia.com/wiki/Prologue_(New_Horizons)>）
- 毎日変わるもの（どれもコミュニティ）: たぬきショッピングの品ぞろえ（<https://nookipedia.com/wiki/Nook_Shopping>）。タヌキ商店のその日の目玉の品は2倍で売れる（<https://nookipedia.com/wiki/Nook%27s_Cranny>）。カブは日曜の朝に買い、1日2回値が変わり、翌週の日曜朝5時に腐る。本人が選ぶ賭け（<https://nookipedia.com/wiki/Stalk_Market>）

| ゲーム | 戻ってくる仕掛け | 札と出どころ |
| --- | --- | --- |
| ポケ森 | 住民と頼みごとが3時間ごとに入れ替わる（06:00 UTC 起点）。果物は約3時間で実る（据え置き機は24時間） | コミュニティ <https://animalcrossingpocketcamp.wiki.gg/wiki/Animals>・報道 <https://www.pocketgamer.biz/how-does-animal-crossing-pocket-camp-monetise/> |
| 原神の探索派遣 | 4・8・12・20時間。オフラインでも進む。早く呼び戻すと報酬なし。同時は2から5まで増える | コミュニティ <https://genshin-impact.fandom.com/wiki/Expedition> |
| Stardew Valley | 現実の時計を使わない（ゲームの1日は現実の約14分）。留守のあいだ世界は止まる | コミュニティ <https://stardewvalleywiki.com/Day_Cycle> |
| Sky | 過去の季節の精霊が2週間ごとに96時間もどる。逃した衣装がまた手に入る | 公式 <https://thatgamecompany.helpshift.com/hc/en/19-sky-pc-steam/faq/1211-what-are-traveling-spirits> |
| ポケ森 コンプリート | 催しが4年の周期でくり返す（2025〜2028 のあと、また 2025 の分） | コミュニティ <https://nookipedia.com/wiki/Animal_Crossing:_Pocket_Camp_Complete> |

- 見立て（推論）: 毎日の戻りは、(a) 待ちが終わる (b) 入れ替わる・新しくなる（店の品・3時間の入れ替え・週の相場）(c) 一晩で少し世界が変わる、の3つから来る

### 1-3. はじめの数分

- あつ森（どれもコミュニティ）: 島に着いただけで 500 マイル。魚10匹・虫10匹・1日に住民と話す、でそれぞれ 300 マイル（<https://nookipedia.com/wiki/Nook_Miles>）。最初の DIY は案内つき（<https://nookipedia.com/wiki/DIY>）。最初に歩けるのは島の3分の1ほどで、川は幅3マス以上で棒、崖ははしごが要る。メニューではなく場所で区切る（<https://nookipedia.com/wiki/Town>）
- Hay Day（どれもコミュニティ）: レベル1で小麦・ニワトリ・畑6つ、はじめは 350 コインと 30 ダイヤ（<https://hayday.fandom.com/wiki/Coin>・<https://hayday.fandom.com/wiki/Diamond>）。小麦は2分で育ち1区画から2つ（<https://hayday.fandom.com/wiki/Wheat>）。パンは小麦3つ・5分・最高21コイン（<https://hayday.fandom.com/wiki/Bread>）。パン屋の開くレベルは wiki の中で2と4が食い違う（<https://hayday.fandom.com/wiki/Bakery>）。小麦が1つも無いと10本を60コインで買える（詰まらないための逃げ道）
- Hay Day の手引きの流れ: 案内役のあいさつ → なぞって刈る → なぞって植える → ニワトリにえさ → パン屋 → 最初の注文は卵3つ（報道 <https://www.gamezebo.com/walkthroughs/hay-day-walkthrough/>）。ポケ森の最初の家具づくりは1〜3分（報道 pocketgamer.biz 上記）
- 見立て（推論）: 最初の1回はすぐ報われる。最初の待ちは2〜5分。戻ってくる理由になる長い待ちは、ひとめぐり見せたあとに出す

### 1-4. 待ち時間と値打ち

Hay Day の作物（道ばたの店の最高値。コミュニティ <https://hayday.fandom.com/wiki/Crops_List>。1時間あたりは推論）:

| 作物 | 小麦 | とうもろこし | サトウキビ | トマト | いちご |
| --- | --- | --- | --- | --- | --- |
| 時間 | 2分 | 5分 | 30分 | 6時間 | 8時間 |
| 最高値 | 3.6 | 7.2 | 14.4 | 43.2 | 50.4 |
| 1時間あたり | 108 | 86 | 29 | 7.2 | 6.3 |

- 当てはめると、値打ち ≈ 2.8 × 分^0.47（推論）。時間を2倍にしても値打ちは約1.4倍。よく来る人ほど1時間あたりで得をし、来られない人も1回あたりでは損をしない
- 原神の派遣は逆向き。モラは 4・8・12・20 時間で 625・1,575・2,500・5,000 で、1時間あたりが伸びる（指数は約1.3、推論）。珍しい素材（結晶）は8時間以上でしか出ない（コミュニティ <https://genshin-impact.fandom.com/wiki/Expedition>）。長い待ちに、量だけでなく質を付ける形
- Hay Day の機械は1つずつ作り、待ち列は1〜3枠から最大9枠。パン屋は2枠から、3枠目は6ダイヤ（コミュニティ <https://hayday.fandom.com/wiki/Production_Buildings>）。日本のストアの最近の更新で、始まる前の待ち列をダイヤか広告で取り消せるようになった（公式 <https://apps.apple.com/jp/app/id506627515>、v1.68 台）
- ほか: ポケ森の家具づくりは、はじめ1〜3分から7・10・12時間まで伸びる（報道 <https://smartphones.gadgethacks.com/how-to/pocket-camp-101-everything-you-need-know-about-crafting-animal-crossing-0181307>）。クッキーラン・キングダムの時短は1分〜24時間の品で、余った分は消える（コミュニティ <https://cookierunkingdom.fandom.com/wiki/Speed-ups>）。あつ森の DIY は一瞬で、待ちは島ぜんたい・一晩の単位（コミュニティ DIY 上記）

### 1-5. 時短の値段

ポケ森の即時完成（コミュニティ <https://animalcrossingpocketcamp.wiki.gg/wiki/Crafting>）:

| 残り | 10分未満 | 30分未満 | 1時間未満 | 3時間未満 | 6時間未満 | 12時間未満 | 24時間未満 | 48時間未満 | 72時間未満 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| チケット | 1 | 2 | 4 | 15 | 30 | 55 | 100 | 180 | 250 |

- Clash of Clans の式: 1分=1ジェム、1時間=20、1日=260、1週=1,000。「長く飛ばすほど大きく割り引くのが要」。1週の時短は1分の時短より秒あたり 90.1% 安い（報道 <https://gamedeveloper.com/business/clash-of-clans-time-monetization-formulas-demistifyed>）
- Hay Day の町の建物: 給仕はビーチカフェ 2時間=5ダイヤ、映画館 3時間=6、スパ 4時間=10。工事は映画館 5時間半=37、スパ 35時間=86（コミュニティ <https://hayday.fandom.com/wiki/Cinema>・<https://hayday.fandom.com/wiki/Spa>）。**生産の時短の式は公開されていない**
- Hay Day の日本のストアのダイヤは ¥320〜¥6,400 の5段（公式 <https://apps.apple.com/jp/app/id506627515>）。日本の頁に個数は無い。米国の段（$2.29 で50個〜$109.99 で4,000個。コミュニティ <https://hayday.fandom.com/wiki/Diamond>）と1対1と**仮定すると**、1個 ¥4.3〜6.4（推論）。ポケ森は豪州の2017年の試験配信の値と、月 US$0.99 で20枚の会員（コミュニティ <https://animalcrossingpocketcamp.wiki.gg/wiki/Pocket_Camp_Club>）だけで、円の公式の表は見つからない
- 1時間の時短の値段（推論。為替は入れていない）: Hay Day の給仕なら約 ¥9〜16、映画館の工事なら約 ¥30〜43、ポケ森の日本の催しパック（1枚約 ¥4.5）なら約 ¥18。**入門のパックの値段で、1時間あたり ¥10〜30 ほど**。どの例も長いほど1時間あたり安い。「最低1個」の決まりがあると、短い時短は分あたり高くなる
- **広告1本で何分縮むかは、公式にもコミュニティにも見つからない。** Hay Day の映画チケット1日4枚は、wiki 自身が「不正確かもしれない」と札を付けている（コミュニティ <https://hayday.fandom.com/wiki/Daily_Reward>）。SimCity BuildIt の掲示板に1日約8本・1本30分の書き込みがある（コミュニティ、別のゲーム・未確認 <https://forums.ea.com/discussions/simcity-buildit-en/how-to-watch-ad-to-speed-up-production/10450379>）
- 見立て（推論）: ジュエル1つ = ¥100 で1つ = 1時間なら、これらの4〜10倍高い。ジュエルは投げ銭のお礼で売り物ではないので、値段を合わせる話ではない

### 1-6. 人と人の市場

- Hay Day の道ばたの店（Roadside Shop。どれもコミュニティ <https://hayday.fandom.com/wiki/Roadside_Shop>）:
  - レベル7から。飾り・券・ダイヤは売れない。1箱に同じ品を10まで。箱は5つから、友だちを足すと無料で12まで
  - 値段は1コインから、元値の3.6倍（切り捨て）まで。出したら取り下げられない（箱を捨てるのに1ダイヤ）。売れ残りは数日で NPC のグレッグが買う
  - 新聞の広告は5分に1回、3時間か売れたら切れる
  - **小麦の合図**: 小麦1本を1コインで、広告なしで、右端の箱に出すと「いるよ」の合図になる。相談は外の掲示板。ありふれた品を最高値で広告に出すと「助けて」の合図
- オックスフォードの Vili Lehdonvirta（F2P Summit 2014）は、Hay Day の市場を「やってはいけない例」とした。品と品を直に交換できないので、合図と外の掲示板に追いやる（報道 <http://www.pocketgamer.biz/player-to-player-economies-why-mobile-needs-to-do-it-and-how-hay-day-did-it-badly/>）
- ポケ森の市場は「友だちだけ」に売れた（v1.5.0。報道 <https://www.perfectly-nintendo.com/?p=330875>）。2018-05-31 に一部の品の値の幅を下げた（公式のお知らせをコミュニティが写したもの <https://animalcrossingpocketcamp.wiki.gg/wiki/Changes_to_Market_Box_Listing_Prices_(May_31,_2018)>）。v2.6 で、1人の買い手が1日に買える数に売り手が上限を付けられるようにした（報道 <https://animalcrossingworld.com/2019/09/gullivers-ship-updated-market-box-changes-new-happy-homeroom-classes-and-more-in-pocket-camp-v2-6/>）。コンプリート版では市場と贈り物が消えた（コミュニティ Nookipedia 上記）
- あつ森に人の市場は無い。回収ボックスは定価の8割（コミュニティ <https://nookipedia.com/wiki/Nook%27s_Cranny>）。カブは20〜660ベルで売り戻し、値動きは4つの型（コミュニティ <https://nookipedia.com/wiki/Turnip>）
- Sky はチャットの代わりに伝言のろうそくを置ける。決まりに反する文は直すまで出ない。置いたものは14日で消える（公式 <https://thatgamecompany.helpshift.com/hc/en/17-sky-children-of-the-light/faq/521-what-are-message-shrines-message-candles-and-message-boats>）
- 見立て（推論）: 出品の中の自由な選び（値の数字・品・数・置く枠・出す時刻・売り手の名前・買い手の指定）は、どれも伝言になる。Hay Day の1コインの床が、小麦の合図とコインの贈与を生んでいる。天井は、1回の高値で動かせる値打ちを抑える。買い手を選ばせず、売り手を伏せ、並びを混ぜると、狙った伝え合いの道はほぼ閉じる

### 1-7. 熟練

Hay Day の熟練（星ごとに要る生産の時間。コミュニティ <https://hayday.fandom.com/wiki/Masteries>）:

| 建物 | ★ | ★★ | ★★★ | 計 |
| --- | --- | --- | --- | --- |
| パン屋 | 35 | 140 | 560 | 735 |
| 乳製品 | 40 | 120 | 360 | 520 |
| 飼料工場 | 120 | 840 | 5,880 | 6,840 |

- 多くの建物で、★ コイン +10%（トラックの注文）、★★ 経験値 +10% か +5%、★★★ **15% 速く**。速さは15%で頭打ち。レベル15から。パンは5分→4分。熟した建物は金の星で見た目が変わる（コミュニティ 同上・<https://hayday.fandom.com/wiki/Bread>）。日本のストアの更新で「合体」「即時完了」の熟練を一部の人で試している（公式 <https://apps.apple.com/jp/app/id506627515>、v1.74.99）
- Stardew の職業: 作物の値 +10%、作物が10%速く、加工品 +40% など（コミュニティ <https://stardewvalleywiki.com/Farming>）。Palia は料理の腕で道具が開く（報道 <https://www.gameskinny.com/tips/palia-how-to-cook/>）
- 見立て（推論）: 3段で、閾値は1段ごとに3〜4倍。速さは5〜15%、値は10〜40%の幅。熟したしるしが見た目に出る。上限の無い熟練は見つからなかった

### 1-8. 言葉なしで、みんなで開く

- Hay Day の Neighborhood は1〜30人で、チャットがある（コミュニティ <https://hayday.fandom.com/wiki/Neighborhood>）。ダービーは週6日で、参加した人の数が同じ Neighborhood どうしで組む。失敗しても罰は無い。**参加が4人より少ないと届かない報酬の段があり、wiki は「既知の制限」と書く**（コミュニティ <https://hayday.fandom.com/wiki/Derby>）。GDC 2025 の講演「Designing the Derby」は中身が公開されていない（公式 <https://supercell.com/en/news/gdc-2025>）
- とびだせ どうぶつの森の公共事業: 寄付を集める係（英語版の Lloid）がいて、村の住民（NPC）も毎日少しずつ寄付する。できると式でお礼をする（コミュニティ <https://nookipedia.com/wiki/Public_works_project>）。あつ森の橋も同じ形で、翌朝できる（コミュニティ <https://nookipedia.com/wiki/Bridge>）
- 同じ島の中の非同期のやりとり（1人が木を植え、別の人があとで実を取る）を、CEDEC 2020 の講演は日記のようなやりとりと呼ぶ（報道 <https://www.gamespark.jp/article/2020/09/13/102126.html>）
- ポケモン GO のグローバルチャレンジは、世界で数千万の固定の目標（例: ロケット団とのバトル 7,500万回）。達成すると全員が得る（公式 <https://pokemongo.com/en/post/triumph-together-2024/>）
- 見立て（推論）: **1人から500人まで1つの式で回る例は見つからない。** 少人数でも進みを止めない前例は、NPC が毎日寄付する形だけ

### 1-9. 図鑑の3つの段

- あつ森の図鑑: 捕まえていない → 捕まえた → 寄贈した（コミュニティ <https://nookipedia.com/wiki/Critterpedia>）。一度手に入れた品・服はカタログに残り、買い直せる（コミュニティ <https://nookipedia.com/wiki/Catalog>）
- ディズニー ドリームライトバレー: **自分で作った料理だけ**がコレクションに入る。もらった料理は入らない（コミュニティ <https://dreamlightvalleywiki.com/Cooking>）
- 見立て（推論）: 「知らない」「持っている」「自分でした」を分けると、買えるものと努力の跡が混ざらない。市場があっても図鑑が正直に保てる。見た目の品は、どの例でも一度開けば消えない

### 1-10. 操作と画面の大きさ

- Sky は片手が既定。Jenova Chen「コントローラーを使ったことのない人は、画面に両手を同時に置かない」。両手の操作はあとから足した（公式 <https://developer.apple.com/news/?id=zm47it7t>）。ポケ森は「歩きたいところをタップ」（報道 <https://www.pocketgamer.com/animal-crossing-pocket-camp/review/>）
- 押せる大きさの下限: Apple 44×44pt（公式 <https://developer.apple.com/design/human-interface-guidelines/buttons>）、Android 48×48dp（公式 <https://developer.android.com/guide/topics/ui/accessibility/apps>）、WCAG 2.2 の 2.5.8（AA）24×24 CSS px・2.5.5（AAA）44×44（公式 <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html>）
- あつ森の島は 7×6 の42区画、1区画 16×16 マス（コミュニティ <https://nookipedia.com/wiki/Acre>）。かけ算で 112×96 マス、砂浜と海の縁を含む（推論）。建物は博物館・タヌキ商店 7×4、自宅 5×4（古い書き込みは 3×5）で、数え方で1マスずれる（コミュニティ <https://www.belltreeforums.com/threads/specifics-on-building-sizes.497903/>）。外のカメラは傾けるだけで自由には回らない（コミュニティ <https://game8.co/games/Animal-Crossing-New-Horizons/archives/284569>）
- **あつ森の歩く速さ・島を横切る時間は、英語・日本語とも見つからない**（走ると「少し速い」とだけ。報道 <https://www.gamerevolution.com/guides/640213-how-to-run-in-animal-crossing-new-horizons-nintendo-switch>）。要るなら Switch とストップウォッチで測る。画面に出す部品の数（HUD の密度）の拠り所も見つからない

### 1-11. 課金と広告の例

| ゲーム | 有料の通貨で買えるもの | 札と出どころ |
| --- | --- | --- |
| Hay Day | 広い。枠・時短・足りない品・飾り・ダービー・ルーレット | コミュニティ <https://hayday.fandom.com/wiki/Diamond> |
| ポケ森 | 時短・素材・枠・特別な家具・フォーチュンクッキー（くじ） | コミュニティ <https://animalcrossingpocketcamp.wiki.gg/wiki/Leaf_Ticket> |
| Palia・ドリームライトバレー | 見た目だけ | 公式 <https://store.epicgames.com/p/palia-faq-8094eb>・<https://store.epicgames.com/p/disney-dreamlight-valley-faq-97ebca> |
| クッキーラン・キングダム | 時短のパック（週5回まで） | コミュニティ <https://cookierunkingdom.fandom.com/wiki/Shop> |

- **有料の通貨を時短だけに絞ったゲームは、調べた中に無い。** 島の決まりはどれよりも狭い（推論）。Hay Day のダイヤは無料でも手に入り（はじめ30・実績477ほか）、使う前に2回押しの確認を選べる（コミュニティ Diamond 上記）
- ポケ森は 2024-11-28 に終わり、2024-12-02 に有料のコンプリート版が出た。アプリ内課金は無く、会員の「作る時間を短く」・市場・贈り物は消えた（コミュニティ Nookipedia 上記）。日本で ¥2,000、約1万8千件・4.8（公式 <https://apps.apple.com/jp/app/id6547834967>、2026-12-08 に見た値）
- Hay Day は公式に、店の取引・ミステリーボックス・生産の「時短」・映画チケットで広告を見せる。若い人のアカウントには見せない（公式 <https://support.supercell.com/hay-day/en/articles/in-game-advertisements.html>）
- AdMob の手引き: 報酬は「アプリ内課金を傷つけるほど大きくしない」。よく効くリワード広告は、毎日来る人の5割超が見て、8割が見終わる（公式 <https://admob.google.co.in/home/resources/rewarded-ads-playbook/>）
- **1日の広告の上限に共通の基準は無い。** Google も上限を決めていない（規約・法令 <https://support.google.com/admanager/answer/7496282>）

### 1-12. 少人数の運営と、日本の市場

- あつ森の季節ものはゲームの暦で回る（コミュニティ <https://nookipedia.com/wiki/DIY_recipe>）。無料の大きな更新は v2.0（2021年11月）が最後（報道 <https://www.nintendolife.com/news/2021/10/animal-crossing-new-horizons-version-2-0-will-be-the-games-final-major-free-update>）。Hay Day の Avellar は、新しいものに毎回付き合う義務を感じさせると飽きられる、と言う（報道 <http://www.pocketgamer.biz/supercell-looking-back-on-10-years-of-hay-day-part-two/>）
- あつ森は日本で800万本を超えた（2024年12月。報道 ファミ通 <https://www.famitsu.com/article/202412/28997>）。ポケ森の推計の売上は、2018年9月に約81%が日本（報道 Sensor Tower <https://sensortower.com/blog/animal-crossing-pocket-camp-revenue-50-million>）、2021年11月に約67%（報道 <https://www.pocketgamer.biz/animal-crossing-pocket-camp-surpasses-250-million>）
- 見立て（推論）: 少人数なら、暦で回る季節ものを1度書いて毎年くり返す。限定で消さず、再来させる。全部に参加しなくてよい作りにする

### 1-13. この調べが出した推奨（推論）と、決定の記録

業界の調べは最後に島への推奨を並べた。**全部が推論で、どれも業界の標準ではない**と調べ自身が書いている。待ちは短・中・長の3段（3〜5分・60〜120分・8〜12時間）で、珍しい素材は長い待ちから。時短の換算は A「ジュエル1つで、長さによらず用事が1つ終わる」か B「長さの段の表」で、どちらも1日3〜5回まで・期限なし。広告は1日3〜5回、1回30分か残りの半分。市場は基準の 70〜150% の4〜5段の値、売り手を伏せ、24〜72時間売れ残ったら NPC が7〜8割で買う。熟練は料理ごとに3段（5・20・60回）で合計15〜25%。かまどの開きは `max(床, ceil(係数 × 直近7日の活動人数))` に NPC の毎日の寄付。図鑑は「？・知っている・作った」。片手のスティックとタップで歩き、カメラは回さない。

決定の記録 `0056` は、このうち A 案（捨てた案の1つ目）と「ジュエルに期限を付けない」を採らなかった。資金決済法の期限（2-3）を先にした。どの推奨を採ったかの正は `docs/island-game.md` と2枚の決定の記録。

---

## 2. 規約・法令・広告

**法律の助言ではない。結論は全部、条件つき。** 「確かめた」は一次の頁・PDF・e-Gov の本文を調べた者が自分で開いたもの。当てはめはどれも推論。

### 2-1. 前提: 島の投げ銭は、何として売っているか（2026-12-08 のリポジトリ。実測）

- `/tokushoho`（`site/app/tokushoho/page.tsx`）は**サービス**を売る。選んだちゅ～るの数とメッセージを、配信のアラートと配信のチャットに出す。配信していないときの支払いは出さない。物の発送は無い。1ちゅ～る=1円、¥100 から。返金は二重払い・システムの不具合のときだけ。YouTube のチャンネルでのログインが要る
- Stripe Checkout の品の説明は `functions/src/tip.ts` の `PRODUCT_WHAT`「メッセージを、あやとの配信のアラートに出します」。配信していないときの投げ銭も受け付け、画面には出ないが、貯金箱と順位には数える（`docs/island-money.md` 1章）
- 島の投げ銭には、もう特典が2つ付いている。額で選べる配信エフェクト（`docs/adr/0036`・`0038`）と、あやと島カード
- #1405 は、Stripe の日本が個人への寄付を断るので、寄付ではなく「メッセージを配信のアラートに出す」サービスとして見せる、と結んでいた。買った額を超えるボーナスコインは景品表示法に当たる、とも書いていた。#1479 のコメント（2026-11-29）: Stripe の本番の審査は通った（`charges_enabled: true`）。PayPay は「一般」で申し込んだ。理由は「応援は払ってもコンテンツが届かず、メッセージが配信に出るだけ」。2026-12-02: JCB・Diners・Discover は JCB の確認待ちで止めた
- `/privacy`（`site/app/privacy/page.tsx`）は「広告には使いません」「アクセス解析や広告の仕組みは使っていません」と約束し、Google API Services User Data Policy（Limited Use）を守ると書いている。利用規約の面は `site/app/` に無い

### 2-2. Stripe

- 制限業種（2026-09-22 更新。規約・法令、確かめた <https://stripe.com/legal/restricted-businesses>、日本語 <https://stripe.com/jp/legal/restricted-businesses>）:
  - 「制限」は Stripe の追加の確認が要るもの。承認はサービスごとで、取り消せる。コンテンツへの投げ銭は「制限」だが、**自分のサイトで直接配る作り手は事前の承認が要らない**。個人間の送金は禁止
  - 法定通貨でない通貨と預かり残高: 「**売り手が持つ残高・クレジットは、上限がかかることがある**」。ゲーム内通貨・アイテムの販売は、**仮想世界の運営者でなければ**禁止
  - 日本で禁止: 「**個人への寄付**」。特商法の表示が無い事業
- 投げ銭は、提供した品・サービス（コンテンツなど）に対して払うもの。日本では個人への寄付を扱えない（規約・法令、確かめた <https://support.stripe.com/questions/requirements-for-accepting-tips-or-donations>）。SSA 一般条項（2026-09-28 改定）1.2(a)(ix): 禁止・制限業種は、書面の事前の承認なしに行わない（規約・法令、確かめた <https://stripe.com/legal/ssa>）
- 決済の規約（2026-09-28 改定。規約・法令、確かめた <https://stripe.com/legal/ssa-services-terms>）: 3.7(a) 取引の性質・額・通貨を正確に伝え偽らない。公平で中立な返金・交換の方針を持ち、受け方をはっきり説明する。5.2 不審請求・返金・取り消しの全額は理由を問わず利用者が負う。5.3(l) **Stripe の事前の同意なしに事業の形を変え**、危険を増やしたときは Stripe が手を打てる
- 料金（日本。公式 <https://stripe.com/jp/pricing>）: カード 3.6%。不審請求1件 ¥1,500。返金で元の手数料は戻らない。PayPay（公式 <https://docs.stripe.com/payments/paypay?locale=ja-JP>）: 承認が要る。「デジタル商品やデジタルサービスを販売する場合は、その旨が明記されていること」。チャージバックは無い（返金は365日以内）
- 当てはめ（推論）: ジュエルは売らないので「ゲーム内通貨の販売」には字面では当たらず、当たっても島は仮想世界の運営者。ただし「売り手が持つクレジット」に入れられうる。ジュエルを付けると客に渡すものが変わるので、5.3(l) と 3.7(a) の筋で**つける前に Stripe に伝える**。返金・不審請求で使ったジュエルは戻せないので、台帳で取り消し（残高を負にできる）を持ち、方針に前もって書く。PayPay の「一般」の理由（コンテンツが届かない）が崩れうる（PayPay の「デジタルコンテンツ」の例にはゲーム・ポイントがある）
- 未確認: #1405 に「Stripe はコインを売る人に、名前・期限・返金不可の表示を求める」とあったが、その頁は日英とも見つからなかった

### 2-3. 資金決済法（前払式支払手段）

確かめたもの（どれも規約・法令）:

| どこ | 書いてあること | 出どころ |
| --- | --- | --- |
| 法3条1項 | 前払式支払手段は「対価を得て発行される」証票・番号など | <https://laws.e-gov.go.jp/law/421AC0000000059> |
| 法4条2号・令4条2項 | 発行の日から政令の期間内に限り使えるものは除く。期間は**6月** | 同上・<https://laws.e-gov.go.jp/law/422CO0000000019> |
| 法5条1項・令6条 | 自家型は、基準日（3/31・9/30）の未使用残高が**1千万円**を初めて超えたら届出 | 同上 |
| 事務ガイドライン 第三分冊5 Ⅰ-1-3(1) | 「発行の日」は、価値を記録した日と利用者に渡した日の遅いほう | <https://www.fsa.go.jp/common/law/guide/kaisya/05.pdf> |
| 同 Ⅰ-2-1(3) | 一部を無償で出すとき、無償の分を残高から外せるのは、表示で有償と無償を見分けられ、帳簿も分けているときだけ | 同上 |
| 金融庁 パブコメ回答（2010-03-01）No.4・No.5 | ポイントは対価性などで個別に判断。「おまけ」として**対価を得ずに**出すものは当たらない。ただし一緒に出す品の中身から見て、**実質的に利用者がおまけに対価を払っている**なら当たる可能性がある | <https://www.fsa.go.jp/news/21/kinyu/20100301-2/01.pdf> |
| 同 No.36 | 手段Aで手段Bを買い、実質一体なら、有効期間を**足す**。足して6か月を超えると外れない | 同上 |
| 東海財務局「諸手続きのポイント」（令和8年4月） | 入金ごとに「入金日から6月」で消えるなら外れる。「最終入金日から」「最終利用日から」で延びるなら外れない。ボーナスの分も、上の2条件を満たさなければ数える | <https://lfb.mof.go.jp/tokai/content/kinyuukantoku4/maebaraishikipoint.pdf> |

当てはめ（推論）:

- 本当のおまけなら法3条の外。No.5 の「実質的に払っている」に寄せる要素は3つ。¥100 に1つの比例（値段に見える）。配信の外の投げ銭は画面に出ないので、ジュエルだけが手に残る。ジュエルを投げ銭の理由として推す、または払わないと手に入らない。最悪でも自家型で、届出は未使用残高1千万円から。ただ線を越えると表示・払戻しの務めが生じる
- いちばんはっきりした逃げ道は、**付けた日ごとに6か月以内で消える期限**。あとの付与や使用で延ばさない。ほかの残高（券・コイン・時間の貯金）に替えない（No.36）。出どころ（投げ銭・広告・運営・試験）を台帳に1件ずつ持てば、もし有償と見なされても帳簿が分かれている
- 未確認: 作り手への投げ銭に付けるゲームのおまけを、直接扱った金融庁の文書は無い。No.5 の判断は事実しだい

### 2-4. 景品表示法（総付景品）

確かめたもの（どれも規約・法令）:

- 景品類の定義（定義告示）: 客を誘う手段として、取引に付けて相手に渡す経済上の利益。4号「便益、労務その他の役務」を含む（<https://www.caa.go.jp/policies/policy/representation/fair_labeling/public_notice/pdf/100121premiums_6.pdf>）
- 総付景品の上限: 取引額 ¥1,000 未満は ¥200、¥1,000 以上は 10分の2（告示 <https://www.caa.go.jp/policies/policy/representation/fair_labeling/public_notice/pdf/100121premiums_7.pdf>、概要 <https://www.caa.go.jp/policies/policy/representation/fair_labeling/premium_regulation/>）。運用基準 1(5)ア: 同じ取引に同じ事業者が付ける景品は**足して**数える（<https://www.caa.go.jp/policies/policy/representation/fair_labeling/guideline/pdf/100121premiums_22.pdf>）
- 定義告示の運用基準（令和6年4月18日）: 意図ではなく客観で判断。「××を買えば〇〇が付いてくる」は取引に付く。売っていない物でも、普通なら払うものは経済上の利益。違う品を足すのは値引きではない（<https://www.caa.go.jp/policies/policy/representation/fair_labeling/guideline/assets/representation_cms216_240418_02.pdf>）。価額の算定基準: 市場で売っていない物は、普通に買うとしたときの値（取得の費用・似た品の市価）で見積もる（<https://www.caa.go.jp/policies/policy/representation/fair_labeling/guideline/pdf/100121premiums_21.pdf>）
- 消費者庁「カード合わせ」Q&A: ゲームのアイテムは4号の役務（Q2）。取引は対価のあるもので、全部無料のゲームは外（Q4）。売っていない・渡せない品も景品になりうる（Q23）。払うと手に入りやすくなる無料の品は取引に付く（Q17・Q18）（<https://www.caa.go.jp/policies/policy/representation/fair_labeling/faq/card>）

当てはめ（推論）:

- 島の投げ銭は、特商法の表示つきの有料のサービスなので取引。寄付にすると Stripe が通らないのでサービスの形は崩せず、その形のせいで景表法がかかる。島の投げ銭にだけ額に比例して付くジュエルは、総付景品にほぼ当たる（値引きでも付属でもない）
- ¥100 に1つなら比率は一定で、効く条件は **1つの値打ちが約 ¥20 以下**（¥900 で床の ¥200 なら約 ¥22）。配信エフェクトやカードも同じ投げ銭の景品なら足す。エフェクトは配信の表示の一部とも言えるが、カードは別の特典で、判断が要る
- 売っていないジュエルの値は、ほかのゲームで同じ時短にいくら払うかで見られうる。1つの効き目を小さくし、同じ時短を無料（待つ・広告）でも得られるようにすると、¥20 より十分下と言いやすい。「おまけ」と呼んでも景表法は外れない（資金決済法の側では効く）。当たり外れを付けると懸賞とカード合わせの問題になる。広告の時短は利用者が払っていないので景表法の外（Q4 の筋）
- 未確認: 作り手への投げ銭に付く時短の値の付け方を扱った消費者庁の文書は無い

### 2-5. 特定商取引法・消費者契約法・民法

- 確かめたもの（規約・法令、e-Gov）: 特商法11条と施行規則23条8号「特別の…役務の提供条件があるときは、その内容」、6号はプログラム・オンラインの視聴のサービスの動作環境（<https://laws.e-gov.go.jp/law/351AC0000000057>・<https://laws.e-gov.go.jp/law/351M50000400089>）。12条の6: 最終確認の画面に分量と11条の事項を出し、誤解させる表示をしない。消費者契約法8条・10条（全部免除・一方的に不当な条項は無効。<https://laws.e-gov.go.jp/law/412AC0000000061>）。民法4条（成年は18歳）・5条（未成年が親の同意なくした行為は取り消せる）・548条の2（定型約款は、契約の中身にすると合意した・前もって示したときに効く。<https://laws.e-gov.go.jp/law/129AC0000000089>）
- 当てはめ（推論）: `/tokushoho` に、おまけ（ジュエル）を「特別の提供条件」として1行足す（¥100 ごと・1回の上限・売っていない・換金も譲渡も払い戻しも不可・付けた日から180日で消える・返金とチャージバックで取り消す・Super Chat と Doneru には付かない）。サービスの中身はあくまでメッセージの表示。最終確認の画面（`components/tip/TipCheck.tsx`）には、届ける数・払う額より目立たない形で出し、買うものに見せない
- 当てはめ（推論）: 期限と取り消しのために短い利用規約（定型約款）が要る（いまは無い）。「理由なく没収できる」は10条の危険で、「変えるときは前もって島で知らせる」に寄せる。未成年の取り消しは法の権利なので「返金しません」では消せず、ジュエルの取り消しにつながる。6号は、売っているのがアラートの表示でゲームは無料なので、たぶん当たらない（未確認）
- 税（推論）: ジュエルは売らないので収益は無い。広告の収入は新しい所得になる（旅のあいだの居住の扱いとあわせて税理士の問い。#1405）

### 2-6. 個人情報・外部送信・Google の同意

- 電気通信事業法27条の12: 電気通信事業者と第三号事業を営む者で省令の役務をする者は、利用者の情報を外に送らせる前に、何を・誰に・何のために送るかを知らせるか公表する（または同意・止める道）（規約・法令 <https://laws.e-gov.go.jp/law/359AC0000000086>）。施行規則22条の2の27 の2号は、利用者から受けた情報を記録し、不特定の利用者に送る役務（掲示板・SNS の型）（<https://laws.e-gov.go.jp/law/360M50001000025>）
- 総務省の頁: 2023-06-16 から。**対象外は自社の品のオンライン販売、企業のホームページ、個人のブログ**。公表は①送る情報 ②送る先の名前 ③目的（規約・法令 <https://www.soumu.go.jp/main_sosiki/joho_tsusin/d_syohi/gaibusoushin_kiritsu.html>）
- 個人情報保護委員会 Q&A A8-10: サイト A が B のタグを置き、B が集める閲覧の記録を A が自分で扱わないなら、A は「提供」していない（規約・法令 <https://www.ppc.go.jp/personalinfo/faq/APPI_QA/>）。Q2-8: 閲覧の記録は個人関連情報（<https://www.ppc.go.jp/all_faq_index/faq2-q2-8>）
- Google: EEA・英国は 2024-01-16 から、スイスは 2024-07-31 から、個人に合わせた広告には Google 認定の IAB TCF の同意管理（CMP）が要る。無ければ個人に合わせない広告か限られた広告になりうる（規約・法令 <https://support.google.com/admanager/answer/13554116>）。IAB TCF v2.3 が 2026-02-28 から必須（**検索の要約だけ** <https://iabeurope.eu/all-you-need-to-know-about-the-transition-to-tcf-v2-3/>）
- Google API Services User Data Policy（Limited Use）: 制限された範囲のデータ（と、そこから作ったデータ）を広告に使う・渡すことを禁じる（規約・法令 <https://developers.google.com/terms/api-services-user-data-policy>）。GPT の `setPrivacySettings` に、限られた広告・個人に合わせない広告・同意年齢未満などの設定がある（公式 <https://developers.google.com/publisher-tag/reference>）
- 当てはめ（推論）: 島には視聴者さんの書いたものを他の人に見せる機能（付箋・企画・投票）があり、2号の型に当たって外部送信規律が**たぶんかかる**。タグを置くだけなら島の「提供」にならないことが多いが、島が自分の識別子（uid・PPID・ターゲティングの値）を渡すと、島が扱って渡すことになる。渡すなら使い捨ての乱数の券だけ（その券が個人データかは法律家に聞く）。channelId・ハンドル・YouTube の OAuth から来たものは広告に入れない
- 当てはめ（推論）: 本物の広告のタグの前に `/privacy` を書き換える（「アクセス解析や広告の仕組みは使っていません」を消し、外部送信の節・Google のパートナーサイトの案内・止め方を足す。「YouTube から受け取った情報は広告に使いません」は残す）。あやとはヨーロッパを旅していて、EU のブルガリアなどは EEA、セルビア・北マケドニアは外。EEA・英国・スイスは、認定 CMP か、個人に合わせない広告だけか、その地域では出さない。見る人に未成年がいるので、個人に合わせない・はっきりした同意・「待つ」道をいつも残す

### 2-7. Web のリワード広告

Google Ad Manager の Web のリワード広告（確かめた）:

- 「パソコン・スマホ・タブレットの Web で出せる」「スマホ向けに作った頁で使える」（公式 <https://support.google.com/admanager/answer/9116812>。日本語は `?hl=ja` に同じ節）。同意の画面と報酬は**運営が作って渡す**。**表示の広告は7秒以上見えていないと報酬にならない**。報酬は `rewardedSlotGranted` で渡す（広告の終わりより前に来る需要がある）。リワードの要求は1度に1つ
- **SSV**: ヘルプには「Web のリワード広告ユニットに SSV の URL を設定すると、Google のサーバーが GET でコールバックを送る」という節が、2026-12-08 の時点で日英どちらにも在る。けれども GPT の開発者の文書（公式 <https://developers.google.com/publisher-tag/reference>）には、リワードの要求に利用者の ID や独自のデータを付ける口が無い（`RewardedPayload` は `amount` と `type` だけ）。Web の SSV の引数と署名の文書も無い。**文書の上では、どの利用者が見たかに結べない。**「機能が在る」は確か、「人ごとの証拠に使える」は未確認。署名つきの SSV（`user_id`・`custom_data`）はアプリの SDK にだけ書いてある（公式 <https://developers.google.com/admob/android/ssv>）。GPT の見本は「ズームが中立のスマホ向けの頁だけ」「利用者の同意を得る」で、SSV の記述は無い（公式 <https://developers.google.com/publisher-tag/samples/display-rewarded-ad>）
- 報酬の方針（規約・法令 <https://support.google.com/admanager/answer/7496282>）: お金の報酬は不可。お金でない報酬は自分の場の中だけで使え、人に渡せないもの。広告の前に何をすれば何がもらえるかをはっきり出す。利用者がはっきり選んだあとだけ出す。飛ばせる・閉じられる。断っても普通に使える。約束した報酬を渡す。回数の上限は決めていない
- アカウント: Ad Manager の登録には有効な AdSense のアカウントが要る。直の取引で大きな広告収入を管理する運営向けで、「Google の担当と話す必要があるかもしれない」（公式 <https://support.google.com/admanager/answer/7084151>）

AdSense:

- H5 Games Ads（Ad Placement API）は HTML5 のゲームの合間の広告とリワード広告。「**申し込み制**」「承認は保証されない」。基準は公開されていない（公式 <https://developers.google.com/ad-placement/docs/beta>）。報酬はアプリの外で値打ちを持たず、お金にならず、売れず、品やサービスに換えられないこと。報酬は `adViewed` でゲームが渡す（端末の側だけ。サーバーでの確かめは書いていない）（規約・法令 <https://developers.google.com/ad-placement/apis>）
- AdSense のプログラム ポリシー: 「**リワード在庫を除き**、人に広告を押す・見るよう頼まない」。「**広告を見たことに対して利用者に見返りを払う**」のは禁止（規約・法令 <https://support.google.com/adsense/answer/48182>）。オファーウォールは、広告を見て**コンテンツを読める**ようにするもので、ゲームの報酬には使えない。需要が足りないと出ない（公式 <https://support.google.com/adsense/answer/13865318>）
- 当てはめ（推論）: 普通の AdSense の表示広告に「見たら時短」を自前で付けるのは**方針違反**。Ad Manager の前提の AdSense のアカウントごと失いうる

ほかの会社:

| 会社 | 一次の頁が言うこと | この島には（推論） |
| --- | --- | --- |
| AppLixir | 月**10万**インプレッションから。Web のリワードは「たいてい $4〜15 の CPM」（業者の言い分）。完了ごとに署名つきの POST を送れる（署名の形は非公開）。TCF の版が頁によって 2.4 と 2.3 で食い違う（公式 <https://www.applixir.com/faq/>・<https://support.applixir.com/ai-info/>） | Web で署名つきのサーバーへの知らせを書いているのはここだけ。量の下限に届かない見込み |
| Playwire | Web は月**50万** PV から。米英加の流入を求める（公式 <https://playwire.com/faq>） | 届かない |
| CrazyGames・Poki | 自社のドメインの外では SDK が動かない・自社の場に上げて審査（公式 <https://docs.crazygames.com/sdk/html5-v2/intro/>・<https://developers.poki.com/guide/sdk-html5>） | その場の中だけ |
| Venatus・GameDistribution | 一次の基準・文書を開いていない（他社のブログに月50万〜150万 PV。未確認） | 届かない・自分のサイトで使えるか未確認 |
| 日本の会社（fluct・maio・nend ほか） | 見つかったのはアプリのリワードだけ | Web のものは見つからない |

当てはめ（推論）— 端末の知らせしか無い前提の作り: 広告の前にサーバーが使い捨ての券（乱数・1回きり・約10分・1人1枚）を出し、uid と縮める用事に結ぶ。見終わりの知らせで券を送り、サーバーが、券が有効で未使用・同じ人・7秒以上・1日の上限・用事がまだ在る、を確かめる。回数だけでなく効き目に上限をかけ、偽の知らせでも値打ちを小さくする。広告からジュエルを作らない。SSV が確かになったら券の確かめを「券の合うコールバック」に替える。広告の網には uid・channelId・ハンドルを渡さない。運営と試す人は本物の広告を見ない・押さない（テスト用のユニット）。「応援のために広告を見て」と書かない。

### 2-8. 広告の収入の見込み

- Google はリワードの Web の eCPM を公開していない。Web の数は業者の言い分（AppLixir の $4〜15）だけ。アプリの目安はブラウザに当てはまらない、と AppLixir 自身が書く（**検索の要約だけ** <https://www.applixir.com/?p=4428>）
- 試算（推論。仮定であってデータではない）: 毎日30人 × 1.5本 = 月約1,350インプレッション。埋まらない分を引いた CPM を $1〜10 とすると、1ドル ¥150 で**月 ¥200〜2,000**。島の投げ銭1回 ¥1,000 の手取りは約 ¥960（#1405）。小さい日本の流入では埋まり方がほぼ0もありうる
- 見立て（推論）: この規模では、リワード広告は収入ではなく「無料で待ちを縮める道」。決まった手間（審査・CMP・`/privacy`・外部送信の公表・ads.txt・不正な流入の気づかい）のほうが大きいかもしれない
- この調べの勧めは「ジュエルの台帳と広告の流れは、試験の付与と見本の広告で今つくる。本物の投げ銭からの付与と本物の広告は、Stripe（書面）・法律家・Google が答えるまで出さない」だった。`0056` 決定6・7 がこれを決めた。止めを外す条件の正は `0056`

---

## 3. 技術（操作・描画・Firestore・費用）

master `4a9a1ca` を読んだ。リポジトリの事実は、コードと、同じ日の島の描画の棚卸しから取った。

### 3-1. 仮想スティック

| 道具 | 最後の版（公式 npm・GitHub） | gz（コミュニティ bundlephobia） | 様子 |
| --- | --- | --- | --- |
| NippleJS | 1.0.4（2026-05-26）。1.0.0（2026-03-21）で TypeScript で書き直し、2か月で 1.0.1〜1.0.4 | 6.2 KB | 動くが、まだ落ち着いていない |
| react-joystick-component | 6.2.1（2023-05-25） | 2.6 KB | 2年半、版が出ていない |
| virtualjoystick.js | 版なし・npm に無い | 小さい | 止まっている |
| joy.js（bobboteck/JoyStick） | 2.0.0 | 小さい | 固定のキャンバスの部品だけ |
| rexVirtualJoystick | phaser3-rex-plugins 1.80.20（2026-03-31） | 大きな束の一部 | Phaser が要る |

- 出どころ: <https://github.com/yoannmoinet/nipplejs>・<https://bundlephobia.com/package/nipplejs@1.0.4>・<https://github.com/elmarti/react-joystick-component>・<https://github.com/jeromeetienne/virtualjoystick.js>・<https://github.com/bobboteck/JoyStick>・<https://rexrainbow.github.io/phaser3-rex-notes/docs/site/virtualjoystick/>
- NippleJS の iOS の未解決: #185（長押しで拡大鏡が出る、2022）・#122（pixi.js と iOS 13 で反応しない、2019）。1.0.0 で pointerdown の `preventDefault()` をやめたので、どの道具でも領域に `touch-action: none` を自分で付ける（公式 <https://github.com/yoannmoinet/nipplejs/issues?q=is%3Aissue+ios>・<https://github.com/yoannmoinet/nipplejs/releases>）
- 調べの勧め（推論）: 自前の Pointer Events のスティック（約120行）。島の rAF の輪が ref を読む形にそのまま合う。難しいのは幾何ではなく `touch-action`・ポインタの捕まえ・`pointercancel`・長押しの拡大鏡・安全域で、どの道具でも自分で正しくする。スティックか、いまのタップで歩くかは仕様の判断で、入力の層はどれにも合う

### 3-2. ブラウザの手ぶりとの共存

| しくみ | 分かったこと | 札と出どころ |
| --- | --- | --- |
| `touch-action` | 実効値は自分と祖先の重なり。途中で変えても効かない。iOS Safari は `manipulation` 9.3、`none`・`pan-x`・`pan-y`・`pinch-zoom` は 13、`pan-left` など向きは未対応 | 公式 <https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action> |
| `overscroll-behavior` | iOS 16 から。はみ出しの無い入れ物には効かない（一部対応） | 公式 <https://developer.mozilla.org/en-US/docs/Web/CSS/overscroll-behavior> |
| 受け身の listener | `window`・`document`・`body` の touchstart・touchmove は既定で passive で、`preventDefault()` が効かない。Chrome は `touch-action: none` を勧める。iOS も 11.3 から同じ | 公式 <https://developer.chrome.com/blog/scrolling-intervention>・<https://bugs.webkit.org/show_bug.cgi?id=182521> |
| `user-scalable=no` | iOS 10 から無視（「user-scalable・min-scale・max-scale を無視する」） | 公式 <https://webkit.org/blog/7367/new-interaction-behaviors-in-ios-10/> |
| `dvh` など | 動く viewport の値は 60fps では更新されない | 公式 <https://web.dev/blog/viewport-units> |
| 全画面 API | iPhone には無く iPad だけ（16.4）。消せない重ねボタンが出て、下に払うと抜けるのでゲームに向かない | 公式 <https://github.com/mdn/browser-compat-data> |

- ページに埋めたゲームの前例: itch.io はスマホで「押して全画面で始める」に切り替える（公式 <https://itch.io/docs/creators/html5>）。Google Maps の `gestureHandling: cooperative` は、ページは普通にスクロールし、地図は2本指で動く（公式 <https://developers.google.com/maps/documentation/javascript/interaction>）。見立て（推論）: どちらも「埋めたままならページが手ぶりを持ち、はっきり入った遊ぶ層ではゲームが持つ」。島の「縦に払えば紙送り」（`docs/island-ux.md` 6.5）とも合う
- 読んで見つけたこと（実測、master `4a9a1ca`）: `IslandStage.tsx:1435-1450` と `IsleStage.tsx:1153-1170` が、`window` の `keydown` で矢印と WASD を、載っているあいだずっと `preventDefault()` している。フォーカスも、見えているかも、入力欄かも見ていない。いまは表紙ぜんたいの矢印キーのスクロールが効かない。ゲームに文字の欄ができると w・a・s・d が打てなくなる

### 3-3. 描画

- いまの島（実測）: 1枚の `<svg>` に `<image href=/sprites/*.webp>` を足の y で並べる。カメラは `<svg>` の CSS `transform`。`will-change` を中の要素に付けると1フレーム 133 ms になったので `<svg>` だけに付ける（CSS のコメント）。住人とアバターは SVG の中の `<g transform>` を毎フレーム書き換える。表紙の島は `<image>` 81・住人 11。これまでの測り: 古い島は1秒あたり CPU 307 ms、中で何も動かない `/atlas` は 63 ms（`docs/island-atlas.md`）。390×844×3 で1フレーム 8.2 ms（`docs/island-review-4.md`）
- 合成だけで済むのは `transform` と `opacity`。層は1枚ごとにメモリを食う（公式 <https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count>）
- PixiJS v8 の自社の Bunnymark（10万スプライト）: 全部動くとき CPU 約50→15 ms/フレーム、止まっているとき約21→0.12 ms（v7→v8）。CPU で詰まることが多く、WebGPU が速いとは限らない（公式 <https://pixijs.com/blog/pixi-v8-launches>）。手引き: 1回の描画にテクスチャ16枚まで（まとめ絵にする）。間引きは既定で切で、CPU で詰まっているなら1枚ずつの間引きは遅くするので、かたまりごとに。マスクとフィルタは重い（公式 <https://pixijs.com/8.x/guides/concepts/performance-tips>）
- 第三者の比べは薄い。Shirajuki のベンチはノート PC の数だけ（1万スプライトで Pixi 47fps・Phaser 43fps）（コミュニティ <https://github.com/Shirajuki/js-game-rendering-benchmark>）。spryte の記事は iPhone も測るがキャンバスどうしだけ（コミュニティ <https://debuff.jp/blog/why-moving-sprites-are-slow>）。**iOS での DOM と WebGL のいまの比べは、公開のものが見つからない**
- 大きさ: pixi.js 8.23.0 全部で gz 282 KB、phaser 4.2.1 で gz 356 KB（コミュニティ bundlephobia）。Pixi の最小の構成（Application・Assets・Sprite・Container を esbuild で縮めた全部のかたまり）は gz 約 174 KB（実測）。`/` の最初の読み込みは 742.7 KB で上限 810 KB（`tools/sprites/firstload.mjs` の 2026-12-08 の値。実測）。残り約 67 KB なので、描画の道具は遊ぶ層に入ったときの動的な読み込みに出すしかない（推論）

この箱での測り（実測。Chromium だけで、参考の値）。ヘッドレスの Chrome for Testing 153、スマホの見立て 390×844・DPR 3。3000 四方の世界に島の本物の 120px の WebP を N 枚置き、M 人を動かし、カメラを毎フレーム動かす。物差しはレンダラの `Performance.ProcessTime` のフレームあたりの増え（ラスタのスレッドを含む。ここではソフトウェア）。CPU の絞りは数が歪んだので使わない。

| 形 | N=600・M=20 | N=1500・M=20 | N=1500・M=60 |
| --- | --- | --- | --- |
| SVG の中の `<g transform>` で動かす（いまの形） | 5.5〜6.0 ms | 8.5 ms | 14.4 ms |
| 止まった SVG の上に、動くものを `will-change` の HTML の層で重ねる | 1.35 ms | 1.35 ms | 2.0 ms |
| SVG、カメラだけ動く（人は止まる） | 1.19 ms | — | — |
| 全部 `<img>` で、動くものを層にしない | 6.0 ms | — | — |

- 読み: 重いのは「中で何かが動いたので SVG の層を描き直す」こと。動くものを自分の層に載せると、ほぼ平ら。リポジトリの 307 と 63 の測りと合う。限り: Chromium だけ（WebKit は iPhone の実機で測る）・ソフトウェアのラスタ・パソコンの CPU。絶対の数はスマホで変わり、見るのは比。Canvas2D は GPU が無いので外した。測りの道具（`page.html`・`run2.cjs`）は作業箱にあり、残っていない
- 調べの見立て（推論）: DOM・SVG のままでよいのは、SVG の中で何も動かない・人の前に重なるものが数十まで・拡大が数段だけ、のあいだ。ゲームの世界（広い島・近づける建物・20人・奥行き）は、y で並べた重なりと続けての拡大で Pixi に切り替える条件に当たる。合格の線の案は、実機で p50 ≤ 16.7 ms・20 ms 超が5%未満（600枚＋20人、中くらいの Android と古めの iPhone）

### 3-4. カメラと入力

- 追うカメラの「遊び」（デッドゾーン）の型は、Itay Keren の GDC 2015「Scroll Back」（報道 <https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers>）。Phaser のカメラの API（`startFollow` の lerp・`setDeadzone`・`setBounds`・`roundPixels`）が手本（公式 <https://docs.phaser.io/phaser/concepts/cameras>）。ゲームパッドは、つないであってもボタンを押すまで出ない。毎フレーム `navigator.getGamepads()` を読む。iOS Safari は 10.1 から（公式 <https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API>）
- 調べの勧め（推論）: 画面の約20%×15%の遊び、フレームの速さによらないなめらかさ、島の外を見せない、端末の画素にそろえる。スティックを持つあいだは目標を少し上にずらし、親指でアバターを隠さない。拡大は 0.8〜1.6 倍で、離したら2〜3段に寄せる。島の「4原則2」（拡大の段・位置の固定）と食い違うので、仕様の判断になる

### 3-5. 絵の読み込みとキャッシュ

- Next.js の静的書き出しは `headers`・`redirects`・既定の画像の読み込みが使えず、キャッシュの見出しは `firebase.json` に置く（公式 <https://nextjs.org/docs/app/guides/static-exports>）。`next/dynamic(…, { ssr:false })` はクライアントの部品で使える（公式 <https://nextjs.org/docs/app/guides/lazy-loading>）
- いま（実測、2026-12-08）: `firebase.json` は画像に `public, max-age=3600`、`/_next/static/**` だけ immutable。`/sprites/*.webp` は名前にハッシュが無い。上の階のスプライトは 315 枚・計 2.2 MB・中央値 約 6 KB
- WebP は iOS 14 から。AVIF は iOS 16.0 で静止画、16.4 で動きも（公式 <https://caniuse.com/avif>）。2048 四方のまとめ絵1枚は、解いて 16 MB の GPU メモリ（推論）
- Hosting の CDN は静的なものをキャッシュし、デプロイで消える。関数の返事は見出しを付けたときだけキャッシュする（公式 <https://firebase.google.com/docs/hosting/manage-cache>）。配信は1日 360 MB まで無料、そのあと $0.15/GB（公式 <https://firebase.google.com/pricing>）。1,000人で冷えた読み込み3割 × 2.5 MB なら月 約 $1.8（推論）

### 3-6. Firestore の型

- トランザクション: 読んでから書く。関数は2回以上走りうるので中で副作用を起こさない。ロック 20 秒・全体 270 秒・待ち 60 秒で失敗（公式 <https://firebase.google.com/docs/firestore/manage-data/transactions>）。Standard 版のサーバーのライブラリは悲観的で、読んだ文書をロックし、ほかの書きを待たせる（公式 <https://firebase.google.com/docs/firestore/transaction-data-contention>）
- 熱い文書: いまの文書に1文書あたりの決まった上限は無い（「負荷しだい。負荷試験を」）。古い文書は1秒1回の書きを目安にしていた。順に増える ID の索引は1秒500件で頭打ち（公式 <https://firebase.google.com/docs/firestore/best-practices>・<https://firebase.google.com/docs/firestore/understand-reads-writes-scale>）
- 課金: `set`・`update` は1書き。結果0件でもクエリは最低1読み。listener は増えた・変わった文書ごとに1読み（公式 <https://firebase.google.com/docs/firestore/pricing>）。分散カウンタは、書ける量も読む値段もかけらの数に比例する（公式 <https://firebase.google.com/docs/firestore/solutions/counters>）。**Firebase Extensions は 2027-03-31 に終わる**と extensions.dev に書いてあり、分散カウンタの拡張は使えない（端末からの書きも要る）（公式 <https://extensions.dev/extensions/firebase/firestore-counter>）
- 調べの型（推論）: 待ちは `startAt`・`endsAt` を持ち、読むときに数える（時刻はサーバーの時計だけ）。受け取りはトランザクションで、台帳の ID を決まった形（`claim_<timerId>` など）にして `create()` で書く。2回目は失敗するので二重受け取りにならない。冪等キーは Stripe の形（公式 <https://docs.stripe.com/api/idempotent_requests>）。市場は出品に `status` を持ち、1つのトランザクションで売れたにする（2人同時の買いは悲観ロックで並び、2人目は 409）。みんなの数はかけらと定期の合計を CDN の GET で配る。経済ぜんたいの合計の文書をプレイヤーのトランザクションに入れない

### 3-7. 居る人の同期

いま（`site/lib/here.ts`、集まり `islandHere`）は、動いているあいだ2秒ごとに書き、居る人がいれば2秒ごとに居る人の全部の文書を読む。人数の2乗で増える（実測）。20人同時・1時間の見積もり（推論。nam5 の値段）:

| 形 | しくみ | 1時間あたり |
| --- | --- | --- |
| いま | 2秒ごとに書く。2秒ごとに全員を読む | 書き 3.6万（$0.065）＋読み 72万（$0.43）≈ $0.50 |
| 1文書ずつ listener（1Hz） | `onSnapshot` | ≈ $0.95。Firestore の SDK（約125 KB）もゲームに増える |
| A. 口と CDN のキャッシュ | 行き先だけを4秒に1回まで送る。`GET /presence` を `s-maxage=3` で全員で共有 | ≈ $0.05。関数の呼び出しは1日2時間で月 約115万、無料の200万の中 |
| B. RTDB で配る | サーバーが書き、端末は読むだけ | 1日2時間で月 約3 GB、無料の10 GB の中（公式 <https://firebase.google.com/docs/database/usage/billing>） |

- 隠れたタブ: rAF は止まる。Chrome は隠れたタブの続くタイマーを1秒に1回、条件がそろうと1分に1回に絞る（公式 <https://developer.chrome.com/blog/timer-throttling-in-chrome-88>）

### 3-8. 費用

Firestore Standard の10万操作あたり（公式 <https://cloud.google.com/firestore/pricing>、2026-12-08 に読んだ）:

| 場所 | 読み | 書き | 消し |
| --- | --- | --- | --- |
| us-central1 | $0.03 | $0.09 | $0.01 |
| nam5 | $0.06 | $0.18 | $0.02 |
| asia-northeast1 | $0.038 | $0.115 | $0.013 |

- 無料枠は `(default)` のデータベースだけで、1日 読み5万・書き2万・消し2万、保存 1 GiB。**いまのサイトの使い方と分け合う**。TTL の消しは課金され無料枠が無い（公式 同上）。Functions は月200万回の呼び出しが無料、そのあと 100万回 $0.40（公式 <https://firebase.google.com/pricing>）
- 見積もり（推論）: 1人1日 約130読み・60書き・22呼び出しと置く。10人・100人は無料枠があれば $0（無料枠をサイトが使い切っていても月 約 $0.06・$0.56）。1,000人で月 us-central1 $1.8・nam5 $3.6・東京 $2.3、最悪で約 $5.6。居る人の A 案（20人・1日2時間）で月約 $3、Hosting の配信で約 $1.8 が足され、**1,000人で月 $5〜12 ほど**
- 本番の `(default)` がどの場所にあるかは確かめていない（`gcloud firestore databases describe` で見る）。口の関数は `functions/src/islandApi.ts` で us-central1・`maxInstances: 10`（実測）

### 3-9. App Check と回数の制限

- Web の App Check は点数型の reCAPTCHA の鍵。トークンの寿命は既定で1時間、半分ほどで更新するので、1端末で1時間に約2回の評価（公式 <https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider>）。reCAPTCHA は月1万回まで無料、1万1〜10万回は定額 $8、その先は1,000回 $1（公式 <https://cloud.google.com/recaptcha/pricing>）。HTTP の関数では `getAppCheck().verifyToken()` で確かめる（公式 <https://firebase.google.com/docs/app-check/custom-resource-backend>）
- 関数の中のメモリで数える回数の制限は、インスタンスが多く並ぶので効かない（コミュニティ <https://npmjs.com/package/firebase-functions-rate-limiter>）
- 見積もりと見立て（推論）: 100人で月6千〜9千回（無料）、1,000人で月6万〜9万回（$8）。始めは入れない。換金できず、口がもうサーバーで決めていて、App Check は「本物のブラウザのアプリから来た」しか示さない。先に、人ごとの回数のバケツ（行動のトランザクションが読み書きする文書に持つので、操作が増えない）・1日の上限・近くにいるかの確かめ・`maxInstances`

### 3-10. 試験

- Firebase CLI 15.0.0（2025-12-10）で、Java 21 より前ではエミュレータが動かなくなった（公式 <https://firebase.google.com/support/release-notes/cli>）。入れ方の頁はまだ「JDK 11 以上」と古い（公式 <https://firebase.google.com/docs/emulator-suite/install_and_configure>）。`.github/workflows/backup.yml` は `firebase-tools@13`・Java 17（実測）。エミュレータは本番のトランザクションの動きを全部はまねず、ロックが外れるまで30秒かかることがある（公式 <https://firebase.google.com/docs/emulator-suite/connect_firestore>）
- `@firebase/rules-unit-testing` 5.0.x は `firebase ^12`・Node 20 以上で、`site`（`firebase ^12.18`）に合う。6.0.0（2026-10-07）は `firebase ^13`・Node 24.12 以上（公式 npm、<https://firebase.google.com/docs/rules/unit-tests>）
- 調べの勧め（推論）: ゲームの決まりは入出力の無い純粋な関数 `(state, action, now) → {state, ledger, error}` にし、`node:test` で試す。並べた10回の受け取り・買いで1回だけ通る、はエミュレータで Actions に回す。ルールの試験は「ゲームの集まりへの端末からの書きは全部失敗」を見る

---

## 4. 島の絵（バルカンの街並み・権利）

建物の年・設計者・様式は、ことわりが無ければ Wikipedia（コミュニティ）。調べの「残す3つ」「割合」は、どれも調べた者の案（推論）。

### 4-1. いまの島の絵の決まり（実測、リポジトリから）

- `docs/island-design.md` 2章の5つ: 線を引かない・環境光をとても強く・接地の影を焼く・彩度と明度を両方高く・急な変化を作らない
- `tools/sprites/render.html`: 正投影、yaw 45°・pitch 32°、右手前から見る。半球光は空 `#FFF8EA`・地 `#8F9080`。主光は左上手前、弱い冷たい補い光は右奥。接地の影は右下へ、色 `#2F3D26`、芯 0.52 → 縁 0.26 のひとかたまりのぼかし
- 大きさ: あやと `AYATO_H = 60`、住人 52、建物は 40〜118（`components/isle/spec.ts`）。歩く速さは1フレーム 4.2（60fps で約 252/秒、キャラの背の約4.2倍/秒。`IsleStage.tsx`）。いまの歩ける島は半径 205〜434（`isle/world.ts`）
- 画像の作り方（`.claude/skills/chatgpt-image/SKILL.md`）: 「透過PNGで」と書くと透過で返る。余白を頼むと端が切れて描き直されるので、余白は手元で足す。紺 `#282840` と緑 `#66CC66` の上で確かめる。この島の絵は線が無く白壁が多いので、白地からの切り抜きは白壁を食う（推論）

### 4-2. 道すじに共通の層（オスマン）

アルバニア・北マケドニア・ブルガリア・セルビアに共通する。調べは、これを街の土台の文法に勧めた（推論）。

| 要素 | 何か | 残す3つ（案） | 出どころ |
| --- | --- | --- | --- |
| チャルシヤ（市場の街区） | 石畳の細い道に1〜2階の店。木の雨戸が開いて台になる。スコピエのは少なくとも12世紀から商い | 低い店先・深い軒・倒す雨戸の台 | コミュニティ <https://en.wikipedia.org/wiki/Old_Bazaar,_Skopje> |
| ハン（隊商宿） | 中庭を囲む2階の四角い輪。下はアーケード、上は回廊。カパン・ハン（15世紀）は量りの道具が名の由来 | 中庭・アーチの列・並んだ煙突 | コミュニティ <https://en.wikipedia.org/wiki/Kapan_An> |
| ベジステン | 鉛色の丸屋根の屋根つき市場 | 低い丸屋根・厚い壁・小さな戸 | コミュニティ <https://haemus.org.mk/bezisten/> |
| サハト・クラ（時計塔） | 細い四角の石の塔。スコピエは 1566〜72。ティラナは 1822 で、エトヘム・ベイ・モスクの隣 | 高い四角の胴・文字盤・小さな屋根 | コミュニティ <https://en.wikipedia.org/wiki/Sahat-kula>・公式 <https://tirana.al/en/points-of-interest/attractions-and-sights/the-clock-tower> |
| モスク | 四角の上に丸屋根、鉛筆のように細いミナレット | 低い丸屋根1つ・ミナレット1本・アーチ3つの玄関 | コミュニティ <https://en.wikipedia.org/wiki/Namazgah_Mosque> |
| 石のアーチ橋 | モスタルのスタリ・モスト（1557〜66）は約30mのアーチ1つ。スコピエの石橋（1451〜69）はアーチ12〜14 | 盛り上がった橋面・大きなアーチ1つ（川なら3つ）・欄干の石 | コミュニティ <https://en.wikipedia.org/wiki/Stone_Bridge_(Skopje)>・公式 <https://whc.unesco.org/en/list/946/> |
| チャルダク | 木の上の階の広間・バルコニー、または独り立ちの木の棚 | 木の回廊・柱・張り出し | コミュニティ <https://en.wikipedia.org/wiki/Chardak>・報道 <https://www.arcc-journal.org/index.php/repository/article/view/761> |

### 4-3. 国ごとの語彙

「見た」は配信で見たもの（5-4）。「語彙だけ」は行っていない場所で、街の言葉として借りるだけ。**語彙だけの場所を「見た」と書かない**（ベラト・ジロカストラ・コルチャ・オフリド・プロヴディフ・コプリフシティツァ・リラ・ブラショフ・シビウ・モスタル）。

- アルバニア: ティラナの塗った外壁は、2000年に市長になったエディ・ラマが団地を大胆な色で塗らせたもの（報道 <https://www.atlasobscura.com/places/color-buildings-of-tirana>）。スカンデルベグ広場（見た）は 51N4E の設計で 2017年に完成、アルバニアの石約30種・約13万枚の低いピラミッド（報道 <https://www.metalocus.es/en/news/skanderbeg-square-51n4e>）。ティラナのピラミッド（見た）は MVRDV が 2023年に斜めの屋根に階段と色の箱を足した（報道 <https://www.dezeen.com/2023/10/23/pyramid-of-tirana-albania-mvrdv/amp/>）。ジロカストラ（語彙だけ）は塔の家と銀色の石板の屋根（公式 <https://whc.unesco.org/en/list/569/>）、ベラト（語彙だけ）は白い家が斜面に重なる「千の窓の街」（コミュニティ <https://en.wikipedia.org/wiki/Historic_Centres_of_Berat_and_Gjirokast%C3%ABr>）
- 北マケドニア: オールド・バザール（見た）の、通りの上に吊った**傘の屋根**は配信で撮った（実測 5-4）。石橋（1451〜69）・カレ城塞・マトカ渓谷（見た。実測 5-4）。オフリド（語彙だけ。湖の日帰りは雨で中止）は石とれんがを交互に積むビザンチンの積み方（コミュニティ <https://en.wikipedia.org/wiki/Church_of_St._John_at_Kaneo>）。「スコピエ2014」の新古典の外壁と像は描かない、と調べは勧めた（像は新しい著作物で、計画は政治で割れている。推論。4-6）
- ブルガリア: 民族復興期の家（語彙だけ、約1770〜1900）は石の1階・張り出した木組みの2階と出窓・深い軒・青や黄土や赤茶の外壁（コミュニティ <https://en.wikipedia.org/wiki/Architecture_of_the_Bulgarian_Revival>）。リラの僧院（語彙だけ）は縞のアーチ（公式 <https://whc.unesco.org/en/list/216/>）。アレクサンドル・ネフスキー大聖堂（見た）はネオ・ビザンチンの金箔の主ドーム（約45m）。年は調べの中で「1882〜1912」と「1904〜12」の2通りで揃っていない。脇のドームが緑に見えるのは写真からで、文の出どころは無い（コミュニティ <https://en.wikipedia.org/wiki/Saint_Alexander_Nevsky_Cathedral,_Sofia>）。中央鉱泉浴場（見た。1913）はウィーン分離派とビザンチンの帯・色のマジョリカ（コミュニティ <https://en.wikipedia.org/wiki/Sofia_Central_Mineral_Baths>）。黄色い石畳（見た）は 1907〜08年にオーストリア＝ハンガリーから入れた焼き物で、学者は本当の色を黄土と言う（公式 <https://bgsl.sofia.bg/web/sofia-municipality/the-yellow-paving-blocks>）
- ルーマニア: ブカレスト（見た）は夜のクリスマスマーケットのツリーと観覧車（実測 5-4）。「小パリ」のベル・エポックの街並みは、調べに URL が無い。ブルンコヴェアヌ様式（スタヴロポレオス 1724）は彫った石の柱の玄関（コミュニティ <https://en.wikipedia.org/wiki/Stavropoleos_Monastery>）。ティミショアラ（12-06 の朝の配信）の統一広場は淡い色のバロックで、府主教座大聖堂は緑・黄・赤の模様の瓦屋根（コミュニティ <https://en.wikipedia.org/wiki/Union_Square,_Timi%C8%99oara>）。シビウ（語彙だけ）の屋根の「目」は屋根裏の換気の眉形の窓（コミュニティ <https://en.wikipedia.org/wiki/Eyes_of_Sibiu>）
- セルビア: ベオグラード要塞・カレメグダン（まだ行っていない）は石灰岩とれんがの壁と、18世紀のバロックの時計塔（約27m）（コミュニティ <https://en.wikipedia.org/wiki/Belgrade_Fortress>）。スカダルリヤは「ベオグラードのモンマルトル」で、1967年から保護（コミュニティ <https://en.wikipedia.org/wiki/Skadarlija>）。社会主義のモダニズムの名のある記念碑は写さない（報道 <https://www.moma.org/calendar/exhibitions/3931>）
- クロアチア（予定）: 配信に出るまで「見た」と書かない。ドゥブロヴニクは 1991〜92 の包囲のあと屋根瓦の7割超を替え、新しい瓦は古い瓦より明るい橙（公式 <https://www.dubrovnik.hr/stradanje-grada/the-destruction-and-restoration-dubrovnik-1991-2000/devastation-restoration-roofs>）

### 4-4. 市場と台所の小物

- アイバル（焼いた赤ピーマンのペースト）の季節は秋で、家族や近所で集まって焼く（コミュニティ <https://en.wikipedia.org/wiki/Ajvar>・報道 <https://www.euronews.com/travel/2020/09/24/pepper-season-in-the-balkans-means-it-s-ajvar-sauce-production-time>）。あやとは10〜11月にスコピエにいた。市場の手本はスコピエのビット・パザールとソフィアの女性市場（報道 <https://inyourpocket.com/north-macedonia/skopje/venues/bit-pazar>）

8つのかまどを、バルカンの8つの火にする案（推論。出どころは道具そのものの説明）:

| # | かまど | 形の決め手 | 合う料理 | 出どころ |
| --- | --- | --- | --- | --- |
| 1 | フルナ（丸屋根のパン窯） | れんがの丸屋根・アーチの口・短い煙突 | バニツァ・ブレク・パン | コミュニティ <https://en.wikipedia.org/wiki/Banitsa> |
| 2 | サチ・ペカ | 燠をのせた低い鉄の釣鐘のふた | ふたの下で焼く肉・野菜・パン | コミュニティ <https://en.wikipedia.org/wiki/Sa%C4%8D> |
| 3 | タヴァ（土鍋のオーブン） | ふたつきのずんぐりした土鍋 | タフチェ・グラフチェ | コミュニティ <https://en.wikipedia.org/wiki/Tav%C4%8De_grav%C4%8De> |
| 4 | ピーマン焼き | 平らな鉄の天板のまきストーブ・赤ピーマン・木箱 | アイバル・リュテニツァ | コミュニティ・報道（上） |
| 5 | スカラ（炭火の網） | 長い箱・煙・並んだチェヴァピ | チェヴァピ・プリェスカヴィツァ | 実測（配信で見た。食堂コスモス） |
| 6 | ジェズヴァの砂のこんろ | 熱い砂の盆・銅の小鍋 | コーヒー・甘いもの | コミュニティ <https://en.wikipedia.org/wiki/Cezve> |
| 7 | 三脚の大鍋 | まきの上の丸い大鍋 | スープ・ホットワイン（冬） | 実測（配信で食べたもの） |
| 8 | 銅の蒸留器 か ジャムの鍋 | 銅の釜と管 | ラキヤは秋に家で銅の釜で蒸留する。ファンのサイトなので「果物のシロップの鍋」にして、酒づくりに見せない案 | コミュニティ <https://en.wikipedia.org/wiki/Rakia> |

### 4-5. 癒やし系のゲームは本物をどう崩すか

- あつ森（アートディレクター 高橋晃示、CEDEC 2020）: 細かさを役割で割り振る。魚と虫は眺めて楽しいので写実、木と草は記号。遊ぶ人が記憶で埋める「想像の余白」を残す（報道 <https://videogameschronicle.com/news/animal-crossings-developers-say-the-series-must-continue-to-evolve>・<https://www.famitsu.com/news/202009/04205284.html>）
- Dorfromantik: 「とても単純な形を、丁寧に組む」。まず白黒で明暗を確かめ、色はあと。1つの素材は**色の区分5つまで**（報道 <https://80.lv/articles/how-dorfromantik-expands-its-cozy-world-through-minimalist-design>）。Townscaper: 不規則な格子で街が生き物のようになる（報道 <https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making>）。Wylde Flowers: 文化の監修者がせりふを確かめ、「家をまるごと描き直した」（公式 <https://developer.apple.com/news/?id=din5adp5>）。模型の型: 高さを少し縮め、遠くから分かるように一部を大きくする（報道 <https://80.lv/articles/001agt-002mrs-crafting-a-low-poly-model-kit>）
- 調べが出した崩しの決まりの案（推論。目標であって法則ではない）: 平屋はキャラの1.1〜1.3倍・2階は1.6〜2倍・塔は3倍まで。屋根は高さの40〜55%。戸はキャラの0.9倍以上で明るい左手前の面に。窓は大きく少なく。彫りは色の帯1本に。目印は1つの建物に3つまで、色の区分は5つまで。32px の高さで輪郭と1つの差し色で分かること
- 本物から借りるときの案（推論）: その建物から2つまで、別の建物か地域から1つ以上を混ぜ、量感を変え、文字・像・紋章・正確な窓の数を落とし、像の場所には島の案内鳥かランタンの柱。「見た建物」は写しではなく、配信を見た人が思い出せる手がかりにする

### 4-6. 権利と気づかい（法律の助言ではない。調べの旗）

- 建築と彫刻の著作権は、ふつう作者の死後70年（調べの一般論。各国の法の本文は開いていない）。オスマン・中世・19世紀の建物は描いてよい
- 新しい作品の旗: ポベドニク（ベオグラード、イヴァン・メシュトロヴィッチ、1962年没。2032年の末ごろまで守られる。**像は描かない**。コミュニティ <https://en.wikipedia.org/wiki/Pobednik>）。スコピエ2014 の像（2011〜14）は避ける。聖クリメント・オフリド大聖堂（スラヴコ・ブレゾスキ、2017年没。<https://en.wikipedia.org/wiki/Slavko_Brezoski>）・ナマズガー・モスク（2024）・ティラナのピラミッドの改修（2023）・ティラナの復活大聖堂（2012）・ヴォドノ山のミレニアム十字架（2002）は崩して描く。ブカレストの国民の館（アンカ・ペトレスク、2013年没）は避ける
- 公共の場の作品を写す自由（パノラマの自由。コミュニティ <https://commons.wikimedia.org/wiki/Commons:Freedom_of_panorama/Europe>）: アルバニアは外観は可で立体の複製は不可。北マケドニアは建築と彫刻は可で平面の作品（壁画・地図）は不可（<https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/North_Macedonia>）。ブルガリアは営利でないときだけ。ルーマニアは建物は可、美術品が主役なら営利でないときだけ（<https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Romania>）。セルビアは平面の複製だけで名前を添える。クロアチアは外観は可で平面だけ。ボスニア・ヘルツェゴビナは営利でなく立体は不可
- 島の絵は SUZURI のグッズ（営利）にもなる。新しい建物と像はグッズの絵に入れない、と調べは勧めた（推論）。建物の形の商標は見つからなかった。危ないのは公式のロゴ・市の紋章・国章
- 宗教と政治（調べの勧め。推論）: 教会とモスクは景色として敬って入れ、店・台所・用事の的にしない。十字架と三日月を1つの建物に混ぜない。作り物の印を作らない。一般の建物に国旗・国章を付けない。争いのある印とスコピエ2014 の絵を避ける。島の上に国境を引かない（章はバルカンを1つの続いた旅として扱う）

### 4-7. 置きかたの案・歩く時間・絵を描かせる下書き（推論）

- 置きかたの案: 西から東へ川が1本、南の岸の広場のまわりに街、北は渓谷へ登る郊外。章の書き出し「海ぞいの国から、山と湖の内陸へ」を南西の海・北東の山に当てる。広場（国ごとの石畳の色の輪が旅とともに増える）・時計塔と噴水・案内の家・傘の屋根の市場の通り・レシピの店・石のアーチ橋・料理の中庭（葡萄棚の下に2列×4のかまど）・採集の登山口・川沿いの「見た建物」の予定地の列（西のティラナから東へ旅の順。国あたり2〜3）。予定地は、空き → 足場 → 建った → 配信の日の記念の夜に灯る、の4つの段
- 歩く時間: いまの速さ（約252/秒）で端から端まで30〜45秒なら、島は幅 約7,600〜11,300 で、いまいちばん広い歩ける島（幅 約870、約3.5秒）の9〜13倍。調べは、30秒を目標ではなく上限とし、広場から各施設まで8秒以内、市場 → 台所 → レシピの店 → 市場のひと回り15秒以内を勧めた。距離は画素ではなく秒とキャラの背で言う
- 絵を描かせる下書き（4-1 の決まりから組んだ）: 毎回の頭に同じ文を置く（線なし・とても明るい環境光・左上手前の主光・上が約8%明るいグラデーション・角は丸く・明るく鮮やか・壁は低く屋根は大きく・表面の模様なし・正投影で yaw 45°・仰角約32°・入口は左を向いた前の面・地面なし・`#2F3D26` の影を右下へ・透過PNGで・文字や旗や人なし）。1つの会話で1つの系列にし、最初の見本を毎回添える。影が左に出たら左右反転で直す。「見た建物」は、あやとの配信の画面と並べて見た人がひと目で分かるかを確かめる

---

## 5. 配信で実際に作った料理・見た建物（棚卸し）

リポジトリと配信の記録を読んで確かめた（実測）。読んだもの: `site/content/chapters.ts`・`stays.ts`・`recipes.ts`、`streams/2026/09.md`〜`12.md` と 2026-09-28〜12-07 の議事録（76本）・`facts.json`（65本）・字幕（12-05・12-06・12-07 は字幕だけ）、`site/content/guidebook/*` の `went` と写真、`python/data/guide/*`。数は 2026-12-08 に数えたもの。議事録は `streams/2026/MM/<日付>_<時刻>_<videoId>.md` にある。名前に「と思われる」を付けたものは、配信の記録で名前を確かめきれていない。

### 5-1. 章と滞在（`chapters.ts` の `balkans`。`from: "2026-09-28"`、`to` は空で旅は続いている）

| 国 | 街（`stays` の `cities`） | 期間 | 注 |
| --- | --- | --- | --- |
| アルバニア | ティラナ | 09-28〜10-11 | `/albania` の面は無い |
| 北マケドニア | スコピエ | 10-12〜11-11 | 日帰りでマトカ渓谷。オフリドの湖の旅は雨で中止 |
| ブルガリア | ソフィア | 11-12〜11-20 | |
| ルーマニア | 空 | 11-21〜12-05 | 実際はブカレスト。12-06 朝のティミショアラはセルビアの日に数える |
| セルビア | 空 | 12-06〜12-12 | 12-07 の配信でベオグラードに着いたと確かめた |
| クロアチア | 空 | 12-12〜（予定） | スプリト、12-19 からドゥブロヴニク。まだ着いていない |

### 5-2. `recipes.ts` に載っている11品

型 `Recipe` に材料の欄は無い（`note` の文に一部だけ）。`icon` は汎用の食べものの絵（`site/public/sprites/food-*.webp`）で、料理そのものの絵ではない。本人の写真がリポジトリに在るのはビリヤニ（`site/public/travel/bulgaria/sofia/biryani-*`）とクスクス（`site/public/travel/romania/bucharest/couscous-*`）だけ。ほかはあやと島カード（Firestore `islandCards`）に在るかもしれないが、この箱からは見ていない。

| slug | 名前 | 作った日 | 調理の videoId | ほかの回 | 国 | 配信で語られた材料 |
| --- | --- | --- | --- | --- | --- | --- |
| `assassins-pasta` | 暗殺者のパスタ | 10-06 | `GRd0d7d7Ngg` | — | アルバニア | パスタ・ニンニク・油・トマト缶・ケチャップ・塩、二皿目にチーズ |
| `choco-cheesecake` | チョコチーズケーキ | 10-09 | `yGEacTlskmY` | 買い出し 10-08 `0BqO781Gq2Q` | アルバニア | チョココーンフレークとチョコスプレッドの土台、クリームチーズ・砂糖・卵・牛乳。電子レンジ |
| `chicken-cream-stew` | チキンクリームシチュー | 10-16 | `E2oGYjnVQSA` | 企画会議 10-15 `CKJvprUMOgA` | 北マケドニア | 手羽先・玉ねぎ・にんじん・じゃがいも・ニンニク・バター・薄力粉・牛乳・塩・オリーブオイル |
| `cheese-olive-focaccia` | チーズオリーブフォカッチャ | 10-22 | `VusdZVyjgjQ` | 買い出し 10-21 `0upPnKMc5po` | 北マケドニア | 薄力粉・ドライイースト・砂糖・塩・オリーブオイル・チーズ・オリーブ |
| `olive-margherita` | オリーブのマルゲリータ | 10-26 | `814E2V_257A` | — | 北マケドニア | 冷凍ピザ生地・ニンニク・オリーブオイル・トマトジュースのソース・オレガノ・オリーブ・モッツァレラ（足りずゴーダ） |
| `hottarakashi-bread` | ほったらかしパン | 10-30 | `28Tcc0c5sNE` | こね 10-29 `urwD3EmjTxs`、発酵 10-30 `nb2Cg9rmlM0`・`C_AABuDPw1c` | 北マケドニア | 強力粉・水・塩・砂糖・ドライイースト、2本目にオリーブ |
| `ajillo` | アヒージョ | 10-30 | `28Tcc0c5sNE` | 買い出し 10-29 `urwD3EmjTxs` | 北マケドニア | オリーブオイル・ニンニク・塩・鶏肉・マッシュルーム・じゃがいも・唐辛子 |
| `raisin-walnut-bread` | レーズンくるみパン | 11-02 | `nRsDFgZmBqQ` | 仕込み 11-01 `EKTCLeoiQMA`（`streams` に無い） | 北マケドニア | 強力粉・水・塩・イースト・ローストくるみ・レーズン |
| `tavce-gravce` | 白インゲンのトマトグラタン | 11-09 | `WiSPWzjqZZA` | 企画会議と買い出し 11-06 `O2rMcC78ADg` | 北マケドニア | 白インゲン豆・玉ねぎ・ニンニク・パプリカパウダー・トマトペースト・唐辛子・胡椒・塩。鍋ごとオーブン |
| `biryani` | ビリヤニ | 11-18 | `sOvaH0tBzSg` | 企画会議 11-16 `2EKBYEnv850` | ブルガリア | ヨーグルトとスパイスで漬けた鶏肉・米・玉ねぎ・にんじん・ローリエ・ニンニク・生姜・コンソメ |
| `chicken-couscous` | チキンクスクス | 11-27 | `9znUNPkikBQ` | 企画会議 11-26 `oMPiUcccEJs` | ルーマニア | クスクス、鶏肉・玉ねぎ・生姜・ニンニク・にんじん・ピーマン・パプリカ・クミンシード・トマトペースト・トマトのスープ |

`recipes.ts` と配信の記録の食い違い（直すかは運営の判断。この記録では直さない）: `choco-cheesecake` の `note` は「土台のビスケットは袋に入れて叩いて砕いた」だが、配信では土台はチョコのコーンフレーク（`yGEacTlskmY`）。`tavce-gravce` の `note` は「トマトで煮て」だが、議事録はトマトペーストを買ったことだけで、生のトマトかは出ない（未確認）。

### 5-3. `recipes.ts` に無いもの

| | 仮の名前 | 日付 | videoId | 国 | 語られた材料 | 調べの見立て |
| --- | --- | --- | --- | --- | --- | --- |
| A | 鶏肉のすき焼き（牛なし・砂糖の代わりに蜂蜜） | 12-02 | `sM7InNg3vA0`（買い出し 12-01 `MozFyJWAoBs`） | ルーマニア（現地の友人の家の台所） | 鶏肉・長ねぎ・白菜・にんじん・春雨・醤油・みりん・蜂蜜、ご飯 | 丸ごと料理の配信。題も「すき焼き作って」 |
| B | チキンカレー（日本式のルー） | 12-03 | `PVvrm5ddR3M`（買い出し 12-01 `MozFyJWAoBs`） | ルーマニア | 鶏肉・にんじん・カレールー・蜂蜜・鍋で炊いたご飯。ほかの野菜は未確認 | 丸ごと料理の配信。材料の残りは録画で確かめる |
| C | チキンスープ（簡単ポトフ） | 10-22 | `VusdZVyjgjQ` | 北マケドニア | 鶏肉・にんじん・ニンニク・生姜・ジョージアで買ったスパイス・パプリカパウダー | フォカッチャの待ちに作ったつけあわせ。入れるなら1品 |
| D | パン3種の実験（プレーン） | 11-03 | `yNA44SQbYjM` | 北マケドニア | 小麦粉・イースト・水・塩 | ほったらかしパンの続き。別の料理にするかは判断 |
| E | 全粒粉のレーズンくるみパン | 11-04 | `ndhRAwZv918` | 北マケドニア | 全粒粉・くるみ・レーズン・イースト・水・塩 | レーズンくるみパンの作り直し。別の料理にするかは判断 |

- 10-29（`urwD3EmjTxs`）に発酵前の生地を試しに焼いた「おせんべい」がある。パンの途中で、料理に数えない案
- 配信の外で作り、配信で話しただけのものが10件ほどある（ポトフ・シュクメルリ風パスタ・クリームシチューの作り直し・カレー・レンズ豆のポトフとスープ・白インゲンのカレー・ドライフルーツのパン・1回目のビリヤニ・柿カレー・生姜ポトフ）。「配信で作った」根拠が無いので、調べは入れない側に置いた。12-04 に予定と話したオムライスは、12-05 に作らなかったと話した

### 5-4. 見た・入った建物と場所

「関わり」は、入（中に入った・登った・渡った）・外（外から見た）・通（前を通った・遠くに見えた）。「写真」は、リポジトリに本人の写真（日付の alt つき）が在るもの。日付の無い写真は「借り物」。時刻は `facts.json` の `t` を h:mm:ss に直したもの。2026-12-08 に数えて55件（入った30件、名前まで確かなもの37件ほど）、ほかに予定だけが3件・店が十数件。

| 国 | 名前 | 日付 | videoId | 関わり | 時刻 | 写真 |
| --- | --- | --- | --- | --- | --- | --- |
| アルバニア | キリスト復活大聖堂（正教会） | 10-03 | `hK0SwIeAxg0` | 入（天井画・16時の鐘） | 0:55:00 | `travel/albania/tirana/church-*` |
| アルバニア | ナマズガー・モスク（大モスク） | 09-29 | `-XSFRIeEpSw` | 入（お祈り） | 2:16:00 | `mosque-*` |
| アルバニア | 夜に見たモスク（上と同じか未確認） | 09-30 | `cpOZCgtD4GI` | 外 | 2:01:00 | — |
| アルバニア | ティラナのピラミッド（白い大階段） | 10-03 | `hK0SwIeAxg0` | 入（上まで登って夕日） | 3:02:30 | `stairs-*`・`sunset-*` |
| アルバニア | スカンデルベグ広場（騎馬像・国旗） | 10-03 | `hK0SwIeAxg0` | 外 | 0:20:30 | — |
| アルバニア | 顔に見えるビル（名前未確認） | 10-03 | `hK0SwIeAxg0` | 外 | 0:24:30 | — |
| アルバニア | バンクアート2（核シェルターの入口） | 10-03 | `hK0SwIeAxg0` | 外（中は有料で入らず） | 1:26:30 | `shelter-*` |
| アルバニア | 台湾広場（商業施設の一角） | 10-03 | `hK0SwIeAxg0` | 外 | 1:17:30 | — |
| アルバニア | ティラナ城（城塞の中の旧市街） | 10-03 | `hK0SwIeAxg0` | 入 | — | — |
| アルバニア | 市場（ナッツ・スパイス・楽器。新バザールと思われる） | 10-04 | `da7K3qD5NmI` | 入 | 0:16:30 | — |
| アルバニア | ローカル市場（服・ガラクタ・髭剃り屋） | 10-11 | `2ij1R53ifcU` | 入 | 0:23:30 | — |
| アルバニア | TEG バスターミナル（国境越えのバス） | 10-12 | `yk-by7R7iPA` | 入 | 0:41:05 | — |
| 北マケドニア | マケドニア広場（戦士の騎馬像の柱・大噴水） | 10-15 | `CKJvprUMOgA` | 外 | 0:11:30 | `travel/north-macedonia/skopje/warrior-*` |
| 北マケドニア | 銅像の並ぶ橋（芸術の橋と思われる） | 10-15 | `CKJvprUMOgA` | 入（渡った） | — | `bridge-*` |
| 北マケドニア | 旧市街と新市街を分ける橋（石橋と思われる。名前は配信に出ない） | 10-12 | `NY9pzYrA-5o` | 入（渡った） | 1:01:00 | 借り物 |
| 北マケドニア | 旧市街（オールド・バザール。傘の吊られた通り・ジュエリー街） | 10-12〜14 | `NY9pzYrA-5o`・`donehL4hO68`・`UQdkUSro9Ck` | 入 | 10-12 0:58:00 | `umbrellas-*`（10-13） |
| 北マケドニア | 旧市街のモスク群（4〜6基。名前未確認） | 10-13・14 | `donehL4hO68`・`UQdkUSro9Ck` | 外 | — | — |
| 北マケドニア | スコピエ城塞（カレ） | 10-18 | `TDArug_te90` | 入（城壁を一周） | 0:37:00 | `fortress-*` |
| 北マケドニア | 聖クリメント・オフリド大聖堂 | 10-20 | `DNLVmUpew48` | 入（礼拝の最中） | 1:34:30 | `clement-*` |
| 北マケドニア | 壁画の正教会（聖コンスタンティンと聖エレナの教会と思われる） | 10-17 | `hk39U7ZEKCQ` | 入 | 0:56:00 | — |
| 北マケドニア | マケドニア門（凱旋門） | 10-17・10-31・11-06 | `hk39U7ZEKCQ`・`dv6hDuR0teU`・`O2rMcC78ADg` | 外 | 10-17 1:21:00 | — |
| 北マケドニア | ヴァルダル川の木の帆船（船のホテル・バー） | 10-12・10-15 | `NY9pzYrA-5o`・`CKJvprUMOgA` | 外 | 10-12 0:49:00 | `ship-*` |
| 北マケドニア | 市の博物館（1963年の地震の展示。旧駅舎と思われる） | 10-28 | `la_OkustLkA` | 通 | 0:33:05 | — |
| 北マケドニア | ヴォドノ山の十字架（雲で見えず／頂上の手前で断念） | 10-31・11-08 | `dv6hDuR0teU`・`qAXRe3qQyvo` | 通 | — | — |
| 北マケドニア | 大きな食品の市場（ビット・パザールと思われる） | 11-07 | `XcZ21zrUY3g` | 入 | 0:43:30 | — |
| 北マケドニア | 蜂蜜のマーケット（広場の催し） | 11-06 | `O2rMcC78ADg` | 入 | 1:12:30 | — |
| 北マケドニア | ギリシャ風の神殿のような建物（名前未確認） | 11-06 | `O2rMcC78ADg` | 外 | — | — |
| 北マケドニア | 民家のような小さな鉄道の駅 | 11-10 | `MfQqBEzDou8` | 通 | — | — |
| 北マケドニア | マトカ渓谷（ダム湖。建物ではない） | 10-24 | `eHBAnQF56-E` | 入（歩いた） | — | `matka-*` |
| ブルガリア | アレクサンドル・ネフスキー大聖堂（あやとは「聖ソフィア教会」と呼んだ） | 11-17（11-14 は夜） | `aGOz5otlEs8`・`zDHHuafmP1A` | 入 | 0:37:05 | 借り物 |
| ブルガリア | 七聖人教会（元「黒いモスク」の正教会） | 11-15 | `hJ6vFAGX3rI` | 入 | 0:19:30 | — |
| ブルガリア | 聖ネデリャ教会 | 11-16 | `2EKBYEnv850` | 通 | 1:28:30 | — |
| ブルガリア | バーニャ・バシ・モスク | 11-13 | `jnKVIXn4qQs` | 外（写真に写る） | — | `travel/bulgaria/sofia/serdica-*` |
| ブルガリア | 中央鉱泉浴場 | 11-16 | `2EKBYEnv850` | 外 | 0:15:00 | 借り物 |
| ブルガリア | 温泉の蛇口（地元の人が汲む公共の湯） | 11-16 | `2EKBYEnv850` | 入（触って飲んだ） | 0:21:10 | — |
| ブルガリア | セルディカの遺跡（地下道のローマ遺跡） | 11-13・11-16 | `jnKVIXn4qQs`・`2EKBYEnv850` | 入 | 11-13 1:03:30 | `serdica-*` |
| ブルガリア | 女性市場（ジェンスキ・パザール） | 11-13・11-16 | `jnKVIXn4qQs`・`2EKBYEnv850` | 入 | 0:19:35 | `zhenski-pazar-*` |
| ブルガリア | 中央市場ホール | 11-13・11-16 | `jnKVIXn4qQs`・`2EKBYEnv850` | 外 | 0:05:00 | — |
| ブルガリア | イヴァン・ヴァーゾフ国立劇場 | 11-17 | `aGOz5otlEs8` | 外 | 0:14:05 | — |
| ブルガリア | クリスマスマーケット（国立劇場前の小屋とツリー） | 11-14・11-17 | `zDHHuafmP1A`・`aGOz5otlEs8` | 入 | — | `xmas-market-*` |
| ブルガリア | クリスマスのフェス（国立文化宮殿の前の公園と思われる） | 11-20 | `tr_YBmyLGUc` | 入 | — | `hotwine-*` |
| ブルガリア | お菓子の家のような建物（聖ニコライのロシア教会の可能性） | 11-15 | `hJ6vFAGX3rI` | 外 | — | — |
| ブルガリア | スターバックスの入った立派な建物（名前未確認） | 11-17 | `aGOz5otlEs8` | 外 | 1:23:35 | — |
| ブルガリア | バスターミナル（ルーマニア行き） | 11-21 | `A_cJ9CNM0G8` | 入 | 0:41:30 | バスの写真だけ |
| ルーマニア | 国民の館（議会宮殿） | 11-24・11-29 | `vXYYLJy1Uyc`・`AaHIlPiYMdI` | 外 | — | — |
| ルーマニア | 国民の館の前のクリスマスマーケットと観覧車 | 11-29 | `AaHIlPiYMdI` | 入（観覧車に乗った） | — | `travel/romania/bucharest/nightlife-wheel-*` |
| ルーマニア | 光あふれる本屋（銀行を改装、2015年。カルトゥレシュティ・カルーセルと思われる） | 11-25 | `YLda-SgcF6k` | 入（1時間ほど） | — | — |
| ルーマニア | 旧市街の赤れんがの小さな修道院（スタヴロポレオスの可能性） | 11-23 | `43BT1vLo_ZA` | 入 | — | — |
| ルーマニア | 国立軍事博物館 | 12-01 | `MozFyJWAoBs` | 入（現地の友人と） | — | — |
| ルーマニア | 聖バルバラの日に行列ができていた教会（名前未確認） | 12-04 | `NecEObN9ZA0` | 外 | — | — |
| ルーマニア | パリ風の重厚な建物が並ぶ通り | 11-23・12-04 | `43BT1vLo_ZA`・`NecEObN9ZA0` | 通 | — | — |
| ルーマニア | 雪の積もった教会（名前未確認） | 12-05 | `1wQXy-RaWN4` | 外 | — | — |
| ルーマニア | 火力発電所の冷却塔と湖 | 11-22 | `-Zw_89-eL2Q` | 外 | — | — |
| ルーマニア | ティミショアラの勝利広場のクリスマスマーケット（`stays` ではセルビアの日） | 12-06 | `j1xXGb6KfDc` | 入 | — | — |
| セルビア | 石畳の短いおしゃれな通り（スカダルリヤと思われる） | 12-07 | `L0B8yAUmF04` | 入 | — | — |

ルーマニアの回は `facts.json` が無い日が多く、議事録と字幕で確かめた。

- 予定だけで行っていない（建物の候補に入れない）: ブカレストの凱旋門（12-04 `NecEObN9ZA0` に屋上に登る予定と話したが、12-05 の字幕に行った話が無い）。ベオグラード要塞（12-07 `L0B8yAUmF04` に「見に行こう」と言っただけ）。ティラナの人造湖（10-10 `xNWJQCt3SLc` に寝坊と大雨で中止）
- 店（建物の候補としては弱いが、行った根拠はある）: アルバニアは大衆食堂・ピザの店・料理通りのスフラキの店。北マケドニアは食堂コスモス・パン屋パンパン・ディスカウントスーパー・ダイヤモンドモール。ブルガリアはメキツァの店（壁画の入口）・乳製品の店・バニツァのパン屋。ルーマニアは旧市街のアジアの食材店（すき焼きとカレーの材料）・ルーマニア料理の店（サルマーレ）

### 5-5. 材料と素材の分け方の案

数は 2026-12-08 に、5-2・5-3 の表から数えた（水は数えない）。ばらの材料は、登録11品で44種・のべ89回、未登録5品を足すと52種・のべ116回。多いものは塩（11品中9）・ニンニク（7）・オリーブオイル（6）・鶏肉（4）・玉ねぎ（4）。**肉は鶏だけ**（牛は高くて見送った）。

調べの分け方の案（推論）— 8種＋甘いもの、基本の調味料は数えない:

| 素材 | 中に含めるもの | 使う品（登録11品） | 既に在る絵 |
| --- | --- | --- | --- |
| 小麦粉 | 薄力粉・強力粉・全粒粉・パスタ・クスクス・ピザ生地・イースト | 7 | 専用は無い（`food-bread` などで代用） |
| 米 | 米 | 1（未登録を足すと3） | `food-rice-ball` |
| 鶏肉 | 鶏肉 | 4（未登録を足すと7） | `food-turkey` |
| 乳卵 | 牛乳・バター・チーズ・ヨーグルト・卵 | 6 | `food-cheese`・`food-egg` |
| 野菜 | 玉ねぎ・にんじん・じゃがいも・きのこ・ピーマン・豆・ねぎ・白菜 | 5 | `food-onion`・`food-carrot`・`food-mushroom` |
| トマト | トマト・缶・ペースト・ソース・ケチャップ | 4 | `food-tomato` |
| スパイス | ニンニク・生姜・唐辛子・パプリカ粉・クミンなど・カレールー | 7 | `food-pepper`・`food-paprika` |
| オリーブ | 実・オイル | 7 | `food-bottle-oil` |
| （甘いもの） | 砂糖・蜂蜜・チョコ・レーズン・くるみ | 主な材料としては2 | `food-honey`・`food-chocolate`・`food-grapes` |
| 基本の調味料（素材にしない） | 塩・コンソメ・醤油・みりん | ほぼ全部 | — |

- 1品の素材は2〜6種。ひとつまみの砂糖・イースト・塩を数えないと1〜5種に下がる。6種まで減らす案（トマトを野菜に、オリーブをスパイスと油に）もあるが、オリーブとトマトはバルカンらしさの見せ場なので8種を勧める、と調べは書いた

---

## 6. 確かめられなかったこと

2026-12-08 の時点で確かめきれなかったもの。どう確かめるかは調べの案。

| 何 | なぜ確かでないか | どう確かめるか |
| --- | --- | --- |
| あつ森の歩く速さ・島を横切る時間 | 公式・コミュニティ・報道のどれにも無い | Switch とストップウォッチで測る |
| あつ森の島 112×96 マス | 2つのコミュニティの数のかけ算。砂浜と海の縁を含む | — |
| Hay Day の生産の時短の式・広告1本で縮む時間 | 公開されていない。町の建物の数点だけ | — |
| Hay Day・あつ森の細かい数（日本のパックのダイヤの個数・映画チケット1日4枚・パン屋の開くレベル・シーラカンス約2%） | 仮定で当てた・wiki 自身が札を付けた・wiki の中で食い違う・掲示板の又聞き | — |
| Hay Day のアカウントごとの素材の出方（57%・30%・13%） | Reddit の又聞き。元の GDC 2018 の講演は見ていない | 講演 <https://gdcvault.com/play/1024934/contactUs> を見る |
| 広告の1日の上限 | 共通の基準は無い。Google も決めていない | — |
| 広告の報酬と売り買いできる市場 | 広告で早く作った料理を市場で売ると、Google の「人に渡せない報酬」に触れるかが灰色 | 法律と Google の方針の確認 |
| 1-13 の推奨の数すべて | 調べた者の案。業界の標準ではない | 遊びの記録で調整する |
| Stripe がジュエルを「売り手が持つクレジット」と見るか。Checkout の説明に書くべきか。不審請求のときに何を求めるか | ジュエルを直接扱う頁が無い | Stripe に書面で聞く |
| Stripe がコインの売り手に表示を求める頁（#1405） | 日英とも見つからない | — |
| PayPay の区分（「一般」）と JCB の確認に、ジュエルが響くか | 2026-12-08 時点で申請中・確認待ち | Stripe に聞く |
| 資金決済法: 投げ銭のおまけのジュエルが法3条の外か、4条2号に入るか。配信の外の投げ銭に付けると答えが変わるか | 直接扱う金融庁の文書が無い。No.5 は事実しだい | 法律家 |
| 景表法: ジュエルの値の付け方、エフェクトとカードを足すか | 消費者庁の文書が無い。足すかは判断 | 法律家 |
| 特商法: `/tokushoho` の1行と確認の画面で足りるか。取り消しのために規約が要るか | 判断 | 法律家 |
| 外部送信規律が島にかかるか。広告に送る乱数の券が個人データか | 判断 | 法律家 |
| Ad Manager の Web の SSV の引数・署名・人への結び方。360 でない網で使えるか。日本の Web のリワードに需要があるか | ヘルプに節はあるが、開発者の文書に口が無い | Google に聞く |
| H5 Games Ads に、この島が通るか | 基準が公開されていない | 申し込む |
| AppLixir の署名の形・TCF の版 | 公開されていない・頁で食い違う | AppLixir に聞く |
| IAB TCF v2.3 の必須化の日 | 検索の要約だけ | 自前の CMP を作るときに読む |
| 日本の Web のリワード広告の eCPM と埋まり方 | 公開の確かな数が無い。業者の言い分だけ | 出してみるしかない |
| 描画の測り | Chromium・ソフトウェアのラスタ・パソコンの CPU だけ | iPhone の実機（Safari の Web インスペクタ）と中くらいの Android で測る |
| 本番の Firestore の `(default)` の場所 | 見ていない。費用の表のどの行かが決まらない | `gcloud firestore databases describe` |
| 「スコピエ2014」の像・凱旋門、国民の館 | 棚卸しは絵として「映える」と見たが、絵の調べは権利と政治で避けると勧めた。2つの調べが食い違ったまま | 予定地に入れる前に運営が決める（4-6 の旗） |
| ネフスキー大聖堂の建った年・脇のドームの色 | 調べの中で年が2通り。緑は写真からで、文の出どころが無い | 一次の資料を読む |
| 絵の調べの「見た建物」 | 写真の alt から拾った。棚卸しでは、ネフスキー・鉱泉浴場・石橋の写真は借り物と分かった（見たことは配信で確か） | 予定地の絵は、あやとの配信の画面と並べて確かめる |
| チキンカレー（12-03）の玉ねぎ・じゃがいもなど | 議事録は「野菜を切る」だけ。字幕は英語の会話が多い | 録画 `PVvrm5ddR3M`、またはその日のカード |
| 白インゲンのグラタンに生のトマトを入れたか | 議事録はトマトペーストを買ったことだけ | 録画 `WiSPWzjqZZA` |
| ビリヤニとクスクス以外の9品の写真 | リポジトリに無い。カードは見ていない | `islandCards` を日付で引く |
| 「と思われる」を付けた建物の名前（顔のビル・新バザール・石橋・芸術の橋・壁画の教会・旧駅舎・ビット・パザール・お菓子の家・国立文化宮殿・本屋・修道院・聖バルバラの日の教会・雪の教会・スカダルリヤ・ギリシャ風の神殿） | 字幕・議事録に名前が出ない、または視聴者さんの書き込みからの推定 | 録画の映像かその日の写真 |
| 09-30 の夜のモスク | 大モスクと同じか分からない | 録画 `cpOZCgtD4GI` の 2:01:00 前後 |
| ブカレストの凱旋門 | 行ったと話していない | 12-05 の録画、または 12-08 以降の配信 |
| ベオグラードで見たもの | 12-07 しか配信が無い（議事録も `facts.json` もまだ） | 12-08 以降の配信 |
| パン3種（11-03）と全粒粉のパン（11-04）を別の料理にするか | 既にある2品と同じ系統 | 図鑑の粒の細かさを運営が決める |

本物の投げ銭からのジュエルの付与と本物の広告を止めたまま、止めを外す条件（Stripe の書面・法律家・あやとの判断）は `docs/adr/0056-game-skip-jewels-ads.md` 決定6・7 が持つ。上の表の法律と Google の問いは、そこにつながる。
