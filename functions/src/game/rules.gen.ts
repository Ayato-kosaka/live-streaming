/* eslint-disable */
/**
 * **手で直さない。正本は site/content/game.ts**
 *
 * `functions/tools/gamerules.mjs --write` が、正本を1文字も変えずに写したもの。
 * ずれたら `functions/selftest/gamerules_selftest.mjs` が落ちる。
 * 数や計算を直すときは正本を直して、写し直す（ここを直しても次の写しで消える）。
 */

/**
 * **島のくらし（ゲーム）の決まりごと。正本はこのファイル1つ。**
 *
 * 画面（`site/`）はこれを直に読み、口（Functions）は機械で写した
 * `functions/src/game/rules.gen.ts` を読む（`node functions/tools/gamerules.mjs --write`）。
 * 写しは1方向で、ずれたら `functions/selftest/gamerules_selftest.mjs` が落ちる。
 * 経済の試算（`site/selftest/game_econ_sim.mjs`）も同じこのファイルを読む——
 * **数を3か所に書き写さない**ために、表と計算を1つのファイルに置く。
 *
 * 決めた理由・比べたもの・試算の結果は `docs/island-game.md`（仕様）と
 * `docs/adr/0047-island-game-v1.md`（決定の記録）。ここには「何が決まっているか」だけを書く。
 *
 * ## このファイルの約束
 *
 * - **import しない。** Functions へそのまま写すので、`@/…` も `./…` も持たない。
 *   料理の名前・国・配信は `content/recipes.ts` が正で、ここは slug で指すだけ。
 * - **消せる型だけ使う。** Node がそのまま読める（enum・namespace を使わない）。
 * - **乱数を持たない。** くじはすべて「種＋何枚目」から決まる（サーバーが種を持つ）。
 *   同じ入力なら、画面でもサーバーでも試算でも同じ答えになる。
 */

/* ------------------------------------------------------------------ 島 */

/**
 * いま遊びの定義が在る島（くらし・ジュエル・数え札の置き場の名前にも使う）。表紙の島は章（`chapters.ts`）の
 * 「いま」の島で、遊べるのは、その章に遊びの定義（`components/game/islands/`）が在るときだけ（決定の記録 0051 決定1）。
 * 章が移ったあとも前の章の島で遊べるようにするかは、まだ決めていない（#664 で聞く）。
 */
export const GAME_ISLAND = "balkans";

/**
 * **島の側の、出す日のスイッチ。** false のあいだ、遊び方の面（`/play`）は `robots: index: false` で、
 * 索引（sitemap・`/all`・`llms.txt`）に出さない。サーバーの側の関所は Functions の環境の変数 `GAME_OPEN`
 * （`docs/island-api.md`）。**出す日は2つを同時に倒す**（#1632 Q5）。
 */
export const GAME_PUBLIC = false;

/* ---------------------------------------------------------------- 素材 */

export type MaterialId =
  | "flour"
  | "rice"
  | "chicken"
  | "milk"
  | "veg"
  | "tomato"
  | "spice"
  | "olive"
  | "honey";

export type Material = {
  id: MaterialId;
  /** 画面に出す名前 */
  name: string;
  /** この1つにまとめた、配信で使った材料（説明の一行に出す） */
  holds: string;
  /** おつかいの山札（32枚）に入っている枚数。多いほど出やすく、めやすの値段は安い */
  cards: number;
};

/**
 * 素材は9種。配信で使った材料（ばらで52種）を、料理の手触りが残る最小の数にまとめた。
 * 山札の枚数は、13品の材料に出てくる回数にほぼ比例させてある（足りないものが出にくくならないように）。
 */
export const MATERIALS: readonly Material[] = [
  { id: "flour", name: "小麦粉", holds: "強力粉・薄力粉・パスタ・クスクス・イースト", cards: 5 },
  { id: "veg", name: "野菜", holds: "玉ねぎ・にんじん・じゃがいも・きのこ・豆・ねぎ・白菜", cards: 5 },
  { id: "spice", name: "スパイス", holds: "ニンニク・生姜・唐辛子・パプリカ・クミン・カレールー", cards: 5 },
  { id: "chicken", name: "鶏肉", holds: "鶏もも・手羽先", cards: 4 },
  { id: "olive", name: "オリーブ", holds: "オリーブの実・オリーブオイル", cards: 3 },
  { id: "milk", name: "ミルク", holds: "牛乳・チーズ・バター・ヨーグルト・たまご", cards: 3 },
  { id: "tomato", name: "トマト", holds: "トマト・トマト缶・トマトペースト", cards: 3 },
  { id: "honey", name: "はちみつ", holds: "はちみつ・砂糖・チョコ・レーズン・くるみ", cards: 2 },
  { id: "rice", name: "お米", holds: "お米", cards: 2 },
];

/** 山札1周の枚数 */
export const DECK_SIZE = MATERIALS.reduce((n, m) => n + m.cards, 0);

/* ---------------------------------------------------------------- 料理 */

export type GameRecipe = {
  /** `content/recipes.ts` の slug。名前・国・配信はそちらから引く */
  slug: string;
  /** ふつうの調理時間（分）。熟練で縮む */
  minutes: number;
  /** 使う素材 */
  uses: Partial<Record<MaterialId, number>>;
  /** 使う料理（パンを添える、など）。slug → 皿数 */
  dishes?: Readonly<Record<string, number>>;
  /** 最初から持っている（レシピ屋で買わない）1品 */
  starter?: boolean;
};

/**
 * バルカン章の配信で、あやとが実際に作った料理（根拠は `content/recipes.ts` の `streams`）。
 * 並びは作った日の順。材料は配信で使ったものを素材にまとめた（`docs/island-game.md` の表）。
 */
export const GAME_RECIPES: readonly GameRecipe[] = [
  { slug: "assassins-pasta", minutes: 15, uses: { flour: 1, tomato: 2, spice: 1, olive: 1 } },
  { slug: "choco-cheesecake", minutes: 60, uses: { milk: 2, honey: 2 } },
  { slug: "chicken-cream-stew", minutes: 90, uses: { chicken: 1, veg: 2, milk: 1, flour: 1 } },
  { slug: "cheese-olive-focaccia", minutes: 45, uses: { flour: 2, olive: 1, milk: 1 } },
  { slug: "olive-margherita", minutes: 30, uses: { flour: 1, tomato: 1, milk: 1, olive: 1, spice: 1 } },
  { slug: "hottarakashi-bread", minutes: 20, uses: { flour: 2 }, starter: true },
  {
    slug: "ajillo",
    minutes: 25,
    uses: { olive: 2, chicken: 1, veg: 1, spice: 1 },
    dishes: { "hottarakashi-bread": 1 },
  },
  { slug: "raisin-walnut-bread", minutes: 40, uses: { flour: 2, honey: 1 } },
  { slug: "tavce-gravce", minutes: 120, uses: { veg: 2, tomato: 1, spice: 2 } },
  { slug: "biryani", minutes: 180, uses: { rice: 2, chicken: 1, spice: 2, milk: 1, veg: 1 } },
  {
    slug: "chicken-couscous",
    minutes: 90,
    uses: { flour: 1, chicken: 1, veg: 2, tomato: 1, spice: 1, olive: 1 },
  },
  { slug: "chicken-sukiyaki", minutes: 60, uses: { chicken: 2, veg: 2, honey: 1, rice: 1 } },
  { slug: "chicken-curry", minutes: 120, uses: { chicken: 1, veg: 1, spice: 2, rice: 1, honey: 1 } },
];

/* ------------------------------------------------------------ 値段の基準 */

/** 素材1枚の平均のめやす（コイン）。ほかの値段はすべてここから機械で出る */
export const CARD_VALUE = 20;
/** 調理1分ぶんの手間のめやす（コイン） */
export const COOK_MINUTE_VALUE = 0.3;
/** レシピの値段 = 料理のめやす × これ（10 コイン単位に丸める） */
export const RECIPE_PRICE_FACTOR = 3;

/**
 * 素材のめやすの値段。出にくいものほど高い（山札の枚数に反比例）。
 * 9種のどれも「山札1周ぶんの値打ち」が同じになる——どれかだけ得、を作らない。
 */
export function materialValue(id: MaterialId): number {
  const m = MATERIALS.find((x) => x.id === id);
  if (!m) throw new Error(`素材が無い: ${id}`);
  return Math.round((CARD_VALUE * DECK_SIZE) / (MATERIALS.length * m.cards));
}

export function findRecipe(slug: string): GameRecipe | undefined {
  return GAME_RECIPES.find((r) => r.slug === slug);
}

/** 料理のめやすの値段 = 素材 + 使う料理 + ふつうの調理時間の手間。熟練しても変わらない */
export function dishValue(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  let v = 0;
  for (const [id, n] of Object.entries(r.uses)) v += materialValue(id as MaterialId) * (n ?? 0);
  for (const [d, n] of Object.entries(r.dishes ?? {})) v += dishValue(d) * n;
  v += r.minutes * COOK_MINUTE_VALUE;
  return Math.round(v);
}

/** レシピ屋の値段。最初の1品は 0 */
export function recipePrice(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  if (r.starter) return 0;
  return Math.round((dishValue(slug) * RECIPE_PRICE_FACTOR) / 10) * 10;
}

/* ------------------------------------------------------------- 持ち物の名前 */

/** 袋の中身の鍵。素材は `m:<id>`、料理は `d:<slug>` */
export type ItemKey = string;
export const materialKey = (id: MaterialId): ItemKey => `m:${id}`;
export const dishKey = (slug: string): ItemKey => `d:${slug}`;

export function isItemKey(key: string): boolean {
  if (key.startsWith("m:")) return MATERIALS.some((m) => `m:${m.id}` === key);
  if (key.startsWith("d:")) return GAME_RECIPES.some((r) => `d:${r.slug}` === key);
  return false;
}

/** 持ち物1つのめやすの値段 */
export function itemValue(key: ItemKey): number {
  if (key.startsWith("m:")) return materialValue(key.slice(2) as MaterialId);
  if (key.startsWith("d:")) return dishValue(key.slice(2));
  throw new Error(`持ち物ではない: ${key}`);
}

/* ------------------------------------------------------------- くじ（種つき） */

/** 32bit の種から 0 以上 1 未満を順に出す（mulberry32）。同じ種なら同じ列 */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 1周ぶんの山札（並べ替え済み）。周ごとに並びが変わる */
function deckCycle(seed: number, cycle: number): MaterialId[] {
  const cards: MaterialId[] = [];
  for (const m of MATERIALS) for (let i = 0; i < m.cards; i++) cards.push(m.id);
  const r = rng((seed ^ Math.imul(cycle + 1, 0x9e3779b1)) >>> 0);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

/**
 * 山札の `index` 枚目。**引くたびにまったくの運ではなく、山札から順にめくる**
 * （どの素材も 32 枚ごとに必ず決まった枚数が出る。欲しいものが何日も出ない、が起きない）。
 */
export function cardAt(seed: number, index: number): MaterialId {
  const cycle = Math.floor(index / DECK_SIZE);
  return deckCycle(seed, cycle)[index - cycle * DECK_SIZE];
}

/* ------------------------------------------------------------ おつかい */

export type ErrandTier = {
  id: "s" | "m" | "l";
  /** 行き先の言いかた（選ぶのは長さだけ。行き先は選ばない） */
  name: string;
  minutes: number;
  /** 持ち帰る素材の枚数 */
  cards: number;
  /** お礼のコイン（この幅で、種から決まる） */
  coins: readonly [number, number];
};

/**
 * 小鳥のおつかい。**同時に1つ。** 自分のキャラはそのあいだも島を歩ける。
 * 長いほど1回で多く持ち帰るが、1時間あたりは短いほうが多い（こまめに見る人が少し得、
 * 1日2回しか開かない人も置いていかれない——`docs/island-game.md` の試算）。
 */
export const ERRAND_TIERS: readonly ErrandTier[] = [
  { id: "s", name: "ちかくの市場", minutes: 15, cards: 2, coins: [8, 12] },
  { id: "m", name: "となりの町", minutes: 120, cards: 9, coins: [40, 50] },
  { id: "l", name: "とおくの国", minutes: 480, cards: 22, coins: [100, 120] },
];

export function findErrand(id: string): ErrandTier | undefined {
  return ERRAND_TIERS.find((t) => t.id === id);
}

export type ErrandHaul = { cards: MaterialId[]; coins: number };

/**
 * おつかいの持ち帰り。`drawn` はこれまでに引いた枚数、`count` はこれまでのおつかいの回数。
 * どちらもサーバーが持ち、受け取ったときに進める（同じ回を2度受け取れない）。
 */
export function errandHaul(seed: number, drawn: number, count: number, tierId: string): ErrandHaul {
  const t = findErrand(tierId);
  if (!t) throw new Error(`おつかいが無い: ${tierId}`);
  const cards: MaterialId[] = [];
  for (let i = 0; i < t.cards; i++) cards.push(cardAt(seed, drawn + i));
  const r = rng((seed ^ Math.imul(count + 1, 0x85ebca6b)) >>> 0);
  const [lo, hi] = t.coins;
  return { cards, coins: lo + Math.floor(r() * (hi - lo + 1)) };
}

/* ------------------------------------------------------------- 熟練 */

/**
 * 何回作ったら星がいくつか。1回作れば星1（＝自分で作れた）。
 * 星3（10回）は、配信で増えた料理を「こなした」めやすで、こまめに遊ぶ人なら足された週のうちに届く。
 * 星5（31回）はいちばん難しいもの: 料理が毎週増える島で、全部の料理（測る日の28日より前に出たもの）を星5にするのは、
 * 1つの章（約120日）のうちに 30分おきに遊ぶ人の一部だけ（こまめな人は届かない。G-67）。
 * 星5の回数は、はちみつ・お米（山札に2枚ずつ）の引きで決まる境目にあり、1つ動かすと届く人の割合が大きく変わる
 */
export const MASTERY_STEPS: readonly number[] = [1, 4, 10, 20, 31];
/** 星ごとの調理時間の縮み（割合）。**上限は 0.2。** 材料の数は減らない・できる皿は増えない */
export const MASTERY_SPEEDUP: readonly number[] = [0, 0, 0.05, 0.1, 0.15, 0.2];

export function masteryStars(cooked: number): number {
  let s = 0;
  for (const step of MASTERY_STEPS) if (cooked >= step) s++;
  return s;
}

/** これまでに `cooked` 回作った人が、次に作るときの調理時間（分。切り上げ） */
export function cookMinutes(slug: string, cooked: number): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  return Math.ceil(r.minutes * (1 - MASTERY_SPEEDUP[masteryStars(cooked)]));
}

/* --------------------------------------------------------- みんなで開くもの */

/** 島ぜんぶで数えるもの。受け取った料理だけを数える（始めただけ・取り消しは数えない） */
export type IslandMetric =
  | { kind: "cooks" }
  | { kind: "cooks-of"; slugs: readonly string[] };

export type Unlock = {
  id: string;
  /** 画面に出す名前 */
  name: string;
  /** 開く条件。`null` は最初から開いている */
  goal: { metric: IslandMetric; count: number } | null;
};

/**
 * **いちばん難しいかまど・予定地の皿数**（島ぜんぶの受け取った料理）。ほんの数人しか届かない（G-67）:
 * 40人の島では章1つぶん（約120日）のうちに届かず、300人の島なら届く（`tools/game/econ_sim.mjs` の帯）。
 * 最後のかまどは島の累計で、最後の予定地は**島に置かれてからの数**で数える（G-35）。
 */
export const LAST_COOKS = 50_000;

/**
 * かまど。**島に8口まで、置き場は運営が決める。** 開いたかどうかだけを島で共有し、
 * 使うのは一人ひとり別（2口開けば、誰でも自分の2口を使える。ほかの人が使っていても空いている）。
 * 2口目は1人でもすぐ（案内のあと数皿）、そこから1口ごとに約4.6倍ずつ遠く、最後の1口は `LAST_COOKS`。
 */
export const STOVES: readonly Unlock[] = [
  { id: "stove-1", name: "パンがま", goal: null },
  { id: "stove-2", name: "サチの鉄ぶた", goal: { metric: { kind: "cooks" }, count: 5 } },
  { id: "stove-3", name: "土鍋のかまど", goal: { metric: { kind: "cooks" }, count: 25 } },
  { id: "stove-4", name: "パプリカ焼き台", goal: { metric: { kind: "cooks" }, count: 110 } },
  { id: "stove-5", name: "炭火のグリル", goal: { metric: { kind: "cooks" }, count: 500 } },
  { id: "stove-6", name: "砂のコーヒー台", goal: { metric: { kind: "cooks" }, count: 2300 } },
  { id: "stove-7", name: "大鍋", goal: { metric: { kind: "cooks" }, count: 10_500 } },
  { id: "stove-8", name: "シロップの銅鍋", goal: { metric: { kind: "cooks" }, count: LAST_COOKS } },
];

export type Plot = Unlock & {
  /** どの国で見たか（`countries.ts` の slug） */
  country: string;
  /** 見た配信（videoId）と日付。**実際に見た根拠が無いものは置かない** */
  seen: { videoId: string; date: string };
  /**
   * 建ったあとに読める道（島の中の道。`site/app` に面が在ること）。**その建物を書いた記事、
   * 無ければその街・国の案内**（G-35）。みんなで建てるほど、旅の記事への入口が増える（0051 決定8）。
   * 記事も案内も無い建物は置かない
   */
  article: string;
};

/** 国の料理で建つ予定地の、その国の料理1品あたりの皿数 */
export const PLOT_PER_DISH = 100;
/** 予定地の皿数の下限（料理の少ない国。1品だけの国でも、置いた日のうちに建たない） */
export const PLOT_MIN = 700;
/** 予定地の皿数の上限（料理の多い国。1国だけの章で料理が増え続けても、毎週足す予定地に届く） */
export const PLOT_MAX = 2200;

/**
 * 予定地の条件の決まり（G-35・G-67）。**皿数を1つずつ手で決めない。** その国の料理（`slugs`。その国で作った
 * 料理の全部）を、**島に置かれてから**みんなで「1品あたり `PLOT_PER_DISH` 皿」作ると建つ。皿数は
 * `PLOT_MIN`〜`PLOT_MAX` に挟む。同じ国の何番目でも同じ式（倍にしない）。配信で毎週足す予定地も、この式で決める
 * （試算の「毎週の増え」も同じ式を通す）。その国の料理が増えると、まだ建っていない予定地の皿数も上限まで上がる。
 * 国を問わない最後の1つだけは、島ぜんぶの料理で `LAST_COOKS`（これも置かれてからの数）。
 */
export function plotGoal(slugs: readonly string[]): { metric: IslandMetric; count: number } {
  return {
    metric: { kind: "cooks-of", slugs },
    count: Math.min(PLOT_MAX, Math.max(PLOT_MIN, PLOT_PER_DISH * slugs.length)),
  };
}

const NORTH_MACEDONIA = [
  "chicken-cream-stew",
  "cheese-olive-focaccia",
  "olive-margherita",
  "hottarakashi-bread",
  "ajillo",
  "raisin-walnut-bread",
  "tavce-gravce",
];
const ALBANIA = ["assassins-pasta", "choco-cheesecake"];
const BULGARIA = ["biryani"];
const ROMANIA = ["chicken-couscous", "chicken-sukiyaki", "chicken-curry"];

/**
 * 建物の予定地。**旅で実際に見た建物だけ**を、運営がここに1行足して出す。
 * その国で作った料理を、島に置かれてから島のみんなで作ると建つ。名前は「〜をまねた」島の建物で、実物の写しではない。
 * 条件の国の料理（下の表）は、その国で作った料理の全部（`recipes.ts` の国。料理を足したら、ここにも足す）。
 * **最後の1つ（島ぜんぶの料理で `LAST_COOKS`）は島に1つだけ。** いちばん難しい共同の目標はこれ1つ（G-67）。
 * 並びは画面の並び（国の予定地 → 最後の1つ）。島の上の置き場は `seen.date` の順（`layout.ts`）。
 */
export const PLOTS: readonly Plot[] = [
  {
    id: "stone-bridge",
    name: "石の橋",
    country: "north-macedonia",
    seen: { videoId: "NY9pzYrA-5o", date: "2026-10-12" },
    goal: plotGoal(NORTH_MACEDONIA),
    /* 橋そのものの記事は無い。スコピエの案内に「石橋（カメン・モスト）」の項がある */
    article: "/travel/north-macedonia/skopje",
  },
  {
    id: "white-stairs",
    name: "白い大階段",
    country: "albania",
    seen: { videoId: "hK0SwIeAxg0", date: "2026-10-03" },
    goal: plotGoal(ALBANIA),
    /* 同じ日（10-03）の記事。最後の節が大階段の上 */
    article: "/travel/albania/tirana/walk",
  },
  {
    id: "mineral-baths",
    name: "黄色い湯の館",
    country: "bulgaria",
    seen: { videoId: "2EKBYEnv850", date: "2026-11-16" },
    goal: plotGoal(BULGARIA),
    /* 同じ日（11-16）の記事。中央鉱泉浴場のそばの温泉の蛇口 */
    article: "/travel/bulgaria/sofia/hotspring",
  },
  {
    id: "ferris-wheel",
    name: "観覧車",
    country: "romania",
    seen: { videoId: "AaHIlPiYMdI", date: "2026-11-29" },
    goal: plotGoal(ROMANIA),
    /* 同じ日（11-29）の記事。乗った観覧車 */
    article: "/travel/romania/bucharest/nightlife",
  },
  {
    id: "hill-fortress",
    name: "丘の城壁",
    country: "north-macedonia",
    seen: { videoId: "TDArug_te90", date: "2026-10-18" },
    goal: plotGoal(NORTH_MACEDONIA),
    /* 同じ日（10-18）の記事 */
    article: "/travel/north-macedonia/skopje/kale",
  },
  {
    /* ブカレストの光あふれる本屋（カルトゥレシュティ・カルセル。あやとの「やりたいこと」の1つ）。
       もとはレシピ屋の見た目だったが、名所に似せた建物は予定地でだけ建てる（0051 決定8） */
    id: "light-bookstore",
    name: "光の本屋",
    country: "romania",
    seen: { videoId: "YLda-SgcF6k", date: "2026-11-25" },
    goal: plotGoal(ROMANIA),
    /* 本屋の記事は無い。ブカレストの案内に「光あふれる本屋さんに行きたい！」の項がある */
    article: "/travel/romania/bucharest",
  },
  {
    /* 最後の1つ。国を問わず、島ぜんぶの料理で、置かれてから `LAST_COOKS` 皿で建つ（いちばん難しいもの。G-67）。
       見たのは 11-17 の昼、0:14 ごろに外から撮った（議事録の節「劇場とクリスマスマーケット（昼）」・研究の記録 5-4）。
       記事（ソフィアの案内の項）と建った絵が在り、教会でも「スコピエ2014」でも期間だけの催しでもない */
    id: "column-theatre",
    name: "柱の劇場",
    country: "bulgaria",
    seen: { videoId: "aGOz5otlEs8", date: "2026-11-17" },
    goal: { metric: { kind: "cooks" }, count: LAST_COOKS },
    /* 劇場の記事は無い。ソフィアの案内に「イヴァン・ヴァゾフ国立劇場と市庭園」の項がある */
    article: "/travel/bulgaria/sofia",
  },
];

/** 島の数え（受け取った料理の数）から、その条件をいくつ満たしたか（島の累計） */
export function metricCount(metric: IslandMetric, cooks: Readonly<Record<string, number>>): number {
  if (metric.kind === "cooks") return Object.values(cooks).reduce((a, b) => a + b, 0);
  return metric.slugs.reduce((a, s) => a + (cooks[s] ?? 0), 0);
}

/** 予定地か（条件を「島に置かれてからの数」で数えるもの。G-35）。かまどは島の累計 */
export function isPlot(u: Unlock): u is Plot {
  return "country" in u;
}

/**
 * 条件に向けて数えた数。**かまどは島の累計。予定地は島に置かれてからの数**（いまの数 − 置かれたときの数
 * `base[id]`。G-35）: もう作られている国の建物を足しても、置いた日に建たない。
 * `base` は口が、はじめてその予定地を見たまとめで書き、二度と変えない（`IslandState.base`）。
 * `base` を渡したのに、その予定地が載っていなければ、まだ置かれていない（0）。
 * `base` を省くのは、置かれた時を持たない見本の画面だけ（島の累計で数える）。口と試算は必ず渡す。
 */
export function progressOf(
  u: Unlock,
  cooks: Readonly<Record<string, number>>,
  base?: Readonly<Record<string, number>>,
): number {
  if (!u.goal) return 0;
  const now = metricCount(u.goal.metric, cooks);
  if (!base || !isPlot(u)) return now;
  const from = base[u.id];
  return from === undefined ? 0 : Math.max(0, now - from);
}

export function isOpen(
  u: Unlock,
  cooks: Readonly<Record<string, number>>,
  base?: Readonly<Record<string, number>>,
): boolean {
  return u.goal === null || progressOf(u, cooks, base) >= u.goal.count;
}

/* ---------------------------------------------------------------- 市場 */

/**
 * 市場（みんなの売り台）。**相手を選ばない・名前を出さない・言葉を書けない。**
 * 値段は「めやす」から決まった段のどれかしか付けられない。買う人は、その段までで
 * いちばん安く・いちばん早く出されたものから順に買う。
 */
export const MARKET = {
  /** 値段の段（めやすに掛ける） */
  steps: [0.8, 0.9, 1, 1.1, 1.25] as readonly number[],
  /** 売れたときに引く手数料（割合。切り捨て、最低1コイン）。島から消えるコイン */
  fee: 0.1,
  /** 1人が同時に出せる数 */
  maxListings: 5,
  /**
   * 1人が受け取らずに持てる出品の数（売り中・売れ残り・売り上げの残っているもの）。
   * 超えたら、先に受け取ってから出す。口が1人の出品を1回で全部読めるようにする上限
   */
  maxUnclaimed: 20,
  /** 1回に出せる個数は、この中から選ぶ（自由な数を言葉の代わりに使わせない） */
  lots: [1, 3, 5, 10] as readonly number[],
  /** 1回に出せる個数の上限（`lots` のいちばん大きいもの） */
  maxQty: 10,
  /** 出したものが売れずに戻るまで（時間） */
  hours: 72,
  /** 1回に買える個数 */
  maxBuy: 10,
};

/** 値段の段ごとの1個の値段（コイン）。めやすが小さくても段は重ならない */
export function priceSteps(key: ItemKey): number[] {
  const v = itemValue(key);
  const out: number[] = [];
  for (const k of MARKET.steps) {
    const p = Math.max(1, Math.round(v * k));
    out.push(out.length && p <= out[out.length - 1] ? out[out.length - 1] + 1 : p);
  }
  return out;
}

export function marketFee(total: number): number {
  return Math.max(1, Math.floor(total * MARKET.fee));
}

/* ---------------------------------------------------------------- 時短 */

/**
 * 時短は1つの仕組み。**残り時間を何分すすめるか**だけを扱い、
 * どこから来たか（ジュエル・広告）で計算を変えない。案内（チュートリアル）の時短も、
 * はじめに配るジュエルで行う（別の出どころを持たない。0051 決定5）。
 */
export const SKIP = {
  /** ジュエル1つで進む分 */
  jewelMinutes: 30,
  /** 広告1回で進む分 */
  adMinutes: 30,
  /** 広告で進められる回数（1日。日付は日本時間の朝4時で変わる） */
  adPerDay: 4,
  /** 広告の券を出してから、時短に使えるまでの最短（ミリ秒）。見ずに押しただけでは進まない */
  adMinMs: 15_000,
  /** ジュエルの期限（付いた日から。延びない） */
  jewelDays: 180,
  /**
   * はじめに配るジュエル（ログインして最初にくらしを作ったときに1度だけ。出どころは「はじめ」）。
   * 案内（チュートリアル）の時短はこれで行う（0051 決定5）。数は試算で決めた（G-67）: 案内に2つ
   * （最初の料理・最初のおつかい）、残り3つは自分で押してみる分（おつかい・料理を1回ずつと予備1つ）。
   * 余りで進む素材は、毎日2回の人の1日の素材の半分より少ない
   */
  starterJewels: 5,
};

/**
 * 投げ銭1回で付くジュエル（¥100 ごとに1つ。**上限なし**。0051 決定4）。
 * ¥100 未満の端数は付かない。数でない額は 0。
 */
export function jewelsForTip(amountJpy: number): number {
  if (!Number.isFinite(amountJpy) || amountJpy < 100) return 0;
  return Math.floor(amountJpy / 100);
}

/** 残り `remainingMs` をジュエルで終わらせるのに要る数（30分ごとに1つ。切り上げ） */
export function jewelsToFinish(remainingMs: number): number {
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / (SKIP.jewelMinutes * 60_000));
}

/** 広告の回数の日付（日本時間の朝4時で変わる）。`YYYY-MM-DD` */
export function adDay(nowMs: number): string {
  const d = new Date(nowMs + 9 * 3600_000 - 4 * 3600_000);
  return d.toISOString().slice(0, 10);
}

/* ------------------------------------------------------------ はじめての人 */

/** はじめて遊ぶ人に渡すもの。最初の1品を作れるだけの小麦粉と、少しのコイン */
export const STARTER = {
  coins: 50,
  bag: { "m:flour": 4 } as Readonly<Record<ItemKey, number>>,
};

/* ------------------------------------------------------------ 口の形（画面と口で共有） */

/**
 * 口は `/island-api/game/*`（`docs/island-game.md` 10章、`docs/island-api.md`）。
 * 画面と口はここの型を両方読む。**結果（持ち帰り・皿・値段）は口が決め、画面は送らない**（G-90）。
 */

/** 進んでいる用事。時刻は epoch ms（サーバーの時計） */
export type Job = { startedAt: number; endsAt: number };
export type ErrandJob = Job & { tier: ErrandTier["id"] };
export type CookJob = Job & { slug: string };

/** 持たせている料理と、その位置（キャラクターの絵の枠に対する割合）と大きさ */
export type Wear = { dish: string | null; x: number; y: number; s: number };
/** 持たせる位置と大きさの幅（G-27。本人が決める） */
export const WEAR_RANGE = { x: [0, 1], y: [0, 1], s: [0.15, 0.6] } as const;
export const WEAR_DEFAULT: Wear = { dish: null, x: 0.72, y: 0.58, s: 0.32 };

export type Listing = {
  id: string;
  key: ItemKey;
  price: number;
  step: number;
  /** 出した数・残り・売れた数 */
  qty: number;
  left: number;
  sold: number;
  /** まだ受け取っていない売り上げ（手数料を引いたあと） */
  proceeds: number;
  createdAt: number;
  expiresAt: number;
  status: "open" | "done" | "cancelled";
};

/** `GET /island-api/game/me` の答え。はじめての人は、この口が `STARTER` で作る */
export type Me = {
  island: string;
  coins: number;
  bag: Record<ItemKey, number>;
  recipes: string[];
  /** 図鑑の「持っている」以上（レシピを買った・料理を手に入れた） */
  seen: string[];
  /** 図鑑の「作った」と熟練。slug → 受け取った皿数 */
  cooked: Record<string, number>;
  errand: ErrandJob | null;
  /** 開いているかまどだけ。id → 用事（空なら null） */
  stoves: Record<string, CookJob | null>;
  wear: Wear;
  jewels: { n: number; nextExpiry: number | null; debt: number };
  ads: { left: number; perDay: number; enabled: boolean };
  /**
   * 案内（G-86）が、まだその段を出すか。**その用事をまだ一度も受け取っていなければ true**
   * （調理は `cook.collect`、おつかいは `errand.collect` を一度通すと false）。
   * 時短の出どころではない（時短は、はじめに配るジュエルで行う。0051 決定5）
   */
  tutorial: { cook: boolean; errand: boolean };
  listings: Listing[];
  /**
   * 描いたキャラクターを持つ人か（G-28。0051 決定2）。**`GET /game/me` だけが付ける**
   * （引くのに1回読むので、ほかの答えには付けない）。持たせる板・案内の「持たせる」段は
   * これで出し分ける。口が `wear` を断るのと、同じ引き当て（`wardrobe.ts` の `hasCharacter`）
   */
  character?: boolean;
  now: number;
  rev: number;
};

/** `GET /island-api/game/island` の答え（ログイン不要・CDN に置く） */
export type IslandState = {
  island: string;
  /** 受け取った料理の数（島ぜんぶ） */
  cooks: Record<string, number>;
  /** 開いたかまど・建った予定地 → 開いた時刻 */
  open: Record<string, number>;
  /**
   * 予定地 → 島に置かれたときの、その条件の数（`metricCount`）。予定地の進みは「いま − これ」（`progressOf`。G-35）。
   * はじめてその予定地を見たまとめで書き、二度と変えない。かまどは載らない（島の累計で数える）。
   * 口（`/game/island`）は必ず返す。省けるのは、置かれた時を持たない見本の画面（`components/game/mock.ts`）だけ
   */
  base?: Record<string, number>;
  at: number;
};

/** `GET /island-api/game/market` の答え。品 → 段ごとの残りの数（名前は出さない） */
export type MarketBoard = { board: Record<ItemKey, { step: number; price: number; qty: number }[]>; at: number };

/** `POST /island-api/game/act` に送るもの。`op` は画面が付ける操作の番号（同じ操作の2度目を見分ける） */
export type Act =
  | { op: string; type: "errand.start"; tier: ErrandTier["id"] }
  | { op: string; type: "errand.collect" }
  | { op: string; type: "cook.start"; stove: string; slug: string }
  | { op: string; type: "cook.collect"; stove: string }
  | { op: string; type: "recipe.buy"; slug: string }
  | { op: string; type: "skip"; job: "errand" | string; source: "jewel" | "ad"; ticket?: string }
  | { op: string; type: "ad.ticket" }
  | { op: string; type: "wear"; wear: Wear };

/** `POST /island-api/game/market` に送るもの */
export type MarketAct =
  | { op: string; type: "list"; key: ItemKey; lot: number; step: number }
  | { op: string; type: "cancel"; id: string }
  | { op: string; type: "buy"; key: ItemKey; qty: number; maxStep: number }
  | { op: string; type: "claim" };

/** 断った理由。画面はこの言葉で文を選ぶ（仕組みの説明はしない） */
export type Why =
  | "signin"
  | "closed"
  | "bad-request"
  | "no-recipe"
  | "no-material"
  | "busy"
  | "not-done"
  | "stove-closed"
  | "coins"
  | "jewels"
  /** 描いたキャラクターの無い人の `wear`（G-28） */
  | "no-character"
  | "ad-limit"
  | "ad-off"
  | "limit"
  | "listing-limit"
  | "sold-out"
  | "gone";

/** 口の答え。`got` は受け取ったもの（おつかいの持ち帰り・できた皿・買えた数） */
export type ActResult =
  | {
      ok: true;
      me: Me;
      got?: { cards?: MaterialId[]; coins?: number; dishes?: string[]; bought?: number; spent?: number; ticket?: string };
    }
  | { ok: false; why: Why; me?: Me };
