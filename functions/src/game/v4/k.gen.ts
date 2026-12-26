/* eslint-disable */
/**
 * **手で直さない。正本は tools/game/v4sim/k.mjs**（島のくらし Ver.4 の数。K-02〜K-85 の 78 件）
 *
 * `functions/tools/v4k.mjs --write` が、正本の値（`value`）だけを写したもの。
 * ずれたら `functions/selftest/game_v4_migrate_selftest.mjs` が落ちる。
 * 数を直すときは正本を直して、写し直す（ここを直しても次の写しで消える）。
 */

export const K = {
  /** 島民レベルが上がったときのコイン */
  "K-02": {"base":50,"perLevel":25},
  /** 趣味を開く島民レベルの段 */
  "K-03": {"travel":1,"cook":2,"choice":3,"remaining":4,"pet":5},
  /** デイリーの件数（出せる型の数がこれより少ない日は、型の数まで） */
  "K-05": 5,
  /** デイリー1件のコインと島民経験値 */
  "K-06": {"coins":25,"xp":40},
  /** デイリーの型ごとの量の幅（求める拘束の長さ。採集はその食材が同時に出る場所の数まで、ほかは1） */
  "K-07": {"types":{"gather":[1,4],"trip":[1,1],"cook":[1,1],"dine":[1,1],"photo":[1,1],"edit":[1,1],"pet":[1,1]},"maxMin":10,"totalMaxMin":20,"dineMeets":3},
  /** 基本採集で同時に出ているポイントの割合 */
  "K-08": {"pickSpots":20,"shakeSpots":10,"activeShare":0.7},
  /** 基本採集のポイントごとのクールダウン */
  "K-09": {"pickMin":9,"shakeMin":8},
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
  /** 美食家の店の、通りごとの出現の時刻表（枠・ずれ・開く長さ・火入れ・残り香・戸を押さえる長さ・同時の数） */
  "K-15": {"slotMin":{"s1":7,"s2":11,"s3":11},"lateRate":{"s1":0.6,"s2":1.5,"s3":1.5},"phaseMin":{"s1":0,"s2":3,"s3":6},"openMin":[3,5],"soonMin":5,"litSec":90,"scentSec":45,"holdSec":60,"graceSec":15,"maxOpen":2,"gapSec":135,"shopRate":0.75},
  /** 撮影の機会の数と、1つが戻る時間 */
  "K-16": {"count":5,"recoverMin":6},
  /** ペットの元気の量と戻る速さ */
  "K-17": {"max":100,"secPerPoint":90,"play":20,"trick":25},
  /** ペットの世話ごとの間隔（ご飯を除く。ご飯は K-72 の満腹度で区切る） */
  "K-18": {"pet":5,"bath":60,"play":10,"trick":15,"walk":30},
  /** アプリのバフの値段 */
  "K-19": {"spelieve":150,"audioGuide":200,"nanitabeyo":60},
  /** アプリのバフの効く回数と効き目の大きさ */
  "K-20": {"spelieveRareMult":2,"audioGuideUses":5,"nanitabeyoUses":6},
  /** 旅の4段の時間 */
  "K-21": {"walk":10,"bus":60,"mini":180,"flix":480},
  /** 旅の段ごとの食材とコインの量（旅歩きのレベルの、食材の上乗せを含む） */
  "K-22": {"items":{"walk":2,"bus":5,"mini":10,"flix":18},"coins":{"walk":25,"bus":45,"mini":100,"flix":220},"citySizeStep":0,"levelBonus":[0,0,0,0,0,1,1,2,2,3]},
  /** 都市ごとの山札の中身の割合 */
  "K-23": {"deck":{"pick":3,"shake":2,"regionalA":3,"regionalB":2}},
  /** 珍品を持ち帰る確率 */
  "K-24": {"walk":0.01,"bus":0.04,"mini":0.1,"flix":0.2},
  /** 都市と乗り物の段を開く旅歩きのレベル */
  "K-25": {"cities":[1,1,2,3,4,5],"vehicles":{"walk":1,"bus":1,"mini":2,"flix":4}},
  /** 旅歩きの経験値 */
  "K-26": {"walk":6,"bus":20,"mini":45,"flix":90},
  /** クッキングの経験値 */
  "K-32": {"base":7,"perStar":2},
  /** レシピ屋の値段（レシピ・行き先・料理） */
  "K-33": {"byTier":[150,300,450,600,800,1000],"trip":[0,150,300,450,600,800],"dish":{"common":100,"uncommon":200,"rare":400}},
  /** 美食家のクイズの問題数・選択肢の数・制限時間 */
  "K-34": {"questions":3,"choices":5,"correct":2,"secPerQuestion":16.7},
  /** 選んだ正誤から星への段階の点 */
  "K-35": {"perQuestion":"正しい項目 +1・誤り −1（0〜2点）","starAt":[0,2,3,5,6]},
  /** 問題の在庫の最少の数と、直近に解いた問題を避ける範囲 */
  "K-36": {"minStock":12,"avoidRecent":6},
  /** 店と料理の出会いやすさ（出現率）と、レベルでの広がり */
  "K-37": {"cards":{"s1":{"common":6,"uncommon":3,"rare":1},"s2":{"common":4,"uncommon":3,"rare":1},"s3":{"common":4,"uncommon":3,"rare":1}},"unlockLv":{"common":1,"uncommon":2,"rare":4},"stayPerLevelSec":30,"stayMaxSec":180},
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
  "K-43": {"initial":2,"tiers":[3,4,5,6],"need":[39,78,157,313]},
  /** 編集1本の基礎の処理時間と、美食家のレベルでの短縮 */
  "K-44": {"baseMin":10,"cutPerLevel":0.05,"cutMax":0.4},
  /** 編集の報酬（素材の種類・星・希少度ごと） */
  "K-45": {"base":{"video":22,"photo":14},"rarityMult":{"common":1,"uncommon":1.3,"rare":1.7}},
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
  /** 売店の買い取り値・販売値 */
  "K-57": {"buyback":{"basic":4,"regional":15,"rare":280},"sale":{"basic":16},"mediaDirect":"K-45 × K-46"},
  /** 市場の値段の段・口数・手数料・期限 */
  "K-58": {"tiers":[1,1.25,1.5,2,3],"slots":5,"fee":0.1,"expiryHours":72},
  /** 共同クエストの人数の係数 */
  "K-59": {"alpha":1},
  /** 共同クエストの条件の量と、数えの種類ごとの重み */
  "K-60": {"weights":{"cook":1,"trip":1,"dine":1,"photo":1,"gather":0.2,"edit":1},"projects":[{"id":"名所1","kind":"landmark","count":"all","base":109},{"id":"旅枠2","kind":"tripSlot","count":"trip","base":12},{"id":"コンロ2","kind":"stove","count":"cook","base":23},{"id":"名所2","kind":"landmark","count":"all","base":109},{"id":"同時処理枠3","kind":"editSlot","count":"edit","base":39},{"id":"名所3","kind":"landmark","count":"all","base":164},{"id":"コンロ3","kind":"stove","count":"cook","base":54},{"id":"旅枠3","kind":"tripSlot","count":"trip","base":37},{"id":"同時処理枠4","kind":"editSlot","count":"edit","base":78},{"id":"名所4","kind":"landmark","count":"all","base":163},{"id":"名所5","kind":"landmark","count":"all","base":218},{"id":"コンロ4","kind":"stove","count":"cook","base":84},{"id":"同時処理枠5","kind":"editSlot","count":"edit","base":157},{"id":"名所6","kind":"landmark","count":"all","base":218},{"id":"名所7","kind":"landmark","count":"all","base":273},{"id":"名所8","kind":"landmark","count":"all","base":381},{"id":"同時処理枠6","kind":"editSlot","count":"edit","base":313}]},
  /** 切り替えで、品質を持たない料理（調理中の皿・持ち物・出品・図鑑の最高品質）に付ける既定の星 */
  "K-61": 3,
  /** 切り替えのときの趣味の経験値の写しと、園芸の経験値の扱い */
  "K-62": {"mode":"levelFraction","oldCum":[0,100,250,550,1050,1600,2800,4500,7500,12000],"oldCap":{"travel":8,"cook":10,"pet":6},"capFraction":0,"garden":"消す（換えず、記録にも残さない。あやと 2026-12-12、U-10）"},
  /** ミニゲームを1日に始められる回数（機械の連打の歯止め。人は届かない） */
  "K-63": 25000,
  /** 待ち時間の試算の合格線 */
  "K-64": {"idleMax":0.05,"idleMaxShort":0.05,"stretchMaxSec":60,"mediaWaitMaxSec":300,"editDoneMaxHours":6},
  /** 時間短縮1回で進める量と、広告の1日の回数の上限 */
  "K-65": {"adMin":30,"jewelMin":30,"adPerDay":3},
  /** はじめの配りもの（最初のレシピ・その材料・コイン） */
  "K-66": {"recipe":"raisin-walnut-bread","pick":9,"shake":0,"coins":300},
  /** 切り替えで、開いた畑の区画を振り替える施設と段 */
  "K-67": {"to":"tripSlot","overflow":"stove","skipInitial":true,"notTo":"editSlot"},
  /** クッキングの1品の秒と合図の数（レシピが開く習熟度のレベルごと） */
  "K-68": {"secByLevel":[30,30,35,35,40,45],"signalsByLevel":[1,1,1,1,1,1]},
  /** 合図が出ているあいだの秒（押せる猶予）と、習熟度での広がり */
  "K-69": {"baseSec":3,"widenLv2":0.2,"widenLv10":0.5},
  /** 島のコンロの台数の段（並行して別々の料理を作れる数） */
  "K-70": {"byTier":[1,2,4,6]},
  /** 料理の星の出方（習熟度ごと） */
  "K-71": {"starDist":[0.3,0.35,0.25,0.07,0.03],"highPerLevel":0.015},
  /** ペットの満腹の量・減る速さ・ご飯1皿で戻る量と、機嫌が下がる線 */
  "K-72": {"max":100,"lossPerHour":2.5,"perDish":35,"moodLine":30,"growthMult":0.5},
  /** ショートの提案の付せんの特典が付く、1人1日の回数 */
  "K-73": {"perDay":1},
  /** 島民レベルでのスタミナの上限の増え方 */
  "K-74": {"perLevel":5,"maxBonus":50},
  /** 島の休む場所でのスタミナの戻る速さ */
  "K-75": {"secPerPoint":10},
  /** ゲームの日の切れ目（日本時間の時） */
  "K-76": {"hourJst":0},
  /** 導入クエストの手順ごとの島民経験値（続けて遊べば3つ目の趣味まで開き、その先はデイリーで開く形） */
  "K-77": [{"stage":1,"ev":"pick","xp":50,"label":"初めて拾う"},{"stage":1,"ev":"shake","xp":50,"label":"初めて揺する・掘る"},{"stage":1,"ev":"dispatch","xp":50,"label":"初めて旅に出る"},{"stage":2,"ev":"cook","xp":80,"label":"初めて料理を作る（はじめの配りもの）"},{"stage":2,"ev":"eat","xp":40,"label":"料理を食べる"},{"stage":2,"ev":"sellShop","xp":40,"label":"売店で売る"},{"stage":2,"ev":"buyRecipe","xp":40,"label":"レシピ屋でレシピを買う"},{"stage":2,"ev":"receiveTrip","xp":40,"label":"旅から受け取る"},{"stage":2,"ev":"n:cook:10","xp":200,"label":"料理を10回作る"},{"stage":3,"ev":"media1","xp":40,"label":"選んだ趣味を初めて遊ぶ"},{"stage":3,"ev":"enqueue","xp":30,"label":"素材を編集所に入れる"},{"stage":3,"ev":"receiveEdit","xp":40,"label":"編集を受け取る"},{"stage":3,"ev":"trip2city","xp":30,"label":"2つ目の都市へ旅に出る"},{"stage":4,"ev":"media2","xp":40,"label":"残りの趣味を初めて遊ぶ"},{"stage":4,"ev":"sellMedia","xp":30,"label":"素材を売店で売る"},{"stage":4,"ev":"cook2","xp":30,"label":"2つ目のレシピで作る"},{"stage":4,"ev":"dispatch2","xp":30,"label":"もう一度旅に出る"},{"stage":5,"ev":"adoptPet","xp":60,"label":"ペットを迎える"},{"stage":5,"ev":"petCare","xp":40,"label":"ペットの世話をする"}],
  /** 島民レベルの、次の段に要る島民経験値の表と上限（3つ目より先の趣味はデイリーの島民経験値で開く形） */
  "K-78": {"need":[150,600,1100,850,600,750],"growAfter":50,"cap":null},
  /** 名所写真家の撮影の、ふつうの腕前の押す時刻のずれ・1回の当たりの上限・枠の大きさと動き・続けて押せない間・時刻の言い分の余裕 */
  "K-79": {"skillSdMs":492,"hitMax":0.95,"frame":{"w":0.42,"h":0.46},"swing":0.8,"hitR":0.9,"jitter":0.03,"freezeMs":700,"netMs":5000,"minRate":0.5,"far":{"hit":0.15,"high":0.25,"speed":0.15}},
  /** クッキングの、島を離れているあいだ次の合図の手前で止める間・合図を出してよい早さ・出した合図の締め切りに足す通信の幅 */
  "K-80": {"holdMs":3000,"earlyMs":1000,"netMs":5000},
  /** 中身の物語（レシピの物語）の待つ手順の長さ（ほったらかしパンは VS-20 の8時間・2時間で、ここに入れない） */
  "K-81": {"min":{"recipe:choco-cheesecake.10":10,"recipe:cheese-olive-focaccia.6":180,"recipe:tavce-gravce.5":480,"recipe:biryani.8":480,"recipe:chicken-couscous.8":10,"recipe:okonomiyaki.7":480}},
  /** 第8話から先のメインの話の、開く島民レベルと、終えたときの島民経験値・コイン */
  "K-82": {"c8":{"level":6,"xp":100,"coins":200},"c9":{"level":7,"xp":100,"coins":200}},
  /** はじめての旅の荷物が届くまでの時間（どの乗り物でも。2回目からは K-21） */
  "K-83": {"min":3},
  /** 料理を覚えているあいだ（導入クエストの「料理を10回」まで）の1品の、合図が出るまでの秒と、2品目からの火の時間と、合図の猶予（K-69）の倍と、何品ごとに材料を何品ぶん渡すか。焦げた品の材料は返す（覚え終えたら K-68・K-69） */
  "K-84": {"signalSec":5,"againSec":15,"graceTimes":2,"treatEvery":3,"treatDishes":2},
  /** 同時に進める名所の数・効く遊びの倍率・遊び1回の点・名所の順ごとの段の量 */
  "K-85": {"parallel":4,"like":5,"unit":{"cook":5,"trip":5,"dine":5,"photo":5,"edit":5,"gather":1,"pet":1},"step":[150,180,260,300,360,420,480,540]},
} as const;
