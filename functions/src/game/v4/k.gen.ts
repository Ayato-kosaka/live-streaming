/* eslint-disable */
/**
 * **手で直さない。正本は tools/game/v4sim/k.mjs**（島のくらし Ver.4 の数。K-01〜K-78 の 78 件）
 *
 * `functions/tools/v4k.mjs --write` が、正本の値（`value`）だけを写したもの。
 * ずれたら `functions/selftest/game_v4_migrate_selftest.mjs` が落ちる。
 * 数を直すときは正本を直して、写し直す（ここを直しても次の写しで消える）。
 */

export const K = {
  /** 廃止予定（実装の手直しで外す）。島民レベルの、次の段に要る島民経験値の表と上限 */
  "K-01": {"need":[150,300,450,500,550],"growAfter":50,"cap":null},
  /** 島民レベルが上がったときのコイン */
  "K-02": {"base":50,"perLevel":25},
  /** 趣味を開く島民レベルの段 */
  "K-03": {"travel":1,"cook":2,"choice":3,"remaining":4,"pet":5},
  /** 廃止予定（実装の手直しで外す）。導入クエストの手順ごとの島民経験値 */
  "K-04": [{"stage":1,"ev":"pick","xp":50,"label":"初めて拾う"},{"stage":1,"ev":"shake","xp":50,"label":"初めて揺する・掘る"},{"stage":1,"ev":"dispatch","xp":50,"label":"初めて旅に出す"},{"stage":2,"ev":"cook","xp":80,"label":"初めて料理を作る（はじめの配りもの）"},{"stage":2,"ev":"eat","xp":40,"label":"料理を食べる"},{"stage":2,"ev":"sellShop","xp":40,"label":"売店で売る"},{"stage":2,"ev":"buyRecipe","xp":40,"label":"レシピ屋でレシピを買う"},{"stage":2,"ev":"n:cook:11","xp":100,"label":"料理を11回作る"},{"stage":3,"ev":"media1","xp":100,"label":"選んだ趣味を初めて遊ぶ"},{"stage":3,"ev":"enqueue","xp":60,"label":"編集所に素材を入れる"},{"stage":3,"ev":"receiveTrip","xp":60,"label":"旅を受け取る"},{"stage":3,"ev":"receiveEdit","xp":80,"label":"編集を受け取る"},{"stage":3,"ev":"trip2city","xp":50,"label":"2つ目の都市へ旅に出す"},{"stage":3,"ev":"n:choice:11","xp":100,"label":"選んだ趣味を11回遊ぶ"},{"stage":4,"ev":"media2","xp":120,"label":"残りの趣味を初めて遊ぶ"},{"stage":4,"ev":"sellMedia","xp":60,"label":"素材を売店で売る"},{"stage":4,"ev":"cook2","xp":80,"label":"2つ目のレシピで作る"},{"stage":4,"ev":"dispatch2","xp":90,"label":"もう一度旅に出す"},{"stage":4,"ev":"n:second:11","xp":150,"label":"残りの趣味を11回遊ぶ"},{"stage":5,"ev":"adoptPet","xp":120,"label":"ペットを迎える"},{"stage":5,"ev":"petCare","xp":80,"label":"ペットの世話をする"}],
  /** デイリーの件数（出せる型の数がこれより少ない日は、型の数まで） */
  "K-05": 5,
  /** デイリー1件のコインと島民経験値 */
  "K-06": {"coins":25,"xp":40},
  /** デイリーの型ごとの量の幅（求める拘束の長さ） */
  "K-07": {"types":{"gather":[3,6],"trip":[1,1],"cook":[1,2],"dine":[1,2],"photo":[1,2],"edit":[1,2],"pet":[2,3]},"maxMin":10,"totalMaxMin":20},
  /** 基本採集で同時に出ているポイントの割合 */
  "K-08": {"pickSpots":20,"shakeSpots":10,"activeShare":0.7},
  /** 基本採集のポイントごとのクールダウン */
  "K-09": {"pickMin":12,"shakeMin":15},
  /** 基本採集で出る食材の種類と量 */
  "K-10": {"perPick":1,"perShake":1,"pickKinds":5,"shakeKinds":5},
  /** スタミナの上限（島民 Lv1。レベルでの増え方は K-74） */
  "K-11": 100,
  /** 行動ごとのスタミナの消費（力の要る採集・美食家の入店・撮影の機会） */
  "K-12": {"shake":9,"dine":12,"photo":10,"pick":0},
  /** 時間によるスタミナの回復の速さ */
  "K-13": {"secPerPoint":150},
  /** 料理を食べたときのスタミナの回復の量（星との関係） */
  "K-14": {"perIngredient":6,"starMult":[1,1.1,1.2,1.35,1.5]},
  /** 美食家の、飲食店街ごとの空席の数と戻る時間 */
  "K-15": {"streets":3,"seatsPerStreet":2,"recoverMin":10},
  /** 撮影の機会の数と、1つが戻る時間 */
  "K-16": {"count":5,"recoverMin":6},
  /** ペットの元気の量と戻る速さ */
  "K-17": {"max":100,"secPerPoint":90,"play":20,"trick":25},
  /** ペットの世話ごとの間隔 */
  "K-18": {"pet":5,"bath":60,"play":10,"trick":15,"walk":30,"feed":30},
  /** アプリのバフの値段 */
  "K-19": {"spelieve":150,"audioGuide":200,"nanitabeyo":150},
  /** アプリのバフの効く回数と効き目の大きさ */
  "K-20": {"spelieveRareMult":2,"audioGuideUses":5,"nanitabeyoUses":4},
  /** 旅の4段の時間 */
  "K-21": {"walk":10,"bus":60,"mini":180,"flix":480},
  /** 旅の段ごとの食材とコインの量（旅歩きのレベルの、食材の上乗せを含む） */
  "K-22": {"items":{"walk":2,"bus":5,"mini":10,"flix":18},"coins":{"walk":15,"bus":45,"mini":100,"flix":220},"citySizeStep":0,"levelBonus":[0,0,0,0,0,1,1,2,2,3]},
  /** 都市ごとの山札の中身の割合 */
  "K-23": {"deck":{"pick":3,"shake":2,"regionalA":3,"regionalB":2}},
  /** 珍品を持ち帰る確率 */
  "K-24": {"walk":0.01,"bus":0.04,"mini":0.1,"flix":0.2},
  /** 都市と乗り物の段を開く旅歩きのレベル */
  "K-25": {"cities":[1,1,2,3,4,5],"vehicles":{"walk":1,"bus":1,"mini":2,"flix":4}},
  /** 旅歩きの経験値 */
  "K-26": {"walk":6,"bus":20,"mini":45,"flix":90},
  /** 廃止予定（実装の手直しで外す）。クッキングのミニゲームの長さと合図の数 */
  "K-27": {"baseSec":20,"secPerSignal":5,"signalsByTier":[3,3,4,4,5,5]},
  /** 廃止予定（実装の手直しで外す）。判定の幅（ちょうど・間に合った・逃した） */
  "K-28": {"perfectBase":0.35,"perfectPerLevel":0.05,"perfectMax":0.85,"missBase":0.1,"missPerLevel":0.006,"missMin":0.04,"windowMs":{"perfect":150,"ok":400},"widenPerLevel":0.08},
  /** 廃止予定（実装の手直しで外す）。失敗になる、逃した合図の数 */
  "K-29": 2,
  /** 廃止予定（実装の手直しで外す）。料理の星の決め方（操作の出来と習熟度の配分） */
  "K-30": {"score":"(2×ちょうど + 1×間に合った) ÷ (2×合図の数)","starAt":[0,0.5,0.65,0.8,0.92]},
  /** 廃止予定（実装の手直しで外す）。コンロの数の段（同時に作れる皿数） */
  "K-31": {"tiers":[1,2,3,4]},
  /** クッキングの経験値 */
  "K-32": {"base":7,"perStar":2},
  /** レシピの値段 */
  "K-33": {"byTier":[150,300,450,600,800,1000]},
  /** 美食家のクイズの問題数・選択肢の数・制限時間 */
  "K-34": {"questions":3,"choices":5,"correct":2,"secPerQuestion":16.7},
  /** 選んだ正誤から星への段階の点 */
  "K-35": {"perQuestion":"正しい項目 +1・誤り −1（0〜2点）","starAt":[0,2,3,5,6]},
  /** 問題の在庫の最少の数と、直近に解いた問題を避ける範囲 */
  "K-36": {"minStock":12,"avoidRecent":6},
  /** 店と料理の出会いやすさ（出現率）と、レベルでの広がり */
  "K-37": {"weights":{"common":6,"uncommon":3,"rare":1},"unlockLv":{"common":1,"uncommon":2,"rare":4},"rarePerLevel":0.25},
  /** 美食家の経験値 */
  "K-38": {"base":7,"perStar":2},
  /** 名所の抽選の出現率 */
  "K-39": {"weights":{"common":6,"uncommon":3,"rare":1},"newerWeightBonus":0,"unlockLvStep":2},
  /** 撮影のミニゲームの速さ・判定・星 */
  "K-40": {"cameraSpeed":0.95,"hitBase":0.61,"hitPerLevel":0.03,"starDist":[0.27,0.3,0.25,0.13,0.05],"highPerLevel":0.006,"cameraSlowPerLevel":0.05},
  /** 名所写真家の経験値 */
  "K-41": {"base":7,"perStar":2},
  /** 編集所の予約の枠 */
  "K-42": 80,
  /** 同時処理枠の段と、開く共同クエストの量 */
  "K-43": {"initial":2,"tiers":[3,4,5,6],"need":[300,1000,3000,10000]},
  /** 編集1本の基礎の処理時間と、美食家のレベルでの短縮 */
  "K-44": {"baseMin":10,"cutPerLevel":0.05,"cutMax":0.4},
  /** 編集の報酬（素材の種類・星・希少度ごと） */
  "K-45": {"base":{"video":16,"photo":16},"rarityMult":{"common":1,"uncommon":1.3,"rare":1.7}},
  /** 直接売る値と、編集の報酬の差 */
  "K-46": {"directShare":0.4},
  /** ペットを迎えるコイン */
  "K-47": {"byOrder":[600,1200,2000,3000]},
  /** 飼える数の段 */
  "K-48": {"atLevel":[1,3,6,9]},
  /** 世話ごとの親密度とペットの経験値 */
  "K-49": {"intimacy":{"pet":2,"feed":6,"bath":5,"play":4,"trick":6,"walk":5},"xp":{"pet":2,"feed":4,"bath":4,"play":3,"trick":5,"walk":4}},
  /** 芸を覚えるまでの練習の回数 */
  "K-50": {"base":12,"perLevel":1,"min":6},
  /** 趣味ごとの必要経験値の表と上限 */
  "K-51": {"cum":[0,60,160,320,600,1200,2300,4000,6600,10500],"cap":10},
  /** 星の上限が上がる趣味のレベル */
  "K-52": {"capByLevel":[[1,3],[4,4],[6,5]]},
  /** 星の段の数 */
  "K-53": 5,
  /** 星ごとの値打ちの倍率 */
  "K-54": [1,1.25,1.5,2,2.5],
  /** 図鑑に初めて載ったときの経験値の上乗せ */
  "K-55": 20,
  /** 料理の売値（材料との差） */
  "K-56": {"factor":1.4},
  /** 売店の買い取り値・販売値・1日の上限 */
  "K-57": {"buyback":{"basic":4,"regional":15},"sale":{"basic":16},"mediaDirect":"K-45 × K-46","buybackCapPerDay":1500,"saleCapPerDay":40},
  /** 市場の値段の段・口数・手数料・期限 */
  "K-58": {"tiers":[1,1.25,1.5,2,3],"slots":5,"fee":0.1,"expiryHours":72},
  /** 共同クエストの人数の係数 */
  "K-59": {"alpha":0.5},
  /** 共同クエストの条件の量と、数えの種類ごとの重み */
  "K-60": {"weights":{"cook":1,"trip":1,"dine":1,"photo":1,"gather":0.2,"edit":1},"projects":[{"id":"名所1","kind":"landmark","count":"all","base":400},{"id":"旅枠2","kind":"tripSlot","count":"trip","base":120},{"id":"コンロ2","kind":"stove","count":"cook","base":200},{"id":"名所2","kind":"landmark","count":"all","base":500},{"id":"同時処理枠3","kind":"editSlot","count":"edit","base":300},{"id":"名所3","kind":"landmark","count":"all","base":800},{"id":"コンロ3","kind":"stove","count":"cook","base":700},{"id":"旅枠3","kind":"tripSlot","count":"trip","base":600},{"id":"同時処理枠4","kind":"editSlot","count":"edit","base":1000},{"id":"名所4","kind":"landmark","count":"all","base":1200},{"id":"名所5","kind":"landmark","count":"all","base":1600},{"id":"コンロ4","kind":"stove","count":"cook","base":1800},{"id":"同時処理枠5","kind":"editSlot","count":"edit","base":3000},{"id":"名所6","kind":"landmark","count":"all","base":2200},{"id":"名所7","kind":"landmark","count":"all","base":2800},{"id":"名所8","kind":"landmark","count":"all","base":3500},{"id":"同時処理枠6","kind":"editSlot","count":"edit","base":10000}]},
  /** 切り替えで、品質を持たない料理（調理中の皿・持ち物・出品・図鑑の最高品質）に付ける既定の星 */
  "K-61": 3,
  /** 切り替えのときの趣味の経験値の写しと、園芸の経験値の扱い */
  "K-62": {"mode":"levelFraction","oldCum":[0,100,250,550,1050,1600,2800,4500,7500,12000],"oldCap":{"travel":8,"cook":10,"pet":6},"capFraction":0,"garden":"消す（換えず、記録にも残さない。あやと 2026-12-12、U-10）"},
  /** ミニゲームを1日に始められる回数の上限 */
  "K-63": 500,
  /** 待ち時間の試算の合格線 */
  "K-64": {"idleMax":0.05,"idleMaxShort":0.05,"stretchMaxSec":60,"mediaWaitMaxSec":300,"editDoneMaxHours":6},
  /** 時間短縮1回で進める量と、広告の1日の回数の上限 */
  "K-65": {"adMin":30,"jewelMin":15,"adPerDay":3},
  /** はじめの配りもの（最初のレシピ・その材料・コイン） */
  "K-66": {"recipe":"raisin-walnut-bread","pick":9,"shake":0,"coins":300},
  /** 切り替えで、開いた畑の区画を振り替える施設と段 */
  "K-67": {"to":"tripSlot","overflow":"stove","skipInitial":true,"notTo":"editSlot"},
  /** クッキングの1品の秒と合図の数（レシピが開く習熟度のレベルごと） */
  "K-68": {"baseSec":80,"perSignalSec":10,"signalsByLevel":[1,1,1,1,1,4]},
  /** 合図が出ているあいだの秒（押せる猶予）と、習熟度での広がり */
  "K-69": {"baseSec":3,"widenLv2":0.2,"widenLv10":0.5},
  /** 島のコンロの台数の段（並行して別々の料理を作れる数） */
  "K-70": {"byTier":[3,4,5,6]},
  /** 料理の星の出方（習熟度ごと） */
  "K-71": {"starDist":[0.3,0.35,0.25,0.07,0.03],"highPerLevel":0.015},
  /** ペットの満腹の量・減る速さ・ご飯1皿で戻る量と、機嫌が下がる線 */
  "K-72": {"max":100,"lossPerHour":2.5,"perDish":35,"moodLine":30,"growthMult":0.5},
  /** ショートの提案の付せんの特典（1人1日の件数と、編集を早める分） */
  "K-73": {"perDay":1,"editMin":30},
  /** 島民レベルでのスタミナの上限の増え方 */
  "K-74": {"perLevel":5,"maxBonus":50},
  /** 島の休む場所でのスタミナの戻る速さ */
  "K-75": {"secPerPoint":10},
  /** ゲームの日の切れ目（日本時間の時） */
  "K-76": {"hourJst":0},
  /** 導入クエストの手順ごとの島民経験値（続けて遊べば3つ目の趣味まで開き、その先はデイリーで開く形） */
  "K-77": [{"stage":1,"ev":"pick","xp":50,"label":"初めて拾う"},{"stage":1,"ev":"shake","xp":50,"label":"初めて揺する・掘る"},{"stage":1,"ev":"dispatch","xp":50,"label":"初めて旅に出す"},{"stage":2,"ev":"cook","xp":80,"label":"初めて料理を作る（はじめの配りもの）"},{"stage":2,"ev":"eat","xp":40,"label":"料理を食べる"},{"stage":2,"ev":"sellShop","xp":40,"label":"売店で売る"},{"stage":2,"ev":"buyRecipe","xp":40,"label":"レシピ屋でレシピを買う"},{"stage":2,"ev":"receiveTrip","xp":40,"label":"旅から受け取る"},{"stage":2,"ev":"n:cook:40","xp":360,"label":"料理を40回作る"},{"stage":3,"ev":"media1","xp":40,"label":"選んだ趣味を初めて遊ぶ"},{"stage":3,"ev":"enqueue","xp":30,"label":"素材を編集所に入れる"},{"stage":3,"ev":"receiveEdit","xp":40,"label":"編集を受け取る"},{"stage":3,"ev":"trip2city","xp":30,"label":"2つ目の都市へ旅に出す"},{"stage":4,"ev":"media2","xp":40,"label":"残りの趣味を初めて遊ぶ"},{"stage":4,"ev":"sellMedia","xp":30,"label":"素材を売店で売る"},{"stage":4,"ev":"cook2","xp":30,"label":"2つ目のレシピで作る"},{"stage":4,"ev":"dispatch2","xp":30,"label":"もう一度旅に出す"},{"stage":5,"ev":"adoptPet","xp":60,"label":"ペットを迎える"},{"stage":5,"ev":"petCare","xp":40,"label":"ペットの世話をする"}],
  /** 島民レベルの、次の段に要る島民経験値の表と上限（3つ目より先の趣味はデイリーの島民経験値で開く形） */
  "K-78": {"need":[150,600,1100,1000,1100],"growAfter":50,"cap":null},
} as const;
