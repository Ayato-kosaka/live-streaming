/**
 * **経済の案（#1685）。** 1つの案は「行ごとの式＋物差し（`O`）」で、料理・作物・冒険・売店・市場・経験値の値を出す。
 * 料理や作物を `game.ts` に足すと、式がそのまま新しい行にも値を付ける（物差しに書くのは式の係数と例外だけ）。
 *
 * - `now` … 現行（第2版）の値をそのまま写したもの。比べる基準（調理と栽培は待つだけ・売店に上限）
 * - `A`   … 待ちを短くして上限を外すだけ（料理の利幅は一律・売店は一定の値で買い取る）
 * - `B`   … 素材の価値から積み上げる（料理の利幅をレベルと手間で決め、売店は同じ料理を1日に多く売るほど買い値が下がる）
 * - `C`   … B の値段のまま、売店の1日の上限と高い手数料で締める
 *
 * どの新しい案も、冒険は「短いものを繰り返すほうが、長いもの1回より時間あたりの価値が高い」（固定の条件）。
 */

/** 作物の時間の並び（新しい案）。解放の早い順に、短いものと長いものを交互に置く（ログイン中の反復と、外出・就寝の放置の両方） */
export const CROP_PLAN = {
  flour: { growMin: 15 },
  tomato: { growMin: 60 },
  onion: { growMin: 30 },
  paprika: { growMin: 240 },
  potato: { growMin: 120 },
  garlic: { growMin: 480 },
  carrot: { growMin: 720 },
};

/**
 * 区画1つ・1回の収穫（素材の価値で数える）。時間の `cropExp` 乗で伸ばす（0.5 なら 15分 → 1、1時間 → 2、
 * 4時間 → 4、12時間 → 6.9 倍）。時間あたりは短いほど高い。収穫は個数に丸め（最低1個）、種は収穫の価値 × `seedShare`。
 * ハートピアの作物（売値は種のおよそ3倍＝種は収穫の約3分の1・短い作物ほど時間あたりが高い。曲がり方は約 0.75 乗。fit.mjs）と
 * Hay Day（約 0.47 乗）と同じ形で、曲がり方は Hay Day に寄せる（0.35 / 0.7 との比べは run.mjs の感度の表）
 */
function cropsNew(content, o) {
  return Object.fromEntries(
    content.crops.map((c) => {
      const plan = CROP_PLAN[c.id] ?? { growMin: 60 };
      const gross = o.cropK * Math.pow(plan.growMin / 15, o.cropExp);
      const yieldN = Math.max(1, Math.round(gross / c.value));
      /* 小麦の種はタダ（いまと同じ）。コインが尽きても、小麦を植えてパンを焼けば必ず立て直せる */
      const seed = c.id === "flour" && o.freeFlour ? 0 : Math.max(1, Math.round(yieldN * c.value * o.seedShare));
      const xp = Math.max(1, Math.round(o.farmXp * Math.pow(plan.growMin / 15, o.farmXpExp)));
      return [c.id, { growMin: plan.growMin, yield: yieldN, seed, seedOnce: 0, xp, level: c.level, attnSec: 4 }];
    }),
  );
}

/** 料理（新しい案）: 1皿は1分未満の操作。気を配る秒は材料の種類で増える。かまどが多いほど並べて作れる */
function recipesNew(content, o) {
  return Object.fromEntries(
    content.recipes.map((r) => {
      const attnSec = Math.min(o.attnMax, o.attnBase + o.attnPerKind * r.kinds);
      const wallSec = Math.min(55, Math.round(attnSec * o.wallPerAttn));
      const markup = o.markupBase + o.markupPerLevel * r.level + o.markupPerKind * r.kinds;
      const sell = Math.round(r.input * markup);
      const xp = Math.max(1, Math.round(o.cookXpBase + o.cookXpPerLevel * r.level));
      return [
        r.slug,
        {
          waitMin: 0,
          attnSec,
          wallSec,
          sell,
          markup,
          xp,
          petXp: Math.max(1, Math.round(o.petXpBase + o.petXpPerLevel * r.level)),
          price: r.starter ? 0 : Math.round((r.nowPrice * (o.recipePriceByLevel?.[r.level - 1] ?? o.recipePriceScale)) / 10) * 10,
          level: r.level,
          uses: r.uses,
        },
      ];
    }),
  );
}

/** 新しい案の既定の物差し（案ごとに上書きする） */
export const O = {
  /* 料理の操作（秒）: 気を配る秒 = base + 種類 × perKind（上限 attnMax）。鍋がかかっている秒 = 気を配る秒 × wallPerAttn（上限55秒） */
  attnBase: 16,
  attnPerKind: 4,
  attnMax: 42,
  wallPerAttn: 2,
  /* 料理の売店の値 = 材料の価値 × (markupBase + markupPerLevel × レシピのレベル + markupPerKind × 材料の種類)。
     買った材料で作っても 4〜11% 残る（料理だけの人も自立できる）。自分で採った材料なら、売店の買い取り（0.7）との差がまるごと上乗せ */
  markupBase: 1.03,
  markupPerLevel: 0.008,
  markupPerKind: 0.006,
  /* 料理の経験値 = cookXpBase + cookXpPerLevel × レシピのレベル。格下のレシピは減る（レベル差1ごとに 25%、下限 25%） */
  cookXpBase: 2.5,
  cookXpPerLevel: 0.7,
  xpGapStep: 0.25,
  xpGapFloor: 0.25,
  petXpBase: 1.5,
  petXpPerLevel: 0.5,
  recipePriceScale: 1,
  /* レシピの値段 = いまの値段 × レベルごとの倍率（Lv1 はいまのまま。上のレベルほど、稼ぎの増えるぶん高く） */
  recipePriceByLevel: [1, 2.6, 5.2, 9, 13, 18],
  /* 売店: 素材は価値で売り、価値 × matSellRate で買い取る（いまと同じ 0.7）。上限は無し。
     料理は1日に同じ品を free 皿まで満額、そのあと1皿ごとに perUnit 下がる（下限 floor。日が変われば戻る）＝同じ料理だけを作り続ける金策を鈍らせる */
  matSellRate: 0.7,
  dishDecay: { free: 15, perUnit: 0.02, floor: 0.5 },
  /* 作物: 1区画1回の収穫の価値 = cropK × (分/15)^cropExp を個数に丸める。種 = 収穫の価値 × seedShare（小麦はタダ）。
     経験値 = farmXp × (分/15)^farmXpExp */
  cropK: 28,
  cropExp: 0.5,
  seedShare: 0.33,
  freeFlour: true,
  farmXp: 1.5,
  farmXpExp: 0.5,
  /* 冒険: 時間は今のまま。時間あたりは 小 > 中 > 大（固定の条件）。素材は少なめ、コイン・経験値・めずらしい品で報いる */
  errands: [
    { id: "s", min: 15, cards: 1, coins: [1, 1], xp: 3, rare: 0.005, level: 1 },
    { id: "m", min: 120, cards: 2, coins: [4, 4], xp: 8, rare: 0.03, level: 2 },
    { id: "l", min: 480, cards: 3, coins: [10, 10], xp: 16, rare: 0.06, level: 4 },
  ],
  /* ペットの値段 = いまの値段 × petPriceScale（コインの回る量が増えるぶん。ふつうの人の1匹目が約6週（いまは約5週半）になる倍率） */
  petPriceScale: 11,
  /* めずらしい品の2つ目からを、システムが買い取る額（大冒険1回の持ち帰りの約4倍） */
  rareSell: 200,
  fee: 0.05,
  caps: null,
  /* 共同クエストの必要数の掛け（種類ごと）。料理は1皿1分未満になって島の皿数が約8倍、作物は約3倍になるので、
     名所の進み（25人の島で 90日に 14〜15）がいまと揃う掛けにする。冒険の回数はほぼ変わらないので 1 */
  questMul: { dish: 11, crop: 2.8, errand: 1 },
  /* 必要経験値の掛け（いまの LEVEL_XP × 掛け）。ふつうの人の上限の日をいま（クッキング約76日・園芸約71日・冒険約63日）に
     揃えるための値。1日の経験値の上限は置かない（依頼2章「長時間ログインして遊び続けることを許容する」。
     やり込みの人が早く上限に届くのは許す）。上限を置く別案は run.mjs の感度（B-cap120・B-cap150）で見る */
  levelXpMul: { cook: 0.6, farm: 1.35, errand: 1.17, pet: 0.55 },
  xpDayCap: null,
};

function newModel(content, o, id, label) {
  return {
    id,
    label,
    o,
    recipes: recipesNew(content, o),
    crops: cropsNew(content, o),
    errands: o.errands.map((e) => ({ ...e })),
    material: Object.fromEntries(content.materials.map((m) => [m.id, { value: m.value, buy: m.value, sell: Math.max(1, Math.round(m.value * o.matSellRate)) }])),
    stall: { caps: o.caps, decay: o.dishDecay },
    market: { fee: o.fee },
    rareSell: o.rareSell,
    petPrice: Object.fromEntries(content.pets.map((p) => [p.id, Math.round((p.price * o.petPriceScale) / 100) * 100])),
    /** 格下のレシピの経験値の減り（レベル差1ごとに step 減り、下限 floor） */
    xpGap: o.xpGapStep ? { step: o.xpGapStep, floor: o.xpGapFloor } : null,
    /** 趣味ごとの1日の経験値の上限（無ければ null。案の比べで使う） */
    xpDayCap: o.xpDayCap ?? null,
    speedup: null,
    levelXp: content.levelXp,
    /** 趣味ごとの必要経験値（いまの表 × 掛け。掛けの無い趣味はいまの表のまま） */
    levelXpBy: o.levelXpMul ? Object.fromEntries(Object.entries(o.levelXpMul).map(([h, k]) => [h, content.levelXp.map((x) => Math.round(x * k))])) : null,
    questMul: o.questMul ?? 1,
  };
}

export function makeModels(content, over = {}) {
  const now = {
    id: "now",
    label: "現行（第2版）",
    recipes: Object.fromEntries(
      content.recipes.map((r) => [
        r.slug,
        {
          waitMin: r.nowMinutes,
          attnSec: 6,
          wallSec: 6,
          sell: Math.round(content.now.dishValue[r.slug] * content.now.stall.sellRate),
          xp: content.now.cookXp[r.slug],
          petXp: content.now.petFeedXp[r.slug],
          price: r.nowPrice,
          level: r.level,
          uses: r.uses,
        },
      ]),
    ),
    crops: Object.fromEntries(
      content.crops.map((c) => [c.id, { growMin: c.nowMinutes, yield: content.now.farmYield, seed: 0, seedOnce: c.nowSeed, xp: content.now.farmXp[c.id], level: c.level, attnSec: 3 }]),
    ),
    errands: content.now.errands,
    material: Object.fromEntries(
      content.materials.map((m) => [m.id, { value: m.value, buy: Math.round(m.value * content.now.stall.priceRate), sell: Math.round(m.value * content.now.stall.sellRate) }]),
    ),
    stall: { caps: { buy: content.now.stall.perDay, sell: content.now.stall.sellPerDay, coins: content.now.stall.sellCoins }, decay: null },
    market: { fee: content.now.market.fee },
    rareSell: null,
    petPrice: Object.fromEntries(content.pets.map((p) => [p.id, p.price])),
    xpGap: null,
    xpDayCap: null,
    speedup: content.now.speedup,
    levelXp: content.levelXp,
  };

  const base = { ...O, ...over };
  /* A: 待ちを短くして上限を外すだけ。料理の利幅は一律、売店は量で値を変えない、経験値は1皿一律。
     必要経験値とペット・レシピの値段はいまのまま */
  const oA = { ...base, markupBase: 1.08, markupPerLevel: 0, markupPerKind: 0, cookXpBase: 5, cookXpPerLevel: 0, xpGapStep: 0, dishDecay: null, levelXpMul: null, xpDayCap: null, petPriceScale: 1, recipePriceByLevel: null, recipePriceScale: 1 };
  /* B: 素材の価値から積み上げる。利幅はレベルと手間で増え、売店は同じ料理を1日に多く売るほど下がる（日ごとに戻る） */
  const oB = { ...base };
  /* C: B の値段のまま、売店の1日の上限と 10% の手数料で締める（量で値は変えない） */
  const oC = { ...base, dishDecay: null, caps: { buy: 60, sell: 80, coins: 1500 }, fee: 0.1 };
  return {
    now,
    A: newModel(content, oA, "A", "A 待ちを短くして上限を外すだけ"),
    B: newModel(content, oB, "B", "B 素材から積み上げ、同じ料理は売るほど下がる"),
    C: newModel(content, oC, "C", "C B の値段で、上限と手数料で締める"),
  };
}

/** 案の物差しを一部だけ変えて作り直す（感度を見る）。`patch` は物差し（O）の上書き */
export function variant(content, model, patch, id, label) {
  return newModel(content, { ...model.o, ...patch }, id, label);
}
