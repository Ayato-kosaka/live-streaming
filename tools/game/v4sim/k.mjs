/**
 * **島のくらし Ver.4 の定数の案（K-01〜K-67）。** 値の正はここ1か所で、試算（`sim.mjs`・`checks.mjs`）も、
 * 数値の仕様 `docs/island-game-v4-balance.md` の 2章の表（`run.mjs` が `results/k_table.md` に書き出す）も、ここを読む。
 *
 * - 番号と「何を決める値か」は `docs/island-game-v4.md` 28章の表28-1 のまま
 * - `how` は決め方の札: 「試算で確定」か「試作で確定」。試作の値は `range`（仮の範囲）と `value`（それまでの既定値）を持つ
 * - `bal` は、その値が効く制約（BAL-番号。`checks.mjs`）
 * - `edges` は、試作で確定の値の仮の範囲の端（値の一部を上書きする形）。自己検査が端ごとに全部の制約を回す
 * - `basis` は根拠。調査（`docs/island-game-research-heartopia.md`）の値は確度の札を付けて引き、
 *   「確認できなかった」「食い違い」の値は、ハートピアの値として使わない
 *
 * いまの帯（G-64・G-116・G-122・G-124 ほか）は使わない（V-B09-2）。
 * `cloneK()` は毎回まっさらな写しを返す。`BREAK=` の対照は写しを壊すので、ほかの回に漏れない。
 */

const T = "試算で確定";
const P = "試作で確定";

/** @type {Record<string, {what: string, value: any, how: string, range?: string, basis: string, bal: string[]}>} */
const K = {
  "K-01": {
    what: "島民レベルの、次の段に要る島民経験値の表と上限",
    // need[n] = Lv n → Lv n+1 に要る量。Lv6 からは前の段 +50 で伸ばし、上限は置かない（V-A04-3）
    value: { need: [150, 300, 450, 500, 550], growAfter: 50, cap: null },
    how: T,
    basis: "倣う先なし（調査 H7 は勲章とコインで上げる形で、段ごとの量は食い違い〈低〉・上限は確認できなかった）。導入クエスト（K-04）の段ごとの合計で、K-03 の各段にちょうど届く表にした。上限を置かず、全部の趣味が開いたあとはデイリーで伸びる",
    bal: ["BAL-34", "BAL-35", "BAL-31"],
  },
  "K-02": {
    what: "島民レベルが上がったときのコイン",
    value: { base: 50, perLevel: 25 },  // Lv n に上がったとき 50 + 25n
    how: T,
    basis: "倣う先なし（調査 H7 は段ごとの報酬に券・土地・願い星はあるがコインは確認できなかった）。デイリー（K-06）と合わせた上乗せが、デイリーをしない人の新しいコインの25%以内に収まる量（BAL-31）",
    bal: ["BAL-31", "BAL-12"],
  },
  "K-03": {
    what: "趣味を開く島民レベルの段",
    value: { travel: 1, cook: 2, choice: 3, remaining: 4, pet: 5 },
    how: T,
    basis: "調査 H7（確認済み: 開拓者レベルの決まった段で趣味が開く）の形だけ倣う。段の値は倣わない。旅歩きと基本採集は最初から（CN-2a の6）。導入クエストだけで最後の段に届く（V-A05-3）",
    bal: ["BAL-34", "BAL-35"],
  },
  "K-04": {
    what: "導入クエストの手順ごとの島民経験値",
    // stage: その手順が出る解放の段（1=最初・2=クッキング・3=選んだ趣味・4=残りの趣味・5=ペット）
    value: [
      { stage: 1, ev: "pick", xp: 50, label: "初めて拾う" },
      { stage: 1, ev: "shake", xp: 50, label: "初めて揺する・掘る" },
      { stage: 1, ev: "dispatch", xp: 50, label: "初めて旅に出す" },
      { stage: 2, ev: "cook", xp: 80, label: "初めて料理を作る（はじめの配りもの）" },
      { stage: 2, ev: "eat", xp: 40, label: "料理を食べる" },
      { stage: 2, ev: "sellShop", xp: 40, label: "売店で売る" },
      { stage: 2, ev: "buyRecipe", xp: 40, label: "レシピ屋でレシピを買う" },
      { stage: 2, ev: "lv:cook:3", xp: 100, label: "クッキングを Lv3 にする" },
      { stage: 3, ev: "media1", xp: 100, label: "選んだ趣味を初めて遊ぶ" },
      { stage: 3, ev: "enqueue", xp: 60, label: "編集所に素材を入れる" },
      { stage: 3, ev: "receiveTrip", xp: 60, label: "旅を受け取る" },
      { stage: 3, ev: "receiveEdit", xp: 80, label: "編集を受け取る" },
      { stage: 3, ev: "trip2city", xp: 50, label: "2つ目の都市へ旅に出す" },
      { stage: 3, ev: "lv:choice:3", xp: 100, label: "選んだ趣味を Lv3 にする" },
      { stage: 4, ev: "media2", xp: 120, label: "残りの趣味を初めて遊ぶ" },
      { stage: 4, ev: "sellMedia", xp: 60, label: "素材を売店で売る" },
      { stage: 4, ev: "cook2", xp: 80, label: "2つ目のレシピで作る" },
      { stage: 4, ev: "dispatch2", xp: 90, label: "もう一度旅に出す" },
      { stage: 4, ev: "lv:second:3", xp: 150, label: "残りの趣味を Lv3 にする" },
      { stage: 5, ev: "adoptPet", xp: 120, label: "ペットを迎える" },
      { stage: 5, ev: "petCare", xp: 80, label: "ペットの世話をする" },
    ],
    how: T,
    basis: "倣う先なし（物語の代わりの暫定。V-G01-2）。手順は開いている趣味と採集を一度ずつ遊び、段の終わりにその段で開いた趣味を Lv3 まで遊ぶ（慣れてから次を開く。設計の原則にも仕様の条にも直接の根拠は無く、Ver.4 5節「島民レベルは趣味の習熟度とは独立」に触れうるので、仕様 27章 U-13・4章 J-2 で伺う）。待ちの長い遊びを最初に置かない（CN-2a の6）。段ごとの合計が K-01 の次の段にちょうど届く（V-A05-3）",
    bal: ["BAL-34", "BAL-35"],
  },
  "K-05": {
    what: "デイリーの件数",
    value: 3,
    how: T,
    basis: "調査 H9（確認済み: 1日の件数が決まり毎日入れ替わる。ハートピアは5件）。原則4・原則7 で件数を絞り、5分の遊び方3回でも終わる量にした",
    bal: ["BAL-30", "BAL-31"],
  },
  "K-06": {
    what: "デイリー1件のコインと島民経験値",
    value: { coins: 40, xp: 40 },
    how: T,
    basis: "調査 H9（出典1つ: 1件の報酬の例。値はスケールが違うので倣わない）。上乗せにとどめる（V-G02-8・BAL-31）",
    bal: ["BAL-31"],
  },
  "K-07": {
    what: "デイリーの型ごとの量の幅（求める拘束の長さ）",
    // 型 → [少ない, 多い]。1件にかかる遊びの時間の上限は maxMin 分
    value: {
      types: { gather: [3, 6], trip: [1, 1], cook: [1, 2], dine: [1, 2], photo: [1, 2], edit: [1, 2], pet: [2, 3] },
      maxMin: 10,
      totalMaxMin: 15,
    },
    how: P,
    range: "型ごとに 1〜8 回。1件 10分以内・合計 15分以内",
    basis: "調査 H9（確認できなかった: 依頼を解放済みの趣味に合わせるか）。長い拘束を求めない（V-G02-5）。量は試作で手ざわりを見る",
    bal: ["BAL-30"],
  },
  "K-08": {
    what: "基本採集で同時に出ているポイントの割合",
    // 島に置く湧く場所（試算の仮定: 拾う 20 か所・揺する掘る 10 か所。配置は8段目）のうち、同時に出ている割合
    value: { pickSpots: 20, shakeSpots: 10, activeShare: 0.7 },
    how: P,
    range: "0.7〜0.75（既定 0.7）。もとの 0.5〜0.8 のうち、0.65 以下で BAL-02、0.8 で BAL-07 が落ちた（1つずつ動かしたとき）",
    edges: [{ activeShare: 0.7 }, { activeShare: 0.75 }],
    basis: "調査 H6（確認済み: トリュフは湧く場所8か所のうち同時に4か所）の形。割合の値は試作で歩きの手ざわりを見て決める",
    bal: ["BAL-01", "BAL-02", "BAL-07"],
  },
  "K-09": {
    what: "基本採集のポイントごとのクールダウン",
    value: { pickMin: 12, shakeMin: 15 },
    how: T,
    basis: "調査 H6（確認済み: トリュフは約10〜15分で戻る。幅は出典で違う）。拾う採集は2時間遊ぶ人の手が止まらない速さで、旅歩きより得にならない遅さ（BAL-01・BAL-02・BAL-07）",
    bal: ["BAL-01", "BAL-02", "BAL-07"],
  },
  "K-10": {
    what: "基本採集で出る食材の種類と量",
    value: { perPick: 1, perShake: 1, pickKinds: 5, shakeKinds: 5 },
    how: T,
    basis: "調査 H6（確認済み: 素手で拾う品と道具で採る品がある）。1回で1つ。種類は基本の食材だけ（V-D01-4）",
    bal: ["BAL-07"],
  },
  "K-11": {
    what: "スタミナの上限",
    value: 100,
    how: T,
    basis: "調査 H5（出典1つ: はじめの上限 100。上限がレベルで増える形〈確認済み〉は採らない）。値は、入店と撮影の消費（K-12）で1回の30分に使い切る量として試算で決めた",
    bal: ["BAL-27"],
  },
  "K-12": {
    what: "行動ごとのスタミナの消費（力の要る採集・美食家の入店・撮影の機会）",
    value: { shake: 9, dine: 12, photo: 10, pick: 0 },
    how: P,
    range: "揺する・掘る 9〜10・入店 10〜12・撮影 8〜12（拾うは 0 で固定）。揺するを 9 より下げるなら K-14 も組で下げる（8 以下で BAL-28）。入店 13 以上で BAL-27 が落ちた",
    edges: [{ shake: 9 }, { shake: 10 }, { dine: 10 }, { dine: 12 }, { photo: 8 }, { photo: 12 }],
    basis: "調査 H5（食い違い: 行動ごとの量は出典どうしで違う。値は倣わない）。入店と撮影の稼ぎをスタミナあたりでそろえ（BAL-15）、揺するで集めた食材の料理が消費を上回らない（BAL-28）",
    bal: ["BAL-27", "BAL-28", "BAL-15"],
  },
  "K-13": {
    what: "時間によるスタミナの回復の速さ",
    value: { secPerPoint: 150 },  // 2分30秒で1。上限まで約4時間
    how: T,
    basis: "調査 H5（確認できなかった: 時間だけで戻るか）。ログアウト型（1日2回）が戻るたびに満タンに近い速さ（原則4）で、0 から1回の撮影に要る量まで30分以内（BAL-27）",
    bal: ["BAL-27"],
  },
  "K-14": {
    what: "料理を食べたときのスタミナの回復の量（星との関係）",
    value: { perIngredient: 6, starMult: [1.0, 1.1, 1.2, 1.35, 1.5] },
    how: T,
    basis: "調査 H1（確認済み: 料理ごとに違い、星が高いほど多い）の形。量は、揺するで集めた食材の料理が、その消費（K-12）を星5 でも上回らない値（V-D03-9・BAL-28）。BAL-28 の余裕は0（ちょうど釣り合う）なので、K-12 の揺するを試作で変えたら、perIngredient を「揺するの消費 ÷ 星5 の倍率」以下に置き直す",
    bal: ["BAL-28", "BAL-27"],
  },
  "K-15": {
    what: "美食家の、飲食店街ごとの空席の数と戻る時間",
    value: { streets: 3, seatsPerStreet: 2, recoverMin: 10 },
    how: P,
    range: "1街 2席・戻る 9〜11分（街の数は章の地区で決まる。試算は3街）。もとの 2〜3席・8〜15分のうち、3席か8分で BAL-16、12分以上で BAL-03 が落ちた",
    edges: [{ recoverMin: 9 }, { recoverMin: 11 }],
    basis: "調査 H2（確認済み: 鳥は場所ごとに決まって出る。飛び去った鳥が戻る時間は確認できなかった）。席を使い切ったあとの待ちが5分以内（オーナーの目安「5分くらいなら待てる」を撮影と同じ物差しで当てた。BAL-03）",
    bal: ["BAL-03", "BAL-16"],
  },
  "K-16": {
    what: "撮影の機会の数と、1つが戻る時間",
    value: { count: 5, recoverMin: 6 },
    how: P,
    range: "3〜6機会・戻る 5〜8分（既定 5機会・6分）",
    edges: [{ count: 3 }, { count: 6 }, { recoverMin: 5 }, { recoverMin: 8 }],
    basis: "調査 H3（確認できなかった: 魚影が次に出るまでの時間）。オーナーの目安「5分くらいなら待てる」（確定値ではない）。機会を使い切ったあとの待ちが5分以内（BAL-03）",
    bal: ["BAL-03"],
  },
  "K-17": {
    what: "ペットの元気の量と戻る速さ",
    value: { max: 100, secPerPoint: 90, play: 20, trick: 25 },
    how: T,
    basis: "調査 H4（確認済み: 遊び・訓練で減り時間で戻る。速さは確認できなかった）。元気が0でも、なでる・ご飯・お風呂・散歩はできる（V-C08-3・BAL-18）",
    bal: ["BAL-18"],
  },
  "K-18": {
    what: "ペットの世話ごとの間隔",
    value: { pet: 5, bath: 60, play: 10, trick: 15, walk: 30, feed: 30 },  // 分。ご飯は U-04 までいまの G-126 の決まり（試算は30分の仮定）
    how: P,
    range: "なでる 5〜10分・遊ぶ 10〜20分・芸 10〜20分・散歩 20〜60分・お風呂 30〜120分。全部を短い端（なでる 3分）にそろえると BAL-25 ④ が落ちた",
    edges: [{ pet: 5, play: 10, trick: 10, walk: 20, bath: 30 }, { pet: 10, play: 20, trick: 20, walk: 60, bath: 120 }],
    basis: "調査 H4（出典1つ: 世話の回数に1日の限りがある。日の区切りは採らない）。日の区切りで戻る形にしない（V-C08-4）",
    bal: ["BAL-18", "BAL-02", "BAL-25"],
  },
  "K-19": {
    what: "アプリのバフの値段",
    value: { spelieve: 150, audioGuide: 200, nanitabeyo: 150 },
    how: T,
    basis: "調査 H10（確認できなかった: どのアイテムも値段が無い）。買って増える分の値打ちと値段の比が 0.6〜1.3（必ず買うほうが得にならず、見合わなくもない。V-D04-8・BAL-29）",
    bal: ["BAL-29"],
  },
  "K-20": {
    what: "アプリのバフの効く回数と効き目の大きさ",
    value: { spelieveRareMult: 2.0, audioGuideUses: 5, nanitabeyoUses: 4 },
    how: P,
    range: "スペリーブ 1.5〜2.5倍（旅1回）・オーディオガイド 4〜6回・なに食べよ 4〜6回。3回で BAL-29 が落ちた",
    edges: [{ spelieveRareMult: 1.5 }, { spelieveRareMult: 2.5 }, { audioGuideUses: 4, nanitabeyoUses: 4 }, { audioGuideUses: 6, nanitabeyoUses: 6 }],
    basis: "調査 H10（確認済み〜出典1つ: 効き目は1分・3分などの短い時間。重ねがけは確認できなかった）。時間ではなく回数で効かせる（V-D04-3・V-D04-4）",
    bal: ["BAL-29"],
  },
  "K-21": {
    what: "旅の4段の時間",
    value: { walk: 10, bus: 60, mini: 180, flix: 480 },  // 分
    how: T,
    basis: "倣う先なし（いまの帯は使わない）。帰ってくるまでの間（次に開くまで）が 1時間未満・1〜3時間・3〜8時間・8時間以上のそれぞれで、別の段がいちばん得になる並び（V-C02-5・BAL-08）",
    bal: ["BAL-08", "BAL-02"],
  },
  "K-22": {
    what: "旅の段ごとの食材とコインの量",
    value: {
      items: { walk: 2, bus: 5, mini: 10, flix: 18 },
      coins: { walk: 15, bus: 45, mini: 100, flix: 220 },
      citySizeStep: 0,  // 後の都市ほど量を増やす割合。0（同じ長さなら都市によらず同じ。V-C02-1）
    },
    how: T,
    basis: "倣う先なし。長さに対して量を逓減させ（1時間あたり 徒歩 12個・FlixBus 2.25個）、短い旅はこまめに開く人、長い旅はログアウトの多い人に向く（BAL-08）。コインの入口の量（BAL-12）",
    bal: ["BAL-07", "BAL-08", "BAL-09", "BAL-12", "BAL-17"],
  },
  "K-23": {
    what: "都市ごとの山札の中身の割合",
    value: { deck: { pick: 3, shake: 2, regionalA: 3, regionalB: 2 } },  // 10枚の山札。地域の素材は都市ごとに別の2種
    how: T,
    basis: "倣う先なし（いまの G-21 の山札の形）。どの都市も同じ枚数の割合で、違いは地域の素材の中身だけ（V-C02-4・BAL-09）",
    bal: ["BAL-09", "BAL-07"],
  },
  "K-24": {
    what: "珍品を持ち帰る確率",
    value: { walk: 0.01, bus: 0.04, mini: 0.10, flix: 0.20 },
    how: T,
    basis: "調査 H2（確認済み: 希少さは出る条件と必要レベルで付く。確率の値は無い）。30分の型が1都市の珍品を集めきるまでが30日以内（BAL-24）",
    bal: ["BAL-24"],
  },
  "K-25": {
    what: "都市と乗り物の段を開く旅歩きのレベル",
    value: { cities: [1, 1, 2, 3, 4, 5], vehicles: { walk: 1, bus: 1, mini: 2, flix: 4 } },
    how: T,
    basis: "調査 H8（確認済み: 前半で中身の大半が開く）。6都市のうち4つが Lv3 までに開く。古い都市にも、そこにしかない素材と珍品が残る（BAL-09）",
    bal: ["BAL-09", "BAL-08"],
  },
  "K-26": {
    what: "旅歩きの経験値",
    value: { walk: 6, bus: 20, mini: 45, flix: 90 },
    how: T,
    basis: "調査 H8（確認済み: 遊ぶと入る。1回の数は無い）。旅の長さに応じ、時間短縮で変えない（V-C01-6）。ログアウト型も1週間以内に FlixBus（Lv4）に届く（試算 3.9日。BAL-35）",
    bal: ["BAL-35", "BAL-08"],
  },
  "K-27": {
    what: "クッキングのミニゲームの長さと合図の数",
    value: { baseSec: 20, secPerSignal: 5, signalsByTier: [3, 3, 4, 4, 5, 5] },
    how: P,
    range: "合図1つ 4〜8秒（合図3つの料理で 32〜44秒。オーナーの目安「30秒以内〜1分以内」）・合図 3〜5。合図1つ 4秒未満（30秒の側）で BAL-02 が落ちた",
    edges: [{ secPerSignal: 4 }, { secPerSignal: 8 }],
    basis: "調査 H1（確認済み: 調理中に合図が出る。回数の数・秒数は確認できなかった）。オーナーの目安（確定値ではない）",
    bal: ["BAL-15", "BAL-02"],
  },
  "K-28": {
    what: "判定の幅（ちょうど・間に合った・逃した）",
    // 試算はちょうど・逃したの出やすさで近似する。perfect = (base + perLevel*(Lv-1)) × 腕前、miss = missBase - missPerLevel*(Lv-1)
    value: { perfectBase: 0.35, perfectPerLevel: 0.05, perfectMax: 0.85, missBase: 0.10, missPerLevel: 0.006, missMin: 0.04, windowMs: { perfect: 150, ok: 400 }, widenPerLevel: 0.08 },
    how: P,
    range: "ちょうど ±120〜180ms・間に合った ±350〜450ms・Lv ごとに +5〜10% 広がる",
    basis: "調査 H1（確認済み: 趣味レベルでパーフェクト判定の範囲が広がる。Lv2 +20%〜Lv10 +50%）の形。ms の値は試作で決める",
    bal: ["BAL-25"],
  },
  "K-29": {
    what: "失敗になる、逃した合図の数",
    value: 2,
    how: P,
    range: "2〜3（既定 2: 2つ逃すと失敗）",
    edges: [3],
    basis: "調査 H1（確認済み: 合図を逃すと失敗し、材料は消える）。ふつうの腕前で Lv1 の失敗が1割以下（BAL-25）",
    bal: ["BAL-25"],
  },
  "K-30": {
    what: "料理の星の決め方（操作の出来と習熟度の配分）",
    value: { score: "(2×ちょうど + 1×間に合った) ÷ (2×合図の数)", starAt: [0, 0.5, 0.65, 0.8, 0.92] },
    how: P,
    range: "星2 0.45〜0.5・星3 0.6〜0.65・星4 0.75〜0.8・星5 0.9〜0.92（既定から下げる向きだけ）。もとの範囲の上の端 [0,0.55,0.7,0.85,0.95] と、既定から全部を少し上げた [0,0.52,0.68,0.82,0.93] で BAL-02 が 150秒で落ちた（はじめての日の2時間の型が、基本採集と旅歩きだけの段で皿を抱えたまま待つ）。1つずつ上げたときは落ちなかった。上げるなら試算を回し直す",
    edges: [{ starAt: [0, 0.45, 0.6, 0.75, 0.9] }, { starAt: [0, 0.5, 0.65, 0.8, 0.92] }],
    basis: "調査 H1（確認済み: 材料の星と操作で決まる。配分の式は確認できなかった。食材に星を置かないので材料の星は倣わない）。上限は K-52",
    bal: ["BAL-25", "BAL-36"],
  },
  "K-31": {
    what: "コンロの数の段（同時に作れる皿数）",
    value: { tiers: [1, 2, 3, 4] },
    how: T,
    basis: "調査 H1（確認済み: コンロを並べれば同時に作れる）。2皿目は共同クエスト（K-60）で開く。食材の入りと釣り合う（BAL-07）",
    bal: ["BAL-15", "BAL-32"],
  },
  "K-32": {
    what: "クッキングの経験値",
    value: { base: 7, perStar: 2 },  // 成功した調理1回ごと。7 + 2×(星-1)
    how: T,
    basis: "調査 H1（確認済み: 成功ごとに入り、星が高いほど多い。数は無い）。30分の型が星5 の段（Lv6）に7〜30日で届く（BAL-25）",
    bal: ["BAL-25"],
  },
  "K-33": {
    what: "レシピの値段",
    value: { byTier: [150, 300, 450, 600, 800, 1000] },
    how: T,
    basis: "調査 H1（食い違い: レシピの値段は出典で違う。倣わない）。コインの出口（BAL-13・BAL-14）",
    bal: ["BAL-13", "BAL-14"],
  },
  "K-34": {
    what: "美食家のクイズの問題数・選択肢の数・制限時間",
    value: { questions: 3, choices: 5, correct: 2, secPerQuestion: 15 },
    how: P,
    range: "問題 2〜4・選択肢 4〜6（正しいもの 2）・1問 10〜20秒。ただし問題数 × 1問の秒を 36〜60秒に収める（30秒で BAL-03、80秒で BAL-15・BAL-16 が落ちた）",
    edges: [{ questions: 3, secPerQuestion: 12 }, { questions: 4, secPerQuestion: 10 }, { questions: 2, secPerQuestion: 18 }, { questions: 3, secPerQuestion: 20 }],
    basis: "倣う先なし（以前の案の値は提案。Ver.4 8節）。配信を見ていない人も解ける（V-C05-2）",
    bal: ["BAL-15", "BAL-03", "BAL-16"],
  },
  "K-35": {
    what: "選んだ正誤から星への段階の点",
    value: { perQuestion: "正しい項目 +1・誤り −1（0〜2点）", starAt: [0, 2, 3, 5, 6] },  // 合計 0〜6 点 → 星
    how: P,
    range: "合計点の区切りは試作で決める（全部まちがえた1回は星1。V-C05-4）",
    basis: "倣う先なし。正誤の二値にしない（V-C05-3）",
    bal: ["BAL-25"],
  },
  "K-36": {
    what: "問題の在庫の最少の数と、直近に解いた問題を避ける範囲",
    value: { minStock: 12, avoidRecent: 6 },
    how: P,
    range: "在庫 9〜15問（1回3問の3〜5回ぶん）・避ける範囲 直近 6問",
    basis: "倣う先なし。丸暗記だけで解けない（V-C05-5）。数で測れないので確かめ表（1章の表1-12）で見る",
    bal: [],
  },
  "K-37": {
    what: "店と料理の出会いやすさ（出現率）と、レベルでの広がり",
    value: { weights: { common: 6, uncommon: 3, rare: 1 }, unlockLv: { common: 1, uncommon: 2, rare: 4 }, rarePerLevel: 0.25 },
    how: T,
    basis: "調査 H2（確認済み: 出る場所が決まり、希少さは条件と必要レベルで付く）。天候と時刻に依存させない（V-C04-10）",
    bal: ["BAL-24", "BAL-26"],
  },
  "K-38": {
    what: "美食家の経験値",
    value: { base: 7, perStar: 2 },
    how: T,
    basis: "調査 H2（確認済み: 撮影ごとに入り、新しい種で上乗せ。1回の数は無い）",
    bal: ["BAL-25"],
  },
  "K-39": {
    what: "名所の抽選の出現率",
    value: { weights: { common: 6, uncommon: 3, rare: 1 }, newerWeightBonus: 0, unlockLvStep: 2 },
    how: T,
    basis: "調査 H3（確認済み: 場所と天気で釣れる魚が違う。天気は採らない）。出やすさは希少度だけで決め、建った順で変えない（V-C06-9・BAL-23）",
    bal: ["BAL-23", "BAL-24"],
  },
  "K-40": {
    what: "撮影のミニゲームの速さ・判定・星",
    value: { hitBase: 0.6, hitPerLevel: 0.03, starDist: [0.27, 0.30, 0.25, 0.13, 0.05], highPerLevel: 0.006, cameraSlowPerLevel: 0.05 },
    how: P,
    range: "1回の当たり 55〜65%（Lv1）・カメラの速さは Lv ごとに 3〜6% 遅くなる。当たり 67% 以上で BAL-22 が落ちた",
    edges: [{ hitBase: 0.55 }, { hitBase: 0.65 }],
    basis: "調査 H3（確認済み: 星の上限が趣味レベルで上がる）。3回のいちばん良い出来を採る効果を入れて、星5 が出すぎない（BAL-22）",
    bal: ["BAL-22"],
  },
  "K-41": {
    what: "名所写真家の経験値",
    value: { base: 7, perStar: 2 },
    how: T,
    basis: "調査 H3（確認済み: 1匹ごとに入り、新しい魚で上乗せ。1匹の数は無い）。写真を得たときだけ",
    bal: ["BAL-25"],
  },
  "K-42": {
    what: "編集所の予約の枠",
    value: 50,
    how: T,
    basis: "倣う先なし・オーナーの目安「2時間遊んで20個集めても、20回ログインし直さない」。2時間の型が1回で集める素材（試算の最大）を全部入れられる（BAL-19）",
    bal: ["BAL-19"],
  },
  "K-43": {
    what: "同時処理枠の段と、開く共同クエストの量",
    value: { initial: 2, tiers: [3, 4, 5, 6], need: [300, 1000, 3000, 10000] },  // need は「できたショート」の数え（K-59 で人数に合わせる）
    how: T,
    basis: "調査 H11（確認できなかった: 町の全員で施設を建てる仕組み）。はじめから2枠で、写真素材だけの人も滞らない。枠が増えるほど2時間の型の待ちが縮む（BAL-20）",
    bal: ["BAL-20", "BAL-32", "BAL-33"],
  },
  "K-44": {
    what: "編集1本の基礎の処理時間と、美食家のレベルでの短縮",
    value: { baseMin: 10, cutPerLevel: 0.05, cutMax: 0.40 },
    how: T,
    basis: "倣う先なし。Ver.4 11節の例（1本10分。説明用の仮の値）をそのまま置き、試算で確かめた: 2時間の型の最後の1本が、閉じてから6時間以内に上がる（BAL-19）。美食家 Lv9 で 4割短い（BAL-20）",
    bal: ["BAL-19", "BAL-20"],
  },
  "K-45": {
    what: "編集の報酬（素材の種類・星・希少度ごと）",
    value: { base: { video: 16, photo: 16 }, rarityMult: { common: 1.0, uncommon: 1.3, rare: 1.7 } },
    how: T,
    basis: "調査 H12（確認済み: 加工すると素材のまま売るより高い）。星の倍率は K-54。動画と写真を同じ基礎にし、無料の外食からの儲けが偏らない（BAL-16）",
    bal: ["BAL-16", "BAL-21", "BAL-15"],
  },
  "K-46": {
    what: "直接売る値と、編集の報酬の差",
    value: { directShare: 0.4 },  // 直接売る値 = 編集の報酬 × 0.4（編集は 2.5倍）
    how: T,
    basis: "調査 H12（確認済み: 加工の値打ちがある。料理は素材の 1.3〜3倍）。待つ価値のある差（2〜4倍。BAL-21）",
    bal: ["BAL-21"],
  },
  "K-47": {
    what: "ペットを迎えるコイン",
    value: { byOrder: [600, 1200, 2000, 3000] },
    how: T,
    basis: "調査 H4（確認済み: はじめの1匹はコインで迎える。ハートピアは500。種類ごとの値は食い違い）。はじめの1匹は30分の型の2日ぶん以内（BAL-14）",
    bal: ["BAL-14"],
  },
  "K-48": {
    what: "飼える数の段",
    value: { atLevel: [1, 3, 6, 9] },  // 1匹目 Lv1・2匹目 Lv3・3匹目 Lv6・4匹目 Lv9
    how: T,
    basis: "調査 H4（確認済み: 飼える数は趣味レベルで増える。猫 Lv1・3・5・7・9）の形",
    bal: ["BAL-18"],
  },
  "K-49": {
    what: "世話ごとの親密度とペットの経験値",
    value: { intimacy: { pet: 2, feed: 6, bath: 5, play: 4, trick: 6, walk: 5 }, xp: { pet: 2, feed: 4, bath: 4, play: 3, trick: 5, walk: 4 } },
    how: T,
    basis: "調査 H4（確認済み: 世話で入る。1回の数は無い）",
    bal: ["BAL-18"],
  },
  "K-50": {
    what: "芸を覚えるまでの練習の回数",
    value: { base: 12, perLevel: 1, min: 6 },
    how: P,
    range: "6〜15回（Lv ごとに1回減る）",
    edges: [{ base: 6 }, { base: 15 }],
    basis: "調査 H4（確認済み: 遊ぶ・訓練で覚える）",
    bal: ["BAL-18"],
  },
  "K-51": {
    what: "趣味ごとの必要経験値の表と上限",
    value: { cum: [0, 60, 160, 320, 600, 1200, 2000, 3200, 5000, 8000], cap: 10 },
    how: T,
    basis: "調査 H8（出典1つずつ: Lv2 100・Lv3 累計 250・Lv6→7 2,400。表は確認できなかった）。上限10（確認済み: ふつうは10）。5つの趣味で1つの表。星5 の段（Lv6）に30分の型が7〜30日、Lv10 には60日以上（2つ目の章）で届く（BAL-25）",
    bal: ["BAL-25", "BAL-35", "BAL-36"],
  },
  "K-52": {
    what: "星の上限が上がる趣味のレベル",
    value: { capByLevel: [[1, 3], [4, 4], [6, 5]] },
    how: T,
    basis: "調査 H1・H3（確認済み: Lv1 で星3まで・Lv4 で星4・Lv6 で星5）。3つの趣味で同じ形",
    bal: ["BAL-25", "BAL-22"],
  },
  "K-53": {
    what: "星の段の数",
    value: 5,
    how: T,
    basis: "調査 H1・H3（確認済み: 星1〜5）",
    bal: ["BAL-25"],
  },
  "K-54": {
    what: "星ごとの値打ちの倍率",
    value: [1.0, 1.25, 1.5, 2.0, 2.5],
    how: T,
    basis: "調査 H3（確認済み: 魚は 1・1.5・2・4・8倍）・H1（出典1つ: 料理も同じ）。この試算では星5 を 2.5倍に抑えた（8倍では売店の輪が開く。BAL-10）。4章でご判断を仰ぐ",
    bal: ["BAL-10", "BAL-25"],
  },
  "K-55": {
    what: "図鑑に初めて載ったときの経験値の上乗せ",
    value: 20,
    how: T,
    basis: "調査 H8（確認済み: 新しい発見で多く入る。ハートピアは +50〈出典1つ〉）。この試算の1回の経験値（7〜15）の2回ぶん。大きいと、種類の多い美食家だけが早く上がる（BAL-25）",
    bal: ["BAL-25"],
  },
  "K-56": {
    what: "料理の売値（材料との差）",
    value: { factor: 1.4 },  // 料理の星1 の買い取り = 材料の買い取りの合計 × 1.4
    how: T,
    basis: "調査 H12（確認済み: 料理は素材のまま売るより高い。目安 1.3〜3倍）。売店で買った食材だけの料理は、星5 でも売店の買い値を超えない（BAL-10）",
    bal: ["BAL-10"],
  },
  "K-57": {
    what: "売店の買い取り値・販売値・1日の上限",
    value: { buyback: { basic: 4, regional: 15 }, sale: { basic: 16 }, mediaDirect: "K-45 × K-46", buybackCapPerDay: 1500, saleCapPerDay: 40 },
    how: T,
    basis: "調査 H12（確認できなかった: 売る上限・値下がり）。同じ品の買い取り値は販売値を超えない（V-B07-3）。1日の上限で、売店を金策の抜け道にしない",
    bal: ["BAL-10", "BAL-11", "BAL-17"],
  },
  "K-58": {
    what: "市場の値段の段・口数・手数料・期限",
    value: { tiers: [1.0, 1.25, 1.5, 2.0, 3.0], slots: 5, fee: 0.10, expiryHours: 72 },  // 段は売店の買い取り値の倍率
    how: T,
    basis: "調査 H12（食い違い: プレイヤーどうしの売り買いは確かめられない。倣う先なし）。いちばん低い段は売店の買い取り値と同じ（V-B07-3）。手数料がコインの出口（BAL-11）",
    bal: ["BAL-11"],
  },
  "K-59": {
    what: "共同クエストの人数の係数",
    value: { alpha: 0.5 },  // 条件の量 = 基準 × 人数^0.5
    how: T,
    basis: "調査 H11（出典1つ: 全員の累計で出る仕組み）。1人でも始められ、人が増えるほど早く開く（人数の平方根で条件を増やす。BAL-32・BAL-33）",
    bal: ["BAL-32", "BAL-33"],
  },
  "K-60": {
    what: "共同クエストの条件の量と、数えの種類ごとの重み",
    value: {
      weights: { cook: 1, trip: 1, dine: 1, photo: 1, gather: 0.2, edit: 1 },
      projects: [
        { id: "名所1", kind: "landmark", count: "all", base: 400 },
        { id: "旅枠2", kind: "tripSlot", count: "trip", base: 120 },
        { id: "コンロ2", kind: "stove", count: "cook", base: 200 },
        { id: "名所2", kind: "landmark", count: "all", base: 500 },
        { id: "同時処理枠3", kind: "editSlot", count: "edit", base: 300 },
        { id: "名所3", kind: "landmark", count: "all", base: 800 },
        { id: "コンロ3", kind: "stove", count: "cook", base: 700 },
        { id: "旅枠3", kind: "tripSlot", count: "trip", base: 600 },
        { id: "同時処理枠4", kind: "editSlot", count: "edit", base: 1000 },
        { id: "名所4", kind: "landmark", count: "all", base: 1200 },
        { id: "名所5", kind: "landmark", count: "all", base: 1600 },
        { id: "コンロ4", kind: "stove", count: "cook", base: 1800 },
        { id: "同時処理枠5", kind: "editSlot", count: "edit", base: 3000 },
        { id: "名所6", kind: "landmark", count: "all", base: 2200 },
        { id: "名所7", kind: "landmark", count: "all", base: 2800 },
        { id: "名所8", kind: "landmark", count: "all", base: 3500 },
        { id: "同時処理枠6", kind: "editSlot", count: "edit", base: 10000 },
      ],
    },
    how: T,
    basis: "調査 H11（出典1つ: 個人目標と集団目標がある）。採集は1回が短いので重みを 0.2 にし、短い遊びの繰り返しだけで速く進まない（V-F01-2）",
    bal: ["BAL-32", "BAL-33"],
  },
  "K-61": {
    what: "切り替えで、品質を持たない料理（調理中の皿・持ち物・出品・図鑑の最高品質）に付ける既定の星",
    value: 3,
    how: T,
    basis: "倣う先なし。いまの料理は星を持たないので、Lv1 のふつうの腕前の真ん中の星（中央値）にそろえ、上限（星3）を超えない（BAL-36）。移行の仕様が K-新-1 として挙げた「持ち物・出品・図鑑の料理の星」をここで受けた（同じ品質の無い料理に、切り替えの時点の置き場で別の星を付けない）",
    bal: ["BAL-36"],
  },
  "K-62": {
    what: "切り替えのときの趣味の経験値の写しと、園芸の経験値の扱い",
    // oldCap: いまの趣味ごとの上限（`site/content/game.ts` の HOBBIES の max。野鳥冒険 → 旅歩き）
    value: { mode: "levelFraction", oldCum: [0, 100, 250, 550, 1050, 1600, 2800, 4500, 7500, 12000], oldCap: { travel: 8, cook: 10, pet: 6 }, capFraction: 0, garden: "U-10 の推奨 B: 換えずに記録として残す" },
    how: T,
    basis: "倣う先なし。いまの表（`site/content/game.ts` の LEVEL_XP）といまの趣味ごとの上限で読んだレベルと、その段の中の進みの割合を、新しい表（K-51）の同じレベル・同じ割合に写す。いまの上限で止まっている趣味は、超えた経験値がレベルに効いていないので、割合を0にして同じレベルの頭に置く（割合が1を超えて、写しでレベルが上がるのを防ぐ）。レベルを下げも上げもしない（V-C10-7・BAL-36）。前の冒険の受け取りの経験値は、足す前と足したあとの写しの差で換える（移行の仕様 VM-16）",
    bal: ["BAL-36"],
  },
  "K-63": {
    what: "ミニゲームを1日に始められる回数の上限",
    value: 500,
    how: T,
    basis: "倣う先なし（いまの G-95 の考え）。8時間休まず遊んでも届かない回数（BAL-06）で、機械の連打だけを止める",
    bal: ["BAL-06"],
  },
  "K-64": {
    what: "待ち時間の試算の合格線",
    value: { idleMax: 0.05, idleMaxShort: 0.05, stretchMaxSec: 60, mediaWaitMaxSec: 300, editDoneMaxHours: 6 },
    how: T,
    basis: "倣う先なし（遊ぶ人の型の長さはオーナーの目安。V-D06-5）。何もできない時間は1回の遊びの5%以内（長い型 idleMax と、5分・30分の型 idleMaxShort を分けて持つ）、続けて何もできないのは1分以内、使い切った撮影と席の待ちはオーナーの目安の5分以内、編集は閉じてから6時間以内",
    bal: ["BAL-01", "BAL-02", "BAL-03", "BAL-04", "BAL-19"],
  },
  "K-65": {
    what: "時間短縮1回で進める量と、広告の1日の回数の上限",
    value: { adMin: 30, jewelMin: 15, adPerDay: 3 },
    how: T,
    basis: "倣う先なし（いまの G-50〜G-57 の形）。待てば同じものが手に入る（V-C01-6）。広告を上限まで見る人と見ない人の差が、30日の新しいコインの25%以内（原則3・BAL-05）。差を守るのは広告の1日の回数なので、試算の仮定ではなく上限として持つ（V-D06-6）",
    bal: ["BAL-05"],
  },
  "K-66": {
    what: "はじめの配りもの（最初のレシピ・その材料・コイン）",
    value: { recipe: "R01", pick: 9, shake: 0, coins: 300 },
    how: T,
    basis: "倣う先なし（いまの G-60 の形）。最初のレシピ（拾う食材3つだけで作れる料理）を3回作れる材料と、レシピ屋で2つ目のレシピを買えるコイン（BAL-34）",
    bal: ["BAL-34"],
  },
  "K-67": {
    what: "切り替えで、開いた畑の区画を振り替える施設と段",
    // 開いた畑の区画（はじめから在る区画を除く）1つにつき、旅枠の次の段を1つ開いた扱いにする。旅枠の段が尽きたらコンロへ回す。同時処理枠へは回さない
    value: { to: "tripSlot", overflow: "stove", skipInitial: true, notTo: "editSlot" },
    how: T,
    basis: "倣う先なし（移行の仕様が K-新-2 として挙げたもの）。畑は食材を生む施設で、Ver.4 では食材の供給を旅歩きへ移す（V-X01-1）ので、旅枠に振り替える。開いた段の数を減らさない（約10・V-F02-3）。同時処理枠は章の終わりまで残す目標（BAL-33）なので回さない（BAL-36）",
    bal: ["BAL-36"],
  },
};

/** まっさらな写し（`BREAK=` で壊してもほかに漏れない） */
export function cloneK() {
  return JSON.parse(JSON.stringify(K));
}

/** 値だけを引く短い口: v(k, "K-09").pickMin */
export const v = (k, id) => k[id].value;

export const K_IDS = Object.keys(K);
