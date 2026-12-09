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
 * 決めた理由・比べたもの・試算の結果は `docs/island-game.md`（仕様）と
 * `docs/adr/0055-island-game-v1.md`（決定の記録）。ここには「何が決まっているか」だけを書く。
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
export const GAME_PUBLIC = true;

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
  { slug: "biryani", minutes: 180, uses: { rice: 2, chicken: 1, spice: 2, milk: 1, onion: 1 } },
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
 * 料理のめやす = 材料のめやすの合計 ×（`base` + `perMinute` × ふつうの調理時間）。
 * **市場で材料をいちばん安い段で買って作り、住人の注文（`ORDERS`）に納めると、手数料を引いて少しだけ儲かる**（`MARKET_MARGIN` の幅。
 * 手間のかかる料理ほど少し多い）。自分で冒険した材料なら、お礼がまるごと儲け（決定の記録 0054・4-2・5-2）。
 * 調理時間は `maxMinutes` で頭を打つ（もっと長い料理が足されても、儲けが幅の上を超えない）
 */
export const DISH_MARKUP = { base: 1.1, perMinute: 0.0004, maxMinutes: 180 };
/** 市場で材料を買って作って売ったときの儲け（手数料のあと、材料のめやすに対する割合）の幅。試算と自己テストが全部の料理で確かめる */
export const MARKET_MARGIN: readonly [number, number] = [0.05, 0.15];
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

/** 料理のめやすの値段（`DISH_MARKUP`）。**材料のめやすの合計より必ず高い。** 熟練しても変わらない */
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

/**
 * 市場で材料をいちばん安い段で買って作り、注文に納めたときの儲け（手数料を引いたあと。材料の買い値に対する割合）。
 * 全部の料理で `MARKET_MARGIN` の幅に入る（試算と自己テストが確かめる。決定の記録 0054・4-2）
 */
export function marketMargin(slug: string): number {
  return orderPrice(slug) / cheapestInputs(slug) - 1;
}

/**
 * **住人の注文の板**（市場。ヘイデイの注文の板の形。決定の記録 0054・5-2）。毎日（日本時間の朝4時。`adDay`）、島の住人から
 * 注文が `board` 枚出る（料理・皿数・お礼のコイン）。1人1日に納められるのは `perDay` 枚まで。料理は**自分が持っているレシピ**から
 * 選ぶので、手持ちに無い料理も出る——市場で材料を買って作るか、冒険で集めて作って納める。お礼は料理のめやすから
 * （`orderPrice`。最安の段で材料を買って作って納めると `MARKET_MARGIN` の幅、自分で集めた素材ならまるごと儲け）。
 * 島に入るコインの入口なので、`perDay` が島に入るコインの帯（G-64）を決める。おつかいのお礼のコインはその分だけ少ない（G-60）
 */
export const ORDERS = {
  /** 1日に出る料理の注文の枚数（作物の注文 `crops.cards` は、この後ろに足す） */
  board: 3,
  /** 1人1日に納められる注文の枚数。**島に入るコイン（お礼＋注文）を帯に収める数**（試算が確かめる） */
  perDay: 1,
  /** 1枚の皿数の幅 */
  dishes: [1, 3] as readonly [number, number],
  /**
   * **作物の注文**（運営の決定 6-20。ヘイデイの注文の板は、作物そのものも頼む）。料理の札（`board` 枚）の後ろに `cards` 枚、
   * 畑で採れる作物そのもの（`CROPS`。持っているレシピに使う作物のうち、手持ちが `n` の上の端に届かないもの）を頼む。
   * 個数は `n` の幅で、手持ちより必ず多い（手持ちだけでは納まらない。6-1 と同じ）。1日に納められるのは料理と合わせて `perDay` 枚。
   * お礼は作物のめやす × 個数 × `markup` から市場の手数料を引いたもの（`cropOrderCoins`。市場のいちばん安い段で買って
   * 納めても `MARKET_MARGIN` の幅に収まる）。**畑だけの人の稼ぎを、冒険だけの人の5割以上にする数**（試算 `farm` と
   * 自己テストが確かめる。作物の注文を外すと、この帯が赤になる）。G-14（章の料理だけ）は変えない
   */
  crops: { cards: 1, n: [10, 20] as readonly [number, number], markup: 1.15 },
};

/**
 * **料理ごとに持てる数の上限**（皿。運営の決定 6-1。ヘイデイの納屋）。上限に達した料理は、かまどが `full` で断る
 * （かまどの中の同じ料理も数える）。読み込み時に上限を超えている分はそのまま持たせ（減らさない）、超えているあいだは作れない。
 * 手持ちで注文が納まり続け、料理と冒険をやめてもコインが入り続けるのを止める数（試算の帯 G-67「手持ちで足りた注文」「やめた人のコイン」）
 */
export const DISH_CAP = 20;

/**
 * 注文1枚。`coins` は納めたときのお礼（料理は `orderPrice` × 皿数、作物は `cropOrderCoins`）。
 * `crop` が付いた札は作物の注文（6-20）で、`slug` は作物の id（`MaterialId`）。付いていない札は料理の注文で、`slug` は料理
 */
export type Order = { slug: string; n: number; coins: number; crop?: true };

/** 注文に納める持ち物の鍵（料理は `d:<slug>`、作物は `m:<id>`） */
export function orderKey(o: Pick<Order, "slug" | "crop">): ItemKey {
  return o.crop ? materialKey(o.slug as MaterialId) : dishKey(o.slug);
}

/** 作物の注文のお礼（コイン）: 作物のめやす × 個数 × `ORDERS.crops.markup` から、市場の手数料を引いたもの（6-20） */
export function cropOrderCoins(id: MaterialId, n: number): number {
  const v = Math.round(materialValue(id) * n * ORDERS.crops.markup);
  return v - marketFee(v);
}

/** 作物を1つも持っていない人の作物の注文に出る作物: 持っているレシピに使う作物（6-20） */
export function orderCrops(recipes: readonly string[]): MaterialId[] {
  const used = new Set<string>();
  for (const s of recipes) for (const id of Object.keys(findRecipe(s)?.uses ?? {})) used.add(id);
  return CROPS.filter((c) => used.has(c.id)).map((c) => c.id);
}

/** 注文のお礼の1皿の値段（料理のめやすから市場の手数料を引いたもの。コイン）。熟練しても変わらない */
export function orderPrice(slug: string): number {
  const v = dishValue(slug);
  return v - marketFee(v);
}

/**
 * その人のその日の注文の板（種と日付と、持っているレシピと、**その日はじめての操作の時点の手持ちの皿**から決まる）。
 * 料理は**手持ちの少ない料理から**選ぶ（運営の決定 6-1。同じ数なら種で決める）。料理はなるべく重ねない。
 * 口は、その日はじめての操作で板を控え、日中にレシピを買ったり皿が増えたりしても板を変えない（`Life.orders`）。
 * 板の最後の `ORDERS.crops.cards` 枚は**作物そのものの注文**（6-20。`orderCrops` のうち育てられるもの〈手持ちが1つ以上〉で、
 * 手持ち `heldCrop` が個数の上の端に届かないもの。どれも届いていれば料理の札）。
 * `held`・`heldCrop` を渡さないときは、手持ちを全部 0 とみなす（種だけで決まる）
 */
export function dailyOrders(
  seed: number,
  day: string,
  recipes: readonly string[],
  held: (slug: string) => number = () => 0,
  heldCrop: (id: MaterialId) => number = () => 0,
): Order[] {
  const owned = recipeOrder().filter((s) => recipes.includes(s));
  if (owned.length === 0) return [];
  let h = seed >>> 0;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 0x01000193) >>> 0;
  const r = rng(h);
  const pool = [...owned];
  const out: Order[] = [];
  const [lo, hi] = ORDERS.dishes;
  /* 作物の注文（6-20）は、育てられる作物（手持ちが1つ以上。植えれば増える。どの作物でもよい）のうち、手持ちが個数の上の端に
     届かないものから。1つも無ければ持っているレシピに使う作物から（`orderCrops`）。どの作物も上の端より多く持っていれば、作物の札は出さず料理の札にする
     （手持ちだけで納まる注文を作らない。運営の決定 6-1 と同じ） */
  const [clo, chi] = ORDERS.crops.n;
  const growable = ORDERS.crops.cards > 0 ? CROPS.map((c) => c.id).filter((x) => heldCrop(x) >= 1) : [];
  const crops = (growable.length || ORDERS.crops.cards === 0 ? growable : orderCrops(owned)).filter((x) => heldCrop(x) < chi);
  const cropCards = Math.min(ORDERS.crops.cards, crops.length);
  /* 持っているレシピより多く札を作らない（同じ料理の札を並べない。運営の決定 6-6。レシピが1つなら1枚） */
  for (let k = 0; k < Math.min(ORDERS.board, owned.length); k++) {
    /* 手持ちが皿数の上の端に届かない料理を先に（無ければ手持ちのいちばん少ない料理）。皿数は、手持ちより1皿多いところまで上げる
       （手持ちだけで納まる注文を減らす。運営の決定 6-1） */
    const n0 = lo + Math.floor(r() * (hi - lo + 1));
    const short = pool.filter((x) => held(x) < hi);
    const least = Math.min(...pool.map(held));
    const low = short.length ? short : pool.filter((x) => held(x) === least);
    const slug = low[Math.floor(r() * low.length)];
    pool.splice(pool.indexOf(slug), 1);
    const n = Math.max(n0, Math.min(hi, held(slug) + 1));
    out.push({ slug, n, coins: orderPrice(slug) * n });
  }
  /* 作物の札は料理の札のあと。個数は手持ちより1つ多いところまで上げる（手持ちだけでは納まらない） */
  const cpool = [...crops];
  for (let k = 0; k < cropCards; k++) {
    const n0 = clo + Math.floor(r() * (chi - clo + 1));
    const id = cpool[Math.floor(r() * cpool.length)];
    cpool.splice(cpool.indexOf(id), 1);
    const n = Math.max(n0, heldCrop(id) + 1);
    out.push({ slug: id, n, coins: cropOrderCoins(id, n), crop: true });
  }
  return out;
}

/** レシピ屋の値段。最初の1品は 0。**素材の価値で決まる**（料理のめやすの決まった倍） */
export function recipePrice(slug: string): number {
  const r = findRecipe(slug);
  if (!r) throw new Error(`料理が無い: ${slug}`);
  if (r.starter) return 0;
  return Math.round((dishValue(slug) * RECIPE_PRICE_FACTOR) / 10) * 10;
}

/**
 * **次のレシピがレシピ屋に並ぶのに要る、前の料理の星**（熟練。G-24・決定の記録 0054）。
 * レシピ屋の並び（`recipeOrder`）で1つ前の料理を、自分のかまどでこの星まで作ると、次のレシピが買える。
 * 星3（10回）。星2（4回）では、コインが先に足りなくなり、熟練の関所がだれの遊びにも効かなかった。
 * 全部のレシピまでの日数の帯（G-64）に入ることは試算が確かめる
 */
export const RECIPE_STARS_TO_UNLOCK = 3;

/**
 * レシピ屋の並び: 値段の安い順（同じ値段は表の順）。最初の1品（値段 0）が先頭。
 * 毎週料理が増えても、値段の順に間へ入る（前の料理を星にしていれば、すぐ並ぶ）
 */
export function recipeOrder(): string[] {
  return GAME_RECIPES.map((r, i) => ({ slug: r.slug, price: recipePrice(r.slug), i }))
    .sort((a, b) => a.price - b.price || a.i - b.i)
    .map((x) => x.slug);
}

/** そのレシピを買う前に、星 `RECIPE_STARS_TO_UNLOCK` まで作っておく料理（並びで1つ前）。先頭は null */
export function recipeGate(slug: string): string | null {
  const order = recipeOrder();
  const i = order.indexOf(slug);
  return i > 0 ? order[i - 1] : null;
}

/**
 * そのレシピがレシピ屋に並んでいるか（熟練の条件だけ。コインは別に見る）。いまの並びで1つ前の料理が星
 * `RECIPE_STARS_TO_UNLOCK` に届いている、または**一度並んだ**（くらしの控え `Me.shelf` に在る）。
 * 毎週足す料理が値段の順で間に入ると、1つ前の料理が変わる。一度並んだレシピは、それで閉じない
 */
export function recipeUnlocked(
  slug: string,
  cooked: Readonly<Record<string, number>>,
  shelf: readonly string[] = [],
  building: readonly string[] = [],
): boolean {
  if (shelf.includes(slug)) return true;
  /* **置かれていて、まだ建っていない予定地**の条件の料理は、関所なしで並ぶ（4-3・5-3。G-24 を改めた） */
  if (questDishes(building).has(slug)) return true;
  const gate = recipeGate(slug);
  return gate === null || masteryStars(cooked[gate] ?? 0) >= RECIPE_STARS_TO_UNLOCK;
}

/**
 * くらしの控え（`Me.shelf`）に足すレシピ: いまの並びで並んでいて、まだ持っていない・まだ控えていないもの。
 * 口が料理を受け取るたびに足す（星が増えるのはそこだけ）。`building` は建設中の予定地（`buildingPlots`）。並び順のまま返す
 */
export function shelfAdds(
  cooked: Readonly<Record<string, number>>,
  owned: readonly string[],
  shelf: readonly string[],
  building: readonly string[] = [],
): string[] {
  return recipeOrder().filter(
    (slug) => !owned.includes(slug) && !shelf.includes(slug) && recipeUnlocked(slug, cooked, [], building),
  );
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
  /** お礼のコイン（この幅で、種から決まる）。住人の注文（`ORDERS`）がコインの入口なので小さい（4-1・5-2） */
  coins: readonly [number, number];
};

/**
 * 小鳥のおつかい。**同時に1つ。** 自分のキャラはそのあいだも島を歩ける。
 * 長いほど1回で多く持ち帰るが、1時間あたりは短いほうが多い（こまめに見る人が少し得、
 * 1日2回しか開かない人も置いていかれない——`docs/island-game.md` の試算）。
 */
export const ERRAND_TIERS: readonly ErrandTier[] = [
  { id: "s", name: "小冒険", minutes: 15, cards: 2, coins: [2, 2] },
  { id: "m", name: "中冒険", minutes: 120, cards: 9, coins: [8, 10] },
  { id: "l", name: "大冒険", minutes: 480, cards: 22, coins: [20, 24] },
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

/**
 * 島ぜんぶで数えるもの。受け取った料理だけを数える（始めただけ・取り消しは数えない）。
 * 畑の区画（`FIELDS`）は、島ぜんぶで収穫した回数（`harvests`）で数える
 */
export type IslandMetric = { kind: "cooks" } | { kind: "harvests" };

export type Unlock = {
  id: string;
  /** 画面に出す名前 */
  name: string;
  /** 開く条件。`null` は最初から開いている */
  goal: { metric: IslandMetric; count: number } | null;
};

/**
 * かまど。**島に8口まで、置き場は運営が決める。** 開いたかどうかだけを島で共有し、
 * 使うのは一人ひとり別（2口開けば、誰でも自分の2口を使える。ほかの人が使っていても空いている）。
 * 数えるのは**どの料理でも**、島ぜんぶで受け取った皿の累計（建設クエストに届けて使い切った皿も、作ったときに数えてある）。
 * 2口目は1人でもすぐ（案内のあと数皿）、最後の1口は、いまの島の人数（試算の「いまの島」）で章のうちに届くところに置く
 * （決定の記録 0054。数は試算が決める）。
 */
export const STOVES: readonly Unlock[] = [
  { id: "stove-1", name: "パンがま", goal: null },
  { id: "stove-2", name: "鉄ぶたのかまど", goal: { metric: { kind: "cooks" }, count: 5 } },
  { id: "stove-3", name: "土鍋のかまど", goal: { metric: { kind: "cooks" }, count: 30 } },
  { id: "stove-4", name: "パプリカ焼き台", goal: { metric: { kind: "cooks" }, count: 120 } },
  { id: "stove-5", name: "炭火のグリル", goal: { metric: { kind: "cooks" }, count: 350 } },
  { id: "stove-6", name: "砂のコーヒー台", goal: { metric: { kind: "cooks" }, count: 900 } },
  { id: "stove-7", name: "大鍋", goal: { metric: { kind: "cooks" }, count: 1_900 } },
  { id: "stove-8", name: "シロップの銅鍋", goal: { metric: { kind: "cooks" }, count: 3_400 } },
];

/**
 * 建設クエストの条件1つ（決定の記録 0054）。`count` は**基準の数**で、島に置かれたときの人数の係数（`questScale`）を
 * 掛けたものが、その島で要る数（`questGoal`）。
 * - `dish`: その予定地に**届けた**この料理の皿数（届けた皿は手元から消える。作っただけでは進まない）
 * - `errand`: 島ぜんぶで終えた（受け取った）おつかいの回数。**長いおつかいは短い条件も埋める**（`questProgress` が
 *   大 → 中 → 小の順に余りを回す）。島に置かれてからの数で数える（G-35）
 */
export type QuestNeed =
  | { kind: "dish"; slug: string; count: number }
  | { kind: "errand"; tier: ErrandTier["id"]; count: number };

/** 条件の鍵（`IslandState.base` の鍵）。料理は `d:<slug>`、おつかいは `e:<長さ>` */
export const needKey = (n: QuestNeed): string => (n.kind === "dish" ? `d:${n.slug}` : errandKey(n.tier));
/** おつかいの長さの鍵（`e:<長さ>`） */
export const errandKey = (tier: string): string => `e:${tier}`;

export type Plot = {
  id: string;
  /** 画面に出す名前 */
  name: string;
  /** どの国で見たか（`countries.ts` の slug） */
  country: string;
  /** 見た配信（videoId）と日付。**実際に見た根拠が無いものは置かない** */
  /**
   * 見た配信と日付。`t` はその建物が映った時刻（秒。stream_catalog 表3）。建ったあとの「この日の配信を見る」は
   * その時刻から開く（3時間の配信の頭から探させない）
   */
  seen: { videoId: string; date: string; t?: number };
  /**
   * 建ったあとに読める道（島の中の道。`site/app` に面が在ること）。**その建物を書いた記事、
   * 無ければその街・国の案内**（G-35）。みんなで建てるほど、旅の記事への入口が増える（0051 決定8）。
   * 記事も案内も無い建物は置かない
   */
  article: string;
  /**
   * **建ったあとにだけ出す、思い出の1行**（決定の記録 0054。建つ前は配信も国も日付も出さない）。
   * 見た配信で実際にあったことだけを書く。日付は画面が `seen.date` から添える
   */
  memory: string;
  /** 建つ条件（料理ごとの皿数と、おつかいの長さごとの回数。基準の数）。数は `questNeeds` が出す */
  needs: readonly QuestNeed[];
};

/**
 * 建設クエストの量の物差し（決定の記録 0054）。**数を1軒ずつ手で決めない。** 1軒の形（どの料理・どの長さのおつかい）は
 * 建物ごとに選び、基準の数はここの式で決め、島に置かれたときの人数で係数を掛ける（`questGoal`）。
 * 数は試算（`tools/game/econ_sim.mjs`）が決める: 1〜3人の島でも置かれてから1〜2週で建ち、40人の島でも置いた日には建たない。
 */
export const QUEST = {
  /**
   * 料理の条件の基準の量: 1軒ぶんの料理のめやすの合計（コイン）。料理ごとの皿数 =
   * これ ÷ 条件の料理の数 ÷ その料理のめやす（切り上げ。1皿以上）。値の高い料理ほど皿数が少ない
   */
  dishCoins: 220,
  /** おつかいの条件の基準の量: 長さごとの回数（その長さを条件に入れる建物だけ） */
  errands: { s: 10, m: 6, l: 4 } as Readonly<Record<ErrandTier["id"], number>>,
  /**
   * **1品目に置く「早い料理」**: レシピ屋の並び（`recipeOrder`）の頭からこの数（最初の1品を含む）。
   * 始めたばかりの人も持っているので、置かれた日から誰でも届けられる。並びの後ろの料理は2品目に置く
   */
  early: 3,
  /**
   * 人数の係数（`questScale`）: 置かれたときの「直近 `activeDays` 日に遊んだ人数」を `people` として、
   * `min(max(people, 1), maxPeople) ^ exp`。1人なら基準の数のまま、人が増えるほど1人あたりの量が減る
   * （人数に比べてゆるく増える）。上の端より多い島は、上の端と同じ数。
   * **人の少ない島**（`people` が `small.below` 人未満）は、さらに `small.rate` 倍（運営の決定 6-4。1〜2人の島で建つまでが長すぎた）
   */
  scale: { exp: 0.8, maxPeople: 60, small: { below: 3, rate: 0.6 } },
  /** 遊んだ人を数える窓（日）。料理・おつかいを受け取った・届けた人 */
  activeDays: 7,
  /** 1回に届けられる皿の上限 */
  maxDeliver: 10,
  /**
   * **予定地を島に置く速さ**（決定の記録 0054・5-4）。見た日の順（`plotOrder`）に、待ちがあるあいだは `placeEveryDays` 日に1軒
   * （島で最初に料理かおつかいを受け取ったまとめから）。**建設中が `maxBuilding` 軒以上あるあいだは次を置かない**
   * （1〜2人の島で、建設中が10軒積み上がった）。置いたまとめの人数（最低1人）で量が決まる（3-3）
   */
  placeEveryDays: 1,
  maxBuilding: 3,
  /** はじめに置く数軒（`plotOrder` の頭からこの数）は、2品目も早い料理（`earlyDishes`）。最初の1軒が1週間建たなかった */
  earlyPlots: 2,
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
];

/** `IslandState.base` の予定地ごとの控えに書く、置いた時刻（epoch ms）の鍵。条件の鍵（`d:`・`e:`）とは重ならない */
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
 * **一斉に置かない**（G-35）ので、見た日の順（`plotOrder`）の頭から、建っていないものを建設中の上限（`QUEST.maxBuilding`）軒まで。
 * 絵のある予定地を全部出すと、建つ前の姿が島じゅうに並んで影絵の町に見えた（第4周のレビュー「工事中の影16か所」）
 */
function unbasedPlots(open: Readonly<Record<string, number>> | undefined): string[] {
  return plotOrder()
    .filter((p) => open?.[p.id] === undefined)
    .slice(0, QUEST.maxBuilding)
    .map((p) => p.id);
}

/**
 * 島に置かれた予定地か（`IslandState.base` に載った・建った）。島の上の工事中の姿と、建設クエストの一覧は、
 * 置かれたものだけを出す（一斉に並べない。4-4・G-35）。島の答えが無い（`null`）ときは置かない。
 * 置かれた時を持たない画面（`base` が無い）は、建設中の上限の軒数だけ置く（`unbasedPlots`。口も絵の無いものは置かない）
 */
export function isPlaced(s: Pick<IslandState, "base" | "open"> | null | undefined, id: string): boolean {
  if (!s) return false;
  if (s.open[id]) return true;
  return s.base ? !!s.base[id] : unbasedPlots(s.open).includes(id);
}

/**
 * **建設中の予定地の条件に在る料理**（4-3・5-3）。レシピ屋で、熟練の関所なしに並ぶ（`recipeUnlocked`）。
 * `building` は「置かれていて、まだ建っていない予定地」（`buildingPlots`）。置かれる前・建ったあとの予定地の料理は
 * 関所を外さない（表の全部で外すと、関所が残る料理がほとんど無くなった）。一度並んだものは控え（`Me.shelf`）で閉じない
 */
export function questDishes(building: readonly string[] = []): Set<string> {
  const out = new Set<string>();
  for (const p of PLOTS) {
    if (!building.includes(p.id)) continue;
    for (const n of p.needs) if (n.kind === "dish") out.add(n.slug);
  }
  return out;
}

/**
 * 置かれていて、まだ建っていない（`open` に無い）予定地の id。表の順。**置かれているかは `isPlaced` と同じ見方**
 * （`base` が無い島は、絵のある予定地を全部置いたものとみる）。建物図鑑とレシピ屋の関所外しが同じ数を読む
 */
export function buildingPlots(s: { base?: Readonly<Record<string, unknown>>; open?: Readonly<Record<string, number>> }): string[] {
  /* 置かれた時を持たない画面は、島に出すのと同じ軒数（`isPlaced` と同じ見方。建設中の上限を超えて関所を外さない） */
  const unbased = s.base ? null : unbasedPlots(s.open);
  return PLOTS.filter((p) => s.open?.[p.id] === undefined && (s.base ? s.base[p.id] !== undefined : unbased!.includes(p.id))).map((p) => p.id);
}

/** 人数の係数（`QUEST.scale`）。置かれたときの人数から決まり、あとで人が増減しても変わらない */
export function questScale(people: number): number {
  const n = Math.min(Math.max(Number.isFinite(people) ? people : 0, 1), QUEST.scale.maxPeople);
  const s = Math.pow(n, QUEST.scale.exp);
  return n < QUEST.scale.small.below ? s * QUEST.scale.small.rate : s;
}

/** その島で要る数（基準の数 × 人数の係数。切り上げ。1以上） */
export function questGoal(n: QuestNeed, people: number): number {
  return Math.max(1, Math.ceil(n.count * questScale(people)));
}

/** 1品目に置ける「早い料理」（レシピ屋の並びの頭から `QUEST.early` 品） */
export function earlyDishes(): string[] {
  return recipeOrder().slice(0, QUEST.early);
}

/**
 * 建設クエストの条件を、式で組む（基準の数）。`dishes` は1品目に早い料理（`earlyDishes`）、2品目にその建物の国の料理
 * （並びの後ろでもよい）。`tiers` はおつかいの長さ（1〜2つ）。毎週足す建物も、試算の「毎週の増え」も、この式を通す。
 */
export function questNeeds(dishes: readonly string[], tiers: readonly ErrandTier["id"][]): QuestNeed[] {
  const out: QuestNeed[] = [];
  for (const slug of dishes) {
    out.push({ kind: "dish", slug, count: Math.max(1, Math.ceil(QUEST.dishCoins / dishes.length / dishValue(slug))) });
  }
  for (const tier of tiers) out.push({ kind: "errand", tier, count: QUEST.errands[tier] });
  return out;
}

/**
 * 建物の予定地（建設クエスト）。**旅で実際に見た建物だけ**を、運営がここに1行足して出す。
 * 名前は「〜をまねた」島の建物で、実物の写しではない。条件は、1品目に早い料理・2品目にその建物の国の料理、
 * おつかいの長さごとの回数（`questNeeds`）。料理は届けて使い切り、おつかいは島に置かれてからの数（G-35）。
 * **建物の候補は、バルカンの章の街歩きの配信1回につき1つ**（見た日の順。石の橋は銅像の橋に差し替えた）。島の上の置き場は、
 * 島の定義（`layout.ts`）が id で引く。**島に置くのは、絵のある予定地を見た日の順に、待ちのあいだ1日1軒・建設中が3軒未満のとき**
 * （`plotOrder`・`nextPlot`。決定の記録 0054・5-4）。条件の1品目は早い料理（`earlyDishes` を順に回す）、2品目はその国で作った料理。
 * はじめに置く `QUEST.earlyPlots` 軒は、2品目も早い料理。
 * セルビアの料理はまだ無いので、石畳の飲み屋通りは1品だけ
 */
export const PLOTS: readonly Plot[] = [
  {
    id: "white-stairs",
    name: "ピラミッドの白い大階段",
    country: "albania",
    seen: { videoId: "hK0SwIeAxg0", date: "2026-10-03", t: 10920 },
    article: "/travel/albania/tirana/walk",
    memory: "ティラナのピラミッドをてっぺんまで登って、夕日を見た日",
    needs: questNeeds(["hottarakashi-bread", "raisin-walnut-bread"], ["s", "m"]),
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
    needs: questNeeds(["raisin-walnut-bread", "cheese-olive-focaccia"], ["m", "l"]),
  },
  {
    id: "queue-diner",
    name: "行列の食堂",
    country: "north-macedonia",
    seen: { videoId: "UQdkUSro9Ck", date: "2026-10-14", t: 3360 },
    article: "/travel/north-macedonia/skopje/kosmos",
    memory: "スコピエの旧市街で、行列の食堂に並んだ日",
    needs: questNeeds(["cheese-olive-focaccia", "tavce-gravce"], ["m", "l"]),
  },
  {
    id: "statue-bridge",
    name: "銅像の橋",
    country: "north-macedonia",
    seen: { videoId: "CKJvprUMOgA", date: "2026-10-15", t: 1680 },
    article: "/travel/north-macedonia/skopje/square",
    memory: "スコピエの川で、欄干に銅像がずらりと並ぶ橋を渡った日",
    /* 木の帆船の絵が届いて見た日の順で3軒目になったので、はじめの数軒の条件を帆船へ渡し、帆船の条件を受け取った */
    needs: questNeeds(["raisin-walnut-bread", "chicken-cream-stew"], ["s", "m"]),
  },
  {
    id: "city-arch",
    name: "凱旋門",
    country: "north-macedonia",
    seen: { videoId: "hk39U7ZEKCQ", date: "2026-10-17", t: 4860 },
    article: "/travel/north-macedonia/skopje/square",
    memory: "スコピエの広場で、白い石の大きな門を見上げた日",
    needs: questNeeds(["raisin-walnut-bread", "chicken-cream-stew"], ["s", "m"]),
  },
  {
    id: "hill-fortress",
    name: "丘の砦",
    country: "north-macedonia",
    seen: { videoId: "TDArug_te90", date: "2026-10-18", t: 2190 },
    article: "/travel/north-macedonia/skopje/kale",
    memory: "スコピエの城塞の城壁を、ぐるっと一周歩いた日",
    needs: questNeeds(["hottarakashi-bread", "chicken-cream-stew"], ["s", "l"]),
  },
  {
    id: "canyon-boathouse",
    name: "渓谷の船着き場",
    country: "north-macedonia",
    seen: { videoId: "eHBAnQF56-E", date: "2026-10-24", t: 9210 },
    article: "/travel/north-macedonia/skopje/matka",
    memory: "マトカ渓谷の、岩山と紅葉にかこまれた緑の水を見た日",
    needs: questNeeds(["hottarakashi-bread", "chicken-cream-stew"], ["s", "l"]),
  },
  {
    id: "terrace-cafe",
    name: "並木のテラスカフェ",
    country: "north-macedonia",
    seen: { videoId: "_XzkJJIvpOE", date: "2026-10-27", t: 2490 },
    article: "/travel/north-macedonia/skopje/debar-maalo",
    memory: "スコピエの紅葉の並木道で、テラスのカフェとクッキー屋に寄った日",
    needs: questNeeds(["raisin-walnut-bread", "ajillo"], ["s", "m"]),
  },
  {
    id: "honey-fair",
    name: "はちみつ祭りの屋台",
    country: "north-macedonia",
    seen: { videoId: "O2rMcC78ADg", date: "2026-11-06", t: 4200 },
    article: "/travel/north-macedonia/skopje",
    memory: "スコピエの広場で、はちみつだけの屋台がずらりと並ぶお祭りを歩いた日",
    needs: questNeeds(["cheese-olive-focaccia", "tavce-gravce"], ["m", "l"]),
  },
  {
    id: "spice-market",
    name: "スパイスとオリーブの大市場",
    country: "north-macedonia",
    seen: { videoId: "XcZ21zrUY3g", date: "2026-11-07", t: 2610 },
    article: "/travel/north-macedonia/skopje",
    memory: "スコピエの大きな市場で、オリーブとスパイスの山を見て回った日",
    needs: questNeeds(["hottarakashi-bread", "tavce-gravce"], ["s", "l"]),
  },
  {
    id: "mountain-cookie-stand",
    name: "山の中腹のクッキー屋台",
    country: "north-macedonia",
    seen: { videoId: "qAXRe3qQyvo", date: "2026-11-08", t: 4200 },
    article: "/travel/north-macedonia/skopje/vodno",
    memory: "ヴォドノ山の中腹の屋台で、行列に並んでクッキーを買った日",
    needs: questNeeds(["raisin-walnut-bread", "chicken-cream-stew"], ["s", "m"]),
  },
  {
    id: "yogurt-shop",
    name: "ヨーグルトの店",
    country: "bulgaria",
    seen: { videoId: "jnKVIXn4qQs", date: "2026-11-13", t: 5280 },
    article: "/travel/bulgaria/sofia/yogurt",
    memory: "ソフィアのヨーグルトの店で、飲むヨーグルトを飲みくらべた日",
    needs: questNeeds(["cheese-olive-focaccia", "biryani"], ["m", "l"]),
  },
  {
    id: "xmas-market-theatre",
    name: "劇場前のクリスマスマーケット",
    country: "bulgaria",
    seen: { videoId: "zDHHuafmP1A", date: "2026-11-14", t: 9390 },
    article: "/travel/bulgaria/sofia/xmas",
    memory: "ソフィアの劇場の前のクリスマスマーケットを、はじめて歩いた日",
    needs: questNeeds(["hottarakashi-bread", "biryani"], ["s", "l"]),
  },
  {
    id: "mineral-baths",
    name: "黄色い湯の館",
    country: "bulgaria",
    seen: { videoId: "2EKBYEnv850", date: "2026-11-16", t: 870 },
    article: "/travel/bulgaria/sofia/hotspring",
    memory: "ソフィアの街の下にわく温泉を、蛇口から飲んでみた日",
    needs: questNeeds(["raisin-walnut-bread", "biryani"], ["s", "m"]),
  },
  {
    id: "column-theatre",
    name: "柱の劇場",
    country: "bulgaria",
    seen: { videoId: "aGOz5otlEs8", date: "2026-11-17", t: 840 },
    article: "/travel/bulgaria/sofia",
    memory: "ソフィアの国立劇場の、赤い壁と白い柱を見上げた日",
    needs: questNeeds(["cheese-olive-focaccia", "biryani"], ["m", "l"]),
  },
  {
    id: "xmas-market-big",
    name: "スケート場のクリスマスマーケット",
    country: "bulgaria",
    seen: { videoId: "tr_YBmyLGUc", date: "2026-11-20", t: 5070 },
    article: "/travel/bulgaria/sofia/xmas-hotwine",
    memory: "ソフィアでいちばん大きなクリスマスマーケットで、スケート場越しのツリーと金の玉の乗り物を見た日",
    needs: questNeeds(["hottarakashi-bread", "biryani"], ["s", "l"]),
  },
  {
    id: "oldtown-terrace",
    name: "旧市街の冬のテラス食堂",
    country: "romania",
    seen: { videoId: "43BT1vLo_ZA", date: "2026-11-23", t: 1500 },
    article: "/travel/romania/bucharest",
    memory: "ブカレストの旧市街で、冬の囲いのテラス席の食堂に入った日",
    needs: questNeeds(["raisin-walnut-bread", "chicken-couscous"], ["s", "m"]),
  },
  {
    id: "drip-coffee",
    name: "ドリップコーヒーの店",
    country: "romania",
    seen: { videoId: "vXYYLJy1Uyc", date: "2026-11-24", t: 3780 },
    article: "/travel/romania/bucharest",
    memory: "風邪の日に、ブカレストの小さな店のドリップコーヒーであったまった日",
    needs: questNeeds(["cheese-olive-focaccia", "chicken-couscous"], ["m", "l"]),
  },
  {
    id: "light-bookstore",
    name: "光の本屋",
    country: "romania",
    seen: { videoId: "YLda-SgcF6k", date: "2026-11-25", t: 2100 },
    article: "/travel/romania/bucharest",
    memory: "ブカレストの光あふれる本屋で、1時間ほど過ごした日",
    needs: questNeeds(["hottarakashi-bread", "chicken-couscous"], ["s", "l"]),
  },
  {
    id: "ferris-wheel",
    name: "観覧車",
    country: "romania",
    seen: { videoId: "AaHIlPiYMdI", date: "2026-11-29", t: 8610 },
    article: "/travel/romania/bucharest/nightlife",
    memory: "国民の館の前のクリスマスマーケットで、フレッドと出会って観覧車に乗った夜",
    needs: questNeeds(["raisin-walnut-bread", "chicken-sukiyaki"], ["s", "m"]),
  },
  {
    id: "space-capsule",
    name: "宇宙カプセルの博物館",
    country: "romania",
    seen: { videoId: "MozFyJWAoBs", date: "2026-12-01", t: 570 },
    article: "/travel/romania/bucharest",
    memory: "ブカレストの博物館で、宇宙船のカプセルを見た日",
    needs: questNeeds(["cheese-olive-focaccia", "chicken-sukiyaki"], ["m", "l"]),
  },
  {
    id: "sarmale-diner",
    name: "サルマーレの食堂",
    country: "romania",
    seen: { videoId: "NecEObN9ZA0", date: "2026-12-04", t: 3390 },
    article: "/travel/romania/bucharest",
    memory: "チャンネル登録2000人のお祝いに、ブカレストの食堂でサルマーレとママリガを食べた日",
    needs: questNeeds(["hottarakashi-bread", "chicken-curry"], ["s", "l"]),
  },
  {
    id: "cobble-street",
    name: "石畳の飲み屋通り",
    country: "serbia",
    seen: { videoId: "L0B8yAUmF04", date: "2026-12-07", t: 1980 },
    article: "/travel/serbia/belgrade",
    memory: "ベオグラードの石畳の坂道で、食堂とカフェの並ぶ通りを歩いた日",
    needs: questNeeds(["raisin-walnut-bread"], ["s", "m"]),
  },
];

/** 島の数え（受け取った料理の数）から、その条件をいくつ満たしたか（島の累計）。かまどの条件 */
export function metricCount(metric: IslandMetric, cooks: Readonly<Record<string, number>>): number {
  void metric;
  return Object.values(cooks).reduce((a, b) => a + b, 0);
}

/** かまどの条件に向けて数えた数（島の累計） */
export function progressOf(u: Unlock, cooks: Readonly<Record<string, number>>): number {
  return u.goal ? metricCount(u.goal.metric, cooks) : 0;
}

/** かまどが開いているか（最初から開いているか、島の累計が条件に届いた） */
export function isOpen(u: Unlock, cooks: Readonly<Record<string, number>>): boolean {
  return u.goal === null || progressOf(u, cooks) >= u.goal.count;
}

/** 建設クエストの数え。島の開き（`IslandState`）のうち、条件を数えるのに要るもの */
export type QuestTally = {
  /** 島ぜんぶで受け取ったおつかい（長さ → 回数） */
  errands: Readonly<Record<string, number>>;
  /** 予定地 → 料理 → 届けた皿数 */
  delivered?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /** 予定地 → 島に置かれたときの数（条件の鍵 `needKey` → 数。おつかいは3つの長さ全部） */
  base?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /** 予定地 → 置かれたときの「直近 `QUEST.activeDays` 日に遊んだ人数」 */
  people?: Readonly<Record<string, number>>;
};

/** 長い順のおつかい（割り当ては長いものから） */
const LONG_FIRST = [...ERRAND_TIERS].sort((a, b) => b.minutes - a.minutes);

/**
 * 置かれたときの数（`IslandState.base` に控えるもの）。口が、はじめてその予定地を見たまとめで1度だけ作る。
 * 料理の条件はその予定地に届けた皿数、おつかいは**3つの長さ全部**の島の累計（長いおつかいを短い条件へ回すため）
 */
export function questBase(p: Plot, s: QuestTally): Record<string, number> {
  const out: Record<string, number> = {};
  for (const n of p.needs) if (n.kind === "dish") out[needKey(n)] = s.delivered?.[p.id]?.[n.slug] ?? 0;
  for (const t of ERRAND_TIERS) out[errandKey(t.id)] = s.errands[t.id] ?? 0;
  return out;
}

/**
 * 建設クエストの進み（`needs` と同じ並び）。**島に置かれてからの数**（いま − 置かれたときの数。G-35）。
 * - 料理: その予定地に届けた皿数。`now` は `goal` を超えうる（画面は `goal` で止める）
 * - おつかい: 置かれてから終えた回数を、**大 → 中 → 小の順に**割り当てる（大の回数を大の条件へ、余りを中へ、
 *   さらに余りを小へ）。1日2回だけ遊んで大しか出さない人の島でも、短い条件が進む。`now` は `goal` で止まる
 * - `goal` は基準の数 × 置かれたときの人数の係数（`questGoal`）
 * `base` を渡したのに、その予定地が載っていなければ、まだ置かれていない（0）。控えに無い鍵は、置かれたときの数を
 * 「いま」と読む（0 から数える）。`base` を省くのは、置かれた時を持たない見本の画面だけ（島の累計で数える）。
 * 数え直しで減っても負にしない
 */
export function questProgress(plot: Plot, s: QuestTally): { now: number; goal: number }[] {
  const from = s.base ? s.base[plot.id] : undefined;
  const people = s.people?.[plot.id] ?? 0;
  const since = (key: string, total: number) =>
    !s.base ? total : from === undefined ? 0 : Math.max(0, total - (from[key] ?? total));
  const errands: Record<string, number> = {};
  let carry = 0;
  for (const t of LONG_FIRST) {
    const have = since(errandKey(t.id), s.errands[t.id] ?? 0) + carry;
    const need = plot.needs.find((n) => n.kind === "errand" && n.tier === t.id);
    const use = need ? Math.min(have, questGoal(need, people)) : 0;
    errands[t.id] = use;
    carry = have - use;
  }
  return plot.needs.map((n) =>
    n.kind === "dish"
      ? { now: since(needKey(n), s.delivered?.[plot.id]?.[n.slug] ?? 0), goal: questGoal(n, people) }
      : { now: errands[n.tier], goal: questGoal(n, people) },
  );
}

/** 建ったか（条件の全部が届いた）。一度建ったものは壊れない（口は開いた時刻で覚える。G-33） */
export function isBuilt(plot: Plot, s: QuestTally): boolean {
  return questProgress(plot, s).every((x) => x.now >= x.goal);
}

/**
 * その予定地に、その料理をあと何皿届けられるか（届ける口が、これより多い分を手元に残す）。
 * 条件に無い料理は 0
 */
export function deliverRoom(plot: Plot, slug: string, s: QuestTally): number {
  const i = plot.needs.findIndex((n) => n.kind === "dish" && n.slug === slug);
  if (i < 0) return 0;
  const q = questProgress(plot, s)[i];
  return Math.max(0, q.goal - q.now);
}

/* ---------------------------------------------------------------- 市場 */

/**
 * 市場（みんなの売り台）。**相手を選ばない・名前を出さない・言葉を書けない。**
 * 値段は「めやす」から決まった段のどれかしか付けられない。買う人は、その段までで
 * いちばん安く・いちばん早く出されたものから順に買う。
 */
export const MARKET = {
  /**
   * 値段の段（めやすに掛ける）。**狭い**（4-2）: いちばん安い段で材料を買って作り、住人の注文に納めても、手数料のあと
   * `MARKET_MARGIN` の幅（少しだけ）。安く買えすぎると冒険に行かなくなる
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
 * 売店（6-2）。島の運営が素材だけを、めやすの値段で売る（料理は売らない・買い取りはしない）。人の少ない島でも
 * 「素材を買って作って注文に納めると少し儲かる」が起きるようにし、コインの出口にもする。払ったコインは島から出る
 */
export const STALL = {
  /** めやすに掛ける値段 */
  priceRate: 1,
  /** 1人が1日に買える素材の数 */
  perDay: 10,
};

/** 売店の1個の値段（コイン）。素材だけ */
export function stallPrice(key: ItemKey): number {
  return Math.max(1, Math.round(itemValue(key) * STALL.priceRate));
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
 * 返すのは時短の口（`skip`）の `job`（`errand` か、かまどの id）と、使う数。無ければ null（その段を出さない）
 */
export function tutorialSkip(
  me: Pick<Me, "jewels" | "errand" | "stoves">,
  now: number,
): { job: string; jewels: number } | null {
  if (!(me.jewels.starter > 0) || me.jewels.debt > 0) return null;
  const jobs: { job: string; left: number }[] = [];
  if (me.errand && me.errand.endsAt > now) jobs.push({ job: "errand", left: me.errand.endsAt - now });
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
 * 畑で育てる作物（2026-12-09 オーナー。決定の記録 0060）。**種は無い**: 手持ちの作物を1つ植えると、待ち時間のあと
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
 * （どれかだけ得、を作らない）。区画を全部開けた畑で、大冒険の1時間あたりと同じ帯（試算 `farmSim` が確かめる）
 */
export const FARM = {
  /**
   * 待ち時間の値打ち（コイン / 区画・時間）。**8**: 区画を全部（7）開けた畑の1時間あたりが、大冒険の1時間あたり
   * （22枚 × 20 ÷ 8時間 = 55）と同じ帯。区画1つのうちは冒険より遅い（畑は島で育てるほど効く）
   */
  coinsPerPlotHour: 8,
  /** 植えた1つが、ふつうに何個になって返るか */
  yield: 2,
  /** 豊作のとき何個になって返るか */
  bumper: 4,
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
 * 畑の区画。**島ぜんぶで収穫した回数が増えるほど、区画が増える**（かまど `STOVES` と同じ。開いたかどうかだけを島で共有し、
 * 使うのは一人ひとり別）。区画の数の上限は作物の種類の数（`CROPS.length`）。2枚目は1人でも数日、
 * 最後の1枚は、いまの島の人数で章のうちに届くところに置く（試算 `farmSim`）
 */
export const FIELDS: readonly Unlock[] = [
  { id: "field-1", name: "はじめの畑", goal: null },
  { id: "field-2", name: "2枚目の畑", goal: { metric: { kind: "harvests" }, count: 8 } },
  { id: "field-3", name: "3枚目の畑", goal: { metric: { kind: "harvests" }, count: 40 } },
  { id: "field-4", name: "4枚目の畑", goal: { metric: { kind: "harvests" }, count: 120 } },
  { id: "field-5", name: "5枚目の畑", goal: { metric: { kind: "harvests" }, count: 300 } },
  { id: "field-6", name: "6枚目の畑", goal: { metric: { kind: "harvests" }, count: 700 } },
  { id: "field-7", name: "7枚目の畑", goal: { metric: { kind: "harvests" }, count: 1_500 } },
];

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
/** 畑の1区画の用事。`fert` は肥料を使ったか */
export type FarmJob = Job & { crop: MaterialId; fert: boolean };

/**
 * 着せ替え（決定の記録 0061）。**枠は2つ: ペット1匹と、品1つ。**
 * - `dish` … 身に付ける品。料理の slug（一度自分で作ったもの）か、めずらしい品の id（`RARE_ITEMS`。持っているもの）。
 *   欄の名前は前のまま（投げ銭のアラートも読む）。位置と大きさ（キャラクターの絵の枠に対する割合）は本人が決める
 * - `pet` … 連れて歩くペットの id（`PETS`。買ったもの）。無ければ null
 */
export type Wear = { dish: string | null; x: number; y: number; s: number; pet?: string | null };
/** 持たせる位置と大きさの幅（G-27。本人が決める） */
export const WEAR_RANGE = { x: [0, 1], y: [0, 1], s: [0.15, 0.6] } as const;
export const WEAR_DEFAULT: Wear = { dish: null, x: 0.72, y: 0.58, s: 0.32, pet: null };
/** 頭にのせる品の、既定の位置（`RareItem.place` が "head" の品を選んだときに画面が入れる） */
export const WEAR_HEAD = { x: 0.5, y: 0.08, s: 0.34 } as const;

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
  /**
   * **一度レシピ屋に並んだレシピ**（まだ買っていないもの。くらしに控える）。毎週足す料理が値段の順で間に入って
   * 1つ前の料理が変わっても、ここに在るレシピは閉じない（`recipeUnlocked` の3つ目。0054）
   */
  shelf: string[];
  /** 図鑑の「持っている」以上（レシピを買った・料理を手に入れた） */
  seen: string[];
  /** 図鑑の「作った」と熟練。slug → 受け取った皿数 */
  cooked: Record<string, number>;
  errand: ErrandJob | null;
  /** 開いているかまどだけ。id → 用事（空なら null） */
  stoves: Record<string, CookJob | null>;
  /** 開いている畑の区画だけ。id → 用事（空なら null） */
  farm: Record<string, FarmJob | null>;
  /** 持っている肥料の数 */
  fert: number;
  wear: Wear;
  /** 買ったペット（`PETS` の id。買った順）。売れない・手放せない */
  pets: string[];
  /** おつかいで持ち帰っためずらしい品（`RARE_ITEMS` の id → 数）。売れない・市場に出せない */
  rares: Record<string, number>;
  /** `starter` は、はじめに配ったジュエルの残り（案内が「すすめる」を出し続けるか。`tutorialSkip`） */
  jewels: { n: number; nextExpiry: number | null; debt: number; starter: number };
  ads: { left: number; perDay: number; enabled: boolean };
  /** 売店（6-2）で、きょう（`adDay`）あと何個素材を買えるか */
  stall: { left: number; perDay: number };
  /**
   * きょうの住人の注文の板（`ORDERS`・`dailyOrders`）。`done` は納めた注文。`left` はきょうあと何枚納められるか。
   * 板は朝4時（`adDay`）で入れ替わる。`day` は板の日付で、注文の操作はこれを載せる（入れ替わっていれば `gone`。運営の決定 6-3）
   */
  orders: { day: string; list: (Order & { done: boolean })[]; left: number; perDay: number };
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
  /** 受け取った料理の数（島ぜんぶ）。かまどの条件で数える（届けて使い切った皿も入る） */
  cooks: Record<string, number>;
  /** 終えた（受け取った）おつかいの回数（島ぜんぶ。長さ → 回数）。建設クエストの条件で数える */
  errands: Record<string, number>;
  /** 収穫した回数（島ぜんぶ。作物 → 回数）。畑の区画（`FIELDS`）の条件で数える。見本は省ける */
  harvests?: Record<string, number>;
  /** 予定地 → 料理 → 届けた皿数（建設クエストの料理の条件。届けた皿は手元から消えている） */
  delivered: Record<string, Record<string, number>>;
  /** 開いたかまど・建った予定地 → 開いた時刻 */
  open: Record<string, number>;
  /**
   * 予定地 → 島に置かれたときの数（`questBase`。条件の鍵 `needKey` → 数。おつかいは3つの長さ全部）。
   * 建設クエストの進みは「いま − これ」（`questProgress`。G-35）。はじめてその予定地を見たまとめで書き、二度と変えない
   * （条件が足されて鍵が足りないときだけ、足りない鍵をそのときの数で足す）。かまどは載らない（島の累計で数える）。
   * 口（`/game/island`）は必ず返す。省けるのは、置かれた時を持たない見本の画面（`components/game/mock.ts`）だけ
   */
  base?: Record<string, Record<string, number>>;
  /**
   * 予定地 → 置かれたまとめの「直近 `QUEST.activeDays` 日に遊んだ人数」（`base` と一緒に1度だけ控え、二度と変えない）。
   * 条件の数はこれで決まる係数を掛けたもの（`questGoal`）。見本は持たない（係数は下の端）
   */
  people?: Record<string, number>;
  /**
   * 島で最初に料理かおつかいを受け取ったまとめの時刻（無ければ null）。予定地は、見た日の順にここから
   * 待ちのあいだ1日1軒ずつ置く（`nextPlot`。5-4）
   */
  first?: number | null;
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
  /**
   * 建設クエストに料理を届ける（手元から消え、その予定地のその料理の数が増える）。`n` は 1〜`QUEST.maxDeliver`。
   * 足りない数は断る（`no-material`）。建った予定地・置かれていない予定地・届け終わった条件は `gone`。
   * 条件の残りより多く送ったら、残りの分だけ届けて、あとは手元に残す
   */
  | { op: string; type: "deliver"; plot: string; slug: string; n: number }
  /**
   * きょうの注文の板の `i` 枚目（料理 `slug`）に納める（5-2）。皿数ぶんの料理が手元から消え、お礼のコインが入る。
   * 皿が足りなければ `no-material`、納めた注文・板が入れ替わって料理が違う注文は `gone`、きょう `ORDERS.perDay` 枚納めていれば `limit`。
   * `day` は押した板の日付（`Me.orders.day`）。控えた板の日付と違えば `gone`（6-3）
   */
  | { op: string; type: "order"; i: number; slug: string; day?: string }
  | { op: string; type: "skip"; job: "errand" | string; source: "jewel" | "ad"; ticket?: string }
  /**
   * **案内の最後の段**（運営の決定 6-5）。はじめに配ったジュエルが残っていれば、`tutorialSkip` が返す用事を
   * その残りで終わらせ、なお残る分は0にそろえる（案内が終わった画面と、口の `Me.jewels.starter` を合わせる）。
   * 投げ銭のジュエルには触らない。残りが無ければ何も変えずに通る
   */
  | { op: string; type: "tutorial.end" }
  /** 畑に手持ちの作物を1つ植える（`fert` なら肥料も1つ使う）。区画が開いていない・ふさがっている・作物が無いは断る */
  | { op: string; type: "farm.plant"; field: string; crop: MaterialId; fert: boolean }
  /** 畑の区画を収穫する（待ち時間の前は `not-done`） */
  | { op: string; type: "farm.harvest"; field: string }
  /** 肥料を買う。`n` は 1〜`FARM.fertilizer.maxBuy`。持てる数（`maxHold`）を超える分・コインが足りないは断る */
  | { op: string; type: "fert.buy"; n: number }
  /**
   * 売店で素材を買う（運営の決定 6-2）。`key` は素材（`m:`）だけ・`n` は 1〜`STALL.perDay`。値段は口が `stallPrice` から決める。
   * きょう（`adDay`）の買った数と合わせて `STALL.perDay` を超えるなら `limit`、コインが足りなければ `coins`。払ったコインは島から出る
   */
  | { op: string; type: "stall.buy"; key: ItemKey; n: number }
  | { op: string; type: "ad.ticket" }
  | { op: string; type: "wear"; wear: Wear }
  /**
   * ペット屋でペットを買う（決定の記録 0061）。もう持っていれば `owned`、コインが足りなければ `coins`。
   * 値段は口が `PETS` から決める（画面は送らない）
   */
  | { op: string; type: "pet.buy"; pet: string };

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
  /** レシピ屋の並びで1つ前の料理が、まだ星 `RECIPE_STARS_TO_UNLOCK` に届いていない（`recipeUnlocked`） */
  | "locked"
  | "no-material"
  /** その料理をもう `DISH_CAP` 皿持っている（かまどの中の分も数える。運営の決定 6-1） */
  | "full"
  | "busy"
  | "not-done"
  | "stove-closed"
  /** 畑の区画がまだ開いていない */
  | "field-closed"
  | "coins"
  | "jewels"
  /** 描いたキャラクターの無い人の `wear`（G-28） */
  | "no-character"
  /** そのペットをもう持っている（`pet.buy`） */
  | "owned"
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
      got?: {
        cards?: MaterialId[];
        coins?: number;
        dishes?: string[];
        bought?: number;
        spent?: number;
        ticket?: string;
        /** 届けた皿数（`deliver`） */
        delivered?: number;
        /** 注文に納めた皿数（`order`。もらったお礼は `coins`） */
        filled?: number;
        /** 収穫した作物（`farm.harvest`。数は `cards` に並べる） */
        crop?: MaterialId;
        /** 豊作だったか（`farm.harvest`） */
        bumper?: boolean;
        /** おつかいで持ち帰っためずらしい品の id（`errand.collect`。まれ） */
        rare?: string;
        /** 買ったペットの id（`pet.buy`） */
        pet?: string;
      };
    }
  | { ok: false; why: Why; me?: Me };
