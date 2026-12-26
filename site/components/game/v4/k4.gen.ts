/* eslint-disable */
/**
 * **手で直さない。正本は tools/game/v4sim/k.mjs**（島のくらし Ver.4 の数。K-02〜K-85 の 78 件）
 *
 * `functions/tools/v4k.mjs --write` が、正本の値と、「ゲームの仕様」のページ（`Rules4.tsx`。V-X04-1）に出す欄を写したもの。
 * ずれたら `node functions/tools/v4k.mjs --check` と `functions/selftest/game_v4_pages_selftest.mjs` が落ちる。
 * 数を直すときは正本を直して、写し直す（ここを直しても次の写しで消える）。
 */

/** 値の形（数・字・真偽・null と、その並びと組） */
export type K4Json = number | string | boolean | null | readonly K4Json[] | { readonly [key: string]: K4Json };

/** K の1件 */
export type K4Row = {
  /** 何を決める値か */
  what: string;
  value: K4Json;
  /** 決め方の札（試算で確定・試作で確定） */
  how: string;
  /** 値を決めた人 */
  by?: string;
  /** オーナーが試作を遊んで確定した欄 */
  fixed?: { keys: readonly string[]; by: string };
  /** 試作で確定の値の仮の範囲 */
  range?: string;
  /** 効く制約（BAL-番号） */
  bal: readonly string[];
  /** 試算の制約で測らない K の、確かめる先 */
  check?: string;
  /** 置き換え先の番号（廃止予定） */
  retired?: string;
};

export const K4: Readonly<Record<string, K4Row>> = {
  "K-02": {"what":"島民レベルが上がったときのコイン","value":{"base":50,"perLevel":25},"how":"試算で確定","bal":["BAL-31","BAL-12"]},
  "K-03": {"what":"趣味を開く島民レベルの段","value":{"travel":1,"cook":2,"choice":3,"remaining":4,"pet":5},"how":"試算で確定","bal":["BAL-34","BAL-35"]},
  "K-05": {"what":"デイリーの件数（出せる型の数がこれより少ない日は、型の数まで）","value":5,"how":"試算で確定","bal":["BAL-30","BAL-31"]},
  "K-06": {"what":"デイリー1件のコインと島民経験値","value":{"coins":25,"xp":40},"how":"試算で確定","bal":["BAL-31","BAL-35"]},
  "K-07": {"what":"デイリーの型ごとの量の幅（求める拘束の長さ。採集はその食材が同時に出る場所の数まで、ほかは1）","value":{"types":{"gather":[1,4],"trip":[1,1],"cook":[1,1],"dine":[1,1],"photo":[1,1],"edit":[1,1],"pet":[1,1]},"maxMin":10,"totalMaxMin":20,"dineMeets":3},"how":"試作で確定","range":"型ごとに 1〜8 回。1件 10分以内・合計 20分以内","bal":["BAL-30","BAL-44"]},
  "K-08": {"what":"基本採集で同時に出ているポイントの割合","value":{"pickSpots":20,"shakeSpots":10,"activeShare":0.7},"how":"試作で確定","range":"0.7〜0.72（既定 0.7）。もとの 0.5〜0.8 のうち、0.65 以下で BAL-02、0.8 で BAL-07 が落ちた（1つずつ動かしたとき）。クッキングを並行にした 2026-12-12 の試算で、0.75 でも BAL-07 が落ちた（採集の値打ちが旅の 1.01倍）","bal":["BAL-01","BAL-02","BAL-07"]},
  "K-09": {"what":"基本採集のポイントごとのクールダウン","value":{"pickMin":9,"shakeMin":8},"how":"試算で確定","bal":["BAL-01","BAL-02","BAL-04","BAL-07"]},
  "K-10": {"what":"基本採集で出る食材の種類と量","value":{"perPick":1,"perShake":1,"pickKinds":5,"shakeKinds":5},"how":"試算で確定","bal":["BAL-07"]},
  "K-11": {"what":"スタミナの上限（島民 Lv1。レベルでの増え方は K-74）","value":100,"how":"試算で確定","bal":["BAL-27"]},
  "K-12": {"what":"行動ごとのスタミナの消費（力の要る採集・美食家の入店・撮影の機会）","value":{"shake":9,"dine":12,"photo":10,"pick":0},"how":"試作で確定","range":"揺する・掘る 9・入店 12・撮影 10〜11（拾うは 0 で固定）。揺するを 9 より下げるなら K-14 も組で下げる（8 以下で BAL-28）。入店 13 以上で BAL-27 が落ちた。2026-12-25 に、店を時刻表にして（K-15）店の無い間ができたので、下の端を狭めた: 入店 11 で BAL-02（65秒）、撮影 9 で BAL-02（65秒）と BAL-12（50.2%）が落ちる。同日に、珍品の売り〈K-57・決定の記録 0141〉と合わせて上の端も狭めた: 揺する 10 で BAL-44（405件のうち1件が終えられない）、撮影 12 で BAL-35（5つ目の趣味が10日目に開く種がある）が落ちる","bal":["BAL-27","BAL-28","BAL-15"]},
  "K-13": {"what":"時間によるスタミナの回復の速さ","value":{"secPerPoint":150},"how":"試算で確定","bal":["BAL-27"]},
  "K-14": {"what":"料理を食べたときのスタミナの回復の量（星との関係）","value":{"perIngredient":6,"starMult":[1,1.1,1.2,1.35,1.5]},"how":"試算で確定","bal":["BAL-28","BAL-27"]},
  "K-15": {"what":"美食家の店の、通りごとの出現の時刻表（枠・ずれ・開く長さ・火入れ・残り香・戸を押さえる長さ・同時の数）","value":{"slotMin":{"s1":7,"s2":11,"s3":11},"lateRate":{"s1":0.6,"s2":1.5,"s3":1.5},"phaseMin":{"s1":0,"s2":3,"s3":6},"openMin":[3,5],"soonMin":5,"litSec":90,"scentSec":45,"holdSec":60,"graceSec":15,"maxOpen":2,"gapSec":135,"shopRate":0.75},"how":"試作で確定","range":"枠 ティラナの通り 6.75〜7.5分・ほかの2つ 10.5〜11.5分（下の端は試算: 6.5分では、レシピが1つの日の30分のうちに何もできない時間が 6.1% になる種があり BAL-04 が落ちた。上の端は、8分・12分では食べられない回が 36.6% になり BAL-47 が落ちた。6分・8分・10分・12分は、ひと回りが24時間を割り切るか近く、店が毎日同じ時刻に偏って BAL-49 も落ちる）","bal":["BAL-03","BAL-16","BAL-46","BAL-47","BAL-49"]},
  "K-16": {"what":"撮影の機会の数と、1つが戻る時間","value":{"count":5,"recoverMin":6},"how":"試作で確定","range":"3〜5機会・戻る 5.5〜8分（既定 5機会・6分。戻りの下の端は試算: 料理の1品を短くした K-68 と合わせると、5分では5つ目の趣味が10日目に開く日があり BAL-35 が落ちた。機会の上の端は 2026-12-25 に6から5へ狭めた: 珍品を売れるようにして〈K-57・決定の記録 0141〉早くそろうレシピが替わり、6では星5 の図鑑が 60.7% まで埋まる種があり BAL-26 が落ちた）","bal":["BAL-03"]},
  "K-17": {"what":"ペットの元気の量と戻る速さ","value":{"max":100,"secPerPoint":90,"play":20,"trick":25},"how":"試算で確定","bal":["BAL-18"]},
  "K-18": {"what":"ペットの世話ごとの間隔（ご飯を除く。ご飯は K-72 の満腹度で区切る）","value":{"pet":5,"bath":60,"play":10,"trick":15,"walk":30},"how":"試作で確定","range":"なでる 5〜10分・遊ぶ 10〜18分・芸 10〜18分・散歩 20〜60分・お風呂 30〜120分。全部を短い端（なでる 3分）にそろえると BAL-25 ④ が落ちた。遊ぶと芸の長い端は 2026-12-25 に 20分から 18分へ狭めた（世話の間が空いた分、外食と撮影に回り、星5 の図鑑が 62% まで埋まる種があり BAL-26 が落ちた）","bal":["BAL-18","BAL-02","BAL-25"]},
  "K-19": {"what":"アプリのバフの値段","value":{"spelieve":150,"audioGuide":200,"nanitabeyo":60},"how":"試算で確定","bal":["BAL-29"]},
  "K-20": {"what":"アプリのバフの効く回数と効き目の大きさ","value":{"spelieveRareMult":2,"audioGuideUses":5,"nanitabeyoUses":6},"how":"試作で確定","range":"スペリーブ 1.5〜2.5倍（旅1回）・オーディオガイド 5〜6回・なに食べよ 5〜7回。オーディオガイドは4回で BAL-29 の下の線（0.6）を割る","bal":["BAL-29"]},
  "K-21": {"what":"旅の4段の時間","value":{"walk":10,"bus":60,"mini":180,"flix":480},"how":"試算で確定","bal":["BAL-08","BAL-02"]},
  "K-22": {"what":"旅の段ごとの食材とコインの量（旅歩きのレベルの、食材の上乗せを含む）","value":{"items":{"walk":2,"bus":5,"mini":10,"flix":18},"coins":{"walk":25,"bus":45,"mini":100,"flix":220},"citySizeStep":0,"levelBonus":[0,0,0,0,0,1,1,2,2,3]},"how":"試算で確定","bal":["BAL-07","BAL-08","BAL-09","BAL-12","BAL-17"]},
  "K-23": {"what":"都市ごとの山札の中身の割合","value":{"deck":{"pick":3,"shake":2,"regionalA":3,"regionalB":2}},"how":"試算で確定","bal":["BAL-09","BAL-07"]},
  "K-24": {"what":"珍品を持ち帰る確率","value":{"walk":0.01,"bus":0.04,"mini":0.1,"flix":0.2},"how":"試算で確定","bal":["BAL-24"]},
  "K-25": {"what":"都市と乗り物の段を開く旅歩きのレベル","value":{"cities":[1,1,2,3,4,5],"vehicles":{"walk":1,"bus":1,"mini":2,"flix":4}},"how":"試算で確定","bal":["BAL-09","BAL-08"]},
  "K-26": {"what":"旅歩きの経験値","value":{"walk":6,"bus":20,"mini":45,"flix":90},"how":"試算で確定","bal":["BAL-35","BAL-08"]},
  "K-32": {"what":"クッキングの経験値","value":{"base":7,"perStar":2},"how":"試算で確定","bal":["BAL-25"]},
  "K-33": {"what":"レシピ屋の値段（レシピ・行き先・料理）","value":{"byTier":[150,300,450,600,800,1000],"trip":[0,150,300,450,600,800],"dish":{"common":100,"uncommon":200,"rare":400}},"how":"試算で確定","bal":["BAL-13","BAL-14"]},
  "K-34": {"what":"美食家のクイズの問題数・選択肢の数・制限時間","value":{"questions":3,"choices":5,"correct":2,"secPerQuestion":16.7},"how":"試作で確定","fixed":{"keys":["secPerQuestion"],"by":"あやと（2026-12-12。試作で確認）"},"range":"1問の秒は 16.7 で確定。ほかの欄は、問題 3・選択肢 4〜6（正しいもの 2）。1問 16.7秒のまま2問にすると1回が 33.4秒で BAL-03 が落ちる（前の試算では、問題数 × 1問の秒が 30秒で BAL-03、80秒で BAL-15・BAL-16 が落ちた）。4問は、クッキングを並行にした 2026-12-12 の試算で、星5 が出やすくなって BAL-26 と BAL-25 が落ちた","bal":["BAL-15","BAL-03","BAL-16"]},
  "K-35": {"what":"選んだ正誤から星への段階の点","value":{"perQuestion":"正しい項目 +1・誤り −1（0〜2点）","starAt":[0,2,3,5,6]},"how":"試作で確定","range":"合計点の区切りは試作で決める（全部まちがえた1回は星1。V-C05-4）","bal":["BAL-25"]},
  "K-36": {"what":"問題の在庫の最少の数と、直近に解いた問題を避ける範囲","value":{"minStock":12,"avoidRecent":6},"how":"試作で確定","range":"在庫 9〜15問（1回3問の3〜5回ぶん）・避ける範囲 直近 6問","bal":[],"check":"確かめ表 CK-2"},
  "K-37": {"what":"店と料理の出会いやすさ（出現率）と、レベルでの広がり","value":{"cards":{"s1":{"common":6,"uncommon":3,"rare":1},"s2":{"common":4,"uncommon":3,"rare":1},"s3":{"common":4,"uncommon":3,"rare":1}},"unlockLv":{"common":1,"uncommon":2,"rare":4},"stayPerLevelSec":30,"stayMaxSec":180},"how":"試算で確定","bal":["BAL-24","BAL-26","BAL-48"]},
  "K-38": {"what":"美食家の経験値","value":{"base":7,"perStar":2},"how":"試算で確定","bal":["BAL-25"]},
  "K-39": {"what":"名所の抽選の出現率","value":{"weights":{"common":6,"uncommon":3,"rare":1},"newerWeightBonus":0,"unlockLvStep":2},"how":"試算で確定","bal":["BAL-23","BAL-24"]},
  "K-40": {"what":"撮影のミニゲームの速さ・判定・星","value":{"cameraSpeed":0.95,"hitBase":0.61,"hitPerLevel":0.03,"starDist":[0.27,0.3,0.25,0.13,0.05],"highPerLevel":0.006,"cameraSlowPerLevel":0.05},"how":"試作で確定","fixed":{"keys":["cameraSpeed","hitBase"],"by":"あやと（2026-12-12。試作で確認）"},"range":"Lv1 のカメラの速さ 0.95 と1回の当たり 0.61 は確定。ほかの欄は、Lv ごとの当たりの上がり 0.02〜0.03（0.04 で BAL-22 が落ちた）・カメラの速さは Lv ごとに 3〜6% 遅くなる。確定の前の仮の範囲は、1回の当たり 55〜65%（67% 以上で BAL-22 が落ちた）","bal":["BAL-22"]},
  "K-41": {"what":"名所写真家の経験値","value":{"base":7,"perStar":2},"how":"試算で確定","bal":["BAL-25"]},
  "K-42": {"what":"編集所の予約の枠","value":80,"how":"試算で確定","bal":["BAL-19"]},
  "K-43": {"what":"同時処理枠の段と、開く共同クエストの量","value":{"initial":2,"tiers":[3,4,5,6],"need":[39,78,157,313]},"how":"試算で確定","bal":["BAL-20","BAL-32","BAL-33"]},
  "K-44": {"what":"編集1本の基礎の処理時間と、美食家のレベルでの短縮","value":{"baseMin":10,"cutPerLevel":0.05,"cutMax":0.4},"how":"試算で確定","bal":["BAL-19","BAL-20"]},
  "K-45": {"what":"編集の報酬（素材の種類・星・希少度ごと）","value":{"base":{"video":22,"photo":14},"rarityMult":{"common":1,"uncommon":1.3,"rare":1.7}},"how":"試算で確定","bal":["BAL-16","BAL-21","BAL-15"]},
  "K-46": {"what":"直接売る値と、編集の報酬の差","value":{"directShare":0.4},"how":"試算で確定","bal":["BAL-21"]},
  "K-47": {"what":"ペットを迎えるコイン","value":{"byOrder":[600,1200,2000,3000]},"how":"試算で確定","bal":["BAL-14"]},
  "K-48": {"what":"飼える数の段","value":{"atLevel":[1,3,6,9]},"how":"試算で確定","bal":["BAL-18"]},
  "K-49": {"what":"世話ごとの親密度とペットの経験値","value":{"intimacy":{"pet":2,"feed":6,"bath":5,"play":4,"trick":6,"walk":5},"xp":{"pet":2,"feed":4,"bath":4,"play":3,"trick":5,"walk":4}},"how":"試算で確定","bal":["BAL-18"]},
  "K-50": {"what":"芸を覚えるまでの練習の回数","value":{"base":12,"perLevel":1,"min":6},"how":"試作で確定","range":"6〜15回（Lv ごとに1回減る）","bal":["BAL-18"]},
  "K-51": {"what":"趣味ごとの必要経験値の表と上限","value":{"cum":[0,60,160,320,600,1200,2300,4000,6600,10500],"cap":10},"how":"試算で確定","bal":["BAL-25","BAL-35","BAL-36"]},
  "K-52": {"what":"星の上限が上がる趣味のレベル","value":{"capByLevel":[[1,3],[4,4],[6,5]]},"how":"試算で確定","bal":["BAL-25","BAL-22"]},
  "K-53": {"what":"星の段の数","value":5,"how":"試算で確定","bal":["BAL-25"]},
  "K-54": {"what":"星ごとの値打ちの倍率","value":[1,1.25,1.5,2,2.5],"how":"試算で確定","bal":["BAL-10","BAL-25"]},
  "K-55": {"what":"図鑑に初めて載ったときの経験値の上乗せ","value":20,"how":"試算で確定","bal":["BAL-25"]},
  "K-56": {"what":"料理の売値（材料との差）","value":{"factor":1.4},"how":"試算で確定","bal":["BAL-10","BAL-15"]},
  "K-57": {"what":"売店の買い取り値・販売値","value":{"buyback":{"basic":4,"regional":15,"rare":280},"sale":{"basic":16},"mediaDirect":"K-45 × K-46"},"how":"試算で確定","bal":["BAL-10","BAL-11","BAL-17","BAL-45"]},
  "K-58": {"what":"市場の値段の段・口数・手数料・期限","value":{"tiers":[1,1.25,1.5,2,3],"slots":5,"fee":0.1,"expiryHours":72},"how":"試算で確定","bal":["BAL-11"]},
  "K-59": {"what":"共同クエストの人数の係数","value":{"alpha":1},"how":"試算で確定","bal":["BAL-32","BAL-33"]},
  "K-60": {"what":"共同クエストの条件の量と、数えの種類ごとの重み","value":{"weights":{"cook":1,"trip":1,"dine":1,"photo":1,"gather":0.2,"edit":1},"projects":[{"id":"名所1","kind":"landmark","count":"all","base":109},{"id":"旅枠2","kind":"tripSlot","count":"trip","base":12},{"id":"コンロ2","kind":"stove","count":"cook","base":23},{"id":"名所2","kind":"landmark","count":"all","base":109},{"id":"同時処理枠3","kind":"editSlot","count":"edit","base":39},{"id":"名所3","kind":"landmark","count":"all","base":164},{"id":"コンロ3","kind":"stove","count":"cook","base":54},{"id":"旅枠3","kind":"tripSlot","count":"trip","base":37},{"id":"同時処理枠4","kind":"editSlot","count":"edit","base":78},{"id":"名所4","kind":"landmark","count":"all","base":163},{"id":"名所5","kind":"landmark","count":"all","base":218},{"id":"コンロ4","kind":"stove","count":"cook","base":84},{"id":"同時処理枠5","kind":"editSlot","count":"edit","base":157},{"id":"名所6","kind":"landmark","count":"all","base":218},{"id":"名所7","kind":"landmark","count":"all","base":273},{"id":"名所8","kind":"landmark","count":"all","base":381},{"id":"同時処理枠6","kind":"editSlot","count":"edit","base":313}]},"how":"試算で確定","bal":["BAL-32","BAL-33"]},
  "K-61": {"what":"切り替えで、品質を持たない料理（調理中の皿・持ち物・出品・図鑑の最高品質）に付ける既定の星","value":3,"how":"試算で確定","bal":["BAL-36"]},
  "K-62": {"what":"切り替えのときの趣味の経験値の写しと、園芸の経験値の扱い","value":{"mode":"levelFraction","oldCum":[0,100,250,550,1050,1600,2800,4500,7500,12000],"oldCap":{"travel":8,"cook":10,"pet":6},"capFraction":0,"garden":"消す（換えず、記録にも残さない。あやと 2026-12-12、U-10）"},"how":"試算で確定","bal":["BAL-36"]},
  "K-63": {"what":"ミニゲームを1日に始められる回数（機械の連打の歯止め。人は届かない）","value":25000,"how":"試算で確定","bal":["BAL-06"]},
  "K-64": {"what":"待ち時間の試算の合格線","value":{"idleMax":0.05,"idleMaxShort":0.05,"stretchMaxSec":60,"mediaWaitMaxSec":300,"editDoneMaxHours":6},"how":"試算で確定","bal":["BAL-01","BAL-02","BAL-03","BAL-04","BAL-19"]},
  "K-65": {"what":"時間短縮1回で進める量と、広告の1日の回数の上限","value":{"adMin":30,"jewelMin":30,"adPerDay":3},"how":"試算で確定","bal":["BAL-05"]},
  "K-66": {"what":"はじめの配りもの（最初のレシピ・その材料・コイン）","value":{"recipe":"raisin-walnut-bread","pick":9,"shake":0,"coins":300},"how":"試算で確定","bal":["BAL-34"]},
  "K-67": {"what":"切り替えで、開いた畑の区画を振り替える施設と段","value":{"to":"tripSlot","overflow":"stove","skipInitial":true,"notTo":"editSlot"},"how":"試算で確定","bal":["BAL-36"]},
  "K-68": {"what":"クッキングの1品の秒と合図の数（レシピが開く習熟度のレベルごと）","value":{"secByLevel":[30,30,35,35,40,45],"signalsByLevel":[1,1,1,1,1,1]},"how":"試作で確定","range":"Lv1 は 30秒から、Lv3 は 34秒から、どのレベルも 50秒以下。下の端は試算（29秒で BAL-26 が、27秒で BAL-39 が落ちた。6台に入れ終わる 18秒より前に、はじめの台の合図が出てしまう）。2026-12-25 に、店を時刻表にした（K-15）あとの試算で両端を狭めた: Lv3 が 33秒以下で BAL-02・BAL-12・BAL-35 のどれかが（33秒は、珍品の売り〈K-57・決定の記録 0141〉と合わせてから BAL-12 が 53.0% で）、全部 60秒で BAL-12 が落ちる（前の上の端は、運営の目安の1品 60秒以内）","bal":["BAL-15","BAL-39","BAL-02"]},
  "K-69": {"what":"合図が出ているあいだの秒（押せる猶予）と、習熟度での広がり","value":{"baseSec":3,"widenLv2":0.2,"widenLv10":0.5},"how":"試作で確定","range":"Lv1 で 2.5〜4秒。広がりは Lv2 で +20%・Lv10 で +50%（ハートピアの判定の広がりの数）","bal":["BAL-39","BAL-25"]},
  "K-70": {"what":"島のコンロの台数の段（並行して別々の料理を作れる数）","value":{"byTier":[1,2,4,6]},"how":"試算で確定","bal":["BAL-39","BAL-15","BAL-32","BAL-06"]},
  "K-71": {"what":"料理の星の出方（習熟度ごと）","value":{"starDist":[0.3,0.35,0.25,0.07,0.03],"highPerLevel":0.015},"how":"試算で確定","bal":["BAL-25","BAL-26","BAL-36"]},
  "K-72": {"what":"ペットの満腹の量・減る速さ・ご飯1皿で戻る量と、機嫌が下がる線","value":{"max":100,"lossPerHour":2.5,"perDish":35,"moodLine":30,"growthMult":0.5},"how":"試算で確定","bal":["BAL-37","BAL-18"]},
  "K-73": {"what":"ショートの提案の付せんの特典が付く、1人1日の回数","value":{"perDay":1},"how":"試算で確定","by":"あやと（2026-12-22「全短縮でいい」。2026-12-12 の U-01 の「1人1日1件まで・それ以上貼るのは自由・重複を防ぐ仕組みは置かない」はそのまま）","bal":["BAL-41"]},
  "K-74": {"what":"島民レベルでのスタミナの上限の増え方","value":{"perLevel":5,"maxBonus":50},"how":"試算で確定","bal":["BAL-38","BAL-27"]},
  "K-75": {"what":"島の休む場所でのスタミナの戻る速さ","value":{"secPerPoint":10},"how":"試算で確定","bal":["BAL-38","BAL-01"]},
  "K-76": {"what":"ゲームの日の切れ目（日本時間の時）","value":{"hourJst":0},"how":"試算で確定","bal":["BAL-40","BAL-30"]},
  "K-77": {"what":"導入クエストの手順ごとの島民経験値（続けて遊べば3つ目の趣味まで開き、その先はデイリーで開く形）","value":[{"stage":1,"ev":"pick","xp":50,"label":"初めて拾う"},{"stage":1,"ev":"shake","xp":50,"label":"初めて揺する・掘る"},{"stage":1,"ev":"dispatch","xp":50,"label":"初めて旅に出る"},{"stage":2,"ev":"cook","xp":80,"label":"初めて料理を作る（はじめの配りもの）"},{"stage":2,"ev":"eat","xp":40,"label":"料理を食べる"},{"stage":2,"ev":"sellShop","xp":40,"label":"売店で売る"},{"stage":2,"ev":"buyRecipe","xp":40,"label":"レシピ屋でレシピを買う"},{"stage":2,"ev":"receiveTrip","xp":40,"label":"旅から受け取る"},{"stage":2,"ev":"n:cook:10","xp":200,"label":"料理を10回作る"},{"stage":3,"ev":"media1","xp":40,"label":"選んだ趣味を初めて遊ぶ"},{"stage":3,"ev":"enqueue","xp":30,"label":"素材を編集所に入れる"},{"stage":3,"ev":"receiveEdit","xp":40,"label":"編集を受け取る"},{"stage":3,"ev":"trip2city","xp":30,"label":"2つ目の都市へ旅に出る"},{"stage":4,"ev":"media2","xp":40,"label":"残りの趣味を初めて遊ぶ"},{"stage":4,"ev":"sellMedia","xp":30,"label":"素材を売店で売る"},{"stage":4,"ev":"cook2","xp":30,"label":"2つ目のレシピで作る"},{"stage":4,"ev":"dispatch2","xp":30,"label":"もう一度旅に出る"},{"stage":5,"ev":"adoptPet","xp":60,"label":"ペットを迎える"},{"stage":5,"ev":"petCare","xp":40,"label":"ペットの世話をする"}],"how":"試算で確定","bal":["BAL-34","BAL-35"]},
  "K-78": {"what":"島民レベルの、次の段に要る島民経験値の表と上限（3つ目より先の趣味はデイリーの島民経験値で開く形）","value":{"need":[150,600,1100,850,600,750],"growAfter":50,"cap":null},"how":"試算で確定","bal":["BAL-34","BAL-35","BAL-31","BAL-42"]},
  "K-79": {"what":"名所写真家の撮影の、ふつうの腕前の押す時刻のずれ・1回の当たりの上限・枠の大きさと動き・続けて押せない間・時刻の言い分の余裕","value":{"skillSdMs":492,"hitMax":0.95,"frame":{"w":0.42,"h":0.46},"swing":0.8,"hitR":0.9,"jitter":0.03,"freezeMs":700,"netMs":5000,"minRate":0.5,"far":{"hit":0.15,"high":0.25,"speed":0.15}},"how":"試作で確定","by":"運営（試作で確かめた値。PR #1805 の実装に置いた値を、値を変えずに移した。2026-12-13）","range":"—（試作の台で確かめた値のまま。見直すのはふつうの腕前の押す時刻のずれ σ で、テスターの手ざわりで当たりが K-40 より多い・少ないときに、この1つで判定の幅がまとめて動く。PR #1805 の依頼事項4）","bal":[],"check":"実装の自己テスト（game_v4_photo の PH-5〜PH-8・TM-1・SIM-1・CAM）"},
  "K-80": {"what":"クッキングの、島を離れているあいだ次の合図の手前で止める間・合図を出してよい早さ・出した合図の締め切りに足す通信の幅","value":{"holdMs":3000,"earlyMs":1000,"netMs":5000},"how":"試作で確定","by":"運営（試作で確かめた値。PR #1806 の実装に置いた値を、値を変えずに移した。2026-12-13）","range":"—（試作の台で確かめた値のまま）","bal":[],"check":"実装の自己テスト（game_v4_cook の CK-3・RS-2〜RS-4・PROTO-1）"},
  "K-81": {"what":"中身の物語（レシピの物語）の待つ手順の長さ（ほったらかしパンは VS-20 の8時間・2時間で、ここに入れない）","value":{"min":{"recipe:choco-cheesecake.10":10,"recipe:cheese-olive-focaccia.6":180,"recipe:tavce-gravce.5":480,"recipe:biryani.8":480,"recipe:chicken-couscous.8":10,"recipe:okonomiyaki.7":480}},"how":"試算で確定","by":"運営（決定の記録 0092 の実装。2026-12-16）","bal":[],"check":"実装の自己テスト（game_v4_items の IT-6）"},
  "K-82": {"what":"第8話から先のメインの話の、開く島民レベルと、終えたときの島民経験値・コイン","value":{"c8":{"level":6,"xp":100,"coins":200},"c9":{"level":7,"xp":100,"coins":200}},"how":"試算で確定","by":"運営（決定の記録 0107。2026-12-22）","bal":["BAL-42","BAL-31"]},
  "K-83": {"what":"はじめての旅の荷物が届くまでの時間（どの乗り物でも。2回目からは K-21）","value":{"min":3},"how":"試算で確定","by":"運営（決定の記録 0115。2026-12-22）","bal":[],"check":"実装の自己テスト（game_v4_travel の TR-1）"},
  "K-84": {"what":"料理を覚えているあいだ（導入クエストの「料理を10回」まで）の1品の、合図が出るまでの秒と、2品目からの火の時間と、合図の猶予（K-69）の倍と、何品ごとに材料を何品ぶん渡すか。焦げた品の材料は返す（覚え終えたら K-68・K-69）","value":{"signalSec":5,"againSec":15,"graceTimes":2,"treatEvery":3,"treatDishes":2},"how":"試算で確定","by":"運営（決定の記録 0115。2026-12-23）","bal":[],"check":"実装の自己テスト（game_v4_cook の CK-4）"},
  "K-85": {"what":"同時に進める名所の数・効く遊びの倍率・遊び1回の点・名所の順ごとの段の量","value":{"parallel":4,"like":5,"unit":{"cook":5,"trip":5,"dine":5,"photo":5,"edit":5,"gather":1,"pet":1},"step":[150,180,260,300,360,420,480,540]},"how":"試算で確定","by":"運営（決定の記録 0126。2026-12-23）","bal":["BAL-43"]},
};
