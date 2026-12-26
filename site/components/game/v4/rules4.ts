/**
 * **「ゲームの仕様」のページ（`/me/game-rules`）の章立て・島民レベルの式・載せもれの見張り。**（V-X04-1。決定の記録 0132）
 *
 * - 表の中身は `rulesPage4.ts`、画面は `Rules4.tsx`
 * - 数は1つも持たない。K の値は正本 `tools/game/v4sim/k.mjs` の写し（`k4.gen.ts`）から読む
 * - **どの K の、どの欄を面のどこに出したかを `SHOWN4` に書く。** ここに無い K・無い欄は、面の終わりの
 *   「まだ表にしていない数」に出る（K を足しても、欄が増えても、黙って抜けない）
 *
 * 島民レベルの式はサーバー（`functions/src/game/v4/level.ts` の `needAt`・`levelFloor`・`levelCoins`）と同じ形で、
 * 自己テスト `functions/selftest/game_v4_pages_selftest.mjs` が、両方を Lv1〜60 で突き合わせる。
 */

import { K4, type K4Json, type K4Row } from "./k4.gen";

/** 章1つ（`ks` は、その章が受け持つ K の番号。控えはこの順に並べる） */
export type Rules4Chapter = { id: string; title: string; claim: string; ks: readonly string[] };

/** **章立て**（遊ぶ人が出会う順） */
export const RULES4_CHAPTERS: readonly Rules4Chapter[] = [
  {
    id: "level", title: "島民レベルとデイリー",
    claim: "島民レベルは、デイリーと物語でもらう経験値で上がります。上がるたびに、コインと新しい遊びが増えます。",
    ks: ["K-78", "K-02", "K-03", "K-05", "K-06", "K-07", "K-76"],
  },
  {
    id: "mastery", title: "趣味のレベルと星",
    claim: "どの趣味も、同じ表で上がります。レベルが上がると、出せる星の上限が上がります。",
    ks: ["K-51", "K-52", "K-53", "K-54", "K-55", "K-32", "K-38", "K-41"],
  },
  {
    id: "coop", title: "島クエスト",
    claim: "島のみんなの遊んだ回数を足して、名所が建ち、設備が増えます。",
    ks: ["K-60", "K-59", "K-85", "K-43", "K-70"],
  },
  {
    id: "gather", title: "採集とスタミナ",
    claim: "拾うのはタダ。揺する・掘る・食べる・撮るときに、スタミナを使います。",
    ks: ["K-08", "K-09", "K-10", "K-11", "K-74", "K-12", "K-13", "K-75", "K-14"],
  },
  {
    id: "travel", title: "旅歩き",
    claim: "行き先と乗り物を選ぶと、時間がたってから荷物が届きます。遠い乗り物ほど、多く持ち帰ります。",
    ks: ["K-21", "K-25", "K-22", "K-23", "K-24", "K-26", "K-83"],
  },
  {
    id: "cook", title: "料理",
    claim: "宿の中庭のコンロに材料を入れて、合図が出たら1回押します。火にかけたまま、島を歩けます。星は、料理のレベルで決まる確率で付きます。",
    ks: ["K-56", "K-68", "K-69", "K-71", "K-84", "K-80"],
  },
  {
    id: "gourmet", title: "美食家",
    claim: "料理の通りに現れる店や屋台を、店じまいの前に見つけます。レシピを持っていれば入れて、クイズの点で星が決まります。",
    ks: ["K-15", "K-37", "K-34", "K-35", "K-36"],
  },
  {
    id: "photo", title: "名所写真家",
    claim: "塔から、霧の中の影を1つ選んで撮ります。建って、物語を終えた名所が写ります。続けて撮り、いちばんよい1枚が残ります。",
    ks: ["K-16", "K-39", "K-40", "K-79"],
  },
  {
    id: "pet", title: "ペット",
    claim: "コインで迎えて、世話をすると仲よくなります。",
    ks: ["K-47", "K-48", "K-18", "K-49", "K-17", "K-50", "K-72"],
  },
  {
    id: "studio", title: "ショート編集所",
    claim: "食べたときの動画と、撮った写真を編集に出すと、コインになります。",
    ks: ["K-44", "K-45", "K-46", "K-42"],
  },
  {
    id: "shop", title: "お店・市場・アプリ",
    claim: "コインの使い道です。食材とアプリは売店、レシピ・行き先・店の料理はレシピ屋、ほかの人の品は市場で買えます。",
    ks: ["K-57", "K-33", "K-19", "K-20", "K-58"],
  },
  {
    id: "boost", title: "時間短縮（ジュエル・広告・付箋）",
    claim: "早められるのは、旅の荷物と編集だけです。",
    ks: ["K-65", "K-73"],
  },
  {
    id: "story", title: "物語とはじめの配りもの",
    claim: "物語は、島民レベルが上がると続きが開きます。はじめのうちは、手順ごとに経験値がもらえます。",
    ks: ["K-77", "K-82", "K-81", "K-66"],
  },
  {
    id: "ops", title: "運営の目安",
    claim: "遊ぶ人の画面には出ない、運営が見る線です。",
    ks: ["K-64", "K-63", "K-61", "K-62", "K-67"],
  },
];

/**
 * **面の表に出した K の欄。** `true` は値の全部（欄を持たない値と、行を値からそのまま並べる表）。
 * `keep` は、表に出さず控えにだけ置く欄と、その理由
 */
export const SHOWN4: Readonly<Record<string, true | readonly string[] | { keep: string }>> = {
  "K-02": ["base", "perLevel"], "K-03": ["travel", "cook", "choice", "remaining", "pet"], "K-05": true, "K-06": ["coins", "xp"],
  "K-07": ["types", "maxMin", "totalMaxMin", "dineMeets"], "K-08": ["pickSpots", "shakeSpots", "activeShare"], "K-09": ["pickMin", "shakeMin"],
  "K-10": ["perPick", "perShake", "pickKinds", "shakeKinds"], "K-11": true, "K-12": ["shake", "dine", "photo", "pick"],
  "K-13": ["secPerPoint"], "K-14": ["perIngredient", "starMult"], "K-15": ["slotMin", "lateRate", "phaseMin", "openMin", "soonMin", "litSec", "scentSec", "holdSec", "graceSec", "maxOpen", "gapSec", "shopRate"],
  "K-16": ["count", "recoverMin"], "K-17": ["max", "secPerPoint", "play", "trick"], "K-18": ["pet", "bath", "play", "trick", "walk"],
  "K-19": ["spelieve", "audioGuide", "nanitabeyo"], "K-20": ["spelieveRareMult", "audioGuideUses", "nanitabeyoUses"],
  "K-21": ["walk", "bus", "mini", "flix"], "K-22": ["items", "coins", "citySizeStep", "levelBonus"], "K-23": ["deck"],
  "K-24": ["walk", "bus", "mini", "flix"], "K-25": ["cities", "vehicles"], "K-26": ["walk", "bus", "mini", "flix"],
  "K-32": ["base", "perStar"], "K-33": ["byTier", "trip", "dish"], "K-34": ["questions", "choices", "correct", "secPerQuestion"],
  "K-35": ["perQuestion", "starAt"], "K-36": ["minStock", "avoidRecent"], "K-37": ["cards", "unlockLv", "stayPerLevelSec", "stayMaxSec"],
  "K-38": ["base", "perStar"], "K-39": ["weights", "newerWeightBonus", "unlockLvStep"],
  "K-40": ["cameraSpeed", "hitBase", "hitPerLevel", "starDist", "highPerLevel", "cameraSlowPerLevel"], "K-41": ["base", "perStar"],
  "K-42": true, "K-43": ["initial", "tiers", "need"], "K-44": ["baseMin", "cutPerLevel", "cutMax"], "K-45": ["base", "rarityMult"],
  "K-46": ["directShare"], "K-47": ["byOrder"], "K-48": ["atLevel"], "K-49": ["intimacy", "xp"], "K-50": ["base", "perLevel", "min"],
  "K-51": ["cum", "cap"], "K-52": ["capByLevel"], "K-53": true, "K-54": true, "K-55": true, "K-56": ["factor"],
  "K-57": ["buyback", "sale", "mediaDirect"], "K-58": ["tiers", "slots", "fee", "expiryHours"], "K-59": ["alpha"],
  "K-60": ["weights", "projects"],
  "K-61": { keep: "データを引っ越したときに1回だけ使った数" }, "K-62": { keep: "データを引っ越したときに1回だけ使った数" },
  "K-63": true, "K-64": ["idleMax", "idleMaxShort", "stretchMaxSec", "mediaWaitMaxSec", "editDoneMaxHours"],
  "K-65": ["adMin", "jewelMin", "adPerDay"], "K-66": ["recipe", "pick", "shake", "coins"],
  "K-67": { keep: "データを引っ越したときに1回だけ使った数" },
  "K-68": ["baseSec", "perSignalSec", "secByLevel", "signalsByLevel"], "K-69": ["baseSec", "widenLv2", "widenLv10"], "K-70": ["byTier"],
  "K-71": ["starDist", "highPerLevel"], "K-72": ["max", "lossPerHour", "perDish", "moodLine", "growthMult"], "K-73": ["perDay"],
  "K-74": ["perLevel", "maxBonus"], "K-75": ["secPerPoint"], "K-76": ["hourJst"], "K-77": true, "K-78": ["need", "growAfter", "cap"],
  "K-79": ["skillSdMs", "hitMax", "frame", "swing", "hitR", "jitter", "freezeMs", "netMs", "minRate", "far"],
  "K-80": ["holdMs", "earlyMs", "netMs"], "K-81": ["min"], "K-82": true, "K-83": ["min"],
  "K-84": ["signalSec", "againSec", "graceTimes", "treatEvery", "treatDishes"], "K-85": ["parallel", "like", "unit", "step"],
};

/** まだ表にしていない数（`key` が無ければ、K の全部） */
export type Loose4 = { id: string; what: string; key: string | null; value: K4Json };

/**
 * 面の表に出していない K と欄を集める（`SHOWN4` と突き合わせる）。
 * @param k K の写し
 * @return 並び（番号の順）
 */
export function loose4(k: Readonly<Record<string, K4Row>> = K4): Loose4[] {
  return Object.entries(k).flatMap(([id, row]): Loose4[] => {
    const s = SHOWN4[id];
    if (s === undefined) return [{ id, what: row.what, key: null, value: row.value }];
    if (s === true || !Array.isArray(s)) return [];
    const v = row.value;
    if (!v || typeof v !== "object" || Array.isArray(v)) return [{ id, what: row.what, key: null, value: v }];
    return Object.entries(v).filter(([key]) => !s.includes(key)).map(([key, value]) => ({ id, what: row.what, key, value }));
  });
}

/** 章に組んだ結果（章・そのほか・並べ損ね） */
export type Rules4Layout = {
  chapters: { ch: Rules4Chapter; rows: [string, K4Row][] }[];
  /** 章に載せていない K（番号の順） */
  rest: [string, K4Row][];
  /** 章に載せたのに写しに無い番号（外した K を章に残している） */
  ghosts: string[];
  /** 2つ以上の章に載せた番号 */
  twice: string[];
};

/**
 * 写しの K を章に組む。
 * @param k K の写し（既定は `k4.gen.ts`）
 * @param chapters 章立て
 * @return 章ごとの行と、そのほかと、並べ損ね
 */
export function layout4(k: Readonly<Record<string, K4Row>> = K4, chapters: readonly Rules4Chapter[] = RULES4_CHAPTERS): Rules4Layout {
  const seen = new Map<string, number>();
  for (const ch of chapters) for (const id of ch.ks) seen.set(id, (seen.get(id) ?? 0) + 1);
  return {
    chapters: chapters.map((ch) => ({ ch, rows: ch.ks.filter((id) => k[id]).map((id): [string, K4Row] => [id, k[id]]) })),
    rest: Object.keys(k).filter((id) => !seen.has(id)).map((id): [string, K4Row] => [id, k[id]]),
    ghosts: [...seen.keys()].filter((id) => !k[id]),
    twice: [...seen].filter(([, n]) => n > 1).map(([id]) => id),
  };
}

/* ------------------------------------------------------------ 島民レベルの式（level.ts と同じ形） */

type Need = { need: readonly number[]; growAfter: number; cap: number | null };
type Coin = { base: number; perLevel: number };
type Ks = Readonly<Record<string, K4Row>>;

const need78 = (k: Ks) => k["K-78"].value as unknown as Need;

/**
 * レベル `lv` から次のレベルに要る島民経験値（K-78。表の先は `growAfter` ずつ伸ばす）。
 * @param lv いまのレベル
 * @param k K の写し
 * @return 要る量
 */
export function needAt4(lv: number, k: Ks = K4): number {
  const { need, growAfter } = need78(k);
  const i = Math.max(0, Math.floor(lv) - 1);
  if (i < need.length) return need[i];
  return need[need.length - 1] + growAfter * (i - need.length + 1);
}

/**
 * そのレベルの頭の累計（レベル1は 0）。
 * @param lv レベル
 * @param k K の写し
 * @return 累計
 */
export function levelFloor4(lv: number, k: Ks = K4): number {
  let at = 0;
  for (let i = 1; i < lv; i++) at += needAt4(i, k);
  return at;
}

/**
 * レベル `lv` に上がったときのコイン（K-02）。
 * @param lv 上がった先のレベル
 * @param k K の写し
 * @return コイン
 */
export function levelCoins4(lv: number, k: Ks = K4): number {
  const { base, perLevel } = k["K-02"].value as unknown as Coin;
  return base + perLevel * lv;
}

/** 島民レベルの上限（K-78 の `cap`。null なら置かない） */
export const levelCap4 = (k: Ks = K4): number | null => {
  const cap = need78(k).cap;
  return typeof cap === "number" && cap >= 1 ? cap : null;
};
