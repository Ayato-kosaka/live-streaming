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
 * 経済の試算（`tools/game/econ_sim.mjs`）も同じこのファイルを読む——
 * **数を3か所に書き写さない**ために、表と計算を1つのファイルに置く。
 *
 * 決めた理由・比べたもの・試算の結果は `docs/island-game.md`（仕様。第2版は11〜16章）と
 * `docs/adr/0055-island-game-v1.md`・`docs/adr/0068-game-hobby-levels-and-scale.md`（決定の記録）。
 * ここには「何が決まっているか」だけを書く。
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
 * いま遊びの定義が在る島（島の書類・数え札・市場の置き場の名前にも使う）。表紙の島は章（`chapters.ts`）の
 * 「いま」の島で、遊べるのは、その章に遊びの定義（`components/game/islands/`）が在るときだけ（決定の記録 0051 決定1）。
 * くらしの書類とジュエルの台帳は、この字でなく台帳の接頭辞（`balkans` に固定）で引く（Ver.4 の仕様 V-G04-6・移行の VM-1・VM-2）。
 * Ver.4 では、章が移ったあとも前の章の島を訪ねて遊べる（V-G04-4）。章を移す手順は `docs/island-game-v4-migration.md` 表8-11（#664）。
 */
export const GAME_ISLAND = "balkans";

/**
 * **島の側の、出す日のスイッチ。** false のあいだ、遊び方の面（`/play`）は `robots: index: false` で、
 * 索引（sitemap・`/all`・`llms.txt`）に出さない。サーバーの側の関所は Functions の環境の変数 `GAME_OPEN`
 * （`docs/island-api.md`）。**出す日は2つを同時に倒す**（#1632 Q5）。
 */
export const GAME_PUBLIC = true;

/**
 * **島のくらしの一時停止（緊急停止 2026-12-13）。** true のあいだ、あやと以外のだれも島に降りて遊べない（いまの版・Ver.4 とも）。
 *
 * - 画面: 表紙と章の島の「島を歩く」は「大型アップデート準備中」の札になり、押すと遊び方の面（`/play`）へ行くだけ。
 *   歩く画面の束（`components/game/PlayPick.tsx` から先。いまの版の `PlayLayer`・Ver.4 の `Isle4`）を1バイトも読み込まない。
 *   `?walk=1`・戻るで扉の前へ降りる印・先読み・広い画面の自動起動も起こさない（`GameLive.tsx`）。遊び方の面の「あやと島へ」も
 *   告知に替わる（`app/play/page.tsx`）。運営の試しの面（`/me/game-proto`）も告知だけ
 * - **あやと（ログインしたオーナー）だけは入れる**（あやと 2026-12-13「私だけは入れるようにして欲しい」。`components/game/pause.ts`）。
 *   手元の配り（127.0.0.1・localhost）も開く（開発の確かめ。`local.ts`）
 * - サーバーは止めない（あやと 2026-12-13「複雑にしたくないので、サーバーまで止めなくても良い」。決定の記録 0089）。切り替えの目印
 *   `gameConfig/switch` は `v3`（止める前と同じ。Ver.4 の口は運営とテスターに試しの書類だけ。`functions/src/game/store.ts` の `Gate3`）。
 *   全員をサーバーでも止めるときは、目印を `stop` にする（ゲームの口の全部が保守中。あやとも入れなくなる）
 * - **再開は、あやとの明示的な承認のあとにだけ行う**（あやと 2026-12-13「私の明示的な承認があるまで公開を再開しないでください」）。
 *   この旗を false に倒す PR と、目印を戻す手順を同じ日に行う
 */
export const GAME_PAUSED = false;

/* ---------------------------------------------------------------- 素材 */

export type MaterialId =
  | "flour"
  | "rice"
  | "chicken"
  | "milk"
  | "onion"
  | "garlic"
  | "potato"
  | "carrot"
  | "paprika"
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
  /**
   * 値打ちの枠の取り分（無ければ 1）。**枠1つぶんは「山札1周ぶんの値打ち」が同じ**（`materialValue`）。
   * 野菜は前の「野菜」1枠を、香りの野菜は「スパイス」1枠を、枚数の割合で分けた（1枚あたりの値打ちは前と同じ）
   */
  share?: number;
};

/**
 * 素材。配信で使った材料（ばらで52種）を、料理の手触りが残る数にまとめた。**野菜はひとまとめにしない**（2026-12-09
 * オーナー「野菜をひとまとめにするのはやめたい」）: レシピで実際に使う野菜ごとに分け、畑（`CROPS`）で育てられる。
 * 山札の枚数は、料理の材料に出てくる回数にほぼ比例させてある（足りないものが出にくくならないように）。
 * 酪農（ミルク・鶏肉）は畑では育てない（同じ日の言葉「まだやらない」）
 */
export const MATERIALS: readonly Material[] = [
  { id: "flour", name: "小麦", holds: "強力粉・薄力粉・パスタ・クスクス・イースト", cards: 5 },
  { id: "onion", name: "玉ねぎ", holds: "玉ねぎ・ねぎ", cards: 2, share: 2 / 5 },
  { id: "carrot", name: "にんじん", holds: "にんじん", cards: 1, share: 1 / 5 },
  { id: "potato", name: "じゃがいも", holds: "じゃがいも", cards: 1, share: 1 / 5 },
  { id: "paprika", name: "パプリカ", holds: "パプリカ・ピーマン", cards: 1, share: 1 / 5 },
  { id: "spice", name: "スパイス", holds: "生姜・唐辛子・クミン・カレールー", cards: 4, share: 4 / 5 },
  { id: "garlic", name: "にんにく", holds: "にんにく", cards: 1, share: 1 / 5 },
  { id: "chicken", name: "鶏肉", holds: "鶏もも・手羽先", cards: 4 },
  { id: "olive", name: "オリーブ", holds: "オリーブの実・オリーブオイル", cards: 3 },
  { id: "milk", name: "ミルクとチーズ", holds: "牛乳・チーズ・バター・ヨーグルト・たまご", cards: 3 },
  { id: "tomato", name: "トマト", holds: "トマト・トマト缶・トマトペースト", cards: 3 },
  { id: "honey", name: "あまいもの", holds: "はちみつ・砂糖・チョコ・レーズン・くるみ", cards: 2 },
  { id: "rice", name: "お米", holds: "お米", cards: 2 },
];

/** 値打ちの枠の数（取り分の合計。野菜を分ける前の9種と同じ） */
const VALUE_SLOTS = MATERIALS.reduce((n, m) => n + (m.share ?? 1), 0);

/** 山札1周の枚数 */
export const DECK_SIZE = MATERIALS.reduce((n, m) => n + m.cards, 0);

/* ---------------------------------------------------------------- 料理 */

export type GameRecipe = {
  /** `content/recipes.ts` の slug。名前・国・配信はそちらから引く */
  slug: string;
  /** 基準の調理時間（分）。クッキングのレベルで縮む（G-115）。経験値はこの時間で数える（G-110） */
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
  { slug: "chicken-cream-stew", minutes: 90, uses: { chicken: 1, onion: 1, potato: 1, milk: 1, flour: 1 } },
  { slug: "cheese-olive-focaccia", minutes: 45, uses: { flour: 2, olive: 1, milk: 1 } },
  { slug: "olive-margherita", minutes: 30, uses: { flour: 1, tomato: 1, milk: 1, olive: 1, spice: 1 } },
  { slug: "hottarakashi-bread", minutes: 20, uses: { flour: 2 }, starter: true },
  {
    slug: "ajillo",
    minutes: 25,
    uses: { olive: 2, chicken: 1, garlic: 1, spice: 1 },
    dishes: { "hottarakashi-bread": 1 },
  },
  { slug: "raisin-walnut-bread", minutes: 40, uses: { flour: 2, honey: 1 } },
  { slug: "tavce-gravce", minutes: 120, uses: { onion: 1, paprika: 1, tomato: 1, spice: 2 } },
  /*
   * ビリヤニは鶏を漬け込んでから炊く、夜をまたぐ1品（360分）。毎日2回の人の朝・夜の枠を埋め、30分おきの人との
   * クッキングの経験値の差を3倍以内に収める（G-116。180分では差が 3.4 倍で帯の外。0068）。めやすは `DISH_MARKUP.maxMinutes` で頭を打つので値段は動かない
   */
  { slug: "biryani", minutes: 360, uses: { rice: 2, chicken: 1, spice: 2, milk: 1, onion: 1 } },
  {
    slug: "chicken-couscous",
    minutes: 90,
    uses: { flour: 1, chicken: 1, carrot: 1, paprika: 1, tomato: 1, spice: 1, olive: 1 },
  },
  { slug: "chicken-sukiyaki", minutes: 60, uses: { chicken: 2, onion: 2, honey: 1, rice: 1 } },
  { slug: "chicken-curry", minutes: 120, uses: { chicken: 1, carrot: 1, spice: 2, rice: 1, honey: 1 } },
];

/* ------------------------------------------------------------ 値段の基準 */

/** 素材1枚の平均のめやす（コイン）。ほかの値段はすべてここから機械で出る */
export const CARD_VALUE = 20;
/**
 * 料理のめやす = 材料のめやすの合計 ×（`base` + `perMinute` × ふつうの調理時間）。手間のかかる料理ほど少し高い。
 * 市場で材料を買って作り売店に売ると損をし（買い取りは `STALL.sellRate` 倍）、自分で冒険・収穫した材料なら儲かる
 * （G-61 を 0068 で置き換え）。調理時間は `maxMinutes` で頭を打つ（もっと長い料理が足されても、めやすが跳ねない）
 */
export const DISH_MARKUP = { base: 1.1, perMinute: 0.0004, maxMinutes: 180 };
/** レシピの値段 = 料理のめやす × これ（10 コイン単位に丸める） */
export const RECIPE_PRICE_FACTOR = 3;

/**
 * 素材のめやすの値段。出にくいものほど高い（山札の枚数に反比例）。
 * 値打ちの枠（`share`）のどれも「山札1周ぶんの値打ち」が同じになる——どれかだけ得、を作らない。
 * 野菜を分けても、1枚あたりの値打ちは分ける前の「野菜」と同じ（料理のめやすが動かない）
 */
export function materialValue(id: MaterialId): number {
  const m = MATERIALS.find((x) => x.id === id);
  if (!m) throw new Error(`素材が無い: ${id}`);
  return Math.round((CARD_VALUE * DECK_SIZE * (m.share ?? 1)) / (VALUE_SLOTS * m.cards));
}

export function findRecipe(slug: string): GameRecipe | undefined {
  return GAME_RECIPES.find((r) => r.slug === slug);
}

/** 材料のめやすの合計（素材 + 使う料理のめやす） */
export function inputValue(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  let v = 0;
  for (const [id, n] of Object.entries(r.uses)) v += materialValue(id as MaterialId) * (n ?? 0);
  for (const [d, n] of Object.entries(r.dishes ?? {})) v += dishValue(d) * n;
  return v;
}

/** 料理のめやすの値段（`DISH_MARKUP`）。**材料のめやすの合計より必ず高い。** レベルで変わらない */
export function dishValue(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  return Math.round(inputValue(slug) * (DISH_MARKUP.base + DISH_MARKUP.perMinute * Math.min(r.minutes, DISH_MARKUP.maxMinutes)));
}

/** 材料を市場のいちばん安い段（`priceSteps` の先頭）で買いそろえたときの値段 */
export function cheapestInputs(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  let v = 0;
  for (const [id, n] of Object.entries(r.uses)) v += priceSteps(materialKey(id as MaterialId))[0] * (n ?? 0);
  for (const [d, n] of Object.entries(r.dishes ?? {})) v += priceSteps(dishKey(d))[0] * n;
  return v;
}

/** レシピ屋の値段。最初の1品は 0。**素材の価値で決まる**（料理のめやすの決まった倍） */
export function recipePrice(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  if (r.starter) return 0;
  return Math.round((dishValue(slug) * RECIPE_PRICE_FACTOR) / 10) * 10;
}

/**
 * レシピ屋の並び: 値段の安い順（同じ値段は表の順）。最初の1品（値段 0）が先頭。
 * 毎週料理が増えても、値段の順に間へ入る。買えるのはクッキングのレベルの上限まで（`recipeLevel`。G-113）
 */
export function recipeOrder(): string[] {
  return GAME_RECIPES.map((r, i) => ({ slug: r.slug, price: recipePrice(r.slug), i }))
    .sort((a, b) => a.price - b.price || a.i - b.i)
    .map((x) => x.slug);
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

/** 直前にめくった1周ぶん。1回のおつかいは同じ周を続けて何枚もめくるので、枚数ぶん並べ直さない */
let lastDeck: { seed: number; cycle: number; cards: readonly MaterialId[] } | null = null;

/** 1周ぶんの山札（並べ替え済み）。同じ種・同じ周なら、いつも同じ並び */
function deckCycle(seed: number, cycle: number): readonly MaterialId[] {
  if (lastDeck?.seed !== seed || lastDeck.cycle !== cycle) lastDeck = { seed, cycle, cards: shuffledDeck(seed, cycle) };
  return lastDeck.cards;
}

/** 1周ぶんの山札を並べ替える。周ごとに並びが変わる */
function shuffledDeck(seed: number, cycle: number): MaterialId[] {
  const cards: MaterialId[] = [];
  for (const m of MATERIALS) for (let i = 0; i < m.cards; i++) cards.push(m.id);
  const r = rng((seed ^ Math.imul(cycle + 1, 0x9e3779b1)) >>> 0);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  /*
   * はじめの1周は、先頭の2枚を違う素材にする（案内のいちばん短いおつかいで2つの素材が図鑑に載り、野鳥冒険が Lv2 に届く。G-116）。
   * 2枚目を、後ろでいちばん近い違う素材と入れ替えるだけなので、1周に出る枚数は変わらない（G-21）
   */
  if (cycle === 0 && cards[1] === cards[0]) {
    const k = cards.findIndex((c, i) => i > 1 && c !== cards[0]);
    if (k > 0) [cards[1], cards[k]] = [cards[k], cards[1]];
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
  /** お礼のコイン（この幅で、種から決まる）。レベルで変えない（G-111）。島に入るコインの入口の1つ（G-124） */
  coins: readonly [number, number];
};

/**
 * おつかい鶏のおつかい。**島で開いたおつかい鶏の数だけ同時に出せる**（G-120。G-20 は廃止）。自分のキャラはそのあいだも島を歩ける。
 * 行ける長さは野鳥冒険のレベルで増える（`ERRAND_LEVELS`。G-111）。長いほど1回で多く持ち帰るが、1時間あたりは短いほうが多い
 * （こまめに見る人が少し得、1日2回しか開かない人も置いていかれない——`docs/island-game.md` の試算）。
 */
export const ERRAND_TIERS: readonly ErrandTier[] = [
  { id: "s", name: "小冒険", minutes: 15, cards: 2, coins: [1, 1] },
  { id: "m", name: "中冒険", minutes: 120, cards: 9, coins: [4, 5] },
  { id: "l", name: "大冒険", minutes: 480, cards: 30, coins: [10, 12] },
];

export function findErrand(id: string): ErrandTier | undefined {
  return ERRAND_TIERS.find((t) => t.id === id);
}

export type ErrandHaul = { cards: MaterialId[]; coins: number };

/**
 * おつかいの持ち帰り。`drawn` はこれまでに引いた枚数、`count` はこれまでのおつかいの回数。
 * どちらもサーバーが持ち、受け取ったときに進める（同じ回を2度受け取れない）。
 * `bonus` は野鳥冒険のレベルの上乗せ（枚。`errandBonus`）。上乗せの札も山札の続きからめくる（確率にしない。G-111）
 */
export function errandHaul(seed: number, drawn: number, count: number, tierId: string, bonus = 0): ErrandHaul {
  const t = findErrand(tierId);
  if (!t) throw new Error(`おつかいが無い: ${tierId}`);
  const cards: MaterialId[] = [];
  const n = t.cards + Math.max(0, Math.floor(bonus));
  for (let i = 0; i < n; i++) cards.push(cardAt(seed, drawn + i));
  const r = rng((seed ^ Math.imul(count + 1, 0x85ebca6b)) >>> 0);
  const [lo, hi] = t.coins;
  return { cards, coins: lo + Math.floor(r() * (hi - lo + 1)) };
}

/* ------------------------------------------------------------ めずらしい品（おつかいのレア。決定の記録 0061） */

/**
 * おつかいで、まれに持ち帰る品。**売れない・市場にも買い取り台にも出せない**。着せ替えの家で、手に持つか頭にのせる。
 * どれも配信のネタ（`streams/` の議事録）:
 * - ギア … 街歩きで見つけたギアのレバーで盛り上がり「ギアYouTuber」と言った回（2026-11-07）
 * - いちごヨーグルト … ブルガリアのヨーグルトの話でコメントが沸いた回
 * - ドラゴンの髭剃り … アルバニアで髭剃りのポーチを盗まれ（2026-10-09）、コメントの「ドラゴンバリカン」が続いたネタ
 *
 * `place` は身に付ける場所（絵の種類で決める。手に持つ品は手、帽子のようにのせる品は頭）。
 * 絵の鍵は `art`（`site/public/game/art.json`。絵が届くまでは仮の絵）
 */
export type RareItem = { id: string; name: string; art: string; place: "hand" | "head" };
export const RARE_ITEMS: readonly RareItem[] = [
  { id: "gear", name: "ギア", art: "rare-gear", place: "hand" },
  { id: "strawberry-yogurt", name: "いちごヨーグルト", art: "rare-strawberry-yogurt", place: "hand" },
  { id: "dragon-shaver", name: "ドラゴンの髭剃り", art: "rare-dragon-shaver", place: "hand" },
];
export const findRare = (id: string) => RARE_ITEMS.find((x) => x.id === id);

/**
 * おつかい1回で、めずらしい品を持ち帰る確率（長さ → 0〜1）。**大＞中＞小**（長く出かけるほど出やすい）。
 * こまめに遊ぶ人（1日5回・ほとんど中と大）で、最初の1つが2〜3週、3つそろうのが2〜3か月（試算 `econ_sim.mjs` の帯）。
 * まだ持っていない品から選ぶ（3つそろったら、もう出ない）
 */
export const RARE_CHANCE: Readonly<Record<ErrandTier["id"], number>> = { s: 0.005, m: 0.03, l: 0.06 };

/**
 * そのおつかいで、めずらしい品が出たか（出たら 0〜1 の引き。どの品かは持っていない品の中から、これで選ぶ）。
 * 種は口だけが持つ（G-21）。持ち帰りの素材・コインとは別の引き（どちらの数も変えない）
 */
export function rareRoll(seed: number, count: number, tierId: string): number | null {
  const p = RARE_CHANCE[tierId as ErrandTier["id"]] ?? 0;
  const r = rng((seed ^ Math.imul(count + 1, 0x27d4eb2f) ^ 0x5bd1e995) >>> 0);
  const hit = r();
  return hit < p ? r() : null;
}

/** 持っていない品の中から、引き `pick`（0〜1）で1つ選ぶ。全部持っていれば null */
export function rareFor(pick: number, owned: Readonly<Record<string, number>>): RareItem | null {
  const left = RARE_ITEMS.filter((x) => !(owned[x.id] > 0));
  if (!left.length) return null;
  return left[Math.min(left.length - 1, Math.floor(pick * left.length))];
}

/* ------------------------------------------------------------ ペット屋（決定の記録 0061） */

/**
 * ペット。投げ銭のアラートの 10〜12月の季節の猫（`public/alert/themes/`）を、島の画風の小さい姿にしたもの。
 * **コインで買う。売れない・市場にも買い取り台にも出せない**（手放す口が無い）。1匹ずつ1度だけ買える。
 * 着せ替えの家で1匹を連れて歩く（近景で自分のうしろをついて歩き、止まると座る）。
 *
 * 値段は試算（`tools/game/econ_sim.mjs`）で決める。こまめに遊ぶ人（1日5回）は、はじめの5週ほどはコインをレシピに使い、
 * 料理が毎週足される島（いまの島の365日・常連の島）では、レシピを買い終えてから手元が週に約2,000ずつ増える。
 * 値段はオーナーの言葉（12/09「結構高めに値段つけちゃって良い。数万円とか」）どおり 2,500・1万・2.5万・5万で、**試算に合わせて
 * 下げない**（運営の決定 6-14・6-18）。試算の人は、手持ちが「いちばん安い子＋次のレシピの値段」に届いたら買う（決定 6-19）。
 * 最初の1匹の帯は 4〜12週（運営の決定 6-20・決定の記録 0065。早く買えるように貯めさせると毎週の増えの帯が壊れるので、
 * 上の端を延ばした。見張りの本体は下の端）。値は試算の出力が正（作物の注文〈0065〉を入れた版で中央値 8.0週）。
 * あとの3匹（2匹目はいちばん早い人でも10週より後。全部そろえるのは半年がかり。
 * 島に入るコインの、いちばん大きい使い道）。**安く・早く買えすぎたら、コインが余っているしるし**（帯で見張る）
 */
export type Pet = { id: string; name: string; price: number; art: string; from: string; walk: readonly string[] };
export const PETS: readonly Pet[] = [
  { id: "pipo-castle", name: "城主のピポ", price: 2500, art: "pet-pipo-castle", from: "11月のブラン城", walk: ["pet-pipo-castle", "pet-pipo-castle-1"] },
  { id: "kuro", name: "まじょのクロ", price: 10000, art: "pet-kuro", from: "10月のハロウィン", walk: ["pet-kuro"] },
  { id: "kuro-bell", name: "すずのクロ", price: 25000, art: "pet-kuro-bell", from: "10月のおかしバケツ", walk: ["pet-kuro-bell"] },
  { id: "pipo-xmas", name: "サンタのピポ", price: 50000, art: "pet-pipo-xmas", from: "12月のクリスマス", walk: ["pet-pipo-xmas", "pet-pipo-xmas-1"] },
];
export const findPet = (id: string) => PETS.find((x) => x.id === id);

/**
 * **歩く速さ**（単位/秒。G-132）。主人公もペットもほかの人の歩きも、この1つの速さ。ペットの満腹度の口が、送られた距離の
 * 上限（その間の時間 × この速さ）に使う。画面の歩き（`components/game/layout.ts`）もここを読む（数を2か所に置かない）
 */
export const WALK_SPEED = 110;

/**
 * **ペットの満腹度・ご飯・病気**（G-125〜G-127）。満腹度は 0〜100（%）。
 * - 着せ替えで連れて、近景で歩いた距離だけ減る（`perUnits` 単位で 1%。110 単位/秒で約14秒。こまめの人がペット Lv4 に6週より後に届く数。G-116）。連れていない子・止まっているあいだ・時間では減らない（G-1）
 * - ご飯は、自分で作ったことのある料理の皿。満腹度が `feedAt` 以下のときにあげられ、1皿で `feedGain`（100 で止まる）
 * - 0 で病気。着せ替えから外れ、動物病院で病院代（`healPrice`）を払うと `healFull` で戻る
 * - `warn` を切ったときに、うつむいた姿と1行で1回知らせる（画面）
 * - `walkMaxGapSec`: 口が1回に受ける距離の、時間の幅の上限（前の報告からの秒をここで切る。画面は30秒ごとと近景を離れるときに送る）
 */
export const PET = {
  full: 100,
  perUnits: 1_500,
  feedAt: 75,
  feedGain: 25,
  healRate: 0.8,
  healFull: 50,
  warn: [30, 10] as readonly number[],
  walkMaxGapSec: 300,
};

/** 病院代（G-127）: その子の値段 × `PET.healRate` を 10 コイン単位で切り上げ */
export function healPrice(id: string): number {
  const p = findPet(id);
  if (!p) throw new Error(`ペットが無い: ${id}`);
  return Math.ceil((p.price * PET.healRate) / 10) * 10;
}

/** 歩いたあとの満腹度（`units` 単位歩いた。0 で止まる。小数第2位まで） */
export function fullAfterWalk(full: number, units: number): number {
  return Math.max(0, Math.round((full - units / PET.perUnits) * 100) / 100);
}

/** ご飯をあげたあとの満腹度（100 で止まる） */
export function fullAfterFeed(full: number): number {
  return Math.min(PET.full, full + PET.feedGain);
}

/* ------------------------------------------------------------- 趣味と習熟度（第2版。決定の記録 0068） */

/**
 * **趣味は4つ**（G-108）。趣味ごとに累計の経験値だけを持ち、レベルは表（`LEVEL_XP`）から読むたびに決める
 * （口と画面と試算が同じ関数を読む）。レシピごとの熟練（星）は無い（G-26 は廃止）
 */
export type HobbyId = "errand" | "farm" | "cook" | "pet";
export type Hobby = {
  id: HobbyId;
  /** 画面に出す名前（メニューの名前。G-139） */
  name: string;
  /** レベルの上限（中身の数に合わせる。G-109） */
  max: number;
};
export const HOBBIES: readonly Hobby[] = [
  { id: "errand", name: "野鳥冒険", max: 8 },
  { id: "farm", name: "園芸", max: 8 },
  { id: "cook", name: "クッキング", max: 10 },
  { id: "pet", name: "ペット", max: 6 },
];
export function findHobby(id: string): Hobby | undefined {
  return HOBBIES.find((h) => h.id === id);
}

/**
 * **そのレベルに要る累計の経験値**（G-109。全趣味で1つの表。`LEVEL_XP[n - 1]` が Lv n）。
 * 次のレベルまで 100・150・300・500・550・1,200・1,700・3,000・4,500。出だしはハートピアにそろえ、後半を急にした（0068）。
 * Lv5 → Lv6 の幅を 550 にしたのは、毎日2回の人がクッキング Lv6 に 42日以内で届くため。
 * Lv9・Lv10（クッキングだけが使う）を 7,500・12,000 にしたのは、夜をまたぐビリヤニで毎日2回の人の経験値が増えても、
 * クッキングの上限が 120日より後（こまめの人は 120日以内）に残るため（試算。G-116）
 */
export const LEVEL_XP: readonly number[] = [0, 100, 250, 550, 1_050, 1_600, 2_800, 4_500, 7_500, 12_000];

/** 図鑑に初めて載ったときの経験値（その図鑑の趣味に入る。G-110） */
export const DISCOVERY_XP = 50;

/**
 * 行動ごとの経験値（G-110）。**基準の時間**で数える（時短で縮めても変わらない）。1日の上乗せ・上限・逓減は置かない（G-1）
 * - `cookMinutes`: クッキングは1皿ごとに、基準の調理時間のこの分ごとに 1（切り上げ）。ペットのご飯も同じ
 * - `farmMinutes`: 園芸は1区画の収穫ごとに、基準の待ち時間のこの分ごとに 1（切り上げ。豊作でも同じ）
 * - `errand`: 野鳥冒険は、おつかいを1回受け取るごとに長さで決まった数
 */
export const XP = {
  cookMinutes: 15,
  farmMinutes: 90,
  errand: { s: 2, m: 6, l: 15 } as Readonly<Record<"s" | "m" | "l", number>>,
};

/** その趣味のレベル（1〜上限）。経験値は上限のあとも数え続けるが、レベルは上限で止まる */
export function hobbyLevel(id: HobbyId, xp: number): number {
  const max = findHobby(id)?.max ?? 1;
  let lv = 1;
  for (let i = 1; i < LEVEL_XP.length && i < max; i++) if (xp >= LEVEL_XP[i]) lv = i + 1;
  return lv;
}

/**
 * 習熟度の札（G-139）。`into` はいまのレベルに入ってからの経験値、`need` は次のレベルまでの幅（上限なら null。画面は「上限」とだけ出す）
 */
export function levelOf(id: HobbyId, xp: number): { level: number; into: number; need: number | null; max: boolean } {
  const level = hobbyLevel(id, xp);
  const max = level >= (findHobby(id)?.max ?? 1);
  const at = LEVEL_XP[level - 1];
  return { level, into: xp - at, need: max ? null : LEVEL_XP[level] - at, max };
}

/** 1皿を受け取ったときのクッキングの経験値（基準の調理時間で数える） */
export function cookXp(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  return Math.ceil(r.minutes / XP.cookMinutes);
}

/**
 * ペットにご飯を1皿あげたときの経験値（その料理の基準の調理時間で数える。G-110）。時間は料理のめやすと同じ
 * `DISH_MARKUP.maxMinutes` で頭を打つ（夜をまたぐ料理は台所の枠を埋めるためのもので、ご飯としての重さは変えない）
 */
export function petFeedXp(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  return Math.ceil(Math.min(r.minutes, DISH_MARKUP.maxMinutes) / XP.cookMinutes);
}

/** 1区画を収穫したときの園芸の経験値（基準の待ち時間で数える。豊作でも同じ） */
export function farmXp(crop: MaterialId): number {
  return Math.ceil(cropMinutes(crop) / XP.farmMinutes);
}

/** おつかいを1回受け取ったときの野鳥冒険の経験値 */
export function errandXp(tier: string): number {
  return XP.errand[tier as "s" | "m" | "l"] ?? 0;
}

/**
 * **野鳥冒険の解放**（G-111。`ERRAND_LEVELS[n - 1]` が Lv n）。`tier` はそのレベルで行けるようになる冒険、`speedup` は待ち時間の縮み、
 * `bonus` は中冒険・大冒険の持ち帰りの上乗せ（決まった枚数。山札の続きからめくる。確率にしない。G-21）
 */
export const ERRAND_LEVELS: readonly { tier?: "s" | "m" | "l"; speedup: number; bonus: number }[] = [
  { tier: "s", speedup: 0, bonus: 0 },
  { tier: "m", speedup: 0, bonus: 0 },
  { speedup: 0.05, bonus: 0 },
  { tier: "l", speedup: 0.05, bonus: 0 },
  { speedup: 0.1, bonus: 0 },
  { speedup: 0.1, bonus: 1 },
  { speedup: 0.15, bonus: 1 },
  { speedup: 0.2, bonus: 2 },
];

/** 園芸の待ち時間の縮み（G-112。`FARM_SPEEDUP[n - 1]` が Lv n） */
export const FARM_SPEEDUP: readonly number[] = [0, 0, 0.05, 0.05, 0.1, 0.1, 0.15, 0.2];

/**
 * **クッキングの解放**（G-113）。`cap` はそのレベルで買えるレシピの値段の上限（`recipePrice` がこれ以下）。
 * 料理が足されたら値段で自動でレベルが決まる（手で置かない）。めやすの数を決め直して値段が動いたら、上限を同じ比で動かし、
 * いまのバルカンの13品が Lv6 までに並ぶ形を保つ（自己テストが確かめる）
 */
export const COOK_LEVELS: readonly { cap: number; speedup: number }[] = [
  { cap: 250, speedup: 0 },
  { cap: 300, speedup: 0 },
  { cap: 350, speedup: 0.05 },
  { cap: 420, speedup: 0.05 },
  { cap: 470, speedup: 0.1 },
  { cap: 560, speedup: 0.1 },
  { cap: 650, speedup: 0.15 },
  { cap: 750, speedup: 0.15 },
  { cap: 900, speedup: 0.2 },
  { cap: Infinity, speedup: 0.2 },
];

/** ペットの解放（G-114）: そのレベルで迎えられるペットの値段の上限（`PET_LEVELS[n - 1]` が Lv n） */
export const PET_LEVELS: readonly number[] = [2_500, 10_000, 25_000, 50_000, 100_000, Infinity];

/** 時短の上限（どの趣味も。G-115） */
export const LEVEL_SPEEDUP_MAX = 0.2;

/** その趣味のそのレベルの時短（待ち時間の縮みの割合）。ペットは時短を持たない */
export function speedupAt(id: HobbyId, level: number): number {
  const i = Math.max(0, level - 1);
  const s =
    id === "errand"
      ? ERRAND_LEVELS[Math.min(i, ERRAND_LEVELS.length - 1)].speedup
      : id === "farm"
        ? FARM_SPEEDUP[Math.min(i, FARM_SPEEDUP.length - 1)]
        : id === "cook"
          ? COOK_LEVELS[Math.min(i, COOK_LEVELS.length - 1)].speedup
          : 0;
  return Math.min(s, LEVEL_SPEEDUP_MAX);
}

/** その長さの冒険に行けるようになるレベル（G-111） */
export function errandLevel(tier: string): number {
  const i = ERRAND_LEVELS.findIndex((x) => x.tier === tier);
  return i < 0 ? Infinity : i + 1;
}

/** 中冒険・大冒険の持ち帰りの上乗せ（枚。G-111）。小冒険には付かない */
export function errandBonus(tier: string, level: number): number {
  if (tier === "s") return 0;
  return ERRAND_LEVELS[Math.min(Math.max(0, level - 1), ERRAND_LEVELS.length - 1)].bonus;
}

/** そのレシピが買えるようになるクッキングのレベル（値段が上限以下になる最初のレベル。G-113） */
export function recipeLevel(slug: string): number {
  const p = recipePrice(slug);
  const i = COOK_LEVELS.findIndex((x) => p <= x.cap);
  return i < 0 ? COOK_LEVELS.length : i + 1;
}

/**
 * 作物の並び（G-112）: その作物を使う料理のうち、いちばん安いレシピの値段の安い順（同じ値段は `CROPS` の並び）。
 * 料理に使われない作物は後ろ
 */
export function cropOrder(): MaterialId[] {
  const cheapest = (id: MaterialId) => {
    let best = Infinity;
    for (const r of GAME_RECIPES) if ((r.uses[id] ?? 0) > 0) best = Math.min(best, recipePrice(r.slug));
    return best;
  };
  return CROPS.map((c, i) => ({ id: c.id, p: cheapest(c.id), i }))
    .sort((a, b) => a.p - b.p || a.i - b.i)
    .map((x) => x.id);
}

/**
 * その作物の種の袋が買えるようになる園芸のレベル（G-112）。並び（`cropOrder`）の先頭だけ Lv1（はじめから持っている）、
 * 残りを Lv2 から1つずつ。上限を超えた作物は上限のレベル
 */
export function cropLevel(crop: MaterialId): number {
  const i = cropOrder().indexOf(crop);
  if (i < 0) return Infinity;
  return Math.min(i + 1, findHobby("farm")?.max ?? 1);
}

/** 種の袋の値段（G-112）: その作物のめやす × `SEED_PRICE_FACTOR` を 10 コイン単位で切り上げ。はじめの作物は 0 */
export const SEED_PRICE_FACTOR = 15;
export function seedPrice(crop: MaterialId): number {
  if (cropLevel(crop) <= 1) return 0;
  return Math.ceil((materialValue(crop) * SEED_PRICE_FACTOR) / 10) * 10;
}

/** はじめから持っている種の袋（並びの先頭。G-112） */
export function starterSeeds(): MaterialId[] {
  return cropOrder().filter((c) => cropLevel(c) <= 1);
}

/** そのペットが迎えられるようになるペットのレベル（値段が上限以下になる最初のレベル。G-114） */
export function petLevel(id: string): number {
  const p = findPet(id);
  if (!p) return Infinity;
  const i = PET_LEVELS.findIndex((cap) => p.price <= cap);
  return i < 0 ? PET_LEVELS.length : i + 1;
}

/** そのレベルで増えるもの（レベルが上がった1枚に出す。G-108）。時短は前のレベルより増えたときだけ */
export function levelGains(
  id: HobbyId,
  level: number,
): { tiers: string[]; crops: MaterialId[]; recipes: string[]; pets: string[]; speedup: number | null; bonus: number | null } {
  const out = { tiers: [] as string[], crops: [] as MaterialId[], recipes: [] as string[], pets: [] as string[], speedup: null as number | null, bonus: null as number | null };
  if (id === "errand") {
    const t = ERRAND_LEVELS[level - 1]?.tier;
    if (t) out.tiers.push(t);
    const b = errandBonus("l", level);
    if (b > errandBonus("l", level - 1)) out.bonus = b;
  }
  if (id === "farm") out.crops = CROPS.map((c) => c.id).filter((c) => cropLevel(c) === level);
  if (id === "cook") out.recipes = GAME_RECIPES.map((r) => r.slug).filter((s) => recipeLevel(s) === level);
  if (id === "pet") out.pets = PETS.map((p) => p.id).filter((p) => petLevel(p) === level);
  const s = speedupAt(id, level);
  if (level > 1 && s > speedupAt(id, level - 1)) out.speedup = s;
  return out;
}

/** その料理を、クッキング Lv `level` の人が始めたときの調理時間（分。切り上げ。時短はレベルの分だけ。G-115） */
export function cookMinutes(slug: string, level = 1): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  return Math.ceil(r.minutes * (1 - speedupAt("cook", level)));
}

/** その長さのおつかいを、野鳥冒険 Lv `level` の人が出したときの待ち時間（分。切り上げ） */
export function errandMinutes(tier: string, level = 1): number {
  const t = findErrand(tier);
  if (!t) throw new Error(`おつかいが無い: ${tier}`);
  return Math.ceil(t.minutes * (1 - speedupAt("errand", level)));
}

/** その作物を、園芸 Lv `level` の人が植えたときの待ち時間（分。切り上げ。基準は `cropMinutes`） */
export function growMinutes(crop: MaterialId, level = 1): number {
  return Math.ceil(cropMinutes(crop) * (1 - speedupAt("farm", level)));
}

/**
 * 図鑑の鍵（G-110・G-141）。値は載った時刻（epoch ms）で、図鑑は新しい順に先頭へ並べる。
 * 料理は作った（`d:`）・作物は収穫した（`c:`）・冒険は持ち帰った素材（`m:`）とめずらしい品（`r:`）・ペットは迎えた（`p:`）
 */
export const dexKey = {
  dish: (slug: string) => `d:${slug}`,
  crop: (id: MaterialId) => `c:${id}`,
  found: (id: MaterialId) => `m:${id}`,
  rare: (id: string) => `r:${id}`,
  pet: (id: string) => `p:${id}`,
};

/** 図鑑の鍵が、どの趣味の図鑑か（その趣味に +50 が入る） */
export function dexHobby(key: string): HobbyId | null {
  if (key.startsWith("d:")) return "cook";
  if (key.startsWith("c:")) return "farm";
  if (key.startsWith("m:") || key.startsWith("r:")) return "errand";
  if (key.startsWith("p:")) return "pet";
  return null;
}

/* --------------------------------------------------------- みんなで開くもの（第2版。決定の記録 0068） */

/**
 * 共同クエストの中身1つ（G-117・G-120）。`count` は**基準の数**で、始まった（置かれた）ときの人数の係数（`questScale`）を
 * 掛けたものが、その島で要る数（`questGoal`）。届ける操作は無い（作った皿・持ち帰った素材・収穫した作物は手元に残る）。
 * - `dish`: その料理を受け取った皿数（`slug` が無ければ、どの料理でも）
 * - `errand`: その長さのおつかいを受け取った回数（`tier` が無ければ、どの長さでも）。**長い冒険で短い条件は埋まらない**
 * - `crop`: その作物を畑で収穫した個数（豊作の分も数える。`crop` が無ければ、どの作物でも）
 * どれも、始まってから島の全員が受け取った・収穫した数の合計（始まったときの数を控えて引く。G-35）
 */
export type QuestNeed =
  | { kind: "dish"; slug?: string; count: number }
  | { kind: "errand"; tier?: ErrandTier["id"]; count: number }
  | { kind: "crop"; crop?: MaterialId; count: number };

/** 中身の鍵（`IslandState.base` の鍵）。料理は `d:<slug>`、おつかいは `e:<長さ>`、作物は `c:<作物>`。どれでもは `*` */
export const needKey = (n: QuestNeed): string =>
  n.kind === "dish" ? `d:${n.slug ?? "*"}` : n.kind === "errand" ? `e:${n.tier ?? "*"}` : `c:${n.crop ?? "*"}`;

/** 表を短く書くための形（基準の数） */
const dishNeed = (slug: string | null, count: number): QuestNeed => (slug ? { kind: "dish", slug, count } : { kind: "dish", count });
const errandNeed = (tier: ErrandTier["id"] | null, count: number): QuestNeed => (tier ? { kind: "errand", tier, count } : { kind: "errand", count });
const cropNeed = (crop: MaterialId | null, count: number): QuestNeed => (crop ? { kind: "crop", crop, count } : { kind: "crop", count });

/** 島ぜんぶの数え（口の数え札のまとめ）。料理は受け取った皿数、おつかいは受け取った回数、作物は収穫した個数 */
export type IslandTally = {
  cooks: Readonly<Record<string, number>>;
  errands: Readonly<Record<string, number>>;
  harvests: Readonly<Record<string, number>>;
};

/** 中身の鍵の、島ぜんぶの数（`*` はその種類の合計） */
export function tallyOf(key: string, t: IslandTally): number {
  const kind = key.slice(0, 1);
  const id = key.slice(2);
  const m = kind === "d" ? t.cooks : kind === "e" ? t.errands : kind === "c" ? t.harvests : null;
  if (!m) return 0;
  if (id === "*") return Object.values(m).reduce((a, b) => a + b, 0);
  return m[id] ?? 0;
}

/** 始まった（置かれた）ときの数（`IslandState.base` に控えるもの）。口が、始まったまとめで1度だけ作る */
export function questSnapshot(needs: readonly QuestNeed[], t: IslandTally): Record<string, number> {
  const out: Record<string, number> = {};
  for (const n of needs) out[needKey(n)] = tallyOf(needKey(n), t);
  return out;
}

/**
 * 共同クエストの進みを数えるのに要るもの: 島ぜんぶの数え・始まった（置かれた）ときの数（id → 鍵 → 数）・始まったときの人数（id → 人）。
 * 口の `IslandState` も、見本の島も、この形を持つ
 */
export type QuestState = IslandTally & {
  base?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  people?: Readonly<Record<string, number>>;
};

/**
 * 共同クエストの進み（`needs` と同じ並び。名所も施設も同じ）。**始まってからの数**（いま − 始まったときの数。G-35）。
 * まだ始まっていない（`base` に無い）ものは 0。控えに無い鍵は、始まったときの数を「いま」と読む（0 から数える）。
 * `now` は `goal` を超えうる（画面は `goal` で止める）。数え直しで減っても負にしない
 */
export function questProgress(x: { id: string; needs: readonly QuestNeed[] | null }, s: QuestState): { now: number; goal: number }[] {
  const from = s.base?.[x.id];
  const people = s.people?.[x.id] ?? 0;
  return (x.needs ?? []).map((n) => {
    const k = needKey(n);
    const total = tallyOf(k, s);
    return { now: from === undefined ? 0 : Math.max(0, total - (from[k] ?? total)), goal: questGoal(n, people) };
  });
}

/** 共同クエストが全部届いたか。一度開いた（建った）ものは閉じない（口は開いた時刻で覚える。G-33） */
export function questDone(x: { id: string; needs: readonly QuestNeed[] | null }, s: QuestState): boolean {
  return questProgress(x, s).every((r) => r.now >= r.goal);
}

/** 島クエストの進みを1本の帯にまとめる（中身ごとに要る数までで数えて足す。画面の帯と「あと いくつ」） */
export function questTotal(x: { id: string; needs: readonly QuestNeed[] | null }, s: QuestState): { have: number; need: number } {
  let have = 0;
  let need = 0;
  for (const r of questProgress(x, s)) {
    have += Math.min(r.now, r.goal);
    need += r.goal;
  }
  return { have, need };
}

/** 人数の係数（`QUEST.scale`）。始まった（置かれた）ときの人数から決まり、あとで人が増減しても変わらない */
export function questScale(people: number): number {
  const n = Math.min(Math.max(Number.isFinite(people) ? people : 0, 1), QUEST.scale.maxPeople);
  const s = Math.pow(n, QUEST.scale.exp);
  return n < QUEST.scale.small.below ? s * QUEST.scale.small.rate : s;
}

/** その島で要る数（基準の数 × 人数の係数。切り上げ。1以上） */
export function questGoal(n: QuestNeed, people: number): number {
  return Math.max(1, Math.ceil(n.count * questScale(people)));
}

/**
 * 共同クエストの決まり（G-117〜G-122・G-35）。**中身は名所・施設ごとに表で決める**（式で出さない。G-119）。
 */
export const QUEST = {
  /**
   * 人数の係数（`questScale`）: 始まった（置かれた）ときの「直近 `activeDays` 日に遊んだ人数」を `people` として、
   * `min(max(people, 1), maxPeople) ^ exp`。1人なら基準の数のまま、人が増えるほど1人あたりの量が減る
   * （人数に比べてゆるく増える）。上の端より多い島は、上の端と同じ数。
   * **人の少ない島**（`people` が `small.below` 人未満）は、さらに `small.rate` 倍（運営の決定 6-4）
   */
  scale: { exp: 0.9, maxPeople: 60, small: { below: 4, rate: 0.6 } },
  /** 遊んだ人を数える窓（日）。料理・おつかい・収穫を受け取った人 */
  activeDays: 7,
  /**
   * **名所の予定地を島に置く速さ**（決定の記録 0054・5-4）。見た日の順（`plotOrder`）に、待ちがあるあいだは `placeEveryDays` 日に1軒
   * （島で最初に料理かおつかいを受け取ったまとめから）。**建設中が `maxBuilding` 軒以上あるあいだは次を置かない**。
   * 置いたまとめの人数（最低1人）で量が決まる
   */
  placeEveryDays: 1,
  maxBuilding: 3,
};

/* ---- 島クエスト（施設の新設。G-120・G-121） ---- */

/** 施設の種類: かまど・畑の区画・おつかい鶏 */
export type FacilityKind = "stove" | "field" | "hen";

/**
 * 施設1つ。`needs` は、その1つを増やす島クエストの中身（基準の数）。`null` ははじめから在る1つ。
 * **島で開いた施設の数が、そのまま一人ひとりが同時に使える数**（同時の枠は持たない。G-31・G-120）
 */
export type Facility = { id: string; name: string; kind: FacilityKind; needs: readonly QuestNeed[] | null };

/** かまど（最大5基。G-121）。置き場は島の定義が持つ（料理の地区。G-136） */
export const STOVES: readonly Facility[] = [
  { id: "stove-1", name: "パンがま", kind: "stove", needs: null },
  { id: "stove-2", name: "鉄ぶたのかまど", kind: "stove", needs: [dishNeed(null, 5)] },
  { id: "stove-3", name: "土鍋のかまど", kind: "stove", needs: [dishNeed(null, 30), cropNeed("flour", 20)] },
  { id: "stove-4", name: "炭火のグリル", kind: "stove", needs: [dishNeed(null, 240), errandNeed("m", 60)] },
  { id: "stove-5", name: "大鍋", kind: "stove", needs: [dishNeed(null, 600), errandNeed("l", 80), cropNeed("onion", 150)] },
];

/** 畑の区画（最大6区画。G-121）。門の前に近い区画から開く（`fieldAt`。G-105） */
export const FIELDS: readonly Facility[] = [
  { id: "field-1", name: "はじめの畑", kind: "field", needs: null },
  { id: "field-2", name: "2区画目の畑", kind: "field", needs: [cropNeed("flour", 6)] },
  { id: "field-3", name: "3区画目の畑", kind: "field", needs: [cropNeed(null, 120), dishNeed(null, 60)] },
  { id: "field-4", name: "4区画目の畑", kind: "field", needs: [cropNeed(null, 300), errandNeed("s", 120)] },
  { id: "field-5", name: "5区画目の畑", kind: "field", needs: [cropNeed(null, 600), errandNeed("m", 90)] },
  { id: "field-6", name: "6区画目の畑", kind: "field", needs: [cropNeed(null, 880), errandNeed("l", 55)] },
];

/** おつかい鶏（最大3羽。G-120・G-121）。鶏小屋に住み、1羽が1件のおつかいに出る */
export const HENS: readonly Facility[] = [
  { id: "hen-1", name: "はじめの野鳥", kind: "hen", needs: null },
  { id: "hen-2", name: "2羽目の野鳥", kind: "hen", needs: [errandNeed(null, 15), dishNeed(null, 10)] },
  { id: "hen-3", name: "3羽目の野鳥", kind: "hen", needs: [errandNeed("l", 150), dishNeed(null, 600), cropNeed(null, 600)] },
];

export const FACILITY_KINDS: readonly FacilityKind[] = ["stove", "field", "hen"];

export function facilitiesOf(kind: FacilityKind): readonly Facility[] {
  return kind === "stove" ? STOVES : kind === "field" ? FIELDS : HENS;
}

export function findFacility(id: string): Facility | undefined {
  return [...STOVES, ...FIELDS, ...HENS].find((f) => f.id === id);
}

/** 施設が開いているか（はじめから在る・島で開いた時刻が書いてある）。開いたものは閉じない（G-33） */
export function isOpen(f: Facility, open: Readonly<Record<string, number>> | null | undefined): boolean {
  return f.needs === null || open?.[f.id] !== undefined;
}

/** その種類の、開いている施設（表の順） */
export function openFacilities(kind: FacilityKind, open: Readonly<Record<string, number>> | null | undefined): Facility[] {
  return facilitiesOf(kind).filter((f) => isOpen(f, open));
}

/** その種類の、いま進んでいる島クエスト（次に開く1つ。全部開いていれば null）。種類ごとに次の1つだけが進む（G-120） */
export function nextFacility(kind: FacilityKind, open: Readonly<Record<string, number>> | null | undefined): Facility | null {
  return facilitiesOf(kind).find((f) => !isOpen(f, open)) ?? null;
}

/* ---- 名所の共同クエスト（G-117〜G-119） ---- */

/** 1つ以上（空の並びを型で書けなくする） */
type Some<T> = readonly [T, ...T[]];

/**
 * **その名所に効く遊び**（食材・街・料理・お店の料理の id。どれも1つ以上）。効く遊びは、ほかの遊びより多く進む
 * （量は数値の表 K-85）。効かない遊びでも進むので、どれも持っていない島でも建つ。撮影と写真の編集は、並び
 * （`plotOrder`）の4つ前の名所が効くので、ここに書かない（`functions/src/game/v4/catalog.ts` の `shotLikesOf`）。
 * 決まり（1つの名所に2つずつ・はじめから手に入るものを入れるなど）は `docs/island-game-v4.md` の表20-1 と、
 * 自己テスト `game_v4_quest` の足 QA-6 が見張る
 */
export type PlotLikes = { food: Some<string>; city: Some<string>; dish: Some<string>; eat: Some<string> };

export type Plot = {
  id: string;
  /** 画面に出す名前 */
  name: string;
  /** どの国で見たか（`countries.ts` の slug） */
  country: string;
  /**
   * 見た配信と日付。`t` はその建物が映った時刻（秒。stream_catalog 表3）。建ったあとの「この日の配信を見る」は
   * その時刻から開く（3時間の配信の頭から探させない）。**実際に見た根拠が無いものは置かない**
   */
  seen: { videoId: string; date: string; t?: number };
  /**
   * 建ったあとに読める道（島の中の道。`site/app` に面が在ること）。**その建物を書いた記事、
   * 無ければその街・国の案内**（G-35）。記事も案内も無い建物は置かない
   */
  article: string;
  /**
   * **建ったあとにだけ出す、思い出の1行**（決定の記録 0054。建つ前は配信も国も日付も出さない）。
   * 見た配信で実際にあったことだけを書く。日付は画面が `seen.date` から添える
   */
  memory: string;
  /** 難度（★1〜★3。建築観察の図鑑に出す。G-117・G-119） */
  stars: 1 | 2 | 3;
  /** 共同クエストの中身（2〜3つ。基準の数。G-118 の表。名所ごとに運営が1行で決める） */
  needs: readonly QuestNeed[];
  /** この名所に効く遊び（島のくらし Ver.4。決定の記録 0126・V-F01-5 の表20-1） */
  likes: PlotLikes;
};

/**
 * **建った姿の絵がある予定地**（`public/game/art.json` の `<id>:built` の行。自己テストが突き合わせる）。
 * 絵の無い予定地は置く順から外す（建っても島に出ないため）。絵が届いたら、ここに足すと次のまとめから順に入る
 */
export const PLOTS_DRAWN: readonly string[] = [
  "white-stairs",
  "hill-fortress",
  "mineral-baths",
  "column-theatre",
  "light-bookstore",
  "ferris-wheel",
  "statue-bridge",
  "xmas-market-big",
  "xmas-market-theatre",
  "river-galleon",
  "queue-diner",
  "city-arch",
  "canyon-boathouse",
  "terrace-cafe",
  "honey-fair",
  "spice-market",
  "oldtown-terrace",
  "drip-coffee",
  "space-capsule",
  "sarmale-diner",
  "cobble-street",
  "mountain-cookie-stand",
  "yogurt-shop",
];

/** `IslandState.base` の予定地ごとの控えに書く、置いた時刻（epoch ms）の鍵。中身の鍵（`d:`・`e:`・`c:`）とは重ならない */
export const PLACED_KEY = "t:placed";

/** 予定地を島に置く順（見た日の順。同じ日は表の順）。**絵の無い予定地は入れない**（`PLOTS_DRAWN`） */
export function plotOrder(): Plot[] {
  return PLOTS.map((p, i) => ({ p, i }))
    .filter((x) => PLOTS_DRAWN.includes(x.p.id))
    .sort((a, b) => (a.p.seen.date < b.p.seen.date ? -1 : a.p.seen.date > b.p.seen.date ? 1 : a.i - b.i))
    .map((x) => x.p);
}

/**
 * **いま島に置く予定地**（無ければ null）。`first` は島で最初に料理かおつかいを受け取ったまとめの時刻（null ならまだ置かない）。
 * 建設中（`buildingPlots`）が `QUEST.maxBuilding` 軒以上なら置かない。前に置いた時刻（`base` の `PLACED_KEY`。無ければ `first` の
 * 1間隔前）から `QUEST.placeEveryDays` 日たっていれば、並び（`plotOrder`）でまだ置いていない先頭を返す。口は1回のまとめで1軒だけ置く
 */
export function nextPlot(
  s: { base?: Readonly<Record<string, Readonly<Record<string, number>>>>; open?: Readonly<Record<string, number>>; first?: number | null },
  now: number,
): Plot | null {
  const first = s.first;
  if (first === null || first === undefined || !Number.isFinite(first)) return null;
  if (buildingPlots(s).length >= QUEST.maxBuilding) return null;
  const gap = QUEST.placeEveryDays * 86_400_000;
  let last = first - gap;
  for (const b of Object.values(s.base ?? {})) {
    const t = b[PLACED_KEY];
    if (typeof t === "number" && t > last) last = t;
  }
  if (now < last + gap) return null;
  return plotOrder().find((p) => s.base?.[p.id] === undefined) ?? null;
}

/**
 * 置かれた時を持たない画面（`base` が無い: 島の答えが届く前の最初の1枚・置いた時刻を持たない見本）で、島に出す予定地。
 * **一斉に置かない**（G-35）ので、見た日の順（`plotOrder`）の頭から、建っていないものを建設中の上限（`QUEST.maxBuilding`）軒まで
 */
function unbasedPlots(open: Readonly<Record<string, number>> | undefined): string[] {
  return plotOrder()
    .filter((p) => open?.[p.id] === undefined)
    .slice(0, QUEST.maxBuilding)
    .map((p) => p.id);
}

/**
 * 島に置かれた予定地か（`IslandState.base` に載った・建った）。島の上の工事中の姿と、建築観察の図鑑の工事中は、
 * 置かれたものだけを出す（一斉に並べない。G-35）。島の答えが無い（`null`）ときは置かない。
 * 置かれた時を持たない画面（`base` が無い）は、建設中の上限の軒数だけ置く（`unbasedPlots`）
 */
export function isPlaced(s: { open: Readonly<Record<string, number>>; base?: Readonly<Record<string, unknown>> } | null | undefined, id: string): boolean {
  if (!s) return false;
  if (s.open[id]) return true;
  return s.base ? !!s.base[id] : unbasedPlots(s.open).includes(id);
}

/** 置かれていて、まだ建っていない（`open` に無い）予定地の id。表の順 */
export function buildingPlots(s: { base?: Readonly<Record<string, unknown>>; open?: Readonly<Record<string, number>> }): string[] {
  return PLOTS.filter((p) => s.open?.[p.id] === undefined && s.base?.[p.id] !== undefined).map((p) => p.id);
}

/**
 * 建物の予定地（名所の共同クエスト）。**旅で実際に見た建物だけ**を、運営がここに1行足して出す。
 * 名前は「〜をまねた」島の建物で、実物の写しではない。中身は G-118 の表（難度と、料理・冒険・作物から2〜3つ）。
 * **建物の候補は、バルカンの章の街歩きの配信1回につき1つ**（見た日の順）。島の上の置き場は、島の定義（`layout.ts`）が id で引く。
 * **島に置くのは、絵のある予定地を見た日の順に、待ちのあいだ1日1軒・建設中が3軒未満のとき**（`plotOrder`・`nextPlot`）。
 * 料理は、その名所の国で配信で作った料理を先に当てる（無い・クッキングの高いレベルにしか無い所は早く並ぶ料理。G-119）
 */
export const PLOTS: readonly Plot[] = [
  {
    id: "white-stairs",
    name: "ピラミッドの白い大階段",
    country: "albania",
    seen: { videoId: "hK0SwIeAxg0", date: "2026-10-03", t: 10920 },
    article: "/travel/albania/tirana/walk",
    memory: "ティラナのピラミッドをてっぺんまで登って、夕日を見た日",
    stars: 1,
    needs: [dishNeed("hottarakashi-bread", 15), errandNeed("s", 10), cropNeed("flour", 40)],
    likes: { food: ["olive", "garlic"], city: ["tirana"], dish: ["assassins-pasta", "choco-cheesecake"], eat: ["sufllaqe", "byrek"] },
  },
  {
    id: "river-galleon",
    name: "川に浮かぶ木の帆船",
    country: "north-macedonia",
    seen: { videoId: "NY9pzYrA-5o", date: "2026-10-12", t: 2910 },
    article: "/travel/north-macedonia/skopje",
    memory: "スコピエの川に泊まった木の帆船を見て、「あやと島カードにしとこう」と言った日",
    /* 絵が届いて置く順に入り、見た日の順で2軒目になったので、はじめの数軒（`QUEST.earlyPlots`）の条件（早い料理だけ）を
       銅像の橋から受け取った（銅像の橋は3軒目になり、2品目がその国の料理の条件を持つ） */
    stars: 1,
    needs: [dishNeed("raisin-walnut-bread", 15), errandNeed("m", 4)],
    likes: { food: ["honey", "onion"], city: ["skopje"], dish: ["raisin-walnut-bread", "cheese-olive-focaccia"], eat: ["bakery", "qofte"] },
  },
  {
    id: "queue-diner",
    name: "行列の食堂",
    country: "north-macedonia",
    seen: { videoId: "UQdkUSro9Ck", date: "2026-10-14", t: 3360 },
    article: "/travel/north-macedonia/skopje/kosmos",
    memory: "スコピエの旧市街で、行列の食堂に並んだ日",
    stars: 1,
    needs: [dishNeed("chicken-cream-stew", 10), cropNeed("flour", 60)],
    likes: { food: ["tomato", "paprika"], city: ["skopje"], dish: ["hottarakashi-bread", "tavce-gravce"], eat: ["tavche", "kebapi"] },
  },
  {
    id: "statue-bridge",
    name: "銅像の橋",
    country: "north-macedonia",
    seen: { videoId: "CKJvprUMOgA", date: "2026-10-15", t: 1680 },
    article: "/travel/north-macedonia/skopje/square",
    memory: "スコピエの川で、欄干に銅像がずらりと並ぶ橋を渡った日",
    /* 木の帆船の絵が届いて見た日の順で3軒目になったので、はじめの数軒の条件を帆船へ渡し、帆船の条件を受け取った */
    stars: 2,
    needs: [dishNeed("cheese-olive-focaccia", 20), errandNeed("m", 6), cropNeed("tomato", 30)],
    likes: { food: ["flour", "carrot"], city: ["sofia"], dish: ["assassins-pasta", "olive-margherita"], eat: ["doner", "mekitsa"] },
  },
  {
    id: "city-arch",
    name: "凱旋門",
    country: "north-macedonia",
    seen: { videoId: "hk39U7ZEKCQ", date: "2026-10-17", t: 4860 },
    article: "/travel/north-macedonia/skopje/square",
    memory: "スコピエの広場で、白い石の大きな門を見上げた日",
    stars: 2,
    needs: [dishNeed("tavce-gravce", 20), errandNeed("l", 4)],
    likes: { food: ["olive", "potato"], city: ["tirana"], dish: ["raisin-walnut-bread", "chicken-cream-stew"], eat: ["leca-chorba", "sufllaqe"] },
  },
  {
    id: "hill-fortress",
    name: "丘の砦",
    country: "north-macedonia",
    seen: { videoId: "TDArug_te90", date: "2026-10-18", t: 2190 },
    article: "/travel/north-macedonia/skopje/kale",
    memory: "スコピエの城塞の城壁を、ぐるっと一周歩いた日",
    stars: 2,
    needs: [dishNeed("hottarakashi-bread", 30), errandNeed("l", 2), cropNeed("onion", 30)],
    likes: { food: ["honey", "garlic"], city: ["skopje"], dish: ["hottarakashi-bread", "cheese-olive-focaccia"], eat: ["bakery", "byrek"] },
  },
  {
    id: "canyon-boathouse",
    name: "渓谷の船着き場",
    country: "north-macedonia",
    seen: { videoId: "eHBAnQF56-E", date: "2026-10-24", t: 9210 },
    article: "/travel/north-macedonia/skopje/matka",
    memory: "マトカ渓谷の、岩山と紅葉にかこまれた緑の水を見た日",
    stars: 2,
    needs: [dishNeed("olive-margherita", 20), errandNeed("m", 7)],
    likes: { food: ["tomato", "onion"], city: ["belgrade"], dish: ["raisin-walnut-bread", "acqua-pazza"], eat: ["kebapi", "qofte"] },
  },
  {
    id: "terrace-cafe",
    name: "並木のテラスカフェ",
    country: "north-macedonia",
    seen: { videoId: "_XzkJJIvpOE", date: "2026-10-27", t: 2490 },
    article: "/travel/north-macedonia/skopje/debar-maalo",
    memory: "スコピエの紅葉の並木道で、テラスのカフェとクッキー屋に寄った日",
    stars: 1,
    needs: [dishNeed("ajillo", 8), errandNeed("s", 10)],
    likes: { food: ["flour", "paprika"], city: ["skopje"], dish: ["hottarakashi-bread", "ajillo"], eat: ["tavche", "banitsa"] },
  },
  {
    id: "honey-fair",
    name: "はちみつ祭りの屋台",
    country: "north-macedonia",
    seen: { videoId: "O2rMcC78ADg", date: "2026-11-06", t: 4200 },
    article: "/travel/north-macedonia/skopje",
    memory: "スコピエの広場で、はちみつだけの屋台がずらりと並ぶお祭りを歩いた日",
    stars: 1,
    needs: [dishNeed("raisin-walnut-bread", 15), cropNeed("flour", 30)],
    likes: { food: ["honey", "potato"], city: ["tirana"], dish: ["raisin-walnut-bread", "olive-margherita"], eat: ["doner", "sufllaqe"] },
  },
  {
    id: "spice-market",
    name: "スパイスとオリーブの大市場",
    country: "north-macedonia",
    seen: { videoId: "XcZ21zrUY3g", date: "2026-11-07", t: 2610 },
    article: "/travel/north-macedonia/skopje",
    memory: "スコピエの大きな市場で、オリーブとスパイスの山を見て回った日",
    stars: 3,
    needs: [dishNeed("tavce-gravce", 45), errandNeed("l", 5), cropNeed("paprika", 55)],
    likes: { food: ["olive", "spice"], city: ["skopje"], dish: ["assassins-pasta", "tavce-gravce"], eat: ["leca-chorba", "byrek"] },
  },
  {
    id: "mountain-cookie-stand",
    name: "山の中腹のクッキー屋台",
    country: "north-macedonia",
    seen: { videoId: "qAXRe3qQyvo", date: "2026-11-08", t: 4200 },
    article: "/travel/north-macedonia/skopje/vodno",
    memory: "ヴォドノ山の中腹の屋台で、行列に並んでクッキーを買った日",
    stars: 2,
    /* お菓子の屋台なのでお菓子。パンにすると早い名所と小麦を取り合い、毎日2回の人の Lv6 が 42日を超える（G-118・0068 の9） */
    needs: [dishNeed("choco-cheesecake", 15), errandNeed("m", 7)],
    likes: { food: ["flour", "carrot"], city: ["tirana"], dish: ["hottarakashi-bread", "choco-cheesecake"], eat: ["bakery", "qofte"] },
  },
  {
    id: "yogurt-shop",
    name: "ヨーグルトの店",
    country: "bulgaria",
    seen: { videoId: "jnKVIXn4qQs", date: "2026-11-13", t: 5280 },
    article: "/travel/bulgaria/sofia/yogurt",
    memory: "ソフィアのヨーグルトの店で、飲むヨーグルトを飲みくらべた日",
    stars: 2,
    /* 10皿では、育ちきった島に足される写しが置いた日のうちに建つ（G-64。0068 の9） */
    needs: [dishNeed("biryani", 20), errandNeed("m", 7)],
    likes: { food: ["tomato", "onion"], city: ["sofia"], dish: ["raisin-walnut-bread", "biryani"], eat: ["banitsa", "kebapi"] },
  },
  {
    id: "xmas-market-theatre",
    name: "劇場前のクリスマスマーケット",
    country: "bulgaria",
    seen: { videoId: "zDHHuafmP1A", date: "2026-11-14", t: 9390 },
    article: "/travel/bulgaria/sofia/xmas",
    memory: "ソフィアの劇場の前のクリスマスマーケットを、はじめて歩いた日",
    stars: 2,
    needs: [dishNeed("hottarakashi-bread", 30), errandNeed("s", 12), cropNeed("flour", 60)],
    likes: { food: ["honey", "garlic"], city: ["sofia"], dish: ["hottarakashi-bread", "chicken-cream-stew"], eat: ["musaka", "doner"] },
  },
  {
    id: "mineral-baths",
    name: "黄色い湯の館",
    country: "bulgaria",
    seen: { videoId: "2EKBYEnv850", date: "2026-11-16", t: 870 },
    article: "/travel/bulgaria/sofia/hotspring",
    memory: "ソフィアの街の下にわく温泉を、蛇口から飲んでみた日",
    stars: 2,
    needs: [dishNeed("biryani", 15), errandNeed("l", 12)],
    likes: { food: ["olive", "paprika"], city: ["belgrade"], dish: ["assassins-pasta", "acqua-pazza"], eat: ["mekitsa", "leca-chorba"] },
  },
  {
    id: "column-theatre",
    name: "柱の劇場",
    country: "bulgaria",
    seen: { videoId: "aGOz5otlEs8", date: "2026-11-17", t: 840 },
    article: "/travel/bulgaria/sofia",
    memory: "ソフィアの国立劇場の、赤い壁と白い柱を見上げた日",
    stars: 3,
    needs: [dishNeed("biryani", 30), errandNeed("l", 5), cropNeed("potato", 55)],
    likes: { food: ["flour", "potato"], city: ["tirana"], dish: ["raisin-walnut-bread", "ajillo"], eat: ["banitsa", "sufllaqe"] },
  },
  {
    id: "xmas-market-big",
    name: "スケート場のクリスマスマーケット",
    country: "bulgaria",
    seen: { videoId: "tr_YBmyLGUc", date: "2026-11-20", t: 5070 },
    article: "/travel/bulgaria/sofia/xmas-hotwine",
    memory: "ソフィアでいちばん大きなクリスマスマーケットで、スケート場越しのツリーと金の玉の乗り物を見た日",
    stars: 3,
    needs: [dishNeed("biryani", 30), errandNeed("m", 15), cropNeed("flour", 110)],
    likes: { food: ["tomato", "spice"], city: ["sofia"], dish: ["hottarakashi-bread", "biryani"], eat: ["musaka", "byrek"] },
  },
  {
    id: "oldtown-terrace",
    name: "旧市街の冬のテラス食堂",
    country: "romania",
    seen: { videoId: "43BT1vLo_ZA", date: "2026-11-23", t: 1500 },
    article: "/travel/romania/bucharest",
    memory: "雨のブカレストの旧市街で、冬でも外で食べられる囲いのテラス席に感心した日",
    stars: 2,
    needs: [dishNeed("chicken-couscous", 15), errandNeed("m", 6), cropNeed("paprika", 30)],
    likes: { food: ["honey", "carrot"], city: ["bucharest"], dish: ["raisin-walnut-bread", "chicken-couscous"], eat: ["sarmale", "qofte"] },
  },
  {
    id: "drip-coffee",
    name: "ドリップコーヒーの店",
    country: "romania",
    seen: { videoId: "vXYYLJy1Uyc", date: "2026-11-24", t: 3780 },
    article: "/travel/romania/bucharest",
    memory: "風邪の日に、ブカレストの小さな店のドリップコーヒーであったまった日",
    stars: 2,
    needs: [dishNeed("chicken-couscous", 15), errandNeed("s", 25)],
    likes: { food: ["olive", "garlic"], city: ["bucharest"], dish: ["assassins-pasta", "chicken-curry"], eat: ["papanasi", "bakery"] },
  },
  {
    id: "light-bookstore",
    name: "光の本屋",
    country: "romania",
    seen: { videoId: "YLda-SgcF6k", date: "2026-11-25", t: 2100 },
    article: "/travel/romania/bucharest",
    memory: "ブカレストの光あふれる本屋で、1時間ほど過ごした日",
    stars: 3,
    needs: [dishNeed("chicken-curry", 35), errandNeed("l", 5), cropNeed("onion", 55)],
    likes: { food: ["flour", "paprika"], city: ["tirana"], dish: ["raisin-walnut-bread", "choco-cheesecake"], eat: ["mekitsa", "kebapi"] },
  },
  {
    id: "ferris-wheel",
    name: "観覧車",
    country: "romania",
    seen: { videoId: "AaHIlPiYMdI", date: "2026-11-29", t: 8610 },
    article: "/travel/romania/bucharest/nightlife",
    memory: "国民の館の前のクリスマスマーケットで、フレッドと出会って観覧車に乗った夜",
    stars: 3,
    needs: [dishNeed("chicken-sukiyaki", 55), errandNeed("l", 5), cropNeed("flour", 55)],
    likes: { food: ["tomato", "onion"], city: ["sofia"], dish: ["hottarakashi-bread", "chicken-sukiyaki"], eat: ["musaka", "byrek"] },
  },
  {
    id: "space-capsule",
    name: "宇宙カプセルの博物館",
    country: "romania",
    seen: { videoId: "MozFyJWAoBs", date: "2026-12-01", t: 570 },
    article: "/travel/romania/bucharest",
    memory: "ブカレストの博物館で、宇宙船のカプセルを見た日",
    stars: 3,
    needs: [dishNeed("chicken-sukiyaki", 45), errandNeed("l", 6)],
    likes: { food: ["honey", "spice"], city: ["bucharest"], dish: ["assassins-pasta", "chicken-couscous"], eat: ["doner", "leca-chorba"] },
  },
  {
    id: "sarmale-diner",
    name: "サルマーレの食堂",
    country: "romania",
    seen: { videoId: "NecEObN9ZA0", date: "2026-12-04", t: 3390 },
    article: "/travel/romania/bucharest",
    memory: "チャンネル登録2000人のお祝いに、ブカレストの食堂でサルマーレとママリガを食べた日",
    stars: 3,
    needs: [dishNeed("chicken-curry", 45), cropNeed("onion", 110), cropNeed("potato", 55)],
    likes: { food: ["olive", "potato"], city: ["bucharest", "timisoara"], dish: ["hottarakashi-bread", "okonomiyaki"], eat: ["sarmale", "papanasi"] },
  },
  {
    id: "cobble-street",
    name: "石畳の飲み屋通り",
    country: "serbia",
    seen: { videoId: "L0B8yAUmF04", date: "2026-12-07", t: 1980 },
    article: "/travel/serbia/belgrade",
    memory: "ベオグラードの石畳の坂道で、食堂とカフェの並ぶ通りを歩いた日",
    stars: 2,
    needs: [dishNeed("raisin-walnut-bread", 25), errandNeed("m", 7), cropNeed("garlic", 30)],
    likes: { food: ["flour", "garlic"], city: ["belgrade", "skopje"], dish: ["raisin-walnut-bread", "acqua-pazza"], eat: ["kebapi", "qofte"] },
  },
];

/**
 * 島の共同クエストの控え（口の `gameIsland/{島}` が持つもの。見本の島と試算も同じ形を持つ）。
 * - `open`: 開いた施設・建った名所 → 開いた時刻（はじめから在る施設は載らない）
 * - `base`: 始まった島クエスト・置かれた名所 → 始まったときの数（`questSnapshot`。名所は置いた時刻 `PLACED_KEY` も）
 * - `people`: 同じく → 始まったまとめの「直近 `QUEST.activeDays` 日に遊んだ人数」（最低1人）
 * - `first`: 島で最初に料理かおつかいを受け取ったまとめの時刻（名所はここから置きはじめる）
 */
export type IslandBook = {
  open: Record<string, number>;
  base: Record<string, Record<string, number>>;
  people: Record<string, number>;
  first: number | null;
};

/**
 * **島の共同クエストを1回すすめる**（口の1分ごとのまとめ。G-93）。`t` はいまの島ぜんぶの数え、`active` は直近
 * `QUEST.activeDays` 日に遊んだ人数。一度書いた控え（開いた時刻・始まったときの数と人数）は動かさない（G-33・G-35）。
 *
 * 1. 名所: 置かれた予定地の控えに鍵が足りなければ、足りない鍵だけ、そのときの数で足す（前の数は動かさない）
 * 2. 島クエスト: 種類ごとに、いま進んでいる1つ（`nextFacility`）が始まっていなければ、いまの数で始める
 * 3. 名所を1軒まで置く（`nextPlot`）
 * 4. 届いた島クエストを開き、その場で次の1つを始める（始まってからの数で数えるので、同じまとめでは開かない）。
 *    届いた名所を建てる。**始めた・置いたまとめで開くことは無い**（控えるのが先）
 */
export function stepIsland(prev: IslandBook, t: IslandTally, active: number, now: number): IslandBook {
  const open: Record<string, number> = { ...prev.open };
  const base: Record<string, Record<string, number>> = {};
  for (const [id, b] of Object.entries(prev.base)) base[id] = { ...b };
  const people: Record<string, number> = { ...prev.people };
  const who = Math.max(1, Number.isFinite(active) ? Math.floor(active) : 1);
  const any = Object.values(t.cooks).some((n) => n > 0) || Object.values(t.errands).some((n) => n > 0);
  const first = typeof prev.first === "number" && Number.isFinite(prev.first) ? prev.first : any ? now : null;
  const start = (x: { id: string; needs: readonly QuestNeed[] | null }, extra?: Record<string, number>) => {
    const was = base[x.id];
    if (was === undefined) {
      base[x.id] = { ...questSnapshot(x.needs ?? [], t), ...(extra ?? {}) };
      people[x.id] = who;
      return;
    }
    /* 足りない鍵だけ数える（ふだんは全部そろっている） */
    for (const n of x.needs ?? []) {
      const k = needKey(n);
      if (!(k in was)) was[k] = tallyOf(k, t);
    }
    if (people[x.id] === undefined) people[x.id] = who;
  };
  for (const p of PLOTS) if (base[p.id] !== undefined) start(p);
  for (const kind of FACILITY_KINDS) {
    const f = nextFacility(kind, open);
    if (f) start(f);
  }
  const put = nextPlot({ base, open, first }, now);
  if (put) start(put, { [PLACED_KEY]: now });
  const s: QuestState = { ...t, base, people };
  for (const kind of FACILITY_KINDS) {
    const f = nextFacility(kind, open);
    if (!f || base[f.id] === undefined || !questDone(f, s)) continue;
    open[f.id] = now;
    const g = nextFacility(kind, open);
    if (g) start(g);
  }
  for (const p of PLOTS) {
    if (open[p.id] === undefined && base[p.id] !== undefined && questDone(p, s)) open[p.id] = now;
  }
  return { open, base, people, first };
}

/* ---------------------------------------------------------------- 市場 */

/**
 * 市場（みんなの売り台）。**相手を選ばない・名前を出さない・言葉を書けない。**
 * 値段は「めやす」から決まった段のどれかしか付けられない。買う人は、その段までで
 * いちばん安く・いちばん早く出されたものから順に買う。
 */
export const MARKET = {
  /**
   * 値段の段（めやすに掛ける）。**狭い**（4-2）: 安く買えすぎると冒険に行かなくなる。いちばん安い段で売れたときの手取り
   * （`steps[0]` × (1 − `fee`)）は、売店の買い取り（`STALL.sellRate`）より高い（市場に出す意味を残す。G-123）
   */
  steps: [0.95, 1, 1.05, 1.1, 1.2] as readonly number[],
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

/**
 * **売店**（G-123。料理の地区に建つ）。島の運営が、素材を**売る**（めやすの `priceRate` 倍。料理は売らない）と、
 * 素材・作物・料理を**買い取る**（めやすの `sellRate` 倍。1コイン単位で切り捨て、最低1。めずらしい品は買い取らない）。
 * 1人1日に買えるのは `perDay` 個、売れるのは `sellPerDay` 個まで、売って受け取るコインは `sellCoins` まで（日の区切りは日本時間の朝4時。`adDay`）。
 * - 買い取りの率は、市場のいちばん安い段で売れたときの手取り（`MARKET.steps[0]` × (1 − `MARKET.fee`)）より低い（市場に出す意味を残す）
 * - 売店で材料を買って作り、売店に売ると、どの料理でも損をする（売店の中でコインが増える輪を作らない。`stallLoop`）
 * 売店で払ったコインは島から出て、買い取りのコインは島に入る（コインの入口と出口。G-124）
 */
export const STALL = {
  /** めやすに掛ける売り値 */
  priceRate: 1,
  /** 1人が1日に買える素材の数 */
  perDay: 10,
  /** めやすに掛ける買い取りの値 */
  sellRate: 0.7,
  /** 1人が1日に売れる数 */
  sellPerDay: 20,
  /**
   * 1人が1日に売って受け取れるコインの上限。料理のめやすは素材の5〜10倍なので、数だけで切ると料理を売る人に
   * コインが入りすぎる（島に入るコインの帯 170〜300。G-124）。上限を超える1個は売れない
   */
  sellCoins: 200,
};

/** 売店の1個の売り値（コイン）。素材だけ */
export function stallPrice(key: ItemKey): number {
  return Math.max(1, Math.round(itemValue(key) * STALL.priceRate));
}

/** 売店の1個の買い取りの値（コイン）。素材・作物・料理（1コイン単位で切り捨て、最低1） */
export function stallSellPrice(key: ItemKey): number {
  return Math.max(1, Math.floor(itemValue(key) * STALL.sellRate));
}

/**
 * 売店の中の輪（G-123・G-124）: その料理の材料を全部売店で買いそろえたときの値段（使う料理は、その料理の材料を売店で買って作る）と、
 * 作った1皿の買い取りの値。`sell < cost` でなければならない（自己テストと試算が全部の料理で確かめる）
 */
export function stallLoop(slug: string): { cost: number; sell: number } {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  let cost = 0;
  for (const [id, n] of Object.entries(r.uses)) cost += stallPrice(materialKey(id as MaterialId)) * (n ?? 0);
  for (const [d, n] of Object.entries(r.dishes ?? {})) cost += stallLoop(d).cost * n;
  return { cost, sell: stallSellPrice(dishKey(slug)) };
}

/* ---------------------------------------------------------------- 時短 */

/**
 * 時短は1つの仕組み。**残り時間を何分すすめるか**だけを扱い、
 * どこから来たか（ジュエル・広告）で計算を変えない。案内（チュートリアル）の時短も、
 * はじめに配るジュエルで行う（別の出どころを持たない。0051 決定5）。
 */
const JEWEL_MINUTES = 30;

/**
 * **案内（チュートリアル）の時短に使うジュエルの数。** 案内は、最初の1品の調理と、いちばん短いおつかい（`TUTORIAL_ERRAND`）を、
 * 1回ずつジュエルですすめる（`components/game/tutorial.ts` の段 `cook-skip`・`errand-skip`）。
 * はじめに配るジュエルはこの数ちょうど。**はじめのジュエルが残っているあいだ、案内は「すすめる」の段を出し続ける**
 * （`tutorialSkip`。パンが先に焼けた人は次の用事で、長いおつかいを選んだ人は残りのジュエルで終わる用事で使う）。
 * 残さない（決定の記録 0054）
 */
export const TUTORIAL_JEWELS = (() => {
  const starter = GAME_RECIPES.find((r) => r.starter);
  const shortest = Math.min(...ERRAND_TIERS.map((t) => t.minutes));
  return (starter ? Math.ceil(starter.minutes / JEWEL_MINUTES) : 0) + Math.ceil(shortest / JEWEL_MINUTES);
})();

export const SKIP = {
  /** ジュエル1つで進む分 */
  jewelMinutes: JEWEL_MINUTES,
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
   * 案内（チュートリアル）の時短はこれで行う（0051 決定5）。**案内で使う数ちょうど**（`TUTORIAL_JEWELS`）で、
   * 案内が終わると0になる。余りを持たせない（決定の記録 0054）
   */
  starterJewels: TUTORIAL_JEWELS,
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

/** 案内が光らせるおつかい（いちばん短いもの）。ほかの長さも選べるが、はじめのジュエルでは払いきれない */
export const TUTORIAL_ERRAND: ErrandTier = [...ERRAND_TIERS].sort((a, b) => a.minutes - b.minutes)[0];

/**
 * **案内の「すすめる」の段の先**（決定の記録 0054・G-50）。はじめに配ったジュエルが残っている（`Me.jewels.starter`）あいだ、
 * **はじめのジュエルの残りだけで**終わらせられる用事のうち、いちばん多く使うもの（同じなら早く終わるもの）。
 * パンが自然に焼けた人・中や大のおつかいを選んだ人も、次に始めた短い用事でここが用事を返し、はじめのジュエルを使い切る。
 * 返すのは時短の口（`skip`）の `job`（おつかい鶏の id か、かまどの id）と、使う数。無ければ null（その段を出さない）
 */
export function tutorialSkip(
  me: Pick<Me, "jewels" | "hens" | "stoves">,
  now: number,
): { job: string; jewels: number } | null {
  if (!(me.jewels.starter > 0) || me.jewels.debt > 0) return null;
  const jobs: { job: string; left: number }[] = [];
  for (const [id, j] of Object.entries(me.hens)) if (j && j.endsAt > now) jobs.push({ job: id, left: j.endsAt - now });
  for (const [id, j] of Object.entries(me.stoves)) if (j && j.endsAt > now) jobs.push({ job: id, left: j.endsAt - now });
  let best: { job: string; jewels: number; left: number } | null = null;
  for (const x of jobs) {
    const cost = jewelsToFinish(x.left);
    /* **はじめのジュエルの残りだけで払える用事**（投げ銭のジュエルを使いこまない。4-6）。口は、はじめのジュエルから使う */
    if (cost > me.jewels.starter || cost > me.jewels.n) continue;
    if (!best || cost > best.jewels || (cost === best.jewels && x.left < best.left)) best = { job: x.job, jewels: cost, left: x.left };
  }
  return best ? { job: best.job, jewels: best.jewels } : null;
}

/** 広告の回数の日付（日本時間の朝4時で変わる）。`YYYY-MM-DD` */
export function adDay(nowMs: number): string {
  const d = new Date(nowMs + 9 * 3600_000 - 4 * 3600_000);
  return d.toISOString().slice(0, 10);
}

/* ---------------------------------------------------------------- 畑 */

/**
 * 畑で育てる作物（2026-12-09 オーナー。決定の記録 0060）。**植えるのは手持ちの作物**（種の袋は植える権利。G-112）: 手持ちの作物を1つ植えると、待ち時間のあと
 * `FARM.yield` 個（豊作なら `FARM.bumper` 個）になって返る（ヘイデイの小麦と同じ）。料理に使う野菜と穀物だけ。
 * 酪農（ミルク・鶏肉）はやらない。`art` は絵の鍵（`crop-<art>`）
 */
export type Crop = { id: MaterialId; art: string };
export const CROPS: readonly Crop[] = [
  { id: "flour", art: "wheat" },
  { id: "tomato", art: "tomato" },
  { id: "onion", art: "onion" },
  { id: "garlic", art: "garlic" },
  { id: "potato", art: "potato" },
  { id: "carrot", art: "carrot" },
  { id: "paprika", art: "paprika" },
];

export function findCrop(id: string): Crop | undefined {
  return CROPS.find((c) => c.id === id);
}

/**
 * 畑の値段の組み立て（決定の記録 0060）。**数を作物ごとに手で決めない。** 3つの値段を1本の物差しにそろえる:
 *
 * - 素材の買い値: 市場の段（`priceSteps`。めやすの 0.95〜1.2 倍）
 * - 待ってできたものの売値: 増えた分のめやす（(`yield` − 1) × `materialValue`）
 * - 待ち時間の値打ち: `coinsPerPlotHour`（1区画・1時間あたりに増える作物のめやす）
 *
 * 作物の待ち時間 = 増えた分のめやす ÷ 待ち時間の値打ち（`cropMinutes`）。どの作物も1区画1時間の値打ちが同じ
 * （どれかだけ得、を作らない）。園芸だけの人と冒険だけの人のコインの比は、試算（`tools/game/econ_sim.mjs` の帯。G-124）が確かめる
 */
export const FARM = {
  /**
   * 待ち時間の値打ち（コイン / 区画・時間）。**8**: 区画を全部（6）開けた畑の1時間あたり（48）は、大冒険の1時間あたり
   * （30枚 × 20 ÷ 8時間 = 75）より少ない。畑は島クエストで区画が増えるほど効き、園芸だけの人の1日のコインは
   * 冒険だけの人の 0.5 倍以上（G-124。試算の帯）
   */
  coinsPerPlotHour: 8,
  /** 植えた1つが、ふつうに何個になって返るか（4: 待ち時間が5時間ほどになり、毎日2回の人も1回ごとに収穫できる。試算。G-124） */
  yield: 4,
  /** 豊作のとき何個になって返るか */
  bumper: 8,
  /** 待ち時間の切り上げ（分） */
  roundMinutes: 5,
  /**
   * 肥料（コインで買う。島から消えるコイン）。植えるときに1つ使うと、`chance` の割合で豊作。
   * 値段は `fertilizerPrice`（平均の作物で、豊作で増える見込みと同じ。得も損もしない——時間が縮むだけ）
   */
  fertilizer: { chance: 0.3, maxBuy: 10, maxHold: 30 },
};

/** 作物の待ち時間（分）: 増えた分のめやす ÷ 待ち時間の値打ち（`FARM.roundMinutes` に切り上げ） */
export function cropMinutes(id: MaterialId): number {
  if (!findCrop(id)) throw new Error(`作物ではない: ${id}`);
  const gain = (FARM.yield - 1) * materialValue(id);
  const raw = (gain / FARM.coinsPerPlotHour) * 60;
  return Math.ceil(raw / FARM.roundMinutes) * FARM.roundMinutes;
}

/** 肥料1つの値段（コイン）: 平均の作物で、豊作で増える分のめやすの見込み（5 コイン単位に切り上げ） */
export function fertilizerPrice(): number {
  const avg = CROPS.reduce((a, c) => a + materialValue(c.id), 0) / CROPS.length;
  const ev = FARM.fertilizer.chance * (FARM.bumper - FARM.yield) * avg;
  return Math.ceil(ev / 5) * 5;
}

/**
 * 収穫で返る数（植えた1つを含む）。`n` はこれまでの収穫の回数（くらしが持ち、収穫のたびに進める）。
 * 豊作は肥料を使った区画だけ、種＋何回目から決まる（同じ入力なら画面でも口でも試算でも同じ）
 */
export function harvestYield(seed: number, n: number, fert: boolean): number {
  if (!fert) return FARM.yield;
  const r = rng((seed ^ Math.imul(n + 1, 0xc2b2ae35)) >>> 0);
  return r() < FARM.fertilizer.chance ? FARM.bumper : FARM.yield;
}

/* ------------------------------------------------------------ はじめての人 */

/**
 * はじめて遊ぶ人に渡すもの。最初の1品を作れるだけの小麦粉と、少しのコイン。
 * レシピは最初の1品（`starter`）、種の袋ははじめの作物（`starterSeeds`）、おつかい鶏・かまど・畑ははじめの1つ
 */
export const STARTER = {
  coins: 50,
  bag: { "m:flour": 4 } as Readonly<Record<ItemKey, number>>,
};

/* ------------------------------------------------------------ 口の形（画面と口で共有） */

/**
 * 口は `/island-api/game/*`（`docs/island-game.md` 10章、`docs/island-api.md`）。
 * 画面と口はここの型を両方読む。**結果（持ち帰り・皿・値段・経験値）は口が決め、画面は送らない**（G-90）。
 */

/** 進んでいる用事。時刻は epoch ms（サーバーの時計） */
export type Job = { startedAt: number; endsAt: number };
/** おつかい1件。`bonus` は出したときのレベルで決まった持ち帰りの上乗せ（枚。G-111・G-115） */
export type ErrandJob = Job & { tier: ErrandTier["id"]; bonus?: number };
export type CookJob = Job & { slug: string };
/** 畑の1区画の用事。`fert` は肥料を使ったか */
export type FarmJob = Job & { crop: MaterialId; fert: boolean };

/**
 * 着せ替え（決定の記録 0061）。**枠は2つ: ペット1匹と、品1つ。**
 * - `dish` … 身に付ける品。料理の slug（一度自分で作ったもの）か、めずらしい品の id（`RARE_ITEMS`。持っているもの）。
 *   欄の名前は前のまま（投げ銭のアラートも読む）。位置と大きさ（キャラクターの絵の枠に対する割合）は本人が決める
 * - `pet` … 連れて歩くペットの id（`PETS`。迎えた子で、病気でないもの）。無ければ null
 */
/** `r`・`f` は Ver.4 の手に持つ品の向き（傾きの度と、左右の反転。無ければ傾けず返さない） */
export type Wear = { dish: string | null; x: number; y: number; s: number; r?: number; f?: boolean; pet?: string | null };
/** 持たせる位置と大きさの幅（G-27。本人が決める） */
export const WEAR_RANGE = { x: [0, 1], y: [0, 1], s: [0.15, 0.6] } as const;
/** 手に持つ品の傾きの幅（度。右まわりが正。#1979） */
export const WEAR_TILT = [-180, 180] as const;
export const WEAR_DEFAULT: Wear = { dish: null, x: 0.7, y: 0.68, s: 0.28, pet: null };
/** 頭にのせる品の、既定の位置（`RareItem.place` が "head" の品を選んだときに画面が入れる） */
export const WEAR_HEAD = { x: 0.5, y: 0.08, s: 0.34 } as const;

/** 迎えたペット1匹の様子（G-125〜G-127）。`full` は満腹度（0〜100）、`sick` は病気（動物病院で治すまで連れて歩けない） */
export type PetState = { full: number; sick: boolean };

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
  /** 持ち物の鍵 → 最後に増えた時刻（持ち物は増えた時刻の新しい順に並べる。G-140） */
  bagAt: Record<ItemKey, number>;
  recipes: string[];
  /** 図鑑の「持っている」以上（レシピを買った・料理を手に入れた） */
  seen: string[];
  /** 料理 → 自分のかまどで受け取った皿数（図鑑の「作った」。ペットにあげられる料理） */
  cooked: Record<string, number>;
  /** 趣味 → 累計の経験値（G-108。レベルは `hobbyLevel`・`levelOf` で読む。口と画面が同じ関数を読む） */
  xp: Record<HobbyId, number>;
  /** 図鑑（`dexKey` → 載った時刻。新しい順に先頭。G-141） */
  dex: Record<string, number>;
  /** 買った種の袋（作物。はじめの作物を含む。一度買えばずっと植えられる。G-112） */
  seeds: MaterialId[];
  /** 開いているおつかい鶏だけ。id → 用事（空なら null）。開いた数だけ同時に出せる（G-120） */
  hens: Record<string, ErrandJob | null>;
  /**
   * **第1版の画面のための写し**: 出かけている用事のうち、いちばん早く終わるもの（無ければ null）。
   * 画面の組み直し（鶏ごとの札）で消す。口の操作は `hens` と `hen` で選ぶ
   */
  errand: ErrandJob | null;
  /** 開いているかまどだけ。id → 用事（空なら null） */
  stoves: Record<string, CookJob | null>;
  /** 開いている畑の区画だけ。id → 用事（空なら null） */
  farm: Record<string, FarmJob | null>;
  /** 持っている肥料の数 */
  fert: number;
  wear: Wear;
  /** 迎えたペット（`PETS` の id。迎えた順）。売れない・手放せない */
  pets: string[];
  /** 迎えたペット → 満腹度と病気（G-125〜G-127） */
  petState: Record<string, PetState>;
  /** おつかいで持ち帰っためずらしい品（`RARE_ITEMS` の id → 数）。売れない・市場に出せない */
  rares: Record<string, number>;
  /** `starter` は、はじめに配ったジュエルの残り（案内が「すすめる」を出し続けるか。`tutorialSkip`） */
  jewels: { n: number; nextExpiry: number | null; debt: number; starter: number };
  ads: { left: number; perDay: number; enabled: boolean };
  /** 売店（G-123）で、きょう（`adDay`）あと何個買えるか・売れるか・売って何コイン受け取れるか */
  stall: { left: number; perDay: number; sellLeft: number; sellPerDay: number; sellCoinsLeft: number; sellCoins: number };
  /**
   * 案内（G-86）が、まだその段を出すか。**その用事をまだ一度も受け取っていなければ true**
   * （調理は `cook.collect`、おつかいは `errand.collect` を一度通すと false）。
   * 時短の出どころではない（時短は、はじめに配るジュエルで行う。0051 決定5）
   */
  tutorial: { cook: boolean; errand: boolean };
  listings: Listing[];
  /**
   * 描いたキャラクターを持つ人か（G-28。0051 決定2）。**`GET /game/me` だけが付ける**
   * （引くのに1回読むので、ほかの答えには付けない）。近景で描いた姿で歩くか、あやとの決まった姿で
   * 歩くかを、これで出し分ける。着せ替え・ペットは、どちらの姿でもできる（G-28 を改めた。決定の記録 0070）。
   * 持った品をキャラクターへ写すかと、同じ引き当て（`wardrobe.ts` の `hasCharacter`）
   */
  character?: boolean;
  now: number;
  rev: number;
};

/**
 * `GET /island-api/game/island` の答え（ログイン不要・CDN に置く）。共同クエストの進みは `questProgress(名所か施設, これ)`
 * で読む（名所も島クエストも同じ形）
 */
export type IslandState = IslandTally &
  IslandBook & {
    island: string;
    /** 受け取った料理の数（島ぜんぶ。料理 → 皿） */
    cooks: Record<string, number>;
    /** 受け取ったおつかいの回数（島ぜんぶ。長さ → 回数） */
    errands: Record<string, number>;
    /** 畑で収穫した個数（島ぜんぶ。作物 → 個。豊作の分も） */
    harvests: Record<string, number>;
    at: number;
  };

/** `GET /island-api/game/market` の答え。品 → 段ごとの残りの数（名前は出さない） */
export type MarketBoard = { board: Record<ItemKey, { step: number; price: number; qty: number }[]>; at: number };

/** `POST /island-api/game/act` に送るもの。`op` は画面が付ける操作の番号（同じ操作の2度目を見分ける） */
export type Act =
  /**
   * おつかいに出す。`hen` はおつかい鶏の id（省けば、開いていて空いている最初の鶏）。行けない長さ（野鳥冒険のレベル。G-111）は `locked`、
   * 空いている鶏が無ければ `busy`
   */
  | { op: string; type: "errand.start"; tier: ErrandTier["id"]; hen?: string }
  /** おつかいを受け取る。`hen` を省けば、帰っている最初の鶏（無ければ `not-done`） */
  | { op: string; type: "errand.collect"; hen?: string }
  | { op: string; type: "cook.start"; stove: string; slug: string }
  | { op: string; type: "cook.collect"; stove: string }
  /** レシピを買う（値段は口が `recipePrice` から決める）。クッキングのレベルが届かなければ `locked`（G-113） */
  | { op: string; type: "recipe.buy"; slug: string }
  /** 種の袋を買う（値段は口が `seedPrice` から決める）。園芸のレベルが届かなければ `locked`、もう持っていれば `owned`（G-112） */
  | { op: string; type: "seed.buy"; crop: MaterialId }
  /**
   * 時短。`job` はおつかい鶏の id かかまどの id（`errand` は、出かけている用事のうちいちばん早く終わるもの。第1版の画面のため）
   */
  | { op: string; type: "skip"; job: string; source: "jewel" | "ad"; ticket?: string }
  /**
   * **案内の最後の段**（運営の決定 6-5）。はじめに配ったジュエルが残っていれば、`tutorialSkip` が返す用事を
   * その残りで終わらせ、なお残る分は0にそろえる（案内が終わった画面と、口の `Me.jewels.starter` を合わせる）。
   * 投げ銭のジュエルには触らない。残りが無ければ何も変えずに通る
   */
  | { op: string; type: "tutorial.end" }
  /**
   * 畑に手持ちの作物を1つ植える（`fert` なら肥料も1つ使う）。区画が開いていない・ふさがっている・作物が無いは断る。
   * 種の袋を持っていない作物は `no-seed`（G-112）
   */
  | { op: string; type: "farm.plant"; field: string; crop: MaterialId; fert: boolean }
  /** 畑の区画を収穫する（待ち時間の前は `not-done`） */
  | { op: string; type: "farm.harvest"; field: string }
  /** 肥料を買う。`n` は 1〜`FARM.fertilizer.maxBuy`。持てる数（`maxHold`）を超える分・コインが足りないは断る */
  | { op: string; type: "fert.buy"; n: number }
  /**
   * 売店で素材を買う（G-123）。`key` は素材（`m:`）だけ・`n` は 1〜`STALL.perDay`。値段は口が `stallPrice` から決める。
   * きょう（`adDay`）の買った数と合わせて `STALL.perDay` を超えるなら `limit`、コインが足りなければ `coins`。払ったコインは島から出る
   */
  | { op: string; type: "stall.buy"; key: ItemKey; n: number }
  /**
   * 売店に売る（買い取り。G-123）。`key` は素材・作物（`m:`）か料理（`d:`）・`n` は 1〜`STALL.sellPerDay`。値段は口が `stallSellPrice` から決める。
   * きょうの売った数と合わせて `STALL.sellPerDay` を超えるか、受け取るコインがきょうの分と合わせて `STALL.sellCoins` を超えるなら `limit`、
   * 手持ちが足りなければ `no-material`。もらったコインは島に入る
   */
  | { op: string; type: "stall.sell"; key: ItemKey; n: number }
  | { op: string; type: "ad.ticket" }
  | { op: string; type: "wear"; wear: Wear }
  /**
   * ペット屋でペットを迎える（決定の記録 0061）。もう迎えていれば `owned`、ペットのレベルが届かなければ `locked`（G-114）、
   * コインが足りなければ `coins`。値段は口が `PETS` から決める（画面は送らない）
   */
  | { op: string; type: "pet.buy"; pet: string }
  /**
   * 連れている子に、持ち物の料理を1皿あげる（G-126）。自分で作ったことのある料理だけ（`bad-request`）。満腹度が `PET.feedAt` より上なら `full`、
   * 皿が無ければ `no-material`、連れている子がいなければ `bad-request`
   */
  | { op: string; type: "pet.feed"; slug: string }
  /**
   * 近景で連れて歩いた距離（単位）をまとめて送る（G-125。30秒ごとと近景を離れるとき）。口は、前の報告からの時間
   * （`PET.walkMaxGapSec` で切る）× `WALK_SPEED` までを受け、連れている子の満腹度を減らす。0 になったら病気（G-127）。
   * 連れている子がいなければ `bad-request`
   */
  | { op: string; type: "pet.walk"; d: number }
  /** 動物病院で病院代（`healPrice`）を払って治す（G-127）。病気でなければ `bad-request`、コインが足りなければ `coins` */
  | { op: string; type: "pet.heal"; pet: string };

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
  /** 趣味のレベルが届いていない（レシピ・種の袋・ペット・おつかいの長さ。G-111〜G-114） */
  | "locked"
  | "no-material"
  /** 種の袋を持っていない作物を植えた（G-112） */
  | "no-seed"
  /** ペットの満腹度が `PET.feedAt` より上（ご飯をあげられない。G-126） */
  | "full"
  /** 病気のペットを連れようとした（G-127） */
  | "sick"
  | "busy"
  | "not-done"
  | "stove-closed"
  /** 畑の区画がまだ開いていない */
  | "field-closed"
  | "coins"
  | "jewels"
  /** 前の決まりで、描いたキャラクターの無い人の `wear` を断っていた答え（G-28 を改めて、いまの口は返さない。古い口の答えを読むために残す） */
  | "no-character"
  /** そのペット・種の袋をもう持っている（`pet.buy`・`seed.buy`） */
  | "owned"
  | "ad-limit"
  | "ad-off"
  | "limit"
  | "listing-limit"
  | "sold-out"
  | "gone";

/** 口の答え。`got` は受け取ったもの（おつかいの持ち帰り・できた皿・買えた数・経験値） */
export type ActResult =
  | {
      ok: true;
      me: Me;
      got?: {
        cards?: MaterialId[];
        coins?: number;
        dishes?: string[];
        bought?: number;
        spent?: number;
        ticket?: string;
        /** 収穫した作物（`farm.harvest`。数は `cards` に並べる） */
        crop?: MaterialId;
        /** 豊作だったか（`farm.harvest`） */
        bumper?: boolean;
        /** おつかいで持ち帰っためずらしい品の id（`errand.collect`。まれ） */
        rare?: string;
        /** 迎えたペットの id（`pet.buy`） */
        pet?: string;
        /** 買った種の袋の作物（`seed.buy`） */
        seed?: MaterialId;
        /** 売店に売った数（`stall.sell`。もらったコインは `coins`） */
        sold?: number;
        /** 入った経験値（趣味 → 数。図鑑の +50 を含む。G-110） */
        xp?: Partial<Record<HobbyId, number>>;
        /** 上がったレベル（趣味と、上がったあとのレベル。その場で1回、増えたものを1枚で見せる。G-108） */
        up?: { hobby: HobbyId; level: number }[];
        /** 図鑑に初めて載ったもの（`dexKey`。G-141） */
        found?: string[];
        /** ペットの満腹度（`pet.feed`・`pet.walk`・`pet.heal` のあと） */
        full?: number;
        /** 満腹度が 0 になって病気になった（`pet.walk`。その子は着せ替えから外れた。G-127） */
        sick?: boolean;
      };
    }
  | { ok: false; why: Why; me?: Me };
