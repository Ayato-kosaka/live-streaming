/**
 * **島のくらし（ゲーム）の経済を、何十日ぶんも回して確かめる試算。**
 *
 *   node --no-warnings tools/game/econ_sim.mjs            # 全部の筋書きを回して表を出す
 *   node --no-warnings tools/game/econ_sim.mjs --json     # 同じものを JSON で
 *   node --no-warnings tools/game/econ_sim.mjs solo-casual # 1つだけ
 *
 * 終了コード 0=どの筋書きも決まりを破らなかった / 1=破った（どれが・何が、を出す）/ 2=回せなかった。
 *
 * ## 何を回すか
 *
 * 決まりごとは `site/content/game.ts` を**そのまま**読む（写しを持たない）。
 * 1人ひとりが「いつ島を開くか」の型（毎日2回だけ・こまめ・広告を見る・ジュエルを使う…）を持ち、
 * 開いたときにサーバーと同じ順で動く: おつかいを受け取る → 料理を受け取る → レシピを買う →
 * 料理を始める → 余りを市場に出す → 足りない素材を市場で買う → おつかいに出す → 時短を使う。
 * 島の数え（受け取った料理）・市場・かまどの開きは、島の全員で共有する。
 *
 * ## 何を確かめるか（破ったら 1）
 *
 * - **コインは湧かない。** 島のコインの合計 = はじめの分 + おつかいのお礼 − レシピ代 − 手数料（1枚もずれない）
 * - **素材と料理は湧かない。** 持ち物 + 市場の在庫 = 引いた札 − 料理に使った分（料理も同じ）
 * - **残高は負にならない。** コイン・持ち物・ジュエル
 * - **市場の値段は段の外に出ない。**
 * - **ひとりの稼ぎに天井がある。** 1日のコインの増え方が「おつかいの上限 + 市場で売れた分」を超えない
 * - **はじめての人が詰まない。** 何も持たない人も、おつかいだけで最初の料理まで行ける
 * - **ジュエルは帳簿とずれない。** 付いた − 使った − 消えた = 手元。付いた日から `SKIP.jewelDays` で消え、
 *   使うときは消える日の近いものから
 *
 * 決まりを破らなくても「遅すぎる・速すぎる」は数字で出す（`docs/island-game.md` の表はここから）。
 *
 * ## 難しさの物差し（G-67・ADR 0051 決定9・ADR 0054）
 *
 * - **いまの島**（`REAL_MIX`）: 島の数は本番の実測から置く（`REAL`。ADR 0054）。建設クエスト・かまどの量は、
 *   この人数で「街歩きの配信1回ぶん（1軒足される）とだいたい同じ速さで建つ」「最後のかまども章のうちに届く」ように決める。
 *   常連（`REGULAR_MIX`。配信のチャットに章の4本に1本以上来る人の数）でも回し、前提として書き出す（`premiseMarkdown`）。
 *   条件の数は、置かれたときの直近7日に遊んだ人数の係数を掛けたもの（`G.questGoal`。口と同じく、置いたまとめで1度だけ数える）。
 *   3人の島・1日2回の人だけの島（種を変えて）・40人の島でも回し、帯で判定する（decisions 3-3）
 * - **案内**（`tutorial()` と筋書き `tutorial`）: はじめの配りものと、はじめに配るジュエル（`SKIP.starterJewels`）
 *   だけで、最初の料理が3分以内にでき、最初の料理と最初のおつかい（いちばん短い段）の時短を払いきり、**余りが0**
 * - **毎週の増え**（筋書き `weekly*`）: 配信で毎週増える料理と建物（実測。`WEEKLY`）を足していく。章の形は
 *   2つ（`CHAPTER_KINDS`）: 2国の章（国の料理が少ない側）と、1国だけの章（国の料理が増え続ける側）。
 *   足す料理は、いまの料理を作った日の順に型にして同じ値段の決まり（`recipePrice`）を通し、
 *   足す建物はその週の国に属させて `questNeeds` を通し、**島に置かれてからの数**で数える（G-35。口の `base` と同じ）。
 *   遊ぶ人は「足された料理を古い順に、星 `CLEAR_STARS` まで」作る。やり込む人は、いちばん建ちそうな建物の
 *   条件（料理・おつかいの長さ）に合わせて動く（画面の建設クエストの進みを見て）
 * - **いちばん難しいもの**（筋書き `hardest*`）: 全部の料理の星5。毎週の増えつきで1年回し、章の長さの幅（`HORIZONS`）の日ごとに測る
 * - **市場の物差し**（`marketChecks()`）: 全部の料理で、市場で材料を買って作って売る儲けが `MARKET_MARGIN` の幅。
 *   冒険が素材を手に入れるいちばん安い道（お礼のコインで市場から買える素材 ＜ 持ち帰る素材。1時間あたりは参考に出す）
 * - **料理の行き先**（`marketOf`）: 建設クエストに届けた皿・市場で売れた皿・1人1日あたりの売上（decisions 3-1）。
 *   遊ぶ人は、開いた回に建設クエストの一覧を見たら、持っている条件の料理を届け（`deliver`）、足りなければ市場で買って届ける
 * - **はじめのジュエル**（筋書き `tutorial-mix`）: ジュエルですすめる人・パンを待つ人・案内で中の冒険を選ぶ人が、使い切るか（decisions 3-5）
 *
 * 帯は `DIFFICULTY_BANDS`、判定は `judgeDifficulty()`。`site/selftest/game_rules_selftest.mjs` が対照つきで回す。
 * CLI の終了コードは決まり（上）だけで決まり、帯の外れは表に「外れ」と出す。
 */

import * as G from "../../site/content/game.ts";

const DAY = 1440;
const MS = 60_000;

/* ------------------------------------------------------------ 種つきの乱数 */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------ 遊ぶ人の型 */

const every = (from, to, step) => {
  const out = [];
  for (let m = from; m <= to; m += step) out.push(m);
  return out;
};

/**
 * 型。`checkins` は1日の中で島を開く時刻（分）。`miss` はその回を開かない確率。
 * `ads` は1日に見る広告の回数、`jewelsPerMonth` は月に付くジュエル（投げ銭 ¥100 ごとに1つ）。
 * `builds` はやり込む人: 追う料理の無い口で、いちばん建ちそうな予定地の条件の料理を作り、開くたびに建設クエストの一覧を見て
 * 持っている条件の料理を届け、レシピを持っていない条件の料理は市場で買って届ける（画面の「あと◯皿」を見て）。
 * ほかの人は、追う料理の無い口で星の低い料理から作り、開いた回の `QUEST_LOOK` の割合で一覧を見て、持っている条件の料理を届ける
 * （届けなかった料理は、ほかの品と同じく余りを市場に出す）。
 * `tutorial` は案内の動き（既定はジュエルで2つともすすめる。`wait-bread` はパンが焼けるのを待つ、`medium` はおつかいで中を選ぶ）。
 */
export const TYPES = {
  beginner: { label: "はじめて（3日でやめる）", checkins: [9 * 60, 13 * 60, 22 * 60], miss: 0.2, quitDay: 3 },
  /* 案内のジュエルの余りを見る型（ADR 0054・decisions 3-5）。どちらも、はじめての人と同じ開きかた */
  waitBread: {
    label: "はじめて（パンが焼けるのを待つ）",
    checkins: [9 * 60, 13 * 60, 22 * 60],
    miss: 0.2,
    quitDay: 3,
    tutorial: "wait-bread",
  },
  pickMedium: {
    label: "はじめて（案内で中の冒険を選ぶ）",
    checkins: [9 * 60, 13 * 60, 22 * 60],
    miss: 0.2,
    quitDay: 3,
    tutorial: "medium",
  },
  casual: { label: "毎日2回だけ", checkins: [8 * 60, 21 * 60 + 30], miss: 0.15 },
  daily: { label: "毎日こまめ（5回）", checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60], miss: 0.1, builds: true },
  hardcore: { label: "30分おき（9〜23時）", checkins: every(9 * 60, 23 * 60, 30), miss: 0.05, builds: true },
  /* 運営の決定 6-1 の帯「やめた人のコイン」: こまめの人と同じに遊び、定常（`STEADY_FROM` 日目）から料理と冒険をやめ、開いて注文を納めるだけにする */
  idle: { label: "こまめ → 13週目から注文を納めるだけ", checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60], miss: 0.1, builds: true, idle: true },
  master: { label: "1品をきわめる", checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60], miss: 0.1, grind: true },
  ads: { label: "こまめ＋広告4回", checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60], miss: 0.1, ads: 4, builds: true },
  jewel: {
    label: "こまめ＋月¥10,000の投げ銭",
    checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60],
    miss: 0.1,
    jewelsPerMonth: 100,
    builds: true,
  },
  whale: {
    label: "30分おき＋月¥50,000の投げ銭",
    checkins: every(9 * 60, 23 * 60, 30),
    miss: 0.05,
    jewelsPerMonth: 500,
    ads: 4,
    builds: true,
  },
};

/* ------------------------------------------------------------ 難しさの物差し（G-67） */

/**
 * 1つの料理を「こなした」とみなす星。G-67 の「毎週増える分を、週に1つほどこなす」はこれで数える。
 * 星1（1回作る）は案内でも届くので物差しにならず、星5はいちばん難しいもの。「ある程度やり込んだ」を星3に置く。
 * 星4以上は、1品に要る素材（はちみつ・お米は山札に2枚ずつ）が1人の1週間の引きを超えるので、毎週の物差しにしない
 */
export const CLEAR_STARS = 3;

/**
 * **本番の実測**（2026-12-08。ADR 0054。取り方は `docs/island-game.md` G-62）。数だけを持つ。
 * - `loggedIn`: 島にログインしたことのある人（`islandUsers` の件数）
 * - `players`: くらし（`gamePlayers`）の件数。遊びはまだ本番で誰も始めていない（島の開きの書類も無い）
 * - `regulars`: 章の配信（80本）のチャットに20本以上来た人の数（`streams/*.chat.txt` から数えた。名前は持たない）
 * - `walksTenths`: バルカン章の10週（2026-09-28〜12-07）の街歩きの回（外を歩いて名所・街並み・市場・景色を見て回るのが
 *   主な中身の回。料理・買い出しだけ・移動日・店で座って話す回は数えない）26本の、1週あたりの10倍
 * - `buildingsTenths`: 同じ10週で、建物の候補が立った街歩きの回（1回に1軒。教会・モスク・修道院だけの回などは立てない）
 *   23本の、1週あたりの10倍
 * 26本・23本は、配信の議事録と月の目次から1本ずつ数えた一覧（2026-12-08。回ごとの日付と videoId つき）による
 */
export const REAL = { loggedIn: 7, players: 0, regulars: 25, walksTenths: 26, buildingsTenths: 23 };

/**
 * 配信で毎週増える料理と建物（実測。`docs/island-game.md` G-67 の表）。
 * バルカン章の W40〜W49（2026-09-28〜12-06）の10週で、料理13品（`recipes.ts` の調理の回）・
 * 建物は**街歩きの配信1回につき1軒**（ADR 0054。建物の立った回の数 `REAL.buildingsTenths`）。
 * 10分の1単位で持ち、週ごとに「ここまでの合計の切り捨て」で配る（1.3 → 1・1・1・2・1・1・2…）
 */
export const WEEKLY = { dishesTenths: 13, plotsTenths: REAL.buildingsTenths };

/**
 * 章の形（毎週足す料理と予定地を、どの国に属させるか）。予定地の条件は国の料理で決まる（`questNeeds`）ので、
 * 両はしを回す:
 * - `two` 2国の章: 前半の週は国 A、後半は国 B。はじめから在る料理はバルカンの国のまま。国の料理が少ない側
 * - `one` 1国だけの章: はじめから在る料理も、足す料理・予定地も全部その国（インドの章の形）。料理が増え続ける側
 */
export const CHAPTER_KINDS = {
  two: { label: "2国の章", countryOf: (week, weeks) => (week <= Math.ceil(weeks / 2) ? "sim-a" : "sim-b"), baseIn: false },
  one: { label: "1国だけの章", countryOf: () => "sim-one", baseIn: true },
};

/**
 * いちばん難しいものを確かめる長さ（日）。**旅の章1つぶん**: ヨーロッパ153日・中東91日・
 * バルカン約108日（2026-09-28〜2027-01-13。インドは 01-14 から）の平均117日を切り上げた。
 * 表紙の島は章の「いま」の島なので（0051 決定1）、1つの島で遊べる長さのめやすがこれ。帯はこの日で判定する
 */
export const HARD_HORIZON = 120;
/** 定常を測りはじめる日（13週目の頭。5-6: 島に入るコイン・素材の売買・注文の上限に届いた日の割合は、ここから測る） */
export const STEADY_FROM = 91;

/**
 * 章の長さの幅（`site/content/chapters.ts` の全章: 北欧16日〜コーカサス約440日）。いちばん難しいものは
 * この日ごとにも測り、帯が崩れる長さを「前提」として仕様に書く（G-67。崩れること自体は落とさない）
 */
export const HORIZONS = [90, 120, 180, 365];

/**
 * 「全部の料理の星5」は動く的（料理は毎週増える）なので、**測る日のこの日数より前に出た料理の全部**が星5、と定める
 * （はじめから在る料理は、いつも入る）
 */
export const STAR5_SETTLE = 28;

/** 案内の1画面にかかる秒（1行読んで1回押す）。最初の料理までの画面の数にかける */
export const TUTORIAL_STEP_SEC = 20;

/** 案内で最初の料理ができるまでの画面（G-86） */
export const TUTORIAL_STEPS = ["かまどを押す", "料理を選ぶ", "材料を入れる", "ジュエルですすめる", "受け取る"];

/**
 * G-67 の帯（`docs/island-game.md` G-64 の表の下の行と同じもの）。外れたら `game.ts` の数を直す。
 * 帯を変えるときは、仕様の表も同じ PR で直す。
 */
export const DIFFICULTY_BANDS = {
  /** 案内: 最初の料理ができるまで（秒。以内） */
  tutorialSec: 180,
  /** 毎週の増え: こまめの人が、足された料理を星 `CLEAR_STARS` にするまでの遅れの中央値（日。以内。2国・1国の両方） */
  dailyLag: 7,
  /**
   * 毎週の増え: こまめの人の、週の終わりにこなしていない足された料理（品。いつも以内）。前は 2。関所を建設中の予定地の
   * 料理だけに絞った（5-3）ので、こまめに作る人ほど翌週に持ち越す料理が1品増えるのは設計どおり（6-11）
   */
  dailyBacklog: 3,
  /** 毎週の増え: 毎日2回の人の遅れの中央値（日。以内）。こまめと分けない（どちらも週に1つこなせてよい） */
  casualLag: 21,
  /** 毎週の増え: 毎日2回の人の、最後にこなしていない足された料理（品。以内） */
  casualBacklog: 6,
  /**
   * 毎週の増え: **いまの島**で、足した建物が置かれてから建つまでの中央値（日。この幅。2国・1国の両方）。
   * 建物は1週に約2.3軒（3日に1軒）足されるので、置いてから1〜2軒ぶんのうちに建つ（ADR 0054）
   */
  plotLag: [2, 7],
  /** 毎週の増え: いまの島で、足した建物のいちばん遅いものが建つまで（日。以内） */
  plotLagMax: 14,
  /** かまど: いまの島で、最後の1口が開くまで（日。この幅。章のうちに届く見込みがあり、すぐには届かない） */
  realLastStove: [60, HARD_HORIZON],
  /** かまど: 常連の島で、最後の1口が開くまで（日。より後） */
  regularLastStoveAfter: 14,
  /**
   * いちばん難しいもの: 40人の島・`HARD_HORIZON` 日で、全部の料理（`STAR5_SETTLE` 日より前に出たもの）を星5にした
   * 30分おきの人の割合。0 より多く、これ以下（ほんの数人）
   */
  hardStar5Max: 0.5,
  /**
   * 人の少ない島（3人の島・1日2回の人だけの島。種 `SMALL_SEEDS` ×2国・1国）: 足した建物が置かれてから建つまでの中央値（日。以内）。
   * 1〜3人の島でも、置かれてから1〜2週で建つ見込み（decisions 3-3）
   */
  smallPlotLag: 14,
  /** 3人の島（こまめ1人と毎日2回の2人）: いちばん遅いものが建つまで（日。以内）。1日2回の人だけの島は前提として書き出す */
  smallPlotLagMax: 21,
  /** 料理の行き先（いまの島・2国と1国）: 建設クエストに届けた皿と、注文に納めた皿・市場で売れた皿の合計 ÷ できた皿（これ以上） */
  dishUse: 0.2,
  /** 料理が売れた割合（注文と市場。いまの島・2国と1国。これ以上）。前の版（買い取り台なし）は 0.6〜1.4% */
  dishSold: 0.1,
  /** 1人1日あたりの料理の売上（注文と市場。手数料のあと。いまの島・2国と1国。コイン。これ以上） */
  perPerson: 50,
  /**
   * 島に入るコイン（お礼＋注文。1人1日。いまの島・2国と1国）: この幅。前の版（お礼だけ。いまの島60日）は 212。
   * 注文の分だけお礼を減らし、前と同じ帯に保つ（4-1）
   */
  inflow: [170, 300],
  /** はじめに表に在る建物（毎週足したもの以外）: いまの島で、置かれてから建つまでの中央値・いちばん遅いもの（日。以内。4-4） */
  firstPlotLag: 10,
  firstPlotLagMax: 28,
  /** はじめのジュエル: 案内の動きの違う人（パンを待つ人・中の冒険を選ぶ人を含む）の全員が、始めてからこの日数のうちに使い切る */
  starterGoneDays: 1,
  /** 定常（`STEADY_FROM` 日目から）の素材の市場の売買（島で1日。いまの島・2国と1国。これ以上。5-6）。三巡目の検証では 0〜0.1 */
  steadyMaterials: 0.5,
  /** 定常で、注文を1日の上限まで納めた人の日の割合（これ以下。5-6）。上限がいつも当たるなら、遊び方の差が手元に出ない */
  orderCapMax: 0.9,
  /** 定常で、納めた注文のうち板が出た時点で手持ちだけで足りていたものの割合（これ以下。運営の決定 6-1）。料理ごとの持てる数の上限が効いているか */
  stockOrderMax: 0.5,
  /** 定常で、料理と冒険をやめて注文を納めるだけの人のコイン ÷ 続けたこまめの人のコイン（これ以下。運営の決定 6-1） */
  idleCoinMax: 0.3,
  /** 人の少ない島（3人・1日2回の人だけの島）で、足した建物が置かれてから建つまでの9割点（日。以内。5-6） */
  smallPlotP90: 21,
  /**
   * ペット屋（決定の記録 0061）: こまめの人（いまの島・常連の島）が、始めてから最初の1匹を買うまでの中央値（週。この幅）。
   * **これより早く買えたら、コインが余っているしるし**（インフレの見張り。オーナー 12/09「ホイホイ買えるようになると危険信号」）。
   * 上の端は 12週（運営の決定 6-20・決定の記録 0065。毎週の増えの帯〈遅れ7日・溜まり3品〉を守る買い方で中央値 約10週。
   * 見張りの本体は下の端で、上の端を延ばしても失われない。オーナー 12/09「結構高めに値段つけちゃって良い。数万円とか」）
   */
  petFirstWeeks: [4, 12],
  /** ペット屋: いちばん早い人でも、2匹目を買うのはこの週より後（同じ2つの島。投げ銭・30分おきの人を含む） */
  petSecondAfterWeeks: 8,
};

/** 最後のかまど */
export const lastStove = () => G.STOVES[G.STOVES.length - 1];

/**
 * 案内（チュートリアル）の最初の一周を、口と同じ順で1人ぶん数える（G-86）。
 * はじめの配りもの（`STARTER`）と、はじめのジュエル（`SKIP.starterJewels`）だけで、
 * 最初の料理まで何秒か・おつかいの時短まで足りるか・余りはいくつか（ADR 0054: 余りは0）。
 */
export function tutorial() {
  const starter = G.GAME_RECIPES.find((r) => r.starter);
  const enough = !!starter && Object.entries(starter.uses).every(([m, n]) => (G.STARTER.bag[G.materialKey(m)] ?? 0) >= n);
  const cookMs = starter ? G.cookMinutes(starter.slug, 0) * MS : Infinity;
  const cookJewels = G.jewelsToFinish(cookMs);
  const shortest = [...G.ERRAND_TIERS].sort((a, b) => a.minutes - b.minutes)[0];
  const errandJewels = G.jewelsToFinish(shortest.minutes * MS);
  const given = G.SKIP.starterJewels;
  /* ジュエルが足りなければ、ふつうに待つ */
  const waitSec = cookJewels <= given ? 0 : cookMs / 1000;
  return {
    starter: starter?.slug ?? null,
    enough,
    cookJewels,
    errandJewels,
    need: cookJewels + errandJewels,
    given,
    left: given - cookJewels - errandJewels,
    firstDishSec: enough ? TUTORIAL_STEPS.length * TUTORIAL_STEP_SEC + waitSec : Infinity,
  };
}

/**
 * **市場の物差し**（ADR 0054・decisions 1-5）。数は `game.ts` の式だけから出る（遊ぶ人を回さない）。
 * - `margins`: 料理ごとの、市場で材料をめやすで買って作り、めやすで売った儲け（手数料のあと。`G.marketMargin`）
 * - `errands`: おつかいの長さごとに、お礼のコイン（いちばん多いとき）で市場から買える素材の数（いちばん安い段・いちばん安い素材）と、
 *   持ち帰る素材の数。**買える数 ＜ 持ち帰る数**（冒険が素材のいちばん安い道）
 * - `perHour`: 1時間あたりの、冒険の値打ち（素材のめやす＋お礼の中ほど。いちばん低い長さ）と、市場で買って作って売る
 *   儲け（かまど1口・いちばん儲かる料理）。**冒険のほうが上**
 */
export function marketChecks() {
  const margins = G.GAME_RECIPES.map((r) => ({ slug: r.slug, margin: G.marketMargin(r.slug) }));
  const cheapest = Math.min(...G.MATERIALS.map((m) => G.priceSteps(G.materialKey(m.id))[0]));
  const errands = G.ERRAND_TIERS.map((t) => ({ tier: t.id, cards: t.cards, buys: Math.floor(t.coins[1] / cheapest) }));
  const meanCard = G.MATERIALS.reduce((a, m) => a + G.materialValue(m.id) * m.cards, 0) / G.DECK_SIZE;
  const errandHour = Math.min(...G.ERRAND_TIERS.map((t) => ((t.cards * meanCard + (t.coins[0] + t.coins[1]) / 2) * 60) / t.minutes));
  const tradeHour = Math.max(
    ...G.GAME_RECIPES.map((r) => {
      const v = G.dishValue(r.slug);
      return ((v - G.marketFee(v) - G.inputValue(r.slug)) * 60) / G.cookMinutes(r.slug, 1e9);
    }),
  );
  return { margins, errands, errandHour, tradeHour };
}

/* ------------------------------------------------------------ 筋書き */

/**
 * **いまの島**（ADR 0054）。ログインしたことのある人（`REAL.loggedIn`）からあやとを除いた6人が遊ぶと置く:
 * 毎日2回が2人・こまめが2人・1品をきわめる人が1人・3日でやめる人が1人（いままでの「島に6人」と同じ顔ぶれ）
 */
export const REAL_MIX = { casual: 2, daily: 2, master: 1, beginner: 1 };
/**
 * 常連の島（`REAL.regulars` 人。配信のチャットに章の4本に1本以上来る人が、みな遊ぶと置く）。
 * いままでの40人の島と同じ割合で、25人にまるめた
 */
export const REGULAR_MIX = { beginner: 6, casual: 8, daily: 5, hardcore: 2, master: 1, ads: 1, jewel: 2 };
/**
 * 3人の島（decisions 3-3）: こまめが1人・毎日2回が2人。人の少ない島でも、置かれてから1〜2週で建つかを見る
 */
export const SMALL3_MIX = { daily: 1, casual: 2 };
/** 1日2回の人だけの島（3人。建設クエストの一覧を見る回も少ない、いちばん遅い島） */
export const CASUAL3_MIX = { casual: 3 };
/** 1人・2人の島（1日2回の人だけ。4-5） */
export const CASUAL1_MIX = { casual: 1 };
export const CASUAL2_MIX = { casual: 2 };
/**
 * 人の少ない島は、種1つの運で振れるので、種を変えた島を合わせて数える（足した建物の全部の、置かれてから建つまで）
 */
export const SMALL_SEEDS = [20261208, 7, 42];
/** 40人の島の顔ぶれ（市場の厚みと、いちばん難しいものを見る島） */
const MEDIUM_MIX = { beginner: 10, casual: 14, daily: 8, hardcore: 2, master: 2, ads: 2, jewel: 2 };
/**
 * いちばん難しいものを測る40人の島。30分おきの人を2人から6人に増やす（毎日2回の人を4人減らす）:
 * 「30分おきの人の中で届く人の割合」を数えられるように
 */
const HARD_MIX = { beginner: 10, casual: 10, daily: 8, hardcore: 6, master: 2, ads: 2, jewel: 2 };
/**
 * いちばん難しいものの帯（`HARD_HORIZON` 日）を、種を変えた島でも回して合わせて数える（30分おきの人を18人ぶん）。
 * 全部の星5は境目の上にあり、島1つ（6人）では割合が 0・1/6・…と粗く、種1つの運で振れる
 */
const HARD_SEEDS = [7, 42];
/** 毎週の増えの筋書きで、最後に足した週のあとも回す日数（足した建物が建つまでを見届ける） */
const TAIL = 28;

/** いちばん難しいものの筋書き（毎週の増えつきで `days` 日。`measureAt` の日に測る） */
function hardScenario(days, measureAt) {
  return {
    label: `いちばん難しいもの（40人・${days}日・毎週の増えつき・全部の星5をめざす）`,
    days,
    mix: HARD_MIX,
    mastery: "balanced",
    weekly: { kind: "two", weeks: Math.floor(days / 7) },
    measureAt,
  };
}

/** 毎週の増えの筋書き（章の形・週の数・顔ぶれ） */
function weeklyScenario(kind, weeks, mix, who) {
  const people = Object.values(mix).reduce((a, b) => a + b, 0);
  return {
    label: `毎週の増え・${CHAPTER_KINDS[kind].label}（${who}${people}人・料理と建物を${weeks}週足す）`,
    days: 7 * (weeks + 1) + TAIL,
    mix,
    weekly: { kind, weeks },
  };
}

/** 人の少ない島の筋書き（2国・1国 × 種 `SMALL_SEEDS`）。名前は `weekly-<key>-<two|one>-<i>` */
function smallScenarios(key, mix, who) {
  const out = {};
  for (const kind of ["two", "one"]) {
    SMALL_SEEDS.forEach((seed, i) => {
      out[`weekly-${key}-${kind}-${i + 1}`] = { ...weeklyScenario(kind, kind === "two" ? 12 : 26, mix, who), seed };
    });
  }
  return out;
}

/**
 * 島の顔ぶれと日数。`mix` は型 → 人数。
 * `weekly` は配信の増えかたで料理と建物を毎週足し（章の形 `kind`・週の数 `weeks`）、遊ぶ人は足された料理を
 * 星 `CLEAR_STARS` まで追う。`mastery: "balanced"` は、全部の料理を作ったあと、いちばん作っていない料理から作る
 * （全部の星5をめざす。毎週の増えがあっても、足された料理を追うより先にこれ）。`measureAt` の日に、その日の島と人を測る。
 */
export const SCENARIOS = {
  "solo-casual": { label: "島に1人（毎日2回）", days: 60, mix: { casual: 1 } },
  "solo-daily": { label: "島に1人（こまめ）", days: 60, mix: { daily: 1 } },
  "small": { label: "いまの島（6人）", days: 60, mix: REAL_MIX },
  "regular": { label: "常連の島（25人）", days: 60, mix: REGULAR_MIX },
  "medium": { label: "島に40人", days: 60, mix: MEDIUM_MIX },
  "large": {
    label: "島に300人",
    days: 45,
    mix: { beginner: 90, casual: 110, daily: 55, hardcore: 10, master: 10, ads: 15, jewel: 8, whale: 2 },
  },
  "drought": {
    label: "市場に誰も出さない（2人・どちらも売らない）",
    days: 45,
    mix: { casual: 1, daily: 1 },
    noSelling: true,
  },
  "long-run": {
    label: "長く遊んだあと（40人・150日）",
    days: 150,
    mix: { casual: 16, daily: 12, hardcore: 4, master: 4, ads: 2, jewel: 2 },
  },
  "empty-start": {
    label: "何も持たずに始める（はじめの配りもの無し）",
    days: 7,
    mix: { casual: 1 },
    noStarter: true,
  },
  "tutorial": { label: "案内（はじめての10人・1日）", days: 1, mix: { beginner: 10 } },
  "weekly": weeklyScenario("two", 12, REAL_MIX, "いまの島・"),
  "weekly-one": weeklyScenario("one", 26, REAL_MIX, "いまの島・"),
  /* やめた人のコイン（6-1）: いまの島に、定常から注文を納めるだけになる人を2人足す */
  "weekly-idle": weeklyScenario("two", 12, { ...REAL_MIX, idle: 2 }, "いまの島＋やめる人・"),
  "weekly-25": weeklyScenario("two", 12, REGULAR_MIX, "常連の島・"),
  "weekly-one-25": weeklyScenario("one", 26, REGULAR_MIX, "常連の島・"),
  /* 人の少ない島（decisions 3-3）。種を変えて3つずつ */
  ...smallScenarios("3", SMALL3_MIX, "3人の島・"),
  ...smallScenarios("3c", CASUAL3_MIX, "1日2回の人だけの島・"),
  /* 1人・2人の島（1日2回の人だけ。4-5） */
  ...smallScenarios("1c", CASUAL1_MIX, "1人の島（1日2回）・"),
  ...smallScenarios("2c", CASUAL2_MIX, "2人の島（1日2回）・"),
  /* 40人の島: 置いた日に建たない（人数の係数の上の側） */
  "weekly-40": weeklyScenario("two", 12, MEDIUM_MIX, "40人の島・"),
  /* 案内の動きの違い（decisions 3-5）: はじめのジュエルを、どの動きでも使い切るか */
  "tutorial-mix": {
    label: "案内の動き（はじめての人・パンを待つ人・中の冒険を選ぶ人 各10人・3日）",
    days: 3,
    mix: { beginner: 10, waitBread: 10, pickMedium: 10 },
  },
  /* かまど: いまの島で、章の長さの幅の日ごとに、最後の1口が開いたかを見る（毎週の増えつき） */
  "real-long": {
    label: `いまの島・${HORIZONS[HORIZONS.length - 1]}日（毎週の増えつき）`,
    days: HORIZONS[HORIZONS.length - 1],
    mix: REAL_MIX,
    weekly: { kind: "two", weeks: Math.floor(HORIZONS[HORIZONS.length - 1] / 7) },
    measureAt: HORIZONS,
  },
  "hardest": hardScenario(HORIZONS[HORIZONS.length - 1], HORIZONS),
  ...Object.fromEntries(HARD_SEEDS.map((seed, i) => [`hardest-${i + 2}`, { ...hardScenario(HARD_HORIZON, [HARD_HORIZON]), seed }])),
};

/** 足された料理を星 `CLEAR_STARS` まで追う筋書きか（全部の星5をめざす筋書きは、追わずに全部をならす） */
const chasing = (w) => !!w.sc.weekly && w.sc.mastery !== "balanced";

/* ------------------------------------------------------------ 島（共有） */

function newWorld(sc, seed) {
  return {
    sc,
    rand: rng(seed),
    cooks: {}, // slug → 島で受け取った皿数
    errands: {}, // おつかいの長さ → 島で受け取った回数（建設クエストの条件）
    delivered: {}, // 予定地 → 料理 → 届けた皿数（建設クエストの料理の条件。届けた皿は手元から消える）
    plotPeople: {}, // 予定地 → 置かれたときの直近7日に遊んだ人数（口の `IslandState.people`）
    players: [], // 遊んだ人を数える（置かれたときの人数）
    sold: { dishes: 0, materials: 0 }, // 市場で売れた数（料理・素材）
    deliveredTotal: 0, // 届けた皿の合計
    boughtForQuest: 0, // 建設クエストのために市場で買った皿
    listings: new Map(), // itemKey → [{id, seller, price, step, qty, t}]
    nextListing: 1,
    ledger: { starter: 0, errand: 0, orders: 0, recipes: 0, fees: 0 },
    boughtBack: 0, // 住人の注文に納めた皿（5-2）
    backBy: {}, // 料理 → 注文に納めた皿
    maxBuilding: 0, // 建設中の同時の軒数のいちばん多いとき（5-6）
    steady: null, // 定常（`STEADY_FROM` 日目の頭）の控え（5-6）
    steadyDays: 0, // 定常のあいだの、遊んだ人の日数
    steadyFilled: 0, // 定常のあいだに納めた注文の枚数
    steadyFromStock: 0, // そのうち、板が出た時点で手持ちだけで足りていたもの（6-1）
    steadyCapDays: 0, // 定常のあいだに、その日の注文を上限まで納めた人の日数
    first: null, // 島で最初に受け取った時刻（分。予定地を3日ごとに置く起点。口の `IslandView.first`）
    placedDay: {}, // 予定地 → 島に置いた日
    drawn: {}, // 素材 → 引いた枚数（島の合計。畑で増えた分も入れる）
    harvests: {}, // 作物 → 島で収穫した回数（畑の区画の条件。決定の記録 0060）
    used: {}, // 持ち物 → 料理に使った数
    made: {}, // 料理 → 受け取った皿数
    stoveDay: {}, // 開いた日
    plotDay: {},
    plotBase: {}, // 予定地 → 島に置かれたときの数（条件の鍵 → 数。口の `IslandState.base`。一度書いたら変えない）
    trades: 0,
    violations: [],
    baseDishes: G.GAME_RECIPES.map((r) => r.slug), // はじめから在る料理（全部の星5にいつも入る）
    added: {}, // 毎週足した料理 → 足した日
    addOrder: {}, // 毎週足した料理 → 足した順（0から）
    addedPlots: {}, // 毎週足した予定地 → 足した日
    /* 毎週の増えの国 → その国の料理（1国だけの章は、はじめの料理も入る） */
    countryDishes: sc.weekly && CHAPTER_KINDS[sc.weekly.kind].baseIn ? { "sim-one": G.GAME_RECIPES.map((r) => r.slug) } : {},
  };
}

/* ------------------------------------------------------------ 毎週の増え */

/** その週に足す数（10分の1単位の合計を、週ごとに切り捨てて配る） */
export const perWeek = (tenths, week) => Math.floor((tenths * week) / 10) - Math.floor((tenths * (week - 1)) / 10);

/** 足す建物のおつかいの長さ（1軒に2つ。建物ごとに順に回す: 小と大・小と中・中と大） */
const PLOT_TIERS = [["s", "l"], ["s", "m"], ["m", "l"]];

/**
 * 足す建物の条件の料理（2品。ADR 0054・decisions 3-4）。**1品目は早い料理**（いまのレシピ屋の並びの頭
 * `G.earlyDishes()` から、足した順に回す。始めたばかりの人も持っている）、**2品目はその国のいちばん新しく足された料理**
 * （その週の配信の料理。実物の並びのどこに入っていても、そのまま置く）。同じになれば、その国の1つ前の料理
 */
function plotDishes(dishes, n) {
  const early = G.earlyDishes();
  const first = early[n % early.length];
  const fresh = [...dishes].reverse().find((d) => d !== first);
  return fresh ? [first, fresh] : [first];
}

/**
 * 配信で増えた料理と建物を島に足す（`week` 週目の頭）。**決まりはいまの表と同じものを通す。**
 * 料理は、いまの料理（最初の1品を除く）を作った日の順に型にして、材料と時間を写す——値段は `recipePrice` が
 * 型と同じに決める。料理も建物も、その週の国（`CHAPTER_KINDS`）に属させる。建物の条件は `questNeeds`
 * （その国の料理から1〜2品と、おつかいの長さ2つ）。街歩き1回につき1軒（`WEEKLY.plotsTenths`）。
 * 置いた建物は、口のまとめと同じく、はじめて見たところで「置かれたときの数」を控える（`noteUnlocks`）。
 * 足したものは `G.GAME_RECIPES`・`G.PLOTS` に入る（回し終わったら `simulate` が元の長さに戻す）。
 */
function release(w, week, day) {
  const { kind, weeks } = w.sc.weekly;
  const country = CHAPTER_KINDS[kind].countryOf(week, weeks);
  const dishes = (w.countryDishes[country] ??= []);
  const templates = w.baseDishes.map((slug) => G.findRecipe(slug)).filter((r) => !r.starter);
  for (let k = 0; k < perWeek(WEEKLY.dishesTenths, week); k++) {
    const n = Object.keys(w.added).length;
    const t = templates[n % templates.length];
    const r = { slug: `w${week}-dish${k + 1}`, minutes: t.minutes, uses: { ...t.uses }, ...(t.dishes ? { dishes: { ...t.dishes } } : {}) };
    G.GAME_RECIPES.push(r);
    w.added[r.slug] = day;
    w.addOrder[r.slug] = n;
    dishes.push(r.slug);
  }
  /* 2国の章のはじめの週で、まだその国の料理が無ければ、いまの料理（最初の1品を除く）の安いものを借りる */
  const pool = dishes.length ? dishes : templates.map((r) => r.slug);
  for (let k = 0; k < perWeek(WEEKLY.plotsTenths, week); k++) {
    const id = `w${week}-plot${k + 1}`;
    const n = Object.keys(w.addedPlots).length;
    G.PLOTS.push({
      id,
      name: id,
      country,
      seen: { videoId: "sim", date: `9999-${String(n).padStart(4, "0")}` },
      article: "/",
      memory: "sim",
      needs: G.questNeeds(plotDishes(pool, n), PLOT_TIERS[n % PLOT_TIERS.length]),
    });
    /* 毎週足す建物は、絵と一緒に足す（絵の無い予定地は置く順に入らない。`G.PLOTS_DRAWN`） */
    G.PLOTS_DRAWN.push(id);
    w.addedPlots[id] = day;
  }
  noteUnlocks(w, day, day * DAY);
}

function openStoves(w) {
  return G.STOVES.filter((s) => G.isOpen(s, w.cooks)).length;
}

/** 島の数え（口の `IslandState` の形。建設クエストの進みを読む） */
const tally = (w) => ({ errands: w.errands, delivered: w.delivered, base: w.plotBase, people: w.plotPeople });

/** 時刻 `t`（分）に、直近 `QUEST.activeDays` 日に受け取った・届けた人の数（口の数え札の `active` と同じ数え） */
function activeCount(w, t) {
  const from = t - G.QUEST.activeDays * DAY;
  return w.players.filter((p) => p.lastActive !== undefined && p.lastActive > from).length;
}

/**
 * 島の開きのまとめ（口の `rollup` と同じ順）: はじめて見た建物の「置かれたときの数」と人数を控えてから、
 * 開いたかを見る。建物は置かれてからの数（`G.questProgress`）、かまどは島の累計（`G.isOpen`）
 */
function noteUnlocks(w, day, t) {
  if (w.first === null && (Object.values(w.cooks).some((n) => n > 0) || Object.values(w.errands).some((n) => n > 0))) w.first = t;
  /* 一斉に置かない: 絵のある予定地を見た日の順に、待ちのあいだ1日1軒・建設中が3軒未満のとき（`G.nextPlot`。5-4）。
     1回のまとめで1軒（口の `rollup` と同じ）。人数は最低1人 */
  const open = Object.fromEntries(Object.keys(w.plotDay).map((id) => [id, 1]));
  const put = G.nextPlot({ base: w.plotBase, open, first: w.first === null ? null : w.first * MS }, t * MS);
  if (put) {
    w.plotBase[put.id] = { ...G.questBase(put, tally(w)), [G.PLACED_KEY]: t * MS };
    w.plotPeople[put.id] = Math.max(1, activeCount(w, t));
    w.placedDay[put.id] = day;
  }
  for (const s of G.STOVES) if (!(s.id in w.stoveDay) && G.isOpen(s, w.cooks)) w.stoveDay[s.id] = day;
  for (const p of G.PLOTS) if (!(p.id in w.plotDay) && G.isBuilt(p, tally(w))) w.plotDay[p.id] = day;
  /* 建設中の同時の軒数（5-6。帯の「同時の軒数」） */
  const building = G.PLOTS.filter((x) => w.plotBase[x.id] !== undefined && !(x.id in w.plotDay)).length;
  if (building > w.maxBuilding) w.maxBuilding = building;
}

/* ------------------------------------------------------------ 遊ぶ人 */

/** 建設中の予定地（置かれていて、まだ建っていない）。レシピの関所を外す料理を決める（`G.recipeUnlocked`。5-3） */
function buildingOf(w) {
  return G.PLOTS.filter((x) => w.plotBase[x.id] !== undefined && !(x.id in w.plotDay)).map((x) => x.id);
}

/**
 * **コインを使う**（使い道の口の形。口の `payCoins` と同じ。5-7: 畑・ペット・終盤のレシピの試算がここを通す）。
 * 足りなければ false。使った分は帳尻（`ledger.sinks`）に入る
 */
export function spendCoins(w, p, coins, kind = "other") {
  if (!(coins > 0) || p.coins < coins) return false;
  p.coins -= coins;
  w.ledger.sinks = (w.ledger.sinks ?? 0) + coins;
  p.stats.sinks = (p.stats.sinks ?? {});
  p.stats.sinks[kind] = (p.stats.sinks[kind] ?? 0) + coins;
  return true;
}

function newPlayer(w, id, type, seed) {
  const T = TYPES[type];
  const p = {
    id,
    type,
    T,
    seed: seed >>> 0,
    coins: 0,
    bag: {},
    recipes: new Set(G.GAME_RECIPES.filter((r) => r.starter).map((r) => r.slug)),
    shelf: [], // 一度レシピ屋に並んだ、まだ買っていないレシピ（口の `Life.shelf`。料理を受け取るたびに足す）
    cooked: {},
    seen: new Set(),
    errand: null, // {tier, endsAt}
    stoves: [], // index → {slug, endsAt} | null
    farm: {}, // 畑の区画 → {crop, endsAt}（肥料は使わない。コインの帳簿を動かさない）
    farmN: 0,
    drawn: 0,
    errands: 0,
    jewels: 0,
    lots: [], // ジュエルの束 [{n, exp}]（exp は消える日）
    lastActive: undefined, // いちばん新しく受け取った・届けた時刻（分。置かれたときの人数を数える）
    started: false,
    adsDay: "",
    adsUsed: 0,
    grind: null,
    pets: [],
    stats: {
      errandCoins: 0,
      sold: 0,
      bought: 0,
      cooks: 0,
      cards: 0,
      jewelsUsed: 0,
      jewelsExpired: 0,
      adsUsed: 0,
      recipeDay: {},
      catalogDay: null,
      clear: {}, // 料理 → 星 CLEAR_STARS に届いた日
      star5Day: null, // 全部の料理（`STAR5_SETTLE` 日より前に出たもの）が、はじめて星5にそろった日
      star5At: {}, // 測る日（`measureAt`）→ その日に全部の料理（同じ決まり）が星5か
      tutorialJewels: 0,
      tutorialCook: false,
      tutorialErrand: false,
      starterAfterTutorial: null, // 案内（最初に開いた回）が終わったときに残っていた、はじめのジュエル
      starterGoneDay: null, // はじめのジュエルを使い切った日（はじめた日から）
      starterExpired: 0, // 使わずに消えた、はじめのジュエル
      starterDropped: 0, // 案内の最後の段で0にそろえた、はじめのジュエル（6-5）
      delivered: 0, // 建設クエストに届けた皿
      boughtForQuest: 0, // 建設クエストに届けるために市場で買った皿
    },
    rand: rng(seed ^ 0xa5a5a5a5),
  };
  if (!w.sc.noStarter) {
    p.coins = G.STARTER.coins;
    w.ledger.starter += G.STARTER.coins;
    for (const [k, n] of Object.entries(G.STARTER.bag)) {
      p.bag[k] = (p.bag[k] ?? 0) + n;
      const id2 = k.slice(2);
      w.drawn[id2] = (w.drawn[id2] ?? 0) + n; // はじめの配りものも「島に入った素材」に数える
    }
  }
  for (const r of p.recipes) p.stats.recipeDay[r] = 0;
  return p;
}

const has = (p, k, n = 1) => (p.bag[k] ?? 0) >= n;
function give(p, k, n) {
  p.bag[k] = (p.bag[k] ?? 0) + n;
}
function take(w, p, k, n) {
  if (!has(p, k, n)) {
    w.violations.push(`持っていない物を使った: ${p.id} ${k}×${n}`);
    return false;
  }
  p.bag[k] -= n;
  return true;
}

/* ------------------------------------------------------------ ジュエル（束ごとに消える日を持つ） */

function addJewels(p, n, day, starter = false) {
  if (n <= 0) return;
  p.lots.push({ n, exp: day + G.SKIP.jewelDays, ...(starter ? { starter: true } : {}) });
  p.jewels += n;
}

/** はじめに配ったジュエルの残り（口の `Me.jewels.starter`。案内が「すすめる」を出し続けるか） */
const starterOf = (p) => p.lots.reduce((a, l) => a + (l.starter ? l.n : 0), 0);

/** 使うときは消える日の近いものから（G-53） */
function spendJewels(p, n) {
  /* 消える日の近いものから。同じ日なら、はじめのジュエルから */
  p.lots.sort((a, b) => a.exp - b.exp || (b.starter ? 1 : 0) - (a.starter ? 1 : 0));
  let left = n;
  for (const l of p.lots) {
    const k = Math.min(l.n, left);
    l.n -= k;
    left -= k;
    if (!left) break;
  }
  p.lots = p.lots.filter((l) => l.n > 0);
  p.jewels -= n;
  p.stats.jewelsUsed += n;
}

function expireJewels(p, day) {
  for (const l of p.lots) {
    if (l.exp > day) continue;
    p.jewels -= l.n;
    p.stats.jewelsExpired += l.n;
    if (l.starter) p.stats.starterExpired += l.n;
    l.n = 0;
  }
  p.lots = p.lots.filter((l) => l.n > 0);
}

function canCook(p, r) {
  // 料理ごとに持てる数の上限（運営の決定 6-1）。かまどの中の同じ料理も数える
  const cooking = p.stoves.filter((j) => j && j.slug === r.slug).length;
  if ((p.bag[G.dishKey(r.slug)] ?? 0) + cooking >= G.DISH_CAP) return false;
  for (const [m, n] of Object.entries(r.uses)) if (!has(p, G.materialKey(m), n)) return false;
  for (const [d, n] of Object.entries(r.dishes ?? {})) if (!has(p, G.dishKey(d), n)) return false;
  return true;
}

/* ------------------------------------------------------------ 受け取る */

function collect(w, p, t, day) {
  if (p.errand && p.errand.endsAt <= t) {
    const tier = G.findErrand(p.errand.tier);
    const haul = G.errandHaul(p.seed, p.drawn, p.errands, tier.id);
    p.drawn += haul.cards.length;
    p.errands += 1;
    for (const m of haul.cards) {
      give(p, G.materialKey(m), 1);
      w.drawn[m] = (w.drawn[m] ?? 0) + 1;
    }
    p.coins += haul.coins;
    w.ledger.errand += haul.coins;
    w.errands[tier.id] = (w.errands[tier.id] ?? 0) + 1;
    p.lastActive = t;
    p.stats.errandCoins += haul.coins;
    p.stats.cards += haul.cards.length;
    p.errand = null;
  }
  for (let i = 0; i < p.stoves.length; i++) {
    const job = p.stoves[i];
    if (job && job.endsAt <= t) {
      give(p, G.dishKey(job.slug), 1);
      p.cooked[job.slug] = (p.cooked[job.slug] ?? 0) + 1;
      p.shelf.push(...G.shelfAdds(p.cooked, [...p.recipes], p.shelf, buildingOf(w)));
      if (p.cooked[job.slug] === G.MASTERY_STEPS[CLEAR_STARS - 1]) p.stats.clear[job.slug] = day;
      p.seen.add(job.slug);
      w.cooks[job.slug] = (w.cooks[job.slug] ?? 0) + 1;
      w.made[job.slug] = (w.made[job.slug] ?? 0) + 1;
      p.stats.cooks += 1;
      p.stoves[i] = null;
      p.lastActive = t;
    }
  }
  /* 畑の収穫（決定の記録 0060）。植えた1つは植えたときに「使った」に入れてあるので、返った数を全部「引いた」に足す */
  for (const [id, job] of Object.entries(p.farm)) {
    if (job.endsAt > t) continue;
    const y = G.harvestYield(p.seed, p.farmN, false);
    p.farmN += 1;
    give(p, G.materialKey(job.crop), y);
    w.drawn[job.crop] = (w.drawn[job.crop] ?? 0) + y;
    w.harvests[job.crop] = (w.harvests[job.crop] ?? 0) + 1;
    delete p.farm[id];
    p.lastActive = t;
  }
  if (p.stats.catalogDay === null && G.GAME_RECIPES.every((r) => (p.cooked[r.slug] ?? 0) > 0)) {
    p.stats.catalogDay = day;
  }
  const top = G.MASTERY_STEPS[G.MASTERY_STEPS.length - 1];
  if (p.stats.star5Day === null && star5Done(w, p, day)) p.stats.star5Day = day;
  noteUnlocks(w, day, t);
}

/** 測る日 `day` に、星5を数える料理（はじめから在るものと、`STAR5_SETTLE` 日より前に足したもの） */
function star5Set(w, day) {
  return [...w.baseDishes, ...Object.entries(w.added).filter(([, d0]) => d0 < day - STAR5_SETTLE).map(([slug]) => slug)];
}

/** その人が、測る日 `day` に全部の料理（`star5Set`）を星5にしているか */
function star5Done(w, p, day) {
  const top = G.MASTERY_STEPS[G.MASTERY_STEPS.length - 1];
  return star5Set(w, day).every((slug) => (p.cooked[slug] ?? 0) >= top);
}

/* ------------------------------------------------------------ 市場 */

function book(w, key) {
  if (!w.listings.has(key)) w.listings.set(key, []);
  return w.listings.get(key);
}

function myListings(w, p) {
  let n = 0;
  for (const l of w.listings.values()) for (const x of l) if (x.seller === p) n++;
  return n;
}

function list(w, p, key, qty, step, t) {
  if (w.sc.noSelling) return;
  if (myListings(w, p) >= G.MARKET.maxListings) return;
  qty = Math.min(qty, G.MARKET.maxQty);
  if (qty <= 0 || !take(w, p, key, qty)) return;
  const price = G.priceSteps(key)[step];
  book(w, key).push({ id: w.nextListing++, seller: p, price, step, qty, t });
}

/** 期限切れ・長く売れないものを戻す（売れないものは1段下げて出し直す） */
function tidy(w, p, t) {
  for (const [key, l] of w.listings) {
    for (let i = l.length - 1; i >= 0; i--) {
      const x = l[i];
      if (x.seller !== p) continue;
      const age = t - x.t;
      if (age >= G.MARKET.hours * 60 || (age >= DAY && x.step > 0)) {
        l.splice(i, 1);
        give(p, key, x.qty);
        if (age < G.MARKET.hours * 60) list(w, p, key, x.qty, x.step - 1, t);
      }
    }
  }
}

/** いちばん安く・早く出されたものから買う。`maxStep` の段まで */
function buy(w, p, key, want, maxStep, budget = Infinity) {
  const l = book(w, key);
  const cap = G.priceSteps(key)[maxStep];
  l.sort((a, b) => a.price - b.price || a.t - b.t);
  let got = 0;
  for (let i = 0; i < l.length && got < want; ) {
    const x = l[i];
    if (x.price > cap) break;
    if (x.seller === p) {
      i++;
      continue;
    }
    const n = Math.min(want - got, x.qty, G.MARKET.maxBuy, Math.floor(Math.min(p.coins, budget) / x.price));
    if (n <= 0) break;
    const total = n * x.price;
    const fee = G.marketFee(total);
    p.coins -= total;
    budget -= total;
    x.seller.coins += total - fee;
    w.ledger.fees += fee;
    x.seller.stats.sold += total - fee;
    p.stats.bought += total;
    if (key.startsWith("d:")) w.sold.dishes += n;
    else w.sold.materials += n;
    give(p, key, n);
    got += n;
    w.trades += 1;
    x.qty -= n;
    const steps = G.priceSteps(key);
    if (x.price < steps[0] || x.price > steps[steps.length - 1]) w.violations.push(`段の外の値段: ${key} ${x.price}`);
    if (x.qty === 0) l.splice(i, 1);
  }
  return got;
}

/* ------------------------------------------------------------ 考えて動く */

function reserveOf(p) {
  const need = {};
  for (const slug of p.recipes) {
    const r = G.findRecipe(slug);
    for (const [m, n] of Object.entries(r.uses)) need[G.materialKey(m)] = (need[G.materialKey(m)] ?? 0) + n;
    for (const [d, n] of Object.entries(r.dishes ?? {})) need[G.dishKey(d)] = (need[G.dishKey(d)] ?? 0) + n * 2;
  }
  return need;
}

/** レシピ屋に並んでいて（`G.recipeUnlocked`。一度並んだものは閉じない）まだ買っていない、いちばん安いもの */
function nextRecipe(p) {
  return G.recipeOrder()
    .filter((slug) => !p.recipes.has(slug) && G.recipeUnlocked(slug, p.cooked, p.shelf, p.building ?? []))
    .map((slug) => ({ slug, price: G.recipePrice(slug) }))[0];
}

/** 売店で素材を買う（6-2）。めやす×`STALL.priceRate`・1人1日 `STALL.perDay` 個まで・料理は売らない。買った数を返す */
function stallBuy(w, p, key, want, budget, day) {
  if (!key.startsWith("m:")) return 0;
  if (p.stallDay !== day) [p.stallDay, p.stallN] = [day, 0];
  const price = G.stallPrice(key);
  const n = Math.min(want, G.STALL.perDay - p.stallN, Math.floor(Math.min(p.coins, budget) / price));
  if (n <= 0) return 0;
  p.coins -= n * price;
  w.ledger.stall = (w.ledger.stall ?? 0) + n * price;
  w.stallMat = (w.stallMat ?? 0) + n;
  /* 帳尻（`audit`）で、売店から入った素材を素材ごとに足し戻す */
  (w.stallBought ??= {})[key] = (w.stallBought[key] ?? 0) + n;
  p.stallN += n;
  give(p, key, n);
  return n;
}

/**
 * ペットを買う（決定の記録 0061・運営の決定 6-19）: 手持ちが「いちばん安い持っていないペットの値段＋次のレシピの値段」に
 * 届いたら買う（レシピを買い終えるまで待たない。次の1品ぶんは残す）。レシピより先に見る。はじめての人は買わない。
 * 売れないので、コインは島から消える。
 * 「欲しい子が見えたら、レシピと並行して貯める」（手持ちの増えの半分をペットに取っておく）形も回したが、最初の1匹は
 * 中央値 4.9週で帯に入る一方、こまめの人の毎週の増え（2国）が遅れ 37日・溜まり6品になり帯を外れたので、入れていない（#1655）
 */
function buyPet(w, p, day) {
  if (p.type === "beginner") return;
  const pet = G.PETS.filter((x) => !p.pets.includes(x.id)).sort((a, b) => a.price - b.price)[0];
  const next = nextRecipe(p);
  if (!pet || p.coins < pet.price + (next?.price ?? 0)) return;
  p.coins -= pet.price;
  w.ledger.pets = (w.ledger.pets ?? 0) + pet.price;
  p.pets.push(pet.id);
  (p.stats.petDays ??= []).push(day - p.startDay);
}

/** レシピを買う: レシピ屋に並んでいる（前の料理が星 `RECIPE_STARS_TO_UNLOCK`。`G.recipeUnlocked`）うちで、いちばん安いもの */
function buyRecipes(w, p, day) {
  for (;;) {
    const next = nextRecipe(p);
    if (!next || p.coins < next.price) return;
    p.coins -= next.price;
    w.ledger.recipes += next.price;
    p.recipes.add(next.slug);
    p.shelf = p.shelf.filter((x) => x !== next.slug);
    p.seen.add(next.slug);
    p.stats.recipeDay[next.slug] = day;
  }
}

/** 毎週足された料理のうち、まだ星 `CLEAR_STARS` に届いていないもの（古く足した順） */
function chaseList(w, p) {
  const clearN = G.MASTERY_STEPS[CLEAR_STARS - 1];
  return Object.keys(w.added)
    .filter((slug) => p.recipes.has(slug) && (p.cooked[slug] ?? 0) < clearN)
    .sort((a, b) => w.addOrder[a] - w.addOrder[b]);
}

/**
 * いま追っている1品（毎週の増え: 古く足した、星 `CLEAR_STARS` 前のもの。全部の星5: いちばん作っていないもの）。
 * ほかの料理は、この1品の1回ぶんの素材を食いつぶさない範囲でだけ作る（追う人は、要る素材を取っておく）
 */
function targetOf(w, p) {
  if (chasing(w)) {
    const slug = chaseList(w, p)[0];
    return slug ? G.findRecipe(slug) : null;
  }
  if (w.sc.mastery === "balanced") {
    const top = G.MASTERY_STEPS[G.MASTERY_STEPS.length - 1];
    const low = G.GAME_RECIPES.map((r) => r.slug)
      .filter((slug) => p.recipes.has(slug) && (p.cooked[slug] ?? 0) > 0 && (p.cooked[slug] ?? 0) < top)
      .sort((a, b) => (p.cooked[a] ?? 0) - (p.cooked[b] ?? 0))[0];
    return low ? G.findRecipe(low) : null;
  }
  return null;
}

function starves(p, r, target) {
  if (!target || target.slug === r.slug) return false;
  for (const [m, n] of Object.entries(r.uses)) {
    const need = target.uses[m] ?? 0;
    if (need && (p.bag[G.materialKey(m)] ?? 0) - n < need) return true;
  }
  return false;
}

/**
 * やり込む人でない人が、開いた回に建設クエストの一覧を見る割合（見た回は、持っている条件の料理を届ける。
 * 見なかった回の余りは市場に出す）。メニューのタイルから開く一覧なので、毎回は見ない、と置く
 */
export const QUEST_LOOK = 0.5;
/** 建設クエストの料理を市場で買うときに、手元に残すコイン（次のレシピの代のほかに） */
const QUEST_KEEP = 300;

/**
 * 追う料理の無い口で、星1つの差を値打ちの差（料理のめやすは 34〜210）より重く見る重み。
 * 値打ちだけで選ぶと、全員が値打ちの高い数品ばかり作り、追い終わった国の料理がだれにも作られなくなる
 * （その国の予定地が建たない）。遊ぶ人は図鑑の星をそろえる、と置く
 */
const IDLE_STAR = 300;
/**
 * 建設クエストの一覧を見た回（やり込む人は毎回）に、めざす建物の料理に足す重み（残りの皿数まで）。足された料理を追う重み
 * （`CHASE`）より重く、まだ作っていない料理（`FIRST`）より軽い。画面の「あと◯皿」を見た人は、パンのような早い料理なら
 * 先に焼く、と置く（追う料理だけを見ると、早い料理の条件が素材の取り合いで何週も残る）
 */
const PLOT_FOCUS = 2700;
/**
 * 建設クエストの料理にあてるかまどの口の数（同時に。ほかの口は、いつもの料理）。島の全員が同じ「あと◯皿」を
 * 見て全部の口で焼くと、だれもが足された料理を追えなくなる。2口まで、と置く
 */
const QUEST_STOVES = 2;
/**
 * 全部の星5をめざす筋書き（`mastery: "balanced"`）の人だけは、建設クエストに口を割かない（コードのとおり。L3 でコメントを
 * コードに合わせた）。割くと、40人の島の120日で全部の星5に届く30分おきの人が0人になり、いちばん難しいものの帯（G-67）を
 * 下に外れた（三巡目の試算）。4-7 の「特別扱いの前提を外す」は、この帯を動かさずに外せる形が見つかるまで残す
 */
const questStoves = (w) => (w.sc.mastery === "balanced" ? 0 : QUEST_STOVES);
/**
 * 注文の板で皿が足りない料理の重み（5-2）。建設クエスト・足された料理を追う口・星5をならす口のあとに見る（先に見ると、
 * こまめの人が足された料理を追いきれず、週の終わりの溜まりが帯を超えた）
 */
const ORDER_FOCUS = 2400;
/** 足された料理を追う重み（毎週の増え。古く足したものから） */
const CHASE = 2500;
/** まだ作っていない料理（図鑑）の重み。いちばん先（追う料理よりも） */
const FIRST = 3000;

/** 置かれていて建っていない建物の、料理の条件の残りの皿数（料理ごとの合計） */
function questWants(w) {
  const out = new Map();
  for (const x of G.PLOTS) {
    if (x.id in w.plotDay || w.plotBase[x.id] === undefined) continue;
    for (const n of x.needs) {
      if (n.kind !== "dish") continue;
      const room = G.deliverRoom(x, n.slug, tally(w));
      if (room > 0) out.set(n.slug, (out.get(n.slug) ?? 0) + room);
    }
  }
  return out;
}

/**
 * やり込む人がめざす建物: 置かれていて、まだ建っていない建物のうち、残り（条件ごとの「あと何割」の合計）がいちばん
 * 少ないもの（いちばん建ちそうなもの）。答えは、まだ足りない料理と、まだ足りないおつかいの長さ
 */
function plotFocus(w) {
  let best = null;
  let left = Infinity;
  for (const x of G.PLOTS) {
    if (x.id in w.plotDay || w.plotBase[x.id] === undefined) continue;
    const pr = G.questProgress(x, tally(w));
    const l = pr.reduce((a, q) => a + Math.max(0, q.goal - q.now) / q.goal, 0);
    if (l < left) {
      left = l;
      best = { x, pr };
    }
  }
  if (!best) return null;
  const dishes = new Map();
  const tiers = new Set();
  const x = best.x;
  best.x.needs.forEach((n, i) => {
    if (best.pr[i].now >= best.pr[i].goal) return;
    if (n.kind === "dish") dishes.set(n.slug, best.pr[i].goal - best.pr[i].now);
    else tiers.add(n.tier);
  });
  return { x, dishes, tiers };
}

function pickRecipe(w, p, gap, focus) {
  const owned = G.GAME_RECIPES.filter((r) => p.recipes.has(r.slug));
  const clearN = G.MASTERY_STEPS[CLEAR_STARS - 1];
  const top = G.MASTERY_STEPS[G.MASTERY_STEPS.length - 1];
  const target = targetOf(w, p);
  let best = null;
  let bestScore = -Infinity;
  for (const r of owned) {
    if (!canCook(p, r)) continue;
    const n = p.cooked[r.slug] ?? 0;
    /* 建設クエストの一覧を見た回は、めざす建物の料理を、残りの皿数まで先に作る（追う料理の素材を使ってでも） */
    const forPlot = (focus?.get(r.slug) ?? 0) > 0;
    /* 注文の板で皿が足りない料理は、先に作る（5-2。注文に納めるのがコインの入口） */
    const forOrder = (p.wants?.get(r.slug) ?? 0) > 0;
    if (n > 0 && !forPlot && starves(p, r, target)) continue;
    const mins = G.cookMinutes(r.slug, n);
    let s = G.dishValue(r.slug);
    if (!(n > 0)) s += FIRST; // まだ作っていない（図鑑）を先に
    if (forPlot) s += PLOT_FOCUS;
    else if (p.grind === r.slug) s += 500;
    // 毎週の増え: 足された料理を、古く足したものから星 CLEAR_STARS まで
    else if (chasing(w) && r.slug in w.added && n < clearN) s += CHASE - w.addOrder[r.slug];
    // 全部の星5をめざす: いちばん作っていないものから（値打ちの差より、回数の差を重く見る）
    else if (w.sc.mastery === "balanced" && n < top) s += 2000 - n * 20;
    // 注文の板で皿が足りない料理（5-2）: 追う料理・星5をならす口の次に
    else if (forOrder) s += ORDER_FOCUS;
    // 追うものが無い口: 星の低い料理から（図鑑の星をそろえる。同じ星なら値打ちの高いもの）。
    // やり込む人は、めざす予定地の国の料理を先に
    else s -= IDLE_STAR * G.masteryStars(n);
    if (mins > gap) s -= 300; // 次に開くまでに終わらないものは後回し
    // パンはアヒージョに要る分だけ優先
    if (r.slug === "hottarakashi-bread" && p.recipes.has("ajillo") && (p.bag[G.dishKey("hottarakashi-bread")] ?? 0) < 1) s += 400;
    if (s > bestScore) {
      bestScore = s;
      best = r;
    }
  }
  return best;
}

function startCook(w, p, i, r, t) {
  for (const [m, n] of Object.entries(r.uses)) {
    take(w, p, G.materialKey(m), n);
    w.used[m] = (w.used[m] ?? 0) + n;
  }
  for (const [d, n] of Object.entries(r.dishes ?? {})) {
    take(w, p, G.dishKey(d), n);
    w.used[`d:${d}`] = (w.used[`d:${d}`] ?? 0) + n;
  }
  p.stoves[i] = { slug: r.slug, endsAt: t + G.cookMinutes(r.slug, p.cooked[r.slug] ?? 0) };
}

function startCooks(w, p, t, gap) {
  const open = openStoves(w);
  while (p.stoves.length < open) p.stoves.push(null);
  /* 建設クエストの料理の、まだ要る皿数（置かれていて建っていない全部の建物。手元にあるもの・かまどにかかっているものを引く） */
  const want = p.looked && p.stoves.some((x, i) => i < open && !x) ? questWants(w) : null;
  /* 建物の料理にあてている口（かかっているものも数える。同時に `QUEST_STOVES` 口まで） */
  let forPlots = 0;
  if (want) {
    for (const [slug, n] of want) want.set(slug, n - (p.bag[G.dishKey(slug)] ?? 0));
    for (const job of p.stoves) {
      if (!job || !want.has(job.slug)) continue;
      want.set(job.slug, want.get(job.slug) - 1);
      forPlots += 1;
    }
  }
  for (let i = 0; i < open; i++) {
    if (p.stoves[i]) continue;
    const r = pickRecipe(w, p, gap, forPlots < questStoves(w) ? want : null);
    if (!r) return;
    startCook(w, p, i, r, t);
    if ((want?.get(r.slug) ?? 0) > 0) {
      want.set(r.slug, want.get(r.slug) - 1);
      forPlots += 1;
    }
  }
}

/** 口の `Me` の形（`G.tutorialSkip` が読むところだけ。時刻はミリ秒） */
function meOf(p) {
  return {
    jewels: { n: p.jewels, nextExpiry: null, debt: 0, starter: starterOf(p) },
    errand: p.errand ? { tier: p.errand.tier, endsAt: p.errand.endsAt * MS } : null,
    stoves: Object.fromEntries(G.STOVES.map((x, i) => [x.id, p.stoves[i] ? { slug: p.stoves[i].slug, endsAt: p.stoves[i].endsAt * MS } : null])),
  };
}

/** 案内の「すすめる」を1回押す（`G.tutorialSkip` が返す用事を、ジュエルで終わらせる）。押せなければ false */
function tutorialPress(p, t) {
  const s = G.tutorialSkip(meOf(p), t * MS);
  if (!s) return false;
  spendJewels(p, s.jewels);
  if (s.job === "errand") p.errand.endsAt = t;
  else p.stoves[G.STOVES.findIndex((x) => x.id === s.job)].endsAt = t;
  return true;
}

/**
 * 案内の続き（決定の記録 0054・decisions 3-5）: はじめのジュエルが残っているあいだ、案内は「すすめる」の段を出し続け、
 * おつかいは小の冒険（`G.TUTORIAL_ERRAND`）を光らせる。遊ぶ人は光ったものを押す。押せる用事が無くなれば、次に開いた回に続く
 */
function tutorialTail(w, p, t, day) {
  for (let guard = 0; guard < 8 && starterOf(p) > 0; guard++) {
    if (!p.errand) p.errand = { tier: G.TUTORIAL_ERRAND.id, endsAt: t + G.TUTORIAL_ERRAND.minutes };
    startCooks(w, p, t, G.TUTORIAL_ERRAND.minutes);
    if (!tutorialPress(p, t)) break;
    collect(w, p, t, day);
  }
  if (p.stats.starterGoneDay === null && starterOf(p) === 0) p.stats.starterGoneDay = day - p.startDay;
}

/**
 * 最初に島を開いた回（くらしを作った回）。はじめのジュエルを受け取り、案内の一周をする（G-86）:
 * 最初の料理を始めてジュエルですすめて受け取る → おつかいに出してジュエルですすめて受け取る → 残っていれば続き（`tutorialTail`）。
 * 案内の動きの型（`TYPES.*.tutorial`）: `wait-bread` はパンが焼けるのを待ってから受け取る、`medium` はおつかいで中を選ぶ。
 * 返すのは案内が終わった時刻（パンを待った人は、その分あと）
 */
function firstVisit(w, p, t, day) {
  p.started = true;
  if (w.sc.noStarter) return t;
  addJewels(p, G.SKIP.starterJewels, day, true);
  const starter = G.GAME_RECIPES.find((r) => r.starter);
  const open = openStoves(w);
  while (p.stoves.length < open) p.stoves.push(null);
  const before = p.stats.jewelsUsed;
  if (starter && !p.stoves[0] && canCook(p, starter)) {
    startCook(w, p, 0, starter, t);
    if (p.T.tutorial === "wait-bread") t = p.stoves[0].endsAt;
    else tutorialPress(p, t);
    collect(w, p, t, day);
    /* 最初の料理が、案内のうちに（ジュエルで、待たずに）できたか */
    p.stats.tutorialCook = (p.cooked[starter.slug] ?? 0) > 0 && p.T.tutorial !== "wait-bread";
  }
  if (!p.errand) {
    const tier = p.T.tutorial === "medium" ? G.findErrand("m") : G.TUTORIAL_ERRAND;
    p.errand = { tier: tier.id, endsAt: t + tier.minutes };
    tutorialPress(p, t);
    collect(w, p, t, day);
    /* 案内のおつかい（いちばん短い段）が、ジュエルで待たずに戻ったか */
    p.stats.tutorialErrand = p.errands > 0;
  }
  tutorialTail(w, p, t, day);
  p.stats.starterAfterTutorial = starterOf(p);
  tutorialEnd(p, t, day);
  p.stats.tutorialJewels = p.stats.jewelsUsed - before;
  return t;
}

/**
 * **案内の最後の段**（運営の決定 6-5。口の `tutorial.end`）: はじめのジュエルが残っていれば、`G.tutorialSkip` の用事を
 * 1つ終わらせ、なお残る分は0にそろえる（使わずに消した数は `starterDropped`。帯は画面の段で数えるので、
 * 「案内のあとの残り」は、そろえる前の数で見る）
 */
function tutorialEnd(p, t, day) {
  if (!(starterOf(p) > 0)) return;
  tutorialPress(p, t);
  const drop = starterOf(p);
  if (drop > 0) {
    p.lots = p.lots.filter((l) => !l.starter);
    p.jewels -= drop;
    p.stats.starterDropped += drop;
  }
  if (p.stats.starterGoneDay === null) p.stats.starterGoneDay = day - p.startDay;
}

/** 足りない素材を市場で買う（まだ作っていない料理と、きわめる1品のため） */
function shop(w, p, day) {
  const targets = G.GAME_RECIPES.filter((r) => p.recipes.has(r.slug) && (!(p.cooked[r.slug] > 0) || p.grind === r.slug));
  // 毎週の増え: いま追っている1品。全部の星5: いちばん作っていない1品
  if (chasing(w)) {
    const next = chaseList(w, p)[0];
    if (next && !targets.some((r) => r.slug === next)) targets.push(G.findRecipe(next));
  }
  if (w.sc.mastery === "balanced") {
    const top = G.MASTERY_STEPS[G.MASTERY_STEPS.length - 1];
    const low = G.GAME_RECIPES.map((r) => r.slug)
      .filter((slug) => p.recipes.has(slug) && (p.cooked[slug] ?? 0) < top)
      .sort((a, b) => (p.cooked[a] ?? 0) - (p.cooked[b] ?? 0))[0];
    if (low && !targets.some((r) => r.slug === low)) targets.push(G.findRecipe(low));
  }
  for (const r of targets) {
    const reps = p.grind === r.slug ? 3 : 1;
    for (const [m, n] of Object.entries(r.uses)) {
      const key = G.materialKey(m);
      const lack = n * reps - (p.bag[key] ?? 0);
      if (lack > 0) buy(w, p, key, lack, 3);
    }
    /* 材料になる料理（アヒージョのパンなど）も、足りなければ買う */
    for (const [d, n] of Object.entries(r.dishes ?? {})) {
      const key = G.dishKey(d);
      const lack = n * reps - (p.bag[key] ?? 0);
      if (lack > 0) buy(w, p, key, lack, 3);
    }
  }
  /*
   * 注文の板で皿が足りない料理（5-2）: 材料が足りなければ、市場のいちばん安い2段（`MARKET.steps` の 0〜1）までで買って作る。
   * 次のレシピの代は取っておく。それより高い段では儲けが出ないので買わない（冒険で集めるのを待つ）
   */
  {
    const keep = nextRecipe(p)?.price ?? 0;
    for (const [slug, lack] of p.wants ?? []) {
      const r = G.findRecipe(slug);
      if (!r) continue;
      for (const [m, n] of Object.entries(r.uses)) {
        const key = G.materialKey(m);
        const short = n * lack - (p.bag[key] ?? 0);
        if (short > 0 && p.coins > keep) {
          const got = buy(w, p, key, short, 1, p.coins - keep);
          w.buyMat = (w.buyMat ?? 0) + got;
          p.stats.matForOrders = (p.stats.matForOrders ?? 0) + got;
          /* 市場に無ければ売店（6-2）: めやすの値段で、1人1日 `STALL.perDay` 個まで。払ったコインは島から出る */
          if (short > got) stallBuy(w, p, key, short - got, p.coins - keep, day);
        }
      }
    }
  }
  /*
   * 建設クエストの一覧を見た回: めざす建物の料理の条件を、市場で買って届ける（画面の「あと◯皿」を見て。自分で作れる料理も、
   * かまどの時間の代わりに買う）。次のレシピの代と `QUEST_KEEP` は取っておく（全部のレシピを買ったあとのコインの使い道）
   */
  if (p.looked) {
    const f = plotFocus(w);
    const keep = (nextRecipe(p)?.price ?? 0) + QUEST_KEEP;
    for (const slug of f?.dishes.keys() ?? []) {
      const room = G.deliverRoom(f.x, slug, tally(w)) - (p.bag[G.dishKey(slug)] ?? 0);
      if (room <= 0 || p.coins <= keep) continue;
      const got = buy(w, p, G.dishKey(slug), Math.min(room, G.QUEST.maxDeliver), 3, p.coins - keep);
      w.boughtForQuest += got;
      p.stats.boughtForQuest += got;
    }
  }
  // 図鑑のために、まだ見たことのない料理を1皿ずつ（コインに余裕があるとき）
  if (p.coins > 400) {
    for (const r of G.GAME_RECIPES) {
      if (p.seen.has(r.slug)) continue;
      if (buy(w, p, G.dishKey(r.slug), 1, 2) > 0) p.seen.add(r.slug);
    }
  }
}

/**
 * 開いた回のうち、建設クエストの一覧を見た回（やり込む人は毎回、ほかの人は `QUEST_LOOK` の割合）に、持っている条件の料理を届ける。
 * いちばん建ちそうな建物から。届けた皿は手元から消える（口の `deliver`）。ほかの料理の材料になる皿は、1回ぶん残す
 */
function deliver(w, p, t, day) {
  if (!p.looked) return;
  const keep = {};
  for (const slug of p.recipes) for (const [d, n] of Object.entries(G.findRecipe(slug).dishes ?? {})) keep[d] = Math.max(keep[d] ?? 0, n);
  const open = G.PLOTS.filter((x) => w.plotBase[x.id] !== undefined && !(x.id in w.plotDay))
    .map((x) => ({ x, left: G.questProgress(x, tally(w)).reduce((a, q) => a + Math.max(0, q.goal - q.now) / q.goal, 0) }))
    .sort((a, b) => a.left - b.left);
  for (const { x } of open) {
    if (x.id in w.plotDay) continue;
    for (const n of x.needs) {
      if (n.kind !== "dish") continue;
      const key = G.dishKey(n.slug);
      const k = Math.min((p.bag[key] ?? 0) - (keep[n.slug] ?? 0), G.deliverRoom(x, n.slug, tally(w)));
      if (k <= 0 || !take(w, p, key, k)) continue;
      const box = (w.delivered[x.id] ??= {});
      box[n.slug] = (box[n.slug] ?? 0) + k;
      w.deliveredTotal += k;
      p.stats.delivered += k;
      p.lastActive = t;
    }
    noteUnlocks(w, day, t);
  }
}

/**
 * **住人の注文に納める**（5-2。口の `order`）。その日の板（`G.dailyOrders`。朝4時で入れ替わる）のうち、皿がそろっている注文を、
 * お礼の高いものから 1日 `G.ORDERS.perDay` 枚まで。ほかの料理の材料に要る皿（`reserveOf`）は残す
 */
function boardOf(p, t) {
  const day = G.adDay(t * MS);
  if (!p.orders || p.orders.day !== day) {
    const list = G.dailyOrders(p.seed, day, [...p.recipes], (slug) => p.bag[G.dishKey(slug)] ?? 0, (id) => p.bag[G.materialKey(id)] ?? 0);
    // 板が出た時点で手持ちだけで足りていた注文（運営の決定 6-1 の帯「手持ちで足りた注文の割合」。作物の札〈6-20〉も同じに数える）
    const fromStock = list.map((x) => (p.bag[G.orderKey(x)] ?? 0) >= x.n);
    p.orders = { day, list, done: [], fromStock };
    if (t >= STEADY_FROM * DAY) p.steadyDay = day;
  }
  return p.orders;
}

function fillOrders(w, p, t) {
  const o = boardOf(p, t);
  const need = reserveOf(p);
  const cand = o.list
    .map((x, i) => ({ ...x, i }))
    .filter((x) => !o.done.includes(x.i) && (p.bag[G.orderKey(x)] ?? 0) - (need[G.orderKey(x)] ?? 0) >= x.n)
    .sort((a, b) => b.coins - a.coins || a.i - b.i);
  for (const x of cand) {
    if (o.done.length >= G.ORDERS.perDay) break;
    const k = G.orderKey(x);
    p.bag[k] -= x.n;
    if (p.bag[k] === 0) delete p.bag[k];
    p.coins += x.coins;
    o.done.push(x.i);
    w.ledger.orders += x.coins;
    if (x.crop) {
      /* 作物の注文（6-20）。納めた作物は島から消える（素材の帳簿の「使った」）。皿の数には入れない */
      w.used[x.slug] = (w.used[x.slug] ?? 0) + x.n;
      w.cropOrders = (w.cropOrders ?? 0) + 1;
      w.cropOrderCoins = (w.cropOrderCoins ?? 0) + x.coins;
    } else {
      w.boughtBack += x.n;
      w.backBy[x.slug] = (w.backBy[x.slug] ?? 0) + x.n;
    }
    p.stats.orders = (p.stats.orders ?? 0) + x.coins;
    if (!x.crop) p.stats.orderDishes = (p.stats.orderDishes ?? 0) + x.n;
    p.stats.ordersFilled = (p.stats.ordersFilled ?? 0) + 1;
    if (t >= STEADY_FROM * DAY) {
      w.steadyFilled += 1;
      if (o.fromStock?.[x.i]) w.steadyFromStock += 1;
    }
    if (o.done.length >= G.ORDERS.perDay && t >= STEADY_FROM * DAY) w.steadyCapDays += 1;
  }
}

/**
 * 注文の板で、まだ納めていない注文のうち皿が足りないもの → 足りない皿数（料理ごと）。作る料理を選ぶ（`pickRecipe`）と、
 * 市場で材料を買う（`shop`）が読む。きょうもう上限まで納めていれば空。
 * **めざすのは1枚だけ**（1日に納められるのは `perDay` 枚。人は3枚とも作らず、足りない皿のいちばん少ない札を選ぶ。6-6）
 */
function orderWants(p, t) {
  const o = boardOf(p, t);
  const out = new Map();
  if (o.done.length >= G.ORDERS.perDay) return out;
  /* 納められるのは1日 `perDay` 枚（6-6）。足りない皿のいちばん少ない札（同じならお礼の多い札）だけをめざして作る */
  /* 作物の札（6-20）は作って埋めない（畑に植える `plant` が見る）。ここは料理の札だけ */
  const cand = [...o.list.entries()]
    .filter(([i, x]) => !o.done.includes(i) && !x.crop)
    .map(([i, x]) => ({ i, x, lack: x.n - (p.bag[G.dishKey(x.slug)] ?? 0) }))
    .sort((a, b) => a.lack - b.lack || b.x.coins - a.x.coins || a.i - b.i);
  const best = cand[0];
  if (best && best.lack > 0) out.set(best.x.slug, best.lack);
  return out;
}

/** 素材の余りがこれより多い人は、いちばん安い段で出す（`sell`） */
const SURPLUS = 10;

function sell(w, p, t) {
  fillOrders(w, p, t);
  const need = reserveOf(p);
  const grindR = p.grind ? G.findRecipe(p.grind) : null;
  const extras = Object.keys(p.bag)
    .map((key) => {
      let keep = Math.ceil((need[key] ?? 1) * 1.5);
      if (grindR && key.startsWith("m:") && grindR.uses[key.slice(2)]) keep += 20;
      if (key.startsWith("d:")) keep = Math.max(1, need[key] ?? 0);
      const extra = (p.bag[key] ?? 0) - keep;
      return { key, extra, worth: G.itemValue(key) * Math.min(extra, G.MARKET.maxQty) };
    })
    .filter((x) => x.extra >= 2)
    .sort((a, b) => b.worth - a.worth || (a.key < b.key ? -1 : 1));
  /* 余りの多い素材（`SURPLUS` 枚より多い）は、いちばん安い段で出す（早く売りたい。注文のために材料を買う人が買える。5-2） */
  for (const { key, extra } of extras) list(w, p, key, extra, key.startsWith("m:") && extra > SURPLUS ? 0 : 2, t);
}

/**
 * おつかいの長さ: 次に開くまでに帰ってくる、いちばん長いもの。建設クエストの条件のために短いものを選ぶことはしない
 * （長い冒険は短い条件も埋める。`G.questProgress` の割り当て。decisions 3-2）
 */
function errandFor(gap) {
  const fit = G.ERRAND_TIERS.filter((x) => x.minutes <= Math.max(gap, G.ERRAND_TIERS[0].minutes));
  return fit[fit.length - 1];
}

function startErrand(w, p, t, gap) {
  if (p.errand) return;
  const tier = errandFor(gap);
  p.errand = { tier: tier.id, endsAt: t + tier.minutes };
}

/**
 * 時短。広告とジュエルは同じ計算（残りを何分すすめるか）。
 * 使える分があるあいだは「ちかくの市場」を出して進め、なくなったら次に開くまでの長さで出す。
 */
function useSkips(w, p, t, day) {
  const today = G.adDay(t * MS);
  if (p.adsDay !== today) {
    p.adsDay = today;
    p.adsUsed = 0;
  }
  const adsLeft = () => (p.T.ads ?? 0) > p.adsUsed;
  for (let guard = 0; guard < 400; guard++) {
    if (!p.errand) {
      if (!adsLeft() && p.jewels < 1) break;
      startErrand(w, p, t, G.ERRAND_TIERS[0].minutes);
    }
    const left = p.errand.endsAt - t;
    if (left <= 0) {
      collect(w, p, t, day);
      continue;
    }
    if (adsLeft()) {
      p.adsUsed += 1;
      p.stats.adsUsed += 1;
      p.errand.endsAt -= G.SKIP.adMinutes;
      continue;
    }
    const cost = G.jewelsToFinish(left * MS);
    if (cost > 0 && cost <= 1 && p.jewels >= cost) {
      spendJewels(p, cost);
      p.errand.endsAt = t;
      continue;
    }
    break;
  }
}

function checkin(w, p, t, day, gap) {
  if (!p.started) t = firstVisit(w, p, t, day);
  tidy(w, p, t);
  collect(w, p, t, day);
  /* 料理と冒険をやめた人（6-1）: 手持ちで注文を納めるだけ */
  if (p.T.idle && day >= STEADY_FROM) {
    fillOrders(w, p, t);
    return;
  }
  if (p.T.grind && !p.grind && p.recipes.size >= 4) {
    p.grind = [...p.recipes].sort((a, b) => G.dishValue(b) - G.dishValue(a))[0];
  }
  /* 建設クエストの一覧を見る回か（やり込む人は毎回、ほかの人は `QUEST_LOOK` の割合）。見た回は、条件に合わせて動く */
  p.looked = !!p.T.builds || p.rand() < QUEST_LOOK;
  p.building = buildingOf(w);
  /* ペットは、レシピより先に見る（次のレシピの1品ぶんを残して買えるなら買う。運営の決定 6-19） */
  buyPet(w, p, day);
  buyRecipes(w, p, day);
  /* 受け取った皿で、そろった注文を先に納める。足りない注文は、作る料理と市場の買い物に回す（5-2） */
  fillOrders(w, p, t);
  p.wants = orderWants(p, t);
  shop(w, p, day);
  /* 受け取った料理・市場で買った料理は、ほかの料理の材料にする前に届ける（建設クエストの一覧を見た回だけ） */
  deliver(w, p, t, day);
  startCooks(w, p, t, gap);
  /* はじめのジュエルが残っていれば、案内の「すすめる」の続き（`tutorialTail`） */
  if (starterOf(p) > 0) tutorialTail(w, p, t, day);
  /* 広告を見る人・ジュエルを持っている人（投げ銭・はじめの余り）は時短を使う */
  if (p.T.ads || p.jewels > 0) {
    useSkips(w, p, t, day);
    startCooks(w, p, t, gap);
  }
  plant(w, p, t);
  sell(w, p, t);
  startErrand(w, p, t, gap);
}

/**
 * 畑に植える（決定の記録 0060）。料理を始めたあとの手持ちから、持っているレシピに要る作物のうち、
 * 手持ちがいちばん少ないものを1つずつ（作物が尽きないように、1つは手元に残す）
 */
function plant(w, p, t) {
  const open = G.FIELDS.filter((f) => G.isOpen(f, w.harvests)).map((f) => f.id);
  const need = {};
  for (const slug of p.recipes) for (const [m, n] of Object.entries(G.findRecipe(slug)?.uses ?? {})) if (G.findCrop(m)) need[m] = (need[m] ?? 0) + n;
  /* 作物の注文（6-20）のために植える作物は変えない（料理を作る人の型。頼まれた作物を植えて納めるのは、畑の試算 `farm_sim.mjs` の
     園芸だけの人の型。料理の人が作物の注文に合わせて植えると、毎週の増えの料理の材料が育たず、星3までの遅れが帯を外れる） */
  for (const id of open) {
    if (p.farm[id]) continue;
    const pick = Object.keys(need)
      .filter((m) => (p.bag[G.materialKey(m)] ?? 0) >= 3)
      .sort((a, b) => (p.bag[G.materialKey(a)] ?? 0) / need[a] - (p.bag[G.materialKey(b)] ?? 0) / need[b])[0];
    if (!pick) return;
    if (!take(w, p, G.materialKey(pick), 1)) return;
    w.used[pick] = (w.used[pick] ?? 0) + 1;
    p.farm[id] = { crop: pick, endsAt: t + G.cropMinutes(pick) };
  }
}

/* ------------------------------------------------------------ 回す */

export function simulate(name, seed) {
  const sc = SCENARIOS[name];
  if (!sc) throw new Error(`筋書きが無い: ${name}`);
  seed ??= sc.seed ?? 20261208;
  /* 毎週の増えは `G.GAME_RECIPES`・`G.PLOTS` に足すので、回し終わったら元の長さに戻す（ほかの筋書きに残さない） */
  const keep = { recipes: G.GAME_RECIPES.length, plots: G.PLOTS.length, drawn: G.PLOTS_DRAWN.length };
  try {
    return run(name, sc, seed);
  } finally {
    G.GAME_RECIPES.splice(keep.recipes);
    G.PLOTS.splice(keep.plots);
    G.PLOTS_DRAWN.splice(keep.drawn);
  }
}

function run(name, sc, seed) {
  const w = newWorld(sc, seed);
  const players = [];
  let n = 0;
  for (const [type, count] of Object.entries(sc.mix)) {
    for (let i = 0; i < count; i++) players.push(newPlayer(w, `${type}-${i}`, type, Math.floor(w.rand() * 2 ** 32) ^ n++));
  }
  // はじめる日をばらす（全員が同じ日に来ない）。最初の1人は0日目
  for (const [i, p] of players.entries()) p.startDay = i === 0 ? 0 : Math.floor(w.rand() * Math.min(10, sc.days / 3));
  w.players = players;
  /* 島を出した日のまとめ（はじめから在る予定地は、ここで「置かれたときの数」0 を控える） */
  noteUnlocks(w, 0, 0);
  const daily = [];
  for (let day = 0; day < sc.days; day++) {
    if (sc.weekly && day > 0 && day % 7 === 0 && day / 7 <= sc.weekly.weeks) release(w, day / 7, day);
    const events = [];
    for (const p of players) {
      if (day < p.startDay) continue;
      if (p.T.quitDay !== undefined && day - p.startDay >= p.T.quitDay) continue;
      expireJewels(p, day);
      if (p.T.jewelsPerMonth && (day - p.startDay) % 30 === 0) {
        // 月の投げ銭を ¥1,000 ずつに分けて付ける（上限なし。G.jewelsForTip。0051 決定4）
        let month = 0;
        for (let yen = p.T.jewelsPerMonth * 100; yen > 0; yen -= 1000) month += G.jewelsForTip(Math.min(1000, yen));
        addJewels(p, month, day);
        p.stats.jewelsGranted = (p.stats.jewelsGranted ?? 0) + month;
      }
      const times = p.T.checkins;
      for (let i = 0; i < times.length; i++) {
        if (p.rand() < p.T.miss) continue;
        const jitter = Math.floor((p.rand() - 0.5) * 40);
        const t = day * DAY + times[i] + jitter;
        const next = i + 1 < times.length ? times[i + 1] : DAY + times[0];
        events.push({ t, p, gap: next - times[i] });
      }
    }
    events.sort((a, b) => a.t - b.t);
    if (day === STEADY_FROM) for (const p of players) p.coin0 = p.stats.errandCoins + (p.stats.orders ?? 0);
    if (day === STEADY_FROM) w.steady = { ...w.ledger, materials: w.sold.materials, stallMat: w.stallMat ?? 0, dishes: w.sold.dishes, trades: w.trades, buyMat: w.buyMat ?? 0 };
    if (day >= STEADY_FROM) w.steadyDays += new Set(events.map((e) => e.p.id)).size;
    for (const e of events) {
      const before = e.p.coins;
      const soldBefore = e.p.stats.sold;
      checkin(w, e.p, e.t, day, e.gap);
      if (e.p.coins < 0 || e.p.jewels < 0) w.violations.push(`負の残高: ${e.p.id}`);
      for (const [k, v] of Object.entries(e.p.bag)) if (v < 0) w.violations.push(`負の持ち物: ${e.p.id} ${k}`);
      void before;
      void soldBefore;
    }
    /* その日の終わりの手元のコイン（ペットが買えるまでの週を見る。G-ペット） */
    for (const p of players) (p.stats.coinsByDay ??= []).push(day < p.startDay ? null : p.coins);
    /* 測る日（その日の頭 = 前の日の終わり）に、全部の料理の星5を見る */
    if (sc.measureAt?.includes(day + 1)) for (const p of players) p.stats.star5At[day + 1] = p.started && star5Done(w, p, day + 1);
    daily.push({
      day,
      stoves: openStoves(w),
      coins: players.reduce((a, p) => a + p.coins, 0),
      listed: [...w.listings.values()].reduce((a, l) => a + l.reduce((b, x) => b + x.qty, 0), 0),
    });
  }
  audit(w, players, sc);
  return { name, sc, w, players, daily, recipes: G.GAME_RECIPES.map((r) => r.slug), plots: G.PLOTS.map((x) => ({ id: x.id, name: x.name, needs: x.needs.map((n) => n.count) })) };
}

/* ------------------------------------------------------------ 帳尻 */

function audit(w, players, sc) {
  const coins = players.reduce((a, p) => a + p.coins, 0);
  const expect = w.ledger.starter + w.ledger.errand + w.ledger.orders - w.ledger.recipes - w.ledger.fees - (w.ledger.sinks ?? 0) - (w.ledger.pets ?? 0) - (w.ledger.stall ?? 0);
  if (coins !== expect) w.violations.push(`コインがずれた: 手元 ${coins} / 帳簿 ${expect}`);

  const held = {};
  for (const p of players) for (const [k, v] of Object.entries(p.bag)) held[k] = (held[k] ?? 0) + v;
  for (const l of w.listings.values()) for (const x of l) held[w_keyOf(w, x)] = (held[w_keyOf(w, x)] ?? 0) + x.qty;
  for (const m of G.MATERIALS) {
    const k = G.materialKey(m.id);
    const expectM = (w.drawn[m.id] ?? 0) + (w.stallBought?.[k] ?? 0) - (w.used[m.id] ?? 0);
    if ((held[k] ?? 0) !== expectM) w.violations.push(`素材がずれた: ${m.id} 手元 ${held[k] ?? 0} / 帳簿 ${expectM}`);
  }
  for (const r of G.GAME_RECIPES) {
    const k = G.dishKey(r.slug);
    const gone = Object.values(w.delivered).reduce((a, box) => a + (box[r.slug] ?? 0), 0); // 建設クエストに届けた皿
    const expectD = (w.made[r.slug] ?? 0) - (w.used[k] ?? 0) - gone - (w.backBy[r.slug] ?? 0);
    if ((held[k] ?? 0) !== expectD) w.violations.push(`料理がずれた: ${r.slug} 手元 ${held[k] ?? 0} / 帳簿 ${expectD}`);
  }

  // 買い取り台: 1人1日の上限を超えない
  for (const p of players) {
    const days = Math.max(1, sc.days - p.startDay);
    if ((p.stats.ordersFilled ?? 0) > (days + 1) * G.ORDERS.perDay) w.violations.push(`注文の上限を超えた: ${p.id}`);
  }

  // ジュエル: 付いた − 使った − 消えた − 案内の最後でそろえた = 手元（束の合計とも合う）
  for (const p of players) {
    const granted = (sc.noStarter || !p.started ? 0 : G.SKIP.starterJewels) + (p.stats.jewelsGranted ?? 0);
    const left = granted - p.stats.jewelsUsed - p.stats.jewelsExpired - (p.stats.starterDropped ?? 0);
    const inLots = p.lots.reduce((a, l) => a + l.n, 0);
    if (p.jewels !== left || inLots !== left) w.violations.push(`ジュエルがずれた: ${p.id} 手元 ${p.jewels} / 帳簿 ${left} / 束 ${inLots}`);
  }

  // ひとりの稼ぎの天井: おつかいのお礼は「1時間あたりいちばん多い段」を休まず回した分を超えない
  const best = Math.max(...G.ERRAND_TIERS.map((x) => x.coins[1] / x.minutes));
  for (const p of players) {
    const days = Math.max(1, sc.days - p.startDay);
    const skipMin = p.stats.adsUsed * G.SKIP.adMinutes + p.stats.jewelsUsed * G.SKIP.jewelMinutes;
    const cap = best * (days * DAY + skipMin) + G.STARTER.coins;
    if (p.stats.errandCoins > cap) w.violations.push(`おつかいの稼ぎが天井を超えた: ${p.id}`);
  }
}

function w_keyOf(w, x) {
  for (const [k, l] of w.listings) if (l.includes(x)) return k;
  return "?";
}

/* ------------------------------------------------------------ 表にする */

const median = (xs) => {
  const s = xs.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
  if (!s.length) return null;
  return s[Math.floor(s.length / 2)];
};

/**
 * 1人が、毎週足された料理にどれだけ追いついたか（筋書き `weekly*`）。
 * 遅れ = 星 `CLEAR_STARS` に届いた日 − 足された日（その人が始める前に足されたものは、始めた日から）。
 * 終わりまで届かなかったものは「終わりの日まで」で数える（それ以上かかる、の下の値）。
 * 溜まり = 各週の終わり（7w+6 日目）に、足されているのにまだ星 `CLEAR_STARS` でない料理の数。
 * 最後の溜まり = 最後に足した週の終わりの溜まり（そのあとの見届けの日数は入れない）。
 */
function pace(res, p) {
  const { w, sc } = res;
  const added = Object.entries(w.added);
  if (!added.length || !sc.weekly) return null;
  const lags = added.map(([slug, d0]) => (p.stats.clear[slug] ?? sc.days) - Math.max(d0, p.startDay));
  const backlog = [];
  for (let wk = 1; wk <= sc.weekly.weeks; wk++) {
    const end = 7 * wk + 6;
    if (end < p.startDay) continue;
    backlog.push(added.filter(([slug, d0]) => d0 <= end && !(p.stats.clear[slug] <= end)).length);
  }
  const left = added.filter(([slug]) => p.stats.clear[slug] === undefined).length;
  return { lag: median(lags), maxBacklog: Math.max(0, ...backlog), endBacklog: backlog.length ? backlog[backlog.length - 1] : 0, cleared: added.length - left };
}

export function summarize(res) {
  const { w, players, sc } = res;
  const byType = {};
  for (const p of players) (byType[p.type] ??= []).push(p);
  const rows = [];
  for (const [type, ps] of Object.entries(byType)) {
    const active = (p) => Math.max(1, Math.min(sc.days, p.startDay + (p.T.quitDay ?? sc.days)) - p.startDay);
    const allRecipes = ps.map((p) => {
      const ds = Object.values(p.stats.recipeDay);
      return ds.length === res.recipes.length ? Math.max(...ds) - p.startDay : null;
    });
    const catalog = ps.map((p) => (p.stats.catalogDay === null ? null : p.stats.catalogDay - p.startDay));
    const star5 = ps.map((p) => (p.stats.star5Day === null ? null : p.stats.star5Day - p.startDay));
    const star5At = Object.fromEntries((sc.measureAt ?? []).map((d) => [d, ps.filter((p) => p.stats.star5At[d]).length / ps.length]));
    const paces = ps.map((p) => pace(res, p)).filter(Boolean);
    rows.push({
      type,
      label: TYPES[type].label,
      n: ps.length,
      cardsPerDay: median(ps.map((p) => p.stats.cards / active(p))),
      coinsPerDay: median(ps.map((p) => p.stats.errandCoins / active(p))),
      soldPerDay: median(ps.map((p) => p.stats.sold / active(p))),
      cooksPerDay: median(ps.map((p) => p.stats.cooks / active(p))),
      recipes: median(ps.map((p) => p.recipes.size)),
      allRecipesDay: median(allRecipes),
      allRecipesShare: allRecipes.filter((x) => x !== null).length / ps.length,
      catalogDay: median(catalog),
      maxStars: median(ps.map((p) => Math.max(0, ...Object.values(p.cooked).map((c) => G.masteryStars(c))))),
      star5Day: median(star5),
      star5Share: star5.filter((x) => x !== null).length / ps.length,
      star5At,
      tutorialJewels: median(ps.map((p) => p.stats.tutorialJewels)),
      /* 案内の一周をした人のうち、最初の料理とおつかいの時短を、はじめのジュエルで払いきった人の割合 */
      tutorialPaid: (() => {
        const st = ps.filter((p) => p.started && !sc.noStarter);
        return st.length ? st.filter((p) => p.stats.tutorialCook && p.stats.tutorialErrand).length / st.length : null;
      })(),
      tutorialStarted: ps.filter((p) => p.started).length,
      coinsLeft: median(ps.map((p) => p.coins)),
      ...(paces.length
        ? {
            lag: median(paces.map((x) => x.lag)),
            maxBacklog: median(paces.map((x) => x.maxBacklog)),
            endBacklog: median(paces.map((x) => x.endBacklog)),
            cleared: median(paces.map((x) => x.cleared)),
          }
        : {}),
    });
  }
  /* 毎週足した予定地が、置かれてから建つまで（足した日から。建たなければ終わりの日まで＝それ以上、の下の値） */
  const addedPlots = Object.entries(w.addedPlots);
  /* 建つまでは、島に置いた日から（4-4。置くのは3日ごとに1つなので、足した日より後になることがある） */
  const plotLags = addedPlots.filter(([id]) => w.placedDay[id] !== undefined).map(([id]) => (w.plotDay[id] ?? sc.days) - w.placedDay[id]);
  const plotBacklog = [];
  for (let wk = 1; wk <= (sc.weekly?.weeks ?? 0) && addedPlots.length; wk++) {
    const end = 7 * wk + 6;
    plotBacklog.push(addedPlots.filter(([id, d0]) => d0 <= end && !(w.plotDay[id] <= end)).length);
  }
  /* 足した建物の条件の数（料理の皿数・おつかいの回数。いちばん少ないものと多いもの） */
  const addedNeeds = addedPlots.flatMap(([id]) => res.plots.find((x) => x.id === id).needs);
  /* 置いた日に建った予定地（置かれてからの数で数えていれば 0） */
  const plotsSameDay = addedPlots.filter(([id]) => w.placedDay[id] !== undefined && w.plotDay[id] === w.placedDay[id]).length;
  /* 測る日ごとの、最後のかまど（その日より前に開いた日。開いていなければ null） */
  const lastS = lastStove().id;
  const horizons = (sc.measureAt ?? []).map((d) => ({
    days: d,
    stoveLast: w.stoveDay[lastS] !== undefined && w.stoveDay[lastS] < d ? w.stoveDay[lastS] : null,
    added: Object.values(w.added).filter((d0) => d0 < d).length,
    counted: star5Set(w, d).length,
  }));
  return {
    name: res.name,
    label: sc.label,
    days: sc.days,
    players: players.length,
    stoveList: G.STOVES.map((x) => ({ id: x.id })),
    plotList: res.plots,
    stoves: w.stoveDay,
    plots: w.plotDay,
    trades: w.trades,
    ledger: w.ledger,
    violations: w.violations,
    added: { dishes: Object.keys(w.added).length, plots: addedPlots.length },
    plotLags,
    plotLag: addedPlots.length ? median(plotLags) : null,
    plotLagMax: addedPlots.length ? Math.max(...plotLags) : null,
    plotMaxBacklog: addedPlots.length ? Math.max(0, ...plotBacklog) : null,
    plotsBuilt: addedPlots.filter(([id]) => id in w.plotDay).length,
    plotsSameDay,
    plotNeeds: addedPlots.length ? { min: Math.min(...addedNeeds), max: Math.max(...addedNeeds) } : null,
    /* 置かれたときの人数（足した建物。いちばん少ない・多い） */
    plotPeople: (() => {
      const ps = addedPlots.map(([id]) => w.plotPeople[id]).filter((x) => x !== undefined);
      return ps.length ? { min: Math.min(...ps), max: Math.max(...ps) } : null;
    })(),
    /* はじめに表に在る建物（毎週足したもの以外）: 置かれてから建つまで（4-4・4-5） */
    firstPlotLags: G.PLOTS.filter((x) => !(x.id in w.addedPlots) && w.placedDay[x.id] !== undefined).map((x) => (w.plotDay[x.id] ?? sc.days) - w.placedDay[x.id]),
    market: marketOf(res),
    starter: starterStats(res),
    /* ペット屋: 人ごとの、始めてから買った日（決定の記録 0061） */
    pets: players.map((p) => ({ type: p.type, days: p.stats.petDays ?? [] })),
    horizons,
    rows,
  };
}

/**
 * 市場で料理が動いたか（decisions 3-1）。`dishShare` = 市場で売れた料理 ÷ できた料理。`perPerson` = 島の市場の売上
 * （手数料のあと）を、遊んだ人の数と遊んだ日数で割った、1人1日あたり（3日でやめる人を除く）
 */
function marketOf(res) {
  const { w, players, sc } = res;
  const made = Object.values(w.made).reduce((a, b) => a + b, 0);
  const stay = players.filter((p) => p.T.quitDay === undefined && p.started);
  const days = stay.reduce((a, p) => a + Math.max(1, sc.days - p.startDay), 0);
  /* 売上は市場（手数料のあと）と買い取り台の合計（4-1: 料理には必ず買い手がいる） */
  const sold = stay.reduce((a, p) => a + p.stats.sold + (p.stats.orders ?? 0), 0);
  return {
    made,
    dishesSold: w.sold.dishes,
    materialsSold: w.sold.materials,
    dishShare: made ? (w.sold.dishes + w.boughtBack) / made : null,
    marketShare: made ? w.sold.dishes / made : null,
    delivered: w.deliveredTotal,
    deliveredShare: made ? w.deliveredTotal / made : null,
    boughtForQuest: w.boughtForQuest,
    perPerson: days ? sold / days : null,
    /* 買い取り台（4-1）: 売った皿の割合と、島に入るコイン（お礼＋買い取り）の1人1日あたり（遊んだ人全員の日数で割る） */
    boughtBack: w.boughtBack,
    boughtBackShare: made ? w.boughtBack / made : null,
    inflow: (() => {
      const all = players.filter((p) => p.started).reduce((a, p) => a + Math.max(1, Math.min(sc.days, p.T.quitDay !== undefined ? p.startDay + p.T.quitDay : sc.days) - p.startDay), 0);
      return all ? { errand: w.ledger.errand / all, orders: w.ledger.orders / all, total: (w.ledger.errand + w.ledger.orders) / all } : null;
    })(),
    /* 定常（`STEADY_FROM` 日目から。5-6）: 島に入るコイン（1人1日）・素材の市場の売買（島で1日）・注文を上限まで納めた日の割合 */
    steady: (() => {
      const a = w.steady;
      if (!a || !w.steadyDays) return null;
      const days = sc.days - STEADY_FROM;
      return {
        inflow: (w.ledger.errand - a.errand + w.ledger.orders - a.orders) / w.steadyDays,
        /* 売店での素材の買いも『材料を買って作る』の行いとして数える（6-11） */
        materials: (w.sold.materials - a.materials + (w.stallMat ?? 0) - a.stallMat) / days,
        capShare: w.steadyCapDays / w.steadyDays,
        stockShare: w.steadyFilled ? w.steadyFromStock / w.steadyFilled : 0,
      };
    })(),
    maxBuilding: w.maxBuilding,
    /* やめた人のコイン（6-1）: 定常の1日あたりのお礼と注文のコイン。やめた人（`idle`）÷ 続けたこまめの人（`daily`） */
    idle: (() => {
      const days = res.sc.days - STEADY_FROM;
      const per = (type) => {
        const ps = res.players.filter((p) => p.type === type && p.started && p.coin0 !== undefined);
        if (!ps.length || days <= 0) return null;
        return ps.reduce((a, p) => a + (p.stats.errandCoins + (p.stats.orders ?? 0) - p.coin0) / days, 0) / ps.length;
      };
      const idle = per("idle");
      const kept = per("daily");
      return idle === null || !kept ? null : { idle, kept, share: idle / kept };
    })(),
  };
}

/** はじめのジュエル（decisions 3-5）: 型ごとに、案内が終わったときの残り（いちばん多い人）・使い切るまでの日（いちばん遅い人）・消えた数 */
function starterStats(res) {
  const out = {};
  for (const p of res.players) {
    if (!p.started || res.sc.noStarter) continue;
    const o = (out[p.type] ??= { n: 0, afterTutorial: 0, goneDay: 0, notGone: 0, expired: 0, dropped: 0 });
    o.n += 1;
    o.dropped += p.stats.starterDropped ?? 0;
    o.afterTutorial = Math.max(o.afterTutorial, p.stats.starterAfterTutorial ?? 0);
    if (p.stats.starterGoneDay === null) o.notGone += 1;
    else o.goneDay = Math.max(o.goneDay, p.stats.starterGoneDay);
    o.expired += p.stats.starterExpired;
  }
  return out;
}

/* ------------------------------------------------------------ 難しさの物差し（G-67）の判定 */

/** 難しさの物差しに要る筋書き（`measureDifficulty` が読む） */
export const SMALL_PLOT_SCENARIOS = Object.keys(SCENARIOS).filter((n) => /^weekly-(3|3c|1c|2c)-(two|one)-\d$/.test(n));
export const DIFFICULTY_SCENARIOS = [
  "tutorial",
  "tutorial-mix",
  "weekly-40",
  ...SMALL_PLOT_SCENARIOS,
  "weekly",
  "weekly-one",
  "weekly-idle",
  "weekly-25",
  "weekly-one-25",
  "real-long",
  "hardest",
  ...HARD_SEEDS.map((_, i) => `hardest-${i + 2}`),
];

/**
 * 回した筋書き（`summarize` の答え。`DIFFICULTY_SCENARIOS` が要る）から、G-67 の帯で見る数を拾う。
 * 足りない筋書きがあれば null（判定しない。0 を「通った」と読まない）。
 */
export function measureDifficulty(byName) {
  if (DIFFICULTY_SCENARIOS.some((n) => !byName[n])) return null;
  const row = (s, type) => s.rows.find((r) => r.type === type) ?? {};
  const weeklyOf = (s) => ({
    added: s.added,
    daily: pick(row(s, "daily"), ["lag", "maxBacklog", "endBacklog", "cleared"]),
    casual: pick(row(s, "casual"), ["lag", "maxBacklog", "endBacklog", "cleared"]),
    plotLag: s.plotLag,
    plotLagMax: s.plotLagMax,
    plotsBuilt: s.plotsBuilt,
    plotsSameDay: s.plotsSameDay,
    plotNeeds: s.plotNeeds,
  });
  const H = byName.hardest;
  const share = (type, d) => row(H, type).star5At?.[d] ?? null;
  const RL = byName["real-long"];
  const horizons = H.horizons.map((h) => ({
    ...h,
    realStoveLast: RL.horizons.find((x) => x.days === h.days)?.stoveLast ?? null,
    dailyStar5Share: share("daily", h.days),
    hardStar5Share: share("hardcore", h.days),
  }));
  /* `HARD_HORIZON` の帯は、種を変えた島も合わせて数える（星5は人数で数える） */
  const runs = DIFFICULTY_SCENARIOS.filter((n) => /^hardest/.test(n)).map((n) => byName[n]);
  const at1 = runs.map((s) => s.horizons.find((h) => h.days === HARD_HORIZON) ?? {});
  const pooled = (type) => {
    let n = 0;
    let hit = 0;
    for (const s of runs) {
      const r = row(s, type);
      if (!r.n || r.star5At?.[HARD_HORIZON] === undefined) return null;
      n += r.n;
      hit += Math.round(r.star5At[HARD_HORIZON] * r.n);
    }
    return n ? { hit, n, share: hit / n } : null;
  };
  const hard5 = pooled("hardcore");
  const daily5 = pooled("daily");
  const tut = byName.tutorial.rows[0] ?? {};
  const last = lastStove().id;
  return {
    tutorial: {
      ...tutorial(),
      paid: tut.tutorialPaid ?? null,
      started: tut.tutorialStarted ?? 0,
    },
    weekly: { two: weeklyOf(byName.weekly), one: weeklyOf(byName["weekly-one"]) },
    regular: { two: weeklyOf(byName["weekly-25"]), one: weeklyOf(byName["weekly-one-25"]) },
    stoves: {
      /* いまの島で最後の1口が開いた日（回した長さのうちに開かなければ null） */
      realLast: RL.stoves[last] ?? null,
      /* 常連の島で最後の1口が開いた日（2国の章の毎週の増えつき。回した長さのうちに開かなければ null） */
      regularLast: byName["weekly-25"].stoves[last] ?? null,
    },
    hardest: {
      days: HARD_HORIZON,
      islands: runs.length,
      dailyStar5Share: daily5?.share ?? null,
      hardStar5Share: hard5?.share ?? null,
      hardStar5: hard5,
      counted: at1[0]?.counted ?? null,
      horizons,
    },
    market: marketChecks(),
    /* 人の少ない島（decisions 3-3）: 種と章の形を合わせた、足した建物の置かれてから建つまで */
    small: Object.fromEntries(
      ["3", "3c", "1c", "2c"].map((k) => {
        const runs = SMALL_PLOT_SCENARIOS.filter((n) => n.startsWith(`weekly-${k}-`)).map((n) => byName[n]);
        const lags = runs.flatMap((s) => s.plotLags);
        const sorted = [...lags].sort((a, b) => a - b);
        return [k, {
          lag: lags.length ? median(lags) : null,
          lagMax: lags.length ? Math.max(...lags) : null,
          p90: lags.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))] : null,
          building: Math.max(0, ...runs.map((s) => s.market?.maxBuilding ?? 0)),
          sameDay: runs.reduce((a, s) => a + s.plotsSameDay, 0),
          runs: runs.length,
        }];
      }),
    ),
    /* 40人の島: 置いた日に建たない（人数の係数の上の側） */
    big: { lag: byName["weekly-40"].plotLag, sameDay: byName["weekly-40"].plotsSameDay, people: byName["weekly-40"].plotPeople },
    /* 料理の行き先と市場の売上（decisions 3-1）。いまの島の2国・1国 */
    dishes: { two: byName.weekly.market, one: byName["weekly-one"].market },
    /* やめた人のコイン（6-1）。いまの島（2国）に、定常から注文を納めるだけになる人を足した島 */
    idle: byName["weekly-idle"].market?.idle ?? null,
    /* はじめに表に在る建物（4-4）。いまの島の2国・1国を合わせて */
    firstPlots: (() => {
      const lags = [...byName.weekly.firstPlotLags, ...byName["weekly-one"].firstPlotLags];
      return { lag: lags.length ? median(lags) : null, lagMax: lags.length ? Math.max(...lags) : null, n: lags.length };
    })(),
    /* はじめのジュエル（decisions 3-5）。案内の動きの違う人 */
    starter: byName["tutorial-mix"].starter,
    /* ペット屋（決定の記録 0061）: いまの島（長い）と常連の島 */
    pets: (() => {
      const all = [...(byName["real-long"].pets ?? []), ...(byName["weekly-25"].pets ?? [])];
      const first = all.filter((x) => x.type === "daily" && x.days.length).map((x) => x.days[0] / 7);
      const seconds = all.filter((x) => x.days.length >= 2).map((x) => x.days[1] / 7);
      /* 常連の島で、週ごとに買われた数（始めてからの週ではなく、島の週） */
      return {
        firstWeeks: first.length ? median(first) : null,
        dailyNever: all.filter((x) => x.type === "daily" && !x.days.length).length,
        secondMinWeeks: seconds.length ? Math.min(...seconds) : null,
        bought: all.reduce((a, x) => a + x.days.length, 0),
      };
    })(),
  };
}

function pick(o, keys) {
  return Object.fromEntries(keys.map((k) => [k, o[k] ?? null]));
}

/**
 * G-67 の帯で判定する。1行 = 仕様の表の1行。`ok` が false の行があれば数を直す。
 * 数が無い（null）ものは外れとして出す（測っていないものを通さない）。毎週の増えの行は、2国の章と1国だけの章の両方で見る。
 */
export function judgeDifficulty(m, B = DIFFICULTY_BANDS) {
  const t = m.tutorial;
  const h = m.hardest;
  const S = m.stoves;
  const M = m.market;
  const num = (x) => typeof x === "number" && Number.isFinite(x);
  const both = (o, f) => f(o.two) && f(o.one);
  const pct = (x) => (num(x) ? `${Math.round(x * 100)}%` : "—");
  const [lo, hi] = B.plotLag;
  const [sLo, sHi] = B.realLastStove;
  const [mLo, mHi] = G.MARKET_MARGIN;
  const margins = M.margins.map((x) => x.margin);
  return [
    {
      id: "tutorial",
      what: "案内: はじめの配りものとはじめのジュエルだけで、最初の料理ができるまで。最初の料理といちばん短いおつかいの時短",
      band: `${B.tutorialSec}秒以内・ジュエルで2つとも払いきる（はじめての人の全員）`,
      got: `${t.firstDishSec}秒・ジュエル 要る${t.need}／配る${t.given}・払いきった人 ${pct(t.paid)}（${t.started}人）`,
      ok: t.enough && num(t.firstDishSec) && t.firstDishSec <= B.tutorialSec && t.given >= t.need && t.started > 0 && t.paid === 1,
    },
    {
      id: "tutorial-left",
      what: "案内: はじめに配るジュエルの余り（配る数 − 案内で使う数）",
      band: "0（案内の最後の時短で使い切る）",
      got: `配る${t.given}・使う${t.need}・余り${t.left}`,
      ok: t.left === 0 && t.given === t.need,
    },
    {
      id: "weekly-daily",
      what: `毎週の増え: いまの島のこまめの人が、足された料理を星${CLEAR_STARS}にするまで（2国・1国）`,
      band: `遅れの中央値 ${B.dailyLag}日以内・溜まりはいつも${B.dailyBacklog}品以下`,
      got: `2国 ${m.weekly.two.daily.lag}日・溜まり最大${m.weekly.two.daily.maxBacklog}品／1国 ${m.weekly.one.daily.lag}日・${m.weekly.one.daily.maxBacklog}品`,
      ok: both(m.weekly, (x) => num(x.daily.lag) && num(x.daily.maxBacklog) && x.daily.lag <= B.dailyLag && x.daily.maxBacklog <= B.dailyBacklog),
    },
    {
      id: "weekly-casual",
      what: `毎週の増え: いまの島の毎日2回の人が、足された料理を星${CLEAR_STARS}にするまで（2国・1国）`,
      band: `遅れの中央値 ${B.casualLag}日以内・最後の週の溜まり${B.casualBacklog}品以下`,
      got: `2国 ${m.weekly.two.casual.lag}日・${m.weekly.two.casual.endBacklog}品／1国 ${m.weekly.one.casual.lag}日・${m.weekly.one.casual.endBacklog}品`,
      ok: both(m.weekly, (x) => num(x.casual.lag) && num(x.casual.endBacklog) && x.casual.lag <= B.casualLag && x.casual.endBacklog <= B.casualBacklog),
    },
    {
      id: "weekly-plot",
      what: "建設クエスト: いまの島で、街歩き1回につき1軒足した建物が、置かれてから建つまで（2国・1国）",
      band: `中央値 ${lo}〜${hi}日・いちばん遅いものも${B.plotLagMax}日以内・置いた日に建つものは無い`,
      got: `2国 ${m.weekly.two.plotLag}日・最も遅い${m.weekly.two.plotLagMax}日・同じ日${m.weekly.two.plotsSameDay}軒／1国 ${m.weekly.one.plotLag}日・${m.weekly.one.plotLagMax}日・${m.weekly.one.plotsSameDay}軒`,
      ok: both(
        m.weekly,
        (x) => num(x.plotLag) && num(x.plotLagMax) && x.plotLag >= lo && x.plotLag <= hi && x.plotLagMax <= B.plotLagMax && x.plotsSameDay === 0,
      ),
    },
    {
      id: "stove-real",
      what: "かまど: いまの島で、最後の1口が開くまで（どの料理でも数える）",
      band: `${sLo}〜${sHi}日（章のうちに届く見込みがあり、すぐには届かない）`,
      got: `${S.realLast ?? "—"}日`,
      ok: num(S.realLast) && S.realLast >= sLo && S.realLast <= sHi,
    },
    {
      id: "stove-regular",
      what: "かまど: 常連の島で、最後の1口が開くまで",
      band: `${B.regularLastStoveAfter}日より後`,
      got: `${S.regularLast ?? "—"}日`,
      ok: S.regularLast === null || S.regularLast > B.regularLastStoveAfter,
    },
    {
      id: "star5",
      what: `いちばん難しいもの: 40人の島・${h.days}日で、全部の料理（${STAR5_SETTLE}日より前に出た${h.counted ?? "—"}品）の星5（種を変えた島 ${h.islands}つ）`,
      band: `こまめは0人・30分おきは0より多く${pct(B.hardStar5Max)}以下`,
      got: `こまめ ${pct(h.dailyStar5Share)}・30分おき ${pct(h.hardStar5Share)}（${h.hardStar5?.hit ?? "—"}/${h.hardStar5?.n ?? "—"}人）`,
      ok: h.dailyStar5Share === 0 && num(h.hardStar5Share) && h.hardStar5Share > 0 && h.hardStar5Share <= B.hardStar5Max,
    },
    {
      id: "market-margin",
      what: "市場: 材料をめやすで買って作り、めやすで売ったときの儲け（手数料のあと。全部の料理）",
      band: `${pct(mLo)}〜${pct(mHi)}（自分で集めた材料なら、売れた分がまるごと儲け）`,
      got: `${(Math.min(...margins) * 100).toFixed(1)}%〜${(Math.max(...margins) * 100).toFixed(1)}%（${margins.length}品）`,
      ok: margins.length > 0 && margins.every((x) => num(x) && x >= mLo && x <= mHi),
    },
    {
      id: "market-errand",
      what: "市場: 冒険が素材を手に入れるいちばん安い道（お礼のコインで市場から買える素材 ＜ 持ち帰る素材）",
      band: "どの長さでも、買える数 ＜ 持ち帰る数（1時間あたりは、開いたかまどの数で売り買いが伸びるので帯にしない。参考に出す）",
      got: `${M.errands.map((e) => `${e.tier} 買える${e.buys}／持ち帰る${e.cards}`).join("・")}（参考: 1時間 冒険${Math.round(M.errandHour)}／売り買い かまど1口${Math.round(M.tradeHour)}）`,
      ok: M.errands.length > 0 && M.errands.every((e) => e.buys < e.cards),
    },
    {
      id: "small-plot",
      what: `建設クエスト: 人の少ない島（3人の島・1日2回の人だけの3人・1人・2人の島。種${SMALL_SEEDS.length}つ×2国・1国）で、足した建物が置かれてから建つまで`,
      band: `中央値 ${B.smallPlotLag}日以内（どちらの島も）・3人の島のいちばん遅いものも${B.smallPlotLagMax}日以内・置いた日に建つものは無い`,
      got: `3人の島 ${m.small["3"].lag}日・最も遅い${m.small["3"].lagMax}日／1日2回の人だけ ${m.small["3c"].lag}日・最も遅い${m.small["3c"].lagMax}日（前提）／1人（1日2回） ${m.small["1c"].lag}日・最も遅い${m.small["1c"].lagMax}日（前提）／2人（1日2回） ${m.small["2c"].lag}日・最も遅い${m.small["2c"].lagMax}日（前提）・同じ日 ${["3", "3c", "1c", "2c"].reduce((a, k) => a + m.small[k].sameDay, 0)}軒`,
      ok:
        ["3", "3c", "1c", "2c"].every((k) => m.small[k].runs > 0 && num(m.small[k].lag) && m.small[k].lag <= B.smallPlotLag && m.small[k].sameDay === 0) &&
        num(m.small["3"].lagMax) &&
        m.small["3"].lagMax <= B.smallPlotLagMax,
    },
    {
      id: "big-plot",
      what: "建設クエスト: 40人の島（2国の章）で、足した建物が置いた日に建たない（人数の係数の上の側）",
      band: "置いた日に建つものは無い・中央値1日以上",
      got: `中央値 ${m.big.lag}日・同じ日 ${m.big.sameDay}軒（置かれたときの人数 ${m.big.people?.min ?? "—"}〜${m.big.people?.max ?? "—"}人）`,
      ok: m.big.sameDay === 0 && num(m.big.lag) && m.big.lag >= 1,
    },
    {
      id: "dish-market",
      what: "料理の行き先と売上: いまの島（2国・1国）で、届けた・売れた皿 ÷ できた皿、買い取り台と市場で売れた皿 ÷ できた皿、1人1日あたりの売上（手数料のあと）",
      band: `届けた＋売れた ${pct(B.dishUse)}以上・売れた ${(B.dishSold * 100).toFixed(1)}%以上・1人1日 ${B.perPerson}コイン以上`,
      got: ["two", "one"]
        .map((k) => {
          const d = m.dishes[k];
          return `${k === "two" ? "2国" : "1国"} 届けた${pct(d.deliveredShare)}・売れた${num(d.dishShare) ? (d.dishShare * 100).toFixed(1) : "—"}%（うち市場${num(d.marketShare) ? (d.marketShare * 100).toFixed(1) : "—"}%）・1人1日${num(d.perPerson) ? d.perPerson.toFixed(1) : "—"}`;
        })
        .join("／"),
      ok: ["two", "one"].every((k) => {
        const d = m.dishes[k];
        return num(d.dishShare) && num(d.deliveredShare) && num(d.perPerson) && d.dishShare + d.deliveredShare >= B.dishUse && d.dishShare >= B.dishSold && d.perPerson >= B.perPerson;
      }),
    },
    {
      id: "coin-inflow",
      what: "島に入るコイン: いまの島（2国・1国）で、お礼と住人の注文の合計（1人1日。全期間）",
      band: `${B.inflow[0]}〜${B.inflow[1]}コイン（前の版のお礼だけで 212。注文の分だけお礼を減らす）`,
      got: ["two", "one"].map((k) => `${k === "two" ? "2国" : "1国"} ${num(m.dishes[k].inflow?.total) ? m.dishes[k].inflow.total.toFixed(0) : "—"}（お礼${num(m.dishes[k].inflow?.errand) ? m.dishes[k].inflow.errand.toFixed(0) : "—"}）`).join("／"),
      ok: ["two", "one"].every((k) => num(m.dishes[k].inflow?.total) && m.dishes[k].inflow.total >= B.inflow[0] && m.dishes[k].inflow.total <= B.inflow[1]),
    },
    {
      id: "coin-steady",
      what: `島に入るコイン（定常）: いまの島（2国・1国）の${STEADY_FROM}日目から、お礼と注文の合計（1人1日。5-6）`,
      band: `${B.inflow[0]}〜${B.inflow[1]}コイン`,
      got: ["two", "one"].map((k) => `${k === "two" ? "2国" : "1国"} ${num(m.dishes[k].steady?.inflow) ? m.dishes[k].steady.inflow.toFixed(0) : "—"}`).join("／"),
      ok: ["two", "one"].every((k) => num(m.dishes[k].steady?.inflow) && m.dishes[k].steady.inflow >= B.inflow[0] && m.dishes[k].steady.inflow <= B.inflow[1]),
    },
    {
      id: "steady-market",
      what: `市場（定常）: いまの島（2国・1国）の${STEADY_FROM}日目から、素材の売買と、注文を上限まで納めた日の割合（5-6）`,
      band: `素材の売買 ${B.steadyMaterials}件/日以上・上限に届いた日 ${Math.round(B.orderCapMax * 100)}%以下`,
      got: ["two", "one"].map((k) => `${k === "two" ? "2国" : "1国"} 素材${num(m.dishes[k].steady?.materials) ? m.dishes[k].steady.materials.toFixed(2) : "—"}件/日・上限${num(m.dishes[k].steady?.capShare) ? Math.round(m.dishes[k].steady.capShare * 100) : "—"}%`).join("／"),
      ok: ["two", "one"].every((k) => num(m.dishes[k].steady?.materials) && m.dishes[k].steady.materials >= B.steadyMaterials && m.dishes[k].steady.capShare <= B.orderCapMax),
    },
    {
      id: "steady-stock",
      what: `注文（定常）: いまの島（2国・1国）の${STEADY_FROM}日目から、納めた注文のうち板が出た時点で手持ちだけで足りていたものの割合（6-1）`,
      band: `${Math.round(B.stockOrderMax * 100)}%以下`,
      got: ["two", "one"].map((k) => `${k === "two" ? "2国" : "1国"} ${num(m.dishes[k].steady?.stockShare) ? Math.round(m.dishes[k].steady.stockShare * 100) : "—"}%`).join("／"),
      ok: ["two", "one"].every((k) => num(m.dishes[k].steady?.stockShare) && m.dishes[k].steady.stockShare <= B.stockOrderMax),
    },
    {
      id: "idle-coins",
      what: `やめた人のコイン（定常）: いまの島（2国）で${STEADY_FROM}日目から料理と冒険をやめ、注文を納めるだけの人の1日のコイン ÷ 続けたこまめの人（6-1）`,
      band: `${Math.round(B.idleCoinMax * 100)}%以下`,
      got: num(m.idle?.share) ? `${Math.round(m.idle.share * 100)}%（やめた人 ${m.idle.idle.toFixed(0)}・続けた人 ${m.idle.kept.toFixed(0)} コイン/日）` : "—",
      ok: num(m.idle?.share) && m.idle.share <= B.idleCoinMax,
    },
    {
      id: "plot-building",
      what: "建設クエスト: 建設中の同時の軒数と、人の少ない島の置かれてから建つまでの9割点（5-4・5-6）",
      band: `建設中は ${G.QUEST.maxBuilding}軒まで（いまの島・人の少ない島）・3人の島と1日2回の人だけの島の9割点 ${B.smallPlotP90}日以内`,
      got: `いまの島 2国${m.dishes.two.maxBuilding ?? "—"}軒・1国${m.dishes.one.maxBuilding ?? "—"}軒／人の少ない島 ${["3", "3c", "1c", "2c"].map((k) => m.small[k].building).join("・")}軒／9割点 3人${m.small["3"].p90}日・1日2回${m.small["3c"].p90}日`,
      ok:
        ["two", "one"].every((k) => num(m.dishes[k].maxBuilding) && m.dishes[k].maxBuilding <= G.QUEST.maxBuilding) &&
        ["3", "3c", "1c", "2c"].every((k) => m.small[k].building <= G.QUEST.maxBuilding) &&
        ["3", "3c"].every((k) => num(m.small[k].p90) && m.small[k].p90 <= B.smallPlotP90),
    },
    {
      id: "first-plots",
      what: "建設クエスト: はじめに表に在る建物（絵のあるものを見た日の順に、待ちのあいだ1日1軒）が、いまの島（2国・1国）で置かれてから建つまで",
      band: `中央値 ${B.firstPlotLag}日以内・いちばん遅いものも${B.firstPlotLagMax}日以内`,
      got: `${m.firstPlots.n}軒・中央値 ${m.firstPlots.lag ?? "—"}日・最も遅い${m.firstPlots.lagMax ?? "—"}日`,
      ok: m.firstPlots.n > 0 && num(m.firstPlots.lag) && m.firstPlots.lag <= B.firstPlotLag && m.firstPlots.lagMax <= B.firstPlotLagMax,
    },
    {
      id: "starter-gone",
      what: "はじめのジュエル: 案内の動きが違う人（ジュエルですすめる人・パンを待つ人・中の冒険を選ぶ人）が、残さず使い切るか",
      band: `全員が始めてから${B.starterGoneDays}日のうちに、案内の「すすめる」の段で使い切る（最後の段で0にそろえる数も、消えるまで残る人も0。数えるのは画面の段。6-5）`,
      got: Object.entries(m.starter)
        .map(([k, o]) => `${TYPES[k]?.label ?? k} ${o.n}人・残った${o.notGone}人・消えた${o.expired}・案内の最後でそろえた${o.dropped ?? 0}・最も遅い${o.goneDay}日`)
        .join("／"),
      ok:
        Object.keys(m.starter).length >= 3 &&
        Object.values(m.starter).every((o) => o.n > 0 && o.notGone === 0 && o.expired === 0 && !o.dropped && o.goneDay <= B.starterGoneDays),
    },
    {
      id: "pets",
      what: "ペット屋: こまめの人が最初の1匹を買うまで・いちばん早い人の2匹目（いまの島の365日と常連の島。インフレの見張り）",
      band: `最初の1匹の中央値 ${B.petFirstWeeks[0]}〜${B.petFirstWeeks[1]}週・2匹目は誰でも${B.petSecondAfterWeeks}週より後`,
      got: `最初 ${num(m.pets?.firstWeeks) ? m.pets.firstWeeks.toFixed(1) : "—"}週（買えなかったこまめの人 ${m.pets?.dailyNever ?? "—"}人）・2匹目のいちばん早い ${num(m.pets?.secondMinWeeks) ? m.pets.secondMinWeeks.toFixed(1) : "—"}週・買われた ${m.pets?.bought ?? "—"}匹`,
      ok: num(m.pets?.firstWeeks) && m.pets.firstWeeks >= B.petFirstWeeks[0] && m.pets.firstWeeks <= B.petFirstWeeks[1] && (m.pets.secondMinWeeks === null || m.pets.secondMinWeeks > B.petSecondAfterWeeks),
    },
  ];
}

/**
 * 章の長さごとの「いちばん難しいもの」と、いまの島の最後のかまど（`HORIZONS`）。帯は `HARD_HORIZON` でだけ判定し、
 * ほかの長さは帯が崩れるかを書き出す（G-67 の前提）。`breaks` は、その長さで崩れる帯の id
 */
export function horizonRows(m, B = DIFFICULTY_BANDS) {
  return m.hardest.horizons.map((x) => {
    const breaks = [];
    if (x.realStoveLast === null) breaks.push("stove-real");
    if (!(x.dailyStar5Share === 0 && x.hardStar5Share > 0 && x.hardStar5Share <= B.hardStar5Max)) breaks.push("star5");
    return { ...x, breaks };
  });
}

const f1 = (x) => (x === null || x === undefined ? "—" : Number.isInteger(x) ? String(x) : x.toFixed(1));

export function toMarkdown(s) {
  const out = [];
  out.push(`### ${s.label}（${s.players}人・${s.days}日）`);
  out.push("");
  const paceCols = s.rows.some((r) => "lag" in r);
  out.push(
    "| 型 | 人 | 札/日 | お礼/日 | 売れた/日 | 料理/日 | レシピ | 全レシピまで(日) | 図鑑を埋めるまで(日) | いちばんの星 | 全部の星5まで(日) | 残りコイン |" +
      (paceCols ? ` 星${CLEAR_STARS}までの遅れ(日) | 溜まり最大/最後 |` : ""),
  );
  out.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |" + (paceCols ? " --- | --- |" : ""));
  for (const r of s.rows) {
    out.push(
      `| ${r.label} | ${r.n} | ${f1(r.cardsPerDay)} | ${f1(r.coinsPerDay)} | ${f1(r.soldPerDay)} | ${f1(r.cooksPerDay)} | ${f1(r.recipes)} | ${f1(r.allRecipesDay)}（${Math.round(r.allRecipesShare * 100)}%） | ${f1(r.catalogDay)} | ${f1(r.maxStars)} | ${f1(r.star5Day)}（${Math.round(r.star5Share * 100)}%） | ${f1(r.coinsLeft)} |` +
        (paceCols ? ` ${f1(r.lag)} | ${f1(r.maxBacklog)}/${f1(r.endBacklog)} |` : ""),
    );
  }
  out.push("");
  const st = s.stoveList.map((x) => `${x.id.replace("stove-", "")}口目 ${x.id in s.stoves ? s.stoves[x.id] + "日" : "—"}`).join("・");
  /* 毎週足した予定地は下の1行にまとめ、ここは、はじめから在るものだけ */
  const base = s.plotList.filter((x) => !/^w\d+-plot/.test(x.id));
  const pl = base.map((x) => `${x.name} ${x.id in s.plots ? s.plots[x.id] + "日" : "—"}`).join("・");
  out.push(`- かまど: ${st}`);
  out.push(`- 建物: ${pl}`);
  if (s.added.dishes || s.added.plots) {
    out.push(
      `- 毎週の増え: 料理 ${s.added.dishes}品・建物 ${s.added.plots}軒を足した（条件の数 ${s.plotNeeds?.min ?? "—"}〜${s.plotNeeds?.max ?? "—"}）。` +
        `足した建物は ${s.plotsBuilt}軒建ち、置かれてから建つまで中央値 ${f1(s.plotLag)}日・いちばん遅い ${f1(s.plotLagMax)}日` +
        `（置いた日に建った ${s.plotsSameDay}軒・週の終わりの建っていない建物は最大 ${f1(s.plotMaxBacklog)}軒）`,
    );
  }
  out.push(
    `- 市場の取引 ${s.trades} 回。コイン: はじめ ${s.ledger.starter} + お礼 ${s.ledger.errand} + 注文 ${s.ledger.orders} − レシピ ${s.ledger.recipes} − 手数料 ${s.ledger.fees}`,
    ...(s.market?.inflow ? [`- 島に入るコイン（1人1日）: お礼 ${s.market.inflow.errand.toFixed(1)} + 注文 ${s.market.inflow.orders.toFixed(1)} = ${s.market.inflow.total.toFixed(1)}。注文に納めた ${s.market.boughtBack}皿（${(100 * (s.market.boughtBackShare ?? 0)).toFixed(1)}%）`] : []),
    ...(s.market?.steady ? [`- 定常（${STEADY_FROM}日目から）: 島に入るコイン（1人1日）${s.market.steady.inflow.toFixed(1)}・素材の市場の売買 ${s.market.steady.materials.toFixed(2)}件/日・注文を上限まで納めた日 ${(100 * s.market.steady.capShare).toFixed(0)}%・建設中の同時の軒数（最多）${s.market.maxBuilding}`] : []),
  );
  const mk = s.market;
  const pc = (x) => (typeof x === "number" ? `${(x * 100).toFixed(1)}%` : "—");
  out.push(
    `- 料理の行き先: できた ${mk.made}皿・届けた ${mk.delivered}皿（${pc(mk.deliveredShare)}）・市場で売れた ${mk.dishesSold}皿（${pc(mk.marketShare)}。うち建設クエストのために買った ${mk.boughtForQuest}皿）・` +
      `素材の売り買い ${mk.materialsSold}個・1人1日あたりの売上 ${f1(mk.perPerson)}コイン`,
  );
  const sj = Object.entries(s.starter);
  if (sj.length) {
    out.push(
      `- はじめのジュエル: ${sj.map(([k, o]) => `${TYPES[k]?.label ?? k} ${o.n}人（案内のあとの残り 最大${o.afterTutorial}・使い切るまで最も遅い${o.goneDay}日・残ったまま${o.notGone}人・消えた${o.expired}）`).join("／")}`,
    );
  }
  out.push(`- 決まりを破ったところ: ${s.violations.length ? s.violations.slice(0, 5).join(" / ") : "なし"}`);
  return out.join("\n");
}

/** G-67 の帯の表（`judgeDifficulty` の答えを Markdown に） */
export function difficultyMarkdown(rows) {
  const out = ["### 難しさの物差し（G-67）", "", "| 確かめること | 帯 | 結果 | |", "| --- | --- | --- | --- |"];
  for (const r of rows) out.push(`| ${r.what} | ${r.band} | ${r.got} | ${r.ok ? "入った" : "**外れ**"} |`);
  return out.join("\n");
}

/**
 * 島の人数の前提（G-67）。建設クエストの条件の数は、いまの島（`REAL`）に合わせて決め、人数で割らない。
 * 常連が全員遊んだときの速さを書き出す（帯では判定しない。速くなりすぎたら `REAL` を測り直して `QUEST` を直す合図）
 */
export function premiseMarkdown(m) {
  const r = m.regular;
  const w = m.weekly;
  return [
    "### 島の人数の前提（G-67）",
    "",
    "| 島 | 建物が置かれてから建つまで（中央値・いちばん遅い。2国／1国） | 最後のかまど |",
    "| --- | --- | --- |",
    `| いまの島（${REAL.loggedIn - 1}人） | ${w.two.plotLag}日・${w.two.plotLagMax}日／${w.one.plotLag}日・${w.one.plotLagMax}日 | ${m.stoves.realLast ?? "—"}日 |`,
    `| 常連の島（${REAL.regulars}人） | ${r.two.plotLag}日・${r.two.plotLagMax}日／${r.one.plotLag}日・${r.one.plotLagMax}日 | ${m.stoves.regularLast ?? "—"}日 |`,
    `| 3人の島（種${SMALL_SEEDS.length}つ×2国・1国を合わせて） | ${m.small["3"].lag}日・${m.small["3"].lagMax}日 | — |`,
    `| 1日2回の人だけの島（3人。同じく） | ${m.small["3c"].lag}日・${m.small["3c"].lagMax}日 | — |`,
    `| 40人の島（2国） | ${m.big.lag}日・同じ日${m.big.sameDay}軒 | — |`,
  ].join("\n");
}

/** 章の長さごとの「いちばん難しいもの」（`horizonRows` の答えを Markdown に。G-67 の前提） */
export function horizonMarkdown(rows) {
  const pct = (x) => (typeof x === "number" ? `${Math.round(x * 100)}%` : "—");
  const out = [
    "### 章の長さごとの、いちばん難しいもの（G-67 の前提）",
    "",
    "| 章の長さ | 足した料理 | 星5を数える料理 | いまの島の最後のかまど | 全部の星5（こまめ・30分おき） | 崩れる帯 |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const r of rows) {
    out.push(
      `| ${r.days}日 | ${r.added}品 | ${r.counted}品 | ${r.realStoveLast ?? "—"}日 | ${pct(r.dailyStar5Share)}・${pct(r.hardStar5Share)} | ${r.breaks.join("・") || "なし"} |`,
    );
  }
  return out.join("\n");
}

/* ------------------------------------------------------------ CLI */

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const names = args.filter((a) => !a.startsWith("--"));
  /* 畑と肥料の試算（決定の記録 0060。`farm_sim.mjs`）。ほかの筋書きと別に回す */
  if (names.length === 1 && names[0] === "farm") {
    const F = await import("./farm_sim.mjs");
    const runs = Object.keys(F.FARM_MIXES).map((m) => F.farmRun(m));
    const hard = runs.flatMap((r) => F.judgeFarm(r).hard);
    console.log(json ? JSON.stringify(runs, null, 2) : F.farmMarkdown(runs));
    process.exit(hard.length ? 1 : 0);
  }
  const list2 = names.length ? names : Object.keys(SCENARIOS);
  let bad = 0;
  const all = [];
  const byName = {};
  for (const name of list2) {
    if (!SCENARIOS[name]) {
      console.error(`筋書きが無い: ${name}`);
      process.exit(2);
    }
    const s = summarize(simulate(name));
    all.push(s);
    byName[name] = s;
    if (s.violations.length) bad++;
    if (!json) console.log(toMarkdown(s) + "\n");
  }
  const t = tutorial();
  const m = measureDifficulty(byName);
  if (json) console.log(JSON.stringify(all, null, 2));
  else {
    console.log(
      `- 案内: 最初の料理（${t.starter}）まで ${t.firstDishSec}秒。はじめのジュエル ${t.given}（料理に ${t.cookJewels}・おつかいに ${t.errandJewels}・余り ${t.left}）\n`,
    );
    const mk = marketChecks();
    console.log(
      `- 市場: 買って作って売る儲け ${mk.margins.map((x) => `${x.slug} ${(x.margin * 100).toFixed(1)}%`).join("・")}\n` +
        `- 冒険: ${mk.errands.map((e) => `${e.tier} お礼で買える${e.buys}枚／持ち帰る${e.cards}枚`).join("・")}・1時間 冒険${Math.round(mk.errandHour)}／売り買い${Math.round(mk.tradeHour)}\n`,
    );
    if (m) console.log(difficultyMarkdown(judgeDifficulty(m)) + "\n\n" + premiseMarkdown(m) + "\n\n" + horizonMarkdown(horizonRows(m)));
  }
  process.exit(bad ? 1 : 0);
}
