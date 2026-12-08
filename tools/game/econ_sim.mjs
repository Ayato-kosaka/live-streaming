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
 *   常連（`REGULAR_MIX`。配信のチャットに章の4本に1本以上来る人の数）でも回し、前提として書き出す（`premiseMarkdown`）:
 *   条件の数は人数で割らない（画面に「この料理を何個」と出す数なので）。島の人が増えたら `REAL` を測り直して `QUEST` を直す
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
 *   冒険が素材を手に入れるいちばん安い道（お礼のコインで市場から買える素材 ＜ 持ち帰る素材。1時間あたりの値打ちも冒険が上）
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
 * `builds` はやり込む人: 追う料理の無い口で、いちばん建ちそうな予定地の国の料理を作る（画面の「あと◯皿」を見て）。
 * ほかの人は、追う料理の無い口で星の低い料理から作る（`IDLE_STAR`）。
 */
export const TYPES = {
  beginner: { label: "はじめて（3日でやめる）", checkins: [9 * 60, 13 * 60, 22 * 60], miss: 0.2, quitDay: 3 },
  casual: { label: "毎日2回だけ", checkins: [8 * 60, 21 * 60 + 30], miss: 0.15 },
  daily: { label: "毎日こまめ（5回）", checkins: [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60], miss: 0.1, builds: true },
  hardcore: { label: "30分おき（9〜23時）", checkins: every(9 * 60, 23 * 60, 30), miss: 0.05, builds: true },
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
  /** 毎週の増え: こまめの人の、週の終わりにこなしていない足された料理（品。いつも以内） */
  dailyBacklog: 2,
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
  "weekly-25": weeklyScenario("two", 12, REGULAR_MIX, "常連の島・"),
  "weekly-one-25": weeklyScenario("one", 26, REGULAR_MIX, "常連の島・"),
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
    listings: new Map(), // itemKey → [{id, seller, price, step, qty, t}]
    nextListing: 1,
    ledger: { starter: 0, errand: 0, recipes: 0, fees: 0 },
    drawn: {}, // 素材 → 引いた枚数（島の合計）
    used: {}, // 持ち物 → 料理に使った数
    made: {}, // 料理 → 受け取った皿数
    stoveDay: {}, // 開いた日
    plotDay: {},
    plotBase: {}, // 予定地 → 島に置かれたときの、条件ごとの数（口の `IslandState.base`。一度書いたら変えない）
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
 * 足す建物の条件の料理（1〜2品）。その国の料理のうち、いちばん安い1品（みんなが持っている）と、
 * いちばん新しく足された1品（その週の配信の料理）。国に1品しかなければ、その1品
 */
function plotDishes(dishes) {
  if (dishes.length <= 1) return [...dishes];
  const cheap = [...dishes].sort((a, b) => G.recipePrice(a) - G.recipePrice(b))[0];
  const fresh = dishes[dishes.length - 1];
  return cheap === fresh ? [cheap, dishes[dishes.length - 2]] : [cheap, fresh];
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
      seen: { videoId: "sim", date: "sim" },
      article: "/",
      memory: "sim",
      needs: G.questNeeds(plotDishes(pool), PLOT_TIERS[n % PLOT_TIERS.length]),
    });
    w.addedPlots[id] = day;
  }
  noteUnlocks(w, day);
}

function openStoves(w) {
  return G.STOVES.filter((s) => G.isOpen(s, w.cooks)).length;
}

/** 島の数え（口の `IslandState` の形。建設クエストの進みを読む） */
const tally = (w) => ({ cooks: w.cooks, errands: w.errands, base: w.plotBase });

/**
 * 島の開きのまとめ（口の `rollup` と同じ順）: はじめて見た建物の「置かれたときの数」を控えてから、
 * 開いたかを見る。建物は置かれてからの数（`G.questProgress`）、かまどは島の累計（`G.isOpen`）
 */
function noteUnlocks(w, day) {
  for (const p of G.PLOTS) if (w.plotBase[p.id] === undefined) w.plotBase[p.id] = G.questBase(p, w.cooks, w.errands);
  for (const s of G.STOVES) if (!(s.id in w.stoveDay) && G.isOpen(s, w.cooks)) w.stoveDay[s.id] = day;
  for (const p of G.PLOTS) if (!(p.id in w.plotDay) && G.isBuilt(p, tally(w))) w.plotDay[p.id] = day;
}

/* ------------------------------------------------------------ 遊ぶ人 */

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
    cooked: {},
    seen: new Set(),
    errand: null, // {tier, endsAt}
    stoves: [], // index → {slug, endsAt} | null
    drawn: 0,
    errands: 0,
    jewels: 0,
    lots: [], // ジュエルの束 [{n, exp}]（exp は消える日）
    started: false,
    adsDay: "",
    adsUsed: 0,
    grind: null,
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

function addJewels(p, n, day) {
  if (n <= 0) return;
  p.lots.push({ n, exp: day + G.SKIP.jewelDays });
  p.jewels += n;
}

/** 使うときは消える日の近いものから（G-53） */
function spendJewels(p, n) {
  p.lots.sort((a, b) => a.exp - b.exp);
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
    l.n = 0;
  }
  p.lots = p.lots.filter((l) => l.n > 0);
}

function canCook(p, r) {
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
    p.stats.errandCoins += haul.coins;
    p.stats.cards += haul.cards.length;
    p.errand = null;
  }
  for (let i = 0; i < p.stoves.length; i++) {
    const job = p.stoves[i];
    if (job && job.endsAt <= t) {
      give(p, G.dishKey(job.slug), 1);
      p.cooked[job.slug] = (p.cooked[job.slug] ?? 0) + 1;
      if (p.cooked[job.slug] === G.MASTERY_STEPS[CLEAR_STARS - 1]) p.stats.clear[job.slug] = day;
      p.seen.add(job.slug);
      w.cooks[job.slug] = (w.cooks[job.slug] ?? 0) + 1;
      w.made[job.slug] = (w.made[job.slug] ?? 0) + 1;
      p.stats.cooks += 1;
      p.stoves[i] = null;
    }
  }
  if (p.stats.catalogDay === null && G.GAME_RECIPES.every((r) => (p.cooked[r.slug] ?? 0) > 0)) {
    p.stats.catalogDay = day;
  }
  const top = G.MASTERY_STEPS[G.MASTERY_STEPS.length - 1];
  if (p.stats.star5Day === null && star5Done(w, p, day)) p.stats.star5Day = day;
  noteUnlocks(w, day);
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
function buy(w, p, key, want, maxStep) {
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
    const n = Math.min(want - got, x.qty, G.MARKET.maxBuy, Math.floor(p.coins / x.price));
    if (n <= 0) break;
    const total = n * x.price;
    const fee = G.marketFee(total);
    p.coins -= total;
    x.seller.coins += total - fee;
    w.ledger.fees += fee;
    x.seller.stats.sold += total - fee;
    p.stats.bought += total;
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

/** レシピを買う: レシピ屋に並んでいる（前の料理が星 `RECIPE_STARS_TO_UNLOCK`。`G.recipeUnlocked`）うちで、いちばん安いもの */
function buyRecipes(w, p, day) {
  for (;;) {
    const next = G.recipeOrder()
      .filter((slug) => !p.recipes.has(slug) && G.recipeUnlocked(slug, p.cooked))
      .map((slug) => ({ slug, price: G.recipePrice(slug) }))[0];
    if (!next || p.coins < next.price) return;
    p.coins -= next.price;
    w.ledger.recipes += next.price;
    p.recipes.add(next.slug);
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
 * 追う料理の無い口で、星1つの差を値打ちの差（料理のめやすは 34〜210）より重く見る重み。
 * 値打ちだけで選ぶと、全員が値打ちの高い数品ばかり作り、追い終わった国の料理がだれにも作られなくなる
 * （その国の予定地が建たない）。遊ぶ人は図鑑の星をそろえる、と置く
 */
const IDLE_STAR = 300;
/**
 * やり込む人（`builds`）が、追う料理の無い口で、めざす予定地の国の料理に足す重み。星の差（`IDLE_STAR` × 5）より重く、
 * 足された料理を追う重み（`CHASE`）より軽い（追う料理が先）
 */
const PLOT_FOCUS = 1600;
/** 足された料理を追う重み（毎週の増え。古く足したものから） */
const CHASE = 2500;
/** まだ作っていない料理（図鑑）の重み。いちばん先（追う料理よりも） */
const FIRST = 3000;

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
  const dishes = new Set();
  const tiers = new Set();
  best.x.needs.forEach((n, i) => {
    if (best.pr[i].now >= best.pr[i].goal) return;
    if (n.kind === "dish") dishes.add(n.slug);
    else tiers.add(n.tier);
  });
  return { dishes, tiers };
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
    if (n > 0 && starves(p, r, target)) continue;
    const mins = G.cookMinutes(r.slug, n);
    let s = G.dishValue(r.slug);
    if (!(n > 0)) s += FIRST; // まだ作っていない（図鑑）を先に
    if (p.grind === r.slug) s += 500;
    // 毎週の増え: 足された料理を、古く足したものから星 CLEAR_STARS まで
    else if (chasing(w) && r.slug in w.added && n < clearN) s += CHASE - w.addOrder[r.slug];
    // 全部の星5をめざす: いちばん作っていないものから（値打ちの差より、回数の差を重く見る）
    else if (w.sc.mastery === "balanced" && n < top) s += 2000 - n * 20;
    // 追うものが無い口: 星の低い料理から（図鑑の星をそろえる。同じ星なら値打ちの高いもの）。
    // やり込む人は、めざす予定地の国の料理を先に
    else s += (focus?.dishes.has(r.slug) ? PLOT_FOCUS : 0) - IDLE_STAR * G.masteryStars(n);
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
  const focus = p.T.builds && p.stoves.some((x, i) => i < open && !x) ? plotFocus(w) : null;
  for (let i = 0; i < open; i++) {
    if (p.stoves[i]) continue;
    const r = pickRecipe(w, p, gap, focus);
    if (!r) return;
    startCook(w, p, i, r, t);
  }
}

/**
 * 最初に島を開いた回（くらしを作った回）。はじめのジュエルを受け取り、案内の一周をする（G-86）:
 * 最初の料理を始めてジュエルですすめて受け取る → おつかいに出してジュエルですすめて受け取る。
 */
function firstVisit(w, p, t, day) {
  p.started = true;
  if (w.sc.noStarter) return;
  addJewels(p, G.SKIP.starterJewels, day);
  const starter = G.GAME_RECIPES.find((r) => r.starter);
  const open = openStoves(w);
  while (p.stoves.length < open) p.stoves.push(null);
  const before = p.stats.jewelsUsed;
  if (starter && !p.stoves[0] && canCook(p, starter)) {
    startCook(w, p, 0, starter, t);
    const cost = G.jewelsToFinish((p.stoves[0].endsAt - t) * MS);
    if (cost <= p.jewels) {
      spendJewels(p, cost);
      p.stoves[0].endsAt = t;
    }
    collect(w, p, t, day);
    /* 最初の料理が、案内のうちに（ジュエルで、待たずに）できたか */
    p.stats.tutorialCook = (p.cooked[starter.slug] ?? 0) > 0;
  }
  if (!p.errand) {
    const s = G.ERRAND_TIERS[0];
    p.errand = { tier: s.id, endsAt: t + s.minutes };
    const cost = G.jewelsToFinish(s.minutes * MS);
    if (cost <= p.jewels) {
      spendJewels(p, cost);
      p.errand.endsAt = t;
    }
    collect(w, p, t, day);
    /* 案内のおつかい（いちばん短い段）が、ジュエルで待たずに戻ったか */
    p.stats.tutorialErrand = p.errands > 0;
  }
  p.stats.tutorialJewels = p.stats.jewelsUsed - before;
}

/** 足りない素材を市場で買う（まだ作っていない料理と、きわめる1品のため） */
function shop(w, p) {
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
  }
  // 図鑑のために、まだ見たことのない料理を1皿ずつ（コインに余裕があるとき）
  if (p.coins > 400) {
    for (const r of G.GAME_RECIPES) {
      if (p.seen.has(r.slug)) continue;
      if (buy(w, p, G.dishKey(r.slug), 1, 2) > 0) p.seen.add(r.slug);
    }
  }
}

function sell(w, p, t) {
  const need = reserveOf(p);
  const grindR = p.grind ? G.findRecipe(p.grind) : null;
  const keys = Object.keys(p.bag).sort();
  for (const key of keys) {
    let keep = Math.ceil((need[key] ?? 1) * 1.5);
    if (grindR && key.startsWith("m:") && grindR.uses[key.slice(2)]) keep += 20;
    if (key.startsWith("d:")) keep = Math.max(1, need[key] ?? 0);
    const extra = (p.bag[key] ?? 0) - keep;
    if (extra >= 2) list(w, p, key, extra, 2, t);
  }
}

/**
 * おつかいの長さ: 次に開くまでに帰ってくる、いちばん長いもの。やり込む人は、めざす建物の条件に足りない長さがあれば、
 * 次に開くまでに帰ってくるうちで、その長さのいちばん長いものを選ぶ（画面の建設クエストを見て）
 */
function errandFor(gap, focus) {
  const fit = G.ERRAND_TIERS.filter((x) => x.minutes <= Math.max(gap, G.ERRAND_TIERS[0].minutes));
  const want = focus ? fit.filter((x) => focus.tiers.has(x.id)) : [];
  return want.length ? want[want.length - 1] : fit[fit.length - 1];
}

function startErrand(w, p, t, gap) {
  if (p.errand) return;
  const tier = errandFor(gap, p.T.builds ? plotFocus(w) : null);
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
  if (!p.started) firstVisit(w, p, t, day);
  tidy(w, p, t);
  collect(w, p, t, day);
  if (p.T.grind && !p.grind && p.recipes.size >= 4) {
    p.grind = [...p.recipes].sort((a, b) => G.dishValue(b) - G.dishValue(a))[0];
  }
  buyRecipes(w, p, day);
  shop(w, p);
  startCooks(w, p, t, gap);
  /* 広告を見る人・ジュエルを持っている人（投げ銭・はじめの余り）は時短を使う */
  if (p.T.ads || p.jewels > 0) {
    useSkips(w, p, t, day);
    startCooks(w, p, t, gap);
  }
  sell(w, p, t);
  startErrand(w, p, t, gap);
}

/* ------------------------------------------------------------ 回す */

export function simulate(name, seed) {
  const sc = SCENARIOS[name];
  if (!sc) throw new Error(`筋書きが無い: ${name}`);
  seed ??= sc.seed ?? 20261208;
  /* 毎週の増えは `G.GAME_RECIPES`・`G.PLOTS` に足すので、回し終わったら元の長さに戻す（ほかの筋書きに残さない） */
  const keep = { recipes: G.GAME_RECIPES.length, plots: G.PLOTS.length };
  try {
    return run(name, sc, seed);
  } finally {
    G.GAME_RECIPES.splice(keep.recipes);
    G.PLOTS.splice(keep.plots);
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
  /* 島を出した日のまとめ（はじめから在る予定地は、ここで「置かれたときの数」0 を控える） */
  noteUnlocks(w, 0);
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
    for (const e of events) {
      const before = e.p.coins;
      const soldBefore = e.p.stats.sold;
      checkin(w, e.p, e.t, day, e.gap);
      if (e.p.coins < 0 || e.p.jewels < 0) w.violations.push(`負の残高: ${e.p.id}`);
      for (const [k, v] of Object.entries(e.p.bag)) if (v < 0) w.violations.push(`負の持ち物: ${e.p.id} ${k}`);
      void before;
      void soldBefore;
    }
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
  const expect = w.ledger.starter + w.ledger.errand - w.ledger.recipes - w.ledger.fees;
  if (coins !== expect) w.violations.push(`コインがずれた: 手元 ${coins} / 帳簿 ${expect}`);

  const held = {};
  for (const p of players) for (const [k, v] of Object.entries(p.bag)) held[k] = (held[k] ?? 0) + v;
  for (const l of w.listings.values()) for (const x of l) held[w_keyOf(w, x)] = (held[w_keyOf(w, x)] ?? 0) + x.qty;
  for (const m of G.MATERIALS) {
    const k = G.materialKey(m.id);
    const expectM = (w.drawn[m.id] ?? 0) - (w.used[m.id] ?? 0);
    if ((held[k] ?? 0) !== expectM) w.violations.push(`素材がずれた: ${m.id} 手元 ${held[k] ?? 0} / 帳簿 ${expectM}`);
  }
  for (const r of G.GAME_RECIPES) {
    const k = G.dishKey(r.slug);
    const expectD = (w.made[r.slug] ?? 0) - (w.used[k] ?? 0);
    if ((held[k] ?? 0) !== expectD) w.violations.push(`料理がずれた: ${r.slug} 手元 ${held[k] ?? 0} / 帳簿 ${expectD}`);
  }

  // ジュエル: 付いた − 使った − 消えた = 手元（束の合計とも合う）
  for (const p of players) {
    const granted = (sc.noStarter || !p.started ? 0 : G.SKIP.starterJewels) + (p.stats.jewelsGranted ?? 0);
    const left = granted - p.stats.jewelsUsed - p.stats.jewelsExpired;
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
  const plotLags = addedPlots.map(([id, d0]) => (w.plotDay[id] ?? sc.days) - d0);
  const plotBacklog = [];
  for (let wk = 1; wk <= (sc.weekly?.weeks ?? 0) && addedPlots.length; wk++) {
    const end = 7 * wk + 6;
    plotBacklog.push(addedPlots.filter(([id, d0]) => d0 <= end && !(w.plotDay[id] <= end)).length);
  }
  /* 足した建物の条件の数（料理の皿数・おつかいの回数。いちばん少ないものと多いもの） */
  const addedNeeds = addedPlots.flatMap(([id]) => res.plots.find((x) => x.id === id).needs);
  /* 置いた日に建った予定地（置かれてからの数で数えていれば 0） */
  const plotsSameDay = addedPlots.filter(([id, d0]) => w.plotDay[id] === d0).length;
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
    plotLag: addedPlots.length ? median(plotLags) : null,
    plotLagMax: addedPlots.length ? Math.max(...plotLags) : null,
    plotMaxBacklog: addedPlots.length ? Math.max(0, ...plotBacklog) : null,
    plotsBuilt: addedPlots.filter(([id]) => id in w.plotDay).length,
    plotsSameDay,
    plotNeeds: addedPlots.length ? { min: Math.min(...addedNeeds), max: Math.max(...addedNeeds) } : null,
    horizons,
    rows,
  };
}

/* ------------------------------------------------------------ 難しさの物差し（G-67）の判定 */

/** 難しさの物差しに要る筋書き（`measureDifficulty` が読む） */
export const DIFFICULTY_SCENARIOS = [
  "tutorial",
  "weekly",
  "weekly-one",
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
      what: "市場: 冒険が素材を手に入れるいちばん安い道（お礼のコインで買える素材 ＜ 持ち帰る素材。1時間あたりの値打ちも冒険が上）",
      band: "どの長さでも、買える数 ＜ 持ち帰る数・冒険の1時間 ＞ 買って作って売る1時間（かまど1口）",
      got: `${M.errands.map((e) => `${e.tier} 買える${e.buys}／持ち帰る${e.cards}`).join("・")}・1時間 冒険${Math.round(M.errandHour)}／売り買い${Math.round(M.tradeHour)}`,
      ok: M.errands.every((e) => e.buys < e.cards) && M.errandHour > M.tradeHour,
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
    `- 市場の取引 ${s.trades} 回。コイン: はじめ ${s.ledger.starter} + お礼 ${s.ledger.errand} − レシピ ${s.ledger.recipes} − 手数料 ${s.ledger.fees}`,
  );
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
